import { supabase, isSupabaseAvailable } from '../lib/database';

export interface WebhookTestResult {
  success: boolean;
  message: string;
  data?: any;
}

/**
 * Webhook Testing Service
 */
export const webhookService = {
  /**
   * Test webhook endpoint by sending a sample payload
   */
  async testWebhook(webhookUrl: string, token?: string): Promise<WebhookTestResult> {
    try {
      const testPayload = {
        ticket_link: "https://jirasd.digitain.com/browse/TEST-123",
        email: "test@company.com",
        apr_name: "Test User",
        ticketKeySummary: "Test Ticket Summary",
        issueType: "Task",
        reporterName: "Test Reporter",
        description: "This is a test webhook payload",
        token: token || "test-token",
        type: "test"
      };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(testPayload)
      });

      const responseData = await response.json();

      if (response.ok) {
        return {
          success: true,
          message: 'Webhook test successful',
          data: responseData
        };
      } else {
        return {
          success: false,
          message: `Webhook test failed: ${responseData.error || response.statusText}`,
          data: responseData
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `Webhook test error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  },

  /**
   * Get webhook activity logs
   */
  async getWebhookLogs(limit: number = 50): Promise<any[]> {
    if (!isSupabaseAvailable()) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('webhook_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Failed to fetch webhook logs:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Webhook logs service failed:', error);
      return [];
    }
  },

  /**
   * Get webhook statistics
   */
  async getWebhookStats(): Promise<{
    total: number;
    successful: number;
    failed: number;
    successRate: number;
    avgProcessingTime: number;
  }> {
    if (!isSupabaseAvailable()) {
      return {
        total: 0,
        successful: 0,
        failed: 0,
        successRate: 0,
        avgProcessingTime: 0
      };
    }

    try {
      const { data, error } = await supabase
        .from('webhook_logs')
        .select('success, processing_time_ms');

      if (error) {
        throw error;
      }

      const logs = data || [];
      const total = logs.length;
      const successful = logs.filter(log => log.success).length;
      const failed = total - successful;
      const successRate = total > 0 ? Math.round((successful / total) * 100) : 0;
      
      const processingTimes = logs
        .filter(log => log.processing_time_ms)
        .map(log => log.processing_time_ms);
      const avgProcessingTime = processingTimes.length > 0 
        ? Math.round(processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length)
        : 0;

      return {
        total,
        successful,
        failed,
        successRate,
        avgProcessingTime
      };
    } catch (error) {
      console.error('Webhook stats service failed:', error);
      return {
        total: 0,
        successful: 0,
        failed: 0,
        successRate: 0,
        avgProcessingTime: 0
      };
    }
  }
};