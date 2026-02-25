# 🚀 PostgreSQL Migration Guide - Complete with Issue Resolution

**Senior Developer Analysis & Solutions**

## 📋 Table of Contents
1. [Pre-Migration Checklist](#pre-migration-checklist)
2. [Predicted Issues & Solutions](#predicted-issues--solutions)
3. [Step-by-Step Migration](#step-by-step-migration)
4. [Post-Migration Verification](#post-migration-verification)
5. [Rollback Plan](#rollback-plan)
6. [Performance Optimization](#performance-optimization)

---

## ⚠️ CRITICAL: Predicted Issues & Solutions

### Issue 1: PostgreSQL Extensions Not Installed
**Problem**: Extensions `uuid-ossp` and `pgcrypto` may not be enabled
**Impact**: Migration fails on first line
**Symptoms**:
```
ERROR: extension "uuid-ossp" does not exist
```

**Solution**:
```bash
# Connect as superuser
psql -U postgres -d dgspace

# Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

# Verify
\dx
```

**Alternative**: If you don't have superuser access:
```bash
# Ask DBA to run or use RDS/cloud console
ALTER DATABASE dgspace SET search_path TO public;
```

---

### Issue 2: Database Connection Pool Exhaustion
**Problem**: Default pool size (20) may be too small for concurrent users
**Impact**: `Error: too many clients already` during peak usage
**Symptoms**: Frontend shows connection timeouts after 20+ concurrent users

**Solution**: Update `server/src/config/database.js`
```javascript
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 50,                    // Increase from 20
  min: 5,                     // Keep minimum connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,  // Increase timeout
  acquireTimeoutMillis: 30000,    // Add acquire timeout
});
```

**Monitoring**:
```javascript
// Add to database.js
pool.on('connect', () => {
  console.log(`Pool: ${pool.totalCount} total, ${pool.idleCount} idle, ${pool.waitingCount} waiting`);
});
```

---

### Issue 3: JWT Secret Security
**Problem**: Default JWT secret in code is insecure
**Impact**: Authentication tokens can be forged
**Symptoms**: No immediate symptoms, but critical security vulnerability

**Solution**:
```bash
# Generate secure random secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Add to server/.env
JWT_SECRET=<generated-secret-here>
JWT_EXPIRY=24h
```

**Verification**:
```bash
# Never see this in logs:
grep "your-secret-key" server/src/routes/auth.js
# If found, must use environment variable
```

---

### Issue 4: Missing Default Admin User
**Problem**: After fresh migration, no users exist to log in
**Impact**: Cannot access the system
**Symptoms**: Login fails with "Invalid credentials"

**Solution A**: Create seed script `server/src/scripts/seed-admin.js`
```javascript
import bcrypt from 'bcryptjs';
import { pool } from '../config/database.js';

async function seedAdmin() {
  try {
    const email = 'admin@dgspace.com';
    const password = 'Admin123!'; // Change after first login
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create auth user
    const userResult = await pool.query(
      'INSERT INTO auth_users (email, encrypted_password) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id',
      [email, hashedPassword]
    );

    if (userResult.rows.length > 0) {
      const userId = userResult.rows[0].id;

      // Create admin profile
      await pool.query(
        `INSERT INTO user_profiles (id, email, name, surname, role, requires_password_change)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [userId, email, 'System', 'Admin', 'system-admin', true]
      );

      console.log('✅ Admin user created successfully');
      console.log('Email:', email);
      console.log('Password:', password);
      console.log('⚠️  CHANGE PASSWORD IMMEDIATELY AFTER LOGIN');
    }
  } catch (error) {
    console.error('❌ Error seeding admin:', error);
  } finally {
    await pool.end();
  }
}

seedAdmin();
```

**Run**:
```bash
cd server
node src/scripts/seed-admin.js
```

---

### Issue 5: CORS Configuration in Production
**Problem**: Frontend and backend on different domains/ports
**Impact**: Browser blocks API requests
**Symptoms**: Console shows "CORS policy" errors

**Solution**: Update `server/src/index.js`
```javascript
// Development
const CORS_ORIGINS = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
  : ['http://localhost:5173', 'http://localhost:3000'];

// Production - add your domains
if (process.env.NODE_ENV === 'production') {
  CORS_ORIGINS.push('https://yourdomain.com');
  CORS_ORIGINS.push('https://www.yourdomain.com');
}

app.use(cors({
  origin: CORS_ORIGINS,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
```

---

### Issue 6: PostgreSQL LISTEN/NOTIFY Not Working
**Problem**: Real-time updates stop working after server restart
**Impact**: UI doesn't update automatically
**Symptoms**: Must refresh page to see changes

**Solution**: Ensure listener setup in `server/src/index.js`
```javascript
import { setupDatabaseListeners } from './routes/realtime.js';

// After all routes
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);

  // CRITICAL: Setup listeners after server starts
  await setupDatabaseListeners();
});
```

**Debugging**:
```sql
-- Check active listeners
SELECT * FROM pg_stat_activity
WHERE state = 'idle in transaction'
AND query LIKE '%LISTEN%';
```

---

### Issue 7: Missing Indexes on Large Tables
**Problem**: Queries slow down with >10,000 employees
**Impact**: Dashboard takes 10+ seconds to load
**Symptoms**: `pg_stat_statements` shows slow queries

**Solution**: Migration already includes indexes, but verify:
```sql
-- Check if indexes exist
SELECT schemaname, tablename, indexname
FROM pg_indexes
WHERE tablename IN ('employees', 'workstations', 'move_requests')
ORDER BY tablename, indexname;

-- If missing, create them
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_employees_email ON employees(email);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_employees_department ON employees(department);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workstations_code ON workstations(code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workstations_status ON workstations(status);
```

**Note**: Use `CONCURRENTLY` to avoid locking tables

---

### Issue 8: Row Level Security (RLS) Policies Block Everything
**Problem**: Migration 004 includes RLS policies that require setup
**Impact**: All queries return empty results or permission denied
**Symptoms**: Dashboard shows no data even though DB has records

**Solution A**: Skip RLS for now (recommended for local dev)
```bash
# Don't apply this migration yet
# psql dgspace -f server/migrations/004_rls_policies_optional.sql

# Or disable RLS on all tables
psql dgspace -c "
  ALTER TABLE employees DISABLE ROW LEVEL SECURITY;
  ALTER TABLE workstations DISABLE ROW LEVEL SECURITY;
  ALTER TABLE move_requests DISABLE ROW LEVEL SECURITY;
"
```

**Solution B**: Apply RLS properly (production)
```sql
-- Enable RLS
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- Allow backend to bypass RLS (using service role)
-- Already handled in migration 004
```

---

### Issue 9: Password Hashing Compatibility
**Problem**: bcrypt rounds may differ between environments
**Impact**: Passwords hashed locally don't work in production
**Symptoms**: "Invalid credentials" for migrated users

**Solution**: Standardize bcrypt rounds
```javascript
// In server/src/routes/auth.js
const BCRYPT_ROUNDS = 10; // Consistent across all environments

const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
```

**Migration Script** for existing passwords:
```javascript
// rehash-passwords.js - Only if migrating from another system
import bcrypt from 'bcryptjs';
import { pool } from './config/database.js';

async function rehashPasswords() {
  const users = await pool.query('SELECT id, old_password FROM legacy_users');

  for (const user of users.rows) {
    const newHash = await bcrypt.hash(user.old_password, 10);
    await pool.query(
      'UPDATE auth_users SET encrypted_password = $1 WHERE id = $2',
      [newHash, user.id]
    );
  }
}
```

---

### Issue 10: Environment Variables Not Loaded
**Problem**: `process.env` variables undefined in Node.js
**Impact**: Database connection fails, JWT secret falls back to default
**Symptoms**: "Connection refused" or "Invalid token"

**Solution**: Ensure dotenv is loaded first
```javascript
// server/src/index.js - MUST BE FIRST LINE
import dotenv from 'dotenv';
dotenv.config(); // Load .env BEFORE any other imports

import express from 'express';
// ... rest of imports
```

**Verification**:
```javascript
// Add after dotenv.config()
console.log('Environment check:');
console.log('DATABASE_URL:', process.env.DATABASE_URL ? '✅ Set' : '❌ Missing');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ Missing');
console.log('PORT:', process.env.PORT || '⚠️  Using default 3001');
```

---

### Issue 11: Migration Order Dependency
**Problem**: Migrations must run in exact order
**Impact**: Foreign key constraints fail if order is wrong
**Symptoms**: "relation does not exist" or "violates foreign key constraint"

**Solution**: Use this exact order:
```bash
# 1. Base schema (tables, no constraints)
psql dgspace -f server/migrations/001_initial_schema.sql

# 2. Triggers and realtime
psql dgspace -f server/migrations/002_realtime_triggers.sql

# 3. Advanced features (stored procedures, functions)
psql dgspace -f server/migrations/003_enhanced_features.sql

# 4. Security (RLS) - OPTIONAL for now
# psql dgspace -f server/migrations/004_rls_policies_optional.sql
```

**Verification**:
```sql
-- Check tables exist
SELECT COUNT(*) as table_count FROM information_schema.tables
WHERE table_schema = 'public';
-- Should return ~20 tables

-- Check functions exist
SELECT COUNT(*) as function_count FROM pg_proc
WHERE proname LIKE 'assign_%' OR proname LIKE 'save_%';
-- Should return ~30 functions
```

---

### Issue 12: Frontend API URL Configuration
**Problem**: Frontend doesn't know backend URL after migration
**Impact**: All API calls fail with 404
**Symptoms**: Network tab shows "http://localhost:3001" but different port/domain needed

**Solution**: Update `.env` in project root
```bash
# Frontend .env
VITE_API_URL=http://localhost:3001

# Production
# VITE_API_URL=https://api.yourdomain.com
```

**Build Check**:
```bash
# Verify environment is baked into build
npm run build
grep -r "localhost:3001" dist/assets/*.js
# Should show the API URL
```

---

### Issue 13: Database Connection String Format
**Problem**: PostgreSQL connection string format varies
**Impact**: Connection fails silently or with cryptic errors
**Symptoms**: "password authentication failed" or "database does not exist"

**Correct Formats**:
```bash
# Standard format
DATABASE_URL=postgresql://username:password@host:port/database

# With SSL (required for most cloud providers)
DATABASE_URL=postgresql://user:pass@host:5432/db?sslmode=require

# AWS RDS
DATABASE_URL=postgresql://user:pass@db.region.rds.amazonaws.com:5432/db?sslmode=require

# Local Docker
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace

# Unix socket (if same machine)
DATABASE_URL=postgresql:///dgspace?host=/var/run/postgresql
```

**Testing Connection**:
```bash
# Test from command line first
psql "postgresql://user:pass@host:5432/dgspace" -c "SELECT 1;"
```

---

### Issue 14: Migration 003 Functions May Fail
**Problem**: Advanced functions use features not in all PostgreSQL versions
**Impact**: Some RPC calls fail
**Symptoms**: "function does not exist" errors for move requests, floor maps

**Solution**: Check PostgreSQL version
```bash
psql dgspace -c "SELECT version();"
# Minimum required: PostgreSQL 12+
# Recommended: PostgreSQL 14+
```

**If Version Too Old**:
```bash
# Ubuntu/Debian
sudo apt-get install postgresql-14

# Or use Docker
docker run -d \
  --name dgspace-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=dgspace \
  -p 5432:5432 \
  postgres:14-alpine
```

---

### Issue 15: Concurrent Migration Execution
**Problem**: Running migrations in parallel causes locks
**Impact**: Migrations hang or fail with deadlock
**Symptoms**: Migration script never completes

**Solution**: Always run migrations sequentially
```bash
# ❌ WRONG - Don't do this
psql dgspace -f 001.sql & psql dgspace -f 002.sql &

# ✅ CORRECT - Sequential
psql dgspace -f server/migrations/001_initial_schema.sql && \
psql dgspace -f server/migrations/002_realtime_triggers.sql && \
psql dgspace -f server/migrations/003_enhanced_features.sql

# Or use transaction
psql dgspace << 'EOF'
BEGIN;
\i server/migrations/001_initial_schema.sql
\i server/migrations/002_realtime_triggers.sql
\i server/migrations/003_enhanced_features.sql
COMMIT;
EOF
```

---

## 📝 Step-by-Step Migration Process

### Phase 1: Preparation (30 minutes)

#### 1.1 Install PostgreSQL
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install postgresql postgresql-contrib

# macOS
brew install postgresql@14
brew services start postgresql@14

# Verify installation
psql --version  # Should be 12.x or higher
```

#### 1.2 Create Database
```bash
# Login as postgres user
sudo -u postgres psql

# Create database
CREATE DATABASE dgspace;

# Create user (optional)
CREATE USER dgspace_admin WITH ENCRYPTED PASSWORD 'secure_password_here';
GRANT ALL PRIVILEGES ON DATABASE dgspace TO dgspace_admin;

# Exit
\q
```

#### 1.3 Enable Extensions
```bash
psql -U postgres -d dgspace << 'EOF'
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
\dx
EOF
```

#### 1.4 Backup Current Data (if migrating from existing system)
```bash
# If you have data to migrate
pg_dump -U postgres old_database > backup_$(date +%Y%m%d).sql
```

---

### Phase 2: Backend Setup (20 minutes)

#### 2.1 Install Dependencies
```bash
cd server
npm install
```

#### 2.2 Configure Environment
```bash
# Create server/.env
cat > server/.env << 'EOF'
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace

# JWT - Generate secure secret!
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
JWT_EXPIRY=24h

# CORS
CORS_ORIGIN=http://localhost:5173
EOF
```

#### 2.3 Apply Migrations
```bash
# From project root
psql -U postgres -d dgspace -f server/migrations/001_initial_schema.sql
psql -U postgres -d dgspace -f server/migrations/002_realtime_triggers.sql
psql -U postgres -d dgspace -f server/migrations/003_enhanced_features.sql

# Skip RLS for now
# psql -U postgres -d dgspace -f server/migrations/004_rls_policies_optional.sql
```

#### 2.4 Verify Schema
```bash
psql -U postgres -d dgspace << 'EOF'
-- Check tables
SELECT COUNT(*) as table_count FROM information_schema.tables
WHERE table_schema = 'public';

-- Check functions
SELECT COUNT(*) as function_count FROM pg_proc
WHERE proname IN ('assign_workstation', 'unassign_workstation', 'create_move_request');

-- Should see 3 functions
EOF
```

#### 2.5 Seed Admin User
```bash
# Create seed script
node server/src/scripts/seed-admin.js
# Or manually via psql (see Issue 4)
```

---

### Phase 3: Frontend Setup (10 minutes)

#### 3.1 Update Environment
```bash
# Create/update .env in project root
cat > .env << 'EOF'
# Backend API
VITE_API_URL=http://localhost:3001

# Optional: Monitoring
# VITE_SENTRY_DSN=
# VITE_LOGROCKET_APP_ID=
EOF
```

#### 3.2 Install Dependencies
```bash
npm install
```

#### 3.3 Build Frontend
```bash
npm run build
# Should complete in ~25-30 seconds
```

---

### Phase 4: Start Services (5 minutes)

#### 4.1 Start Backend
```bash
# Terminal 1
cd server
npm start

# Should see:
# ✅ Connected to PostgreSQL database
# 📡 Listening on channel: public:employees
# 📡 Listening on channel: public:workstations
# ✅ Database listeners setup complete
# Server running on port 3001
```

#### 4.2 Start Frontend
```bash
# Terminal 2 (from project root)
npm run dev

# Should see:
# VITE ready in XXX ms
# Local: http://localhost:5173
# 🔌 Data client mode: PostgreSQL
```

---

### Phase 5: Verification (15 minutes)

#### 5.1 Health Checks
```bash
# Backend health
curl http://localhost:3001/health
# Should return: {"status":"ok","timestamp":"..."}

# Database connectivity
psql -U postgres -d dgspace -c "SELECT COUNT(*) FROM employees;"
```

#### 5.2 Test Authentication
```bash
# Login with seeded admin
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@dgspace.com","password":"Admin123!"}'

# Should return token
```

#### 5.3 Test API Endpoints
```bash
# Get employees (with auth token)
curl http://localhost:3001/api/employees \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

#### 5.4 Test Frontend
1. Open http://localhost:5173
2. Login with admin@dgspace.com / Admin123!
3. Check Dashboard loads
4. Try adding an employee
5. Verify realtime updates (open in 2 tabs)

---

## 🔄 Rollback Plan

### If Migration Fails:

#### Option 1: Drop and Recreate
```bash
psql -U postgres << 'EOF'
DROP DATABASE IF EXISTS dgspace;
CREATE DATABASE dgspace;
EOF
```

#### Option 2: Restore from Backup
```bash
psql -U postgres -d dgspace < backup_20241111.sql
```

#### Option 3: Revert Individual Migration
```sql
-- Drop all tables (DESTRUCTIVE!)
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON SCHEMA public TO public;
```

---

## 🚀 Performance Optimization

### After Migration is Stable:

#### 1. Enable Query Logging
```sql
-- Log slow queries
ALTER SYSTEM SET log_min_duration_statement = 1000; -- 1 second
SELECT pg_reload_conf();
```

#### 2. Add Connection Pooling
```bash
# Install PgBouncer
sudo apt-get install pgbouncer

# Configure /etc/pgbouncer/pgbouncer.ini
[databases]
dgspace = host=localhost port=5432 dbname=dgspace

[pgbouncer]
listen_port = 6432
listen_addr = 127.0.0.1
auth_type = md5
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
```

#### 3. Vacuum and Analyze
```bash
# Schedule regular maintenance
psql -U postgres -d dgspace << 'EOF'
VACUUM ANALYZE employees;
VACUUM ANALYZE workstations;
VACUUM ANALYZE move_requests;
EOF
```

---

## ✅ Success Criteria

Migration is complete when:

- ✅ Backend starts without errors
- ✅ Frontend connects to backend API
- ✅ Admin login works
- ✅ Dashboard shows (even if empty)
- ✅ Can create an employee
- ✅ Realtime updates work (test in 2 browser tabs)
- ✅ No console errors in browser
- ✅ No errors in server logs

---

## 📞 Support Checklist

If you encounter issues:

1. Check server logs: `tail -f server/logs/app.log`
2. Check PostgreSQL logs: `tail -f /var/log/postgresql/postgresql-14-main.log`
3. Test database connection: `psql -U postgres -d dgspace -c "SELECT 1;"`
4. Verify environment variables: `node -e "require('dotenv').config(); console.log(process.env)"`
5. Check port availability: `lsof -i :3001`
6. Test API directly: `curl http://localhost:3001/health`

---

**Estimated Total Migration Time: 1-2 hours**

*Good luck! You've got this! 🎉*
