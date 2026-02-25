/**
 * Building and Organizational Structure Service
 * Handles CRUD operations with full synchronization
 */
import { supabase, isSupabaseAvailable, getEffectiveClient } from '../lib/database';

export interface Building {
  id: string;
  name: string;
  displayName: string;
  address?: string;
  description?: string;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface Floor {
  id: string;
  buildingId: string;
  name: string;
  displayName: string;
  floorNumber?: number;
  description?: string;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface OrgEntity {
  id: string;
  type: 'directorate' | 'department' | 'unit' | 'team';
  parentId?: string;
  name: string;
  displayName: string;
  code?: string;
  description?: string;
  isActive: boolean;
  isArchived: boolean;
  level?: number;
  fullPath?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface RenameHistory {
  id: string;
  entityType: string;
  entityId: string;
  previousName: string;
  newName: string;
  changedAt: string;
  changedBy: string;
  reason?: string;
}

export interface DeleteResult {
  success: boolean;
  error?: string;
  dependencies?: {
    floors?: number;
    workstations?: number;
    employees?: number;
  };
  mode?: string;
  entityName?: string;
}

export interface RenameResult {
  success: boolean;
  error?: string;
  oldName?: string;
  newName?: string;
  affectedWorkstations?: number;
  affectedEmployees?: number;
}

// Transform functions
const transformBuildingFromDB = (dbBuilding: any): Building => ({
  id: dbBuilding.id,
  name: dbBuilding.name,
  displayName: dbBuilding.display_name,
  address: dbBuilding.address,
  description: dbBuilding.description,
  isActive: dbBuilding.is_active,
  isArchived: dbBuilding.is_archived,
  createdAt: dbBuilding.created_at,
  updatedAt: dbBuilding.updated_at,
  createdBy: dbBuilding.created_by,
  updatedBy: dbBuilding.updated_by
});

const transformFloorFromDB = (dbFloor: any): Floor => ({
  id: dbFloor.id,
  buildingId: dbFloor.building_id,
  name: dbFloor.name,
  displayName: dbFloor.display_name,
  floorNumber: dbFloor.floor_number,
  description: dbFloor.description,
  isActive: dbFloor.is_active,
  isArchived: dbFloor.is_archived,
  createdAt: dbFloor.created_at,
  updatedAt: dbFloor.updated_at,
  createdBy: dbFloor.created_by,
  updatedBy: dbFloor.updated_by
});

const transformOrgEntityFromDB = (dbEntity: any): OrgEntity => ({
  id: dbEntity.id,
  type: dbEntity.type,
  parentId: dbEntity.parent_id,
  name: dbEntity.name,
  displayName: dbEntity.display_name,
  code: dbEntity.code,
  description: dbEntity.description,
  isActive: dbEntity.is_active,
  isArchived: dbEntity.is_archived,
  level: dbEntity.level,
  fullPath: dbEntity.full_path,
  createdAt: dbEntity.created_at,
  updatedAt: dbEntity.updated_at,
  createdBy: dbEntity.created_by,
  updatedBy: dbEntity.updated_by
});

/**
 * Building Service
 */
export const buildingService = {
  async getAll(): Promise<Building[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('buildings')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;
      return (data || []).map(transformBuildingFromDB);
    } catch (error) {
      console.error('Building service getAll error:', error);
      throw error;
    }
  },

  async create(building: {
    name: string;
    address?: string;
    description?: string;
    createdBy: string;
  }): Promise<Building> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const normalizedName = building.name.toLowerCase().trim();
      const displayName = building.name.trim();

      const { data, error } = await getEffectiveClient()
        .from('buildings')
        .insert({
          name: normalizedName,
          display_name: displayName,
          address: building.address,
          description: building.description,
          created_by: building.createdBy,
          updated_by: building.createdBy
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Building name already exists');
        }
        throw error;
      }

      return transformBuildingFromDB(data);
    } catch (error) {
      console.error('Building service create error:', error);
      throw error;
    }
  },

  async rename(buildingId: string, newName: string, renamedBy: string): Promise<RenameResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('rename_building', {
        building_id: buildingId,
        new_name: newName,
        renamed_by: renamedBy
      });

      if (error) throw error;
      return data as RenameResult;
    } catch (error) {
      console.error('Building service rename error:', error);
      throw error;
    }
  },

  async delete(
    buildingId: string, 
    mode: 'restrict' | 'soft' | 'force' = 'restrict',
    deletedBy: string,
    reason?: string
  ): Promise<DeleteResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('delete_building', {
        building_id: buildingId,
        delete_mode: mode,
        deleted_by: deletedBy,
        reason: reason
      });

      if (error) throw error;
      return data as DeleteResult;
    } catch (error) {
      console.error('Building service delete error:', error);
      throw error;
    }
  }
};

/**
 * Floor Service
 */
export const floorService = {
  async getByBuilding(buildingId: string): Promise<Floor[]> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Database not available for floors - returning empty array');
      return [];
    }

    try {
      const client = getEffectiveClient();
      if (!client) {
        console.log('📱 No Supabase client available for floors');
        return [];
      }
      
      const { data, error } = await client
        .from('floors')
        .select('*')
        .eq('building_id', buildingId)
        .eq('is_active', true)
        .order('floor_number', { ascending: true });

      if (error) throw error;
      return (data || []).map(transformFloorFromDB);
    } catch (error) {
      console.error('Floor service getByBuilding error:', error);
      // Return empty array instead of throwing to prevent component crash
      return [];
    }
  },

  async create(floor: {
    buildingId: string;
    name: string;
    floorNumber?: number;
    description?: string;
    createdBy: string;
  }): Promise<Floor> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const normalizedName = floor.name.toLowerCase().trim();
      const displayName = floor.name.trim();

      const { data, error } = await getEffectiveClient()
        .from('floors')
        .insert({
          building_id: floor.buildingId,
          name: normalizedName,
          display_name: displayName,
          floor_number: floor.floorNumber,
          description: floor.description,
          created_by: floor.createdBy,
          updated_by: floor.createdBy
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          throw new Error('Floor name already exists in this building');
        }
        throw error;
      }

      return transformFloorFromDB(data);
    } catch (error) {
      console.error('Floor service create error:', error);
      throw error;
    }
  },

  async rename(floorId: string, newName: string, renamedBy: string): Promise<RenameResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('rename_floor', {
        floor_id: floorId,
        new_name: newName,
        renamed_by: renamedBy
      });

      if (error) throw error;
      return data as RenameResult;
    } catch (error) {
      console.error('Floor service rename error:', error);
      throw error;
    }
  },

  async delete(
    floorId: string,
    mode: 'restrict' | 'soft' | 'force' = 'restrict',
    deletedBy: string,
    reason?: string
  ): Promise<DeleteResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // For now, use similar logic to building delete
      // This would need a separate delete_floor function in the database
      const { data, error } = await getEffectiveClient().rpc('delete_floor', {
        floor_id: floorId,
        delete_mode: mode,
        deleted_by: deletedBy,
        reason: reason
      });

      if (error) throw error;
      return data as DeleteResult;
    } catch (error) {
      console.error('Floor service delete error:', error);
      throw error;
    }
  }
};

/**
 * Organization Entity Service
 */
export const orgEntityService = {
  async getHierarchy(): Promise<OrgEntity[]> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Database not available for org entities');
      return [];
    }

    try {
      // Test if org_entities table exists with better error handling
      const client = getEffectiveClient();
      const { error: testError } = await client
        .from('org_entities')
        .select('count', { count: 'exact', head: true });
      
      if (testError) {
        if (testError.code === 'PGRST205' || testError.message?.includes('Could not find the table') || testError.code === '42P01') {
          console.log('⚠️ Organizational entities table does not exist - returning empty array');
          return [];
        }
        console.error('Error testing org_entities table:', testError);
        return [];
      }

      // Use org_hierarchy view which includes level column, or fallback to org_entities without level ordering
      let data, error;
      try {
        // Try using org_hierarchy view first (which has level column)
        const hierarchyResult = await client
          .from('org_hierarchy')
          .select('*')
          .eq('is_active', true)
          .order('level', { ascending: true });
        
        data = hierarchyResult.data;
        error = hierarchyResult.error;
      } catch (hierarchyError) {
        // Fallback to org_entities table without level ordering
        console.log('org_hierarchy view not available, using org_entities table...');
        const entitiesResult = await client
          .from('org_entities')
          .select('*')
          .eq('is_active', true)
          .order('type', { ascending: true });
        
        data = entitiesResult.data;
        error = entitiesResult.error;
      }

      if (error) {
        console.error('Error fetching org hierarchy:', error);
        return [];
      }
      return (data || []).map(transformOrgEntityFromDB);
    } catch (error) {
      console.error('Org entity service getHierarchy error:', error);
      return [];
    }
  },

  async getByType(type: 'directorate' | 'department' | 'unit' | 'team'): Promise<OrgEntity[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('org_entities')
        .select('*')
        .eq('type', type)
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;
      return (data || []).map(transformOrgEntityFromDB);
    } catch (error) {
      console.error('Org entity service getByType error:', error);
      throw error;
    }
  },

  async create(entity: {
    type: 'directorate' | 'department' | 'unit' | 'team';
    parentId?: string;
    name: string;
    code?: string;
    description?: string;
    createdBy: string;
  }): Promise<OrgEntity> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const normalizedName = entity.name.toLowerCase().trim();
      const displayName = entity.name.trim();
      const normalizedCode = entity.code?.toUpperCase().trim();

      const { data, error } = await getEffectiveClient()
        .from('org_entities')
        .insert({
          type: entity.type,
          parent_id: entity.parentId,
          name: normalizedName,
          display_name: displayName,
          code: normalizedCode,
          description: entity.description,
          created_by: entity.createdBy,
          updated_by: entity.createdBy
        })
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          if (error.message.includes('code')) {
            throw new Error(`${entity.type} code already exists`);
          } else {
            throw new Error(`${entity.type} name already exists in this scope`);
          }
        }
        throw error;
      }

      return transformOrgEntityFromDB(data);
    } catch (error) {
      console.error('Org entity service create error:', error);
      throw error;
    }
  },

  async rename(
    entityId: string, 
    newName?: string, 
    newCode?: string, 
    renamedBy: string = 'system'
  ): Promise<RenameResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('rename_org_entity', {
        entity_id: entityId,
        new_name: newName,
        new_code: newCode,
        renamed_by: renamedBy
      });

      if (error) throw error;
      return data as RenameResult;
    } catch (error) {
      console.error('Org entity service rename error:', error);
      throw error;
    }
  },

  async delete(
    entityId: string,
    mode: 'restrict' | 'soft' | 'force' = 'restrict',
    deletedBy: string,
    reason?: string
  ): Promise<DeleteResult> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // This would need a delete_org_entity function in the database
      const { data, error } = await getEffectiveClient().rpc('delete_org_entity', {
        entity_id: entityId,
        delete_mode: mode,
        deleted_by: deletedBy,
        reason: reason
      });

      if (error) throw error;
      return data as DeleteResult;
    } catch (error) {
      console.error('Org entity service delete error:', error);
      throw error;
    }
  }
};

/**
 * Rename History Service
 */
export const renameHistoryService = {
  async getHistory(entityType?: string, entityId?: string): Promise<RenameHistory[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      let query = getEffectiveClient()
        .from('rename_history')
        .select('*')
        .order('changed_at', { ascending: false });

      if (entityType) {
        query = query.eq('entity_type', entityType);
      }
      if (entityId) {
        query = query.eq('entity_id', entityId);
      }

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map(item => ({
        id: item.id,
        entityType: item.entity_type,
        entityId: item.entity_id,
        previousName: item.previous_name,
        newName: item.new_name,
        changedAt: item.changed_at,
        changedBy: item.changed_by,
        reason: item.reason
      }));
    } catch (error) {
      console.error('Rename history service error:', error);
      throw error;
    }
  }
};

/**
 * Dependency Check Service
 */
export const dependencyService = {
  async checkBuildingDependencies(buildingId: string): Promise<{
    floors: number;
    workstations: number;
    employees: number;
    canDelete: boolean;
  }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // Get building name first
      const { data: building } = await getEffectiveClient()
        .from('buildings')
        .select('name')
        .eq('id', buildingId)
        .single();

      if (!building) {
        throw new Error('Building not found');
      }

      // Count floors
      const { count: floorCount } = await getEffectiveClient()
        .from('floors')
        .select('*', { count: 'exact', head: true })
        .eq('building_id', buildingId);

      // Count workstations
      const { count: workstationCount } = await getEffectiveClient()
        .from('workstations')
        .select('*', { count: 'exact', head: true })
        .eq('building', building.name);

      // Count employees (assigned to workstations in this building)
      const { count: employeeCount } = await getEffectiveClient()
        .from('employees')
        .select('*, workstations!inner(*)', { count: 'exact', head: true })
        .eq('workstations.building', building.name);

      return {
        floors: floorCount || 0,
        workstations: workstationCount || 0,
        employees: employeeCount || 0,
        canDelete: (floorCount || 0) === 0 && (workstationCount || 0) === 0
      };
    } catch (error) {
      console.error('Dependency check error:', error);
      throw error;
    }
  },

  async checkFloorDependencies(floorId: string): Promise<{
    workstations: number;
    employees: number;
    canDelete: boolean;
  }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // Get floor and building info
      const { data: floor } = await getEffectiveClient()
        .from('floors')
        .select('name, buildings!inner(name)')
        .eq('id', floorId)
        .single();

      if (!floor) {
        throw new Error('Floor not found');
      }

      const buildingName = (floor as any).buildings.name;
      const floorName = floor.name;

      // Count workstations
      const { count: workstationCount } = await getEffectiveClient()
        .from('workstations')
        .select('*', { count: 'exact', head: true })
        .eq('building', buildingName)
        .eq('floor', floorName);

      // Count employees
      const { count: employeeCount } = await getEffectiveClient()
        .from('employees')
        .select('*, workstations!inner(*)', { count: 'exact', head: true })
        .eq('workstations.building', buildingName)
        .eq('workstations.floor', floorName);

      return {
        workstations: workstationCount || 0,
        employees: employeeCount || 0,
        canDelete: (workstationCount || 0) === 0
      };
    } catch (error) {
      console.error('Floor dependency check error:', error);
      throw error;
    }
  }
};