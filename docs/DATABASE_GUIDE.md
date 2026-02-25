# DGSpace Management System - Database Guide

## 🗄️ Database Architecture Overview

The DGSpace Management System supports both **localStorage** (client-side) and **Supabase** (cloud database) for data persistence. This hybrid approach allows for easy development and testing while providing enterprise-grade scalability.

## 🏗️ Database Schema

### **Core Tables**

#### **employees**
Primary table for storing employee information and organizational hierarchy.

```sql
CREATE TABLE employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code text UNIQUE NOT NULL,
  name text NOT NULL,
  surname text NOT NULL,
  father_name text,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'employee',
  workstation_number text,
  has_shared_workstation boolean DEFAULT false,
  position text NOT NULL,
  team_code text,
  team_name text,
  unit_code text,
  unit_name text,
  department_code text,
  department text NOT NULL,
  directorate_code text,
  directorate text NOT NULL,
  company_code text,
  company_name text NOT NULL,
  office_location text,
  assigned_seat text,
  status text DEFAULT 'active',
  phone_number text,
  emergency_contact text,
  start_date date,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

**Key Features:**
- Unique employee codes and email addresses
- Organizational hierarchy (Company → Directorate → Department → Unit → Team)
- Workstation assignment tracking
- Status management (active, inactive, on-leave, maternity-leave)
- Automatic timestamps for audit trails

#### **workstations**
Table for managing physical workspaces and their assignments.

```sql
CREATE TABLE workstations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  x_position integer NOT NULL DEFAULT 0,
  y_position integer NOT NULL DEFAULT 0,
  width integer NOT NULL DEFAULT 60,
  height integer NOT NULL DEFAULT 40,
  zone text NOT NULL,
  floor text NOT NULL,
  building text NOT NULL,
  status text DEFAULT 'vacant',
  assigned_user text,
  assigned_team text,
  type text DEFAULT 'fixed',
  room_number text,
  room_type text,
  employee_code text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

**Key Features:**
- Unique workstation codes
- Spatial positioning for floor map visualization
- Hierarchical location (Building → Floor → Zone)
- Status tracking (occupied/vacant)
- Assignment relationships with employees

#### **buildings**
Master table for building information.

```sql
CREATE TABLE buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

#### **floors**
Table for floor information within buildings.

```sql
CREATE TABLE floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  building_id uuid NOT NULL REFERENCES buildings(id),
  image_path text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

#### **zones**
Table for zone definitions within floors.

```sql
CREATE TABLE zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text DEFAULT '#3B82F6',
  floor_id uuid NOT NULL REFERENCES floors(id),
  building_id uuid NOT NULL REFERENCES buildings(id),
  coordinates jsonb DEFAULT '[]',
  zone_type text DEFAULT 'department',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

#### **move_requests**
Table for managing employee relocation planning.

```sql
CREATE TABLE move_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  entity_id text NOT NULL,
  entity_name text NOT NULL,
  current_location text,
  target_workstation_id uuid REFERENCES workstations(id),
  target_workstation_code text NOT NULL,
  scheduled_date date NOT NULL,
  reason text NOT NULL,
  status text DEFAULT 'planned',
  priority text DEFAULT 'medium',
  requested_by text NOT NULL,
  requested_date date DEFAULT CURRENT_DATE,
  approved_by text,
  approved_date date,
  notes text,
  affected_employees jsonb DEFAULT '[]',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

#### **floor_assignments**
Table for managing receptionist floor access assignments.

```sql
CREATE TABLE floor_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id),
  building_id text NOT NULL,
  floor_id text NOT NULL,
  assignment_type text DEFAULT 'permanent',
  start_date date,
  end_date date,
  assigned_date date DEFAULT CURRENT_DATE,
  assigned_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

#### **pdf_maps**
Table for storing PDF floor plan overlays.

```sql
CREATE TABLE pdf_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id text NOT NULL,
  floor_id text NOT NULL,
  pdf_url text NOT NULL,
  file_name text NOT NULL,
  page_number integer DEFAULT 1,
  opacity decimal(3,2) DEFAULT 0.50,
  upload_date timestamptz DEFAULT now(),
  uploaded_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

## 🔐 Security Implementation

### **Row Level Security (RLS)**

All tables have RLS enabled with policies for authenticated users:

```sql
-- Example policy for employees table
CREATE POLICY "Authenticated users can view employees"
  ON employees FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can manage employees"
  ON employees FOR ALL TO authenticated USING (true) WITH CHECK (true);
```

### **Data Validation**

- **Check Constraints**: Ensure data integrity at database level
- **Foreign Key Constraints**: Maintain referential integrity
- **Unique Constraints**: Prevent duplicate records
- **Type Safety**: TypeScript interfaces match database schema

## 📊 Data Scaling Capabilities

### **Current Scale Support**

| Metric | localStorage | Supabase |
|--------|-------------|----------|
| **Employees** | ~1,000 | 1,000,000+ |
| **Workstations** | ~2,000 | 1,000,000+ |
| **Concurrent Users** | 1 | Unlimited |
| **Real-time Sync** | ❌ | ✅ |
| **Data Backup** | Manual | Automatic |
| **Query Performance** | Linear | Indexed |

### **Performance Optimizations**

#### **Database Indexes**
```sql
-- Employee indexes
CREATE INDEX idx_employees_employee_code ON employees(employee_code);
CREATE INDEX idx_employees_email ON employees(email);
CREATE INDEX idx_employees_department ON employees(department);
CREATE INDEX idx_employees_assigned_seat ON employees(assigned_seat);

-- Workstation indexes
CREATE INDEX idx_workstations_code ON workstations(code);
CREATE INDEX idx_workstations_building_floor ON workstations(building, floor);
CREATE INDEX idx_workstations_status ON workstations(status);
```

#### **Query Optimization**
- Composite indexes for common filter combinations
- Selective column fetching
- Pagination for large datasets
- Real-time subscriptions for live updates

## 🔄 Migration Process

### **Automatic Migration**

The system includes built-in migration from localStorage to Supabase:

```typescript
// Migration service handles data transfer
const migrationResult = await migrationService.migrateAllData();

// Results include:
{
  employees: { success: boolean, count: number, errors: string[] },
  workstations: { success: boolean, count: number, errors: string[] }
}
```

### **Migration Steps**

1. **Connect to Supabase**: Use "Connect to Supabase" button
2. **Database Setup**: Migrations create all required tables
3. **Data Transfer**: Existing localStorage data migrated automatically
4. **Real-time Setup**: Subscriptions established for live updates
5. **Fallback Support**: System continues working if migration fails

### **Data Transformation**

The system handles field name transformations between localStorage and database:

```typescript
// localStorage format → Database format
employeeCode → employee_code
hasSharedWorkstation → has_shared_workstation
assignedSeat → assigned_seat
// ... and more
```

## 🚀 Real-time Features

### **Live Data Synchronization**

When using Supabase, the system provides real-time updates:

```typescript
// Real-time employee updates
subscriptionService.subscribeToEmployees((employees) => {
  setEmployeesState(employees);
  dataEmitter.emit('employeesUpdated');
});

// Real-time workstation updates
subscriptionService.subscribeToWorkstations((workstations) => {
  setWorkstationsState(workstations);
  dataEmitter.emit('workstationsUpdated');
});
```

### **Multi-user Collaboration**

- **Concurrent Editing**: Multiple users can work simultaneously
- **Conflict Resolution**: Last-write-wins with timestamps
- **Live Updates**: Changes appear immediately across all sessions
- **Presence Indicators**: See who's currently active (future feature)

## 📈 Scaling Strategies

### **Small Organization (< 500 employees)**
- **localStorage**: Sufficient for single-user scenarios
- **Performance**: Excellent with minimal overhead
- **Setup**: Zero configuration required

### **Medium Organization (500-5,000 employees)**
- **Supabase**: Recommended for multi-user access
- **Features**: Real-time sync, collaboration, backup
- **Performance**: Excellent with proper indexing

### **Large Organization (5,000+ employees)**
- **Supabase Pro**: Enhanced performance and features
- **Custom Indexes**: Optimized for specific query patterns
- **Data Partitioning**: Consider table partitioning for very large datasets
- **Caching**: Implement Redis caching for frequently accessed data

## 🔧 Database Operations

### **CRUD Operations**

#### **Employees**
```typescript
// Create
const newEmployee = await employeeService.create(employeeData);

// Read
const employees = await employeeService.getAll();
const employee = await employeeService.getById(id);

// Update
const updatedEmployee = await employeeService.update(id, updates);

// Delete
await employeeService.delete(id);
```

#### **Workstations**
```typescript
// Create
const newWorkstation = await workstationService.create(workstationData);

// Read
const workstations = await workstationService.getAll();

// Update
const updatedWorkstation = await workstationService.update(id, updates);

// Delete
await workstationService.delete(id);
```

### **Assignment Operations**

```typescript
// Assign employee to workstation
await assignmentService.assignEmployee(employeeId, workstationId);

// Unassign employee from workstation
await assignmentService.unassignEmployee(workstationId);
```

## 🔍 Query Examples

### **Complex Queries**

#### **Find Available Workstations in Specific Zone**
```sql
SELECT * FROM workstations 
WHERE building = 'building-1' 
  AND floor = 'f1' 
  AND zone = 'zone-a' 
  AND status = 'vacant'
ORDER BY code;
```

#### **Get Employee Distribution by Department**
```sql
SELECT 
  department,
  COUNT(*) as employee_count,
  COUNT(assigned_seat) as assigned_count
FROM employees 
WHERE status = 'active'
GROUP BY department
ORDER BY employee_count DESC;
```

#### **Occupancy Rate by Building**
```sql
SELECT 
  building,
  COUNT(*) as total_workstations,
  COUNT(CASE WHEN status = 'occupied' THEN 1 END) as occupied,
  ROUND(
    COUNT(CASE WHEN status = 'occupied' THEN 1 END) * 100.0 / COUNT(*), 
    2
  ) as occupancy_rate
FROM workstations
GROUP BY building
ORDER BY occupancy_rate DESC;
```

## 🛠️ Maintenance and Monitoring

### **Database Maintenance**

#### **Regular Tasks**
- **Backup Verification**: Ensure automatic backups are working
- **Index Maintenance**: Monitor query performance
- **Data Cleanup**: Remove obsolete records
- **Security Audits**: Review access policies

#### **Performance Monitoring**
```sql
-- Check table sizes
SELECT 
  schemaname,
  tablename,
  attname,
  n_distinct,
  correlation
FROM pg_stats
WHERE schemaname = 'public';

-- Monitor slow queries
SELECT query, mean_time, calls
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

### **Data Integrity Checks**

```sql
-- Check for orphaned workstation assignments
SELECT w.* FROM workstations w
LEFT JOIN employees e ON w.employee_code = e.employee_code
WHERE w.status = 'occupied' AND e.id IS NULL;

-- Check for employees without valid workstation assignments
SELECT e.* FROM employees e
LEFT JOIN workstations w ON e.assigned_seat = w.code
WHERE e.assigned_seat IS NOT NULL AND w.id IS NULL;
```

## 🔄 Backup and Recovery

### **Automatic Backups (Supabase)**
- **Point-in-time Recovery**: Restore to any point in the last 7 days
- **Daily Backups**: Automatic daily snapshots
- **Cross-region Replication**: Data replicated across multiple regions

### **Manual Backup**
```typescript
// Export all data for backup
const backupData = {
  employees: await employeeService.getAll(),
  workstations: await workstationService.getAll(),
  moveRequests: await moveRequestService.getAll(),
  timestamp: new Date().toISOString()
};

// Save backup to file
const blob = new Blob([JSON.stringify(backupData, null, 2)], 
  { type: 'application/json' });
saveAs(blob, `dgspace_backup_${Date.now()}.json`);
```

### **Data Recovery**
```typescript
// Restore from backup file
const restoreFromBackup = async (backupFile: File) => {
  const text = await backupFile.text();
  const backupData = JSON.parse(text);
  
  // Restore employees
  for (const employee of backupData.employees) {
    await employeeService.create(employee);
  }
  
  // Restore workstations
  for (const workstation of backupData.workstations) {
    await workstationService.create(workstation);
  }
};
```

## 🔌 Integration Points

### **External System Integration**

#### **HR Systems**
```typescript
// Example integration with external HR system
const syncWithHRSystem = async () => {
  const hrEmployees = await fetchFromHRAPI();
  
  for (const hrEmployee of hrEmployees) {
    const existingEmployee = await employeeService.getByEmployeeCode(
      hrEmployee.employeeCode
    );
    
    if (existingEmployee) {
      await employeeService.update(existingEmployee.id, hrEmployee);
    } else {
      await employeeService.create(hrEmployee);
    }
  }
};
```

#### **Facilities Management**
```typescript
// Integration with facilities management system
const syncWorkstations = async () => {
  const facilityData = await fetchFromFacilitiesAPI();
  
  for (const facilityWorkstation of facilityData) {
    await workstationService.create({
      code: facilityWorkstation.assetId,
      building: facilityWorkstation.buildingCode,
      floor: facilityWorkstation.floorCode,
      // ... map other fields
    });
  }
};
```

## 📊 Analytics and Reporting

### **Built-in Analytics Functions**

```sql
-- Utilization rate calculation
CREATE OR REPLACE FUNCTION calculate_utilization_rate(
  building_filter text DEFAULT NULL,
  floor_filter text DEFAULT NULL
) RETURNS decimal AS $$
DECLARE
  total_count integer;
  occupied_count integer;
BEGIN
  SELECT COUNT(*) INTO total_count
  FROM workstations
  WHERE (building_filter IS NULL OR building = building_filter)
    AND (floor_filter IS NULL OR floor = floor_filter);
  
  SELECT COUNT(*) INTO occupied_count
  FROM workstations
  WHERE status = 'occupied'
    AND (building_filter IS NULL OR building = building_filter)
    AND (floor_filter IS NULL OR floor = floor_filter);
  
  RETURN CASE 
    WHEN total_count = 0 THEN 0
    ELSE ROUND((occupied_count::decimal / total_count) * 100, 2)
  END;
END;
$$ LANGUAGE plpgsql;
```

### **Reporting Views**

```sql
-- Occupancy summary view
CREATE VIEW occupancy_summary AS
SELECT 
  building,
  floor,
  zone,
  COUNT(*) as total_workstations,
  COUNT(CASE WHEN status = 'occupied' THEN 1 END) as occupied,
  COUNT(CASE WHEN status = 'vacant' THEN 1 END) as vacant,
  ROUND(
    COUNT(CASE WHEN status = 'occupied' THEN 1 END) * 100.0 / COUNT(*), 
    2
  ) as utilization_rate
FROM workstations
GROUP BY building, floor, zone
ORDER BY building, floor, zone;

-- Employee assignment view
CREATE VIEW employee_assignments AS
SELECT 
  e.employee_code,
  e.name,
  e.surname,
  e.department,
  e.directorate,
  e.assigned_seat,
  w.building,
  w.floor,
  w.zone,
  CASE WHEN e.assigned_seat IS NOT NULL THEN 'Assigned' ELSE 'Unassigned' END as assignment_status
FROM employees e
LEFT JOIN workstations w ON e.assigned_seat = w.code
WHERE e.status = 'active'
ORDER BY e.department, e.name;
```

## 🚀 Future Enhancements

### **Planned Database Features**

1. **Advanced Analytics Tables**
   - Historical occupancy tracking
   - Usage pattern analysis
   - Predictive analytics data

2. **Audit Logging**
   - Complete change history
   - User action tracking
   - Compliance reporting

3. **Integration Tables**
   - External system mappings
   - API synchronization logs
   - Data validation results

4. **Advanced Features**
   - Booking system tables
   - Resource management
   - Maintenance scheduling

### **Performance Enhancements**

1. **Materialized Views**: Pre-computed analytics
2. **Partitioning**: Large table optimization
3. **Caching Layer**: Redis for frequently accessed data
4. **Read Replicas**: Separate read/write workloads

---

## 🎯 Summary

The DGSpace database architecture provides:

- ✅ **Flexible Storage**: localStorage for development, Supabase for production
- ✅ **Scalable Design**: Handles small to enterprise-scale deployments
- ✅ **Real-time Capabilities**: Live data synchronization
- ✅ **Data Integrity**: Comprehensive validation and constraints
- ✅ **Security**: Row-level security and access controls
- ✅ **Migration Support**: Seamless transition between storage methods
- ✅ **Analytics Ready**: Built-in reporting and analytics capabilities

The hybrid approach ensures you can start development immediately while having a clear path to enterprise-scale deployment when needed.