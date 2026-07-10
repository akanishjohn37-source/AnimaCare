from rest_framework import serializers
from .models import (
    ConsultationLog, VaccinationLog, DigitalPrescription, DiagnosticMedia,
    Appointment, SelfReportedRecord, VaccinationSchedule, VaccinationScheduleItem,
    AppointmentSlot, VetScheduleDay, FollowUp, PrescriptionTemplate,
    VaccineBatch, MedicalAttachment, ClinicalNote, TreatmentProgress, VeterinarianAvailability
)
from apps.citizens.serializers import PetSerializer, LivestockSerializer

class AppointmentSlotSerializer(serializers.ModelSerializer):
    vet_name = serializers.CharField(source='vet.username', read_only=True)
    available_slots = serializers.SerializerMethodField()

    class Meta:
        model = AppointmentSlot
        fields = '__all__'
        read_only_fields = ['vet', 'booked_count']

    def get_available_slots(self, obj):
        return max(0, obj.max_appointments - obj.booked_count)

class VetScheduleDaySerializer(serializers.ModelSerializer):
    vet_name = serializers.CharField(source='vet.username', read_only=True)

    class Meta:
        model = VetScheduleDay
        fields = '__all__'
        read_only_fields = ['vet']

class VaccinationLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = VaccinationLog
        fields = '__all__'

class DigitalPrescriptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = DigitalPrescription
        fields = '__all__'

class DiagnosticMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiagnosticMedia
        fields = '__all__'

class ConsultationLogSerializer(serializers.ModelSerializer):
    vaccinations = VaccinationLogSerializer(many=True, read_only=True)
    prescriptions = DigitalPrescriptionSerializer(many=True, read_only=True)
    media = DiagnosticMediaSerializer(many=True, read_only=True)
    vet_name = serializers.CharField(source='attending_vet.username', read_only=True)
    
    # Extra write-only fields for clinical workflow integration
    appointment_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    follow_up_date = serializers.CharField(write_only=True, required=False, allow_null=True)
    follow_up_notes = serializers.CharField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = ConsultationLog
        fields = '__all__'
        read_only_fields = ['attending_vet']


class AppointmentSerializer(serializers.ModelSerializer):
    pet_detail = PetSerializer(source='pet', read_only=True)
    livestock_detail = LivestockSerializer(source='livestock', read_only=True)
    vet_name = serializers.CharField(source='vet.username', read_only=True)
    owner_name = serializers.SerializerMethodField()
    slot_detail = AppointmentSlotSerializer(source='slot', read_only=True)

    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = []

    def get_owner_name(self, obj):
        owner = obj.owner
        return owner.username if owner else None

    def validate(self, attrs):
        slot = attrs.get('slot')
        if slot:
            if attrs.get('vet') and attrs.get('vet') != slot.vet:
                raise serializers.ValidationError("Selected veterinarian does not match the slot's veterinarian.")
            if not slot.is_active:
                raise serializers.ValidationError("This slot is inactive.")

            appt_datetime = attrs.get('date')
            if not appt_datetime:
                raise serializers.ValidationError("Appointment date is required.")

            from django.utils import timezone
            if timezone.is_naive(appt_datetime):
                appt_datetime = timezone.make_aware(appt_datetime)

            if appt_datetime < timezone.localtime(timezone.now()):
                raise serializers.ValidationError("This slot has already expired.")

            if VetScheduleDay.objects.filter(vet=slot.vet, date=appt_datetime.date(), status='holiday').exists():
                raise serializers.ValidationError("The veterinarian has a holiday on this day.")

            # Calculate dynamic booked count for recurring slots
            booked_count = Appointment.objects.filter(
                slot=slot,
                date__date=appt_datetime.date(),
                status='Scheduled'
            ).count()
            if booked_count >= slot.max_appointments:
                raise serializers.ValidationError("This appointment slot is already fully booked.")

            attrs['vet'] = slot.vet
            attrs['date'] = appt_datetime

        return attrs


class SelfReportedRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = SelfReportedRecord
        fields = '__all__'


class VaccinationScheduleItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = VaccinationScheduleItem
        fields = '__all__'


class VaccinationScheduleSerializer(serializers.ModelSerializer):
    items = VaccinationScheduleItemSerializer(many=True, read_only=True)

    class Meta:
        model = VaccinationSchedule
        fields = '__all__'
        read_only_fields = ['owner', 'track']

class FollowUpSerializer(serializers.ModelSerializer):
    vet_name = serializers.CharField(source='vet.username', read_only=True)
    patient_name = serializers.SerializerMethodField()
    owner_name = serializers.SerializerMethodField()

    class Meta:
        model = FollowUp
        fields = '__all__'
        read_only_fields = ['vet']

    def get_patient_name(self, obj):
        if obj.appointment:
            pet = obj.appointment.pet
            livestock = obj.appointment.livestock
            return pet.name if pet else (livestock.name if livestock else None)
        if obj.consultation:
            pet = obj.consultation.pet
            livestock = obj.consultation.livestock
            return pet.name if pet else (livestock.name if livestock else None)
        return "Unknown"

    def get_owner_name(self, obj):
        if obj.appointment:
            owner = obj.appointment.owner
            return owner.username if owner else None
        if obj.consultation:
            owner = obj.consultation.pet.owner if obj.consultation.pet else (obj.consultation.livestock.owner if obj.consultation.livestock else None)
            return owner.username if owner else None
        return None

class PrescriptionTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionTemplate
        fields = '__all__'
        read_only_fields = ['vet']

class VaccineBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = VaccineBatch
        fields = '__all__'

class MedicalAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = MedicalAttachment
        fields = '__all__'

class ClinicalNoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClinicalNote
        fields = '__all__'

class TreatmentProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = TreatmentProgress
        fields = '__all__'
        read_only_fields = ['vet']

class VeterinarianAvailabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = VeterinarianAvailability
        fields = '__all__'
        read_only_fields = ['vet']
