# Jira Webhook Reconfiguration Guide

Complete guide for updating your Jira automation to point to your new local server webhook endpoint.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Find Your Webhook URL](#find-your-webhook-url)
4. [Update Jira Automation](#update-jira-automation)
5. [Test the Configuration](#test-the-configuration)
6. [Troubleshooting](#troubleshooting)
7. [Advanced Configuration](#advanced-configuration)

---

## Overview

After deploying the DG Space Management System to your local server, you need to update your Jira automation rules to send webhook requests to your new local endpoint instead of the Supabase edge function.

### What Changes?

| Before (Supabase) | After (Local Server) |
|-------------------|---------------------|
| `https://[project].supabase.co/functions/v1/jira-webhook` | `https://your-domain.com/api/webhook/jira` or `http://your-server-ip/api/webhook/jira` |

---

## Prerequisites

Before updating Jira, ensure:

- ✅ Local server is deployed and running
- ✅ Webhook server is started (PM2 or manual)
- ✅ Database is configured and accessible
- ✅ Nginx is configured and running
- ✅ Your server is accessible from Jira (check firewall/network)

### Test Server Accessibility

From Jira's network (or your computer if Jira is cloud-based):

```bash
# Test if server is reachable
ping your-domain.com
# or
ping your-server-ip

# Test webhook endpoint
curl http://your-domain.com/api/health
# Should return: {"status":"healthy",...}
```

---

## Find Your Webhook URL

Your webhook URL depends on your server configuration:

### Option 1: Using Domain Name (Recommended)

```
https://your-domain.com/api/webhook/jira
```

Use this if:
- You have a registered domain name
- SSL/HTTPS is configured
- Domain DNS points to your server

### Option 2: Using Server IP Address

```
http://192.168.1.100/api/webhook/jira
```

Use this for:
- Internal network deployment
- Testing without domain
- Development environments

**⚠️ Important Notes:**
- Replace `your-domain.com` with your actual domain
- Replace `192.168.1.100` with your actual server IP
- Use `https://` if SSL is configured, otherwise use `http://`
- Always include `/api/webhook/jira` at the end

### Find Your Server Information

```bash
# Find server IP address
hostname -I
# or
ip addr show

# Test webhook endpoint locally
curl http://localhost:3001/health
```

---

## Update Jira Automation

### Step 1: Access Jira Automation Rules

1. Log in to your Jira instance: `https://jirasd.digitain.com`
2. Navigate to your **Project**
3. Click **Project Settings** (gear icon)
4. Select **Automation** from the left sidebar
5. Find your existing automation rule(s) for employee onboarding

### Step 2: Identify the Webhook Action

Look for automation rules that:
- Send web requests
- Trigger on issue creation or update
- Related to employee onboarding, seat changes, or HR processes

Common rule names:
- "Employee Onboarding Webhook"
- "Send Employee Data to DG Space"
- "New Employee Notification"

### Step 3: Edit the Webhook Action

1. Click on the automation rule to edit
2. Find the **Send web request** action
3. Click **Edit** on that action

### Step 4: Update Webhook URL

In the **Web request** configuration:

#### Current Configuration (Supabase)
```
URL: https://mqabwqjaagjrdqlrxhku.supabase.co/functions/v1/jira-webhook
```

#### New Configuration (Local Server)

**With Domain:**
```
URL: https://your-domain.com/api/webhook/jira
```

**With IP Address:**
```
URL: http://192.168.1.100/api/webhook/jira
```

### Step 5: Verify HTTP Method

Ensure the method is set to:
```
Method: POST
```

### Step 6: Configure Headers

Keep or add these headers:

```
Content-Type: application/json
```

Optional but recommended for security:
```
X-Webhook-Secret: your_webhook_secret_here
```

### Step 7: Review Request Body

Your JSON payload should include these fields (example):

```json
{
  "ticketKey": "{{issue.key}}",
  "empName": "{{issue.customfield_10100}}",
  "empSurname": "{{issue.customfield_10101}}",
  "empFatherName": "{{issue.customfield_10102}}",
  "empEmail": "{{issue.customfield_10103}}",
  "empPosition": "{{issue.customfield_10104}}",
  "empCompany": "{{issue.customfield_10105}}",
  "empLowest": "{{issue.customfield_10106}}",
  "empPhoneNumber": "{{issue.customfield_10107}}",
  "empFirstWorkingDay": "{{issue.customfield_10108}}",
  "empGender": "{{issue.customfield_10109}}",
  "recEmail": "{{issue.reporter.emailAddress}}",
  "receptionist_name": "{{issue.reporter.displayName}}",
  "type": "{{issue.fields.issuetype.name}}"
}
```

**Note:** Replace `customfield_XXXXX` with your actual Jira custom field IDs.

### Step 8: Save Changes

1. Click **Save** on the webhook action
2. Click **Turn on** to enable the rule (if it was off)
3. Give the rule a test

---

## Test the Configuration

### Test 1: Manual Webhook Test from Jira

Some Jira automation rules have a "Test" button:

1. Edit your automation rule
2. Click **Test rule** or **Run now**
3. Select a test issue
4. Check if webhook is received

### Test 2: Create Test Issue in Jira

1. Create a new issue in your Jira project
2. Fill in the employee information fields
3. Trigger the automation (usually automatic on creation)
4. Check webhook server logs:

```bash
# Check PM2 logs
pm2 logs dgspace-webhook --lines 50

# Or check database
psql -U dgspace_admin -d dgspace_management -c \
  "SELECT * FROM webhook_logs ORDER BY created_at DESC LIMIT 5;"
```

### Test 3: Direct Webhook Call (Curl)

Test webhook endpoint directly:

```bash
curl -X POST https://your-domain.com/api/webhook/jira \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-001",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@example.com",
    "type": "New_Employee"
  }'
```

Expected response:
```json
{
  "success": true,
  "message": "Webhook processed successfully",
  "ticket_id": "...",
  "ticket_key": "TEST-001",
  "employee_found": false
}
```

### Test 4: Check DG Space Application

1. Log in to DG Space application
2. Navigate to **Jira Queue** section
3. Look for your test ticket
4. Verify all data is correct

---

## Troubleshooting

### Issue 1: Webhook Not Received

**Symptoms:** No logs appear in webhook server, no tickets in database

**Solutions:**

1. **Check server is running:**
   ```bash
   pm2 status
   curl http://localhost:3001/health
   ```

2. **Check Nginx is running:**
   ```bash
   sudo systemctl status nginx
   sudo nginx -t
   ```

3. **Check firewall allows HTTP/HTTPS:**
   ```bash
   sudo ufw status
   # Should show 80/tcp and 443/tcp as ALLOW
   ```

4. **Check from Jira's network:**
   ```bash
   # Test from a machine that can reach Jira
   curl -v http://your-domain.com/api/health
   ```

5. **Review Jira audit logs:**
   - Check if webhook was attempted
   - Look for error messages in Jira automation logs

### Issue 2: Webhook Returns Error

**Symptoms:** Webhook is received but returns 400/500 error

**Check webhook logs:**
```bash
pm2 logs dgspace-webhook --err --lines 100
```

**Common causes:**

1. **Invalid JSON:**
   - Check request body format in Jira
   - Ensure all fields are properly formatted

2. **Missing ticket key:**
   - Verify `ticketKey` or `issue.key` is included
   - Check Jira variable syntax is correct

3. **Database connection error:**
   - Verify database is running: `sudo systemctl status postgresql`
   - Test connection: `psql -U dgspace_admin -d dgspace_management -c "SELECT 1;"`
   - Check credentials in webhook-server/.env

### Issue 3: Authentication Errors

**Symptoms:** 401 Unauthorized or 403 Forbidden

**Solutions:**

1. **Check webhook secret** (if configured):
   ```bash
   # In webhook-server/.env
   WEBHOOK_SECRET=your_secret_here
   ```
   Ensure Jira sends matching secret in header

2. **Review Nginx access logs:**
   ```bash
   sudo tail -f /var/log/nginx/dgspace-access.log
   ```

3. **Check CORS settings** (if needed):
   ```bash
   # In webhook-server/.env
   CORS_ORIGINS=https://jirasd.digitain.com
   ```

### Issue 4: Network/Firewall Issues

**Symptoms:** Connection timeout, cannot reach server

**Solutions:**

1. **Check server firewall:**
   ```bash
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   ```

2. **Check if Jira can reach your server:**
   - If Jira is cloud-based, ensure your server has a public IP
   - If Jira is on-premise, check internal network routing
   - Consider VPN if needed

3. **Check ISP/network firewall:**
   - Some ISPs block incoming port 80/443
   - Consider using non-standard port or cloud proxy

4. **Test with external tool:**
   - Use https://webhook.site to test webhook delivery
   - Use https://www.whatismyip.com to verify public IP

### Issue 5: SSL/HTTPS Certificate Issues

**Symptoms:** SSL handshake failed, certificate error

**Solutions:**

1. **Check SSL certificate:**
   ```bash
   sudo certbot certificates
   ```

2. **Renew certificate if expired:**
   ```bash
   sudo certbot renew
   ```

3. **Use HTTP temporarily for testing:**
   - Change Jira webhook URL to use `http://` instead of `https://`
   - Fix SSL issue, then switch back to HTTPS

---

## Advanced Configuration

### Using Webhook Secrets for Security

Add authentication to your webhooks:

1. **Generate a secret key:**
   ```bash
   openssl rand -hex 32
   ```

2. **Add to webhook server .env:**
   ```bash
   WEBHOOK_SECRET=your_generated_secret_here
   ```

3. **Update Jira automation:**
   - Add header: `X-Webhook-Secret: your_generated_secret_here`

4. **Restart webhook server:**
   ```bash
   pm2 restart dgspace-webhook
   ```

### Rate Limiting

Protect your webhook from abuse:

1. **Edit Nginx configuration:**
   ```nginx
   # In /etc/nginx/nginx.conf http block
   limit_req_zone $binary_remote_addr zone=webhook_limit:10m rate=10r/s;

   # In server block
   location /api/webhook {
       limit_req zone=webhook_limit burst=20 nodelay;
       # ... rest of configuration
   }
   ```

2. **Reload Nginx:**
   ```bash
   sudo nginx -t
   sudo systemctl reload nginx
   ```

### IP Whitelisting

Only allow webhooks from Jira:

1. **Get Jira server IPs:**
   ```bash
   nslookup jirasd.digitain.com
   ```

2. **Update Nginx:**
   ```nginx
   location /api/webhook {
       allow 1.2.3.4;    # Jira server IP
       allow 5.6.7.8;    # Another Jira IP
       deny all;

       proxy_pass http://dgspace_webhook_api;
   }
   ```

### Monitoring and Alerts

Set up monitoring for webhook failures:

```bash
# Create monitoring script
cat > /usr/local/bin/check-webhook.sh << 'EOF'
#!/bin/bash
FAILURES=$(psql -U dgspace_admin -d dgspace_management -t -c \
  "SELECT COUNT(*) FROM webhook_logs WHERE success = false AND created_at > NOW() - INTERVAL '1 hour';")

if [ "$FAILURES" -gt 10 ]; then
  echo "High webhook failure rate: $FAILURES failures in last hour"
  # Send alert (email, Slack, etc.)
fi
EOF

chmod +x /usr/local/bin/check-webhook.sh

# Add to crontab
crontab -e
# Add: */15 * * * * /usr/local/bin/check-webhook.sh
```

### Webhook Retry Logic

Handle temporary failures:

1. **In Jira automation:**
   - Configure retry attempts (usually 3-5)
   - Set retry delay (e.g., 30 seconds)

2. **In webhook server:**
   - Log all failures
   - Implement manual retry mechanism

---

## Multiple Jira Instances

If you have multiple Jira instances or projects:

### Option 1: Same Webhook Endpoint

Use one endpoint for all:
```
https://your-domain.com/api/webhook/jira
```

Identify source by checking request headers or payload

### Option 2: Different Endpoints

Create multiple endpoints:

```nginx
# In Nginx config
location /api/webhook/jira-project-a {
    proxy_pass http://localhost:3001/webhook/jira;
    set $project_id "project-a";
}

location /api/webhook/jira-project-b {
    proxy_pass http://localhost:3002/webhook/jira;
    set $project_id "project-b";
}
```

---

## Reverting Changes

If you need to revert to Supabase:

1. **Edit Jira automation**
2. **Change URL back to:**
   ```
   https://mqabwqjaagjrdqlrxhku.supabase.co/functions/v1/jira-webhook
   ```
3. **Save and test**

---

## Quick Reference Card

### Webhook URLs

| Environment | URL |
|------------|-----|
| Production (HTTPS) | `https://your-domain.com/api/webhook/jira` |
| Local Network | `http://192.168.1.100/api/webhook/jira` |
| Testing | `http://localhost:3001/webhook/jira` |

### Required Headers

```
Content-Type: application/json
X-Webhook-Secret: your_secret (optional)
```

### Test Commands

```bash
# Check server health
curl https://your-domain.com/api/health

# Test webhook
curl -X POST https://your-domain.com/api/webhook/jira \
  -H "Content-Type: application/json" \
  -d '{"ticketKey":"TEST-1"}'

# Check logs
pm2 logs dgspace-webhook --lines 20

# Check database
psql -U dgspace_admin -d dgspace_management -c \
  "SELECT COUNT(*) FROM jira_tickets WHERE DATE(created_at) = CURRENT_DATE;"
```

### Support Contacts

- **System Administrator:** [Your Name/Team]
- **Jira Administrator:** [Jira Admin Team]
- **Network/Firewall:** [Network Team]

---

## Checklist

Use this checklist when reconfiguring Jira webhooks:

- [ ] Local server is deployed and running
- [ ] Webhook server is started (PM2)
- [ ] Database is accessible
- [ ] Nginx is configured and running
- [ ] Server is reachable from Jira network
- [ ] Firewall allows HTTP/HTTPS traffic
- [ ] SSL certificate is valid (if using HTTPS)
- [ ] Webhook URL is determined
- [ ] Jira automation rule is located
- [ ] Webhook URL is updated in Jira
- [ ] HTTP method is POST
- [ ] Headers are configured
- [ ] Request body is correct
- [ ] Automation rule is saved and enabled
- [ ] Test webhook sent from Jira
- [ ] Webhook received by server (check logs)
- [ ] Ticket appears in database
- [ ] Ticket visible in DG Space application
- [ ] Production test with real issue
- [ ] Monitoring is set up
- [ ] Team is notified of changes
- [ ] Documentation is updated

---

**✅ Jira webhook reconfiguration complete! Your local server is now receiving webhook requests from Jira.**
