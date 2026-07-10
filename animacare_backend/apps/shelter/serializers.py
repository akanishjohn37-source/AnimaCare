from rest_framework import serializers
from .models import AnimalInventory, Shelter, AdoptionApplication

class ShelterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shelter
        fields = '__all__'

class AnimalInventorySerializer(serializers.ModelSerializer):
    shelter_name = serializers.CharField(source='shelter.name', read_only=True)
    class Meta:
        model = AnimalInventory
        fields = '__all__'
        read_only_fields = ('shelter',)

class AdoptionApplicationSerializer(serializers.ModelSerializer):
    animal_detail = AnimalInventorySerializer(source='animal', read_only=True)
    applicant_name = serializers.CharField(source='applicant.username', read_only=True)
    applicant_email = serializers.EmailField(source='applicant.email', read_only=True)
    applicant_address = serializers.CharField(source='applicant.address', read_only=True)

    class Meta:
        model = AdoptionApplication
        fields = ['id', 'applicant', 'applicant_name', 'applicant_email', 'applicant_address', 'animal', 'animal_detail', 'status', 'applicant_confirmed', 'feedback', 'timestamp']
        read_only_fields = ('applicant',)

from .models import (
    Volunteer, VolunteerTask, Donation, DonationReceipt, FeedingSchedule, QuarantineRecord,
    AnimalHealthLog, AnimalTransfer, FosterCare, ShelterInventory, CageAllocation,
    AnimalGallery, ShelterGallery, AdoptionFollowUp
)

class VolunteerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Volunteer
        fields = '__all__'

class VolunteerTaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = VolunteerTask
        fields = '__all__'

class DonationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Donation
        fields = '__all__'

class DonationReceiptSerializer(serializers.ModelSerializer):
    class Meta:
        model = DonationReceipt
        fields = '__all__'

class FeedingScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeedingSchedule
        fields = '__all__'

class QuarantineRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuarantineRecord
        fields = '__all__'

class AnimalHealthLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnimalHealthLog
        fields = '__all__'

class AnimalTransferSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnimalTransfer
        fields = '__all__'

class FosterCareSerializer(serializers.ModelSerializer):
    class Meta:
        model = FosterCare
        fields = '__all__'

class ShelterInventorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ShelterInventory
        fields = '__all__'

class CageAllocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = CageAllocation
        fields = '__all__'

class AnimalGallerySerializer(serializers.ModelSerializer):
    class Meta:
        model = AnimalGallery
        fields = '__all__'

class ShelterGallerySerializer(serializers.ModelSerializer):
    class Meta:
        model = ShelterGallery
        fields = '__all__'

class AdoptionFollowUpSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdoptionFollowUp
        fields = '__all__'
