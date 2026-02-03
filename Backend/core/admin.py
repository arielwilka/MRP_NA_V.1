from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, Department, Role, SystemModule, RolePermission

# 1. Setup User Admin Custom
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ('MRP Info', {'fields': ('employee_id', 'department', 'roles')}),
    )
    list_display = ('username', 'email', 'employee_id', 'department', 'is_staff')
    list_filter = ('department', 'roles', 'is_staff')

# 2. Setup Role Permission Inline
# Supaya saat edit Role, bisa langsung centang-centang modul di bawahnya
class RolePermissionInline(admin.TabularInline):
    model = RolePermission
    extra = 1

class RoleAdmin(admin.ModelAdmin):
    inlines = [RolePermissionInline]
    list_display = ('name', 'is_active')

# 3. Register Semua
admin.site.register(User, CustomUserAdmin)
admin.site.register(Department)
admin.site.register(SystemModule)
admin.site.register(Role, RoleAdmin)