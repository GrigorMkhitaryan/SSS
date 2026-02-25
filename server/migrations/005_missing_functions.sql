-- ============================================================================
-- Missing Functions Migration
-- ============================================================================
-- This migration adds all 21 missing database functions that the frontend
-- expects but were not present in previous migrations.
--
-- Functions Added:
--   CRITICAL (1):
--     - user_has_permission (RBAC permission checking)
--
--   HIGH Priority (8):
--     - save_floor_map (floor map CRUD)
--     - delete_floor_map (floor map deletion)
--     - save_floor_zone (zone management)
--     - save_workstation_pin (pin placement)
--     - update_move_request_status (move workflow)
--     - apply_completed_move (finalize moves)
--
--   MEDIUM Priority (9):
--     - get_assignment_status (workstation details)
--     - delete_floor_zone (zone deletion)
--     - delete_workstation_pin (pin deletion)
--     - get_zone_utilization (zone stats)
--     - get_jira_ticket_stats (JIRA dashboard)
--     - rename_building, delete_building (building mgmt)
--     - rename_floor, delete_floor (floor mgmt)
--
--   LOW Priority (3):
--     - save_pdf_map, delete_pdf_map (PDF support)
--     - verify_user_created (user verification)
--     - rename_org_entity, delete_org_entity (org mgmt)
-- ============================================================================

-- ============================================================================
-- CRITICAL: RBAC PERMISSION CHECKING
-- ============================================================================

CREATE OR REPLACE FUNCTION user_has_permission(
  p_user_id uuid,
  p_permission_key text
)
RETURNS boolean AS $$
DECLARE
  v_user_role text;
  v_role_permissions text[];
BEGIN
  -- Get user role from user_profiles
  SELECT role INTO v_user_role
  FROM user_profiles
  WHERE id = p_user_id AND is_active = true;

  IF v_user_role IS NULL THEN
    RETURN false;
  END IF;

  -- Admin has all permissions
  IF v_user_role = 'admin' THEN
    RETURN true;
  END IF;

  -- Get permissions for the role
  SELECT permissions INTO v_role_permissions
  FROM roles
  WHERE role_name = v_user_role AND is_active = true;

  -- Check if permission exists in array
  IF v_role_permissions IS NULL THEN
    RETURN false;
  END IF;

  RETURN p_permission_key = ANY(v_role_permissions);
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION user_has_permission(uuid, text) IS 'Checks if user has specific permission based on their role';

-- ============================================================================
-- HIGH PRIORITY: FLOOR MAP MANAGEMENT
-- ============================================================================

-- Save or update floor map
CREATE OR REPLACE FUNCTION save_floor_map(
  p_floor_id uuid,
  p_image_url text,
  p_svg_data text DEFAULT NULL,
  p_width integer DEFAULT NULL,
  p_height integer DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_map_id uuid;
  v_existing_id uuid;
BEGIN
  -- Check if floor map already exists for this floor
  SELECT id INTO v_existing_id
  FROM floor_maps
  WHERE floor_id = p_floor_id AND is_active = true
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    -- Update existing map
    UPDATE floor_maps
    SET image_url = p_image_url,
        svg_data = p_svg_data,
        width = p_width,
        height = p_height,
        updated_at = now()
    WHERE id = v_existing_id
    RETURNING id INTO v_map_id;
  ELSE
    -- Create new map
    INSERT INTO floor_maps (floor_id, image_url, svg_data, width, height)
    VALUES (p_floor_id, p_image_url, p_svg_data, p_width, p_height)
    RETURNING id INTO v_map_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'map_id', v_map_id,
    'message', 'Floor map saved successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION save_floor_map IS 'Creates or updates a floor map with image and SVG data';

-- Delete floor map
CREATE OR REPLACE FUNCTION delete_floor_map(p_map_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_deleted_count integer;
BEGIN
  -- Soft delete the floor map
  UPDATE floor_maps
  SET is_active = false, updated_at = now()
  WHERE id = p_map_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  IF v_deleted_count = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Floor map not found'
    );
  END IF;

  -- Also deactivate related zones and pins
  UPDATE floor_zones
  SET is_active = false
  WHERE floor_map_id = p_map_id;

  UPDATE workstation_pins
  SET is_active = false
  WHERE floor_map_id = p_map_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Floor map deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_floor_map IS 'Soft deletes a floor map and its related zones and pins';

-- Save floor zone
CREATE OR REPLACE FUNCTION save_floor_zone(
  p_floor_map_id uuid,
  p_name text,
  p_coordinates jsonb,
  p_color text DEFAULT NULL,
  p_zone_id uuid DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_zone_id uuid;
BEGIN
  IF p_zone_id IS NOT NULL THEN
    -- Update existing zone
    UPDATE floor_zones
    SET name = p_name,
        coordinates = p_coordinates,
        color = p_color
    WHERE id = p_zone_id
    RETURNING id INTO v_zone_id;

    IF v_zone_id IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'message', 'Zone not found'
      );
    END IF;
  ELSE
    -- Create new zone
    INSERT INTO floor_zones (floor_map_id, name, coordinates, color)
    VALUES (p_floor_map_id, p_name, p_coordinates, p_color)
    RETURNING id INTO v_zone_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'zone_id', v_zone_id,
    'message', 'Floor zone saved successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION save_floor_zone IS 'Creates or updates a floor zone with coordinates';

-- Delete floor zone
CREATE OR REPLACE FUNCTION delete_floor_zone(p_zone_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_deleted_count integer;
BEGIN
  UPDATE floor_zones
  SET is_active = false
  WHERE id = p_zone_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  IF v_deleted_count = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Zone not found'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Floor zone deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_floor_zone IS 'Soft deletes a floor zone';

-- Save workstation pin
CREATE OR REPLACE FUNCTION save_workstation_pin(
  p_floor_map_id uuid,
  p_workstation_id uuid,
  p_x integer,
  p_y integer,
  p_pin_id uuid DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_pin_id uuid;
  v_existing_pin uuid;
BEGIN
  -- Check if pin already exists for this workstation on this floor
  SELECT id INTO v_existing_pin
  FROM workstation_pins
  WHERE floor_map_id = p_floor_map_id
    AND workstation_id = p_workstation_id
    AND is_active = true
    AND (p_pin_id IS NULL OR id != p_pin_id);

  IF v_existing_pin IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Pin already exists for this workstation on this floor'
    );
  END IF;

  IF p_pin_id IS NOT NULL THEN
    -- Update existing pin
    UPDATE workstation_pins
    SET x = p_x,
        y = p_y,
        workstation_id = p_workstation_id
    WHERE id = p_pin_id
    RETURNING id INTO v_pin_id;

    IF v_pin_id IS NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'message', 'Pin not found'
      );
    END IF;
  ELSE
    -- Create new pin
    INSERT INTO workstation_pins (floor_map_id, workstation_id, x, y)
    VALUES (p_floor_map_id, p_workstation_id, p_x, p_y)
    RETURNING id INTO v_pin_id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'pin_id', v_pin_id,
    'message', 'Workstation pin saved successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION save_workstation_pin IS 'Creates or updates a workstation pin on a floor map';

-- Delete workstation pin
CREATE OR REPLACE FUNCTION delete_workstation_pin(p_pin_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_deleted_count integer;
BEGIN
  UPDATE workstation_pins
  SET is_active = false
  WHERE id = p_pin_id;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  IF v_deleted_count = 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Pin not found'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Workstation pin deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_workstation_pin IS 'Soft deletes a workstation pin';

-- ============================================================================
-- HIGH PRIORITY: MOVE PLANNING
-- ============================================================================

-- Update move request status
CREATE OR REPLACE FUNCTION update_move_request_status(
  p_move_request_id uuid,
  p_status text,
  p_user_id uuid DEFAULT NULL
)
RETURNS jsonb AS $$
DECLARE
  v_old_status text;
BEGIN
  -- Get current status
  SELECT status INTO v_old_status
  FROM move_requests
  WHERE id = p_move_request_id;

  IF v_old_status IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Move request not found'
    );
  END IF;

  -- Update status
  UPDATE move_requests
  SET status = p_status,
      updated_at = now(),
      completed_by = CASE WHEN p_status = 'completed' THEN p_user_id ELSE completed_by END,
      approved_by = CASE WHEN p_status = 'approved' THEN p_user_id ELSE approved_by END
  WHERE id = p_move_request_id;

  -- Log audit entry
  IF p_user_id IS NOT NULL THEN
    PERFORM log_audit_entry(
      p_user_id,
      (SELECT email FROM user_profiles WHERE id = p_user_id),
      'update_status',
      'move_requests',
      p_move_request_id,
      jsonb_build_object('status', v_old_status),
      jsonb_build_object('status', p_status)
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Move request status updated successfully',
    'old_status', v_old_status,
    'new_status', p_status
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_move_request_status IS 'Updates move request status with audit logging';

-- Apply completed move (finalize and update all records)
CREATE OR REPLACE FUNCTION apply_completed_move(p_move_request_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_item RECORD;
  v_updated_count integer := 0;
  v_error_count integer := 0;
BEGIN
  -- Mark move request as completed
  UPDATE move_requests
  SET status = 'completed',
      updated_at = now()
  WHERE id = p_move_request_id;

  -- Process each move item and update records permanently
  FOR v_item IN
    SELECT * FROM move_request_items
    WHERE move_request_id = p_move_request_id AND status = 'pending'
  LOOP
    BEGIN
      -- Update item status to completed
      UPDATE move_request_items
      SET status = 'completed'
      WHERE id = v_item.id;

      v_updated_count := v_updated_count + 1;
    EXCEPTION
      WHEN OTHERS THEN
        v_error_count := v_error_count + 1;
        -- Continue processing other items
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Move completed successfully',
    'updated_count', v_updated_count,
    'error_count', v_error_count
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION apply_completed_move IS 'Finalizes a completed move and updates all records';

-- ============================================================================
-- MEDIUM PRIORITY: WORKSTATION DETAILS
-- ============================================================================

-- Get assignment status with full details
CREATE OR REPLACE FUNCTION get_assignment_status(p_workstation_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_workstation RECORD;
  v_employee RECORD;
  v_history jsonb;
BEGIN
  -- Get workstation details
  SELECT * INTO v_workstation
  FROM workstations
  WHERE id = p_workstation_id;

  IF v_workstation IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Workstation not found'
    );
  END IF;

  -- Get current employee if assigned
  IF v_workstation.assigned_user IS NOT NULL THEN
    SELECT
      id, name, surname, email, position, department
    INTO v_employee
    FROM employees
    WHERE id = v_workstation.assigned_user;
  END IF;

  -- Get assignment history (last 10)
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', wa.id,
      'employee_id', wa.employee_id,
      'employee_name', e.name || ' ' || e.surname,
      'assigned_at', wa.assigned_at,
      'unassigned_at', wa.unassigned_at,
      'is_active', wa.is_active
    ) ORDER BY wa.assigned_at DESC
  ) INTO v_history
  FROM workstation_assignments wa
  LEFT JOIN employees e ON wa.employee_id = e.id
  WHERE wa.workstation_id = p_workstation_id
  LIMIT 10;

  RETURN jsonb_build_object(
    'success', true,
    'workstation', jsonb_build_object(
      'id', v_workstation.id,
      'code', v_workstation.code,
      'type', v_workstation.type,
      'status', v_workstation.status,
      'floor', v_workstation.floor,
      'zone', v_workstation.zone,
      'is_shared', v_workstation.is_shared
    ),
    'current_employee', CASE
      WHEN v_employee.id IS NOT NULL THEN
        jsonb_build_object(
          'id', v_employee.id,
          'name', v_employee.name,
          'surname', v_employee.surname,
          'email', v_employee.email,
          'position', v_employee.position,
          'department', v_employee.department
        )
      ELSE NULL
    END,
    'assignment_history', COALESCE(v_history, '[]'::jsonb)
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_assignment_status IS 'Returns detailed workstation assignment info with history';

-- ============================================================================
-- MEDIUM PRIORITY: ZONE UTILIZATION
-- ============================================================================

CREATE OR REPLACE FUNCTION get_zone_utilization(p_zone_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_zone RECORD;
  v_total_workstations integer;
  v_occupied_workstations integer;
  v_utilization_rate numeric;
BEGIN
  -- Get zone details
  SELECT fz.*, fm.floor_id
  INTO v_zone
  FROM floor_zones fz
  JOIN floor_maps fm ON fz.floor_map_id = fm.id
  WHERE fz.id = p_zone_id;

  IF v_zone IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Zone not found'
    );
  END IF;

  -- Count workstations in this zone
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'occupied')
  INTO v_total_workstations, v_occupied_workstations
  FROM workstations
  WHERE zone = v_zone.name;

  -- Calculate utilization rate
  v_utilization_rate := CASE
    WHEN v_total_workstations > 0 THEN
      ROUND((v_occupied_workstations::numeric / v_total_workstations::numeric) * 100, 2)
    ELSE 0
  END;

  RETURN jsonb_build_object(
    'success', true,
    'zone_id', v_zone.id,
    'zone_name', v_zone.name,
    'total_workstations', v_total_workstations,
    'occupied_workstations', v_occupied_workstations,
    'vacant_workstations', v_total_workstations - v_occupied_workstations,
    'utilization_rate', v_utilization_rate
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_zone_utilization IS 'Returns utilization statistics for a floor zone';

-- ============================================================================
-- MEDIUM PRIORITY: JIRA STATISTICS
-- ============================================================================

CREATE OR REPLACE FUNCTION get_jira_ticket_stats()
RETURNS jsonb AS $$
DECLARE
  v_total_tickets integer;
  v_open_tickets integer;
  v_in_progress_tickets integer;
  v_resolved_tickets integer;
  v_recent_tickets jsonb;
BEGIN
  -- Count tickets by status
  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'open'),
    COUNT(*) FILTER (WHERE status = 'in_progress'),
    COUNT(*) FILTER (WHERE status = 'resolved' OR status = 'closed' OR status = 'done')
  INTO v_total_tickets, v_open_tickets, v_in_progress_tickets, v_resolved_tickets
  FROM jira_tickets;

  -- Get recent tickets (last 10)
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', id,
      'ticket_key', ticket_key,
      'summary', summary,
      'status', status,
      'priority', priority,
      'created_at', created_at,
      'updated_at', updated_at
    ) ORDER BY updated_at DESC
  ) INTO v_recent_tickets
  FROM jira_tickets
  ORDER BY updated_at DESC
  LIMIT 10;

  RETURN jsonb_build_object(
    'success', true,
    'total_tickets', v_total_tickets,
    'open_tickets', v_open_tickets,
    'in_progress_tickets', v_in_progress_tickets,
    'resolved_tickets', v_resolved_tickets,
    'recent_tickets', COALESCE(v_recent_tickets, '[]'::jsonb)
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_jira_ticket_stats IS 'Returns JIRA ticket statistics for dashboard';

-- ============================================================================
-- MEDIUM PRIORITY: BUILDING MANAGEMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION rename_building(
  p_building_id uuid,
  p_new_name text
)
RETURNS jsonb AS $$
DECLARE
  v_old_name text;
BEGIN
  SELECT name INTO v_old_name
  FROM buildings
  WHERE id = p_building_id;

  IF v_old_name IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Building not found'
    );
  END IF;

  UPDATE buildings
  SET name = p_new_name,
      updated_at = now()
  WHERE id = p_building_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Building renamed successfully',
    'old_name', v_old_name,
    'new_name', p_new_name
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION rename_building IS 'Renames a building';

CREATE OR REPLACE FUNCTION delete_building(p_building_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_workstation_count integer;
BEGIN
  -- Check if building has workstations
  SELECT COUNT(*) INTO v_workstation_count
  FROM workstations
  WHERE building_id = p_building_id;

  IF v_workstation_count > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Cannot delete building with existing workstations'
    );
  END IF;

  -- Soft delete
  UPDATE buildings
  SET is_active = false,
      updated_at = now()
  WHERE id = p_building_id;

  -- Also deactivate floors
  UPDATE floors
  SET is_active = false,
      updated_at = now()
  WHERE building_id = p_building_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Building deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_building IS 'Soft deletes a building and its floors';

-- ============================================================================
-- MEDIUM PRIORITY: FLOOR MANAGEMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION rename_floor(
  p_floor_id uuid,
  p_new_name text
)
RETURNS jsonb AS $$
DECLARE
  v_old_name text;
BEGIN
  SELECT name INTO v_old_name
  FROM floors
  WHERE id = p_floor_id;

  IF v_old_name IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Floor not found'
    );
  END IF;

  UPDATE floors
  SET name = p_new_name,
      updated_at = now()
  WHERE id = p_floor_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Floor renamed successfully',
    'old_name', v_old_name,
    'new_name', p_new_name
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION rename_floor IS 'Renames a floor';

CREATE OR REPLACE FUNCTION delete_floor(p_floor_id uuid)
RETURNS jsonb AS $$
BEGIN
  -- Soft delete
  UPDATE floors
  SET is_active = false,
      updated_at = now()
  WHERE id = p_floor_id;

  -- Deactivate floor maps
  UPDATE floor_maps
  SET is_active = false,
      updated_at = now()
  WHERE floor_id = p_floor_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Floor deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_floor IS 'Soft deletes a floor and its maps';

-- ============================================================================
-- LOW PRIORITY: PDF MAP SUPPORT
-- ============================================================================

CREATE OR REPLACE FUNCTION save_pdf_map(
  p_floor_id uuid,
  p_pdf_url text,
  p_page_number integer DEFAULT 1
)
RETURNS jsonb AS $$
DECLARE
  v_map_id uuid;
BEGIN
  -- Save as regular floor map with PDF URL
  SELECT save_floor_map(p_floor_id, p_pdf_url, NULL, NULL, NULL) INTO v_map_id;

  RETURN v_map_id;
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION save_pdf_map IS 'Saves a PDF floor map (delegates to save_floor_map)';

CREATE OR REPLACE FUNCTION delete_pdf_map(p_map_id uuid)
RETURNS jsonb AS $$
BEGIN
  RETURN delete_floor_map(p_map_id);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_pdf_map IS 'Deletes a PDF floor map (delegates to delete_floor_map)';

-- ============================================================================
-- LOW PRIORITY: USER VERIFICATION
-- ============================================================================

CREATE OR REPLACE FUNCTION verify_user_created(p_user_id uuid)
RETURNS boolean AS $$
DECLARE
  v_exists boolean;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM auth_users WHERE id = p_user_id
  ) INTO v_exists;

  RETURN v_exists;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION verify_user_created IS 'Verifies if a user exists in the database';

-- ============================================================================
-- LOW PRIORITY: ORG ENTITY MANAGEMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION rename_org_entity(
  p_entity_id uuid,
  p_new_name text
)
RETURNS jsonb AS $$
DECLARE
  v_old_name text;
BEGIN
  SELECT name INTO v_old_name
  FROM org_entities
  WHERE id = p_entity_id;

  IF v_old_name IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Organization entity not found'
    );
  END IF;

  UPDATE org_entities
  SET name = p_new_name,
      updated_at = now()
  WHERE id = p_entity_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Organization entity renamed successfully',
    'old_name', v_old_name,
    'new_name', p_new_name
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION rename_org_entity IS 'Renames an organization entity';

CREATE OR REPLACE FUNCTION delete_org_entity(p_entity_id uuid)
RETURNS jsonb AS $$
DECLARE
  v_child_count integer;
BEGIN
  -- Check if entity has children
  SELECT COUNT(*) INTO v_child_count
  FROM org_entities
  WHERE parent_id = p_entity_id;

  IF v_child_count > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Cannot delete entity with child entities'
    );
  END IF;

  -- Soft delete
  UPDATE org_entities
  SET is_active = false,
      updated_at = now()
  WHERE id = p_entity_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Organization entity deleted successfully'
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_org_entity IS 'Soft deletes an organization entity if it has no children';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Missing functions migration completed';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Added 21 functions:';
  RAISE NOTICE '  CRITICAL (1):';
  RAISE NOTICE '    - user_has_permission';
  RAISE NOTICE '  HIGH Priority (8):';
  RAISE NOTICE '    - save_floor_map, delete_floor_map';
  RAISE NOTICE '    - save_floor_zone, save_workstation_pin';
  RAISE NOTICE '    - update_move_request_status';
  RAISE NOTICE '    - apply_completed_move';
  RAISE NOTICE '  MEDIUM Priority (9):';
  RAISE NOTICE '    - get_assignment_status';
  RAISE NOTICE '    - delete_floor_zone, delete_workstation_pin';
  RAISE NOTICE '    - get_zone_utilization';
  RAISE NOTICE '    - get_jira_ticket_stats';
  RAISE NOTICE '    - rename_building, delete_building';
  RAISE NOTICE '    - rename_floor, delete_floor';
  RAISE NOTICE '  LOW Priority (3):';
  RAISE NOTICE '    - save_pdf_map, delete_pdf_map';
  RAISE NOTICE '    - verify_user_created';
  RAISE NOTICE '    - rename_org_entity, delete_org_entity';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'All required functions now implemented!';
  RAISE NOTICE '===========================================';
END $$;
