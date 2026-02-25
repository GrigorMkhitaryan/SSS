import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import type { AppUser, AppWorkstation } from '../types';
import { 
  Building2, 
  Users, 
  MapPin, 
  Download, 
  Filter,
  Search,
  Eye,
  EyeOff,
  BarChart3,
  Grid3X3,
  List,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  ChevronDown,
  ChevronRight,
  User as UserIcon,
  Mail,
  Phone,
  Calendar,
  Briefcase,
  X,
  Info,
  Clock,
  Home,
  TrendingUp
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

interface BuildingOccupancy {
  buildingId: string;
  buildingName: string;
  totalWorkstations: number;
  occupiedWorkstations: number;
  vacantWorkstations: number;
  utilizationRate: number;
  floors: FloorOccupancy[];
}

interface FloorOccupancy {
  floorId: string;
  floorName: string;
  buildingId: string;
  totalWorkstations: number;
  occupiedWorkstations: number;
  vacantWorkstations: number;
  utilizationRate: number;
  workstations: AppWorkstation[];
}

interface WorkstationDetail {
  workstation: AppWorkstation;
  employee?: AppUser;
  lastUpdated: string;
  utilizationHistory?: number[];
}

const Reports: React.FC = () => {
  const { hasPermission } = useAuth();
  const { 
    workstations, 
    employees, 
    buildings, 
    getBuildingName,
    dataEmitter,
    getTotalSeats,
    getOccupiedSeats,
    getAvailableSeats,
    getUtilizationRate
  } = useData();

  // State management
  const [viewMode, setViewMode] = useState<'cards' | 'chart' | 'list'>('cards');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);
  const [expandedBuilding, setExpandedBuilding] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<{
    buildingId: string;
    floorId: string;
  } | null>(null);
  const [selectedWorkstation, setSelectedWorkstation] = useState<WorkstationDetail | null>(null);
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [filterStatus, setFilterStatus] = useState<'all' | 'occupied' | 'vacant'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'code' | 'status' | 'employee'>('code');

  // Data change handler
  const handleDataChange = useCallback(() => {
    setLastUpdate(Date.now());
  }, []);

  // Event listener setup
  useEffect(() => {
    const events = ['dataChanged', 'workstationsUpdated', 'employeesUpdated'];
    events.forEach(event => dataEmitter.on(event, handleDataChange));
    return () => events.forEach(event => dataEmitter.off(event, handleDataChange));
  }, [dataEmitter, handleDataChange]);

  // Calculate building occupancy data
  const buildingOccupancyData = useMemo(() => {
    return buildings.map(building => {
      const buildingWorkstations = workstations.filter(ws => ws.building === building.id);
      const floors = [...new Set(buildingWorkstations.map(ws => ws.floor))];
      
      const floorData: FloorOccupancy[] = floors.map(floorId => {
        const floorWorkstations = buildingWorkstations.filter(ws => ws.floor === floorId);
        const occupied = floorWorkstations.filter(ws => ws.status === 'occupied').length;
        const vacant = floorWorkstations.filter(ws => ws.status === 'vacant').length;
        
        return {
          floorId,
          floorName: floorId.toUpperCase(),
          buildingId: building.id,
          totalWorkstations: floorWorkstations.length,
          occupiedWorkstations: occupied,
          vacantWorkstations: vacant,
          utilizationRate: floorWorkstations.length > 0 ? Math.round((occupied / floorWorkstations.length) * 100) : 0,
          workstations: floorWorkstations
        };
      });

      const totalWorkstations = buildingWorkstations.length;
      const occupiedWorkstations = buildingWorkstations.filter(ws => ws.status === 'occupied').length;
      const vacantWorkstations = buildingWorkstations.filter(ws => ws.status === 'vacant').length;

      return {
        buildingId: building.id,
        buildingName: building.name,
        totalWorkstations,
        occupiedWorkstations,
        vacantWorkstations,
        utilizationRate: totalWorkstations > 0 ? Math.round((occupiedWorkstations / totalWorkstations) * 100) : 0,
        floors: floorData
      };
    }).filter(building => building.totalWorkstations > 0);
  }, [workstations, buildings, lastUpdate]);

  // Get detailed workstation data for selected floor
  const floorWorkstationDetails = useMemo(() => {
    if (!selectedFloor) return [];

    const floorWorkstations = workstations.filter(ws => 
      ws.building === selectedFloor.buildingId && ws.floor === selectedFloor.floorId
    );

    let filteredWorkstations = floorWorkstations;

    // Apply status filter
    if (filterStatus !== 'all') {
      filteredWorkstations = filteredWorkstations.filter(ws => ws.status === filterStatus);
    }

    // Apply search filter
    if (searchTerm) {
      filteredWorkstations = filteredWorkstations.filter(ws =>
        ws.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ws.assignedUser?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        ws.zone.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply sorting
    filteredWorkstations.sort((a, b) => {
      switch (sortBy) {
        case 'code':
          return a.code.localeCompare(b.code);
        case 'status':
          return a.status.localeCompare(b.status);
        case 'employee':
          return (a.assignedUser || '').localeCompare(b.assignedUser || '');
        default:
          return 0;
      }
    });

    return filteredWorkstations.map(ws => {
      const employee = ws.employeeCode ? 
        employees.find(emp => emp.employeeCode === ws.employeeCode) : undefined;
      
      return {
        workstation: ws,
        employee,
        lastUpdated: new Date().toISOString(),
        utilizationHistory: [65, 72, 68, 75, 80, 77, 82] // Mock historical data
      };
    });
  }, [selectedFloor, workstations, employees, filterStatus, searchTerm, sortBy, lastUpdate]);

  // Chart data
  const chartData = useMemo(() => {
    return buildingOccupancyData.map(building => ({
      name: building.buildingName,
      occupied: building.occupiedWorkstations,
      vacant: building.vacantWorkstations,
      total: building.totalWorkstations,
      utilizationRate: building.utilizationRate
    }));
  }, [buildingOccupancyData]);

  // Get utilization color
  const getUtilizationColor = useCallback((rate: number) => {
    if (rate >= 90) return { bg: 'bg-red-500', text: 'text-red-600', light: 'bg-red-50 dark:bg-red-900/20' };
    if (rate >= 75) return { bg: 'bg-orange-500', text: 'text-orange-600', light: 'bg-orange-50 dark:bg-orange-900/20' };
    if (rate >= 50) return { bg: 'bg-yellow-500', text: 'text-yellow-600', light: 'bg-yellow-50 dark:bg-yellow-900/20' };
    return { bg: 'bg-green-500', text: 'text-green-600', light: 'bg-green-50 dark:bg-green-900/20' };
  }, []);

  // Handle building card click
  const handleBuildingClick = useCallback((buildingId: string) => {
    setExpandedBuilding(expandedBuilding === buildingId ? null : buildingId);
    setSelectedFloor(null); // Reset floor selection when changing building
  }, [expandedBuilding]);

  // Handle floor click
  const handleFloorClick = useCallback((buildingId: string, floorId: string) => {
    setSelectedFloor({ buildingId, floorId });
  }, []);

  // Handle workstation click
  const handleWorkstationClick = useCallback((workstationDetail: WorkstationDetail) => {
    setSelectedWorkstation(workstationDetail);
  }, []);

  // Export detailed report
  const exportDetailedReport = useCallback(() => {
    const reportData: any[] = [];

    buildingOccupancyData.forEach(building => {
      building.floors.forEach(floor => {
        floor.workstations.forEach(ws => {
          const employee = ws.employeeCode ? 
            employees.find(emp => emp.employeeCode === ws.employeeCode) : undefined;
          
          reportData.push({
            'Building': building.buildingName,
            'Floor': floor.floorName,
            'Zone': ws.zone.toUpperCase(),
            'Workstation Code': ws.code,
            'Room Number': ws.roomNumber || '',
            'Room Type': ws.roomType || '',
            'Status': ws.status === 'occupied' ? 'Occupied' : 'Vacant',
            'Assigned Employee': ws.assignedUser || '',
            'Employee Code': ws.employeeCode || '',
            'Employee Email': employee?.email || '',
            'Employee Position': employee?.position || '',
            'Employee Department': employee?.department || '',
            'Workstation Type': ws.type,
            'X Position': ws.x,
            'Y Position': ws.y
          });
        });
      });
    });

    const worksheet = XLSX.utils.json_to_sheet(reportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Detailed Occupancy Report');
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `detailed_occupancy_report_${new Date().toISOString().split('T')[0]}.xlsx`);
  }, [buildingOccupancyData, employees]);

  // Circular progress component
  const CircularProgress: React.FC<{ percentage: number; size?: number; strokeWidth?: number }> = ({ 
    percentage, 
    size = 120, 
    strokeWidth = 8 
  }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const strokeDasharray = circumference;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;
    const color = getUtilizationColor(percentage);

    return (
      <div className="relative">
        <svg width={size} height={size} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-gray-200 dark:text-neutral-700"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            className={`${color.text} transition-all duration-1000 ease-out`}
            strokeLinecap="round"
            style={{
              animation: animationsEnabled ? 'drawCircle 2s ease-out' : 'none'
            }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`text-2xl font-bold ${color.text}`}>{percentage}%</span>
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-6 ${isFullscreen ? 'fixed inset-0 bg-white dark:bg-neutral-900 z-50 p-6 overflow-y-auto' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Interactive Reports</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">
            Comprehensive workspace analytics with drill-down capabilities
          </p>
        </div>
        
        <div className="flex items-center space-x-3">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-gray-100 dark:bg-neutral-700 rounded-lg p-1">
            <button
              onClick={() => setViewMode('cards')}
              className={`p-2 rounded-md transition-all ${
                viewMode === 'cards' 
                  ? 'bg-white dark:bg-neutral-600 shadow-sm text-primary-600 dark:text-primary-400' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="Card View"
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('chart')}
              className={`p-2 rounded-md transition-all ${
                viewMode === 'chart' 
                  ? 'bg-white dark:bg-neutral-600 shadow-sm text-primary-600 dark:text-primary-400' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="Chart View"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-all ${
                viewMode === 'list' 
                  ? 'bg-white dark:bg-neutral-600 shadow-sm text-primary-600 dark:text-primary-400' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Controls */}
          <button
            onClick={() => setAnimationsEnabled(!animationsEnabled)}
            className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
            title={animationsEnabled ? 'Disable Animations' : 'Enable Animations'}
          >
            {animationsEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={exportDetailedReport}
            className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export Detailed Report</span>
          </button>
        </div>
      </div>

      {/* Workspace Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Workstations Card */}
        <div className="bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 p-6 rounded-lg shadow-sm border border-primary-200 dark:border-primary-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-primary-700 dark:text-primary-300">Total Workstations</p>
              <p className="text-3xl font-heading text-primary-900 dark:text-primary-100">{getTotalSeats()}</p>
              <div className="mt-2 space-y-1">
                <p className="text-sm font-notes text-primary-600 dark:text-primary-400">
                  Occupied: {getOccupiedSeats()}
                </p>
                <p className="text-sm font-notes text-primary-600 dark:text-primary-400">
                  Vacant: {getAvailableSeats()}
                </p>
              </div>
            </div>
            <Building2 className="w-12 h-12 text-primary-600 dark:text-primary-400" />
          </div>
        </div>

        {/* Total Employees Card */}
        <div className="bg-gradient-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/20 dark:to-secondary-800/20 p-6 rounded-lg shadow-sm border border-secondary-200 dark:border-secondary-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-secondary-700 dark:text-secondary-300">Total Employees</p>
              <p className="text-3xl font-heading text-secondary-900 dark:text-secondary-100">{employees.length}</p>
              <div className="mt-2 space-y-1">
                <p className="text-sm font-notes text-secondary-600 dark:text-secondary-400">
                  Assigned: {employees.filter(emp => emp.assignedSeat).length}
                </p>
                <p className="text-sm font-notes text-secondary-600 dark:text-secondary-400">
                  Unassigned: {employees.filter(emp => !emp.assignedSeat).length}
                </p>
              </div>
            </div>
            <Users className="w-12 h-12 text-secondary-600 dark:text-secondary-400" />
          </div>
        </div>

        {/* Active Buildings Card */}
        <div className="bg-gradient-to-br from-accent-50 to-accent-100 dark:from-accent-900/20 dark:to-accent-800/20 p-6 rounded-lg shadow-sm border border-accent-200 dark:border-accent-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-accent-700 dark:text-accent-300">Active Buildings</p>
              <p className="text-3xl font-heading text-accent-900 dark:text-accent-100">{buildings.length}</p>
              <div className="mt-2 space-y-1">
                <p className="text-sm font-notes text-accent-600 dark:text-accent-400">
                  With Workstations: {buildings.filter(b => workstations.some(ws => ws.building === b.id)).length}
                </p>
                <p className="text-sm font-notes text-accent-600 dark:text-accent-400">
                  Total Floors: {[...new Set(workstations.map(ws => `${ws.building}-${ws.floor}`))].length}
                </p>
              </div>
            </div>
            <Home className="w-12 h-12 text-accent-600 dark:text-accent-400" />
          </div>
        </div>

        {/* Utilization Rate Card */}
        <div className={`p-6 rounded-lg shadow-sm border ${
          getUtilizationRate() >= 90 
            ? 'bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border-red-200 dark:border-red-700'
            : getUtilizationRate() >= 75
            ? 'bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 border-yellow-200 dark:border-yellow-700'
            : 'bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-700'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-sm font-text ${
                getUtilizationRate() >= 90 
                  ? 'text-red-700 dark:text-red-300'
                  : getUtilizationRate() >= 75
                  ? 'text-yellow-700 dark:text-yellow-300'
                  : 'text-green-700 dark:text-green-300'
              }`}>
                Utilization Rate
              </p>
              <div className="flex items-center space-x-2">
                <p className={`text-3xl font-heading ${
                  getUtilizationRate() >= 90 
                    ? 'text-red-900 dark:text-red-100'
                    : getUtilizationRate() >= 75
                    ? 'text-yellow-900 dark:text-yellow-100'
                    : 'text-green-900 dark:text-green-100'
                }`}>
                  {getUtilizationRate()}%
                </p>
                <TrendingUp className={`w-6 h-6 ${
                  getUtilizationRate() >= 90 
                    ? 'text-red-600 dark:text-red-400'
                    : getUtilizationRate() >= 75
                    ? 'text-yellow-600 dark:text-yellow-400'
                    : 'text-green-600 dark:text-green-400'
                }`} />
              </div>
              <div className="mt-2">
                <p className={`text-sm font-notes ${
                  getUtilizationRate() >= 90 
                    ? 'text-red-600 dark:text-red-400'
                    : getUtilizationRate() >= 75
                    ? 'text-yellow-600 dark:text-yellow-400'
                    : 'text-green-600 dark:text-green-400'
                }`}>
                  {getOccupiedSeats()} of {getTotalSeats()} workstations
                </p>
              </div>
            </div>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              getUtilizationRate() >= 90 
                ? 'bg-red-100 dark:bg-red-900/30'
                : getUtilizationRate() >= 75
                ? 'bg-yellow-100 dark:bg-yellow-900/30'
                : 'bg-green-100 dark:bg-green-900/30'
            }`}>
              <div className={`w-6 h-6 rounded-full animate-pulse ${
                getUtilizationRate() >= 90 
                  ? 'bg-red-500'
                  : getUtilizationRate() >= 75
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
              }`} />
            </div>
          </div>
        </div>
      </div>

      {/* Building Overview Cards */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {buildingOccupancyData.map((building, index) => {
            const color = getUtilizationColor(building.utilizationRate);
            const isExpanded = expandedBuilding === building.buildingId;
            
            return (
              <div
                key={building.buildingId}
                className={`building-card ${color.light} rounded-xl shadow-lg border border-gray-200 dark:border-neutral-700 overflow-hidden transition-all duration-500 ${
                  animationsEnabled ? 'hover-lift' : ''
                }`}
                style={{
                  animation: animationsEnabled ? `slideIn 0.6s ease-out ${index * 0.1}s both` : 'none'
                }}
              >
                {/* Building Header */}
                <div 
                  className="p-6 cursor-pointer"
                  onClick={() => handleBuildingClick(building.buildingId)}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className={`p-3 ${color.light} rounded-lg`}>
                        <Building2 className={`w-6 h-6 ${color.text}`} />
                      </div>
                      <div>
                        <h3 className="text-lg font-title text-gray-900 dark:text-white">
                          {building.buildingName}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300">
                          {building.totalWorkstations} workstations
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <CircularProgress percentage={building.utilizationRate} size={80} strokeWidth={6} />
                      <ChevronRight 
                        className={`w-5 h-5 text-gray-400 transition-transform duration-300 ${
                          isExpanded ? 'rotate-90' : ''
                        }`} 
                      />
                    </div>
                  </div>

                  {/* Building Stats */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <div className={`text-2xl font-bold ${color.text}`}>
                        {building.occupiedWorkstations}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Occupied</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {building.vacantWorkstations}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Vacant</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">
                        {building.totalWorkstations}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Total</div>
                    </div>
                  </div>
                </div>

                {/* Expanded Floor Details */}
                {isExpanded && (
                  <div 
                    className="border-t border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-800"
                    style={{
                      animation: animationsEnabled ? 'slideDown 0.4s ease-out' : 'none'
                    }}
                  >
                    <div className="p-6">
                      <h4 className="text-md font-title text-gray-900 dark:text-white mb-4 flex items-center">
                        <MapPin className="w-4 h-4 mr-2" />
                        Floor Breakdown
                      </h4>
                      <div className="space-y-3">
                        {building.floors.map((floor) => {
                          const floorColor = getUtilizationColor(floor.utilizationRate);
                          
                          return (
                            <div
                              key={floor.floorId}
                              className="p-4 bg-gray-50 dark:bg-neutral-700 rounded-lg cursor-pointer hover:bg-gray-100 dark:hover:bg-neutral-600 transition-all duration-300 group"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleFloorClick(building.buildingId, floor.floorId);
                              }}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <div className={`w-3 h-3 rounded-full ${floorColor.bg}`}></div>
                                  <div>
                                    <div className="font-medium text-gray-900 dark:text-white">
                                      {floor.floorName}
                                    </div>
                                    <div className="text-sm text-gray-600 dark:text-gray-300">
                                      {floor.totalWorkstations} workstations
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center space-x-4">
                                  <div className="text-right">
                                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                                      {floor.utilizationRate}% utilized
                                    </div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400">
                                      {floor.occupiedWorkstations} occupied, {floor.vacantWorkstations} vacant
                                    </div>
                                  </div>
                                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-primary-600 transition-colors" />
                                </div>
                              </div>
                              
                              {/* Progress Bar */}
                              <div className="mt-3">
                                <div className="w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                                  <div 
                                    className={`h-2 rounded-full ${floorColor.bg} transition-all duration-1000 ease-out`}
                                    style={{ 
                                      width: `${floor.utilizationRate}%`,
                                      animation: animationsEnabled ? 'progressFill 1.5s ease-out' : 'none'
                                    }}
                                  ></div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Chart View */}
      {viewMode === 'chart' && (
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="p-6 border-b border-gray-200 dark:border-neutral-700">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-heading text-gray-900 dark:text-white">Building Occupancy Overview</h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                  Total Workstations: {getTotalSeats()} | Occupied: {getOccupiedSeats()} | Vacant: {getAvailableSeats()}
                </p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => {
                    // Export chart as image functionality
                    const chartElement = document.querySelector('.building-chart-container canvas');
                    if (chartElement) {
                      const link = document.createElement('a');
                      link.download = 'building-occupancy-chart.png';
                      link.href = (chartElement as HTMLCanvasElement).toDataURL();
                      link.click();
                    }
                  }}
                  className="px-3 py-2 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-900/50 transition-colors text-sm font-medium flex items-center space-x-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Chart</span>
                </button>
                <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-red-400"></div>
                    <span>Occupied</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <div className="w-3 h-3 rounded-full bg-gradient-to-r from-primary-500 to-primary-400"></div>
                    <span>Vacant</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="p-6 building-chart-container">
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart 
                  data={chartData} 
                  margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                  barCategoryGap="25%"
                >
                  <defs>
                    <linearGradient id="occupiedGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#DC2626" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#EF4444" stopOpacity={0.7} />
                    </linearGradient>
                    <linearGradient id="vacantGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0891B2" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#00AABE" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid 
                    strokeDasharray="3 3" 
                    stroke="#e5e7eb" 
                    strokeOpacity={0.3}
                    vertical={false}
                  />
                  <XAxis 
                    dataKey="name" 
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    interval={0}
                    tick={{ 
                      fontSize: 12, 
                      fontWeight: 600,
                      fill: '#374151'
                    }}
                  />
                  <YAxis 
                    tick={{ 
                      fontSize: 12, 
                      fill: '#6B7280' 
                    }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      border: '1px solid rgba(0, 170, 190, 0.3)',
                      borderRadius: '12px',
                      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
                      backdropFilter: 'blur(10px)',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}
                    labelStyle={{ 
                      color: '#111827', 
                      fontWeight: '600',
                      marginBottom: '8px'
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} workstations`,
                      name === 'occupied' ? 'Occupied' : 'Vacant'
                    ]}
                    labelFormatter={(label) => `${label} - Detailed Breakdown`}
                  />
                  <Legend 
                    wrapperStyle={{
                      paddingTop: '20px',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}
                    iconType="circle"
                  />
                  <Bar 
                    dataKey="occupied" 
                    fill="url(#occupiedGradient)" 
                    name="Occupied"
                    radius={[4, 4, 0, 0]}
                    animationDuration={1500}
                    animationBegin={200}
                  />
                  <Bar 
                    dataKey="vacant" 
                    fill="url(#vacantGradient)" 
                    name="Vacant"
                    radius={[4, 4, 0, 0]}
                    animationDuration={1500}
                    animationBegin={400}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Floor View Modal */}
      {selectedFloor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-modal-secondary">
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-200 dark:border-neutral-700 bg-gradient-to-r from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-title text-gray-900 dark:text-white">
                    {getBuildingName(selectedFloor.buildingId)} - {selectedFloor.floorId.toUpperCase()}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-300">
                    Detailed workstation breakdown
                  </p>
                </div>
                <button
                  onClick={() => setSelectedFloor(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Floor Stats */}
              <div className="grid grid-cols-4 gap-4 mt-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {floorWorkstationDetails.length}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Total Workstations</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {floorWorkstationDetails.filter(ws => ws.workstation.status === 'occupied').length}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Occupied</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {floorWorkstationDetails.filter(ws => ws.workstation.status === 'vacant').length}
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Vacant</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary-600">
                    {floorWorkstationDetails.length > 0 ? 
                      Math.round((floorWorkstationDetails.filter(ws => ws.workstation.status === 'occupied').length / floorWorkstationDetails.length) * 100) 
                      : 0}%
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">Utilization</div>
                </div>
              </div>
            </div>

            {/* Filters and Search */}
            <div className="p-6 border-b border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-700/50">
              <div className="flex items-center justify-between space-x-4">
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="Search workstations..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    />
                  </div>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as 'all' | 'occupied' | 'vacant')}
                    className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  >
                    <option value="all">All Workstations</option>
                    <option value="occupied">Occupied Only</option>
                    <option value="vacant">Vacant Only</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'code' | 'status' | 'employee')}
                    className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  >
                    <option value="code">Sort by Code</option>
                    <option value="status">Sort by Status</option>
                    <option value="employee">Sort by Employee</option>
                  </select>
                </div>

                <div className="text-sm text-gray-600 dark:text-gray-300">
                  Showing {floorWorkstationDetails.length} workstations
                </div>
              </div>
            </div>

            {/* Workstation Grid */}
            <div className="p-6 max-h-[50vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {floorWorkstationDetails.map((workstationDetail, index) => {
                  const ws = workstationDetail.workstation;
                  const isOccupied = ws.status === 'occupied';
                  
                  return (
                    <div
                      key={ws.id}
                      className={`workstation-card p-4 rounded-lg border-2 cursor-pointer transition-all duration-300 ${
                        isOccupied 
                          ? 'border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 hover:border-red-300 dark:hover:border-red-700' 
                          : 'border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800 hover:border-green-300 dark:hover:border-green-700'
                      } ${animationsEnabled ? 'hover:scale-105 hover:shadow-lg' : ''}`}
                      onClick={() => handleWorkstationClick(workstationDetail)}
                      style={{
                        animation: animationsEnabled ? `fadeIn 0.5s ease-out ${index * 0.05}s both` : 'none'
                      }}
                    >
                      {/* Workstation Header */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2">
                          <div className={`w-3 h-3 rounded-full ${isOccupied ? 'bg-red-500' : 'bg-green-500'}`}></div>
                          <span className="font-employee text-gray-900 dark:text-white text-sm">
                            {ws.code}
                          </span>
                        </div>
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          isOccupied 
                            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                            : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                        }`}>
                          {isOccupied ? 'Occupied' : 'Vacant'}
                        </span>
                      </div>

                      {/* Workstation Details */}
                      <div className="space-y-2">
                        <div className="text-xs text-gray-600 dark:text-gray-400">
                          <strong>Zone:</strong> {ws.zone.toUpperCase()}
                        </div>
                        {ws.roomNumber && (
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            <strong>Room:</strong> {ws.roomNumber}
                          </div>
                        )}
                        {isOccupied && ws.assignedUser && (
                          <div className="text-xs text-gray-700 dark:text-gray-300">
                            <strong>Assigned to:</strong> {ws.assignedUser}
                          </div>
                        )}
                        {!isOccupied && (
                          <div className="text-xs text-green-600 dark:text-green-400">
                            <strong>Available for assignment</strong>
                          </div>
                        )}
                      </div>

                      {/* Click indicator */}
                      <div className="mt-3 pt-3 border-t border-gray-200 dark:border-neutral-600">
                        <div className="flex items-center justify-center text-xs text-gray-500 dark:text-gray-400">
                          <Eye className="w-3 h-3 mr-1" />
                          Click for details
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {floorWorkstationDetails.length === 0 && (
                <div className="text-center py-12">
                  <MapPin className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No workstations found</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Try adjusting your search or filter criteria.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Workstation Detail Modal */}
      {selectedWorkstation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-modal-critical">
          <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
            {/* Modal Header */}
            <div className={`p-6 border-b border-gray-200 dark:border-neutral-700 ${
              selectedWorkstation.workstation.status === 'occupied' 
                ? 'bg-gradient-to-r from-red-50 to-pink-50 dark:from-red-900/20 dark:to-pink-900/20'
                : 'bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`p-3 rounded-lg ${
                    selectedWorkstation.workstation.status === 'occupied' 
                      ? 'bg-red-100 dark:bg-red-900/30' 
                      : 'bg-green-100 dark:bg-green-900/30'
                  }`}>
                    <MapPin className={`w-6 h-6 ${
                      selectedWorkstation.workstation.status === 'occupied' 
                        ? 'text-red-600 dark:text-red-400' 
                        : 'text-green-600 dark:text-green-400'
                    }`} />
                  </div>
                  <div>
                    <h2 className="text-xl font-title text-gray-900 dark:text-white">
                      {selectedWorkstation.workstation.code}
                    </h2>
                    <p className="text-gray-600 dark:text-gray-300">
                      {getBuildingName(selectedWorkstation.workstation.building)} - {selectedWorkstation.workstation.floor.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedWorkstation(null)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Workstation Information */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3">
                      Workstation Details
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Status</span>
                        <span className={`px-3 py-1 text-sm font-medium rounded-full ${
                          selectedWorkstation.workstation.status === 'occupied'
                            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                            : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                        }`}>
                          {selectedWorkstation.workstation.status === 'occupied' ? 'Occupied' : 'Available'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Zone</span>
                        <span className="text-sm text-gray-900 dark:text-white">
                          {selectedWorkstation.workstation.zone.toUpperCase()}
                        </span>
                      </div>

                      {selectedWorkstation.workstation.roomNumber && (
                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Room</span>
                          <span className="text-sm text-gray-900 dark:text-white">
                            {selectedWorkstation.workstation.roomNumber}
                            {selectedWorkstation.workstation.roomType && ` (${selectedWorkstation.workstation.roomType})`}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Type</span>
                        <span className="text-sm text-gray-900 dark:text-white capitalize">
                          {selectedWorkstation.workstation.type.replace('-', ' ')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Position</span>
                        <span className="text-sm text-gray-900 dark:text-white">
                          X: {selectedWorkstation.workstation.x}, Y: {selectedWorkstation.workstation.y}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Employee Information */}
                <div className="space-y-4">
                  {selectedWorkstation.workstation.status === 'occupied' && selectedWorkstation.employee ? (
                    <div>
                      <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3 flex items-center">
                        <UserIcon className="w-5 h-5 mr-2 text-primary-600 dark:text-primary-400" />
                        Assigned Employee
                      </h3>
                      <div className="space-y-3">
                        <div className="p-4 bg-gradient-to-r from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-lg border border-primary-200 dark:border-primary-800">
                          <div className="flex items-center space-x-3 mb-3">
                            <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center">
                              <UserIcon className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                            </div>
                            <div>
                              <div className="font-employee text-gray-900 dark:text-white">
                                {selectedWorkstation.employee.name} {selectedWorkstation.employee.surname}
                              </div>
                              <div className="text-sm text-gray-600 dark:text-gray-300">
                                {selectedWorkstation.employee.employeeCode}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Briefcase className="w-4 h-4 text-gray-500" />
                              <span className="text-sm text-gray-700 dark:text-gray-300">
                                {selectedWorkstation.employee.position}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Building2 className="w-4 h-4 text-gray-500" />
                              <span className="text-sm text-gray-700 dark:text-gray-300">
                                {selectedWorkstation.employee.department}
                              </span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Mail className="w-4 h-4 text-gray-500" />
                              <span className="text-sm text-gray-700 dark:text-gray-300">
                                {selectedWorkstation.employee.email}
                              </span>
                            </div>
                            {selectedWorkstation.employee.phoneNumber && (
                              <div className="flex items-center space-x-2">
                                <Phone className="w-4 h-4 text-gray-500" />
                                <span className="text-sm text-gray-700 dark:text-gray-300">
                                  {selectedWorkstation.employee.phoneNumber}
                                </span>
                              </div>
                            )}
                            {selectedWorkstation.employee.startDate && (
                              <div className="flex items-center space-x-2">
                                <Calendar className="w-4 h-4 text-gray-500" />
                                <span className="text-sm text-gray-700 dark:text-gray-300">
                                  Started: {new Date(selectedWorkstation.employee.startDate).toLocaleDateString()}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3 flex items-center">
                        <MapPin className="w-5 h-5 mr-2 text-green-600 dark:text-green-400" />
                        Available Workstation
                      </h3>
                      <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-lg border border-green-200 dark:border-green-800">
                        <div className="flex items-center space-x-3 mb-3">
                          <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                            <MapPin className="w-6 h-6 text-green-600 dark:text-green-400" />
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 dark:text-white">
                              Ready for Assignment
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-300">
                              This workstation is available
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-sm text-green-700 dark:text-green-300">
                            ✅ Available for immediate assignment
                          </div>
                          <div className="text-sm text-green-700 dark:text-green-300">
                            ✅ All equipment ready
                          </div>
                          <div className="text-sm text-green-700 dark:text-green-300">
                            ✅ Suitable for {selectedWorkstation.workstation.type.replace('-', ' ')} arrangement
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Utilization History */}
                  <div>
                    <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3 flex items-center">
                      <Clock className="w-5 h-5 mr-2 text-gray-600 dark:text-gray-400" />
                      Recent Activity
                    </h3>
                    <div className="p-4 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                      <div className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                        Last 7 days utilization trend
                      </div>
                      <div className="h-20">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={selectedWorkstation.utilizationHistory?.map((value, index) => ({
                            day: `Day ${index + 1}`,
                            utilization: value
                          })) || []}>
                            <Area 
                              type="monotone" 
                              dataKey="utilization" 
                              stroke="#00AABE" 
                              fill="url(#utilizationGradient)" 
                              strokeWidth={2}
                            />
                            <defs>
                              <linearGradient id="utilizationGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#00AABE" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#00AABE" stopOpacity={0.1}/>
                              </linearGradient>
                            </defs>
                            <Tooltip 
                              contentStyle={{
                                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                border: 'none',
                                borderRadius: '8px',
                                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)'
                              }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 pt-6 border-t border-gray-200 dark:border-neutral-700">
                <div className="flex justify-end space-x-3">
                  <button
                    onClick={() => setSelectedWorkstation(null)}
                    className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                  >
                    Close
                  </button>
                  {hasPermission('manage-workstations') && (
                    <button
                      onClick={() => {
                        // Navigate to workstation management
                        setSelectedWorkstation(null);
                        // In a real app, you'd navigate to the workstation management page
                      }}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      Manage Workstation
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Buttons */}
      <div className="fixed bottom-6 right-6 flex flex-col space-y-3 z-40">
        <button
          onClick={() => setAnimationsEnabled(!animationsEnabled)}
          className={`floating-button p-3 rounded-full shadow-lg transition-all ${
            animationsEnabled 
              ? 'bg-primary-600 text-white hover:bg-primary-700' 
              : 'bg-gray-600 text-white hover:bg-gray-700'
          }`}
          title={animationsEnabled ? 'Disable Animations' : 'Enable Animations'}
        >
          {animationsEnabled ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>

        <button
          onClick={exportDetailedReport}
          className="floating-button p-3 bg-accent-600 text-white rounded-full shadow-lg hover:bg-accent-700 transition-all"
          title="Export Detailed Report"
        >
          <Download className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default Reports;