from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.cache import cache
# --- 1. Master Data Module (Supaya tidak hardcode di frontend) ---
class SystemModule(models.Model):
    """
    Daftar modul yang ada di sistem (Frontend/Backend).
    Contoh: 'Inventory', 'Production', 'HR'
    """
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True, help_text="Identifier unik untuk frontend/backend logic")
    description = models.TextField(blank=True)

    def __str__(self):
        return f"{self.name} ({self.slug})"

# --- 2. Master Data Role ---
class Role(models.Model):
    """
    Role dibuat dinamis oleh Superuser.
    Contoh: 'PPIC Manager', 'Operator Gudang', 'Auditor'
    """
    name = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.name

# --- 3. Pivot Table: Role Permission ---
class RolePermission(models.Model):
    """
    Mengatur apa yang bisa dilakukan Role pada Module tertentu.
    """
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name='permissions')
    module = models.ForeignKey(SystemModule, on_delete=models.CASCADE)
    
    # Granular Access (CRUD)
    can_create = models.BooleanField(default=False)
    can_read = models.BooleanField(default=False)
    can_update = models.BooleanField(default=False)
    can_delete = models.BooleanField(default=False)
    
    # Restrictive Fields (JSON List)
    # Contoh: ["salary", "hpp_price"] -> Field ini akan hilang dari response API
    restricted_fields = models.JSONField(default=list, blank=True)

    class Meta:
        unique_together = ('role', 'module')
        verbose_name = "Role Permission"

    def __str__(self):
        return f"{self.role.name} -> {self.module.slug}"

# --- 4. Master Data Department ---
class Department(models.Model):
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=20, unique=True)

    def __str__(self):
        return self.name

# --- 5. Custom User Model ---
class User(AbstractUser):
    employee_id = models.CharField(max_length=50, unique=True, null=True, blank=True)
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True)
    
    # User bisa punya banyak Role
    roles = models.ManyToManyField(Role, blank=True, related_name='users')

    class Meta:
        db_table = 'auth_user' # Menggunakan nama tabel default django

    def get_consolidated_permissions(self):
        """
        Fungsi sakti untuk menggabungkan izin dari SEMUA role yang dimiliki user.
        Logika: OR (Union). Jika satu role membolehkan, maka BOLEH.
        """
        if self.is_superuser:
            return "SUPERUSER"

        perms = {}
        # Ambil semua permission dari role user yang aktif
        active_roles = self.roles.filter(is_active=True)
        role_permissions = RolePermission.objects.filter(role__in=active_roles).select_related('module')

        for rp in role_permissions:
            slug = rp.module.slug
            
            # Jika modul belum ada di dict, inisialisasi
            if slug not in perms:
                perms[slug] = {
                    'create': False, 
                    'read': False, 
                    'update': False, 
                    'delete': False, 
                    'restricted_fields': set() # Pakai set agar unik
                }
            
            # Logika "Allow Wins" (OR operation)
            perms[slug]['create'] |= rp.can_create
            perms[slug]['read']   |= rp.can_read
            perms[slug]['update'] |= rp.can_update
            perms[slug]['delete'] |= rp.can_delete
            
            # Logika Restricted Fields
            # Kita kumpulkan (Union) semua field yang dilarang.
            # Catatan: Ini berarti jika Role A melarang "Gaji" dan Role B tidak melarang,
            # maka "Gaji" tetap dilarang (Safety First).
            if rp.restricted_fields:
                perms[slug]['restricted_fields'].update(rp.restricted_fields)

        # Convert set restricted_fields kembali ke list agar JSON serializable
        for key in perms:
            perms[key]['restricted_fields'] = list(perms[key]['restricted_fields'])
            
        return perms
class UserPermission(models.Model):
    """
    Tabel Override khusus per User.
    """
    # SEBELUMNYA (ERROR): related_name='user_permissions'
    # SESUDAHNYA (FIX): related_name='user_specific_permissions'
    
    user = models.ForeignKey(
        User, 
        on_delete=models.CASCADE, 
        related_name='user_specific_permissions' # <--- Ganti ini
    )
    module = models.ForeignKey(SystemModule, on_delete=models.CASCADE)
    
    # ... field lainnya tetap sama ...
    can_create = models.BooleanField(null=True, default=None)
    can_read = models.BooleanField(null=True, default=None)
    can_update = models.BooleanField(null=True, default=None)
    can_delete = models.BooleanField(null=True, default=None)
    restricted_fields = models.JSONField(null=True, blank=True, default=None)

    class Meta:
        unique_together = ('user', 'module')
        verbose_name = "User Specific Permission"

    def __str__(self):
        return f"Override: {self.user.username} -> {self.module.slug}"
    
def get_consolidated_permissions(self):
        # 0. Bypass Superuser
        if self.is_superuser:
            # Return dict dummy allow all atau handle di permission class
            return "SUPERUSER"

        # --- STEP 1: Hitung Permission dari ROLE (Logic Lama: OR/Union) ---
        perms = {}
        active_roles = self.roles.filter(is_active=True)
        role_permissions = RolePermission.objects.filter(role__in=active_roles).select_related('module')

        for rp in role_permissions:
            slug = rp.module.slug
            if slug not in perms:
                perms[slug] = {
                    'create': False, 'read': False, 'update': False, 'delete': False,
                    'restricted_fields': set()
                }
            
            perms[slug]['create'] |= rp.can_create
            perms[slug]['read']   |= rp.can_read
            perms[slug]['update'] |= rp.can_update
            perms[slug]['delete'] |= rp.can_delete
            if rp.restricted_fields:
                perms[slug]['restricted_fields'].update(rp.restricted_fields)

        # --- STEP 2: Terapkan Override dari USER PERMISSION ---
        # Ambil semua override milik user ini
        user_overrides = self.user_specific_permissions.all().select_related('module')

        for up in user_overrides:
            slug = up.module.slug
            
            # Jika modul belum ada di role (misal user dikasih akses spesial tanpa role), inisialisasi
            if slug not in perms:
                perms[slug] = {
                    'create': False, 'read': False, 'update': False, 'delete': False,
                    'restricted_fields': set()
                }

            # Helper function untuk tri-state logic
            def apply_override(current_val, override_val):
                if override_val is not None:
                    return override_val # Paksa True/False
                return current_val # Tetap pakai nilai dari Role

            perms[slug]['create'] = apply_override(perms[slug]['create'], up.can_create)
            perms[slug]['read']   = apply_override(perms[slug]['read'],   up.can_read)
            perms[slug]['update'] = apply_override(perms[slug]['update'], up.can_update)
            perms[slug]['delete'] = apply_override(perms[slug]['delete'], up.can_delete)

            # Khusus Restricted Fields: Jika User set, maka TIMPA punya role
            if up.restricted_fields is not None:
                perms[slug]['restricted_fields'] = set(up.restricted_fields)

        # Finalisasi: Convert set ke list
        for key in perms:
            perms[key]['restricted_fields'] = list(perms[key]['restricted_fields'])

        return perms