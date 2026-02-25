/**
 * Application Routes with Lazy Loading
 * Implements code splitting for better performance
 */
import React, { Suspense, lazy } from 'react';
import ErrorBoundary from './components/ErrorBoundary';

// Lazy load route components for code splitting
const Dashboard = lazy(() => import('./components/Dashboard'));
const Reports = lazy(() => import('./components/Reports'));
const MovePlanning = lazy(() => import('./components/MovePlanning'));
const JiraQueue = lazy(() => import('./components/JiraQueue'));
const Workstations = lazy(() => import('./components/Workstations'));
const FloorMap = lazy(() => import('./components/FloorMap'));

/**
 * Loading fallback component
 */
const LoadingFallback: React.FC = () => (
  <div className="flex items-center justify-center h-64">
    <div className="animate-pulse">
      <div className="w-8 h-8 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center mb-4">
        <div className="w-4 h-4 bg-primary-500 dark:bg-primary-400 rounded-full"></div>
      </div>
      <p className="text-sm font-text text-gray-600 dark:text-gray-300">Loading...</p>
    </div>
  </div>
);

/**
 * Route component wrapper with error boundary and suspense
 */
interface RouteWrapperProps {
  children: React.ReactNode;
}

const RouteWrapper: React.FC<RouteWrapperProps> = ({ children }) => (
  <ErrorBoundary>
    <Suspense fallback={<LoadingFallback />}>
      {children}
    </Suspense>
  </ErrorBoundary>
);

/**
 * Route components export
 */
export const AppRoutes = {
  Dashboard: () => (
    <RouteWrapper>
      <Dashboard />
    </RouteWrapper>
  ),
  Reports: () => (
    <RouteWrapper>
      <Reports />
    </RouteWrapper>
  ),
  MovePlanning: () => (
    <RouteWrapper>
      <MovePlanning />
    </RouteWrapper>
  ),
  JiraQueue: () => (
    <RouteWrapper>
      <JiraQueue />
    </RouteWrapper>
  ),
  Workstations: () => (
    <RouteWrapper>
      <Workstations />
    </RouteWrapper>
  ),
  FloorMap: () => (
    <RouteWrapper>
      <FloorMap />
    </RouteWrapper>
  )
};