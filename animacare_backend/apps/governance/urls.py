from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    PendingUsersView, ApproveUserView, SuspendListingView, AuditLogsView, SystemHealthView,
    RoleViewSet, PermissionViewSet, RolePermissionViewSet, SystemSettingViewSet, AnnouncementViewSet,
    BroadcastNotificationViewSet, SecurityEventViewSet, LoginAttemptViewSet, BlockedIPViewSet, TrustedDeviceViewSet,
    BackupRecordViewSet, PlatformMetricViewSet, CMSPageViewSet, EmailTemplateViewSet, NotificationTemplateViewSet
)

router = DefaultRouter()
router.register(r'roles', RoleViewSet, basename='role')
router.register(r'permissions', PermissionViewSet, basename='permission')
router.register(r'role-permissions', RolePermissionViewSet, basename='rolepermission')
router.register(r'system-settings', SystemSettingViewSet, basename='systemsetting')
router.register(r'announcements', AnnouncementViewSet, basename='announcement')
router.register(r'broadcast-notifications', BroadcastNotificationViewSet, basename='broadcastnotification')
router.register(r'security-events', SecurityEventViewSet, basename='securityevent')
router.register(r'login-attempts', LoginAttemptViewSet, basename='loginattempt')
router.register(r'blocked-ips', BlockedIPViewSet, basename='blockedip')
router.register(r'trusted-devices', TrustedDeviceViewSet, basename='trusteddevice')
router.register(r'backup-records', BackupRecordViewSet, basename='backuprecord')
router.register(r'platform-metrics', PlatformMetricViewSet, basename='platformmetric')
router.register(r'cms-pages', CMSPageViewSet, basename='cmspage')
router.register(r'email-templates', EmailTemplateViewSet, basename='emailtemplate')
router.register(r'notification-templates', NotificationTemplateViewSet, basename='notificationtemplate')

urlpatterns = [
    path('', include(router.urls)),
    path('pending-users/', PendingUsersView.as_view(), name='pending_users'),
    path('users/<int:user_id>/approve/', ApproveUserView.as_view(), name='approve_user'),
    path('animals/<int:animal_id>/suspend/', SuspendListingView.as_view(), name='suspend_listing'),
    path('audit-logs/', AuditLogsView.as_view(), name='audit_logs'),
    path('system-health/', SystemHealthView.as_view(), name='system_health'),
]
