import { supabase, supabaseAdmin, isSupabaseAvailable } from '../lib/database';
import type { AppUser, AppWorkstation } from '../types';

// Helper function to get the most effective client for operations
const getEffectiveClient = () => {
  // Use admin client if available for write operations to bypass RLS
  const client = supabaseAdmin || supabase;
  if (!client) {
    throw new Error('No Supabase client available');
  }
  return client;
};

// Data transformation utilities
const dataTransformation = {
  normalizeEmployee: (employee: Partial<AppUser>): Partial<AppUser> => {
    return {
      ...employee,
      name: employee.name?.trim() || '',
      surname: employee.surname?.trim() || '',
      email: employee.email?.toLowerCase()?.trim() || '',
      employeeCode: employee.employeeCode?.toUpperCase()?.trim() || '',
      department: employee.department?.trim() || '',
      position: employee.position?.trim() || '',
      fatherName: employee.fatherName?.trim() || '',
      phoneNumber: employee.phoneNumber?.trim() || '',
      emergencyContact: employee.emergencyContact?.trim() || ''
    };
  }
};

// Transform functions to handle data conversion between app and database
const transformEmployeeFromDB = (dbEmployee: any): AppUser => {
  return {
    id: dbEmployee.id,
    employeeCode: dbEmployee.employee_code,
    name: dbEmployee.name || '',
    surname: dbEmployee.surname || '',
    fatherName: dbEmployee.father_name || '',
    email: dbEmployee.email,
    role: dbEmployee.role || 'employee',
    workstationNumber: dbEmployee.workstation_number,
    hasSharedWorkstation: dbEmployee.has_shared_workstation || false,
    position: dbEmployee.position || 'Employee',
    teamCode: dbEmployee.team_code || '',
    teamName: dbEmployee.team_name || '',
    unitCode: dbEmployee.unit_code || '',
    unitName: dbEmployee.unit_name || '',
    departmentCode: dbEmployee.department_code || '',
    department: dbEmployee.department || 'General',
    directorateCode: dbEmployee.directorate_code || '',
    directorate: dbEmployee.directorate || 'General',
    companyCode: dbEmployee.company_code || '',
    companyName: dbEmployee.company_name || 'Company',
    officeLocation: dbEmployee.office_location || '',
    assignedSeat: dbEmployee.assigned_seat,
    status: dbEmployee.status || 'active',
    phoneNumber: dbEmployee.phone_number || '',
    emergencyContact: dbEmployee.emergency_contact || '',
    startDate: dbEmployee.start_date,
    gender: dbEmployee.gender
  };
};

const transformEmployeeToDB = (employee: Partial<AppUser>) => {
  const dbEmployee: any = {};
  
  // Only include defined properties to avoid null constraint violations
  if (employee.employeeCode !== undefined && employee.employeeCode !== null) dbEmployee.employee_code = employee.employeeCode;
  if (employee.name !== undefined && employee.name !== null) dbEmployee.name = employee.name;
  if (employee.surname !== undefined && employee.surname !== null) dbEmployee.surname = employee.surname;
  if (employee.fatherName !== undefined) dbEmployee.father_name = employee.fatherName;
  if (employee.email !== undefined && employee.email !== null) dbEmployee.email = employee.email;
  if (employee.role !== undefined) dbEmployee.role = employee.role;
  if (employee.workstationNumber !== undefined) dbEmployee.workstation_number = employee.workstationNumber;
  if (employee.hasSharedWorkstation !== undefined) dbEmployee.has_shared_workstation = employee.hasSharedWorkstation;
  if (employee.position !== undefined) dbEmployee.position = employee.position;
  if (employee.teamCode !== undefined) dbEmployee.team_code = employee.teamCode;
  if (employee.teamName !== undefined) dbEmployee.team_name = employee.teamName;
  if (employee.unitCode !== undefined) dbEmployee.unit_code = employee.unitCode;
  if (employee.unitName !== undefined) dbEmployee.unit_name = employee.unitName;
  if (employee.departmentCode !== undefined) dbEmployee.department_code = employee.departmentCode;
  if (employee.department !== undefined) dbEmployee.department = employee.department;
  if (employee.directorateCode !== undefined) dbEmployee.directorate_code = employee.directorateCode;
  if (employee.directorate !== undefined) dbEmployee.directorate = employee.directorate;
  if (employee.companyCode !== undefined) dbEmployee.company_code = employee.companyCode;
  if (employee.companyName !== undefined) dbEmployee.company_name = employee.companyName;
  if (employee.officeLocation !== undefined) dbEmployee.office_location = employee.officeLocation;
  if (employee.assignedSeat !== undefined) dbEmployee.assigned_seat = employee.assignedSeat;
  if (employee.status !== undefined) dbEmployee.status = employee.status;
  if (employee.phoneNumber !== undefined) dbEmployee.phone_number = employee.phoneNumber;
  if (employee.emergencyContact !== undefined) dbEmployee.emergency_contact = employee.emergencyContact;
  if (employee.startDate !== undefined) dbEmployee.start_date = employee.startDate === '' ? null : employee.startDate;
  if ((employee as any).gender !== undefined) dbEmployee.gender = (employee as any).gender;

  return dbEmployee;
};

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
    accessibilityFeatures: dbWorkstation.accessibility_features || [],
    workstationTypeId: dbWorkstation.workstation_type_id,
    roomTypeId: dbWorkstation.room_type_id
  };
};

const transformWorkstationToDB = (workstation: Partial<AppWorkstation>) => {
  const dbWorkstation: any = {};
  
  // Only include defined properties
  if (workstation.code !== undefined && workstation.code !== null) dbWorkstation.code = workstation.code;
  if (workstation.x !== undefined) dbWorkstation.x_position = workstation.x;
  if (workstation.y !== undefined) dbWorkstation.y_position = workstation.y;
  if (workstation.width !== undefined) dbWorkstation.width = workstation.width;
  if (workstation.height !== undefined) dbWorkstation.height = workstation.height;
  if (workstation.zone !== undefined && workstation.zone !== null) dbWorkstation.zone = workstation.zone;
  if (workstation.floor !== undefined && workstation.floor !== null) dbWorkstation.floor = workstation.floor;
  if (workstation.building !== undefined && workstation.building !== null) dbWorkstation.building = workstation.building;
  if (workstation.status !== undefined) dbWorkstation.status = workstation.status;
  if (workstation.assignedUser !== undefined) dbWorkstation.assigned_user = workstation.assignedUser;
  if (workstation.assignedTeam !== undefined) dbWorkstation.assigned_team = workstation.assignedTeam;
  if (workstation.type !== undefined) dbWorkstation.type = workstation.type;
  if (workstation.roomNumber !== undefined) dbWorkstation.room_number = workstation.roomNumber;
  if (workstation.roomType !== undefined) dbWorkstation.room_type = workstation.roomType;
  if (workstation.employeeCode !== undefined) dbWorkstation.employee_code = workstation.employeeCode;
  if ((workstation as any).capacity !== undefined) dbWorkstation.capacity = (workstation as any).capacity;
  if ((workstation as any).notes !== undefined) dbWorkstation.notes = (workstation as any).notes;
  if ((workstation as any).isActive !== undefined) dbWorkstation.is_active = (workstation as any).isActive;
  if ((workstation as any).equipment !== undefined) dbWorkstation.equipment = (workstation as any).equipment;
  if ((workstation as any).accessibilityFeatures !== undefined) dbWorkstation.accessibility_features = (workstation as any).accessibilityFeatures;
  if ((workstation as any).workstationTypeId !== undefined) dbWorkstation.workstation_type_id = (workstation as any).workstationTypeId;
  if ((workstation as any).roomTypeId !== undefined) dbWorkstation.room_type_id = (workstation as any).roomTypeId;
  
  return dbWorkstation;
};

// Employee Service
export const employeeService = {
  async getAll(): Promise<AppUser[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('📊 Fetching all employees from database...');
      const client = getEffectiveClient();
      const { data, error } = await client
        .from('employees')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Database query error:', error);
        throw new Error(`Failed to fetch employees: ${error.message}`);
      }
      
      const employees = (data || []).map(transformEmployeeFromDB);
      console.log(`✅ Loaded ${employees.length} employees from database`);
      return employees;
    } catch (error) {
      console.error('Employee service getAll error:', error);
      throw error;
    }
  },

  async getByEmail(email: string): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!email?.trim()) {
      throw new Error('Email is required');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('employees')
        .select('*')
        .eq('email', email.toLowerCase().trim())
        .maybeSingle();

      if (error) throw error;
      return data ? transformEmployeeFromDB(data) : null;
    } catch (error) {
      console.error('Employee service getByEmail error:', error);
      throw error;
    }
  },

  async getByEmployeeCode(employeeCode: string): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!employeeCode?.trim()) {
      throw new Error('Employee code is required');
    }

    try {
      // Normalize employee code to match database format (uppercase, trimmed)
      const normalizedEmployeeCode = employeeCode.trim().toUpperCase();
      
      const { data, error } = await getEffectiveClient()
        .from('employees')
        .select('*')
        .eq('employee_code', normalizedEmployeeCode)
        .maybeSingle();

      if (error) throw error;
      return data ? transformEmployeeFromDB(data) : null;
    } catch (error) {
      console.error('Employee service getByEmployeeCode error:', error);
      throw error;
    }
  },

  async create(employee: Omit<AppUser, 'id'>): Promise<AppUser> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    // Validate required fields
    if (!employee.employeeCode?.trim() || !employee.email?.trim() || !employee.name?.trim()) {
      throw new Error('Employee code, email, and name are required');
    }
    
    if (!employee.surname?.trim()) {
      throw new Error('Employee surname is required');
    }
    
    if (!employee.position?.trim()) {
      throw new Error('Employee position is required');
    }
    
    if (!employee.department?.trim()) {
      throw new Error('Employee department is required');
    }

    try {
      console.log('🗄️ EmployeeService: Creating employee in database:', {
        employeeCode: employee.employeeCode,
        name: employee.name,
        surname: employee.surname,
        email: employee.email,
        department: employee.department
      });
      
      // Normalize employee data to ensure consistent formatting
      const normalizedEmployee = dataTransformation.normalizeEmployee(employee);
      
      // Check for duplicate employee code
      const existingByCode = await this.getByEmployeeCode(normalizedEmployee.employeeCode);
      if (existingByCode) {
        const error = new Error(`Employee code '${normalizedEmployee.employeeCode}' already exists`);
        (error as any).code = 'DUPLICATE_EMPLOYEE_CODE';
        throw error;
      }
      
      // Check for duplicate email
      const existingByEmail = await this.getByEmail(normalizedEmployee.email);
      if (existingByEmail) {
        const error = new Error(`Email '${normalizedEmployee.email}' already exists`);
        (error as any).code = 'DUPLICATE_EMAIL';
        throw error;
      }
      
      const dbEmployee = transformEmployeeToDB(normalizedEmployee);
      console.log('🔄 Transformed employee data for database:', dbEmployee);
      
      const { data, error } = await getEffectiveClient()
        .from('employees')
        .insert([dbEmployee])
        .select()
        .single();

      if (error) {
        console.error('❌ Database insert error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      if (!data) {
        throw new Error('No data returned from database insert');
      }
      
      console.log('✅ Employee created successfully in database:', data.id);
      return transformEmployeeFromDB(data);
    } catch (error) {
      console.error('Employee service create error:', error);
      throw error;
    }
  },

  async update(id: string, updates: Partial<AppUser>): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Employee ID is required');
    }

    try {
      const dbUpdates = transformEmployeeToDB(updates);
      
      const { data, error } = await getEffectiveClient()
        .from('employees')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) throw error;
      return data ? transformEmployeeFromDB(data) : null;
    } catch (error) {
      console.error('Employee service update error:', error);
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Employee ID is required');
    }

    try {
      const { error } = await getEffectiveClient()
        .from('employees')
        .delete()
        .eq('id', id);

      if (error) throw error;
    } catch (error) {
      console.error('Employee service delete error:', error);
      throw error;
    }
  },

  async bulkInsert(employees: AppUser[]): Promise<AppUser[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!Array.isArray(employees) || employees.length === 0) {
      throw new Error('Valid employees array is required');
    }

    try {
      const dbEmployees = employees.map(emp => transformEmployeeToDB(emp));
      
      const { data, error } = await getEffectiveClient()
        .from('employees')
        .insert(dbEmployees)
        .select();

      if (error) throw error;
      return (data || []).map(transformEmployeeFromDB);
    } catch (error) {
      console.error('Employee service bulkInsert error:', error);
      throw error;
    }
  }
};

// Workstation Service
export const workstationService = {
  async getAll(): Promise<AppWorkstation[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      console.log('🏢 Fetching all workstations from database...');
      const client = getEffectiveClient();
      const { data, error } = await client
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

  async create(workstation: Omit<AppWorkstation, 'id'>): Promise<AppWorkstation> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    // Validate required fields
    if (!workstation.code?.trim() || !workstation.building?.trim() || !workstation.floor?.trim()) {
      throw new Error('Workstation code, building, and floor are required');
    }

    try {
      const dbWorkstation = transformWorkstationToDB(workstation);
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .insert([dbWorkstation])
        .select()
        .single();

      if (error) throw error;
      return transformWorkstationFromDB(data);
    } catch (error) {
      console.error('Workstation service create error:', error);
      throw error;
    }
  },

  async update(id: string, updates: Partial<AppWorkstation>): Promise<AppWorkstation | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Workstation ID is required');
    }

    try {
      const dbUpdates = transformWorkstationToDB(updates);
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) throw error;
      return data ? transformWorkstationFromDB(data) : null;
    } catch (error) {
      console.error('Workstation service update error:', error);
      throw error;
    }
  },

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
      const updates: any = { status };
      
      // Clear assignment fields when setting to vacant
      if (status === 'vacant') {
        updates.assigned_user = null;
        updates.employee_code = null;
        updates.updated_at = new Date().toISOString();
      }
      
      const { error } = await getEffectiveClient()
        .from('workstations')
        .update(updates)
        .eq('id', id);

      if (error) throw error;
      
      // If setting to vacant, also update any assigned employee
      console.log('🔄 Updating related employee records...');
      if (status === 'vacant') {
        // Find employee with this workstation assigned
        const { data: workstation } = await supabase
          .from('workstations')
          .select('code')
          .eq('id', id)
          .single();
        
        if (workstation?.code) {
          const { error: employeeError } = await getEffectiveClient()
            .from('employees')
            .update({
              assigned_seat: null,
              updated_at: new Date().toISOString()
            })
            .eq('assigned_seat', workstation.code);
          
          if (employeeError) {
            console.warn('Failed to update employee assigned_seat:', employeeError);
            // Don't throw - workstation update succeeded
          } else {
            console.log('✅ Employee record updated successfully');
          }
        }
      }
    } catch (error) {
      console.error('Workstation service updateStatus error:', error);
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Workstation ID is required');
    }

    try {
      const { error } = await getEffectiveClient()
        .from('workstations')
        .delete()
        .eq('id', id);

      if (error) throw error;
    } catch (error) {
      console.error('Workstation service delete error:', error);
      throw error;
    }
  },

  async bulkInsert(workstations: AppWorkstation[]): Promise<AppWorkstation[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!Array.isArray(workstations) || workstations.length === 0) {
      throw new Error('Valid workstations array is required');
    }

    try {
      const dbWorkstations = workstations.map(ws => transformWorkstationToDB(ws));
      
      const { data, error } = await getEffectiveClient()
        .from('workstations')
        .insert(dbWorkstations)
        .select();

      if (error) throw error;
      return (data || []).map(transformWorkstationFromDB);
    } catch (error) {
      console.error('Workstation service bulkInsert error:', error);
      throw error;
    }
  },

  // Enhanced assignment functions using database functions
  assignWorkstationToEmployee: async (workstationId: string, employeeId: string) => {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('assign_workstation', {
        p_workstation_id: workstationId,
        p_employee_id: employeeId
      });

      if (error) throw error;
      return data as { success: boolean; message: string };
    } catch (error) {
      console.error('Assignment error:', error);
      throw error;
    }
  },

  unassignWorkstationFromEmployee: async (workstationId: string) => {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      const { data, error } = await getEffectiveClient().rpc('unassign_workstation', {
        p_workstation_id: workstationId
      });

      if (error) throw error;
      return data as { success: boolean; message: string };
    } catch (error) {
      console.error('Unassignment error:', error);
      throw error;
    }
  }
};

// Migration Service
export const migrationService = {
  async migrateAllData() {
    try {
      console.log('🚀 Starting data migration to database...');
      
      // Get data from localStorage
      const localEmployees = localStorage.getItem('employees');
      const localWorkstations = localStorage.getItem('workstations');
      
      const results = {
        employees: { success: false, count: 0, error: null as any },
        workstations: { success: false, count: 0, error: null as any }
      };
      
      // Migrate employees
      if (localEmployees) {
        try {
          const employees = JSON.parse(localEmployees);
          const insertedEmployees = await employeeService.bulkInsert(employees);
          results.employees = { success: true, count: insertedEmployees.length, error: null };
          console.log(`✅ Migrated ${insertedEmployees.length} employees`);
        } catch (error) {
          results.employees.error = error;
          console.error('❌ Employee migration failed:', error);
        }
      }
      
      // Migrate workstations
      if (localWorkstations) {
        try {
          const workstations = JSON.parse(localWorkstations);
          const insertedWorkstations = await workstationService.bulkInsert(workstations);
          results.workstations = { success: true, count: insertedWorkstations.length, error: null };
          console.log(`✅ Migrated ${insertedWorkstations.length} workstations`);
        } catch (error) {
          results.workstations.error = error;
          console.error('❌ Workstation migration failed:', error);
        }
      }
      
      return results;
    } catch (error) {
      console.error('❌ Migration service error:', error);
      throw error;
    }
  }
};

// Subscription Service for real-time updates
export const subscriptionService = {
  subscribeToEmployees(callback: (employees: AppUser[]) => void) {
    if (!isSupabaseAvailable()) {
      return () => {};
    }

    try {
      const subscription = supabase
        .channel('employees-changes')
        .on('postgres_changes', 
          { event: '*', schema: 'public', table: 'employees' },
          async () => {
            try {
              const employees = await employeeService.getAll();
              callback(employees);
            } catch (error) {
              console.error('Error refreshing employees:', error);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(subscription);
      };
    } catch (error) {
      console.error('Error setting up employee subscription:', error);
      return () => {};
    }
  },

  subscribeToWorkstations(callback: (workstations: AppWorkstation[]) => void) {
    if (!isSupabaseAvailable()) {
      return () => {};
    }

    try {
      const subscription = supabase
        .channel('workstations-changes')
        .on('postgres_changes',
          { event: '*', schema: 'public', table: 'workstations' },
          async () => {
            try {
              const workstations = await workstationService.getAll();
              callback(workstations);
            } catch (error) {
              console.error('Error refreshing workstations:', error);
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(subscription);
      };
    } catch (error) {
      console.error('Error setting up workstation subscription:', error);
      return () => {};
    }
  }
};