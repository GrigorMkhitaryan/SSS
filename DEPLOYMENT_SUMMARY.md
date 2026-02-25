# DG Space Management System - Local Deployment Package

## 🎯 Overview

This package contains everything you need to deploy your DG Space Management System to a local server infrastructure.

## 📦 What's Included

### 1. **Main Deployment Guide** (`LOCAL_DEPLOYMENT_GUIDE.md`)
Comprehensive step-by-step guide covering:
- Server setup and prerequisites
- Database configuration
- Application deployment
- Nginx configuration
- Security setup
- Monitoring and maintenance

### 2. **Database Export Script** (`scripts/export-database.sh`)
Automated script to export your current Supabase database:
- Schema export
- Data export
- Individual table exports
- Import instructions

### 3. **Environment Configuration**
- `.env.local.template` - Template for application environment variables
- `scripts/generate-jwt-keys.js` - Generate secure JWT authentication keys
- `webhook-server/.env.template` - Template for webhook server configuration

### 4. **Nginx Configuration**
- `config/nginx.conf` - Full production configuration with HTTPS
- `config/nginx-http-only.conf` - Simple HTTP-only configuration for testing

### 5. **Webhook Server** (`webhook-server/`)
Complete Node.js webhook server to replace Supabase Edge Functions:
- `server.js` - Main webhook server implementation
- `package.json` - Dependencies
- `test-webhook.js` - Testing script
- `README.md` - Detailed webhook documentation

### 6. **Deployment Automation** (`scripts/deploy-local.sh`)
Interactive deployment script that:
- Checks prerequisites
- Sets up directory structure
- Installs dependencies
- Configures environment
- Builds application
- Configures Nginx
- Sets up PM2 process manager
- Optionally configures SSL

### 7. **Jira Reconfiguration Guide** (`JIRA_WEBHOOK_RECONFIGURATION.md`)
Complete guide for updating Jira automation:
- Step-by-step Jira configuration
- Webhook URL determination
- Testing procedures
- Troubleshooting guide
- Security best practices

## 🚀 Quick Start

### Option 1: Automated Deployment

```bash
# 1. Copy project to your server
scp -r /path/to/project user@your-server:/tmp/dgspace

# 2. SSH into your server
ssh user@your-server

# 3. Run deployment script
cd /tmp/dgspace
sudo bash scripts/deploy-local.sh
```

### Option 2: Manual Deployment

Follow the detailed instructions in `LOCAL_DEPLOYMENT_GUIDE.md`

## 📋 Prerequisites

### Hardware Requirements
- **Minimum:** 2 CPU cores, 4GB RAM, 50GB storage
- **Recommended:** 4 CPU cores, 8GB RAM, 100GB SSD

### Software Requirements
- Ubuntu 20.04+ or CentOS 8+ (recommended)
- Node.js 18.x or higher
- PostgreSQL 14.x or higher
- Nginx (latest stable)
- PM2 (optional but recommended)

### Network Requirements
- Static IP address or dynamic DNS
- Ability to open ports 80 and 443
- Network connectivity from Jira to your server

## 🗂️ File Structure

```
project/
├── LOCAL_DEPLOYMENT_GUIDE.md          # Main deployment guide
├── JIRA_WEBHOOK_RECONFIGURATION.md    # Jira configuration guide
├── DEPLOYMENT_SUMMARY.md              # This file
│
├── scripts/
│   ├── export-database.sh             # Database export script
│   ├── deploy-local.sh                # Automated deployment
│   └── generate-jwt-keys.js           # JWT key generator
│
├── config/
│   ├── nginx.conf                     # Nginx HTTPS configuration
│   └── nginx-http-only.conf          # Nginx HTTP configuration
│
├── webhook-server/
│   ├── server.js                      # Webhook server
│   ├── package.json                   # Dependencies
│   ├── test-webhook.js               # Test script
│   ├── .env.template                 # Environment template
│   └── README.md                     # Webhook documentation
│
├── .env.local.template                # App environment template
└── supabase/
    ├── migrations/                    # All database migrations
    └── functions/
        └── jira-webhook/index.ts      # Original edge function (reference)
```

## 📖 Documentation Map

| Topic | Document | Purpose |
|-------|----------|---------|
| **Getting Started** | `LOCAL_DEPLOYMENT_GUIDE.md` | Complete deployment walkthrough |
| **Database** | `scripts/export-database.sh` | Export data from Supabase |
| **Webhooks** | `webhook-server/README.md` | Webhook server documentation |
| **Jira** | `JIRA_WEBHOOK_RECONFIGURATION.md` | Update Jira automation |
| **Overview** | `DEPLOYMENT_SUMMARY.md` | This document |

## 🔧 Deployment Steps Summary

1. **Prepare Server**
   - Install required software (Node.js, PostgreSQL, Nginx)
   - Configure firewall rules
   - Set up directory structure

2. **Export Current Database**
   - Run `scripts/export-database.sh`
   - Review exported data
   - Transfer to local server

3. **Deploy Application**
   - Copy project files to server
   - Run `scripts/deploy-local.sh` or follow manual steps
   - Configure environment variables
   - Build application

4. **Configure Database**
   - Create PostgreSQL database and user
   - Apply all migrations from `supabase/migrations/`
   - Import exported data (optional)

5. **Setup Webhook Server**
   - Configure webhook-server/.env
   - Install dependencies
   - Start with PM2

6. **Configure Nginx**
   - Copy appropriate Nginx configuration
   - Update domain name/IP address
   - Enable site and reload Nginx

7. **Setup SSL (Optional)**
   - Install Certbot
   - Obtain Let's Encrypt certificate
   - Configure auto-renewal

8. **Reconfigure Jira**
   - Update webhook URL in Jira automation
   - Test webhook delivery
   - Monitor for issues

9. **Testing**
   - Test application access
   - Test webhook endpoint
   - Verify database connectivity
   - Create test Jira ticket

10. **Monitoring**
    - Configure log rotation
    - Set up database backups
    - Monitor resource usage
    - Set up alerting (optional)

## ⚙️ Key Configuration Points

### Application (.env.production)
```bash
VITE_SUPABASE_URL=http://localhost:3000
VITE_SUPABASE_ANON_KEY=your_generated_key
VITE_SUPABASE_SERVICE_ROLE_KEY=your_generated_key
DATABASE_URL=postgresql://user:pass@localhost:5432/dgspace
```

### Webhook Server (webhook-server/.env)
```bash
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=dgspace_management
POSTGRES_USER=dgspace_admin
POSTGRES_PASSWORD=your_password
PORT=3001
```

### Nginx
- Main app: Port 80/443 → `/var/www/dgspace/dist`
- Webhook API: `/api/webhook` → `localhost:3001`

### Jira Webhook URL
```
https://your-domain.com/api/webhook/jira
```

## 🔒 Security Checklist

- [ ] Use HTTPS in production (SSL certificate)
- [ ] Set strong database passwords
- [ ] Configure firewall rules (UFW)
- [ ] Set proper file permissions (600 for .env files)
- [ ] Enable CORS only for trusted domains
- [ ] Use webhook secrets for validation
- [ ] Implement rate limiting in Nginx
- [ ] Keep system and packages updated
- [ ] Set up regular database backups
- [ ] Monitor logs for suspicious activity

## 🐛 Common Issues and Solutions

### Application Not Accessible
```bash
# Check Nginx
sudo systemctl status nginx
sudo nginx -t

# Check file permissions
ls -la /var/www/dgspace/dist
```

### Webhook Not Working
```bash
# Check webhook server
pm2 status
pm2 logs dgspace-webhook

# Test locally
curl http://localhost:3001/health
```

### Database Connection Errors
```bash
# Check PostgreSQL
sudo systemctl status postgresql

# Test connection
psql -U dgspace_admin -d dgspace_management -c "SELECT 1;"
```

### Jira Can't Reach Webhook
```bash
# Check firewall
sudo ufw status

# Test from external machine
curl http://your-domain.com/api/health
```

## 📞 Support and Resources

### Official Documentation
- PostgreSQL: https://www.postgresql.org/docs/
- Nginx: https://nginx.org/en/docs/
- Node.js: https://nodejs.org/docs/
- PM2: https://pm2.keymetrics.io/docs/

### Project Documentation
- See `LOCAL_DEPLOYMENT_GUIDE.md` for detailed instructions
- See `webhook-server/README.md` for webhook specifics
- See `JIRA_WEBHOOK_RECONFIGURATION.md` for Jira setup

### Troubleshooting
Each documentation file includes a troubleshooting section with common issues and solutions.

## 🎯 Success Criteria

Your deployment is successful when:

- ✅ Application is accessible via web browser
- ✅ Users can log in and access all features
- ✅ Webhook endpoint responds to health checks
- ✅ Jira can send webhooks successfully
- ✅ Tickets from Jira appear in application
- ✅ Database queries execute correctly
- ✅ PM2 shows webhook server running
- ✅ Logs show no critical errors
- ✅ SSL certificate is valid (if using HTTPS)
- ✅ Backups are configured and running

## 📝 Post-Deployment Tasks

### Immediate (Day 1)
- [ ] Test all application features
- [ ] Verify Jira integration
- [ ] Monitor logs for errors
- [ ] Create team access accounts

### Short-term (Week 1)
- [ ] Train users on new URL
- [ ] Monitor performance
- [ ] Review and optimize queries
- [ ] Set up monitoring alerts

### Ongoing
- [ ] Weekly backup verification
- [ ] Monthly security updates
- [ ] Quarterly SSL certificate check
- [ ] Regular log review

## 🎉 Conclusion

You now have everything needed to deploy your DG Space Management System to a local server infrastructure. This provides:

- **Full Control**: Complete ownership of your infrastructure
- **Data Sovereignty**: Your data stays on your servers
- **Customization**: Ability to modify and extend as needed
- **Cost Savings**: No ongoing cloud service fees
- **Performance**: Optimized for your network

Start with the **automated deployment script** (`scripts/deploy-local.sh`) or follow the **detailed manual guide** (`LOCAL_DEPLOYMENT_GUIDE.md`).

---

**Need Help?**

Refer to the troubleshooting sections in each documentation file, or review the logs:
```bash
pm2 logs dgspace-webhook
sudo tail -f /var/log/nginx/error.log
```

**Good luck with your deployment! 🚀**
