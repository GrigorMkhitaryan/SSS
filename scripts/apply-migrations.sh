#!/bin/bash

###############################################################################
# Apply All Migrations Script
#
# This script applies all Supabase migrations to a local PostgreSQL database
# in chronological order.
#
# Usage:
#   ./scripts/apply-migrations.sh
#
# Prerequisites:
#   - PostgreSQL installed and running
#   - Database created (or script will create it)
#   - psql command available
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

# Migration directory
MIGRATION_DIR="supabase/migrations"

echo -e "${BLUE}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Bolt Database Migration Applicator               ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if migration directory exists
if [ ! -d "$MIGRATION_DIR" ]; then
    echo -e "${RED}✗ Error: Migration directory not found: $MIGRATION_DIR${NC}"
    exit 1
fi

# Count migration files
MIGRATION_COUNT=$(ls -1 "$MIGRATION_DIR"/*.sql 2>/dev/null | wc -l)

if [ "$MIGRATION_COUNT" -eq 0 ]; then
    echo -e "${RED}✗ Error: No migration files found in $MIGRATION_DIR${NC}"
    exit 1
fi

echo -e "${BLUE}Configuration:${NC}"
echo -e "  Host:     ${DB_HOST}"
echo -e "  Port:     ${DB_PORT}"
echo -e "  Database: ${DB_NAME}"
echo -e "  User:     ${DB_USER}"
echo -e "  Migrations: ${MIGRATION_COUNT} files"
echo ""

# Prompt for password if not set
if [ -z "$DB_PASSWORD" ]; then
    echo -e "${YELLOW}Enter PostgreSQL password for user '$DB_USER':${NC}"
    read -s DB_PASSWORD
    export PGPASSWORD="$DB_PASSWORD"
    echo ""
fi

# Test database connection
echo -e "${BLUE}Testing database connection...${NC}"
if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -c '\q' 2>/dev/null; then
    echo -e "${GREEN}✓ Connection successful${NC}"
else
    echo -e "${RED}✗ Failed to connect to PostgreSQL${NC}"
    echo -e "${YELLOW}Make sure PostgreSQL is running and credentials are correct${NC}"
    exit 1
fi

# Check if database exists
echo -e "${BLUE}Checking if database '$DB_NAME' exists...${NC}"
DB_EXISTS=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'")

if [ "$DB_EXISTS" != "1" ]; then
    echo -e "${YELLOW}Database '$DB_NAME' does not exist. Creating...${NC}"
    createdb -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" "$DB_NAME"
    echo -e "${GREEN}✓ Database created${NC}"
else
    echo -e "${GREEN}✓ Database exists${NC}"
fi

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║              Applying Migrations                         ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""

# Initialize counters
SUCCESS_COUNT=0
FAIL_COUNT=0

# Apply each migration in chronological order
for migration_file in $(ls -1 "$MIGRATION_DIR"/*.sql | sort); do
    FILENAME=$(basename "$migration_file")
    echo -e "${BLUE}Applying:${NC} $FILENAME"

    if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -f "$migration_file" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Success${NC}"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo -e "${RED}✗ Failed${NC}"
        FAIL_COUNT=$((FAIL_COUNT + 1))
        echo -e "${YELLOW}Migration file: $migration_file${NC}"
        echo -e "${YELLOW}Try running manually to see error details:${NC}"
        echo -e "  psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -f \"$migration_file\""
        echo ""
        echo -e "${RED}Stopping migration process due to error${NC}"
        exit 1
    fi
    echo ""
done

# Summary
echo -e "${BLUE}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                   Summary                                ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════════╝${NC}"
echo -e "${GREEN}✓ Successful migrations: $SUCCESS_COUNT${NC}"
if [ "$FAIL_COUNT" -gt 0 ]; then
    echo -e "${RED}✗ Failed migrations:     $FAIL_COUNT${NC}"
else
    echo -e "${GREEN}✓ Failed migrations:     0${NC}"
fi
echo ""

if [ "$FAIL_COUNT" -eq 0 ]; then
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║     All migrations applied successfully! 🎉              ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    echo -e "${BLUE}Next steps:${NC}"
    echo -e "  1. Run verification script: ${YELLOW}./scripts/verify-database.sh${NC}"
    echo -e "  2. Connect to database: ${YELLOW}psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME${NC}"
    echo -e "  3. Start your application: ${YELLOW}npm run dev${NC}"
    exit 0
else
    echo -e "${RED}╔══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║     Migration process failed                             ║${NC}"
    echo -e "${RED}╚══════════════════════════════════════════════════════════╝${NC}"
    exit 1
fi
