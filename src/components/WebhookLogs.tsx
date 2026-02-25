import React, { useState, useEffect, useCallback } from 'react';
import { isSupabaseAvailable } from '../lib/database';
import { webhookLogService } from '../services/jiraService';
import { 
  Activity, 
  CheckCircle2, 
  XCircle, 
  Clock,
  RefreshCw,
  Filter,
  Eye,
  Download
} from 'lucide-react';

interface WebhookLog {
  id: string;
  webhook_id: string;
  request_method: string;
  request_headers: any;
  request_body: any;
  response_status?: number;
  response_body?: any;
  processing_time_ms?: number;
  error_message?: string;
  ip_address?: string;
  user_agent?: string;
  success: boolean;
  created_at: string;
}

const WebhookLogs: React.FC = () => {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    successful: 0,
    failed: 0,
    successRate: 0,
    avgProcessingTime: 0
  });
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<WebhookLog | null>(null);
  const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      
      if (!isSupabaseAvailable()) {
        console.log('📱 Database not available for webhook logs');
        setLogs([]);
        setStats({
          total: 0,
          successful: 0,
          failed: 0,
          successRate: 0,
          avgProcessingTime: 0
        });
        setLoading(false);
        return;
      }

      const { logs: logsData } = await webhookLogService.getAll({ limit: 100 });
      
      setLogs(logsData || []);
      
      // Calculate stats from logs
      const total = logsData.length;
      const successful = logsData.filter(log => log.success).length;
      const failed = total - successful;
      const successRate = total > 0 ? Math.round((successful / total) * 100) : 0;
      
      const processingTimes = logsData
        .filter(log => log.processing_time_ms)
        .map(log => log.processing_time_ms);
      const avgProcessingTime = processingTimes.length > 0 
        ? Math.round(processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length)
        : 0;
      
      setStats({
        total,
        successful,
        failed,
        successRate,
        avgProcessingTime
      });
    } catch (error) {
      console.error('Failed to load webhook logs:', error);
      setLogs([]);
      setStats({
        total: 0,
        successful: 0,
        failed: 0,
        successRate: 0,
        avgProcessingTime: 0
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = logs.filter(log => {
    if (filter === 'success') return log.success;
    if (filter === 'failed') return !log.success;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Webhook Activity Logs</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">Monitor webhook processing and performance</p>
        </div>
        <button
          onClick={loadLogs}
          disabled={loading}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 flex items-center space-x-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Requests</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{stats.total}</p>
            </div>
            <Activity className="w-8 h-8 text-primary-600" />
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Successful</p>
              <p className="text-2xl font-heading text-green-600">{stats.successful}</p>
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
              <p className="text-sm text-gray-600 dark:text-gray-400">Success Rate</p>
              <p className="text-2xl font-heading text-primary-600">{stats.successRate}%</p>
            </div>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              stats.successRate >= 95 ? 'bg-green-100 text-green-600' : 
              stats.successRate >= 80 ? 'bg-yellow-100 text-yellow-600' : 
              'bg-red-100 text-red-600'
            }`}>
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Avg Time</p>
              <p className="text-2xl font-heading text-accent-600">{stats.avgProcessingTime}ms</p>
            </div>
            <Clock className="w-8 h-8 text-accent-600" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'success' | 'failed')}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="all">All Requests</option>
            <option value="success">Successful Only</option>
            <option value="failed">Failed Only</option>
          </select>
        </div>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {filteredLogs.length} of {logs.length} requests
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-600" />
            <p className="text-gray-600 dark:text-gray-400">Loading logs...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center">
            <Activity className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No webhook activity</h3>
            <p className="text-gray-600 dark:text-gray-400">No webhook requests have been received yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-neutral-700">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Timestamp
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Method
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Processing Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    IP Address
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-neutral-700">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-gray-50 dark:hover:bg-neutral-700 cursor-pointer"
                    onClick={() => setSelectedLog(log)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-2">
                        {log.success ? (
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600" />
                        )}
                        <span className={`text-sm font-medium ${
                          log.success ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
                        }`}>
                          {log.response_status || 'N/A'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-4">
                      <span className="text-xs font-mono bg-gray-100 dark:bg-neutral-700 px-2 py-1 rounded">
                        {log.request_method}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900 dark:text-white">
                      {log.processing_time_ms ? `${log.processing_time_ms}ms` : 'N/A'}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {log.ip_address || 'Unknown'}
                    </td>
                    <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="text-primary-600 dark:text-primary-400 hover:text-primary-800"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Webhook Log Details</h2>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Request Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Request Details</h3>
                  
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Method:</span>
                      <span className="font-mono bg-gray-100 dark:bg-neutral-700 px-2 py-1 rounded">
                        {selectedLog.request_method}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Status:</span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        selectedLog.success 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {selectedLog.response_status || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Processing Time:</span>
                      <span className="text-gray-900 dark:text-white">
                        {selectedLog.processing_time_ms ? `${selectedLog.processing_time_ms}ms` : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">IP Address:</span>
                      <span className="text-gray-900 dark:text-white">{selectedLog.ip_address || 'Unknown'}</span>
                    </div>
                  </div>

                  {/* Request Headers */}
                  <div className="mt-6">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Request Headers</h4>
                    <pre className="text-xs bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg overflow-auto">
                      {JSON.stringify(selectedLog.request_headers || {}, null, 2)}
                    </pre>
                  </div>
                </div>

                {/* Response Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Response & Payload</h3>
                  
                  {selectedLog.error_message && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                      <h4 className="text-sm font-medium text-red-800 dark:text-red-200 mb-2">Error Message</h4>
                      <p className="text-sm text-red-700 dark:text-red-300">{selectedLog.error_message}</p>
                    </div>
                  )}

                  {/* Request Body */}
                  <div className="mb-6">
                    <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Request Payload</h4>
                    <pre className="text-xs bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg overflow-auto max-h-48">
                      {JSON.stringify(selectedLog.request_body || {}, null, 2)}
                    </pre>
                  </div>

                  {/* Response Body */}
                  {selectedLog.response_body && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">Response</h4>
                      <pre className="text-xs bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg overflow-auto max-h-48">
                        {JSON.stringify(selectedLog.response_body, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebhookLogs;