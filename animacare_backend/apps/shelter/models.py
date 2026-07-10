from django.db import models
# pyrefly: ignore [missing-import]
from apps.users.models import User

class Shelter(models.Model):
    name = models.CharField(max_length=255)
    tax_id = models.CharField(max_length=50, unique=True)
    address = models.TextField()
    location = models.CharField(max_length=255) # Replaced PointField with CharField for local dev without GDAL
    admin = models.OneToOneField(User, on_delete=models.CASCADE, related_name='authorized_shelter', limit_choices_to={'role': 'shelter_admin'})
    is_verified = models.BooleanField(default=False)
    
    def __str__(self):
        return self.name

class AnimalInventory(models.Model):
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='animals')
    name = models.CharField(max_length=100)
    species = models.CharField(max_length=50) # Dog, Cat, etc.
    breed = models.CharField(max_length=100, blank=True, null=True)
    age = models.CharField(max_length=50, blank=True, null=True)
    behavioral_traits = models.TextField(blank=True)
    medical_triage_status = models.CharField(max_length=50) # e.g., Healthy, Needs Surgery, Quarantine
    intake_date = models.DateField(auto_now_add=True)
    found_location = models.CharField(max_length=255, blank=True)
    kennel_zone_id = models.CharField(max_length=50)
    is_adopted = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    is_suspended = models.BooleanField(default=False) # For Super-Admin Moderation
    listing_type = models.CharField(max_length=20, default='Adopt', choices=[('Adopt', 'Adopt'), ('Sell', 'Sell'), ('Donate', 'Donate')])
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    media_url = models.TextField(blank=True, null=True) # Supports S3 URL or Base64 Data URL
    
    def __str__(self):
        return f"{self.name} ({self.species})"

class AdoptionApplication(models.Model):
    STATUS_CHOICES = (
        ('Pending', 'Pending'),
        ('Under Review', 'Under Review'),
        ('Interview Scheduled', 'Interview Scheduled'),
        ('Approved', 'Approved'),
        ('Accepted', 'Accepted'),  # Applicant confirmed they want the pet
        ('Rejected', 'Rejected'),
        ('Cancelled', 'Cancelled'),
    )
    applicant = models.ForeignKey(User, on_delete=models.CASCADE, related_name='adoption_applications', limit_choices_to={'role': 'citizen'})
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='applications')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='Pending')
    applicant_confirmed = models.BooleanField(default=False)  # Whether applicant accepted/rejected after approval
    feedback = models.TextField(blank=True, null=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return f"Application by {self.applicant.username} for {self.animal.name}"

class Volunteer(models.Model):
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='volunteers')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='volunteer_profiles', blank=True, null=True)
    name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=20)
    skills = models.TextField(blank=True)
    availability = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=50, default='Active')
    joined_date = models.DateField(auto_now_add=True)

class VolunteerTask(models.Model):
    volunteer = models.ForeignKey(Volunteer, on_delete=models.CASCADE, related_name='tasks')
    task_name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    assigned_date = models.DateField()
    due_date = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=50, default='Pending')

class Donation(models.Model):
    DONATION_TYPES = (
        ('Cash', 'Cash'),
        ('Food', 'Food'),
        ('Medicine', 'Medicine'),
        ('Equipment', 'Equipment'),
        ('Other', 'Other'),
    )
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='donations')
    donor_name = models.CharField(max_length=100)
    donor_email = models.EmailField(blank=True, null=True)
    donor_phone = models.CharField(max_length=20, blank=True, null=True)
    donation_type = models.CharField(max_length=50, choices=DONATION_TYPES)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    item_description = models.TextField(blank=True)
    date = models.DateField(auto_now_add=True)
    is_anonymous = models.BooleanField(default=False)

class DonationReceipt(models.Model):
    donation = models.OneToOneField(Donation, on_delete=models.CASCADE, related_name='receipt')
    receipt_number = models.CharField(max_length=100, unique=True)
    issued_date = models.DateField(auto_now_add=True)
    pdf_url = models.TextField(blank=True, null=True)

class FeedingSchedule(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='feeding_schedules')
    food_type = models.CharField(max_length=100)
    quantity = models.CharField(max_length=50)
    feeding_time = models.TimeField()
    notes = models.TextField(blank=True)
    assigned_caretaker = models.CharField(max_length=100, blank=True)

class QuarantineRecord(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='quarantine_records')
    reason = models.CharField(max_length=200)
    start_date = models.DateField()
    end_date = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=50, default='Active')
    notes = models.TextField(blank=True)

class AnimalHealthLog(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='health_logs')
    log_date = models.DateField(auto_now_add=True)
    weight = models.CharField(max_length=20, blank=True, null=True)
    temperature = models.CharField(max_length=20, blank=True, null=True)
    observations = models.TextField(blank=True)
    veterinarian_notes = models.TextField(blank=True)

class AnimalTransfer(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='transfers')
    from_shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='outgoing_transfers')
    to_shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='incoming_transfers')
    transfer_date = models.DateField()
    reason = models.TextField(blank=True)
    status = models.CharField(max_length=50, default='Pending')
    vehicle_details = models.CharField(max_length=200, blank=True)

class FosterCare(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='foster_records')
    foster_parent_name = models.CharField(max_length=100)
    foster_parent_phone = models.CharField(max_length=20)
    foster_parent_email = models.EmailField(blank=True, null=True)
    address = models.TextField()
    start_date = models.DateField()
    expected_end_date = models.DateField(blank=True, null=True)
    status = models.CharField(max_length=50, default='Active')
    notes = models.TextField(blank=True)

class ShelterInventory(models.Model):
    ITEM_TYPES = (
        ('Food', 'Food'),
        ('Medicine', 'Medicine'),
        ('Equipment', 'Equipment'),
        ('Other', 'Other'),
    )
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='inventory_items')
    item_name = models.CharField(max_length=100)
    item_type = models.CharField(max_length=50, choices=ITEM_TYPES)
    quantity = models.IntegerField(default=0)
    unit = models.CharField(max_length=50)
    low_stock_threshold = models.IntegerField(default=5)
    last_updated = models.DateTimeField(auto_now=True)

class CageAllocation(models.Model):
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='cages')
    cage_number = models.CharField(max_length=50)
    cage_type = models.CharField(max_length=50)
    animal = models.OneToOneField(AnimalInventory, on_delete=models.SET_NULL, null=True, blank=True, related_name='allocated_cage')
    status = models.CharField(max_length=50, default='Available')

class AnimalGallery(models.Model):
    animal = models.ForeignKey(AnimalInventory, on_delete=models.CASCADE, related_name='gallery')
    media_url = models.TextField()
    media_type = models.CharField(max_length=20, default='Image')
    caption = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

class ShelterGallery(models.Model):
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name='gallery')
    media_url = models.TextField()
    caption = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

class AdoptionFollowUp(models.Model):
    adoption = models.ForeignKey(AdoptionApplication, on_delete=models.CASCADE, related_name='follow_ups')
    follow_up_date = models.DateField()
    status = models.CharField(max_length=50, default='Scheduled')
    notes = models.TextField(blank=True)
