from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    SOSAlertViewSet, PetViewSet, LivestockViewSet, AIImageBreedAnalysisView,
    PetInsuranceViewSet, PetGalleryViewSet, MedicationScheduleViewSet, EmergencyContactViewSet
)

router = DefaultRouter()
router.register(r'sos', SOSAlertViewSet)
router.register(r'pets', PetViewSet)
router.register(r'livestocks', LivestockViewSet)
router.register(r'insurance', PetInsuranceViewSet)
router.register(r'gallery', PetGalleryViewSet)
router.register(r'medications', MedicationScheduleViewSet)
router.register(r'emergency-contacts', EmergencyContactViewSet)

urlpatterns = [
    path('analyze-photo/', AIImageBreedAnalysisView.as_view(), name='analyze-photo'),
    path('', include(router.urls)),
]


