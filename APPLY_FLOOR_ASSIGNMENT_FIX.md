# Fix Floor Assignment Issue

## Problem

The `receptionist_floor_assignments` table currently requires `start_date` to be NOT NULL, but permanent assignments don't need dates. This causes an error when creating permanent floor assignments.

## Solution

A migration has been created to make `start_date` nullable:

**Migration File:** `supabase/migrations/20251008120000_fix_receptionist_floor_assignments_nullable_dates.sql`

## How to Apply

### Option 1: Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/djljhqifjylfjbknnvat
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Copy the contents of `supabase/migrations/20251008120000_fix_receptionist_floor_assignments_nullable_dates.sql`
5. Paste and click **Run**

### Option 2: Supabase CLI

```bash
cd /tmp/cc-agent/53244272/project
supabase db push
```

## What This Does

- Makes `start_date` column nullable (removes NOT NULL constraint)
- Keeps default value for convenience
- Permanent assignments can now have NULL dates
- Temporary assignments still use specific dates

## After Applying

1. Refresh your application
2. Try creating a receptionist user again
3. Assign floors with **Permanent** assignment type
4. It should now work without errors

## How It Works

**Permanent Assignments:**
- `start_date`: NULL
- `end_date`: NULL
- Always active

**Temporary Assignments:**
- `start_date`: Specific date (required)
- `end_date`: Specific date (required)
- Active only within date range
