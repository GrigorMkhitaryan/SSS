# Local Development Quick Start

This guide helps you set up a local development environment with a local database.

---

## Why Local Development?

- Work offline without internet connection
- Faster development without network latency
- Experiment safely without affecting production
- Test migrations before applying to production
- Full control over your development environment

---

## Quick Setup (5 minutes)

### Step 1: Install Supabase CLI

```bash
npm install -g supabase
```

### Step 2: Start Local Supabase

```bash
cd /path/to/your/project
supabase start
```

**This will:**
- Start a local PostgreSQL database
- Apply all 70 migrations automatically
- Start Supabase Studio (admin UI)
- Generate local API credentials

**Output will show:**
```
API URL: http://localhost:54321
DB URL: postgresql://postgres:postgres@localhost:54322/postgres
Studio URL: http://localhost:54323
anon key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
service_role key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Step 3: Configure Environment

```bash
# Copy the example file
cp .env.example .env.local
```

Edit `.env.local` with the credentials from Step 2:

```env
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=<paste anon key from supabase start>
VITE_SUPABASE_SERVICE_ROLE_KEY=<paste service_role key from supabase start>
```

Or use the default local credentials (already in `.env.example`):

```env
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU
```

### Step 4: Validate and Start

```bash
# Validate configuration
npm run validate-env

# Start development server
npm run dev
```

**Done!** Your app now connects to a local database.

---

## Useful Commands

### Database Management

```bash
# Start local Supabase
supabase start

# Stop local Supabase (keeps data)
supabase stop

# Reset database (deletes all data)
supabase db reset

# Check migration status
supabase migration list

# Apply a new migration
supabase migration up
```

### Access Points

- **Application:** http://localhost:5173 (Vite dev server)
- **Supabase Studio:** http://localhost:54323
- **API:** http://localhost:54321
- **Database:** postgresql://postgres:postgres@localhost:54322/postgres

### Direct Database Access

```bash
# Connect to local database
psql postgresql://postgres:postgres@localhost:54322/postgres

# Or use Supabase CLI
supabase db remote console
```

---

## Switching Between Environments

### Use Local Database

```bash
cp .env.local .env
npm run dev
```

### Use Production Database

```bash
cp .env.production .env
npm run dev
```

### Verify Current Configuration

```bash
npm run validate-env
```

Output shows which database you're connected to:
- 🏠 Local Development
- ☁️ Production Supabase
- 🔗 Custom URL

---

## Seeding Local Data

### Option 1: Import from Excel

1. Open the app at http://localhost:5173
2. Navigate to Employee Management
3. Click "Import from Excel"
4. Select your Excel file

### Option 2: SQL Seed Script

Create `seed.sql`:

```sql
-- Insert test buildings
INSERT INTO buildings (name, address, total_floors) VALUES
  ('Test Building A', '123 Main St', 5),
  ('Test Building B', '456 Oak Ave', 3);

-- Insert test roles
INSERT INTO roles (name, description, is_system_role) VALUES
  ('admin', 'Administrator', true),
  ('manager', 'Manager', true),
  ('user', 'Regular User', true);

-- Insert test employees
INSERT INTO employees (email, name, surname, position, department, company_name) VALUES
  ('test@example.com', 'Test', 'User', 'Developer', 'IT', 'Test Company');
```

Apply seed:

```bash
psql postgresql://postgres:postgres@localhost:54322/postgres -f seed.sql
```

### Option 3: Copy from Production

```bash
# Dump production data (if you have access)
pg_dump production_db_url > production_dump.sql

# Load into local
psql postgresql://postgres:postgres@localhost:54322/postgres < production_dump.sql
```

---

## Troubleshooting

### Port Already in Use

If ports 54321, 54322, or 54323 are in use:

```bash
# Stop Supabase
supabase stop

# Check what's using the ports
lsof -i :54321
lsof -i :54322
lsof -i :54323

# Kill the processes or stop Supabase
```

### Database Connection Failed

```bash
# Check if Supabase is running
supabase status

# Restart Supabase
supabase stop
supabase start
```

### Migrations Not Applied

```bash
# Reset and reapply all migrations
supabase db reset

# Check migration status
supabase migration list
```

### Can't Connect from App

1. Check `.env` file has correct credentials
2. Run `npm run validate-env`
3. Verify Supabase is running: `supabase status`
4. Check Vite picked up .env changes (restart dev server)

---

## Best Practices

### ✅ Do

- Use `.env.local` for local development
- Keep `.env.production` for production credentials
- Commit `.env.example` but never `.env`
- Run `supabase db reset` regularly to test fresh migrations
- Use Supabase Studio to inspect database

### ❌ Don't

- Don't commit `.env` files with real credentials
- Don't mix local and production credentials
- Don't run migrations against production from your local machine
- Don't store sensitive data in local database

---

## Development Workflow

### Daily Workflow

```bash
# 1. Start local database
supabase start

# 2. Start dev server
npm run dev

# 3. Make changes, test locally

# 4. When done, stop Supabase (optional)
supabase stop
```

### Adding New Migrations

```bash
# 1. Create a new migration
supabase migration new add_new_feature

# 2. Edit the migration file in supabase/migrations/

# 3. Apply to local database
supabase db reset

# 4. Test in the app

# 5. When ready, commit the migration file
git add supabase/migrations/
git commit -m "Add new feature migration"
```

---

## Resources

- **Supabase CLI Docs:** https://supabase.com/docs/guides/cli
- **Local Development Guide:** https://supabase.com/docs/guides/cli/local-development
- **Database Migrations:** `LOCAL_DATABASE_SETUP_GUIDE.md`
- **Environment Config:** `ENVIRONMENT_CONFIGURATION_CHANGES.md`
- **Project README:** `README.md`

---

## Quick Reference

| Task | Command |
|------|---------|
| Start local DB | `supabase start` |
| Stop local DB | `supabase stop` |
| Reset DB | `supabase db reset` |
| Check status | `supabase status` |
| Validate env | `npm run validate-env` |
| Start app | `npm run dev` |
| Access Studio | http://localhost:54323 |
| Connect to DB | `psql postgresql://postgres:postgres@localhost:54322/postgres` |

---

**Happy local developing!** 🚀
