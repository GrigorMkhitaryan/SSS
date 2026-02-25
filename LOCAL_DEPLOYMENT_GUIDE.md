# DG Space Management System - Local Server Deployment Guide

This guide provides complete instructions for deploying the DG Space Management System to your local server infrastructure.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Server Setup](#server-setup)
3. [Database Configuration](#database-configuration)
4. [Application Deployment](#application-deployment)
5. [Jira Webhook Configuration](#jira-webhook-configuration)
6. [Security Configuration](#security-configuration)
7. [Testing and Validation](#testing-and-validation)
8. [Monitoring and Maintenance](#monitoring-and-maintenance)

---

## Prerequisites

### Hardware Requirements

- **Minimum**: 2 CPU cores, 4GB RAM, 50GB storage
- **Recommended**: 4 CPU cores, 8GB RAM, 100GB SSD storage
- **Network**: Static IP address or dynamic DNS setup
- **Firewall**: Ability to open ports 80, 443, 5432

### Software Requirements

- **Operating System**: Ubuntu 20.04+ or CentOS 8+ (recommended) or Windows Server 2019+
- **Node.js**: Version 18.x or higher
- **PostgreSQL**: Version 14.x or higher
- **Nginx**: Latest stable version
- **PM2**: For process management (optional but recommended)
- **Git**: For version control

---

## 1. Server Setup

### Step 1.1: Update System Packages

```bash
# Ubuntu/Debian
sudo apt update && sudo apt upgrade -y

# CentOS/RHEL
sudo yum update -y
```

### Step 1.2: Install Node.js

```bash
# Using NodeSource repository (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v18.x or higher
npm --version
```

### Step 1.3: Install PostgreSQL

```bash
# Ubuntu/Debian
sudo apt install -y postgresql postgresql-contrib

# Start and enable PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify PostgreSQL is running
sudo systemctl status postgresql
```

### Step 1.4: Install Nginx

```bash
# Ubuntu/Debian
sudo apt install -y nginx

# Start and enable Nginx
sudo systemctl start nginx
sudo systemctl enable nginx
```

### Step 1.5: Install PM2 (Process Manager)

```bash
sudo npm install -g pm2

# Configure PM2 to start on system boot
pm2 startup
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u $USER --hp /home/$USER
```

---

## 2. Database Configuration

### Step 2.1: Create Database and User

```bash
# Switch to postgres user
sudo -u postgres psql

# In PostgreSQL shell, run:
```

```sql
-- Create database
CREATE DATABASE dgspace_management;

-- Create user with password
CREATE USER dgspace_admin WITH ENCRYPTED PASSWORD 'your_secure_password_here';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE dgspace_management TO dgspace_admin;

-- Connect to the database
\c dgspace_management

-- Grant schema privileges
GRANT ALL ON SCHEMA public TO dgspace_admin;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO dgspace_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO dgspace_admin;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Exit PostgreSQL
\q
```

### Step 2.2: Configure PostgreSQL for Remote Access

Edit PostgreSQL configuration:

```bash
# Edit postgresql.conf
sudo nano /etc/postgresql/14/main/postgresql.conf

# Find and modify:
listen_addresses = 'localhost'  # For local-only access
# OR
listen_addresses = '*'  # For network access (use with caution)
```

Edit access control:

```bash
# Edit pg_hba.conf
sudo nano /etc/postgresql/14/main/pg_hba.conf

# Add line for local application access:
host    dgspace_management    dgspace_admin    127.0.0.1/32    md5

# Restart PostgreSQL
sudo systemctl restart postgresql
```

### Step 2.3: Run Database Migrations

Navigate to your project directory and run migrations:

```bash
cd /path/to/your/project

# Install dependencies if not already installed
npm install

# Run all migrations in order
for file in supabase/migrations/*.sql; do
  echo "Applying migration: $file"
  PGPASSWORD='your_secure_password_here' psql -h localhost -U dgspace_admin -d dgspace_management -f "$file"
done
```

### Step 2.4: Verify Database Setup

```bash
# Connect to database
PGPASSWORD='your_secure_password_here' psql -h localhost -U dgspace_admin -d dgspace_management

# List all tables
\dt

# Check specific tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

# Exit
\q
```

---

## 3. Application Deployment

### Step 3.1: Clone or Copy Project to Server

```bash
# Create application directory
sudo mkdir -p /var/www/dgspace
sudo chown $USER:$USER /var/www/dgspace

# Copy your project files to the server
# Option 1: Using git
cd /var/www/dgspace
git clone <your-repository-url> .

# Option 2: Using rsync from your development machine
rsync -avz --exclude 'node_modules' /path/to/local/project/ user@server:/var/www/dgspace/
```

### Step 3.2: Configure Environment Variables

Create production environment file:

```bash
cd /var/www/dgspace

# Create .env.production file
cat > .env.production << 'EOF'
# Database Configuration
VITE_SUPABASE_URL=http://localhost:3000
VITE_SUPABASE_ANON_KEY=your_anon_key_here
VITE_SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# Database Connection String (for backend/edge functions)
DATABASE_URL=postgresql://dgspace_admin:your_secure_password_here@localhost:5432/dgspace_management

# Application Configuration
VITE_APP_VERSION=2.1.0
NODE_ENV=production

# Optional: Monitoring (if using)
VITE_SENTRY_DSN=
VITE_LOGROCKET_APP_ID=
EOF

# Set proper permissions
chmod 600 .env.production
```

### Step 3.3: Install Dependencies and Build

```bash
cd /var/www/dgspace

# Install production dependencies
npm ci --production=false

# Build the application
npm run build

# The built files will be in the 'dist' directory
ls -la dist/
```

### Step 3.4: Setup Webhook Edge Function (Local Alternative)

Since Supabase Edge Functions are cloud-specific, we'll create a Node.js Express server to handle webhooks:

```bash
# Create webhook server directory
mkdir -p /var/www/dgspace-webhook
cd /var/www/dgspace-webhook

# Initialize Node.js project
npm init -y

# Install dependencies
npm install express body-parser pg dotenv cors
```

Create the webhook server (see webhook deployment guide section for code).

### Step 3.5: Configure PM2 for Webhook Server

```bash
cd /var/www/dgspace-webhook

# Start webhook server with PM2
pm2 start server.js --name dgspace-webhook

# Save PM2 configuration
pm2 save

# Check status
pm2 status
```

---

## 4. Nginx Configuration

### Step 4.1: Create Nginx Server Block

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/dgspace
```

Add the following configuration:

```nginx
# Main application server
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;  # Replace with your domain or IP

    # Redirect to HTTPS (after SSL is configured)
    # return 301 https://$server_name$request_uri;

    root /var/www/dgspace/dist;
    index index.html;

    # Enable gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Serve static files
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Webhook endpoint proxy
    location /api/webhook {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Increase timeout for webhook processing
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
}
```

### Step 4.2: Enable Nginx Configuration

```bash
# Create symbolic link to enable site
sudo ln -s /etc/nginx/sites-available/dgspace /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### Step 4.3: Configure SSL/TLS (Recommended)

```bash
# Install Certbot for Let's Encrypt
sudo apt install certbot python3-certbot-nginx -y

# Obtain SSL certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Certbot will automatically configure Nginx for HTTPS
# Test automatic renewal
sudo certbot renew --dry-run
```

---

## 5. Jira Webhook Configuration

### Step 5.1: Determine Your Webhook URL

Your webhook URL will be:
- **With domain**: `https://your-domain.com/api/webhook/jira`
- **With IP**: `http://your-server-ip/api/webhook/jira`

### Step 5.2: Configure Jira Automation

1. Log in to your Jira instance at `https://jirasd.digitain.com`
2. Navigate to **Project Settings** → **Automation**
3. Find your existing automation rule for employee onboarding
4. Edit the **Send web request** action
5. Update the webhook URL to your new local server URL:
   ```
   https://your-domain.com/api/webhook/jira
   ```

### Step 5.3: Update Webhook Headers

Ensure your Jira automation includes these headers:
- **Content-Type**: `application/json`
- **Custom headers**: Any authentication tokens if required

### Step 5.4: Configure Webhook Payload

Your Jira automation should send JSON payload with these fields:
```json
{
  "ticketKey": "{{issue.key}}",
  "empName": "{{issue.customfield_xxxxx}}",
  "empSurname": "{{issue.customfield_xxxxx}}",
  "empFatherName": "{{issue.customfield_xxxxx}}",
  "empEmail": "{{issue.customfield_xxxxx}}",
  "empPosition": "{{issue.customfield_xxxxx}}",
  "empFirstWorkingDay": "{{issue.customfield_xxxxx}}",
  "empLowest": "{{issue.customfield_xxxxx}}",
  "empCompany": "{{issue.customfield_xxxxx}}",
  "empPhoneNumber": "{{issue.customfield_xxxxx}}",
  "empGender": "{{issue.customfield_xxxxx}}",
  "recEmail": "{{issue.reporter.emailAddress}}",
  "receptionist_name": "{{issue.reporter.displayName}}",
  "type": "{{issue.fields.issuetype.name}}"
}
```

### Step 5.5: Test Webhook Connection

From Jira, test the webhook by:
1. Creating a test ticket in your project
2. Triggering the automation
3. Checking webhook logs on your server:
   ```bash
   pm2 logs dgspace-webhook
   ```

---

## 6. Security Configuration

### Step 6.1: Configure Firewall

```bash
# Ubuntu/Debian with UFW
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable

# Check firewall status
sudo ufw status
```

### Step 6.2: Secure Database Access

```bash
# Ensure PostgreSQL only listens on localhost if not needed externally
sudo nano /etc/postgresql/14/main/postgresql.conf

# Set:
listen_addresses = 'localhost'

# Restart PostgreSQL
sudo systemctl restart postgresql
```

### Step 6.3: Set Proper File Permissions

```bash
# Application files
sudo chown -R $USER:www-data /var/www/dgspace
sudo chmod -R 755 /var/www/dgspace
sudo chmod 600 /var/www/dgspace/.env.production

# Webhook server
sudo chown -R $USER:www-data /var/www/dgspace-webhook
sudo chmod -R 755 /var/www/dgspace-webhook
```

### Step 6.4: Configure Application Security

Update your application code to use secure settings:
- Remove any hardcoded credentials
- Use environment variables for all sensitive data
- Enable CORS only for trusted domains
- Implement rate limiting for webhook endpoints

---

## 7. Testing and Validation

### Step 7.1: Test Application Access

```bash
# Test if application is accessible
curl http://localhost

# Or from browser
# Navigate to: http://your-domain.com or http://your-server-ip
```

### Step 7.2: Test Database Connection

```bash
# Check application logs
pm2 logs dgspace-webhook

# Look for successful database connection messages
```

### Step 7.3: Test Webhook Endpoint

```bash
# Send test webhook request
curl -X POST http://localhost:3001/webhook/jira \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-123",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@example.com",
    "type": "New_Employee"
  }'
```

### Step 7.4: Verify Application Features

1. Access the application web interface
2. Log in with admin credentials
3. Test each module:
   - Employee Management
   - Workstation Management
   - Floor Maps
   - Jira Queue (check if test webhook appears)
   - Reports

---

## 8. Monitoring and Maintenance

### Step 8.1: Setup Application Monitoring

```bash
# View PM2 process status
pm2 status

# View application logs
pm2 logs dgspace-webhook

# Monitor resource usage
pm2 monit
```

### Step 8.2: Configure Log Rotation

```bash
# Install PM2 log rotate module
pm2 install pm2-logrotate

# Configure log rotation
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### Step 8.3: Setup Database Backups

Create backup script:

```bash
# Create backup directory
sudo mkdir -p /var/backups/dgspace
sudo chown $USER:$USER /var/backups/dgspace

# Create backup script
cat > /home/$USER/backup-dgspace-db.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/var/backups/dgspace"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DB_NAME="dgspace_management"
DB_USER="dgspace_admin"
DB_PASSWORD="your_secure_password_here"

# Create backup
PGPASSWORD=$DB_PASSWORD pg_dump -h localhost -U $DB_USER $DB_NAME | gzip > $BACKUP_DIR/dgspace_backup_$TIMESTAMP.sql.gz

# Keep only last 7 days of backups
find $BACKUP_DIR -name "dgspace_backup_*.sql.gz" -mtime +7 -delete

echo "Backup completed: dgspace_backup_$TIMESTAMP.sql.gz"
EOF

# Make script executable
chmod +x /home/$USER/backup-dgspace-db.sh
```

### Step 8.4: Schedule Automated Backups

```bash
# Add to crontab
crontab -e

# Add line for daily backup at 2 AM
0 2 * * * /home/your-user/backup-dgspace-db.sh >> /var/log/dgspace-backup.log 2>&1
```

### Step 8.5: Monitor System Resources

```bash
# Check disk usage
df -h

# Check memory usage
free -h

# Check PostgreSQL connections
sudo -u postgres psql -c "SELECT count(*) FROM pg_stat_activity;"

# Check Nginx access logs
sudo tail -f /var/log/nginx/access.log

# Check Nginx error logs
sudo tail -f /var/log/nginx/error.log
```

---

## Troubleshooting

### Application Not Accessible

1. Check Nginx status: `sudo systemctl status nginx`
2. Check Nginx error logs: `sudo tail -f /var/log/nginx/error.log`
3. Verify file permissions in `/var/www/dgspace/dist`
4. Test Nginx configuration: `sudo nginx -t`

### Webhook Not Working

1. Check PM2 status: `pm2 status`
2. View webhook logs: `pm2 logs dgspace-webhook`
3. Test webhook locally: Use curl command from Step 7.3
4. Verify network connectivity from Jira to your server
5. Check firewall rules

### Database Connection Issues

1. Check PostgreSQL status: `sudo systemctl status postgresql`
2. Verify database credentials in `.env.production`
3. Test database connection:
   ```bash
   PGPASSWORD='password' psql -h localhost -U dgspace_admin -d dgspace_management -c "SELECT 1;"
   ```
4. Check PostgreSQL logs: `sudo tail -f /var/log/postgresql/postgresql-14-main.log`

### Performance Issues

1. Check system resources: `htop` or `top`
2. Monitor database performance:
   ```sql
   SELECT * FROM pg_stat_activity WHERE datname = 'dgspace_management';
   ```
3. Review slow query logs
4. Consider increasing server resources

---

## Maintenance Checklist

### Daily
- [ ] Check PM2 process status
- [ ] Review application error logs
- [ ] Monitor disk space usage

### Weekly
- [ ] Review webhook logs for failures
- [ ] Check database backup completion
- [ ] Review Nginx access logs for anomalies
- [ ] Update system security patches

### Monthly
- [ ] Test database restore from backup
- [ ] Review and optimize database queries
- [ ] Check SSL certificate expiration
- [ ] Review and update dependencies
- [ ] Perform application security audit

---

## Support and Additional Resources

- **Project Repository**: [Your Git Repository URL]
- **PostgreSQL Documentation**: https://www.postgresql.org/docs/
- **Nginx Documentation**: https://nginx.org/en/docs/
- **PM2 Documentation**: https://pm2.keymetrics.io/docs/
- **Node.js Documentation**: https://nodejs.org/docs/

---

## Next Steps

After completing this deployment:

1. **Update your team documentation** with new URLs and access information
2. **Train your team** on accessing the new local deployment
3. **Monitor the system** closely for the first few days
4. **Set up alerting** for critical issues (disk space, database down, etc.)
5. **Document any custom configurations** specific to your environment

---

**Deployment completed successfully! Your DG Space Management System is now running on your local server.**
