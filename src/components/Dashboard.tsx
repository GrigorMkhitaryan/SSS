import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  Users as UsersIcon,
  Building2,
  User as UserIcon,
  BarChart3 as ChartIcon,
  FileText,
  Search,
  Sun,
  Moon,
  LogOut,
  MapPin,
  Activity,
  TrendingUp as TrendingUpIcon,
  Menu,
  X,
  Shield,
  Database,
  AlertCircle,
  Globe
} from 'lucide-react';
import { Cog } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useData } from '../contexts/DataContext';
import { useDashboardState } from '../hooks/useDashboardState';
import ErrorBoundary from './ErrorBoundary';
import OccupancyDashboard from './OccupancyDashboard';
import EmployeeManagement from './EmployeeManagement';
import Workstations from './Workstations';
import FloorMap from './FloorMap';
import Reports from './Reports';
import MovePlanning from './MovePlanning';
import JiraQueue from './JiraQueue';
import AuditLog from './AuditLog';
import BuildingsOrgStructure from './BuildingsOrgStructure';
import UserManagement from './UserManagement';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout, hasPermission } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const {
    employees,
    workstations,
    getTotalSeats,
    getOccupiedSeats,
    getUtilizationRate,
    clearCache,
    deleteDatabaseData,
    dataEmitter
  } = useData();
  const { state, actions } = useDashboardState();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [error, setError] = useState('');

  // Handle data changes
  const handleDataChange = useCallback(() => {
    // Refresh search results if search is active
    if (searchTerm.trim()) {
      performSearch(searchTerm);
    }
  }, [searchTerm]);

  // Listen for data changes
  useEffect(() => {
    const events = ['dataChanged', 'workstationsUpdated', 'employeesUpdated'];
    events.forEach(event => dataEmitter.on(event, handleDataChange));
    
    // Listen for floor map navigation events
    const handleFloorMapNavigation = (data: { building: string; floor: string; workstationId: string }) => {
      actions.setActiveTab('floor-map');
      // Store the navigation data for the floor map component to use
      sessionStorage.setItem('floorMapNavigation', JSON.stringify(data));
    };
    
    // Listen for add employee navigation events
    const handleNavigateToEmployees = () => {
      actions.setActiveTab('employees');
    };
    
    dataEmitter.on('navigateToFloorMap', handleFloorMapNavigation);
    dataEmitter.on('navigateToEmployees', handleNavigateToEmployees);
    
    return () => {
      events.forEach(event => dataEmitter.off(event, handleDataChange));
      dataEmitter.off('navigateToFloorMap', handleFloorMapNavigation);
      dataEmitter.off('navigateToEmployees', handleNavigateToEmployees);
    };
  }, [dataEmitter, handleDataChange, actions]);

  // Check if mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Determine sidebar width dynamically
  const getSidebarWidth = useMemo(() => {
    if (isMobile) {
      return 'w-64';
    }
    return 'w-64';
  }, [isMobile]);

  // Get main content margin based on sidebar state
  // ml-64 (256px) for sidebar width
  const getMainContentMargin = useMemo(() => {
    return 'ml-64';
  }, []);

  // Search functionality
  const performSearch = useCallback((term: string) => {
    if (!term.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const results: any[] = [];
    const searchLower = term.toLowerCase();

    // Search employees
    employees.forEach(emp => {
      if (
        emp.name.toLowerCase().includes(searchLower) ||
        emp.surname.toLowerCase().includes(searchLower) ||
        emp.employeeCode.toLowerCase().includes(searchLower) ||
        emp.email.toLowerCase().includes(searchLower) ||
        emp.department.toLowerCase().includes(searchLower)
      ) {
        results.push({
          type: 'employee',
          id: emp.id,
          title: `${emp.name} ${emp.surname}`,
          subtitle: `${emp.employeeCode} • ${emp.department}`,
          data: emp
        });
      }
    });

    // Search workstations
    workstations.forEach(ws => {
      if (
        ws.code.toLowerCase().includes(searchLower) ||
        ws.building.toLowerCase().includes(searchLower) ||
        ws.zone.toLowerCase().includes(searchLower) ||
        ws.assignedUser?.toLowerCase().includes(searchLower)
      ) {
        results.push({
          type: 'workstation',
          id: ws.id,
          title: ws.code,
          subtitle: `${ws.building} ${ws.floor.toUpperCase()} ${ws.zone.toUpperCase()} • ${ws.status}`,
          data: ws
        });
      }
    });

    setSearchResults(results.slice(0, 10)); // Limit to 10 results
    setShowSearchResults(true);
  }, [employees, workstations]);

  useEffect(() => {
    const timeoutId = setTimeout(() => performSearch(searchTerm), 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm, performSearch]);

  // Listen for cache clear events
  useEffect(() => {
    const handleCacheCleared = () => {
      console.log('🔄 Cache cleared - refreshing dashboard...');
      // Reset local state
      setSearchTerm('');
      setSearchResults([]);
      setShowSearchResults(false);
      setError('');
      
      // Force component refresh
      setTimeout(() => {
        window.location.reload();
      }, 500);
    };
    
    dataEmitter.on('cacheCleared', handleCacheCleared);
    
    return () => {
      dataEmitter.off('cacheCleared', handleCacheCleared);
    };
  }, [dataEmitter]);

  // Navigation items configuration
  const navigationItems = useMemo(() => {
    const items = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: <Home className="w-5 h-5" />,
        show: hasPermission('view-dashboard')
      },
      {
        id: 'employees',
        label: 'Employees',
        icon: <UsersIcon className="w-5 h-5" />,
        show: hasPermission('add-employee') || hasPermission('manage-employees')
      },
      {
        id: 'workstations',
        label: 'Workstations',
        icon: <Building2 className="w-5 h-5" />,
        show: hasPermission('view-workstations') || hasPermission('manage-workstations')
      },
      {
        id: 'floor-map',
        label: 'Floor Map',
        icon: <MapPin className="w-5 h-5" />,
        show: hasPermission('view-floor-maps')
      },
      {
        id: 'reports',
        label: 'Reports',
        icon: <ChartIcon className="w-5 h-5" />,
        show: hasPermission('view-reports')
      },
      {
        id: 'move-planning',
        label: 'Move Planning',
        icon: <Activity className="w-5 h-5" />,
        show: hasPermission('manage-moves')
      },
      {
        id: 'user-management',
        label: 'User Management',
        icon: <Shield className="w-5 h-5" />,
        show: hasPermission('system-settings')
      },
      {
        id: 'jira-config',
        label: 'Jira Tickets',
        icon: <FileText className="w-5 h-5" />,
        show: hasPermission('system-settings')
      },
      {
        id: 'audit-log',
        label: 'Audit Log',
        icon: <FileText className="w-5 h-5" />,
        show: hasPermission('system-settings')
      },
      {
        id: 'settings',
        label: 'Buildings & Org Structure',
        icon: <Building2 className="w-5 h-5" />,
        show: hasPermission('system-settings')
      }
    ];

    return items.filter(item => item.show);
  }, [hasPermission, user?.role]);

  // Dashboard statistics
  const dashboardStats = useMemo(() => ({
    totalEmployees: employees.length,
    totalWorkstations: getTotalSeats(),
    occupiedSeats: getOccupiedSeats(),
    utilizationRate: getUtilizationRate()
  }), [employees.length, getTotalSeats, getOccupiedSeats, getUtilizationRate]);

  // Handle navigation
  const handleNavigation = useCallback((tabId: string) => {
    actions.setActiveTab(tabId);
    setShowSearchResults(false);
    setSearchTerm(''); // Clear search when navigating
  }, [actions]);

  // Handle errors in async operations
  const handleAsyncError = useCallback((error: any, operation: string) => {
    console.error(`${operation} failed:`, error);
    setError(error?.message || `${operation} failed`);
    
    // Clear error after 5 seconds
    setTimeout(() => setError(''), 5000);
  }, []);

  // Render main content based on active tab
  const renderMainContent = useCallback(() => {
    try {
      switch (state.activeTab) {
        case 'dashboard':
          return <OccupancyDashboard />;
        case 'employees':
          return <EmployeeManagement />;
        case 'workstations':
          return <Workstations />;
        case 'floor-map':
          return <FloorMap />;
        case 'reports':
          return <Reports />;
        case 'move-planning':
          return <MovePlanning />;
        case 'user-management':
          return <UserManagement />;
        case 'jira-config':
          return <JiraQueue />;
        case 'audit-log':
          return <AuditLog />;
        case 'settings':
          return <BuildingsOrgStructure />;
        default:
          return <OccupancyDashboard />;
      }
    } catch (error) {
      console.error('Error rendering component:', error);
      return (
        <div className="p-8 text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Component Error</h3>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            There was an error loading this section. Please try refreshing the page.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Refresh Page
          </button>
        </div>
      );
    }
  }, [state.activeTab]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-800 transition-all duration-300">
      <div className="flex">
        {/* Sidebar */}
        {isMobile && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-[60] lg:hidden hidden"
          />
        )}

        <aside
          className={`${getSidebarWidth} fixed h-screen bg-white/90 dark:bg-neutral-800/90 shadow-2xl flex flex-col z-[70] backdrop-blur-xl border-r border-gray-200/50 dark:border-neutral-700/50`}
        >
          
          {/* Logo Section */}
          <div className="p-5 border-b border-gray-200/80 dark:border-neutral-700/80 h-[73px] flex items-center justify-between bg-gradient-to-r from-primary-50/80 to-accent-50/80 dark:from-neutral-800/80 dark:to-neutral-700/80 relative z-[71] backdrop-blur-sm">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 via-primary-600 to-accent-600 rounded-xl flex items-center justify-center shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-110 hover:rotate-3 relative overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <Building2 className="w-5 h-5 text-white relative z-10" />
              </div>
              <div className={`transition-all duration-700 ease-in-out ${
                'opacity-100 translate-x-0'
              }`}>
                <h1 className="font-heading text-lg text-gray-900 dark:text-white">DGSpace</h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">Management System</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-neutral-600 bg-gradient-to-b from-transparent to-gray-50/20 dark:to-neutral-800/20 relative z-[71]">
            <ul className="space-y-1.5">
              {navigationItems.map((item, index) => (
                <li 
                  key={item.id} 
                  className="transition-all duration-300"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <button
                    onClick={() => handleNavigation(item.id)}
                    className={`w-full flex items-center px-4 py-3.5 rounded-xl transition-all duration-300 ease-out group relative overflow-hidden ${
                      state.activeTab === item.id
                        ? 'bg-gradient-to-r from-primary-100 to-accent-100 dark:from-primary-900/40 dark:to-accent-900/40 text-primary-700 dark:text-primary-300 shadow-lg shadow-primary-500/10 dark:shadow-primary-500/5 border border-primary-200/50 dark:border-primary-700/50'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-gray-100/80 hover:to-gray-200/80 dark:hover:from-neutral-700/30 dark:hover:to-neutral-600/30 hover:shadow-md hover:shadow-gray-500/5 dark:hover:shadow-black/10 hover:scale-[1.02] hover:translate-x-1'
                    }`}
                  >
                    {/* Background glow effect for active item */}
                    {state.activeTab === item.id && (
                      <div className="absolute inset-0 bg-gradient-to-r from-primary-500/10 to-accent-500/10 rounded-xl animate-pulse"></div>
                    )}
                    
                    {/* Icon - Always visible */}
                    <div className={`relative z-10 flex-shrink-0 ${state.activeTab === item.id ? 'scale-110' : ''} transition-all duration-300 group-hover:scale-110`}>
                      {item.icon}
                    </div>
                    
                    {/* Label with smooth transition */}
                    <div className={`relative z-10 overflow-hidden transition-all duration-700 ease-in-out ${
                      'opacity-100 translate-x-0 ml-3'
                    }`}>
                      <span className="font-text whitespace-nowrap group-hover:translate-x-1 transition-transform duration-300">
                        {item.label}
                      </span>
                    </div>
                    
                    {/* Hover effect line */}
                    <div className="absolute left-0 top-0 w-1 h-full bg-gradient-to-b from-primary-500 to-accent-500 transform scale-y-0 group-hover:scale-y-100 transition-transform duration-500 origin-top rounded-r-full"></div>
                  </button>
                </li>
              ))}
              
              {/* Cache Management Section */}
              {hasPermission('system-settings') && (
                <li className="pt-4 mt-4 border-t border-gray-200 dark:border-neutral-700">
                  <button
                    onClick={async () => {
                      if (confirm('Are you sure you want to clear all cached data? This will reset the application to its initial state.')) {
                        try {
                          await clearCache();
                          setTimeout(() => {
                            window.location.reload();
                          }, 1000);
                        } catch (error) {
                          handleAsyncError(error, 'Clear cache');
                        }
                      }
                    }}
                    className="w-full flex items-center px-3 py-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-all duration-300 group"
                  >
                    <Database className="w-4 h-4 mr-3 group-hover:scale-110 transition-transform" />
                    <span className="text-sm font-text">Clear Cache</span>
                  </button>
                  <button
                    onClick={async () => {
                      if (confirm('Are you sure you want to clear all data? This will reset the application.')) {
                        clearCache();
                        window.location.reload();
                      }
                    }}
                    className="w-full flex items-center px-3 py-2 mt-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition-all duration-300 group"
                  >
                    <Database className="w-4 h-4 mr-3 group-hover:scale-110 transition-transform" />
                    <span className="text-sm font-text">Clear All Data</span>
                  </button>
                </li>
              )}
            </ul>
          </nav>

          {/* User Profile Section */}
          <div className="p-4 border-t border-gray-200 dark:border-neutral-700 bg-gradient-to-r from-gray-50 to-gray-100 dark:from-neutral-800 dark:to-neutral-700 relative z-[71]">
            <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900 dark:to-accent-900 rounded-full flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-300 hover:scale-110 group relative">
                  <UserIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                </div>
                
                {/* User info with smooth transition */}
                <div className={`transition-all duration-700 ease-in-out overflow-hidden ${
                  'opacity-100 translate-x-0 max-w-xs'
                }`}>
                  <p className="text-sm font-employee text-gray-900 dark:text-white whitespace-nowrap">
                    {user?.name} {user?.surname}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 capitalize whitespace-nowrap">
                    {user?.role?.replace('-', ' ')}
                  </p>
                </div>
            </div>
            
            <button
              onClick={logout}
              className="p-2 rounded-lg hover:bg-white/50 dark:hover:bg-neutral-600/50 transition-all duration-300 text-gray-600 dark:text-gray-400 hover:scale-110 hover:text-red-500 dark:hover:text-red-400 group relative backdrop-blur-sm"
              title="Logout"
            >
              <LogOut className="w-4 h-4 transition-all duration-300 group-hover:rotate-12" />
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className={`flex-1 ${getMainContentMargin}`}>
          {/* Header */}
          <header className="sticky top-0 z-40 bg-white/90 dark:bg-neutral-800/90 shadow-lg shadow-gray-200/50 dark:shadow-black/20 border-b border-gray-200/50 dark:border-neutral-700/50 px-8 py-4 h-[73px] flex items-center backdrop-blur-xl">
            <div className="flex items-center justify-between w-full">
              {/* Left Section: Mobile Menu */}
              <div className="flex items-center"></div>

              {/* Center Section: Search Bar */}
              <div className="flex-1 flex justify-center px-6">
                <div className="relative w-full max-w-lg">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-5 h-5 transition-colors duration-300" />
                  <input
                    type="text"
                    placeholder="Search employees, workstations..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onFocus={() => setShowSearchResults(true)}
                    onBlur={() => {
                      setTimeout(() => setShowSearchResults(false), 200);
                    }}
                    className="w-full pl-12 pr-5 py-3 border border-gray-300/60 dark:border-neutral-600/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-400 bg-white/95 dark:bg-neutral-700/95 text-gray-900 dark:text-white transition-all duration-300 focus:shadow-xl focus:shadow-primary-500/10 dark:focus:shadow-primary-500/5 focus:scale-[1.01] backdrop-blur-md placeholder:text-gray-400 dark:placeholder:text-gray-500"
                  />
                  
                  {/* Search Results */}
                  {showSearchResults && searchResults.length > 0 && (
                    <div
                      className="absolute top-full left-0 right-0 bg-white/95 dark:bg-neutral-800/95 border border-gray-200/80 dark:border-neutral-700/80 rounded-xl shadow-2xl shadow-gray-300/50 dark:shadow-black/40 mt-3 max-h-96 overflow-y-auto z-[90] animate-slideDownSmooth backdrop-blur-xl"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {searchResults.map((result) => (
                        <div
                          key={`${result.type}-${result.id}`}
                          className="px-4 py-3 hover:bg-gradient-to-r hover:from-primary-50 hover:to-accent-50 dark:hover:from-neutral-700 dark:hover:to-neutral-600 cursor-pointer border-b border-gray-100 dark:border-neutral-700 last:border-b-0 transition-all duration-300 hover:scale-[1.01] hover:translate-x-1"
                          onClick={() => {
                            if (result.type === 'employee') {
                              handleNavigation('employees');
                            } else if (result.type === 'workstation') {
                              handleNavigation('workstations');
                            }
                            setShowSearchResults(false);
                          }}
                        >
                          <div className="flex items-center space-x-3">
                            {result.type === 'employee' ? (
                              <UserIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                            ) : (
                              <Building2 className="w-4 h-4 text-secondary-600 dark:text-secondary-400" />
                            )}
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">{result.title}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">{result.subtitle}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Section: Public Search & Theme Toggle */}
              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={() => navigate('/')}
                  className="flex items-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 dark:from-neutral-700 dark:to-neutral-600 dark:hover:from-neutral-600 dark:hover:to-neutral-500 transition-all duration-300 hover:scale-105 hover:shadow-lg group shadow-md"
                  title="Go to Public Search"
                >
                  <Globe className="w-4 h-4 text-slate-600 dark:text-slate-300 transition-all duration-300 group-hover:text-slate-900 dark:group-hover:text-slate-100 mr-2" />
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-slate-100">Public Search</span>
                </button>
                <button
                  onClick={toggleTheme}
                  className="p-3 rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 dark:from-neutral-700 dark:to-neutral-600 dark:hover:from-neutral-600 dark:hover:to-neutral-500 transition-all duration-300 hover:scale-110 hover:rotate-180 group shadow-md hover:shadow-lg"
                  title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                >
                  {theme === 'light' ? (
                    <Moon className="w-5 h-5 text-gray-600 dark:text-gray-300 transition-all duration-300 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                  ) : (
                    <Sun className="w-5 h-5 text-gray-600 dark:text-gray-300 transition-all duration-300 group-hover:text-yellow-500 dark:group-hover:text-yellow-400" />
                  )}
                </button>
              </div>
            </div>
          </header>
          
          {/* Main Content with Error Boundary */}
          <div className="p-8">
            <ErrorBoundary>
              {renderMainContent()}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* Click outside to close search results */}
      {showSearchResults && (
        <div 
          className="fixed inset-0 z-[85]" 
          onClick={() => setShowSearchResults(false)}
        />
      )}

      {/* Error Display */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 max-w-md z-[100] shadow-lg">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
            <span className="text-red-800 dark:text-red-300 font-medium">Error</span>
            <button
              onClick={() => setError('')}
              className="ml-auto text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-red-700 dark:text-red-200 text-sm mt-2">{error}</p>
        </div>
      )}

    </div>
  );
};

export default Dashboard;