from django.db.models.signals import m2m_changed, post_save, post_delete
from django.dispatch import receiver
from django.core.cache import cache
from .models import User, RolePermission, UserPermission

# 1. Jika User berubah role-nya
@receiver(m2m_changed, sender=User.roles.through)
def invalidate_user_permissions_on_role_change(sender, instance, action, **kwargs):
    if action in ["post_add", "post_remove", "post_clear"]:
        # Instance adalah User
        cache_key = f"user_perms_{instance.id}"
        cache.delete(cache_key)

# 2. Jika Role Permission berubah (Admin mengubah izin suatu Role)
@receiver(post_save, sender=RolePermission)
@receiver(post_delete, sender=RolePermission)
def invalidate_users_cache_on_permission_change(sender, instance, **kwargs):
    # Instance adalah RolePermission -> punya foreign key ke Role
    role = instance.role
    
    # Cari semua user yang punya role ini
    users = role.users.all()
    
    # Hapus cache untuk setiap user tersebut
    for user in users:
        cache_key = f"user_perms_{user.id}"
        cache.delete(cache_key)

@receiver(post_save, sender=UserPermission)
@receiver(post_delete, sender=UserPermission)
def invalidate_user_cache_on_override_change(sender, instance, **kwargs):
    # Instance adalah UserPermission, langsung punya akses ke user
    user = instance.user
    cache_key = f"user_perms_{user.id}"
    cache.delete(cache_key)