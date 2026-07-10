from rest_framework import viewsets, permissions
from .models import (
    District, Municipality, PublicHealthRecord, DiseaseCluster,
    EmergencyIncident, EmergencyResponse, Inspection, InspectionReport,
    AuthorityNotification, BroadcastHistory, RiskZone, GISLayer,
    ShelterInspection, VeterinaryInspection
)
from .serializers import (
    DistrictSerializer, MunicipalitySerializer, PublicHealthRecordSerializer,
    DiseaseClusterSerializer, EmergencyIncidentSerializer, EmergencyResponseSerializer,
    InspectionSerializer, InspectionReportSerializer, AuthorityNotificationSerializer,
    BroadcastHistorySerializer, RiskZoneSerializer, GISLayerSerializer,
    ShelterInspectionSerializer, VeterinaryInspectionSerializer
)

class IsCivicAuthorityOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        return request.user.role in ['civic_authority', 'admin']

class DistrictViewSet(viewsets.ModelViewSet):
    queryset = District.objects.all()
    serializer_class = DistrictSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class MunicipalityViewSet(viewsets.ModelViewSet):
    queryset = Municipality.objects.all()
    serializer_class = MunicipalitySerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class PublicHealthRecordViewSet(viewsets.ModelViewSet):
    queryset = PublicHealthRecord.objects.all()
    serializer_class = PublicHealthRecordSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class DiseaseClusterViewSet(viewsets.ModelViewSet):
    queryset = DiseaseCluster.objects.all()
    serializer_class = DiseaseClusterSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class EmergencyIncidentViewSet(viewsets.ModelViewSet):
    queryset = EmergencyIncident.objects.all()
    serializer_class = EmergencyIncidentSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class EmergencyResponseViewSet(viewsets.ModelViewSet):
    queryset = EmergencyResponse.objects.all()
    serializer_class = EmergencyResponseSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class InspectionViewSet(viewsets.ModelViewSet):
    queryset = Inspection.objects.all()
    serializer_class = InspectionSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class InspectionReportViewSet(viewsets.ModelViewSet):
    queryset = InspectionReport.objects.all()
    serializer_class = InspectionReportSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class AuthorityNotificationViewSet(viewsets.ModelViewSet):
    queryset = AuthorityNotification.objects.all()
    serializer_class = AuthorityNotificationSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class BroadcastHistoryViewSet(viewsets.ModelViewSet):
    queryset = BroadcastHistory.objects.all()
    serializer_class = BroadcastHistorySerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class RiskZoneViewSet(viewsets.ModelViewSet):
    queryset = RiskZone.objects.all()
    serializer_class = RiskZoneSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class GISLayerViewSet(viewsets.ModelViewSet):
    queryset = GISLayer.objects.all()
    serializer_class = GISLayerSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class ShelterInspectionViewSet(viewsets.ModelViewSet):
    queryset = ShelterInspection.objects.all()
    serializer_class = ShelterInspectionSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]

class VeterinaryInspectionViewSet(viewsets.ModelViewSet):
    queryset = VeterinaryInspection.objects.all()
    serializer_class = VeterinaryInspectionSerializer
    permission_classes = [IsCivicAuthorityOrAdmin]
