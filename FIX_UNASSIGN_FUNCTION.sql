/*
  # Fix unassign_workstation Function Overload Conflict

  1. Problem
    - Multiple versions of unassign_workstation exist with different signatures
    - Causes ambiguity when calling with single parameter
    - PostgreSQL cannot determine which function to call

  2. Solution
    - Drop all existing versions of the function
    - Create single unified version with optional p_unassigned_by parameter
    - Ensure consistent function signature across database

  3. Changes
    - Drop function with all possible signatures
    - Recreate with standardized signature: (p_workstation_id uuid, p_unassigned_by text DEFAULT null)
    - Grant execute permissions to authenticated users
*/

-- Drop all existing versions of unassign_workstation
DROP FUNCTION IF EXISTS public.unassign_workstation(uuid);
DROP FUNCTION IF EXISTS public.unassign_workstation(uuid, text);
DROP FUNCTION IF EXISTS unassign_workstation(uuid);
DROP FUNCTION IF EXISTS unassign_workstation(uuid, text);

-- Create unified version with optional parameter
CREATE OR REPLACE FUNCTION public.unassign_workstation(
    p_workstation_id uuid,
    p_unassigned_by text DEFAULT null
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ws_code text;
  v_ws_status text;
  v_employee_code text;
  v_emp employees%ROWTYPE;
BEGIN
  -- Lock the workstation row and get its data
  SELECT code, status, employee_code
  INTO v_ws_code, v_ws_status, v_employee_code
  FROM workstations
  WHERE id = p_workstation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Workstation not found'
    );
  END IF;

  -- Check if workstation is currently assigned
  IF v_employee_code IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Workstation is not currently assigned'
    );
  END IF;

  -- Get employee info before unassigning
  SELECT * INTO v_emp
  FROM employees
  WHERE employee_code = v_employee_code;

  -- Unassign the workstation (clear all assignment fields)
  UPDATE workstations
  SET
    employee_code = NULL,
    assigned_user = NULL,
    assigned_team = NULL,
    status = 'vacant',
    updated_at = now()
  WHERE id = p_workstation_id;

  -- Log the unassignment in audit_logs
  INSERT INTO audit_logs (
    user_id,
    user_name,
    action,
    entity_type,
    entity_id,
    entity_name,
    changes
  ) VALUES (
    gen_random_uuid(),
    COALESCE(p_unassigned_by, 'system'),
    'unassign',
    'workstation',
    p_workstation_id::text,
    v_ws_code,
    jsonb_build_object(
      'workstation_id', p_workstation_id,
      'workstation_code', v_ws_code,
      'previous_employee_code', v_employee_code,
      'previous_employee_name', CASE WHEN v_emp.employee_code IS NOT NULL THEN v_emp.name || ' ' || v_emp.surname ELSE NULL END,
      'unassigned_by', COALESCE(p_unassigned_by, 'system')
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'workstation_id', p_workstation_id,
    'workstation_code', v_ws_code,
    'previous_employee', CASE WHEN v_emp.employee_code IS NOT NULL
      THEN jsonb_build_object(
        'id', v_emp.id,
        'name', v_emp.name || ' ' || v_emp.surname,
        'employee_code', v_emp.employee_code
      )
      ELSE null
    END
  );
END$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.unassign_workstation(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unassign_workstation(uuid, text) TO anon;
