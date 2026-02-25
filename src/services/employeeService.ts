/**
 * Employee Service - Database Operations
 * Handles all employee CRUD operations with dual-mode support
 */
import { dataClient } from '../lib/dataClient';
import type { AppUser } from '../types';
import { auditLogger } from './auditService';

// Transform functions between app and database formats
const transformEmployeeFromDB = (dbEmployee: any): AppUser => {
  return {
    id: dbEmployee.id,
    employeeCode: dbEmployee.employee_code || '',
    name: dbEmployee.name || '',
    surname: dbEmployee.surname || '',
    fatherName: dbEmployee.father_name || '',
    email: dbEmployee.email || '',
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
  const dbEmployee: any = {
    updated_at: new Date().toISOString()
  };
  
  // Only include defined properties to avoid null constraint violations
  if (employee.employeeCode !== undefined) dbEmployee.employee_code = employee.employeeCode?.toUpperCase()?.trim();
  if (employee.name !== undefined) dbEmployee.name = employee.name?.trim();
  if (employee.surname !== undefined) dbEmployee.surname = employee.surname?.trim();
  if (employee.fatherName !== undefined) dbEmployee.father_name = employee.fatherName?.trim();
  if (employee.email !== undefined) dbEmployee.email = employee.email?.toLowerCase()?.trim();
  if (employee.role !== undefined) dbEmployee.role = employee.role;
  if (employee.workstationNumber !== undefined) dbEmployee.workstation_number = employee.workstationNumber;
  if (employee.hasSharedWorkstation !== undefined) dbEmployee.has_shared_workstation = employee.hasSharedWorkstation;
  if (employee.position !== undefined) dbEmployee.position = employee.position?.trim();
  if (employee.teamCode !== undefined) dbEmployee.team_code = employee.teamCode?.trim();
  if (employee.teamName !== undefined) dbEmployee.team_name = employee.teamName?.trim();
  if (employee.unitCode !== undefined) dbEmployee.unit_code = employee.unitCode?.trim();
  if (employee.unitName !== undefined) dbEmployee.unit_name = employee.unitName?.trim();
  if (employee.departmentCode !== undefined) dbEmployee.department_code = employee.departmentCode?.trim();
  if (employee.department !== undefined) dbEmployee.department = employee.department?.trim();
  if (employee.directorateCode !== undefined) dbEmployee.directorate_code = employee.directorateCode?.trim();
  if (employee.directorate !== undefined) dbEmployee.directorate = employee.directorate?.trim();
  if (employee.companyCode !== undefined) dbEmployee.company_code = employee.companyCode?.trim();
  if (employee.companyName !== undefined) dbEmployee.company_name = employee.companyName?.trim();
  if (employee.officeLocation !== undefined) dbEmployee.office_location = employee.officeLocation?.trim();
  if (employee.assignedSeat !== undefined) dbEmployee.assigned_seat = employee.assignedSeat;
  if (employee.status !== undefined) dbEmployee.status = employee.status;
  if (employee.phoneNumber !== undefined) dbEmployee.phone_number = employee.phoneNumber?.trim();
  if (employee.emergencyContact !== undefined) dbEmployee.emergency_contact = employee.emergencyContact?.trim();
  if (employee.startDate !== undefined) dbEmployee.start_date = employee.startDate === '' ? null : employee.startDate;
  if ((employee as any).gender !== undefined) dbEmployee.gender = (employee as any).gender;
  
  return dbEmployee;
};

/**
 * Employee Service Functions
 */
export const employeeService = {
  /**
   * Get all employees from database
   */
  async getAll(): Promise<AppUser[]> {
    try {
      console.log('📊 Fetching all employees from database...');

      const data = await dataClient
        .from('employees')
        .select('*')
        .order('created_at', { ascending: false });

      const employees = (data || []).map(transformEmployeeFromDB);
      console.log(`✅ Loaded ${employees.length} employees from database`);
      return employees;
    } catch (error) {
      console.error('Employee service getAll error:', error);
      throw error;
    }
  },

  /**
   * Get employee by ID
   */
  async getById(id: string): Promise<AppUser | null> {
    try {
      const data = await dataClient
        .from('employees')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      return data ? transformEmployeeFromDB(data) : null;
    } catch (error) {
      console.error('Employee service getById error:', error);
      throw error;
    }
  },

  /**
   * Get employee by email
   */
  async getByEmail(email: string): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    if (!email?.trim()) {
      throw new Error('Email is required');
    }

    try {
      const client = getEffectiveClient();
      const { data, error } = await client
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

  /**
   * Get employee by employee code
   */
  async getByEmployeeCode(employeeCode: string): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!employeeCode?.trim()) {
      throw new Error('Employee code is required');
    }

    try {
      const normalizedEmployeeCode = employeeCode.trim().toUpperCase();
      const client = getEffectiveClient();

      const { data, error } = await client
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

  /**
   * Create new employee
   */
  async create(employee: Omit<AppUser, 'id'>): Promise<AppUser> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    // Validate required fields
    const requiredFields = ['employeeCode', 'name', 'surname', 'email', 'position', 'department', 'directorate', 'companyName'];
    for (const field of requiredFields) {
      if (!(employee as any)[field]?.trim()) {
        throw new Error(`${field} is required`);
      }
    }

    try {
      console.log('🗄️ Creating employee in database:', {
        employeeCode: employee.employeeCode,
        name: employee.name,
        surname: employee.surname,
        email: employee.email,
        department: employee.department
      });
      
      // Check for duplicate employee code
      const existingByCode = await this.getByEmployeeCode(employee.employeeCode);
      if (existingByCode) {
        throw new Error(`Employee code '${employee.employeeCode}' already exists`);
      }
      
      // Check for duplicate email
      const existingByEmail = await this.getByEmail(employee.email);
      if (existingByEmail) {
        throw new Error(`Email '${employee.email}' already exists`);
      }
      
      const dbEmployee = transformEmployeeToDB(employee);
      console.log('🔄 Transformed employee data for database');
      const client = getEffectiveClient();

      const { data, error } = await client
        .from('employees')
        .insert([dbEmployee])
        .select()
        .single();

      if (error) {
        console.error('❌ Database insert error:', error);
        if (error.code === '23505') {
          if (error.message.includes('employee_code')) {
            throw new Error(`Employee code '${employee.employeeCode}' already exists`);
          } else if (error.message.includes('email')) {
            throw new Error(`Email '${employee.email}' already exists`);
          }
        }
        throw new Error(`Database error: ${error.message}`);
      }
      
      if (!data) {
        throw new Error('No data returned from database insert');
      }
      
      const createdEmployee = transformEmployeeFromDB(data);
      console.log('✅ Employee created successfully in database:', data.id);
      
      return createdEmployee;
    } catch (error) {
      console.error('Employee service create error:', error);
      throw error;
    }
  },

  /**
   * Update employee
   */
  async update(id: string, updates: Partial<AppUser>): Promise<AppUser | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Employee ID is required');
    }

    try {
      console.log('📝 Updating employee in database:', id);

      const dbUpdates = transformEmployeeToDB(updates);
      const client = getEffectiveClient();

      const { data, error } = await client
        .from('employees')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();

      if (error) {
        console.error('❌ Database update error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      if (!data) {
        throw new Error('Employee not found');
      }
      
      const updatedEmployee = transformEmployeeFromDB(data);
      console.log('✅ Employee updated successfully in database');
      
      return updatedEmployee;
    } catch (error) {
      console.error('Employee service update error:', error);
      throw error;
    }
  },

  /**
   * Delete employee
   */
  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!id?.trim()) {
      throw new Error('Employee ID is required');
    }

    try {
      console.log('🗑️ Deleting employee from database:', id);
      const client = getEffectiveClient();

      // First, unassign from any workstation
      const { data: employee } = await client
        .from('employees')
        .select('assigned_seat, employee_code')
        .eq('id', id)
        .maybeSingle();

      if (employee?.assigned_seat) {
        await client
          .from('workstations')
          .update({
            status: 'vacant',
            assigned_user: null,
            employee_code: null,
            updated_at: new Date().toISOString()
          })
          .eq('code', employee.assigned_seat);
      }

      // Delete employee
      const { error } = await client
        .from('employees')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('❌ Database delete error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      console.log('✅ Employee deleted successfully from database');
    } catch (error) {
      console.error('Employee service delete error:', error);
      throw error;
    }
  },

  /**
   * Bulk insert employees
   */
  async bulkInsert(employees: AppUser[]): Promise<AppUser[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }
    
    if (!Array.isArray(employees) || employees.length === 0) {
      throw new Error('Valid employees array is required');
    }

    try {
      console.log(`📦 Bulk inserting ${employees.length} employees...`);

      const dbEmployees = employees.map(emp => transformEmployeeToDB(emp));
      const client = getEffectiveClient();

      const { data, error } = await client
        .from('employees')
        .insert(dbEmployees)
        .select();

      if (error) {
        console.error('❌ Bulk insert error:', error);
        throw new Error(`Bulk insert failed: ${error.message}`);
      }
      
      const insertedEmployees = (data || []).map(transformEmployeeFromDB);
      console.log(`✅ Successfully inserted ${insertedEmployees.length} employees`);
      
      return insertedEmployees;
    } catch (error) {
      console.error('Employee service bulkInsert error:', error);
      throw error;
    }
  },

  /**
   * Assign employee to workstation using workstation service
   */
  async assignToWorkstation(employeeId: string, workstationId: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // Import workstationService to avoid circular dependency
      const { workstationService } = await import('./workstationService');
      const result = await workstationService.assignEmployee(workstationId, employeeId);
      if (!result.success) {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Employee service assignToWorkstation error:', error);
      throw error;
    }
  },

  /**
   * Unassign employee from workstation using workstation service
   */
  async unassignFromWorkstation(workstationId: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Database not available');
    }

    try {
      // Import workstationService to avoid circular dependency
      const { workstationService } = await import('./workstationService');
      const result = await workstationService.unassignEmployee(workstationId);
      if (!result.success) {
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('Employee service unassignFromWorkstation error:', error);
      throw error;
    }
  },

  /**
   * Get assignment statistics using workstation service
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
      // Import workstationService to avoid circular dependency
      const { workstationService } = await import('./workstationService');
      return await workstationService.getAssignmentStats();
    } catch (error) {
      console.error('Employee service getAssignmentStats error:', error);
      throw error;
    }
  }
};