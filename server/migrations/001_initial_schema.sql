-- PostgreSQL-Compatible Migration (No Supabase Dependencies)
-- Created from Supabase migrations with RLS and auth.users removed
-- This version works with plain PostgreSQL without Supabase

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- AUTH SYSTEM (Replaces Supabase Auth)
-- ============================================================================

-- Custom auth users table (replaces Supabase auth.users)
CREATE TABLE IF NOT EXISTS auth_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  encrypted_password text NOT NULL,
  email_confirmed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_users_email ON auth_users(email);

-- ============================================================================
-- ROLES & PERMISSIONS
-- ============================================================================

-- Roles table
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_name text UNIQUE NOT NULL,
  display_name text NOT NULL,
  description text,
  permissions text[] NOT NULL DEFAULT '{}',
  is_system_role boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_roles_name ON roles(role_name);

-- User profiles (extended user information)
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  surname text NOT NULL,
  role text NOT NULL DEFAULT 'employee',
  department text NOT NULL DEFAULT 'General',
  directorate text NOT NULL DEFAULT 'General',
  company_name text NOT NULL DEFAULT 'Company',
  position text NOT NULL DEFAULT 'Employee',
  employee_code text,
  phone_number text,
  father_name text,
  emergency_contact text,
  start_date date,
  gender text,
  status text NOT NULL DEFAULT 'active',
  is_active boolean NOT NULL DEFAULT true,
  requires_password_change boolean NOT NULL DEFAULT false,
  last_login_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);

-- User role assignments
CREATE TABLE IF NOT EXISTS user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth_users(id),
  assigned_at timestamptz DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE(user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_role_assignments_user ON user_role_assignments(user_id);

-- ============================================================================
-- EMPLOYEES
-- ============================================================================

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code text,
  email text UNIQUE NOT NULL,
  name text NOT NULL DEFAULT '',
  surname text NOT NULL DEFAULT '',
  father_name text,
  role text NOT NULL DEFAULT 'employee',
  workstation_number text,
  has_shared_workstation boolean DEFAULT false,
  position text NOT NULL DEFAULT 'Employee',
  team_code text,
  team_name text,
  unit_code text,
  unit_name text,
  department_code text,
  department text NOT NULL DEFAULT 'General',
  directorate_code text,
  directorate text NOT NULL DEFAULT 'General',
  company_code text,
  company_name text NOT NULL DEFAULT 'Company',
  office_location text,
  assigned_seat text,
  phone_number text,
  emergency_contact text,
  start_date date,
  gender text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(email);
CREATE INDEX IF NOT EXISTS idx_employees_code ON employees(employee_code) WHERE employee_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department);

-- ============================================================================
-- WORKSTATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS workstations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  type text NOT NULL DEFAULT 'standard',
  status text NOT NULL DEFAULT 'vacant',
  floor integer,
  zone text,
  building_id uuid,
  assigned_user uuid REFERENCES employees(id) ON DELETE SET NULL,
  employee_code text,
  employee_name text,
  coordinates jsonb,
  equipment jsonb DEFAULT '[]'::jsonb,
  notes text,
  is_shared boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workstations_code ON workstations(code);
CREATE INDEX IF NOT EXISTS idx_workstations_status ON workstations(status);
CREATE INDEX IF NOT EXISTS idx_workstations_floor ON workstations(floor) WHERE floor IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_workstations_assigned_user ON workstations(assigned_user) WHERE assigned_user IS NOT NULL;

-- Workstation types
CREATE TABLE IF NOT EXISTS workstation_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  icon text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Workstation assignments
CREATE TABLE IF NOT EXISTS workstation_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workstation_id uuid NOT NULL REFERENCES workstations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth_users(id),
  assigned_at timestamptz DEFAULT now(),
  unassigned_at timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workstation_assignments_workstation ON workstation_assignments(workstation_id);
CREATE INDEX IF NOT EXISTS idx_workstation_assignments_employee ON workstation_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_workstation_assignments_active ON workstation_assignments(is_active) WHERE is_active = true;

-- ============================================================================
-- BUILDINGS & FLOORS
-- ============================================================================

CREATE TABLE IF NOT EXISTS buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  address text,
  total_floors integer,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_buildings_code ON buildings(code);

CREATE TABLE IF NOT EXISTS floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  floor_number integer NOT NULL,
  name text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(building_id, floor_number)
);

CREATE INDEX IF NOT EXISTS idx_floors_building ON floors(building_id);

-- Floor maps
CREATE TABLE IF NOT EXISTS floor_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_id uuid NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  svg_data text,
  width integer,
  height integer,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_floor_maps_floor ON floor_maps(floor_id);

-- Floor zones
CREATE TABLE IF NOT EXISTS floor_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_map_id uuid NOT NULL REFERENCES floor_maps(id) ON DELETE CASCADE,
  name text NOT NULL,
  coordinates jsonb NOT NULL,
  color text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_floor_zones_floor_map ON floor_zones(floor_map_id);

-- Workstation pins
CREATE TABLE IF NOT EXISTS workstation_pins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_map_id uuid NOT NULL REFERENCES floor_maps(id) ON DELETE CASCADE,
  workstation_id uuid REFERENCES workstations(id) ON DELETE CASCADE,
  x integer NOT NULL,
  y integer NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workstation_pins_floor_map ON workstation_pins(floor_map_id);
CREATE INDEX IF NOT EXISTS idx_workstation_pins_workstation ON workstation_pins(workstation_id) WHERE workstation_id IS NOT NULL;

-- Room types
CREATE TABLE IF NOT EXISTS room_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  icon text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- ============================================================================
-- ORGANIZATION STRUCTURE
-- ============================================================================

CREATE TABLE IF NOT EXISTS org_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  parent_id uuid REFERENCES org_entities(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(entity_type, code)
);

CREATE INDEX IF NOT EXISTS idx_org_entities_type ON org_entities(entity_type);
CREATE INDEX IF NOT EXISTS idx_org_entities_code ON org_entities(code);
CREATE INDEX IF NOT EXISTS idx_org_entities_parent ON org_entities(parent_id) WHERE parent_id IS NOT NULL;

-- ============================================================================
-- MOVE PLANNING
-- ============================================================================

CREATE TABLE IF NOT EXISTS move_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_type text NOT NULL,
  entity_name text,
  target_location text,
  scheduled_date date,
  status text NOT NULL DEFAULT 'planned',
  priority text NOT NULL DEFAULT 'medium',
  notes text,
  requested_by uuid REFERENCES auth_users(id),
  approved_by uuid REFERENCES auth_users(id),
  completed_by uuid REFERENCES auth_users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_move_requests_status ON move_requests(status);
CREATE INDEX IF NOT EXISTS idx_move_requests_date ON move_requests(scheduled_date) WHERE scheduled_date IS NOT NULL;

CREATE TABLE IF NOT EXISTS move_request_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  move_request_id uuid NOT NULL REFERENCES move_requests(id) ON DELETE CASCADE,
  item_type text NOT NULL,
  item_id uuid,
  from_location text,
  to_location text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_move_request_items_move_request ON move_request_items(move_request_id);

-- ============================================================================
-- JIRA INTEGRATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS jira_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL,
  email text NOT NULL,
  api_token text NOT NULL,
  project_key text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jira_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_key text UNIQUE NOT NULL,
  ticket_link text,
  status text,
  summary text,
  description text,
  assignee text,
  priority text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jira_tickets_key ON jira_tickets(ticket_key);
CREATE INDEX IF NOT EXISTS idx_jira_tickets_status ON jira_tickets(status) WHERE status IS NOT NULL;

CREATE TABLE IF NOT EXISTS webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'received',
  error_message text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_event_type ON webhook_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created_at ON webhook_logs(created_at);

-- ============================================================================
-- AUDIT & SECURITY
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth_users(id),
  user_email text,
  action text NOT NULL,
  table_name text NOT NULL,
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_table ON audit_logs(table_name);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS user_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth_users(id),
  activity_type text NOT NULL,
  details jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_log_user ON user_activity_log(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_activity_log_created_at ON user_activity_log(created_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  token text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens(user_id);

CREATE TABLE IF NOT EXISTS receptionist_floor_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  floor_id uuid NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth_users(id),
  assigned_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  is_active boolean DEFAULT true,
  UNIQUE(user_id, floor_id)
);

CREATE INDEX IF NOT EXISTS idx_receptionist_floor_assignments_user ON receptionist_floor_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_receptionist_floor_assignments_floor ON receptionist_floor_assignments(floor_id);

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- Insert default roles
INSERT INTO roles (role_name, display_name, description, is_system_role, permissions)
VALUES
  ('admin', 'Administrator', 'Full system access', true, ARRAY['*']),
  ('hr_manager', 'HR Manager', 'Human resources management', true, ARRAY['users:manage', 'employees:manage']),
  ('facility_manager', 'Facility Manager', 'Building and workspace management', true, ARRAY['workstations:manage', 'buildings:manage', 'floor_maps:manage']),
  ('receptionist', 'Receptionist', 'Front desk operations', true, ARRAY['directory:read', 'workstations:read']),
  ('employee', 'Employee', 'Standard employee access', true, ARRAY['directory:read'])
ON CONFLICT (role_name) DO NOTHING;

-- Insert default workstation types
INSERT INTO workstation_types (name, description, icon)
VALUES
  ('standard', 'Standard desk workstation', 'desk'),
  ('standing', 'Standing desk workstation', 'standing-desk'),
  ('shared', 'Shared hot-desk', 'users'),
  ('meeting', 'Meeting room', 'meeting'),
  ('private', 'Private office', 'door-closed')
ON CONFLICT (name) DO NOTHING;

-- Insert default room types
INSERT INTO room_types (name, description, icon)
VALUES
  ('office', 'Open office area', 'building'),
  ('meeting', 'Meeting room', 'meeting'),
  ('conference', 'Conference room', 'presentation'),
  ('kitchen', 'Kitchen/break room', 'coffee'),
  ('storage', 'Storage room', 'archive')
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- ADDITIONAL TABLES (Missing from initial migration)
-- ============================================================================

-- Permissions table
CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  permission_key text UNIQUE NOT NULL,
  display_name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'general',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_permissions_key ON permissions(permission_key);
CREATE INDEX IF NOT EXISTS idx_permissions_category ON permissions(category);

-- Organization hierarchy (for org tree relationships)
CREATE TABLE IF NOT EXISTS org_hierarchy (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES org_entities(id) ON DELETE CASCADE,
  child_id uuid NOT NULL REFERENCES org_entities(id) ON DELETE CASCADE,
  relationship_type text DEFAULT 'parent-child',
  level integer DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  UNIQUE(parent_id, child_id)
);

CREATE INDEX IF NOT EXISTS idx_org_hierarchy_parent ON org_hierarchy(parent_id);
CREATE INDEX IF NOT EXISTS idx_org_hierarchy_child ON org_hierarchy(child_id);

-- Rename history (track org entity renames)
CREATE TABLE IF NOT EXISTS rename_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES org_entities(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  old_code text NOT NULL,
  old_name text NOT NULL,
  new_code text NOT NULL,
  new_name text NOT NULL,
  renamed_by text NOT NULL,
  renamed_at timestamptz DEFAULT now(),
  reason text
);

CREATE INDEX IF NOT EXISTS idx_rename_history_entity ON rename_history(entity_id);
CREATE INDEX IF NOT EXISTS idx_rename_history_renamed_at ON rename_history(renamed_at);

-- PDF Maps (for PDF floor plan overlays)
CREATE TABLE IF NOT EXISTS pdf_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id text NOT NULL,
  floor_id text NOT NULL,
  pdf_url text NOT NULL,
  file_name text NOT NULL,
  page_number integer DEFAULT 1 CHECK (page_number > 0),
  opacity numeric(3,2) DEFAULT 0.50 CHECK (opacity >= 0.1 AND opacity <= 1.0),
  scale_factor numeric(4,2) DEFAULT 1.0 CHECK (scale_factor > 0),
  offset_x integer DEFAULT 0,
  offset_y integer DEFAULT 0,
  rotation integer DEFAULT 0 CHECK (rotation IN (0, 90, 180, 270)),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pdf_maps_building ON pdf_maps(building_id);
CREATE INDEX IF NOT EXISTS idx_pdf_maps_floor ON pdf_maps(floor_id);

-- Enhanced audit_logs with undo support
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS is_undoable boolean DEFAULT false;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS undo_status text DEFAULT 'not_applicable';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS undo_deadline timestamptz;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS undone_at timestamptz;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS undone_by uuid REFERENCES auth_users(id);

-- View for undoable audit entries
CREATE OR REPLACE VIEW undoable_audit_entries AS
SELECT
  *,
  CASE
    WHEN undo_status = 'available' AND undo_deadline > now() THEN true
    ELSE false
  END AS can_undo_now
FROM audit_logs
WHERE is_undoable = true;

-- Insert default permissions
INSERT INTO permissions (permission_key, display_name, description, category)
VALUES
  ('users:read', 'View Users', 'View user information', 'users'),
  ('users:create', 'Create Users', 'Create new users', 'users'),
  ('users:update', 'Update Users', 'Update user information', 'users'),
  ('users:delete', 'Delete Users', 'Delete users', 'users'),
  ('employees:read', 'View Employees', 'View employee directory', 'employees'),
  ('employees:manage', 'Manage Employees', 'Create, update, delete employees', 'employees'),
  ('workstations:read', 'View Workstations', 'View workstation information', 'workstations'),
  ('workstations:manage', 'Manage Workstations', 'Manage workstation assignments', 'workstations'),
  ('buildings:read', 'View Buildings', 'View building information', 'buildings'),
  ('buildings:manage', 'Manage Buildings', 'Manage buildings and floors', 'buildings'),
  ('floor_maps:read', 'View Floor Maps', 'View floor plan maps', 'floor_maps'),
  ('floor_maps:manage', 'Manage Floor Maps', 'Upload and edit floor maps', 'floor_maps'),
  ('directory:read', 'View Directory', 'Access employee directory search', 'directory')
ON CONFLICT (permission_key) DO NOTHING;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE auth_users IS 'Custom user authentication table (replaces Supabase auth.users)';
COMMENT ON TABLE user_profiles IS 'Extended user profile information';
COMMENT ON TABLE employees IS 'Employee directory with organizational details';
COMMENT ON TABLE workstations IS 'Workstation inventory and assignments';
COMMENT ON TABLE buildings IS 'Building information';
COMMENT ON TABLE floors IS 'Floor information per building';
COMMENT ON TABLE floor_maps IS 'Floor plan images and data';
COMMENT ON TABLE org_entities IS 'Organizational structure entities';
COMMENT ON TABLE org_hierarchy IS 'Organization hierarchy relationships';
COMMENT ON TABLE rename_history IS 'Track organization entity renames';
COMMENT ON TABLE move_requests IS 'Move planning requests';
COMMENT ON TABLE jira_tickets IS 'JIRA ticket tracking';
COMMENT ON TABLE audit_logs IS 'System audit trail';
COMMENT ON TABLE permissions IS 'System permissions definitions';
COMMENT ON TABLE pdf_maps IS 'PDF floor plan overlays';

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Log migration completion
DO $$
BEGIN
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'PostgreSQL migration completed successfully';
  RAISE NOTICE '===========================================';
  RAISE NOTICE 'Schema created without Supabase dependencies';
  RAISE NOTICE 'Tables created: 29';
  RAISE NOTICE 'Indexes created: 50+';
  RAISE NOTICE 'Default data inserted';
  RAISE NOTICE 'Views created: 1 (undoable_audit_entries)';
  RAISE NOTICE '===========================================';
END $$;
