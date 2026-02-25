#!/bin/bash

###############################################################################
# Database Export Script for DG Space Management System
#
# This script exports your current Supabase database to local files
# Use this to migrate data from Supabase to your local PostgreSQL server
###############################################################################

set -e  # Exit on error

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== DG Space Database Export Tool ===${NC}"
echo ""

# Configuration
EXPORT_DIR="./database-export"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
EXPORT_SUBDIR="$EXPORT_DIR/export_$TIMESTAMP"

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo -e "${RED}Error: .env file not found${NC}"
    echo "Please create .env file with your Supabase credentials"
    exit 1
fi

# Load environment variables
source .env

# Validate required variables
if [ -z "$VITE_SUPABASE_URL" ] || [ -z "$VITE_SUPABASE_SERVICE_ROLE_KEY" ]; then
    echo -e "${RED}Error: Missing Supabase credentials in .env file${NC}"
    echo "Required: VITE_SUPABASE_URL, VITE_SUPABASE_SERVICE_ROLE_KEY"
    exit 1
fi

# Extract database connection string from Supabase URL
# Format: https://[PROJECT_REF].supabase.co
PROJECT_REF=$(echo $VITE_SUPABASE_URL | sed -n 's|https://\([^.]*\)\.supabase\.co|\1|p')

if [ -z "$PROJECT_REF" ]; then
    echo -e "${RED}Error: Could not parse Supabase project reference from URL${NC}"
    exit 1
fi

echo -e "${YELLOW}Project Reference: $PROJECT_REF${NC}"
echo ""

# Create export directory
mkdir -p "$EXPORT_SUBDIR"

echo -e "${GREEN}Export directory created: $EXPORT_SUBDIR${NC}"
echo ""

###############################################################################
# Option 1: Using Supabase CLI (Recommended)
###############################################################################

echo -e "${YELLOW}Checking for Supabase CLI...${NC}"

if command -v supabase &> /dev/null; then
    echo -e "${GREEN}Supabase CLI found!${NC}"
    echo ""

    read -p "Do you want to use Supabase CLI for export? (y/n) " -n 1 -r
    echo ""

    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${GREEN}Exporting database using Supabase CLI...${NC}"

        # Link to remote project
        echo "Linking to Supabase project..."
        supabase link --project-ref $PROJECT_REF

        # Export schema
        echo "Exporting database schema..."
        supabase db dump --local -f "$EXPORT_SUBDIR/schema.sql"

        # Export data
        echo "Exporting database data..."
        supabase db dump --data-only --local -f "$EXPORT_SUBDIR/data.sql"

        echo -e "${GREEN}Export completed successfully!${NC}"
        echo -e "Schema saved to: ${GREEN}$EXPORT_SUBDIR/schema.sql${NC}"
        echo -e "Data saved to: ${GREEN}$EXPORT_SUBDIR/data.sql${NC}"

        exit 0
    fi
fi

###############################################################################
# Option 2: Using pg_dump with connection string
###############################################################################

echo ""
echo -e "${YELLOW}Using pg_dump method...${NC}"
echo ""

# Construct database connection string
# Supabase uses pooler for connections: db.[PROJECT_REF].supabase.co:5432
DB_HOST="db.${PROJECT_REF}.supabase.co"
DB_PORT="5432"
DB_NAME="postgres"
DB_USER="postgres"

echo "Enter your Supabase database password:"
read -s DB_PASSWORD
echo ""

if [ -z "$DB_PASSWORD" ]; then
    echo -e "${RED}Error: Database password is required${NC}"
    exit 1
fi

# Test connection
echo "Testing database connection..."
PGPASSWORD=$DB_PASSWORD psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME -c "SELECT 1;" > /dev/null 2>&1

if [ $? -ne 0 ]; then
    echo -e "${RED}Error: Could not connect to database${NC}"
    echo "Please verify your credentials and try again"
    exit 1
fi

echo -e "${GREEN}Connection successful!${NC}"
echo ""

# Export schema only
echo "Exporting database schema..."
PGPASSWORD=$DB_PASSWORD pg_dump \
    -h $DB_HOST \
    -p $DB_PORT \
    -U $DB_USER \
    -d $DB_NAME \
    --schema=public \
    --schema-only \
    --no-owner \
    --no-acl \
    -f "$EXPORT_SUBDIR/schema.sql"

echo -e "${GREEN}Schema export completed${NC}"

# Export data only
echo "Exporting database data..."
PGPASSWORD=$DB_PASSWORD pg_dump \
    -h $DB_HOST \
    -p $DB_PORT \
    -U $DB_USER \
    -d $DB_NAME \
    --schema=public \
    --data-only \
    --no-owner \
    --no-acl \
    -f "$EXPORT_SUBDIR/data.sql"

echo -e "${GREEN}Data export completed${NC}"

# Export specific tables separately for easier verification
echo "Exporting individual tables..."

TABLES=(
    "employees"
    "workstations"
    "floor_maps"
    "jira_tickets"
    "jira_config"
    "webhook_logs"
    "move_requests"
    "users"
    "roles"
    "user_roles"
    "org_entities"
    "audit_logs"
)

mkdir -p "$EXPORT_SUBDIR/tables"

for table in "${TABLES[@]}"; do
    echo "  - Exporting $table..."
    PGPASSWORD=$DB_PASSWORD pg_dump \
        -h $DB_HOST \
        -p $DB_PORT \
        -U $DB_USER \
        -d $DB_NAME \
        --schema=public \
        --table=$table \
        --data-only \
        --no-owner \
        --no-acl \
        -f "$EXPORT_SUBDIR/tables/${table}.sql" 2>/dev/null || echo "    (table may not exist)"
done

echo -e "${GREEN}Individual table exports completed${NC}"
echo ""

###############################################################################
# Create import instructions
###############################################################################

cat > "$EXPORT_SUBDIR/IMPORT_INSTRUCTIONS.md" << 'EOF'
# Database Import Instructions

This directory contains your exported Supabase database.

## Files

- `schema.sql` - Complete database schema (tables, functions, triggers, etc.)
- `data.sql` - All data from all tables
- `tables/` - Individual table data exports

## Import to Local PostgreSQL

### Step 1: Create Database and User

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE dgspace_management;
CREATE USER dgspace_admin WITH ENCRYPTED PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE dgspace_management TO dgspace_admin;
\c dgspace_management
GRANT ALL ON SCHEMA public TO dgspace_admin;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
\q
```

### Step 2: Run Migrations First (Recommended)

It's better to use the migration files to create the schema:

```bash
cd /path/to/project
for file in supabase/migrations/*.sql; do
  echo "Applying: $file"
  PGPASSWORD='your_password' psql -h localhost -U dgspace_admin -d dgspace_management -f "$file"
done
```

### Step 3: Import Data Only

After migrations are applied, import only the data:

```bash
PGPASSWORD='your_password' psql -h localhost -U dgspace_admin -d dgspace_management -f data.sql
```

### Alternative: Import Everything at Once

If you prefer to import both schema and data:

```bash
# Import schema
PGPASSWORD='your_password' psql -h localhost -U dgspace_admin -d dgspace_management -f schema.sql

# Import data
PGPASSWORD='your_password' psql -h localhost -U dgspace_admin -d dgspace_management -f data.sql
```

### Verify Import

```bash
PGPASSWORD='your_password' psql -h localhost -U dgspace_admin -d dgspace_management

# In PostgreSQL shell:
\dt                          # List all tables
SELECT COUNT(*) FROM employees;
SELECT COUNT(*) FROM workstations;
SELECT COUNT(*) FROM jira_tickets;
\q
```

## Troubleshooting

### Permission Errors

If you encounter permission errors:

```sql
\c dgspace_management
ALTER SCHEMA public OWNER TO dgspace_admin;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO dgspace_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO dgspace_admin;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO dgspace_admin;
```

### Duplicate Key Errors

If importing data fails due to existing data:

```sql
-- Clear all tables
TRUNCATE employees, workstations, floor_maps, jira_tickets CASCADE;
```

Then re-run the import.

## Notes

- Always backup your database before importing
- Review the schema.sql file before importing to understand what will be created
- Some Supabase-specific functions may need adjustment for local PostgreSQL
- Ensure extensions (like uuid-ossp) are installed before importing
EOF

echo -e "${GREEN}Import instructions created: $EXPORT_SUBDIR/IMPORT_INSTRUCTIONS.md${NC}"
echo ""

###############################################################################
# Create summary report
###############################################################################

echo -e "${GREEN}=== Export Summary ===${NC}"
echo ""
echo "Export Location: $EXPORT_SUBDIR"
echo ""
echo "Files created:"
ls -lh "$EXPORT_SUBDIR" | grep -v "^total" | awk '{print "  - " $9 " (" $5 ")"}'
echo ""
echo "Table exports:"
ls -1 "$EXPORT_SUBDIR/tables" | wc -l | xargs echo "  Total tables:"
echo ""
echo -e "${GREEN}Next steps:${NC}"
echo "1. Review the IMPORT_INSTRUCTIONS.md file in the export directory"
echo "2. Copy the export directory to your local server"
echo "3. Follow the import instructions to restore the database"
echo ""
echo -e "${GREEN}Export completed successfully!${NC}"
