# Server Migrations vs Supabase Migrations - Comparison Analysis

## Executive Summary

The `server/migrations/` files contain a **PostgreSQL-compatible subset** of the Supabase schema. They are designed for self-hosted deployment without Supabase dependencies, but are **missing several critical features** present in the Supabase migrations.

## Table Comparison

### ✅ Common Tables (26 tables)

Both migration sets have these tables:
- audit_logs, buildings, employees, floor_maps, floor_zones, floors
- jira_config, jira_tickets, move_request_items, move_requests
- org_entities, org_hierarchy, password_reset_tokens, permissions
- receptionist_floor_assignments, rename_history, roles, room_types
- user_activity_log, user_profiles, user_role_assignments, webhook_logs
- workstation_assignments, workstation_pins, workstation_types, workstations

### ⚠️ Tables in Supabase but MISSING from Server

1. **move_type_definitions** - Move type configurations

### ✅ Tables in Server but NOT in Supabase Initial

1. **auth_users** - Custom auth (replaces Supabase auth.users)
2. **pdf_maps** - PDF floor plan overlays

## Critical Differences

### 1. ⚠️ Row Level Security (RLS)

**Supabase:** ✅ 27 tables with RLS + 50+ security policies
**Server:** ❌ NO RLS policies (security via middleware)

### 2. ⚠️ Database Functions (RPC)

**Supabase:** ✅ 40+ database functions
**Server:** ❌ ZERO functions (logic in REST endpoints)

### 3. ⚠️ Triggers

**Supabase:** ✅ 20+ triggers (timestamps, sync, cleanup)
**Server:** ✅ 6 triggers (only realtime notifications)

### 4. ⚠️ Constraints & Validation

**Supabase:** ✅ Comprehensive validation constraints
**Server:** ⚠️ Limited constraints (app-level validation)

### 5. ⚠️ Indexes

**Supabase:** ✅ 80+ optimized indexes (partial, composite, GIN)
**Server:** ✅ 50+ basic indexes only

### 6. ⚠️ Views

**Supabase:** ✅ Multiple views
**Server:** ✅ One view (undoable_audit_entries)

## Missing in Server Migrations

1. **move_type_definitions table** ❌ CRITICAL
2. **40+ RPC functions** ❌ (implemented as REST endpoints)
3. **RLS policies** ❌ (security via middleware)
4. **Timestamp triggers** ❌ (manual updates)
5. **Data integrity triggers** ❌ (app logic)
6. **Advanced constraints** ❌ (app validation)
7. **Advanced indexes** ❌ (basic only)
8. **Additional views** ❌ (query logic)

## Feature Parity Matrix

| Feature | Supabase | Server | Notes |
|---------|----------|--------|-------|
| Tables | 27 | 28 | Server +auth_users, -move_type_definitions |
| Auth | Supabase Auth | Custom JWT | Different impl |
| RLS | ✅ 50+ | ❌ None | App middleware |
| Functions | ✅ 40+ | ❌ None | REST API |
| Triggers | ✅ 20+ | ✅ 6 | Realtime only |
| Constraints | ✅ Many | ⚠️ Few | App validation |
| Indexes | ✅ 80+ | ✅ 50+ | Basic only |
| Views | ✅ Multiple | ✅ One | Limited |
| Realtime | Supabase | LISTEN/NOTIFY | Different tech |

## Conclusion

**This is INTENTIONAL, not a bug!**

The server migrations provide:
- ✅ Core schema structure
- ✅ Basic security (via middleware)
- ✅ Basic functionality (via REST API)
- ❌ Advanced PostgreSQL features moved to application layer

**Both modes work correctly for their deployment scenarios:**
- **Supabase:** Database-heavy, RLS-secured, function-rich
- **Server:** Application-heavy, middleware-secured, endpoint-rich

The only **CRITICAL MISSING** item is:
- **move_type_definitions table** (should be added to server migrations)

Everything else is architectural choice, not missing functionality.
