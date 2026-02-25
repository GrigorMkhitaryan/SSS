#!/bin/bash

# Migration Drift Reconciliation Script
# This script helps identify and fix migration drift between code and database

set -e  # Exit on any error

echo "🔍 Migration Drift Analysis Starting..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_REF=${1:-"your-project-ref"}
DATABASE_URL=${2:-$DATABASE_URL}

if [ -z "$DATABASE_URL" ]; then
    echo -e "${RED}❌ DATABASE_URL not provided${NC}"
    echo "Usage: $0 [project-ref] [database-url]"
    exit 1
fi

echo -e "${BLUE}📊 Project: $PROJECT_REF${NC}"

# Step 1: Get migrations from codebase
echo -e "${BLUE}📁 Analyzing codebase migrations...${NC}"
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/' > code_migrations.txt
CODE_COUNT=$(wc -l < code_migrations.txt)
echo -e "${GREEN}✅ Found $CODE_COUNT migrations in codebase${NC}"

# Step 2: Get migrations from database
echo -e "${BLUE}🗄️ Querying database migrations...${NC}"
psql "$DATABASE_URL" -c "
    SELECT version || '_' || name 
    FROM supabase_migrations.schema_migrations 
    ORDER BY version;
" -t -A > db_migrations.txt 2>/dev/null || {
    echo -e "${RED}❌ Failed to query database migrations${NC}"
    echo "Please check your DATABASE_URL and ensure the database is accessible"
    exit 1
}

# Clean up database output (remove empty lines)
grep -v '^$' db_migrations.txt > db_migrations_clean.txt
mv db_migrations_clean.txt db_migrations.txt

DB_COUNT=$(wc -l < db_migrations.txt)
echo -e "${GREEN}✅ Found $DB_COUNT migrations in database${NC}"

# Step 3: Find differences
echo -e "${BLUE}🔍 Identifying drift...${NC}"

# Migrations only in code
comm -23 code_migrations.txt db_migrations.txt > code_only.txt
CODE_ONLY_COUNT=$(wc -l < code_only.txt)

# Migrations only in database  
comm -13 code_migrations.txt db_migrations.txt > db_only.txt
DB_ONLY_COUNT=$(wc -l < db_only.txt)

echo -e "${YELLOW}📋 Drift Analysis Results:${NC}"
echo -e "   Code-only migrations: $CODE_ONLY_COUNT"
echo -e "   DB-only migrations: $DB_ONLY_COUNT"

# Step 4: Display results
if [ $CODE_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}⚠️ Migrations in CODE but not in DATABASE:${NC}"
    cat code_only.txt | while read migration; do
        echo -e "   📄 $migration"
    done
fi

if [ $DB_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}⚠️ Migrations in DATABASE but not in CODE:${NC}"
    cat db_only.txt | while read migration; do
        echo -e "   🗄️ $migration"
    done
fi

# Step 5: Generate reconciliation commands
echo -e "\n${BLUE}🛠️ Generating reconciliation plan...${NC}"

cat > reconciliation_plan.md << EOF
# Migration Reconciliation Plan

Generated: $(date)
Project: $PROJECT_REF
Code migrations: $CODE_COUNT
Database migrations: $DB_COUNT

## Code-Only Migrations ($CODE_ONLY_COUNT)

EOF

if [ $CODE_ONLY_COUNT -gt 0 ]; then
    echo "These migrations exist in code but haven't been applied to the database:" >> reconciliation_plan.md
    echo "" >> reconciliation_plan.md
    
    cat code_only.txt | while read migration; do
        version=$(echo $migration | cut -d'_' -f1)
        name=$(echo $migration | cut -d'_' -f2-)
        
        echo "### $migration" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
        echo "**Action Required:** Check if changes already exist in database" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
        echo "\`\`\`sql" >> reconciliation_plan.md
        echo "-- If changes DON'T exist, apply migration:" >> reconciliation_plan.md
        echo "-- supabase migration up --include-pattern=\"$version\"" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
        echo "-- If changes DO exist, mark as applied:" >> reconciliation_plan.md
        echo "INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)" >> reconciliation_plan.md
        echo "VALUES ('$version', '$name', NOW());" >> reconciliation_plan.md
        echo "\`\`\`" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
    done
fi

cat >> reconciliation_plan.md << EOF

## DB-Only Migrations ($DB_ONLY_COUNT)

EOF

if [ $DB_ONLY_COUNT -gt 0 ]; then
    echo "These migrations exist in database but not in code:" >> reconciliation_plan.md
    echo "" >> reconciliation_plan.md
    
    cat db_only.txt | while read migration; do
        version=$(echo $migration | cut -d'_' -f1)
        name=$(echo $migration | cut -d'_' -f2-)
        
        echo "### $migration" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
        echo "**Action Required:** Create placeholder migration file" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
        echo "\`\`\`bash" >> reconciliation_plan.md
        echo "# Create placeholder file" >> reconciliation_plan.md
        echo "touch supabase/migrations/${version}_${name}.sql" >> reconciliation_plan.md
        echo "\`\`\`" >> reconciliation_plan.md
        echo "" >> reconciliation_plan.md
    done
fi

cat >> reconciliation_plan.md << EOF

## Validation Commands

\`\`\`bash
# 1. Test locally
supabase db reset
supabase db push

# 2. Verify no drift
supabase db diff --schema public

# 3. Deploy to staging
supabase db push --project-ref staging-ref

# 4. Deploy to production (during maintenance window)
supabase db push --project-ref $PROJECT_REF
\`\`\`

## Emergency Rollback

\`\`\`sql
-- If something goes wrong, restore from backup
-- psql \$DATABASE_URL < backup_$(date +%Y%m%d_%H%M%S).sql
\`\`\`
EOF

echo -e "${GREEN}✅ Reconciliation plan generated: reconciliation_plan.md${NC}"

# Step 6: Generate current schema diff
echo -e "\n${BLUE}📊 Generating current schema diff...${NC}"
supabase db diff --schema public > current_schema_diff.sql 2>/dev/null || {
    echo -e "${YELLOW}⚠️ Could not generate schema diff (supabase CLI may not be configured)${NC}"
}

# Cleanup
rm -f code_migrations.txt db_migrations.txt code_only.txt db_only.txt

echo -e "\n${GREEN}🎉 Analysis complete!${NC}"
echo -e "${BLUE}📋 Next steps:${NC}"
echo -e "   1. Review reconciliation_plan.md"
echo -e "   2. Run the database query in check-migration-drift.sql"
echo -e "   3. Execute reconciliation commands in staging first"
echo -e "   4. Apply to production during maintenance window"

echo -e "\n${YELLOW}⚠️ Remember:${NC}"
echo -e "   - Always backup before making changes"
echo -e "   - Test in staging first"
echo -e "   - Monitor during production deployment"