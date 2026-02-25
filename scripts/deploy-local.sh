#!/bin/bash

###############################################################################
# DG Space Management System - Local Deployment Automation Script
#
# This script automates the deployment process for local server
# Run this on your local server after initial setup
###############################################################################

set -e  # Exit on error

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_DIR="/var/www/dgspace"
WEBHOOK_DIR="/var/www/dgspace-webhook"
BACKUP_DIR="/var/backups/dgspace"
LOG_FILE="/var/log/dgspace-deployment.log"

echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   DG Space Management System - Local Deployment Script    ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Function to log messages
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to confirm action
confirm() {
    read -p "$1 (y/n) " -n 1 -r
    echo
    [[ $REPLY =~ ^[Yy]$ ]]
}

###############################################################################
# Pre-flight Checks
###############################################################################

echo -e "${BLUE}📋 Running pre-flight checks...${NC}"
echo ""

# Check if running as root
if [ "$EUID" -eq 0 ]; then
    echo -e "${YELLOW}⚠️  Warning: Running as root. Consider using a regular user with sudo.${NC}"
    if ! confirm "Continue anyway?"; then
        exit 1
    fi
fi

# Check required commands
REQUIRED_COMMANDS=("node" "npm" "psql" "nginx" "git")
for cmd in "${REQUIRED_COMMANDS[@]}"; do
    if ! command_exists "$cmd"; then
        echo -e "${RED}❌ Error: $cmd is not installed${NC}"
        echo "Please install $cmd and try again"
        exit 1
    else
        echo -e "${GREEN}✅ $cmd found${NC}"
    fi
done

# Check Node.js version
NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Error: Node.js version 18 or higher is required${NC}"
    echo "Current version: $(node --version)"
    exit 1
fi
echo -e "${GREEN}✅ Node.js version: $(node --version)${NC}"

echo ""

###############################################################################
# Step 1: Create Directory Structure
###############################################################################

echo -e "${BLUE}📁 Step 1: Setting up directory structure...${NC}"

sudo mkdir -p "$PROJECT_DIR"
sudo mkdir -p "$WEBHOOK_DIR"
sudo mkdir -p "$BACKUP_DIR"
sudo mkdir -p /var/log

sudo chown -R $USER:www-data "$PROJECT_DIR" 2>/dev/null || sudo chown -R $USER:$USER "$PROJECT_DIR"
sudo chown -R $USER:www-data "$WEBHOOK_DIR" 2>/dev/null || sudo chown -R $USER:$USER "$WEBHOOK_DIR"
sudo chown -R $USER:$USER "$BACKUP_DIR"

log "Directory structure created"
echo -e "${GREEN}✅ Directories created${NC}"
echo ""

###############################################################################
# Step 2: Copy Project Files
###############################################################################

echo -e "${BLUE}📦 Step 2: Copying project files...${NC}"

if [ ! -d "$PROJECT_DIR/.git" ]; then
    echo "Where are your project files?"
    echo "1) Current directory"
    echo "2) Git repository"
    echo "3) Custom path"
    read -p "Choose option (1-3): " -n 1 -r
    echo

    case $REPLY in
        1)
            if confirm "Copy from current directory?"; then
                log "Copying from current directory"
                rsync -av --exclude 'node_modules' --exclude 'dist' --exclude '.git' ./ "$PROJECT_DIR/"
            fi
            ;;
        2)
            read -p "Enter git repository URL: " GIT_REPO
            log "Cloning from git: $GIT_REPO"
            git clone "$GIT_REPO" "$PROJECT_DIR"
            ;;
        3)
            read -p "Enter full path to project: " CUSTOM_PATH
            if [ -d "$CUSTOM_PATH" ]; then
                log "Copying from: $CUSTOM_PATH"
                rsync -av --exclude 'node_modules' --exclude 'dist' --exclude '.git' "$CUSTOM_PATH/" "$PROJECT_DIR/"
            else
                echo -e "${RED}❌ Path does not exist${NC}"
                exit 1
            fi
            ;;
    esac
else
    echo -e "${YELLOW}Project directory already exists${NC}"
    if confirm "Pull latest changes from git?"; then
        cd "$PROJECT_DIR"
        git pull
    fi
fi

echo -e "${GREEN}✅ Project files ready${NC}"
echo ""

###############################################################################
# Step 3: Install Dependencies
###############################################################################

echo -e "${BLUE}📚 Step 3: Installing dependencies...${NC}"

cd "$PROJECT_DIR"

if [ -f "package.json" ]; then
    log "Installing project dependencies"
    npm ci --production=false
    echo -e "${GREEN}✅ Project dependencies installed${NC}"
else
    echo -e "${RED}❌ package.json not found${NC}"
    exit 1
fi

# Copy webhook server
if [ -d "webhook-server" ]; then
    log "Setting up webhook server"
    rsync -av webhook-server/ "$WEBHOOK_DIR/"
    cd "$WEBHOOK_DIR"
    npm install
    echo -e "${GREEN}✅ Webhook server dependencies installed${NC}"
else
    echo -e "${YELLOW}⚠️  Webhook server directory not found${NC}"
fi

cd "$PROJECT_DIR"
echo ""

###############################################################################
# Step 4: Configure Environment
###############################################################################

echo -e "${BLUE}⚙️  Step 4: Configuring environment...${NC}"

if [ ! -f "$PROJECT_DIR/.env.production" ]; then
    if [ -f "$PROJECT_DIR/.env.local.template" ]; then
        log "Creating .env.production from template"
        cp "$PROJECT_DIR/.env.local.template" "$PROJECT_DIR/.env.production"
        echo -e "${YELLOW}⚠️  Please edit $PROJECT_DIR/.env.production with your settings${NC}"
        echo "Press Enter to open editor..."
        read
        ${EDITOR:-nano} "$PROJECT_DIR/.env.production"
    else
        echo -e "${RED}❌ Environment template not found${NC}"
        exit 1
    fi
fi

if [ ! -f "$WEBHOOK_DIR/.env" ]; then
    if [ -f "$WEBHOOK_DIR/.env.template" ]; then
        log "Creating webhook .env from template"
        cp "$WEBHOOK_DIR/.env.template" "$WEBHOOK_DIR/.env"
        echo -e "${YELLOW}⚠️  Please edit $WEBHOOK_DIR/.env with your settings${NC}"
        echo "Press Enter to open editor..."
        read
        ${EDITOR:-nano} "$WEBHOOK_DIR/.env"
    fi
fi

chmod 600 "$PROJECT_DIR/.env.production" 2>/dev/null || true
chmod 600 "$WEBHOOK_DIR/.env" 2>/dev/null || true

echo -e "${GREEN}✅ Environment configured${NC}"
echo ""

###############################################################################
# Step 5: Build Application
###############################################################################

echo -e "${BLUE}🔨 Step 5: Building application...${NC}"

cd "$PROJECT_DIR"

if confirm "Build application now?"; then
    log "Building application"
    npm run build

    if [ -d "dist" ]; then
        echo -e "${GREEN}✅ Application built successfully${NC}"
        ls -lh dist/
    else
        echo -e "${RED}❌ Build failed - dist directory not created${NC}"
        exit 1
    fi
else
    echo -e "${YELLOW}⚠️  Skipping build${NC}"
fi

echo ""

###############################################################################
# Step 6: Configure Nginx
###############################################################################

echo -e "${BLUE}🌐 Step 6: Configuring Nginx...${NC}"

if [ -f "$PROJECT_DIR/config/nginx.conf" ] || [ -f "$PROJECT_DIR/config/nginx-http-only.conf" ]; then
    echo "Which Nginx configuration do you want to use?"
    echo "1) Full configuration with HTTPS (recommended for production)"
    echo "2) HTTP only (for testing)"
    read -p "Choose option (1-2): " -n 1 -r
    echo

    case $REPLY in
        1)
            NGINX_CONFIG="$PROJECT_DIR/config/nginx.conf"
            ;;
        2)
            NGINX_CONFIG="$PROJECT_DIR/config/nginx-http-only.conf"
            ;;
        *)
            echo -e "${RED}Invalid option${NC}"
            exit 1
            ;;
    esac

    read -p "Enter your domain name (or IP address): " DOMAIN_NAME

    # Copy and customize Nginx config
    sudo cp "$NGINX_CONFIG" /etc/nginx/sites-available/dgspace
    sudo sed -i "s/your-domain.com/$DOMAIN_NAME/g" /etc/nginx/sites-available/dgspace
    sudo sed -i "s/www.your-domain.com/www.$DOMAIN_NAME/g" /etc/nginx/sites-available/dgspace

    # Enable site
    sudo ln -sf /etc/nginx/sites-available/dgspace /etc/nginx/sites-enabled/dgspace

    # Test configuration
    if sudo nginx -t; then
        echo -e "${GREEN}✅ Nginx configuration valid${NC}"
        if confirm "Reload Nginx now?"; then
            sudo systemctl reload nginx
            log "Nginx reloaded"
        fi
    else
        echo -e "${RED}❌ Nginx configuration test failed${NC}"
        exit 1
    fi
else
    echo -e "${YELLOW}⚠️  Nginx configuration files not found${NC}"
fi

echo ""

###############################################################################
# Step 7: Setup PM2
###############################################################################

echo -e "${BLUE}⚙️  Step 7: Setting up PM2 process manager...${NC}"

if ! command_exists pm2; then
    if confirm "PM2 not installed. Install it now?"; then
        sudo npm install -g pm2
    else
        echo -e "${YELLOW}⚠️  Skipping PM2 setup${NC}"
        echo ""
        echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
        echo -e "${GREEN}✅ Deployment completed (without PM2)${NC}"
        echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
        exit 0
    fi
fi

# Start webhook server with PM2
if [ -d "$WEBHOOK_DIR" ] && [ -f "$WEBHOOK_DIR/server.js" ]; then
    cd "$WEBHOOK_DIR"

    # Stop existing instance
    pm2 delete dgspace-webhook 2>/dev/null || true

    # Start new instance
    log "Starting webhook server with PM2"
    pm2 start server.js --name dgspace-webhook

    # Save PM2 configuration
    pm2 save

    # Setup startup script
    if confirm "Configure PM2 to start on system boot?"; then
        pm2 startup | tail -n 1 | sudo bash
        log "PM2 startup configured"
    fi

    echo -e "${GREEN}✅ Webhook server started${NC}"
    pm2 status
else
    echo -e "${YELLOW}⚠️  Webhook server not found${NC}"
fi

echo ""

###############################################################################
# Step 8: Setup SSL (Optional)
###############################################################################

echo -e "${BLUE}🔒 Step 8: SSL/HTTPS Configuration (optional)${NC}"

if confirm "Do you want to set up SSL with Let's Encrypt?"; then
    if ! command_exists certbot; then
        echo "Installing certbot..."
        sudo apt update
        sudo apt install -y certbot python3-certbot-nginx
    fi

    read -p "Enter your email for SSL certificate notifications: " SSL_EMAIL

    sudo certbot --nginx -d "$DOMAIN_NAME" -d "www.$DOMAIN_NAME" --email "$SSL_EMAIL" --agree-tos --non-interactive

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ SSL certificate installed${NC}"
        log "SSL certificate installed for $DOMAIN_NAME"

        # Test auto-renewal
        sudo certbot renew --dry-run
    else
        echo -e "${RED}❌ SSL setup failed${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Skipping SSL setup${NC}"
fi

echo ""

###############################################################################
# Final Summary
###############################################################################

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✅ Deployment Completed Successfully!${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${YELLOW}📋 Deployment Summary:${NC}"
echo ""
echo -e "  ${GREEN}✓${NC} Project Directory: $PROJECT_DIR"
echo -e "  ${GREEN}✓${NC} Webhook Server: $WEBHOOK_DIR"
echo -e "  ${GREEN}✓${NC} Application URL: http://$DOMAIN_NAME"
echo -e "  ${GREEN}✓${NC} Webhook Endpoint: http://$DOMAIN_NAME/api/webhook/jira"
echo ""
echo -e "${YELLOW}🔍 Next Steps:${NC}"
echo ""
echo "  1. Verify application is accessible:"
echo "     curl http://$DOMAIN_NAME"
echo ""
echo "  2. Test webhook endpoint:"
echo "     curl http://$DOMAIN_NAME/api/health"
echo ""
echo "  3. Update Jira automation with new webhook URL:"
echo "     http://$DOMAIN_NAME/api/webhook/jira"
echo ""
echo "  4. Check webhook server logs:"
echo "     pm2 logs dgspace-webhook"
echo ""
echo "  5. Monitor PM2 status:"
echo "     pm2 status"
echo ""
echo -e "${YELLOW}📚 Documentation:${NC}"
echo "  - Full guide: $PROJECT_DIR/LOCAL_DEPLOYMENT_GUIDE.md"
echo "  - Webhook docs: $WEBHOOK_DIR/README.md"
echo ""
echo -e "${GREEN}🎉 Your DG Space Management System is now deployed!${NC}"
echo ""

log "Deployment completed successfully"
