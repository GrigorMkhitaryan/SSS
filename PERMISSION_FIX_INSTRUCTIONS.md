# PERMISSION FIX - Final Solution

## Current Status

✅ Policy "allow_anon_insert" EXISTS in database
❌ But INSERT still fails with "permission denied"

## Diagnosis

This means one of these is happening:
1. There's a RESTRICTIVE policy blocking the PERMISSIVE one
2. The policy was created incorrectly
3. There's a grant/permission issue at the table level

## Solution - Run These SQLs in Order

Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy/sql/new

### Step 1: Check existing policies
```sql
SELECT
  policyname,
  permissive,
  cmd,
  roles
FROM pg_policies
WHERE tablename = 'employees';
```

**Share the output with me** - this will show what's blocking it.

### Step 2: Drop and recreate the policy (CLEAN SLATE)
```sql
-- Drop all existing policies on employees
DROP POLICY IF EXISTS "allow_anon_insert" ON public.employees;
DROP POLICY IF EXISTS "allow_anon_update" ON public.employees;
DROP POLICY IF EXISTS "allow_anon_delete" ON public.employees;

-- Recreate with correct syntax
CREATE POLICY "allow_anon_insert"
  ON public.employees
  AS PERMISSIVE
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "allow_anon_update"
  ON public.employees
  AS PERMISSIVE
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "allow_anon_delete"
  ON public.employees
  AS PERMISSIVE
  FOR DELETE
  TO anon
  USING (true);
```

### Step 3: Grant table-level permissions (might be missing)
```sql
-- Grant table permissions to anon role
GRANT ALL ON public.employees TO anon;
GRANT ALL ON public.workstations TO anon;
```

### Step 4: Test
Run in terminal:
```bash
node TEST_POLICY_AFTER_APPLYING.js
```

You should see: ✅ SUCCESS! POLICY IS WORKING!

## If Still Failing

Check if RLS is actually enabled:
```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND tablename = 'employees';
```

If `rowsecurity` is `false`, RLS is disabled and policies won't work!

If it's `true`, then there's a restrictive policy. Share the output of Step 1 with me.
