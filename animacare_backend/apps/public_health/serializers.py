from rest_framework import serializers
from .models import (
    District, Municipality, PublicHealthRecord, DiseaseCluster,
    EmergencyIncident, EmergencyResponse, Inspection, InspectionReport,
    AuthorityNotification, BroadcastHistory, RiskZone, GISLayer,
    ShelterInspection, VeterinaryInspection
)

class DistrictSerializer(serializers.ModelSerializer):
    class Meta:
        model = District
        fields = '__all__'

class MunicipalitySerializer(serializers.ModelSerializer):
    district_name = serializers.CharField(source='district.name', read_only=True)
    class Meta:
        model = Municipality
        fields = '__all__'

class PublicHealthRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicHealthRecord
        fields = '__all__'

class DiseaseClusterSerializer(serializers.ModelSerializer):
    municipality_name = serializers.CharField(source='municipality.name', read_only=True)
    class Meta:
        model = DiseaseCluster
        fields = '__all__'

class EmergencyIncidentSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyIncident
        fields = '__all__'

class EmergencyResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyResponse
        fields = '__all__'

class InspectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Inspection
        fields = '__all__'

class InspectionReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = InspectionReport
        fields = '__all__'

class AuthorityNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuthorityNotification
        fields = '__all__'

class BroadcastHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = BroadcastHistory
        fields = '__all__'

class RiskZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiskZone
        fields = '__all__'

class GISLayerSerializer(serializers.ModelSerializer):
    class Meta:
        model = GISLayer
        fields = '__all__'

class ShelterInspectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShelterInspection
        fields = '__all__'

class VeterinaryInspectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = VeterinaryInspection
        fields = '__all__'
