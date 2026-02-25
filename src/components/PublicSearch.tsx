import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, LogIn, MapPin, Users, Building, ChevronLeft, ChevronRight, Loader2, Sparkles, Filter, Mail, Phone, Briefcase, CheckCircle, UserCheck, UserX, Navigation } from 'lucide-react';
import { supabase } from '../lib/database';
import EmployeeDetailsPanel from './EmployeeDetailsPanel';

interface SearchResult {
  id: string;
  employee_id: string | null;
  employee_code: string | null;
  employee_name: string | null;
  employee_surname: string | null;
  employee_email: string | null;
  employee_phone: string | null;
  employee_position: string | null;
  employee_department: string | null;
  employee_directorate: string | null;
  employee_company: string | null;
  employee_team: string | null;
  employee_unit: string | null;
  employee_office_location: string | null;
  employee_start_date: string | null;
  employee_status: string | null;
  workstation_id: string | null;
  workstation_code: string | null;
  workstation_type: string | null;
  building: string | null;
  floor: string | null;
  zone: string | null;
  room_number: string | null;
  room_type: string | null;
  workstation_status: string | null;
}

type FilterType = 'all' | 'employees' | 'workstations' | 'buildings';
type StatusFilter = 'all' | 'active' | 'inactive';
type AssignmentFilter = 'all' | 'assigned' | 'unassigned';

export default function PublicSearch() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const itemsPerPage = 25;

  const trackEvent = useCallback((eventName: string, metadata?: any) => {
    try {
      console.log('Analytics Event:', eventName, metadata);
    } catch (err) {
      console.error('Analytics error:', err);
    }
  }, []);

  const handleSearch = useCallback(async (
    query: string,
    filter: FilterType,
    status: StatusFilter,
    assignment: AssignmentFilter,
    department: string,
    building: string
  ) => {
    // Don't search if query is too short
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    setLoading(true);
    setHasSearched(true);
    setError('');

    try {
      trackEvent('search_performed', {
        queryLength: query.length,
        filter,
        status,
        assignment,
        department,
        building
      });

      const searchTerm = query.toLowerCase().trim();
      const results: SearchResult[] = [];
      const processedIds = new Set<string>();

      // STEP 1: Search employees directly
      if (filter === 'employees' || filter === 'all') {
        let employeesQuery = supabase
          .from('employees')
          .select(`
            id,
            employee_code,
            name,
            surname,
            email,
            phone_number,
            position,
            department,
            directorate,
            company_name,
            team_name,
            unit_name,
            office_location,
            start_date,
            status,
            workstation_number
          `);

        // Apply status filter
        if (status !== 'all') {
          employeesQuery = employeesQuery.eq('status', status);
        } else {
          employeesQuery = employeesQuery.eq('status', 'active');
        }

        // Apply department filter
        if (department !== 'all') {
          employeesQuery = employeesQuery.eq('department', department);
        }

        // Apply search term
        if (searchTerm) {
          employeesQuery = employeesQuery.or(
            `name.ilike.%${searchTerm}%,surname.ilike.%${searchTerm}%,employee_code.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%,department.ilike.%${searchTerm}%,position.ilike.%${searchTerm}%`
          );
        }

        const { data: employees, error: empError } = await employeesQuery.limit(200);

        if (empError) throw empError;

        if (employees && employees.length > 0) {
          const employeeIds = employees.map(e => e.id).filter(Boolean);
          const employeeCodes = employees.map(e => e.employee_code).filter(Boolean);
          let workstationMap = new Map();

          if (employeeCodes.length > 0) {
            // Query workstations by employee_code (primary method)
            const { data: workstations, error: wsQueryError } = await supabase
              .from('workstations')
              .select('id, code, building, floor, zone, status, type, room_number, room_type, employee_code')
              .in('employee_code', employeeCodes);

            if (wsQueryError) {
              console.error('Error querying workstations:', wsQueryError);
              throw wsQueryError;
            }

            if (workstations) {
              workstations.forEach(ws => {
                if (ws.employee_code) {
                  workstationMap.set(ws.employee_code, ws);
                }
              });
            }
          }

          employees.forEach(emp => {
            // Get workstation by employee_code match
            const ws = workstationMap.get(emp.employee_code);
            const hasAssignment = !!ws && ws.employee_code === emp.employee_code;

            // Apply assignment filter
            if (assignment === 'assigned' && !hasAssignment) return;
            if (assignment === 'unassigned' && hasAssignment) return;

            // Apply building filter
            if (building !== 'all' && (!ws || ws.building !== building)) return;

            processedIds.add(emp.id);

            results.push({
              id: emp.id,
              employee_id: emp.id,
              employee_code: emp.employee_code,
              employee_name: emp.name,
              employee_surname: emp.surname,
              employee_email: emp.email,
              employee_phone: emp.phone_number,
              employee_position: emp.position,
              employee_department: emp.department,
              employee_directorate: emp.directorate,
              employee_company: emp.company_name,
              employee_team: emp.team_name,
              employee_unit: emp.unit_name,
              employee_office_location: emp.office_location,
              employee_start_date: emp.start_date,
              employee_status: emp.status,
              workstation_id: ws?.id || null,
              workstation_code: ws?.code || emp.workstation_number || null,
              workstation_type: ws?.type || null,
              building: ws?.building || null,
              floor: ws?.floor || null,
              zone: ws?.zone || null,
              room_number: ws?.room_number || null,
              room_type: ws?.room_type || null,
              workstation_status: ws?.status || null,
            });
          });
        }
      }

      // STEP 2: Search workstations directly
      if (filter === 'workstations' || filter === 'buildings' || filter === 'all') {
        let workstationsQuery = supabase
          .from('workstations')
          .select('id, code, building, floor, zone, status, type, room_number, room_type, employee_code');

        // Apply building filter
        if (building !== 'all') {
          workstationsQuery = workstationsQuery.eq('building', building);
        }

        // Apply search term
        if (searchTerm) {
          if (filter === 'buildings') {
            workstationsQuery = workstationsQuery.or(`building.ilike.%${searchTerm}%,floor.ilike.%${searchTerm}%,zone.ilike.%${searchTerm}%`);
          } else if (filter === 'workstations') {
            workstationsQuery = workstationsQuery.or(`code.ilike.%${searchTerm}%,room_number.ilike.%${searchTerm}%`);
          } else {
            workstationsQuery = workstationsQuery.or(`code.ilike.%${searchTerm}%,building.ilike.%${searchTerm}%,floor.ilike.%${searchTerm}%,zone.ilike.%${searchTerm}%,room_number.ilike.%${searchTerm}%`);
          }
        }

        const { data: workstations, error: wsError } = await workstationsQuery.limit(200);

        if (wsError) throw wsError;

        if (workstations && workstations.length > 0) {
          const employeeCodes = workstations
            .map(ws => ws.employee_code)
            .filter((code): code is string => code != null && code.trim() !== '');

          let employeeMap = new Map();

          if (employeeCodes.length > 0) {
            const { data: employees } = await supabase
              .from('employees')
              .select(`
                id,
                employee_code,
                name,
                surname,
                email,
                phone_number,
                position,
                department,
                directorate,
                company_name,
                team_name,
                unit_name,
                office_location,
                start_date,
                status
              `)
              .in('employee_code', employeeCodes)
              .eq('status', 'active');

            if (employees) {
              employees.forEach(emp => {
                employeeMap.set(emp.employee_code, emp);
              });
            }
          }

          workstations.forEach(ws => {
            const emp = ws.employee_code ? employeeMap.get(ws.employee_code) : null;

            // Skip if already processed via employee search
            if (emp && processedIds.has(emp.id)) return;

            // Apply assignment filter
            if (assignment === 'assigned' && !emp) return;
            if (assignment === 'unassigned' && emp) return;

            // Apply department filter
            if (department !== 'all' && (!emp || emp.department !== department)) return;

            // Apply status filter
            if (status !== 'all' && (!emp || emp.status !== status)) return;

            results.push({
              id: ws.id,
              employee_id: emp?.id || null,
              employee_code: emp?.employee_code || null,
              employee_name: emp?.name || null,
              employee_surname: emp?.surname || null,
              employee_email: emp?.email || null,
              employee_phone: emp?.phone_number || null,
              employee_position: emp?.position || null,
              employee_department: emp?.department || null,
              employee_directorate: emp?.directorate || null,
              employee_company: emp?.company_name || null,
              employee_team: emp?.team_name || null,
              employee_unit: emp?.unit_name || null,
              employee_office_location: emp?.office_location || null,
              employee_start_date: emp?.start_date || null,
              employee_status: emp?.status || null,
              workstation_id: ws.id,
              workstation_code: ws.code,
              workstation_type: ws.type,
              building: ws.building,
              floor: ws.floor,
              zone: ws.zone,
              room_number: ws.room_number,
              room_type: ws.room_type,
              workstation_status: ws.status,
            });
          });
        }
      }

      setResults(results);
      setCurrentPage(1);
    } catch (error: any) {
      console.error('Search error:', error);
      console.error('Error details:', error.message, error.details, error.hint);
      setError(error.message || 'Search temporarily unavailable. Please try again.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [trackEvent]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    // Only trigger search if we have a submitted query
    if (submittedQuery) {
      handleSearch(submittedQuery, activeFilter, statusFilter, assignmentFilter, departmentFilter, buildingFilter);
    }
  }, [submittedQuery, activeFilter, statusFilter, assignmentFilter, departmentFilter, buildingFilter, handleSearch]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (searchQuery.trim().length >= 2) {
        setSubmittedQuery(searchQuery);
      }
    } else if (e.key === 'Escape') {
      setSelectedEmployee(null);
    }
  }, [searchQuery]);

  const handleSearchClick = useCallback(() => {
    if (searchQuery.trim().length >= 2) {
      setSubmittedQuery(searchQuery);
    }
  }, [searchQuery]);

  const handleRowClick = useCallback((result: SearchResult, event: React.MouseEvent) => {
    // Don't open details if clicking on the View on Map button
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    if (result.employee_id && result.employee_name) {
      setSelectedEmployee(result.employee_id);
      trackEvent('result_clicked', { type: 'employee' });
    }
  }, [trackEvent]);

  const handleViewOnMap = useCallback((result: SearchResult, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!result.workstation_id || !result.building || !result.floor) {
      return;
    }
    // Navigate to floor map viewer with target workstation
    const params = new URLSearchParams({
      building: result.building,
      floor: result.floor,
      workstation: result.workstation_id,
      viewer: '1'
    });
    if (result.employee_id) {
      params.set('employee', result.employee_id);
    }
    navigate(`/map?${params.toString()}`);
    trackEvent('view_on_map', { workstation: result.workstation_code, building: result.building, floor: result.floor });
  }, [navigate, trackEvent]);

  // Get unique values for filters
  const { uniqueDepartments, uniqueBuildings } = useMemo(() => {
    const departments = new Set<string>();
    const buildings = new Set<string>();

    results.forEach(r => {
      if (r.employee_department) departments.add(r.employee_department);
      if (r.building) buildings.add(r.building);
    });

    return {
      uniqueDepartments: Array.from(departments).sort(),
      uniqueBuildings: Array.from(buildings).sort()
    };
  }, [results]);

  // Watch for query changes - if cleared, reset results
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSubmittedQuery('');
      setResults([]);
      setHasSearched(false);
    }
  }, [searchQuery]);

  // Paginate results
  const paginatedResults = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return results.slice(startIndex, endIndex);
  }, [results, currentPage]);

  const totalPages = Math.ceil(results.length / itemsPerPage);

  const getStatusColor = (status: string | null) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'inactive':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
      case 'occupied':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'vacant':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'reserved':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const filters = [
    { id: 'all' as FilterType, label: 'All', icon: <Search className="w-4 h-4" /> },
    { id: 'employees' as FilterType, label: 'Employees', icon: <Users className="w-4 h-4" /> },
    { id: 'workstations' as FilterType, label: 'Workstations', icon: <MapPin className="w-4 h-4" /> },
    { id: 'buildings' as FilterType, label: 'Buildings', icon: <Building className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-primary-50 to-accent-100 dark:from-dark dark:to-neutral-900 transition-colors duration-300">
      {/* Animated Background */}
      <div className="animated-gradient-bg" />
      <div className="gradient-orbs">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 bg-white/80 dark:bg-neutral-800/80 backdrop-blur-xl shadow-lg border-b border-neutral-200/50 dark:border-neutral-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-white dark:bg-neutral-700 p-1 shadow-lg">
                <img src="/logo.png" alt="Logo" className="w-full h-full object-contain rounded-lg" />
              </div>
              <span className="text-xl font-semibold bg-gradient-to-r from-primary-600 to-accent-600 bg-clip-text text-transparent">
                DG Space
              </span>
            </div>
            <button
              onClick={() => navigate('/login')}
              className="group relative inline-flex items-center px-6 py-2.5 bg-gradient-to-r from-primary-600 to-accent-600 text-white rounded-xl hover:from-primary-700 hover:to-accent-700 focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105"
            >
              <LogIn className="w-4 h-4 mr-2 group-hover:rotate-12 transition-transform duration-300" />
              <span className="font-medium">Login</span>
            </button>
          </div>
        </div>
        <div className="h-1 bg-gradient-to-r from-primary-500 via-accent-500 to-primary-500 animated-gradient-line" />
      </nav>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Hero Section */}
        <div className="text-center mb-12 hero-fade-in">
          <div className="relative inline-block mb-6">
            <Sparkles className="absolute -top-2 -left-2 w-6 h-6 text-primary-500 animate-pulse" />
            <Sparkles className="absolute -bottom-2 -right-2 w-6 h-6 text-accent-500 animate-pulse delay-300" />
            <h1 className="text-5xl md:text-7xl font-bold mb-4">
              <span className="bg-gradient-to-r from-primary-600 via-accent-600 to-primary-600 bg-clip-text text-transparent animate-gradient">
                Find Your Workspace
              </span>
            </h1>
          </div>
          <p className="text-xl md:text-2xl text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto font-light">
            Search for employees, workstations, rooms, or locations across all buildings
          </p>
        </div>

        {/* KPI Cards Hidden - Not shown on public search */}

        {/* Search Bar */}
        <div className="max-w-3xl mx-auto mb-6">
          <div className="relative search-container">
            <div className="absolute -inset-1 bg-gradient-to-r from-primary-500 to-accent-500 rounded-2xl blur-lg opacity-30 transition duration-300" />
            <div className="relative">
              <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 text-neutral-400 w-6 h-6 transition-all duration-300 search-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="Search by name, code, department, workstation, building..."
                className="w-full pl-16 pr-14 py-5 text-lg border-2 border-transparent rounded-2xl focus:outline-none focus:border-primary-500 transition-all duration-300 shadow-xl hover:shadow-2xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-light search-input backdrop-blur-xl"
              />
              {loading && <Loader2 className="absolute right-5 top-1/2 transform -translate-y-1/2 text-primary-600 w-6 h-6 animate-spin" />}
              {!loading && searchQuery && searchQuery.length >= 2 && !hasSearched && (
                <button
                  onClick={handleSearchClick}
                  className="absolute right-5 top-1/2 transform -translate-y-1/2 px-3 py-1 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition-colors font-medium"
                >
                  Search
                </button>
              )}
              {!loading && searchQuery && searchQuery.length < 2 && (
                <div className="absolute right-5 top-1/2 transform -translate-y-1/2 text-xs text-neutral-400">Min 2 chars</div>
              )}
            </div>
          </div>

        </div>

        {/* Pinned Filters Bar */}
        <div className="sticky top-16 z-20 bg-white/90 dark:bg-neutral-800/90 backdrop-blur-xl border-y border-neutral-200/50 dark:border-neutral-700/50 py-4 mb-6 shadow-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Filter Chips */}
            <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
            {filters.map((filter, index) => (
              <button
                key={filter.id}
                onClick={() => setActiveFilter(filter.id)}
                className={`filter-chip flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 shadow-md hover:shadow-lg ${
                  activeFilter === filter.id
                    ? 'bg-gradient-to-r from-primary-600 to-accent-600 text-white scale-105 shadow-xl'
                    : 'bg-white/90 dark:bg-neutral-800/90 text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 border border-neutral-200/50 dark:border-neutral-600/50 hover:scale-105 backdrop-blur-xl'
                }`}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {filter.icon}
                <span>{filter.label}</span>
              </button>
            ))}
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`filter-chip flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 shadow-md hover:shadow-lg ${
                  showFilters
                    ? 'bg-gradient-to-r from-primary-600 to-accent-600 text-white scale-105 shadow-xl'
                    : 'bg-white/90 dark:bg-neutral-800/90 text-neutral-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-800 border border-neutral-200/50 dark:border-neutral-600/50 hover:scale-105 backdrop-blur-xl'
                }`}
                style={{ animationDelay: '400ms' }}
              >
                <Filter className="w-4 h-4" />
                <span>More Filters</span>
              </button>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="mt-4 bg-white/90 dark:bg-neutral-800/90 backdrop-blur-xl rounded-xl p-4 shadow-lg border border-neutral-200/50 dark:border-neutral-700/50 slide-up">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl focus:outline-none focus:border-primary-500 transition-all bg-white dark:bg-neutral-700 text-neutral-900 dark:text-light"
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Assignment</label>
                  <select
                    value={assignmentFilter}
                    onChange={(e) => setAssignmentFilter(e.target.value as AssignmentFilter)}
                    className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl focus:outline-none focus:border-primary-500 transition-all bg-white dark:bg-neutral-700 text-neutral-900 dark:text-light"
                  >
                    <option value="all">All</option>
                    <option value="assigned">Assigned</option>
                    <option value="unassigned">Unassigned</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Department</label>
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl focus:outline-none focus:border-primary-500 transition-all bg-white dark:bg-neutral-700 text-neutral-900 dark:text-light"
                  >
                    <option value="all">All Departments</option>
                    {uniqueDepartments.map(dept => <option key={dept} value={dept}>{dept}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Building</label>
                  <select
                    value={buildingFilter}
                    onChange={(e) => setBuildingFilter(e.target.value)}
                    className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl focus:outline-none focus:border-primary-500 transition-all bg-white dark:bg-neutral-700 text-neutral-900 dark:text-light"
                  >
                    <option value="all">All Buildings</option>
                    {uniqueBuildings.map(bldg => <option key={bldg} value={bldg}>{bldg}</option>)}
                  </select>
                </div>
              </div>
                <div className="mt-4 flex items-center justify-between text-sm text-neutral-600 dark:text-neutral-400">
                  <span className="font-medium">{results.length} result{results.length !== 1 ? 's' : ''} found</span>
                  <button
                    onClick={() => {
                      setStatusFilter('all');
                      setAssignmentFilter('all');
                      setDepartmentFilter('all');
                      setBuildingFilter('all');
                    }}
                    className="text-primary-600 hover:text-primary-700 font-medium transition-colors"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Results Section - Only shown after search */}
        {hasSearched && (
          <div className="max-w-7xl mx-auto">
            {error && (
              <div className="mb-6 p-4 bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border border-red-200 dark:border-red-800 rounded-xl shadow-lg slide-up backdrop-blur-xl">
                <p className="text-red-800 dark:text-red-300 text-center font-medium">Search temporarily unavailable. Please try again.</p>
              </div>
            )}

            {loading && (
              <div className="text-center py-16 slide-up">
                <div className="relative inline-block">
                  <Loader2 className="w-16 h-16 text-primary-600 animate-spin mb-4" />
                  <div className="absolute inset-0 w-16 h-16 bg-primary-500/20 rounded-full animate-ping" />
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 text-lg font-medium">Searching live data...</p>
              </div>
            )}

            {!loading && results.length === 0 && (
              <div className="text-center py-12 bg-white/80 dark:bg-neutral-800/80 backdrop-blur-xl rounded-2xl shadow-lg border border-neutral-200/50 dark:border-neutral-700/50 slide-up">
                <Search className="w-16 h-16 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" />
                <p className="text-xl text-neutral-600 dark:text-neutral-400 font-semibold mb-2">No matches found</p>
                <p className="text-neutral-500 dark:text-neutral-500 text-sm">Try a different name, code, or filter</p>
              </div>
            )}

            {!loading && paginatedResults.length > 0 && (
          <>
            {/* Results Table - Desktop */}
            <div className="hidden lg:block bg-white/80 dark:bg-neutral-800/80 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden mb-6 border border-neutral-200/50 dark:border-neutral-700/50 results-fade-in">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gradient-to-r from-neutral-50 to-neutral-100 dark:from-neutral-700/50 dark:to-neutral-700/30 border-b-2 border-gradient">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Employee</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Code</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Position & Department</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Contact</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Assignment</th>
                      <th className="px-6 py-4 text-left text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-center text-xs font-bold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/50 dark:divide-neutral-700/50">
                    {paginatedResults.map((result, index) => (
                      <tr
                        key={result.id}
                        onClick={(e) => handleRowClick(result, e)}
                        className={`table-row-fade transition-all duration-300 ${
                          result.employee_id ? 'cursor-pointer hover:bg-gradient-to-r hover:from-primary-50 hover:to-accent-50 dark:hover:from-primary-900/10 dark:hover:to-accent-900/10' : 'hover:bg-neutral-50/50 dark:hover:bg-neutral-700/30'
                        }`}
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <td className="px-6 py-5">
                          <div className="flex items-center">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/30 dark:to-accent-900/30 flex items-center justify-center mr-3 shadow-sm">
                              <Users className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-neutral-900 dark:text-light">
                                {result.employee_name} {result.employee_surname}
                              </div>
                              {result.employee_company && <div className="text-xs text-neutral-500 dark:text-neutral-400">{result.employee_company}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap">
                          <div className="text-sm font-medium text-neutral-900 dark:text-light">{result.employee_code || '-'}</div>
                        </td>
                        <td className="px-6 py-5">
                          <div className="text-sm font-medium text-neutral-900 dark:text-light">{result.employee_position || '-'}</div>
                          <div className="text-sm text-neutral-500 dark:text-neutral-400">{result.employee_department || '-'}</div>
                          {result.employee_directorate && <div className="text-xs text-neutral-400 dark:text-neutral-500">{result.employee_directorate}</div>}
                        </td>
                        <td className="px-6 py-5">
                          {result.employee_email && (
                            <div className="flex items-center text-sm text-neutral-600 dark:text-neutral-400 mb-1">
                              <Mail className="w-3 h-3 mr-1" />
                              {result.employee_email}
                            </div>
                          )}
                          {result.employee_phone && (
                            <div className="flex items-center text-sm text-neutral-600 dark:text-neutral-400">
                              <Phone className="w-3 h-3 mr-1" />
                              {result.employee_phone}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-5">
                          {result.workstation_code ? (
                            <div>
                              <div className="flex items-center text-sm font-semibold text-neutral-900 dark:text-light mb-1">
                                <MapPin className="w-3 h-3 mr-1 text-primary-600" />
                                {result.workstation_code}
                              </div>
                              {result.building && (
                                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                                  {result.building} • Floor {result.floor} • Zone {result.zone}
                                </div>
                              )}
                              {result.room_number && <div className="text-xs text-neutral-400 dark:text-neutral-500">Room {result.room_number}</div>}
                              {result.workstation_status && (
                                <div className="mt-1">
                                  <span className={`px-2 py-0.5 inline-flex text-xs font-semibold rounded ${
                                    result.workstation_status === 'occupied'
                                      ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                                      : result.workstation_status === 'vacant'
                                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                                      : result.workstation_status === 'maintenance'
                                      ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                                      : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                                  }`}>
                                    {result.workstation_status}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-neutral-400 dark:text-neutral-500 italic">Not assigned</span>
                          )}
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap">
                          <span className={`px-4 py-1.5 inline-flex text-xs font-bold rounded-full shadow-sm ${getStatusColor(result.employee_status)}`}>
                            {result.employee_status || 'N/A'}
                          </span>
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap text-center">
                          {result.workstation_id && result.building && result.floor ? (
                            <button
                              onClick={(e) => handleViewOnMap(result, e)}
                              className="inline-flex items-center px-3 py-1.5 bg-primary-600 text-white text-xs font-medium rounded-lg hover:bg-primary-700 transition-colors shadow-sm hover:shadow-md"
                              title="View on floor map"
                            >
                              <Navigation className="w-3 h-3 mr-1" />
                              View on Map
                            </button>
                          ) : (
                            <button
                              disabled
                              className="inline-flex items-center px-3 py-1.5 bg-gray-300 text-gray-500 text-xs font-medium rounded-lg cursor-not-allowed opacity-50"
                              title={result.employee_id ? "No active assignment" : "No map placement"}
                            >
                              <Navigation className="w-3 h-3 mr-1" />
                              View on Map
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Results Cards - Mobile */}
            <div className="lg:hidden bg-white/80 dark:bg-neutral-800/80 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden mb-6 border border-neutral-200/50 dark:border-neutral-700/50 results-fade-in divide-y divide-neutral-200/50 dark:divide-neutral-700/50">
              {paginatedResults.map((result, index) => (
                <div
                  key={result.id}
                  onClick={(e) => handleRowClick(result, e)}
                  className={`p-5 transition-all duration-300 card-fade ${
                    result.employee_id ? 'cursor-pointer hover:bg-gradient-to-r hover:from-primary-50 hover:to-accent-50 dark:hover:from-primary-900/10 dark:hover:to-accent-900/10' : 'hover:bg-neutral-50/50 dark:hover:bg-neutral-700/30'
                  }`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-primary-100 to-accent-100 dark:from-primary-900/30 dark:to-accent-900/30 flex items-center justify-center mr-3 shadow-sm">
                          <Users className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                        </div>
                        <div>
                          <div className="text-base font-bold text-neutral-900 dark:text-light">{result.employee_name} {result.employee_surname}</div>
                          <div className="text-sm text-neutral-500 dark:text-neutral-400">{result.employee_code}</div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 text-xs font-bold rounded-full shadow-sm ${getStatusColor(result.employee_status)}`}>
                        {result.employee_status || 'N/A'}
                      </span>
                    </div>
                    <div className="bg-neutral-50 dark:bg-neutral-700/30 rounded-lg p-3">
                      <div className="flex items-start space-x-2 mb-2">
                        <Briefcase className="w-4 h-4 text-neutral-500 dark:text-neutral-400 mt-0.5" />
                        <div className="flex-1">
                          <div className="text-sm font-semibold text-neutral-900 dark:text-light">{result.employee_position}</div>
                          <div className="text-sm text-neutral-600 dark:text-neutral-400">{result.employee_department}</div>
                        </div>
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-500">{result.employee_company}</div>
                    </div>
                    <div className="space-y-2">
                      {result.employee_email && (
                        <div className="flex items-center text-sm text-neutral-600 dark:text-neutral-400">
                          <Mail className="w-4 h-4 mr-2 text-neutral-400" />
                          {result.employee_email}
                        </div>
                      )}
                      {result.employee_phone && (
                        <div className="flex items-center text-sm text-neutral-600 dark:text-neutral-400">
                          <Phone className="w-4 h-4 mr-2 text-neutral-400" />
                          {result.employee_phone}
                        </div>
                      )}
                    </div>
                    {result.workstation_code ? (
                      <div className="bg-primary-50 dark:bg-primary-900/10 rounded-lg p-3">
                        <div className="flex items-start space-x-2">
                          <MapPin className="w-4 h-4 text-primary-600 dark:text-primary-400 mt-0.5" />
                          <div className="flex-1">
                            <div className="text-sm font-semibold text-neutral-900 dark:text-light">{result.workstation_code}</div>
                            {result.building && (
                              <div className="text-sm text-neutral-600 dark:text-neutral-400">
                                {result.building} • Floor {result.floor} • Zone {result.zone}
                              </div>
                            )}
                            {result.room_number && <div className="text-xs text-neutral-500 dark:text-neutral-500">Room {result.room_number}</div>}
                            {result.workstation_status && (
                              <div className="mt-2">
                                <span className={`px-2 py-1 inline-flex text-xs font-semibold rounded ${
                                  result.workstation_status === 'occupied'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                                    : result.workstation_status === 'vacant'
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                                    : result.workstation_status === 'maintenance'
                                    ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                                    : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                                }`}>
                                  {result.workstation_status}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-neutral-400 dark:text-neutral-500 italic text-center py-2">No workstation assigned</div>
                    )}
                    {/* View on Map Button */}
                    <div className="flex justify-center">
                      {result.workstation_id && result.building && result.floor ? (
                        <button
                          onClick={(e) => handleViewOnMap(result, e)}
                          className="inline-flex items-center px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors shadow-md hover:shadow-lg w-full justify-center"
                        >
                          <Navigation className="w-4 h-4 mr-2" />
                          View on Map
                        </button>
                      ) : (
                        <button
                          disabled
                          className="inline-flex items-center px-4 py-2 bg-gray-300 text-gray-500 text-sm font-medium rounded-lg cursor-not-allowed opacity-50 w-full justify-center"
                          title={result.employee_id ? "No active assignment" : "No map placement"}
                        >
                          <Navigation className="w-4 h-4 mr-2" />
                          View on Map
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between bg-white/80 dark:bg-neutral-800/80 backdrop-blur-xl rounded-2xl shadow-xl border border-neutral-200/50 dark:border-neutral-700/50 px-6 py-5 gap-4">
                <div className="text-sm text-neutral-600 dark:text-neutral-400 font-medium">
                  Showing <span className="font-bold text-primary-600">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-bold text-primary-600">{Math.min(currentPage * itemsPerPage, results.length)}</span> of <span className="font-bold text-primary-600">{results.length}</span> results
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="flex items-center px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-700 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-md hover:shadow-lg hover:scale-105 focus:ring-2 focus:ring-primary-500"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </button>
                  <span className="text-sm text-neutral-600 dark:text-neutral-400 font-semibold px-3">
                    Page <span className="text-primary-600">{currentPage}</span> of <span className="text-primary-600">{totalPages}</span>
                  </span>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="flex items-center px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-700 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-md hover:shadow-lg hover:scale-105 focus:ring-2 focus:ring-primary-500"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </button>
                </div>
              </div>
            )}
            </>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="relative z-10 bg-gradient-to-b from-transparent to-white/50 dark:to-neutral-900/50 backdrop-blur-md border-t border-neutral-200/50 dark:border-neutral-700/50 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-center text-neutral-500 dark:text-neutral-400 text-sm font-medium">
            DG Space - Workplace Management System • Live Data
          </p>
        </div>
      </footer>

      {/* Employee Details Panel */}
      {selectedEmployee && (
        <EmployeeDetailsPanel
          employeeId={selectedEmployee}
          onClose={() => setSelectedEmployee(null)}
        />
      )}

      {/* Styles */}
      <style>{`
        @keyframes gradient-shift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes orb-float {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -30px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
        }
        @keyframes hero-fade-in {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes table-row-fade {
          from { opacity: 0; transform: translateX(-10px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes card-fade {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes filter-chip {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animated-gradient-bg {
          position: fixed;
          inset: 0;
          background: linear-gradient(135deg,
            rgba(99, 102, 241, 0.15) 0%,
            rgba(168, 85, 247, 0.15) 25%,
            rgba(236, 72, 153, 0.15) 50%,
            rgba(239, 68, 68, 0.15) 75%,
            rgba(59, 130, 246, 0.15) 100%);
          background-size: 400% 400%;
          animation: gradient-shift 15s ease infinite;
          pointer-events: none;
          z-index: 0;
        }
        .gradient-orbs {
          position: fixed;
          inset: 0;
          overflow: hidden;
          pointer-events: none;
          z-index: 1;
        }
        .orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          opacity: 0.4;
        }
        .orb-1 {
          width: 500px;
          height: 500px;
          background: radial-gradient(circle, rgba(99, 102, 241, 0.4) 0%, transparent 70%);
          top: -200px;
          left: -200px;
          animation: orb-float 20s ease-in-out infinite;
        }
        .orb-2 {
          width: 600px;
          height: 600px;
          background: radial-gradient(circle, rgba(168, 85, 247, 0.3) 0%, transparent 70%);
          bottom: -250px;
          right: -250px;
          animation: orb-float 25s ease-in-out infinite reverse;
        }
        .orb-3 {
          width: 400px;
          height: 400px;
          background: radial-gradient(circle, rgba(236, 72, 153, 0.3) 0%, transparent 70%);
          top: 40%;
          left: 50%;
          animation: orb-float 30s ease-in-out infinite;
        }
        .animated-gradient-line {
          background-size: 200% auto;
          animation: gradient-shift 3s linear infinite;
        }
        .hero-fade-in {
          animation: hero-fade-in 1s ease-out;
        }
        .hero-title {
          animation: float 6s ease-in-out infinite;
        }
        .animate-gradient {
          background-size: 200% auto;
          animation: gradient-shift 5s ease infinite;
        }
        .search-container:hover .search-icon {
          color: #6366f1;
          transform: translateY(-50%) scale(1.1);
        }
        .search-input:focus ~ .search-icon {
          color: #6366f1;
        }
        .filter-chip {
          animation: filter-chip 0.5s ease-out backwards;
        }
        .slide-up {
          animation: slide-up 0.6s ease-out;
        }
        .results-fade-in {
          animation: slide-up 0.8s ease-out;
        }
        .table-row-fade {
          animation: table-row-fade 0.5s ease-out backwards;
        }
        .card-fade {
          animation: card-fade 0.5s ease-out backwards;
        }
        .border-gradient {
          border-image: linear-gradient(90deg,
            rgba(99, 102, 241, 0.5),
            rgba(168, 85, 247, 0.5)) 1;
        }
        .delay-300 {
          animation-delay: 300ms;
        }
      `}</style>
    </div>
  );
}
