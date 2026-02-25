# Fix User Management Tables - Complete Guide

## Problem

Users are created successfully but don't appear in the User Management page. This indicates the database tables might not exist or have issues.

## Solution

Apply migration `20251008140000_verify_and_fix_user_tables.sql` which will:
- Create/verify `user_profiles` table
- Create/verify `employees` table
- Create/verify `user_role_assignments` table
- Set up all RLS policies correctly
- Ensure the `handle_new_user` trigger is active

## Step-by-Step Instructions

### Option 1: Supabase Dashboard (Recommended)

1. **Open Supabase Dashboard**
   - Go to: https://supabase.com/dashboard/project/djljhqifjylfjbknnvat
   - Navigate to **SQL Editor**
   - Click **New Query**

2. **Apply the Migration**
   - Open file: `supabase/migrations/20251008140000_verify_and_fix_user_tables.sql`
   - Copy the ENTIRE contents
   - Paste into SQL Editor
   - Click **Run** (or press Ctrl+Enter)
   - Wait for "Success" message

3. **Verify Tables Exist**
   - Click **New Query** in SQL Editor
   - Run this verification query:
   ```sql
   SELECT * FROM check_user_tables();
   ```
   - You should see 3 rows showing:
     - `user_profiles` - table_exists: true
     - `employees` - table_exists: true
     - `user_role_assignments` - table_exists: true

4. **Check Existing Data**
   - Run this query to see if users exist:
   ```sql
   SELECT id, email, name, surname, role, status, created_at
   FROM employees
   ORDER BY created_at DESC;
   ```

5. **If no users exist, check auth.users:**
   ```sql
   SELECT id, email, created_at
   FROM auth.users
   ORDER BY created_at DESC;
   ```

### Option 2: Supabase CLI

If you have Supabase CLI installed:

```bash
cd /tmp/cc-agent/53244272/project
supabase db push
```

## After Applying the Migration

### 1. Refresh Your Application
- Hard refresh your browser: **Ctrl+Shift+R** (Windows/Linux) or **Cmd+Shift+R** (Mac)

### 2. Check User Management Page
- Go to User Management
- You should now see all users in the list
- If you created users before, they should appear now

### 3. Test Creating a New User

Try creating a test user:
```
Email: test@example.com
Password: Test123!@#
First Name: Test
Last Name: User
Role: System Administrator
Position: Test Position
Department: IT
Directorate: Technology
Company: Your Company
```

### 4. Verify the User Appears

After creating the user:
- Check if it appears in the user list immediately
- If not, try refreshing the page
- Check the browser console for any errors (F12 → Console)

## Verification Queries

Run these queries in Supabase SQL Editor to verify everything works:

### Check Tables Structure
```sql
-- Check user_profiles columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'user_profiles'
ORDER BY ordinal_position;

-- Check employees columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'employees'
ORDER BY ordinal_position;
```

### Check RLS Policies
```sql
-- Check user_profiles policies
SELECT policyname, cmd, roles
FROM pg_policies
WHERE tablename = 'user_profiles';

-- Check employees policies
SELECT policyname, cmd, roles
FROM pg_policies
WHERE tablename = 'employees';
```

### Check Trigger
```sql
-- Verify handle_new_user trigger exists
SELECT
  tgname as trigger_name,
  tgenabled as enabled,
  proname as function_name
FROM pg_trigger t
JOIN pg_proc p ON t.tgfoid = p.oid
WHERE tgname = 'on_auth_user_created';
```

### Count Users
```sql
-- Count users in each table
SELECT
  (SELECT COUNT(*) FROM auth.users) as auth_users,
  (SELECT COUNT(*) FROM user_profiles) as user_profiles,
  (SELECT COUNT(*) FROM employees) as employees;
```

## Expected Results

After applying the migration successfully:

1. ✅ All 3 tables exist (user_profiles, employees, user_role_assignments)
2. ✅ RLS is enabled on all tables
3. ✅ Policies allow authenticated users to view employees
4. ✅ Trigger is active and creates records automatically
5. ✅ Users appear in User Management page
6. ✅ New users can be created and appear immediately

## Troubleshooting

### Issue: "Success" but users still don't appear

**Solution:**
1. Clear browser cache completely
2. Log out and log back in
3. Check if you have permission to view users
4. Run the count query above to verify data exists

### Issue: "Permission denied" errors

**Solution:**
1. Verify you're logged in as a system administrator
2. Check your role has the right permissions:
```sql
SELECT p.permission_key
FROM user_role_assignments ura
JOIN roles r ON ura.role_id = r.id
JOIN permissions p ON p.permission_key = ANY(r.permissions)
WHERE ura.user_id = auth.uid()
  AND ura.is_active = true;
```

### Issue: Trigger not creating employee records

**Solution:**
1. Check if trigger exists:
```sql
SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';
```

2. If it doesn't exist, create it manually:
```sql
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### Issue: User created but role is wrong

**Solution:**
- The trigger uses the first active role if the requested role doesn't exist
- Check active roles:
```sql
SELECT role_name, display_name, is_active
FROM roles
WHERE is_active = true
ORDER BY role_name;
```

## Testing Checklist

After migration, verify:

- [ ] Migration applied successfully (no errors)
- [ ] `check_user_tables()` shows all tables exist
- [ ] Can see existing users in User Management page
- [ ] Can create new System Administrator user
- [ ] Can create new HR Business Partner user
- [ ] Can create new Receptionist user
- [ ] New users appear in the list immediately
- [ ] User details show correct role and information
- [ ] No errors in browser console
- [ ] Can edit existing user
- [ ] Can delete test user

## What This Migration Does

### Tables Created/Verified

1. **user_profiles**
   - Links to auth.users (id references auth.users)
   - Stores user metadata (name, email, role, etc.)
   - Used by authentication system

2. **employees**
   - Standalone table with all employee data
   - Used by User Management page to display users
   - Has more fields than user_profiles (workstation, team, etc.)

3. **user_role_assignments**
   - Maps users to roles (many-to-many)
   - Tracks who assigned the role and when
   - Supports role expiration

### Policies Created

- **SELECT**: All authenticated users can view all employees
- **INSERT**: Users with 'add-employee' or 'system-settings' permission
- **UPDATE**: Users with 'manage-employees' or 'system-settings' permission
- **DELETE**: Users with 'manage-employees' or 'system-settings' permission

### Security

- RLS enabled on all tables
- Policies check permissions using `user_has_permission()` function
- Only authorized users can modify data
- Everyone can view (necessary for the app to function)

## Need Help?

If you're still having issues after applying this migration, please provide:

1. Screenshot of migration execution result
2. Results of `SELECT * FROM check_user_tables();`
3. Results of the count query
4. Screenshot of User Management page
5. Browser console errors (F12 → Console)
6. Any error messages from Supabase Dashboard

This will help diagnose the issue more accurately.
