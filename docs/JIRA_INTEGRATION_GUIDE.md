# DGSpace Jira Integration Setup Guide

## 🚀 Quick Start Guide

### **Prerequisites**
- ✅ DGSpace system connected to Supabase
- ✅ Jira Cloud instance with admin access
- ✅ System Admin role in DGSpace

## 📋 **Step-by-Step Setup**

### **Step 1: Access Jira Configuration**
1. **Login to DGSpace** with System Admin credentials
2. **Navigate to "Jira Config"** from the sidebar menu
3. **Verify you have System Admin permissions** (required for configuration)

### **Step 2: Configure Jira Authentication**
1. **Go to Authentication tab** in Jira Config
2. **Enter your Jira Base URL**: `https://your-domain.atlassian.net`
3. **Create Jira API Token**:
   - Go to [Jira Account Settings](https://id.atlassian.com/manage-profile/security/api-tokens)
   - Click "Create API token"
   - Give it a label (e.g., "DGSpace Integration")
   - Copy the generated token
4. **Enter your Jira credentials**:
   - Username: Your email address
   - API Token: The token you just created
5. **Test Connection** to verify credentials work

### **Step 3: Configure Webhook Settings**
1. **Go to Webhook tab** in Jira Config
2. **Copy the Webhook Endpoint URL** (automatically generated)
3. **Set Webhook Secret Token** (create a secure random string)
4. **Enable webhook processing**

### **Step 4: Set Up Jira Webhook**
1. **Go to your Jira Project Settings**
2. **Navigate to Webhooks** (usually under Automation or System)
3. **Create New Webhook**:
   - **URL**: Use the endpoint from DGSpace (e.g., `https://your-supabase.co/functions/v1/jira-webhook`)
   - **Events**: Select issue events (created, updated)
   - **JQL**: Filter for specific issues if needed

4. **Configure Webhook Payload** (use JSON template):
```json
{
  "ticket_link": "https://your-jira.atlassian.net/browse/{{issue.key}}",
  "email": "{{issue.customfield_11701.emailAddress}}",
  "apr_name": "{{issue.customfield_11701.displayName}}",
  "ticketKeySummary": "{{issue.summary}}",
  "issueType": "{{issue.issueType.name}}",
  "reporterName": "{{issue.reporter.displayname}}",
  "description": "{{issue.description}}",
  "token": "YOUR_SECRET_TOKEN_HERE",
  "type": "onboarding_request"
}
```

### **Step 5: Configure Field Mappings**
1. **Go to Field Mappings tab** in DGSpace
2. **Update field paths** to match your Jira custom fields:
   - Email Field: `customfield_11701.emailAddress`
   - Name Field: `customfield_11701.displayName`
3. **Save configuration**

### **Step 6: Test Integration**
1. **Create a test ticket** in Jira with employee email
2. **Check the Jira Queue** in DGSpace for the new ticket
3. **Verify employee data** is automatically enriched
4. **Test ticket processing** (Process/Ignore actions)

## 🎯 **Using the Jira Integration**

### **Jira Queue Management**
1. **View Tickets**: Navigate to "Jira Queue" from sidebar
2. **Filter Tickets**: Use status, type, and priority filters
3. **Search**: Find tickets by key, summary, reporter, or email
4. **Process Tickets**:
   - **Process**: Mark as processing and handle the request
   - **Ignore**: Mark as ignored (not actionable)
   - **Retry**: Reset failed tickets back to new status
5. **Bulk Actions**: Select multiple tickets for batch processing
6. **Export Data**: Download queue as Excel for reporting

### **Ticket Information Available**
- **Jira Details**: Ticket key, summary, issue type, reporter
- **Employee Data**: Automatically matched employee information
- **Status Tracking**: Processing workflow and history
- **Links**: Direct links to Jira tickets

### **Real-time Features**
- **Auto-refresh**: Queue updates every 30 seconds
- **Live Status**: Immediate updates when tickets are processed
- **Notifications**: Visual indicators for new tickets

## ⚙️ **Configuration Options**

### **General Settings**
- **Enable/Disable webhook processing**
- **Auto-processing for specific ticket types**
- **Employee data enrichment toggle**

### **Security Settings**
- **Webhook secret token validation**
- **API token encryption**
- **Access control by user role**

### **Field Mappings**
Configure how Jira custom fields map to employee data:
```
Email Field → customfield_11701.emailAddress
Name Field → customfield_11701.displayName
Department → customfield_12345.value
Phone → customfield_67890.phoneNumber
```

### **Notification Settings**
- **Email alerts** for webhook failures
- **Processing notifications**
- **Daily summary reports**

## 🔧 **Webhook Payload Examples**

### **Onboarding Request**
```json
{
  "ticket_link": "https://jirasd.digitain.com/browse/HR-123",
  "email": "john.doe@company.com",
  "apr_name": "John Doe",
  "ticketKeySummary": "New Employee Onboarding - John Doe",
  "issueType": "Task",
  "reporterName": "HR Team",
  "description": "Please set up workspace for new employee John Doe starting Monday",
  "token": "xM6m5bPHl3Z5Dq0",
  "type": "onboarding_request"
}
```

### **Seat Change Request**
```json
{
  "ticket_link": "https://jirasd.digitain.com/browse/FAC-456",
  "email": "jane.smith@company.com",
  "apr_name": "Jane Smith",
  "ticketKeySummary": "Seat Change Request - Jane Smith",
  "issueType": "Service Request",
  "reporterName": "Jane Smith",
  "description": "Request to move closer to team members",
  "token": "xM6m5bPHl3Z5Dq0",
  "type": "seat_change"
}
```

## 🏗️ **Database Schema Details**

### **jira_tickets Table**
- **Basic Info**: ticket_key, summary, issue_type, status, priority
- **Employee Data**: Automatically enriched from email matching
- **Processing**: status tracking, retry counts, error messages
- **Audit Trail**: created_at, updated_at, processed_by

### **jira_config Table** 
- **Flexible configuration** with JSON values
- **Security flags** for sensitive data
- **Version control** with updated_by tracking

### **webhook_logs Table**
- **Complete request/response logging**
- **Performance metrics** (processing time)
- **Error tracking** and debugging information

## 🔍 **Monitoring & Debugging**

### **Webhook Logs**
- **View all webhook activity** in real-time
- **Performance metrics**: Processing times, success rates
- **Error details**: Complete request/response data for debugging
- **Filtering**: Success/failed requests

### **System Health**
- **Connection status** indicators
- **Database connectivity** monitoring
- **Performance statistics**

## 🚨 **Troubleshooting**

### **Webhook Not Receiving**
1. ✅ Check webhook URL is correct in Jira
2. ✅ Verify secret token matches
3. ✅ Check Webhook Logs for failed requests
4. ✅ Test connection from Jira Configuration

### **Employee Not Found**
1. ✅ Verify email in ticket matches employee database
2. ✅ Check employee is marked as 'active'
3. ✅ Ensure email field mapping is correct
4. ✅ Check case sensitivity in email matching

### **Tickets Not Processing**
1. ✅ Check user has 'manage-moves' permission
2. ✅ Verify ticket status allows processing
3. ✅ Check for error messages in ticket details
4. ✅ Review webhook logs for processing errors

### **Configuration Issues**
1. ✅ Ensure user has 'system-settings' permission
2. ✅ Test Jira API credentials
3. ✅ Verify Supabase connection is active
4. ✅ Check field mappings match Jira custom fields

## 📊 **Reporting & Analytics**

### **Available Reports**
- **Ticket processing statistics**
- **Employee matching rates**
- **Response time metrics**
- **Error analysis reports**

### **Export Options**
- **Excel export** with complete ticket data
- **Filtered data** exports
- **Historical reporting**

## 🔒 **Security Best Practices**

### **Webhook Security**
- ✅ Always use secret tokens for validation
- ✅ Validate webhook source IP if possible
- ✅ Monitor for suspicious activity
- ✅ Regular token rotation

### **API Security**
- ✅ Use API tokens instead of passwords
- ✅ Store credentials securely in Supabase
- ✅ Regular credential rotation
- ✅ Minimal required permissions

## 🎉 **Next Steps**

1. **Configure Jira webhook** using the provided endpoint
2. **Test with sample tickets** to verify everything works
3. **Train users** on the new Jira Queue interface
4. **Set up monitoring** and alerts for production use
5. **Document custom field IDs** specific to your Jira instance

## 📞 **Support**

If you encounter issues:
- Check **Webhook Logs** for detailed error information
- Verify **employee email matching** in ticket details
- Test **Jira API connectivity** from configuration
- Review **database permissions** and access

The integration is now fully functional and ready for production use! 🚀