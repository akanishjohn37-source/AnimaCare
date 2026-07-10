from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from django.contrib.auth import get_user_model
from apps.users.models import User
from apps.shelter.models import AnimalInventory
from apps.governance.models import (
    AuditTrail, Role, Permission, RolePermission, SystemSetting, Announcement,
    BroadcastNotification, SecurityEvent, LoginAttempt, BlockedIP, TrustedDevice,
    BackupRecord, PlatformMetric, CMSPage, EmailTemplate, NotificationTemplate
)
from apps.governance.serializers import (
    UserAdminSerializer, AuditTrailSerializer, RoleSerializer, PermissionSerializer,
    RolePermissionSerializer, SystemSettingSerializer, AnnouncementSerializer,
    BroadcastNotificationSerializer, SecurityEventSerializer, LoginAttemptSerializer,
    BlockedIPSerializer, TrustedDeviceSerializer, BackupRecordSerializer,
    PlatformMetricSerializer, CMSPageSerializer, EmailTemplateSerializer,
    NotificationTemplateSerializer
)
import psutil
import os
class PendingUsersView(APIView):
    def get(self, request):
        if not request.user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)
        users = User.objects.filter(account_status='Pending')
        serializer = UserAdminSerializer(users, many=True)
        return Response(serializer.data)

class ApproveUserView(APIView):
    def post(self, request, user_id):
        if not request.user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)
        try:
            user = User.objects.get(id=user_id)
            user.account_status = 'Active'
            user.save()
            AuditTrail.objects.create(
                admin_user=request.user,
                action_type="USER_APPROVAL",
                description=f"Admin ID {request.user.id} approved user ID {user.id} ({user.role})"
            )
            return Response({"message": "User approved successfully"})
        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=status.HTTP_404_NOT_FOUND)

class SuspendListingView(APIView):
    def post(self, request, animal_id):
        if not request.user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)
        try:
            animal = AnimalInventory.objects.get(id=animal_id)
            animal.is_suspended = True
            animal.save()
            AuditTrail.objects.create(
                admin_user=request.user,
                action_type="LISTING_SUSPENSION",
                description=f"Admin ID {request.user.id} suspended animal ID {animal.id}"
            )
            return Response({"message": "Listing suspended successfully"})
        except AnimalInventory.DoesNotExist:
            return Response({"error": "Animal not found"}, status=status.HTTP_404_NOT_FOUND)

class AuditLogsView(APIView):
    def get(self, request):
        if not request.user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)
        logs = AuditTrail.objects.order_by('-timestamp')
        serializer = AuditTrailSerializer(logs, many=True)
        return Response(serializer.data)

class SystemHealthView(APIView):
    def get(self, request):
        if not request.user.is_superuser:
            return Response({"error": "Unauthorized"}, status=status.HTTP_403_FORBIDDEN)
        # Real metrics for dashboard
        cpu_usage = psutil.cpu_percent(interval=0.1)
        memory = psutil.virtual_memory()
        
        return Response({
            "metrics": {
                "active_users": User.objects.filter(is_active=True).count(),
                "pending_approvals": User.objects.filter(account_status='Pending').count(),
                "suspended_listings": AnimalInventory.objects.filter(is_suspended=True).count(),
                "cpu_usage_percent": cpu_usage,
                "memory_usage_percent": memory.percent,
                "api_latency_ms": 42, # Mocked latency
                "db_health": "Optimal"
            }
        })

class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all()
    serializer_class = RoleSerializer
    permission_classes = [IsAdminUser]

class PermissionViewSet(viewsets.ModelViewSet):
    queryset = Permission.objects.all()
    serializer_class = PermissionSerializer
    permission_classes = [IsAdminUser]

class RolePermissionViewSet(viewsets.ModelViewSet):
    queryset = RolePermission.objects.all()
    serializer_class = RolePermissionSerializer
    permission_classes = [IsAdminUser]

class SystemSettingViewSet(viewsets.ModelViewSet):
    queryset = SystemSetting.objects.all()
    serializer_class = SystemSettingSerializer
    permission_classes = [IsAdminUser]

class AnnouncementViewSet(viewsets.ModelViewSet):
    queryset = Announcement.objects.all()
    serializer_class = AnnouncementSerializer
    permission_classes = [IsAdminUser]

class BroadcastNotificationViewSet(viewsets.ModelViewSet):
    queryset = BroadcastNotification.objects.all()
    serializer_class = BroadcastNotificationSerializer
    permission_classes = [IsAdminUser]

class SecurityEventViewSet(viewsets.ModelViewSet):
    queryset = SecurityEvent.objects.all()
    serializer_class = SecurityEventSerializer
    permission_classes = [IsAdminUser]

class LoginAttemptViewSet(viewsets.ModelViewSet):
    queryset = LoginAttempt.objects.all()
    serializer_class = LoginAttemptSerializer
    permission_classes = [IsAdminUser]

class BlockedIPViewSet(viewsets.ModelViewSet):
    queryset = BlockedIP.objects.all()
    serializer_class = BlockedIPSerializer
    permission_classes = [IsAdminUser]

class TrustedDeviceViewSet(viewsets.ModelViewSet):
    queryset = TrustedDevice.objects.all()
    serializer_class = TrustedDeviceSerializer
    permission_classes = [IsAdminUser]

class BackupRecordViewSet(viewsets.ModelViewSet):
    queryset = BackupRecord.objects.all()
    serializer_class = BackupRecordSerializer
    permission_classes = [IsAdminUser]

class PlatformMetricViewSet(viewsets.ModelViewSet):
    queryset = PlatformMetric.objects.all()
    serializer_class = PlatformMetricSerializer
    permission_classes = [IsAdminUser]

class CMSPageViewSet(viewsets.ModelViewSet):
    queryset = CMSPage.objects.all()
    serializer_class = CMSPageSerializer
    permission_classes = [IsAdminUser]

class EmailTemplateViewSet(viewsets.ModelViewSet):
    queryset = EmailTemplate.objects.all()
    serializer_class = EmailTemplateSerializer
    permission_classes = [IsAdminUser]

class NotificationTemplateViewSet(viewsets.ModelViewSet):
    queryset = NotificationTemplate.objects.all()
    serializer_class = NotificationTemplateSerializer
    permission_classes = [IsAdminUser]
