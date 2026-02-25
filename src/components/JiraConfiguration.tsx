import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseAvailable } from '../lib/database';
import { jiraConfigService, jiraIntegrationService } from '../services/jiraService';
import { 
  Settings, 
  Save, 
  TestTube, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Key,
  Link2,
  Mail,
  Webhook,
  Shield,
  Eye,
  EyeOff,
  Copy,
  Check
} from 'lucide-react';

interface ConfigFormData {
  webhookEnabled: boolean;
  jiraBaseUrl: string;
  webhookSecret: string;
  employeeMatchingEnabled: boolean;
  notificationEmail: string;
  autoProcessEnabled: boolean;
  fieldMappings: {
    email: string;
    name: string;
  };
  jiraUsername: string;
  jiraApiToken: string;
}

const JiraConfiguration: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('general');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const [formData, setFormData] = useState<ConfigFormData>({
    webhookEnabled: true,
    jiraBaseUrl: 'https://dg-space.com',
    webhookSecret: '',
    employeeMatchingEnabled: true,
    notificationEmail: '',
    autoProcessEnabled: true,
    fieldMappings: {
      email: 'recEmail',
      name: 'empName',
      surname: 'empSurname',
      fatherName: 'empFatherName',
      firstWorkingDay: 'empFirstWorkingDay',
      position: 'empLowest',
      directorate: 'empDirectorate',
      company: 'empCompany',
      phoneNumber: 'empPhoneNumber',
      receptionistEmail: 'recEmail',
      receptionistName: 'receptionist_name'
      surname: 'empSurname',
      fatherName: 'empFatherName',
      firstWorkingDay: 'empFirstWorkingDay',
      position: 'empLowest',
      directorate: 'empDirectorate',
      company: 'empCompany',
      phoneNumber: 'empPhoneNumber',
      receptionistEmail: 'recEmail',
      receptionistName: 'receptionist_name'
      surname: 'empSurname',
      fatherName: 'empFatherName',
      firstWorkingDay: 'empFirstWorkingDay',
      position: 'empLowest',
      directorate: 'empDirectorate',
      company: 'empCompany',
      phoneNumber: 'empPhoneNumber',
      receptionistEmail: 'recEmail',
      receptionistName: 'receptionist_name'
    },
    jiraUsername: '',
    jiraApiToken: ''
  });

  // Check permissions
  if (!hasPermission('system-settings')) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Access Denied</h3>
        <p className="text-gray-600 dark:text-gray-400">You don't have permission to access Jira configuration.</p>
      </div>
    );
  }

  // Load configuration
  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!isSupabaseAvailable()) {
        // Load default values for demo mode
        setFormData({
          webhookEnabled: true,
          jiraBaseUrl: 'https://jirasd.digitain.com',
          webhookSecret: 'demo-secret',
          employeeMatchingEnabled: true,
          notificationEmail: 'admin@dgspace.com',
          autoProcessEnabled: true,
          fieldMappings: {
            email: 'recEmail',
            name: 'empName'
          },
          jiraUsername: 'demo@dgspace.com',
          jiraApiToken: 'demo-token'
        });
        setLoading(false);
        return;
      }

      const configs = await jiraConfigService.getAll(true); // Include sensitive data
      const configMap: Record<string, any> = {};
      configs.forEach(config => {
        configMap[config.configKey] = config.configValue;
      });

      setFormData({
        webhookEnabled: configMap.webhook_enabled === true,
        jiraBaseUrl: configMap.jira_base_url || 'https://jirasd.digitain.com',
        webhookSecret: configMap.webhook_secret || '',
        employeeMatchingEnabled: configMap.employee_matching_enabled === true,
        notificationEmail: configMap.notification_email || '',
        autoProcessEnabled: configMap.auto_process_enabled === true,
        fieldMappings: configMap.field_mappings || {
          email: 'assignee.emailAddress',
          name: 'customfield_11703',
          surname: 'customfield_11704',
          fatherName: 'customfield_11705',
          firstWorkingDay: 'customfield_11760',
          position: 'customfield_21221',
          directorate: 'customfield_16815',
          company: 'customfield_20810',
          phoneNumber: 'customfield_11122',
          receptionistEmail: 'assignee.emailAddress',
          receptionistName: 'assignee.displayName'
        },
        jiraUsername: configMap.jira_username || 'gor.greyan',
        jiraApiToken: configMap.jira_api_token || ''
      });

      // Get webhook URL
      const url = `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/jira/webhook`;
      setWebhookUrl(url);

    } catch (err) {
      console.error('Failed to load configuration:', err);
      setError(err instanceof Error ? err.message : 'Failed to load configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Save configuration
  const handleSave = useCallback(async () => {
    try {
      setSaving(true);
      setError(null);

      if (!isSupabaseAvailable()) {
        setError('Database not available - configuration cannot be saved');
        setSaving(false);
        return;
      }

      const configUpdates = [
        { key: 'webhook_enabled', value: formData.webhookEnabled },
        { key: 'jira_base_url', value: formData.jiraBaseUrl },
        { key: 'webhook_secret', value: formData.webhookSecret },
        { key: 'employee_matching_enabled', value: formData.employeeMatchingEnabled },
        { key: 'notification_email', value: formData.notificationEmail },
        { key: 'auto_process_enabled', value: formData.autoProcessEnabled },
        { key: 'field_mappings', value: formData.fieldMappings },
        { key: 'jira_username', value: formData.jiraUsername },
        { key: 'jira_api_token', value: formData.jiraApiToken }
      ];

      for (const update of configUpdates) {
        await jiraConfigService.updateConfig(
          update.key, 
          update.value, 
          `${user?.name} ${user?.surname}`
        );
      }

      setSuccessMessage('Configuration saved successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      console.error('Failed to save configuration:', err);
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
    
    // Emit configuration update event
    try {
      const { dataEmitter } = await import('../utils/customEventEmitter');
      dataEmitter.emit('jiraConfigUpdated');
    } catch (error) {
      console.warn('Failed to emit config update event:', error);
    }
  }, [formData, user]);

  // Test Jira connection
  const handleTestConnection = useCallback(async () => {
    try {
      setTesting(true);
      setTestResult(null);

      if (!isSupabaseAvailable()) {
        setTestResult({
          success: false,
          message: 'Database not available - connection test not possible'
        });
        setTesting(false);
        return;
      }

      if (!formData.jiraBaseUrl || !formData.jiraUsername || !formData.jiraApiToken) {
        setTestResult({
          success: false,
          message: 'Please fill in Jira URL, username, and API token first'
        });
        return;
      }

      const result = await jiraConfigService.testJiraConnection(
        formData.jiraBaseUrl,
        {
          username: formData.jiraUsername,
          apiToken: formData.jiraApiToken
        }
      );

      setTestResult(result);
    } catch (err) {
      setTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Connection test failed'
      });
    } finally {
      setTesting(false);
    }
  }, [formData]);

  // Copy to clipboard
  const handleCopy = useCallback(async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  }, []);

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'webhook', label: 'Webhook', icon: Webhook },
    { id: 'authentication', label: 'Authentication', icon: Shield },
    { id: 'field-mappings', label: 'Field Mappings', icon: Link2 },
    { id: 'notifications', label: 'Notifications', icon: Mail }
  ];

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-gray-600 dark:text-gray-400">Loading configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Jira Configuration</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">Configure Jira integration settings and webhooks</p>
        </div>
        
        <div className="flex items-center space-x-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
          >
            <Save className={`w-4 h-4 ${saving ? 'animate-pulse' : ''}`} />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
          <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-green-800 dark:text-green-300">{successMessage}</span>
        </div>
      )}

      {/* Configuration Tabs */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="border-b border-gray-200 dark:border-neutral-700">
          <nav className="flex space-x-8 px-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors flex items-center space-x-2 ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {/* General Tab */}
          {activeTab === 'general' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.webhookEnabled}
                    onChange={(e) => setFormData({ ...formData, webhookEnabled: e.target.checked })}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm font-medium text-gray-900 dark:text-white">Enable Webhook Processing</span>
                </label>
                <div className={`w-3 h-3 rounded-full ${formData.webhookEnabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.employeeMatchingEnabled}
                    onChange={(e) => setFormData({ ...formData, employeeMatchingEnabled: e.target.checked })}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm font-medium text-gray-900 dark:text-white">Enable Employee Data Enrichment</span>
                </label>
                <div className={`w-3 h-3 rounded-full ${formData.employeeMatchingEnabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.autoProcessEnabled}
                    onChange={(e) => setFormData({ ...formData, autoProcessEnabled: e.target.checked })}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="ml-2 text-sm font-medium text-gray-900 dark:text-white">Enable Auto-Processing</span>
                </label>
                <div className={`w-3 h-3 rounded-full ${formData.autoProcessEnabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
              </div>
            </div>
          )}

          {/* Webhook Tab */}
          {activeTab === 'webhook' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Webhook Endpoint URL
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={`https://dg-space.com/functions/v1/jira-webhook`}
                    readOnly
                    className="flex-1 px-3 py-2 bg-gray-50 dark:bg-neutral-700 border border-gray-300 dark:border-neutral-600 rounded-lg text-gray-900 dark:text-white font-mono text-sm"
                  />
                  <button
                    onClick={() => handleCopy(`https://dg-space.com/functions/v1/jira-webhook`, 'webhook-url')}
                    className="px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    {copied === 'webhook-url' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Use this URL in your Jira webhook configuration
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Webhook Secret Token (Optional)
                </label>
                <div className="relative">
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={formData.webhookSecret}
                    onChange={(e) => setFormData({ ...formData, webhookSecret: e.target.value })}
                    className="w-full px-3 py-2 pr-10 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="Optional - leave empty if not needed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecrets(!showSecrets)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showSecrets ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Optional security token - can be left empty for testing
                </p>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h4 className="font-medium text-blue-900 dark:text-blue-200 mb-2">Webhook Setup Instructions</h4>
                <ol className="text-sm text-blue-800 dark:text-blue-300 space-y-1">
                  <li>1. Go to your Jira project settings</li>
                  <li>2. Navigate to Webhooks section</li>
                  <li>3. Create a new webhook with the URL above</li>
                  <li>4. Set trigger events (Issue created, updated)</li>
                  <li>5. Use the payload template from documentation</li>
                </ol>
              </div>
              
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                <h4 className="font-medium text-red-900 dark:text-red-200 mb-2">Common 401 Error Causes</h4>
                <ul className="text-sm text-red-800 dark:text-red-300 space-y-1 list-disc list-inside">
                  <li>Using Jira username instead of email address</li>
                  <li>API token is expired or invalid</li>
                  <li>Account doesn't have permission to access Jira API</li>
                  <li>Two-factor authentication is enabled (use app password instead)</li>
                </ul>
              </div>
            </div>
          )}

          {/* Authentication Tab */}
          {activeTab === 'authentication' && (
            <div className="space-y-6">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="font-medium text-blue-900 dark:text-blue-200 mb-2">Webhook-Only Configuration</h3>
                <p className="text-sm text-blue-800 dark:text-blue-300 mb-3">
                  This system is configured to receive webhooks from Jira only. No outbound API connection to Jira is required.
                </p>
                <div className="text-sm text-blue-800 dark:text-blue-300 space-y-1">
                  <div>✅ <strong>Incoming webhooks:</strong> Supported (Jira → DGSpace)</div>
                  <div>❌ <strong>Outbound API calls:</strong> Not needed for this integration</div>
                </div>
              </div>
            </div>
          )}

          {/* Field Mappings Tab */}
          {activeTab === 'field-mappings' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Custom Field Mappings</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Configure how Jira custom fields map to employee data
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Employee Name Field
                  </label>
                  <input
                    type="text"
                    value={formData.fieldMappings.name}
                    onChange={(e) => setFormData({
                      ...formData,
                      fieldMappings: { ...formData.fieldMappings, name: e.target.value }
                    })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white font-mono text-sm"
                    placeholder="customfield_11703"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Employee Surname Field
                  </label>
                  <input
                    type="text"
                    value={(formData.fieldMappings as any).surname || ''}
                    onChange={(e) => setFormData({
                      ...formData,
                      fieldMappings: { ...formData.fieldMappings, surname: e.target.value }
                    })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white font-mono text-sm"
                    placeholder="customfield_11704"
                  />
                </div>
              </div>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h4 className="font-medium text-blue-900 dark:text-blue-200 mb-2">Field Mappings Reference</h4>
                <div className="text-sm text-blue-800 dark:text-blue-300 space-y-1">
                  <div><strong>Ticket Key:</strong> {"{{issue.key}}"} → ticketKey</div>
                  <div><strong>Employee Name:</strong> {"{{issue.customfield_11703}}"} → empName</div>
                  <div><strong>Employee Surname:</strong> {"{{issue.customfield_11704}}"} → empSurname</div>
                  <div><strong>Father Name:</strong> {"{{issue.customfield_11705}}"} → empFatherName</div>
                  <div><strong>First Working Day:</strong> {"{{issue.customfield_11760}}"} → empFirstWorkingDay</div>
                  <div><strong>Position:</strong> {"{{issue.customfield_21221}}"} → empLowest</div>
                  <div><strong>Directorate:</strong> {"{{issue.customfield_16815}}"} → empDirectorate</div>
                  <div><strong>Company:</strong> {"{{issue.customfield_20810}}"} → empCompany</div>
                  <div><strong>Phone Number:</strong> {"{{issue.customfield_11122}}"} → empPhoneNumber</div>
                  <div><strong>Receptionist Email:</strong> {"{{issue.assignee.emailAddress}}"} → recEmail</div>
                  <div><strong>Receptionist Name:</strong> {"{{issue.assignee.displayName}}"} → receptionist_name</div>
                </div>
              </div>

              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                <h4 className="font-medium text-yellow-900 dark:text-yellow-200 mb-2">Expected Webhook Payload</h4>
                <pre className="text-xs text-yellow-800 dark:text-yellow-300 overflow-x-auto">
{`{
  "ticketKey": "\{\{issue.key\}\}",
  "recEmail": "\{\{issue.assignee.emailAddress\}\}",
  "receptionist_name": "\{\{issue.assignee.displayName\}\}",
  "empName": "\{\{issue.customfield_11703\}\}",
  "empSurname": "\{\{issue.customfield_11704\}\}",
  "empFatherName": "\{\{issue.customfield_11705\}\}",
  "empFirstWorkingDay": "\{\{issue.customfield_11760\}\}",
  "empLowest": "\{\{issue.customfield_21221\}\}",
  "empDirectorate": "\{\{issue.customfield_16815\}\}",
  "empCompany": "\{\{issue.customfield_20810\}\}",
  "empPhoneNumber": "\{\{issue.customfield_11122\}\}"
}`}
                </pre>
              </div>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Notification Email
                </label>
                <input
                  type="email"
                    fieldMappings: { ...formData.fieldMappings, surname: e.target.value }
                  onChange={(e) => setFormData({ ...formData, notificationEmail: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="admin@company.com"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Email address to receive notifications about webhook failures
                </p>
              </div>

              <div className="bg-gray-50 dark:bg-neutral-700 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">Notification Events</h4>
                <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span>Webhook processing failures</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                    <span>Employee matching failures</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span>API connection issues</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default JiraConfiguration;