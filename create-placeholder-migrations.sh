#!/bin/bash

# Create Placeholder Migrations for DB-Only Entries
# This script creates no-op placeholder files for migrations that exist in DB but not in code

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}📝 Creating Placeholder Migration Files${NC}"
echo "======================================"

# Check if db_only_migrations.txt exists
if [ ! -f "db_only_migrations.txt" ]; then
    echo -e "${RED}❌ db_only_migrations.txt not found${NC}"
    echo -e "${YELLOW}Please run the drift analysis first:${NC}"
    echo "1. Run analyze-migration-drift.sql against your database"
    echo "2. Save the DB-only migration list as db_only_migrations.txt"
    echo "3. Re-run this script"
    exit 1
fi

# Read DB-only migrations and create placeholder files
while read -r migration; do
    if [ -z "$migration" ]; then
        continue
    fi
    
    version=$(echo "$migration" | cut -d'_' -f1)
    name=$(echo "$migration" | cut -d'_' -f2-)
    file_path="supabase/migrations/${version}_${name}.sql"
    
    echo -e "${BLUE}📄 Creating placeholder: ${version}_${name}${NC}"
    
    # Check if file already exists
    if [ -f "$file_path" ]; then
        echo -e "${YELLOW}⚠️  File already exists: $file_path${NC}"
        continue
    fi
    
    # Create placeholder migration file
    cat > "$file_path" << EOF
/*
  # Database-Only Migration Placeholder
  
  This migration exists in the database but was not found in the codebase.
  The changes have already been applied to the database.
  
  Migration: ${version}_${name}
  Applied in DB: [Check database for actual execution date]
  Created: $(date)
  
  ## Status
  - ✅ Changes already exist in database schema
  - ✅ This is a no-op placeholder to maintain version consistency
  - ✅ No schema changes needed
  
  ## Verification
  To verify the changes exist in the database, run:
  \`\`\`sql
  -- Check what this migration originally created
  -- Add specific verification queries based on migration content
  SELECT 'Migration ${version}_${name} - changes already in database' as status;
  \`\`\`
  
  ## Action Taken
  - Created placeholder file to match database migration table
  - No schema modifications performed
  - Maintains migration version consistency
*/

-- No-op: Changes already applied in database
-- This placeholder ensures migration version consistency
SELECT 
    '${version}_${name}' as migration,
    'placeholder' as type,
    'Changes already exist in database' as status,
    NOW() as verified_at;

-- Verification that this is a no-op
DO \$\$
BEGIN
    RAISE NOTICE 'Migration ${version}_${name}: Placeholder file - no changes applied';
    RAISE NOTICE 'All schema changes for this migration already exist in the database';
END
\$\$;
EOF
    
    echo -e "${GREEN}✅ Created: $file_path${NC}"
    
done < db_only_migrations.txt

echo -e "\n${GREEN}🎉 Placeholder creation completed!${NC}"
echo -e "${BLUE}📋 Next steps:${NC}"
echo "1. Review the created placeholder files"
echo "2. Run 'supabase db diff --schema public' to verify no changes needed"
echo "3. Test locally with 'supabase db reset && supabase db push'"
echo "4. Deploy to staging for validation"

# Count created files
CREATED_COUNT=$(wc -l < db_only_migrations.txt)
echo -e "\n${GREEN}📊 Summary: Created $CREATED_COUNT placeholder migration files${NC}"