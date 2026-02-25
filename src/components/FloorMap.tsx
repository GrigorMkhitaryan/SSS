import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useFloorMapState } from '../hooks/useFloorMapState';
import type { AppWorkstation } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { Building2, MapPin, Upload, X, Save, Settings, Eye, EyeOff, Search, Layers, Plus, Trash2, CreditCard as Edit, ZoomIn, ZoomOut, RotateCcw, AlertCircle, CheckCircle, HelpCircle, AlertTriangle, RotateCw, Minus, Tag, Navigation } from 'lucide-react';

// Constants for better maintainability
const MAP_DIMENSIONS = { width: 1400, height: 900 };
const MAP_CENTER = { x: MAP_DIMENSIONS.width / 2, y: MAP_DIMENSIONS.height / 2 };
const ZOOM_BOUNDS = { min: 0.5, max: 3, step: 0.1 };
const PIN_SIZE = 8;

// WorkstationPin interface for this component
interface WorkstationPin {
  id: string;
  floorMapId: string;
  workstationId?: string;
  x: number;
  y: number;
  color: string;
  size: number;
  label?: string;
  isVisible: boolean;
  workstationData?: {
    code: string;
    zone: string;
    floor: string;
    building: string;
    status: 'occupied' | 'vacant';
    assignedUser?: string;
    assignedTeam?: string;
    type: 'fixed' | 'shift-based';
    roomNumber?: string;
    roomType?: string;
    employeeCode?: string;
  };
  created_at: string;
  updated_at: string;
}

const FloorMap: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const {
    workstations,
    buildings,
    addWorkstation,
    updateWorkstation,
    deleteWorkstation,
    getBuildingName,
    getFloorMap,
    saveFloorMap,
    deleteFloorMap,
    getPdfMap,
    savePdfMap,
    deletePdfMap,
    getFloorMapZones,
    saveFloorMapZone,
    deleteFloorMapZone,
    getWorkstationPins,
    saveWorkstationPin,
    deleteWorkstationPin,
    dataEmitter
  } = useData();

  // Consolidated state management
  const { state: mapState, viewActions, pdfActions, generalActions } = useFloorMapState();
  
  // Map data state
  const [uploadedMap, setUploadedMap] = useState<string | null>(null);
  const [currentMapId, setCurrentMapId] = useState<string | null>(null);
  const [customPins, setCustomPins] = useState<WorkstationPin[]>([]);
  const [floorZones, setFloorZones] = useState<any[]>([]);
  
  // UI state
  const [searchTerm, setSearchTerm] = useState('');
  const [showZones, setShowZones] = useState(true);
  const [showPinLabels, setShowPinLabels] = useState(true);
  const [isInEditMode, setIsInEditMode] = useState(false);
  const [editingMode, setEditingMode] = useState<'none' | 'pins' | 'zones'>('none');
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(1);
  
  // Modal states
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showZoneModal, setShowZoneModal] = useState(false);
  const [showZoneEditModal, setShowZoneEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  
  // Message states
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  
  // Zone drawing state
  const [drawingZone, setDrawingZone] = useState<Array<{x: number; y: number}>>([]);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneColor, setNewZoneColor] = useState('#3B82F6');
  const [editingZone, setEditingZone] = useState<any | null>(null);
  
  // Pin interaction state
  const [draggedPin, setDraggedPin] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{x: number; y: number}>({x: 0, y: 0});
  const [selectedPin, setSelectedPin] = useState<string | null>(null);
  const [hoveredPin, setHoveredPin] = useState<string | null>(null);
  const [tempPinPosition, setTempPinPosition] = useState<{x: number; y: number} | null>(null);
  const [dragFromSidebar, setDragFromSidebar] = useState(false);
  const [isDraggingPin, setIsDraggingPin] = useState(false);

  // Refs
  const svgRef = useRef<SVGSVGElement>(null);

  // Get current building and floor data
  const selectedBuilding = mapState.view.selectedBuilding;
  const selectedFloor = mapState.view.selectedFloor;

  // Filter workstations based on current building/floor and search term
  const filteredWorkstations = useMemo(() => {
    return workstations.filter(ws => 
      ws.building === selectedBuilding &&
      ws.floor === selectedFloor &&
      (ws.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
       ws.zone.toLowerCase().includes(searchTerm.toLowerCase()) ||
       (ws.assignedUser && ws.assignedUser.toLowerCase().includes(searchTerm.toLowerCase())))
    );
  }, [workstations, selectedBuilding, selectedFloor, searchTerm]);

  // Separate placed and unplaced workstations
  const { placedPins, unplacedPins } = useMemo(() => {
    const placed = customPins.filter(pin => pin.floorMapId === currentMapId);
    const unplaced = filteredWorkstations.filter(ws => 
      !placed.some(pin => pin.workstationId === ws.id)
    );
    
    return { placedPins: placed, unplacedPins: unplaced };
  }, [filteredWorkstations, customPins, currentMapId]);

  // Load floor data when building/floor changes
  useEffect(() => {
    loadFloorData();
  }, [selectedBuilding, selectedFloor]);

  // Clear messages after timeout
  useEffect(() => {
    if (uploadError || uploadSuccess) {
      const timer = setTimeout(() => {
        setUploadError(null);
        setUploadSuccess(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [uploadError, uploadSuccess]);

  // Coordinate conversion helpers
  const getMapCoordinates = useCallback((clientX: number, clientY: number): { x: number; y: number } => {
    const svgElement = svgRef.current;
    if (!svgElement) return { x: 0, y: 0 };
    
    const rect = svgElement.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * MAP_DIMENSIONS.width;
    const y = ((clientY - rect.top) / rect.height) * MAP_DIMENSIONS.height;
    
    return {
      x: Math.max(0, Math.min(MAP_DIMENSIONS.width, x)),
      y: Math.max(0, Math.min(MAP_DIMENSIONS.height, y))
    };
  }, []);

  // Load floor data
  const loadFloorData = useCallback(async () => {
    try {
      generalActions.setLoading(true);
      generalActions.setError(null);
      
      const floorMap = await getFloorMap(selectedBuilding, selectedFloor);
      if (floorMap) {
        setUploadedMap(floorMap.map_data);
        setCurrentMapId(floorMap.id);
        
        const [zones, pins] = await Promise.all([
          getFloorMapZones(floorMap.id),
          getWorkstationPins(floorMap.id)
        ]);
        
        setFloorZones(zones);
        setCustomPins(pins.map(pin => ({
          id: pin.id,
          floorMapId: pin.floor_map_id,
          workstationId: pin.workstation_id,
          x: pin.x_position,
          y: pin.y_position,
          color: pin.pin_color,
          size: pin.pin_size,
          label: pin.label,
          isVisible: pin.is_visible,
          created_at: pin.created_at,
          updated_at: pin.updated_at
        })));
      } else {
        // Clear state when no map exists
        setUploadedMap(null);
        setCurrentMapId(null);
        setFloorZones([]);
        setCustomPins([]);
      }
    } catch (error) {
      console.error('Error loading floor data:', error);
      generalActions.setError('Failed to load floor data');
    } finally {
      generalActions.setLoading(false);
    }
  }, [selectedBuilding, selectedFloor, generalActions, getFloorMap, getFloorMapZones, getWorkstationPins]);

  // Handle pin drag start
  const handlePinDragStart = useCallback((e: React.MouseEvent, pin: WorkstationPin) => {
    if (!isInEditMode) return;
    
    e.stopPropagation();
    setDraggedPin(pin.id);
    setIsDraggingPin(true);
    
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left - pin.x * mapState.view.zoomLevel - mapState.view.panOffset.x,
        y: e.clientY - rect.top - pin.y * mapState.view.zoomLevel - mapState.view.panOffset.y
      });
    }
  }, [isInEditMode, mapState.view]);

  // Handle pin drag end
  const handlePinDragEnd = useCallback(async () => {
    if (!isDraggingPin || !draggedPin) return;
    
    try {
      // Find the updated pin from state
      const updatedPin = customPins.find(p => p.id === draggedPin);
      if (!updatedPin) return;
      
      // Save pin position to database
      await saveWorkstationPin({
        id: updatedPin.id,
        floor_map_id: updatedPin.floorMapId,
        workstation_id: updatedPin.workstationId,
        x_position: Math.round(updatedPin.x),
        y_position: Math.round(updatedPin.y),
        pin_color: updatedPin.color,
        pin_size: updatedPin.size,
        label: updatedPin.label,
        is_visible: updatedPin.isVisible,
        created_at: updatedPin.created_at,
        updated_at: new Date().toISOString()
      });
      
      // Update workstation position if linked
      if (updatedPin.workstationId) {
        await updateWorkstation(updatedPin.workstationId, { 
          x: updatedPin.x, 
          y: updatedPin.y 
        });
      }
      
      setUploadSuccess('Pin position updated successfully');
      console.log('✅ Pin position updated:', updatedPin.label);
      
    } catch (error) {
      console.error('Error updating pin position:', error);
      setUploadError('Failed to update pin position');
      
      // Reload pins to revert changes
      loadFloorData();
    } finally {
      setDraggedPin(null);
      setIsDraggingPin(false);
      setDragOffset({ x: 0, y: 0 });
    }
  }, [isDraggingPin, draggedPin, customPins, updateWorkstation, loadFloorData, saveWorkstationPin]);

  // Handle pin dragging
  const handlePinDrag = useCallback((e: React.MouseEvent) => {
    if (!isDraggingPin || !draggedPin) return;
    
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    // Calculate new position accounting for zoom, pan, and drag offset
    const newX = Math.round((e.clientX - rect.left - mapState.view.panOffset.x - dragOffset.x) / mapState.view.zoomLevel);
    const newY = Math.round((e.clientY - rect.top - mapState.view.panOffset.y - dragOffset.y) / mapState.view.zoomLevel);
    
    // Update pin position in state
    setCustomPins(prev => prev.map(pin => 
      pin.id === draggedPin 
        ? { ...pin, x: newX, y: newY }
        : pin
    ));
  }, [isDraggingPin, draggedPin, mapState.view, dragOffset]);

  // Handle workstation click to add pin
  const handleWorkstationClick = useCallback(async (workstation: AppWorkstation) => {
    if (!isInEditMode || !currentMapId) return;
    
    try {
      // Check if pin already exists
      const existingPin = customPins.find(pin => pin.workstationId === workstation.id);
      if (existingPin) {
        setUploadError('Workstation already has a position pin');
        return;
      }
      
      // Create new pin at center of map
      const newPin = {
        id: `pin-${Date.now()}`,
        floor_map_id: currentMapId,
        workstation_id: workstation.id,
        x_position: 200, // Default position
        y_position: 200,
        pin_color: workstation.status === 'occupied' ? '#DC2626' : '#10B981',
        pin_size: 8,
        label: workstation.code,
        is_visible: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      await saveWorkstationPin(newPin);
      
      // Reload pins to get the saved pin
      await loadFloorData();
      setUploadSuccess(`Pin added for workstation ${workstation.code}`);
      
    } catch (error) {
      console.error('❌ Failed to add workstation pin:', error);
      setUploadError('Failed to add workstation pin');
    }
  }, [isInEditMode, currentMapId, customPins, saveWorkstationPin, loadFloorData]);

  // Handle pin deletion
  const handlePinDelete = useCallback(async (pinId: string) => {
    if (!isInEditMode) return;
    
    try {
      await deleteWorkstationPin(pinId);
      await loadFloorData();
      setUploadSuccess('Workstation pin removed');
    } catch (error) {
      console.error('❌ Failed to delete pin:', error);
      setUploadError('Failed to remove workstation pin');
    }
  }, [isInEditMode, deleteWorkstationPin, loadFloorData]);

  // Handle file upload
  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploadError(null);
      generalActions.setLoading(true);

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const mapData = e.target?.result as string;
          
          const floorMapData = {
            buildingId: selectedBuilding,
            floorId: selectedFloor,
            mapType: file.type.includes('svg') ? 'svg' : 'png',
            mapData,
            fileName: file.name,
            uploadedBy: user?.name || 'Unknown'
          };

          const savedMap = await saveFloorMap(floorMapData);
          setUploadedMap(mapData);
          setCurrentMapId(savedMap.id);
          setUploadSuccess('Floor map uploaded successfully!');
          setShowUploadModal(false);
          
          // Reset transforms for new map
          viewActions.resetView();
          setScale(1);
          setRotation(0);
        } catch (error) {
          console.error('Error saving floor map:', error);
          setUploadError('Failed to save floor map');
        } finally {
          generalActions.setLoading(false);
        }
      };

      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading file:', error);
      setUploadError('Failed to upload file');
      generalActions.setLoading(false);
    }
  }, [selectedBuilding, selectedFloor, user, generalActions, viewActions, saveFloorMap]);

  // Zone creation handlers
  const handleZoneDoubleClick = useCallback(() => {
    if (drawingZone.length >= 3) {
      setShowZoneModal(true);
    }
  }, [drawingZone]);

  const saveNewZone = useCallback(async () => {
    try {
      if (!currentMapId || drawingZone.length < 3 || !newZoneName.trim()) {
        setUploadError('Invalid zone data or map not available');
        return;
      }

      const zone = {
        id: uuidv4(),
        floor_map_id: currentMapId,
        building_id: selectedBuilding,
        floor_id: selectedFloor,
        zone_name: newZoneName,
        zone_color: newZoneColor,
        coordinates: drawingZone,
        zone_type: 'department',
        is_highlighted: false,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      await saveFloorMapZone(zone);
      setFloorZones(prev => [...prev, zone]);
      setDrawingZone([]);
      setNewZoneName('');
      setNewZoneColor('#3B82F6');
      setShowZoneModal(false);
      setUploadSuccess('Zone created successfully!');
    } catch (error) {
      console.error('Error saving zone:', error);
      setUploadError('Failed to save zone');
    }
  }, [currentMapId, drawingZone, newZoneName, newZoneColor, selectedBuilding, selectedFloor, saveFloorMapZone]);

  // Handle zone editing
  const handleZoneEdit = useCallback((zone: any) => {
    setEditingZone(zone);
    setNewZoneName(zone.zone_name);
    setNewZoneColor(zone.zone_color);
    setShowZoneEditModal(true);
  }, []);

  const saveEditedZone = useCallback(async () => {
    try {
      if (!editingZone || !newZoneName.trim()) return;

      const updatedZone = {
        ...editingZone,
        zone_name: newZoneName,
        zone_color: newZoneColor,
        updated_at: new Date().toISOString()
      };

      await saveFloorMapZone(updatedZone);
      setFloorZones(prev => prev.map(z => z.id === editingZone.id ? updatedZone : z));
      setEditingZone(null);
      setNewZoneName('');
      setNewZoneColor('#3B82F6');
      setShowZoneEditModal(false);
      setUploadSuccess('Zone updated successfully!');
    } catch (error) {
      console.error('Error updating zone:', error);
      setUploadError('Failed to update zone');
    }
  }, [editingZone, newZoneName, newZoneColor, saveFloorMapZone]);

  // Delete zone
  const deleteZone = useCallback(async (zoneId: string) => {
    try {
      await deleteFloorMapZone(zoneId);
      setFloorZones(prev => prev.filter(z => z.id !== zoneId));
      setUploadSuccess('Zone deleted successfully!');
    } catch (error) {
      console.error('Error deleting zone:', error);
      setUploadError('Failed to delete zone');
    }
  }, [deleteFloorMapZone]);

  // Delete pin
  const deletePin = useCallback(async (pinId: string) => {
    try {
      await deleteWorkstationPin(pinId);
      setCustomPins(prev => prev.filter(p => p.id !== pinId));
      setUploadSuccess('Pin removed successfully!');
    } catch (error) {
      console.error('Error deleting pin:', error);
      setUploadError('Failed to delete pin');
    }
  }, [deleteWorkstationPin]);

  // Handle pin click
  const handlePinClick = useCallback((pinId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (isInEditMode) {
      setSelectedPin(selectedPin === pinId ? null : pinId);
    }
  }, [isInEditMode, selectedPin]);

  // Handle drop on map
  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    
    try {
      const workstationId = e.dataTransfer.getData('text/plain');
      const workstation = workstations.find(ws => ws.id === workstationId);
      
      if (!workstation) return;
      
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      // Ensure we have a valid floor map ID
      let floorMapId = currentMapId;
      if (!floorMapId) {
        // Create a new floor map entry if none exists
        const newFloorMapId = uuidv4();
        const floorMapData = {
          buildingId: selectedBuilding,
          floorId: selectedFloor,
          mapType: 'svg',
          mapData: uploadedMap || '<svg></svg>',
          fileName: 'generated-map.svg',
          uploadedBy: user?.name || 'System'
        };
        
        const savedMap = await saveFloorMap(floorMapData);
        setCurrentMapId(savedMap.id);
        floorMapId = savedMap.id;
      }
      
      // Calculate position accounting for zoom and pan
      const x = Math.round((e.clientX - rect.left - mapState.view.panOffset.x) / mapState.view.zoomLevel);
      const y = Math.round((e.clientY - rect.top - mapState.view.panOffset.y) / mapState.view.zoomLevel);
      
      // Create new pin
      const newPin = {
        id: uuidv4(),
        floor_map_id: floorMapId,
        workstation_id: workstation.id,
        x_position: x,
        y_position: y,
        pin_color: workstation.status === 'occupied' ? '#EF4444' : '#10B981',
        pin_size: 12,
        label: workstation.code,
        is_visible: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      // Save pin and update local state
      await saveWorkstationPin(newPin);
      
      // Update workstation position in database
      await updateWorkstation(workstation.id, { x, y });
      
      // Reload floor data to get updated pins
      await loadFloorData();
      
      setUploadSuccess(`Pin created for ${workstation.code}`);
      console.log('✅ Pin created and saved:', newPin.label);
      
    } catch (error) {
      console.error('Error creating pin:', error);
      setUploadError('Failed to create workstation pin');
    }
  }, [workstations, mapState.view, updateWorkstation, currentMapId, selectedBuilding, selectedFloor, uploadedMap, user, saveFloorMap, saveWorkstationPin, loadFloorData]);

  // Handle SVG click for adding pins or drawing zones
  const handleSvgClick = useCallback(async (event: React.MouseEvent<SVGSVGElement>) => {
    if (!isInEditMode || draggedPin || dragFromSidebar) return;
    
    const { x, y } = getMapCoordinates(event.clientX, event.clientY);
    
    if (editingMode === 'pins') {
      // Generate unique workstation code
      const existingCodes = new Set([
        ...workstations.map(ws => ws.code),
        ...customPins.map(pin => pin.workstationData?.code).filter(Boolean)
      ]);
      
      let counter = 1;
      let code: string;
      do {
        code = `${selectedBuilding.toUpperCase()}-${selectedFloor.toUpperCase()}-${String.fromCharCode(65 + (counter % 26))}${String(counter).padStart(3, '0')}`;
        counter++;
      } while (existingCodes.has(code) && counter < 1000);
      
      const newWorkstation: Omit<AppWorkstation, 'id'> = {
        code,
        x: Math.round(x - 30),
        y: Math.round(y - 20),
        width: 60,
        height: 40,
        zone: 'A',
        floor: selectedFloor,
        building: selectedBuilding,
        status: 'vacant',
        type: 'fixed'
      };
      
      try {
        await addWorkstation(newWorkstation);
        setUploadSuccess('Workstation added successfully!');
      } catch (error) {
        console.error('Error adding workstation:', error);
        setUploadError('Failed to create workstation');
      }
    } else if (editingMode === 'zones') {
      setDrawingZone(prev => [...prev, { x: Math.round(x), y: Math.round(y) }]);
    }
  }, [isInEditMode, editingMode, draggedPin, dragFromSidebar, getMapCoordinates, selectedBuilding, selectedFloor, workstations, customPins, addWorkstation]);

  // Handle mouse move for dragging
  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    if (draggedPin) {
      const { x, y } = getMapCoordinates(event.clientX, event.clientY);
      setTempPinPosition({ x, y });
    }
  }, [draggedPin, getMapCoordinates]);

  // Handle mouse up for dropping pin
  const handleMouseUp = useCallback(async () => {
    if (draggedPin && tempPinPosition) {
      try {
        // Find the updated pin from state
        const updatedPin = customPins.find(p => p.id === draggedPin);
        if (updatedPin) {
          const newPin = {
            ...updatedPin,
            x: tempPinPosition.x,
            y: tempPinPosition.y
          };
          
          await saveWorkstationPin({
            id: newPin.id,
            floor_map_id: newPin.floorMapId,
            workstation_id: newPin.workstationId,
            x_position: Math.round(newPin.x),
            y_position: Math.round(newPin.y),
            pin_color: newPin.color,
            pin_size: newPin.size,
            label: newPin.label,
            is_visible: newPin.isVisible,
            created_at: newPin.created_at,
            updated_at: new Date().toISOString()
          });
          
          setCustomPins(prev => prev.map(p => p.id === draggedPin ? newPin : p));
          setUploadSuccess('Pin position updated');
        }
      } catch (error) {
        console.error('Error updating pin position:', error);
        setUploadError('Failed to update pin position');
        
        // Reload pins to revert changes
        loadFloorData();
      }
    }
    
    setDraggedPin(null);
    setTempPinPosition(null);
    setDragOffset({ x: 0, y: 0 });
  }, [draggedPin, tempPinPosition, customPins, saveWorkstationPin, loadFloorData]);

  // Delete uploaded map
  const deleteUploadedMap = useCallback(async () => {
    try {
      if (uploadedMap) {
        await deleteFloorMap(selectedBuilding, selectedFloor);
        
        if (mapState.pdf.pdfUrl) {
          await deletePdfMap(selectedBuilding, selectedFloor);
        }
      }
      
      // Clear all state
      setUploadedMap(null);
      setCurrentMapId(null);
      setCustomPins([]);
      setFloorZones([]);
      setDrawingZone([]);
      setEditingMode('none');
      setIsInEditMode(false);
      setShowDeleteConfirm(false);
      pdfActions.resetPdfState();
      viewActions.resetView();
      setScale(1);
      setRotation(0);
      
      setUploadSuccess('Map deleted successfully');
    } catch (error) {
      console.error('Error deleting map:', error);
      setUploadError('Failed to delete map');
    }
  }, [uploadedMap, selectedBuilding, selectedFloor, mapState.pdf.pdfUrl, pdfActions, viewActions, deleteFloorMap, deletePdfMap]);

  // Zoom controls
  const handleZoomIn = useCallback(() => {
    const newZoom = Math.min(ZOOM_BOUNDS.max, mapState.view.zoomLevel + ZOOM_BOUNDS.step);
    viewActions.setZoomLevel(newZoom);
    setScale(prev => Math.min(prev * 1.2, 3));
  }, [mapState.view.zoomLevel, viewActions]);

  const handleZoomOut = useCallback(() => {
    const newZoom = Math.max(ZOOM_BOUNDS.min, mapState.view.zoomLevel - ZOOM_BOUNDS.step);
    viewActions.setZoomLevel(newZoom);
    setScale(prev => Math.max(prev / 1.2, 0.3));
  }, [mapState.view.zoomLevel, viewActions]);

  const handleResetView = useCallback(() => {
    setScale(1);
    setRotation(0);
    viewActions.resetView();
  }, [viewActions]);

  // Rotation controls
  const handleRotateLeft = useCallback(() => {
    setRotation(prev => prev - 15);
  }, []);

  const handleRotateRight = useCallback(() => {
    setRotation(prev => prev + 15);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-primary-50 to-accent-50 dark:from-neutral-800 dark:to-neutral-700 p-6 rounded-xl border border-gray-200 dark:border-neutral-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center shadow-lg">
              <MapPin className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-heading text-gray-900 dark:text-white">Interactive Floor Map</h1>
              <p className="text-gray-600 dark:text-gray-300 font-text">
                Visualize and manage workstation layouts with interactive floor plans
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Controls Section */}
      <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          
          {/* Left Section - Navigation */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex items-center space-x-2">
              <Building2 className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Building:</label>
              <select
                value={selectedBuilding}
                onChange={(e) => viewActions.setSelectedBuilding(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              >
                {buildings.map((building) => (
                  <option key={building.id} value={building.id}>
                    {building.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <Navigation className="w-5 h-5 text-secondary-600 dark:text-secondary-400" />
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Floor:</label>
              <select
                value={selectedFloor}
                onChange={(e) => viewActions.setSelectedFloor(e.target.value)}
                className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              >
                <option value="fm1">Floor M1</option>
                <option value="f1">Floor 1</option>
                <option value="f2">Floor 2</option>
                <option value="f3">Floor 3</option>
                <option value="f4">Floor 4</option>
                <option value="f5">Floor 5</option>
              </select>
            </div>
          </div>

          {/* Center Section - View Controls */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={handleZoomOut}
              className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            
            <div className="px-3 py-2 bg-gray-50 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium min-w-[60px] text-center">
              {Math.round(mapState.view.zoomLevel * 100)}%
            </div>
            
            <button
              onClick={handleZoomIn}
              className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            
            <div className="w-px h-6 bg-gray-300 dark:bg-neutral-600 mx-2"></div>
            
            <button
              onClick={handleResetView}
              className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              title="Reset View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Right Section - Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowZones(!showZones)}
              className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
                showZones 
                  ? 'bg-primary-600 text-white hover:bg-primary-700'
                  : 'bg-gray-100 text-gray-800 dark:bg-neutral-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-600'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Zones</span>
            </button>

            <button
              onClick={() => setShowPinLabels(!showPinLabels)}
              className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
                showPinLabels 
                  ? 'bg-secondary-600 text-white hover:bg-secondary-700'
                  : 'bg-gray-100 text-gray-800 dark:bg-neutral-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-600'
              }`}
            >
              <Tag className="w-4 h-4" />
              <span>Labels</span>
            </button>

            {hasPermission('manage-workstations') && (
              <button
                onClick={() => setIsInEditMode(!isInEditMode)}
                className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
                  isInEditMode 
                    ? 'bg-orange-600 text-white hover:bg-orange-700'
                    : 'bg-gray-100 text-gray-800 dark:bg-neutral-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-600'
                }`}
              >
                <Edit className="w-4 h-4" />
                <span>Edit Mode</span>
              </button>
            )}

            <button
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Plan</span>
            </button>

            <button
              onClick={() => setShowHelp(true)}
              className="p-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              title="Help & Instructions"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {uploadError && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{uploadError}</span>
          <button
            onClick={() => setUploadError(null)}
            className="ml-auto text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {uploadSuccess && (
        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-green-800 dark:text-green-300">{uploadSuccess}</span>
          <button
            onClick={() => setUploadSuccess(null)}
            className="ml-auto text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Edit Mode Instructions */}
      {isInEditMode && (
        <div className="bg-gradient-to-r from-orange-50 to-yellow-50 dark:from-orange-900/20 dark:to-yellow-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-6 animate-slideDown">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center">
              <Edit className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-lg font-semibold text-orange-900 dark:text-orange-200">Edit Mode Active</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-orange-800 dark:text-orange-300">
            <div className="space-y-2">
              <p><strong>Pin Management:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Drag workstations from sidebar to map to place pins</li>
                <li>Click and drag existing pins to reposition them</li>
                <li>Click pins to select, then use delete button to remove</li>
              </ul>
            </div>
            <div className="space-y-2">
              <p><strong>Zone Management:</strong></p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Use "Draw Zones" mode to create new zones</li>
                <li>Click multiple points to define zone boundaries</li>
                <li>Double-click to finish drawing a zone</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Main Floor Map Container */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">
        <div className="flex h-[600px]">
          
          {/* Sidebar - Workstation List */}
          <div className="w-80 border-r border-gray-200 dark:border-neutral-700 flex flex-col">
            {/* Search Bar */}
            <div className="p-4 border-b border-gray-200 dark:border-neutral-700">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Search workstations..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>

            {/* Sidebar Content */}
            <div className="flex-1 overflow-y-auto">
              <div className="p-4 space-y-6">
                
                {/* Available Pins Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Available Pins ({unplacedPins.length})
                    </h3>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Drag to place</span>
                    </div>
                  </div>
                  
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {unplacedPins.map((ws) => (
                      <div
                        key={ws.id}
                        draggable={isInEditMode}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', ws.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        className={`p-2 border border-gray-200 dark:border-neutral-700 rounded-lg hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors ${
                          isInEditMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                        }`}
                        title={isInEditMode ? "Drag to map to place pin" : "Click to view details"}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">
                                {ws.code}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                Zone {ws.zone} • {ws.status}
                              </p>
                            </div>
                          </div>
                          {ws.assignedUser && (
                            <p className="text-xs text-gray-600 dark:text-gray-300 truncate max-w-16">
                              {ws.assignedUser}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {unplacedPins.length === 0 && (
                      <div className="text-center py-4">
                        <CheckCircle className="w-8 h-8 mx-auto text-green-500 mb-2" />
                        <p className="text-sm text-gray-500 dark:text-gray-400">All pins placed</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Placed Pins Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Placed Pins ({placedPins.length})
                    </h3>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">On map</span>
                    </div>
                  </div>
                  
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {placedPins.map((pin) => (
                      <div
                        key={pin.id}
                        className="p-2 border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors cursor-pointer"
                        onClick={() => {
                          // Focus on pin in map
                          viewActions.setPanOffset({ x: -pin.x + MAP_CENTER.x, y: -pin.y + MAP_CENTER.y });
                          viewActions.setZoomLevel(2);
                          generalActions.setSelectedWorkstation(pin.workstationId || null);
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">
                                {pin.label || pin.workstationData?.code}
                              </p>
                              <p className="text-xs text-green-600 dark:text-green-400">
                                Position: ({Math.round(pin.x)}, {Math.round(pin.y)})
                              </p>
                            </div>
                          </div>
                          {isInEditMode && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deletePin(pin.id);
                              }}
                              className="p-1 text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200 transition-colors"
                              title="Remove pin"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    
                    {placedPins.length === 0 && (
                      <div className="text-center py-4">
                        <MapPin className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                        <p className="text-sm text-gray-500 dark:text-gray-400">No pins placed yet</p>
                        {isInEditMode && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            Drag workstations to map to place pins
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* All Workstations Reference Section */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      All Workstations ({filteredWorkstations.length})
                    </h3>
                    <span className="text-xs text-gray-500 dark:text-gray-400">Reference only</span>
                  </div>
                  
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {filteredWorkstations.map((workstation) => (
                      <div
                        key={workstation.id}
                        className="p-2 border border-gray-100 dark:border-neutral-700 rounded text-xs hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className={`w-2 h-2 rounded-full ${
                              workstation.status === 'occupied' ? 'bg-red-500' : 'bg-green-500'
                            }`}></div>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {workstation.code}
                            </span>
                          </div>
                          <span className="text-gray-500 dark:text-gray-400">
                            Zone {workstation.zone}
                          </span>
                        </div>
                        {workstation.assignedUser && (
                          <p className="text-gray-600 dark:text-gray-400 mt-1 truncate">
                            {workstation.assignedUser}
                          </p>
                        )}
                      </div>
                    ))}
                    
                    {filteredWorkstations.length === 0 && (
                      <div className="text-center py-4">
                        <p className="text-xs text-gray-500 dark:text-gray-400">No workstations found</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Edit Mode Instructions */}
                {isInEditMode && (
                  <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
                    <h4 className="text-sm font-medium text-orange-900 dark:text-orange-200 mb-2">
                      Pin Management
                    </h4>
                    <ul className="text-xs text-orange-800 dark:text-orange-300 space-y-1">
                      <li>• Drag pins from "Available Pins" to map</li>
                      <li>• Click and drag placed pins to move them</li>
                      <li>• Use trash icon to remove pins</li>
                      <li>• Click on placed pins to focus on map</li>
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Map Area */}
          <div className="flex-1 relative bg-gray-50 dark:bg-neutral-900">
            {mapState.loading && (
              <div className="absolute inset-0 bg-white/50 dark:bg-neutral-800/50 flex items-center justify-center z-10">
                <div className="text-center">
                  <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-gray-600 dark:text-gray-400">Loading floor map...</p>
                </div>
              </div>
            )}

            {/* Map Controls */}
            <div className="absolute top-4 right-4 bg-white dark:bg-neutral-800 rounded-lg shadow-lg border border-gray-200 dark:border-neutral-700 p-2 space-y-2 z-10">
              <div className="text-xs font-medium text-gray-600 dark:text-gray-400 text-center mb-2">Map Controls</div>
              
              {/* Zoom Controls */}
              <div className="flex flex-col space-y-1">
                <button
                  onClick={handleZoomIn}
                  className="px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                  title="Zoom In"
                >
                  Zoom In
                </button>
                <button
                  onClick={handleZoomOut}
                  className="px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                  title="Zoom Out"
                >
                  Zoom Out
                </button>
              </div>

              {/* Rotation Controls */}
              <div className="flex flex-col space-y-1">
                <button
                  onClick={handleRotateLeft}
                  className="px-3 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors text-sm font-medium"
                  title="Rotate Left"
                >
                  ↺ Left
                </button>
                <button
                  onClick={handleRotateRight}
                  className="px-3 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors text-sm font-medium"
                  title="Rotate Right"
                >
                  ↻ Right
                </button>
              </div>

              {/* Reset View */}
              <button
                onClick={handleResetView}
                className="w-full px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm font-medium"
                title="Reset View"
              >
                Reset View
              </button>

              {/* Current Values Display */}
              <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1 pt-2 border-t border-gray-200 dark:border-neutral-600">
                <div>Zoom: {Math.round(scale * 100)}%</div>
                <div>Rotation: {rotation}°</div>
              </div>
            </div>

            {!uploadedMap ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <Building2 className="w-16 h-16 mx-auto text-gray-400 dark:text-gray-500 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Floor Plan</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Upload a floor plan to visualize workstation layouts
                  </p>
                  <button
                    onClick={() => setShowUploadModal(true)}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2 mx-auto"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Floor Plan</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative w-full h-full overflow-hidden">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${MAP_DIMENSIONS.width} ${MAP_DIMENSIONS.height}`}
                  className="w-full h-full cursor-crosshair"
                  onClick={handleSvgClick}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onDoubleClick={handleZoneDoubleClick}
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  style={{
                    transform: `scale(${scale}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center',
                    transition: 'transform 0.3s ease'
                  }}
                >
                  {/* Background Map */}
                  <g>
                    <image
                      href={uploadedMap}
                      x="0"
                      y="0"
                      width={MAP_DIMENSIONS.width}
                      height={MAP_DIMENSIONS.height}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>

                  {/* Zones */}
                  {showZones && floorZones.map((zone) => (
                    <g key={zone.id}>
                      {zone.coordinates && zone.coordinates.length > 2 && (
                        <polygon
                          points={zone.coordinates.map((coord: any) => `${coord.x},${coord.y}`).join(' ')}
                          fill={zone.zone_color}
                          fillOpacity="0.3"
                          stroke={zone.zone_color}
                          strokeWidth="2"
                          className={`cursor-pointer hover:fill-opacity-40 ${
                            isInEditMode ? 'stroke-dasharray-4' : ''
                          }`}
                          onClick={(e) => {
                            if (isInEditMode) {
                              e.stopPropagation();
                              handleZoneEdit(zone);
                            }
                          }}
                        />
                      )}
                      {showPinLabels && (
                        <text
                          x={zone.coordinates && zone.coordinates.length > 0 ? 
                            zone.coordinates.reduce((sum: number, coord: any) => sum + coord.x, 0) / zone.coordinates.length : 0}
                          y={zone.coordinates && zone.coordinates.length > 0 ? 
                            zone.coordinates.reduce((sum: number, coord: any) => sum + coord.y, 0) / zone.coordinates.length : 0}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize="12"
                          fill={zone.zone_color}
                          fontWeight="bold"
                          className="pointer-events-none"
                        >
                          {zone.zone_name}
                        </text>
                      )}
                    </g>
                  ))}

                  {/* Custom Pins */}
                  {placedPins.map((pin) => {
                    const isBeingDragged = draggedPin === pin.id;
                    const displayX = isBeingDragged && tempPinPosition ? tempPinPosition.x : pin.x;
                    const displayY = isBeingDragged && tempPinPosition ? tempPinPosition.y : pin.y;
                    
                    return (
                      <g key={pin.id}>
                        <circle
                          cx={displayX}
                          cy={displayY}
                          r={selectedPin === pin.id ? 16 : 12}
                          fill={pin.color}
                          stroke="#ffffff"
                          strokeWidth="2"
                          className={`cursor-pointer transition-all duration-200 ${
                            selectedPin === pin.id 
                              ? 'stroke-blue-500 stroke-3' 
                              : 'hover:stroke-gray-200'
                          } ${isInEditMode ? 'cursor-move' : 'cursor-pointer'}`}
                          onClick={(e) => handlePinClick(pin.id, e)}
                          onMouseDown={(e) => isInEditMode && handlePinDragStart(e, pin)}
                          onMouseEnter={() => setHoveredPin(pin.id)}
                          onMouseLeave={() => setHoveredPin(null)}
                          style={{
                            filter: selectedPin === pin.id 
                              ? 'drop-shadow(0 0 8px rgba(59, 130, 246, 0.8))' 
                              : 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.3))'
                          }}
                        />
                        
                        {/* Pin Label */}
                        {showPinLabels && pin.label && (
                          <text
                            x={displayX}
                            y={displayY + 20}
                            textAnchor="middle"
                            dominantBaseline="hanging"
                            className="text-xs font-medium fill-gray-900 dark:fill-white pointer-events-none"
                            style={{ 
                              userSelect: 'none',
                              fontSize: `${12 / scale}px`
                            }}
                          >
                            {pin.label}
                          </text>
                        )}
                        
                        {isInEditMode && selectedPin === pin.id && (
                          <circle
                            cx={displayX}
                            cy={displayY}
                            r={16}
                            fill="none"
                            stroke="#3B82F6"
                            strokeWidth="2"
                            strokeDasharray="4,4"
                            className="animate-pulse pointer-events-none"
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Drawing Zone Preview */}
                  {drawingZone.length > 0 && (
                    <g>
                      <polyline
                        points={drawingZone.map(point => `${point.x},${point.y}`).join(' ')}
                        fill="none"
                        stroke={newZoneColor}
                        strokeWidth="2"
                        strokeDasharray="5,5"
                      />
                      {drawingZone.map((point, index) => (
                        <circle
                          key={index}
                          cx={point.x}
                          cy={point.y}
                          r="4"
                          fill={newZoneColor}
                        />
                      ))}
                      {drawingZone.length >= 3 && (
                        <text
                          x={drawingZone[drawingZone.length - 1].x + 10}
                          y={drawingZone[drawingZone.length - 1].y}
                          fontSize="12"
                          fill={newZoneColor}
                          className="pointer-events-none"
                        >
                          Double-click to finish
                        </text>
                      )}
                    </g>
                  )}
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Mode Controls */}
      {isInEditMode && (
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">Edit Mode Controls</h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setEditingMode(editingMode === 'pins' ? 'none' : 'pins')}
                  className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
                    editingMode === 'pins' 
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-100 text-gray-800 dark:bg-neutral-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-600'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                  <span>Add Pins</span>
                </button>
                
                <button
                  onClick={() => setEditingMode(editingMode === 'zones' ? 'none' : 'zones')}
                  className={`px-3 py-2 rounded-lg text-sm transition-colors flex items-center space-x-2 ${
                    editingMode === 'zones' 
                      ? 'bg-green-600 text-white hover:bg-green-700'
                      : 'bg-gray-100 text-gray-800 dark:bg-neutral-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-neutral-600'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>Draw Zones</span>
                </button>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              {selectedPin && (
                <button
                  onClick={() => deletePin(selectedPin)}
                  className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Pin</span>
                </button>
              )}
              
              {drawingZone.length > 0 && (
                <button
                  onClick={() => setDrawingZone([])}
                  className="px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Clear Zone
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Zone Creation Modal */}
      {showZoneModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create Zone</h2>
              <button
                onClick={() => {
                  setShowZoneModal(false);
                  setDrawingZone([]);
                  setNewZoneName('');
                  setNewZoneColor('#3B82F6');
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zone Name
                </label>
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Enter zone name..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zone Color
                </label>
                <input
                  type="color"
                  value={newZoneColor}
                  onChange={(e) => setNewZoneColor(e.target.value)}
                  className="w-full h-10 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => {
                  setShowZoneModal(false);
                  setDrawingZone([]);
                  setNewZoneName('');
                  setNewZoneColor('#3B82F6');
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveNewZone}
                disabled={!newZoneName.trim() || drawingZone.length < 3}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <Save className="w-4 h-4" />
                <span>Create Zone</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zone Edit Modal */}
      {showZoneEditModal && editingZone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Edit Zone</h2>
              <button
                onClick={() => {
                  setShowZoneEditModal(false);
                  setEditingZone(null);
                  setNewZoneName('');
                  setNewZoneColor('#3B82F6');
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zone Name
                </label>
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zone Color
                </label>
                <input
                  type="color"
                  value={newZoneColor}
                  onChange={(e) => setNewZoneColor(e.target.value)}
                  className="w-full h-10 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => deleteZone(editingZone.id)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
              <button
                onClick={() => {
                  setShowZoneEditModal(false);
                  setEditingZone(null);
                  setNewZoneName('');
                  setNewZoneColor('#3B82F6');
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveEditedZone}
                disabled={!newZoneName.trim()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <Save className="w-4 h-4" />
                <span>Update Zone</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Upload Floor Plan</h2>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select Floor Plan File
                </label>
                <input
                  type="file"
                  accept="image/svg+xml,image/png,image/jpeg"
                  onChange={handleFileUpload}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Supported formats: SVG, PNG, JPEG
                </p>
              </div>

              {uploadedMap && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                    <span className="text-sm text-yellow-800 dark:text-yellow-300">
                      Uploading a new plan will replace the existing one
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Floor Map Help</h2>
              <button
                onClick={() => setShowHelp(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Getting Started</h3>
                <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-2 list-disc list-inside">
                  <li>Upload a floor plan image (SVG, PNG, or JPEG) to get started</li>
                  <li>Use the building and floor selectors to navigate between different areas</li>
                  <li>Toggle zones and labels on/off for better visibility</li>
                  <li>Click on workstations in the sidebar to locate them on the map</li>
                </ul>
              </div>

              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Navigation Controls</h3>
                <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-2 list-disc list-inside">
                  <li>Use zoom in/out buttons to adjust the view scale</li>
                  <li>Click "Reset View" to return to the default zoom and position</li>
                  <li>Drag the map to pan around large floor plans</li>
                </ul>
              </div>

              {hasPermission('manage-workstations') && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-3">Edit Mode</h3>
                  <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-2 list-disc list-inside">
                    <li>Enable Edit Mode to add, move, or modify workstations</li>
                    <li>Drag workstations from the sidebar to place pins on the map</li>
                    <li>Click and drag existing pins to reposition them</li>
                    <li>Use the delete button to remove selected pins</li>
                  </ul>
                </div>
              )}
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowHelp(false)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FloorMap;