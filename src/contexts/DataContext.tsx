import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef, useMemo } from 'react';
import type { AppUser, AppWorkstation, AppBuilding, AppFloor, AppZone } from '../types';
import { CustomEventEmitter } from '../utils/customEventEmitter';
import { supabase, isSupabaseAvailable, testSupabaseConnection } from '../lib/database';
import { employeeService } from '../services/employeeService';
import { workstationService } from '../services/workstationService';
import { migrationService, subscriptionService } from '../services/databaseService';
import { movePlanningService } from '../services/movePlanningService';
import { 
  getFloorMap, 
  getPdfMap, 
  saveFloorMap, 
  savePdfMap, 
  deleteFloorMap, 
  deletePdfMap, 
  getFloorMapZones, 
  getWorkstationPins, 
  getFloorMapStats,
  type FloorMap,
  type PdfMap,
  type FloorZone,
  type WorkstationPin
} from '../services/floorMaps';
import { auditLogger } from '../services/auditService';

// Create event emitter for real-time updates
const dataEmitter = new CustomEventEmitter();

interface DataContextType {
  // Data
  employees: AppUser[];
  workstations: AppWorkstation[];
  buildings: AppBuilding[];
  zones: AppZone[];
  auditLogs: any[];
  
  // Database status
  isUsingSupabase: boolean;
  migrationStatus: 'idle' | 'checking' | 'migrating' | 'completed' | 'error';
  migrationProgress: {
    stage: string;
    current: number;
    total: number;
  };
  
  // Employee Management
  addEmployee: (employee: Omit<AppUser, 'id'>) => Promise<void>;
  updateEmployee: (id: string, employee: Partial<AppUser>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;
  importEmployees: (employees: AppUser[]) => Promise<void>;
  
  // Workstation Management
  addWorkstation: (workstation: Omit<AppWorkstation, 'id'>) => Promise<void>;
  updateWorkstation: (id: string, workstation: Partial<AppWorkstation>) => Promise<void>;
  deleteWorkstation: (id: string) => Promise<void>;
  updateWorkstationStatus: (id: string, status: 'occupied' | 'vacant') => Promise<void>;
  
  // Assignment Management
  assignEmployeeToWorkstation: (employeeId: string, workstationId: string) => Promise<void>;
  unassignEmployeeFromWorkstation: (workstationId: string) => Promise<void>;
  
  // Workstation Types and Room Types
  getWorkstationTypes: () => Promise<any[]>;
  getRoomTypes: () => Promise<any[]>;
  
  // Move Planning Management
  getMoveRequests: (filters?: any) => Promise<{ requests: any[]; total: number }>;
  createMoveRequest: (request: any) => Promise<{ success: boolean; requestId?: string; error?: string }>;
  updateMoveRequest: (id: string, updates: any) => Promise<any>;
  deleteMoveRequest: (id: string) => Promise<void>;
  updateMoveRequestStatus: (id: string, status: string, updatedBy: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
  executeMoveRequest: (id: string, executedByName: string, executedById?: string, notes?: string) => Promise<{ success: boolean; error?: string }>;
  getMoveRequestStats: () => Promise<any>;
  
  // Floor Map Management
  getFloorMap: (buildingId: string, floorId: string) => Promise<FloorMap | null>;
  saveFloorMap: (floorMap: {
    buildingId: string;
    floorId: string;
    mapType: string;
    mapData: string;
    fileName: string;
    uploadedBy: string;
  }) => Promise<FloorMap>;
  deleteFloorMap: (buildingId: string, floorId: string) => Promise<void>;
  getPdfMap: (buildingId: string, floorId: string) => Promise<PdfMap | null>;
  savePdfMap: (pdfMap: {
    buildingId: string;
    floorId: string;
    pdfUrl: string;
    fileName: string;
    pageNumber: number;
    opacity: number;
    uploadedBy: string;
  }) => Promise<PdfMap>;
  deletePdfMap: (buildingId: string, floorId: string) => Promise<void>;
  getFloorMapZones: (floorMapId: string) => Promise<FloorZone[]>;
  saveFloorMapZone: (zone: FloorZone) => Promise<void>;
  deleteFloorMapZone: (zoneId: string) => Promise<void>;
  getWorkstationPins: (floorMapId: string) => Promise<WorkstationPin[]>;
  saveWorkstationPin: (pin: WorkstationPin) => Promise<void>;
  deleteWorkstationPin: (pinId: string) => Promise<void>;
  getFloorMapStats: (buildingId?: string, floorId?: string) => Promise<Array<{
    building_id: string;
    floor_id: string;
    has_floor_map: boolean;
    has_pdf_overlay: boolean;
    zone_count: number;
    pin_count: number;
    last_updated: string;
  }>>;
  cleanupOrphanedFloorMapData: () => Promise<{ success: boolean; message: string; deletedCount: number }>;
  
  // Utility Functions
  getTotalSeats: () => number;
  getOccupiedSeats: () => number;
  getAvailableSeats: () => number;
  getUtilizationRate: () => number;
  getBuildingName: (buildingId: string) => string;
  
  // Cache Management
  clearCache: () => void;
  deleteDatabaseData: () => Promise<void>;
  
  // Event System
  dataEmitter: CustomEventEmitter;
}

// Optimized building data structure
const buildings: AppBuilding[] = [
  {
    id: 'building-1',
    name: 'Main Building',
    floors: [
      {
        id: 'fm1',
        name: 'Floor M1',
        buildingId: 'building-1',
        workstations: [],
        zones: [
          { id: 'zone-a', name: 'Zone A', color: '#3B82F6', floor: 'fm1', building: 'building-1', coordinates: [] },
          { id: 'zone-b', name: 'Zone B', color: '#10B981', floor: 'fm1', building: 'building-1', coordinates: [] },
          { id: 'zone-c', name: 'Zone C', color: '#F59E0B', floor: 'fm1', building: 'building-1', coordinates: [] }
        ]
      },
      {
        id: 'f1',
        name: 'Floor 1',
        buildingId: 'building-1',
        workstations: [],
        zones: [
          { id: 'zone-a', name: 'Zone A', color: '#3B82F6', floor: 'f1', building: 'building-1', coordinates: [] },
          { id: 'zone-b', name: 'Zone B', color: '#10B981', floor: 'f1', building: 'building-1', coordinates: [] }
        ]
      }
    ]
  },
  {
    id: 'building-2',
    name: 'Annex Building',
    floors: [
      {
        id: 'f1',
        name: 'Floor 1',
        buildingId: 'building-2',
        workstations: [],
        zones: [
          { id: 'zone-a', name: 'Zone A', color: '#3B82F6', floor: 'f1', building: 'building-2', coordinates: [] }
        ]
      }
    ]
  },
  {
    id: 'building-3',
    name: 'Tower Building',
    floors: [
      {
        id: 'f1',
        name: 'Floor 1',
        buildingId: 'building-3',
        workstations: [],
        zones: [
          { id: 'zone-a', name: 'Zone A', color: '#3B82F6', floor: 'f1', building: 'building-3', coordinates: [] }
        ]
      }
    ]
  }
];

// Create context
const DataContext = createContext<DataContextType | undefined>(undefined);

// Main provider component
export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // State management
  const [employees, setEmployees] = useState<AppUser[]>([]);
  const [workstations, setWorkstations] = useState<AppWorkstation[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isUsingSupabase, setIsUsingSupabase] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState<'idle' | 'checking' | 'migrating' | 'completed' | 'error'>('idle');
  const [migrationProgress, setMigrationProgress] = useState({
    stage: 'Initializing...',
    current: 0,
    total: 0
  });

  // Cleanup tracking
  const cleanupFunctionsRef = useRef<(() => void)[]>([]);
  const isInitializedRef = useRef(false);

  // Initialize data on mount
  useEffect(() => {
    if (!isInitializedRef.current) {
      isInitializedRef.current = true;
      initializeData();
    }

    return () => {
      cleanupFunctionsRef.current.forEach(cleanup => {
        try {
          cleanup();
        } catch (error) {
          console.warn('Error during cleanup:', error);
        }
      });
      cleanupFunctionsRef.current = [];
    };
  }, []);

  const initializeData = async () => {
    try {
      setMigrationStatus('checking');
      setMigrationProgress({ stage: 'Checking database connection...', current: 0, total: 3 });
      
      if (isSupabaseAvailable()) {
        console.log('🗄️ Database available - testing connection...');
        const isConnected = await testSupabaseConnection();
        
        if (isConnected) {
          console.log('✅ Database connected - initializing data');
          setIsUsingSupabase(true);
          setMigrationStatus('migrating');
          
          await loadDatabaseData();
          await setupRealtimeSubscriptions();
          await migrateLocalStorageData();
          
          setMigrationStatus('completed');
          console.log('🎉 Database initialization completed');
          return;
        }
      }
      
      // Fallback to localStorage
      console.log('📱 Using localStorage fallback mode');
      await migrateMoveRequestsData();
      setIsUsingSupabase(false);
      setMigrationStatus('completed');
      loadFromLocalStorage();
      
    } catch (error) {
      console.error('❌ Data initialization failed:', error);
      setMigrationStatus('error');
      setIsUsingSupabase(false);
      loadFromLocalStorage();
    }
  };

  const loadDatabaseData = async () => {
    try {
      setMigrationProgress({ stage: 'Loading employees...', current: 1, total: 3 });
      const dbEmployees = await employeeService.getAll();
      setEmployees(dbEmployees);

      setMigrationProgress({ stage: 'Loading workstations...', current: 2, total: 3 });
      const dbWorkstations = await workstationService.getAll();
      setWorkstations(dbWorkstations);
    } catch (error: any) {
      const errorCode = error?.code;
      const errorMessage = error?.message?.toLowerCase() || '';

      if (errorCode === '42501' || errorCode === 'PGRST301' ||
          errorMessage.includes('permission denied') ||
          errorMessage.includes('rls') ||
          errorMessage.includes('insufficient privilege')) {
        console.error('⚠️  Database permission error (RLS restriction):', error.message);
        throw new Error('Database access requires elevated permissions. Please ensure you are logged in with appropriate credentials.');
      }

      throw error;
    }
  };

  const setupRealtimeSubscriptions = async () => {
    setMigrationProgress({ stage: 'Setting up real-time sync...', current: 3, total: 3 });
    
    const unsubscribeEmployees = subscriptionService.subscribeToEmployees((updatedEmployees) => {
      setEmployees(updatedEmployees);
      dataEmitter.emit('employeesUpdated', updatedEmployees);
    });
    
    const unsubscribeWorkstations = subscriptionService.subscribeToWorkstations((updatedWorkstations) => {
      setWorkstations(updatedWorkstations);
      dataEmitter.emit('workstationsUpdated', updatedWorkstations);
    });

    cleanupFunctionsRef.current.push(unsubscribeEmployees, unsubscribeWorkstations);
  };

  const migrateLocalStorageData = async () => {
    const localEmployees = localStorage.getItem('employees');
    const localWorkstations = localStorage.getItem('workstations');
    
    if (localEmployees || localWorkstations) {
      console.log('📦 Found localStorage data - migrating to database...');
      const migrationResult = await migrationService.migrateAllData();
      
      if (migrationResult.employees.success || migrationResult.workstations.success) {
        console.log('✅ Data migration completed successfully');
        localStorage.removeItem('employees');
        localStorage.removeItem('workstations');
        
        // Reload data from database
        const freshEmployees = await employeeService.getAll();
        const freshWorkstations = await workstationService.getAll();
        setEmployees(freshEmployees);
        setWorkstations(freshWorkstations);
      }
    }
  };

  const migrateMoveRequestsData = async () => {
    const localMoveRequests = localStorage.getItem('moveRequests');
    
    if (localMoveRequests) {
      console.log('📦 Found localStorage move requests - migrating to database...');
      const migrationResult = await movePlanningService.migrateLocalStorageData();
      
      if (migrationResult.success && migrationResult.migratedCount > 0) {
        console.log(`✅ Move requests migration completed: ${migrationResult.migratedCount} requests migrated`);
        if (migrationResult.errors.length > 0) {
          console.warn('⚠️ Some move requests failed to migrate:', migrationResult.errors);
        }
      }
    }
  };

  const loadFromLocalStorage = useCallback(() => {
    try {
      const savedEmployees = localStorage.getItem('employees');
      const savedWorkstations = localStorage.getItem('workstations');
      const savedBuildings = localStorage.getItem('buildings');

      if (savedEmployees) {
        const parsedEmployees = JSON.parse(savedEmployees);
        setEmployees(Array.isArray(parsedEmployees) ? parsedEmployees : []);
      }

      if (savedWorkstations) {
        const parsedWorkstations = JSON.parse(savedWorkstations);
        setWorkstations(Array.isArray(parsedWorkstations) ? parsedWorkstations : []);
      }

      if (savedBuildings) {
        const parsedBuildings = JSON.parse(savedBuildings);
        // Buildings are available via getBuildings() in buildingService
        // Store in fallback state for offline access
        localStorage.setItem('fallback_buildings', JSON.stringify(parsedBuildings));
      }
    } catch (error) {
      console.error('Error loading from localStorage:', error);
    }
  }, []);

  const saveToLocalStorage = useCallback((key: string, data: any) => {
    try {
      if (data && typeof data === 'object') {
        localStorage.setItem(key, JSON.stringify(data));
      }
    } catch (error) {
      console.error(`Error saving ${key} to localStorage:`, error);
    }
  }, []);

  // Employee management functions
  const addEmployee = useCallback(async (employee: Omit<AppUser, 'id'>) => {
    try {
      console.log('📝 Adding employee:', employee.name, employee.surname);
      
      // Validate required fields
      const requiredFields = ['employeeCode', 'name', 'surname', 'email', 'position', 'department'];
      for (const field of requiredFields) {
        if (!(employee as any)[field]?.trim()) {
          throw new Error(`${field} is required`);
        }
      }

      const newEmployee: AppUser = {
        ...employee,
        id: `emp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      };

      if (isUsingSupabase) {
        const createdEmployee = await employeeService.create(newEmployee);
        setEmployees(prev => [...prev, createdEmployee]);
        
        try {
          await auditLogger.logEmployeeAction('CREATE', createdEmployee, {}, null, createdEmployee);
        } catch (auditError) {
          console.warn('Failed to log audit entry:', auditError);
        }
        
        dataEmitter.emit('employeeAdded', createdEmployee);
      } else {
        // Check for duplicates in localStorage mode
        const existingEmployee = employees.find(emp => emp.employeeCode === employee.employeeCode);
        if (existingEmployee) {
          throw new Error(`Employee code '${employee.employeeCode}' already exists`);
        }
        
        const existingEmailEmployee = employees.find(emp => emp.email === employee.email);
        if (existingEmailEmployee) {
          throw new Error(`Email '${employee.email}' already exists`);
        }
        
        setEmployees(prev => {
          const updated = [...prev, newEmployee];
          saveToLocalStorage('employees', updated);
          return updated;
        });
        dataEmitter.emit('employeeAdded', newEmployee);
      }
      
      dataEmitter.emit('dataChanged');
      
    } catch (error) {
      console.error('❌ Error adding employee:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage, employees]);

  // Other functions remain similar but optimized...
  const updateEmployee = useCallback(async (id: string, updates: Partial<AppUser>) => {
    try {
      const originalEmployee = employees.find(emp => emp.id === id);
      
      if (isUsingSupabase) {
        const updatedEmployee = await employeeService.update(id, updates);
        if (updatedEmployee) {
          setEmployees(prev => prev.map(emp => 
            emp.id === id ? updatedEmployee : emp
          ));
          
          if (originalEmployee) {
            const changes: Record<string, { from: any; to: any }> = {};
            Object.keys(updates).forEach(key => {
              const originalValue = (originalEmployee as any)[key];
              const newValue = (updatedEmployee as any)[key];
              if (originalValue !== newValue) {
                changes[key] = { from: originalValue, to: newValue };
              }
            });
            
            try {
              await auditLogger.logEmployeeAction('UPDATE', updatedEmployee, changes, null, originalEmployee);
            } catch (auditError) {
              console.warn('Failed to log audit entry:', auditError);
            }
          }
          
          dataEmitter.emit('employeeUpdated', updatedEmployee);
        }
      } else {
        setEmployees(prev => {
          const updated = prev.map(emp => 
            emp.id === id ? { ...emp, ...updates } : emp
          );
          saveToLocalStorage('employees', updated);
          return updated;
        });
        dataEmitter.emit('employeeUpdated', { id, ...updates });
      }
      
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error updating employee:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage, employees]);

  const deleteEmployee = useCallback(async (id: string) => {
    try {
      const employeeToDelete = employees.find(emp => emp.id === id);
      
      if (isUsingSupabase) {
        await employeeService.delete(id);
        
        if (employeeToDelete) {
          try {
            await auditLogger.logEmployeeAction('DELETE', employeeToDelete, {}, null, employeeToDelete);
          } catch (auditError) {
            console.warn('Failed to log audit entry:', auditError);
          }
        }
      }
      
      setEmployees(prev => {
        const updated = prev.filter(emp => emp.id !== id);
        if (!isUsingSupabase) {
          saveToLocalStorage('employees', updated);
        }
        return updated;
      });
      
      dataEmitter.emit('employeeDeleted', id);
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error deleting employee:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage, employees]);

  const importEmployees = useCallback(async (newEmployees: AppUser[]) => {
    try {
      if (isUsingSupabase) {
        const insertedEmployees = await employeeService.bulkInsert(newEmployees);
        setEmployees(prev => [...prev, ...insertedEmployees]);
      } else {
        setEmployees(prev => {
          const updated = [...prev, ...newEmployees];
          saveToLocalStorage('employees', updated);
          return updated;
        });
      }
      
      dataEmitter.emit('employeesImported', newEmployees);
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error importing employees:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage]);

  // Workstation management functions
  const addWorkstation = useCallback(async (workstation: Omit<AppWorkstation, 'id'>) => {
    try {
      const newWorkstation: AppWorkstation = {
        ...workstation,
        id: `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      };

      if (isUsingSupabase) {
        const createdWorkstation = await workstationService.create(newWorkstation);
        setWorkstations(prev => [...prev, createdWorkstation]);
        dataEmitter.emit('workstationAdded', createdWorkstation);
      } else {
        setWorkstations(prev => {
          const updated = [...prev, newWorkstation];
          saveToLocalStorage('workstations', updated);
          return updated;
        });
        dataEmitter.emit('workstationAdded', newWorkstation);
      }
      
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error adding workstation:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage]);

  const updateWorkstation = useCallback(async (id: string, updates: Partial<AppWorkstation>) => {
    try {
      if (isUsingSupabase) {
        const updatedWorkstation = await workstationService.update(id, updates);
        if (updatedWorkstation) {
          setWorkstations(prev => prev.map(ws => 
            ws.id === id ? updatedWorkstation : ws
          ));
          dataEmitter.emit('workstationUpdated', updatedWorkstation);
        }
      } else {
        setWorkstations(prev => {
          const updated = prev.map(ws => 
            ws.id === id ? { ...ws, ...updates } : ws
          );
          saveToLocalStorage('workstations', updated);
          return updated;
        });
        dataEmitter.emit('workstationUpdated', { id, ...updates });
      }
      
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error updating workstation:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage]);

  const deleteWorkstation = useCallback(async (id: string) => {
    try {
      if (isUsingSupabase) {
        await workstationService.delete(id);
      }
      
      setWorkstations(prev => {
        const updated = prev.filter(ws => ws.id !== id);
        if (!isUsingSupabase) {
          saveToLocalStorage('workstations', updated);
        }
        return updated;
      });
      
      dataEmitter.emit('workstationDeleted', id);
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error deleting workstation:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage]);

  const updateWorkstationStatus = useCallback(async (id: string, status: 'occupied' | 'vacant') => {
    try {
      if (isUsingSupabase) {
        await workstationService.updateStatus(id, status);
        
        const freshWorkstations = await workstationService.getAll();
        setWorkstations(freshWorkstations);
        
        if (status === 'vacant') {
          const freshEmployees = await employeeService.getAll();
          setEmployees(freshEmployees);
        }
      } else {
        setWorkstations(prev => {
          const workstation = prev.find(ws => ws.id === id);
          const updated = prev.map(ws => {
            if (ws.id === id) {
              const updatedWs = { ...ws, status };
              if (status === 'vacant') {
                updatedWs.assignedUser = undefined;
                updatedWs.employeeCode = undefined;
              }
              return updatedWs;
            }
            return ws;
          });
          
          saveToLocalStorage('workstations', updated);
          
          if (status === 'vacant' && workstation?.employeeCode) {
            setEmployees(empPrev => {
              const updatedEmployees = empPrev.map(emp => 
                emp.employeeCode === workstation.employeeCode 
                  ? { ...emp, assignedSeat: undefined }
                  : emp
              );
              saveToLocalStorage('employees', updatedEmployees);
              return updatedEmployees;
            });
          }
          
          return updated;
        });
      }
      
      dataEmitter.emit('workstationStatusChanged', { id, status });
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error updating workstation status:', error);
      throw error;
    }
  }, [isUsingSupabase, saveToLocalStorage, workstations]);

  // Assignment functions
  const assignEmployeeToWorkstation = useCallback(async (employeeId: string, workstationId: string) => {
    try {
      const employee = employees.find(emp => emp.id === employeeId);
      const workstation = workstations.find(ws => ws.id === workstationId);
      
      if (!employee || !workstation) {
        throw new Error('Employee or workstation not found');
      }

      if (workstation.status === 'occupied') {
        throw new Error(`Workstation ${workstation.code} is already occupied`);
      }

      if (isUsingSupabase) {
        try {
          // Use the enhanced workstation service assignment function
          const result = await workstationService.assignEmployee(workstationId, employeeId);
          
          if (!result.success) {
            throw new Error(result.message || 'Assignment failed');
          }
          
          const freshEmployees = await employeeService.getAll();
          const freshWorkstations = await workstationService.getAll();
          setEmployees(freshEmployees);
          setWorkstations(freshWorkstations);
          
        } catch (dbError) {
          console.error('❌ Database assignment failed:', dbError);
          throw new Error(`Failed to assign employee: ${dbError instanceof Error ? dbError.message : 'Unknown error'}`);
        }
      } else {
        setWorkstations(prev => {
          const updated = prev.map(ws => 
            ws.id === workstationId 
              ? { 
                  ...ws, 
                  status: 'occupied' as const,
                  assignedUser: `${employee.name} ${employee.surname}`,
                  employeeCode: employee.employeeCode
                }
              : ws
          );
          saveToLocalStorage('workstations', updated);
          return updated;
        });
        
        setEmployees(prev => {
          const updated = prev.map(emp => 
            emp.id === employeeId 
              ? { ...emp, assignedSeat: workstation.code }
              : emp
          );
          saveToLocalStorage('employees', updated);
          return updated;
        });
      }
      
      dataEmitter.emit('employeeAssigned', { employeeId, workstationId });
      dataEmitter.emit('dataChanged');
      
    } catch (error) {
      console.error('❌ Failed to assign employee:', error);
      throw error;
    }
  }, [employees, workstations, isUsingSupabase, saveToLocalStorage]);

  const unassignEmployeeFromWorkstation = useCallback(async (workstationId: string) => {
    try {
      const workstation = workstations.find(ws => ws.id === workstationId);
      if (!workstation) {
        throw new Error('Workstation not found');
      }

      if (isUsingSupabase) {
        try {
          // Use the enhanced workstation service unassignment function
          const result = await workstationService.unassignEmployee(workstationId);
          
          if (!result.success) {
            throw new Error(result.message || 'Unassignment failed');
          }
          
          const freshEmployees = await employeeService.getAll();
          const freshWorkstations = await workstationService.getAll();
          setEmployees(freshEmployees);
          setWorkstations(freshWorkstations);
          
        } catch (dbError) {
          console.error('❌ Database unassignment failed:', dbError);
          throw new Error(`Database unassignment failed: ${dbError instanceof Error ? dbError.message : 'Unknown error'}`);
        }
      } else {
        setWorkstations(prev => {
          const updated = prev.map(ws => 
            ws.id === workstationId 
              ? { 
                  ...ws, 
                  status: 'vacant' as const,
                  assignedUser: undefined,
                  employeeCode: undefined
                }
              : ws
          );
          saveToLocalStorage('workstations', updated);
          return updated;
        });
        
        if (workstation.employeeCode) {
          setEmployees(prev => {
            const updated = prev.map(emp => 
              emp.employeeCode === workstation.employeeCode 
                ? { ...emp, assignedSeat: undefined }
                : emp
            );
            saveToLocalStorage('employees', updated);
            return updated;
          });
        }
      }
      
      dataEmitter.emit('employeeUnassigned', { workstationId });
      dataEmitter.emit('dataChanged');
      
    } catch (error) {
      console.error('❌ Failed to unassign employee:', error);
      throw error;
    }
  }, [workstations, employees, isUsingSupabase, saveToLocalStorage]);

  // Get assignment statistics
  const getAssignmentStats = useCallback(async () => {
    try {
      if (isUsingSupabase) {
        return await workstationService.getAssignmentStats();
      } else {
        // Calculate from local data
        const totalEmployees = employees.filter(emp => emp.status === 'active').length;
        const assignedEmployees = employees.filter(emp => emp.status === 'active' && emp.assignedSeat).length;
        const totalWorkstations = workstations.length;
        const occupiedWorkstations = workstations.filter(ws => ws.status === 'occupied').length;
        
        return {
          totalEmployees,
          assignedEmployees,
          unassignedEmployees: totalEmployees - assignedEmployees,
          totalWorkstations,
          occupiedWorkstations,
          vacantWorkstations: totalWorkstations - occupiedWorkstations,
          utilizationRate: totalWorkstations > 0 ? Math.round((occupiedWorkstations / totalWorkstations) * 100) : 0
        };
      }
    } catch (error) {
      console.error('❌ Error getting assignment stats:', error);
      throw error;
    }
  }, [isUsingSupabase, employees, workstations]);

  // Get zone utilization data
  const getZoneUtilization = useCallback(async (building?: string, floor?: string, zone?: string) => {
    try {
      if (isUsingSupabase) {
        return await workstationService.getZoneUtilization(building, floor, zone);
      } else {
        // Calculate from local data
        let filteredWorkstations = workstations;
        
        if (building) filteredWorkstations = filteredWorkstations.filter(ws => ws.building === building);
        if (floor) filteredWorkstations = filteredWorkstations.filter(ws => ws.floor === floor);
        if (zone) filteredWorkstations = filteredWorkstations.filter(ws => ws.zone === zone);
        
        // Group by building-floor-zone
        const zoneGroups = filteredWorkstations.reduce((acc: Record<string, AppWorkstation[]>, ws) => {
          const key = `${ws.building}-${ws.floor}-${ws.zone}`;
          if (!acc[key]) acc[key] = [];
          acc[key].push(ws);
          return acc;
        }, {});
        
        return Object.entries(zoneGroups).map(([key, zoneWorkstations]) => {
          const [building, floor, zone] = key.split('-');
          const total = zoneWorkstations.length;
          const occupied = zoneWorkstations.filter(ws => ws.status === 'occupied').length;
          
          return {
            building,
            floor,
            zone,
            totalWorkstations: total,
            occupiedWorkstations: occupied,
            vacantWorkstations: total - occupied,
            utilizationRate: total > 0 ? Math.round((occupied / total) * 100) : 0
          };
        });
      }
    } catch (error) {
      console.error('❌ Error getting zone utilization:', error);
      throw error;
    }
  }, [isUsingSupabase, workstations]);
  // Cache management
  // Move Planning functions
  const getMoveRequests = useCallback(async (filters?: any) => {
    try {
      return await movePlanningService.getAll(filters);
    } catch (error) {
      console.error('❌ Error getting move requests:', error);
      throw error;
    }
  }, []);

  const createMoveRequest = useCallback(async (request: any) => {
    try {
      const result = await movePlanningService.create(request);
      if (result.success) {
        dataEmitter.emit('moveRequestCreated', result);
        dataEmitter.emit('dataChanged');
      }
      return result;
    } catch (error) {
      console.error('❌ Error creating move request:', error);
      throw error;
    }
  }, []);

  const updateMoveRequest = useCallback(async (id: string, updates: any) => {
    try {
      const result = await movePlanningService.update(id, updates);
      if (result) {
        dataEmitter.emit('moveRequestUpdated', result);
        dataEmitter.emit('dataChanged');
      }
      return result;
    } catch (error) {
      console.error('❌ Error updating move request:', error);
      throw error;
    }
  }, []);

  const deleteMoveRequest = useCallback(async (id: string) => {
    try {
      await movePlanningService.delete(id);
      dataEmitter.emit('moveRequestDeleted', id);
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('❌ Error deleting move request:', error);
      throw error;
    }
  }, []);

  const updateMoveRequestStatus = useCallback(async (id: string, status: string, updatedBy: string, notes?: string) => {
    try {
      const result = await movePlanningService.updateStatus(id, status, updatedBy, notes);
      if (result.success) {
        dataEmitter.emit('moveRequestStatusChanged', { id, status, oldStatus: result.oldStatus });
        dataEmitter.emit('dataChanged');
      }
      return result;
    } catch (error) {
      console.error('❌ Error updating move request status:', error);
      throw error;
    }
  }, []);

  const executeMoveRequest = useCallback(async (id: string, executedByName: string, executedById?: string, notes?: string) => {
    try {
      const result = await movePlanningService.execute(id, executedByName, executedById, notes);
      if (result.success) {
        dataEmitter.emit('moveRequestExecuted', { id, itemsProcessed: result.itemsProcessed, itemsFailed: result.itemsFailed });
        dataEmitter.emit('dataChanged');
      }
      return result;
    } catch (error) {
      console.error('❌ Error executing move request:', error);
      throw error;
    }
  }, []);

  const getMoveRequestStats = useCallback(async () => {
    try {
      return await movePlanningService.getStats();
    } catch (error) {
      console.error('❌ Error getting move request stats:', error);
      throw error;
    }
  }, []);

  const clearCache = useCallback(() => {
    try {
      const keysToRemove = [
        'employees',
        'workstations',
        'floorPdfMaps',
        'moveRequests',
        'dgspace_user',
        'theme'
      ];
      
      keysToRemove.forEach(key => {
        try {
          localStorage.removeItem(key);
        } catch (error) {
          console.warn(`Failed to remove ${key}:`, error);
        }
      });
      
      setEmployees([]);
      setWorkstations([]);
      setAuditLogs([]);
      
      console.log('🧹 Cache cleared successfully');
      dataEmitter.emit('cacheCleared');
    } catch (error) {
      console.error('❌ Error clearing cache:', error);
      throw error;
    }
  }, []);

  const deleteDatabaseData = useCallback(async () => {
    if (!isUsingSupabase) {
      throw new Error('Database not available');
    }

    try {
      console.log('🗑️ Starting database data deletion...');
      
      const { error: employeeError } = await supabase
        .from('employees')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      if (employeeError) {
        throw new Error(`Failed to delete employees: ${employeeError.message}`);
      }

      const { error: workstationError } = await supabase
        .from('workstations')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      if (workstationError) {
        throw new Error(`Failed to delete workstations: ${workstationError.message}`);
      }

      setEmployees([]);
      setWorkstations([]);
      
      console.log('✅ Database data deleted successfully');
      dataEmitter.emit('databaseDataDeleted');
      dataEmitter.emit('dataChanged');
      
    } catch (error) {
      console.error('❌ Failed to delete database data:', error);
      throw error;
    }
  }, [isUsingSupabase]);

  // Workstation and room type functions
  const getWorkstationTypes = useCallback(async () => {
    try {
      return await workstationService.getWorkstationTypes();
    } catch (error) {
      console.error('❌ Error getting workstation types:', error);
      return [];
    }
  }, []);

  const getRoomTypes = useCallback(async () => {
    try {
      return await workstationService.getRoomTypes();
    } catch (error) {
      console.error('❌ Error getting room types:', error);
      return [];
    }
  }, []);

  // Utility functions with memoization
  const getTotalSeats = useCallback(() => workstations.length, [workstations.length]);
  const getOccupiedSeats = useCallback(() => 
    workstations.filter(ws => ws.status === 'occupied').length, 
    [workstations]
  );
  const getAvailableSeats = useCallback(() => 
    workstations.filter(ws => ws.status === 'vacant').length, 
    [workstations]
  );
  const getUtilizationRate = useCallback(() => {
    const total = workstations.length;
    const occupied = workstations.filter(ws => ws.status === 'occupied').length;
    return total > 0 ? Math.round((occupied / total) * 100) : 0;
  }, [workstations]);

  const getBuildingName = useCallback((buildingId: string) => {
    const building = buildings.find(b => b.id === buildingId);
    return building?.name || buildingId;
  }, []);

  // Get zones from buildings
  const zones = useMemo(() => 
    buildings.flatMap(building => 
      building.floors?.flatMap(floor => floor.zones || []) || []
    ), []
  );

  const value: DataContextType = {
    employees,
    workstations,
    buildings,
    zones,
    auditLogs,
    isUsingSupabase,
    migrationStatus,
    migrationProgress,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    importEmployees,
    addWorkstation,
    updateWorkstation,
    deleteWorkstation,
    updateWorkstationStatus,
    getWorkstationTypes,
    getRoomTypes,
    getMoveRequests,
    createMoveRequest,
    updateMoveRequest,
    deleteMoveRequest,
    updateMoveRequestStatus,
    executeMoveRequest,
    getMoveRequestStats,
    getFloorMap,
    saveFloorMap,
    deleteFloorMap,
    getPdfMap,
    savePdfMap,
    deletePdfMap,
    getFloorMapZones,
    saveFloorMapZone: async (zone: FloorZone) => {
      // Implementation for saving floor map zone
      if (!isSupabaseAvailable()) {
        try {
          const saved = localStorage.getItem('floorMapZones');
          const allZones = saved ? JSON.parse(saved) : [];
          const existingIndex = allZones.findIndex((z: FloorZone) => z.id === zone.id);
          
          if (existingIndex >= 0) {
            allZones[existingIndex] = zone;
          } else {
            allZones.push(zone);
          }
          
          localStorage.setItem('floorMapZones', JSON.stringify(allZones));
          console.log('✅ Zone saved to localStorage');
        } catch (error) {
          console.error('❌ Error saving zone to localStorage:', error);
          throw error;
        }
        return;
      }

      try {
        // Use RPC function to save zone (bypasses RLS)
        const { data, error } = await supabase.rpc('save_floor_zone', {
          p_id: zone.id,
          p_floor_map_id: zone.floor_map_id,
          p_building_id: zone.building_id,
          p_floor_id: zone.floor_id,
          p_zone_name: zone.zone_name,
          p_zone_color: zone.zone_color,
          p_svg_path: zone.svg_path || '',
          p_coordinates: zone.coordinates,
          p_zone_type: zone.zone_type,
          p_is_highlighted: zone.is_highlighted,
          p_is_active: zone.is_active
        });

        if (error) {
          console.error('❌ Error saving zone to database:', error);
          throw error;
        }

        if (!data?.success) {
          throw new Error(data?.error || 'Failed to save floor zone');
        }

        console.log('✅ Zone saved to database successfully');
      } catch (error) {
        console.error('❌ Error saving zone:', error);
        throw error;
      }
    },
    deleteFloorMapZone: async (zoneId: string) => {
      if (!isSupabaseAvailable()) {
        try {
          const saved = localStorage.getItem('floorMapZones');
          if (saved) {
            const allZones = JSON.parse(saved);
            const filteredZones = allZones.filter((z: FloorZone) => z.id !== zoneId);
            localStorage.setItem('floorMapZones', JSON.stringify(filteredZones));
          }
          console.log('✅ Zone deleted from localStorage');
        } catch (error) {
          console.error('❌ Error deleting zone from localStorage:', error);
          throw error;
        }
        return;
      }

      try {
        // Use RPC function to delete zone (bypasses RLS)
        const { data, error } = await supabase.rpc('delete_floor_zone', {
          p_zone_id: zoneId
        });

        if (error) {
          console.error('❌ Error deleting zone from database:', error);
          throw error;
        }

        if (!data?.success) {
          throw new Error(data?.error || 'Failed to delete floor zone');
        }

        console.log('✅ Zone deleted from database successfully');
      } catch (error) {
        console.error('❌ Error deleting zone:', error);
        throw error;
      }
    },
    getWorkstationPins,
    saveWorkstationPin: async (pin: WorkstationPin) => {
      if (!isSupabaseAvailable()) {
        try {
          const saved = localStorage.getItem('floorMapPins');
          const allPins = saved ? JSON.parse(saved) : [];
          const existingIndex = allPins.findIndex((p: WorkstationPin) => p.id === pin.id);
          
          if (existingIndex >= 0) {
            allPins[existingIndex] = pin;
          } else {
            allPins.push(pin);
          }
          
          localStorage.setItem('floorMapPins', JSON.stringify(allPins));
          console.log('✅ Pin saved to localStorage');
        } catch (error) {
          console.error('❌ Error saving pin to localStorage:', error);
          throw error;
        }
        return;
      }

      try {
        // Use RPC function to save pin (bypasses RLS)
        const { data, error } = await supabase.rpc('save_workstation_pin', {
          p_floor_map_id: pin.floor_map_id,
          p_workstation_id: pin.workstation_id || null,
          p_x_position: Math.round(pin.x_position),
          p_y_position: Math.round(pin.y_position),
          p_pin_color: pin.pin_color,
          p_pin_size: Math.round(pin.pin_size),
          p_label: pin.label || ''
        });

        if (error) {
          console.error('❌ Error saving pin to database:', error);
          throw error;
        }

        if (!data?.success) {
          throw new Error(data?.error || 'Failed to save workstation pin');
        }

        console.log('✅ Pin saved to database successfully');
      } catch (error) {
        console.error('❌ Error saving pin:', error);
        throw error;
      }
    },
    deleteWorkstationPin: async (pinId: string) => {
      if (!isSupabaseAvailable()) {
        try {
          const saved = localStorage.getItem('floorMapPins');
          if (saved) {
            const allPins = JSON.parse(saved);
            const filteredPins = allPins.filter((p: WorkstationPin) => p.id !== pinId);
            localStorage.setItem('floorMapPins', JSON.stringify(filteredPins));
          }
          console.log('✅ Pin deleted from localStorage');
        } catch (error) {
          console.error('❌ Error deleting pin from localStorage:', error);
          throw error;
        }
        return;
      }

      try {
        // Use RPC function to delete pin (bypasses RLS)
        const { data, error } = await supabase.rpc('delete_workstation_pin', {
          p_pin_id: pinId
        });

        if (error) {
          console.error('❌ Error deleting pin from database:', error);
          throw error;
        }

        if (!data?.success) {
          throw new Error(data?.error || 'Failed to delete workstation pin');
        }

        console.log('✅ Pin deleted from database successfully');
      } catch (error) {
        console.error('❌ Error deleting pin:', error);
        throw error;
      }
    },
    getFloorMapStats,
    cleanupOrphanedFloorMapData: async () => {
      if (!isSupabaseAvailable()) {
        return {
          success: false,
          message: 'Database not available for cleanup',
          deletedCount: 0
        };
      }

      try {
        console.log('🧹 Cleaning up orphaned floor map data...');
        
        const { data, error } = await supabase.rpc('cleanup_orphaned_pins');
        
        if (error) {
          throw error;
        }
        
        return {
          success: true,
          message: 'Orphaned data cleaned up successfully',
          deletedCount: data?.deleted_count || 0
        };
      } catch (error) {
        console.error('❌ Error cleaning up orphaned data:', error);
        throw error;
      }
    },
    assignEmployeeToWorkstation,
    unassignEmployeeFromWorkstation,
    getTotalSeats,
    getOccupiedSeats,
    getAvailableSeats,
    getUtilizationRate,
    getBuildingName,
    clearCache,
    deleteDatabaseData,
    dataEmitter
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
};

// Hook to use data context
export const useData = (): DataContextType => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};