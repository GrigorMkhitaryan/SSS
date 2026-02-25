-- ============================================================================
-- Row Level Security (RLS) Policies - OPTIONAL
-- ============================================================================
-- This migration adds comprehensive RLS policies for database-level security.
--
-- NOTE: This is OPTIONAL for server deployments that use middleware security.
-- Only apply this migration if you want database-level RLS instead of
-- application-level middleware security.
--
-- WARNING: After enabling RLS, you must use the service role or proper auth
-- context to access data. Anonymous access will be restricted except where
-- explicitly allowed.
-- ============================================================================

-- ============================================================================
-- 1. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================

ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE workstations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workstation_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE workstation_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE floors ENABLE ROW LEVEL SECURITY;
ALTER TABLE floor_maps ENABLE ROW LEVEL SECURITY;
ALTER TABLE floor_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE workstation_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_hierarchy ENABLE ROW LEVEL SECURITY;
ALTER TABLE rename_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE move_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE move_request_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE move_type_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE jira_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE jira_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE receptionist_floor_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE pdf_maps ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. HELPER FUNCTIONS FOR RLS
-- ============================================================================

-- Function to get current user ID (works with custom auth)
CREATE OR REPLACE FUNCTION current_user_id()
RETURNS uuid AS $$
BEGIN
  -- In custom auth, you would set this via SET LOCAL or session variable
  -- For now, return NULL to allow testing
  RETURN current_setting('app.current_user_id', true)::uuid;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to check if user has role
CREATE OR REPLACE FUNCTION user_has_role(p_role_name text)
RETURNS boolean AS $$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := current_user_id();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM user_role_assignments ura
    INNER JOIN roles r ON r.id = ura.role_id
    WHERE ura.user_id = v_user_id
      AND r.role_name = p_role_name
      AND ura.is_active = true
      AND r.is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN user_has_role('admin');
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- 3. PUBLIC READ ACCESS POLICIES (Directory Data)
-- ============================================================================

-- Employees: Public read for directory search
DROP POLICY IF EXISTS "Allow public read employees" ON employees;
CREATE POLICY "Allow public read employees"
  ON employees FOR SELECT
  USING (status = 'active');

-- Workstations: Public read for directory
DROP POLICY IF EXISTS "Allow public read workstations" ON workstations;
CREATE POLICY "Allow public read workstations"
  ON workstations FOR SELECT
  USING (is_active = true);

-- Buildings: Public read
DROP POLICY IF EXISTS "Allow public read buildings" ON buildings;
CREATE POLICY "Allow public read buildings"
  ON buildings FOR SELECT
  USING (is_active = true);

-- Floors: Public read
DROP POLICY IF EXISTS "Allow public read floors" ON floors;
CREATE POLICY "Allow public read floors"
  ON floors FOR SELECT
  USING (is_active = true);

-- Floor maps: Public read
DROP POLICY IF EXISTS "Allow public read floor_maps" ON floor_maps;
CREATE POLICY "Allow public read floor_maps"
  ON floor_maps FOR SELECT
  USING (is_active = true);

-- Floor zones: Public read
DROP POLICY IF EXISTS "Allow public read floor_zones" ON floor_zones;
CREATE POLICY "Allow public read floor_zones"
  ON floor_zones FOR SELECT
  USING (is_active = true);

-- Workstation pins: Public read
DROP POLICY IF EXISTS "Allow public read workstation_pins" ON workstation_pins;
CREATE POLICY "Allow public read workstation_pins"
  ON workstation_pins FOR SELECT
  USING (is_active = true);

-- Org entities: Public read
DROP POLICY IF EXISTS "Allow public read org_entities" ON org_entities;
CREATE POLICY "Allow public read org_entities"
  ON org_entities FOR SELECT
  USING (is_active = true);

-- Workstation types: Public read
DROP POLICY IF EXISTS "Allow public read workstation_types" ON workstation_types;
CREATE POLICY "Allow public read workstation_types"
  ON workstation_types FOR SELECT
  USING (is_active = true);

-- Room types: Public read
DROP POLICY IF EXISTS "Allow public read room_types" ON room_types;
CREATE POLICY "Allow public read room_types"
  ON room_types FOR SELECT
  USING (is_active = true);

-- Move type definitions: Public read
DROP POLICY IF EXISTS "Allow public read move_type_definitions" ON move_type_definitions;
CREATE POLICY "Allow public read move_type_definitions"
  ON move_type_definitions FOR SELECT
  USING (is_active = true);

-- ============================================================================
-- 4. USER PROFILE POLICIES
-- ============================================================================

-- Users can read all profiles
DROP POLICY IF EXISTS "Users can read all profiles" ON user_profiles;
CREATE POLICY "Users can read all profiles"
  ON user_profiles FOR SELECT
  USING (current_user_id() IS NOT NULL);

-- Users can update their own profile
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  USING (id = current_user_id())
  WITH CHECK (id = current_user_id());

-- Admins can manage all profiles
DROP POLICY IF EXISTS "Admins can manage profiles" ON user_profiles;
CREATE POLICY "Admins can manage profiles"
  ON user_profiles FOR ALL
  USING (is_admin());

-- ============================================================================
-- 5. ROLE & PERMISSION POLICIES
-- ============================================================================

-- Anyone can read roles
DROP POLICY IF EXISTS "Anyone can read roles" ON roles;
CREATE POLICY "Anyone can read roles"
  ON roles FOR SELECT
  USING (is_active = true);

-- Admins can manage roles
DROP POLICY IF EXISTS "Admins can manage roles" ON roles;
CREATE POLICY "Admins can manage roles"
  ON roles FOR ALL
  USING (is_admin());

-- Anyone can read permissions
DROP POLICY IF EXISTS "Anyone can read permissions" ON permissions;
CREATE POLICY "Anyone can read permissions"
  ON permissions FOR SELECT
  USING (is_active = true);

-- Admins can manage permissions
DROP POLICY IF EXISTS "Admins can manage permissions" ON permissions;
CREATE POLICY "Admins can manage permissions"
  ON permissions FOR ALL
  USING (is_admin());

-- Users can read their own role assignments
DROP POLICY IF EXISTS "Users can read own roles" ON user_role_assignments;
CREATE POLICY "Users can read own roles"
  ON user_role_assignments FOR SELECT
  USING (user_id = current_user_id());

-- Admins can manage role assignments
DROP POLICY IF EXISTS "Admins can manage role assignments" ON user_role_assignments;
CREATE POLICY "Admins can manage role assignments"
  ON user_role_assignments FOR ALL
  USING (is_admin());

-- ============================================================================
-- 6. WORKSTATION MANAGEMENT POLICIES
-- ============================================================================

-- Authenticated users can read workstation assignments
DROP POLICY IF EXISTS "Authenticated read workstation_assignments" ON workstation_assignments;
CREATE POLICY "Authenticated read workstation_assignments"
  ON workstation_assignments FOR SELECT
  USING (current_user_id() IS NOT NULL);

-- Facility managers and admins can manage assignments
DROP POLICY IF EXISTS "Facility managers manage assignments" ON workstation_assignments;
CREATE POLICY "Facility managers manage assignments"
  ON workstation_assignments FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers and admins can update workstations
DROP POLICY IF EXISTS "Facility managers update workstations" ON workstations;
CREATE POLICY "Facility managers update workstations"
  ON workstations FOR UPDATE
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers and admins can insert workstations
DROP POLICY IF EXISTS "Facility managers insert workstations" ON workstations;
CREATE POLICY "Facility managers insert workstations"
  ON workstations FOR INSERT
  WITH CHECK (user_has_role('facility_manager') OR is_admin());

-- Facility managers and admins can delete workstations
DROP POLICY IF EXISTS "Facility managers delete workstations" ON workstations;
CREATE POLICY "Facility managers delete workstations"
  ON workstations FOR DELETE
  USING (user_has_role('facility_manager') OR is_admin());

-- ============================================================================
-- 7. BUILDING & FLOOR POLICIES
-- ============================================================================

-- Facility managers can manage buildings
DROP POLICY IF EXISTS "Facility managers manage buildings" ON buildings;
CREATE POLICY "Facility managers manage buildings"
  ON buildings FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers can manage floors
DROP POLICY IF EXISTS "Facility managers manage floors" ON floors;
CREATE POLICY "Facility managers manage floors"
  ON floors FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers can manage floor maps
DROP POLICY IF EXISTS "Facility managers manage floor_maps" ON floor_maps;
CREATE POLICY "Facility managers manage floor_maps"
  ON floor_maps FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers can manage floor zones
DROP POLICY IF EXISTS "Facility managers manage floor_zones" ON floor_zones;
CREATE POLICY "Facility managers manage floor_zones"
  ON floor_zones FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers can manage workstation pins
DROP POLICY IF EXISTS "Facility managers manage pins" ON workstation_pins;
CREATE POLICY "Facility managers manage pins"
  ON workstation_pins FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- Facility managers can manage PDF maps
DROP POLICY IF EXISTS "Facility managers manage pdf_maps" ON pdf_maps;
CREATE POLICY "Facility managers manage pdf_maps"
  ON pdf_maps FOR ALL
  USING (user_has_role('facility_manager') OR is_admin());

-- ============================================================================
-- 8. EMPLOYEE MANAGEMENT POLICIES
-- ============================================================================

-- HR managers and admins can manage employees
DROP POLICY IF EXISTS "HR managers manage employees" ON employees;
CREATE POLICY "HR managers manage employees"
  ON employees FOR ALL
  USING (user_has_role('hr_manager') OR is_admin());

-- ============================================================================
-- 9. ORGANIZATION STRUCTURE POLICIES
-- ============================================================================

-- Authenticated users can read org hierarchy
DROP POLICY IF EXISTS "Authenticated read org_hierarchy" ON org_hierarchy;
CREATE POLICY "Authenticated read org_hierarchy"
  ON org_hierarchy FOR SELECT
  USING (current_user_id() IS NOT NULL);

-- Admins can manage org hierarchy
DROP POLICY IF EXISTS "Admins manage org_hierarchy" ON org_hierarchy;
CREATE POLICY "Admins manage org_hierarchy"
  ON org_hierarchy FOR ALL
  USING (is_admin());

-- HR managers and admins can manage org entities
DROP POLICY IF EXISTS "Managers manage org_entities" ON org_entities;
CREATE POLICY "Managers manage org_entities"
  ON org_entities FOR INSERT
  WITH CHECK (user_has_role('hr_manager') OR is_admin());

DROP POLICY IF EXISTS "Managers update org_entities" ON org_entities;
CREATE POLICY "Managers update org_entities"
  ON org_entities FOR UPDATE
  USING (user_has_role('hr_manager') OR is_admin());

DROP POLICY IF EXISTS "Managers delete org_entities" ON org_entities;
CREATE POLICY "Managers delete org_entities"
  ON org_entities FOR DELETE
  USING (user_has_role('hr_manager') OR is_admin());

-- Authenticated users can read rename history
DROP POLICY IF EXISTS "Authenticated read rename_history" ON rename_history;
CREATE POLICY "Authenticated read rename_history"
  ON rename_history FOR SELECT
  USING (current_user_id() IS NOT NULL);

-- Admins can insert rename history
DROP POLICY IF EXISTS "Admins insert rename_history" ON rename_history;
CREATE POLICY "Admins insert rename_history"
  ON rename_history FOR INSERT
  WITH CHECK (is_admin());

-- ============================================================================
-- 10. MOVE PLANNING POLICIES
-- ============================================================================

-- Authenticated users can read their own move requests
DROP POLICY IF EXISTS "Users read own move requests" ON move_requests;
CREATE POLICY "Users read own move requests"
  ON move_requests FOR SELECT
  USING (requested_by = current_user_id() OR is_admin());

-- Authenticated users can create move requests
DROP POLICY IF EXISTS "Users create move requests" ON move_requests;
CREATE POLICY "Users create move requests"
  ON move_requests FOR INSERT
  WITH CHECK (current_user_id() IS NOT NULL);

-- Admins and facility managers can update move requests
DROP POLICY IF EXISTS "Managers update move requests" ON move_requests;
CREATE POLICY "Managers update move requests"
  ON move_requests FOR UPDATE
  USING (user_has_role('facility_manager') OR is_admin());

-- Users can read items for their move requests
DROP POLICY IF EXISTS "Users read own move items" ON move_request_items;
CREATE POLICY "Users read own move items"
  ON move_request_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM move_requests mr
      WHERE mr.id = move_request_items.move_request_id
        AND (mr.requested_by = current_user_id() OR is_admin())
    )
  );

-- Users can insert items to their move requests
DROP POLICY IF EXISTS "Users insert move items" ON move_request_items;
CREATE POLICY "Users insert move items"
  ON move_request_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM move_requests mr
      WHERE mr.id = move_request_items.move_request_id
        AND mr.requested_by = current_user_id()
    )
  );

-- ============================================================================
-- 11. JIRA INTEGRATION POLICIES
-- ============================================================================

-- Admins can manage JIRA config
DROP POLICY IF EXISTS "Admins manage jira_config" ON jira_config;
CREATE POLICY "Admins manage jira_config"
  ON jira_config FOR ALL
  USING (is_admin());

-- Authenticated users can read JIRA tickets
DROP POLICY IF EXISTS "Authenticated read jira_tickets" ON jira_tickets;
CREATE POLICY "Authenticated read jira_tickets"
  ON jira_tickets FOR SELECT
  USING (current_user_id() IS NOT NULL);

-- Admins can manage JIRA tickets
DROP POLICY IF EXISTS "Admins manage jira_tickets" ON jira_tickets;
CREATE POLICY "Admins manage jira_tickets"
  ON jira_tickets FOR ALL
  USING (is_admin());

-- Webhook logs are service-role only (no policies needed)

-- ============================================================================
-- 12. AUDIT & SECURITY POLICIES
-- ============================================================================

-- Users can read their own audit logs
DROP POLICY IF EXISTS "Users read own audit logs" ON audit_logs;
CREATE POLICY "Users read own audit logs"
  ON audit_logs FOR SELECT
  USING (user_id = current_user_id() OR is_admin());

-- System can insert audit logs
DROP POLICY IF EXISTS "System insert audit logs" ON audit_logs;
CREATE POLICY "System insert audit logs"
  ON audit_logs FOR INSERT
  WITH CHECK (true);

-- Users can read their own activity log
DROP POLICY IF EXISTS "Users read own activity" ON user_activity_log;
CREATE POLICY "Users read own activity"
  ON user_activity_log FOR SELECT
  USING (user_id = current_user_id() OR is_admin());

-- System can insert activity logs
DROP POLICY IF EXISTS "System insert activity logs" ON user_activity_log;
CREATE POLICY "System insert activity logs"
  ON user_activity_log FOR INSERT
  WITH CHECK (true);

-- Password reset tokens are managed by system only
DROP POLICY IF EXISTS "System manage reset tokens" ON password_reset_tokens;
CREATE POLICY "System manage reset tokens"
  ON password_reset_tokens FOR ALL
  USING (true);

-- ============================================================================
-- 13. RECEPTIONIST FLOOR ASSIGNMENTS
-- ============================================================================

-- Receptionists can read their own floor assignments
DROP POLICY IF EXISTS "Receptionists read own assignments" ON receptionist_floor_assignments;
CREATE POLICY "Receptionists read own assignments"
  ON receptionist_floor_assignments FOR SELECT
  USING (user_id = current_user_id() OR is_admin());

-- Admins can manage floor assignments
DROP POLICY IF EXISTS "Admins manage floor assignments" ON receptionist_floor_assignments;
CREATE POLICY "Admins manage floor assignments"
  ON receptionist_floor_assignments FOR ALL
  USING (is_admin());

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'RLS Policies migration completed';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Enabled RLS on 28 tables';
  RAISE NOTICE 'Created 50+ security policies';
  RAISE NOTICE 'Created helper functions for auth';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'IMPORTANT: Set current user in session:';
  RAISE NOTICE 'SET LOCAL app.current_user_id = ''<uuid>'';';
  RAISE NOTICE '===========================================';
END $$;
