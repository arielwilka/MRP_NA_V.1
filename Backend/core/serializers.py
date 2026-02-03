from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.db import transaction
from .models import Department, Role, SystemModule, RolePermission
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
User = get_user_model()

# --- BASE SERIALIZER (Jantung Field Security) ---
class DynamicFieldsModelSerializer(serializers.ModelSerializer):
    """
    Base Serializer yang otomatis membuang field jika user tidak punya akses.
    Gunakan class ini sebagai parent untuk serializer modul lain (Inventory, Production, dll).
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        
        request = self.context.get('request')
        view = self.context.get('view')
        
        if request and hasattr(request, 'user') and not request.user.is_superuser:
            module_slug = getattr(view, 'module_slug', None)
            
            if module_slug:
                # Ambil perms
                user_perms = request.user.get_consolidated_permissions()
                
                # Cek jika ada restriction di modul ini
                if module_slug in user_perms:
                    restricted = user_perms[module_slug].get('restricted_fields', [])
                    
                    # Hapus field dari output serializer
                    for field_name in restricted:
                        if field_name in self.fields:
                            self.fields.pop(field_name)

# --- MASTER DATA SERIALIZERS ---

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = '__all__'

class SystemModuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemModule
        fields = '__all__'

# --- ROLE & PERMISSION SERIALIZERS (Complex Nested Write) ---

class RolePermissionSerializer(serializers.ModelSerializer):
    module_slug = serializers.CharField(source='module.slug', read_only=True)
    module_name = serializers.CharField(source='module.name', read_only=True)
    module_id = serializers.PrimaryKeyRelatedField(
        queryset=SystemModule.objects.all(), source='module', write_only=True
    )

    class Meta:
        model = RolePermission
        fields = [
            'id', 'module_id', 'module_name', 'module_slug',
            'can_create', 'can_read', 'can_update', 'can_delete',
            'restricted_fields'
        ]

class RoleSerializer(serializers.ModelSerializer):
    permissions = RolePermissionSerializer(many=True)
    user_count = serializers.IntegerField(source='users.count', read_only=True)

    class Meta:
        model = Role
        fields = ['id', 'name', 'description', 'is_active', 'user_count', 'permissions']

    def create(self, validated_data):
        permissions_data = validated_data.pop('permissions')
        with transaction.atomic():
            role = Role.objects.create(**validated_data)
            for perm_data in permissions_data:
                RolePermission.objects.create(role=role, **perm_data)
        return role

    def update(self, instance, validated_data):
        permissions_data = validated_data.pop('permissions', None)
        
        with transaction.atomic():
            instance = super().update(instance, validated_data)

            if permissions_data is not None:
                # 1. Ambil ID permission yang ada di database saat ini
                existing_perms = {perm.module.id: perm for perm in instance.permissions.all()}
                incoming_modules = []

                for perm_data in permissions_data:
                    module = perm_data['module'] # Diambil dari source='module'
                    incoming_modules.append(module.id)

                    if module.id in existing_perms:
                        # UPDATE existing
                        perm_obj = existing_perms[module.id]
                        perm_obj.can_create = perm_data.get('can_create', perm_obj.can_create)
                        perm_obj.can_read = perm_data.get('can_read', perm_obj.can_read)
                        perm_obj.can_update = perm_data.get('can_update', perm_obj.can_update)
                        perm_obj.can_delete = perm_data.get('can_delete', perm_obj.can_delete)
                        perm_obj.restricted_fields = perm_data.get('restricted_fields', perm_obj.restricted_fields)
                        perm_obj.save()
                    else:
                        # CREATE new
                        RolePermission.objects.create(role=instance, **perm_data)

                # DELETE yang tidak ada di incoming data
                # (Hanya jika Anda ingin menghapus permission yg tidak dikirim frontend)
                for module_id, perm_obj in existing_perms.items():
                    if module_id not in incoming_modules:
                        perm_obj.delete()

        return instance

# --- USER SERIALIZERS ---

class UserSerializer(DynamicFieldsModelSerializer): # Inherit Dynamic Field
    department_detail = DepartmentSerializer(source='department', read_only=True)
    roles_detail = serializers.StringRelatedField(source='roles', many=True, read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 
            'employee_id', 'department', 'department_detail', 
            'roles', 'roles_detail', 'is_active', 'last_login', 'date_joined'
        ]
        extra_kwargs = {
            'password': {'write_only': True, 'required': False}
        }

    def create(self, validated_data):
        roles = validated_data.pop('roles', [])
        password = validated_data.pop('password', None)
        
        user = User(**validated_data)
        if password:
            user.set_password(password)
        user.save()
        
        if roles:
            user.roles.set(roles)
        return user

    def update(self, instance, validated_data):
        roles = validated_data.pop('roles', None)
        password = validated_data.pop('password', None)
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
            
        if password:
            instance.set_password(password)
        
        instance.save()
            
        if roles is not None:
            instance.roles.set(roles)
            
        return instance

class UserProfileSerializer(serializers.ModelSerializer):
    """
    Serializer Read-Only khusus untuk endpoint /me.
    Memberikan info lengkap + permissions map untuk Frontend.
    """
    department = DepartmentSerializer(read_only=True)
    roles = serializers.SlugRelatedField(slug_field='name', many=True, read_only=True)
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 
            'employee_id', 'department', 'roles', 'permissions', 
            'is_superuser'
        ]

    def get_permissions(self, obj):
        return obj.get_consolidated_permissions()

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Meng-override respon login standar.
    Selain token, kita kirimkan juga user info & permissions
    agar Frontend tidak perlu request ulang ke /me
    """
    def validate(self, attrs):
        # 1. Lakukan validasi standar (cek username/password)
        data = super().validate(attrs)

        # 2. Tambahkan data custom ke response payload
        # self.user tersedia setelah validasi sukses
        user = self.user
        
        # Masukkan data user basic
        data['user'] = {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'full_name': f"{user.first_name} {user.last_name}".strip(),
            'department': user.department.name if user.department else None,
            'is_superuser': user.is_superuser
        }

        # Masukkan Consolidated Permissions
        # Ini menghemat 1 round-trip request dari frontend
        data['permissions'] = user.get_consolidated_permissions()
        
        # Konversi set restricted_fields jadi list (jika ada logic manual di luar serializer ini)
        # Note: get_consolidated_permissions di model kita sebelumnya sudah return list, jadi aman.

        return data