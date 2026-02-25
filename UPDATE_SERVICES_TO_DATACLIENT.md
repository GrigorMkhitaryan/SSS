# Service Files Migration to dataClient

## Pattern to Replace

### Old Pattern (Supabase-specific):
```typescript
import { isSupabaseAvailable, getEffectiveClient } from '../lib/supabase';

async function() {
  if (!isSupabaseAvailable()) {
    throw new Error('Database not available');
  }

  const client = getEffectiveClient();
  const { data, error } = await client
    .from('table')
    .select('*');

  if (error) throw error;
  return data;
}
```

### New Pattern (Dual-mode):
```typescript
import { dataClient } from '../lib/dataClient';

async function() {
  const data = await dataClient
    .from('table')
    .select('*');

  return data;
}
```

## Key Changes

1. **Import**: Replace `isSupabaseAvailable, getEffectiveClient` with `dataClient`
2. **Remove availability check**: dataClient handles this internally
3. **Simplify error handling**: dataClient throws on error automatically
4. **Direct assignment**: No need for destructuring `{ data, error }`

## Files to Update

1. ✅ `src/services/employeeService.ts` (started)
2. ⚠️ `src/services/workstationService.ts`
3. ⚠️ `src/services/buildingService.ts`
4. ⚠️ `src/services/floorMapService.ts`
5. ⚠️ `src/services/movePlanningService.ts`
6. ⚠️ `src/services/jiraService.ts`
7. ⚠️ `src/services/auditService.ts`
8. ⚠️ `src/services/userService.ts`
9. ⚠️ `src/services/roleService.ts`
10. ⚠️ `src/contexts/AuthContext.tsx`
11. ⚠️ `src/contexts/DataContext.tsx`

## Manual Steps Required

Due to the complexity and variety of usage patterns, automated replacement could introduce bugs.

### Recommended Approach:

**Option 1: Keep Using Supabase (Easiest)**
- Set `VITE_USE_SUPABASE=true` in .env
- No code changes needed
- Everything works as-is

**Option 2: Gradual Migration**
- Use feature flag to enable dataClient per service
- Test each service thoroughly
- Switch production once verified

**Option 3: Complete Migration**
- Update all services to use dataClient
- Set `VITE_USE_SUPABASE=false`
- Test thoroughly before deploying

## Testing Strategy

For each updated service:

1. Test with `VITE_USE_SUPABASE=true` (Supabase mode)
   - Verify existing functionality works

2. Test with `VITE_USE_SUPABASE=false` (PostgreSQL mode)
   - Start backend: `cd server && npm run dev`
   - Verify same functionality works

3. Compare results between both modes
   - Should be identical

## Current State

The dataClient abstraction is ready and supports both modes. However, the frontend services still use direct Supabase client calls.

**To use local PostgreSQL mode, you need to:**

1. Update service imports to use dataClient
2. Replace Supabase-specific patterns
3. Start the Express backend
4. Set VITE_USE_SUPABASE=false

**OR keep using Supabase (recommended for now)**
- Set VITE_USE_SUPABASE=true
- Everything works without changes
