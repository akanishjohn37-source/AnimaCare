from django.db import models
from django.conf import settings
from apps.users.models import User, ShelterAdminProfile, VeterinarianProfile

class District(models.Model):
    name = models.CharField(max_length=255, unique=True)
    population = models.PositiveIntegerField(default=0)
    area_sq_km = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class Municipality(models.Model):
    name = models.CharField(max_length=255)
    district = models.ForeignKey(District, on_delete=models.CASCADE, related_name='municipalities')
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=50, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.district.name})"

class PublicHealthRecord(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField()
    municipality = models.ForeignKey(Municipality, on_delete=models.SET_NULL, null=True, blank=True)
    date_recorded = models.DateField(auto_now_add=True)
    reported_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    def __str__(self):
        return self.title

class DiseaseCluster(models.Model):
    disease_name = models.CharField(max_length=255)
    severity = models.CharField(max_length=50, choices=[('Low', 'Low'), ('Medium', 'Medium'), ('High', 'High'), ('Critical', 'Critical')])
    municipality = models.ForeignKey(Municipality, on_delete=models.CASCADE)
    active_cases = models.PositiveIntegerField(default=0)
    resolved_cases = models.PositiveIntegerField(default=0)
    start_date = models.DateField(auto_now_add=True)
    status = models.CharField(max_length=50, default='Active')

    def __str__(self):
        return f"{self.disease_name} Cluster in {self.municipality.name}"

class EmergencyIncident(models.Model):
    incident_type = models.CharField(max_length=255)
    description = models.TextField()
    location_lat = models.FloatField(null=True, blank=True)
    location_lng = models.FloatField(null=True, blank=True)
    status = models.CharField(max_length=50, default='Pending')
    reported_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return self.incident_type

class EmergencyResponse(models.Model):
    incident = models.ForeignKey(EmergencyIncident, on_delete=models.CASCADE, related_name='responses')
    responder = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    action_taken = models.TextField()
    response_time = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Response to {self.incident.incident_type}"

class Inspection(models.Model):
    INSPECTION_TYPES = (
        ('Shelter', 'Shelter'),
        ('Veterinary', 'Veterinary Clinic'),
    )
    title = models.CharField(max_length=255)
    inspection_type = models.CharField(max_length=50, choices=INSPECTION_TYPES)
    inspector = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='inspections')
    scheduled_date = models.DateField()
    status = models.CharField(max_length=50, default='Scheduled')
    
    def __str__(self):
        return self.title

class ShelterInspection(models.Model):
    inspection = models.OneToOneField(Inspection, on_delete=models.CASCADE)
    shelter = models.ForeignKey(ShelterAdminProfile, on_delete=models.CASCADE)
    compliance_score = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"Inspection for {self.shelter.shelter_name}"

class VeterinaryInspection(models.Model):
    inspection = models.OneToOneField(Inspection, on_delete=models.CASCADE)
    veterinarian = models.ForeignKey(VeterinarianProfile, on_delete=models.CASCADE)
    compliance_score = models.PositiveIntegerField(default=0)

    def __str__(self):
        return f"Inspection for {self.veterinarian.user.get_full_name()}"

class InspectionReport(models.Model):
    inspection = models.ForeignKey(Inspection, on_delete=models.CASCADE, related_name='reports')
    report_details = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Report for {self.inspection.title}"

class AuthorityNotification(models.Model):
    category = models.CharField(max_length=100)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    recipient = models.ForeignKey(User, on_delete=models.CASCADE)

    def __str__(self):
        return f"{self.category} Notification"

class BroadcastHistory(models.Model):
    category = models.CharField(max_length=100)
    message = models.TextField()
    target_audience = models.CharField(max_length=255)
    sent_at = models.DateTimeField(auto_now_add=True)
    sent_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    def __str__(self):
        return f"Broadcast: {self.category}"

class RiskZone(models.Model):
    name = models.CharField(max_length=255)
    risk_level = models.CharField(max_length=50)
    polygon_coordinates = models.JSONField() # List of lat/lng pairs
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

class GISLayer(models.Model):
    name = models.CharField(max_length=255)
    layer_type = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    metadata = models.JSONField(blank=True, default=dict)

    def __str__(self):
        return self.name
