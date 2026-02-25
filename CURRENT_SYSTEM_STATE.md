# Current System State Documentation

## Last Updated
2025-10-10

## System Overview
DGSpace Workspace Management System - Production-ready application for managing employees, workstations, floor maps, and move requests with Supabase backend.

## Major Functionalities (DO NOT CHANGE)

### 1. Authentication System
- **File**: `src/contexts/AuthContext.tsx`
- **Functionality**: 
  - Supabase Auth integration with email/password
  - Role-based permissions (system-admin, receptionist, hr-business-partner, manager, employee)
  - Session management with localStorage fallback
  - Password change requirements
- **Key Functions**: `login()`, `logout()`, `hasPermission()`, `refreshUser()`

### 2. User Management
- **File**: `src/components/UserManagement.tsx`
- **Service**: `src/services/userService.ts`
- **Functionality**:
  - Create/Read/Update/Delete users
  - Role assignment via `user_role_assignments` table
  - Password management and resets
  - Employee profile sync
  - Floor assignment for receptionists
- **Key Functions**: `signUpUser()`, `getAllUsers()`, `updateUserProfile()`, `deleteUser()`

### 3. Employee Management
- **File**: `src/components/EmployeeManagement.tsx`
- **Service**: `src/services/employeeService.ts`
- **Functionality**:
  - Employee CRUD operations
  - Workstation assignment
  - Bulk import from Excel
  - Department/Directorate filtering
  - Search and filter capabilities
- **Key Tables**: `employees`, `workstations`

### 4. Buildings & Organizational Structure
- **File**: `src/components/BuildingsOrgStructure.tsx`
- **Service**: `src/services/buildingService.ts`
- **Functionality**:
  - Building management (create, edit, archive, delete with dependency checking)
  - Floor management
  - Organizational hierarchy (directorate → department → unit → team)
  - Rename history tracking
  - Soft delete with dependency validation
- **Key Tables**: `buildings`, `floors`, `org_entities`, `org_hierarchy`, `rename_history`

### 5. Workstation Management
- **File**: `src/components/Workstations.tsx`
- **Service**: `src/services/workstationService.ts`
- **Functionality**:
  - Workstation CRUD operations
  - Assign/Unassign employees to workstations
  - Bulk operations
  - Filtering by building/floor
  - Status management
- **Key Functions**: `assignWorkstation()`, `unassignWorkstation()`, `bulkAssign()`

### 6. Floor Maps
- **File**: `src/components/FloorMap.tsx`, `src/components/FloorMapViewer.tsx`
- **Service**: `src/services/floorMapService.ts`
- **Functionality**:
  - Interactive SVG floor map display
  - Upload floor map images/PDFs
  - Pan and zoom capabilities
  - Employee location tracking
  - Workstation visualization
- **Key Tables**: `floor_maps`, `floor_map_items`

### 7. Move Planning
- **File**: `src/components/MovePlanning.tsx`
- **Service**: `src/services/movePlanningService.ts`
- **Functionality**:
  - Create move requests
  - Approval workflow
  - Status tracking (pending, approved, rejected, completed)
  - Integration with Jira
- **Key Tables**: `move_requests`

### 8. Jira Integration
- **File**: `src/components/JiraQueue.tsx`, `src/components/JiraConfiguration.tsx`
- **Service**: `src/services/jiraService.ts`
- **Functionality**:
  - Two-way sync with Jira
  - Ticket creation and status updates
  - Webhook handling
  - Configuration management
- **Key Tables**: `jira_tickets`, `jira_config`
- **Edge Functions**: `supabase/functions/jira-webhook/`

### 9. Audit Logging
- **File**: `src/components/AuditLog.tsx`
- **Service**: `src/services/auditService.ts`
- **Functionality**:
  - Comprehensive activity logging
  - Undo capability for certain operations
  - User action tracking
  - Filter by date, user, action type
- **Key Tables**: `audit_logs`, `undoable_audit_entries`

### 10. Public Search
- **File**: `src/components/PublicSearch.tsx`
- **Functionality**:
  - Unauthenticated employee lookup
  - QR code generation for employee profiles
  - Floor map viewing
  - Location finding
- **RLS**: Public read access enabled for specific tables

### 11. Reports & Dashboard
- **Files**: `src/components/Reports.tsx`, `src/components/Dashboard.tsx`, `src/components/OccupancyDashboard.tsx`
- **Functionality**:
  - Occupancy statistics
  - Move request analytics
  - Department distribution charts
  - Export to Excel/PDF
  - Real-time metrics

## Database Architecture

### Core Tables
1. **auth.users** - Supabase Auth (DO NOT MODIFY)
2. **user_profiles** - Extended user info
3. **employees** - Employee records
4. **user_role_assignments** - User-to-role mapping
5. **roles** - Available system roles
6. **workstations** - Desk/workspace records
7. **buildings** - Physical locations
8. **floors** - Building floors
9. **org_entities** - Organizational hierarchy
10. **move_requests** - Move planning
11. **audit_logs** - Activity tracking
12. **jira_tickets** - Jira integration

### Critical Triggers
1. **on_auth_user_created** - Creates user profiles automatically
2. **on_auth_user_created_auto_confirm** - Auto-confirms users
3. Various audit log triggers

### Row Level Security (RLS)
- All tables have RLS enabled
- Policies based on user roles and permissions
- Public access for search functionality
- Trigger access via SECURITY DEFINER functions

## Critical Business Logic (DO NOT CHANGE)

### User Creation Flow
1. Frontend calls `userService.signUpUser()`
2. Supabase Auth creates user in `auth.users`
3. Trigger `handle_new_user()` fires
4. Creates records in: `user_profiles`, `employees`, `user_role_assignments`
5. User is immediately available in system

### Workstation Assignment
1. Check if employee already has workstation
2. Validate workstation availability
3. Update `workstations.assigned_to`
4. Update `employees.workstation_number`
5. Log action to audit_logs

### Role-Based Permissions
- Checked via `hasPermission()` in AuthContext
- Mapped in `ROLE_PERMISSIONS` constant
- Enforced at UI and database level (RLS)

### Data Validation
- Email format validation
- Password strength requirements (12+ chars, uppercase, lowercase, number, special)
- Employee code uniqueness
- Workstation number uniqueness

## State Management

### Context Providers
1. **AuthContext** - User authentication state
2. **DataContext** - Application-wide data with real-time subscriptions
3. **ThemeContext** - Dark/light mode

### Local State
- Component-level state with useState
- Form state management
- Modal visibility states

### Caching
- `src/utils/cacheManager.ts` - TTL-based caching
- Real-time subscriptions for data freshness

## Environment Variables

**CRITICAL - DO NOT CHANGE**:
```
VITE_SUPABASE_URL=https://fbxpnvaughtzrdnhybdy.supabase.co
VITE_SUPABASE_ANON_KEY=[correct key]
VITE_SUPABASE_SERVICE_ROLE_KEY=[correct key]
```

Protected by:
- `scripts/validate-env.mjs` - Auto-validation
- `restore-env.sh` - Emergency restore
- Pre-build/pre-dev hooks

## Critical Files (DO NOT MODIFY LOGIC)

### Core Services
- `src/lib/supabase.ts` - Supabase client initialization
- `src/lib/auth.ts` - Authentication utilities
- `src/services/*.ts` - All service files contain critical business logic

### Core Components
- `src/contexts/AuthContext.tsx` - Authentication system
- `src/contexts/DataContext.tsx` - Data management
- All components in `src/components/*.tsx`

### Database Migrations
- `supabase/migrations/*.sql` - ALL applied migrations
- DO NOT modify or delete existing migrations
- Only ADD new migrations if needed

## Testing
- Unit tests in `src/test/`
- Component tests with @testing-library/react
- Reducer tests for state management

## Build & Deployment
- Vite for bundling
- Automatic .env validation before build
- Production build: `npm run build`
- Outputs to `/dist`

## Key Features Working
✅ User authentication and authorization
✅ Employee CRUD operations  
✅ Workstation management
✅ Floor map visualization
✅ Move request workflow
✅ Jira integration
✅ Audit logging
✅ Public search
✅ Reports and analytics
✅ Building/org structure management

## Recent Fixes Applied
1. Fixed .env file protection system
2. Fixed user creation trigger (bulletproof error handling)
3. Fixed org_hierarchy table (added is_active column)
4. Fixed buildingService to query org_entities directly
5. All RLS policies verified and working

---
**Status**: Production-ready
**Last Verified**: 2025-10-10
**All Systems**: ✅ Operational
