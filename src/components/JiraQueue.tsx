import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useJiraHandoffStore } from '../stores/jiraHandoffStore';
import { isSupabaseAvailable } from '../lib/database';
import { jiraTicketService, jiraIntegrationService, jiraConfigService } from '../services/jiraService';
import type { JiraTicket } from '../services/jiraService';
import { 
  FileText, 
  User as UserIcon,
  Calendar,
  Filter,
  Search,
  RefreshCw,
  Eye,
  Download,
  Clock,
  Activity,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Users,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
  Settings,
  Zap,
  Database,
  Bell,
  Check,
  Save,
  TestTube,
  Key,
  Link2,
  Mail,
  Webhook,
  Shield,
  Copy,
  EyeOff,
  Plus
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

const JiraQueue: React.FC = () => {
  // All hooks must be called at the top level
  const { user, hasPermission } = useAuth();
  const { setHandoff } = useJiraHandoffStore();
  const { dataEmitter, addEmployee } = useData();
  
  const [tickets, setTickets] = useState<JiraTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<JiraTicket | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [newTicketsCount, setNewTicketsCount] = useState(0);
  const [showNewTicketsNotification, setShowNewTicketsNotification] = useState(false);
  const [activeTab, setActiveTab] = useState('queue');
  
  // Configuration states
  const [configLoading, setConfigLoading] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [configSuccess, setConfigSuccess] = useState<string | null>(null);
  const [showSecrets, setShowSecrets] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [configData, setConfigData] = useState<ConfigFormData>({
    webhookEnabled: true,
    jiraBaseUrl: 'https://jirasd.digitain.com',
    webhookSecret: '',
    employeeMatchingEnabled: true,
    notificationEmail: '',
    autoProcessEnabled: true,
    fieldMappings: {
      email: 'assignee.emailAddress',
      name: 'customfield_11703'
    },
    jiraUsername: '',
    jiraApiToken: ''
  });

  // Filter states
  const [filters, setFilters] = useState({
    status: 'all',
    issueType: 'all',
    search: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(20);
  const [totalTickets, setTotalTickets] = useState(0);

  // Stats state
  const [stats, setStats] = useState({
    total: 0,
    new: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    ignored: 0
  });

  // Load configuration
  const loadConfig = useCallback(async () => {
    if (!hasPermission('system-settings')) return;
    
    try {
      setConfigLoading(true);
      setConfigError(null);

      const configs = await jiraConfigService.getAll(true);
      const configMap: Record<string, any> = {};
      configs.forEach(config => {
        configMap[config.configKey] = config.configValue;
      });

      setConfigData({
        webhookEnabled: configMap.webhook_enabled === true,
        jiraBaseUrl: configMap.jira_base_url || 'https://jirasd.digitain.com',
        webhookSecret: configMap.webhook_secret || '',
        employeeMatchingEnabled: configMap.employee_matching_enabled === true,
        notificationEmail: configMap.notification_email || '',
        autoProcessEnabled: configMap.auto_process_enabled === true,
        fieldMappings: configMap.field_mappings || {
          email: 'assignee.emailAddress',
          name: 'customfield_11703'
        },
        jiraUsername: configMap.jira_username || '',
        jiraApiToken: configMap.jira_api_token || ''
      });
    } catch (err) {
      console.error('Failed to load configuration:', err);
      setConfigError(err instanceof Error ? err.message : 'Failed to load configuration');
    } finally {
      setConfigLoading(false);
    }
  }, [hasPermission]);

  // Save configuration
  const handleSaveConfig = useCallback(async () => {
    try {
      setConfigSaving(true);
      setConfigError(null);

      const configUpdates = [
        { key: 'webhook_enabled', value: configData.webhookEnabled },
        { key: 'jira_base_url', value: configData.jiraBaseUrl },
        { key: 'webhook_secret', value: configData.webhookSecret },
        { key: 'employee_matching_enabled', value: configData.employeeMatchingEnabled },
        { key: 'notification_email', value: configData.notificationEmail },
        { key: 'auto_process_enabled', value: configData.autoProcessEnabled },
        { key: 'field_mappings', value: configData.fieldMappings },
        { key: 'jira_username', value: configData.jiraUsername },
        { key: 'jira_api_token', value: configData.jiraApiToken }
      ];

      for (const update of configUpdates) {
        await jiraConfigService.updateConfig(
          update.key, 
          update.value, 
          `${user?.name} ${user?.surname}`
        );
      }

      setConfigSuccess('Configuration saved successfully');
      setTimeout(() => setConfigSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to save configuration:', err);
      setConfigError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setConfigSaving(false);
    }
  }, [configData, user]);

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

  // Load tickets from database
  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('🔍 JiraQueue: Starting to load tickets from Supabase...');
      console.log('🔍 Loading Jira tickets from database...');

      console.log('📥 Loading Jira tickets from database...');
      console.log('🔍 Current filters:', filters);

      const offset = (currentPage - 1) * itemsPerPage;
      const filterParams = {
        status: filters.status === 'all' ? undefined : filters.status,
        issueType: filters.issueType === 'all' ? undefined : filters.issueType,
        search: filters.search.trim() || undefined,
        limit: itemsPerPage,
        offset
      };

      console.log('📊 Filter params:', filterParams);
      console.log(`📊 Loaded ${tickets.length} tickets from database`);

      // Check if Supabase is available first
      if (!isSupabaseAvailable()) {
        console.log('❌ JiraQueue: Supabase not available');
        setError('Database connection not available');
        setLoading(false);
        return;
      }

      try {
        const { tickets: loadedTickets, total } = await jiraTicketService.getAll(filterParams);
        
        console.log(`✅ Loaded ${loadedTickets.length} tickets from database (total: ${total})`);
        console.log('🎫 First ticket sample:', loadedTickets[0] ? {
          id: loadedTickets[0].id,
          ticketKey: loadedTickets[0].ticketKey,
          aprName: loadedTickets[0].aprName,
          status: loadedTickets[0].status,
          employeeFound: loadedTickets[0].employeeFound
        } : 'No tickets');
        
        // Check for new tickets since last refresh
        const currentCount = tickets.length;
        const newCount = loadedTickets.length;
        if (newCount > currentCount && currentCount > 0) {
          const newTickets = newCount - currentCount;
          setNewTicketsCount(newTickets);
          setShowNewTicketsNotification(true);
          setTimeout(() => {
            setNewTicketsCount(0);
            setShowNewTicketsNotification(false);
          }, 5000);
        }

        setTickets(loadedTickets);
        setTotalTickets(total);
        setLastRefresh(Date.now());

        // Load stats
        const ticketStats = await jiraTicketService.getStats();
        console.log('📊 Ticket stats:', ticketStats);
        setStats(ticketStats);
      } catch (serviceError) {
        console.error('Jira service error:', serviceError);
        setError(serviceError instanceof Error ? serviceError.message : 'Failed to load tickets');
        setTickets([]);
      }
      
      if (isInitialLoad) {
        setIsInitialLoad(false);
      }
      console.log('✅ JiraQueue: Tickets loaded successfully:', tickets.length);
    } catch (err) {
      console.error('Failed to load Jira tickets:', err);
      setError(err instanceof Error ? err.message : 'Failed to load tickets');
      setTickets([]); // Clear tickets on error
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, filters, tickets.length, isInitialLoad]);

  // Initial load
  useEffect(() => {
    console.log('🚀 JiraQueue component mounted, loading tickets...');
    loadTickets();
    if (hasPermission('system-settings')) {
      loadConfig();
    }
  }, [loadTickets, loadConfig, hasPermission]);

  // Listen for real-time updates from Supabase
  useEffect(() => {
    const handleJiraTicketsUpdate = (updatedTickets: any) => {
      console.log('📡 Real-time Jira tickets update received:', updatedTickets);
      if (updatedTickets && Array.isArray(updatedTickets.tickets)) {
        setTickets(updatedTickets.tickets);
        setStats(updatedTickets.stats || stats);
      }
    };

    dataEmitter.on('jiraTicketsLoaded', handleJiraTicketsUpdate);
    
    return () => {
      dataEmitter.off('jiraTicketsLoaded', handleJiraTicketsUpdate);
    };
  }, [dataEmitter, stats]);

  // Auto-refresh every 30 seconds (not 1 second!)
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      console.log('🔄 Auto-refreshing tickets...');
      loadTickets();
    }, 30000); // 30 seconds

    const handleTicketCompleted = (data: { ticketId: string; ticketKey: string }) => {
      console.log('🎯 Ticket completed:', data);
      loadTickets();
    };

    const handleJiraQueueRefresh = () => {
      console.log('🔄 Jira queue refresh requested');
      setRefreshTrigger(prev => prev + 1);
      loadTickets();
    };

    dataEmitter.on('ticketCompleted', handleTicketCompleted);
    dataEmitter.on('jiraQueueRefresh', handleJiraQueueRefresh);
    dataEmitter.on('dataChanged', handleJiraQueueRefresh);

    return () => {
      clearInterval(interval);
      dataEmitter.off('ticketCompleted', handleTicketCompleted);
      dataEmitter.off('jiraQueueRefresh', handleJiraQueueRefresh);
      dataEmitter.off('dataChanged', handleJiraQueueRefresh);
    };
  }, [autoRefresh, loadTickets, dataEmitter]);

  // Handle ticket actions
  const handleTicketAction = useCallback(async (ticketId: string, action: 'process' | 'ignore' | 'retry') => {
    try {
      setProcessing(ticketId);
      setError(null);

      // Get the ticket data before processing
      const ticket = tickets.find(t => t.id === ticketId);

      if (!ticket) {
        setError('Ticket not found');
        return;
      }

      if (action === 'process') {
        console.log('🔄 Processing ticket and setting up employee creation:', ticket.ticketKey);

        // Parse the name field to extract first and last name
        const fullName = ticket.aprName || '';
        const nameParts = fullName.trim().split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        // Parse start date
        let startDate = '';
        if (ticket.employeeFirstWorkingDate) {
          try {
            const date = new Date(ticket.employeeFirstWorkingDate);
            startDate = date.toISOString().split('T')[0];
          } catch (e) {
            console.warn('Failed to parse start date:', ticket.employeeFirstWorkingDate);
          }
        }

        // Prepare handoff data for employee creation
        const handoffData = {
          email: ticket.empEmail || ticket.email || '',
          firstName: firstName,
          lastName: lastName,
          fatherName: ticket.employeeFatherName || '',
          phone: ticket.employeePhone || '',
          position: ticket.empPosition || ticket.employeePosition || ticket.employeeJobTitle || '',
          department: ticket.empDepartment || '',
          directorate: ticket.employeeDirectorate || '',
          company: ticket.employeeCompany || '',
          startDate: startDate,
          teamName: ticket.empTeam || '',
          unitName: ticket.empUnit || '',
          gender: ticket.empGender || ''
        };

        console.log('📋 Handoff data prepared:', handoffData);

        // Set handoff data in store for EmployeeManagement to consume
        setHandoff({
          source: 'jira-webhook',
          ticketKey: ticket.ticketKey,
          prefill: handoffData
        });

        // Navigate to employees section - this will trigger employee form to open with prefilled data
        dataEmitter.emit('navigateToEmployees');

        // Mark ticket as processing in database
        const processedBy = user ? `${user.name} ${user.surname}` : 'Unknown User';
        await jiraIntegrationService.processTicket(ticketId, 'process', processedBy);
      } else {
        // Handle ignore/retry actions
        console.log(`🎯 ${action}ing ticket:`, ticketId);
        const processedBy = user ? `${user.name} ${user.surname}` : 'Unknown User';
        await jiraIntegrationService.processTicket(ticketId, action, processedBy);
      }

      // Log audit entry for ticket action
      if (ticket) {
        try {
          const { auditLogger } = await import('../services/auditService');
          await auditLogger.logSystemAction(
            `JIRA_TICKET_${action.toUpperCase()}`,
            `Jira ticket ${action}d: ${ticket.ticketKey} - ${ticket.aprName || 'Unknown Employee'}`,
            {
              ticketKey: { from: null, to: ticket.ticketKey },
              status: { from: ticket.status, to: action === 'process' ? 'processing' : action },
              action: { from: null, to: action }
            },
            user
          );
        } catch (auditError) {
          console.warn('Failed to log audit entry:', auditError);
        }
      }

      // Refresh tickets to show updated status
      await loadTickets();

      console.log(`✅ Ticket ${action}ed successfully:`, ticketId);
    } catch (error) {
      console.error(`❌ Failed to ${action} ticket:`, error);
      setError(`Failed to ${action} ticket: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setProcessing(null);
    }
  }, [user, loadTickets, tickets, dataEmitter, setHandoff]);

  // Export to Excel
  const handleExport = useCallback(async () => {
    try {
      const exportData = tickets.map(ticket => ({
        'Ticket Key': ticket.ticketKey,
        'Summary': ticket.ticketSummary,
        'Issue Type': ticket.issueType,
        'Status': ticket.status,
        'Priority': ticket.priority,
        'Reporter': ticket.reporterName || 'Unknown',
        'Email': ticket.email || 'N/A',
        'Employee Name': ticket.aprName || 'N/A',
        'Employee Found': ticket.employeeFound ? 'Yes' : 'No',
        'Employee Code': ticket.employeeCode || 'N/A',
        'Position': ticket.employeePosition || 'N/A',
        'Department': ticket.employeeDirectorate || 'N/A',
        'Phone': ticket.employeePhone || 'N/A',
        'Created': new Date(ticket.createdAt).toLocaleString(),
        'Processed By': ticket.processedBy || 'N/A',
        'Processed At': ticket.processedAt ? new Date(ticket.processedAt).toLocaleString() : 'N/A'
      }));

      const XLSX = (await import('xlsx')).default;
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Jira Queue');

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      const { saveAs } = await import('file-saver');
      saveAs(blob, `jira_queue_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Export failed:', err);
      setError('Failed to export tickets');
    }
  }, [tickets]);

  // Get type icon
  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'onboarding': return <UserIcon className="w-4 h-4" />;
      case 'seat-change': return <Building2 className="w-4 h-4" />;
      case 'task': return <FileText className="w-4 h-4" />;
      case 'service request': return <Settings className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  // Get type color
  const getTypeColor = useCallback((type: string) => {
    switch (type) {
      case 'New Employee Request':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'Seat Change Request':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'Resignation Request':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'Maternity Leave Request':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
    }
  }, []);

  // Filter tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter(ticket => {
      const matchesStatus = filters.status === 'all' || ticket.status === filters.status;
      const matchesIssueType = filters.issueType === 'all' || ticket.issueType === filters.issueType;
      const matchesSearch = !filters.search || 
        ticket.ticketKey.toLowerCase().includes(filters.search.toLowerCase()) ||
        ticket.ticketSummary.toLowerCase().includes(filters.search.toLowerCase()) ||
        ticket.reporterName?.toLowerCase().includes(filters.search.toLowerCase()) ||
        ticket.empEmail?.toLowerCase().includes(filters.search.toLowerCase());

      return matchesStatus && matchesIssueType && matchesSearch;
    });
  }, [tickets, filters]);

  // Pagination
  const totalPages = Math.ceil(totalTickets / itemsPerPage);

  // Unique values for filters
  const uniqueIssueTypes = useMemo(() => {
    return [...new Set(tickets.map(ticket => ticket.issueType))];
  }, [tickets]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Jira Tickets</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">
            Manage Jira tickets and configure integration settings
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          {activeTab === 'queue' && (
            <>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Last updated: {new Date(lastRefresh).toLocaleTimeString()}
              </div>
              {showNewTicketsNotification && newTicketsCount > 0 && (
                <div className="flex items-center space-x-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg animate-pulse">
                  <Bell className="w-4 h-4 text-green-600 dark:text-green-400" />
                  <span className="text-sm font-medium text-green-800 dark:text-green-300">
                    {newTicketsCount} new ticket{newTicketsCount === 1 ? '' : 's'}
                  </span>
                  <button
                    onClick={() => {
                      setNewTicketsCount(0);
                      setShowNewTicketsNotification(false);
                    }}
                    className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  autoRefresh 
                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                    : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                }`}
              >
                Auto-refresh: {autoRefresh ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={loadTickets}
                disabled={loading}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                onClick={handleExport}
                className="px-4 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors flex items-center space-x-2"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="border-b border-gray-200 dark:border-neutral-700">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('queue')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors flex items-center space-x-2 ${
                activeTab === 'queue'
                  ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Ticket Queue</span>
            </button>
            {hasPermission('system-settings') && (
              <button
                onClick={() => setActiveTab('config')}
                className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors flex items-center space-x-2 ${
                  activeTab === 'config'
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Jira Config</span>
              </button>
            )}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'config' && hasPermission('system-settings') ? (
        <div className="space-y-6">
          {/* Configuration Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-heading text-gray-900 dark:text-white">Jira Configuration</h3>
              <p className="text-gray-600 dark:text-gray-300 font-text">Configure Jira integration settings and webhooks</p>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                onClick={handleSaveConfig}
                disabled={configSaving}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
              >
                <Save className={`w-4 h-4 ${configSaving ? 'animate-pulse' : ''}`} />
                <span>{configSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </div>

          {/* Configuration Status Messages */}
          {configError && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
              <span className="text-red-800 dark:text-red-300">{configError}</span>
            </div>
          )}

          {configSuccess && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
              <span className="text-green-800 dark:text-green-300">{configSuccess}</span>
            </div>
          )}

          {/* Configuration Form */}
          <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 p-6">
            <div className="space-y-6">
              {/* General Settings */}
              <div>
                <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">General Settings</h4>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={configData.webhookEnabled}
                        onChange={(e) => setConfigData({ ...configData, webhookEnabled: e.target.checked })}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="ml-2 text-sm font-medium text-gray-900 dark:text-white">Enable Webhook Processing</span>
                    </label>
                    <div className={`w-3 h-3 rounded-full ${configData.webhookEnabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={configData.employeeMatchingEnabled}
                        onChange={(e) => setConfigData({ ...configData, employeeMatchingEnabled: e.target.checked })}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="ml-2 text-sm font-medium text-gray-900 dark:text-white">Enable Employee Data Enrichment</span>
                    </label>
                    <div className={`w-3 h-3 rounded-full ${configData.employeeMatchingEnabled ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                  </div>
                </div>
              </div>

              {/* Webhook Configuration */}
              <div>
                <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Webhook Configuration</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Webhook Endpoint URL
                    </label>
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        value={`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/jira/webhook`}
                        readOnly
                        className="flex-1 px-3 py-2 bg-gray-50 dark:bg-neutral-700 border border-gray-300 dark:border-neutral-600 rounded-lg text-gray-900 dark:text-white font-mono text-sm"
                      />
                      <button
                        onClick={() => handleCopy(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/jira/webhook`, 'webhook-url')}
                        className="px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                      >
                        {copied === 'webhook-url' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Webhook Secret Token (Optional)
                    </label>
                    <div className="relative">
                      <input
                        type={showSecrets ? 'text' : 'password'}
                        value={configData.webhookSecret}
                        onChange={(e) => setConfigData({ ...configData, webhookSecret: e.target.value })}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="Optional security token"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecrets(!showSecrets)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      >
                        {showSecrets ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Field Mappings */}
              <div>
                <h4 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Field Mappings</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Employee Name Field
                    </label>
                    <input
                      type="text"
                      value={configData.fieldMappings.name}
                      onChange={(e) => setConfigData({
                        ...configData,
                        fieldMappings: { ...configData.fieldMappings, name: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white font-mono text-sm"
                      placeholder="customfield_11703"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Email Field
                    </label>
                    <input
                      type="text"
                      value={configData.fieldMappings.email}
                      onChange={(e) => setConfigData({
                        ...configData,
                        fieldMappings: { ...configData.fieldMappings, email: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white font-mono text-sm"
                      placeholder="assignee.emailAddress"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{error}</span>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Tickets</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{stats.total}</p>
            </div>
            <FileText className="w-8 h-8 text-primary-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">New</p>
              <p className="text-2xl font-heading text-blue-600">{stats.new}</p>
            </div>
            <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <div className="w-3 h-3 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Processing</p>
              <p className="text-2xl font-heading text-yellow-600">{stats.processing}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Completed</p>
              <p className="text-2xl font-heading text-green-600">{stats.completed}</p>
            </div>
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Failed</p>
              <p className="text-2xl font-heading text-red-600">{stats.failed}</p>
            </div>
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Ignored</p>
              <p className="text-2xl font-heading text-gray-600">{stats.ignored}</p>
            </div>
            <div className="w-8 h-8 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
              <XCircle className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      {tickets.length > 0 && (
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search tickets..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              />
            </div>
            
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Status</option>
              <option value="new">New</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="ignored">Ignored</option>
            </select>

            <select
              value={filters.issueType}
              onChange={(e) => setFilters({ ...filters, issueType: e.target.value })}
              className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Types</option>
              {uniqueIssueTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>

            <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
              <Filter className="w-4 h-4 mr-2" />
              {filteredTickets.length} of {tickets.length} tickets
            </div>
          </div>
        </div>
      )}

      {/* Tickets List */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        {loading && tickets.length === 0 ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-600" />
            <p className="text-gray-600 dark:text-gray-400">Loading tickets from database...</p>
          </div>
        ) : !loading && tickets.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No tickets found</h3>
            <p className="text-gray-600 dark:text-gray-400">
              {filters.status !== 'all' || filters.search ? 
                'No tickets match your current filters.' : 
                'No Jira tickets have been received yet.'
              }
            </p>
            {filters.status !== 'all' || filters.search ? (
              <button
                onClick={() => {
                  setFilters({ status: 'all', issueType: 'all', search: '' });
                  setCurrentPage(1);
                }}
                className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Clear Filters
              </button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4 p-6">
            {filteredTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="border border-gray-200 dark:border-neutral-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-4">
                    <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium ${getTypeColor(ticket.issueType)}`}>
                      {getTypeIcon(ticket.issueType)}
                      <span>{ticket.issueType}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    <a
                      href={ticket.ticketLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-200 hover:underline font-medium"
                      onClick={(e) => e.stopPropagation()}
                    >
                     {ticket.ticketKey}
                    </a>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div>
                    <h3 className="font-employee text-gray-900 dark:text-white">{ticket.aprName}</h3>
                   <p className="text-sm font-notes text-gray-500 dark:text-gray-400 mt-1">
                     Requested: {new Date(ticket.createdAt).toLocaleDateString()}
                   </p>
                    <div className="text-sm font-notes text-gray-600 dark:text-gray-300 space-y-1">
                      <div><strong>Email:</strong> {ticket.empEmail || 'N/A'}</div>
                      <div className="whitespace-pre-line">
                        <strong>Employee Details:</strong>
                        {'\n'}Name: {ticket.aprName || 'N/A'}
                        {'\n'}Father Name: {ticket.employeeFatherName || 'N/A'}
                        {'\n'}Position: {ticket.empPosition || ticket.employeePosition || 'N/A'}
                        {'\n'}Directorate: {ticket.employeeDirectorate || 'N/A'}
                        {'\n'}Company: {ticket.employeeCompany || 'N/A'}
                        {'\n'}Phone: {ticket.employeePhone || 'N/A'}
                      </div>
                    </div>
                  </div>
                 <div></div>
                </div>
                
                {hasPermission('manage-moves') && (
                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-neutral-700">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleTicketAction(ticket.id, 'process')}
                        disabled={processing === ticket.id}
                        className="px-4 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2 disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{processing === ticket.id ? 'Processing...' : 'Add Employee'}</span>
                      </button>
                      <button
                        onClick={() => handleTicketAction(ticket.id, 'ignore')}
                        disabled={processing === ticket.id}
                        className="px-4 py-2 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50"
                      >
                        Ignore
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ticket Details Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Ticket Details</h2>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Ticket Information */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Ticket Information</h3>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Ticket Key:</span>
                        <a
                          href={selectedTicket.ticketLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-primary-600 dark:text-primary-400 hover:underline"
                        >
                          {selectedTicket.ticketKey}
                        </a>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Issue Type:</span>
                        <div className={`inline-flex items-center space-x-2 px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(selectedTicket.issueType)}`}>
                          {getTypeIcon(selectedTicket.issueType)}
                          <span>{selectedTicket.issueType}</span>
                        </div>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Reporter:</span>
                        <span className="text-sm text-gray-900 dark:text-white">{selectedTicket.reporterName || 'Unknown'}</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Created:</span>
                        <span className="text-sm text-gray-900 dark:text-white">
                          {new Date(selectedTicket.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Employee Information */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Employee Information</h3>
                    
                    <div className="flex items-center space-x-2 mb-4">
                      {selectedTicket.employeeFound ? (
                        <CheckCircle2 className="w-5 h-5 text-green-600" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600" />
                      )}
                      <span className={`font-medium ${
                        selectedTicket.employeeFound ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'
                      }`}>
                        Employee {selectedTicket.employeeFound ? 'Found in Database' : 'Not Found'}
                      </span>
                    </div>
                    
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Email:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.empEmail || selectedTicket.email || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Name:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.aprName || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Father Name:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeeFatherName || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Phone:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeePhone || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Position:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeePosition || selectedTicket.employeeJobTitle || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Department:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.empDepartment || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Directorate:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeeDirectorate || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Company:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeeCompany || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Start Date:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.employeeFirstWorkingDate || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Team:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.empTeam || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Unit:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.empUnit || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Gender:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.empGender || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Reporter:</span>
                        <span className="text-gray-900 dark:text-white">{selectedTicket.reporterName || 'N/A'}</span>
                      </div>
                      {selectedTicket.employeeFound && (
                        <>
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Employee Code:</span>
                            <span className="text-gray-900 dark:text-white">{selectedTicket.employeeCode}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Position:</span>
                            <span className="text-gray-900 dark:text-white">{selectedTicket.employeePosition}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Department:</span>
                            <span className="text-gray-900 dark:text-white">{selectedTicket.employeeDirectorate}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Phone:</span>
                            <span className="text-gray-900 dark:text-white">{selectedTicket.employeePhone || 'N/A'}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Processing Information */}
                  {(selectedTicket.processedBy || selectedTicket.errorMessage) && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Processing Info</h4>
                      <div className="space-y-2 text-sm">
                        {selectedTicket.processedBy && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Processed By:</span>
                            <span className="text-gray-900 dark:text-white">{selectedTicket.processedBy}</span>
                          </div>
                        )}
                        {selectedTicket.processedAt && (
                          <div className="flex justify-between">
                            <span className="text-gray-600 dark:text-gray-400">Processed At:</span>
                            <span className="text-gray-900 dark:text-white">
                              {new Date(selectedTicket.processedAt).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {selectedTicket.errorMessage && (
                          <div>
                            <span className="text-gray-600 dark:text-gray-400">Error:</span>
                            <p className="text-red-600 dark:text-red-400 mt-1 p-2 bg-red-50 dark:bg-red-900/20 rounded">
                              {selectedTicket.errorMessage}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Full Description */}
              {selectedTicket.description && (
                <div className="mt-6 pt-6 border-t border-gray-200 dark:border-neutral-700">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Full Description</h4>
                  <div className="bg-gray-50 dark:bg-neutral-700 rounded-lg p-4">
                    <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                      {selectedTicket.description}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};

export default JiraQueue;