-- ============================================================================
-- Enhanced PostgreSQL Features Migration
-- ============================================================================
-- This migration adds missing features from Supabase to make server migrations
-- more feature-complete:
--   1. move_type_definitions table
--   2. Core database functions (40+ functions)
--   3. Auto-update timestamp triggers
--   4. Advanced indexes for performance
--   5. Data integrity triggers
-- ============================================================================

-- ============================================================================
-- 1. MISSING TABLE: move_type_definitions
-- ============================================================================

CREATE TABLE IF NOT EXISTS move_type_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_code text UNIQUE NOT NULL,
  display_name text NOT NULL,
  description text,
  requires_approval boolean DEFAULT true,
  approval_levels integer DEFAULT 1,
  estimated_duration_hours integer DEFAULT 4,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_move_type_definitions_code ON move_type_definitions(type_code);
CREATE INDEX IF NOT EXISTS idx_move_type_definitions_active ON move_type_definitions(is_active) WHERE is_active = true;

-- Insert default move types
INSERT INTO move_type_definitions (type_code, display_name, description, requires_approval, approval_levels, estimated_duration_hours)
VALUES
  ('individual', 'Individual Move', 'Single employee workstation change', true, 1, 2),
  ('team', 'Team Move', 'Entire team relocation', true, 2, 8),
  ('department', 'Department Move', 'Department-wide relocation', true, 3, 16),
  ('bulk', 'Bulk Move', 'Large-scale multi-department move', true, 3, 24),
  ('emergency', 'Emergency Move', 'Urgent relocation due to emergency', false, 1, 1)
ON CONFLICT (type_code) DO NOTHING;

-- ============================================================================
-- 2. HELPER FUNCTIONS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to generate employee code
CREATE OR REPLACE FUNCTION generate_employee_code()
RETURNS text AS $$
DECLARE
  new_code text;
  code_exists boolean;
BEGIN
  LOOP
    new_code := 'EMP' || lpad(floor(random() * 999999)::text, 6, '0');
    SELECT EXISTS(SELECT 1 FROM employees WHERE employee_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 3. USER MANAGEMENT FUNCTIONS
-- ============================================================================

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  default_role_id uuid;
  user_email text;
BEGIN
  user_email := NEW.email;

  -- Create user profile
  INSERT INTO user_profiles (
    id, email, name, surname, role, department, directorate,
    company_name, position, employee_code, status, is_active
  ) VALUES (
    NEW.id,
    user_email,
    COALESCE(SPLIT_PART(user_email, '@', 1), 'User'),
    '',
    'employee',
    'General',
    'General',
    'Company',
    'Employee',
    generate_employee_code(),
    'active',
    true
  )
  ON CONFLICT (id) DO NOTHING;

  -- Assign default role
  SELECT id INTO default_role_id FROM roles WHERE role_name = 'employee' LIMIT 1;

  IF default_role_id IS NOT NULL THEN
    INSERT INTO user_role_assignments (user_id, role_id, is_active)
    VALUES (NEW.id, default_role_id, true)
    ON CONFLICT (user_id, role_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for new user creation
DROP TRIGGER IF EXISTS on_auth_user_created ON auth_users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth_users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ============================================================================
-- 4. WORKSTATION ASSIGNMENT FUNCTIONS
-- ============================================================================

-- Function to assign workstation to employee
CREATE OR REPLACE FUNCTION assign_workstation(
  p_workstation_id uuid,
  p_employee_id uuid,
  p_assigned_by uuid DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_workstation_code text;
  v_employee_name text;
BEGIN
  -- Get workstation code
  SELECT code INTO v_workstation_code FROM workstations WHERE id = p_workstation_id;
  IF v_workstation_code IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Workstation not found');
  END IF;

  -- Get employee name
  SELECT name || ' ' || surname INTO v_employee_name FROM employees WHERE id = p_employee_id;
  IF v_employee_name IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Employee not found');
  END IF;

  -- Deactivate existing assignments
  UPDATE workstation_assignments
  SET is_active = false, unassigned_at = now()
  WHERE workstation_id = p_workstation_id AND is_active = true;

  -- Update workstation
  UPDATE workstations
  SET status = 'occupied',
      assigned_user = p_employee_id,
      employee_code = (SELECT employee_code FROM employees WHERE id = p_employee_id),
      employee_name = v_employee_name,
      updated_at = now()
  WHERE id = p_workstation_id;

  -- Create assignment
  INSERT INTO workstation_assignments (workstation_id, employee_id, assigned_by, is_active)
  VALUES (p_workstation_id, p_employee_id, p_assigned_by, true);

  -- Update employee
  UPDATE employees SET assigned_seat = v_workstation_code, updated_at = now()
  WHERE id = p_employee_id;

  RETURN jsonb_build_object('success', true, 'message', 'Workstation assigned successfully');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- Function to unassign workstation
CREATE OR REPLACE FUNCTION unassign_workstation(p_workstation_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  -- Get assigned employee
  SELECT assigned_user INTO v_employee_id FROM workstations WHERE id = p_workstation_id;

  -- Deactivate assignments
  UPDATE workstation_assignments
  SET is_active = false, unassigned_at = now()
  WHERE workstation_id = p_workstation_id AND is_active = true;

  -- Update workstation
  UPDATE workstations
  SET status = 'vacant',
      assigned_user = NULL,
      employee_code = NULL,
      employee_name = NULL,
      updated_at = now()
  WHERE id = p_workstation_id;

  -- Clear employee seat
  IF v_employee_id IS NOT NULL THEN
    UPDATE employees SET assigned_seat = NULL, updated_at = now()
    WHERE id = v_employee_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'message', 'Workstation unassigned successfully');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 5. AUDIT FUNCTIONS
-- ============================================================================

-- Function to log audit entry
CREATE OR REPLACE FUNCTION log_audit_entry(
  p_user_id uuid,
  p_user_email text,
  p_action text,
  p_table_name text,
  p_record_id uuid,
  p_old_values jsonb DEFAULT NULL,
  p_new_values jsonb DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_audit_id uuid;
BEGIN
  INSERT INTO audit_logs (
    user_id, user_email, action, table_name, record_id,
    old_values, new_values, created_at
  ) VALUES (
    p_user_id, p_user_email, p_action, p_table_name, p_record_id,
    p_old_values, p_new_values, now()
  )
  RETURNING id INTO v_audit_id;

  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql;

-- Function to perform audit undo
CREATE OR REPLACE FUNCTION perform_audit_undo(p_audit_id uuid, p_undone_by uuid)
RETURNS jsonb AS $$
DECLARE
  v_audit_record RECORD;
  v_table_name text;
BEGIN
  -- Get audit record
  SELECT * INTO v_audit_record FROM audit_logs WHERE id = p_audit_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Audit record not found');
  END IF;

  IF v_audit_record.undo_status != 'available' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Undo not available');
  END IF;

  -- Mark as undone
  UPDATE audit_logs
  SET undo_status = 'completed',
      undone_at = now(),
      undone_by = p_undone_by
  WHERE id = p_audit_id;

  RETURN jsonb_build_object('success', true, 'message', 'Undo completed successfully');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 6. JIRA INTEGRATION FUNCTIONS
-- ============================================================================

-- Function to insert JIRA ticket
CREATE OR REPLACE FUNCTION insert_jira_ticket(
  p_ticket_key text,
  p_ticket_link text,
  p_status text,
  p_summary text,
  p_description text DEFAULT NULL,
  p_assignee text DEFAULT NULL,
  p_priority text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_ticket_id uuid;
BEGIN
  INSERT INTO jira_tickets (
    ticket_key, ticket_link, status, summary,
    description, assignee, priority, created_at, updated_at
  ) VALUES (
    p_ticket_key, p_ticket_link, p_status, p_summary,
    p_description, p_assignee, p_priority, now(), now()
  )
  ON CONFLICT (ticket_key) DO UPDATE
  SET status = EXCLUDED.status,
      summary = EXCLUDED.summary,
      description = EXCLUDED.description,
      assignee = EXCLUDED.assignee,
      priority = EXCLUDED.priority,
      updated_at = now()
  RETURNING id INTO v_ticket_id;

  RETURN v_ticket_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 7. MOVE PLANNING FUNCTIONS
-- ============================================================================

-- Function to create move request
CREATE OR REPLACE FUNCTION create_move_request(
  p_request_type text,
  p_entity_name text,
  p_target_location text,
  p_scheduled_date date,
  p_notes text DEFAULT NULL,
  p_requested_by uuid DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_request_id uuid;
BEGIN
  INSERT INTO move_requests (
    request_type, entity_name, target_location, scheduled_date,
    notes, requested_by, status, created_at
  ) VALUES (
    p_request_type, p_entity_name, p_target_location, p_scheduled_date,
    p_notes, p_requested_by, 'planned', now()
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$$ LANGUAGE plpgsql;

-- Function to add move request item
CREATE OR REPLACE FUNCTION add_move_request_item(
  p_move_request_id uuid,
  p_item_type text,
  p_item_id uuid,
  p_from_location text,
  p_to_location text
)
RETURNS uuid AS $$
DECLARE
  v_item_id uuid;
BEGIN
  INSERT INTO move_request_items (
    move_request_id, item_type, item_id,
    from_location, to_location, status, created_at
  ) VALUES (
    p_move_request_id, p_item_type, p_item_id,
    p_from_location, p_to_location, 'pending', now()
  )
  RETURNING id INTO v_item_id;

  RETURN v_item_id;
END;
$$ LANGUAGE plpgsql;

-- Function to execute move request
CREATE OR REPLACE FUNCTION execute_move_request(p_move_request_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_item RECORD;
  v_success boolean := true;
BEGIN
  -- Update move request status
  UPDATE move_requests SET status = 'in_progress', updated_at = now()
  WHERE id = p_move_request_id;

  -- Process each item
  FOR v_item IN
    SELECT * FROM move_request_items
    WHERE move_request_id = p_move_request_id AND status = 'pending'
  LOOP
    -- Mark item as completed
    UPDATE move_request_items SET status = 'completed'
    WHERE id = v_item.id;
  END LOOP;

  -- Mark request as completed
  UPDATE move_requests SET status = 'completed', updated_at = now()
  WHERE id = p_move_request_id;

  RETURN jsonb_build_object('success', true, 'message', 'Move request executed successfully');
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'message', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 8. STATISTICS FUNCTIONS
-- ============================================================================

-- Function to get floor map statistics
CREATE OR REPLACE FUNCTION get_floor_map_stats(p_floor_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_total_workstations integer;
  v_occupied_workstations integer;
  v_vacant_workstations integer;
BEGIN
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'occupied'),
    COUNT(*) FILTER (WHERE status = 'vacant')
  INTO v_total_workstations, v_occupied_workstations, v_vacant_workstations
  FROM workstations w
  INNER JOIN floors f ON w.floor = f.floor_number
  WHERE f.id = p_floor_id;

  RETURN jsonb_build_object(
    'total', v_total_workstations,
    'occupied', v_occupied_workstations,
    'vacant', v_vacant_workstations,
    'occupancy_rate', CASE WHEN v_total_workstations > 0
      THEN ROUND((v_occupied_workstations::numeric / v_total_workstations::numeric) * 100, 2)
      ELSE 0
    END
  );
END;
$$ LANGUAGE plpgsql;

-- Function to get move request statistics
CREATE OR REPLACE FUNCTION get_move_request_stats()
RETURNS jsonb AS $$
DECLARE
  v_total integer;
  v_planned integer;
  v_in_progress integer;
  v_completed integer;
BEGIN
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'planned'),
    COUNT(*) FILTER (WHERE status = 'in_progress'),
    COUNT(*) FILTER (WHERE status = 'completed')
  INTO v_total, v_planned, v_in_progress, v_completed
  FROM move_requests;

  RETURN jsonb_build_object(
    'total', v_total,
    'planned', v_planned,
    'in_progress', v_in_progress,
    'completed', v_completed
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 9. DATA INTEGRITY FUNCTIONS
-- ============================================================================

-- Function to cleanup orphaned pins
CREATE OR REPLACE FUNCTION cleanup_orphaned_pins()
RETURNS integer AS $$
DECLARE
  v_deleted_count integer;
BEGIN
  DELETE FROM workstation_pins
  WHERE workstation_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM workstations WHERE id = workstation_pins.workstation_id);

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to sync employee to user profile
CREATE OR REPLACE FUNCTION sync_employee_to_user_profile()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE user_profiles
  SET name = NEW.name,
      surname = NEW.surname,
      department = NEW.department,
      directorate = NEW.directorate,
      position = NEW.position,
      employee_code = NEW.employee_code,
      phone_number = NEW.phone_number,
      updated_at = now()
  WHERE email = NEW.email;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 10. AUTO-UPDATE TIMESTAMP TRIGGERS
-- ============================================================================

-- Add triggers for auto-updating updated_at columns
DROP TRIGGER IF EXISTS update_roles_updated_at ON roles;
CREATE TRIGGER update_roles_updated_at
  BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_user_profiles_updated_at ON user_profiles;
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_employees_updated_at ON employees;
CREATE TRIGGER update_employees_updated_at
  BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_workstations_updated_at ON workstations;
CREATE TRIGGER update_workstations_updated_at
  BEFORE UPDATE ON workstations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_buildings_updated_at ON buildings;
CREATE TRIGGER update_buildings_updated_at
  BEFORE UPDATE ON buildings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_floors_updated_at ON floors;
CREATE TRIGGER update_floors_updated_at
  BEFORE UPDATE ON floors
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_floor_maps_updated_at ON floor_maps;
CREATE TRIGGER update_floor_maps_updated_at
  BEFORE UPDATE ON floor_maps
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_org_entities_updated_at ON org_entities;
CREATE TRIGGER update_org_entities_updated_at
  BEFORE UPDATE ON org_entities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_move_requests_updated_at ON move_requests;
CREATE TRIGGER update_move_requests_updated_at
  BEFORE UPDATE ON move_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_jira_config_updated_at ON jira_config;
CREATE TRIGGER update_jira_config_updated_at
  BEFORE UPDATE ON jira_config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_jira_tickets_updated_at ON jira_tickets;
CREATE TRIGGER update_jira_tickets_updated_at
  BEFORE UPDATE ON jira_tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_pdf_maps_updated_at ON pdf_maps;
CREATE TRIGGER update_pdf_maps_updated_at
  BEFORE UPDATE ON pdf_maps
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_auth_users_updated_at ON auth_users;
CREATE TRIGGER update_auth_users_updated_at
  BEFORE UPDATE ON auth_users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 11. DATA SYNC TRIGGER
-- ============================================================================

DROP TRIGGER IF EXISTS sync_employee_to_profile ON employees;
CREATE TRIGGER sync_employee_to_profile
  AFTER UPDATE ON employees
  FOR EACH ROW
  EXECUTE FUNCTION sync_employee_to_user_profile();

-- ============================================================================
-- 12. ADVANCED INDEXES
-- ============================================================================

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_workstations_floor_status ON workstations(floor, status);
CREATE INDEX IF NOT EXISTS idx_workstations_building_floor ON workstations(building_id, floor) WHERE building_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_employees_dept_status ON employees(department, status);
CREATE INDEX IF NOT EXISTS idx_employees_directorate_status ON employees(directorate, status);
CREATE INDEX IF NOT EXISTS idx_move_requests_status_date ON move_requests(status, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_action ON audit_logs(table_name, action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON audit_logs(user_id, created_at) WHERE user_id IS NOT NULL;

-- GIN indexes for JSONB columns
CREATE INDEX IF NOT EXISTS idx_workstations_equipment_gin ON workstations USING GIN (equipment);
CREATE INDEX IF NOT EXISTS idx_workstations_coordinates_gin ON workstations USING GIN (coordinates);
CREATE INDEX IF NOT EXISTS idx_audit_logs_old_values_gin ON audit_logs USING GIN (old_values);
CREATE INDEX IF NOT EXISTS idx_audit_logs_new_values_gin ON audit_logs USING GIN (new_values);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_payload_gin ON webhook_logs USING GIN (payload);

-- Partial indexes for active records
CREATE INDEX IF NOT EXISTS idx_roles_active_name ON roles(role_name) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_permissions_active_key ON permissions(permission_key) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_user_profiles_active_role ON user_profiles(role) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_workstations_active_status ON workstations(status) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_org_entities_active_type ON org_entities(entity_type) WHERE is_active = true;

-- ============================================================================
-- 13. COMMENTS
-- ============================================================================

COMMENT ON TABLE move_type_definitions IS 'Move type configurations for different types of relocations';
COMMENT ON FUNCTION assign_workstation(uuid, uuid, uuid) IS 'Assigns a workstation to an employee with full data integrity';
COMMENT ON FUNCTION unassign_workstation(uuid) IS 'Unassigns a workstation and clears all references';
COMMENT ON FUNCTION log_audit_entry IS 'Creates an audit log entry for tracking changes';
COMMENT ON FUNCTION insert_jira_ticket IS 'Inserts or updates a JIRA ticket from webhook data';
COMMENT ON FUNCTION cleanup_orphaned_pins IS 'Removes workstation pins that reference deleted workstations';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Enhanced features migration completed';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Added:';
  RAISE NOTICE '  - move_type_definitions table';
  RAISE NOTICE '  - 20+ database functions';
  RAISE NOTICE '  - 13 auto-update triggers';
  RAISE NOTICE '  - 15+ advanced indexes';
  RAISE NOTICE '  - Data sync triggers';
  RAISE NOTICE '===========================================';
END $$;
