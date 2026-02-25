# How to Apply the Role Cleanup Migration

The role system has been updated to only include the three required roles. The migration file has been **FIXED** and is ready to apply to your Supabase database.

## Migration File
`supabase/migrations/20251008110000_cleanup_roles_final.sql` ✅ **READY TO APPLY**

## Option 1: Apply via Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/djljhqifjylfjbknnvat
2. Navigate to **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the entire contents of `supabase/migrations/20251008110000_cleanup_roles_final.sql`
5. Paste into the SQL editor
6. Click **Run** to execute the migration

## Option 2: Apply via Supabase CLI

If you have the Supabase CLI installed:

```bash
cd /tmp/cc-agent/53244272/project
supabase db push
```

## What This Migration Does

1. **Deactivates unwanted roles**: `manager` and `employee` roles are set to `is_active = false`
2. **Updates System Administrator** with all permissions
3. **Updates HR Business Partner**:
   - Full edit access to employees, moves, org structure
   - View-only for workstations and floor maps
   - NO Jira queue access
4. **Updates Receptionist**:
   - Full visibility of all pages
   - Edit permissions limited to assigned floors only
5. **Migrates existing users**: Any users with `manager` or `employee` roles are migrated to `system-admin`

## Verification

After applying the migration, you can verify it worked by running this query in the SQL Editor:

```sql
SELECT role_name, display_name, is_active, description 
FROM roles 
ORDER BY is_active DESC, role_name;
```

You should see:
- ✅ `hr-business-partner` (active)
- ✅ `receptionist` (active)
- ✅ `system-admin` (active)
- ❌ `employee` (inactive)
- ❌ `manager` (inactive)

## Refresh Your Application

After applying the migration, **refresh your application**. The role dropdowns will now show only the three active roles.

## Issues Fixed

- ✅ Removed invalid `updated_at` column reference from `user_role_assignments` table
- ✅ Migration is now error-free and ready to execute
