#!/bin/bash

# Migration Drift Identification Script
# Compares codebase migrations with database migrations

set -e

echo "🔍 Migration Drift Analysis"
echo "=========================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Step 1: Generate codebase migration list
echo -e "${BLUE}📁 Analyzing codebase migrations...${NC}"
find supabase/migrations -name "*.sql" | sort | sed 's/.*\/\([0-9]*\)_\(.*\)\.sql/\1_\2/' > code_migrations.txt
CODE_COUNT=$(wc -l < code_migrations.txt)
echo -e "${GREEN}✅ Found $CODE_COUNT migrations in codebase${NC}"

# Step 2: Check if database migration list exists
if [ ! -f "db_migrations.txt" ]; then
    echo -e "${RED}❌ db_migrations.txt not found${NC}"
    echo -e "${YELLOW}Please run the SQL queries from analyze-migration-drift.sql first${NC}"
    echo -e "${BLUE}Then save the migration list as db_migrations.txt${NC}"
    exit 1
fi

DB_COUNT=$(wc -l < db_migrations.txt)
echo -e "${GREEN}✅ Found $DB_COUNT migrations in database${NC}"

# Step 3: Find differences
echo -e "\n${BLUE}🔍 Identifying drift...${NC}"

# Migrations only in code
comm -23 code_migrations.txt db_migrations.txt > code_only.txt
CODE_ONLY_COUNT=$(wc -l < code_only.txt)

# Migrations only in database
comm -13 code_migrations.txt db_migrations.txt > db_only.txt
DB_ONLY_COUNT=$(wc -l < db_only.txt)

# Step 4: Display results
echo -e "\n${YELLOW}📊 DRIFT ANALYSIS RESULTS${NC}"
echo -e "========================="
echo -e "Total migrations in code: $CODE_COUNT"
echo -e "Total migrations in DB:   $DB_COUNT"
echo -e "Code-only migrations:     $CODE_ONLY_COUNT"
echo -e "DB-only migrations:       $DB_ONLY_COUNT"

if [ $CODE_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}⚠️  MIGRATIONS IN CODE BUT NOT IN DATABASE:${NC}"
    cat code_only.txt | while read migration; do
        echo -e "   📄 $migration"
    done
    echo -e "\n${BLUE}Action needed: Check if changes exist, then apply or mark as applied${NC}"
fi

if [ $DB_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${YELLOW}⚠️  MIGRATIONS IN DATABASE BUT NOT IN CODE:${NC}"
    cat db_only.txt | while read migration; do
        echo -e "   🗄️  $migration"
    done
    echo -e "\n${BLUE}Action needed: Create placeholder files or generate corrective migrations${NC}"
fi

if [ $CODE_ONLY_COUNT -eq 0 ] && [ $DB_ONLY_COUNT -eq 0 ]; then
    echo -e "\n${GREEN}🎉 NO DRIFT DETECTED - Migrations are in sync!${NC}"
fi

# Step 5: Generate reconciliation commands
if [ $CODE_ONLY_COUNT -gt 0 ] || [ $DB_ONLY_COUNT -gt 0 ]; then
    echo -e "\n${BLUE}📝 Generating reconciliation plan...${NC}"
    
    cat > reconciliation-plan.md << EOF
# Migration Reconciliation Plan

Generated: $(date)
Code migrations: $CODE_COUNT
Database migrations: $DB_COUNT
Drift detected: $(($CODE_ONLY_COUNT + $DB_ONLY_COUNT)) items

## Code-Only Migrations ($CODE_ONLY_COUNT)

EOF

    if [ $CODE_ONLY_COUNT -gt 0 ]; then
        echo "These migrations exist in code but haven't been applied to the database:" >> reconciliation-plan.md
        echo "" >> reconciliation-plan.md
        
        cat code_only.txt | while read migration; do
            version=$(echo $migration | cut -d'_' -f1)
            name=$(echo $migration | cut -d'_' -f2-)
            
            echo "### $migration" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "**File:** \`supabase/migrations/${version}_${name}.sql\`" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "**Action Required:** Check if changes already exist in database" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "\`\`\`sql" >> reconciliation-plan.md
            echo "-- Option 1: If changes DON'T exist, apply migration" >> reconciliation-plan.md
            echo "-- supabase migration up --include-pattern=\"$version\"" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "-- Option 2: If changes DO exist, mark as applied" >> reconciliation-plan.md
            echo "INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)" >> reconciliation-plan.md
            echo "VALUES ('$version', '$name', NOW());" >> reconciliation-plan.md
            echo "\`\`\`" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
        done
    fi

    cat >> reconciliation-plan.md << EOF

## DB-Only Migrations ($DB_ONLY_COUNT)

EOF

    if [ $DB_ONLY_COUNT -gt 0 ]; then
        echo "These migrations exist in database but not in code:" >> reconciliation-plan.md
        echo "" >> reconciliation-plan.md
        
        cat db_only.txt | while read migration; do
            version=$(echo $migration | cut -d'_' -f1)
            name=$(echo $migration | cut -d'_' -f2-)
            
            echo "### $migration" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "**Action Required:** Create placeholder migration file" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
            echo "\`\`\`bash" >> reconciliation-plan.md
            echo "# Create placeholder file" >> reconciliation-plan.md
            echo "touch supabase/migrations/${version}_${name}.sql" >> reconciliation-plan.md
            echo "\`\`\`" >> reconciliation-plan.md
            echo "" >> reconciliation-plan.md
        done
    fi

    echo -e "${GREEN}✅ Reconciliation plan saved to reconciliation-plan.md${NC}"
fi

# Cleanup
echo -e "\n${BLUE}🧹 Cleaning up temporary files...${NC}"
rm -f code_migrations.txt

echo -e "\n${GREEN}🎉 Analysis complete!${NC}"
echo -e "${BLUE}Next steps:${NC}"
echo -e "1. Run the SQL queries in analyze-migration-drift.sql against your database"
echo -e "2. Save the migration list as db_migrations.txt"
echo -e "3. Re-run this script to see the drift analysis"
echo -e "4. Follow the reconciliation plan"