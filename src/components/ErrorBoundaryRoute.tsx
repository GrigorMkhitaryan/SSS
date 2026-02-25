import React from 'react';
import ErrorBoundary from './ErrorBoundary';

/**
 * Props for ErrorBoundaryRoute component
 */
interface ErrorBoundaryRouteProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

/**
 * Default fallback component for route-level errors
 */
const DefaultRouteFallback: React.FC<{ error: Error; resetError: () => void }> = ({ 
  error, 
  resetError 
}) => (
  <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex items-center justify-center p-4">
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 max-w-md w-full text-center">
      <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
        Route Error
      </h3>
      <p className="text-gray-600 dark:text-gray-300 mb-4">
        {error.message || 'An error occurred while loading this section.'}
      </p>
      <div className="space-x-3">
        <button
          onClick={resetError}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          Try Again
        </button>
        <button
          onClick={() => window.location.href = '/'}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
        >
          Go Home
        </button>
      </div>
      {process.env.NODE_ENV === 'development' && (
        <details className="mt-4 text-left">
          <summary className="cursor-pointer text-sm text-gray-500 dark:text-gray-400 mb-2">
            Error Details (Development)
          </summary>
          <pre className="text-xs bg-gray-100 dark:bg-gray-700 p-2 rounded overflow-auto">
            {error.stack}
          </pre>
        </details>
      )}
    </div>
  </div>
);

/**
 * ErrorBoundaryRoute component that wraps route components with error handling
 * Provides more granular error boundaries for better user experience
 * 
 * @param children Components to wrap with error boundary
 * @param fallback Custom fallback component for errors
 * @param onError Error callback for logging/reporting
 */
export const ErrorBoundaryRoute: React.FC<ErrorBoundaryRouteProps> = ({
  children,
  fallback: Fallback = DefaultRouteFallback,
  onError
}) => {
  return (
    <ErrorBoundary fallback={Fallback} onError={onError}>
      {children}
    </ErrorBoundary>
  );
};

export default ErrorBoundaryRoute;