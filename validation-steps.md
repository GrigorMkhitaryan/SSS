# Migration Reconciliation Validation Steps

## 🧪 **Local Validation (Required First)**

### Step 1: Clean Slate Test
```bash
# Reset local database to clean state
supabase db reset

# Apply all migrations in order
supabase db push

# Verify no schema drift remains
supabase db diff --schema public
# ✅ Should return empty (no differences)
```

### Step 2: Verify Migration Count
```bash
# Check migration count matches
psql $DATABASE_URL -c "SELECT COUNT(*) FROM supabase_migrations.schema_migrations;"
# Should equal the number of .sql files in supabase/migrations/

# List all applied migrations
psql $DATABASE_URL -c "
  SELECT version, name, executed_at 
  FROM supabase_migrations.schema_migrations 
  ORDER BY version;
"
```

### Step 3: Test Application Functionality
```bash
# Start local dev server
npm run dev

# Test critical paths:
# - User authentication
# - Employee CRUD operations
# - Workstation management
# - Floor map functionality
# - Reports generation
```

## 🎯 **Staging Deployment**

### Step 1: Deploy to Staging
```bash
# Deploy reconciled migrations to staging
supabase db push --project-ref your-staging-ref

# Verify deployment
psql $STAGING_DATABASE_URL -c "
  SELECT 
    COUNT(*) as total_migrations,
    MAX(executed_at) as latest_migration
  FROM supabase_migrations.schema_migrations;
"
```

### Step 2: Data Integrity Verification
```bash
# Check critical table row counts
psql $STAGING_DATABASE_URL -c "
  SELECT 
    'employees' as table_name, COUNT(*) as row_count FROM employees
  UNION ALL
  SELECT 
    'workstations' as table_name, COUNT(*) as row_count FROM workstations
  UNION ALL
  SELECT 
    'user_profiles' as table_name, COUNT(*) as row_count FROM user_profiles;
"

# Verify RLS policies are intact
psql $STAGING_DATABASE_URL -c "
  SELECT 
    tablename,
    COUNT(*) as policy_count,
    bool_and(CASE WHEN cmd = 'SELECT' THEN true ELSE false END) as has_select_policy
  FROM pg_policies 
  WHERE schemaname = 'public'
  GROUP BY tablename
  ORDER BY tablename;
"
```

### Step 3: Application Testing
```bash
# Test staging application
curl -f https://your-staging-app.com/health

# Test API endpoints
curl -f https://your-staging-app.com/api/employees?limit=1
curl -f https://your-staging-app.com/api/workstations?limit=1

# Run integration tests
npm run test:integration  # if you have them
```

## 🚀 **Production Deployment**

### Step 1: Pre-Deployment Checklist
- [ ] Staging tests passed
- [ ] Backup created and verified
- [ ] Maintenance window scheduled
- [ ] Stakeholders notified
- [ ] Rollback plan ready

### Step 2: Create Production Backup
```bash
# Create comprehensive backup
BACKUP_FILE="prod_backup_$(date +%Y%m%d_%H%M%S).sql"
supabase db dump --project-ref your-prod-ref > "$BACKUP_FILE"

# Verify backup integrity
head -20 "$BACKUP_FILE"
tail -20 "$BACKUP_FILE"
ls -lh "$BACKUP_FILE"
```

### Step 3: Deploy to Production
```bash
# Deploy during maintenance window
supabase db push --project-ref your-prod-ref

# Immediate verification
psql $PROD_DATABASE_URL -c "
  SELECT 
    COUNT(*) as migration_count,
    MAX(executed_at) as latest_execution
  FROM supabase_migrations.schema_migrations;
"
```

### Step 4: Production Health Checks
```bash
# Application health check
curl -f https://your-prod-app.com/health

# Critical API endpoints
curl -f https://your-prod-app.com/api/employees?limit=1
curl -f https://your-prod-app.com/api/workstations?limit=1

# Database connectivity
psql $PROD_DATABASE_URL -c "SELECT current_database(), current_user, version();"
```

### Step 5: Monitor for 24 Hours
```bash
# Monitor error logs
supabase logs --project-ref your-prod-ref --level error

# Check performance metrics
psql $PROD_DATABASE_URL -c "
  SELECT 
    schemaname,
    tablename,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes,
    seq_scan,
    seq_tup_read,
    idx_scan,
    idx_tup_fetch
  FROM pg_stat_user_tables 
  WHERE schemaname = 'public'
  ORDER BY tablename;
"
```

## 🚨 **Emergency Procedures**

### If Migration Fails
```bash
# 1. Stop deployment immediately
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
psql $DATABASE_URL < "$BACKUP_FILE"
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

# 3. Check for missing objects
psql $DATABASE_URL -f object-existence-checks.sql
```

## 📊 **Success Criteria**

Migration reconciliation is successful when:
- ✅ `supabase db diff --schema public` returns empty
- ✅ All migrations in code match database migration table
- ✅ Application functions normally in staging and production
- ✅ All RLS policies are intact and functional
- ✅ Data integrity is maintained (row counts match)
- ✅ No performance degradation observed
- ✅ All API endpoints respond correctly

## 🔄 **Rollback Procedures**

### Quick Rollback (if caught early)
```bash
# Restore from backup
psql $DATABASE_URL < "$BACKUP_FILE"

# Verify restoration
psql $DATABASE_URL -c "SELECT COUNT(*) FROM employees;"
psql $DATABASE_URL -c "SELECT COUNT(*) FROM workstations;"
```

### Selective Rollback (for specific issues)
```sql
-- Remove incorrectly marked migrations
DELETE FROM supabase_migrations.schema_migrations
WHERE version IN ('20250925080813', '20250925080827');

-- Rollback specific schema changes (examples)
DROP TABLE IF EXISTS problematic_table CASCADE;
DROP POLICY IF EXISTS "problematic_policy" ON table_name;
ALTER TABLE table_name DROP COLUMN IF EXISTS problematic_column;
```

---

**Remember**: Always test in staging first, and never skip the backup procedures!