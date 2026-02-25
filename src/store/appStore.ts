import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { AppUser, AppWorkstation } from '../types';

/**
 * Global application state interface
 */
interface AppState {
  // Data
  employees: AppUser[];
  workstations: AppWorkstation[];
  
  // UI State
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  notifications: Notification[];
  
  // Actions
  setEmployees: (employees: AppUser[]) => void;
  setWorkstations: (workstations: AppWorkstation[]) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

/**
 * Notification interface
 */
interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: number;
  duration?: number;
}

/**
 * Global application store using Zustand
 * Provides centralized state management for cross-component data
 */
export const useAppStore = create<AppState>()(
  devtools(
    (set, get) => ({
      // Initial state
      employees: [],
      workstations: [],
      theme: 'light',
      sidebarCollapsed: false,
      notifications: [],

      // Actions
      setEmployees: (employees) => {
        set({ employees }, false, 'setEmployees');
      },

      setWorkstations: (workstations) => {
        set({ workstations }, false, 'setWorkstations');
      },

      toggleTheme: () => {
        const currentTheme = get().theme;
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        set({ theme: newTheme }, false, 'toggleTheme');
        
        // Persist to localStorage
        localStorage.setItem('theme', newTheme);
        
        // Update document class
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(newTheme);
      },

      setSidebarCollapsed: (collapsed) => {
        set({ sidebarCollapsed: collapsed }, false, 'setSidebarCollapsed');
      },

      addNotification: (notification) => {
        const newNotification: Notification = {
          ...notification,
          id: `notification-${Date.now()}-${Math.random()}`,
          timestamp: Date.now()
        };
        
        set((state) => ({
          notifications: [...state.notifications, newNotification]
        }), false, 'addNotification');

        // Auto-remove after duration (default 5 seconds)
        const duration = notification.duration || 5000;
        setTimeout(() => {
          get().removeNotification(newNotification.id);
        }, duration);
      },

      removeNotification: (id) => {
        set((state) => ({
          notifications: state.notifications.filter(n => n.id !== id)
        }), false, 'removeNotification');
      },

      clearNotifications: () => {
        set({ notifications: [] }, false, 'clearNotifications');
      }
    }),
    {
      name: 'dgspace-app-store', // Store name for devtools
    }
  )
);