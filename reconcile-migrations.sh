#!/bin/bash

# Migration Reconciliation Script
# Safely reconciles migration drift between code and database

set -e

# Configuration
PROJECT_REF=${1:-""}
DATABASE_URL=${2:-$DATABASE_URL}
DRY_RUN=${3:-"true"}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🔧 Migration Reconciliation Script${NC}"
echo "=================================="

if [ -z "$DATABASE_URL" ]; then
    echo -e "${RED}❌ DATABASE_URL not provided${NC}"
    echo "Usage: $0 [project-ref] [database-url] [dry-run]"
    echo "Example: $0 your-project-ref postgresql://... false"
    exit 1
fi

echo -e "${BLUE}📊 Configuration:${NC}"
echo "   Project: ${PROJECT_REF:-'local'}"
echo "   Dry run: $DRY_RUN"

# Safety check
if [ "$DRY_RUN" != "false" ]; then
    echo -e "\n${YELLOW}⚠️  DRY RUN MODE - No changes will be made${NC}"
    echo -e "${BLUE}Set third parameter to 'false' to execute changes${NC}"
fi

# Step 1: Create backup
if [ "$DRY_RUN" = "false" ]; then
    echo -e "\n${BLUE}💾 Creating database backup...${NC}"
    BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
    
    if [ -n "$PROJECT_REF" ]; then
        supabase db dump --project-ref "$PROJECT_REF" > "$BACKUP_FILE"
    else
        pg_dump "$DATABASE_URL" > "$BACKUP_FILE"
    fi
    
    echo -e "${GREEN}✅ Backup saved to $BACKUP_FILE${NC}"
fi

# Step 2: Analyze current state
echo -e "\n${BLUE}🔍 Analyzing current migration state...${NC}"

# Get codebase migrations
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/' > code_migrations.txt
CODE_COUNT=$(wc -l < code_migrations.txt)

# Check if we have database migrations
if [ ! -f "db_migrations.txt" ]; then
    echo -e "${YELLOW}⚠️  Database migration list not found${NC}"
    echo -e "${BLUE}Generating from database...${NC}"
    
    psql "$DATABASE_URL" -c "
        SELECT version || '_' || name 
        FROM supabase_migrations.schema_migrations 
        ORDER BY version;
    " -t -A | grep -v '^$' > db_migrations.txt 2>/dev/null || {
        echo -e "${RED}❌ Failed to query database migrations${NC}"
        echo "Please ensure database is accessible and run analyze-migration-drift.sql manually"
        exit 1
    }
fi

DB_COUNT=$(wc -l < db_migrations.txt)

echo -e "${GREEN}✅ Code migrations: $CODE_COUNT${NC}"
echo -e "${GREEN}✅ Database migrations: $DB_COUNT${NC}"

# Step 3: Find drift
comm -23 code_migrations.txt db_migrations.txt > code_only.txt
comm -13 code_migrations.txt db_migrations.txt > db_only.txt

CODE_ONLY_COUNT=$(wc -l < code_only.txt)
DB_ONLY_COUNT=$(wc -l < db_only.txt)

echo -e "\n${YELLOW}📋 Drift Summary:${NC}"
echo -e "   Code-only: $CODE_ONLY_COUNT migrations"
echo -e "   DB-only:   $DB_ONLY_COUNT migrations"

# Step 4: Handle code-only migrations
if [ $CODE_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}📄 Code-Only Migrations:${NC}"
    
    cat code_only.txt | while read migration; do
        version=$(echo $migration | cut -d'_' -f1)
        name=$(echo $migration | cut -d'_' -f2-)
        file_path="supabase/migrations/${version}_${name}.sql"
        
        echo -e "\n${BLUE}🔍 Analyzing: $migration${NC}"
        
        if [ -f "$file_path" ]; then
            # Check what the migration does
            echo -e "   📁 File: $file_path"
            
            # Extract key operations
            if grep -q "CREATE TABLE" "$file_path"; then
                tables=$(grep "CREATE TABLE" "$file_path" | sed 's/.*CREATE TABLE[^A-Za-z]*\([A-Za-z_][A-Za-z0-9_]*\).*/\1/' | head -3)
                echo -e "   🏗️  Creates tables: $tables"
            fi
            
            if grep -q "ALTER TABLE" "$file_path"; then
                echo -e "   🔧 Contains table alterations"
            fi
            
            if grep -q "CREATE POLICY" "$file_path"; then
                echo -e "   🛡️  Creates RLS policies"
            fi
            
            if [ "$DRY_RUN" = "false" ]; then
                echo -e "${YELLOW}   ⚠️  Manual verification required before applying${NC}"
                echo -e "   Run: psql \$DATABASE_URL -f \"$file_path\""
                echo -e "   Or mark as applied if changes exist"
            fi
        else
            echo -e "${RED}   ❌ Migration file not found: $file_path${NC}"
        fi
    done
fi

# Step 5: Handle DB-only migrations
if [ $DB_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}🗄️  DB-Only Migrations:${NC}"
    
    cat db_only.txt | while read migration; do
        version=$(echo $migration | cut -d'_' -f1)
        name=$(echo $migration | cut -d'_' -f2-)
        file_path="supabase/migrations/${version}_${name}.sql"
        
        echo -e "\n${BLUE}📝 Creating placeholder: $migration${NC}"
        
        if [ "$DRY_RUN" = "false" ]; then
            cat > "$file_path" << PLACEHOLDER_EOF
/*
  # Database-Only Migration Placeholder
  
  This migration was found in the database but not in the codebase.
  The changes have already been applied to the database.
  
  Migration: ${version}_${name}
  Created: $(date)
  
  ## Status
  - Changes already exist in database schema
  - This is a no-op placeholder to maintain version consistency
  
  ## Action Taken
  - Created placeholder file to match database state
  - No schema changes needed
*/

-- No-op: Changes already applied in database
SELECT 'Migration placeholder - changes already applied to database' as status;
PLACEHOLDER_EOF
            echo -e "${GREEN}   ✅ Created: $file_path${NC}"
        else
            echo -e "${BLUE}   📝 Would create: $file_path${NC}"
        fi
    done
fi

# Step 6: Generate validation commands
cat > validate-reconciliation.sh << 'VALIDATION_EOF'
#!/bin/bash

# Migration Reconciliation Validation Script

set -e

echo "🧪 Validating Migration Reconciliation"
echo "====================================="

# Step 1: Local validation
echo "📍 Step 1: Local Database Reset and Test"
echo "supabase db reset"
echo "supabase db push"
echo "supabase db diff --schema public"
echo ""

# Step 2: Staging validation
echo "📍 Step 2: Staging Deployment"
echo "supabase db push --project-ref your-staging-ref"
echo "# Test application functionality"
echo ""

# Step 3: Production deployment
echo "📍 Step 3: Production Deployment (Maintenance Window)"
echo "# 1. Final backup"
echo "supabase db dump --project-ref your-prod-ref > final_backup_\$(date +%Y%m%d_%H%M%S).sql"
echo ""
echo "# 2. Deploy migrations"
echo "supabase db push --project-ref your-prod-ref"
echo ""
echo "# 3. Verify migration table"
echo "psql \$PROD_DATABASE_URL -c \"SELECT COUNT(*) FROM supabase_migrations.schema_migrations;\""
echo ""
echo "# 4. Application smoke tests"
echo "curl -f https://your-app.com/health"

VALIDATION_EOF

chmod +x validate-reconciliation.sh

echo -e "\n${GREEN}✅ Validation script created: validate-reconciliation.sh${NC}"

# Cleanup
rm -f code_migrations.txt code_only.txt db_only.txt

echo -e "\n${BLUE}📋 Next Steps:${NC}"
echo -e "1. Review reconciliation-plan.md"
echo -e "2. For code-only migrations, check if changes exist in DB"
echo -e "3. Run validate-reconciliation.sh for testing steps"
echo -e "4. Execute reconciliation during maintenance window"

if [ "$DRY_RUN" = "false" ]; then
    echo -e "\n${GREEN}🎉 Reconciliation completed!${NC}"
else
    echo -e "\n${YELLOW}💡 Run with 'false' as third parameter to execute changes${NC}"
fi