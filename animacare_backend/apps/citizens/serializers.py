from rest_framework import serializers
from .models import (
    SOSAlert, Pet, Livestock, RescueUpdate,
    PetInsurance, PetGallery, MedicationSchedule, EmergencyContact
)

class RescueUpdateSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.username', read_only=True)
    author_role = serializers.CharField(source='author.role', read_only=True)

    class Meta:
        model = RescueUpdate
        fields = ['id', 'sos_alert', 'status', 'details', 'timestamp', 'author', 'author_name', 'author_role']
        read_only_fields = ['author']

class SOSAlertSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source='reporter.username', read_only=True)
    assigned_shelter_name = serializers.CharField(source='assigned_shelter.name', read_only=True)
    rescue_updates = RescueUpdateSerializer(many=True, read_only=True)
    
    class Meta:
        model = SOSAlert
        fields = [
            'id', 'reporter', 'reporter_name', 'animal_description', 'location', 
            'timestamp', 'status', 'assigned_shelter', 'assigned_shelter_name', 
            'is_resolved', 'alert_type', 'municipality', 'rescue_updates'
        ]


class PetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pet
        fields = '__all__'
        read_only_fields = ('owner', 'health_status')

class LivestockSerializer(serializers.ModelSerializer):
    class Meta:
        model = Livestock
        fields = '__all__'
        read_only_fields = ('owner', 'health_status')


class PetInsuranceSerializer(serializers.ModelSerializer):
    class Meta:
        model = PetInsurance
        fields = '__all__'


class PetGallerySerializer(serializers.ModelSerializer):
    class Meta:
        model = PetGallery
        fields = '__all__'


class MedicationScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = MedicationSchedule
        fields = '__all__'


class EmergencyContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyContact
        fields = '__all__'
        read_only_fields = ('owner',)

