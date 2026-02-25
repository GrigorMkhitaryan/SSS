# Migration Safety Checklist

## 🛡️ Pre-Migration Safety Checks

### Database Backup
- [ ] **Full database backup created**
  ```bash
  supabase db dump --data-only > backup_data_$(date +%Y%m%d_%H%M%S).sql
  supabase db dump --schema-only > backup_schema_$(date +%Y%m%d_%H%M%S).sql
  ```

- [ ] **Backup verified and accessible**
  ```bash
  # Test backup file integrity
  head -20 backup_data_*.sql
  tail -20 backup_data_*.sql
  ```

- [ ] **Backup size reasonable** (not truncated)
  ```bash
  ls -lh backup_*.sql
  ```

### Environment Verification
- [ ] **Correct database URL confirmed**
  ```bash
  echo $DATABASE_URL | grep -o 'postgresql://[^@]*@[^/]*'
  ```

- [ ] **Database connectivity tested**
  ```bash
  psql $DATABASE_URL -c "SELECT current_database(), current_user;"
  ```

- [ ] **Migration table accessible**
  ```sql
  SELECT COUNT(*) FROM supabase_migrations.schema_migrations;
  ```

### Code Review
- [ ] **All migrations reviewed for idempotency**
- [ ] **No destructive operations without safeguards**
- [ ] **Proper IF NOT EXISTS clauses added**
- [ ] **RLS policies use DROP/CREATE pattern**

## 🔍 Migration Content Analysis

### Safe Operations ✅
- [ ] `CREATE TABLE IF NOT EXISTS`
- [ ] `CREATE INDEX IF NOT EXISTS`
- [ ] `CREATE EXTENSION IF NOT EXISTS`
- [ ] `CREATE OR REPLACE FUNCTION`
- [ ] `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (with DO block)
- [ ] `GRANT` statements (always safe to re-run)

### Risky Operations ⚠️
- [ ] `DROP TABLE` - **Requires data verification**
- [ ] `DROP COLUMN` - **Can cause data loss**
- [ ] `ALTER COLUMN TYPE` - **May fail with incompatible data**
- [ ] `ADD CONSTRAINT` - **May fail with existing data**

### Dangerous Operations 🚨
- [ ] `TRUNCATE` - **Data loss**
- [ ] `DELETE FROM` without WHERE - **Data loss**
- [ ] `DROP DATABASE` - **Complete data loss**

## 📊 Data Integrity Checks

### Before Migration
```sql
-- Record current row counts
SELECT 
    schemaname,
    tablename,
    n_tup_ins + n_tup_upd + n_tup_del as total_operations,
    n_tup_ins as inserts,
    n_tup_upd as updates,
    n_tup_del as deletes
FROM pg_stat_user_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- Check for data consistency
SELECT 
    table_name,
    (xpath('/row/count/text()', xml_count))[1]::text::int as row_count
FROM (
    SELECT 
        table_name, 
        query_to_xml(format('SELECT COUNT(*) as count FROM %I.%I', table_schema, table_name), false, true, '') as xml_count
    FROM information_schema.tables 
    WHERE table_schema = 'public'
) t;
```

### After Migration
```sql
-- Verify row counts haven't changed unexpectedly
-- (Re-run the same queries and compare)

-- Check for broken foreign keys
SELECT 
    tc.table_name,
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
AND tc.table_schema = 'public';
```

## 🔐 Security Verification

### RLS Status Check
```sql
-- Verify RLS is enabled on all tables
SELECT 
    schemaname,
    tablename,
    rowsecurity,
    CASE WHEN rowsecurity THEN '✅' ELSE '❌' END as status
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;
```

### Policy Verification
```sql
-- Check all RLS policies are in place
SELECT 
    schemaname,
    tablename,
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies 
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

### Permission Check
```sql
-- Verify table permissions
SELECT 
    grantee,
    table_schema,
    table_name,
    privilege_type
FROM information_schema.role_table_grants 
WHERE table_schema = 'public'
AND grantee IN ('authenticated', 'anon')
ORDER BY table_name, grantee, privilege_type;
```

## 🚀 Deployment Process

### Local Testing
- [ ] **Reset local database**
  ```bash
  supabase db reset
  ```

- [ ] **Apply all migrations**
  ```bash
  supabase db push
  ```

- [ ] **Verify no schema drift**
  ```bash
  supabase db diff --schema public
  # Should return empty (no differences)
  ```

- [ ] **Test application functionality**
  - [ ] Login works
  - [ ] Data loads correctly
  - [ ] CRUD operations function
  - [ ] RLS policies work as expected

### Staging Deployment
- [ ] **Deploy to staging**
  ```bash
  supabase db push --project-ref your-staging-ref
  ```

- [ ] **Run integration tests**
- [ ] **Verify data integrity**
- [ ] **Performance testing**

### Production Deployment
- [ ] **Schedule maintenance window**
- [ ] **Notify stakeholders**
- [ ] **Final backup**
  ```bash
  supabase db dump --project-ref your-prod-ref > final_backup_$(date +%Y%m%d_%H%M%S).sql
  ```

- [ ] **Deploy during maintenance window**
  ```bash
  supabase db push --project-ref your-prod-ref
  ```

- [ ] **Immediate verification**
  ```sql
  SELECT version, executed_at 
  FROM supabase_migrations.schema_migrations 
  ORDER BY version DESC LIMIT 10;
  ```

- [ ] **Application smoke tests**
- [ ] **Monitor error logs**

## 🚨 Emergency Procedures

### If Migration Fails
1. **Stop immediately**
2. **Check error logs**
   ```bash
   supabase logs --project-ref your-project-ref
   ```
3. **Assess damage**
   ```sql
   SELECT COUNT(*) FROM critical_table;
   ```
4. **Restore from backup if necessary**
   ```bash
   psql $DATABASE_URL < backup_file.sql
   ```

### If Application Breaks
1. **Check database connectivity**
   ```bash
   psql $DATABASE_URL -c "SELECT 1;"
   ```
2. **Verify RLS policies**
   ```sql
   SELECT * FROM pg_policies WHERE schemaname = 'public';
   ```
3. **Check for missing tables/columns**
   ```sql
   \d+ table_name
   ```

### Rollback Plan
```sql
-- Template for rollback operations
-- Customize based on specific migration changes

-- Rollback column addition
-- ALTER TABLE table_name DROP COLUMN IF EXISTS column_name;

-- Rollback table creation
-- DROP TABLE IF EXISTS table_name CASCADE;

-- Rollback policy changes
-- DROP POLICY IF EXISTS "policy_name" ON table_name;
-- CREATE POLICY "old_policy_name" ON table_name ...;
```

## 📞 Communication Plan

### Before Migration
- [ ] **Notify development team**
- [ ] **Schedule maintenance window**
- [ ] **Prepare rollback communication**

### During Migration
- [ ] **Monitor progress**
- [ ] **Update stakeholders on status**
- [ ] **Document any issues**

### After Migration
- [ ] **Confirm successful completion**
- [ ] **Update documentation**
- [ ] **Post-mortem if issues occurred**

---

## ✅ Final Verification

After completing all migration reconciliation:

```bash
# 1. Verify migration table is in sync
psql $DATABASE_URL -c "SELECT COUNT(*) FROM supabase_migrations.schema_migrations;"

# 2. Verify no schema drift
supabase db diff --schema public

# 3. Test application end-to-end
# - User authentication
# - Data operations
# - Real-time features
# - Export/import functionality

# 4. Monitor for 24 hours post-deployment
# - Error rates
# - Performance metrics
# - User feedback
```

**Remember**: This is a one-time reconciliation. Going forward, ensure all schema changes go through proper migration files to prevent future drift.