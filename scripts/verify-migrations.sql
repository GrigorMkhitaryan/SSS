-- =====================================================================
-- Migration Verification Script
-- Run this after applying migrations to verify database setup
-- =====================================================================

\echo '🔍 Verifying database schema...'
\echo ''

-- Check if required extensions are installed
\echo '1. Checking extensions...'
SELECT
  extname,
  extversion,
  '✅' as status
FROM pg_extension
WHERE extname IN ('pgcrypto', 'uuid-ossp')
ORDER BY extname;

\echo ''
\echo '2. Checking tables...'
SELECT
  schemaname,
  tablename,
  '✅' as status
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'roles', 'permissions', 'user_profiles', 'user_role_assignments',
    'employees', 'workstations', 'workstation_assignments',
    'buildings', 'floors', 'floor_maps', 'floor_zones', 'workstation_pins',
    'workstation_types', 'room_types',
    'org_entities', 'org_hierarchy', 'rename_history',
    'move_requests', 'move_request_items', 'move_type_definitions',
    'jira_config', 'jira_tickets', 'webhook_logs',
    'audit_logs', 'user_activity_log', 'password_reset_tokens',
    'receptionist_floor_assignments'
  )
ORDER BY tablename;

\echo ''
\echo '3. Checking RLS policies...'
SELECT
  schemaname,
  tablename,
  policyname,
  '✅' as status
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('employees', 'workstations', 'buildings', 'floors')
ORDER BY tablename, policyname;

\echo ''
\echo '4. Checking functions...'
SELECT
  routine_name,
  routine_type,
  '✅' as status
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'handle_new_user',
    'assign_workstation',
    'unassign_workstation',
    'log_audit_entry',
    'perform_audit_undo',
    'insert_jira_ticket',
    'apply_completed_move',
    'update_updated_at_column',
    'generate_employee_code'
  )
ORDER BY routine_name;

\echo ''
\echo '5. Checking triggers...'
SELECT
  trigger_name,
  event_object_table,
  '✅' as status
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND trigger_name IN (
    'on_auth_user_created',
    'update_roles_updated_at',
    'update_user_profiles_updated_at',
    'update_employees_updated_at',
    'update_workstations_updated_at'
  )
ORDER BY trigger_name;

\echo ''
\echo '6. Checking default data...'
SELECT 'roles' as table_name, COUNT(*)::text || ' roles' as count FROM public.roles
UNION ALL
SELECT 'permissions', COUNT(*)::text || ' permissions' FROM public.permissions
UNION ALL
SELECT 'workstation_types', COUNT(*)::text || ' types' FROM public.workstation_types
UNION ALL
SELECT 'room_types', COUNT(*)::text || ' types' FROM public.room_types
UNION ALL
SELECT 'move_type_definitions', COUNT(*)::text || ' types' FROM public.move_type_definitions;

\echo ''
\echo '7. Checking indexes...'
SELECT
  schemaname,
  tablename,
  indexname,
  '✅' as status
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('employees', 'workstations', 'buildings', 'floors')
ORDER BY tablename, indexname
LIMIT 20;

\echo ''
\echo '✅ Migration verification complete!'
\echo ''
\echo 'If you see any missing tables, functions, or policies, please re-run the migrations.'
