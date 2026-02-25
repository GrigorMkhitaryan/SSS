import { useReducer, useEffect, useCallback } from 'react';
import { dashboardReducer, initialDashboardState, type DashboardAction } from '../reducers/dashboardReducer';
import { useData } from '../contexts/DataContext';

/**
 * Custom hook for managing dashboard state using reducer pattern
 * Provides centralized state management for dashboard-specific concerns
 * 
 * @returns Dashboard state and dispatch function
 */
export const useDashboardState = () => {
  const [state, dispatch] = useReducer(dashboardReducer, initialDashboardState);
  const { employees, workstations, dataEmitter } = useData();

  // Update stats when data changes
  const updateStats = useCallback(() => {
    dispatch({
      type: 'UPDATE_STATS',
      payload: { employees, workstations }
    });
  }, [employees, workstations]);

  // Set up event listeners for data changes
  useEffect(() => {
    const events = [
      'dataChanged',
      'workstationsUpdated',
      'employeesUpdated',
      'employeeAssigned',
      'employeeUnassigned',
      'workstationUpdated'
    ];

    // Update stats on mount
    updateStats();

    // Listen for data changes
    const handleDataChange = () => {
      dispatch({ type: 'DATA_CHANGED' });
      updateStats();
    };

    events.forEach(event => dataEmitter.on(event, handleDataChange));

    return () => {
      events.forEach(event => dataEmitter.off(event, handleDataChange));
    };
  }, [dataEmitter, updateStats]);

  // Action creators
  const actions = {
    setActiveTab: useCallback((tab: string) => {
      if (!tab || typeof tab !== 'string') {
        console.warn('Invalid tab provided to setActiveTab');
        return;
      }
      dispatch({ type: 'SET_ACTIVE_TAB', payload: tab });
    }, []),

    setSidebarOpen: useCallback((open: boolean) => {
      if (typeof open !== 'boolean') {
        console.warn('Invalid boolean provided to setSidebarOpen');
        return;
      }
      dispatch({ type: 'SET_SIDEBAR_OPEN', payload: open });
    }, []),

    setLoading: useCallback((loading: boolean) => {
      if (typeof loading !== 'boolean') {
        console.warn('Invalid boolean provided to setLoading');
        return;
      }
      dispatch({ type: 'SET_LOADING', payload: loading });
    }, []),

    setError: useCallback((error: string | null) => {
      if (error !== null && typeof error !== 'string') {
        console.warn('Invalid error type provided to setError');
        return;
      }
      dispatch({ type: 'SET_ERROR', payload: error });
    }, []),

    updateStats: useCallback(() => {
      updateStats();
    }, [updateStats])
  };

  return {
    state,
    actions
  };
};