# DGSpace Management System - API Reference

## 📋 Overview

This document provides a comprehensive reference for the DGSpace Management System's internal APIs, data structures, and integration points. While DGSpace is primarily a client-side application, it provides well-defined interfaces for data management, state handling, and potential future integrations.

## 🏗️ Architecture Overview

```typescript
// Core Architecture
Client Application (React/TypeScript)
├── Context APIs (State Management)
├── Data Layer (localStorage + Event System)
├── Component APIs (Props & Callbacks)
└── Utility Functions (Data Processing)
```

## 🔧 Context APIs

### AuthContext API

The authentication context manages user sessions, roles, and permissions.

#### Interface Definition

```typescript
interface AuthContextType {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
}

interface AuthUser {
  id: string;
  name: string;
  surname: string;
  email: string;
  role: 'system-admin' | 'hr-business-partner' | 'manager' | 'receptionist';
  status: 'active' | 'inactive' | 'on-leave';
  department?: string;
  workstationId?: string;
}
```

#### Methods

##### `login(email: string, password: string): Promise<boolean>`
Authenticates a user with email and password.

**Parameters:**
- `email`: User's email address
- `password`: User's password

**Returns:** Promise resolving to boolean indicating success

**Example:**
```typescript
const { login } = useAuth();
const success = await login('admin@dgspace.com', 'password');
if (success) {
  // User authenticated successfully
}
```

##### `logout(): void`
Logs out the current user and clears session data.

**Example:**
```typescript
const { logout } = useAuth();
logout(); // User logged out, redirected to login
```

##### `hasPermission(permission: string): boolean`
Checks if the current user has a specific permission.

**Parameters:**
- `permission`: Permission string to check

**Returns:** Boolean indicating if user has permission

**Available Permissions:**
- `view-dashboard`
- `add-employee`
- `manage-employees`
- `manage-workstations`
- `view-workstations`
- `view-floor-maps`
- `view-reports`
- `manage-moves`
- `view-jira-queue`
- `system-settings`

**Example:**
```typescript
const { hasPermission } = useAuth();
if (hasPermission('manage-employees')) {
  // Show employee management UI
}
```

### DataContext API

The data context manages all application data including employees, workstations, and buildings.

#### Interface Definition

```typescript
interface DataContextType {
  // Data
  employees: AppUser[];
  workstations: AppWorkstation[];
  buildings: Building[];
  zones: Zone[];
  
  // Employee Management
  addEmployee: (employee: Omit<AppUser, 'id'>) => void;
  updateEmployee: (id: string, employee: Partial<AppUser>) => void;
  deleteEmployee: (id: string) => void;
  
  // Workstation Management
  addWorkstation: (workstation: Omit<AppWorkstation, 'id'>) => void;
  updateWorkstation: (id: string, workstation: Partial<AppWorkstation>) => void;
  deleteWorkstation: (id: string) => void;
  updateWorkstationStatus: (id: string, status: 'occupied' | 'vacant') => void;
  
  // Assignment Management
  assignEmployeeToWorkstation: (employeeId: string, workstationId: string) => void;
  unassignEmployeeFromWorkstation: (workstationId: string) => void;
  
  // Utility Functions
  getTotalSeats: () => number;
  getOccupiedSeats: () => number;
  getAvailableSeats: () => number;
  getUtilizationRate: () => number;
  getBuildingName: (buildingId: string) => string;
  
  // Event System
  dataEmitter: EventEmitter;
}
```

#### Employee Management Methods

##### `addEmployee(employee: Omit<AppUser, 'id'>): void`
Adds a new employee to the system.

**Parameters:**
- `employee`: Employee object without ID (ID generated automatically)

**Example:**
```typescript
const { addEmployee } = useData();
addEmployee({
  employeeCode: 'EMP001',
  name: 'John',
  surname: 'Doe',
  email: 'john.doe@company.com',
  role: 'system-admin',
  position: 'Developer',
  department: 'Engineering',
  status: 'active'
  // ... other required fields
});
```

##### `updateEmployee(id: string, employee: Partial<AppUser>): void`
Updates an existing employee's information.

**Parameters:**
- `id`: Employee ID
- `employee`: Partial employee object with fields to update

**Example:**
```typescript
const { updateEmployee } = useData();
updateEmployee('employee-id', {
  position: 'Senior Developer',
  department: 'Engineering'
});
```

##### `deleteEmployee(id: string): void`
Removes an employee from the system.

**Parameters:**
- `id`: Employee ID to delete

**Example:**
```typescript
const { deleteEmployee } = useData();
deleteEmployee('employee-id');
```

#### Workstation Management Methods

##### `addWorkstation(workstation: Omit<AppWorkstation, 'id'>): void`
Adds a new workstation to the system.

**Parameters:**
- `workstation`: Workstation object without ID

**Example:**
```typescript
const { addWorkstation } = useData();
addWorkstation({
  code: 'B1-F1-001',
  x: 100,
  y: 100,
  width: 60,
  height: 40,
  zone: 'zone-a',
  floor: 'f1',
  building: 'building-1',
  status: 'vacant',
  type: 'fixed'
});
```

##### `updateWorkstationStatus(id: string, status: 'occupied' | 'vacant'): void`
Updates a workstation's occupancy status.

**Parameters:**
- `id`: Workstation ID
- `status`: New status ('occupied' or 'vacant')

**Example:**
```typescript
const { updateWorkstationStatus } = useData();
updateWorkstationStatus('workstation-id', 'occupied');
```

#### Assignment Management Methods

##### `assignEmployeeToWorkstation(employeeId: string, workstationId: string): void`
Assigns an employee to a workstation.

**Parameters:**
- `employeeId`: Employee ID
- `workstationId`: Workstation ID

**Example:**
```typescript
const { assignEmployeeToWorkstation } = useData();
assignEmployeeToWorkstation('employee-id', 'workstation-id');
```

##### `unassignEmployeeFromWorkstation(workstationId: string): void`
Removes employee assignment from a workstation.

**Parameters:**
- `workstationId`: Workstation ID to unassign

**Example:**
```typescript
const { unassignEmployeeFromWorkstation } = useData();
unassignEmployeeFromWorkstation('workstation-id');
```

#### Utility Methods

##### `getTotalSeats(): number`
Returns the total number of workstations in the system.

##### `getOccupiedSeats(): number`
Returns the number of occupied workstations.

##### `getAvailableSeats(): number`
Returns the number of vacant workstations.

##### `getUtilizationRate(): number`
Returns the utilization rate as a percentage (0-100).

**Example:**
```typescript
const { getTotalSeats, getOccupiedSeats, getUtilizationRate } = useData();
console.log(`Total: ${getTotalSeats()}`);
console.log(`Occupied: ${getOccupiedSeats()}`);
console.log(`Utilization: ${getUtilizationRate()}%`);
```

### ThemeContext API

Manages application theme (light/dark mode).

#### Interface Definition

```typescript
interface ThemeContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
}
```

#### Methods

##### `toggleTheme(): void`
Switches between light and dark themes.

##### `setTheme(theme: 'light' | 'dark'): void`
Sets a specific theme.

**Example:**
```typescript
const { theme, toggleTheme, setTheme } = useTheme();
console.log(`Current theme: ${theme}`);
toggleTheme(); // Switch theme
setTheme('dark'); // Set to dark mode
```

## 📊 Data Models

### Core Data Types

#### AppUser (Employee)

```typescript
interface AppUser {
  id: string;
  employeeCode: string;
  name: string;
  surname: string;
  fatherName: string;
  email: string;
  role: AppUserRole;
  workstationNumber?: string;
  hasSharedWorkstation: boolean;
  position: string;
  teamCode: string;
  teamName: string;
  unitCode: string;
  unitName: string;
  departmentCode: string;
  department: string;
  directorateCode: string;
  directorate: string;
  companyCode: string;
  companyName: string;
  officeLocation: string;
  assignedSeat?: string;
  status: 'active' | 'inactive' | 'on-leave' | 'maternity-leave';
  phoneNumber?: string;
  emergencyContact?: string;
  startDate?: string;
  assignedFloors?: AppFloorAssignment[];
  rolePermissions?: string[];
}
```

#### AppWorkstation

```typescript
interface AppWorkstation {
  id: string;
  code: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zone: string;
  floor: string;
  building: string;
  status: 'occupied' | 'vacant';
  assignedUser?: string;
  assignedTeam?: string;
  type: 'fixed' | 'shift-based';
  roomNumber?: string;
  roomType?: string;
  employeeCode?: string;
}
```

#### AppMoveRequest

```typescript
interface AppMoveRequest {
  id: string;
  type: 'employee' | 'team' | 'unit' | 'department' | 'directorate';
  entityId: string;
  entityName: string;
  currentLocation?: string;
  targetWorkstationId: string;
  targetWorkstationCode: string;
  scheduledDate: string;
  reason: string;
  status: 'planned' | 'approved' | 'in-progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  requestedBy: string;
  requestedDate: string;
  approvedBy?: string;
  approvedDate?: string;
  notes?: string;
  affectedEmployees: string[];
}
```

### Building Structure Types

#### AppBuilding

```typescript
interface AppBuilding {
  id: string;
  name: string;
  floors: AppFloor[];
}
```

#### AppFloor

```typescript
interface AppFloor {
  id: string;
  name: string;
  buildingId: string;
  imagePath?: string;
  pdfMap?: AppPdfMapData;
  workstations: AppWorkstation[];
  zones: AppZone[];
}
```

#### AppZone

```typescript
interface AppZone {
  id: string;
  name: string;
  color: string;
  floor: string;
  building: string;
  coordinates: Array<{x: number; y: number}>;
  type?: 'department' | 'team' | 'common' | 'meeting' | 'break';
}
```

## 🎣 Custom Hooks

### useDashboardState

Manages dashboard-specific state using reducer pattern.

```typescript
interface DashboardState {
  stats: DashboardStats;
  activeTab: string;
  sidebarOpen: boolean;
  loading: boolean;
  error: string | null;
}

const useDashboardState = () => {
  const { state, actions } = useDashboardState();
  
  // Available actions
  actions.setActiveTab('employees');
  actions.setSidebarOpen(true);
  actions.setLoading(false);
  actions.updateStats();
  
  return { state, actions };
};
```

### useFloorMapState

Manages floor map view state and interactions.

```typescript
interface FloorMapState {
  view: FloorMapViewState;
  pdf: PdfState;
  selectedWorkstationId: string | null;
  loading: boolean;
  error: string | null;
}

const useFloorMapState = () => {
  const { state, viewActions, pdfActions } = useFloorMapState();
  
  // View actions
  viewActions.setZoomLevel(1.5);
  viewActions.setPanOffset({ x: 100, y: 50 });
  viewActions.resetView();
  
  // PDF actions
  pdfActions.setShowUploadModal(true);
  pdfActions.setPdfOpacity(0.7);
  
  return { state, viewActions, pdfActions };
};
```

## 🔄 Event System

### DataEmitter

The system uses an event emitter for real-time data synchronization.

#### Event Types

```typescript
// Available Events
'dataChanged'           // General data change
'employeesUpdated'      // Employee data updated
'workstationsUpdated'   // Workstation data updated
'employeeAssigned'      // Employee assigned to workstation
'employeeUnassigned'    // Employee unassigned from workstation
'moveRequestUpdated'    // Move request status changed
'dataSynced'           // Data synchronization complete
```

#### Usage

```typescript
const { dataEmitter } = useData();

// Listen for events
useEffect(() => {
  const handleDataChange = () => {
    console.log('Data changed, updating UI');
  };
  
  dataEmitter.on('dataChanged', handleDataChange);
  
  return () => {
    dataEmitter.off('dataChanged', handleDataChange);
  };
}, [dataEmitter]);

// Emit events
dataEmitter.emit('employeeAssigned', { employeeId, workstationId });
```

## 💾 Storage API

### localStorage Interface

The system uses localStorage for data persistence with a structured approach.

#### Storage Keys

```typescript
// Storage key constants
const STORAGE_KEYS = {
  EMPLOYEES: 'employees',
  WORKSTATIONS: 'workstations',
  FLOOR_PDF_MAPS: 'floorPdfMaps',
  MOVE_REQUESTS: 'moveRequests',
  USER_SESSION: 'dgspace_user',
  THEME: 'theme'
};
```

#### Storage Operations

```typescript
// Save data
const saveToStorage = <T>(key: string, data: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (error) {
    console.error('Storage save failed:', error);
  }
};

// Load data
const loadFromStorage = <T>(key: string, defaultValue: T): T => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : defaultValue;
  } catch (error) {
    console.error('Storage load failed:', error);
    return defaultValue;
  }
};

// Clear storage
const clearStorage = (): void => {
  localStorage.clear();
};
```

## 📤 Import/Export API

### Excel Import/Export

#### Import Interface

```typescript
interface ImportOptions {
  file: File;
  columnMapping: Record<string, string>;
  skipDuplicates: boolean;
  updateExisting: boolean;
}

interface ImportResult {
  success: boolean;
  imported: number;
  skipped: number;
  errors: string[];
}
```

#### Export Interface

```typescript
interface ExportOptions {
  data: any[];
  filename: string;
  columns: ColumnMapping[];
  includeHeaders: boolean;
}

interface ColumnMapping {
  header: string;
  key: string;
  width?: number;
  formatter?: (value: any) => string;
}
```

#### Usage Examples

```typescript
// Import employees from Excel
const importEmployees = async (file: File): Promise<ImportResult> => {
  const options: ImportOptions = {
    file,
    columnMapping: {
      'Name': 'name',
      'Email': 'email',
      'Department': 'department'
    },
    skipDuplicates: true,
    updateExisting: false
  };
  
  return await processImport(options);
};

// Export workstations to Excel
const exportWorkstations = (workstations: AppWorkstation[]) => {
  const options: ExportOptions = {
    data: workstations,
    filename: 'workstations_export.xlsx',
    columns: [
      { header: 'Code', key: 'code', width: 120 },
      { header: 'Building', key: 'building', width: 100 },
      { header: 'Status', key: 'status', width: 80 }
    ],
    includeHeaders: true
  };
  
  exportToExcel(options);
};
```

## 🔍 Search and Filter API

### Search Interface

```typescript
interface SearchOptions {
  term: string;
  fields: string[];
  caseSensitive: boolean;
  exactMatch: boolean;
}

interface SearchResult<T> {
  items: T[];
  total: number;
  query: string;
}
```

### Filter Interface

```typescript
interface FilterOptions {
  [key: string]: any;
}

interface FilterResult<T> {
  items: T[];
  appliedFilters: FilterOptions;
}
```

### Usage Examples

```typescript
// Search employees
const searchEmployees = (
  employees: AppUser[], 
  options: SearchOptions
): SearchResult<AppUser> => {
  const filtered = employees.filter(employee => {
    return options.fields.some(field => {
      const value = employee[field as keyof AppUser]?.toString() || '';
      const searchTerm = options.caseSensitive ? options.term : options.term.toLowerCase();
      const fieldValue = options.caseSensitive ? value : value.toLowerCase();
      
      return options.exactMatch 
        ? fieldValue === searchTerm
        : fieldValue.includes(searchTerm);
    });
  });
  
  return {
    items: filtered,
    total: filtered.length,
    query: options.term
  };
};

// Filter workstations
const filterWorkstations = (
  workstations: AppWorkstation[],
  filters: FilterOptions
): FilterResult<AppWorkstation> => {
  const filtered = workstations.filter(workstation => {
    return Object.entries(filters).every(([key, value]) => {
      if (!value || (Array.isArray(value) && value.length === 0)) return true;
      
      const workstationValue = workstation[key as keyof AppWorkstation];
      
      if (Array.isArray(value)) {
        return value.includes(workstationValue);
      }
      
      return workstationValue === value;
    });
  });
  
  return {
    items: filtered,
    appliedFilters: filters
  };
};
```

## 🧪 Testing API

### Test Utilities

```typescript
// Mock data generators
const createMockEmployee = (overrides?: Partial<AppUser>): AppUser => {
  return {
    id: 'test-employee-1',
    employeeCode: 'EMP001',
    name: 'Test',
    surname: 'Employee',
    email: 'test@company.com',
    role: 'system-admin',
    status: 'active',
    // ... other required fields
    ...overrides
  };
};

const createMockWorkstation = (overrides?: Partial<AppWorkstation>): AppWorkstation => {
  return {
    id: 'test-workstation-1',
    code: 'TEST-001',
    x: 100,
    y: 100,
    width: 60,
    height: 40,
    zone: 'test-zone',
    floor: 'test-floor',
    building: 'test-building',
    status: 'vacant',
    type: 'fixed',
    ...overrides
  };
};
```

### Test Helpers

```typescript
// Context test wrapper
const renderWithProviders = (component: React.ReactElement) => {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          {component}
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

// Mock localStorage
const mockLocalStorage = () => {
  const store: Record<string, string> = {};
  
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(key => delete store[key]); }
  };
};
```

## 🔌 Integration Points

### Future API Integration

The system is designed to easily integrate with backend APIs:

```typescript
// API client interface
interface ApiClient {
  // Employee endpoints
  getEmployees(): Promise<AppUser[]>;
  createEmployee(employee: Omit<AppUser, 'id'>): Promise<AppUser>;
  updateEmployee(id: string, employee: Partial<AppUser>): Promise<AppUser>;
  deleteEmployee(id: string): Promise<void>;
  
  // Workstation endpoints
  getWorkstations(): Promise<AppWorkstation[]>;
  createWorkstation(workstation: Omit<AppWorkstation, 'id'>): Promise<AppWorkstation>;
  updateWorkstation(id: string, workstation: Partial<AppWorkstation>): Promise<AppWorkstation>;
  deleteWorkstation(id: string): Promise<void>;
  
  // Assignment endpoints
  assignEmployee(employeeId: string, workstationId: string): Promise<void>;
  unassignEmployee(workstationId: string): Promise<void>;
}
```

### Webhook Support

```typescript
// Webhook event types
interface WebhookEvent {
  type: 'employee.created' | 'employee.updated' | 'workstation.assigned';
  data: any;
  timestamp: string;
  source: string;
}

// Webhook handler
const handleWebhook = (event: WebhookEvent) => {
  switch (event.type) {
    case 'employee.created':
      // Handle new employee
      break;
    case 'workstation.assigned':
      // Handle assignment change
      break;
  }
};
```

---

## 📝 Summary

This API reference provides comprehensive documentation for all internal APIs, data structures, and integration points in the DGSpace Management System. The system is built with extensibility in mind, making it easy to:

- **Integrate with backend systems**
- **Add new features and functionality**
- **Customize data models and workflows**
- **Implement additional authentication methods**
- **Extend reporting and analytics capabilities**

For implementation examples and usage patterns, refer to the existing codebase and component implementations.