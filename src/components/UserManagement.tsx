import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { userService, type CreateUserMetadata } from '../services/userService';
import { roleService, type Role } from '../services/roleService';
import { isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import { Users, UserPlus, Shield, Mail, Key, Search, Filter, MoreVertical, CreditCard as Edit3, Trash2, Lock, Unlock, AlertCircle, CheckCircle, Clock, Eye, EyeOff, Copy, Check, X, Save, RefreshCw, User as UserIcon, RotateCcw, MapPin } from 'lucide-react';
import { FloorAssignmentModal } from './FloorAssignmentModal';

interface UserProfile {
  user_id: string;
  email: string;
  name: string;
  surname: string;
  role: string;
  department: string;
  directorate: string;
  company_name: string;
  status: string;
  employee_code?: string;
  position?: string;
  phone_number?: string;
  start_date?: string;
  created_at?: string;
  updated_at?: string;
}

interface InviteFormData {
  email: string;
  password: string;
  name: string;
  surname: string;
  role: string;
  position: string;
  department: string;
  directorate: string;
  companyName: string;
  employeeCode: string;
  fatherName: string;
  phoneNumber: string;
  emergencyContact: string;
  startDate: string;
}

const UserManagement: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showPassword, setShowPassword] = useState(false);
  const [showFloorAssignment, setShowFloorAssignment] = useState<{userId: string; userName: string} | null>(null);
  const [pendingReceptionistUser, setPendingReceptionistUser] = useState<{userId: string; userName: string} | null>(null);

  const [createForm, setCreateForm] = useState<InviteFormData>({
    email: '',
    password: '',
    name: '',
    surname: '',
    role: 'system-admin', // Default to system-admin (first active role)
    position: 'Employee',
    department: 'General',
    directorate: 'General',
    companyName: 'Company',
    employeeCode: '',
    fatherName: '',
    phoneNumber: '',
    emergencyContact: '',
    startDate: ''
  });

  // Check permissions
  if (!hasPermission('system-settings')) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Access Denied</h3>
        <p className="text-gray-600 dark:text-gray-400">You don't have permission to manage users.</p>
      </div>
    );
  }

  // Load users and roles on mount
  useEffect(() => {
    loadUsers();
    loadRoles();
  }, []);

  // Update default role when roles are loaded
  useEffect(() => {
    if (roles.length > 0 && !createForm.role) {
      setCreateForm(prev => ({
        ...prev,
        role: roles[0].role_name
      }));
    }
  }, [roles]);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!isSupabaseAvailable()) {
        console.log('📱 Database not available - using demo users');
        setUsers([]);
        return;
      }

      const userData = await userService.getAllUsers();
      setUsers(userData);
      console.log(`✅ Loaded ${userData.length} users from database`);

    } catch (err) {
      console.error('❌ Failed to load users from database:', err);
      setError(err instanceof Error ? err.message : 'Failed to load users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRoles = useCallback(async () => {
    try {
      setLoadingRoles(true);

      if (!isSupabaseAvailable()) {
        console.log('📱 Database not available - using default roles');
        setRoles([]);
        return;
      }

      const rolesData = await roleService.getAllRoles();
      setRoles(rolesData);
      console.log(`✅ Loaded ${rolesData.length} roles from database`);

    } catch (err) {
      console.error('❌ Failed to load roles from database:', err);
      setRoles([]);
    } finally {
      setLoadingRoles(false);
    }
  }, []);

  // Filter users
  const filteredUsers = useMemo(() => {
    return users.filter(userProfile => {
      const matchesSearch = !searchTerm || 
        userProfile.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        userProfile.surname?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        userProfile.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        userProfile.employee_code?.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesRole = roleFilter === 'all' || userProfile.role === roleFilter;
      const matchesStatus = statusFilter === 'all' || userProfile.status === statusFilter;
      
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchTerm, roleFilter, statusFilter]);

  // Handle user invitation
  const handleCreateUser = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);

    try {
      // Validate required fields
      if (!createForm.email || !createForm.password || !createForm.name || !createForm.surname) {
        setError('Email, password, name, and surname are required');
        setLoading(false);
        return;
      }

      console.log('📧 Step 1/4: Checking if user already exists...');

      // Check if user already exists
      const userExists = await userService.userExistsByEmail(createForm.email);
      if (userExists) {
        setError(`User with email ${createForm.email} already exists`);
        setLoading(false);
        return;
      }

      console.log('🔐 Step 2/4: Creating user account...');

      // Prepare complete metadata for user profile creation
      const metadata: CreateUserMetadata = {
        name: createForm.name.trim(),
        surname: createForm.surname.trim(),
        role: createForm.role,
        position: createForm.position,
        department: createForm.department,
        directorate: createForm.directorate,
        companyName: createForm.companyName,
        employeeCode: createForm.employeeCode.trim(),
        fatherName: createForm.fatherName.trim(),
        phoneNumber: createForm.phoneNumber.trim(),
        emergencyContact: createForm.emergencyContact.trim(),
        startDate: createForm.startDate || null,
        requires_password_change: true
      };

      // Create user account using standard signup (not admin API)
      const { data: signUpData, error: signUpError } = await userService.signUpUser(
        createForm.email,
        createForm.password,
        metadata
      );

      if (signUpError) {
        throw signUpError;
      }

      if (!signUpData?.user) {
        throw new Error('User creation failed - no user data returned');
      }

      console.log('✅ User created in auth.users:', signUpData.user.id);
      console.log('⏳ Waiting for trigger to create profiles...');

      // Wait for trigger to complete and verify user creation
      const verification = await userService.verifyUserCreated(createForm.email, 8);

      if (!verification.success) {
        throw new Error(
          'User created but verification failed. Please refresh the page and check if user appears in the list.'
        );
      }

      console.log('✅ Step 3/4: User created and verified successfully');
      console.log('🔄 Step 4/4: Refreshing user list...');

      // Reload users to show the new user immediately
      await loadUsers();

      console.log('✅ All steps completed successfully!');

      // If role is receptionist, show floor assignment modal
      if (createForm.role === 'receptionist' && signUpData.user.id) {
        setPendingReceptionistUser({
          userId: signUpData.user.id,
          userName: `${createForm.name} ${createForm.surname}`
        });
        setSuccessMessage(`✅ User ${createForm.email} created successfully! Now assign floors for reception access.`);
        setShowCreateModal(false);
        resetCreateForm();
        setShowFloorAssignment({
          userId: signUpData.user.id,
          userName: `${createForm.name} ${createForm.surname}`
        });
        return;
      }

      setSuccessMessage(
        `✅ User created and verified successfully!\n\n` +
        `Email: ${createForm.email}\n` +
        `Role: ${createForm.role}\n` +
        `Status: Active\n\n` +
        `The user can now log in immediately with the provided credentials.`
      );
      setShowCreateModal(false);
      resetCreateForm();

    } catch (err) {
      console.error('❌ User creation failed:', err);

      // Provide detailed error messages
      let errorMessage = 'Failed to create user';
      if (err instanceof Error) {
        if (err.message.includes('verification failed')) {
          errorMessage = `User may have been created but verification failed. Please refresh the page and check if "${createForm.email}" appears in the user list. If not, try again.`;
        } else if (err.message.includes('already exists')) {
          errorMessage = `User with email "${createForm.email}" already exists`;
        } else if (err.message.includes('password')) {
          errorMessage = `Password error: ${err.message}`;
        } else {
          errorMessage = err.message;
        }
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [createForm, loadUsers]);

  // Reset form
  const resetCreateForm = useCallback(() => {
    // Use first active role from the roles list, default to system-admin
    const defaultRole = roles.length > 0 ? roles[0].role_name : 'system-admin';

    setCreateForm({
      email: '',
      password: '',
      name: '',
      surname: '',
      role: defaultRole,
      position: 'Employee',
      department: 'General',
      directorate: 'General',
      companyName: 'Company',
      employeeCode: '',
      fatherName: '',
      phoneNumber: '',
      emergencyContact: '',
      startDate: ''
    });
  }, [roles]);

  // Generate password
  const generatePassword = useCallback(() => {
    const password = userService.generateTemporaryPassword();
    setCreateForm(prev => ({ ...prev, password }));
  }, []);

  // Handle floor assignments for receptionist
  const handleSaveFloorAssignments = useCallback(async (assignments: Array<{
    floorId: string;
    buildingId: string;
    assignmentType: 'temporary' | 'permanent';
    startDate?: string;
    endDate?: string;
  }>) => {
    if (!showFloorAssignment) return;

    try {
      const client = getEffectiveClient();
      if (!client) {
        throw new Error('Database not available');
      }

      // Insert floor assignments
      const assignmentRecords = assignments.map(assignment => ({
        user_id: showFloorAssignment.userId,
        floor_id: assignment.floorId,
        building_id: assignment.buildingId,
        assignment_type: assignment.assignmentType,
        start_date: assignment.startDate || null,
        end_date: assignment.endDate || null,
        is_active: true,
        assigned_by: user?.id || null,
      }));

      const { error } = await client
        .from('receptionist_floor_assignments')
        .insert(assignmentRecords);

      if (error) throw error;

      setSuccessMessage(
        `✅ Receptionist ${showFloorAssignment.userName} created successfully with ${assignments.length} floor assignment(s)!`
      );

      setShowFloorAssignment(null);
      setPendingReceptionistUser(null);
      await loadUsers();
    } catch (err) {
      console.error('Error saving floor assignments:', err);
      throw new Error('Failed to save floor assignments');
    }
  }, [showFloorAssignment, user, loadUsers]);

  // Copy to clipboard
  const copyToClipboard = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSuccessMessage('Copied to clipboard');
      setTimeout(() => setSuccessMessage(null), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  }, []);

  // Clear messages
  useEffect(() => {
    if (error || successMessage) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccessMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, successMessage]);

  // Get role badge color
  const getRoleBadgeColor = useCallback((role: string) => {
    switch (role) {
      case 'system-admin':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'hr-business-partner':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'receptionist':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
    }
  }, []);

  // Get status badge color
  const getStatusBadgeColor = useCallback((status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'inactive':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'on-leave':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">User Management</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">Manage system users and role-based permissions</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Total Users: {users.length} | Active: {users.filter(u => u.status === 'active').length}
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <button
            onClick={loadUsers}
            disabled={loading}
            className="px-4 py-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors disabled:opacity-50 flex items-center space-x-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{error}</span>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-gray-500 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-green-800 dark:text-green-300">{successMessage}</span>
          <button
            onClick={() => setSuccessMessage(null)}
            className="ml-auto text-gray-500 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            />
          </div>
          
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Roles ({users.length})</option>
            {roles.map(role => (
              <option key={role.id} value={role.role_name}>
                {role.display_name} ({users.filter(u => u.role === role.role_name).length})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="on-leave">On Leave</option>
          </select>

          <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
            <Filter className="w-4 h-4 mr-2" />
            {filteredUsers.length} of {users.length} users
          </div>
        </div>
      </div>

      {/* Users List */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-600" />
            <p className="text-gray-600 dark:text-gray-400">Loading users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center">
            <Users className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No users found</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {users.length === 0 
                ? "No users have been created yet." 
                : "No users match your search criteria."
              }
            </p>
            {users.length === 0 && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Create First User
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-neutral-700">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Role
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Department
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-neutral-700">
                {filteredUsers.map((userProfile) => (
                  <tr key={userProfile.user_id} className="hover:bg-gray-50 dark:hover:bg-neutral-700">
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center">
                          <UserIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {userProfile.name} {userProfile.surname}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {userProfile.email}
                          </div>
                          {userProfile.employee_code && (
                            <div className="text-xs text-gray-400 dark:text-gray-500">
                              Code: {userProfile.employee_code}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getRoleBadgeColor(userProfile.role)}`}>
                        {userProfile.role.replace('-', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                      {userProfile.department}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeColor(userProfile.status)}`}>
                        {userProfile.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400">
                      {userProfile.created_at ? new Date(userProfile.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setSelectedUser(userProfile)}
                          className="text-primary-600 dark:text-primary-400 hover:text-primary-800 p-1"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setShowDeleteConfirm(userProfile.user_id)}
                          className="text-red-600 dark:text-red-400 hover:text-red-800 p-1"
                          title="Delete user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invite User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create New User</h2>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateForm();
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={createForm.email}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={createForm.password}
                      onChange={(e) => setCreateForm(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full px-3 py-2 pr-20 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      required
                    />
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={generatePassword}
                        className="text-primary-600 hover:text-primary-800"
                        title="Generate password"
                      >
                        <Key className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    value={createForm.name}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    value={createForm.surname}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, surname: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Role *
                  </label>
                  <select
                    value={createForm.role}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, role: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                    disabled={loadingRoles}
                  >
                    {loadingRoles ? (
                      <option value="">Loading roles...</option>
                    ) : roles.length === 0 ? (
                      <option value="system-admin">System Administrator - Full Access</option>
                    ) : (
                      roles.map(role => (
                        <option key={role.id} value={role.role_name}>
                          {role.display_name} - {role.description}
                        </option>
                      ))
                    )}
                  </select>
                  {!loadingRoles && roles.length > 0 && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {(() => {
                        const selectedRole = roles.find(r => r.role_name === createForm.role);
                        return selectedRole?.description || 'Select a role to see its description';
                      })()}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Position
                  </label>
                  <input
                    type="text"
                    value={createForm.position}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, position: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={createForm.department}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, department: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={createForm.companyName}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, companyName: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Directorate
                  </label>
                  <input
                    type="text"
                    value={createForm.directorate}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, directorate: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Employee Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={createForm.employeeCode}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, employeeCode: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="Leave empty for auto-generation"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={createForm.phoneNumber}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, phoneNumber: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Father's Name
                  </label>
                  <input
                    type="text"
                    value={createForm.fatherName}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, fatherName: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Emergency Contact
                  </label>
                  <input
                    type="tel"
                    value={createForm.emergencyContact}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, emergencyContact: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={createForm.startDate}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, startDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetCreateForm();
                    setError(null);
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create User</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Details Modal */}
      {selectedUser && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">User Details</h2>
              <button
                onClick={() => setSelectedUser(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Name</label>
                <p className="text-gray-900 dark:text-white">{selectedUser.name} {selectedUser.surname}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Email</label>
                <p className="text-gray-900 dark:text-white">{selectedUser.email}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Role</label>
                <p className="text-gray-900 dark:text-white">{selectedUser.role.replace('-', ' ')}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Department</label>
                <p className="text-gray-900 dark:text-white">{selectedUser.department}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">Status</label>
                <p className="text-gray-900 dark:text-white">{selectedUser.status}</p>
              </div>
            </div>

            {selectedUser.role === 'receptionist' && (
              <div className="mt-6 pt-4 border-t border-gray-200 dark:border-neutral-700">
                <button
                  onClick={() => {
                    setShowFloorAssignment({
                      userId: selectedUser.user_id,
                      userName: `${selectedUser.name} ${selectedUser.surname}`
                    });
                    setSelectedUser(null);
                  }}
                  className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center justify-center space-x-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Assign Floors</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-red-600 dark:text-red-400">Delete User</h2>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Are you sure you want to delete this user? This action cannot be undone and will remove all associated data.
            </p>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await userService.deleteUser(showDeleteConfirm);
                    setSuccessMessage('User deleted successfully');
                    setShowDeleteConfirm(null);
                    loadUsers();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to delete user');
                    setShowDeleteConfirm(null);
                  }
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}

      {showFloorAssignment && (
        <FloorAssignmentModal
          userId={showFloorAssignment.userId}
          userName={showFloorAssignment.userName}
          onClose={() => {
            setShowFloorAssignment(null);
            setPendingReceptionistUser(null);
            loadUsers();
          }}
          onSave={handleSaveFloorAssignments}
        />
      )}
    </div>
  );
};

export default UserManagement;