from django.db import models
from apps.users.models import User

class Pet(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='pets')
    name = models.CharField(max_length=100)
    species = models.CharField(max_length=50) # Dog, Cat, etc.
    breed = models.CharField(max_length=100, blank=True, null=True)
    health_status = models.CharField(max_length=100, default='Healthy')
    gender = models.CharField(max_length=50, blank=True, null=True)
    dob = models.DateField(blank=True, null=True)
    media_url = models.TextField(blank=True, null=True) # Allows Base64 string fallback
    
    # New Profile Enhancement Fields
    microchip_info = models.CharField(max_length=255, blank=True, null=True)
    allergies = models.TextField(blank=True, null=True)
    chronic_diseases = models.TextField(blank=True, null=True)
    growth_weight_history = models.JSONField(default=list, blank=True)

    # Owner-Pet Binding Verification (Engine 4)
    ownership_verified = models.BooleanField(default=False)
    ownership_verified_at = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f"{self.name} ({self.species})"
    
class FarmLocation(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='farm_locations')
    name = models.CharField(max_length=255)

    def __str__(self):
        return f"{self.name} (Owner: {self.owner.username})"

class Livestock(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='livestocks', null=True, blank=True)
    name = models.CharField(max_length=100, default='', blank=True)
    species = models.CharField(max_length=50, default='', blank=True) # Bovine, Poultry, etc.
    livestock_type = models.CharField(max_length=100, default='', blank=True) # e.g. Poultry, Cattle, Sheep
    farm_location = models.CharField(max_length=255, blank=True, null=True)
    health_status = models.CharField(max_length=100, default='Healthy')
    gender = models.CharField(max_length=50, blank=True, null=True)
    dob = models.DateField(blank=True, null=True)
    media_url = models.TextField(blank=True, null=True) # Allows Base64 string fallback
    
    # New Profile Enhancement Fields
    microchip_info = models.CharField(max_length=255, blank=True, null=True)
    allergies = models.TextField(blank=True, null=True)
    chronic_diseases = models.TextField(blank=True, null=True)
    growth_weight_history = models.JSONField(default=list, blank=True)

    # Owner-Pet Binding Verification (Engine 4)
    ownership_verified = models.BooleanField(default=False)
    ownership_verified_at = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f"Livestock: {self.name} ({self.livestock_type}) - Location: {self.farm_location}"

class SOSAlert(models.Model):
    STATUS_CHOICES = [
        ('Pending', 'Pending'),
        ('Accepted', 'Accepted'),
        ('Resolved', 'Resolved'),
    ]
    
    ALERT_TYPE_CHOICES = [
        ('rescue', 'Rescue Needed'),
        ('disease_report', 'Disease Sighted'),
    ]
    
    reporter = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sos_alerts')
    alert_type = models.CharField(max_length=20, choices=ALERT_TYPE_CHOICES, default='rescue')
    animal_description = models.TextField(blank=True, null=True)
    location = models.CharField(max_length=255) 
    timestamp = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='Pending')
    assigned_shelter = models.ForeignKey('shelter.Shelter', on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_missions')
    is_resolved = models.BooleanField(default=False)
    municipality = models.CharField(max_length=255, blank=True, default='')
    
    def __str__(self):
        return f"SOS by {self.reporter.username} ({self.status}) at {self.timestamp}"


class RescueUpdate(models.Model):
    STATUS_CHOICES = [
        ('Accepted', 'Mission Accepted'),
        ('En Route', 'En Route to Location'),
        ('Arrived', 'Arrived at Site'),
        ('Securing', 'Securing Animal'),
        ('First Aid', 'First Aid Administered'),
        ('Transporting', 'Transporting to Shelter'),
        ('Arrived at Shelter', 'Arrived at Shelter Facility'),
        ('Resolved', 'Rescue Completed'),
    ]

    sos_alert = models.ForeignKey(SOSAlert, on_delete=models.CASCADE, related_name='rescue_updates')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Accepted')
    details = models.TextField(blank=True, null=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name='rescue_updates')

    def __str__(self):
        return f"Update for SOS {self.sos_alert.id} ({self.status}) at {self.timestamp}"


class PetInsurance(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='insurance', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='insurance', null=True, blank=True)
    provider = models.CharField(max_length=255)
    policy_number = models.CharField(max_length=100)
    coverage_details = models.TextField(blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.provider} — {self.policy_number}"


class PetGallery(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='gallery', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='gallery', null=True, blank=True)
    image_url = models.TextField()  # supports base64 or relative url
    caption = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Gallery item for {self.pet.name if self.pet else (self.livestock.name if self.livestock else 'Unknown')}"


class MedicationSchedule(models.Model):
    pet = models.ForeignKey(Pet, on_delete=models.CASCADE, related_name='medication_schedules', null=True, blank=True)
    livestock = models.ForeignKey(Livestock, on_delete=models.CASCADE, related_name='medication_schedules', null=True, blank=True)
    medication_name = models.CharField(max_length=255)
    dosage = models.CharField(max_length=100)
    frequency = models.CharField(max_length=100)  # Daily, Weekly, etc.
    start_date = models.DateField()
    end_date = models.DateField()
    time = models.TimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    def __str__(self):
        return f"{self.medication_name} - {self.dosage}"


class EmergencyContact(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='emergency_contacts')
    name = models.CharField(max_length=255)
    relationship = models.CharField(max_length=100)  # e.g., Family Contact, Personal Veterinarian, Nearby Shelter
    phone_number = models.CharField(max_length=20)
    email = models.CharField(max_length=100, blank=True)
    address = models.TextField(blank=True)

    def __str__(self):
        return f"{self.name} ({self.relationship})"


