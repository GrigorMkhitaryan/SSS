# User Creation Troubleshooting Guide

## Current Status
- **Database Check:** ✅ 0 users in `auth.users`, `user_profiles`, and `employees`
- **Trigger Status:** ✅ `on_auth_user_created` trigger is active
- **Function Status:** ✅ `handle_new_user()` function exists and looks correct
- **Code Status:** ✅ `signUpUser()` function uses correct Supabase API

## Why Users Aren't Showing Up

There are only a few possibilities:

### 1. Email Confirmation is Required (MOST LIKELY) ⚠️
**Problem:** Supabase may be configured to require email confirmation before users appear in `auth.users`.

**Check in Supabase Dashboard:**
1. Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy
2. Navigate to: **Authentication > Settings > Email Auth**
3. Look for: **"Confirm email"** setting
4. **It should be DISABLED** for internal user management systems

**Fix:**
```
1. In Supabase Dashboard
2. Authentication > Settings
3. Find "Confirm email" toggle
4. Turn it OFF
5. Save changes
```

### 2. Auto-confirm is Not Enabled
**Check in Supabase Dashboard:**
1. Authentication > Settings
2. Look for "Enable email confirmations"
3. If enabled, users need to click email link before account is active

**Fix:** Disable email confirmations entirely for internal user management

### 3. Signup is Disabled
**Check in Supabase Dashboard:**
1. Authentication > Settings
2. Ensure "Enable email signup" is turned ON

### 4. Users Are Created But Hidden
**Test Query:**
```sql
-- Check for ANY users including unconfirmed
SELECT
    id,
    email,
    created_at,
    email_confirmed_at,
    confirmed_at,
    raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC
LIMIT 10;
```

If you see users with `email_confirmed_at = NULL`, they're waiting for confirmation.

## Manual Test Steps

### Step 1: Try Creating a User Through the UI
1. Open browser console (F12)
2. Go to User Management
3. Try creating a user
4. Watch the console for these messages:
   - "🔐 Creating user account for: [email]"
   - "✅ User created successfully: [email]"
   - OR "❌ User creation failed: [error]"

### Step 2: Check What Actually Happened
Run this immediately after attempting to create a user:

```sql
-- Check if user was created in auth
SELECT id, email, email_confirmed_at, created_at
FROM auth.users
ORDER BY created_at DESC
LIMIT 1;

-- Check if profile was created
SELECT id, email, name, surname, role
FROM user_profiles
ORDER BY created_at DESC
LIMIT 1;

-- Check if employee record was created
SELECT id, email, name, surname, role
FROM employees
ORDER BY created_at DESC
LIMIT 1;
```

### Step 3: Check Browser Console Errors
Look for:
- Network errors (failed API calls)
- CORS errors
- Authentication errors
- Database errors

## Common Error Messages and Solutions

### "User already exists"
- User was created but not visible due to email confirmation
- Solution: Check `auth.users` for unconfirmed users

### "Invalid login credentials"
- User exists but email not confirmed
- Solution: Disable email confirmation

### No error, but user doesn't appear
- Trigger failed silently
- Solution: Check if trigger has permissions to insert into tables

### "Failed to fetch"
- Network/CORS issue
- Solution: Check if Supabase URL is accessible

## Quick Fix Script

If email confirmation is the issue, run this query to manually confirm all pending users:

```sql
-- CAUTION: Only run this if you're sure email confirmation is the problem
UPDATE auth.users
SET
    email_confirmed_at = created_at,
    confirmed_at = created_at
WHERE email_confirmed_at IS NULL;
```

Then check again:
```sql
SELECT id, email, email_confirmed_at FROM auth.users;
SELECT id, email, name, surname FROM user_profiles;
```

## Testing the Trigger Directly

To verify the trigger works, you can test it manually:

```sql
-- Create a test user directly in auth.users (this will fire the trigger)
-- NOTE: This bypasses normal signup flow, only for testing!
INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_user_meta_data,
    created_at,
    updated_at
) VALUES (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    'manual-test@example.com',
    crypt('TestPassword123!', gen_salt('bf')),
    now(),
    '{"name": "Test", "surname": "User", "role": "system-admin"}'::jsonb,
    now(),
    now()
);

-- Check if trigger created the related records
SELECT * FROM user_profiles WHERE email = 'manual-test@example.com';
SELECT * FROM employees WHERE email = 'manual-test@example.com';
```

## Next Steps

1. **CHECK SUPABASE DASHBOARD** for email confirmation settings (most likely issue)
2. Try creating a user again and watch the browser console
3. Run the diagnostic queries above
4. Share the results with me

If the issue persists, provide:
- Screenshot of Supabase Auth settings
- Browser console output when creating user
- Results of the diagnostic SQL queries above
