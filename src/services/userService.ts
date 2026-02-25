import { supabase, supabaseAdmin, isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import { hashPassword, generateSecurePassword, validatePasswordStrength } from '../lib/auth';
import type { AppUser } from '../types';
import { auditLogger } from './auditService';

/**
 * User Management Service - Clean and Optimized
 * Handles user creation, authentication, and profile management
 */

export interface CreateUserData {
  email: string;
  password: string;
  name: string;
  surname: string;
  role: string;
  position: string;
  department: string;
  directorate: string;
  companyName: string;
  employeeCode?: string;
  fatherName?: string;
  phoneNumber?: string;
  emergencyContact?: string;
  startDate?: string;
}

export interface CreateUserMetadata {
  name?: string;
  surname?: string;
  role?: string;
  position?: string;
  department?: string;
  directorate?: string;
  companyName?: string;
  employeeCode?: string;
  fatherName?: string;
  phoneNumber?: string;
  emergencyContact?: string;
  startDate?: string;
  requires_password_change?: boolean;
}

export interface LoginResult {
  success: boolean;
  user?: AppUser;
  session?: any;
  error?: string;
  requiresPasswordChange?: boolean;
}

export interface CreateUserResult {
  success: boolean;
  user?: AppUser;
  temporaryPassword?: string;
  error?: string;
  authUser?: any;
}

export interface SessionData {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: AppUser;
}

// Transform functions
const transformUserProfileFromDB = (dbProfile: any): AppUser => {
  if (!dbProfile) {
    throw new Error('Invalid user profile data');
  }

  return {
    id: dbProfile.id || dbProfile.user_id,
    employeeCode: dbProfile.employee_code || '',
    name: dbProfile.name || '',
    surname: dbProfile.surname || '',
    fatherName: dbProfile.father_name || '',
    email: dbProfile.email || '',
    role: dbProfile.role || 'employee',
    workstationNumber: dbProfile.workstation_number,
    hasSharedWorkstation: dbProfile.has_shared_workstation || false,
    position: dbProfile.position || 'Employee',
    teamCode: dbProfile.team_code || '',
    teamName: dbProfile.team_name || '',
    unitCode: dbProfile.unit_code || '',
    unitName: dbProfile.unit_name || '',
    departmentCode: dbProfile.department_code || '',
    department: dbProfile.department || 'General',
    directorateCode: dbProfile.directorate_code || '',
    directorate: dbProfile.directorate || 'General',
    companyCode: dbProfile.company_code || '',
    companyName: dbProfile.company_name || 'Company',
    officeLocation: dbProfile.office_location || '',
    assignedSeat: dbProfile.assigned_seat,
    status: dbProfile.status || 'active',
    phoneNumber: dbProfile.phone_number || '',
    emergencyContact: dbProfile.emergency_contact || '',
    startDate: dbProfile.start_date,
    requiresPasswordChange: dbProfile.requires_password_change || false
  };
};

/**
 * Client-side user operations (uses anon key)
 */
export async function signUpUser(email: string, password: string, metadata: CreateUserMetadata = {}) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available - signup requires Supabase connection');
  }

  try {
    console.log('🔐 Creating user account for:', email);
    console.log('🔐 User metadata:', metadata);

    // Validate inputs
    if (!email?.trim() || !password?.trim()) {
      throw new Error('Email and password are required');
    }

    // Validate password strength
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
    }

    // Clean and prepare metadata for the trigger
    const cleanMetadata: CreateUserMetadata = {
      name: metadata.name?.trim() || '',
      surname: metadata.surname?.trim() || '',
      role: metadata.role || 'employee',
      position: metadata.position || 'Employee',
      department: metadata.department || 'General',
      directorate: metadata.directorate || 'General',
      companyName: metadata.companyName || 'Company',
      employeeCode: metadata.employeeCode?.toUpperCase()?.trim() || '',
      fatherName: metadata.fatherName?.trim() || '',
      phoneNumber: metadata.phoneNumber?.trim() || '',
      emergencyContact: metadata.emergencyContact?.trim() || '',
      startDate: metadata.startDate || null,
      requires_password_change: true // Always require password change for new users
    };

    console.log('🔐 Cleaned metadata for trigger:', cleanMetadata);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: password.trim(),
      options: {
        emailRedirectTo: undefined, // No email confirmation needed
        data: cleanMetadata
      }
    });

    if (error) {
      console.error('❌ User creation failed:', error.message);
      console.error('❌ Error details:', error);
      return { data: null, error };
    }

    if (!data.user) {
      return { data: null, error: new Error('User creation failed - no user data returned') };
    }

    console.log('✅ User created successfully:', data.user.email);
    console.log('✅ User can now log in with provided credentials');

    // Wait a moment for the trigger to complete
    await new Promise(resolve => setTimeout(resolve, 1000));

    return { data, error: null };

  } catch (error) {
    console.error('❌ User creation error:', error);
    return { data: null, error: error instanceof Error ? error : new Error('User creation failed') };
  }
}

/**
 * Sign in user
 */
export async function signIn(email: string, password: string) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available - authentication requires Supabase connection');
  }

  try {
    console.log('🔐 Authenticating user:', email);

    // Validate inputs
    if (!email?.trim() || !password?.trim()) {
      throw new Error('Email and password are required');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password.trim()
    });

    if (error) {
      console.error('❌ Authentication failed:', error.message);
      throw error;
    }

    if (!data.user || !data.session) {
      throw new Error('Authentication failed - no user data returned');
    }

    console.log('✅ Authentication successful:', data.user.email);
    return data;

  } catch (error) {
    console.error('❌ Login error:', error);
    throw error;
  }
}

/**
 * Get current user profile
 */
export async function getMyProfile() {
  if (!isSupabaseAvailable()) {
    return null;
  }

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .eq('email', user.email)
      .maybeSingle();

    if (error) {
      console.error('❌ Failed to load user profile:', error);
      throw error;
    }

    return data ? transformUserProfileFromDB(data) : null;

  } catch (error) {
    console.error('❌ Get profile error:', error);
    throw error;
  }
}

/**
 * Get all users (admin function)
 */
export async function getAllUsers() {
  if (!isSupabaseAvailable()) {
    console.log('📱 Database not available for user list');
    return [];
  }

  try {
    console.log('📊 Fetching all user profiles...');

    const { data, error } = await supabase
      .from('employees')
      .select(`
        id,
        email,
        name,
        surname,
        role,
        department,
        directorate,
        company_name,
        status,
        is_active,
        employee_code,
        position,
        phone_number,
        start_date,
        created_at,
        updated_at,
        status
      `)
      .neq('status', 'inactive')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Failed to fetch user profiles:', error);
      throw error;
    }

    const userCount = data?.length || 0;
    console.log(`✅ Loaded ${userCount} user profiles from database`);

    if (userCount > 0) {
      console.log('📋 User roles found:', [...new Set(data?.map(u => u.role))]);
      console.log('📋 Most recent user:', {
        email: data[0]?.email,
        role: data[0]?.role,
        status: data[0]?.status,
        created_at: data[0]?.created_at
      });
    }

    return data || [];

  } catch (error) {
    console.error('❌ Get all users error:', error);
    throw error;
  }
}

/**
 * Update user profile
 */
export async function updateUserProfile(userId: string, updates: Partial<AppUser>) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    console.log('📝 Updating user profile:', userId);

    // Transform updates to database format
    const dbUpdates: any = {
      updated_at: new Date().toISOString()
    };
    
    if (updates.name !== undefined) dbUpdates.name = updates.name;
    if (updates.surname !== undefined) dbUpdates.surname = updates.surname;
    if (updates.fatherName !== undefined) dbUpdates.father_name = updates.fatherName;
    if (updates.role !== undefined) dbUpdates.role = updates.role;
    if (updates.position !== undefined) dbUpdates.position = updates.position;
    if (updates.department !== undefined) dbUpdates.department = updates.department;
    if (updates.directorate !== undefined) dbUpdates.directorate = updates.directorate;
    if (updates.companyName !== undefined) dbUpdates.company_name = updates.companyName;
    if (updates.phoneNumber !== undefined) dbUpdates.phone_number = updates.phoneNumber;
    if (updates.emergencyContact !== undefined) dbUpdates.emergency_contact = updates.emergencyContact;
    if (updates.startDate !== undefined) dbUpdates.start_date = updates.startDate || null;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.employeeCode !== undefined) dbUpdates.employee_code = updates.employeeCode;

    const { data, error } = await supabase
      .from('employees')
      .update(dbUpdates)
      .eq('id', userId)
      .select()
      .maybeSingle();

    if (error) {
      console.error('❌ User profile update failed:', error);
      throw error;
    }

    if (!data) {
      throw new Error('User profile not found');
    }

    console.log('✅ User profile updated successfully');
    return transformUserProfileFromDB(data);

  } catch (error) {
    console.error('❌ Update user profile error:', error);
    throw error;
  }
}

/**
 * Delete user (admin only - requires admin service)
 */
export async function deleteUser(userId: string) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  if (!supabaseAdmin) {
    throw new Error('Admin client not available - cannot delete users');
  }

  try {
    console.log('🗑️ Deleting user:', userId);

    // Get user info for audit log before deletion
    const { data: userProfile } = await supabase
      .from('employees')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    // Delete from auth.users (will cascade to user_profiles via foreign key)
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId);

    if (authError) {
      console.error('❌ Auth user deletion failed:', authError);
      throw new Error(`Failed to delete user: ${authError.message}`);
    }

    // Log deletion for audit
    if (userProfile) {
      try {
        await auditLogger.logSystemAction(
          'DELETE', 
          `User deleted: ${userProfile.email}`, 
          { deletedUser: userProfile }, 
          null
        );
      } catch (auditError) {
        console.warn('Failed to log user deletion audit entry:', auditError);
      }
    }

    console.log('✅ User deleted successfully');
    return { success: true };

  } catch (error) {
    console.error('❌ Delete user error:', error);
    throw error;
  }
}

/**
 * Check if user exists by email
 */
export async function userExistsByEmail(email: string): Promise<boolean> {
  if (!isSupabaseAvailable()) {
    return false;
  }

  try {
    const { data } = await supabase
      .from('employees')
      .select('id')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    return !!data;

  } catch (error) {
    console.error('❌ User existence check failed:', error);
    return false;
  }
}

/**
 * Reset password
 */
export async function resetPassword(email: string) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    console.log('🔐 Initiating password reset for:', email);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });

    if (error) {
      console.error('❌ Password reset failed:', error);
      throw error;
    }

    console.log('✅ Password reset email sent');
    return { success: true };

  } catch (error) {
    console.error('❌ Password reset error:', error);
    throw error;
  }
}

/**
 * Update password
 */
export async function updatePassword(newPassword: string) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  try {
    console.log('🔐 Updating user password...');

    // Validate password strength
    const passwordValidation = validatePasswordStrength(newPassword);
    if (!passwordValidation.isValid) {
      throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) {
      console.error('❌ Password update failed:', error);
      throw error;
    }

    // Update user profile to remove password change requirement
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('employees')
        .update({
          updated_at: new Date().toISOString()
        })
        .eq('email', user.email);
    }

    console.log('✅ Password updated successfully');
    return { success: true };

  } catch (error) {
    console.error('❌ Password update error:', error);
    throw error;
  }
}

/**
 * Session management
 */
export async function saveSession(sessionData: SessionData): Promise<void> {
  try {
    const sessionInfo = {
      accessToken: sessionData.accessToken,
      refreshToken: sessionData.refreshToken,
      expiresAt: sessionData.expiresAt,
      user: sessionData.user,
      savedAt: Date.now()
    };

    localStorage.setItem('dgspace_session', JSON.stringify(sessionInfo));
    console.log('✅ Session saved successfully');

  } catch (error) {
    console.error('❌ Failed to save session:', error);
  }
}

export async function getSession(): Promise<SessionData | null> {
  try {
    const saved = localStorage.getItem('dgspace_session');
    if (!saved) return null;

    const sessionInfo = JSON.parse(saved);
    
    // Check if session is expired
    if (sessionInfo.expiresAt && sessionInfo.expiresAt < Date.now() / 1000) {
      console.log('🔄 Session expired, clearing...');
      localStorage.removeItem('dgspace_session');
      return null;
    }

    return {
      accessToken: sessionInfo.accessToken,
      refreshToken: sessionInfo.refreshToken,
      expiresAt: sessionInfo.expiresAt,
      user: sessionInfo.user
    };

  } catch (error) {
    console.error('❌ Failed to get session:', error);
    return null;
  }
}

export async function clearSession(): Promise<void> {
  try {
    localStorage.removeItem('dgspace_session');
    await supabase.auth.signOut();
    console.log('✅ Session cleared successfully');
  } catch (error) {
    console.error('❌ Failed to clear session:', error);
  }
}

/**
 * Verify that user was fully created in all tables
 */
export async function verifyUserCreated(email: string, maxRetries = 5): Promise<{
  success: boolean;
  userId?: string;
  role?: string;
  message?: string;
}> {
  if (!isSupabaseAvailable()) {
    return { success: false, message: 'Database not available' };
  }

  try {
    console.log(`🔍 Verifying user creation for: ${email} (max ${maxRetries} attempts)`);

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      // Wait incrementally longer between attempts
      if (attempt > 1) {
        const waitTime = attempt * 500; // 500ms, 1s, 1.5s, 2s, 2.5s
        console.log(`⏳ Waiting ${waitTime}ms before attempt ${attempt}...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }

      // Query the verification function
      const { data, error } = await supabase
        .rpc('verify_user_created', { p_email: email })
        .maybeSingle();

      if (error) {
        console.warn(`❌ Verification attempt ${attempt} failed:`, error);
        continue;
      }

      if (data) {
        console.log(`📊 Verification result (attempt ${attempt}):`, data);

        // Check if user exists in all required tables
        if (data.exists_in_auth && data.exists_in_employees && data.exists_in_profiles) {
          console.log(`✅ User fully created: ${email} (ID: ${data.user_id}, Role: ${data.user_role})`);
          return {
            success: true,
            userId: data.user_id,
            role: data.user_role,
            message: 'User created successfully in all tables'
          };
        }

        // Log what's missing
        const missing = [];
        if (!data.exists_in_auth) missing.push('auth.users');
        if (!data.exists_in_employees) missing.push('employees');
        if (!data.exists_in_profiles) missing.push('user_profiles');

        console.log(`⚠️ User partially created. Missing: ${missing.join(', ')}`);
      }
    }

    // All retries exhausted
    console.error(`❌ User verification failed after ${maxRetries} attempts`);
    return {
      success: false,
      message: `User creation verification failed after ${maxRetries} attempts`
    };

  } catch (error) {
    console.error('❌ User verification error:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Verification failed'
    };
  }
}

/**
 * Create user using Auth Admin API (bypasses all RLS and PostgREST cache)
 * Uses service_role key to create users directly
 */
export async function signUpUserDirect(email: string, password: string, metadata: CreateUserMetadata = {}) {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available - signup requires Supabase connection');
  }

  try {
    console.log('🔐 Creating user via Auth Admin API:', email);
    console.log('🔐 User metadata:', metadata);

    // Validate inputs
    if (!email?.trim() || !password?.trim()) {
      throw new Error('Email and password are required');
    }

    // Validate password strength
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
    }

    // Use shared admin client
    if (!supabaseAdmin) {
      console.error('❌ Service role client not available');
      throw new Error('Service role key not configured - cannot create user');
    }

    console.log('🔐 Using shared Auth Admin client to create user...');

    // Create user with admin API (bypasses all cache and RLS issues)
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim(),
      password: password.trim(),
      email_confirm: true, // Skip email confirmation
      user_metadata: {
        name: metadata.name?.trim() || '',
        surname: metadata.surname?.trim() || '',
        role: metadata.role || 'system-admin',
        position: metadata.position || 'Employee',
        department: metadata.department || 'General',
        directorate: metadata.directorate || 'General',
        companyName: metadata.companyName || 'Company',
        employeeCode: metadata.employeeCode?.trim() || null,
        phoneNumber: metadata.phoneNumber?.trim() || null,
        fatherName: metadata.fatherName?.trim() || null,
        emergencyContact: metadata.emergencyContact?.trim() || null,
        startDate: metadata.startDate || null,
        requires_password_change: true
      }
    });

    if (error) {
      console.error('❌ Admin user creation failed:', error);
      throw error;
    }

    if (!data.user) {
      throw new Error('User creation failed - no user returned');
    }

    console.log('✅ Auth user created successfully:', data.user.id);

    // CRITICAL: Verify user was fully created in all tables
    console.log('🔍 Verifying user creation in all tables...');
    const verification = await verifyUserCreated(email.trim(), 5);

    if (!verification.success) {
      throw new Error(
        verification.message || 'User created in auth but profile creation failed. Please contact support.'
      );
    }

    console.log('✅ User fully verified in all tables');

    return {
      user: {
        id: data.user.id,
        email: data.user.email!
      },
      verified: true
    };

  } catch (error) {
    console.error('❌ User creation error:', error);
    throw error;
  }
}

/**
 * User service object export
 */
export const userService = {
  signUpUser,
  signUpUserDirect,
  verifyUserCreated,
  signIn,
  getMyProfile,
  getAllUsers,
  updateUserProfile,
  deleteUser,
  userExistsByEmail,
  resetPassword,
  updatePassword,
  saveSession,
  getSession,
  clearSession,
  generateTemporaryPassword: () => generateSecurePassword(12)
};