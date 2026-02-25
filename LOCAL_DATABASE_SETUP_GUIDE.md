# Local Database Setup Guide - Complete Migration Process

This guide provides detailed steps to set up a local PostgreSQL database that matches your Bolt/Supabase production database schema.

## Overview

You have **70 migration files** in `supabase/migrations/` that need to be applied to your local PostgreSQL database. These migrations create all tables, functions, triggers, and security policies required for the application.

---

## Prerequisites

Before starting, ensure you have:

1. **PostgreSQL installed** (version 14 or higher recommended)
   ```bash
   # Check PostgreSQL version
   psql --version
   ```

2. **Supabase CLI installed** (recommended method)
   ```bash
   # Install Supabase CLI
   npm install -g supabase

   # Verify installation
   supabase --version
   ```

3. **Local PostgreSQL database created**
   ```bash
   # Create a new database
   createdb bolt_local

   # Or using psql
   psql -U postgres -c "CREATE DATABASE bolt_local;"
   ```

---

## Method 1: Using Supabase CLI (Recommended)

This is the **easiest and most reliable** method.

### Step 1: Initialize Supabase Locally

```bash
# Navigate to your project directory
cd /path/to/your/project

# Initialize Supabase (if not already done)
supabase init
```

### Step 2: Start Local Supabase

```bash
# Start Supabase local services (PostgreSQL, Studio, API)
supabase start
```

This will:
- Start a local PostgreSQL instance on port 54322
- Start Supabase Studio on http://localhost:54323
- Automatically apply all migrations in chronological order
- Create all tables, functions, triggers, and RLS policies

### Step 3: Verify Setup

```bash
# Check migration status
supabase migration list

# Access local database
psql postgresql://postgres:postgres@localhost:54322/postgres
```

### Step 4: View in Supabase Studio

Open http://localhost:54323 in your browser to:
- View all tables
- Check RLS policies
- Test queries
- Inspect data

---

## Method 2: Manual Migration Application

If you want to use your own PostgreSQL instance:

### Step 1: Configure Database Connection

Create a `.env.local` file:

```bash
# Local PostgreSQL connection
LOCAL_DB_HOST=localhost
LOCAL_DB_PORT=5432
LOCAL_DB_NAME=bolt_local
LOCAL_DB_USER=postgres
LOCAL_DB_PASSWORD=your_password
```

### Step 2: Apply Migrations in Order

**Option A: Using a Shell Script**

Create `apply-migrations.sh`:

```bash
#!/bin/bash

# Database connection details
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="bolt_local"
DB_USER="postgres"

# Migration directory
MIGRATION_DIR="supabase/migrations"

# Apply each migration in chronological order
for migration_file in $(ls -1 $MIGRATION_DIR/*.sql | sort); do
    echo "Applying: $(basename $migration_file)"
    psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -f "$migration_file"

    if [ $? -eq 0 ]; then
        echo "✓ Success: $(basename $migration_file)"
    else
        echo "✗ Failed: $(basename $migration_file)"
        exit 1
    fi
    echo "---"
done

echo "All migrations applied successfully!"
```

Make it executable and run:

```bash
chmod +x apply-migrations.sh
./apply-migrations.sh
```

**Option B: Manual Application**

```bash
# Apply migrations one by one in order
cd supabase/migrations

# First migration
psql -U postgres -d bolt_local -f 20251001141245_fancy_sunset.sql

# Second migration
psql -U postgres -d bolt_local -f 20251001141303_autumn_tooth.sql

# ... continue for all 70 migrations
```

**Option C: Using Node.js Script**

Create `apply-migrations.js`:

```javascript
const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function applyMigrations() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    database: 'bolt_local',
    user: 'postgres',
    password: 'your_password'
  });

  await client.connect();
  console.log('Connected to database');

  const migrationsDir = path.join(__dirname, 'supabase', 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  console.log(`Found ${files.length} migration files\n`);

  for (const file of files) {
    console.log(`Applying: ${file}`);
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');

    try {
      await client.query(sql);
      console.log(`✓ Success: ${file}\n`);
    } catch (error) {
      console.error(`✗ Failed: ${file}`);
      console.error(error.message);
      break;
    }
  }

  await client.end();
  console.log('Done!');
}

applyMigrations().catch(console.error);
```

Run it:

```bash
node apply-migrations.js
```

---

## Step 3: Verify Database Setup

After applying migrations, verify everything is set up correctly:

### A. Check Tables Were Created

```sql
-- Connect to database
psql -U postgres -d bolt_local

-- List all tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

**Expected tables (28 tables):**
- employees
- workstations
- buildings
- floors
- rooms
- floor_maps
- workstation_types
- room_types
- jira_tickets
- jira_config
- webhook_logs
- move_requests
- roles
- permissions
- role_permissions
- user_profiles
- user_role_assignments
- org_entities
- org_entity_hierarchy
- audit_logs
- And more...

### B. Verify Row Level Security (RLS)

```sql
-- Check RLS is enabled on all tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = true;
```

All tables should have `rowsecurity = true`.

### C. Check Functions Exist

```sql
-- List all custom functions
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
ORDER BY routine_name;
```

**Key functions to verify:**
- `handle_new_user()` - Auto-creates user profile on auth signup
- `user_has_permission()` - Checks user permissions
- `get_user_roles()` - Returns user's assigned roles
- `update_updated_at_column()` - Auto-updates timestamps
- `unassign_workstation()` - Handles workstation assignments
- `insert_jira_ticket()` - Inserts Jira tickets (new RPC function)

### D. Verify Triggers

```sql
-- List all triggers
SELECT
  trigger_name,
  event_object_table,
  action_timing,
  event_manipulation
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;
```

**Critical trigger to verify:**
- `on_auth_user_created` on `auth.users` table
  - This trigger automatically creates a user_profile when a new user signs up

### E. Check RLS Policies

```sql
-- List all RLS policies
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

### F. Test Database Connectivity

```sql
-- Test a simple query
SELECT COUNT(*) as table_count
FROM information_schema.tables
WHERE table_schema = 'public';

-- Should return approximately 28 tables
```

---

## Step 4: Seed Initial Data (Optional)

If you need sample data for testing:

```sql
-- Create initial admin role
INSERT INTO roles (name, description, is_system_role)
VALUES ('admin', 'System Administrator', true)
ON CONFLICT (name) DO NOTHING;

-- Create test building
INSERT INTO buildings (name, address, total_floors)
VALUES ('Main Office', '123 Main St', 5)
ON CONFLICT DO NOTHING;

-- Verify data
SELECT * FROM roles;
SELECT * FROM buildings;
```

---

## Step 5: Configure Application Environment Variables

After setting up your local database, configure the application to connect to it.

### For Supabase CLI (Recommended)

When you run `supabase start`, it outputs connection details. Copy them to your `.env` file:

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your local Supabase credentials
```

Your `.env` should look like:

```env
# Local Supabase (default credentials from supabase start)
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU
```

### For Custom PostgreSQL Setup

If you're using your own PostgreSQL with manual migrations:

```env
# Custom local setup
VITE_SUPABASE_URL=http://localhost:3000
VITE_SUPABASE_ANON_KEY=your_generated_anon_key
VITE_SUPABASE_SERVICE_ROLE_KEY=your_generated_service_key
```

Generate JWT keys:
```bash
node scripts/generate-jwt-keys.js
```

### Validate Configuration

Verify your `.env` is correct:

```bash
npm run validate-env
```

or

```bash
bash restore-env.sh
```

**Important:** The application now requires environment variables to be set. Hard-coded credentials have been removed for security and flexibility.

---

## Troubleshooting

### Issue 1: Migration Fails

**Problem:** A migration file fails to apply

**Solution:**
```bash
# Check which migration failed
psql -U postgres -d bolt_local

# Manually inspect the failed migration
\i supabase/migrations/FAILED_MIGRATION.sql

# Check for errors in output
# Fix any issues and reapply
```

### Issue 2: Permission Denied

**Problem:** `permission denied for schema public`

**Solution:**
```sql
-- Grant permissions
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres;
```

### Issue 3: Trigger Not Working

**Problem:** `on_auth_user_created` trigger doesn't fire

**Solution:**
```sql
-- Check if trigger exists
SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';

-- Recreate trigger if missing
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
```

### Issue 4: RLS Blocking Queries

**Problem:** Queries return empty results due to RLS

**Solution:**
```sql
-- Temporarily disable RLS for testing (NOT for production!)
ALTER TABLE employees DISABLE ROW LEVEL SECURITY;

-- Or connect as service role / superuser
-- Or ensure user has proper role assignments
```

---

## Verification Checklist

Use this checklist to confirm everything is working:

- [ ] All 70 migrations applied successfully
- [ ] 28+ tables created in public schema
- [ ] RLS enabled on all tables
- [ ] `handle_new_user()` function exists
- [ ] `on_auth_user_created` trigger exists and is active
- [ ] `user_has_permission()` function exists
- [ ] `update_updated_at_column()` function exists
- [ ] All tables have `updated_at` triggers
- [ ] RLS policies exist for all tables
- [ ] Can connect to database successfully
- [ ] Sample queries return expected results
- [ ] Roles table has at least one role
- [ ] Permissions table has permissions defined

---

## Quick Verification Script

Save this as `verify-database.sql` and run it:

```sql
-- Database Verification Script

\echo '=== TABLES ==='
SELECT COUNT(*) as table_count
FROM information_schema.tables
WHERE table_schema = 'public';

\echo '\n=== RLS ENABLED ==='
SELECT COUNT(*) as rls_enabled_count
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = true;

\echo '\n=== FUNCTIONS ==='
SELECT COUNT(*) as function_count
FROM information_schema.routines
WHERE routine_schema = 'public';

\echo '\n=== TRIGGERS ==='
SELECT COUNT(*) as trigger_count
FROM information_schema.triggers
WHERE trigger_schema = 'public';

\echo '\n=== RLS POLICIES ==='
SELECT COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public';

\echo '\n=== KEY FUNCTIONS ==='
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN (
  'handle_new_user',
  'user_has_permission',
  'get_user_roles',
  'update_updated_at_column',
  'insert_jira_ticket'
);

\echo '\n=== CRITICAL TABLES ==='
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN (
  'employees',
  'workstations',
  'buildings',
  'jira_tickets',
  'roles',
  'permissions',
  'user_profiles'
)
ORDER BY table_name;
```

Run it:
```bash
psql -U postgres -d bolt_local -f verify-database.sql
```

---

## Next Steps

After successful setup:

1. **Test the application** with local database
2. **Create test users** to verify auth flow
3. **Import production data** if needed
4. **Configure environment variables** for local development
5. **Run application** with `npm run dev`

---

## Summary

**Recommended Approach:** Use Supabase CLI with `supabase start` - it handles everything automatically!

**Manual Approach:** Apply all 70 migrations in order using the provided scripts.

**Verification:** Use the verification checklist and SQL script to confirm setup.

The local database will now match your production Bolt/Supabase database structure! 🎉
