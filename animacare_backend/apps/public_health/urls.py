from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ZoonoticHeatmapView, BroadcastAlertView, PublicHealthAnalyticsView, MLPredictionView
from .api_views import (
    DistrictViewSet, MunicipalityViewSet, PublicHealthRecordViewSet, DiseaseClusterViewSet,
    EmergencyIncidentViewSet, EmergencyResponseViewSet, InspectionViewSet, InspectionReportViewSet,
    AuthorityNotificationViewSet, BroadcastHistoryViewSet, RiskZoneViewSet, GISLayerViewSet,
    ShelterInspectionViewSet, VeterinaryInspectionViewSet
)

router = DefaultRouter()
router.register(r'districts', DistrictViewSet)
router.register(r'municipalities', MunicipalityViewSet)
router.register(r'health-records', PublicHealthRecordViewSet)
router.register(r'disease-clusters', DiseaseClusterViewSet)
router.register(r'emergencies', EmergencyIncidentViewSet)
router.register(r'emergency-responses', EmergencyResponseViewSet)
router.register(r'inspections', InspectionViewSet)
router.register(r'inspection-reports', InspectionReportViewSet)
router.register(r'notifications', AuthorityNotificationViewSet)
router.register(r'broadcast-history', BroadcastHistoryViewSet)
router.register(r'risk-zones', RiskZoneViewSet)
router.register(r'gis-layers', GISLayerViewSet)
router.register(r'shelter-inspections', ShelterInspectionViewSet)
router.register(r'vet-inspections', VeterinaryInspectionViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('heatmap/', ZoonoticHeatmapView.as_view(), name='zoonotic-heatmap'),
    path('broadcast/', BroadcastAlertView.as_view(), name='civic-broadcast'),
    path('analytics/', PublicHealthAnalyticsView.as_view(), name='health-analytics'),
    path('ml-predictions/', MLPredictionView.as_view(), name='ml-predictions'),
]
