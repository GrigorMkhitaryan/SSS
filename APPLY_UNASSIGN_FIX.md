# Complete Fix for Workstation Unassignment Issue

## Problem Summary
The workstation unassignment function was reporting success but not actually updating the database due to several schema mismatches:

1. ❌ Using wrong column name for employee lookup (`code` instead of `employee_code`)
2. ❌ Using wrong audit log schema (`table_name` instead of `entity_type`)
3. ❌ Using plural entity type (`workstations` instead of `workstation`)
4. ❌ Possible browser cache preventing UI updates

## Solution

### Step 1: Apply Database Function Fix

**Run this SQL in your Supabase SQL Editor:**

```sql
-- Copy the entire content from FIX_UNASSIGN_FUNCTION.sql
-- Located at: /tmp/cc-agent/53244272/project/FIX_UNASSIGN_FUNCTION.sql
```

Or run it directly:

```sql
-- Drop all existing versions of unassign_workstation
DROP FUNCTION IF EXISTS public.unassign_workstation(uuid);
DROP FUNCTION IF EXISTS public.unassign_workstation(uuid, text);
DROP FUNCTION IF EXISTS unassign_workstation(uuid);
DROP FUNCTION IF EXISTS unassign_workstation(uuid, text);

-- Create unified version with optional parameter
CREATE OR REPLACE FUNCTION public.unassign_workstation(
    p_workstation_id uuid,
    p_unassigned_by text DEFAULT null
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws_code text;
  v_ws_status text;
  v_employee_code text;
  v_emp employees%ROWTYPE;
BEGIN
  -- Lock the workstation row and get its data
  SELECT code, status, employee_code
  INTO v_ws_code, v_ws_status, v_employee_code
  FROM workstations
  WHERE id = p_workstation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Workstation not found'
    );
  END IF;

  -- Check if workstation is currently assigned
  IF v_employee_code IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Workstation is not currently assigned'
    );
  END IF;

  -- Get employee info before unassigning
  SELECT * INTO v_emp
  FROM employees
  WHERE employee_code = v_employee_code;

  -- Unassign the workstation (clear all assignment fields)
  UPDATE workstations
  SET
    employee_code = NULL,
    assigned_user = NULL,
    assigned_team = NULL,
    status = 'vacant',
    updated_at = now()
  WHERE id = p_workstation_id;

  -- Log the unassignment in audit_logs
  INSERT INTO audit_logs (
    user_id,
    user_name,
    action,
    entity_type,
    entity_id,
    entity_name,
    changes
  ) VALUES (
    gen_random_uuid(),
    COALESCE(p_unassigned_by, 'system'),
    'unassign',
    'workstation',
    p_workstation_id::text,
    v_ws_code,
    jsonb_build_object(
      'workstation_id', p_workstation_id,
      'workstation_code', v_ws_code,
      'previous_employee_code', v_employee_code,
      'previous_employee_name', CASE WHEN v_emp.employee_code IS NOT NULL THEN v_emp.name || ' ' || v_emp.surname ELSE NULL END,
      'unassigned_by', COALESCE(p_unassigned_by, 'system')
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'workstation_id', p_workstation_id,
    'workstation_code', v_ws_code,
    'previous_employee', CASE WHEN v_emp.employee_code IS NOT NULL
      THEN jsonb_build_object(
        'id', v_emp.id,
        'name', v_emp.name || ' ' || v_emp.surname,
        'employee_code', v_emp.employee_code
      )
      ELSE null
    END
  );
END$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.unassign_workstation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unassign_workstation(uuid, text) TO anon;
```

### Step 2: Clear Browser Cache

Open your browser's Developer Console (F12) and run:

```javascript
// Clear localStorage
localStorage.clear();

// Clear sessionStorage
sessionStorage.clear();

// Hard reload the page
location.reload(true);
```

Or use the new cache manager utility in your code:

```typescript
import { clearAllCacheAndReload } from './utils/cacheManager';

// Call this to clear all cache and reload
clearAllCacheAndReload();
```

### Step 3: Verify the Fix

1. **Check the function exists:**
   ```sql
   SELECT proname, prosrc
   FROM pg_proc
   WHERE proname = 'unassign_workstation';
   ```

2. **Test unassignment:**
   - Navigate to the workstation management page
   - Find a workstation with an assigned employee
   - Click the unassign button
   - Verify the employee_code becomes NULL in the database:
     ```sql
     SELECT id, code, employee_code, status
     FROM workstations
     WHERE code = '<your-workstation-code>';
     ```

3. **Check audit log:**
   ```sql
   SELECT * FROM audit_logs
   WHERE entity_type = 'workstation'
   AND action = 'unassign'
   ORDER BY created_at DESC
   LIMIT 5;
   ```

### Step 4: Diagnostic Tools

If you still see issues, run the diagnostic script:

```sql
-- Located at: DIAGNOSE_UNASSIGN.sql
-- This will help identify any remaining issues
```

## What Was Fixed

### 1. Column Name Fix
**Before:**
```sql
SELECT * INTO v_emp FROM employees WHERE code = v_employee_code;
```

**After:**
```sql
SELECT * INTO v_emp FROM employees WHERE employee_code = v_employee_code;
```

### 2. Audit Log Schema Fix
**Before:**
```sql
INSERT INTO audit_logs (action, table_name, record_id, new_values, performed_by)
```

**After:**
```sql
INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, entity_name, changes)
```

### 3. Entity Type Fix
**Before:**
```sql
entity_type = 'workstations'  -- ❌ Violates CHECK constraint
```

**After:**
```sql
entity_type = 'workstation'   -- ✅ Matches CHECK constraint
```

## Expected Behavior After Fix

1. ✅ Unassignment function returns success
2. ✅ `workstation.employee_code` is set to NULL
3. ✅ `workstation.assigned_user` is set to NULL
4. ✅ `workstation.assigned_team` is set to NULL
5. ✅ `workstation.status` is set to 'vacant'
6. ✅ Audit log entry is created
7. ✅ UI updates immediately via realtime subscription
8. ✅ No errors in browser console

## Troubleshooting

### Issue: UI still shows old data
**Solution:** Clear browser cache (Step 2) and hard refresh (Ctrl+Shift+R / Cmd+Shift+R)

### Issue: Permission denied error
**Solution:** Verify the function has SECURITY DEFINER and proper GRANT statements

### Issue: Column does not exist error
**Solution:** Verify your employees table has `employee_code` column, not just `code`

### Issue: Audit log constraint violation
**Solution:** Verify the fix changed 'workstations' to 'workstation' (singular)

## Files Modified/Created

- ✅ `FIX_UNASSIGN_FUNCTION.sql` - Corrected database function
- ✅ `DIAGNOSE_UNASSIGN.sql` - Diagnostic queries
- ✅ `src/utils/cacheManager.ts` - Cache management utility
- ✅ `APPLY_UNASSIGN_FIX.md` - This guide

## Next Steps

1. Apply the SQL fix from Step 1
2. Clear your browser cache from Step 2
3. Test the unassignment feature
4. Monitor the browser console for any errors
5. Check the audit_logs table to verify logging works

If issues persist after following all steps, run the diagnostic script and share the output.
