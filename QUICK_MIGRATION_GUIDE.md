# Quick Migration Guide - TL;DR

## 🚀 Fastest Way (Recommended)

### Using Supabase CLI

```bash
# Install Supabase CLI
npm install -g supabase

# Start local Supabase (auto-applies all migrations)
supabase start

# Access Supabase Studio
open http://localhost:54323

# Done! ✅
```

**That's it!** Supabase CLI automatically applies all 70 migrations.

---

## 🛠️ Manual Setup

### Option 1: Bash Script (Linux/Mac)

```bash
# Set environment variables (optional)
export DB_HOST=localhost
export DB_PORT=5432
export DB_NAME=bolt_local
export DB_USER=postgres

# Run migration script
./scripts/apply-migrations.sh

# Verify
./scripts/verify-database.sh
```

### Option 2: Node.js Script

```bash
# Install pg package first
npm install pg

# Set environment variables (optional)
export DB_HOST=localhost
export DB_PORT=5432
export DB_NAME=bolt_local
export DB_USER=postgres

# Run migration script
node scripts/apply-migrations.js
```

### Option 3: Manual SQL Application

```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE bolt_local;

# Apply migrations in order
cd supabase/migrations
for f in *.sql; do
    psql -U postgres -d bolt_local -f "$f"
done
```

---

## ✅ Verification

After applying migrations, verify with:

```bash
# Using bash script
./scripts/verify-database.sh

# Or manually
psql -U postgres -d bolt_local -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"
```

**Expected:** 25-30 tables

---

## 📋 What Gets Created

### Tables (28+)
- Core: `employees`, `workstations`, `buildings`, `floors`, `rooms`
- Jira: `jira_tickets`, `jira_config`, `webhook_logs`
- Auth: `roles`, `permissions`, `user_profiles`, `user_role_assignments`
- Organization: `org_entities`, `org_entity_hierarchy`
- Audit: `audit_logs`
- Movement: `move_requests`, `floor_maps`

### Functions (10+)
- `handle_new_user()` - Auto-create user profile on signup
- `user_has_permission()` - Check user permissions
- `get_user_roles()` - Get user's roles
- `update_updated_at_column()` - Auto-update timestamps
- `unassign_workstation()` - Handle workstation assignments
- `insert_jira_ticket()` - Insert Jira tickets via RPC

### Triggers
- `on_auth_user_created` - Fires when new user signs up
- `update_*_updated_at` - Auto-updates timestamps on all tables

### RLS Policies (50+)
- Every table has Row Level Security enabled
- Policies control data access based on user roles

---

## 🔍 Quick Checks

```sql
-- Connect
psql -U postgres -d bolt_local

-- Check tables
\dt

-- Check functions
\df

-- Check triggers
\dy

-- Check RLS policies
SELECT tablename, policyname FROM pg_policies;

-- Test a query
SELECT * FROM roles;
```

---

## 🐛 Troubleshooting

### "Database does not exist"
```bash
createdb -U postgres bolt_local
```

### "Permission denied"
```sql
GRANT ALL ON SCHEMA public TO postgres;
```

### "Migration failed"
```bash
# See the full error
psql -U postgres -d bolt_local -f supabase/migrations/FAILED_FILE.sql
```

### "RLS blocking queries"
```sql
-- Check RLS status
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';

-- Temporarily disable for testing (NOT for production!)
ALTER TABLE table_name DISABLE ROW LEVEL SECURITY;
```

---

## 📦 Files Created

1. **Documentation**
   - `LOCAL_DATABASE_SETUP_GUIDE.md` - Comprehensive guide
   - `QUICK_MIGRATION_GUIDE.md` - This file (quick reference)

2. **Scripts**
   - `scripts/apply-migrations.sh` - Bash migration applicator
   - `scripts/verify-database.sh` - Bash verification tool
   - `scripts/apply-migrations.js` - Node.js migration applicator

---

## 🎯 Summary

| Method | Time | Difficulty | Recommended |
|--------|------|------------|-------------|
| Supabase CLI | 2 min | Easy | ✅ YES |
| Bash Script | 5 min | Easy | ✅ YES |
| Node.js Script | 5 min | Easy | ✅ YES |
| Manual SQL | 15 min | Medium | ⚠️ If needed |

**Best Choice:** Use `supabase start` - it's automatic, tested, and reliable!

---

## 🔗 Resources

- Full Guide: `LOCAL_DATABASE_SETUP_GUIDE.md`
- Supabase Docs: https://supabase.com/docs/guides/cli
- PostgreSQL Docs: https://www.postgresql.org/docs/

---

**Need help?** Read the full `LOCAL_DATABASE_SETUP_GUIDE.md` for detailed explanations and troubleshooting.
