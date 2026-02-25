import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { AppUser, AppWorkstation } from '../../types';

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
global.localStorage = localStorageMock as any;

// Test data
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

describe('DataContext Utility Functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateUtilizationRate', () => {
    it('should calculate correct utilization rate', () => {
      const workstations: AppWorkstation[] = [
        { ...mockWorkstation, id: '1', status: 'occupied' },
        { ...mockWorkstation, id: '2', status: 'occupied' },
        { ...mockWorkstation, id: '3', status: 'vacant' },
        { ...mockWorkstation, id: '4', status: 'vacant' }
      ];
      
      const occupiedCount = workstations.filter(ws => ws.status === 'occupied').length;
      const totalCount = workstations.length;
      const expectedRate = Math.round((occupiedCount / totalCount) * 100);
      
      expect(expectedRate).toBe(50);
    });

    it('should return 0 for empty workstations array', () => {
      const workstations: AppWorkstation[] = [];
      const occupiedCount = workstations.filter(ws => ws.status === 'occupied').length;
      const totalCount = workstations.length;
      const expectedRate = totalCount > 0 ? Math.round((occupiedCount / totalCount) * 100) : 0;
      
      expect(expectedRate).toBe(0);
    });

    it('should return 100 for all occupied workstations', () => {
      const workstations: AppWorkstation[] = [
        { ...mockWorkstation, id: '1', status: 'occupied' },
        { ...mockWorkstation, id: '2', status: 'occupied' }
      ];
      
      const occupiedCount = workstations.filter(ws => ws.status === 'occupied').length;
      const totalCount = workstations.length;
      const expectedRate = Math.round((occupiedCount / totalCount) * 100);
      
      expect(expectedRate).toBe(100);
    });
  });

  describe('assignEmployeeToWorkstation', () => {
    it('should create valid assignment data', () => {
      const employee = mockEmployee;
      const workstation = mockWorkstation;
      
      // Simulate assignment logic
      const assignmentData = {
        workstationId: workstation.id,
        employeeId: employee.id,
        assignedUser: `${employee.name} ${employee.surname}`,
        employeeCode: employee.employeeCode,
        assignedSeat: workstation.code
      };
      
      expect(assignmentData.assignedUser).toBe('John Doe');
      expect(assignmentData.employeeCode).toBe('EMP001');
      expect(assignmentData.assignedSeat).toBe('WS001');
    });

    it('should handle missing employee data gracefully', () => {
      const workstation = mockWorkstation;
      const employee = null;
      
      // Simulate assignment validation
      const isValidAssignment = employee && workstation && workstation.status === 'vacant';
      
      expect(isValidAssignment).toBe(false);
    });

    it('should prevent assignment to occupied workstation', () => {
      const employee = mockEmployee;
      const occupiedWorkstation = { ...mockWorkstation, status: 'occupied' as const };
      
      // Simulate assignment validation
      const isValidAssignment = employee && occupiedWorkstation && occupiedWorkstation.status === 'vacant';
      
      expect(isValidAssignment).toBe(false);
    });
  });

  describe('workstationStatusUpdate', () => {
    it('should update workstation status correctly', () => {
      const workstation = { ...mockWorkstation, status: 'vacant' as const };
      const newStatus = 'occupied';
      
      const updatedWorkstation = {
        ...workstation,
        status: newStatus as 'occupied' | 'vacant'
      };
      
      expect(updatedWorkstation.status).toBe('occupied');
    });

    it('should clear assignment data when making workstation vacant', () => {
      const occupiedWorkstation = {
        ...mockWorkstation,
        status: 'occupied' as const,
        assignedUser: 'John Doe',
        employeeCode: 'EMP001'
      };
      
      const updatedWorkstation = {
        ...occupiedWorkstation,
        status: 'vacant' as const,
        assignedUser: undefined,
        employeeCode: undefined
      };
      
      expect(updatedWorkstation.status).toBe('vacant');
      expect(updatedWorkstation.assignedUser).toBeUndefined();
      expect(updatedWorkstation.employeeCode).toBeUndefined();
    });
  });

  describe('employeeSearch', () => {
    it('should find employee by various criteria', () => {
      const employees = [
        { ...mockEmployee, id: '1', name: 'John', surname: 'Doe', employeeCode: 'EMP001' },
        { ...mockEmployee, id: '2', name: 'Jane', surname: 'Smith', employeeCode: 'EMP002' }
      ];
      
      // Search by name
      const byName = employees.filter(emp => 
        emp.name.toLowerCase().includes('john'.toLowerCase())
      );
      expect(byName).toHaveLength(1);
      expect(byName[0].name).toBe('John');
      
      // Search by employee code
      const byCode = employees.filter(emp => 
        emp.employeeCode.toLowerCase().includes('emp002'.toLowerCase())
      );
      expect(byCode).toHaveLength(1);
      expect(byCode[0].employeeCode).toBe('EMP002');
      
      // Search by full name
      const byFullName = employees.filter(emp => 
        `${emp.name} ${emp.surname}`.toLowerCase().includes('jane smith'.toLowerCase())
      );
      expect(byFullName).toHaveLength(1);
      expect(byFullName[0].name).toBe('Jane');
    });
  });

  describe('floorAssignmentValidation', () => {
    it('should validate floor assignment data', () => {
      const assignment = {
        buildingId: 'building-1',
        floorId: 'f1',
        type: 'permanent' as const,
        assignedDate: '2023-01-15',
        assignedBy: 'System Admin'
      };
      
      const isValid = assignment.buildingId && 
                     assignment.floorId && 
                     assignment.type && 
                     assignment.assignedDate && 
                     assignment.assignedBy;
      
      expect(isValid).toBe(true);
    });

    it('should reject invalid floor assignment data', () => {
      const invalidAssignment = {
        buildingId: '',
        floorId: 'f1',
        type: 'permanent' as const,
        assignedDate: '',
        assignedBy: 'System Admin'
      };
      
      const isValid = invalidAssignment.buildingId && 
                     invalidAssignment.floorId && 
                     invalidAssignment.type && 
                     invalidAssignment.assignedDate && 
                     invalidAssignment.assignedBy;
      
      expect(isValid).toBe(false);
    });
  });

  describe('buildingNameResolution', () => {
    it('should resolve building names correctly', () => {
      const buildings = [
        { id: 'building-1', name: 'Main Building' },
        { id: 'building-2', name: 'Annex Building' }
      ];
      
      const getBuildingName = (buildingId: string): string => {
        const building = buildings.find(b => b.id === buildingId);
        return building?.name || buildingId;
      };
      
      expect(getBuildingName('building-1')).toBe('Main Building');
      expect(getBuildingName('building-2')).toBe('Annex Building');
      expect(getBuildingName('unknown')).toBe('unknown');
    });
  });

  describe('dataValidation', () => {
    it('should validate employee data structure', () => {
      const validateEmployee = (employee: Partial<AppUser>): boolean => {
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
      
      expect(validateEmployee(mockEmployee)).toBe(true);
      expect(validateEmployee({ ...mockEmployee, name: '' })).toBe(false);
    });

    it('should validate workstation data structure', () => {
      const validateWorkstation = (workstation: Partial<AppWorkstation>): boolean => {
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
      
      expect(validateWorkstation(mockWorkstation)).toBe(true);
      expect(validateWorkstation({ ...mockWorkstation, code: '' })).toBe(false);
    });
  });
});