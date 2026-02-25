import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { isSupabaseAvailable } from '../lib/database';
import { FileText, User as UserIcon, Calendar, Filter, Search, RefreshCw, Eye, Download, Clock, Activity, CreditCard as Edit, Trash2, Plus, Settings, Database, Users, Building2, X, AlertCircle, MapPin, ChevronLeft, ChevronRight, Bell, CheckCircle, RotateCcw, Ban } from 'lucide-react';

import { auditService } from '../services/auditService';
import type { UndoableAuditEntry, UndoResult } from '../services/auditService';

interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  action: string;
  entityType: 'employee' | 'workstation' | 'user' | 'system' | 'floor-assignment' | 'move-request' | 'floor-map' | 'building' | 'pin';
  entityId: string;
  entityName: string;
  changes: Record<string, { from: any; to: any }>;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
}

const AuditLog: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { auditLogs: contextAuditLogs, dataEmitter } = useData();
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [realTimeEnabled, setRealTimeEnabled] = useState(true);

  // Filter states
  const [filters, setFilters] = useState({
    entityType: 'all',
    action: 'all',
    userId: 'all',
    dateFrom: '',
    dateTo: '',
    search: ''
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(50);

  // Undo-related state
  const [undoableEntries, setUndoableEntries] = useState<UndoableAuditEntry[]>([]);
  const [showUndoModal, setShowUndoModal] = useState<string | null>(null);
  const [undoNote, setUndoNote] = useState('');
  const [undoInProgress, setUndoInProgress] = useState<string | null>(null);

  // Auto-refresh state
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const [newEntriesCount, setNewEntriesCount] = useState(0);
  const [showNewEntriesNotification, setShowNewEntriesNotification] = useState(false);

  // Success message state
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Load undoable entries
  const loadUndoableEntries = useCallback(async () => {
    if (!isSupabaseAvailable()) {
      console.log('📱 Supabase not available for undoable entries');
      return;
    }

    try {
      const entries = await auditService.getUndoableEntries({
        hoursBack: 24, // Last 24 hours
        limit: 100
      });
      setUndoableEntries(entries);
    } catch (error) {
      console.error('Failed to load undoable entries:', error);
    }
  }, []);

  // Load audit logs
  const loadAuditLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!isSupabaseAvailable()) {
        console.log('📱 Supabase not available for audit logs - using fallback');
        setAuditLogs(contextAuditLogs || []);
        setLoading(false);
        return;
      }

      // Load regular audit logs
      const offset = (currentPage - 1) * itemsPerPage;
      const filterParams = {
        ...filters,
        entityType: filters.entityType === 'all' ? undefined : filters.entityType,
        action: filters.action === 'all' ? undefined : filters.action,
        userId: filters.userId === 'all' ? undefined : filters.userId,
        search: filters.search.trim() || undefined,
        limit: itemsPerPage,
        offset
      };

      const { logs } = await auditService.getAll(filterParams);
      setAuditLogs(logs);
      
      // Also load undoable entries
      await loadUndoableEntries();
      
      setLastRefresh(Date.now());
    } catch (err) {
      console.error('Failed to load audit logs:', err);
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
      // Fallback to context data
      setAuditLogs(contextAuditLogs || []);
    } finally {
      setLoading(false);
    }
  }, [currentPage, itemsPerPage, filters, loadUndoableEntries, contextAuditLogs]);

  // Perform undo operation
  const handleUndo = useCallback(async (auditEntryId: string) => {
    if (!user) {
      setError('User not authenticated');
      return;
    }

    if (!isSupabaseAvailable()) {
      setError('Database not available for undo operations');
      return;
    }

    try {
      setUndoInProgress(auditEntryId);
      
      const result = await auditService.undoAction(
        auditEntryId,
        user.id,
        `${user.name} ${user.surname}`,
        undoNote || 'Action undone by user'
      );

      if (result.success) {
        console.log('✅ Undo operation successful:', result.message);
        setSuccessMessage(result.message);
        
        // Refresh audit logs and undoable entries
        await loadAuditLogs();
        await loadUndoableEntries();
        
        // Emit data change event to refresh other components
        dataEmitter.emit('dataChanged');
        dataEmitter.emit('auditUndoPerformed', { auditEntryId, result });
      } else {
        setError(result.message);
      }
    } catch (error) {
      console.error('Undo operation failed:', error);
      setError(error instanceof Error ? error.message : 'Undo operation failed');
    } finally {
      setUndoInProgress(null);
      setShowUndoModal(null);
      setUndoNote('');
    }
  }, [user, undoNote, loadAuditLogs, loadUndoableEntries, dataEmitter]);

  // Success message auto-clear
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Check permissions
  if (!hasPermission('system-settings')) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Access Denied</h3>
        <p className="text-gray-600 dark:text-gray-400">You don't have permission to view audit logs.</p>
      </div>
    );
  }

  // Initial load and auto-refresh
  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  // Real-time updates from DataContext
  useEffect(() => {
    if (realTimeEnabled) {
      setAuditLogs(contextAuditLogs || []);
      setLastRefresh(Date.now());
    }
  }, [contextAuditLogs, realTimeEnabled]);

  // Listen for real-time audit log updates
  useEffect(() => {
    const handleAuditUpdate = (newLogs: any[]) => {
      if (realTimeEnabled) {
        const currentCount = auditLogs.length;
        const newCount = newLogs.length;
        if (newCount > currentCount) {
          setNewEntriesCount(newCount - currentCount);
          setShowNewEntriesNotification(true);
          // Clear notification after 3 seconds
          setTimeout(() => {
            setNewEntriesCount(0);
            setShowNewEntriesNotification(false);
          }, 5000);
        }
        setAuditLogs(newLogs);
        setLastRefresh(Date.now());
      }
    };

    const handleDataChange = () => {
      if (realTimeEnabled) {
        // Refresh audit logs when any data changes
        setTimeout(() => loadAuditLogs(), 200);
      }
    };

    // Listen for audit log updates
    dataEmitter.on('auditLogsUpdated', handleAuditUpdate);
    
    // Listen for data changes that should trigger audit log refresh
    const dataEvents = [
      'employeeAdded', 'employeeUpdated', 'employeeDeleted',
      'workstationAdded', 'workstationUpdated', 'workstationDeleted',
      'employeeAssigned', 'employeeUnassigned', 'employeesImported', 
      'workstationStatusChanged', 'dataChanged'
    ];
    
    dataEvents.forEach(event => dataEmitter.on(event, handleDataChange));

    return () => {
      dataEmitter.off('auditLogsUpdated', handleAuditUpdate);
      dataEvents.forEach(event => dataEmitter.off(event, handleDataChange));
    };
  }, [dataEmitter, realTimeEnabled, auditLogs.length, loadAuditLogs]);

  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      loadAuditLogs();
    }, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, [autoRefresh, loadAuditLogs]);

  // Filter audit logs
  const filteredLogs = useMemo(() => {
    return auditLogs.filter(log => {
      const matchesEntityType = filters.entityType === 'all' || log.entityType === filters.entityType;
      const matchesAction = filters.action === 'all' || log.action === filters.action;
      const matchesUser = filters.userId === 'all' || log.userId === filters.userId;
      const matchesSearch = !filters.search || 
        log.entityName.toLowerCase().includes(filters.search.toLowerCase()) ||
        log.action.toLowerCase().includes(filters.search.toLowerCase()) ||
        log.userName.toLowerCase().includes(filters.search.toLowerCase());

      let matchesDateRange = true;
      if (filters.dateFrom) {
        matchesDateRange = matchesDateRange && new Date(log.timestamp) >= new Date(filters.dateFrom);
      }
      if (filters.dateTo) {
        matchesDateRange = matchesDateRange && new Date(log.timestamp) <= new Date(filters.dateTo + 'T23:59:59');
      }

      return matchesEntityType && matchesAction && matchesUser && matchesSearch && matchesDateRange;
    });
  }, [auditLogs, filters]);

  // Paginated logs
  const paginatedLogs = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredLogs.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredLogs, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(filteredLogs.length / itemsPerPage);

  // Export to Excel
  const handleExport = useCallback(async () => {
    try {
      const exportData = filteredLogs.map(log => ({
        'Timestamp': new Date(log.timestamp).toLocaleString(),
        'User': log.userName,
        'Action': log.action,
        'Entity Type': log.entityType,
        'Entity Name': log.entityName,
        'Changes': log.changes ? Object.entries(log.changes).map(([key, change]) => {
          if (!change || typeof change !== 'object') return `${key}: invalid`;
          return `${key}: ${change.from ?? 'null'} → ${change.to ?? 'null'}`;
        }).join('; ') : 'No changes',
        'IP Address': log.ipAddress || 'Unknown',
        'Session ID': log.sessionId || 'Unknown'
      }));

      const XLSX = (await import('xlsx')).default;
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Audit Log');

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      const { saveAs } = await import('file-saver');
      saveAs(blob, `audit_log_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Export failed:', err);
      setError('Failed to export audit log');
    }
  }, [filteredLogs]);

  // Get action icon
  const getActionIcon = (action: string) => {
    switch (action) {
      case 'CREATE': return <Plus className="w-4 h-4" />;
      case 'UPDATE': return <Edit className="w-4 h-4" />;
      case 'DELETE': return <Trash2 className="w-4 h-4" />;
      case 'LOGIN': return <UserIcon className="w-4 h-4" />;
      case 'LOGOUT': return <UserIcon className="w-4 h-4" />;
      case 'SIGNUP': return <UserIcon className="w-4 h-4" />;
      case 'ASSIGN': return <Building2 className="w-4 h-4" />;
      case 'UNASSIGN': return <Building2 className="w-4 h-4" />;
      case 'UPLOAD': return <Upload className="w-4 h-4" />;
      case 'DOWNLOAD': return <Download className="w-4 h-4" />;
      case 'ADD': return <Plus className="w-4 h-4" />;
      case 'REMOVE': return <Trash2 className="w-4 h-4" />;
      case 'CLEAR_CACHE': return <Database className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  // Get action color
  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'ADD': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'UPDATE': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'DELETE': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'REMOVE': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'LOGIN': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      case 'LOGOUT': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
      case 'SIGNUP': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'ASSIGN': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'UNASSIGN': return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
      case 'UPLOAD': return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300';
      case 'DOWNLOAD': return 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300';
      case 'CLEAR_CACHE': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
    }
  };

  // Get entity type icon
  const getEntityTypeIcon = (entityType: string) => {
    switch (entityType) {
      case 'employee': return <Users className="w-4 h-4" />;
      case 'workstation': return <Building2 className="w-4 h-4" />;
      case 'user': return <UserIcon className="w-4 h-4" />;
      case 'system': return <Settings className="w-4 h-4" />;
      case 'floor-assignment': return <MapPin className="w-4 h-4" />;
      case 'move-request': return <Activity className="w-4 h-4" />;
      case 'floor-map': return <FileText className="w-4 h-4" />;
      case 'building': return <Building2 className="w-4 h-4" />;
      case 'pin': return <MapPin className="w-4 h-4" />;
      default: return <Database className="w-4 h-4" />;
    }
  };

  // Unique values for filters
  const uniqueUsers = useMemo(() => {
    return [...new Set(auditLogs.map(log => ({ id: log.userId, name: log.userName })))];
  }, [auditLogs]);

  const uniqueActions = useMemo(() => {
    return [...new Set(auditLogs.map(log => log.action))];
  }, [auditLogs]);

  // Check if an audit entry can be undone
  const canUndo = useCallback((auditEntry: AuditLogEntry): boolean => {
    const undoableEntry = undoableEntries.find(entry => entry.id === auditEntry.id);
    return undoableEntry?.canUndoNow === true && undoableEntry?.undoStatus === 'available';
  }, [undoableEntries]);

  // Get undo status for an audit entry
  const getUndoStatus = useCallback((auditEntry: AuditLogEntry): string => {
    const undoableEntry = undoableEntries.find(entry => entry.id === auditEntry.id);
    if (!undoableEntry?.isUndoable) return 'not_undoable';
    return undoableEntry.undoStatus || 'not_available';
  }, [undoableEntries]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Audit Log</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">
            Track all system activities and changes
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            Last updated: {new Date(lastRefresh).toLocaleTimeString()}
          </div>
          {showNewEntriesNotification && newEntriesCount > 0 && (
            <div className="flex items-center space-x-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg animate-pulse">
              <Bell className="w-4 h-4 text-green-600 dark:text-green-400" />
              <span className="text-sm font-medium text-green-800 dark:text-green-300">
                {newEntriesCount} new entr{newEntriesCount === 1 ? 'y' : 'ies'}
              </span>
              <button
                onClick={() => {
                  setNewEntriesCount(0);
                  setShowNewEntriesNotification(false);
                }}
                className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <button
            onClick={async () => {
              if (!isSupabaseAvailable()) {
                setError('Database not available for clearing audit logs');
                return;
              }
              
              if (confirm('Are you sure you want to clear all audit log entries? This action cannot be undone.')) {
                try {
                  const result = await auditService.clearAllEntries();
                  
                  if (result.errors.length > 0) {
                    setError(`Cleared ${result.cleared} entries with ${result.errors.length} errors: ${result.errors.join(', ')}`);
                  } else {
                    console.log(`✅ Successfully cleared ${result.cleared} audit log entries`);
                    setSuccessMessage(`Successfully cleared ${result.cleared} audit log entries`);
                  }
                  
                  // Refresh the audit logs
                  await loadAuditLogs();
                } catch (error) {
                  setError(`Failed to clear audit logs: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
              }
            }}
            className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm flex items-center space-x-2"
          >
            <Database className="w-4 h-4" />
            <span>Clear All</span>
          </button>
          <button
            onClick={loadUndoableEntries}
            className="px-3 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm flex items-center space-x-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Undoable ({undoableEntries.length})</span>
          </button>
          <button
            onClick={() => setRealTimeEnabled(!realTimeEnabled)}
            className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
              realTimeEnabled 
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
            }`}
          >
            <Activity className={`w-4 h-4 ${realTimeEnabled ? 'animate-pulse' : ''}`} />
            <span>Real-time: {realTimeEnabled ? 'ON' : 'OFF'}</span>
          </button>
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
            onClick={loadAuditLogs}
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
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{error}</span>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-green-800 dark:text-green-300">{successMessage}</span>
          <button
            onClick={() => setSuccessMessage(null)}
            className="ml-auto text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Activities</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{auditLogs.length}</p>
            </div>
            <Activity className="w-8 h-8 text-primary-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Today</p>
              <p className="text-2xl font-heading text-blue-600">
                {auditLogs.filter(log => 
                  new Date(log.timestamp).toDateString() === new Date().toDateString()
                ).length}
              </p>
            </div>
            <Calendar className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Active Users</p>
              <p className="text-2xl font-heading text-green-600">{uniqueUsers.length}</p>
            </div>
            <Users className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Last Hour</p>
              <p className="text-2xl font-heading text-yellow-600">
                {auditLogs.filter(log => 
                  new Date(log.timestamp) > new Date(Date.now() - 60 * 60 * 1000)
                ).length}
              </p>
            </div>
            <Clock className="w-8 h-8 text-yellow-600" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search activities..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            />
          </div>
          
          <select
            value={filters.entityType}
            onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Types</option>
            <option value="employee">Employee</option>
            <option value="workstation">Workstation</option>
            <option value="user">User</option>
            <option value="system">System</option>
            <option value="floor-assignment">Floor Assignment</option>
            <option value="move-request">Move Request</option>
            <option value="floor-map">Floor Map</option>
            <option value="building">Building</option>
            <option value="pin">Pin</option>
          </select>

          <select
            value={filters.action}
            onChange={(e) => setFilters({ ...filters, action: e.target.value })}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Actions</option>
            {uniqueActions.map(action => (
              <option key={action} value={action}>{action}</option>
            ))}
          </select>

          <select
            value={filters.userId}
            onChange={(e) => setFilters({ ...filters, userId: e.target.value })}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Users</option>
            {uniqueUsers.map(user => (
              <option key={user.id} value={user.id}>{user.name}</option>
            ))}
          </select>

          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            placeholder="From date"
          />

          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            placeholder="To date"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-600" />
            <p className="text-gray-600 dark:text-gray-400">Loading audit log...</p>
          </div>
        ) : paginatedLogs.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No audit entries found</h3>
            <p className="text-gray-600 dark:text-gray-400">No activities match your current filters.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-neutral-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Timestamp
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Action
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Entity
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Changes
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Undo Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-neutral-700">
                  {paginatedLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-gray-50 dark:hover:bg-neutral-700 cursor-pointer"
                      onClick={() => setSelectedLog(log)}
                    >
                      <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                        <div>
                          <div>{new Date(log.timestamp).toLocaleDateString()}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                        <div className="flex items-center space-x-2">
                          <UserIcon className="w-4 h-4 text-gray-400" />
                          <span>{log.userName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium ${getActionColor(log.action)}`}>
                          {getActionIcon(log.action)}
                          <span>{log.action}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                        <div className="flex items-center space-x-2">
                          {getEntityTypeIcon(log.entityType)}
                          <div>
                            <div className="font-medium">{log.entityName}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                              {log.entityType.replace('-', ' ')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">
                        {log.changes && Object.keys(log.changes).length > 0 ? (
                          <div className="space-y-1">
                            {Object.entries(log.changes).slice(0, 2).map(([key, change]) => {
                              if (!change || typeof change !== 'object') return null;
                              return (
                                <div key={key} className="text-xs">
                                  <span className="font-medium">{key}:</span> {String(change.from ?? 'null')} → {String(change.to ?? 'null')}
                                </div>
                              );
                            })}
                            {Object.keys(log.changes).length > 2 && (
                              <div className="text-xs text-gray-400">
                                +{Object.keys(log.changes).length - 2} more changes
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">No changes</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {(() => {
                          const undoStatus = getUndoStatus(log);
                          const isUndoable = canUndo(log);
                          
                          if (undoStatus === 'not_undoable') {
                            return (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                                <Ban className="w-3 h-3 mr-1" />
                                Not Undoable
                              </span>
                            );
                          }
                          
                          if (undoStatus === 'reverted') {
                            return (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Already Undone
                              </span>
                            );
                          }
                          
                          if (undoStatus === 'expired') {
                            return (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
                                <Clock className="w-3 h-3 mr-1" />
                                Expired
                              </span>
                            );
                          }
                          
                          if (isUndoable) {
                            return (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                                <RotateCcw className="w-3 h-3 mr-1" />
                                Can Undo
                              </span>
                            );
                          }
                          
                          return (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                              <Ban className="w-3 h-3 mr-1" />
                              Not Available
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="p-1 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                            title="View details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canUndo(log) && (
                            <button
                              onClick={() => setShowUndoModal(log.id)}
                              className="p-1 text-yellow-600 dark:text-yellow-400 hover:text-yellow-900 dark:hover:text-yellow-300"
                              title="Undo this action"
                              disabled={undoInProgress === log.id}
                            >
                              {undoInProgress === log.id ? (
                                <div className="w-4 h-4 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <RotateCcw className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 dark:border-neutral-700 flex items-center justify-between">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredLogs.length)} of {filteredLogs.length} entries
                </div>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg text-sm disabled:opacity-50 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-600 transition-colors flex items-center space-x-1"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <div className="flex items-center space-x-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      const pageNum = i + 1;
                      const isActive = pageNum === currentPage;
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                            isActive
                              ? 'bg-primary-600 text-white'
                              : 'bg-white dark:bg-neutral-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-600 border border-gray-300 dark:border-neutral-600'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    {totalPages > 5 && (
                      <>
                        <span className="text-gray-400">...</span>
                        <button
                          onClick={() => setCurrentPage(totalPages)}
                          className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                            currentPage === totalPages
                              ? 'bg-primary-600 text-white'
                              : 'bg-white dark:bg-neutral-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-600 border border-gray-300 dark:border-neutral-600'
                          }`}
                        >
                          {totalPages}
                        </button>
                      </>
                    )}
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-400 px-2">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg text-sm disabled:opacity-50 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-neutral-600 transition-colors flex items-center space-x-1"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Undo Confirmation Modal */}
      {showUndoModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-yellow-600 dark:text-yellow-400 flex items-center space-x-2">
                <RotateCcw className="w-5 h-5" />
                <span>Undo Action</span>
              </h2>
              <button
                onClick={() => {
                  setShowUndoModal(null);
                  setUndoNote('');
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                <p className="text-sm text-yellow-800 dark:text-yellow-300">
                  <strong>Warning:</strong> This will reverse the selected action. This operation cannot be undone itself.
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Reason for undo (optional)
                </label>
                <textarea
                  value={undoNote}
                  onChange={(e) => setUndoNote(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Optional: Explain why you're undoing this action..."
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowUndoModal(null);
                  setUndoNote('');
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleUndo(showUndoModal)}
                disabled={undoInProgress === showUndoModal}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
              >
                {undoInProgress === showUndoModal ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                <span>{undoInProgress === showUndoModal ? 'Undoing...' : 'Undo Action'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Audit Log Details</h2>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Activity Information */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Activity Information</h3>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Timestamp:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {new Date(selectedLog.timestamp).toLocaleString()}
                        </span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">User:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {selectedLog.userName}
                        </span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Action:</span>
                        <div className={`inline-flex items-center space-x-2 px-2 py-1 rounded-full text-xs font-medium ${getActionColor(selectedLog.action)}`}>
                          {getActionIcon(selectedLog.action)}
                          <span>{selectedLog.action}</span>
                        </div>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Entity Type:</span>
                        <div className="flex items-center space-x-2">
                          {getEntityTypeIcon(selectedLog.entityType)}
                          <span className="text-sm text-gray-900 dark:text-white capitalize">
                            {selectedLog.entityType.replace('-', ' ')}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Entity Name:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {selectedLog.entityName}
                        </span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">IP Address:</span>
                        <span className="text-sm text-gray-900 dark:text-white">
                          {selectedLog.ipAddress || 'Unknown'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Changes Information */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Changes Made</h3>
                    
                    {selectedLog.changes && Object.keys(selectedLog.changes).length > 0 ? (
                      <div className="space-y-3">
                        {Object.entries(selectedLog.changes).map(([key, change]) => {
                          if (!change || typeof change !== 'object') return null;
                          return (
                            <div key={key} className="bg-gray-50 dark:bg-neutral-700 rounded-lg p-3">
                              <div className="text-sm font-medium text-gray-900 dark:text-white mb-2 capitalize">
                                {key.replace(/([A-Z])/g, ' $1').trim()}
                              </div>
                              <div className="flex items-center space-x-2 text-sm">
                                <span className="px-2 py-1 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 rounded">
                                  From: {String(change.from ?? 'null')}
                                </span>
                                <span className="text-gray-400">→</span>
                                <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded">
                                  To: {String(change.to ?? 'null')}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Database className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm text-gray-500 dark:text-gray-400">No changes recorded</p>
                      </div>
                    )}
                  </div>

                  {/* Session Information */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Session Info</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Session ID:</span>
                        <span className="text-gray-900 dark:text-white font-mono text-xs">
                          {selectedLog.sessionId?.substring(0, 16) || 'Unknown'}...
                        </span>
                      </div>
                      {selectedLog.userAgent && (
                        <div>
                          <span className="text-gray-600 dark:text-gray-400">User Agent:</span>
                          <p className="text-gray-900 dark:text-white text-xs mt-1 p-2 bg-gray-50 dark:bg-neutral-700 rounded">
                            {selectedLog.userAgent.length > 100 
                              ? `${selectedLog.userAgent.substring(0, 100)}...` 
                              : selectedLog.userAgent
                            }
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLog;