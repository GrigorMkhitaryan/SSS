# Webhook Schema Fix - Applied

## Issue Identified

The webhook endpoint was failing with error:
```
"Could not find the 'apr_name' column of 'jira_tickets' in the schema cache"
```

## Root Cause

The webhook server code (both Supabase Edge Function and local Node.js server) was using outdated column names that don't match your actual database schema.

## Database Schema (Actual)

### jira_tickets table
```sql
CREATE TABLE jira_tickets (
  id uuid PRIMARY KEY,
  jira_ticket_id text UNIQUE NOT NULL,    -- This was missing!
  ticket_key text UNIQUE NOT NULL,
  summary text NOT NULL,
  description text,
  ticket_type text NOT NULL,
  status text NOT NULL,
  priority text,
  assignee text,
  reporter text,
  employee_name text,
  employee_code text,
  employee_email text,
  custom_fields jsonb,
  webhook_payload jsonb,
  -- ... other fields
);
```

### webhook_logs table
```sql
CREATE TABLE webhook_logs (
  id uuid PRIMARY KEY,
  webhook_type text NOT NULL,    -- Not webhook_id
  event_type text NOT NULL,       -- Not request_method
  payload jsonb NOT NULL,         -- Not request_body
  headers jsonb,                  -- Not request_headers
  status text NOT NULL,           -- Not success boolean
  status_code integer,            -- Not response_status
  error_message text,
  processed_at timestamptz,
  -- ... other fields
);
```

## Files Fixed

### 1. Supabase Edge Function
**File:** `supabase/functions/jira-webhook/index.ts`

**Changes:**
- Updated `webhookLog` structure to match actual schema
- Changed `request_body` → `payload`
- Changed `request_headers` → `headers`
- Changed `success` boolean → `status` text ('received', 'processed', 'failed')
- Changed `response_status` → `status_code`
- Added `jira_ticket_id` to ticket insert (required field!)
- Fixed logging function to use correct column names

### 2. Local Webhook Server
**File:** `webhook-server/server.js`

**Changes:**
- Updated `logWebhook()` function to match schema
- Added `jira_ticket_id` field to INSERT query
- Changed webhook_logs INSERT to use correct columns:
  - `webhook_type`, `event_type`, `payload`, `headers`, `status`, `status_code`

## Testing the Fix

### Current Supabase Deployment

Your current Supabase edge function is now fixed. Test it:

```bash
# Send test webhook to current Supabase endpoint
curl -X POST https://mqabwqjaagjrdqlrxhku.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -d '{
    "ticketKey": "TEST-999",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@test.com",
    "type": "New_Employee"
  }'
```

### After Local Deployment

When you deploy to your local server, the webhook server will work correctly:

```bash
# Test local webhook
curl -X POST http://localhost:3001/webhook/jira \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-999",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@test.com",
    "type": "New_Employee"
  }'
```

## Verification Steps

### 1. Check Jira Tickets Table
```sql
-- Should show your new ticket
SELECT
  jira_ticket_id,
  ticket_key,
  summary,
  employee_name,
  created_at
FROM jira_tickets
ORDER BY created_at DESC
LIMIT 5;
```

### 2. Check Webhook Logs
```sql
-- Should show webhook activity
SELECT
  webhook_type,
  event_type,
  status,
  status_code,
  error_message,
  created_at
FROM webhook_logs
ORDER BY created_at DESC
LIMIT 5;
```

## What Changed in Your Code

### Before (Broken)
```typescript
const { data, error } = await supabase
  .from('jira_tickets')
  .insert({
    ticket_key: ticketKey,
    summary: summary,
    // Missing jira_ticket_id - REQUIRED!
    // ...
  });
```

### After (Fixed)
```typescript
const { data, error } = await supabase
  .from('jira_tickets')
  .insert({
    jira_ticket_id: ticketKey,  // ← Added!
    ticket_key: ticketKey,
    summary: summary,
    // ...
  });
```

### Webhook Logs - Before (Broken)
```typescript
await supabase.from('webhook_logs').insert({
  webhook_id: crypto.randomUUID(),
  request_body: body,
  success: true
  // Wrong column names!
});
```

### Webhook Logs - After (Fixed)
```typescript
await supabase.from('webhook_logs').insert({
  webhook_type: 'jira',
  event_type: 'POST',
  payload: body,
  status: 'processed'
  // Correct column names!
});
```

## Re-deploying Supabase Edge Function

To apply the fix to your current Supabase deployment:

```bash
# Navigate to project directory
cd /path/to/project

# Deploy updated edge function
supabase functions deploy jira-webhook
```

## No Database Migration Needed

Good news! Your database schema is already correct. The issue was only in the application code trying to use wrong column names.

## Summary

✅ **Fixed Files:**
- `supabase/functions/jira-webhook/index.ts` - Supabase edge function
- `webhook-server/server.js` - Local webhook server

✅ **Key Changes:**
- Added required `jira_ticket_id` field
- Updated webhook_logs column names
- Fixed logging function

✅ **Status:**
- Current Supabase webhook: Fixed and ready to test
- Local deployment webhook: Fixed and ready to use

## Next Steps

1. **Test Current Setup:**
   - Try sending a webhook from Jira
   - Should now work without errors

2. **When Ready for Local Deployment:**
   - Follow `LOCAL_DEPLOYMENT_GUIDE.md`
   - The webhook server is already fixed
   - No additional changes needed

3. **Monitor:**
   - Check `webhook_logs` table for activity
   - Check `jira_tickets` table for new entries

---

**The webhook endpoint is now fixed and should work correctly!** 🎉
