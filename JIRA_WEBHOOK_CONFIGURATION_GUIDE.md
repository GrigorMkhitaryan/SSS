# Jira Webhook Integration - Complete Configuration Guide

## Overview

This guide provides complete instructions for configuring Jira automation to send webhook events to your DG Space Management System via Supabase Edge Functions.

**Your Webhook Endpoint:**
```
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

**HTTP Method:** POST

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Webhook Payload Structure](#webhook-payload-structure)
3. [Jira Automation Configuration](#jira-automation-configuration)
4. [Field Mappings](#field-mappings)
5. [Testing the Webhook](#testing-the-webhook)
6. [Troubleshooting](#troubleshooting)
7. [Monitoring](#monitoring)

---

## Prerequisites

### Required Access

- Jira Administrator or Project Administrator permissions
- Access to Jira Automation Rules
- Access to your Jira project (https://jirasd.digitain.com)

### Supabase Configuration

Your Supabase Edge Function is already deployed and ready at:
```
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

### Database Tables

The following tables must exist in your Supabase database (already created via migrations):
- `jira_tickets` - Stores incoming ticket data
- `webhook_logs` - Logs all webhook activity
- `employees` - For employee matching

---

## Webhook Payload Structure

### Your Current Jira Webhook Format

```json
{
  "ticketKey": "{{issue.key}}",
  "recEmail": "{{issue.assignee.emailAddress}}",
  "receptionist_name": "{{issue.assignee.displayName}}",
  "empName": "{{issue.customfield_11703}}",
  "empSurname": "{{issue.customfield_11704}}",
  "empFatherName": "{{issue.customfield_11705}}",
  "empFirstWorkingDay": "{{issue.customfield_11760}}",
  "empLowest": "{{issue.customfield_21221}}",
  "empCompany": "{{issue.customfield_20810}}",
  "empDirectorate": "{{issue.customfield_16815}}",
  "empPhoneNumber": "{{issue.customfield_11122}}",
  "type": "New_Employee",
  "empEmail": "{{customfield_12046}}@{{customfield_21208}}",
  "empPosition": "{{customfield_21214}}",
  "empGender": "{{customfield_25500}}"
}
```

### Field Descriptions

| Field | Description | Example | Required |
|-------|-------------|---------|----------|
| `ticketKey` | Jira issue key | `HRSD-123` | ✅ Yes |
| `recEmail` | Receptionist/assignee email | `receptionist@digitain.com` | ✅ Yes |
| `receptionist_name` | Receptionist display name | `Jane Smith` | ✅ Yes |
| `empName` | Employee first name | `John` | ✅ Yes |
| `empSurname` | Employee last name | `Doe` | ✅ Yes |
| `empFatherName` | Employee father's name | `Michael` | No |
| `empFirstWorkingDay` | First working day date | `2025-11-01` | ✅ Yes |
| `empLowest` | Lowest organizational level | `Team A` | No |
| `empDirectorate` | Employee directorate | `Technology` | No |
| `empCompany` | Company name | `Digitain` | ✅ Yes |
| `empPhoneNumber` | Phone number | `+1234567890` | No |
| `type` | Request type | `New_Employee` | ✅ Yes |
| `empEmail` | Complete employee email | `john.doe@digitain.com` | ✅ Yes |
| `empPosition` | Job position | `Software Engineer` | ✅ Yes |
| `empGender` | Employee gender | `Male` / `Female` | No |

### Supported Request Types

The webhook supports the following `type` values:
- `New_Employee` - New employee onboarding request
- `Seat_Change` - Employee seat change request
- `Resignation` - Employee resignation/offboarding
- `Maternity_Leave` - Maternity leave request

---

## Jira Automation Configuration

### Step 1: Access Jira Automation

1. Navigate to your Jira project: **https://jirasd.digitain.com**
2. Go to **Project Settings** → **Automation**
3. Click **Create rule** or edit existing rule

### Step 2: Configure Trigger

**Trigger Type:** Issue created / Issue updated

**Filter conditions:**
- Issue type: `New Employee Request` (or your custom issue type)
- Project: Your HR/Service Desk project
- Any other relevant conditions

### Step 3: Add Send Web Request Action

1. Click **New action** → **Send web request**
2. Configure the web request:

**Web request URL:**
```
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

**HTTP method:**
```
POST
```

**Web request body:**
```
Custom data
```

**Custom data (JSON):**
```json
{
  "ticketKey": "{{issue.key}}",
  "recEmail": "{{issue.assignee.emailAddress}}",
  "receptionist_name": "{{issue.assignee.displayName}}",
  "empName": "{{issue.customfield_11703}}",
  "empSurname": "{{issue.customfield_11704}}",
  "empFatherName": "{{issue.customfield_11705}}",
  "empFirstWorkingDay": "{{issue.customfield_11760}}",
  "empLowest": "{{issue.customfield_21221}}",
  "empCompany": "{{issue.customfield_20810}}",
  "empDirectorate": "{{issue.customfield_16815}}",
  "empPhoneNumber": "{{issue.customfield_11122}}",
  "type": "New_Employee",
  "empEmail": "{{customfield_12046}}@{{customfield_21208}}",
  "empPosition": "{{customfield_21214}}",
  "empGender": "{{customfield_25500}}"
}
```

**Headers:**
```
Content-Type: application/json
```

**Optional - Add authentication header (if needed):**
```
Authorization: Bearer YOUR_SECRET_TOKEN
```

### Step 4: Configure Additional Settings

**Delay execution:** (Optional)
- No delay recommended for real-time processing
- Add delay if you want to batch requests

**Continue on error:**
- ✅ Recommended to check this box
- Prevents automation from stopping if webhook fails

**Ignore headers from smart values:**
- ❌ Leave unchecked

### Step 5: Save and Enable

1. Give your rule a descriptive name: "Send New Employee Request to DG Space"
2. Click **Turn it on** to enable the rule
3. Click **Save** to save changes

---

## Field Mappings

### Custom Field IDs Reference

These are the Jira custom field IDs used in your webhook:

| Custom Field ID | Description | Your Field Name |
|----------------|-------------|-----------------|
| `customfield_11703` | Employee First Name | `empName` |
| `customfield_11704` | Employee Last Name | `empSurname` |
| `customfield_11705` | Employee Father Name | `empFatherName` |
| `customfield_11760` | First Working Day | `empFirstWorkingDay` |
| `customfield_21221` | Lowest Org Level | `empLowest` |
| `customfield_16815` | Directorate | `empDirectorate` |
| `customfield_20810` | Company | `empCompany` |
| `customfield_11122` | Phone Number | `empPhoneNumber` |
| `customfield_12046` | Email Username | Part of `empEmail` |
| `customfield_21208` | Email Domain | Part of `empEmail` |
| `customfield_21214` | Position | `empPosition` |
| `customfield_25500` | Gender | `empGender` |

### How to Find Your Custom Field IDs

If you need to verify or find different custom field IDs:

1. Go to Jira **Settings** → **Issues** → **Custom fields**
2. Click on the custom field name
3. Look at the URL - it contains the field ID
4. Example: `.../customfield/11703` means `customfield_11703`

Or use Jira REST API:
```bash
curl -u username:api_token \
  "https://jirasd.digitain.com/rest/api/3/field" | grep -A 5 "custom"
```

---

## Testing the Webhook

### Method 1: Create Test Ticket in Jira

1. Create a new issue in your Jira project
2. Fill in all required custom fields:
   - Employee Name (customfield_11703)
   - Employee Surname (customfield_11704)
   - First Working Day (customfield_11760)
   - Position (customfield_21214)
   - Email fields (customfield_12046, customfield_21208)
   - Company (customfield_20810)
3. Assign the ticket
4. Wait a few seconds for automation to trigger

### Method 2: Manual Webhook Test with cURL

```bash
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-123",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Test Receptionist",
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
    "empPosition": "Software Engineer",
    "empGender": "Male"
  }'
```

**Expected Response (Success):**
```json
{
  "success": true,
  "message": "Webhook processed successfully",
  "ticket_id": "uuid-here",
  "ticket_key": "TEST-123",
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
  "receptionist": "Test Receptionist",
  "receptionist_email": "receptionist@digitain.com"
}
```

**Expected Response (Duplicate):**
```json
{
  "success": true,
  "message": "Ticket already exists",
  "ticket_key": "TEST-123"
}
```

**Expected Response (Error):**
```json
{
  "error": "Missing ticket key",
  "message": "No ticket key found in webhook payload",
  "receivedFields": ["empName", "empSurname", ...]
}
```

### Method 3: Test from Supabase Dashboard

1. Go to your Supabase project: **https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy**
2. Navigate to **Edge Functions** → **jira-webhook**
3. Click **Invoke** or use the test interface
4. Paste test payload
5. Click **Send request**

---

## Verification

### Check Webhook Received

1. Log in to DG Space Management System
2. Navigate to **Jira Queue** section
3. Look for your test ticket

### Check Database Directly

**Query jira_tickets table:**
```sql
SELECT
  ticket_key,
  summary,
  status,
  employee_name,
  employee_email,
  created_at
FROM jira_tickets
ORDER BY created_at DESC
LIMIT 10;
```

**Query webhook_logs table:**
```sql
SELECT
  webhook_type,
  event_type,
  status,
  status_code,
  error_message,
  created_at,
  processed_at
FROM webhook_logs
ORDER BY created_at DESC
LIMIT 10;
```

### Check Supabase Edge Function Logs

1. Go to Supabase Dashboard
2. Navigate to **Edge Functions** → **jira-webhook** → **Logs**
3. Review recent invocations
4. Check for errors or warnings

---

## Troubleshooting

### Issue: Webhook Not Triggering

**Possible Causes:**
1. Automation rule is disabled
2. Trigger conditions not met
3. Required fields are empty

**Solutions:**
```
✅ Check automation rule is enabled in Jira
✅ Verify trigger conditions match your test ticket
✅ Ensure all required custom fields are filled
✅ Check automation audit log in Jira
```

### Issue: Webhook Returns 400 Error

**Error Message:** "Missing ticket key"

**Solution:**
```
✅ Verify {{issue.key}} is correctly set in webhook payload
✅ Check JSON syntax is valid
✅ Ensure no extra commas or syntax errors
```

**Error Message:** "Invalid JSON payload"

**Solution:**
```
✅ Validate JSON using jsonlint.com
✅ Check for special characters in field values
✅ Ensure proper escaping of quotes
```

### Issue: Webhook Returns 500 Error

**Error Message:** "Database insert failed"

**Solutions:**
```
✅ Check jira_tickets table exists in Supabase
✅ Verify RLS policies allow inserts
✅ Check database connection in Edge Function
✅ Review Edge Function logs for details
```

### Issue: Ticket Not Appearing in DG Space

**Possible Causes:**
1. Webhook processed but ticket not displayed
2. Frontend not refreshing data
3. RLS policy blocking access

**Solutions:**
```
✅ Check jira_tickets table directly in Supabase
✅ Verify RLS policy: "Authenticated users can view jira tickets"
✅ Hard refresh browser (Ctrl+Shift+R)
✅ Check browser console for errors
✅ Verify user is logged in
```

### Issue: Employee Not Matched

**Message:** "employee_found": false

**This is EXPECTED for new employees.** The webhook tries to match:
1. By name and surname in employees table
2. By email in employees table

For new employee requests, employee won't exist yet, so this is normal.

### Issue: Duplicate Ticket Warning

**Message:** "Ticket already exists"

**This is a FEATURE, not a bug.** The webhook prevents duplicate entries:
- Each ticket_key can only be inserted once
- Duplicate requests return 200 success but don't insert
- This prevents processing the same ticket multiple times

---

## Monitoring

### View Webhook Activity

**SQL Query - Recent Webhook Calls:**
```sql
SELECT
  webhook_type,
  event_type,
  status,
  status_code,
  error_message,
  created_at,
  processed_at,
  (processed_at - created_at) as processing_duration
FROM webhook_logs
WHERE webhook_type = 'jira'
ORDER BY created_at DESC
LIMIT 50;
```

**SQL Query - Success Rate (Last 24 Hours):**
```sql
SELECT
  status,
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as percentage
FROM webhook_logs
WHERE webhook_type = 'jira'
  AND created_at > NOW() - INTERVAL '24 hours'
GROUP BY status;
```

**SQL Query - Failed Webhooks:**
```sql
SELECT
  payload->>'ticketKey' as ticket_key,
  status,
  status_code,
  error_message,
  created_at
FROM webhook_logs
WHERE webhook_type = 'jira'
  AND status = 'failed'
ORDER BY created_at DESC
LIMIT 20;
```

### View Tickets by Status

```sql
SELECT
  status,
  COUNT(*) as count
FROM jira_tickets
GROUP BY status
ORDER BY count DESC;
```

### View Recent Tickets

```sql
SELECT
  ticket_key,
  summary,
  ticket_type,
  status,
  employee_name,
  employee_email,
  assignee,
  created_at
FROM jira_tickets
ORDER BY created_at DESC
LIMIT 20;
```

---

## Performance Optimization

### Expected Response Times

- **Normal:** < 500ms
- **With employee matching:** < 1000ms
- **Large payload:** < 2000ms

If response times exceed these, check:
1. Database performance
2. Number of concurrent requests
3. Supabase Edge Function limits

### Rate Limiting

Supabase Edge Functions have the following limits:
- **Free tier:** 500,000 invocations/month
- **Pro tier:** 2,000,000 invocations/month
- **Concurrent requests:** 50 per function

Monitor your usage in Supabase Dashboard → Settings → Usage.

---

## Security Considerations

### Webhook Authentication

**Current Setup:** No authentication required (webhook is public)

**Recommended for Production:**

Add webhook signature verification:

1. Generate a secret key
2. Configure Jira to send signature header
3. Update Edge Function to verify signature

**Example Header:**
```
X-Webhook-Signature: sha256=<signature>
```

**Example Verification Code:**
```typescript
const signature = req.headers.get('x-webhook-signature');
const expectedSignature = await generateSignature(payload, SECRET_KEY);

if (signature !== expectedSignature) {
  return new Response('Unauthorized', { status: 401 });
}
```

### Data Privacy

The webhook logs contain sensitive employee data:
- Full names
- Email addresses
- Phone numbers

**Security measures:**
- ✅ RLS policies restrict access to authenticated users
- ✅ Webhook logs stored securely in Supabase
- ✅ HTTPS encryption for all webhook calls

---

## Advanced Configuration

### Multiple Request Types

To handle different request types with different payloads:

**Example: Seat Change Request**
```json
{
  "ticketKey": "{{issue.key}}",
  "type": "Seat_Change",
  "empEmail": "{{issue.customfield_12046}}@{{issue.customfield_21208}}",
  "currentLocation": "{{issue.customfield_xxxxx}}",
  "requestedLocation": "{{issue.customfield_xxxxx}}",
  "moveDate": "{{issue.customfield_xxxxx}}",
  "reason": "{{issue.description}}"
}
```

The Edge Function automatically handles different request types.

### Custom Field Mappings

If your Jira custom fields are different:

1. Find your custom field IDs (see [Field Mappings](#field-mappings))
2. Update the webhook payload in Jira automation
3. Test with a sample ticket
4. No Edge Function changes needed - it uses the field names

### Conditional Webhooks

Send webhooks only for specific conditions:

**Jira Automation - Add condition:**
```
{{issue.customfield_11703}}  # Employee name field
is not empty
```

Or use JQL:
```
project = HRSD AND type = "New Employee Request" AND status changed to "In Progress"
```

---

## Integration with DG Space Features

### Automatic Employee Matching

The webhook automatically tries to match the employee:

1. **By name:** Searches employees table by first and last name
2. **By email:** Searches employees table by email address

**If matched:**
- `employee_found: true`
- `employee_code` populated
- Links ticket to existing employee

**If not matched:**
- `employee_found: false`
- Ticket created as standalone
- Can be matched later manually

### Ticket Status Flow

```
New Request (Jira)
    ↓
Webhook Sent
    ↓
Edge Function Processing
    ↓
Database Insert
    ↓
Appears in Jira Queue (DG Space)
    ↓
Assigned to Receptionist
    ↓
Processed/Completed
```

---

## Maintenance

### Regular Checks

**Weekly:**
- Review webhook_logs for failures
- Check webhook success rate
- Verify Edge Function is running

**Monthly:**
- Review ticket processing times
- Clean up old webhook logs (optional)
- Update field mappings if Jira changes

### Updating the Edge Function

If you need to modify the Edge Function:

1. Edit file: `supabase/functions/jira-webhook/index.ts`
2. Deploy using Supabase CLI:
   ```bash
   supabase functions deploy jira-webhook
   ```
3. Test with sample webhook
4. Monitor logs for errors

### Backup and Recovery

Webhook data is automatically backed up with your Supabase database:
- `jira_tickets` table included in database backups
- `webhook_logs` table included in database backups
- Supabase provides point-in-time recovery

---

## Support and Resources

### Useful Links

- **Supabase Dashboard:** https://supabase.com/dashboard/project/fbxpnvaughtzrdnhybdy
- **Edge Function Endpoint:** https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
- **Jira Automation Docs:** https://support.atlassian.com/cloud-automation/
- **Supabase Edge Functions Docs:** https://supabase.com/docs/guides/functions

### Getting Help

**For Jira Issues:**
- Check Jira automation audit log
- Review Jira system logs
- Contact Jira administrator

**For Webhook Issues:**
- Check Supabase Edge Function logs
- Query webhook_logs table
- Review this guide's troubleshooting section

**For DG Space Issues:**
- Check browser console
- Review application logs
- Verify RLS policies

---

## Quick Reference

### ✅ Pre-Deployment Checklist

- [ ] Supabase Edge Function deployed
- [ ] Database tables created (jira_tickets, webhook_logs)
- [ ] RLS policies configured
- [ ] Jira custom fields mapped
- [ ] Jira automation rule created
- [ ] Webhook payload configured
- [ ] Test ticket created and verified
- [ ] Monitoring queries saved

### 📋 Webhook URL

```
https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook
```

### 🔧 Quick Test Command

```bash
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{"ticketKey":"TEST-123","empName":"John","empSurname":"Doe","empEmail":"john@digitain.com","empPosition":"Engineer","type":"New_Employee","recEmail":"rec@digitain.com","receptionist_name":"Jane","empCompany":"Digitain","empFirstWorkingDay":"2025-11-01"}'
```

### 📊 Quick Monitoring Query

```sql
SELECT status, COUNT(*) FROM webhook_logs
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY status;
```

---

**Your Jira webhook integration is now fully configured and ready to use!**

For questions or issues, refer to the troubleshooting section or contact your system administrator.
