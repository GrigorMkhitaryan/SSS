/**
 * Complete type definitions for the DGSpace Management System
 * Provides TypeScript interfaces for all data structures used throughout the application
 */

/**
 * User role type definition
 */
export type AppUserRole = 'system-admin' | 'hr-business-partner' | 'manager' | 'receptionist' | 'employee';

/**
 * User/Employee type definition
 */
export interface AppUser {
  id: string;
  employeeCode: string;
  name: string;
  surname: string;
  fatherName?: string;
  email: string;
  role: AppUserRole;
  workstationNumber?: string;
  hasSharedWorkstation?: boolean;
  position: string;
  teamCode?: string;
  teamName?: string;
  unitCode?: string;
  unitName?: string;
  departmentCode?: string;
  department: string;
  directorateCode?: string;
  directorate: string;
  companyCode?: string;
  companyName: string;
  officeLocation?: string;
  assignedSeat?: string;
  status: 'active' | 'inactive' | 'on-leave' | 'maternity-leave';
  phoneNumber?: string;
  emergencyContact?: string;
  startDate?: string;
  assignedFloors?: AppFloorAssignment[];
  rolePermissions?: string[];
  requiresPasswordChange?: boolean;
  gender?: string;
  teamName?: string;
  unitName?: string;
}

/**
 * Workstation type definition
 */
export interface AppWorkstation {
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
  capacity?: number;
  notes?: string;
  isActive?: boolean;
  equipment?: string[];
  accessibilityFeatures?: string[];
  workstationTypeId?: string;
  roomTypeId?: string;
}

/**
 * Workstation type definition
 */
export interface WorkstationType {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  defaultWidth: number;
  defaultHeight: number;
  isShared: boolean;
  isActive: boolean;
}

/**
 * Room type definition
 */
export interface RoomType {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  category: string;
  isActive: boolean;
}

/**
 * Workstation assignment tracking
 */
export interface WorkstationAssignment {
  id: string;
  workstationId: string;
  employeeId?: string;
  employeeCode?: string;
  employeeName?: string;
  assignmentType: 'permanent' | 'temporary' | 'shared';
  assignedAt: string;
  unassignedAt?: string;
  assignedBy: string;
  unassignedBy?: string;
  reason?: string;
  notes?: string;
  isActive: boolean;
}

/**
 * Building structure types
 */
export interface AppBuilding {
  id: string;
  name: string;
  floors: AppFloor[];
}

export interface AppFloor {
  id: string;
  name: string;
  buildingId: string;
  imagePath?: string;
  pdfMap?: AppPdfMapData;
  workstations: AppWorkstation[];
  zones: AppZone[];
}

/**
 * Zone type definition
 */
export interface AppZone {
  id: string;
  name: string;
  color: string;
  floor: string;
  building: string;
  coordinates: Array<{x: number; y: number}>;
  type?: 'department' | 'team' | 'common' | 'meeting' | 'break';
}

/**
 * Floor assignment type for receptionist access control
 */
export interface AppFloorAssignment {
  id: string;
  employeeId: string;
  buildingId: string;
  floorId: string;
  type: 'permanent' | 'temporary';
  startDate?: string;
  endDate?: string;
  assignedDate: string;
  assignedBy: string;
}

/**
 * Floor Map Data Types
 */
export interface FloorMapData {
  id: string;
  building_id: string;
  floor_id: string;
  map_type: string;
  map_data: string;
  file_name: string;
  upload_date: string;
  uploaded_by: string;
  is_active: boolean;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface PdfMapData {
  id: string;
  building_id: string;
  floor_id: string;
  pdf_url: string;
  file_name: string;
  page_number: number;
  opacity: number;
  scale_factor: number;
  offset_x: number;
  offset_y: number;
  upload_date: string;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export interface FloorZoneData {
  id: string;
  floor_map_id: string;
  building_id: string;
  floor_id: string;
  zone_name: string;
  zone_color: string;
  svg_path?: string;
  coordinates: Array<{x: number; y: number}>;
  zone_type: string;
  is_highlighted: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkstationPinData {
  id: string;
  floor_map_id: string;
  workstation_id?: string;
  x_position: number;
  y_position: number;
  pin_color: string;
  pin_size: number;
  label?: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * PDF map data type
 */
export interface AppPdfMapData {
  id: string;
  buildingId: string;
  floorId: string;
  pdfUrl: string;
  fileName: string;
  pageNumber: number;
  opacity: number;
  scaleFactor: number;
  offsetX: number;
  offsetY: number;
  uploadDate: string;
  uploadedBy: string;
}

/**
 * Floor map data type
 */
export interface FloorMapData {
  id: string;
  buildingId: string;
  floorId: string;
  mapType: 'svg' | 'png' | 'pdf';
  mapData: string;
  fileName: string;
  uploadDate: string;
  uploadedBy: string;
  isActive: boolean;
  metadata: Record<string, any>;
}

/**
 * Floor zone data type
 */
export interface FloorZone {
  id: string;
  floorMapId: string;
  buildingId: string;
  floorId: string;
  name: string;
  color: string;
  svgPath?: string;
  coordinates: Array<{x: number; y: number}>;
  zoneType: 'department' | 'team' | 'common' | 'meeting' | 'break';
  isHighlighted: boolean;
  isActive: boolean;
}

/**
 * Workstation Pin type for floor map visualization
 */
export interface WorkstationPin {
  id: string;
  floorMapId: string;
  workstationId?: string;
  x: number;
  y: number;
  color: string;
  size: number;
  label?: string;
  isVisible: boolean;
  workstationData?: {
    code: string;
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
  };
}

/**
 * Move request type for planning employee/team relocations
 */
export interface AppMoveRequest {
  id: string;
  type: 'employee' | 'team' | 'unit' | 'department' | 'directorate';
  entityId: string;
  entityName: string;
  currentLocation?: string;
  targetWorkstationId: string;
  targetWorkstationCode: string;
  scheduledDate: string;
  reason: string;
  status: 'planned' | 'approved' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  requestedBy: string;
  requestedDate: string;
  approvedBy?: string;
  approvedDate?: string;
  notes?: string;
  affectedEmployees: string[];
}

/**
 * Jira ticket type for managing requests
 */
export interface AppJiraTicket {
  id: string;
  type: 'onboarding' | 'seat-change' | 'resignation' | 'maternity-leave';
  employeeName: string;
  employeeId: string;
  department: string;
  requestedDate: string;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  description: string;
  assignedTo?: string;
}

/**
 * Jira integration types
 */
export interface JiraTicket {
  id: string;
  ticketKey: string;
  ticketLink: string;
  email?: string;
  aprName?: string;
  ticketSummary: string;
  issueType: string;
  reporterName?: string;
  description?: string;
  token?: string;
  webhookType: string;
  status: 'new' | 'processing' | 'completed' | 'failed' | 'ignored';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  
  // Employee enrichment
  employeeId?: string;
  employeeCode?: string;
  employeeFatherName?: string;
  employeeFirstWorkingDate?: string;
  employeeJobTitle?: string;
  employeePosition?: string;
  employeeUnit?: string;
  employeeDirectorate?: string;
  employeeCompany?: string;
  employeePhone?: string;
  employeeFound: boolean;
  
  // Processing metadata
  processedBy?: string;
  processedAt?: string;
  errorMessage?: string;
  retryCount: number;
  lastRetryAt?: string;
  
  createdAt: string;
  updatedAt: string;
}

export interface JiraWebhookPayload {
  ticket_link: string;
  email?: string;
  apr_name?: string;
  ticketKeySummary: string;
  issueType: string;
  reporterName?: string;
  description?: string;
  token?: string;
  type?: string;
}

/**
 * Occupancy data for analytics
 */
export interface AppOccupancyData {
  totalWorkstations: number;
  occupiedWorkstations: number;
  vacantWorkstations: number;
  occupancyRate: number;
  buildingId: string;
  floorId: string;
  zoneId: string;
  timestamp: string;
}

/**
 * Building and organizational structure types
 */
export interface AppBuilding {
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

export interface AppFloorStructure {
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

export interface AppOrgEntity {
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

/**
 * Column mapping for data export/import
 */
export interface AppColumnMapping {
  header: string;
  key: string;
  width?: number;
  formatter?: (value: any) => string;
}

/**
 * Pre-defined column mappings for Excel export/import
 */
export const columnMapping: AppColumnMapping[] = [
  { header: 'Building', key: 'building', width: 120 },
  { header: 'Floor', key: 'floor', width: 80 },
  { header: 'Zone', key: 'zone', width: 80 },
  { header: 'Workstation Full Code', key: 'code', width: 180 },
  { header: 'Internal Room Number', key: 'roomNumber', width: 150 },
  { header: 'Room Type', key: 'roomType', width: 120 },
  { header: 'Employee/Team Code', key: 'employeeCode', width: 150 },
  { header: 'Workstation Number', key: 'workstationNumber', width: 150 },
  { header: 'Vacant/Occupied', key: 'status', width: 120 },
  { header: 'Employee/Team Name', key: 'assignedUser', width: 180 }
];

/**
 * Shift schedule type for shift-based workstations
 */
export interface AppShiftSchedule {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  days: string[];
  teamId: string;
  workstations: string[];
}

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
  
  // Statistics and Analytics
  getAssignmentStats: () => Promise<{
    totalEmployees: number;
    assignedEmployees: number;
    unassignedEmployees: number;
    totalWorkstations: number;
    occupiedWorkstations: number;
    vacantWorkstations: number;
    utilizationRate: number;
  }>;
  getZoneUtilization: (building?: string, floor?: string, zone?: string) => Promise<Array<{
    building: string;
    floor: string;
    zone: string;
    totalWorkstations: number;
    occupiedWorkstations: number;
    vacantWorkstations: number;
    utilizationRate: number;
  }>>;
  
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

// Legacy export aliases for backward compatibility (deprecated)
export type User = AppUser;
export type UserRole = AppUserRole;
export type FloorAssignment = AppFloorAssignment;