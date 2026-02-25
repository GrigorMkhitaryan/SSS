# 🚀 Quick Start Guide - Local Deployment

This guide gets you up and running quickly. For detailed instructions, see `LOCAL_DEPLOYMENT_GUIDE.md`.

## ⚡ 5-Minute Setup (For Testing)

### Prerequisites
- Ubuntu/Debian server with sudo access
- Internet connection

### Commands

```bash
# 1. Install required software
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs postgresql postgresql-contrib nginx git

# 2. Clone/copy your project
sudo mkdir -p /var/www/dgspace
sudo chown $USER:$USER /var/www/dgspace
# Copy your files here or use git clone

# 3. Run automated deployment
cd /var/www/dgspace
bash scripts/deploy-local.sh

# 4. Follow the prompts!
```

## 📖 What the Script Does

1. ✅ Checks prerequisites
2. 📁 Creates directory structure
3. 📦 Installs dependencies
4. ⚙️ Configures environment
5. 🔨 Builds application
6. 🌐 Sets up Nginx
7. 🔧 Configures PM2
8. 🔒 Optionally sets up SSL

## 🎯 After Deployment

### 1. Verify Application

```bash
# Check if application is accessible
curl http://your-server-ip

# Or in browser
http://your-server-ip
```

### 2. Check Webhook Server

```bash
# View status
pm2 status

# View logs
pm2 logs dgspace-webhook

# Test health endpoint
curl http://your-server-ip/api/health
```

### 3. Update Jira

Your new webhook URL is:
```
http://your-server-ip/api/webhook/jira
```

See `JIRA_WEBHOOK_RECONFIGURATION.md` for detailed steps.

## 🔧 Essential Commands

### Application Management

```bash
# View application
pm2 status

# View logs
pm2 logs dgspace-webhook

# Restart
pm2 restart dgspace-webhook

# Stop
pm2 stop dgspace-webhook
```

### Database

```bash
# Connect to database
psql -U dgspace_admin -d dgspace_management

# Check tables
\dt

# View recent tickets
SELECT * FROM jira_tickets ORDER BY created_at DESC LIMIT 5;
```

### Nginx

```bash
# Test configuration
sudo nginx -t

# Reload
sudo systemctl reload nginx

# View logs
sudo tail -f /var/log/nginx/dgspace-access.log
sudo tail -f /var/log/nginx/dgspace-error.log
```

## 🐛 Quick Troubleshooting

### Application Won't Load

```bash
# Check Nginx
sudo systemctl status nginx

# Check files exist
ls -la /var/www/dgspace/dist
```

### Webhook Not Working

```bash
# Check if running
pm2 status

# Restart
pm2 restart dgspace-webhook

# Check database
psql -U dgspace_admin -d dgspace_management -c "SELECT 1;"
```

### Can't Access from Network

```bash
# Check firewall
sudo ufw status

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

## 📚 Full Documentation

- **Complete Guide**: `LOCAL_DEPLOYMENT_GUIDE.md`
- **Webhook Details**: `webhook-server/README.md`
- **Jira Setup**: `JIRA_WEBHOOK_RECONFIGURATION.md`
- **Overview**: `DEPLOYMENT_SUMMARY.md`

## 🆘 Need Help?

1. Check logs: `pm2 logs dgspace-webhook`
2. Review documentation above
3. Check troubleshooting sections in each guide

## ✅ Success Checklist

- [ ] Application loads in browser
- [ ] Can log in
- [ ] Webhook health check responds: `curl http://your-ip/api/health`
- [ ] Database is accessible
- [ ] PM2 shows webhook running
- [ ] Jira webhook URL updated
- [ ] Test ticket created in Jira appears in system

---

**That's it! Your system is now running locally. 🎉**

For production deployment, set up SSL with:
```bash
sudo certbot --nginx -d your-domain.com
```
