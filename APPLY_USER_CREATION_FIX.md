# Fix User Creation Issues

## Problems Fixed

### 1. Floor Assignment Database Constraint
**Issue:** `start_date` was NOT NULL, but permanent assignments don't need dates.

**Fix:** Migration `20251008120000_fix_receptionist_floor_assignments_nullable_dates.sql`

### 2. User Creation Trigger Fallback Role
**Issue:** The `handle_new_user` trigger falls back to 'employee' role, which is now inactive, causing user creation to fail.

**Fix:** Migration `20251008130000_fix_handle_new_user_fallback_role.sql`

## How to Apply Both Fixes

### Option 1: Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/djljhqifjylfjbknnvat
2. Navigate to **SQL Editor**
3. Click **New Query**

#### Apply Fix 1 - Floor Assignments
4. Copy the entire contents of:
   ```
   supabase/migrations/20251008120000_fix_receptionist_floor_assignments_nullable_dates.sql
   ```
5. Paste and click **Run**
6. Wait for success message

#### Apply Fix 2 - User Creation Trigger
7. Click **New Query** again
8. Copy the entire contents of:
   ```
   supabase/migrations/20251008130000_fix_handle_new_user_fallback_role.sql
   ```
9. Paste and click **Run**
10. Wait for success message

### Option 2: Supabase CLI

If you have the Supabase CLI installed:

```bash
cd /tmp/cc-agent/53244272/project
supabase db push
```

This will apply both migrations automatically.

## What These Migrations Do

### Migration 1: Floor Assignment Fix
- Makes `start_date` nullable in `receptionist_floor_assignments` table
- Permanent assignments can now have NULL dates
- Temporary assignments still use dates

### Migration 2: User Creation Fix
- Updates `handle_new_user()` trigger function
- Changes fallback role from 'employee' to 'system-admin'
- If requested role doesn't exist or is inactive, uses first active role
- Prevents user creation failures

## After Applying

1. **Refresh your application** (Ctrl+R or Cmd+R)
2. **Test user creation**:
   - Try creating a System Administrator user
   - Try creating an HR Business Partner user
   - Try creating a Receptionist user
3. **Test floor assignment** (for Receptionist):
   - Create a receptionist user
   - Assign floors with Permanent type
   - Assign floors with Temporary type (with dates)
   - Both should work without errors

## Verification

After applying both migrations, run this query to verify:

```sql
-- Check that roles are properly set up
SELECT role_name, display_name, is_active
FROM roles
ORDER BY is_active DESC, role_name;

-- Check that receptionist_floor_assignments table is correct
SELECT column_name, is_nullable, data_type
FROM information_schema.columns
WHERE table_name = 'receptionist_floor_assignments'
  AND column_name IN ('start_date', 'end_date');
```

Expected results:
- 3 active roles: hr-business-partner, receptionist, system-admin
- 2 inactive roles: employee, manager
- start_date and end_date should show `is_nullable = YES`

## Troubleshooting

If you still get errors:

1. **Check migration order**: Ensure both migrations are applied
2. **Check for existing data**: If you have test data, you may need to clean it up
3. **Clear browser cache**: Hard refresh your application (Ctrl+Shift+R)
4. **Check Supabase logs**: Look at Database logs in Supabase Dashboard for any errors

## Contact

If issues persist, please provide:
- Error message from browser console
- Error message from Supabase Dashboard logs
- Screenshot of the issue
