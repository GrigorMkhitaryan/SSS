import type { AppUser, AppWorkstation } from '../types';

/**
 * Dashboard statistics state interface
 */
export interface DashboardStats {
  totalEmployees: number;
  totalWorkstations: number;
  occupiedSeats: number;
  availableSeats: number;
  utilizationRate: number;
  lastUpdate: number;
}

/**
 * Dashboard state interface
 */
export interface DashboardState {
  stats: DashboardStats;
  activeTab: string;
  sidebarOpen: boolean;
  loading: boolean;
  error: string | null;
}

/**
 * Dashboard action types
 */
export type DashboardAction =
  | { type: 'UPDATE_STATS'; payload: { employees: AppUser[]; workstations: AppWorkstation[] } }
  | { type: 'SET_ACTIVE_TAB'; payload: string }
  | { type: 'SET_SIDEBAR_OPEN'; payload: boolean }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'DATA_CHANGED' };

/**
 * Calculate statistics from employees and workstations data
 */
function calculateStats(employees: AppUser[], workstations: AppWorkstation[]): DashboardStats {
  const totalEmployees = employees.length;
  const totalWorkstations = workstations.length;
  const occupiedSeats = workstations.filter(ws => ws.status === 'occupied').length;
  const availableSeats = workstations.filter(ws => ws.status === 'vacant').length;
  const utilizationRate = totalWorkstations > 0 ? Math.round((occupiedSeats / totalWorkstations) * 100) : 0;

  return {
    totalEmployees,
    totalWorkstations,
    occupiedSeats,
    availableSeats,
    utilizationRate,
    lastUpdate: Date.now()
  };
}

/**
 * Initial dashboard state
 */
export const initialDashboardState: DashboardState = {
  stats: {
    totalEmployees: 0,
    totalWorkstations: 0,
    occupiedSeats: 0,
    availableSeats: 0,
    utilizationRate: 0,
    lastUpdate: Date.now()
  },
  activeTab: 'dashboard',
  sidebarOpen: false,
  loading: false,
  error: null
};

/**
 * Dashboard reducer function
 * @param state Current dashboard state
 * @param action Action to process
 * @returns New dashboard state
 */
export function dashboardReducer(
  state: DashboardState,
  action: DashboardAction
): DashboardState {
  switch (action.type) {
    case 'UPDATE_STATS':
      return {
        ...state,
        stats: calculateStats(action.payload.employees, action.payload.workstations),
        loading: false,
        error: null
      };
    
    case 'SET_ACTIVE_TAB':
      return {
        ...state,
        activeTab: action.payload
      };
    
    case 'SET_SIDEBAR_OPEN':
      return {
        ...state,
        sidebarOpen: action.payload
      };
    
    case 'SET_LOADING':
      return {
        ...state,
        loading: action.payload
      };
    
    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
        loading: false
      };
    
    case 'DATA_CHANGED':
      return {
        ...state,
        stats: {
          ...state.stats,
          lastUpdate: Date.now()
        }
      };
    
    default:
      return state;
  }
}