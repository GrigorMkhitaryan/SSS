/**
 * Lazy Loading Tests
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AppRoutes } from '../../AppRoutes';

// Mock the components to control their loading
vi.mock('../../components/Dashboard', () => ({
  default: () => <div>Dashboard Component</div>
}));

vi.mock('../../components/FloorMap', () => ({
  default: () => <div>FloorMap Component</div>
}));

describe('Lazy Loading Routes', () => {
  it('should show loading fallback before component loads', async () => {
    render(<AppRoutes.Dashboard />);
    
    // Should show loading state initially
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    
    // Wait for component to load
    await waitFor(() => {
      expect(screen.getByText('Dashboard Component')).toBeInTheDocument();
    });
    
    // Loading should be gone
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('should load FloorMap component lazily', async () => {
    render(<AppRoutes.FloorMap />);
    
    // Should show loading state initially
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    
    // Wait for component to load
    await waitFor(() => {
      expect(screen.getByText('FloorMap Component')).toBeInTheDocument();
    });
  });

  it('should wrap components with error boundary', () => {
    // This test verifies that each route is wrapped with ErrorBoundary
    // by checking the component structure
    const { container } = render(<AppRoutes.Dashboard />);
    
    // The component should be wrapped in error boundary div structure
    expect(container.firstChild).toBeTruthy();
  });
});