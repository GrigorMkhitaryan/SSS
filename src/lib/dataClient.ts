/**
 * Data Client for PostgreSQL Backend
 *
 * This module provides a unified interface for data access with PostgreSQL backend.
 */

// Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

/**
 * HTTP Client for local PostgreSQL backend
 */
class HttpClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('auth_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getToken() {
    return this.token;
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  async get(endpoint: string) {
    return this.request(endpoint, { method: 'GET' });
  }

  async post(endpoint: string, data: any) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async put(endpoint: string, data: any) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async delete(endpoint: string) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

const httpClient = new HttpClient();

/**
 * Unified Data Client Interface
 */
export interface DataClientInterface {
  // Auth methods
  auth: {
    signUp(email: string, password: string, metadata?: any): Promise<any>;
    signInWithPassword(email: string, password: string): Promise<any>;
    signOut(): Promise<void>;
    getUser(): Promise<any>;
    updateUser(updates: any): Promise<any>;
  };

  // Data methods
  from(table: string): any;

  // RPC methods
  rpc(functionName: string, params?: any): Promise<any>;

  // Realtime (if needed)
  channel(name: string): any;
}

/**
 * PostgreSQL Backend Implementation
 */
class PostgresDataClient implements DataClientInterface {
  auth = {
    async signUp(email: string, password: string, metadata?: any) {
      const response = await httpClient.post('/api/auth/register', {
        email,
        password,
        ...metadata,
      });
      httpClient.setToken(response.token);
      return { user: response.user, session: { access_token: response.token } };
    },

    async signInWithPassword(email: string, password: string) {
      const response = await httpClient.post('/api/auth/login', { email, password });
      httpClient.setToken(response.token);
      return { user: response.user, session: { access_token: response.token } };
    },

    async signOut() {
      await httpClient.post('/api/auth/logout', {});
      httpClient.setToken(null);
    },

    async getUser() {
      return httpClient.get('/api/auth/me');
    },

    async updateUser(updates: any) {
      return httpClient.put('/api/auth/me', updates);
    },
  };

  from(table: string) {
    let filters: any = {};
    let orderBy: any = null;
    let limitCount: number | null = null;

    const buildQueryString = () => {
      const params = new URLSearchParams();
      Object.keys(filters).forEach(key => {
        if (Array.isArray(filters[key])) {
          params.append(key, JSON.stringify(filters[key]));
        } else {
          params.append(key, filters[key]);
        }
      });
      if (orderBy) {
        params.append('order', `${orderBy.column}.${orderBy.ascending ? 'asc' : 'desc'}`);
      }
      if (limitCount) {
        params.append('limit', limitCount.toString());
      }
      return params.toString();
    };

    const getEndpoint = () => {
      const tableMap: Record<string, string> = {
        employees: '/api/employees',
        workstations: '/api/workstations',
        buildings: '/api/buildings',
        floors: '/api/floors',
        floor_maps: '/api/floor-maps',
        move_requests: '/api/move-requests',
        jira_tickets: '/api/jira/tickets',
        audit_logs: '/api/audit',
        org_entities: '/api/org/entities',
      };
      return tableMap[table] || `/api/${table}`;
    };

    return {
      async select(columns = '*') {
        const queryString = buildQueryString();
        const endpoint = `${getEndpoint()}${queryString ? '?' + queryString : ''}`;
        return httpClient.get(endpoint);
      },

      async insert(data: any) {
        return httpClient.post(getEndpoint(), data);
      },

      async update(data: any) {
        if (filters.id) {
          return httpClient.put(`${getEndpoint()}/${filters.id}`, data);
        }
        throw new Error('Update requires an id filter');
      },

      async delete() {
        if (filters.id) {
          return httpClient.delete(`${getEndpoint()}/${filters.id}`);
        }
        throw new Error('Delete requires an id filter');
      },

      eq(column: string, value: any) {
        filters[column] = value;
        return this;
      },

      in(column: string, values: any[]) {
        filters[`${column}_in`] = values;
        return this;
      },

      order(column: string, options: any = {}) {
        orderBy = { column, ascending: options.ascending !== false };
        return this;
      },

      limit(count: number) {
        limitCount = count;
        return this;
      },

      async single() {
        const data = await this.select();
        if (!data || data.length === 0) {
          throw new Error('No rows found');
        }
        return data[0];
      },

      async maybeSingle() {
        const data = await this.select();
        return data && data.length > 0 ? data[0] : null;
      },
    };
  }

  async rpc(functionName: string, params?: any) {
    // Map RPC functions to backend endpoints - ALL 30 FUNCTIONS
    const rpcMap: Record<string, { endpoint: string; method?: string }> = {
      // Workstation management (3)
      assign_workstation: { endpoint: '/api/workstations/assign' },
      unassign_workstation: { endpoint: '/api/workstations/unassign' },
      get_assignment_status: { endpoint: `/api/workstations/assignment-status/${params?.workstation_id}`, method: 'GET' },

      // Move requests (5)
      create_move_request: { endpoint: '/api/move-requests/create' },
      add_move_request_item: { endpoint: `/api/move-requests/${params?.move_request_id}/add-item` },
      execute_move_request: { endpoint: `/api/move-requests/${params?.move_request_id}/execute` },
      update_move_request_status: { endpoint: `/api/move-requests/${params?.move_request_id}/status`, method: 'PUT' },
      get_move_request_stats: { endpoint: '/api/move-requests/stats', method: 'GET' },
      apply_completed_move: { endpoint: '/api/move-requests/complete' },

      // Floor maps (6)
      save_floor_map: { endpoint: '/api/floor-maps/save' },
      save_pdf_map: { endpoint: '/api/floor-maps/save-pdf' },
      save_workstation_pin: { endpoint: '/api/floor-maps/save-pin' },
      get_floor_map_stats: { endpoint: '/api/floor-maps/stats', method: 'GET' },
      delete_floor_map: { endpoint: `/api/floor-maps/${params?.map_id}`, method: 'DELETE' },
      delete_pdf_map: { endpoint: `/api/floor-maps/pdf/${params?.map_id}`, method: 'DELETE' },

      // Floor zones (3)
      save_floor_zone: { endpoint: '/api/floor-maps/zones/save' },
      delete_floor_zone: { endpoint: `/api/floor-maps/zones/${params?.zone_id}`, method: 'DELETE' },
      get_zone_utilization: { endpoint: '/api/floor-maps/zones/utilization', method: 'GET' },

      // Workstation pins (2)
      delete_workstation_pin: { endpoint: `/api/floor-maps/pins/${params?.pin_id}`, method: 'DELETE' },
      cleanup_orphaned_pins: { endpoint: '/api/floor-maps/pins/cleanup' },

      // Buildings & Floors (4)
      rename_building: { endpoint: '/api/buildings/rename' },
      delete_building: { endpoint: `/api/buildings/${params?.building_id}`, method: 'DELETE' },
      rename_floor: { endpoint: '/api/floors/rename' },
      delete_floor: { endpoint: `/api/floors/${params?.floor_id}`, method: 'DELETE' },

      // Organization (2)
      rename_org_entity: { endpoint: '/api/org/entities/rename' },
      delete_org_entity: { endpoint: `/api/org/entities/${params?.entity_id}`, method: 'DELETE' },

      // Permissions & Audit (2)
      user_has_permission: { endpoint: '/api/permissions/check' },
      perform_audit_undo: { endpoint: '/api/audit/undo' },

      // JIRA & Users (2)
      get_jira_ticket_stats: { endpoint: '/api/jira/stats', method: 'GET' },
      verify_user_created: { endpoint: '/api/auth/verify' },
    };

    const config = rpcMap[functionName];
    if (!config) {
      throw new Error(`RPC function ${functionName} not implemented in backend mode`);
    }

    const method = config.method || 'POST';
    const endpoint = config.endpoint;

    if (method === 'GET') {
      const queryString = params ? '?' + new URLSearchParams(params).toString() : '';
      return httpClient.get(endpoint + queryString);
    } else if (method === 'DELETE') {
      return httpClient.delete(endpoint, params);
    } else if (method === 'PUT') {
      return httpClient.put(endpoint, params);
    } else {
      return httpClient.post(endpoint, params);
    }
  }

  channel(name: string) {
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
    let eventSource: EventSource | null = null;
    const callbacks = new Map<string, ((payload: any) => void)[]>();

    return {
      on: (event: string, callback: (payload: any) => void) => {
        if (!callbacks.has(event)) {
          callbacks.set(event, []);
        }
        callbacks.get(event)!.push(callback);
        return this;
      },
      subscribe: (callback?: (status: string) => void) => {
        try {
          eventSource = new EventSource(`${API_URL}/api/realtime/subscribe/${name}`);

          eventSource.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data);
              const handlers = callbacks.get(data.type);
              if (handlers) {
                handlers.forEach(handler => handler(data.payload));
              }

              const allHandlers = callbacks.get('*');
              if (allHandlers) {
                allHandlers.forEach(handler => handler(data));
              }
            } catch (error) {
              console.error('Error parsing SSE message:', error);
            }
          };

          eventSource.onerror = (error) => {
            console.error('SSE connection error:', error);
            if (callback) callback('CHANNEL_ERROR');
          };

          eventSource.onopen = () => {
            if (callback) callback('SUBSCRIBED');
          };

          return { unsubscribe: () => eventSource?.close() };
        } catch (error) {
          console.error('Error setting up SSE:', error);
          if (callback) callback('CHANNEL_ERROR');
          return { unsubscribe: () => {} };
        }
      },
      unsubscribe: () => {
        if (eventSource) {
          eventSource.close();
          eventSource = null;
        }
        callbacks.clear();
      },
    };
  }
}

/**
 * Export the PostgreSQL client
 */
export const dataClient: DataClientInterface = new PostgresDataClient();

/**
 * Export mode for debugging
 */
export const getDataMode = () => 'postgres';

/**
 * For backward compatibility, export as default
 */
export default dataClient;

console.log('🔌 Data client mode: PostgreSQL');
