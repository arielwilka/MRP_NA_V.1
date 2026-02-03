from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .models import User, Department, Role, SystemModule
from .serializers import (
    UserSerializer, UserProfileSerializer, 
    DepartmentSerializer, RoleSerializer, SystemModuleSerializer
)
from .permissions import HasModulePermission
from rest_framework_simplejwt.views import TokenObtainPairView
from .serializers import CustomTokenObtainPairSerializer

# View Login Custom
class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
class BaseProtectedViewSet(viewsets.ModelViewSet):
    """
    Base ViewSet yang menerapkan Authentication & RBAC.
    """
    permission_classes = [IsAuthenticated, HasModulePermission]

class DepartmentViewSet(BaseProtectedViewSet):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    module_slug = 'department-mgmt' # Slug modul ini (harus ada di SystemModule)

class SystemModuleViewSet(BaseProtectedViewSet):
    """
    Biasanya hanya Superuser/Admin yang akses ini.
    """
    queryset = SystemModule.objects.all()
    serializer_class = SystemModuleSerializer
    module_slug = 'system-module-mgmt'

class RoleViewSet(BaseProtectedViewSet):
    queryset = Role.objects.all()
    serializer_class = RoleSerializer
    module_slug = 'role-mgmt'

class UserViewSet(BaseProtectedViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    module_slug = 'user-mgmt'

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def me(self, request):
        """
        Endpoint spesial: GET /api/core/users/me/
        Tidak menggunakan HasModulePermission karena setiap user login berhak melihat profilenya sendiri.
        """
        serializer = UserProfileSerializer(request.user)
        return Response(serializer.data)