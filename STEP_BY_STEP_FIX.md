# STEP-BY-STEP FIX FOR "Permission Denied" Error

## The Problem

Your code is **hardcoded** to use database: `fbxpnvaughtzrdnhybdy.supabase.co`

The RLS policy for anonymous INSERT is **missing** from this database.

## The Solution (Follow EXACTLY)

### Step 1: Open Supabase Dashboard

Click this link to open your correct database:
```
https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy
```

**IMPORTANT**: Make sure the URL says `fbxpnvaughtzrdnhybdy` (not any other project ID)

### Step 2: Go to SQL Editor

- Look at the left sidebar
- Click **"SQL Editor"** (has a terminal/code icon)
- Click **"New Query"** button (top right, blue button)

### Step 3: Paste This EXACT SQL

Copy and paste this into the SQL editor:

```sql
CREATE POLICY "allow_anon_insert"
  ON public.employees
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "allow_anon_update"
  ON public.employees
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "allow_anon_delete"
  ON public.employees
  FOR DELETE
  TO anon
  USING (true);
```

### Step 4: Run the SQL

- Click the **green "RUN" button** (bottom right corner)
- You should see: **"Success. No rows returned"** or **"Success"**
- If you see an error about policy already exists, that's OK - it means it worked before

### Step 5: Verify It Worked

In your terminal, run:

```bash
node TEST_POLICY_AFTER_APPLYING.js
```

You should see:
```
✅ SUCCESS! POLICY IS WORKING!
```

If you still see "❌ POLICY NOT WORKING", the SQL didn't apply correctly. Please:
1. Screenshot the SQL Editor showing the query and result
2. Share the screenshot so I can help debug

### Step 6: Test in Application

- Go back to your application
- Hard refresh the page (Ctrl+Shift+R or Cmd+Shift+R)
- Try adding an employee
- The "permission denied" error should be gone!

## Why Did This Happen?

The code in `src/lib/supabase.ts` has **hardcoded credentials** on lines 5-6:
```typescript
const PRODUCTION_SUPABASE_URL = 'https://fbxpnvaughtzrdnhybdy.supabase.co';
const PRODUCTION_SUPABASE_ANON_KEY = '...';
```

These hardcoded values override the `.env` file (line 8-10), so the app always uses the `fbxpnvaughtzrdnhybdy` database.

You need to apply the RLS policies to **this specific database**, not any other database.

## Still Not Working?

If after following all steps the error persists:

1. Run the test script:
   ```bash
   node TEST_POLICY_AFTER_APPLYING.js
   ```

2. Share the output with me

3. Take a screenshot of:
   - Supabase Dashboard showing the project ID in the URL
   - SQL Editor showing the query and the result after clicking RUN

The test script will tell me exactly what's wrong.
