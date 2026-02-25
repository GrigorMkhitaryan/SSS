/**
 * Real-time Subscription Service
 * Handles real-time subscriptions for live data updates
 */
import { isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import { employeeService, workstationService } from './databaseService';
import { supabase } from '../lib/database';
import type { AppUser, AppWorkstation } from '../types';

export interface SubscriptionManager {
  subscribeToEmployees: (callback: (employees: AppUser[]) => void) => () => void;
  subscribeToWorkstations: (callback: (workstations: AppWorkstation[]) => void) => () => void;
  subscribeToWorkstationAssignments: (callback: (assignments: any[]) => void) => () => void;
  subscribeToMoveRequests: (callback: (moveRequests: any[]) => void) => () => void;
  unsubscribeAll: () => void;
}

class SubscriptionService implements SubscriptionManager {
  private subscriptions: any[] = [];

  subscribeToEmployees(callback: (employees: AppUser[]) => void): () => void {
    if (!isSupabaseAvailable()) {
      console.log('📱 Real-time subscriptions not available - using localStorage mode');
      return () => {};
    }

    try {
      console.log('🔄 Setting up real-time employee subscription...');
      
      const subscription = supabase
        .channel('employees-changes')
        .on('postgres_changes', 
          { event: '*', schema: 'public', table: 'employees' },
          async (payload) => {
            console.log('📊 Employee data changed:', payload.eventType);
            try {
              const employees = await employeeService.getAll();
              callback(employees);
            } catch (error) {
              console.error('Error refreshing employees after change:', error);
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Employee subscription status:', status);
        });

      this.subscriptions.push(subscription);

      return () => {
        console.log('🔌 Unsubscribing from employee changes');
        supabase.removeChannel(subscription);
        this.subscriptions = this.subscriptions.filter(sub => sub !== subscription);
      };
    } catch (error) {
      console.error('Error setting up employee subscription:', error);
      return () => {};
    }
  }

  subscribeToWorkstations(callback: (workstations: AppWorkstation[]) => void): () => void {
    if (!isSupabaseAvailable()) {
      console.log('📱 Real-time subscriptions not available - using localStorage mode');
      return () => {};
    }

    try {
      console.log('🔄 Setting up real-time workstation subscription...');
      
      const subscription = supabase
        .channel('workstations-changes')
        .on('postgres_changes',
          { event: '*', schema: 'public', table: 'workstations' },
          async (payload) => {
            console.log('🏢 Workstation data changed:', payload.eventType);
            try {
              const workstations = await workstationService.getAll();
              callback(workstations);
            } catch (error) {
              console.error('Error refreshing workstations after change:', error);
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Workstation subscription status:', status);
        });

      this.subscriptions.push(subscription);

      return () => {
        console.log('🔌 Unsubscribing from workstation changes');
        supabase.removeChannel(subscription);
        this.subscriptions = this.subscriptions.filter(sub => sub !== subscription);
      };
    } catch (error) {
      console.error('Error setting up workstation subscription:', error);
      return () => {};
    }
  }

  subscribeToWorkstationAssignments(callback: (assignments: any[]) => void): () => void {
    if (!isSupabaseAvailable()) {
      console.log('📱 Real-time subscriptions not available - using localStorage mode');
      return () => {};
    }

    try {
      console.log('🔄 Setting up real-time assignment subscription...');
      
      const subscription = supabase
        .channel('assignments-changes')
        .on('postgres_changes',
          { event: '*', schema: 'public', table: 'workstation_assignments' },
          async (payload) => {
            console.log('📋 Assignment data changed:', payload.eventType);
            try {
              // Fetch fresh assignment data
              const client = getEffectiveClient();
              const { data, error } = await client
                .from('workstation_assignments')
                .select('*')
                .eq('is_active', true)
                .order('assigned_at', { ascending: false });

              if (error) {
                console.error('Error fetching assignments:', error);
                return;
              }

              callback(data || []);
            } catch (error) {
              console.error('Error refreshing assignments after change:', error);
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Assignment subscription status:', status);
        });

      this.subscriptions.push(subscription);

      return () => {
        console.log('🔌 Unsubscribing from assignment changes');
        supabase.removeChannel(subscription);
        this.subscriptions = this.subscriptions.filter(sub => sub !== subscription);
      };
    } catch (error) {
      console.error('Error setting up assignment subscription:', error);
      return () => {};
    }
  }

  subscribeToMoveRequests(callback: (moveRequests: any[]) => void): () => void {
    if (!isSupabaseAvailable()) {
      console.log('📱 Real-time subscriptions not available - using localStorage mode');
      return () => {};
    }

    try {
      console.log('🔄 Setting up real-time move requests subscription...');
      
      const subscription = supabase
        .channel('move-requests-changes')
        .on('postgres_changes',
          { event: '*', schema: 'public', table: 'move_requests' },
          async (payload) => {
            console.log('📋 Move request data changed:', payload.eventType);
            try {
              const { movePlanningService } = await import('./movePlanningService');
              const { requests } = await movePlanningService.getAll();
              callback(requests);
            } catch (error) {
              console.error('Error refreshing move requests after change:', error);
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Move requests subscription status:', status);
        });

      this.subscriptions.push(subscription);

      return () => {
        console.log('🔌 Unsubscribing from move request changes');
        supabase.removeChannel(subscription);
        this.subscriptions = this.subscriptions.filter(sub => sub !== subscription);
      };
    } catch (error) {
      console.error('Error setting up move requests subscription:', error);
      return () => {};
    }
  }

  unsubscribeAll(): void {
    console.log(`🔌 Unsubscribing from ${this.subscriptions.length} real-time subscriptions`);
    
    this.subscriptions.forEach(subscription => {
      try {
        supabase.removeChannel(subscription);
      } catch (error) {
        console.warn('Error removing subscription:', error);
      }
    });
    
    this.subscriptions = [];
  }
}

// Export singleton instance
export const subscriptionService = new SubscriptionService();