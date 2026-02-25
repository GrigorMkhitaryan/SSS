# Fix Jira Webhook Schema Cache Issue

## Problem

**Error Message:**
```json
{
  "error": "Failed to save ticket",
  "details": "Could not find the 'apr_name' column of 'jira_tickets' in the schema cache",
  "ticket_key": "ITH-302409"
}
```

## Root Cause

The Supabase Edge Function has **cached an old version** of the `jira_tickets` table schema that included an `apr_name` column. This column was removed in a previous migration, but the Edge Function's Supabase client is still using the cached schema.

## Solution

**Redeploy the Edge Function** to clear the schema cache and reload the current table structure.

---

## Quick Fix

### Step 1: Redeploy the Edge Function

```bash
# Login to Supabase (if not already logged in)
supabase login

# Link to your project (if not already linked)
supabase link --project-ref fbxpnvaughtzrdnhybdy

# Deploy the jira-webhook function
supabase functions deploy jira-webhook
```

**Expected Output:**
```
Deploying jira-webhook (project ref: fbxpnvaughtzrdnhybdy)
Bundled jira-webhook in XXX ms
Deployed Function jira-webhook with Version xxx
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

### Step 2: Test the Webhook

```bash
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-CACHE-001",
    "recEmail": "lida.petrosyan@digitain.com",
    "receptionist_name": "Lida Petrosyan",
    "empName": "Test",
    "empSurname": "Testyan",
    "empFatherName": "Testi",
    "empFirstWorkingDay": "2025-09-30T14:45:00.0+0400",
    "empLowest": "Service Desk Team",
    "empCompany": "Digitain",
    "empDirectorate": "Customer Care and Service Management",
    "empPhoneNumber": "090325478",
    "type": "New_Employee",
    "empEmail": "test.testyan@digitain.com",
    "empPosition": "Test Position",
    "empGender": "Male"
  }'
```

**Expected Response (Success):**
```json
{
  "success": true,
  "message": "Webhook processed successfully",
  "ticket_id": "uuid-here",
  "ticket_key": "TEST-CACHE-001",
  "employee_found": false
}
```

### Step 3: Retry Failed Ticket from Jira

Once the Edge Function is redeployed:

1. Go to Jira ticket **ITH-302411** (or create a new test ticket)
2. Trigger the automation again (or wait for it to auto-trigger)
3. Verify the ticket appears in DG Space → Jira Queue

---

## Additional Improvements Made

### 1. Email Validation

The Edge Function now **validates and sanitizes** the `empEmail` field:

**Before:**
```typescript
const empEmail = payload.empEmail;
```

**After:**
```typescript
const empEmail = payload.empEmail &&
  payload.empEmail.trim() !== '@digitain.com' &&
  payload.empEmail.trim() !== ''
    ? payload.empEmail
    : null;
```

**Why:** Your webhook was sending `"empEmail": "@digitain.com"` (missing username). This now properly handles incomplete emails by setting them to `null` instead of storing invalid values.

### 2. Gender Field Validation

The Edge Function now validates the `empGender` field:

**Before:**
```typescript
const empGender = payload.empGender;
```

**After:**
```typescript
const empGender = payload.empGender && payload.empGender.trim() !== ''
  ? payload.empGender
  : null;
```

**Why:** Your webhook sent `"empGender": ""` (empty string). This now properly handles empty gender values by setting them to `null`.

---

## About Your Webhook Payload

### Issues Detected

```json
{
  "ticketKey": "ITH-302411",
  "recEmail": "lida.petrosyan@digitain.com",
  "receptionist_name": "Lida Petrosyan",
  "empName": "Test",
  "empSurname": "Testyan",
  "empFatherName": "Testi",
  "empFirstWorkingDay": "2025-09-30T14:45:00.0+0400",
  "empLowest": "Service Desk Team",
  "empCompany": "Digitain",
  "empDirectorate": "Customer Care and Service Management / Հաճախորդների Սպասարկման և Ծառայությունների Կառավարման Տնօրինություն ",
  "empPhoneNumber": "090325478",
  "type": "New_Employee",
  "empEmail": "@digitain.com",        ← ❌ INCOMPLETE (missing username)
  "empPosition": "Test Position",
  "empGender": ""                     ← ⚠️ EMPTY (will be set to null)
}
```

### Recommendations

**1. Fix empEmail in Jira:**

Current Jira formula:
```
"empEmail": "{{customfield_12046}}@{{customfield_21208}}"
```

**Issue:** When `customfield_12046` (username) is empty, you get `@digitain.com`

**Fix in Jira:**
- Ensure `customfield_12046` is always filled
- OR add validation in Jira automation to check the field is not empty
- OR use a conditional: `{{#if customfield_12046}}{{customfield_12046}}@{{customfield_21208}}{{else}}{{/if}}`

**2. Fix empGender in Jira:**

You mentioned you'll fix this on the Jira side. Good! Options:
- Make the gender field required in Jira
- OR use a default value if empty
- OR leave as optional (Edge Function now handles empty values properly)

---

## Verification

### Check Database

```sql
-- Verify the failed ticket wasn't created
SELECT * FROM jira_tickets WHERE ticket_key = 'ITH-302409';
-- Should return: 0 rows

-- After redeployment, check if retry succeeded
SELECT * FROM jira_tickets WHERE ticket_key = 'ITH-302411';
-- Should return: 1 row with ticket details

-- Check recent webhook logs
SELECT
  payload->>'ticketKey' as ticket_key,
  status,
  error_message,
  created_at
FROM webhook_logs
ORDER BY created_at DESC
LIMIT 10;
```

### Check Edge Function Logs

1. Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy/functions
2. Click on **jira-webhook**
3. Go to **Logs** tab
4. Look for recent invocations
5. Verify no `apr_name` errors appear

---

## Why This Happened

### History

1. **Old Schema:** The `jira_tickets` table previously had an `apr_name` column
2. **Migration:** A migration was run to remove this column
3. **Cache:** The Edge Function's Supabase client cached the old schema
4. **Error:** When trying to insert, it attempted to use the cached (old) schema

### Prevention

**Supabase automatically clears cache when:**
- Edge Function is redeployed
- Function version changes
- Significant time passes (cache TTL expires)

**Best Practice:**
- Always redeploy Edge Functions after schema changes
- Test with sample webhook after any database migration
- Monitor Edge Function logs for schema-related errors

---

## Alternative: Force Schema Refresh via Dashboard

If you cannot use Supabase CLI:

1. Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy/functions
2. Click **jira-webhook**
3. Click **Deploy new version**
4. The code is already correct, just click **Deploy**
5. This forces a schema cache refresh

---

## Summary

✅ **Root Cause:** Schema cache had old table structure with `apr_name` column
✅ **Solution:** Redeploy Edge Function to clear cache
✅ **Improvements:** Added email and gender validation
✅ **Next Step:** Fix incomplete email in Jira webhook configuration

**After redeployment, your webhook integration will work correctly!**

---

## Commands Reference

```bash
# Redeploy the function
supabase functions deploy jira-webhook

# Test with curl
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{"ticketKey":"TEST-001","recEmail":"test@digitain.com","receptionist_name":"Test User","empName":"John","empSurname":"Doe","empEmail":"john.doe@digitain.com","empPosition":"Engineer","type":"New_Employee","empCompany":"Digitain","empFirstWorkingDay":"2025-11-01"}'

# Check logs
supabase functions logs jira-webhook --project-ref fbxpnvaughtzrdnhybdy
```
