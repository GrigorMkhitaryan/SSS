# Supabase Decoupling Implementation Plan

## Executive Summary

**Effort Estimate:** 40-60 hours (1-2 weeks full-time)
**Complexity:** High
**Risk:** Medium-High (major architectural change)

This plan outlines the complete refactoring required to decouple from Supabase and run against standard PostgreSQL.

---

## Phase 1: Backend API Setup (8-12 hours)

### Tasks

1. **Initialize Backend Project** ✅ (Done)
   - Created `server/` directory structure
   - Created `package.json` with dependencies
   - Set up `.env.example`

2. **Database Connection** ✅ (Done)
   - Created `config/database.js` with pg pool
   - Added query helpers and transaction support

3. **Authentication System** ✅ (Done)
   - Created `middleware/auth.js` for JWT validation
   - Created `controllers/authController.js` for auth endpoints
   - Implemented register, login, password change, password reset

4. **Employee Endpoints** ✅ (Partial)
   - Created `controllers/employeeController.js`
   - Implemented CRUD operations
   - Added bulk insert support

5. **Remaining Controllers** (TODO)
   - `controllers/workstationController.js` - Workstation CRUD + assign/unassign
   - `controllers/buildingController.js` - Buildings and floors
   - `controllers/floorMapController.js` - Floor maps and zones
   - `controllers/moveRequestController.js` - Move planning
   - `controllers/jiraController.js` - JIRA integration
   - `controllers/auditController.js` - Audit logs
   - `controllers/orgController.js` - Organization entities

6. **Routes** (TODO)
   - `routes/auth.js`
   - `routes/employees.js`
   - `routes/workstations.js`
   - `routes/buildings.js`
   - `routes/floorMaps.js`
   - `routes/moveRequests.js`
   - `routes/jira.js`
   - `routes/audit.js`
   - `routes/org.js`

7. **Main Server** (TODO)
   - `src/index.js` - Express app setup
   - Middleware configuration
   - Route registration
   - Error handling

---

## Phase 2: Database Migration (4-6 hours)

### Tasks

1. **Create auth_users Table**
   ```sql
   CREATE TABLE auth_users (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     email text UNIQUE NOT NULL,
     encrypted_password text NOT NULL,
     email_confirmed_at timestamptz,
     created_at timestamptz DEFAULT now(),
     updated_at timestamptz DEFAULT now()
   );
   ```

2. **Remove RLS Policies**
   - Drop all `CREATE POLICY` statements
   - Remove `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`
   - Security now handled in backend

3. **Update Foreign Keys**
   - Replace `REFERENCES auth.users(id)` with `REFERENCES auth_users(id)`

4. **Remove Supabase Functions**
   - Remove edge function dependencies
   - Convert RPC calls to backend endpoints

5. **Create Migration Script**
   - `server/src/scripts/migrate.js` - Run migrations
   - `server/migrations/` - Store migration files

---

## Phase 3: Frontend HTTP Client (2-4 hours)

### Tasks

1. **Create API Client** (TODO)
   ```typescript
   // src/lib/apiClient.ts
   class ApiClient {
     setToken(token: string)
     clearToken()
     get(endpoint: string)
     post(endpoint: string, data: any)
     put(endpoint: string, data: any)
     delete(endpoint: string)
   }
   ```

2. **Remove Supabase Client** (TODO)
   - Delete `src/lib/createSupabaseClient.ts`
   - Delete `src/lib/supabase.ts`
   - Remove `@supabase/supabase-js` from package.json

3. **Update Environment** (TODO)
   - Remove `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   - Add `VITE_API_URL=http://localhost:3001`

---

## Phase 4: Refactor Services (12-16 hours)

### Tasks

Each service file needs to be rewritten to use the HTTP client instead of Supabase:

1. **employeeService.ts** (2 hours)
   - Replace `supabase.from('employees')` with `apiClient.get('/api/employees')`
   - Update all CRUD operations
   - Handle errors appropriately

2. **workstationService.ts** (2 hours)
   - Replace Supabase queries
   - Update assign/unassign functions

3. **buildingService.ts** (1 hour)
   - Replace Supabase queries

4. **floorMapService.ts** (2 hours)
   - Replace Supabase queries
   - Handle file uploads differently

5. **movePlanningService.ts** (2 hours)
   - Replace Supabase queries

6. **jiraService.ts** (1 hour)
   - Replace Supabase queries

7. **auditService.ts** (1 hour)
   - Replace Supabase queries

8. **userService.ts** (1 hour)
   - Replace Supabase queries
   - Update user management

9. **roleService.ts** (1 hour)
   - Replace Supabase queries

10. **subscriptionService.ts** (1 hour)
    - Remove realtime subscriptions
    - Implement polling or SSE

---

## Phase 5: Authentication Refactor (4-6 hours)

### Tasks

1. **AuthContext.tsx** (2 hours)
   ```typescript
   // Replace Supabase Auth
   const login = async (email, password) => {
     const { user, token } = await apiClient.post('/api/auth/login', { email, password });
     apiClient.setToken(token);
     setUser(user);
   };

   const logout = async () => {
     await apiClient.post('/api/auth/logout');
     apiClient.clearToken();
     setUser(null);
   };
   ```

2. **Login.tsx** (1 hour)
   - Update to use new auth flow
   - Handle JWT tokens

3. **PasswordChangeModal.tsx** (1 hour)
   - Update to call backend endpoint

4. **UserManagement.tsx** (2 hours)
   - Update user creation/management

---

## Phase 6: Realtime Replacement (4-6 hours)

### Options

**Option A: Polling** (Simpler)
```typescript
useEffect(() => {
  const interval = setInterval(async () => {
    const data = await apiClient.get('/api/employees');
    setEmployees(data);
  }, 5000);
  return () => clearInterval(interval);
}, []);
```

**Option B: Server-Sent Events** (Better UX)
```javascript
// Backend
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  // Stream updates
});

// Frontend
const eventSource = new EventSource('/api/events');
eventSource.onmessage = (event) => {
  // Handle update
};
```

### Tasks

1. **Remove Supabase Realtime** (1 hour)
   - Delete `subscriptionService.ts` realtime code

2. **Implement Polling** (2 hours)
   - Add polling in DataContext
   - Add polling in relevant components

3. **OR Implement SSE** (3 hours)
   - Backend SSE endpoint
   - Frontend EventSource connection
   - Handle reconnection

---

## Phase 7: Component Updates (6-8 hours)

### Tasks

Components that directly use Supabase need updating:

1. **Dashboard.tsx** (1 hour)
2. **EmployeeManagement.tsx** (1 hour)
3. **Workstations.tsx** (1 hour)
4. **FloorMap.tsx** (1 hour)
5. **MovePlanning.tsx** (1 hour)
6. **JiraQueue.tsx** (1 hour)
7. **BuildingsOrgStructure.tsx** (1 hour)
8. **AuditLog.tsx** (1 hour)

---

## Phase 8: Testing & Debugging (6-8 hours)

### Tasks

1. **Backend Testing** (2 hours)
   - Test all endpoints with Postman/Insomnia
   - Verify authentication works
   - Check database operations

2. **Frontend Testing** (2 hours)
   - Test login/logout
   - Test employee CRUD
   - Test workstation assignment
   - Test floor maps

3. **Integration Testing** (2 hours)
   - End-to-end user flows
   - Error handling
   - Edge cases

4. **Performance Testing** (2 hours)
   - Load testing
   - Query optimization
   - Connection pooling

---

## Phase 9: Documentation (2-4 hours)

### Tasks

1. **Update README** (1 hour)
2. **API Documentation** (1 hour)
3. **Deployment Guide** (1 hour)
4. **Migration Guide** (1 hour)

---

## Files to Create

### Backend (19 files)

1. ✅ `server/package.json`
2. ✅ `server/.env.example`
3. ✅ `server/src/config/database.js`
4. ✅ `server/src/middleware/auth.js`
5. ✅ `server/src/controllers/authController.js`
6. ✅ `server/src/controllers/employeeController.js`
7. ⚠️ `server/src/controllers/workstationController.js`
8. ⚠️ `server/src/controllers/buildingController.js`
9. ⚠️ `server/src/controllers/floorMapController.js`
10. ⚠️ `server/src/controllers/moveRequestController.js`
11. ⚠️ `server/src/controllers/jiraController.js`
12. ⚠️ `server/src/controllers/auditController.js`
13. ⚠️ `server/src/routes/index.js`
14. ⚠️ `server/src/index.js`
15. ⚠️ `server/src/scripts/migrate.js`
16. ⚠️ `server/src/scripts/seed.js`
17. ⚠️ `server/migrations/001_auth_users.sql`
18. ⚠️ `server/migrations/002_main_schema.sql`
19. ⚠️ `server/README.md`

### Frontend (10 files)

1. ⚠️ `src/lib/apiClient.ts`
2. ⚠️ `src/services/employeeService.ts` (refactored)
3. ⚠️ `src/services/workstationService.ts` (refactored)
4. ⚠️ `src/services/floorMapService.ts` (refactored)
5. ⚠️ `src/services/movePlanningService.ts` (refactored)
6. ⚠️ `src/services/jiraService.ts` (refactored)
7. ⚠️ `src/services/auditService.ts` (refactored)
8. ⚠️ `src/services/userService.ts` (refactored)
9. ⚠️ `src/contexts/AuthContext.tsx` (refactored)
10. ⚠️ `src/contexts/DataContext.tsx` (refactored)

### Documentation (3 files)

1. ✅ `POSTGRESQL_DECOUPLING_GUIDE.md`
2. ✅ `DECOUPLING_IMPLEMENTATION_PLAN.md`
3. ⚠️ `API_DOCUMENTATION.md`

---

## Risks & Mitigation

### Risk 1: Data Loss During Migration
**Mitigation:**
- Backup database before migration
- Test migration on copy first
- Have rollback plan

### Risk 2: Authentication Bugs
**Mitigation:**
- Extensive testing of auth flows
- Keep old code until verified
- Use feature flags

### Risk 3: Performance Issues
**Mitigation:**
- Implement connection pooling
- Add database indexes
- Monitor query performance
- Use caching where appropriate

### Risk 4: Missing Features
**Mitigation:**
- Document all Supabase features used
- Map each to backend equivalent
- Test thoroughly

---

## Development Strategy

### Recommended Approach: Incremental Migration

1. **Keep Supabase Running**
   - Don't remove Supabase code initially
   - Run backend alongside Supabase

2. **Feature Flags**
   ```typescript
   const USE_NEW_API = import.meta.env.VITE_USE_NEW_API === 'true';

   const fetchEmployees = USE_NEW_API
     ? () => apiClient.get('/api/employees')
     : () => supabase.from('employees').select();
   ```

3. **Gradual Rollout**
   - Start with read-only operations
   - Move to writes after testing
   - Switch completely once verified

4. **Parallel Running**
   - Run both systems simultaneously
   - Compare results
   - Switch traffic gradually

---

## Timeline

### Week 1
- Days 1-2: Backend API setup
- Days 3-4: Database migration
- Day 5: Frontend HTTP client

### Week 2
- Days 1-3: Refactor services
- Day 4: Authentication refactor
- Day 5: Testing and debugging

### Week 3 (if needed)
- Days 1-2: Realtime replacement
- Days 3-4: Component updates
- Day 5: Documentation and deployment

---

## Success Criteria

- [ ] All backend endpoints working
- [ ] All frontend services refactored
- [ ] Authentication fully functional
- [ ] All CRUD operations working
- [ ] Move planning working
- [ ] JIRA integration working
- [ ] Audit logging working
- [ ] No Supabase dependencies remaining
- [ ] All tests passing
- [ ] Documentation complete
- [ ] Production deployment successful

---

## Rollback Plan

If issues arise:

1. **Immediate Rollback**
   ```bash
   git revert <commit>
   git push
   ```

2. **Restore Database**
   ```bash
   psql $DATABASE_URL < backup.sql
   ```

3. **Revert Environment**
   - Switch back to Supabase credentials
   - Disable backend API

4. **Investigate**
   - Review logs
   - Identify root cause
   - Fix issues
   - Try again

---

## Cost-Benefit Analysis

### Costs
- 40-60 hours development time
- Testing and debugging time
- Risk of bugs during migration
- Learning curve for new architecture

### Benefits
- No Supabase subscription fees ($25-2000+/month saved)
- Full control over backend
- No vendor lock-in
- Can use any PostgreSQL provider
- Better for on-premises deployment
- Easier to customize
- Standard tech stack (easier hiring)

### Break-Even
If Supabase costs > $25/month, break-even is ~2-3 months

---

## Recommendation

This is a **major architectural change** that requires careful planning and execution.

**Recommended if:**
- ✅ Cost savings are important
- ✅ You need on-premises deployment
- ✅ You want full backend control
- ✅ You have 1-2 weeks for the migration
- ✅ You have good test coverage

**Not recommended if:**
- ❌ Tight deadlines
- ❌ Limited development resources
- ❌ Supabase costs are acceptable
- ❌ Current setup works well

**My Suggestion:**
Unless there's a strong business reason (cost, compliance, control), consider staying with Supabase for now. The current integration works well, and Supabase provides many benefits (auth, realtime, RLS, storage, edge functions) that would need to be reimplemented.

If you do proceed, use the incremental migration strategy with feature flags to minimize risk.

---

## Next Steps

1. **Decision:** Confirm you want to proceed with decoupling
2. **Planning:** Review this plan with team
3. **Preparation:** Set up development environment
4. **Implementation:** Follow phases 1-9
5. **Testing:** Thorough testing at each phase
6. **Deployment:** Gradual rollout to production

Ready to proceed? Let me know which phase to start with!
