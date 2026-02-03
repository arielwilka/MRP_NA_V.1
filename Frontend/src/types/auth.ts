export interface UserPermission {
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
  restricted_fields: string[];
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  // Field baru yang sebelumnya error:
  first_name: string;
  last_name: string;
  full_name: string;
  employee_id: string | null; 
  // Update department menjadi Object, bukan string
  department: Department | null; 
  // Roles di UserProfileSerializer adalah SlugRelatedField (String Array)
  roles: string[]; 
  is_superuser: boolean;
}

// Response dari endpoint /auth/login/
export interface LoginResponse {
  refresh: string;
  access: string;
  user: UserProfile;
  permissions: Record<string, UserPermission>;
}
export interface Department {
  id: number;
  name: string;
  code: string;
}