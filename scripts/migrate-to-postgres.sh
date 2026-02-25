#!/bin/bash

# PostgreSQL Migration Script
# Automates the migration process with error checking

set -e  # Exit on error

RESET='\033[0m'
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'

echo -e "${BLUE}═══════════════════════════════════════════════════════════${RESET}"
echo -e "${BLUE}    PostgreSQL Migration Script - DGSpace Management${RESET}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${RESET}"
echo ""

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null; then
    echo -e "${RED}❌ PostgreSQL is not installed${RESET}"
    echo ""
    echo "Install PostgreSQL:"
    echo "  Ubuntu/Debian: sudo apt-get install postgresql"
    echo "  macOS:         brew install postgresql@14"
    echo ""
    exit 1
fi

echo -e "${GREEN}✅ PostgreSQL is installed${RESET}"

# Check if database exists
DB_NAME=${DB_NAME:-dgspace}
DB_USER=${DB_USER:-postgres}

echo ""
echo -e "${YELLOW}Checking database...${RESET}"

if psql -U "$DB_USER" -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo -e "${YELLOW}⚠️  Database '$DB_NAME' already exists${RESET}"
    read -p "Do you want to drop and recreate it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${YELLOW}Dropping database...${RESET}"
        psql -U "$DB_USER" -c "DROP DATABASE IF EXISTS $DB_NAME;"
        psql -U "$DB_USER" -c "CREATE DATABASE $DB_NAME;"
        echo -e "${GREEN}✅ Database recreated${RESET}"
    else
        echo -e "${YELLOW}Using existing database${RESET}"
    fi
else
    echo -e "${YELLOW}Creating database...${RESET}"
    psql -U "$DB_USER" -c "CREATE DATABASE $DB_NAME;"
    echo -e "${GREEN}✅ Database created${RESET}"
fi

# Enable extensions
echo ""
echo -e "${YELLOW}Enabling extensions...${RESET}"
psql -U "$DB_USER" -d "$DB_NAME" << 'EOF'
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
EOF
echo -e "${GREEN}✅ Extensions enabled${RESET}"

# Apply migrations
echo ""
echo -e "${YELLOW}Applying migrations...${RESET}"

MIGRATION_DIR="server/migrations"

if [ ! -d "$MIGRATION_DIR" ]; then
    echo -e "${RED}❌ Migration directory not found: $MIGRATION_DIR${RESET}"
    exit 1
fi

for migration in "$MIGRATION_DIR"/00{1,2,3}_*.sql; do
    if [ -f "$migration" ]; then
        echo -e "  Applying $(basename $migration)..."
        psql -U "$DB_USER" -d "$DB_NAME" -f "$migration" -v ON_ERROR_STOP=1
        echo -e "${GREEN}  ✅ $(basename $migration)${RESET}"
    fi
done

# Skip RLS migration (004) for local development
echo -e "${BLUE}  ℹ️  Skipping RLS policies (004) for local development${RESET}"

# Create server .env if it doesn't exist
echo ""
echo -e "${YELLOW}Configuring environment...${RESET}"

if [ ! -f "server/.env" ]; then
    echo "Creating server/.env..."

    JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")

    cat > server/.env << EOF
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL=postgresql://$DB_USER:$DB_USER@localhost:5432/$DB_NAME

# JWT
JWT_SECRET=$JWT_SECRET
JWT_EXPIRY=24h

# CORS
CORS_ORIGIN=http://localhost:5173
EOF
    echo -e "${GREEN}✅ server/.env created${RESET}"
else
    echo -e "${BLUE}ℹ️  server/.env already exists${RESET}"
fi

# Create frontend .env if it doesn't exist
if [ ! -f ".env" ]; then
    echo "Creating .env..."
    cat > .env << 'EOF'
# Backend API
VITE_API_URL=http://localhost:3001

# Optional: Monitoring
# VITE_SENTRY_DSN=
# VITE_LOGROCKET_APP_ID=
EOF
    echo -e "${GREEN}✅ .env created${RESET}"
else
    echo -e "${BLUE}ℹ️  .env already exists${RESET}"
fi

# Install server dependencies
echo ""
echo -e "${YELLOW}Installing server dependencies...${RESET}"
cd server
npm install --silent
cd ..
echo -e "${GREEN}✅ Server dependencies installed${RESET}"

# Install frontend dependencies
echo ""
echo -e "${YELLOW}Installing frontend dependencies...${RESET}"
npm install --silent
echo -e "${GREEN}✅ Frontend dependencies installed${RESET}"

# Seed admin user
echo ""
echo -e "${YELLOW}Creating admin user...${RESET}"
node server/src/scripts/seed-admin.js

# Verify migration
echo ""
echo -e "${YELLOW}Verifying migration...${RESET}"
node server/src/scripts/verify-migration.js

# Success message
echo ""
echo -e "${GREEN}═══════════════════════════════════════════════════════════${RESET}"
echo -e "${GREEN}    🎉 Migration Complete!${RESET}"
echo -e "${GREEN}═══════════════════════════════════════════════════════════${RESET}"
echo ""
echo "Next steps:"
echo ""
echo "  1. Start backend (in terminal 1):"
echo -e "     ${BLUE}cd server && npm start${RESET}"
echo ""
echo "  2. Start frontend (in terminal 2):"
echo -e "     ${BLUE}npm run dev${RESET}"
echo ""
echo "  3. Open browser:"
echo -e "     ${BLUE}http://localhost:5173${RESET}"
echo ""
echo "  4. Login with:"
echo -e "     Email:    ${BLUE}admin@dgspace.com${RESET}"
echo -e "     Password: ${BLUE}Admin123!${RESET}"
echo ""
echo -e "${YELLOW}⚠️  Remember to change the admin password after first login!${RESET}"
echo ""
