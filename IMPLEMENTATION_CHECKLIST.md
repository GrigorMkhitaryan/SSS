# Implementation Checklist - Workstation Unassignment Fix

## Pre-Implementation

- [ ] Read FIX_INDEX.md for overview
- [ ] Choose your implementation path:
  - [ ] Quick path: QUICK_FIX_GUIDE.md
  - [ ] Detailed path: APPLY_UNASSIGN_FIX.md
- [ ] Backup current database (recommended)
- [ ] Note current workstation states for testing

## Implementation Steps

### Database Fix
- [ ] Open Supabase SQL Editor
- [ ] Copy content from FIX_UNASSIGN_FUNCTION.sql
- [ ] Run the SQL script
- [ ] Verify no errors in execution
- [ ] Confirm function exists: `SELECT proname FROM pg_proc WHERE proname = 'unassign_workstation';`

### Cache Clearing
- [ ] Open browser Developer Console (F12)
- [ ] Run: `localStorage.clear();`
- [ ] Run: `sessionStorage.clear();`
- [ ] Run: `location.reload(true);`
- [ ] Or use the new cacheManager utility

### Testing
- [ ] Navigate to workstation management page
- [ ] Find a workstation with an employee assigned
- [ ] Note the workstation code and current assignment
- [ ] Click "Unassign" button
- [ ] Verify success message appears
- [ ] Verify UI updates immediately
- [ ] Check browser console for errors

## Verification

### Database Verification
- [ ] Run: `SELECT code, employee_code, assigned_user, assigned_team, status FROM workstations WHERE code = 'YOUR-CODE';`
- [ ] Confirm employee_code is NULL
- [ ] Confirm assigned_user is NULL
- [ ] Confirm assigned_team is NULL
- [ ] Confirm status is 'vacant'

### Audit Log Verification
- [ ] Run: `SELECT * FROM audit_logs WHERE entity_type = 'workstation' AND action = 'unassign' ORDER BY created_at DESC LIMIT 1;`
- [ ] Confirm entry exists
- [ ] Confirm entity_type is 'workstation' (singular)
- [ ] Confirm changes field contains workstation details

### UI Verification
- [ ] Workstation shows as "Vacant" in UI
- [ ] Employee code field is empty
- [ ] Status indicator shows vacant
- [ ] No errors in browser console
- [ ] Change appeared without manual refresh

## Post-Implementation

### Monitoring
- [ ] Monitor for any new unassignment requests
- [ ] Check audit logs are being created
- [ ] Verify realtime updates are working
- [ ] Watch for any error reports

### Documentation
- [ ] Update team on the fix
- [ ] Share location of diagnostic tools
- [ ] Document any custom configurations
- [ ] Note any environment-specific adjustments

## Troubleshooting

If issues occur:
- [ ] Run DIAGNOSE_UNASSIGN.sql
- [ ] Check function definition is correct
- [ ] Verify RLS policies
- [ ] Check grant permissions
- [ ] Clear cache again
- [ ] Review browser console errors

## Rollback Plan (If Needed)

If issues persist:
- [ ] Restore database from backup
- [ ] Check for conflicting functions
- [ ] Review error messages
- [ ] Run TEST_UNASSIGN_DIRECT.sql
- [ ] Contact support with diagnostic output

## Success Criteria

All must be checked:
- [ ] ✅ Function runs without errors
- [ ] ✅ Unassignment works in UI
- [ ] ✅ All assignment fields cleared in DB
- [ ] ✅ Status set to 'vacant'
- [ ] ✅ Audit logs created
- [ ] ✅ UI updates immediately
- [ ] ✅ No console errors
- [ ] ✅ Realtime subscriptions working

## Sign-Off

**Applied by**: ___________________  
**Date**: ___________________  
**Time**: ___________________  
**Environment**: ___________________  

**Verified by**: ___________________  
**Date**: ___________________  
**Time**: ___________________  

**Notes**:
_________________________________________________
_________________________________________________
_________________________________________________

---

**Status**: ⏳ Pending Implementation

Once completed, update status to: ✅ Implemented and Verified
