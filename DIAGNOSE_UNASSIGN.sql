/*
  Comprehensive diagnostic for workstation unassignment issue

  Run this step-by-step in Supabase SQL Editor to diagnose the problem
*/

-- STEP 1: Check if the function exists and its definition
SELECT
  p.proname as function_name,
  pg_get_functiondef(p.oid) as function_definition
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public'
  AND p.proname = 'unassign_workstation';

-- STEP 2: Find a workstation that has an assignment
SELECT
  id,
  code,
  employee_code,
  status,
  assigned_user,
  updated_at
FROM workstations
WHERE employee_code IS NOT NULL
LIMIT 1;

-- STEP 3: Test the function with the workstation ID from STEP 2
-- Replace '<workstation-id>' with actual ID from above
-- SELECT unassign_workstation('<workstation-id>'::uuid);

-- STEP 4: After running STEP 3, verify the workstation was updated
-- SELECT
--   id,
--   code,
--   employee_code,
--   status,
--   assigned_user,
--   updated_at
-- FROM workstations
-- WHERE id = '<workstation-id>'::uuid;

-- STEP 5: Check if audit log was created
-- SELECT
--   id,
--   action,
--   entity_type,
--   entity_id,
--   entity_name,
--   changes,
--   user_name,
--   created_at
-- FROM audit_logs
-- WHERE entity_type = 'workstation'
--   AND action = 'unassign'
-- ORDER BY created_at DESC
-- LIMIT 5;

-- STEP 6: Check RLS policies on workstations table
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'workstations'
ORDER BY policyname;

-- STEP 7: Verify the function has correct permissions
SELECT
  p.proname,
  p.prosecdef as is_security_definer,
  pg_get_function_identity_arguments(p.oid) as arguments,
  array_agg(pr.rolname) as granted_to
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
LEFT JOIN pg_proc_acl pa ON p.oid = pa.objid
LEFT JOIN pg_roles pr ON pa.grantee = pr.oid
WHERE n.nspname = 'public'
  AND p.proname = 'unassign_workstation'
GROUP BY p.oid, p.proname, p.prosecdef;
