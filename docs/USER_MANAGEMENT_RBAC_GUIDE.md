# User Management & RBAC System Guide

## Overview

This guide describes the comprehensive Role-Based Access Control (RBAC) system implemented for the application. The system provides granular permission management with support for role-based access, floor assignments for receptionists, and fine-grained permission overrides.

## Database Migrations

The following migrations were created:

1. **20251008100000_comprehensive_user_management_system.sql** - Core user management tables and functions
2. **20251008100100_enhance_workstation_floor_policies.sql** - Enhanced RLS policies for role-based access

## System Roles

### 1. System Administrator

**Full system access with all permissions**

Permissions:
- All dashboard and data viewing permissions
- Full employee management (add, edit, delete)
- Full workstation management on all floors
- Floor map viewing and editing
- Report generation and data export
- Jira queue management
- Move request planning and execution
- System configuration and settings
- Building and organizational structure management
- User and role management
- Permission management
- Audit log viewing
- Floor assignment management

**Access Level**: Complete unrestricted access to all modules and data

### 2. HR Business Partner

**HR operations and employee management specialist**

Permissions:
- View dashboard and all reports
- **Full edit access** to employee information
- **Full edit access** to move planning
- **Full edit access** to organizational structure
- **View-only access** to floor maps
- **View-only access** to workstations
- Data export capabilities
- Building and org structure management
- No Jira queue access required

**Access Level**: Full editing rights for employee data, move planning, and org structure; view-only for workstations and floor maps

### 3. Receptionist

**Front desk operations with floor-specific editing**

Permissions:
- View dashboard
- View all floors and buildings
- **Edit access limited to assigned floors only**
- Add employees
- View employee information
- Manage workstations on assigned floors
- View floor maps
- View Jira queue
- View reports

**Access Level**: Full visibility across all pages; editing restricted to assigned floors

**Floor Assignment Requirements**:
- Must have at least one floor assignment
- Supports two assignment modes:
  - **Temporary**: Requires start_date and end_date
  - **Permanent**: No end date, linked to building structure

## Database Schema

### Core Tables

#### `receptionist_floor_assignments`

Tracks floor assignments for receptionists with temporal support.

```sql
CREATE TABLE receptionist_floor_assignments (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id),
  floor_id text REFERENCES floors(id),
  building_id text REFERENCES buildings(id),
  assignment_type text, -- 'temporary' or 'permanent'
  start_date date NOT NULL,
  end_date date, -- Required for temporary, NULL for permanent
  assigned_by uuid,
  assigned_by_name text,
  assignment_reason text,
  notes text,
  is_active boolean DEFAULT true,
  created_at timestamptz,
  updated_at timestamptz
);
```

**Constraints**:
- `assignment_type` must be 'temporary' or 'permanent'
- Temporary assignments must have `end_date`
- Permanent assignments must not have `end_date`
- `end_date` must be >= `start_date`
- Unique active assignment per user/floor combination

#### `role_permission_overrides`

Allows user-specific permission overrides with scope support.

```sql
CREATE TABLE role_permission_overrides (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id),
  permission_key text NOT NULL,
  is_granted boolean DEFAULT true,
  scope_type text, -- 'global', 'building', 'floor', 'department', 'team'
  scope_value text,
  granted_by uuid,
  granted_by_name text,
  reason text,
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz,
  updated_at timestamptz
);
```

#### `user_activity_log`

Comprehensive user activity tracking.

```sql
CREATE TABLE user_activity_log (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id),
  user_email text NOT NULL,
  activity_type text, -- login, logout, password_change, etc.
  activity_details jsonb,
  ip_address text,
  user_agent text,
  session_id text,
  success boolean DEFAULT true,
  error_message text,
  created_at timestamptz
);
```

## Key Functions

### Floor Assignment Management

#### `assign_floor_to_receptionist()`

Assigns a floor to a receptionist with temporal support.

```sql
SELECT assign_floor_to_receptionist(
  p_user_id := 'uuid',
  p_floor_id := 'floor-1',
  p_building_id := 'building-1',
  p_assignment_type := 'temporary', -- or 'permanent'
  p_start_date := '2025-10-08',
  p_end_date := '2025-12-31', -- NULL for permanent
  p_assigned_by := 'admin-uuid',
  p_reason := 'Coverage for Floor 1 during Q4'
);
```

**Returns**: JSON with success status and details

#### `unassign_floor_from_receptionist()`

Removes a floor assignment.

```sql
SELECT unassign_floor_from_receptionist(
  p_assignment_id := 'assignment-uuid',
  p_unassigned_by := 'admin-uuid'
);
```

#### `get_user_floor_assignments()`

Retrieves active floor assignments for a user.

```sql
SELECT * FROM get_user_floor_assignments('user-uuid');
```

**Returns**: Table with floor details, assignment type, and dates

### Permission Checking

#### `user_can_edit_floor()`

Checks if a user can edit a specific floor.

```sql
SELECT user_can_edit_floor('user-uuid', 'floor-1');
```

**Returns**: boolean

**Logic**:
- System admins can edit all floors
- Receptionists can edit only assigned floors
- Checks active assignments with valid date ranges

#### `user_has_effective_permission()`

Checks user's effective permission including overrides.

```sql
SELECT user_has_effective_permission(
  p_user_id := 'user-uuid',
  p_permission := 'edit-assigned-floor',
  p_scope_type := 'floor',
  p_scope_value := 'floor-1'
);
```

**Returns**: boolean (considers both role permissions and overrides)

#### `get_editable_workstations()`

Returns workstations a user can edit based on permissions and floor assignments.

```sql
SELECT * FROM get_editable_workstations('user-uuid');
```

**Returns**: Table of workstations the user has edit access to

### User Information

#### `get_user_roles()`

Retrieves all active roles for a user.

```sql
SELECT * FROM get_user_roles('user-uuid');
```

**Returns**: Table with role names, display names, and permissions

## Row Level Security (RLS) Policies

### Workstations

- **SELECT**: All authenticated users can view
- **INSERT**: Users with `manage-workstations` or `edit-all-floors`
- **UPDATE**:
  - System admins (full access)
  - Receptionists (assigned floors only)
- **DELETE**: Users with `manage-workstations` or `edit-all-floors`

### Employees

- **SELECT**: All authenticated users can view
- **INSERT**: Users with `add-employee` or `manage-employees`
- **UPDATE**: Users with `manage-employees` or `edit-employee-info` (HR BP)
- **DELETE**: Users with `manage-employees`

### Floor Assignments

- **SELECT**: Users can view own assignments or those with `manage-floor-assignments`
- **ALL**: Users with `manage-floor-assignments` permission

### Buildings, Floors, Zones

- **SELECT**: All authenticated users can view
- **ALL**: Users with `manage-buildings` or `edit-org-structure`

### Move Requests

- **SELECT**: All authenticated users can view
- **INSERT/UPDATE**: Users with `manage-moves` or `edit-move-planning`
- **DELETE**: Users with `manage-moves`

## Usage Examples

### Assigning a Receptionist to a Floor (Temporary)

```sql
-- Assign receptionist to Floor 1 for Q4 2025
SELECT assign_floor_to_receptionist(
  p_user_id := 'receptionist-uuid',
  p_floor_id := 'f1',
  p_building_id := 'building-1',
  p_assignment_type := 'temporary',
  p_start_date := '2025-10-01',
  p_end_date := '2025-12-31',
  p_assigned_by := 'admin-uuid',
  p_reason := 'Temporary coverage during staff leave'
);
```

### Assigning a Receptionist to a Floor (Permanent)

```sql
-- Assign receptionist permanently to Floor M1
SELECT assign_floor_to_receptionist(
  p_user_id := 'receptionist-uuid',
  p_floor_id := 'fm1',
  p_building_id := 'building-1',
  p_assignment_type := 'permanent',
  p_start_date := CURRENT_DATE,
  p_end_date := NULL, -- NULL for permanent
  p_assigned_by := 'admin-uuid',
  p_reason := 'Permanent floor assignment'
);
```

### Checking Receptionist Permissions

```sql
-- Check if receptionist can edit Floor 1
SELECT user_can_edit_floor('receptionist-uuid', 'f1');

-- Get all floors assigned to receptionist
SELECT * FROM get_user_floor_assignments('receptionist-uuid');

-- Get all workstations receptionist can edit
SELECT * FROM get_editable_workstations('receptionist-uuid');
```

### Viewing User Permissions Summary

```sql
-- Get comprehensive permission summary for a user
SELECT * FROM user_permissions_summary WHERE user_id = 'user-uuid';
```

**Returns**:
- User basic information
- Assigned roles
- All permissions
- Floor assignments (JSON array)
- Permission overrides (JSON array)

### Granting Permission Override

```sql
-- Grant temporary edit permission for specific floor
INSERT INTO role_permission_overrides (
  user_id, permission_key, is_granted, scope_type, scope_value,
  expires_at, granted_by, reason
) VALUES (
  'user-uuid',
  'edit-assigned-floor',
  true,
  'floor',
  'f1',
  '2025-12-31 23:59:59',
  'admin-uuid',
  'Temporary access for project work'
);
```

## Audit Logging

All user management operations are logged to the `audit_logs` table with entity type:

- `'receptionist-assignment'` - Floor assignments/unassignments
- `'role-assignment'` - Role changes
- `'permission-override'` - Permission overrides
- `'user-activity'` - User login/logout activities

**Example audit log entry**:

```json
{
  "entity_type": "receptionist-assignment",
  "action": "assign",
  "entity_id": "user-uuid",
  "entity_name": "Floor 1 - Main Building",
  "changes": {
    "user_id": "user-uuid",
    "floor_id": "f1",
    "floor_name": "Floor 1",
    "building_id": "building-1",
    "building_name": "Main Building",
    "assignment_type": "temporary",
    "start_date": "2025-10-01",
    "end_date": "2025-12-31"
  }
}
```

## Automatic Cleanup

The system includes automatic cleanup of expired assignments and overrides:

- Expired temporary floor assignments are automatically deactivated when `end_date` passes
- Expired permission overrides are deactivated when `expires_at` passes
- Cleanup runs on database trigger events

## Frontend Integration

### Checking User Permissions

```typescript
// Check if user has permission
const hasPermission = await supabase.rpc('user_has_permission', {
  p_user_id: userId,
  p_permission: 'edit-assigned-floor'
});

// Check if user can edit specific floor
const canEditFloor = await supabase.rpc('user_can_edit_floor', {
  p_user_id: userId,
  p_floor_id: 'f1'
});
```

### Getting User Floor Assignments

```typescript
const { data: assignments } = await supabase.rpc('get_user_floor_assignments', {
  p_user_id: userId
});

// assignments will contain floor details with assignment info
```

### Getting Editable Workstations

```typescript
const { data: workstations } = await supabase.rpc('get_editable_workstations', {
  p_user_id: userId
});

// Only returns workstations the user can edit
```

## Security Considerations

1. **Defense in Depth**: RLS policies enforce access control at database level
2. **Temporal Security**: Automatic expiration of temporary assignments and overrides
3. **Audit Trail**: All permission changes and assignments are logged
4. **Principle of Least Privilege**: Users only get permissions they need
5. **Scope-Based Overrides**: Permission overrides can be limited to specific scope
6. **Function Security**: All functions use `SECURITY DEFINER` with `SET search_path`

## Migration Safety

All migrations are idempotent and safe to re-run:
- Uses `IF NOT EXISTS` for table creation
- Uses `DROP POLICY IF EXISTS` before policy creation
- Checks table existence before policy operations
- Preserves existing data
- Maintains backward compatibility with existing RBAC system

## Monitoring and Maintenance

### Check Active Floor Assignments

```sql
SELECT
  u.email,
  f.display_name as floor,
  b.display_name as building,
  rfa.assignment_type,
  rfa.start_date,
  rfa.end_date,
  rfa.is_active
FROM receptionist_floor_assignments rfa
JOIN auth.users u ON u.id = rfa.user_id
JOIN floors f ON f.id = rfa.floor_id
JOIN buildings b ON b.id = rfa.building_id
WHERE rfa.is_active = true
ORDER BY u.email, f.display_name;
```

### Check Expired Assignments

```sql
SELECT *
FROM receptionist_floor_assignments
WHERE is_active = true
  AND end_date IS NOT NULL
  AND end_date < CURRENT_DATE;
```

### Review Permission Overrides

```sql
SELECT
  u.email,
  rpo.permission_key,
  rpo.is_granted,
  rpo.scope_type,
  rpo.scope_value,
  rpo.expires_at,
  rpo.reason
FROM role_permission_overrides rpo
JOIN auth.users u ON u.id = rpo.user_id
WHERE rpo.is_active = true
ORDER BY u.email, rpo.permission_key;
```

## Troubleshooting

### Issue: Receptionist cannot edit workstations on assigned floor

**Check**:
1. Verify floor assignment is active: `SELECT * FROM get_user_floor_assignments('user-uuid')`
2. Check date range: `start_date <= CURRENT_DATE AND (end_date IS NULL OR end_date >= CURRENT_DATE)`
3. Verify user has `edit-assigned-floor` permission
4. Check RLS policies are enabled on workstations table

### Issue: Permission override not working

**Check**:
1. Verify override is active and not expired
2. Check scope_type and scope_value match the resource
3. Ensure `is_granted = true` in override record
4. Use `user_has_effective_permission()` to debug

### Issue: User cannot see expected workstations

**Check**:
1. Verify RLS policies using: `SELECT * FROM get_editable_workstations('user-uuid')`
2. Check user's role assignments
3. Verify floor assignments are active
4. Check if workstations are marked as `is_active = true`

## Best Practices

1. **Always use functions** for floor assignment operations instead of direct table updates
2. **Set assignment_reason** when creating assignments for audit purposes
3. **Use temporary assignments** for short-term coverage situations
4. **Regular cleanup**: Monitor and remove inactive assignments periodically
5. **Document overrides**: Always provide a reason when creating permission overrides
6. **Test permissions**: Use the helper functions to verify access before allowing operations
7. **Monitor audit logs**: Regularly review assignment and permission changes

## Summary

This comprehensive RBAC system provides:

- ✅ Three clearly defined roles with specific access levels
- ✅ Floor-based access control for receptionists
- ✅ Temporal assignment support (temporary and permanent)
- ✅ HR Business Partner full edit access to employee data, moves, and org structure
- ✅ Fine-grained permission overrides with scope support
- ✅ Comprehensive audit logging
- ✅ Database-level security with RLS
- ✅ Helper functions for permission checking
- ✅ Automatic cleanup of expired assignments
- ✅ Full backward compatibility with existing system
