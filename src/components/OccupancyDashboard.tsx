import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import {
  Users,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  UserCheck,
  UserX,
  Activity,
  Building2,
  MapPin,
  X,
  User as UserIcon
} from 'lucide-react';

const OccupancyDashboard: React.FC = () => {
  const { user } = useAuth();
  const {
    employees,
    workstations,
    buildings,
    getTotalSeats,
    getOccupiedSeats,
    getUtilizationRate,
    getBuildingName,
    dataEmitter
  } = useData();
  const { hasPermission } = useAuth();

  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [selectedBuilding, setSelectedBuilding] = useState<any | null>(null);
  const [selectedWorkstationModal, setSelectedWorkstationModal] = useState<'occupied' | 'vacant' | null>(null);
  const [selectedWorkstationDetail, setSelectedWorkstationDetail] = useState<any | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  // Handle data changes
  const handleDataChange = useCallback(() => {
    setLastUpdate(Date.now());
  }, []);

  // Set up event listeners
  useEffect(() => {
    const events = ['dataChanged', 'workstationsUpdated', 'employeesUpdated', 'cacheCleared'];
    events.forEach(event => dataEmitter.on(event, handleDataChange));
    return () => events.forEach(event => dataEmitter.off(event, handleDataChange));
  }, [dataEmitter, handleDataChange]);

  // Calculate main statistics
  const mainStats = useMemo(() => {
    const totalWorkstations = getTotalSeats();
    const occupiedWorkstations = getOccupiedSeats();
    const vacantWorkstations = totalWorkstations - occupiedWorkstations;
    const utilizationRate = getUtilizationRate();

    return {
      totalWorkstations,
      occupiedWorkstations,
      vacantWorkstations,
      utilizationRate
    };
  }, [getTotalSeats, getOccupiedSeats, getUtilizationRate, lastUpdate]);

  // Calculate building statistics
  const buildingStats = useMemo(() => {
    return buildings.map(building => {
      const buildingWorkstations = workstations.filter(ws => ws.building === building.id);
      const totalWorkstations = buildingWorkstations.length;
      const occupiedWorkstations = buildingWorkstations.filter(ws => ws.status === 'occupied').length;
      const vacantWorkstations = totalWorkstations - occupiedWorkstations;
      const utilizationRate = totalWorkstations > 0 ? Math.round((occupiedWorkstations / totalWorkstations) * 100) : 0;
      
      // Count floors for this building
      const floors = [...new Set(buildingWorkstations.map(ws => ws.floor))];
      
      return {
        id: building.id,
        name: getBuildingName(building.id),
        floors: floors.length,
        totalWorkstations,
        occupiedWorkstations,
        vacantWorkstations,
        utilizationRate
      };
    });
  }, [buildings, workstations, getBuildingName, lastUpdate]);

  // Get utilization color
  const getUtilizationColor = useCallback((rate: number) => {
    if (rate >= 80) return 'text-red-500';
    if (rate >= 60) return 'text-yellow-500';
    return 'text-green-500';
  }, []);

  // Get progress bar color
  const getProgressColor = useCallback((rate: number) => {
    if (rate >= 80) return 'bg-red-500';
    if (rate >= 60) return 'bg-yellow-500';
    return 'bg-green-500';
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between bg-white/80 dark:bg-neutral-800/80 backdrop-blur-sm rounded-2xl p-6 shadow-lg border border-gray-200/50 dark:border-neutral-700/50">
        <div>
          <h2 className="text-3xl font-heading text-gray-900 dark:text-white mb-2">Occupancy Dashboard</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text text-lg">
            Welcome back, {user?.name}!
          </p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-neutral-700/50 px-4 py-2 rounded-lg">
          <Clock className="w-4 h-4" />
          <span>Last update: {new Date(lastUpdate).toLocaleTimeString()}</span>
        </div>
      </div>

      {/* Main Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Workstations */}
        <div className="bg-gradient-to-br from-blue-50 to-blue-100/80 dark:from-neutral-800 dark:to-neutral-700/80 backdrop-blur-sm p-6 rounded-2xl border border-blue-200/50 dark:border-neutral-600/50 hover:shadow-2xl hover:shadow-blue-500/10 dark:hover:shadow-blue-500/5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-1 group relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <div className="flex items-center justify-between relative z-10">
            <div>
              <p className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">Total Workstations</p>
              <p className="text-4xl font-heading text-blue-900 dark:text-white mb-1">{mainStats.totalWorkstations}</p>
              <p className="text-xs text-blue-600 dark:text-blue-400">Across all buildings</p>
            </div>
            <div className="relative">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:scale-110 transition-all duration-300">
                <Building2 className="w-7 h-7 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center shadow-md">
                <span className="text-xs font-bold text-white">3</span>
              </div>
            </div>
          </div>
        </div>

        {/* Occupied Workstations */}
        <div
          onClick={() => setSelectedWorkstationModal('occupied')}
          className="bg-gradient-to-br from-red-50 to-red-100/80 dark:from-neutral-800 dark:to-neutral-700/80 backdrop-blur-sm p-6 rounded-2xl border border-red-200/50 dark:border-neutral-600/50 hover:shadow-2xl hover:shadow-red-500/10 dark:hover:shadow-red-500/5 transition-all duration-300 cursor-pointer hover:scale-[1.02] hover:-translate-y-1 group relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-red-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <div className="flex items-center justify-between relative z-10">
            <div>
              <p className="text-sm font-medium text-red-700 dark:text-red-300 mb-2">Occupied Workstations</p>
              <p className="text-4xl font-heading text-red-900 dark:text-white mb-1">{mainStats.occupiedSeats}</p>
              <p className="text-xs text-red-600 dark:text-red-400">With employee details</p>
            </div>
            <div className="relative">
              <div className="w-12 h-12 bg-red-500 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full"></div>
            </div>
          </div>
        </div>

        {/* Vacant Workstations */}
        <div 
          onClick={() => setSelectedWorkstationModal('vacant')}
          className="bg-white dark:bg-neutral-800 p-6 rounded-lg border border-gray-200 dark:border-neutral-700 hover:shadow-lg transition-all duration-300 cursor-pointer hover:scale-105"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-green-600 dark:text-gray-300">Vacant Workstations</p>
              <p className="text-3xl font-heading text-green-900 dark:text-white">{mainStats.vacantWorkstations}</p>
              <p className="text-xs text-green-500 dark:text-gray-400 mt-1">Available with recommendations</p>
            </div>
            <div className="relative">
              <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                <MapPin className="w-6 h-6 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-600 rounded-full flex items-center justify-center">
                <svg className="w-2 h-2 text-white" fill="currentColor" viewBox="0 0 8 8">
                  <path d="M2.3 6.73L.6 4.53c-.4-1.04.46-1.4 1.1-.8l1.1 1.4 3.4-3.8c.6-.63 1.6-.27 1.2.7l-4 4.6c-.43.5-.8.4-1.1.1z"/>
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Utilization Rate */}
        <div className="bg-red-50 dark:bg-neutral-800 p-6 rounded-lg border border-red-100 dark:border-neutral-700 hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-red-600 dark:text-gray-300">Utilization Rate</p>
              <div className="flex items-center space-x-2">
                <p className="text-3xl font-heading text-red-900 dark:text-white">{mainStats.utilizationRate}%</p>
                <TrendingUp className="w-5 h-5 text-red-500" />
              </div>
              <p className="text-xs text-red-500 dark:text-gray-400 mt-1">
                {mainStats.occupiedWorkstations} of {mainStats.totalWorkstations} occupied
              </p>
            </div>
            <div className="relative w-14 h-14">
              <svg className="w-14 h-14 transform -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  stroke="currentColor"
                  strokeWidth="5"
                  fill="none"
                  className="text-red-200 dark:text-gray-700"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  stroke="currentColor"
                  strokeWidth="5"
                  fill="none"
                  strokeDasharray={`${2 * Math.PI * 22}`}
                  strokeDashoffset={`${2 * Math.PI * 22 * (1 - mainStats.utilizationRate / 100)}`}
                  className="text-red-500"
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-sm font-bold text-red-600">
                  {mainStats.utilizationRate}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Building Occupancy Overview */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg border border-gray-200 dark:border-neutral-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Building Occupancy Overview</h3>
          </div>
          <div className="text-sm text-blue-600 dark:text-gray-400">
            Interactive building-wise workspace utilization
          </div>
          <div className="text-sm text-blue-600 dark:text-gray-400">
            {buildings.length} Buildings • {mainStats.totalWorkstations} Total Seats
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {buildingStats.map((building, index) => (
            <div
              key={building.id}
              onClick={() => setSelectedBuilding(building)}
              className={`rounded-lg p-6 border hover:shadow-lg transition-all duration-300 cursor-pointer ${
                index === 0 ? 'bg-yellow-50 border-yellow-200' :
                index === 1 ? 'bg-yellow-50 border-yellow-200' :
                'bg-green-50 border-green-200'
              } dark:bg-neutral-700 dark:border-neutral-600 hover:scale-105 hover:shadow-xl`}
              style={{ animationDelay: `${index * 0.1}s` }}
            >
              {/* Building Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white">{building.name}</h4>
                  <p className="text-sm text-blue-600 dark:text-gray-400">📍 {building.floors} floors</p>
                </div>
                <div className="relative w-16 h-16">
                  <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 64 64">
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="6"
                      fill="none"
                      className={index === 2 ? 'text-green-200' : 'text-yellow-200'}
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="6"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 28}`}
                      strokeDashoffset={`${2 * Math.PI * 28 * (1 - building.utilizationRate / 100)}`}
                      className={index === 2 ? 'text-green-500' : 'text-yellow-500'}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`text-lg font-bold ${index === 2 ? 'text-green-600' : 'text-yellow-600'}`}>
                      {building.utilizationRate}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Building Stats */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Total Workstations</span>
                  <span className="text-xl font-bold text-gray-900 dark:text-white">{building.totalWorkstations}</span>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Occupied</span>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{building.occupiedWorkstations}</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                    <div
                      className="bg-red-500 h-2 rounded-full transition-all duration-1000"
                      style={{ width: `${building.totalWorkstations > 0 ? (building.occupiedWorkstations / building.totalWorkstations) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Vacant</span>
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{building.vacantWorkstations}</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                    <div
                      className="bg-green-500 h-2 rounded-full transition-all duration-1000"
                      style={{ width: `${building.totalWorkstations > 0 ? (building.vacantWorkstations / building.totalWorkstations) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* System Status */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg border border-gray-200 dark:border-neutral-700 p-6">
        <div className="flex items-center space-x-3 mb-4">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">System Status</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center space-x-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
            <div>
              <p className="text-sm font-medium text-green-900 dark:text-green-200">Data Sync Active</p>
              <p className="text-xs text-green-700 dark:text-green-300">All changes saved automatically</p>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <div>
              <p className="text-sm font-medium text-blue-900 dark:text-blue-200">Last Update</p>
              <p className="text-xs text-blue-700 dark:text-blue-300">{new Date(lastUpdate).toLocaleTimeString()}</p>
            </div>
          </div>
          <div className="flex items-center space-x-3 p-3 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
            <Activity className="w-4 h-4 text-primary-600 dark:text-primary-400" />
            <div>
              <p className="text-sm font-medium text-primary-900 dark:text-primary-200">System Health</p>
              <p className="text-xs text-primary-700 dark:text-primary-300">All systems operational</p>
            </div>
          </div>
        </div>
      </div>

      {/* Building Details Modal */}
      {selectedBuilding && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-heading text-gray-900 dark:text-white">{selectedBuilding.name}</h2>
                    <p className="text-gray-600 dark:text-gray-300">Building Details & Analytics</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedBuilding(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 hover:bg-gray-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Building Overview Stats */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-6 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-blue-600 dark:text-blue-400">Total Workstations</p>
                      <p className="text-3xl font-heading text-blue-900 dark:text-blue-200">{selectedBuilding.totalWorkstations}</p>
                    </div>
                    <Building2 className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>

                <div className="bg-red-50 dark:bg-red-900/20 p-6 rounded-lg border border-red-200 dark:border-red-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-red-600 dark:text-red-400">Occupied</p>
                      <p className="text-3xl font-heading text-red-900 dark:text-red-200">{selectedBuilding.occupiedWorkstations}</p>
                    </div>
                    <Users className="w-8 h-8 text-red-600 dark:text-red-400" />
                  </div>
                </div>

                <div className="bg-green-50 dark:bg-green-900/20 p-6 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-green-600 dark:text-green-400">Vacant</p>
                      <p className="text-3xl font-heading text-green-900 dark:text-green-200">{selectedBuilding.vacantWorkstations}</p>
                    </div>
                    <MapPin className="w-8 h-8 text-green-600 dark:text-green-400" />
                  </div>
                </div>

                <div className="bg-primary-50 dark:bg-primary-900/20 p-6 rounded-lg border border-primary-200 dark:border-primary-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-primary-600 dark:text-primary-400">Floors</p>
                      <p className="text-3xl font-heading text-primary-900 dark:text-primary-200">{selectedBuilding.floors}</p>
                    </div>
                    <div className="relative w-12 h-12">
                      <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 48 48">
                        <circle
                          cx="24"
                          cy="24"
                          r="18"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                          className="text-primary-200 dark:text-primary-700"
                        />
                        <circle
                          cx="24"
                          cy="24"
                          r="18"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                          strokeDasharray={`${2 * Math.PI * 18}`}
                          strokeDashoffset={`${2 * Math.PI * 18 * (1 - selectedBuilding.utilizationRate / 100)}`}
                          className="text-primary-500 dark:text-primary-400"
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-bold text-primary-600 dark:text-primary-400">
                          {selectedBuilding.utilizationRate}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floor Breakdown */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center space-x-2">
                  <MapPin className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  <span>Floor Breakdown</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(() => {
                    // Get workstations for this building grouped by floor
                    const buildingWorkstations = workstations.filter(ws => ws.building === selectedBuilding.id);
                    const floorGroups = buildingWorkstations.reduce((acc: Record<string, any>, ws) => {
                      if (!acc[ws.floor]) {
                        acc[ws.floor] = {
                          floor: ws.floor,
                          total: 0,
                          occupied: 0,
                          vacant: 0
                        };
                      }
                      acc[ws.floor].total++;
                      if (ws.status === 'occupied') acc[ws.floor].occupied++;
                      else acc[ws.floor].vacant++;
                      return acc;
                    }, {});

                    return Object.values(floorGroups).map((floor: any) => (
                      <div key={floor.floor} className="bg-gray-50 dark:bg-neutral-700 p-4 rounded-lg border border-gray-200 dark:border-neutral-600">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-gray-900 dark:text-white">Floor {floor.floor.toUpperCase()}</h4>
                          <span className="text-sm text-gray-600 dark:text-gray-400">{floor.total} workstations</span>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Occupied</span>
                            <span className="font-medium text-gray-900 dark:text-white">{floor.occupied}</span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                            <div
                              className="bg-red-500 h-2 rounded-full transition-all duration-1000"
                              style={{ width: `${floor.total > 0 ? (floor.occupied / floor.total) * 100 : 0}%` }}
                            ></div>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-400">Vacant</span>
                            <span className="font-medium text-gray-900 dark:text-white">{floor.vacant}</span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                            <div
                              className="bg-green-500 h-2 rounded-full transition-all duration-1000"
                              style={{ width: `${floor.total > 0 ? (floor.vacant / floor.total) * 100 : 0}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              {/* Zone Analysis */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center space-x-2">
                  <Activity className="w-5 h-5 text-accent-600 dark:text-accent-400" />
                  <span>Zone Analysis</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(() => {
                    // Get workstations for this building grouped by zone
                    const buildingWorkstations = workstations.filter(ws => ws.building === selectedBuilding.id);
                    const zoneGroups = buildingWorkstations.reduce((acc: Record<string, any>, ws) => {
                      const zoneKey = `${ws.floor}-${ws.zone}`;
                      if (!acc[zoneKey]) {
                        acc[zoneKey] = {
                          zone: `${ws.floor.toUpperCase()}-${ws.zone.toUpperCase()}`,
                          floor: ws.floor,
                          zoneId: ws.zone,
                          total: 0,
                          occupied: 0,
                          vacant: 0
                        };
                      }
                      acc[zoneKey].total++;
                      if (ws.status === 'occupied') acc[zoneKey].occupied++;
                      else acc[zoneKey].vacant++;
                      return acc;
                    }, {});

                    return Object.values(zoneGroups).map((zone: any) => {
                      const utilizationRate = zone.total > 0 ? Math.round((zone.occupied / zone.total) * 100) : 0;
                      return (
                        <div key={zone.zone} className="bg-white dark:bg-neutral-700 p-4 rounded-lg border border-gray-200 dark:border-neutral-600 shadow-sm">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-medium text-gray-900 dark:text-white">Zone {zone.zone}</h4>
                            <div className="flex items-center space-x-2">
                              <div className={`w-3 h-3 rounded-full ${
                                utilizationRate >= 80 ? 'bg-red-500' :
                                utilizationRate >= 60 ? 'bg-yellow-500' :
                                'bg-green-500'
                              }`}></div>
                              <span className="text-sm font-medium text-gray-900 dark:text-white">{utilizationRate}%</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-3 text-center">
                            <div>
                              <p className="text-lg font-bold text-gray-900 dark:text-white">{zone.total}</p>
                              <p className="text-xs text-gray-600 dark:text-gray-400">Total</p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-red-600">{zone.occupied}</p>
                              <p className="text-xs text-gray-600 dark:text-gray-400">Occupied</p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-green-600">{zone.vacant}</p>
                              <p className="text-xs text-gray-600 dark:text-gray-400">Vacant</p>
                            </div>
                          </div>
                          <div className="mt-3 w-full bg-gray-200 dark:bg-neutral-600 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full transition-all duration-1000 ${
                                utilizationRate >= 80 ? 'bg-red-500' :
                                utilizationRate >= 60 ? 'bg-yellow-500' :
                                'bg-green-500'
                              }`}
                              style={{ width: `${utilizationRate}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Employee Distribution */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center space-x-2">
                  <Users className="w-5 h-5 text-secondary-600 dark:text-secondary-400" />
                  <span>Employee Distribution</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(() => {
                    // Get employees assigned to this building
                    const buildingWorkstations = workstations.filter(ws => ws.building === selectedBuilding.id && ws.status === 'occupied');
                    const assignedEmployees = employees.filter(emp => 
                      buildingWorkstations.some(ws => ws.employeeCode === emp.employeeCode)
                    );

                    // Group by department
                    const departmentGroups = assignedEmployees.reduce((acc: Record<string, any>, emp) => {
                      if (!acc[emp.department]) {
                        acc[emp.department] = {
                          department: emp.department,
                          count: 0,
                          employees: []
                        };
                      }
                      acc[emp.department].count++;
                      acc[emp.department].employees.push(emp);
                      return acc;
                    }, {});

                    return Object.values(departmentGroups).map((dept: any) => (
                      <div key={dept.department} className="bg-gray-50 dark:bg-neutral-700 p-4 rounded-lg border border-gray-200 dark:border-neutral-600">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-gray-900 dark:text-white">{dept.department}</h4>
                          <span className="text-sm bg-primary-100 dark:bg-primary-900 text-primary-800 dark:text-primary-200 px-2 py-1 rounded-full">
                            {dept.count} employees
                          </span>
                        </div>
                        <div className="space-y-1">
                          {dept.employees.slice(0, 5).map((emp: any) => (
                            <div key={emp.id} className="flex items-center space-x-2 text-sm">
                              <UserIcon className="w-3 h-3 text-gray-400" />
                              <span className="text-gray-700 dark:text-gray-300">{emp.name} {emp.surname}</span>
                              <span className="text-gray-500 dark:text-gray-400">({emp.employeeCode})</span>
                            </div>
                          ))}
                          {dept.employees.length > 5 && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                              +{dept.employees.length - 5} more employees
                            </p>
                          )}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200 dark:border-neutral-700">
                <button
                  onClick={() => {
                    // Navigate to floor map for this building
                    setSelectedBuilding(null);
                    // You could add navigation logic here
                  }}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>View Floor Map</span>
                </button>
                <button
                  onClick={() => {
                    // Navigate to workstations filtered by this building
                    setSelectedBuilding(null);
                    // You could add navigation logic here
                  }}
                  className="px-4 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors flex items-center space-x-2"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Manage Workstations</span>
                </button>
                <button
                  onClick={() => setSelectedBuilding(null)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workstation Details Modal */}
      {selectedWorkstationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedWorkstationModal === 'occupied' 
                      ? 'bg-red-100 dark:bg-red-900' 
                      : 'bg-green-100 dark:bg-green-900'
                  }`}>
                    {selectedWorkstationModal === 'occupied' ? (
                      <Users className="w-6 h-6 text-red-600 dark:text-red-400" />
                    ) : (
                      <MapPin className="w-6 h-6 text-green-600 dark:text-green-400" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-heading text-gray-900 dark:text-white">
                      {selectedWorkstationModal === 'occupied' ? 'Occupied Workstations' : 'Vacant Workstations'}
                    </h2>
                    <p className="text-gray-600 dark:text-gray-300">
                      {selectedWorkstationModal === 'occupied' 
                        ? `${mainStats.occupiedSeats} workstations with employee assignments`
                        : `${mainStats.vacantWorkstations} available workstations for assignment`
                      }
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedWorkstationModal(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 hover:bg-gray-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Workstation List */}
              <div className="space-y-4">
                {(() => {
                  const filteredWorkstations = workstations.filter(ws => 
                    selectedWorkstationModal === 'occupied' ? ws.status === 'occupied' : ws.status === 'vacant'
                  );

                  // Group by building for better organization
                  const workstationsByBuilding = filteredWorkstations.reduce((acc: Record<string, any>, ws) => {
                    const buildingName = getBuildingName(ws.building);
                    if (!acc[buildingName]) {
                      acc[buildingName] = [];
                    }
                    acc[buildingName].push(ws);
                    return acc;
                  }, {});

                  return Object.entries(workstationsByBuilding).map(([buildingName, buildingWorkstations]) => (
                    <div key={buildingName} className="bg-gray-50 dark:bg-neutral-700 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center space-x-2">
                          <Building2 className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                          <span>{buildingName}</span>
                        </h3>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {buildingWorkstations.length} workstations
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {buildingWorkstations.map((ws: any) => {
                          // Find assigned employee if occupied
                          const assignedEmployee = selectedWorkstationModal === 'occupied' && ws.employeeCode
                            ? employees.find(emp => emp.employeeCode === ws.employeeCode)
                            : null;

                          return (
                            <div
                              key={ws.id}
                              onClick={() => setSelectedWorkstationDetail(ws)}
                              className={`p-4 rounded-lg border transition-all duration-200 hover:shadow-md ${
                                selectedWorkstationModal === 'occupied'
                                  ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                                  : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                              } cursor-pointer hover:scale-105`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-medium text-gray-900 dark:text-white">
                                  {ws.code}
                                </span>
                                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                                  selectedWorkstationModal === 'occupied'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                                    : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                                }`}>
                                  {ws.status}
                                </span>
                              </div>
                              
                              <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                                <div className="flex items-center space-x-1">
                                  <MapPin className="w-3 h-3" />
                                  <span>{ws.floor.toUpperCase()} - Zone {ws.zone.toUpperCase()}</span>
                                </div>
                                
                                {ws.roomNumber && (
                                  <div className="flex items-center space-x-1">
                                    <Building2 className="w-3 h-3" />
                                    <span>Room {ws.roomNumber}</span>
                                  </div>
                                )}
                                
                                {selectedWorkstationModal === 'occupied' && assignedEmployee && (
                                  <div className="mt-2 pt-2 border-t border-red-200 dark:border-red-800">
                                    <div className="flex items-center space-x-2">
                                      <UserIcon className="w-4 h-4 text-red-600 dark:text-red-400" />
                                      <div>
                                        <div className="font-medium text-gray-900 dark:text-white">
                                          {assignedEmployee.name} {assignedEmployee.surname}
                                        </div>
                                        <div className="text-xs text-gray-500 dark:text-gray-400">
                                          {assignedEmployee.employeeCode} • {assignedEmployee.department}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}
                                
                                {selectedWorkstationModal === 'vacant' && (
                                  <div className="mt-2 pt-2 border-t border-green-200 dark:border-green-800">
                                    <div className="flex items-center space-x-2 text-green-600 dark:text-green-400">
                                      <CheckCircle className="w-4 h-4" />
                                      <span className="text-sm font-medium">Available for assignment</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200 dark:border-neutral-700 mt-6">
                <button
                  onClick={() => setSelectedWorkstationModal(null)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Workstation Detail Modal */}
      {selectedWorkstationDetail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedWorkstationDetail.status === 'occupied' 
                      ? 'bg-red-100 dark:bg-red-900' 
                      : 'bg-green-100 dark:bg-green-900'
                  }`}>
                    {selectedWorkstationDetail.status === 'occupied' ? (
                      <Users className="w-6 h-6 text-red-600 dark:text-red-400" />
                    ) : (
                      <MapPin className="w-6 h-6 text-green-600 dark:text-green-400" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-heading text-gray-900 dark:text-white">
                      Workstation {selectedWorkstationDetail.code}
                    </h2>
                    <p className="text-gray-600 dark:text-gray-300">
                      {getBuildingName(selectedWorkstationDetail.building)} • Floor {selectedWorkstationDetail.floor.toUpperCase()} • Zone {selectedWorkstationDetail.zone.toUpperCase()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedWorkstationDetail(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-2 hover:bg-gray-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Workstation Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Basic Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Workstation Information</h3>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Code:</span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white font-mono bg-gray-100 dark:bg-neutral-700 px-2 py-1 rounded">
                        {selectedWorkstationDetail.code}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Status:</span>
                      <span className={`text-sm font-medium px-3 py-1 rounded-full ${
                        selectedWorkstationDetail.status === 'occupied'
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                          : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                      }`}>
                        {selectedWorkstationDetail.status === 'occupied' ? 'Occupied' : 'Available'}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Type:</span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white capitalize">
                        {selectedWorkstationDetail.type}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Building:</span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {getBuildingName(selectedWorkstationDetail.building)}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Floor:</span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {selectedWorkstationDetail.floor.toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600 dark:text-gray-400">Zone:</span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {selectedWorkstationDetail.zone.toUpperCase()}
                      </span>
                    </div>
                    
                    {selectedWorkstationDetail.roomNumber && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Room:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          {selectedWorkstationDetail.roomNumber}
                          {selectedWorkstationDetail.roomType && ` (${selectedWorkstationDetail.roomType})`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Assignment Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    {selectedWorkstationDetail.status === 'occupied' ? 'Current Assignment' : 'Assignment Status'}
                  </h3>
                  
                  {selectedWorkstationDetail.status === 'occupied' ? (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="w-10 h-10 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center">
                          <UserIcon className="w-5 h-5 text-red-600 dark:text-red-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-red-900 dark:text-red-200">
                            {selectedWorkstationDetail.assignedUser || 'Unknown Employee'}
                          </h4>
                          {selectedWorkstationDetail.employeeCode && (
                            <p className="text-sm text-red-700 dark:text-red-300">
                              Employee Code: {selectedWorkstationDetail.employeeCode}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      {(() => {
                        const assignedEmployee = selectedWorkstationDetail.employeeCode
                          ? employees.find(emp => emp.employeeCode === selectedWorkstationDetail.employeeCode)
                          : null;
                        
                        if (assignedEmployee) {
                          return (
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-red-700 dark:text-red-300">Department:</span>
                                <span className="text-red-900 dark:text-red-200 font-medium">{assignedEmployee.department}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-red-700 dark:text-red-300">Position:</span>
                                <span className="text-red-900 dark:text-red-200">{assignedEmployee.position}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-red-700 dark:text-red-300">Email:</span>
                                <span className="text-red-900 dark:text-red-200">{assignedEmployee.email}</span>
                              </div>
                              {assignedEmployee.phoneNumber && (
                                <div className="flex justify-between">
                                  <span className="text-red-700 dark:text-red-300">Phone:</span>
                                  <span className="text-red-900 dark:text-red-200">{assignedEmployee.phoneNumber}</span>
                                </div>
                              )}
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  ) : (
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-green-900 dark:text-green-200">Available for Assignment</h4>
                          <p className="text-sm text-green-700 dark:text-green-300">Ready to be assigned to an employee</p>
                        </div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
                          <CheckCircle className="w-4 h-4" />
                          <span>Workstation is clean and ready</span>
                        </div>
                        <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
                          <CheckCircle className="w-4 h-4" />
                          <span>All equipment functional</span>
                        </div>
                        <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
                          <CheckCircle className="w-4 h-4" />
                          <span>Available for immediate assignment</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Technical Details */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Technical Details</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400">X Position</p>
                    <p className="text-lg font-medium text-gray-900 dark:text-white">{selectedWorkstationDetail.x}px</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400">Y Position</p>
                    <p className="text-lg font-medium text-gray-900 dark:text-white">{selectedWorkstationDetail.y}px</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400">Width</p>
                    <p className="text-lg font-medium text-gray-900 dark:text-white">{selectedWorkstationDetail.width}px</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg">
                    <p className="text-xs text-gray-600 dark:text-gray-400">Height</p>
                    <p className="text-lg font-medium text-gray-900 dark:text-white">{selectedWorkstationDetail.height}px</p>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200 dark:border-neutral-700">
                {selectedWorkstationDetail.status === 'occupied' && hasPermission('manage-workstations') && (
                  <button
                    onClick={() => {
                      // Handle unassign action
                      if (confirm(`Are you sure you want to unassign ${selectedWorkstationDetail.assignedUser} from workstation ${selectedWorkstationDetail.code}?`)) {
                        // Add unassign logic here
                        console.log('Unassigning employee from workstation:', selectedWorkstationDetail.code);
                        setSelectedWorkstationDetail(null);
                      }
                    }}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
                  >
                    <UserIcon className="w-4 h-4" />
                    <span>Unassign Employee</span>
                  </button>
                )}
                
                {selectedWorkstationDetail.status === 'vacant' && hasPermission('manage-workstations') && (
                  <button
                    onClick={() => {
                      // Handle assign action
                      console.log('Opening assignment dialog for workstation:', selectedWorkstationDetail.code);
                      setSelectedWorkstationDetail(null);
                      // You could open an assignment modal here
                    }}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
                  >
                    <Users className="w-4 h-4" />
                    <span>Assign Employee</span>
                  </button>
                )}
                
                <button
                  onClick={() => {
                    // Navigate to floor map and highlight this workstation
                    console.log('Navigating to floor map for workstation:', selectedWorkstationDetail.code);
                    setSelectedWorkstationDetail(null);
                  }}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <MapPin className="w-4 h-4" />
                  <span>View on Floor Map</span>
                </button>
                
                <button
                  onClick={() => setSelectedWorkstationDetail(null)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Employee Assignment Modal */}
      {showAssignModal && workstationToAssign && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[70]">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Assign Employee</h2>
              <button
                onClick={() => {
                  setShowAssignModal(false);
                  setWorkstationToAssign(null);
                  setSelectedEmployeeId('');
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Workstation Info */}
              <div className="bg-gray-50 dark:bg-neutral-700 p-4 rounded-lg">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">Workstation Details</h3>
                <div className="space-y-1 text-sm">
                  <p><span className="text-gray-600 dark:text-gray-400">Code:</span> {workstationToAssign.code}</p>
                  <p><span className="text-gray-600 dark:text-gray-400">Location:</span> {getBuildingName(workstationToAssign.building)} - {workstationToAssign.floor.toUpperCase()} - {workstationToAssign.zone.toUpperCase()}</p>
                  {workstationToAssign.roomNumber && (
                    <p><span className="text-gray-600 dark:text-gray-400">Room:</span> {workstationToAssign.roomNumber}</p>
                  )}
                </div>
              </div>

              {/* Employee Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select Employee
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                >
                  <option value="">Select an employee...</option>
                  {unassignedEmployees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name} {employee.surname} ({employee.employeeCode}) - {employee.department}
                    </option>
                  ))}
                </select>
                {unassignedEmployees.length === 0 && (
                  <p className="text-sm text-yellow-600 dark:text-yellow-400 mt-1">
                    No unassigned employees available
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowAssignModal(false);
                    setWorkstationToAssign(null);
                    setSelectedEmployeeId('');
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAssignmentSubmit}
                  disabled={!selectedEmployeeId}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Assign Employee</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OccupancyDashboard;