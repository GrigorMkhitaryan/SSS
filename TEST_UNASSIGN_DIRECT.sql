-- Direct test of unassignment function
-- Run this in Supabase SQL Editor to test the function

-- First, check current state of a workstation
SELECT
  id,
  code,
  employee_code,
  status,
  updated_at
FROM workstations
WHERE employee_code IS NOT NULL
LIMIT 1;

-- Test the unassign function (replace the UUID with one from above)
-- SELECT unassign_workstation('<workstation-id-here>'::uuid);

-- After running the function, check the state again
-- SELECT
--   id,
--   code,
--   employee_code,
--   status,
--   updated_at
-- FROM workstations
-- WHERE id = '<workstation-id-here>'::uuid;

-- Also check audit logs
-- SELECT
--   id,
--   action,
--   entity_type,
--   entity_id,
--   entity_name,
--   changes,
--   created_at
-- FROM audit_logs
-- WHERE entity_type = 'workstation'
-- ORDER BY created_at DESC
-- LIMIT 5;
