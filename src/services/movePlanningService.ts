/**
 * Move Planning Service - Database Operations
 * Handles all move planning CRUD operations with Supabase integration
 */
import { supabase, isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import type { AppMoveRequest } from '../types';

// Enhanced move request interface for database
export interface MoveRequest {
  id: string;
  requestNumber: string;
  title: string;
  description?: string;
  moveType: 'individual' | 'team' | 'department' | 'bulk' | 'emergency';
  moveScope: 'workstation' | 'floor' | 'building' | 'office_relocation';
  priority: 'low' | 'medium' | 'high' | 'urgent' | 'emergency';
  requestedDate: string;
  scheduledStartDate?: string;
  scheduledEndDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'in_progress' | 'completed' | 'cancelled';
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'conditional' | 'escalated';
  executionStatus: 'not_started' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  requestedById?: string;
  requestedByName: string;
  assignedToId?: string;
  assignedToName?: string;
  businessReason: string;
  costCenter?: string;
  budgetCode?: string;
  estimatedCost?: number;
  affectedEmployeesCount: number;
  affectedWorkstationsCount: number;
  requiresItSupport: boolean;
  requiresFacilitiesSupport: boolean;
  tags: string[];
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface MoveRequestItem {
  id: string;
  moveRequestId: string;
  itemType: 'employee' | 'team' | 'department' | 'equipment' | 'group';
  entityId: string;
  entityName: string;
  entityCode?: string;
  currentBuilding?: string;
  currentFloor?: string;
  currentZone?: string;
  currentWorkstationId?: string;
  currentWorkstationCode?: string;
  targetBuilding: string;
  targetFloor: string;
  targetZone: string;
  targetWorkstationId?: string;
  targetWorkstationCode?: string;
  specialRequirements?: string;
  equipmentList: string[];
  notes?: string;
  itemStatus: 'planned' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  movedAt?: string;
  movedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MoveExecution {
  id: string;
  moveRequestId: string;
  executionDate: string;
  startTime?: string;
  endTime?: string;
  executedById?: string;
  executedByName: string;
  executionTeam: string[];
  resourcesUsed: string[];
  itemsCompleted: number;
  itemsFailed: number;
  completionPercentage: number;
  issuesEncountered?: string;
  resolutionNotes?: string;
  lessonsLearned?: string;
  executionStatus: 'in_progress' | 'completed' | 'failed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

// Transform functions
const transformMoveRequestFromDB = (dbRequest: any): MoveRequest => ({
  id: dbRequest.id,
  requestNumber: dbRequest.request_number,
  title: dbRequest.title,
  description: dbRequest.description,
  moveType: dbRequest.move_type,
  moveScope: dbRequest.move_scope,
  priority: dbRequest.priority,
  requestedDate: dbRequest.requested_date,
  scheduledStartDate: dbRequest.scheduled_start_date,
  scheduledEndDate: dbRequest.scheduled_end_date,
  actualStartDate: dbRequest.actual_start_date,
  actualEndDate: dbRequest.actual_end_date,
  status: dbRequest.status,
  approvalStatus: dbRequest.approval_status,
  executionStatus: dbRequest.execution_status,
  requestedById: dbRequest.requested_by_id,
  requestedByName: dbRequest.requested_by_name,
  assignedToId: dbRequest.assigned_to_id,
  assignedToName: dbRequest.assigned_to_name,
  businessReason: dbRequest.business_reason,
  costCenter: dbRequest.cost_center,
  budgetCode: dbRequest.budget_code,
  estimatedCost: dbRequest.estimated_cost,
  affectedEmployeesCount: dbRequest.affected_employees_count || 0,
  affectedWorkstationsCount: dbRequest.affected_workstations_count || 0,
  requiresItSupport: dbRequest.requires_it_support || false,
  requiresFacilitiesSupport: dbRequest.requires_facilities_support || false,
  tags: dbRequest.tags || [],
  metadata: dbRequest.metadata || {},
  createdAt: dbRequest.created_at,
  updatedAt: dbRequest.updated_at,
  createdBy: dbRequest.created_by,
  updatedBy: dbRequest.updated_by
});

const transformMoveRequestToDB = (request: Partial<MoveRequest>) => {
  const dbRequest: any = {
    updated_at: new Date().toISOString()
  };
  
  if (request.title !== undefined) dbRequest.title = request.title?.trim();
  if (request.description !== undefined) dbRequest.description = request.description?.trim();
  if (request.moveType !== undefined) dbRequest.move_type = request.moveType;
  if (request.moveScope !== undefined) dbRequest.move_scope = request.moveScope;
  if (request.priority !== undefined) dbRequest.priority = request.priority;
  if (request.requestedDate !== undefined) dbRequest.requested_date = request.requestedDate;
  if (request.scheduledStartDate !== undefined) dbRequest.scheduled_start_date = request.scheduledStartDate;
  if (request.scheduledEndDate !== undefined) dbRequest.scheduled_end_date = request.scheduledEndDate;
  if (request.actualStartDate !== undefined) dbRequest.actual_start_date = request.actualStartDate;
  if (request.actualEndDate !== undefined) dbRequest.actual_end_date = request.actualEndDate;
  if (request.status !== undefined) dbRequest.status = request.status;
  if (request.approvalStatus !== undefined) dbRequest.approval_status = request.approvalStatus;
  if (request.executionStatus !== undefined) dbRequest.execution_status = request.executionStatus;
  if (request.requestedById !== undefined) dbRequest.requested_by_id = request.requestedById;
  if (request.requestedByName !== undefined) dbRequest.requested_by_name = request.requestedByName?.trim();
  if (request.assignedToId !== undefined) dbRequest.assigned_to_id = request.assignedToId;
  if (request.assignedToName !== undefined) dbRequest.assigned_to_name = request.assignedToName?.trim();
  if (request.businessReason !== undefined) dbRequest.business_reason = request.businessReason?.trim();
  if (request.costCenter !== undefined) dbRequest.cost_center = request.costCenter?.trim();
  if (request.budgetCode !== undefined) dbRequest.budget_code = request.budgetCode?.trim();
  if (request.estimatedCost !== undefined) dbRequest.estimated_cost = request.estimatedCost;
  if (request.affectedEmployeesCount !== undefined) dbRequest.affected_employees_count = request.affectedEmployeesCount;
  if (request.affectedWorkstationsCount !== undefined) dbRequest.affected_workstations_count = request.affectedWorkstationsCount;
  if (request.requiresItSupport !== undefined) dbRequest.requires_it_support = request.requiresItSupport;
  if (request.requiresFacilitiesSupport !== undefined) dbRequest.requires_facilities_support = request.requiresFacilitiesSupport;
  if (request.tags !== undefined) dbRequest.tags = request.tags;
  if (request.metadata !== undefined) dbRequest.metadata = request.metadata;
  if (request.createdBy !== undefined) dbRequest.created_by = request.createdBy?.trim();
  if (request.updatedBy !== undefined) dbRequest.updated_by = request.updatedBy?.trim();
  
  return dbRequest;
};

const transformMoveRequestItemFromDB = (dbItem: any): MoveRequestItem => ({
  id: dbItem.id,
  moveRequestId: dbItem.move_request_id,
  itemType: dbItem.item_type,
  entityId: dbItem.entity_id,
  entityName: dbItem.entity_name,
  entityCode: dbItem.entity_code,
  currentBuilding: dbItem.current_building,
  currentFloor: dbItem.current_floor,
  currentZone: dbItem.current_zone,
  currentWorkstationId: dbItem.current_workstation_id,
  currentWorkstationCode: dbItem.current_workstation_code,
  targetBuilding: dbItem.target_building,
  targetFloor: dbItem.target_floor,
  targetZone: dbItem.target_zone,
  targetWorkstationId: dbItem.target_workstation_id,
  targetWorkstationCode: dbItem.target_workstation_code,
  specialRequirements: dbItem.special_requirements,
  equipmentList: dbItem.equipment_list || [],
  notes: dbItem.notes,
  itemStatus: dbItem.item_status,
  movedAt: dbItem.moved_at,
  movedBy: dbItem.moved_by,
  createdAt: dbItem.created_at,
  updatedAt: dbItem.updated_at
});

/**
 * Move Planning Service Functions
 */
export const movePlanningService = {
  /**
   * Get all move requests with filtering
   */
  async getAll(filters?: {
    status?: string;
    moveType?: string;
    priority?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ requests: MoveRequest[]; total: number }> {
    if (!isSupabaseAvailable()) {
      console.error('❌ Database not available - move requests require database connection');
      return { requests: [], total: 0 };
    }

    try {
      console.log('📊 Fetching move requests from database with filters:', filters);

      let query = getEffectiveClient()
        .from('move_requests')
        .select('*', { count: 'exact' });

      // Apply filters
      if (filters?.status && filters.status !== 'all') {
        query = query.eq('status', filters.status);
      }
      if (filters?.moveType && filters.moveType !== 'all') {
        query = query.eq('move_type', filters.moveType);
      }
      if (filters?.priority && filters.priority !== 'all') {
        query = query.eq('priority', filters.priority);
      }
      if (filters?.search) {
        query = query.or(`title.ilike.%${filters.search}%,description.ilike.%${filters.search}%,business_reason.ilike.%${filters.search}%,requested_by_name.ilike.%${filters.search}%`);
      }
      if (filters?.dateFrom) {
        query = query.gte('requested_date', filters.dateFrom);
      }
      if (filters?.dateTo) {
        query = query.lte('requested_date', filters.dateTo);
      }

      // Pagination
      const limit = filters?.limit || 50;
      const offset = filters?.offset || 0;
      query = query.range(offset, offset + limit - 1);

      // Order by creation date
      query = query.order('created_at', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        console.error('❌ Error fetching move requests:', error);
        console.error('Error details:', {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        throw error;
      }

      console.log('✅ Raw data from database:', data);

      const requests = (data || []).map(transformMoveRequestFromDB);
      console.log(`✅ Loaded ${requests.length} move requests from database`);

      return {
        requests,
        total: count || 0
      };
    } catch (error: any) {
      console.error('Move planning service getAll error:', error);
      console.error('Error stack:', error?.stack);
      throw error;
    }
  },

  /**
   * Get move request by ID
   */
  async getById(id: string): Promise<MoveRequest | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('move_requests')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      return data ? transformMoveRequestFromDB(data) : null;
    } catch (error) {
      console.error('Move planning service getById error:', error);
      throw error;
    }
  },

  /**
   * Create move request using database function
   */
  async create(request: {
    title: string;
    businessReason: string;
    requestedByName: string;
    description?: string;
    moveType?: string;
    moveScope?: string;
    priority?: string;
    requestedById?: string;
    scheduledStartDate?: string;
    metadata?: Record<string, any>;
  }): Promise<{ success: boolean; requestId?: string; requestNumber?: string; error?: string }> {
    if (!isSupabaseAvailable()) {
      console.error('❌ Database not available - move requests require database connection');
      return {
        success: false,
        error: 'Database connection required'
      };
    }

    try {
      console.log('📝 Creating move request in database:', request.title);
      
      const { data, error } = await getEffectiveClient().rpc('create_move_request', {
        p_title: request.title,
        p_business_reason: request.businessReason,
        p_requested_by_name: request.requestedByName,
        p_description: request.description || null,
        p_move_type: request.moveType || 'individual',
        p_move_scope: request.moveScope || 'workstation',
        p_priority: request.priority || 'medium',
        p_requested_by_id: request.requestedById || null,
        p_scheduled_start_date: request.scheduledStartDate || null,
        p_metadata: request.metadata || {}
      });

      if (error) {
        console.error('❌ Database function error:', error);
        throw error;
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to create move request'
        };
      }

      console.log('✅ Move request created successfully:', data.request_number);
      return {
        success: true,
        requestId: data.request_id,
        requestNumber: data.request_number
      };
    } catch (error) {
      console.error('Move planning service create error:', error);
      throw error;
    }
  },

  /**
   * Update move request
   */
  async update(id: string, updates: Partial<MoveRequest>): Promise<MoveRequest | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('📝 Updating move request in database:', id);
      
      const dbUpdates = transformMoveRequestToDB(updates);
      
      const { data, error } = await getEffectiveClient()
        .from('move_requests')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) {
        console.error('❌ Database update error:', error);
        throw error;
      }

      if (!data) {
        throw new Error('Move request not found');
      }

      const updatedRequest = transformMoveRequestFromDB(data);
      console.log('✅ Move request updated successfully');
      
      return updatedRequest;
    } catch (error) {
      console.error('Move planning service update error:', error);
      throw error;
    }
  },

  /**
   * Update move request status using database function
   */
  async updateStatus(
    id: string, 
    status: string, 
    updatedBy: string, 
    notes?: string
  ): Promise<{ success: boolean; oldStatus?: string; newStatus?: string; error?: string }> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Database not available - updating localStorage');
      
      try {
        const saved = localStorage.getItem('moveRequests');
        if (saved) {
          const requests = JSON.parse(saved);
          const requestIndex = requests.findIndex((req: any) => req.id === id);
          
          if (requestIndex >= 0) {
            const oldStatus = requests[requestIndex].status;
            requests[requestIndex].status = status;
            localStorage.setItem('moveRequests', JSON.stringify(requests));
            
            return {
              success: true,
              oldStatus,
              newStatus: status
            };
          }
        }
        
        return {
          success: false,
          error: 'Move request not found'
        };
      } catch (error) {
        console.error('Error updating localStorage:', error);
        return {
          success: false,
          error: 'Failed to update move request'
        };
      }
    }

    try {
      console.log('📝 Updating move request status:', { id, status, updatedBy });
      
      const { data, error } = await getEffectiveClient().rpc('update_move_request_status', {
        p_move_request_id: id,
        p_status: status,
        p_updated_by: updatedBy,
        p_notes: notes || null
      });

      if (error) {
        console.error('❌ Status update function error:', error);
        throw error;
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to update status'
        };
      }

      console.log('✅ Move request status updated successfully');
      return {
        success: true,
        oldStatus: data.old_status,
        newStatus: data.new_status
      };
    } catch (error) {
      console.error('Move planning service updateStatus error:', error);
      throw error;
    }
  },

  /**
   * Delete move request
   */
  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Database not available - deleting from localStorage');
      
      try {
        const saved = localStorage.getItem('moveRequests');
        if (saved) {
          const requests = JSON.parse(saved);
          const filteredRequests = requests.filter((req: any) => req.id !== id);
          localStorage.setItem('moveRequests', JSON.stringify(filteredRequests));
        }
        return;
      } catch (error) {
        console.error('Error deleting from localStorage:', error);
        throw error;
      }
    }

    try {
      console.log('🗑️ Deleting move request from database:', id);
      
      const { error } = await getEffectiveClient()
        .from('move_requests')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('❌ Database delete error:', error);
        throw error;
      }

      console.log('✅ Move request deleted successfully');
    } catch (error) {
      console.error('Move planning service delete error:', error);
      throw error;
    }
  },

  /**
   * Get move request items
   */
  async getItems(moveRequestId: string): Promise<MoveRequestItem[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('move_request_items')
        .select('*')
        .eq('move_request_id', moveRequestId)
        .order('created_at');

      if (error) throw error;
      return (data || []).map(transformMoveRequestItemFromDB);
    } catch (error) {
      console.error('Move planning service getItems error:', error);
      throw error;
    }
  },

  /**
   * Add item to move request using database function
   */
  async addItem(item: {
    moveRequestId: string;
    itemType: string;
    entityId: string;
    entityName: string;
    targetBuilding: string;
    targetFloor: string;
    targetZone: string;
    entityCode?: string;
    currentWorkstationId?: string;
    targetWorkstationId?: string;
    specialRequirements?: string;
  }): Promise<{ success: boolean; itemId?: string; error?: string }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('📝 Adding move request item:', item.entityName);
      
      const { data, error } = await getEffectiveClient().rpc('add_move_request_item', {
        p_move_request_id: item.moveRequestId,
        p_item_type: item.itemType,
        p_entity_id: item.entityId,
        p_entity_name: item.entityName,
        p_target_building: item.targetBuilding,
        p_target_floor: item.targetFloor,
        p_target_zone: item.targetZone,
        p_entity_code: item.entityCode || null,
        p_current_workstation_id: item.currentWorkstationId || null,
        p_target_workstation_id: item.targetWorkstationId || null,
        p_special_requirements: item.specialRequirements || null
      });

      if (error) {
        console.error('❌ Add item function error:', error);
        throw error;
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to add move request item'
        };
      }

      console.log('✅ Move request item added successfully');
      return {
        success: true,
        itemId: data.item_id
      };
    } catch (error) {
      console.error('Move planning service addItem error:', error);
      throw error;
    }
  },

  /**
   * Execute move request using database function
   */
  async execute(
    moveRequestId: string, 
    executedByName: string, 
    executedById?: string, 
    notes?: string
  ): Promise<{ success: boolean; itemsProcessed?: number; itemsFailed?: number; executionId?: string; error?: string }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('⚡ Executing move request:', moveRequestId);
      
      const { data, error } = await getEffectiveClient().rpc('execute_move_request', {
        p_move_request_id: moveRequestId,
        p_executed_by_name: executedByName,
        p_executed_by_id: executedById || null,
        p_execution_notes: notes || null
      });

      if (error) {
        console.error('❌ Execute function error:', error);
        throw error;
      }

      if (!data?.success) {
        return {
          success: false,
          error: data?.error || 'Failed to execute move request'
        };
      }

      console.log('✅ Move request executed successfully');
      return {
        success: true,
        itemsProcessed: data.items_processed,
        itemsFailed: data.items_failed,
        executionId: data.execution_id
      };
    } catch (error) {
      console.error('Move planning service execute error:', error);
      throw error;
    }
  },

  /**
   * Get move request statistics using database function
   */
  async getStats(): Promise<{
    total: number;
    draft: number;
    submitted: number;
    approved: number;
    inProgress: number;
    completed: number;
    cancelled: number;
  }> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Database not available for move stats');
      
      try {
        const saved = localStorage.getItem('moveRequests');
        if (saved) {
          const requests = JSON.parse(saved);
          return {
            total: requests.length,
            draft: requests.filter((r: any) => r.status === 'planned').length,
            submitted: 0,
            approved: requests.filter((r: any) => r.status === 'approved').length,
            inProgress: requests.filter((r: any) => r.status === 'in_progress').length,
            completed: requests.filter((r: any) => r.status === 'completed').length,
            cancelled: requests.filter((r: any) => r.status === 'cancelled').length
          };
        }
      } catch (error) {
        console.error('Error calculating localStorage stats:', error);
      }
      
      return {
        total: 0,
        draft: 0,
        submitted: 0,
        approved: 0,
        inProgress: 0,
        completed: 0,
        cancelled: 0
      };
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('get_move_request_stats');

      if (error) {
        console.error('❌ Stats function error:', error);
        throw error;
      }

      return {
        total: data.total || 0,
        draft: data.draft || 0,
        submitted: data.submitted || 0,
        approved: data.approved || 0,
        inProgress: data.in_progress || 0,
        completed: data.completed || 0,
        cancelled: data.cancelled || 0
      };
    } catch (error) {
      console.error('Move planning service getStats error:', error);
      throw error;
    }
  },

  /**
   * Migrate localStorage data to database
   */
  async migrateLocalStorageData(): Promise<{ success: boolean; migratedCount: number; errors: string[] }> {
    if (!isSupabaseAvailable()) {
      return { success: false, migratedCount: 0, errors: ['Database not available'] };
    }

    try {
      const saved = localStorage.getItem('moveRequests');
      if (!saved) {
        return { success: true, migratedCount: 0, errors: [] };
      }

      const localRequests = JSON.parse(saved);
      let migratedCount = 0;
      const errors: string[] = [];

      for (const localRequest of localRequests) {
        try {
          const result = await this.create({
            title: localRequest.entityName || 'Migrated Move Request',
            businessReason: localRequest.reason || 'Migrated from localStorage',
            requestedByName: localRequest.requestedBy || 'System',
            description: localRequest.notes,
            moveType: localRequest.type === 'employee' ? 'individual' : localRequest.type,
            priority: localRequest.priority || 'medium',
            scheduledStartDate: localRequest.scheduledDate,
            metadata: { migratedFrom: 'localStorage', originalId: localRequest.id }
          });

          if (result.success) {
            migratedCount++;
          } else {
            errors.push(`Failed to migrate ${localRequest.id}: ${result.error}`);
          }
        } catch (error) {
          errors.push(`Error migrating ${localRequest.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      if (migratedCount > 0) {
        localStorage.removeItem('moveRequests');
        console.log(`✅ Migrated ${migratedCount} move requests to database`);
      }

      return {
        success: true,
        migratedCount,
        errors
      };
    } catch (error) {
      console.error('Move planning migration error:', error);
      return {
        success: false,
        migratedCount: 0,
        errors: [error instanceof Error ? error.message : 'Migration failed']
      };
    }
  }
};