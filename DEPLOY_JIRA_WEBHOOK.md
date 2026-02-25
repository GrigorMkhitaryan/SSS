# Deploy Jira Webhook Edge Function

## Quick Deployment Guide

Your Jira webhook Edge Function has been updated to handle your specific webhook payload structure.

### Changes Made

✅ Added `empDirectorate` field support
✅ Updated TypeScript interface to match your payload
✅ Enhanced logging to include directorate information
✅ Updated all data structures to preserve directorate field

---

## Deployment Steps

### Step 1: Verify Supabase CLI is Installed

```bash
# Check if Supabase CLI is installed
supabase --version

# If not installed, install it:
npm install -g supabase
```

### Step 2: Login to Supabase

```bash
# Login to your Supabase account
supabase login

# You'll be prompted to open a browser and authenticate
```

### Step 3: Link to Your Project

```bash
# Link to your Supabase project
supabase link --project-ref fbxpnvaughtzrdnhybdy

# Enter your database password when prompted
```

### Step 4: Deploy the Edge Function

```bash
# Deploy the jira-webhook function
supabase functions deploy jira-webhook

# Expected output:
# Deploying jira-webhook (project ref: fbxpnvaughtzrdnhybdy)
# Bundled jira-webhook in XXX ms
# Deployed Function jira-webhook with Version xxx
# https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

### Step 5: Verify Deployment

```bash
# Test the deployed function
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "DEPLOY-TEST-001",
    "recEmail": "test@digitain.com",
    "receptionist_name": "Test User",
    "empName": "John",
    "empSurname": "Doe",
    "empFatherName": "Michael",
    "empFirstWorkingDay": "2025-11-01",
    "empLowest": "Engineering Team",
    "empDirectorate": "Technology",
    "empCompany": "Digitain",
    "empPhoneNumber": "+1234567890",
    "type": "New_Employee",
    "empEmail": "john.doe@digitain.com",
    "empPosition": "Software Engineer"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Webhook processed successfully",
  "ticket_id": "uuid-here",
  "ticket_key": "DEPLOY-TEST-001",
  "employee_found": false,
  "employee_data": {
    "name": "John",
    "surname": "Doe",
    "father_name": "Michael",
    "position": "Software Engineer",
    "lowest_org_level": "Engineering Team",
    "directorate": "Technology",
    "company": "Digitain",
    "phone": "+1234567890",
    "first_working_day": "2025-11-01",
    "gender": null,
    "email": "john.doe@digitain.com"
  },
  "receptionist": "Test User",
  "receptionist_email": "test@digitain.com"
}
```

---

## Alternative: Deploy Without Supabase CLI

If you prefer not to use the CLI, you can deploy via Supabase Dashboard:

### Using Supabase Dashboard

1. Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy
2. Navigate to **Edge Functions** in the left sidebar
3. Find **jira-webhook** function
4. Click **Deploy new version**
5. Copy and paste the contents of `supabase/functions/jira-webhook/index.ts`
6. Click **Deploy**

---

## Verification Checklist

After deployment, verify:

- [ ] Edge Function shows "Active" status in Supabase Dashboard
- [ ] Test curl command returns 200 success response
- [ ] Test ticket appears in `jira_tickets` table
- [ ] Webhook log appears in `webhook_logs` table
- [ ] Edge Function logs show no errors

---

## Check Deployment Status

### Via Supabase Dashboard

1. Go to: https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy/functions
2. Check **jira-webhook** status
3. View recent invocations
4. Check logs for any errors

### Via SQL

```sql
-- Check if test ticket was created
SELECT * FROM jira_tickets
WHERE ticket_key = 'DEPLOY-TEST-001'
ORDER BY created_at DESC
LIMIT 1;

-- Check webhook logs
SELECT * FROM webhook_logs
WHERE payload->>'ticketKey' = 'DEPLOY-TEST-001'
ORDER BY created_at DESC
LIMIT 1;
```

---

## Rollback (if needed)

If you need to rollback to a previous version:

```bash
# List all versions
supabase functions list --project-ref fbxpnvaughtzrdnhybdy

# Deploy a specific version
supabase functions deploy jira-webhook --version <version-id>
```

Or via Dashboard:
1. Go to Edge Functions → jira-webhook
2. Click **Versions** tab
3. Select previous version
4. Click **Restore this version**

---

## Next Steps

After successful deployment:

1. ✅ Update Jira automation with your webhook payload (see JIRA_WEBHOOK_CONFIGURATION_GUIDE.md)
2. ✅ Create a test ticket in Jira
3. ✅ Verify webhook is received
4. ✅ Check ticket appears in DG Space Management → Jira Queue
5. ✅ Monitor webhook logs for any issues

---

## Troubleshooting

### Error: "Failed to deploy function"

**Solution:**
```bash
# Check your connection
supabase projects list

# Re-link to project
supabase link --project-ref fbxpnvaughtzrdnhybdy

# Try deploying again
supabase functions deploy jira-webhook
```

### Error: "Function not found"

**Solution:**
```bash
# Verify function exists
ls -la supabase/functions/jira-webhook/

# Ensure index.ts exists
cat supabase/functions/jira-webhook/index.ts
```

### Error: "Import not found"

**Solution:**
- Edge Functions use Deno, not Node.js
- Use `npm:` prefix for npm packages
- Example: `import { createClient } from "npm:@supabase/supabase-js@2"`

### Edge Function Returns 500 Error

**Check logs:**
```bash
# View function logs
supabase functions logs jira-webhook --project-ref fbxpnvaughtzrdnhybdy

# Or via Dashboard:
# Edge Functions → jira-webhook → Logs
```

---

## Production Recommendations

Before going live:

1. **Test thoroughly** with various payloads
2. **Monitor logs** for the first few webhooks
3. **Set up alerts** for failed webhooks
4. **Document** your custom field mappings
5. **Train team** on webhook troubleshooting

---

## Summary

Your Jira webhook Edge Function is updated and ready to deploy with support for:
- ✅ All your custom fields including `empDirectorate`
- ✅ Employee matching by name and email
- ✅ Comprehensive webhook logging
- ✅ Duplicate detection
- ✅ Error handling and validation

**Webhook Endpoint:**
```
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

**Next:** Follow JIRA_WEBHOOK_CONFIGURATION_GUIDE.md to configure Jira automation.
