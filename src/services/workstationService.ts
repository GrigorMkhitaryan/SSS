/**
 * Workstation Service - Database Operations
 * Handles all workstation CRUD operations with Supabase integration
 */
import { supabase, isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import type { AppWorkstation } from '../types';
import { auditLogger } from './auditService';

// Transform functions between app and database formats
const transformWorkstationFromDB = (dbWorkstation: any): AppWorkstation => {
  return {
    id: dbWorkstation.id,
    code: dbWorkstation.code,
    x: dbWorkstation.x_position || 0,
    y: dbWorkstation.y_position || 0,
    width: dbWorkstation.width || 60,
    height: dbWorkstation.height || 40,
    zone: dbWorkstation.zone,
    floor: dbWorkstation.floor,
    building: dbWorkstation.building,
    status: dbWorkstation.status || 'vacant',
    assignedUser: dbWorkstation.assigned_user,
    assignedTeam: dbWorkstation.assigned_team,
    type: dbWorkstation.type || 'fixed',
    roomNumber: dbWorkstation.room_number,
    roomType: dbWorkstation.room_type,
    employeeCode: dbWorkstation.employee_code,
    capacity: dbWorkstation.capacity || 1,
    notes: dbWorkstation.notes,
    isActive: dbWorkstation.is_active !== false,
    equipment: dbWorkstation.equipment || [],
    accessibilityFeatures: dbWorkstation.accessibility_features || []
  };
};

const transformWorkstationToDB = (workstation: Partial<AppWorkstation>) => {
  const dbWorkstation: any = {
    updated_at: new Date().toISOString()
  };
  
  // Only include defined properties
  if (workstation.code !== undefined) dbWorkstation.code = workstation.code?.toUpperCase()?.trim();
  if (workstation.x !== undefined) dbWorkstation.x_position = workstation.x;
  if (workstation.y !== undefined) dbWorkstation.y_position = workstation.y;
  if (workstation.width !== undefined) dbWorkstation.width = workstation.width;
  if (workstation.height !== undefined) dbWorkstation.height = workstation.height;
  if (workstation.zone !== undefined) dbWorkstation.zone = workstation.zone?.toLowerCase()?.trim();
  if (workstation.floor !== undefined) dbWorkstation.floor = workstation.floor?.toLowerCase()?.trim();
  if (workstation.building !== undefined) dbWorkstation.building = workstation.building?.toLowerCase()?.trim();
  if (workstation.status !== undefined) dbWorkstation.status = workstation.status;
  if (workstation.assignedUser !== undefined) dbWorkstation.assigned_user = workstation.assignedUser;
  if (workstation.assignedTeam !== undefined) dbWorkstation.assigned_team = workstation.assignedTeam;
  if (workstation.type !== undefined) dbWorkstation.type = workstation.type;
  if (workstation.roomNumber !== undefined) dbWorkstation.room_number = workstation.roomNumber;
  if (workstation.roomType !== undefined) dbWorkstation.room_type = workstation.roomType;
  if (workstation.employeeCode !== undefined) dbWorkstation.employee_code = workstation.employeeCode?.toUpperCase()?.trim();
  if ((workstation as any).capacity !== undefined) dbWorkstation.capacity = (workstation as any).capacity;
  if ((workstation as any).notes !== undefined) dbWorkstation.notes = (workstation as any).notes;
  if ((workstation as any).isActive !== undefined) dbWorkstation.is_active = (workstation as any).isActive;
  if ((workstation as any).equipment !== undefined) dbWorkstation.equipment = (workstation as any).equipment;
  if ((workstation as any).accessibilityFeatures !== undefined) dbWorkstation.accessibility_features = (workstation as any).accessibilityFeatures;
  
  return dbWorkstation;
};

/**
 * Workstation Service Functions
 */
export const workstationService = {
  /**
   * Get all workstations from database
   */
  async getAll(): Promise<AppWorkstation[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('🏢 Fetching all workstations from database...');
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Database query error:', error);
        throw new Error(`Failed to fetch workstations: ${error.message}`);
      }
      
      const workstations = (data || []).map(transformWorkstationFromDB);
      console.log(`✅ Loaded ${workstations.length} workstations from database`);
      return workstations;
    } catch (error) {
      console.error('Workstation service getAll error:', error);
      throw error;
    }
  },

  /**
   * Get workstation by ID
   */
  async getById(id: string): Promise<AppWorkstation | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .select('*')
        .eq('id', id)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      return data ? transformWorkstationFromDB(data) : null;
    } catch (error) {
      console.error('Workstation service getById error:', error);
      throw error;
    }
  },

  /**
   * Create new workstation
   */
  async create(workstation: Omit<AppWorkstation, 'id'>): Promise<AppWorkstation> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    // Validate required fields
    if (!workstation.code?.trim() || !workstation.building?.trim() || !workstation.floor?.trim() || !workstation.zone?.trim()) {
      throw new Error('Workstation code, building, floor, and zone are required');
    }

    try {
      console.log('🏢 Creating workstation in database:', workstation.code);
      
      const dbWorkstation = transformWorkstationToDB(workstation);
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .insert([dbWorkstation])
        .select()
        .single();

      if (error) {
        console.error('❌ Database insert error:', error);
        if (error.code === '23505') {
          throw new Error(`Workstation code '${workstation.code}' already exists`);
        }
        throw new Error(`Database error: ${error.message}`);
      }
      
      const createdWorkstation = transformWorkstationFromDB(data);
      console.log('✅ Workstation created successfully in database');
      
      return createdWorkstation;
    } catch (error) {
      console.error('Workstation service create error:', error);
      throw error;
    }
  },

  /**
   * Update workstation
   */
  async update(id: string, updates: Partial<AppWorkstation>): Promise<AppWorkstation | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Workstation ID is required');
    }

    try {
      console.log('📝 Updating workstation in database:', id);
      
      const dbUpdates = transformWorkstationToDB(updates);
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) {
        console.error('❌ Database update error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      if (!data) {
        throw new Error('Workstation not found');
      }
      
      const updatedWorkstation = transformWorkstationFromDB(data);
      console.log('✅ Workstation updated successfully in database');
      
      return updatedWorkstation;
    } catch (error) {
      console.error('Workstation service update error:', error);
      throw error;
    }
  },

  /**
   * Assign employee to workstation using database function
   */
  async assignEmployee(workstationId: string, employeeId?: string, user?: any): Promise<{ success: boolean; message: string }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('🔗 Assigning workstation via database function:', { workstationId, employeeId });

      // Get current workstation state for audit log
      const { data: workstation } = await getEffectiveClient()
        .from('workstations')
        .select('*')
        .eq('id', workstationId)
        .single();

      const oldState = {
        assigned_user: workstation?.assigned_user,
        status: workstation?.status,
        employee_code: workstation?.employee_code
      };

      const { data, error } = await getEffectiveClient().rpc('assign_workstation', {
        p_workstation_id: workstationId,
        p_employee_id: employeeId || null
      });

      if (error) {
        console.error('❌ Database assignment function error:', error);
        throw new Error(`Assignment failed: ${error.message}`);
      }

      const result = data as { success: boolean; error?: string; message?: string };

      if (!result.success) {
        throw new Error(result.error || 'Assignment failed');
      }

      // Get employee name for audit log
      let employeeName = 'Unknown';
      if (employeeId) {
        const { data: employee } = await getEffectiveClient()
          .from('employees')
          .select('name, surname')
          .eq('id', employeeId)
          .single();
        if (employee) {
          employeeName = `${employee.name} ${employee.surname}`;
        }
      }

      // Log the assignment action
      if (user) {
        await auditLogger.logWorkstationAction(
          'ASSIGN',
          { id: workstationId, code: workstation?.code || 'Unknown' },
          {
            assigned_user: { from: oldState.assigned_user, to: employeeName },
            status: { from: oldState.status, to: 'occupied' }
          },
          user,
          oldState // Undo data
        );
      }

      console.log('✅ Workstation assigned successfully via database function');
      return { success: true, message: result.message || 'Assignment successful' };
    } catch (error) {
      console.error('Workstation service assignEmployee error:', error);
      throw error;
    }
  },

  /**
   * Unassign employee from workstation using database function
   */
  async unassignEmployee(workstationId: string, user?: any): Promise<{ success: boolean; message: string }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('🔗 Unassigning employee from workstation via database function:', workstationId);

      // Get current workstation state for audit log
      const { data: workstation } = await getEffectiveClient()
        .from('workstations')
        .select('*')
        .eq('id', workstationId)
        .single();

      const oldState = {
        assigned_user: workstation?.assigned_user,
        assigned_team: workstation?.assigned_team,
        employee_code: workstation?.employee_code,
        status: workstation?.status
      };

      const { data, error } = await getEffectiveClient().rpc('unassign_workstation', {
        p_workstation_id: workstationId
      });

      if (error) {
        console.error('❌ Unassignment function error:', error);
        throw new Error(`Unassignment failed: ${error.message}`);
      }

      const result = data as { success: boolean; error?: string; message?: string };

      if (!result.success) {
        throw new Error(result.error || 'Unassignment failed');
      }

      // Log the unassignment action
      if (user) {
        await auditLogger.logWorkstationAction(
          'UNASSIGN',
          { id: workstationId, code: workstation?.code || 'Unknown' },
          {
            assigned_user: { from: oldState.assigned_user, to: null },
            status: { from: oldState.status, to: 'vacant' }
          },
          user,
          oldState // Undo data
        );
      }

      console.log('✅ Employee unassigned successfully via database function');
      return { success: true, message: result.message || 'Unassignment successful' };
    } catch (error) {
      console.error('Workstation service unassignEmployee error:', error);
      throw error;
    }
  },

  /**
   * Get assignment statistics
   */
  async getAssignmentStats(): Promise<{
    totalEmployees: number;
    assignedEmployees: number;
    unassignedEmployees: number;
    totalWorkstations: number;
    occupiedWorkstations: number;
    vacantWorkstations: number;
    utilizationRate: number;
  }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('get_assignment_status');

      if (error) {
        console.error('❌ Stats function error:', error);
        throw new Error(`Failed to get stats: ${error.message}`);
      }

      return {
        totalEmployees: data.total_employees || 0,
        assignedEmployees: data.assigned_employees || 0,
        unassignedEmployees: data.unassigned_employees || 0,
        totalWorkstations: data.total_workstations || 0,
        occupiedWorkstations: data.occupied_workstations || 0,
        vacantWorkstations: data.vacant_workstations || 0,
        utilizationRate: data.utilization_rate || 0
      };
    } catch (error) {
      console.error('Workstation service getAssignmentStats error:', error);
      throw error;
    }
  },

  /**
   * Get zone utilization data
   */
  async getZoneUtilization(building?: string, floor?: string, zone?: string): Promise<Array<{
    building: string;
    floor: string;
    zone: string;
    totalWorkstations: number;
    occupiedWorkstations: number;
    vacantWorkstations: number;
    utilizationRate: number;
  }>> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('get_zone_utilization', {
        p_building: building || null,
        p_floor: floor || null,
        p_zone: zone || null
      });

      if (error) {
        console.error('❌ Zone utilization function error:', error);
        throw new Error(`Failed to get zone utilization: ${error.message}`);
      }

      return (data || []).map((row: any) => ({
        building: row.building,
        floor: row.floor,
        zone: row.zone,
        totalWorkstations: parseInt(row.total_workstations) || 0,
        occupiedWorkstations: parseInt(row.occupied_workstations) || 0,
        vacantWorkstations: parseInt(row.vacant_workstations) || 0,
        utilizationRate: parseFloat(row.utilization_rate) || 0
      }));
    } catch (error) {
      console.error('Workstation service getZoneUtilization error:', error);
      throw error;
    }
  },

  /**
   * Update workstation status
   */
  async updateStatus(id: string, status: 'occupied' | 'vacant'): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim() || !status) {
      throw new Error('Workstation ID and status are required');
    }
    
    if (!['occupied', 'vacant'].includes(status)) {
      throw new Error('Status must be either "occupied" or "vacant"');
    }

    try {
      console.log(`🔄 Updating workstation ${id} status to ${status}...`);
      
      if (status === 'vacant') {
        // Use unassign function for vacant status
        const result = await this.unassignEmployee(id);
        if (!result.success) {
          throw new Error(result.message);
        }
      } else {
        // For occupied status, just update the status (assignment should be done separately)
        const { error } = await getEffectiveClient()
          .from('workstations')
          .update({ 
            status: 'occupied',
            updated_at: new Date().toISOString()
          })
          .eq('id', id);

        if (error) {
          console.error('❌ Status update error:', error);
          throw new Error(`Status update failed: ${error.message}`);
        }
      }
      
      console.log('✅ Workstation status updated successfully');
    } catch (error) {
      console.error('Workstation service updateStatus error:', error);
      throw error;
    }
  },

  /**
   * Delete workstation
   */
  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Workstation ID is required');
    }

    try {
      console.log('🗑️ Deleting workstation from database:', id);
      
      // First, unassign any employee using the function
      try {
        await this.unassignEmployee(id);
      } catch (unassignError) {
        console.warn('Failed to unassign employee before deletion:', unassignError);
      }
      
      // Delete workstation
      const { error } = await getEffectiveClient()
        .from('workstations')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('❌ Database delete error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      console.log('✅ Workstation deleted successfully from database');
    } catch (error) {
      console.error('Workstation service delete error:', error);
      throw error;
    }
  },

  /**
   * Bulk insert workstations
   */
  async bulkInsert(workstations: AppWorkstation[]): Promise<AppWorkstation[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!Array.isArray(workstations) || workstations.length === 0) {
      throw new Error('Valid workstations array is required');
    }

    try {
      console.log(`📦 Bulk inserting ${workstations.length} workstations...`);
      
      const dbWorkstations = workstations.map(ws => transformWorkstationToDB(ws));
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .insert(dbWorkstations)
        .select();

      if (error) {
        console.error('❌ Bulk insert error:', error);
        throw new Error(`Bulk insert failed: ${error.message}`);
      }
      
      const insertedWorkstations = (data || []).map(transformWorkstationFromDB);
      console.log(`✅ Successfully inserted ${insertedWorkstations.length} workstations`);
      
      return insertedWorkstations;
    } catch (error) {
      console.error('Workstation service bulkInsert error:', error);
      throw error;
    }
  },

  /**
   * Get workstation types
   */
  async getWorkstationTypes(): Promise<Array<{
    id: string;
    name: string;
    displayName: string;
    description?: string;
    defaultWidth: number;
    defaultHeight: number;
    isShared: boolean;
  }>> {
    if (!isSupabaseAvailable()) {
      return [
        { id: '1', name: 'standard-desk', displayName: 'Standard Desk', defaultWidth: 60, defaultHeight: 40, isShared: false },
        { id: '2', name: 'hot-desk', displayName: 'Hot Desk', defaultWidth: 60, defaultHeight: 40, isShared: true }
      ];
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('workstation_types')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;

      return (data || []).map(type => ({
        id: type.id,
        name: type.name,
        displayName: type.display_name,
        description: type.description,
        defaultWidth: type.default_width || 60,
        defaultHeight: type.default_height || 40,
        isShared: type.is_shared || false
      }));
    } catch (error) {
      console.error('Workstation service getWorkstationTypes error:', error);
      throw error;
    }
  },

  /**
   * Get room types
   */
  async getRoomTypes(): Promise<Array<{
    id: string;
    name: string;
    displayName: string;
    description?: string;
    category: string;
  }>> {
    if (!isSupabaseAvailable()) {
      return [
        { id: '1', name: 'office', displayName: 'Office', category: 'office' },
        { id: '2', name: 'meeting-room', displayName: 'Meeting Room', category: 'meeting' }
      ];
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('room_types')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;

      return (data || []).map(type => ({
        id: type.id,
        name: type.name,
        displayName: type.display_name,
        description: type.description,
        category: type.category || 'office'
      }));
    } catch (error) {
      console.error('Workstation service getRoomTypes error:', error);
      throw error;
    }
  }
};