#!/bin/bash

# =====================================================================
# Quick Start Script for Local Deployment
# =====================================================================

set -e

echo "🚀 DGSpace Management System - Quick Start"
echo "=========================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Supabase CLI not found${NC}"
    echo "Install it with: npm install -g supabase"
    exit 1
fi

echo -e "${GREEN}✅ Supabase CLI found${NC}"

# Check if Docker is running
if ! docker info &> /dev/null; then
    echo -e "${RED}❌ Docker is not running${NC}"
    echo "Please start Docker Desktop and try again"
    exit 1
fi

echo -e "${GREEN}✅ Docker is running${NC}"
echo ""

# Step 1: Start Supabase
echo "📦 Step 1: Starting Supabase..."
if ! supabase status &> /dev/null; then
    supabase start
else
    echo -e "${YELLOW}⚠️  Supabase is already running${NC}"
fi

# Get Supabase credentials
SUPABASE_URL=$(supabase status | grep "API URL" | awk '{print $3}')
SUPABASE_ANON_KEY=$(supabase status | grep "anon key" | awk '{print $3}')
SUPABASE_SERVICE_KEY=$(supabase status | grep "service_role key" | awk '{print $3}')

echo -e "${GREEN}✅ Supabase started${NC}"
echo "   URL: $SUPABASE_URL"
echo ""

# Step 2: Create .env file
echo "📝 Step 2: Creating .env file..."
if [ -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file already exists, backing up to .env.backup${NC}"
    cp .env .env.backup
fi

cat > .env << EOF
# Supabase Configuration
VITE_SUPABASE_URL=$SUPABASE_URL
VITE_SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY
VITE_SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_KEY

# App Configuration
VITE_APP_NAME=DGSpace Management System
VITE_APP_VERSION=2.1.0

# Optional: Sentry (leave empty for local development)
VITE_SENTRY_DSN=
VITE_SENTRY_ENVIRONMENT=local

# Optional: LogRocket (leave empty for local development)
VITE_LOGROCKET_APP_ID=
EOF

echo -e "${GREEN}✅ .env file created${NC}"
echo ""

# Step 3: Install dependencies
echo "📦 Step 3: Installing dependencies..."
if [ ! -d "node_modules" ]; then
    npm install
else
    echo -e "${YELLOW}⚠️  Dependencies already installed, skipping...${NC}"
fi
echo -e "${GREEN}✅ Dependencies installed${NC}"
echo ""

# Step 4: Apply migrations
echo "🗄️  Step 4: Applying database migrations..."
echo -e "${YELLOW}⚠️  This will reset the database and apply all migrations${NC}"
read -p "Continue? (y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    supabase db reset
    echo -e "${GREEN}✅ Migrations applied${NC}"
else
    echo -e "${YELLOW}⚠️  Skipping migrations${NC}"
fi
echo ""

# Step 5: Create admin user
echo "👤 Step 5: Creating admin user..."
read -p "Create admin user? (y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Enter admin email (default: admin@example.com):"
    read -r ADMIN_EMAIL
    ADMIN_EMAIL=${ADMIN_EMAIL:-admin@example.com}

    echo "Enter admin password (default: Admin123!):"
    read -rs ADMIN_PASSWORD
    ADMIN_PASSWORD=${ADMIN_PASSWORD:-Admin123!}
    echo ""

    # Create admin user using Supabase CLI
    supabase auth admin create-user --email "$ADMIN_EMAIL" --password "$ADMIN_PASSWORD" --confirm

    echo -e "${GREEN}✅ Admin user created${NC}"
    echo "   Email: $ADMIN_EMAIL"
    echo "   Password: [hidden]"
else
    echo -e "${YELLOW}⚠️  Skipping admin user creation${NC}"
fi
echo ""

# Step 6: Verify setup
echo "✅ Step 6: Verifying setup..."
echo ""
echo "Running verification checks..."
psql "postgresql://postgres:postgres@localhost:54322/postgres" -f scripts/verify-migrations.sql > /dev/null 2>&1 || echo -e "${YELLOW}⚠️  Could not run verification script (psql not installed)${NC}"
echo ""

# Summary
echo "=========================================="
echo -e "${GREEN}🎉 Quick Start Complete!${NC}"
echo "=========================================="
echo ""
echo "📊 Supabase Dashboard: http://localhost:54323"
echo "🔐 Login with:"
echo "   Email: $ADMIN_EMAIL"
echo "   Password: [the password you entered]"
echo ""
echo "🚀 To start the development server:"
echo "   npm run dev"
echo ""
echo "📚 For detailed instructions, see:"
echo "   LOCAL_DEPLOYMENT_COMPLETE_GUIDE.md"
echo ""
