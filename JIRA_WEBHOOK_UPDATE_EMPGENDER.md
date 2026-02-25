# Jira Webhook Update - empGender Field Added

## Update Summary

**Date:** October 28, 2025
**Change:** Added `empGender` field support to Jira webhook integration

---

## What Changed

### New Field Added

**Field Name:** `empGender`
**Jira Custom Field ID:** `customfield_25500`
**Required:** No (optional)
**Expected Values:** Male, Female, or other gender values
**Purpose:** Captures employee gender information from Jira tickets

---

## Updated Webhook Payload

### Your Complete Webhook Payload (15 fields)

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

---

## Technical Changes

### 1. Edge Function Already Supports This Field ✅

The Supabase Edge Function (`supabase/functions/jira-webhook/index.ts`) **already includes full support** for `empGender`:

- ✅ TypeScript interface includes `empGender?: string`
- ✅ Field is extracted from payload
- ✅ Logged for debugging
- ✅ Included in ticket description
- ✅ Stored in `custom_fields` JSONB column
- ✅ Stored in `webhook_payload` JSONB column
- ✅ Returned in API response

**No Edge Function redeployment needed** - the field was already supported!

### 2. Documentation Updated ✅

**Files Updated:**

1. **JIRA_WEBHOOK_CONFIGURATION_GUIDE.md**
   - Added `empGender` to payload structure (2 locations)
   - Added field description in Field Descriptions table
   - Added custom field mapping: `customfield_25500` → `empGender`
   - Updated test curl command with gender example

2. **JIRA_INTEGRATION_SUMMARY.md**
   - Added `empGender` to field mappings table
   - Updated complete payload structure

3. **test-jira-webhook.sh**
   - Updated Test 1 payload to include `"empGender": "Male"`
   - Now tests the complete 15-field structure

---

## Field Mappings Reference

### Complete Field List (15 fields)

| # | Jira Field ID | Field Name | Webhook Field | Required |
|---|---------------|------------|---------------|----------|
| 1 | issue.key | Ticket Key | ticketKey | ✅ Yes |
| 2 | issue.assignee.emailAddress | Assignee Email | recEmail | ✅ Yes |
| 3 | issue.assignee.displayName | Assignee Name | receptionist_name | ✅ Yes |
| 4 | customfield_11703 | First Name | empName | ✅ Yes |
| 5 | customfield_11704 | Last Name | empSurname | ✅ Yes |
| 6 | customfield_11705 | Father Name | empFatherName | No |
| 7 | customfield_11760 | First Working Day | empFirstWorkingDay | ✅ Yes |
| 8 | customfield_21221 | Lowest Org Level | empLowest | No |
| 9 | customfield_20810 | Company | empCompany | ✅ Yes |
| 10 | customfield_16815 | Directorate | empDirectorate | No |
| 11 | customfield_11122 | Phone Number | empPhoneNumber | No |
| 12 | customfield_12046 | Email Username | part of empEmail | ✅ Yes |
| 13 | customfield_21208 | Email Domain | part of empEmail | ✅ Yes |
| 14 | customfield_21214 | Position | empPosition | ✅ Yes |
| 15 | **customfield_25500** | **Gender** | **empGender** | **No** |
| - | (hardcoded) | Request Type | type | ✅ Yes |

---

## Database Storage

### Where empGender is Stored

The `empGender` field is stored in the `jira_tickets` table in two JSONB columns:

1. **custom_fields** column:
   ```json
   {
     "empFatherName": "Michael",
     "empFirstWorkingDay": "2025-11-01",
     "empLowest": "Engineering Team",
     "empDirectorate": "Technology",
     "empCompany": "Digitain",
     "empPhoneNumber": "+1234567890",
     "empPosition": "Software Engineer",
     "empGender": "Male",
     "recEmail": "receptionist@digitain.com",
     "employeeFound": false,
     "requestType": "New_Employee"
   }
   ```

2. **webhook_payload** column:
   ```json
   {
     "ticketKey": "HRSD-123",
     "empName": "John",
     "empSurname": "Doe",
     "empFatherName": "Michael",
     "empFirstWorkingDay": "2025-11-01",
     "empLowest": "Engineering Team",
     "empDirectorate": "Technology",
     "empCompany": "Digitain",
     "empPhoneNumber": "+1234567890",
     "empEmail": "john.doe@digitain.com",
     "empPosition": "Software Engineer",
     "empGender": "Male",
     "receptionistName": "Jane Smith",
     "recEmail": "receptionist@digitain.com",
     "requestType": "New_Employee"
   }
   ```

3. **description** column (text format):
   ```
   Employee Details:
   Name: John Doe
   Father Name: Michael
   Position: Software Engineer
   Lowest Org Level: Engineering Team
   Directorate: Technology
   Company: Digitain
   Phone: +1234567890
   First Working Day: 2025-11-01
   Gender: Male
   Receptionist: Jane Smith
   Receptionist Email: receptionist@digitain.com
   Employee Email: john.doe@digitain.com
   ```

---

## Testing

### Test the Updated Payload

**Run the automated test script:**

```bash
./test-jira-webhook.sh
```

**Or test manually with curl:**

```bash
curl -X POST https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-GENDER-001",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Jane Smith",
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

**Expected Response:**

```json
{
  "success": true,
  "message": "Webhook processed successfully",
  "ticket_id": "uuid-here",
  "ticket_key": "TEST-GENDER-001",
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
    "gender": "Male",
    "email": "john.doe@digitain.com"
  },
  "receptionist": "Jane Smith",
  "receptionist_email": "receptionist@digitain.com"
}
```

### Verify in Database

```sql
-- Check the ticket was created with gender field
SELECT
  ticket_key,
  summary,
  custom_fields->>'empGender' as gender,
  webhook_payload->>'empGender' as payload_gender,
  description
FROM jira_tickets
WHERE ticket_key = 'TEST-GENDER-001';
```

**Expected Result:**
```
ticket_key        | TEST-GENDER-001
summary          | New Employee Request - John Doe
gender           | Male
payload_gender   | Male
description      | Employee Details:...Gender: Male...
```

---

## Action Items

### For Your Jira Team

✅ **Update Jira Automation Rule**

1. Log in to Jira: https://jirasd.digitain.com
2. Go to your project → Automation
3. Find the webhook automation rule
4. Edit the "Send web request" action
5. Update the JSON payload to include the new line:
   ```json
   "empGender": "{{customfield_25500}}"
   ```
6. Save the automation rule

### Verification Steps

After updating Jira:

1. ✅ Create a test ticket in Jira with all fields including gender
2. ✅ Verify webhook is sent (check Jira automation audit log)
3. ✅ Check ticket appears in DG Space → Jira Queue
4. ✅ Verify gender field is visible in ticket details
5. ✅ Check webhook logs in Supabase show gender field

---

## No Deployment Needed

**Important:** Since the Edge Function already supported the `empGender` field, **no redeployment is required**. The field was already being processed; you just need to update your Jira automation to send it.

---

## Summary

✅ **Edge Function:** Already supports `empGender` field
✅ **Documentation:** Updated with gender field details
✅ **Test Script:** Updated to include gender in test payload
✅ **Database:** Stores gender in custom_fields and webhook_payload
✅ **API Response:** Returns gender in employee_data object
✅ **Build:** Project builds successfully

**Next Step:** Update your Jira automation rule to include the `empGender` field using custom field ID `customfield_25500`.

---

**Your webhook integration now supports 15 employee fields plus the request type!**
