// src/stores/useAuthStore.ts
import { create } from 'zustand';
import { AxiosError } from 'axios';
import api from '@/lib/api';
import { type UserProfile, type UserPermission, type LoginResponse } from '@/types/auth';

// Definisi State & Actions untuk Store
interface AuthState {
  // State Variables
  user: UserProfile | null;
  permissions: Record<string, UserPermission>;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  fetchMe: () => Promise<void>;
  
  // Utilities
  canAccess: (moduleSlug: string, action?: keyof Omit<UserPermission, 'restricted_fields'>) => boolean;
}

const useAuthStore = create<AuthState>((set, get) => ({
  // --- INITIAL STATE ---
  user: null,
  permissions: {},
  // Cek keberadaan token di awal load untuk set status auth sementara
  isAuthenticated: !!localStorage.getItem('accessToken'),
  isLoading: false,

  // --- ACTIONS ---

  /**
   * LOGIN ACTION
   * Endpoint: POST /api/core/auth/login/
   */
  login: async (username, password) => {
    set({ isLoading: true });
    try {
      // Perhatikan prefix '/core/' sesuai urls.py backend
      const { data } = await api.post<LoginResponse>('/core/auth/login/', { 
        username, 
        password 
      });
      
      // Simpan Token
      localStorage.setItem('accessToken', data.access);
      localStorage.setItem('refreshToken', data.refresh);

      // Update State
      set({ 
        user: data.user, 
        permissions: data.permissions,
        isAuthenticated: true,
        isLoading: false 
      });
      
      return { success: true };
    } catch (error) {
      const err = error as AxiosError<{ detail: string }>;
      set({ isLoading: false });
      return { 
        success: false, 
        message: err.response?.data?.detail || "Login failed. Please check your credentials." 
      };
    }
  },

  /**
   * LOGOUT ACTION
   * Membersihkan storage dan state, lalu redirect ke login
   */
  logout: () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    set({ user: null, permissions: {}, isAuthenticated: false });
    // Force reload/redirect ke login page
    window.location.href = '/login';
  },

  /**
   * FETCH ME ACTION
   * Endpoint: GET /api/core/users/me/
   * Digunakan untuk hydration (mengisi ulang data user saat page reload)
   */
  fetchMe: async () => {
     try {
        // Tipe return endpoint /me adalah UserProfile + object permissions
        type MeResponse = UserProfile & { permissions: Record<string, UserPermission> };

        const { data } = await api.get<MeResponse>('/core/users/me/');
        
        // Destructure permissions agar terpisah dari object user profile
        const { permissions, ...userData } = data;

        set({ 
            user: userData, 
            permissions: permissions, 
            isAuthenticated: true 
        });
     } catch (error) {
         console.error("Failed to fetch user profile", error);
         // Jika token invalid/expired dan tidak bisa refresh, logout user
         get().logout();
     }
  },

  /**
   * CAN ACCESS UTILITY
   * Fungsi helper untuk cek izin akses di komponen React
   * Contoh: canAccess('inventory-mgmt', 'create')
   */
  canAccess: (moduleSlug: string, action = 'read') => {
    const { permissions, user } = get();
    
    // 1. Safety Check: Jika user belum load
    if (!user) return false;
    
    // 2. Superuser Bypass: Selalu allowed
    if (user.is_superuser) return true;

    // 3. Cek Module
    const modulePerm = permissions[moduleSlug];
    if (!modulePerm) return false;

    // 4. Cek Action (read, create, update, delete)
    // Mengembalikan true/false dari record permission
    return modulePerm[action] === true;
  }
}));

export default useAuthStore;