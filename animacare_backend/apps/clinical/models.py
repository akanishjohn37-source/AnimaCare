from django.db import models
from apps.citizens.models import Pet, Livestock
from django.conf import settings
import hashlib

class ConsultationLog(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='consultations', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='consultations', null=True, blank=True)
    attending_vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='vet_consultations')
    date = models.DateTimeField(auto_now_add=True)
    vital_signs = models.JSONField(blank=True, null=True) # e.g. weight, temperature, heart rate
    consultation_notes = models.TextField(blank=True, null=True)
    zoonotic_disease_flag = models.CharField(max_length=100, blank=True, null=True, help_text="Flags this record for Civic Authority Heatmaps")
    health_status = models.CharField(max_length=100, blank=True, null=True, help_text="Updates the pet/livestock's health status")

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.health_status:
            if self.pet:
                self.pet.health_status = self.health_status
                self.pet.save(update_fields=['health_status'])
            elif self.livestock:
                self.livestock.health_status = self.health_status
                self.livestock.save(update_fields=['health_status'])

        if self.zoonotic_disease_flag:
            from apps.citizens.models import SOSAlert
            owner = self.pet.owner if self.pet else (self.livestock.owner if self.livestock else None)
            zone = owner.zone if owner else ''
            if not zone and self.attending_vet:
                zone = self.attending_vet.zone
            if not zone:
                zone = 'Kollam Corporation'
            
            # Use owner's coordinates if available, otherwise fallback to coord_mapping
            if owner and owner.latitude is not None and owner.longitude is not None:
                location_coords = f"{owner.latitude},{owner.longitude}"
            else:
                coord_mapping = {
                    'Thiruvananthapuram Corporation': '8.5241,76.9366',
                    'Kollam Corporation': '8.8932,76.6141',
                    'Kochi Municipal Corporation': '9.9312,76.2673',
                    'Thrissur Corporation': '10.5276,76.2144',
                    'Kozhikode Corporation': '11.2588,75.7804',
                    'Kannur Corporation': '11.8745,75.3704',
                }
                location_coords = coord_mapping.get(zone, '8.8932,76.6141')
            
            description = f"Clinical Report: {self.zoonotic_disease_flag}"
            if not SOSAlert.objects.filter(
                reporter=self.attending_vet or owner,
                alert_type='disease_report',
                animal_description=description
            ).exists():
                SOSAlert.objects.create(
                    reporter=self.attending_vet or owner,
                    alert_type='disease_report',
                    animal_description=description,
                    location=location_coords,
                    municipality=zone,
                    status='Pending'
                )

            # Broadcast alert to all citizens in the same zone
            from apps.users.models import User, Notification
            title = f"⚠️ Disease Alert in your Zone ({zone})"
            message = f"An animal in your area has been diagnosed with {self.zoonotic_disease_flag}. Please take necessary precautions and monitor your pets/livestock."
            
            citizens_in_zone = User.objects.filter(role='citizen', zone=zone)
            notifications_to_create = []
            for citizen in citizens_in_zone:
                if not Notification.objects.filter(recipient=citizen, title=title, message=message).exists():
                    notifications_to_create.append(
                        Notification(
                            recipient=citizen,
                            title=title,
                            message=message
                        )
                    )
            if notifications_to_create:
                Notification.objects.bulk_create(notifications_to_create)

    def __str__(self):
        name = self.pet.name if self.pet else (self.livestock.name if self.livestock else "Unknown")
        return f"Consultation for {name} on {self.date}"

class VaccinationLog(models.Model):
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='vaccinations')
    injection_name = models.CharField(max_length=100)
    manufacturer = models.CharField(max_length=100)
    batch_number = models.CharField(max_length=50)
    date_administered = models.DateField(auto_now_add=True)
    next_due_date = models.DateField(blank=True, null=True)
    
    is_frozen = models.BooleanField(default=False)
    record_hash = models.CharField(max_length=64, blank=True, null=True)
    is_amended = models.BooleanField(default=False)
    original_record = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='amendments')

    def save(self, *args, **kwargs):
        if self.is_frozen and not self.pk:
            data_string = f"{self.injection_name}-{self.batch_number}-{self.date_administered}"
            self.record_hash = hashlib.sha256(data_string.encode('utf-8')).hexdigest()
        super().save(*args, **kwargs)

    def __str__(self):
        name = self.consultation.pet.name if self.consultation.pet else (self.consultation.livestock.name if self.consultation.livestock else "Unknown")
        return f"{self.injection_name} for {name}"

class DigitalPrescription(models.Model):
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='prescriptions')
    medications = models.JSONField() # Text array of medications and dosages
    issued_date = models.DateTimeField(auto_now_add=True)

    is_frozen = models.BooleanField(default=False)
    record_hash = models.CharField(max_length=64, blank=True, null=True)

    def save(self, *args, **kwargs):
        if self.is_frozen and not self.pk:
            data_string = str(self.medications) + str(self.issued_date)
            self.record_hash = hashlib.sha256(data_string.encode('utf-8')).hexdigest()
        super().save(*args, **kwargs)

    def __str__(self):
        name = self.consultation.pet.name if self.consultation.pet else (self.consultation.livestock.name if self.consultation.livestock else "Unknown")
        return f"Prescription for {name}"

class DiagnosticMedia(models.Model):
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='media', null=True, blank=True)
    media_url = models.TextField() # Supports direct URLs or Base64 Data URLs for prototype
    media_type = models.CharField(max_length=50) # image/jpeg, application/pdf
    diagnostic_tags = models.JSONField(blank=True, null=True) # e.g. ["Thoracic X-ray"]
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        pet_name = "Unknown"
        if self.consultation:
            if self.consultation.pet:
                pet_name = self.consultation.pet.name
            elif self.consultation.livestock:
                pet_name = self.consultation.livestock.name
        return f"Media for {pet_name}"

class AppointmentSlot(models.Model):
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='slots', limit_choices_to={'role': 'veterinarian'})
    date = models.DateField(null=True, blank=True)
    start_time = models.TimeField()
    end_time = models.TimeField()
    max_appointments = models.PositiveIntegerField(default=10)
    booked_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        date_str = str(self.date) if self.date else "Recurring Slot"
        return f"Dr. {self.vet.username} - {date_str} ({self.start_time} - {self.end_time})"


class VetScheduleDay(models.Model):
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='schedule_days', limit_choices_to={'role': 'veterinarian'})
    date = models.DateField()
    status = models.CharField(max_length=10, choices=[('holiday', 'Holiday')], default='holiday')
    description = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        unique_together = ('vet', 'date')

    def __str__(self):
        return f"Dr. {self.vet.username} - {self.date} is Holiday ({self.description})"


class Appointment(models.Model):
    STATUS_CHOICES = (
        ('Scheduled', 'Scheduled'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    )
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='appointments', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='appointments', null=True, blank=True)
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='vet_appointments', limit_choices_to={'role': 'veterinarian'})
    slot = models.ForeignKey(AppointmentSlot, on_delete=models.SET_NULL, null=True, blank=True, related_name='appointments')
    date = models.DateTimeField()
    reason = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Scheduled')
    created_at = models.DateTimeField(auto_now_add=True)
    queue_position = models.PositiveIntegerField(blank=True, null=True)
    appointment_notes = models.TextField(blank=True)

    @property
    def owner(self):
        """Derive owner from pet or livestock FK."""
        if self.pet:
            return self.pet.owner
        elif self.livestock:
            return self.livestock.owner
        return None

    def __str__(self):
        name = self.pet.name if self.pet else (self.livestock.name if self.livestock else "Unknown")
        return f"Appointment: {name} with Dr. {self.vet.username} on {self.date}"

class SelfReportedRecord(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='self_reports', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='self_reports', null=True, blank=True)
    title = models.CharField(max_length=255)
    date = models.DateField()
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        text_to_check = f"{self.title or ''} {self.description or ''}".lower()
        keywords = ['rabies', 'canine parvovirus', 'avian flu', 'h5n1', 'feline leukemia', 'zoonotic']
        matched_keyword = None
        for keyword in keywords:
            if keyword in text_to_check:
                matched_keyword = keyword.title()
                break
        
        if matched_keyword:
            from apps.citizens.models import SOSAlert
            owner = self.pet.owner if self.pet else (self.livestock.owner if self.livestock else None)
            zone = owner.zone if owner else ''
            if not zone:
                zone = 'Kollam Corporation'
            
            coord_mapping = {
                'Thiruvananthapuram Corporation': '8.5241,76.9366',
                'Kollam Corporation': '8.8932,76.6141',
                'Kochi Municipal Corporation': '9.9312,76.2673',
                'Thrissur Corporation': '10.5276,76.2144',
                'Kozhikode Corporation': '11.2588,75.7804',
                'Kannur Corporation': '11.8745,75.3704',
            }
            location_coords = coord_mapping.get(zone, '8.8932,76.6141')
            
            description = f"Self-Report: {matched_keyword}"
            if not SOSAlert.objects.filter(
                reporter=owner,
                alert_type='disease_report',
                animal_description=description
            ).exists():
                SOSAlert.objects.create(
                    reporter=owner,
                    alert_type='disease_report',
                    animal_description=description,
                    location=location_coords,
                    municipality=zone,
                    status='Pending'
                )

    def __str__(self):
        name = self.pet.name if self.pet else (self.livestock.name if self.livestock else "Unknown")
        return f"Self-Report: {self.title} for {name}"

class VaccinationSchedule(models.Model):
    TRACK_CHOICES = (
        ('puppy', 'Puppy Track'),
        ('kitten', 'Kitten Track'),
        ('cattle', 'Cattle Track'),
        ('small_ruminant', 'Small Ruminant Track'),
        ('poultry', 'Poultry Track'),
        ('equine', 'Equine Track'),
        ('custom', 'Custom Track'),
    )
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='vaccination_schedules', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='vaccination_schedules', null=True, blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='vaccination_schedules')
    animal_name = models.CharField(max_length=100)
    animal_type = models.CharField(max_length=50)
    gender = models.CharField(max_length=20, blank=True, null=True)
    date_of_birth = models.DateField()
    track = models.CharField(max_length=20, choices=TRACK_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Schedule for {self.animal_name} ({self.track})"

class VaccinationScheduleItem(models.Model):
    ITEM_TYPE_CHOICES = (
        ('injection', 'Injection'),
        ('deworming', 'Deworming'),
        ('annual', 'Annual Booster'),
        ('seasonal', 'Seasonal Alert'),
    )
    schedule = models.ForeignKey(VaccinationSchedule, on_delete=models.CASCADE, related_name='items')
    item_type = models.CharField(max_length=20, choices=ITEM_TYPE_CHOICES, default='injection')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    scheduled_date = models.DateField()
    is_completed = models.BooleanField(default=False)
    notification_sent = models.BooleanField(default=False)

    class Meta:
        ordering = ['scheduled_date']

    def __str__(self):
        return f"{self.title} on {self.scheduled_date}"

# --- Enterprise Veterinarian Module Extensions ---

class FollowUp(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    )
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='follow_ups', null=True, blank=True)
    appointment = models.ForeignKey(Appointment, on_delete=models.CASCADE, related_name='follow_ups', null=True, blank=True)
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='follow_ups')
    scheduled_date = models.DateTimeField()
    notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    reminder_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"FollowUp on {self.scheduled_date} with Dr. {self.vet.username}"

class PrescriptionTemplate(models.Model):
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='prescription_templates')
    name = models.CharField(max_length=255)
    medications = models.JSONField() # Template of medications and dosages
    diagnosis_tags = models.JSONField(blank=True, null=True) # E.g. ["Canine Parvovirus"]
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Template: {self.name}"

class VaccineBatch(models.Model):
    manufacturer = models.CharField(max_length=255)
    batch_number = models.CharField(max_length=100, unique=True)
    vaccine_name = models.CharField(max_length=255)
    expiry_date = models.DateField()
    stock_quantity = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.vaccine_name} - {self.batch_number}"

class MedicalAttachment(models.Model):
    CATEGORY_CHOICES = (
        ('X-Ray', 'X-Ray'),
        ('Ultrasound', 'Ultrasound'),
        ('Blood Test', 'Blood Test'),
        ('Laboratory', 'Laboratory'),
        ('Clinical Image', 'Clinical Image'),
        ('Voice Note', 'Voice Note'),
        ('Other', 'Other'),
    )
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='medical_attachments')
    file_url = models.TextField()
    file_type = models.CharField(max_length=100) # MIME type
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='Other')
    description = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.category} for Consultation {self.consultation.id}"

class ClinicalNote(models.Model):
    NOTE_TYPE_CHOICES = (
        ('SOAP', 'SOAP Note'),
        ('Observation', 'Clinical Observation'),
        ('Recommendation', 'Recommendation'),
    )
    consultation = models.ForeignKey(ConsultationLog, on_delete=models.CASCADE, related_name='clinical_notes')
    note_type = models.CharField(max_length=50, choices=NOTE_TYPE_CHOICES, default='Observation')
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.note_type} for Consultation {self.consultation.id}"

class TreatmentProgress(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='treatment_progresses', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='treatment_progresses', null=True, blank=True)
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='managed_treatments')
    disease_name = models.CharField(max_length=255)
    start_date = models.DateField(auto_now_add=True)
    status = models.CharField(max_length=100, default='Ongoing')
    notes = models.TextField(blank=True)
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Treatment for {self.disease_name}"

class VeterinarianAvailability(models.Model):
    DAY_CHOICES = (
        (0, 'Monday'),
        (1, 'Tuesday'),
        (2, 'Wednesday'),
        (3, 'Thursday'),
        (4, 'Friday'),
        (5, 'Saturday'),
        (6, 'Sunday'),
    )
    vet = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='availabilities')
    day_of_week = models.IntegerField(choices=DAY_CHOICES)
    start_time = models.TimeField()
    end_time = models.TimeField()
    is_working_day = models.BooleanField(default=True)

    class Meta:
        unique_together = ('vet', 'day_of_week')

    def __str__(self):
        return f"Dr. {self.vet.username} - {self.get_day_of_week_display()}"
