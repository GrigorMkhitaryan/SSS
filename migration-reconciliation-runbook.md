# Migration Reconciliation Runbook

## 🎯 Overview

This runbook provides step-by-step instructions to safely reconcile migration drift between your codebase and Supabase database while preserving data, RLS policies, and API compatibility.

## ⚠️ CRITICAL SAFETY MEASURES

### Before Starting
```bash
# 1. Create comprehensive backup
supabase db dump --project-ref your-project-ref --data-only > backup_data_$(date +%Y%m%d_%H%M%S).sql
supabase db dump --project-ref your-project-ref --schema-only > backup_schema_$(date +%Y%m%d_%H%M%S).sql

# 2. Verify backup integrity
head -20 backup_data_*.sql
tail -20 backup_data_*.sql
ls -lh backup_*.sql

# 3. Test database connectivity
psql $DATABASE_URL -c "SELECT current_database(), current_user, version();"
```

### Risk Assessment Matrix

| Operation Type | Risk Level | Mitigation Required |
|---------------|------------|-------------------|
| CREATE TABLE IF NOT EXISTS | 🟢 Low | Standard validation |
| ALTER TABLE ADD COLUMN | 🟡 Medium | Check for existing data |
| DROP COLUMN | 🔴 High | Data backup + verification |
| CREATE INDEX | 🟢 Low | May be slow on large tables |
| RLS POLICY changes | 🟡 Medium | Test access patterns |
| ENUM modifications | 🟡 Medium | Check existing values |

## 📋 Step 1: Identify Migration Drift

### A. Run Database Analysis
```bash
# Execute the analysis script
./identify-drift.sh

# Or manually:
psql $DATABASE_URL -f analyze-migration-drift.sql
```

### B. Generate Migration Lists
```bash
# Codebase migrations
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/' > code_migrations.txt

# Database migrations (from SQL query result)
# Save the output of the SQL query to db_migrations.txt
```

### C. Compare and Identify Drift
```bash
# Code-only migrations
comm -23 code_migrations.txt db_migrations.txt > code_only_migrations.txt

# DB-only migrations  
comm -13 code_migrations.txt db_migrations.txt > db_only_migrations.txt

# Display results
echo "Code-only migrations:"
cat code_only_migrations.txt

echo "DB-only migrations:"
cat db_only_migrations.txt
```

## 📋 Step 2: Handle Code-Only Migrations

For each migration in `code_only_migrations.txt`:

### A. Analyze Migration Content
```bash
# For each migration file, check what it does
migration_file="supabase/migrations/20250821155541_steep_marsh.sql"

echo "Analyzing: $migration_file"
grep -E "(CREATE|ALTER|DROP)" "$migration_file" | head -10
```

### B. Check if Changes Already Exist
```sql
-- Example checks for common operations

-- Check if table exists
SELECT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'your_table_name'
);

-- Check if column exists
SELECT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'your_table' 
    AND column_name = 'your_column'
);

-- Check if index exists
SELECT EXISTS (
    SELECT FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND tablename = 'your_table' 
    AND indexname = 'your_index'
);

-- Check if policy exists
SELECT EXISTS (
    SELECT FROM pg_policies 
    WHERE schemaname = 'public' 
    AND tablename = 'your_table' 
    AND policyname = 'your_policy'
);
```

### C. Decision Matrix

| Changes Exist in DB? | Action | Command |
|---------------------|--------|---------|
| ✅ Yes | Mark as applied | `INSERT INTO supabase_migrations.schema_migrations...` |
| ❌ No | Apply migration | `supabase migration up --include-pattern="timestamp"` |
| 🤔 Partial | Manual review | Analyze differences and decide |

### D. Mark Migration as Applied (if changes exist)
```sql
-- ONLY use this if the schema changes already exist in the database
INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)
VALUES ('20250821155541', 'steep_marsh', NOW());
```

### E. Apply Migration (if changes don't exist)
```bash
# Apply specific migration
supabase migration up --include-pattern="20250821155541"

# Or apply all pending migrations
supabase db push
```

## 📋 Step 3: Handle DB-Only Migrations

For each migration in `db_only_migrations.txt`:

### A. Generate Current Schema Diff
```bash
# Generate diff to see what's in DB but not in code
supabase db diff --schema public > current_schema_state.sql
```

### B. Create Placeholder Migration Files
```bash
# For each DB-only migration
version="20250821155542"
name="db_only_placeholder"

cat > "supabase/migrations/${version}_${name}.sql" << 'EOF'
/*
  # Database-Only Migration Placeholder
  
  This migration exists in the database but was not found in the codebase.
  The changes have already been applied to the database.
  
  Migration: 20250821155542_db_only_placeholder
  Applied in DB: [CHECK DATABASE FOR ACTUAL DATE]
  
  ## Changes Applied (from database inspection)
  - [List actual changes found in database]
  - [Use validate-schema-changes.sql to identify]
  
  ## Action Taken
  - No-op migration to maintain version consistency
  - All changes already exist in database schema
  
  ## Verification
  Run these queries to verify the changes exist:
  ```sql
  -- Add specific verification queries here
  SELECT table_name FROM information_schema.tables WHERE table_name = 'example';
  ```
*/

-- No-op: Changes already applied in database
SELECT 'Migration placeholder - changes already applied' as status;
EOF
```

## 📋 Step 4: Refactor Non-Idempotent SQL

### A. Scan for Non-Idempotent Patterns
```bash
# Find potentially problematic patterns
grep -r "CREATE TABLE [^I]" supabase/migrations/ || echo "No non-idempotent CREATE TABLE found"
grep -r "CREATE INDEX [^I]" supabase/migrations/ || echo "No non-idempotent CREATE INDEX found"
grep -r "CREATE EXTENSION [^I]" supabase/migrations/ || echo "No non-idempotent CREATE EXTENSION found"
grep -r "CREATE TYPE" supabase/migrations/ || echo "No CREATE TYPE found"
grep -r "ALTER TABLE.*ADD COLUMN" supabase/migrations/ || echo "No ALTER TABLE ADD COLUMN found"
```

### B. Apply Idempotent Fixes
Use the patterns from `fix-idempotent-patterns.sql` to update your migration files.

### C. Example Migration Fix
```sql
-- BEFORE (non-idempotent)
CREATE TABLE employees (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text UNIQUE NOT NULL
);

CREATE INDEX idx_employees_email ON employees(email);

-- AFTER (idempotent)
CREATE TABLE IF NOT EXISTS employees (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text UNIQUE NOT NULL,
    created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(email);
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
if [ -s "$(supabase db diff --schema public)" ]; then
    echo "❌ Schema drift detected after migration"
    exit 1
else
    echo "✅ Schema is clean after migration"
fi

# 5. Test application functionality
npm run test
npm run build
```

### B. Staging Deployment
```bash
# 1. Deploy to staging
supabase db push --project-ref your-staging-ref

# 2. Verify migration count
psql $STAGING_DATABASE_URL -c "
    SELECT COUNT(*) as migration_count 
    FROM supabase_migrations.schema_migrations;
"

# 3. Verify data integrity
psql $STAGING_DATABASE_URL -c "
    SELECT 
        table_name,
        (xpath('/row/count/text()', xml_count))[1]::text::int as row_count
    FROM (
        SELECT 
            table_name, 
            query_to_xml(format('SELECT COUNT(*) as count FROM %I.%I', table_schema, table_name), false, true, '') as xml_count
        FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ) t;
"

# 4. Test application functionality
curl -f https://your-staging-app.com/health
# Run integration tests
```

### C. Production Deployment
```bash
# 1. Schedule maintenance window
echo "🚨 MAINTENANCE WINDOW REQUIRED"

# 2. Final backup
FINAL_BACKUP="final_backup_$(date +%Y%m%d_%H%M%S).sql"
supabase db dump --project-ref your-prod-ref > "$FINAL_BACKUP"
echo "✅ Final backup: $FINAL_BACKUP"

# 3. Apply migrations
supabase db push --project-ref your-prod-ref

# 4. Immediate verification
psql $PROD_DATABASE_URL -c "
    SELECT 
        COUNT(*) as total_migrations,
        MAX(executed_at) as latest_migration
    FROM supabase_migrations.schema_migrations;
"

# 5. Application smoke tests
curl -f https://your-prod-app.com/health
curl -f https://your-prod-app.com/api/employees?limit=1
curl -f https://your-prod-app.com/api/workstations?limit=1

# 6. Monitor for 15 minutes
echo "🔍 Monitor application for 15 minutes"
echo "Check error logs, response times, and user reports"
```

## 🚨 Emergency Procedures

### If Migration Fails
```bash
# 1. Stop the migration process immediately
# 2. Check error details
supabase logs --project-ref your-project-ref --level error

# 3. Assess damage
psql $DATABASE_URL -c "
    SELECT 
        table_name,
        (xpath('/row/count/text()', xml_count))[1]::text::int as row_count
    FROM (
        SELECT 
            table_name, 
            query_to_xml(format('SELECT COUNT(*) as count FROM %I.%I', table_schema, table_name), false, true, '') as xml_count
        FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ) t;
"

# 4. Restore from backup if necessary
psql $DATABASE_URL < "$FINAL_BACKUP"

# 5. Verify restoration
psql $DATABASE_URL -c "SELECT COUNT(*) FROM employees;"
psql $DATABASE_URL -c "SELECT COUNT(*) FROM workstations;"
```

### If Application Breaks
```bash
# 1. Check database connectivity
psql $DATABASE_URL -c "SELECT 1;"

# 2. Verify RLS policies
psql $DATABASE_URL -c "
    SELECT 
        tablename,
        policyname,
        cmd,
        roles
    FROM pg_policies 
    WHERE schemaname = 'public'
    ORDER BY tablename;
"

# 3. Check for missing tables/columns
psql $DATABASE_URL -c "\d+ employees"
psql $DATABASE_URL -c "\d+ workstations"

# 4. Test API endpoints
curl -v https://your-app.com/api/health
```

### Rollback Procedures
```sql
-- Template for common rollback operations

-- Rollback column addition
ALTER TABLE table_name DROP COLUMN IF EXISTS new_column;

-- Rollback table creation
DROP TABLE IF EXISTS new_table CASCADE;

-- Rollback policy changes
DROP POLICY IF EXISTS "new_policy" ON table_name;
-- Recreate old policy if needed

-- Rollback function changes
-- Keep old function definition in comments for quick rollback
```

## 📊 Monitoring and Validation

### Real-time Monitoring During Migration
```sql
-- Monitor active connections
SELECT 
    count(*) as active_connections,
    state,
    wait_event_type
FROM pg_stat_activity 
WHERE datname = current_database()
GROUP BY state, wait_event_type;

-- Monitor table locks
SELECT 
    t.relname,
    l.locktype,
    l.mode,
    l.granted
FROM pg_locks l
JOIN pg_class t ON l.relation = t.oid
WHERE t.relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');

-- Monitor migration progress
SELECT 
    version,
    name,
    executed_at
FROM supabase_migrations.schema_migrations 
ORDER BY executed_at DESC 
LIMIT 10;
```

### Post-Migration Validation
```sql
-- 1. Verify all expected tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 2. Verify RLS is enabled
SELECT 
    tablename,
    rowsecurity
FROM pg_tables 
WHERE schemaname = 'public'
AND rowsecurity = false; -- Should return no rows

-- 3. Verify policies exist
SELECT 
    tablename,
    COUNT(*) as policy_count
FROM pg_policies 
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- 4. Check foreign key integrity
SELECT 
    conname,
    conrelid::regclass,
    confrelid::regclass
FROM pg_constraint 
WHERE contype = 'f'
AND connamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public');
```

## 🔧 Specific Commands for Your Migrations

Based on your 37 migration files, here are the exact steps:

### Phase 1: Analysis
```bash
# 1. Run drift analysis
./identify-drift.sh

# 2. Get database migration list
psql $DATABASE_URL -f analyze-migration-drift.sql

# 3. Compare results
./reconcile-migrations.sh your-project-ref $DATABASE_URL true  # Dry run first
```

### Phase 2: Code-Only Migrations
For each migration in code but not in DB:

```bash
# Check if changes exist (example for employees table)
psql $DATABASE_URL -c "
    SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'employees'
    ) as table_exists;
"

# If table exists, mark migration as applied
psql $DATABASE_URL -c "
    INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)
    VALUES ('20250821155541', 'steep_marsh', NOW())
    ON CONFLICT (version) DO NOTHING;
"

# If table doesn't exist, apply migration
supabase migration up --include-pattern="20250821155541"
```

### Phase 3: DB-Only Migrations
```bash
# Generate current schema diff
supabase db diff --schema public > current_db_state.sql

# Create placeholder files for DB-only migrations
while read migration; do
    version=$(echo $migration | cut -d'_' -f1)
    name=$(echo $migration | cut -d'_' -f2-)
    
    cat > "supabase/migrations/${version}_${name}.sql" << EOF
/*
  # Database-Only Migration Placeholder
  
  This migration was applied directly to the database.
  Changes already exist in the database schema.
  
  Migration: ${version}_${name}
  Status: Applied in database, placeholder in code
*/

-- No-op: Changes already applied in database
SELECT 'Placeholder migration - changes already in database' as status;
EOF
done < db_only_migrations.txt
```

### Phase 4: Make Migrations Idempotent
```bash
# Scan for non-idempotent patterns
grep -r "CREATE TABLE [^I]" supabase/migrations/ > non_idempotent_tables.txt
grep -r "CREATE INDEX [^I]" supabase/migrations/ > non_idempotent_indexes.txt

# Fix each file using patterns from fix-idempotent-patterns.sql
```

## 🧪 Testing Protocol

### Local Testing
```bash
# 1. Clean slate test
supabase db reset
supabase db push

# 2. Verify no drift
diff_output=$(supabase db diff --schema public)
if [ -n "$diff_output" ]; then
    echo "❌ Schema drift detected:"
    echo "$diff_output"
    exit 1
fi

# 3. Test application
npm run dev &
sleep 10
curl -f http://localhost:5173/
pkill -f "npm run dev"
```

### Staging Validation
```bash
# 1. Deploy to staging
supabase db push --project-ref staging-ref

# 2. Run integration tests
npm run test:integration

# 3. Load test (if applicable)
# artillery run load-test.yml

# 4. Verify data integrity
psql $STAGING_DATABASE_URL -c "
    SELECT 
        'employees' as table_name, COUNT(*) as row_count FROM employees
    UNION ALL
    SELECT 
        'workstations' as table_name, COUNT(*) as row_count FROM workstations;
"
```

### Production Deployment
```bash
# 1. Maintenance window announcement
echo "🚨 MAINTENANCE WINDOW: $(date) - Estimated 15 minutes"

# 2. Final backup
supabase db dump --project-ref prod-ref > "prod_backup_$(date +%Y%m%d_%H%M%S).sql"

# 3. Deploy with monitoring
supabase db push --project-ref prod-ref

# 4. Immediate verification
psql $PROD_DATABASE_URL -c "
    SELECT 
        COUNT(*) as migration_count,
        MAX(executed_at) as latest_execution
    FROM supabase_migrations.schema_migrations;
"

# 5. Application health check
curl -f https://your-app.com/api/health
curl -f https://your-app.com/api/employees?limit=1

# 6. Monitor for 30 minutes
echo "🔍 Monitoring application health..."
```

## 🚨 Risk Mitigation Strategies

### High-Risk Operations
```sql
-- Before dropping columns (if any migrations do this)
-- 1. Verify column is not used
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'your_table' 
AND column_name = 'column_to_drop';

-- 2. Check application code for references
-- grep -r "column_to_drop" src/

-- 3. Create backup of affected data
CREATE TABLE backup_table_data AS 
SELECT * FROM your_table;
```

### Medium-Risk Operations
```sql
-- Before altering column types
-- 1. Check existing data compatibility
SELECT 
    column_name,
    data_type,
    COUNT(*) as row_count,
    COUNT(DISTINCT column_name) as unique_values
FROM your_table, information_schema.columns 
WHERE table_name = 'your_table'
GROUP BY column_name, data_type;

-- 2. Test conversion on sample data
SELECT 
    old_column::new_type 
FROM your_table 
LIMIT 100;
```

## 📞 Communication Plan

### Before Migration
```bash
# Notify stakeholders
echo "📧 Send notification:"
echo "Subject: Database Migration Scheduled - $(date)"
echo "Body: Migration reconciliation scheduled for [TIME]"
echo "Expected downtime: 15 minutes"
echo "Rollback plan: Available"
```

### During Migration
```bash
# Status updates every 5 minutes
echo "📊 Migration Status: $(date)"
echo "Current step: [STEP_NAME]"
echo "Progress: X/Y migrations applied"
echo "ETA: [TIME]"
```

### After Migration
```bash
# Success notification
echo "✅ Migration completed successfully at $(date)"
echo "Total migrations applied: X"
echo "Application status: Healthy"
echo "Monitoring continues for 24 hours"
```

## 📋 Final Checklist

### Pre-Migration
- [ ] Database backup completed and verified
- [ ] Staging environment tested successfully
- [ ] All migrations reviewed for idempotency
- [ ] Rollback plan documented and tested
- [ ] Stakeholders notified
- [ ] Maintenance window scheduled

### During Migration
- [ ] Monitor migration progress
- [ ] Verify each step completes successfully
- [ ] Check application health after each major step
- [ ] Document any unexpected issues

### Post-Migration
- [ ] Verify migration count matches expected
- [ ] Test critical application paths
- [ ] Monitor error logs for 24 hours
- [ ] Update documentation
- [ ] Conduct post-mortem if issues occurred

---

## 🎯 Summary

This runbook provides a comprehensive, safe approach to reconciling your migration drift while preserving data integrity, RLS policies, and API compatibility. The key principles are:

1. **Safety First**: Always backup, test in staging, monitor closely
2. **Minimal Changes**: Only make necessary changes to reconcile drift
3. **Idempotency**: Ensure all migrations can be safely re-run
4. **Validation**: Comprehensive testing at each stage
5. **Rollback Ready**: Clear procedures for emergency rollback

Execute the analysis scripts first, then follow the step-by-step procedures based on your specific drift patterns.