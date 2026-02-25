#!/bin/bash

# Migration Reconciliation Validation Script
# Comprehensive testing and validation procedures

set -e

# Configuration
PROJECT_REF=${1:-""}
STAGING_REF=${2:-""}
PROD_REF=${3:-""}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🧪 Migration Reconciliation Validation${NC}"
echo "====================================="

# Step 1: Local Validation
echo -e "\n${BLUE}📍 Step 1: Local Database Validation${NC}"
echo "-----------------------------------"

echo -e "${YELLOW}🔄 Resetting local database...${NC}"
supabase db reset

echo -e "${YELLOW}🚀 Applying all migrations...${NC}"
supabase db push

echo -e "${YELLOW}🔍 Checking for schema drift...${NC}"
DIFF_OUTPUT=$(supabase db diff --schema public)

if [ -n "$DIFF_OUTPUT" ]; then
    echo -e "${RED}❌ Schema drift detected after migration:${NC}"
    echo "$DIFF_OUTPUT"
    echo -e "${RED}🚨 STOP: Fix drift before proceeding${NC}"
    exit 1
else
    echo -e "${GREEN}✅ No schema drift - migrations are clean${NC}"
fi

echo -e "${YELLOW}📊 Verifying migration count...${NC}"
MIGRATION_COUNT=$(psql $DATABASE_URL -t -c "SELECT COUNT(*) FROM supabase_migrations.schema_migrations;")
CODE_MIGRATION_COUNT=$(find supabase/migrations -name "*.sql" | wc -l)

echo -e "   Database migrations: $MIGRATION_COUNT"
echo -e "   Code migrations: $CODE_MIGRATION_COUNT"

if [ "$MIGRATION_COUNT" -eq "$CODE_MIGRATION_COUNT" ]; then
    echo -e "${GREEN}✅ Migration counts match${NC}"
else
    echo -e "${RED}❌ Migration count mismatch${NC}"
    exit 1
fi

echo -e "${YELLOW}🔐 Verifying RLS policies...${NC}"
RLS_COUNT=$(psql $DATABASE_URL -t -c "
    SELECT COUNT(*) 
    FROM pg_tables 
    WHERE schemaname = 'public' 
    AND rowsecurity = true;
")
echo -e "   Tables with RLS enabled: $RLS_COUNT"

POLICY_COUNT=$(psql $DATABASE_URL -t -c "
    SELECT COUNT(*) 
    FROM pg_policies 
    WHERE schemaname = 'public';
")
echo -e "   Total RLS policies: $POLICY_COUNT"

echo -e "${GREEN}✅ Local validation completed successfully${NC}"

# Step 2: Staging Validation (if staging ref provided)
if [ -n "$STAGING_REF" ]; then
    echo -e "\n${BLUE}📍 Step 2: Staging Deployment Validation${NC}"
    echo "----------------------------------------"
    
    echo -e "${YELLOW}🚀 Deploying to staging...${NC}"
    supabase db push --project-ref "$STAGING_REF"
    
    echo -e "${YELLOW}📊 Verifying staging deployment...${NC}"
    STAGING_MIGRATION_COUNT=$(psql $STAGING_DATABASE_URL -t -c "SELECT COUNT(*) FROM supabase_migrations.schema_migrations;" 2>/dev/null || echo "0")
    echo -e "   Staging migration count: $STAGING_MIGRATION_COUNT"
    
    if [ "$STAGING_MIGRATION_COUNT" -eq "$CODE_MIGRATION_COUNT" ]; then
        echo -e "${GREEN}✅ Staging migration count matches${NC}"
    else
        echo -e "${RED}❌ Staging migration count mismatch${NC}"
        exit 1
    fi
    
    echo -e "${YELLOW}🔍 Testing staging application...${NC}"
    # Add your staging health checks here
    echo -e "   Run your integration tests against staging"
    echo -e "   Verify API endpoints work correctly"
    echo -e "   Test user authentication and permissions"
    
    echo -e "${GREEN}✅ Staging validation completed${NC}"
else
    echo -e "${YELLOW}⚠️  Staging validation skipped (no staging ref provided)${NC}"
fi

# Step 3: Production Deployment Plan
echo -e "\n${BLUE}📍 Step 3: Production Deployment Plan${NC}"
echo "------------------------------------"

cat << 'PROD_PLAN'
🚨 PRODUCTION DEPLOYMENT CHECKLIST

Pre-Deployment:
□ Schedule maintenance window (estimated 15 minutes)
□ Notify stakeholders of planned downtime
□ Verify staging tests passed
□ Prepare rollback communication

During Deployment:
□ Create final backup:
  supabase db dump --project-ref PROD_REF > final_backup_$(date +%Y%m%d_%H%M%S).sql

□ Deploy migrations:
  supabase db push --project-ref PROD_REF

□ Immediate verification:
  psql $PROD_DATABASE_URL -c "SELECT COUNT(*) FROM supabase_migrations.schema_migrations;"

□ Application smoke tests:
  curl -f https://your-app.com/health
  curl -f https://your-app.com/api/employees?limit=1

□ Monitor error logs for 15 minutes

Post-Deployment:
□ Verify application functionality
□ Monitor performance metrics
□ Update documentation
□ Send completion notification

Emergency Rollback (if needed):
□ Stop application traffic
□ Restore from backup: psql $PROD_DATABASE_URL < final_backup_*.sql
□ Verify restoration: SELECT COUNT(*) FROM employees;
□ Resume application traffic
□ Investigate and document issues
PROD_PLAN

# Step 4: Generate specific commands for this project
echo -e "\n${BLUE}📍 Step 4: Project-Specific Commands${NC}"
echo "-----------------------------------"

echo -e "${YELLOW}Based on your 41 migration files, here are the exact commands:${NC}"

cat << 'COMMANDS'
# 1. Run complete drift analysis
psql $DATABASE_URL -f complete-drift-analysis.sql > drift_analysis_results.txt

# 2. Review results and identify actions needed
cat drift_analysis_results.txt | grep -A 20 "CODE_ONLY"
cat drift_analysis_results.txt | grep -A 20 "DB_ONLY"

# 3. For each CODE_ONLY migration, check if changes exist:
# Example for employees table:
psql $DATABASE_URL -c "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'employees');"

# 4. Mark as applied if changes exist:
psql $DATABASE_URL -c "INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at) VALUES ('VERSION', 'NAME', NOW()) ON CONFLICT (version) DO NOTHING;"

# 5. Apply migration if changes don't exist:
supabase migration up --include-pattern="VERSION"

# 6. Create placeholders for DB_ONLY migrations:
./create-placeholder-migrations.sh

# 7. Final validation:
supabase db reset
supabase db push
supabase db diff --schema public  # Should be empty

# 8. Deploy to staging:
supabase db push --project-ref staging-ref

# 9. Deploy to production (maintenance window):
supabase db push --project-ref prod-ref
COMMANDS

echo -e "\n${GREEN}🎉 Validation framework ready!${NC}"
echo -e "${BLUE}📋 Next steps:${NC}"
echo "1. Run complete-drift-analysis.sql against your database"
echo "2. Review the results to identify specific drift items"
echo "3. Follow the reconciliation commands based on your results"
echo "4. Use this validation script to test each phase"

echo -e "\n${YELLOW}💡 Usage examples:${NC}"
echo "./validate-migration-reconciliation.sh                    # Local only"
echo "./validate-migration-reconciliation.sh '' staging-ref     # Local + staging"
echo "./validate-migration-reconciliation.sh '' staging-ref prod-ref  # Full pipeline"