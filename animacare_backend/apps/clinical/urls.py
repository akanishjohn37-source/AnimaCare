from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    AppointmentViewSet, ConsultationLogViewSet, SelfReportedRecordViewSet, 
    AppointmentSlotViewSet, VetScheduleDayViewSet, VaccinationScheduleViewSet,
    FollowUpViewSet, PrescriptionTemplateViewSet, VaccineBatchViewSet,
    MedicalAttachmentViewSet, ClinicalNoteViewSet, TreatmentProgressViewSet,
    VeterinarianAvailabilityViewSet
)

router = DefaultRouter()
router.register(r'appointments', AppointmentViewSet)
router.register(r'consultations', ConsultationLogViewSet)
router.register(r'self-reports', SelfReportedRecordViewSet)
router.register(r'slots', AppointmentSlotViewSet)
router.register(r'schedule-days', VetScheduleDayViewSet)
router.register(r'vaccination-schedules', VaccinationScheduleViewSet)
router.register(r'follow-ups', FollowUpViewSet)
router.register(r'prescription-templates', PrescriptionTemplateViewSet)
router.register(r'vaccine-batches', VaccineBatchViewSet)
router.register(r'medical-attachments', MedicalAttachmentViewSet)
router.register(r'clinical-notes', ClinicalNoteViewSet)
router.register(r'treatment-progress', TreatmentProgressViewSet)
router.register(r'vet-availabilities', VeterinarianAvailabilityViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
