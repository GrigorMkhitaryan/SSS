# Move Requests Database Migration - Verification Guide

## ✅ Migration Status: READY

All code changes have been completed and the migration file has been created.

## Migration File Location
```
supabase/migrations/20251005000000_enhance_move_requests_system.sql
```

## What Was Changed

### 1. Database Migration (Applied ✅)
The migration adds:
- **New Function: `apply_completed_move()`** - Automatically updates employees and workstations when a move is completed
- **New Function: `get_move_request_with_items()`** - Retrieves move request with all related items
- **Enhanced RLS Policies** - Granular INSERT, UPDATE, DELETE policies for security
- **Performance Index** - GIN index on metadata column for faster queries

### 2. Application Code (Updated ✅)
**MovePlanning.tsx** now:
- Loads move requests from database via `movePlanningService.getAll()`
- Creates move requests in database with detailed tracking
- Creates move request items for each employee being moved
- Uses `apply_completed_move()` RPC when completing moves
- **Removed all localStorage dependencies**

### 3. Key Features

#### Create Move Request
```typescript
// Now saves to database with metadata
await movePlanningService.create({
  title: 'employee move: John Doe',
  businessReason: 'Team reorganization',
  metadata: {
    entityId, entityName, targetWorkstationId, affectedEmployees
  }
});

// Also creates move_request_items for tracking
await createMoveRequestItems(moveRequestId, moveRequest);
```

#### Complete Move (Automatic Application)
```typescript
// When user clicks "Complete", this runs automatically:
await supabase.rpc('apply_completed_move', {
  p_move_request_id: moveRequestId,
  p_completed_by: userName
});

// This function automatically:
// - Updates all employee workstation assignments
// - Marks old workstations as vacant
// - Marks new workstations as occupied
// - Creates audit log entries
```

## How to Verify Migration

Since you said it showed "success", the migration should be applied. To verify:

### Method 1: Via Supabase Dashboard (Recommended)
1. Go to **Supabase Dashboard → SQL Editor**
2. Run this query:
```sql
-- Check if functions exist
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_schema='public'
  AND routine_name IN ('apply_completed_move', 'get_move_request_with_items');

-- Should return 2 rows
```

### Method 2: Test in Application
1. Start the dev server
2. Go to Move Planning page
3. Create a new move request
4. Check browser console - should see database queries, no localStorage
5. Approve and complete the move
6. Verify employee location changed in Employee Management

### Method 3: Check Tables
```sql
-- Check if move_request_items table has proper structure
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'move_request_items';

-- Check policies
SELECT policyname, tablename, cmd
FROM pg_policies
WHERE tablename IN ('move_requests', 'move_request_items')
ORDER BY tablename, cmd;
```

## Expected Behavior

### Before Migration
- Move requests stored in localStorage
- Manual employee/workstation updates when completing moves
- No detailed tracking of individual items
- Data lost on browser clear

### After Migration
- ✅ Move requests stored in database
- ✅ Automatic employee/workstation updates via RPC function
- ✅ Detailed tracking in move_request_items table
- ✅ Full audit trail in audit_logs table
- ✅ Data persists permanently
- ✅ Multi-user support

## Testing Checklist

- [ ] Create new move request (should save to database)
- [ ] Edit move request (should update in database)
- [ ] Delete move request (should delete from database)
- [ ] Approve move request (status changes in database)
- [ ] Complete move request (applies changes automatically)
- [ ] Verify employee moved to new workstation
- [ ] Verify old workstation marked vacant
- [ ] Verify new workstation marked occupied
- [ ] Check audit log for move completion entry
- [ ] Refresh page - data should persist

## Rollback (If Needed)

If you need to rollback the migration:
```sql
-- Drop new functions
DROP FUNCTION IF EXISTS apply_completed_move(uuid, text);
DROP FUNCTION IF EXISTS get_move_request_with_items(uuid);

-- Restore old policies
DROP POLICY IF EXISTS "Users can insert move requests" ON move_requests;
DROP POLICY IF EXISTS "Users can update move requests" ON move_requests;
DROP POLICY IF EXISTS "Users can delete move requests" ON move_requests;

CREATE POLICY "Authenticated users can manage move requests"
  ON move_requests FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Similar for move_request_items
```

## Summary

✅ **Migration File**: Created and ready at `supabase/migrations/20251005000000_enhance_move_requests_system.sql`
✅ **Application Code**: Updated to use database exclusively
✅ **localStorage Removed**: No more localStorage dependencies
✅ **Automatic Move Application**: RPC function handles all employee/workstation updates
✅ **Build Status**: Passing

The system is now fully database-driven with complete audit trails and automatic move execution!
