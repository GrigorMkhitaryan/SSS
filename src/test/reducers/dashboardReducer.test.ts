import { describe, it, expect } from 'vitest';
import { dashboardReducer, initialDashboardState, type DashboardAction } from '../../reducers/dashboardReducer';
import type { AppUser, AppWorkstation } from '../../types';

const mockEmployees: AppUser[] = [
  {
    id: '1',
    employeeCode: 'EMP001',
    name: 'John',
    surname: 'Doe',
    fatherName: 'Robert',
    email: 'john@company.com',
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
    startDate: '2023-01-15'
  }
];

const mockWorkstations: AppWorkstation[] = [
  {
    id: '1',
    code: 'WS001',
    x: 100,
    y: 100,
    width: 60,
    height: 40,
    zone: 'z1',
    floor: 'f1',
    building: 'building-1',
    status: 'occupied',
    type: 'fixed',
    roomNumber: '101'
  },
  {
    id: '2',
    code: 'WS002',
    x: 200,
    y: 100,
    width: 60,
    height: 40,
    zone: 'z1',
    floor: 'f1',
    building: 'building-1',
    status: 'vacant',
    type: 'fixed',
    roomNumber: '102'
  }
];

describe('dashboardReducer', () => {
  it('should return initial state', () => {
    const result = dashboardReducer(initialDashboardState, { type: 'SET_LOADING', payload: false });
    expect(result.loading).toBe(false);
  });

  it('should handle UPDATE_STATS', () => {
    const action: DashboardAction = {
      type: 'UPDATE_STATS',
      payload: { employees: mockEmployees, workstations: mockWorkstations }
    };
    
    const result = dashboardReducer(initialDashboardState, action);
    
    expect(result.stats.totalEmployees).toBe(1);
    expect(result.stats.totalWorkstations).toBe(2);
    expect(result.stats.occupiedSeats).toBe(1);
    expect(result.stats.availableSeats).toBe(1);
    expect(result.stats.utilizationRate).toBe(50);
    expect(result.loading).toBe(false);
    expect(result.error).toBe(null);
  });

  it('should handle SET_ACTIVE_TAB', () => {
    const action: DashboardAction = { type: 'SET_ACTIVE_TAB', payload: 'employees' };
    const result = dashboardReducer(initialDashboardState, action);
    expect(result.activeTab).toBe('employees');
  });

  it('should handle SET_SIDEBAR_OPEN', () => {
    const action: DashboardAction = { type: 'SET_SIDEBAR_OPEN', payload: true };
    const result = dashboardReducer(initialDashboardState, action);
    expect(result.sidebarOpen).toBe(true);
  });

  it('should handle SET_LOADING', () => {
    const action: DashboardAction = { type: 'SET_LOADING', payload: true };
    const result = dashboardReducer(initialDashboardState, action);
    expect(result.loading).toBe(true);
  });

  it('should handle SET_ERROR', () => {
    const action: DashboardAction = { type: 'SET_ERROR', payload: 'Test error' };
    const result = dashboardReducer(initialDashboardState, action);
    expect(result.error).toBe('Test error');
    expect(result.loading).toBe(false);
  });

  it('should handle DATA_CHANGED', () => {
    const initialTime = initialDashboardState.stats.lastUpdate;
    const action: DashboardAction = { type: 'DATA_CHANGED' };
    const result = dashboardReducer(initialDashboardState, action);
    expect(result.stats.lastUpdate).toBeGreaterThan(initialTime);
  });

  it('should calculate correct utilization rate for various scenarios', () => {
    // All occupied
    const allOccupied: AppWorkstation[] = mockWorkstations.map(ws => ({ ...ws, status: 'occupied' }));
    const action1: DashboardAction = {
      type: 'UPDATE_STATS',
      payload: { employees: mockEmployees, workstations: allOccupied }
    };
    const result1 = dashboardReducer(initialDashboardState, action1);
    expect(result1.stats.utilizationRate).toBe(100);

    // All vacant
    const allVacant: AppWorkstation[] = mockWorkstations.map(ws => ({ ...ws, status: 'vacant' }));
    const action2: DashboardAction = {
      type: 'UPDATE_STATS',
      payload: { employees: mockEmployees, workstations: allVacant }
    };
    const result2 = dashboardReducer(initialDashboardState, action2);
    expect(result2.stats.utilizationRate).toBe(0);

    // No workstations
    const action3: DashboardAction = {
      type: 'UPDATE_STATS',
      payload: { employees: mockEmployees, workstations: [] }
    };
    const result3 = dashboardReducer(initialDashboardState, action3);
    expect(result3.stats.utilizationRate).toBe(0);
  });
});