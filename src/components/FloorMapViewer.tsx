import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/database';
import { ZoomIn, ZoomOut, RotateCcw, LogIn, X, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';

interface WorkstationPin {
  id: string;
  workstation_id: string;
  x_position: number;
  y_position: number;
  pin_color: string;
  pin_size: number;
  pin_label: string | null;
  is_visible: boolean;
}

interface FloorMapData {
  id: string;
  building_id: string;
  floor_id: string;
  map_type: string;
  map_data: string;
  file_name: string;
}

interface WorkstationData {
  id: string;
  code: string;
  building: string;
  floor: string;
  zone: string | null;
  room_number: string | null;
  status: string;
  employee_code: string | null;
  type: string;
}

interface EmployeeData {
  id: string;
  name: string;
  surname: string;
  employee_code: string;
  position: string;
  department: string;
  status: string;
}

const FloorMapViewer: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const buildingParam = searchParams.get('building');
  const floorParam = searchParams.get('floor');
  const workstationParam = searchParams.get('workstation');
  const employeeParam = searchParams.get('employee');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [floorMap, setFloorMap] = useState<FloorMapData | null>(null);
  const [pins, setPins] = useState<WorkstationPin[]>([]);
  const [targetWorkstation, setTargetWorkstation] = useState<WorkstationData | null>(null);
  const [targetEmployee, setTargetEmployee] = useState<EmployeeData | null>(null);
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);

  // Load map data
  useEffect(() => {
    const loadMapData = async () => {
      if (!buildingParam || !floorParam) {
        setError('Missing building or floor parameter');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Load floor map
        const { data: mapData, error: mapError } = await supabase
          .from('floor_maps')
          .select('*')
          .eq('building_id', buildingParam)
          .eq('floor_id', floorParam)
          .maybeSingle();

        if (mapError) throw mapError;

        if (!mapData) {
          setError(`No floor map available for ${buildingParam}, Floor ${floorParam}`);
          setLoading(false);
          return;
        }

        setFloorMap(mapData);

        // Load workstation pins for this floor
        const { data: pinsData, error: pinsError } = await supabase
          .from('workstation_pins')
          .select('*')
          .eq('floor_map_id', mapData.id)
          .eq('is_visible', true);

        if (pinsError) throw pinsError;

        setPins(pinsData || []);

        // Load target workstation if specified
        if (workstationParam) {
          const { data: wsData, error: wsError } = await supabase
            .from('workstations')
            .select('*')
            .eq('id', workstationParam)
            .maybeSingle();

          if (wsError) throw wsError;
          if (wsData) {
            setTargetWorkstation(wsData);
            setSelectedPin(workstationParam);

            // Find the pin for this workstation and center on it
            const targetPin = (pinsData || []).find(p => p.workstation_id === workstationParam);
            if (targetPin) {
              // Center and zoom to the pin
              setPanX(-targetPin.x_position * 1.5 + window.innerWidth / 2);
              setPanY(-targetPin.y_position * 1.5 + window.innerHeight / 2);
              setZoom(1.5);
            }
          }
        }

        // Load employee if specified
        if (employeeParam) {
          const { data: empData, error: empError } = await supabase
            .from('employees')
            .select('*')
            .eq('id', employeeParam)
            .maybeSingle();

          if (empError) throw empError;
          if (empData) {
            setTargetEmployee(empData);
          }
        }

        setLoading(false);
      } catch (err: any) {
        console.error('Error loading map data:', err);
        setError(err.message || 'Failed to load floor map');
        setLoading(false);
      }
    };

    loadMapData();
  }, [buildingParam, floorParam, workstationParam, employeeParam]);

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev + 0.2, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev - 0.2, 0.5));
  }, []);

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPanX(0);
    setPanY(0);
  }, []);

  const handlePinClick = useCallback((pinId: string) => {
    setSelectedPin(selectedPin === pinId ? null : pinId);
  }, [selectedPin]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-16 h-16 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-neutral-600 dark:text-neutral-400 text-lg">Loading floor map...</p>
        </div>
      </div>
    );
  }

  if (error || !floorMap) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-neutral-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl p-8 max-w-md w-full border border-neutral-200 dark:border-neutral-700">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-neutral-900 dark:text-light mb-2 text-center">Map Not Available</h2>
          <p className="text-neutral-600 dark:text-neutral-400 text-center mb-6">
            {error || 'The requested floor map could not be loaded.'}
          </p>
          <button
            onClick={() => navigate('/')}
            className="w-full bg-primary-600 text-white py-3 rounded-lg hover:bg-primary-700 transition-colors font-medium"
          >
            Back to Search
          </button>
        </div>
      </div>
    );
  }

  const selectedPinData = pins.find(p => p.workstation_id === selectedPin);

  return (
    <div className="fixed inset-0 bg-neutral-900 dark:bg-black overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 px-4 py-3 flex items-center justify-between z-10">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            title="Back to search"
          >
            <ArrowLeft className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-neutral-900 dark:text-light">Floor Map Viewer</h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {buildingParam} • Floor {floorParam} {targetWorkstation && `• ${targetWorkstation.code}`}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => navigate('/login')}
            className="inline-flex items-center px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
          >
            <LogIn className="w-4 h-4 mr-2" />
            Login to Edit
          </button>
        </div>
      </div>

      {/* Map Container */}
      <div className="flex-1 relative overflow-hidden bg-neutral-100 dark:bg-neutral-900">
        {/* Controls */}
        <div className="absolute top-4 right-4 z-10 flex flex-col space-y-2">
          <button
            onClick={handleZoomIn}
            className="p-3 bg-white dark:bg-neutral-800 rounded-lg shadow-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors border border-neutral-200 dark:border-neutral-600"
            title="Zoom In"
          >
            <ZoomIn className="w-5 h-5 text-neutral-700 dark:text-neutral-300" />
          </button>
          <button
            onClick={handleZoomOut}
            className="p-3 bg-white dark:bg-neutral-800 rounded-lg shadow-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors border border-neutral-200 dark:border-neutral-600"
            title="Zoom Out"
          >
            <ZoomOut className="w-5 h-5 text-neutral-700 dark:text-neutral-300" />
          </button>
          <button
            onClick={handleResetView}
            className="p-3 bg-white dark:bg-neutral-800 rounded-lg shadow-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors border border-neutral-200 dark:border-neutral-600"
            title="Reset View"
          >
            <RotateCcw className="w-5 h-5 text-neutral-700 dark:text-neutral-300" />
          </button>
          <div className="p-3 bg-white dark:bg-neutral-800 rounded-lg shadow-lg border border-neutral-200 dark:border-neutral-600">
            <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
              {Math.round(zoom * 100)}%
            </span>
          </div>
        </div>

        {/* SVG Map */}
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 1400 900"
          className="cursor-move"
          style={{
            transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: 'center',
            transition: 'transform 0.3s ease-out'
          }}
        >
          {/* Floor Plan Background */}
          {floorMap.map_type === 'svg' && (
            <g dangerouslySetInnerHTML={{ __html: floorMap.map_data }} />
          )}
          {floorMap.map_type === 'image' && (
            <image href={floorMap.map_data} x="0" y="0" width="1400" height="900" />
          )}

          {/* Workstation Pins */}
          {pins.map((pin) => {
            const isSelected = pin.workstation_id === selectedPin;
            const isTarget = pin.workstation_id === workstationParam;
            const pinColor = isTarget ? '#10b981' : isSelected ? '#3b82f6' : pin.pin_color;
            const pinSize = isTarget ? pin.pin_size * 1.5 : pin.pin_size;

            return (
              <g key={pin.id} onClick={() => handlePinClick(pin.workstation_id)}>
                {/* Pin Circle */}
                <circle
                  cx={pin.x_position}
                  cy={pin.y_position}
                  r={pinSize}
                  fill={pinColor}
                  stroke="white"
                  strokeWidth={2}
                  className="cursor-pointer hover:opacity-80 transition-opacity"
                  style={{
                    filter: isTarget ? 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.8))' : isSelected ? 'drop-shadow(0 0 6px rgba(59, 130, 246, 0.6))' : 'none'
                  }}
                />
                {/* Pin Label */}
                {pin.pin_label && (
                  <text
                    x={pin.x_position}
                    y={pin.y_position + pinSize + 15}
                    textAnchor="middle"
                    fontSize="12"
                    fill={isTarget || isSelected ? '#1f2937' : '#6b7280'}
                    fontWeight={isTarget || isSelected ? 'bold' : 'normal'}
                    className="pointer-events-none"
                  >
                    {pin.pin_label}
                  </text>
                )}
                {/* Target Pulse Animation */}
                {isTarget && (
                  <circle
                    cx={pin.x_position}
                    cy={pin.y_position}
                    r={pinSize}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={3}
                    opacity={0}
                    className="animate-ping"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Popup for Selected Pin */}
        {selectedPin && selectedPinData && targetWorkstation && (
          <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white dark:bg-neutral-800 rounded-xl shadow-2xl p-6 max-w-md w-full border border-neutral-200 dark:border-neutral-700 z-20">
            <button
              onClick={() => setSelectedPin(null)}
              className="absolute top-4 right-4 p-1 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded transition-colors"
            >
              <X className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
            </button>

            <h3 className="text-xl font-bold text-neutral-900 dark:text-light mb-4">
              {targetWorkstation.code}
            </h3>

            <div className="space-y-3">
              <div>
                <span className="text-sm text-neutral-500 dark:text-neutral-400">Location</span>
                <p className="text-neutral-900 dark:text-light font-medium">
                  {targetWorkstation.building} • Floor {targetWorkstation.floor}
                  {targetWorkstation.zone && ` • Zone ${targetWorkstation.zone}`}
                </p>
                {targetWorkstation.room_number && (
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    Room {targetWorkstation.room_number}
                  </p>
                )}
              </div>

              {targetEmployee && (
                <div>
                  <span className="text-sm text-neutral-500 dark:text-neutral-400">Assigned To</span>
                  <p className="text-neutral-900 dark:text-light font-medium">
                    {targetEmployee.name} {targetEmployee.surname}
                  </p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    {targetEmployee.position} • {targetEmployee.department}
                  </p>
                </div>
              )}

              <div>
                <span className="text-sm text-neutral-500 dark:text-neutral-400">Status</span>
                <div className="flex items-center space-x-2 mt-1">
                  <span
                    className={`px-3 py-1 text-xs font-bold rounded-full ${
                      targetWorkstation.status === 'occupied'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                        : targetWorkstation.status === 'vacant'
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                        : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                    }`}
                  >
                    {targetWorkstation.status}
                  </span>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    {targetWorkstation.type}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-700">
              <button
                onClick={() => navigate('/login')}
                className="w-full text-center text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Open in full map (login required)
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FloorMapViewer;
