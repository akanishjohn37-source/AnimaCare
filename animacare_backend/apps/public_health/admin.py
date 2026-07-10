from django.contrib import admin
from .models import (
    District, Municipality, PublicHealthRecord, DiseaseCluster,
    EmergencyIncident, EmergencyResponse, Inspection, InspectionReport,
    AuthorityNotification, BroadcastHistory, RiskZone, GISLayer,
    ShelterInspection, VeterinaryInspection
)

@admin.register(District)
class DistrictAdmin(admin.ModelAdmin):
    list_display = ('name', 'population', 'area_sq_km', 'created_at')

@admin.register(Municipality)
class MunicipalityAdmin(admin.ModelAdmin):
    list_display = ('name', 'district', 'contact_email', 'contact_phone')

@admin.register(DiseaseCluster)
class DiseaseClusterAdmin(admin.ModelAdmin):
    list_display = ('disease_name', 'municipality', 'severity', 'active_cases', 'status')
    list_filter = ('severity', 'status')

@admin.register(EmergencyIncident)
class EmergencyIncidentAdmin(admin.ModelAdmin):
    list_display = ('incident_type', 'status', 'reported_at', 'resolved_at')

@admin.register(Inspection)
class InspectionAdmin(admin.ModelAdmin):
    list_display = ('title', 'inspection_type', 'inspector', 'scheduled_date', 'status')

admin.site.register(PublicHealthRecord)
admin.site.register(EmergencyResponse)
admin.site.register(InspectionReport)
admin.site.register(AuthorityNotification)
admin.site.register(BroadcastHistory)
admin.site.register(RiskZone)
admin.site.register(GISLayer)
admin.site.register(ShelterInspection)
admin.site.register(VeterinaryInspection)
