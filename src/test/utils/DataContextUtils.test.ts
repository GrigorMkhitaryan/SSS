/**
 * DataContext Utility Functions Tests
 */
import { describe, it, expect } from 'vitest';
import type { AppUser, AppWorkstation } from '../../types';

// Mock data for testing
const mockEmployee: AppUser = {
  id: '1',
  employeeCode: 'EMP001',
  name: 'John',
  surname: 'Doe',
  fatherName: 'Robert',
  email: 'john.doe@company.com',
  role: 'system-admin',
  workstationNumber: 'WS001',
  hasSharedWorkstation: false,
  position: 'Developer',
  teamCode: 'DEV01',
  teamName: 'Development Team',
  unitCode: 'IT01',
  unitName: 'IT Unit',
  departmentCode: 'ENG01',
  department: 'Engineering',
  directorateCode: 'TECH01',
  directorate: 'Technology',
  companyCode: 'COMP01',
  companyName: 'Tech Corp',
  officeLocation: 'Main Office',
  status: 'active',
  phoneNumber: '+1234567890',
  emergencyContact: '+1234567891',
  startDate: '2023-01-15'
};

const mockWorkstation: AppWorkstation = {
  id: '1',
  code: 'WS001',
  x: 100,
  y: 100,
  width: 60,
  height: 40,
  zone: 'z1',
  floor: 'f1',
  building: 'building-1',
  status: 'vacant',
  type: 'fixed',
  roomNumber: '101',
  roomType: 'Office'
};

// Utility functions that would be extracted from DataContext
const calculateUtilizationRate = (workstations: AppWorkstation[]): number => {
  if (workstations.length === 0) return 0;
  const occupiedCount = workstations.filter(ws => ws.status === 'occupied').length;
  return Math.round((occupiedCount / workstations.length) * 100);
};

const validateEmployeeData = (employee: Partial<AppUser>): boolean => {
  return Boolean(
    employee.id &&
    employee.employeeCode &&
    employee.name &&
    employee.surname &&
    employee.email &&
    employee.role &&
    employee.position &&
    employee.department
  );
};

const validateWorkstationData = (workstation: Partial<AppWorkstation>): boolean => {
  return Boolean(
    workstation.id &&
    workstation.code &&
    workstation.building &&
    workstation.floor &&
    workstation.zone &&
    workstation.status &&
    typeof workstation.x === 'number' &&
    typeof workstation.y === 'number'
  );
};

const searchEmployees = (employees: AppUser[], searchTerm: string): AppUser[] => {
  const term = searchTerm.toLowerCase();
  return employees.filter(emp => 
    emp.name.toLowerCase().includes(term) ||
    emp.surname.toLowerCase().includes(term) ||
    emp.employeeCode.toLowerCase().includes(term) ||
    `${emp.name} ${emp.surname}`.toLowerCase().includes(term)
  );
};

describe('DataContext Utility Functions', () => {
  describe('calculateUtilizationRate', () => {
    it('should calculate correct utilization rate', () => {
      const workstations: AppWorkstation[] = [
        { ...mockWorkstation, id: '1', status: 'occupied' },
        { ...mockWorkstation, id: '2', status: 'occupied' },
        { ...mockWorkstation, id: '3', status: 'vacant' },
        { ...mockWorkstation, id: '4', status: 'vacant' }
      ];
      
      expect(calculateUtilizationRate(workstations)).toBe(50);
    });

    it('should return 0 for empty workstations array', () => {
      expect(calculateUtilizationRate([])).toBe(0);
    });

    it('should return 100 for all occupied workstations', () => {
      const workstations: AppWorkstation[] = [
        { ...mockWorkstation, id: '1', status: 'occupied' },
        { ...mockWorkstation, id: '2', status: 'occupied' }
      ];
      
      expect(calculateUtilizationRate(workstations)).toBe(100);
    });

    it('should return 0 for all vacant workstations', () => {
      const workstations: AppWorkstation[] = [
        { ...mockWorkstation, id: '1', status: 'vacant' },
        { ...mockWorkstation, id: '2', status: 'vacant' }
      ];
      
      expect(calculateUtilizationRate(workstations)).toBe(0);
    });
  });

  describe('validateEmployeeData', () => {
    it('should validate complete employee data', () => {
      expect(validateEmployeeData(mockEmployee)).toBe(true);
    });

    it('should reject incomplete employee data', () => {
      expect(validateEmployeeData({ ...mockEmployee, name: '' })).toBe(false);
      expect(validateEmployeeData({ ...mockEmployee, email: '' })).toBe(false);
      expect(validateEmployeeData({ ...mockEmployee, employeeCode: '' })).toBe(false);
    });

    it('should reject employee data with missing required fields', () => {
      const { name, ...incompleteEmployee } = mockEmployee;
      expect(validateEmployeeData(incompleteEmployee)).toBe(false);
    });
  });

  describe('validateWorkstationData', () => {
    it('should validate complete workstation data', () => {
      expect(validateWorkstationData(mockWorkstation)).toBe(true);
    });

    it('should reject incomplete workstation data', () => {
      expect(validateWorkstationData({ ...mockWorkstation, code: '' })).toBe(false);
      expect(validateWorkstationData({ ...mockWorkstation, building: '' })).toBe(false);
      expect(validateWorkstationData({ ...mockWorkstation, x: undefined as any })).toBe(false);
    });

    it('should validate coordinate types correctly', () => {
      expect(validateWorkstationData({ ...mockWorkstation, x: 'invalid' as any })).toBe(false);
      expect(validateWorkstationData({ ...mockWorkstation, y: 'invalid' as any })).toBe(false);
    });
  });

  describe('searchEmployees', () => {
    const employees = [
      { ...mockEmployee, id: '1', name: 'John', surname: 'Doe', employeeCode: 'EMP001' },
      { ...mockEmployee, id: '2', name: 'Jane', surname: 'Smith', employeeCode: 'EMP002' },
      { ...mockEmployee, id: '3', name: 'Bob', surname: 'Johnson', employeeCode: 'EMP003' }
    ];

    it('should find employees by first name', () => {
      const results = searchEmployees(employees, 'john');
      expect(results).toHaveLength(2); // John Doe and Bob Johnson
      expect(results.map(e => e.name)).toContain('John');
      expect(results.map(e => e.surname)).toContain('Johnson');
    });

    it('should find employees by surname', () => {
      const results = searchEmployees(employees, 'smith');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Jane');
    });

    it('should find employees by employee code', () => {
      const results = searchEmployees(employees, 'EMP002');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Jane');
    });

    it('should find employees by full name', () => {
      const results = searchEmployees(employees, 'jane smith');
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('Jane');
    });

    it('should be case insensitive', () => {
      const results = searchEmployees(employees, 'JOHN');
      expect(results).toHaveLength(2);
    });

    it('should return empty array for no matches', () => {
      const results = searchEmployees(employees, 'nonexistent');
      expect(results).toHaveLength(0);
    });
  });
});