/*
  # Add Realtime Notification Triggers

  1. Functions
    - notify_change() - Generic function to emit notifications

  2. Triggers
    - Employees table notifications
    - Workstations table notifications
    - Move requests table notifications
    - Floor maps table notifications
    - Buildings table notifications
    - Floors table notifications
*/

-- Generic notification function
CREATE OR REPLACE FUNCTION notify_change()
RETURNS TRIGGER AS $$
DECLARE
  notification JSON;
BEGIN
  IF TG_OP = 'DELETE' THEN
    notification = json_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'data', row_to_json(OLD)
    );
    PERFORM pg_notify(TG_TABLE_SCHEMA || ':' || TG_TABLE_NAME, notification::text);
    RETURN OLD;
  ELSE
    notification = json_build_object(
      'type', TG_OP,
      'table', TG_TABLE_NAME,
      'data', row_to_json(NEW)
    );
    PERFORM pg_notify(TG_TABLE_SCHEMA || ':' || TG_TABLE_NAME, notification::text);
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Employees notifications
DROP TRIGGER IF EXISTS employees_notify ON employees;
CREATE TRIGGER employees_notify
  AFTER INSERT OR UPDATE OR DELETE ON employees
  FOR EACH ROW EXECUTE FUNCTION notify_change();

-- Workstations notifications
DROP TRIGGER IF EXISTS workstations_notify ON workstations;
CREATE TRIGGER workstations_notify
  AFTER INSERT OR UPDATE OR DELETE ON workstations
  FOR EACH ROW EXECUTE FUNCTION notify_change();

-- Move requests notifications
DROP TRIGGER IF EXISTS move_requests_notify ON move_requests;
CREATE TRIGGER move_requests_notify
  AFTER INSERT OR UPDATE OR DELETE ON move_requests
  FOR EACH ROW EXECUTE FUNCTION notify_change();

-- Floor maps notifications
DROP TRIGGER IF EXISTS floor_maps_notify ON floor_maps;
CREATE TRIGGER floor_maps_notify
  AFTER INSERT OR UPDATE OR DELETE ON floor_maps
  FOR EACH ROW EXECUTE FUNCTION notify_change();

-- Buildings notifications
DROP TRIGGER IF EXISTS buildings_notify ON buildings;
CREATE TRIGGER buildings_notify
  AFTER INSERT OR UPDATE OR DELETE ON buildings
  FOR EACH ROW EXECUTE FUNCTION notify_change();

-- Floors notifications
DROP TRIGGER IF EXISTS floors_notify ON floors;
CREATE TRIGGER floors_notify
  AFTER INSERT OR UPDATE OR DELETE ON floors
  FOR EACH ROW EXECUTE FUNCTION notify_change();
