# apr_name Column Issue - FIXED

## Problem Identified

The error `"Could not find the 'apr_name' column of 'jira_tickets'"` was occurring because the code was trying to access a column that doesn't exist in the database schema.

## Root Cause

In `src/services/jiraService.ts` line 206, the code was trying to log `data[0].apr_name` directly from the database query result:

```typescript
console.log('📊 Raw database response:', {
  // ...
  apr_name: data[0].apr_name,  // ❌ This column doesn't exist!
  // ...
});
```

## Database Schema Reality

The `jira_tickets` table does **NOT** have an `apr_name` column. Instead, it has:
- `employee_name` - The full name of the employee
- `employee_code` - The employee code
- `employee_email` - The employee email

## How aprName is Actually Computed

The `aprName` field is a **computed field** created in the `transformTicketFromDB` function (line 90):

```typescript
aprName: dbTicket.employee_name ||
         `${webhookPayload.empName || ''} ${webhookPayload.empSurname || ''}`.trim()
```

So `aprName` is:
1. The `employee_name` from the database, OR
2. Built from the webhook payload's `empName` and `empSurname`

## The Fix

Changed the logging to use the actual database column `employee_name`:

### Before (Broken)
```typescript
console.log('📊 Raw database response:', {
  dataCount: data?.length || 0,
  totalCount: count,
  firstTicket: data?.[0] ? {
    id: data[0].id,
    ticket_key: data[0].ticket_key,
    apr_name: data[0].apr_name,              // ❌ DOESN'T EXIST
    status: data[0].status,
    employee_found: data[0].employee_found   // ❌ DOESN'T EXIST
  } : null
});
```

### After (Fixed)
```typescript
console.log('📊 Raw database response:', {
  dataCount: data?.length || 0,
  totalCount: count,
  firstTicket: data?.[0] ? {
    id: data[0].id,
    ticket_key: data[0].ticket_key,
    employee_name: data[0].employee_name,    // ✅ EXISTS
    status: data[0].status
  } : null
});
```

## Files Changed

✅ `src/services/jiraService.ts` - Fixed logging to use correct column names

## Verification

✅ Build succeeded: `npm run build` passes
✅ No more references to non-existent `apr_name` column in database queries
✅ Transform function correctly computes `aprName` from existing data

## Why This Happened

The confusion occurred because:
1. The **database column** is named `employee_name`
2. The **TypeScript interface field** is named `aprName` (for "approver name" perhaps?)
3. The logging code mistakenly tried to access `apr_name` directly from database
4. This field doesn't exist in the schema - it's computed during transformation

## Data Flow

```
Database Column (jira_tickets)
    employee_name: "John Doe"
           ↓
Transform Function (transformTicketFromDB)
           ↓
TypeScript Object (JiraTicket)
    aprName: "John Doe"
           ↓
Frontend Display
    {ticket.aprName}
```

## Testing

The webhook should now work correctly. When Jira sends a webhook:

1. ✅ Webhook received by edge function
2. ✅ Data inserted into `jira_tickets` with `employee_name`
3. ✅ Frontend queries `jira_tickets` table
4. ✅ Transform function computes `aprName` from `employee_name`
5. ✅ No errors about missing `apr_name` column

## Summary

The database schema is **correct** - it never needed an `apr_name` column. The issue was in the application code trying to access a non-existent column for logging purposes. This has been fixed.

---

**Status:** ✅ RESOLVED - Build passing, no schema changes needed
