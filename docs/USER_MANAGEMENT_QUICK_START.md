# User Management System - Quick Start Guide

## Overview

This quick start guide provides common operations for managing users, roles, and floor assignments in the RBAC system.

## Common Operations

### 1. Assign Floor to Receptionist (Temporary)

**Use Case**: Assign a receptionist to cover Floor 1 from October to December 2025.

```sql
SELECT assign_floor_to_receptionist(
  p_user_id := '12345678-1234-1234-1234-123456789012',
  p_floor_id := 'f1',
  p_building_id := 'building-1',
  p_assignment_type := 'temporary',
  p_start_date := '2025-10-01',
  p_end_date := '2025-12-31',
  p_assigned_by := 'admin-user-uuid',
  p_reason := 'Coverage for Q4 2025'
);
```

### 2. Assign Floor to Receptionist (Permanent)

**Use Case**: Permanently assign a receptionist to Floor M1.

```sql
SELECT assign_floor_to_receptionist(
  p_user_id := '12345678-1234-1234-1234-123456789012',
  p_floor_id := 'fm1',
  p_building_id := 'building-1',
  p_assignment_type := 'permanent',
  p_start_date := CURRENT_DATE,
  p_end_date := NULL,
  p_assigned_by := 'admin-user-uuid',
  p_reason := 'Permanent assignment to Main Floor'
);
```

### 3. View User's Floor Assignments

**Use Case**: See all active floor assignments for a user.

```sql
SELECT * FROM get_user_floor_assignments('user-uuid');
```

**Returns**:
```
floor_id | floor_name | building_id | building_name  | assignment_type | start_date | end_date
---------|------------|-------------|----------------|-----------------|------------|----------
f1       | Floor 1    | building-1  | Main Building  | temporary       | 2025-10-01 | 2025-12-31
fm1      | Floor M1   | building-1  | Main Building  | permanent       | 2025-10-08 | NULL
```

### 4. Check if User Can Edit Floor

**Use Case**: Verify a receptionist has edit access to a specific floor.

```sql
SELECT user_can_edit_floor('receptionist-uuid', 'f1') as can_edit;
```

**Returns**: `true` or `false`

### 5. Remove Floor Assignment

**Use Case**: Remove a floor assignment from a receptionist.

```sql
-- First, get the assignment ID
SELECT id, floor_id, building_id, assignment_type
FROM receptionist_floor_assignments
WHERE user_id = 'receptionist-uuid' AND is_active = true;

-- Then unassign
SELECT unassign_floor_from_receptionist(
  p_assignment_id := 'assignment-uuid',
  p_unassigned_by := 'admin-uuid'
);
```

### 6. View User's Complete Permissions

**Use Case**: See all permissions, roles, and assignments for a user.

```sql
SELECT * FROM user_permissions_summary WHERE user_id = 'user-uuid';
```

**Returns**:
- User email, name, surname
- Assigned roles (array)
- All permissions (array)
- Floor assignments (JSON)
- Permission overrides (JSON)

### 7. Get All Workstations User Can Edit

**Use Case**: List workstations a receptionist can manage.

```sql
SELECT * FROM get_editable_workstations('receptionist-uuid');
```

**Returns**: Only workstations on floors the receptionist is assigned to.

### 8. Assign Role to User

**Use Case**: Assign the HR Business Partner role to a user.

```sql
-- Get the role ID
SELECT id FROM roles WHERE role_name = 'hr-business-partner';

-- Create role assignment
INSERT INTO user_role_assignments (user_id, role_id, assigned_by, is_active)
VALUES (
  'user-uuid',
  'hr-bp-role-uuid',
  'admin-uuid',
  true
);
```

### 9. Grant Temporary Permission Override

**Use Case**: Give a user temporary edit access to a specific floor for 30 days.

```sql
INSERT INTO role_permission_overrides (
  user_id,
  permission_key,
  is_granted,
  scope_type,
  scope_value,
  expires_at,
  granted_by,
  reason
) VALUES (
  'user-uuid',
  'edit-assigned-floor',
  true,
  'floor',
  'f1',
  CURRENT_DATE + INTERVAL '30 days',
  'admin-uuid',
  'Temporary access for special project'
);
```

### 10. View All Active Receptionist Floor Assignments

**Use Case**: Admin view of all current floor assignments.

```sql
SELECT
  u.email as receptionist_email,
  up.name || ' ' || up.surname as receptionist_name,
  f.display_name as floor,
  b.display_name as building,
  rfa.assignment_type,
  rfa.start_date,
  rfa.end_date,
  CASE
    WHEN rfa.end_date IS NULL THEN 'Active (Permanent)'
    WHEN rfa.end_date >= CURRENT_DATE THEN 'Active (Expires: ' || rfa.end_date::text || ')'
    ELSE 'Expired'
  END as status
FROM receptionist_floor_assignments rfa
JOIN auth.users u ON u.id = rfa.user_id
JOIN user_profiles up ON up.id = rfa.user_id
JOIN floors f ON f.id = rfa.floor_id
JOIN buildings b ON b.id = rfa.building_id
WHERE rfa.is_active = true
ORDER BY b.display_name, f.display_name, up.surname;
```

## Role Permission Matrix

| Permission | System Admin | HR Business Partner | Receptionist |
|------------|--------------|---------------------|--------------|
| View Dashboard | ✅ | ✅ | ✅ |
| View All Floors | ✅ | ✅ | ✅ |
| View Floor Maps | ✅ | ✅ (view-only) | ✅ |
| View Workstations | ✅ | ✅ (view-only) | ✅ |
| View Employees | ✅ | ✅ | ✅ |
| View Reports | ✅ | ✅ | ✅ |
| View Jira Queue | ✅ | ❌ | ✅ |
| Edit All Floors | ✅ | ❌ | ❌ |
| Edit Assigned Floor | ✅ | ❌ | ✅ |
| Manage Workstations (All) | ✅ | ❌ | ❌ |
| Manage Workstations (Assigned) | ✅ | ❌ | ✅ |
| Add Employee | ✅ | ✅ | ✅ |
| Edit Employee Info | ✅ | ✅ (full edit) | ❌ |
| Manage Employees | ✅ | ✅ (full edit) | ❌ |
| Manage Moves | ✅ | ✅ (full edit) | ❌ |
| Edit Move Planning | ✅ | ✅ (full edit) | ❌ |
| Manage Buildings | ✅ | ✅ (full edit) | ❌ |
| Manage Org Structure | ✅ | ✅ (full edit) | ❌ |
| Edit Org Structure | ✅ | ✅ (full edit) | ❌ |
| Export Data | ✅ | ✅ | ❌ |
| Manage Users | ✅ | ❌ | ❌ |
| Manage Roles | ✅ | ❌ | ❌ |
| View Audit Logs | ✅ | ❌ | ❌ |
| Manage Floor Assignments | ✅ | ❌ | ❌ |

**Key Points:**
- **System Admin**: Full unrestricted access to everything
- **HR Business Partner**: Full edit for employees, moves, org structure; view-only for workstations/floor maps; NO Jira access
- **Receptionist**: Full visibility of all pages; edit permissions limited to assigned floors only

## Frontend Usage Examples

### React/TypeScript Examples

#### Check User Permission

```typescript
import { supabase } from '@/lib/supabase';

async function checkPermission(userId: string, permission: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('user_has_permission', {
    p_user_id: userId,
    p_permission: permission
  });

  if (error) {
    console.error('Error checking permission:', error);
    return false;
  }

  return data;
}

// Usage
const canManageEmployees = await checkPermission(userId, 'manage-employees');
```

#### Check Floor Edit Access

```typescript
async function canEditFloor(userId: string, floorId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('user_can_edit_floor', {
    p_user_id: userId,
    p_floor_id: floorId
  });

  if (error) {
    console.error('Error checking floor access:', error);
    return false;
  }

  return data;
}

// Usage
const canEdit = await canEditFloor(userId, 'f1');
if (canEdit) {
  // Show edit controls
}
```

#### Get User's Floor Assignments

```typescript
interface FloorAssignment {
  floor_id: string;
  floor_name: string;
  building_id: string;
  building_name: string;
  assignment_type: 'temporary' | 'permanent';
  start_date: string;
  end_date: string | null;
}

async function getUserFloorAssignments(userId: string): Promise<FloorAssignment[]> {
  const { data, error } = await supabase.rpc('get_user_floor_assignments', {
    p_user_id: userId
  });

  if (error) {
    console.error('Error getting floor assignments:', error);
    return [];
  }

  return data;
}

// Usage
const assignments = await getUserFloorAssignments(userId);
console.log('User can edit floors:', assignments.map(a => a.floor_name));
```

#### Assign Floor to Receptionist

```typescript
interface AssignFloorParams {
  userId: string;
  floorId: string;
  buildingId: string;
  assignmentType: 'temporary' | 'permanent';
  startDate: string;
  endDate?: string;
  assignedBy: string;
  reason?: string;
}

async function assignFloorToReceptionist(params: AssignFloorParams) {
  const { data, error } = await supabase.rpc('assign_floor_to_receptionist', {
    p_user_id: params.userId,
    p_floor_id: params.floorId,
    p_building_id: params.buildingId,
    p_assignment_type: params.assignmentType,
    p_start_date: params.startDate,
    p_end_date: params.endDate || null,
    p_assigned_by: params.assignedBy,
    p_reason: params.reason || null
  });

  if (error) {
    console.error('Error assigning floor:', error);
    return { success: false, error: error.message };
  }

  return data;
}

// Usage - Temporary assignment
const result = await assignFloorToReceptionist({
  userId: 'receptionist-uuid',
  floorId: 'f1',
  buildingId: 'building-1',
  assignmentType: 'temporary',
  startDate: '2025-10-01',
  endDate: '2025-12-31',
  assignedBy: currentUserId,
  reason: 'Q4 coverage'
});

// Usage - Permanent assignment
const result2 = await assignFloorToReceptionist({
  userId: 'receptionist-uuid',
  floorId: 'fm1',
  buildingId: 'building-1',
  assignmentType: 'permanent',
  startDate: new Date().toISOString().split('T')[0],
  assignedBy: currentUserId,
  reason: 'Permanent floor assignment'
});
```

#### Get Editable Workstations

```typescript
async function getEditableWorkstations(userId: string) {
  const { data, error } = await supabase.rpc('get_editable_workstations', {
    p_user_id: userId
  });

  if (error) {
    console.error('Error getting editable workstations:', error);
    return [];
  }

  return data;
}

// Usage - Filter workstation list based on permissions
const editableWorkstations = await getEditableWorkstations(userId);
const workstationIds = editableWorkstations.map(w => w.id);

// Only show edit controls for editable workstations
const showEditButton = (workstationId: string) => {
  return workstationIds.includes(workstationId);
};
```

#### Get User Permissions Summary

```typescript
interface UserPermissionsSummary {
  user_id: string;
  email: string;
  name: string;
  surname: string;
  profile_role: string;
  assigned_roles: string[];
  all_permissions: string[];
  floor_assignments: Array<{
    floor_id: string;
    floor_name: string;
    building_id: string;
    building_name: string;
    assignment_type: string;
    start_date: string;
    end_date: string | null;
  }>;
  permission_overrides: Array<{
    permission_key: string;
    is_granted: boolean;
    scope_type: string;
    scope_value: string;
  }>;
}

async function getUserPermissionsSummary(userId: string): Promise<UserPermissionsSummary | null> {
  const { data, error } = await supabase
    .from('user_permissions_summary')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error) {
    console.error('Error getting permissions summary:', error);
    return null;
  }

  return data;
}

// Usage
const summary = await getUserPermissionsSummary(userId);
console.log('Roles:', summary.assigned_roles);
console.log('Permissions:', summary.all_permissions);
console.log('Floor Assignments:', summary.floor_assignments);
```

## Validation Rules

### Floor Assignment Validation

When creating floor assignments in the UI:

```typescript
function validateFloorAssignment(
  assignmentType: 'temporary' | 'permanent',
  startDate: Date,
  endDate: Date | null
): { valid: boolean; error?: string } {

  // Temporary assignments must have end date
  if (assignmentType === 'temporary' && !endDate) {
    return {
      valid: false,
      error: 'Temporary assignments require an end date'
    };
  }

  // Permanent assignments cannot have end date
  if (assignmentType === 'permanent' && endDate) {
    return {
      valid: false,
      error: 'Permanent assignments cannot have an end date'
    };
  }

  // End date must be after start date
  if (endDate && endDate <= startDate) {
    return {
      valid: false,
      error: 'End date must be after start date'
    };
  }

  return { valid: true };
}
```

## Troubleshooting Quick Reference

| Issue | Quick Check | Solution |
|-------|-------------|----------|
| Receptionist can't edit workstation | Check floor assignment | Run `get_user_floor_assignments()` |
| Permission denied | Check user role | Run `get_user_roles()` |
| Floor assignment not working | Check date range | Verify `start_date <= today <= end_date` |
| Can't see workstations | Check RLS policies | Run `get_editable_workstations()` |
| Override not applying | Check expiration | Verify `expires_at > now()` |

## Important Notes

1. **Temporary assignments auto-expire**: Assignments with `end_date` in the past are automatically deactivated
2. **One active assignment per user/floor**: Users cannot have multiple active assignments to the same floor
3. **Permission overrides take precedence**: If a user has a permission override, it supersedes role permissions
4. **Floor assignment required for receptionist edits**: Receptionists must have an active floor assignment to edit workstations on that floor
5. **Audit logs capture all changes**: All floor assignments, role changes, and permission overrides are logged

## Need More Help?

Refer to the comprehensive [USER_MANAGEMENT_RBAC_GUIDE.md](./USER_MANAGEMENT_RBAC_GUIDE.md) for:
- Detailed architecture explanation
- Complete database schema
- All available functions and their parameters
- Security considerations
- Advanced troubleshooting

