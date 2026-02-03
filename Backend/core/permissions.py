from rest_framework import permissions

class HasModulePermission(permissions.BasePermission):
    """
    Permission class dinamis.
    Mengecek apakah User punya izin (Create/Read/Update/Delete) 
    pada 'module_slug' yang didefinisikan di ViewSet.
    """
    def has_permission(self, request, view):
        # 1. Bypass untuk Superuser
        if request.user.is_superuser:
            return True

        # 2. Cek apakah View mendefinisikan 'module_slug'
        # Jika View tidak punya module_slug, kita anggap itu public/cuma butuh login biasa
        module_slug = getattr(view, 'module_slug', None)
        if not module_slug:
            return True 

        # 3. Ambil permission user (hasil gabungan semua role)
        # Note: Idealnya di-cache, tapi kita panggil langsung dari model dulu
        user_perms = request.user.get_consolidated_permissions()
        
        if module_slug not in user_perms:
            return False
            
        module_perm = user_perms[module_slug]

        # 4. Mapping HTTP Method -> CRUD Action
        method_map = {
            'POST': 'create',
            'GET': 'read',
            'PUT': 'update',
            'PATCH': 'update',
            'DELETE': 'delete'
        }
        
        # HEAD dan OPTIONS biasanya diperbolehkan untuk CORS/Preflight
        if request.method in ['HEAD', 'OPTIONS']:
            return True
            
        required_action = method_map.get(request.method)
        
        # Return True/False berdasarkan izin action
        return module_perm.get(required_action, False)