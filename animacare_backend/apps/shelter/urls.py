from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ShelterViewSet, AnimalInventoryViewSet, AdoptionApplicationViewSet,
    VolunteerViewSet, VolunteerTaskViewSet, DonationViewSet, DonationReceiptViewSet,
    FeedingScheduleViewSet, QuarantineRecordViewSet, AnimalHealthLogViewSet,
    AnimalTransferViewSet, FosterCareViewSet, ShelterInventoryViewSet,
    CageAllocationViewSet, AnimalGalleryViewSet, ShelterGalleryViewSet,
    AdoptionFollowUpViewSet
)

router = DefaultRouter()
router.register(r'shelters', ShelterViewSet)
router.register(r'inventory', AnimalInventoryViewSet)
router.register(r'applications', AdoptionApplicationViewSet)
router.register(r'volunteers', VolunteerViewSet)
router.register(r'volunteer-tasks', VolunteerTaskViewSet)
router.register(r'donations', DonationViewSet)
router.register(r'donation-receipts', DonationReceiptViewSet)
router.register(r'feeding-schedules', FeedingScheduleViewSet)
router.register(r'quarantine-records', QuarantineRecordViewSet)
router.register(r'animal-health-logs', AnimalHealthLogViewSet)
router.register(r'animal-transfers', AnimalTransferViewSet)
router.register(r'foster-cares', FosterCareViewSet)
router.register(r'shelter-inventory', ShelterInventoryViewSet)
router.register(r'cage-allocations', CageAllocationViewSet)
router.register(r'animal-galleries', AnimalGalleryViewSet)
router.register(r'shelter-galleries', ShelterGalleryViewSet)
router.register(r'adoption-follow-ups', AdoptionFollowUpViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
