import { supabase, isSupabaseAvailable } from '../lib/database';

export interface Role {
  id: string;
  role_name: string;
  display_name: string;
  description: string;
  permissions: string[];
  is_system_role: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  permission_key: string;
  display_name: string;
  description: string;
  category: string;
  is_active: boolean;
  created_at: string;
}

export interface UserRoleAssignment {
  id: string;
  user_id: string;
  role_id: string;
  assigned_by: string;
  assigned_at: string;
  expires_at: string | null;
  is_active: boolean;
}

export async function getAllRoles(): Promise<Role[]> {
  if (!isSupabaseAvailable()) {
    console.log('Database not available for roles');
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('roles')
      .select('*')
      .eq('is_active', true)
      .order('role_name');

    if (error) {
      console.error('Failed to fetch roles:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Get all roles error:', error);
    throw error;
  }
}

export async function getAllPermissions(): Promise<Permission[]> {
  if (!isSupabaseAvailable()) {
    console.log('Database not available for permissions');
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('permissions')
      .select('*')
      .eq('is_active', true)
      .order('category, permission_key');

    if (error) {
      console.error('Failed to fetch permissions:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Get all permissions error:', error);
    throw error;
  }
}

export async function getUserRoles(userId: string): Promise<Role[]> {
  if (!isSupabaseAvailable()) {
    console.log('Database not available for user roles');
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('user_role_assignments')
      .select(`
        role_id,
        roles (
          id,
          role_name,
          display_name,
          description,
          permissions,
          is_system_role,
          is_active,
          created_at,
          updated_at
        )
      `)
      .eq('user_id', userId)
      .eq('is_active', true);

    if (error) {
      console.error('Failed to fetch user roles:', error);
      throw error;
    }

    return data?.map((item: any) => item.roles).filter(Boolean) || [];
  } catch (error) {
    console.error('Get user roles error:', error);
    throw error;
  }
}

export async function assignRoleToUser(
  userId: string,
  roleId: string,
  expiresAt?: string
): Promise<UserRoleAssignment> {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error('Not authenticated');
    }

    const { data, error } = await supabase
      .from('user_role_assignments')
      .insert({
        user_id: userId,
        role_id: roleId,
        assigned_by: user.id,
        expires_at: expiresAt || null,
        is_active: true
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to assign role:', error);
      throw error;
    }

    return data;
  } catch (error) {
    console.error('Assign role error:', error);
    throw error;
  }
}

export async function removeRoleFromUser(
  userId: string,
  roleId: string
): Promise<void> {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    const { error } = await supabase
      .from('user_role_assignments')
      .update({ is_active: false })
      .eq('user_id', userId)
      .eq('role_id', roleId);

    if (error) {
      console.error('Failed to remove role:', error);
      throw error;
    }
  } catch (error) {
    console.error('Remove role error:', error);
    throw error;
  }
}

export async function updateUserRole(
  userId: string,
  newRoleId: string
): Promise<void> {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error('Not authenticated');
    }

    // Get the role name for the new role
    const { data: roleData, error: roleError } = await supabase
      .from('roles')
      .select('role_name')
      .eq('id', newRoleId)
      .single();

    if (roleError) {
      throw roleError;
    }

    // Deactivate all current role assignments
    await supabase
      .from('user_role_assignments')
      .update({ is_active: false })
      .eq('user_id', userId);

    // Assign new role
    await supabase
      .from('user_role_assignments')
      .insert({
        user_id: userId,
        role_id: newRoleId,
        assigned_by: user.id,
        is_active: true
      });

    // Update user profile with new role
    await supabase
      .from('user_profiles')
      .update({
        role: roleData.role_name,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    // Update employee record
    await supabase
      .from('employees')
      .update({
        role: roleData.role_name,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    console.log('User role updated successfully');
  } catch (error) {
    console.error('Update user role error:', error);
    throw error;
  }
}

export async function checkUserPermission(
  userId: string,
  permission: string
): Promise<boolean> {
  if (!isSupabaseAvailable()) {
    return false;
  }

  try {
    const { data, error } = await supabase.rpc('user_has_permission', {
      p_user_id: userId,
      p_permission: permission
    });

    if (error) {
      console.error('Failed to check permission:', error);
      return false;
    }

    return data || false;
  } catch (error) {
    console.error('Check permission error:', error);
    return false;
  }
}

export const roleService = {
  getAllRoles,
  getAllPermissions,
  getUserRoles,
  assignRoleToUser,
  removeRoleFromUser,
  updateUserRole,
  checkUserPermission
};
