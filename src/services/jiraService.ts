import { isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import { isValidUUID } from './floorMapService';

export interface JiraTicket {
  id: string;
  ticketKey: string;
  ticketLink: string;
  email?: string;
  aprName?: string;
  ticketSummary: string;
  issueType: string;
  reporterName?: string;
  description?: string;
  token?: string;
  webhookType: string;
  status: 'new' | 'processing' | 'completed' | 'failed' | 'ignored';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  
  // Employee enrichment
  employeeId?: string;
  employeeCode?: string;
  employeeFatherName?: string;
  employeeFirstWorkingDate?: string;
  employeeJobTitle?: string;
  employeePosition?: string;
  employeeUnit?: string;
  employeeDirectorate?: string;
  employeeCompany?: string;
  employeePhone?: string;
  employeeFound: boolean;
  
  // Processing metadata
  processedBy?: string;
  processedAt?: string;
  errorMessage?: string;
  retryCount: number;
  lastRetryAt?: string;
  
  empEmail?: string;
  empPosition?: string;
  requestType?: string;
  empDepartment?: string;
  empUnit?: string;
  empTeam?: string;
  empGender?: string;
  
  createdAt: string;
  updatedAt: string;
}

export interface JiraConfig {
  id: string;
  configKey: string;
  configValue: any;
  description?: string;
  isSensitive: boolean;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookLog {
  id: string;
  webhookId?: string;
  requestMethod: string;
  requestHeaders: any;
  requestBody: any;
  responseStatus?: number;
  responseBody?: any;
  processingTimeMs?: number;
  errorMessage?: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  createdAt: string;
}

// Transform functions
const transformTicketFromDB = (dbTicket: any): JiraTicket => {
  // Extract data from custom_fields and webhook_payload
  const customFields = dbTicket.custom_fields || {};
  const webhookPayload = dbTicket.webhook_payload || {};

  return {
    id: dbTicket.id,
    ticketKey: dbTicket.ticket_key,
    ticketLink: `https://jirasd.digitain.com/browse/${dbTicket.ticket_key}`,
    email: dbTicket.employee_email || customFields.empEmail,
    aprName: dbTicket.employee_name || `${webhookPayload.empName || ''} ${webhookPayload.empSurname || ''}`.trim(),
    ticketSummary: dbTicket.summary,
    issueType: dbTicket.ticket_type,
    reporterName: dbTicket.reporter,
    description: dbTicket.description,
    token: null,
    webhookType: customFields.requestType || 'employee_onboarding',
    status: dbTicket.status,
    priority: dbTicket.priority,
    employeeId: dbTicket.employee_id,
    employeeCode: dbTicket.employee_code,
    employeeFatherName: customFields.empFatherName,
    employeeFirstWorkingDate: customFields.empFirstWorkingDay,
    employeeJobTitle: customFields.empPosition,
    employeePosition: customFields.empPosition,
    employeeUnit: customFields.empLowest,
    employeeDirectorate: null,
    employeeCompany: customFields.empCompany,
    employeePhone: customFields.empPhoneNumber,
    employeeFound: customFields.employeeFound === 'true' || customFields.employeeFound === true,
    processedBy: dbTicket.processed_by,
    processedAt: dbTicket.processed_at,
    errorMessage: dbTicket.error_message,
    retryCount: dbTicket.retry_count || 0,
    lastRetryAt: dbTicket.last_retry_at,
    createdAt: dbTicket.created_at,
    updatedAt: dbTicket.updated_at,
    empEmail: dbTicket.employee_email || customFields.empEmail,
    empPosition: customFields.empPosition,
    empDepartment: null,
    empUnit: customFields.empLowest,
    empTeam: null,
    empGender: customFields.empGender,
    requestType: customFields.requestType
  };
};

const transformConfigFromDB = (dbConfig: any): JiraConfig => {
  return {
    id: dbConfig.id,
    configKey: dbConfig.config_key,
    configValue: dbConfig.config_value,
    description: dbConfig.description,
    isSensitive: dbConfig.is_sensitive,
    updatedBy: dbConfig.updated_by,
    createdAt: dbConfig.created_at,
    updatedAt: dbConfig.updated_at
  };
};

/**
 * Jira Ticket Service
 */
export const jiraTicketService = {
  async getAll(filters?: {
    status?: string;
    issueType?: string;
    priority?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ tickets: JiraTicket[]; total: number }> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Supabase not available for Jira tickets');
      return { tickets: [], total: 0 };
    }

    try {
      console.log('🔍 Fetching tickets with filters:', filters);
      
      // Use getEffectiveClient to ensure we have proper authentication
      const client = getEffectiveClient();
      let query = client
        .from('jira_tickets')
        .select('*', { count: 'exact' });

      // Apply filters
      if (filters?.status && filters.status !== 'all') {
        console.log('📋 Filtering by status:', filters.status);
        query = query.eq('status', filters.status);
      }
      if (filters?.issueType && filters.issueType !== 'all') {
        console.log('📋 Filtering by issue type:', filters.issueType);
        query = query.eq('issue_type', filters.issueType);
      }
      if (filters?.priority && filters.priority !== 'all') {
        console.log('📋 Filtering by priority:', filters.priority);
        query = query.eq('priority', filters.priority);
      }
      if (filters?.search) {
        console.log('📋 Filtering by search term:', filters.search);
        query = query.or(`ticket_key.ilike.%${filters.search}%,ticket_summary.ilike.%${filters.search}%,reporter_name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`);
      }

      // Add pagination
      const limit = filters?.limit || 50;
      const offset = filters?.offset || 0;
      console.log('📄 Pagination:', { limit, offset });
      query = query.range(offset, offset + limit - 1);

      // Order by creation date
      query = query.order('created_at', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        console.error('Error fetching Jira tickets:', error);
        throw error;
      }

      console.log('📊 Raw database response:', {
        dataCount: data?.length || 0,
        totalCount: count,
        firstTicket: data?.[0] ? {
          id: data[0].id,
          ticket_key: data[0].ticket_key,
          employee_name: data[0].employee_name,
          status: data[0].status
        } : null
      });

      const result = {
        tickets: data?.map(transformTicketFromDB) || [],
        total: count || 0
      };

      console.log('📋 Transformed tickets:', {
        count: result.tickets.length,
        firstTicket: result.tickets[0] ? {
          id: result.tickets[0].id,
          ticketKey: result.tickets[0].ticketKey,
          aprName: result.tickets[0].aprName,
          status: result.tickets[0].status,
          employeeFound: result.tickets[0].employeeFound
        } : null
      });

      return result;
    } catch (error) {
      console.error('Jira ticket service getAll failed:', error);
      throw error;
    }
  },

  async getById(id: string): Promise<JiraTicket | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const client = getEffectiveClient();
      const { data, error } = await client
        .from('jira_tickets')
        .select('*')
        .eq('id', id)
        .limit(1);

      if (error) {
        throw error;
      }

      return data && data.length > 0 ? transformTicketFromDB(data[0]) : null;
    } catch (error) {
      console.error('Jira ticket service getById failed:', error);
      throw error;
    }
  },

  async getByTicketKey(ticketKey: string): Promise<JiraTicket | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const client = getEffectiveClient();
      const { data, error } = await client
        .from('jira_tickets')
        .select('*')
        .eq('ticket_key', ticketKey)
        .limit(1);

      if (error) {
        throw error;
      }

      return data && data.length > 0 ? transformTicketFromDB(data[0]) : null;
    } catch (error) {
      console.error('Jira ticket service getByTicketKey failed:', error);
      throw error;
    }
  },

  async updateStatus(id: string, status: string, processedBy?: string): Promise<JiraTicket | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      let ticketId = id;
      
      // If the provided id is not a UUID, assume it's a ticket key and look up the UUID
      if (!isValidUUID(id)) {
        const ticket = await this.getByTicketKey(id);
        if (!ticket) {
          return null;
        }
        ticketId = ticket.id;
      }

      const updateData: any = { 
        status,
        updated_at: new Date().toISOString()
      };

      if (status === 'processing' || status === 'completed') {
        updateData.processed_by = processedBy;
        updateData.processed_at = new Date().toISOString();
      }

      const client = getEffectiveClient();
      const { data, error } = await client
        .from('jira_tickets')
        .update(updateData)
        .eq('id', ticketId)
        .select();

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) {
        return null;
      }

      return transformTicketFromDB(data[0]);
    } catch (error) {
      console.error('Jira ticket service updateStatus failed:', error);
      throw error;
    }
  },

  async bulkUpdateStatus(ids: string[], status: string, processedBy?: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const updateData: any = { 
        status,
        updated_at: new Date().toISOString()
      };

      if (status === 'processing' || status === 'completed') {
        updateData.processed_by = processedBy;
        updateData.processed_at = new Date().toISOString();
      }

      const client = getEffectiveClient();
      const { error } = await client
        .from('jira_tickets')
        .update(updateData)
        .in('id', ids);

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('Jira ticket service bulkUpdateStatus failed:', error);
      throw error;
    }
  },

  async delete(id: string): Promise<void> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const client = getEffectiveClient();
      const { error } = await client
        .from('jira_tickets')
        .delete()
        .eq('id', id);

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('Jira ticket service delete failed:', error);
      throw error;
    }
  },

  async getStats(): Promise<{
    total: number;
    new: number;
    processing: number;
    completed: number;
    failed: number;
    ignored: number;
  }> {
    if (!isSupabaseAvailable()) {
      console.log('📱 Supabase not available for Jira stats');
      return {
        total: 0,
        new: 0,
        processing: 0,
        completed: 0,
        failed: 0,
        ignored: 0
      };
    }

    try {
      const client = getEffectiveClient();
      const { data, error } = await client
        .rpc('get_jira_ticket_stats');

      if (error) {
        // Fallback to manual aggregation
        const { data: tickets, error: ticketError} = await client
          .from('jira_tickets')
          .select('status');

        if (ticketError) throw ticketError;

        const stats = {
          total: tickets?.length || 0,
          new: tickets?.filter(t => t.status === 'new').length || 0,
          processing: tickets?.filter(t => t.status === 'processing').length || 0,
          completed: tickets?.filter(t => t.status === 'completed').length || 0,
          failed: tickets?.filter(t => t.status === 'failed').length || 0,
          ignored: tickets?.filter(t => t.status === 'ignored').length || 0
        };

        return stats;
      }

      return data;
    } catch (error) {
      console.error('Jira ticket service getStats failed:', error);
      throw error;
    }
  }
};

/**
 * Jira Configuration Service
 */
export const jiraConfigService = {
  async getAll(includeSensitive: boolean = false): Promise<JiraConfig[]> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      let query = supabase.from('jira_config').select('*');
      
      if (!includeSensitive) {
        query = query.eq('is_sensitive', false);
      }

      const { data, error } = await query.order('config_key');

      if (error) {
        throw error;
      }

      return data?.map(transformConfigFromDB) || [];
    } catch (error) {
      console.error('Jira config service getAll failed:', error);
      throw error;
    }
  },

  async getByKey(key: string): Promise<JiraConfig | null> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const client = getEffectiveClient();
      const { data, error } = await client
        .from('jira_config')
        .select('*')
        .eq('config_key', key)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null;
        throw error;
      }

      return data ? transformConfigFromDB(data) : null;
    } catch (error) {
      console.error('Jira config service getByKey failed:', error);
      throw error;
    }
  },

  async updateConfig(key: string, value: any, updatedBy: string): Promise<JiraConfig> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      const { data, error } = await getEffectiveClient()
        .from('jira_config')
        .upsert({
          config_key: key,
          config_value: value,
          updated_by: updatedBy,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'config_key'
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      return transformConfigFromDB(data);
    } catch (error) {
      console.error('Jira config service updateConfig failed:', error);
      throw error;
    }
  },

  async testJiraConnection(baseUrl: string, credentials: any): Promise<{ success: boolean; message: string }> {
    // Webhook-only configuration - no outbound connection test needed
    return {
      success: true,
      message: 'Webhook configuration ready. No outbound connection test required for webhook-only setup.'
    };
  }
};

/**
 * Webhook Log Service
 */
export const webhookLogService = {
  async getAll(filters?: {
    success?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: WebhookLog[]; total: number }> {
    if (!isSupabaseAvailable()) {
      throw new Error('Supabase not available');
    }

    try {
      let query = supabase
        .from('webhook_logs')
        .select('*', { count: 'exact' });

      if (typeof filters?.success === 'boolean') {
        query = query.eq('success', filters.success);
      }

      const limit = filters?.limit || 100;
      const offset = filters?.offset || 0;
      query = query.range(offset, offset + limit - 1);
      query = query.order('created_at', { ascending: false });

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      return {
        logs: data || [],
        total: count || 0
      };
    } catch (error) {
      console.error('Webhook log service getAll failed:', error);
      throw error;
    }
  }
};

/**
 * Jira Integration Service
 */
export const jiraIntegrationService = {
  async getWebhookUrl(): Promise<string> {
    return `https://dg-space.com/functions/v1/jira-webhook`;
  },

  async processTicket(ticketId: string, action: 'process' | 'ignore' | 'retry', processedBy: string): Promise<JiraTicket | null> {
    try {
      let newStatus: string;
      switch (action) {
        case 'process':
          newStatus = 'processing';
          break;
        case 'ignore':
          newStatus = 'ignored';
          break;
        case 'retry':
          newStatus = 'new';
          break;
        default:
          throw new Error('Invalid action');
      }

      const updatedTicket = await jiraTicketService.updateStatus(ticketId, newStatus, processedBy);
      
      if (!updatedTicket) {
        console.log('Ticket not found for processing:', ticketId);
        return null;
      }

      // If processing, you might want to trigger additional logic here
      if (action === 'process') {
        // Could trigger employee onboarding workflow, etc.
        console.log('Processing ticket:', ticketId);
      }

      return updatedTicket;
    } catch (error) {
      console.error('Process ticket failed:', error);
      throw error;
    }
  }
};