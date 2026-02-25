import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase, isSupabaseAvailable } from '../lib/database';
import { userService } from '../services/userService';
import { auditLogger } from '../services/auditService';

// Types
interface AuthUser {
  id: string;
  name: string;
  surname: string;
  email: string;
  role: 'system-admin' | 'receptionist' | 'hr-business-partner' | 'manager' | 'employee';
  status: 'active' | 'inactive' | 'on-leave';
  department?: string;
  workstationId?: string;
  requiresPasswordChange?: boolean;
  permissions?: string[];
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
  refreshUser: () => Promise<void>;
}

// Role permissions - these match the database roles table
const ROLE_PERMISSIONS = {
  'system-admin': [
    'view-dashboard',
    'add-employee',
    'manage-employees',
    'manage-workstations',
    'view-floor-maps',
    'view-reports',
    'view-jira-queue',
    'manage-moves',
    'system-settings',
    'manage-buildings',
    'manage-org-structure',
    'manage-users',
    'manage-roles',
    'view-audit-logs',
    'export-data'
  ],
  'receptionist': [
    'view-dashboard',
    'add-employee',
    'view-floor-maps',
    'view-jira-queue',
    'view-workstations'
  ],
  'hr-business-partner': [
    'view-dashboard',
    'add-employee',
    'manage-employees',
    'view-workstations',
    'view-floor-maps',
    'export-data',
    'view-reports',
    'manage-moves',
    'manage-buildings',
    'manage-org-structure'
  ],
  'manager': [
    'view-dashboard',
    'add-employee',
    'view-reports',
    'view-floor-maps',
    'view-jira-queue',
    'view-workstations',
    'manage-moves'
  ],
  'employee': [
    'view-dashboard',
    'view-floor-maps'
  ]
};

// Demo users for fallback
const DEMO_USERS: AuthUser[] = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    name: 'John',
    surname: 'Admin',
    email: 'admin@dgspace.com',
    role: 'system-admin',
    status: 'active',
    department: 'IT'
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    name: 'Jane',
    surname: 'Reception',
    email: 'reception@dgspace.com',
    role: 'receptionist',
    status: 'active',
    department: 'Front Desk'
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440003',
    name: 'Sarah',
    surname: 'Wilson',
    email: 'hr@dgspace.com',
    role: 'hr-business-partner',
    status: 'active',
    department: 'Human Resources'
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440004',
    name: 'Michael',
    surname: 'Johnson',
    email: 'manager@dgspace.com',
    role: 'manager',
    status: 'active',
    department: 'Operations'
  }
];

// Create context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth on mount
  useEffect(() => {
    initializeAuth();
  }, []);

  const initializeAuth = async () => {
    try {
      setIsLoading(true);
      console.log('🔐 Initializing authentication system');
      
      if (isSupabaseAvailable()) {
        console.log('🗄️ Database authentication available');
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session?.user) {
          await loadUserFromDatabase(session.user.id, session.user.user_metadata);
        } else {
          console.log('🔍 No active session, checking localStorage...');
          loadLocalStorageUser();
        }
      } else {
        console.log('📱 Database not available, using demo mode');
        loadLocalStorageUser();
      }
    } catch (error) {
      console.error('❌ Auth initialization error:', error);
      loadLocalStorageUser();
    } finally {
      setIsLoading(false);
    }
  };

  const loadLocalStorageUser = () => {
    const savedUser = localStorage.getItem('dgspace_user');
    if (savedUser) {
      try {
        const userData = JSON.parse(savedUser);
        setUser(userData);
        setIsAuthenticated(true);
        console.log('✅ User loaded from localStorage');
      } catch (error) {
        console.error('❌ Error parsing saved user data:', error);
        localStorage.removeItem('dgspace_user');
      }
    }
  };

  const loadUserFromDatabase = async (userId: string, userMetadata?: any) => {
    try {
      if (!userId) {
        console.error('❌ Invalid userId provided');
        return;
      }

      console.log('🔐 Loading user profile from database for user ID:', userId);

      // Try to get user profile from database
      const userProfile = await userService.getMyProfile();

      if (userProfile) {
        console.log('✅ User profile loaded from database:', {
          email: userProfile.email,
          role: userProfile.role,
          status: userProfile.status,
          requiresPasswordChange: userProfile.requiresPasswordChange
        });

        // Get user's permissions from the database
        const userPermissions = ROLE_PERMISSIONS[userProfile.role as keyof typeof ROLE_PERMISSIONS] || [];

        const authUser: AuthUser = {
          id: userProfile.id,
          name: userProfile.name,
          surname: userProfile.surname,
          email: userProfile.email,
          role: userProfile.role as AuthUser['role'],
          status: userProfile.status as AuthUser['status'],
          department: userProfile.department,
          requiresPasswordChange: userProfile.requiresPasswordChange,
          permissions: userPermissions
        };

        setUser(authUser);
        setIsAuthenticated(true);
        localStorage.setItem('dgspace_user', JSON.stringify(authUser));
        console.log('✅ User authenticated successfully with permissions for role:', authUser.role);
        console.log('✅ User permissions:', userPermissions);
      } else {
        console.log('⚠️ No user profile found in database for user ID:', userId);
        // Fallback to demo users if profile not found
        const demoUser = DEMO_USERS.find(u => u.email === userMetadata?.email);
        if (demoUser) {
          const demoPermissions = ROLE_PERMISSIONS[demoUser.role as keyof typeof ROLE_PERMISSIONS] || [];
          setUser({ ...demoUser, permissions: demoPermissions });
          setIsAuthenticated(true);
          localStorage.setItem('dgspace_user', JSON.stringify({ ...demoUser, permissions: demoPermissions }));
          console.log('✅ Fallback: User loaded from demo data');
        }
      }
    } catch (error) {
      console.error('❌ Error loading user from database:', error);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      
      if (!email?.trim() || !password?.trim()) {
        return false;
      }
      
      console.log('🔐 Login attempt for:', email);
      
      if (isSupabaseAvailable()) {
        try {
          const data = await userService.signIn(email.trim(), password.trim());

          if (data.user && data.session) {
            await loadUserFromDatabase(data.user.id, data.user.user_metadata);

            // Log the login action
            if (user) {
              await auditLogger.logUserAction('LOGIN', user, user, {}, null);
            }

            console.log('✅ Database authentication successful');
            return true;
          }
        } catch (supabaseError) {
          console.log('🔄 Database auth failed, trying demo users:', supabaseError instanceof Error ? supabaseError.message : 'Unknown error');
          // Continue to demo user fallback below
        }
      }

      // Fallback to demo users
      const foundUser = DEMO_USERS.find(u => u.email?.toLowerCase() === email.toLowerCase());

      if (foundUser && password === 'password') {
        setUser(foundUser);
        setIsAuthenticated(true);
        localStorage.setItem('dgspace_user', JSON.stringify(foundUser));

        // Log the login action
        await auditLogger.logUserAction('LOGIN', foundUser, foundUser, {}, null);

        console.log('✅ Demo user authentication successful');
        return true;
      }
      
      console.log('❌ Authentication failed');
      return false;
      
    } catch (error) {
      console.error('❌ Login error:', error);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    if (user) {
      console.log('👋 User logged out:', user.email);

      // Log the logout action
      await auditLogger.logUserAction('LOGOUT', user, user, {}, null);
    }

    userService.clearSession().catch(error => {
      console.warn('Session clear warning:', error);
    });

    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('dgspace_user');
  };

  const refreshUser = async () => {
    try {
      if (isSupabaseAvailable()) {
        const currentUser = await userService.getMyProfile();
        if (currentUser) {
          const userPermissions = ROLE_PERMISSIONS[currentUser.role as keyof typeof ROLE_PERMISSIONS] || [];

          const authUser: AuthUser = {
            id: currentUser.id,
            name: currentUser.name,
            surname: currentUser.surname,
            email: currentUser.email,
            role: currentUser.role as AuthUser['role'],
            status: currentUser.status as AuthUser['status'],
            department: currentUser.department,
            requiresPasswordChange: currentUser.requiresPasswordChange,
            permissions: userPermissions
          };

          setUser(authUser);
          localStorage.setItem('dgspace_user', JSON.stringify(authUser));
        }
      }
    } catch (error) {
      console.error('❌ Error refreshing user:', error);
    }
  };

  const hasPermission = (permission: string): boolean => {
    if (!user?.role || !permission) return false;
    return ROLE_PERMISSIONS[user.role]?.includes(permission) || false;
  };

  const value: AuthContextType = {
    user,
    isLoading,
    login,
    logout,
    isAuthenticated,
    hasPermission,
    refreshUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook to use auth context
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};