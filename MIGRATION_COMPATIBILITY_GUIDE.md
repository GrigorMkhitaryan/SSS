# Migration Compatibility Guide

## ❌ Current Supabase Migrations Are NOT Compatible with Local PostgreSQL

### Summary

**The migrations in `supabase/migrations/` will FAIL on plain PostgreSQL** due to:

1. ✅ **74 references to `auth.users`** - Supabase's auth schema doesn't exist in plain PostgreSQL
2. ✅ **Hundreds of RLS policies** - References to `anon`, `authenticated`, `service_role` roles
3. ✅ **Supabase-specific functions** - `auth.uid()`, `auth.jwt()`, etc.

---

## 📊 Incompatibility Analysis

### References to Supabase Auth Schema

```sql
-- Example from current migrations (WILL FAIL on PostgreSQL):
CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,  -- ❌ auth.users doesn't exist
  ...
);
```

**Found in 74+ locations across migrations!**

### RLS Policy References

```sql
-- Example from current migrations (WILL FAIL on PostgreSQL):
CREATE POLICY "Allow anonymous read"
  ON employees
  FOR SELECT
  TO anon  -- ❌ Role 'anon' doesn't exist in plain PostgreSQL
  USING (true);

CREATE POLICY "Allow authenticated users"
  ON workstations
  FOR ALL
  TO authenticated  -- ❌ Role 'authenticated' doesn't exist
  USING (auth.uid() = user_id);  -- ❌ Function auth.uid() doesn't exist
```

**Found in 200+ RLS policies!**

---

## ✅ Solution: Separate Migration Paths

### Option 1: Use Supabase Migrations (with Supabase)

**Path:** `supabase/migrations/`

**Compatible with:**
- ✅ Supabase (local or hosted)
- ❌ Plain PostgreSQL

**Features:**
- Uses `auth.users` from Supabase
- RLS policies for security
- Supabase-specific functions
- Realtime triggers

**Usage:**
```bash
supabase db reset
```

### Option 2: Use PostgreSQL Migrations (without Supabase)

**Path:** `server/migrations/`

**Compatible with:**
- ✅ Plain PostgreSQL
- ❌ Supabase

**Features:**
- Custom `auth_users` table (replaces `auth.users`)
- No RLS policies (security in backend)
- Standard PostgreSQL only
- No Supabase dependencies

**Usage:**
```bash
cd server
npm run migrate
```

---

## 🆚 Migration Comparison

| Feature | Supabase Migrations | PostgreSQL Migrations |
|---------|--------------------|-----------------------|
| **Location** | `supabase/migrations/` | `server/migrations/` |
| **Auth Table** | `auth.users` (Supabase) | `auth_users` (custom) |
| **RLS Policies** | ✅ Yes (200+) | ❌ No (backend handles) |
| **Roles** | `anon`, `authenticated`, `service_role` | Standard PostgreSQL roles |
| **Functions** | `auth.uid()`, `auth.jwt()` | Standard SQL functions |
| **Triggers** | Supabase-specific | Standard PostgreSQL |
| **Realtime** | ✅ Supported | ❌ Not supported |
| **Compatible With** | Supabase only | Plain PostgreSQL only |

---

## 📁 File Structure

```
project/
├── supabase/
│   └── migrations/              # ❌ For Supabase ONLY
│       ├── 00000000000000_initial_schema.sql
│       ├── 00000000000001_functions_and_triggers.sql
│       └── ... (73 files)
│
└── server/
    └── migrations/              # ✅ For Plain PostgreSQL ONLY
        └── 001_initial_schema.sql
```

---

## 🔄 Key Differences Explained

### 1. Auth Users Table

**Supabase:**
```sql
-- References Supabase's managed auth.users table
CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  ...
);
```

**PostgreSQL:**
```sql
-- Uses custom auth_users table we control
CREATE TABLE auth_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  encrypted_password text NOT NULL,
  ...
);

CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
  ...
);
```

### 2. Row Level Security (RLS)

**Supabase:**
```sql
-- Enable RLS on table
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- Create policies using Supabase roles
CREATE POLICY "Public read access"
  ON employees FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Authenticated full access"
  ON employees FOR ALL
  TO authenticated
  USING (auth.uid() = user_id);
```

**PostgreSQL:**
```sql
-- No RLS - security handled in backend middleware
-- Backend checks JWT token and user permissions
-- No policies needed
```

### 3. Helper Functions

**Supabase:**
```sql
-- Uses Supabase auth functions
CREATE FUNCTION get_user_role() RETURNS text AS $$
BEGIN
  RETURN (
    SELECT role FROM user_profiles
    WHERE id = auth.uid()  -- Supabase function
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

**PostgreSQL:**
```sql
-- Uses standard SQL
CREATE FUNCTION get_user_role(user_uuid uuid) RETURNS text AS $$
BEGIN
  RETURN (
    SELECT role FROM user_profiles
    WHERE id = user_uuid  -- Pass user ID explicitly
  );
END;
$$ LANGUAGE plpgsql;
```

---

## 🚀 How to Apply Migrations

### For Supabase Mode (VITE_USE_SUPABASE=true)

```bash
# 1. Start Supabase
supabase start

# 2. Apply Supabase migrations
supabase db reset

# 3. Verify
supabase db diff

# 4. Start app
npm run dev
```

### For PostgreSQL Mode (VITE_USE_SUPABASE=false)

```bash
# 1. Start PostgreSQL
docker run -d \
  --name dgspace-postgres \
  -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=dgspace \
  postgres:15

# 2. Setup backend
cd server
npm install

# 3. Configure environment
cat > .env << EOF
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/dgspace
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRY=24h
PORT=3001
CORS_ORIGIN=http://localhost:5173
EOF

# 4. Apply PostgreSQL migrations
npm run migrate

# 5. Start backend
npm run dev

# 6. Start app (in another terminal)
cd ..
echo "VITE_USE_SUPABASE=false" > .env
echo "VITE_API_URL=http://localhost:3001" >> .env
npm run dev
```

---

## 🧪 Testing Migrations

### Test Supabase Migrations

```bash
# Reset and reapply
supabase db reset

# Should see:
# ✅ All tables created
# ✅ RLS policies applied
# ✅ Triggers created
# ✅ No errors

# Verify
supabase db dump --data-only > /dev/null
```

### Test PostgreSQL Migrations

```bash
# Drop and recreate database
psql -U postgres -c "DROP DATABASE IF EXISTS dgspace"
psql -U postgres -c "CREATE DATABASE dgspace"

# Apply migrations
cd server
npm run migrate

# Should see:
# ✅ All tables created
# ✅ Indexes created
# ✅ Default data inserted
# ✅ No RLS policies (intentional)
# ✅ No errors

# Verify
psql $DATABASE_URL -c "\dt"  # List tables
psql $DATABASE_URL -c "\d auth_users"  # Check auth table
```

---

## ⚠️ Common Errors

### Error 1: auth.users doesn't exist

```
ERROR:  schema "auth" does not exist
ERROR:  relation "auth.users" does not exist
```

**Cause:** Using Supabase migrations on plain PostgreSQL

**Solution:** Use PostgreSQL migrations instead:
```bash
cd server
npm run migrate
```

### Error 2: role "anon" does not exist

```
ERROR:  role "anon" does not exist
ERROR:  role "authenticated" does not exist
```

**Cause:** RLS policies reference Supabase roles

**Solution:** Use PostgreSQL migrations (no RLS) or create in Supabase

### Error 3: function auth.uid() does not exist

```
ERROR:  function auth.uid() does not exist
```

**Cause:** Supabase auth functions not available

**Solution:** Use PostgreSQL migrations with standard SQL

---

## 🔄 Migration Conversion Checklist

If you need to convert a Supabase migration to PostgreSQL:

- [ ] Replace `auth.users` with `auth_users`
- [ ] Remove all RLS policies (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`)
- [ ] Remove all `CREATE POLICY` statements
- [ ] Replace `auth.uid()` with explicit user_id parameters
- [ ] Replace `auth.jwt()` with explicit data passing
- [ ] Remove references to `anon`, `authenticated`, `service_role`
- [ ] Remove Supabase-specific triggers
- [ ] Test on plain PostgreSQL

---

## 📝 Best Practices

### 1. Keep Migrations Separate

- ✅ `supabase/migrations/` for Supabase
- ✅ `server/migrations/` for PostgreSQL
- ❌ Don't mix or merge them

### 2. Choose One Path

- **Development:** Pick Supabase OR PostgreSQL
- **Production:** Use same as development
- **Don't switch** between them frequently

### 3. Version Control

```bash
# Track both migration paths
git add supabase/migrations/
git add server/migrations/

# Document which one you're using
git commit -m "Add PostgreSQL migrations for local dev"
```

### 4. Test Thoroughly

- Test migrations in clean database
- Verify all tables created
- Check indexes exist
- Confirm default data inserted

---

## 🎯 Recommendations

### For Development

**Option 1: Use Supabase (Recommended if already set up)**
- ✅ Full feature set
- ✅ Matches production
- ✅ RLS works
- ❌ Requires Docker
- ❌ More complex setup

**Option 2: Use PostgreSQL (Recommended for simpler setup)**
- ✅ Simple setup
- ✅ Faster startup
- ✅ Just PostgreSQL + backend
- ❌ No RLS (security in backend)
- ❌ No Supabase features

### For Production

**Recommended: Use Supabase**
- Production-ready
- Managed infrastructure
- Automatic backups
- Built-in auth
- Realtime support

---

## ✅ Summary

| Aspect | Status |
|--------|--------|
| **Supabase migrations work on PostgreSQL?** | ❌ NO - Will fail |
| **PostgreSQL migrations created?** | ✅ YES - Ready to use |
| **Separate migration paths?** | ✅ YES - Both available |
| **Can switch between modes?** | ✅ YES - Via environment variable |
| **Need to convert migrations?** | ❌ NO - Already done |

---

## 🚀 Next Steps

1. **Choose your mode:**
   - Supabase: Use `supabase/migrations/`
   - PostgreSQL: Use `server/migrations/`

2. **Apply migrations:**
   - Supabase: `supabase db reset`
   - PostgreSQL: `cd server && npm run migrate`

3. **Configure frontend:**
   - Supabase: `VITE_USE_SUPABASE=true`
   - PostgreSQL: `VITE_USE_SUPABASE=false`

4. **Start developing!**

**The migrations are ready - choose your path and start coding!** 🎉
