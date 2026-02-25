#!/bin/bash

###############################################################################
# Database Verification Script
#
# This script verifies that all migrations were applied correctly and the
# database schema is complete.
#
# Usage:
#   ./scripts/verify-database.sh
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Database configuration
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-bolt_local}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD}"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Bolt Database Verification Tool                 ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""

# Prompt for password if not set
if [ -z "$DB_PASSWORD" ]; then
    echo -e "${YELLOW}Enter PostgreSQL password for user '$DB_USER':${NC}"
    read -s DB_PASSWORD
    export PGPASSWORD="$DB_PASSWORD"
    echo ""
fi

# Helper function to run SQL query
run_query() {
    psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "$1" 2>/dev/null
}

# Check database connection
echo -e "${BLUE}Testing connection...${NC}"
if run_query "SELECT 1" > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Connected to database '$DB_NAME'${NC}"
else
    echo -e "${RED}✗ Failed to connect to database${NC}"
    exit 1
fi
echo ""

# Count tables
echo -e "${BLUE}Checking Tables...${NC}"
TABLE_COUNT=$(run_query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'")
echo -e "  Total tables: ${GREEN}$TABLE_COUNT${NC}"

# Expected tables
EXPECTED_TABLES=(
    "employees"
    "workstations"
    "buildings"
    "floors"
    "rooms"
    "floor_maps"
    "jira_tickets"
    "jira_config"
    "webhook_logs"
    "move_requests"
    "roles"
    "permissions"
    "role_permissions"
    "user_profiles"
    "user_role_assignments"
    "org_entities"
    "audit_logs"
)

echo -e "  Checking critical tables:"
MISSING_TABLES=0
for table in "${EXPECTED_TABLES[@]}"; do
    EXISTS=$(run_query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '$table'")
    if [ "$EXISTS" = "1" ]; then
        echo -e "    ${GREEN}✓${NC} $table"
    else
        echo -e "    ${RED}✗${NC} $table (missing)"
        MISSING_TABLES=$((MISSING_TABLES + 1))
    fi
done
echo ""

# Check RLS
echo -e "${BLUE}Checking Row Level Security (RLS)...${NC}"
RLS_ENABLED=$(run_query "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true")
echo -e "  Tables with RLS enabled: ${GREEN}$RLS_ENABLED${NC}"

RLS_DISABLED=$(run_query "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false")
if [ "$RLS_DISABLED" -gt 0 ]; then
    echo -e "  ${YELLOW}Warning: $RLS_DISABLED tables without RLS${NC}"
fi
echo ""

# Check Functions
echo -e "${BLUE}Checking Functions...${NC}"
FUNCTION_COUNT=$(run_query "SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = 'public'")
echo -e "  Total functions: ${GREEN}$FUNCTION_COUNT${NC}"

# Expected functions
EXPECTED_FUNCTIONS=(
    "handle_new_user"
    "user_has_permission"
    "get_user_roles"
    "update_updated_at_column"
    "unassign_workstation"
    "insert_jira_ticket"
)

echo -e "  Checking critical functions:"
MISSING_FUNCTIONS=0
for func in "${EXPECTED_FUNCTIONS[@]}"; do
    EXISTS=$(run_query "SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema = 'public' AND routine_name = '$func'")
    if [ "$EXISTS" -ge "1" ]; then
        echo -e "    ${GREEN}✓${NC} $func()"
    else
        echo -e "    ${RED}✗${NC} $func() (missing)"
        MISSING_FUNCTIONS=$((MISSING_FUNCTIONS + 1))
    fi
done
echo ""

# Check Triggers
echo -e "${BLUE}Checking Triggers...${NC}"
TRIGGER_COUNT=$(run_query "SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema = 'public'")
echo -e "  Total triggers: ${GREEN}$TRIGGER_COUNT${NC}"

# Check for critical trigger
AUTH_TRIGGER=$(run_query "SELECT COUNT(*) FROM pg_trigger WHERE tgname = 'on_auth_user_created'")
if [ "$AUTH_TRIGGER" -ge "1" ]; then
    echo -e "  ${GREEN}✓${NC} on_auth_user_created trigger exists"
else
    echo -e "  ${RED}✗${NC} on_auth_user_created trigger missing"
fi
echo ""

# Check RLS Policies
echo -e "${BLUE}Checking RLS Policies...${NC}"
POLICY_COUNT=$(run_query "SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public'")
echo -e "  Total RLS policies: ${GREEN}$POLICY_COUNT${NC}"
echo ""

# Check Roles table
echo -e "${BLUE}Checking Initial Data...${NC}"
ROLES_COUNT=$(run_query "SELECT COUNT(*) FROM roles" 2>/dev/null || echo "0")
echo -e "  Roles defined: ${GREEN}$ROLES_COUNT${NC}"

PERMISSIONS_COUNT=$(run_query "SELECT COUNT(*) FROM permissions" 2>/dev/null || echo "0")
echo -e "  Permissions defined: ${GREEN}$PERMISSIONS_COUNT${NC}"
echo ""

# Summary
echo -e "${BLUE}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                   Verification Summary                   ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════╝${NC}"

ISSUES=0

if [ "$TABLE_COUNT" -lt 20 ]; then
    echo -e "${RED}✗ Table count is low ($TABLE_COUNT). Expected 25+${NC}"
    ISSUES=$((ISSUES + 1))
else
    echo -e "${GREEN}✓ Table count is good ($TABLE_COUNT)${NC}"
fi

if [ "$MISSING_TABLES" -gt 0 ]; then
    echo -e "${RED}✗ Missing $MISSING_TABLES critical tables${NC}"
    ISSUES=$((ISSUES + 1))
else
    echo -e "${GREEN}✓ All critical tables exist${NC}"
fi

if [ "$RLS_ENABLED" -lt 15 ]; then
    echo -e "${YELLOW}⚠ RLS enabled on $RLS_ENABLED tables. Should be 20+${NC}"
    ISSUES=$((ISSUES + 1))
else
    echo -e "${GREEN}✓ RLS properly configured${NC}"
fi

if [ "$MISSING_FUNCTIONS" -gt 0 ]; then
    echo -e "${RED}✗ Missing $MISSING_FUNCTIONS critical functions${NC}"
    ISSUES=$((ISSUES + 1))
else
    echo -e "${GREEN}✓ All critical functions exist${NC}"
fi

if [ "$AUTH_TRIGGER" -eq 0 ]; then
    echo -e "${RED}✗ Auth trigger is missing${NC}"
    ISSUES=$((ISSUES + 1))
else
    echo -e "${GREEN}✓ Auth trigger is configured${NC}"
fi

if [ "$POLICY_COUNT" -lt 10 ]; then
    echo -e "${YELLOW}⚠ Low policy count ($POLICY_COUNT). Expected 20+${NC}"
else
    echo -e "${GREEN}✓ RLS policies are defined ($POLICY_COUNT)${NC}"
fi

echo ""

if [ "$ISSUES" -eq 0 ]; then
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║     Database verification passed! ✓                      ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${BLUE}Your database is ready to use!${NC}"
    exit 0
else
    echo -e "${RED}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║     Database verification found $ISSUES issue(s)              ║${NC}"
    echo -e "${RED}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${YELLOW}Review the issues above and re-run migrations if needed.${NC}"
    exit 1
fi
