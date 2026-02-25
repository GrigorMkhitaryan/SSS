# 🚀 Complete Local Deployment Guide - PostgreSQL

**Complete guide to deploy Seat Management System on local server with local PostgreSQL database**

**Estimated Time**: 20-30 minutes
**Difficulty**: Intermediate
**Last Updated**: 2025-11-12

---

## 📋 Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [PostgreSQL Installation & Setup](#2-postgresql-installation--setup)
3. [Database Migration](#3-database-migration)
4. [Backend Server Setup](#4-backend-server-setup)
5. [Frontend Build & Deployment](#5-frontend-build--deployment)
6. [Testing & Verification](#6-testing--verification)
7. [Troubleshooting](#7-troubleshooting)
8. [Production Checklist](#8-production-checklist)

---

## 1. Prerequisites

### Required Software

Check if already installed:
```bash
node --version    # Should be v18+ or v20+
npm --version     # Should be 9+ or 10+
psql --version    # Should be PostgreSQL 14+
```

### Install Missing Software

**Ubuntu/Debian:**
```bash
# Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# PostgreSQL 14+
sudo apt-get install -y postgresql postgresql-contrib

# Nginx (optional, for production)
sudo apt-get install -y nginx
```

**macOS:**
```bash
# Using Homebrew
brew install node
brew install postgresql@14
brew install nginx

# Start PostgreSQL
brew services start postgresql@14
```

**Windows:**
- Download Node.js: https://nodejs.org/
- Download PostgreSQL: https://www.postgresql.org/download/windows/

---

## 2. PostgreSQL Installation & Setup

### 2.1 Start PostgreSQL

**Linux:**
```bash
sudo systemctl start postgresql
sudo systemctl enable postgresql
sudo systemctl status postgresql
```

**macOS:**
```bash
brew services start postgresql@14
brew services list
```

### 2.2 Create Database and User

**Connect as postgres user:**
```bash
sudo -u postgres psql
```

**Create database and user:**
```sql
-- Create database
CREATE DATABASE seat_management;

-- Create user with password
CREATE USER seat_admin WITH PASSWORD 'your_secure_password';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE seat_management TO seat_admin;

-- Connect to database
\c seat_management

-- Grant schema privileges
GRANT ALL ON SCHEMA public TO seat_admin;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO seat_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO seat_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO seat_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO seat_admin;

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Verify
\l     -- List databases
\du    -- List users
\q     -- Exit
```

### 2.3 Test Connection

```bash
psql -U seat_admin -d seat_management -h localhost
# Enter password when prompted
# You should see: seat_management=>
\q
```

---

## 3. Database Migration

### 3.1 Configure Connection String

**Create `.env` file in project root:**
```bash
# Navigate to your project
cd /path/to/seat-management-system

# Create .env file
cat > .env << 'EOF'
# Database Configuration
DATABASE_URL=postgresql://seat_admin:your_secure_password@localhost:5432/seat_management
DB_HOST=localhost
DB_PORT=5432
DB_NAME=seat_management
DB_USER=seat_admin
DB_PASSWORD=your_secure_password
DB_SSL=false

# JWT Configuration - CHANGE THESE!
JWT_SECRET=CHANGE_THIS_TO_64_CHARACTER_RANDOM_STRING
JWT_REFRESH_SECRET=CHANGE_THIS_TO_ANOTHER_64_CHARACTER_RANDOM_STRING

# Server Configuration
NODE_ENV=production
PORT=3001
FRONTEND_URL=http://localhost:3000

# CORS
CORS_ORIGIN=http://localhost:3000

# Session
SESSION_SECRET=CHANGE_THIS_TO_32_CHARACTER_RANDOM_STRING
EOF
```

**Generate secure secrets:**
```bash
# Generate JWT secrets
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(64).toString('hex'))"
node -e "console.log('SESSION_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"

# Copy these values to your .env file
```

### 3.2 Run Database Migrations

**Automated (recommended):**
```bash
bash scripts/migrate-to-postgres.sh
```

**Manual (if automated fails):**
```bash
export DATABASE_URL="postgresql://seat_admin:your_secure_password@localhost:5432/seat_management"

psql $DATABASE_URL -f server/migrations/001_initial_schema.sql
psql $DATABASE_URL -f server/migrations/002_realtime_triggers.sql
psql $DATABASE_URL -f server/migrations/003_enhanced_features.sql
psql $DATABASE_URL -f server/migrations/005_missing_functions.sql

# Note: Skip 004_rls_policies_optional.sql for PostgreSQL (optional)
```

### 3.3 Verify Migration

```bash
psql -U seat_admin -d seat_management -h localhost -c "
  SELECT 'Tables' as type, COUNT(*) as count
  FROM information_schema.tables
  WHERE table_schema = 'public'
  UNION ALL
  SELECT 'Functions' as type, COUNT(*) as count
  FROM pg_proc
  WHERE pronamespace = 'public'::regnamespace;
"
```

**Expected output:**
```
  type    | count
----------+-------
 Tables   |    26
 Functions|    40
```

### 3.4 Create Admin User

**Option A: Using seed script:**
```bash
cd server
node src/scripts/seed-admin.js
```

**Option B: Manual SQL:**
```sql
psql -U seat_admin -d seat_management -h localhost

-- Create admin user
INSERT INTO auth_users (id, email, password_hash, is_active)
VALUES (
  gen_random_uuid(),
  'admin@example.com',
  crypt('admin123', gen_salt('bf')),
  true
) RETURNING id;

-- Copy the returned ID and use it below
INSERT INTO user_profiles (id, email, full_name, role, is_active)
VALUES (
  'PASTE_ID_HERE',
  'admin@example.com',
  'System Administrator',
  'admin',
  true
);

-- Create roles
INSERT INTO roles (role_name, display_name, permissions, is_active) VALUES
  ('admin', 'Administrator', ARRAY['*'], true),
  ('manager', 'Manager', ARRAY['read', 'write', 'approve'], true),
  ('user', 'User', ARRAY['read'], true);

\q
```

---

## 4. Backend Server Setup

### 4.1 Install Dependencies

```bash
cd server
npm install
```

### 4.2 Configure Server Environment

**Create `server/.env`:**
```bash
cat > server/.env << 'EOF'
# Database
DATABASE_URL=postgresql://seat_admin:your_secure_password@localhost:5432/seat_management

# Server
NODE_ENV=production
PORT=3001

# JWT (use same secrets from root .env)
JWT_SECRET=your_64_char_secret_here
JWT_REFRESH_SECRET=your_64_char_refresh_secret_here
JWT_EXPIRATION=24h
JWT_REFRESH_EXPIRATION=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Session
SESSION_SECRET=your_32_char_session_secret_here

# Optional: JIRA
JIRA_WEBHOOK_SECRET=your_jira_secret_if_using
EOF
```

### 4.3 Start Backend Server

**Test run:**
```bash
cd server
npm start
```

**You should see:**
```
✓ Database connected successfully
✓ Server running on http://localhost:3001
```

**Test health endpoint:**
```bash
curl http://localhost:3001/api/health
# Should return: {"status":"ok","database":"connected"}
```

### 4.4 Configure as System Service (Production)

**Create systemd service (Linux):**
```bash
sudo nano /etc/systemd/system/seat-management-api.service
```

**Service configuration:**
```ini
[Unit]
Description=Seat Management API Server
After=network.target postgresql.service

[Service]
Type=simple
User=your-username
WorkingDirectory=/path/to/project/server
Environment=NODE_ENV=production
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

**Enable and start:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable seat-management-api
sudo systemctl start seat-management-api
sudo systemctl status seat-management-api
```

---

## 5. Frontend Build & Deployment

### 5.1 Configure Frontend

**Create `.env.production`:**
```bash
cd /path/to/project
cat > .env.production << 'EOF'
# API Configuration
VITE_API_URL=http://localhost:3001/api
VITE_WS_URL=ws://localhost:3001

# App Configuration
VITE_APP_NAME=Seat Management System
VITE_APP_ENV=production

# Features
VITE_ENABLE_REALTIME=true
VITE_ENABLE_AUDIT_LOG=true
EOF
```

### 5.2 Build Frontend

```bash
npm run build
# Should complete in ~20-25s
# Creates dist/ directory
```

### 5.3 Serve Frontend

**Option A: Simple (using serve):**
```bash
npm install -g serve
serve -s dist -p 3000
```

**Option B: Production (using Nginx):**

**Install Nginx:**
```bash
sudo apt-get install nginx  # Ubuntu/Debian
brew install nginx          # macOS
```

**Create Nginx config:**
```bash
sudo nano /etc/nginx/sites-available/seat-management
```

**Nginx configuration:**
```nginx
server {
    listen 80;
    server_name localhost;

    # Frontend static files
    location / {
        root /path/to/your/project/dist;
        index index.html;
        try_files $uri $uri/ /index.html;

        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # API proxy
    location /api/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket support
    location /ws {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 86400;
    }
}
```

**Enable and start Nginx:**
```bash
sudo ln -s /etc/nginx/sites-available/seat-management /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## 6. Testing & Verification

### 6.1 Database Check

```bash
psql -U seat_admin -d seat_management -h localhost -c "
  SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public' ORDER BY table_name;
"
```

### 6.2 Backend API Check

```bash
# Health check
curl http://localhost:3001/api/health

# Login test
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"admin123"}'
```

### 6.3 Frontend Access

**Open browser:**
```
http://localhost:3000  (if using serve)
http://localhost       (if using Nginx on port 80)
```

**Test checklist:**
- ✅ Login page loads
- ✅ Can login with admin@example.com / admin123
- ✅ Dashboard displays
- ✅ Employee management works
- ✅ Workstation management works
- ✅ Floor maps load
- ✅ Real-time updates work

---

## 7. Troubleshooting

### Database Connection Issues

**Check PostgreSQL:**
```bash
sudo systemctl status postgresql
sudo netstat -plnt | grep 5432
```

**Test connection:**
```bash
psql -U seat_admin -d seat_management -h localhost -W
```

**Grant permissions if needed:**
```sql
sudo -u postgres psql seat_management
GRANT ALL PRIVILEGES ON DATABASE seat_management TO seat_admin;
GRANT ALL ON SCHEMA public TO seat_admin;
```

### Backend Issues

**Check port:**
```bash
lsof -i :3001
# Kill if needed: kill -9 $(lsof -t -i:3001)
```

**Check logs:**
```bash
journalctl -u seat-management-api -f
```

### Frontend Issues

**Clear cache and rebuild:**
```bash
rm -rf dist node_modules/.vite
npm install
npm run build
```

### Nginx Issues

**Test config:**
```bash
sudo nginx -t
```

**Check logs:**
```bash
sudo tail -f /var/log/nginx/error.log
```

---

## 8. Production Checklist

### Security

- [ ] Change default admin password immediately
- [ ] Use strong JWT secrets (64+ characters)
- [ ] Restrict PostgreSQL to localhost only
- [ ] Configure firewall (allow only 80/443)
- [ ] Set file permissions: `chmod 600 .env`
- [ ] Never commit .env files to git

### SSL/HTTPS (Production)

```bash
# Install Let's Encrypt
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

### Database Backups

**Create backup script:**
```bash
#!/bin/bash
pg_dump -U seat_admin -h localhost seat_management | \
  gzip > /var/backups/seat_management_$(date +%Y%m%d_%H%M%S).sql.gz
```

**Schedule daily backups:**
```bash
crontab -e
# Add: 0 2 * * * /usr/local/bin/backup-seat-management.sh
```

### Monitoring

**View logs:**
```bash
# Backend
journalctl -u seat-management-api -f

# Nginx
sudo tail -f /var/log/nginx/access.log

# PostgreSQL
sudo tail -f /var/log/postgresql/postgresql-14-main.log
```

---

## 🎉 Success!

Your Seat Management System is now running locally with PostgreSQL!

**Access:**
- Frontend: http://localhost:3000 or http://localhost
- Backend API: http://localhost:3001/api
- Database: localhost:5432

**Default credentials:**
- Email: admin@example.com
- Password: admin123

**⚠️ IMPORTANT**: Change the default password immediately!

---

## 📊 Quick Reference

### Start/Stop Services

```bash
# PostgreSQL
sudo systemctl start postgresql
sudo systemctl stop postgresql

# Backend
sudo systemctl start seat-management-api
sudo systemctl stop seat-management-api

# Nginx
sudo systemctl start nginx
sudo systemctl stop nginx
```

### Database Commands

```bash
# Connect
psql -U seat_admin -d seat_management -h localhost

# Backup
pg_dump -U seat_admin -h localhost seat_management > backup.sql

# Restore
psql -U seat_admin -h localhost seat_management < backup.sql
```

### Check Status

```bash
# All services
sudo systemctl status postgresql
sudo systemctl status seat-management-api
sudo systemctl status nginx

# API health
curl http://localhost:3001/api/health

# Database connection
psql -U seat_admin -d seat_management -h localhost -c "SELECT version();"
```

---

## 📚 Additional Documentation

- **MIGRATION_COMPLETE_FINAL.md** - Complete migration documentation
- **POSTGRESQL_MIGRATION_GUIDE.md** - Technical migration details
- **docs/DATABASE_GUIDE.md** - Database schema reference
- **docs/API_REFERENCE.md** - API endpoints documentation

---

**Last Updated**: 2025-11-12
**Version**: 2.1.0
