# Migration Drift Reconciliation Runbook

## 🎯 Overview

This runbook provides step-by-step instructions to reconcile migration drift between your codebase and Supabase database.

## ⚠️ CRITICAL SAFETY MEASURES

### Before Starting
1. **Create Full Database Backup**
   ```bash
   # Create backup
   supabase db dump --data-only > backup_data_$(date +%Y%m%d_%H%M%S).sql
   supabase db dump --schema-only > backup_schema_$(date +%Y%m%d_%H%M%S).sql
   ```

2. **Test in Staging First**
   ```bash
   # Never run these commands directly in production
   # Always test in staging environment first
   ```

3. **Verify RLS Policies**
   ```sql
   -- Check current RLS status
   SELECT schemaname, tablename, rowsecurity 
   FROM pg_tables 
   WHERE schemaname = 'public' AND rowsecurity = true;
   ```

## 📋 Step 1: Identify Migration Drift

### A. Query Database Migration Status
```sql
-- Connect to your database and run:
SELECT version, name, executed_at 
FROM supabase_migrations.schema_migrations 
ORDER BY version;
```

### B. Compare with Codebase Files
```bash
# List all migration files in codebase
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/'
```

### C. Generate Drift Report
```bash
# Create temporary files for comparison
psql $DATABASE_URL -c "SELECT version || '_' || name FROM supabase_migrations.schema_migrations ORDER BY version;" -t > db_migrations.txt
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/' > code_migrations.txt

# Find differences
echo "=== MIGRATIONS ONLY IN CODE ==="
comm -23 code_migrations.txt db_migrations.txt

echo "=== MIGRATIONS ONLY IN DATABASE ==="
comm -13 code_migrations.txt db_migrations.txt

# Cleanup
rm db_migrations.txt code_migrations.txt
```

## 📋 Step 2: Handle Code-Only Migrations

For each migration that exists in code but not in database:

### A. Check if Changes Already Applied
```sql
-- Example: Check if table exists
SELECT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'your_table_name'
);

-- Example: Check if column exists
SELECT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'your_table' 
    AND column_name = 'your_column'
);
```

### B. Decision Matrix
- **Changes NOT Applied**: Run the migration
- **Changes Already Applied**: Mark as applied without running

### C. Mark Migration as Applied (if changes exist)
```sql
-- ONLY if the schema changes already exist in the database
INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)
VALUES ('20250821155541', 'steep_marsh', NOW());
```

### D. Apply Missing Migration (if changes don't exist)
```bash
# Apply specific migration
supabase migration up --include-all=false --include-pattern="20250821155541_steep_marsh"
```

## 📋 Step 3: Handle DB-Only Migrations

For each migration in database but not in codebase:

### A. Generate Current Schema Diff
```bash
# Generate diff to see what's missing in code
supabase db diff --schema public > missing_migration_$(date +%Y%m%d_%H%M%S).sql
```

### B. Create Placeholder Migration Files
```bash
# For each DB-only migration, create a placeholder
touch supabase/migrations/20250821155542_db_only_placeholder.sql
```

### C. Placeholder Migration Template
```sql
/*
  # Database-Only Migration Placeholder
  
  This migration exists in the database but was not found in the codebase.
  The changes have already been applied to the database.
  
  Migration: 20250821155542_db_only_placeholder
  Applied: [DATE FROM DATABASE]
  
  ## Changes Applied (from database inspection)
  - [List actual changes found in database]
  
  ## Action Taken
  - No-op migration to maintain version consistency
  - All changes already exist in database schema
*/

-- No-op: Changes already applied in database
SELECT 'Migration placeholder - changes already applied' as status;
```

## 📋 Step 4: Refactor Non-Idempotent SQL

### A. Common Patterns to Fix

#### Extensions
```sql
-- BEFORE (non-idempotent)
CREATE EXTENSION "uuid-ossp";

-- AFTER (idempotent)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

#### Enums
```sql
-- BEFORE (non-idempotent)
CREATE TYPE user_role AS ENUM ('admin', 'user');

-- AFTER (idempotent)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('admin', 'user');
    END IF;
END $$;
```

#### Tables
```sql
-- BEFORE (non-idempotent)
CREATE TABLE users (id uuid PRIMARY KEY);

-- AFTER (idempotent)
CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
```

#### Indexes
```sql
-- BEFORE (non-idempotent)
CREATE INDEX idx_users_email ON users(email);

-- AFTER (idempotent)
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
```

#### RLS Policies
```sql
-- BEFORE (non-idempotent)
CREATE POLICY "users_select" ON users FOR SELECT TO authenticated USING (true);

-- AFTER (idempotent)
DROP POLICY IF EXISTS "users_select" ON users;
CREATE POLICY "users_select" ON users FOR SELECT TO authenticated USING (true);
```

#### Functions
```sql
-- BEFORE (non-idempotent)
CREATE FUNCTION update_updated_at_column()

-- AFTER (idempotent)
CREATE OR REPLACE FUNCTION update_updated_at_column()
```

## 📋 Step 5: Validation Process

### A. Local Testing
```bash
# 1. Reset local database to clean state
supabase db reset

# 2. Apply all migrations
supabase db push

# 3. Verify schema matches expected state
supabase db diff --schema public

# 4. Check that diff is empty (no changes)
```

### B. Staging Deployment
```bash
# 1. Deploy to staging
supabase db push --project-ref your-staging-ref

# 2. Verify data integrity
psql $STAGING_DATABASE_URL -c "SELECT COUNT(*) FROM employees;"
psql $STAGING_DATABASE_URL -c "SELECT COUNT(*) FROM workstations;"

# 3. Test application functionality
# - Login works
# - Data loads correctly
# - CRUD operations work
# - RLS policies function
```

### C. Production Deployment
```bash
# 1. Final backup
supabase db dump --project-ref your-prod-ref > prod_backup_$(date +%Y%m%d_%H%M%S).sql

# 2. Apply migrations during maintenance window
supabase db push --project-ref your-prod-ref

# 3. Immediate verification
psql $PROD_DATABASE_URL -c "SELECT version, executed_at FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 5;"

# 4. Application smoke tests
curl -f https://your-app.com/health
```

## 🚨 Risk Assessment

### High Risk Operations
- **Dropping columns/tables**: Could cause data loss
- **Changing column types**: May fail with existing data
- **Modifying RLS policies**: Could break application access

### Medium Risk Operations
- **Adding NOT NULL columns**: Requires default values
- **Creating unique constraints**: May fail with duplicate data
- **Renaming columns**: Requires application code updates

### Low Risk Operations
- **Adding columns with defaults**: Generally safe
- **Creating indexes**: Safe but may be slow on large tables
- **Adding RLS policies**: Additive security

## 🛡️ Mitigation Strategies

### Data Protection
```sql
-- Before risky operations, verify data
SELECT COUNT(*) FROM table_name;
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'table_name';
```

### Rollback Plan
```sql
-- Keep rollback scripts ready
-- Example for column addition:
-- ROLLBACK: ALTER TABLE table_name DROP COLUMN IF EXISTS new_column;
```

### Monitoring
```sql
-- Monitor during deployment
SELECT 
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes
FROM pg_stat_user_tables 
WHERE schemaname = 'public';
```

## 📝 Execution Checklist

### Pre-Execution
- [ ] Database backup completed
- [ ] Staging environment tested
- [ ] Rollback plan documented
- [ ] Maintenance window scheduled
- [ ] Team notified

### During Execution
- [ ] Monitor migration progress
- [ ] Verify each step completes successfully
- [ ] Check application functionality
- [ ] Monitor error logs

### Post-Execution
- [ ] Verify all migrations applied
- [ ] Test critical application paths
- [ ] Monitor performance metrics
- [ ] Update documentation

## 🔧 Emergency Procedures

### If Migration Fails
```bash
# 1. Stop the migration process
# 2. Restore from backup if necessary
psql $DATABASE_URL < backup_file.sql

# 3. Investigate the failure
supabase logs --project-ref your-project-ref

# 4. Fix the issue and retry
```

### If Application Breaks
```bash
# 1. Check RLS policies
SELECT * FROM pg_policies WHERE schemaname = 'public';

# 2. Verify table structure
\d+ table_name

# 3. Test database connectivity
psql $DATABASE_URL -c "SELECT 1;"
```

---

**Next Steps**: Please provide the output of the schema_migrations query so I can generate the specific reconciliation plan for your database.