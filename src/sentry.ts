/**
 * Sentry Configuration
 * Initializes Sentry error reporting when VITE_SENTRY_DSN is provided
 */
import * as Sentry from '@sentry/react';

// Initialize Sentry only if DSN is provided
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    release: import.meta.env.VITE_APP_VERSION,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration()
    ],
    tracesSampleRate: import.meta.env.MODE === 'production' ? 0.1 : 1.0,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    beforeSend(event) {
      // Filter out noise in development
      if (import.meta.env.MODE === 'development' && event.level === 'info') {
        return null;
      }
      return event;
    }
  });

  // Capture unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    Sentry.captureException(event.reason);
  });

  // Capture console errors
  const originalConsoleError = console.error;
  console.error = (...args) => {
    originalConsoleError.apply(console, args);
    
    // Filter out expected errors and warnings
    const errorMessage = args.join(' ');
    
    // Don't report expected fallback behaviors
    const ignoredPatterns = [
      'Supabase request failed',
      'Invalid login credentials',
      'Database not available',
      'Cache performance measurement failed',
      'using localStorage mode'
    ];
    
    if (ignoredPatterns.some(pattern => errorMessage.includes(pattern))) {
      return;
    }
    
    if (args[0] instanceof Error) {
      Sentry.captureException(args[0]);
    } else {
      Sentry.captureMessage(args.join(' '), 'error');
    }
  };

  // Make Sentry available globally for error boundary
  (window as any).Sentry = Sentry;
}

export { Sentry };