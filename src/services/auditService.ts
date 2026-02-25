/**
 * Audit Service
 * Handles logging of all user actions and system changes
 */
import { isSupabaseAvailable, getEffectiveClient } from '../lib/database';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: string;
  entityType: 'employee' | 'workstation' | 'user' | 'system' | 'floor-assignment' | 'move-request' | 'floor-map' | 'building' | 'pin';
  entityId: string;
  entityName: string;
  changes: Record<string, { from: any; to: any }>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
}

export interface UndoResult {
  success: boolean;
  message: string;
  undoData?: any;
}

export interface UndoableAuditEntry extends AuditLogEntry {
  isUndoable: boolean;
  undoDeadline?: string;
  undoData?: any;
  canUndoNow?: boolean;
  undoStatus?: 'available' | 'expired' | 'reverted' | 'not_available';
}

// Transform function for database records
const transformAuditLogFromDB = (dbLog: any): AuditLogEntry => {
  return {
    id: dbLog.id,
    timestamp: dbLog.created_at,
    userId: dbLog.user_id,
    userName: dbLog.user_name,
    action: dbLog.action,
    entityType: dbLog.entity_type,
    entityId: dbLog.entity_id,
    entityName: dbLog.entity_name,
    changes: dbLog.changes || {},
    ipAddress: dbLog.ip_address,
    userAgent: dbLog.user_agent,
    sessionId: dbLog.session_id
  };
};

const transformUndoableAuditLogFromDB = (dbLog: any): UndoableAuditEntry => {
  return {
    ...transformAuditLogFromDB(dbLog),
    isUndoable: dbLog.is_undoable || false,
    undoDeadline: dbLog.undo_deadline,
    undoData: dbLog.undo_data,
    canUndoNow: dbLog.can_undo_now,
    undoStatus: dbLog.undo_status
  };
};

const transformAuditLogToDB = (auditLog: Omit<AuditLogEntry, 'id' | 'timestamp'>, undoData?: any, isUndoable: boolean = false) => {
  // Generate a valid UUID for user_id if it's null or invalid
  let userId = auditLog.userId;
  if (!userId || !isValidUUID(userId)) {
    userId = '00000000-0000-0000-0000-000000000000'; // System user UUID
  }

  return {
    user_id: userId,
    user_name: auditLog.userName,
    action: auditLog.action,
    entity_type: auditLog.entityType,
    entity_id: auditLog.entityId,
    entity_name: auditLog.entityName,
    changes: auditLog.changes,
    ip_address: auditLog.ipAddress,
    user_agent: auditLog.userAgent,
    session_id: auditLog.sessionId,
    actor_id: userId, // Same as user_id for now
    actor_name: auditLog.userName, // Same as user_name for now
    undo_data: undoData || {},
    is_undoable: isUndoable,
    created_at: new Date().toISOString()
  };
};

// Helper function to validate UUID format
function isValidUUID(str: string): boolean {
  if (!str || typeof str !== 'string') {
    return false;
  }
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

/**
 * Audit Service Functions
 */
export const auditService = {
  /**
   * Log an action to the audit trail
   */
  async logAction(
    entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipAddress' | 'userAgent' | 'sessionId'>,
    options?: {
      undoData?: any;
      isUndoable?: boolean;
    }
  ): Promise<void> {
    if (!isSupabaseAvailable()) {
      console.log('📝 Audit logging skipped - database not available');
      return;
    }

    try {
      const clientIP = await getClientIP();
      const sessionId = getSessionId();
      const userAgent = navigator.userAgent;

      const auditLogData = transformAuditLogToDB({
        ...entry,
        ipAddress: clientIP,
        userAgent,
        sessionId
      }, options?.undoData, options?.isUndoable);

      const client = getEffectiveClient();
      const { error } = await client
        .from('audit_logs')
        .insert(auditLogData);

      if (error) {
        console.error('Failed to log audit entry:', error);
        return;
      }

      console.log('✅ Audit entry logged:', entry.action, entry.entityType, entry.entityName);
    } catch (error) {
      console.error('Audit logging error:', error);
    }
  },

  /**
   * Get undoable audit entries
   */
  async getUndoableEntries(filters?: {
    entityType?: string;
    userId?: string;
    hoursBack?: number;
    limit?: number;
  }): Promise<UndoableAuditEntry[]> {
    if (!isSupabaseAvailable()) {
      console.log('📝 Undoable entries retrieval skipped - database not available');
      return [];
    }

    try {
      const client = getEffectiveClient();
      let query = client
        .from('undoable_audit_entries')
        .select('*')
        .eq('undo_status', 'available');

      // Apply filters
      if (filters?.entityType) {
        query = query.eq('entity_type', filters.entityType);
      }
      if (filters?.userId) {
        query = query.eq('user_id', filters.userId);
      }
      if (filters?.hoursBack) {
        const cutoff = new Date();
        cutoff.setHours(cutoff.getHours() - filters.hoursBack);
        query = query.gte('created_at', cutoff.toISOString());
      }

      // Limit results
      const limit = filters?.limit || 50;
      query = query.limit(limit);

      // Order by creation date
      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching undoable audit entries:', error);
        throw error;
      }

      return (data || []).map(transformUndoableAuditLogFromDB);
    } catch (error) {
      console.error('Undoable audit entries retrieval error:', error);
      throw error;
    }
  },

  /**
   * Perform undo operation
   */
  async undoAction(
    auditEntryId: string,
    undoUserId: string,
    undoUserName: string,
    undoNote?: string
  ): Promise<UndoResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available for undo operations');
    }

    try {
      console.log('🔄 Performing undo operation for audit entry:', auditEntryId);
      const client = getEffectiveClient();

      const { data, error } = await client.rpc('perform_audit_undo', {
        audit_entry_id: auditEntryId,
        undo_user_id: undoUserId,
        undo_user_name: undoUserName,
        undo_note: undoNote
      });

      if (error) {
        console.error('Undo operation failed:', error);
        throw error;
      }

      const result = data as UndoResult;
      console.log('✅ Undo operation completed:', result);
      return result;
    } catch (error) {
      console.error('Undo operation error:', error);
      throw error;
    }
  },

  /**
   * Get all audit log entries
   */
  async getAll(filters?: {
    entityType?: string;
    action?: string;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLogEntry[]; total: number }> {
    if (!isSupabaseAvailable()) {
      console.log('📝 Audit log retrieval skipped - database not available');
      return { logs: [], total: 0 };
    }

    try {
      const client = getEffectiveClient();
      let query = client
        .from('audit_logs')
        .select('*', { count: 'exact' });

      // Apply filters
      if (filters?.entityType && filters.entityType !== 'all') {
        query = query.eq('entity_type', filters.entityType);
      }
      if (filters?.action && filters.action !== 'all') {
        query = query.eq('action', filters.action);
      }
      if (filters?.userId && filters.userId !== 'all') {
        query = query.eq('user_id', filters.userId);
      }
      if (filters?.search) {
        query = query.or(`entity_name.ilike.%${filters.search}%,action.ilike.%${filters.search}%,user_name.ilike.%${filters.search}%`);
      }
      if (filters?.dateFrom) {
        query = query.gte('created_at', filters.dateFrom);
      }
      if (filters?.dateTo) {
        query = query.lte('created_at', filters.dateTo + 'T23:59:59');
      }

      // Add pagination
      const limit = filters?.limit || 50;
      const offset = filters?.offset || 0;
      query = query.range(offset, offset + limit - 1);

      // Order by creation date
      query = query.order('created_at', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        console.error('Error fetching audit logs:', error);
        throw error;
      }

      return {
        logs: (data || []).map(transformAuditLogFromDB),
        total: count || 0
      };
    } catch (error) {
      console.error('Audit log retrieval error:', error);
      throw error;
    }
  },

  /**
   * Clear old audit log entries
   */
  async clearOldEntries(daysToKeep: number = 90): Promise<{ cleared: number; errors: string[] }> {
    if (!isSupabaseAvailable()) {
      console.log('🧹 Audit log clearing skipped - database not available');
      return { cleared: 0, errors: ['Database not available'] };
    }

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const client = getEffectiveClient();
      const { data, error } = await client
        .from('audit_logs')
        .delete()
        .lt('created_at', cutoffDate.toISOString())
        .select('id');

      if (error) {
        console.error('Error clearing old audit entries:', error);
        return { cleared: 0, errors: [error.message] };
      }

      const clearedCount = data?.length || 0;
      console.log(`🧹 Cleared ${clearedCount} old audit entries`);
      
      return { cleared: clearedCount, errors: [] };
    } catch (error) {
      console.error('Audit log clearing error:', error);
      return { cleared: 0, errors: [error instanceof Error ? error.message : 'Unknown error'] };
    }
  },

  /**
   * Clear all audit log entries
   */
  async clearAllEntries(): Promise<{ cleared: number; errors: string[] }> {
    if (!isSupabaseAvailable()) {
      console.log('🧹 Audit log clearing skipped - database not available');
      return { cleared: 0, errors: ['Database not available'] };
    }

    try {
      const client = getEffectiveClient();
      
      // First get count
      const { count } = await client
        .from('audit_logs')
        .select('*', { count: 'exact', head: true });

      // Then delete all
      const { error } = await client
        .from('audit_logs')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all records

      if (error) {
        console.error('Error clearing all audit entries:', error);
        return { cleared: 0, errors: [error.message] };
      }

      const clearedCount = count || 0;
      console.log(`🧹 Cleared all ${clearedCount} audit entries`);
      
      return { cleared: clearedCount, errors: [] };
    } catch (error) {
      console.error('Audit log clearing error:', error);
      return { cleared: 0, errors: [error instanceof Error ? error.message : 'Unknown error'] };
    }
  }
};

/**
 * Helper functions
 */
async function getClientIP(): Promise<string> {
  try {
    // Try to get real client IP
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || 'unknown';
  } catch {
    return 'unknown';
  }
}

function getSessionId(): string {
  let sessionId = sessionStorage.getItem('dgspace_session_id');
  if (!sessionId) {
    sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('dgspace_session_id', sessionId);
  }
  return sessionId;
}

/**
 * Helper function to create audit log entry for data changes
 */
export const createAuditEntry = (
  action: string,
  entityType: AuditLogEntry['entityType'],
  entityId: string,
  entityName: string,
  changes: Record<string, { from: any; to: any }>,
  user: { id: string; name: string; surname: string } | null,
  undoData?: any
): Omit<AuditLogEntry, 'id' | 'timestamp' | 'ipAddress' | 'userAgent' | 'sessionId'> => {
  // Ensure we have valid data
  const safeEntityId = entityId || 'unknown';
  const safeEntityName = entityName || 'Unknown Entity';
  const safeChanges = changes || {};
  
  if (!user) {
    return {
      userId: '00000000-0000-0000-0000-000000000000',
      userName: 'System',
      action,
      entityType,
      entityId: safeEntityId,
      entityName: safeEntityName,
      changes: safeChanges
    };
  }
  
  // Ensure user has valid UUID
  const userId = user.id && isValidUUID(user.id) ? user.id : '00000000-0000-0000-0000-000000000000';
  
  return {
    userId: userId,
    userName: `${user.name} ${user.surname}`,
    action,
    entityType,
    entityId: safeEntityId,
    entityName: safeEntityName,
    changes: safeChanges
  };
};

/**
 * Automatically log common actions
 */
export const auditLogger = {
  async logEmployeeAction(
    action: 'CREATE' | 'UPDATE' | 'DELETE', 
    employee: any, 
    changes: any = {}, 
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['CREATE', 'UPDATE', 'DELETE'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'employee',
        employee.id,
        `${employee.name} ${employee.surname}`,
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log employee action:', error);
    }
  },

  async logWorkstationAction(
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'ASSIGN' | 'UNASSIGN', 
    workstation: any, 
    changes: any = {}, 
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['CREATE', 'UPDATE', 'DELETE', 'ASSIGN', 'UNASSIGN'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'workstation',
        workstation.id,
        workstation.code,
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log workstation action:', error);
    }
  },

  async logSystemAction(action: string, description: string, changes: any = {}, user: any, undoData?: any) {
    try {
      const isUndoable = false; // System actions are generally not undoable
      await auditService.logAction(createAuditEntry(
        action,
        'system',
        'system',
        description,
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log system action:', error);
    }
  },

  async logUserAction(
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'SIGNUP',
    user: any,
    targetUser: any,
    changes: any = {},
    undoData?: any
  ) {
    try {
      const isUndoable = ['CREATE', 'UPDATE', 'DELETE'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'user',
        targetUser.id || 'unknown',
        targetUser.email || targetUser.userName || 'Unknown User',
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log user action:', error);
    }
  },

  async logFloorMapAction(
    action: 'UPLOAD' | 'UPDATE' | 'DELETE',
    floorMap: any,
    changes: any = {},
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['UPLOAD', 'UPDATE', 'DELETE'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'floor-map',
        floorMap.id || 'unknown',
        `${floorMap.building_id} - ${floorMap.floor_id}`,
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log floor map action:', error);
    }
  },

  async logPinAction(
    action: 'ADD' | 'UPDATE' | 'DELETE',
    pin: any,
    changes: any = {},
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['ADD', 'UPDATE', 'DELETE'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'pin',
        pin.id || 'unknown',
        pin.label || pin.workstation_code || 'Unknown Pin',
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log pin action:', error);
    }
  },

  async logBuildingAction(
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'ADD' | 'REMOVE',
    building: any,
    changes: any = {},
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['CREATE', 'UPDATE', 'DELETE', 'ADD', 'REMOVE'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'building',
        building.id || building.code || 'unknown',
        building.name || building.code || 'Unknown Building',
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log building action:', error);
    }
  },

  async logFloorAssignmentAction(
    action: 'ASSIGN' | 'UNASSIGN' | 'UPDATE',
    assignment: any,
    changes: any = {},
    user: any,
    undoData?: any
  ) {
    try {
      const isUndoable = ['ASSIGN', 'UNASSIGN'].includes(action);
      await auditService.logAction(createAuditEntry(
        action,
        'floor-assignment',
        assignment.id || 'unknown',
        `${assignment.employeeName || assignment.employee_name || 'Employee'} → ${assignment.workstation || assignment.workstation_code || 'Workstation'}`,
        changes,
        user,
        undoData
      ), {
        undoData,
        isUndoable
      });
    } catch (error) {
      console.warn('Failed to log floor assignment action:', error);
    }
  }
};