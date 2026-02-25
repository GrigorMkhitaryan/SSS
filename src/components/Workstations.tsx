import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import type { AppWorkstation, AppUser } from '../types';
import { columnMapping } from '../types';
import { Building2, Users, MapPin, Plus, CreditCard as Edit, Trash2, X, Search, Filter, Download, Upload, Save, AlertCircle, CheckCircle, User as UserIcon, Eye, Home, Check, Square, CheckSquare, Shield, Link, Unlink, ArrowRight, Settings, MoreHorizontal } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const Workstations: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const {
    workstations,
    employees,
    buildings,
    setWorkstations,
    addWorkstation,
    updateWorkstation,
    deleteWorkstation,
    updateWorkstationStatus,
    assignEmployeeToWorkstation,
    unassignEmployeeFromWorkstation,
    updateEmployee,
    getBuildingName,
    isUserAssignedToFloor,
    dataEmitter,
    setEmployees
  } = useData();

  // State management
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingWorkstation, setEditingWorkstation] = useState<AppWorkstation | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState<string | null>(null);
  const [showWorkstationDetails, setShowWorkstationDetails] = useState<AppWorkstation | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importData, setImportData] = useState<any[]>([]);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [accessibleFloors, setAccessibleFloors] = useState<Array<{buildingId: string, floorId: string}>>([]);
  const [selectedWorkstations, setSelectedWorkstations] = useState<Set<string>>(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [filters, setFilters] = useState({
    building: '',
    floor: '',
    zone: '',
    status: '',
    roomType: '',
    assignmentStatus: '' // 'assigned', 'unassigned', 'all'
  });

  // Form state
  const [formData, setFormData] = useState({
    code: '',
    building: 'building-1',
    floor: 'fm1',
    zone: 'z1',
    x: 100,
    y: 100,
    width: 60,
    height: 40,
    roomNumber: '',
    roomType: '',
    type: 'fixed' as 'fixed' | 'shift-based',
    assignedEmployees: [] as string[]
  });

  // Messages
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Data change handler
  const handleDataChange = useCallback(() => {
    setLastUpdate(Date.now());
  }, []);

  // Event listener setup
  useEffect(() => {
    const events = ['dataChanged', 'workstationsUpdated', 'employeesUpdated', 'employeeAssigned', 'employeeUnassigned'];
    events.forEach(event => dataEmitter.on(event, handleDataChange));
    return () => events.forEach(event => dataEmitter.off(event, handleDataChange));
  }, [dataEmitter, handleDataChange]);

  // Calculate accessible floors for receptionist
  useEffect(() => {
    if (user?.role === 'receptionist' && user?.id) {
      const floors: Array<{buildingId: string, floorId: string}> = [];
      const allFloors = [...new Set(workstations.map(ws => `${ws.building}-${ws.floor}`))];
      
      allFloors.forEach(floorKey => {
        const [buildingId, floorId] = floorKey.split('-');
        if (isUserAssignedToFloor(user.id, buildingId, floorId)) {
          floors.push({ buildingId, floorId });
        }
      });
      
      setAccessibleFloors(floors);
    } else {
      setAccessibleFloors([]);
    }
  }, [user, workstations, isUserAssignedToFloor]);

  // Filter workstations based on user role and permissions
  const accessibleWorkstations = useMemo(() => {
    if (user?.role === 'receptionist' && accessibleFloors.length > 0) {
      return workstations.filter(ws => 
        accessibleFloors.some(floor => 
          floor.buildingId === ws.building && floor.floorId === ws.floor
        )
      );
    }
    return workstations;
  }, [workstations, user?.role, accessibleFloors, lastUpdate]);

  // Get employees assigned to workstations
  const getWorkstationEmployees = useCallback((workstationId: string): AppUser[] => {
    const workstation = workstations.find(ws => ws.id === workstationId);
    if (!workstation) return [];
    
    return employees.filter(emp => emp.assignedSeat === workstation.code);
  }, [workstations, employees, lastUpdate]);

  // Get available employees for assignment
  const getAvailableEmployees = useCallback((): AppUser[] => {
    if (user?.role === 'receptionist' && accessibleFloors.length > 0) {
      // For receptionist, only show employees they can manage
      return employees.filter(emp => !emp.assignedSeat);
    }
    return employees.filter(emp => !emp.assignedSeat);
  }, [employees, user?.role, accessibleFloors, lastUpdate]);

  // Filtered and searched workstations
  const displayWorkstations = useMemo(() => {
    let filtered = accessibleWorkstations;

    // Apply filters
    if (filters.building) {
      filtered = filtered.filter(ws => ws.building === filters.building);
    }
    if (filters.floor) {
      filtered = filtered.filter(ws => ws.floor === filters.floor);
    }
    if (filters.zone) {
      filtered = filtered.filter(ws => ws.zone === filters.zone);
    }
    if (filters.status) {
      filtered = filtered.filter(ws => ws.status === filters.status);
    }
    if (filters.roomType) {
      filtered = filtered.filter(ws => ws.roomType === filters.roomType);
    }
    if (filters.assignmentStatus) {
      if (filters.assignmentStatus === 'assigned') {
        filtered = filtered.filter(ws => getWorkstationEmployees(ws.id).length > 0);
      } else if (filters.assignmentStatus === 'unassigned') {
        filtered = filtered.filter(ws => getWorkstationEmployees(ws.id).length === 0);
      }
    }

    // Apply search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(ws => 
        ws.code.toLowerCase().includes(term) ||
        ws.roomNumber?.toLowerCase().includes(term) ||
        ws.roomType?.toLowerCase().includes(term) ||
        getBuildingName(ws.building).toLowerCase().includes(term) ||
        ws.floor.toLowerCase().includes(term) ||
        ws.zone.toLowerCase().includes(term) ||
        getWorkstationEmployees(ws.id).some(emp => 
          `${emp.name} ${emp.surname}`.toLowerCase().includes(term) ||
          emp.employeeCode.toLowerCase().includes(term)
        )
      );
    }

    return filtered;
  }, [accessibleWorkstations, filters, searchTerm, getBuildingName, getWorkstationEmployees, lastUpdate]);

  // Check if all visible workstations are selected
  const isAllSelected = displayWorkstations.length > 0 && selectedWorkstations.size === displayWorkstations.length;
  const isPartiallySelected = selectedWorkstations.size > 0 && selectedWorkstations.size < displayWorkstations.length;

  // Handle select all checkbox
  const handleSelectAll = useCallback(() => {
    if (selectedWorkstations.size === displayWorkstations.length) {
      setSelectedWorkstations(new Set());
    } else {
      setSelectedWorkstations(new Set(displayWorkstations.map(ws => ws.id)));
    }
  }, [selectedWorkstations.size, displayWorkstations]);

  // Handle individual checkbox
  const handleSelectWorkstation = useCallback((workstationId: string) => {
    const newSelected = new Set(selectedWorkstations);
    if (newSelected.has(workstationId)) {
      newSelected.delete(workstationId);
    } else {
      newSelected.add(workstationId);
    }
    setSelectedWorkstations(newSelected);
  }, [selectedWorkstations]);

  // Handle bulk status update
  const handleBulkStatusUpdate = useCallback((status: 'occupied' | 'vacant') => {
    selectedWorkstations.forEach(workstationId => {
      updateWorkstationStatus(workstationId, status);
    });
    setSelectedWorkstations(new Set());
    setShowBulkActions(false);
  }, [selectedWorkstations, updateWorkstationStatus]);

  // Handle bulk delete
  const handleBulkDelete = useCallback(() => {
    if (window.confirm(`Are you sure you want to delete ${selectedWorkstations.size} selected workstations? This action cannot be undone.`)) {
      selectedWorkstations.forEach(workstationId => {
        deleteWorkstation(workstationId);
      });
      setSelectedWorkstations(new Set());
    }
  }, [selectedWorkstations, deleteWorkstation]);

  // Clear selection when filters change
  useEffect(() => {
    setSelectedWorkstations(new Set());
  }, [filters, searchTerm]);

  // Statistics
  const stats = useMemo(() => {
    const total = accessibleWorkstations.length;
    const assigned = accessibleWorkstations.filter(ws => getWorkstationEmployees(ws.id).length > 0).length;
    const unassigned = total - assigned;
    const totalEmployees = accessibleWorkstations.reduce((sum, ws) => sum + getWorkstationEmployees(ws.id).length, 0);
    
    return {
      totalWorkstations: total,
      assignedWorkstations: assigned,
      unassignedWorkstations: unassigned,
      totalAssignedEmployees: totalEmployees,
      utilizationRate: total > 0 ? Math.round((assigned / total) * 100) : 0
    };
  }, [accessibleWorkstations, getWorkstationEmployees, lastUpdate]);

  // Filter options
  const filterOptions = useMemo(() => {
    const buildings = [...new Set(accessibleWorkstations.map(ws => ws.building))];
    const floors = filters.building 
      ? [...new Set(accessibleWorkstations.filter(ws => ws.building === filters.building).map(ws => ws.floor))]
      : [...new Set(accessibleWorkstations.map(ws => ws.floor))];
    const zones = (filters.building && filters.floor)
      ? [...new Set(accessibleWorkstations.filter(ws => ws.building === filters.building && ws.floor === filters.floor).map(ws => ws.zone))]
      : [...new Set(accessibleWorkstations.map(ws => ws.zone))];
    const roomTypes = [...new Set(accessibleWorkstations.map(ws => ws.roomType).filter(Boolean))];

    return { buildings, floors, zones, roomTypes };
  }, [accessibleWorkstations, filters, lastUpdate]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      const workstationData: Omit<AppWorkstation, 'id'> = {
        code: formData.code,
        building: formData.building,
        floor: formData.floor,
        zone: formData.zone,
        x: formData.x,
        y: formData.y,
        width: formData.width,
        height: formData.height,
        roomNumber: formData.roomNumber || undefined,
        roomType: formData.roomType || undefined,
        type: formData.type,
        status: 'vacant'
      };

      if (editingWorkstation) {
        updateWorkstation(editingWorkstation.id, workstationData);
        setSuccessMessage('Workstation updated successfully');
      } else {
        // Check for duplicate codes
        const existingWorkstation = workstations.find(ws => ws.code === formData.code);
        if (existingWorkstation) {
          setErrorMessage('A workstation with this code already exists');
          return;
        }
        
        addWorkstation(workstationData);
        setSuccessMessage('Workstation created successfully');
      }

      setShowAddModal(false);
      setEditingWorkstation(null);
      resetForm();
    } catch (error) {
      setErrorMessage('Failed to save workstation. Please try again.');
    }
  }, [formData, editingWorkstation, workstations, addWorkstation, updateWorkstation]);

  // Reset form
  const resetForm = useCallback(() => {
    setFormData({
      code: '',
      building: 'building-1',
      floor: 'fm1',
      zone: 'z1',
      x: 100,
      y: 100,
      width: 60,
      height: 40,
      roomNumber: '',
      roomType: '',
      type: 'fixed',
      assignedEmployees: []
    });
  }, []);

  // Handle edit
  const handleEdit = useCallback((workstation: AppWorkstation) => {
    setFormData({
      code: workstation.code,
      building: workstation.building,
      floor: workstation.floor,
      zone: workstation.zone,
      x: workstation.x,
      y: workstation.y,
      width: workstation.width,
      height: workstation.height,
      roomNumber: workstation.roomNumber || '',
      roomType: workstation.roomType || '',
      type: workstation.type,
      assignedEmployees: getWorkstationEmployees(workstation.id).map(emp => emp.id)
    });
    setEditingWorkstation(workstation);
    setShowAddModal(true);
  }, [getWorkstationEmployees]);

  // Handle delete with employee reassignment
  const handleDelete = useCallback(async (id: string) => {
    const workstation = workstations.find(ws => ws.id === id);
    if (!workstation) return;

    const assignedEmployees = getWorkstationEmployees(id);
    
    if (assignedEmployees.length > 0) {
      // Unassign all employees first
      assignedEmployees.forEach(emp => {
        updateEmployee(emp.id, { assignedSeat: undefined });
      });
      setSuccessMessage(`Workstation deleted and ${assignedEmployees.length} employee(s) unassigned`);
    } else {
      setSuccessMessage('Workstation deleted successfully');
    }

    deleteWorkstation(id);
    setShowDeleteConfirm(null);
  }, [workstations, getWorkstationEmployees, deleteWorkstation, updateEmployee]);

  // Handle employee assignment
  const handleAssignEmployee = useCallback((workstationId: string, employeeId: string) => {
    const workstation = workstations.find(ws => ws.id === workstationId);
    const employee = employees.find(emp => emp.id === employeeId);
    
    if (!workstation || !employee) {
      setErrorMessage('Workstation or employee not found');
      return;
    }

    // Check if employee is already assigned
    if (employee.assignedSeat) {
      setErrorMessage(`${employee.name} ${employee.surname} is already assigned to ${employee.assignedSeat}`);
      return;
    }

    // Assign employee to workstation with error handling
    const performAssignment = async () => {
      try {
        await assignEmployeeToWorkstation(employeeId, workstationId);
        setSuccessMessage(`${employee.name} ${employee.surname} assigned to ${workstation.code}`);
        setShowAssignModal(null);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to assign employee');
      }
    };
    
    performAssignment();
  }, [workstations, employees, assignEmployeeToWorkstation]);

  // Handle employee unassignment
  const handleUnassignEmployee = useCallback((employeeId: string) => {
    const employee = employees.find(emp => emp.id === employeeId);
    if (!employee || !employee.assignedSeat) return;

    const workstation = workstations.find(ws => ws.code === employee.assignedSeat);
    if (workstation) {
      unassignEmployeeFromWorkstation(workstation.id);
      setSuccessMessage(`${employee.name} ${employee.surname} unassigned from ${employee.assignedSeat}`);
    }
  }, [employees, workstations, unassignEmployeeFromWorkstation]);

  // Handle import
  const handleImport = useCallback(async (file: File) => {
    try {
      setImportLoading(true);
      setImportError(null);
      
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      console.log('📁 Starting Excel import process...');
      
      // Read the Excel file
      const arrayBuffer = await file.arrayBuffer();
      const importedWorkbook = XLSX.read(arrayBuffer, { type: 'array' });
      
      // Get the first worksheet
      const firstSheetName = importedWorkbook.SheetNames[0];
      const importedWorksheet = importedWorkbook.Sheets[firstSheetName];
      
      // Convert to JSON with headers
      const rawData = XLSX.utils.sheet_to_json(importedWorksheet, {
        header: 1,
        defval: '',
        blankrows: false
      }) as string[][];
      
      console.log('📊 Raw Excel data:', rawData);
      
      if (!rawData || rawData.length < 2) {
        throw new Error('Excel file must contain at least a header row and one data row.');
      }
      
      // Extract headers and data rows
      const rawHeaders = rawData[0];
      const dataRows = rawData.slice(1);
      
      console.log('📋 Headers found:', rawHeaders);
      console.log('📊 Data rows count:', dataRows.length);
      
      // Clean and normalize headers
      const cleanHeaders = rawHeaders.map(header => 
        String(header || '').trim().toLowerCase()
      );
      
      console.log('🧹 Cleaned headers:', cleanHeaders);
      
      // Create column mapping
      const columnIndices = {
        building: -1,
        floor: -1,
        zone: -1,
        code: -1,
        roomNumber: -1,
        roomType: -1,
        employeeCode: -1,
        status: -1,
        assignedUser: -1,
        workstationNumber: -1
      };
      
      // Map columns based on header content
      cleanHeaders.forEach((header, index) => {
        const h = header.replace(/[^a-z0-9\s]/g, '').trim();
        
        // Building column
        if (h.includes('building') || h === 'building' || h.includes('bldg')) {
          columnIndices.building = index;
        }
        // Floor column
        else if (h.includes('floor') || h === 'floor' || h.includes('level')) {
          columnIndices.floor = index;
        }
        // Zone column
        else if (h.includes('zone') || h === 'zone' || h.includes('area')) {
          columnIndices.zone = index;
        }
        // Workstation code column
        else if (h.includes('workstation') && h.includes('code') || h.includes('full code')) {
          columnIndices.code = index;
        }
        // Room number column
        else if (h.includes('room') && h.includes('number') || h.includes('room no')) {
          columnIndices.roomNumber = index;
        }
        // Room type column
        else if (h.includes('room type') || h.includes('type')) {
          columnIndices.roomType = index;
        }
        // Employee code column
        else if (h.includes('employee') && h.includes('code') || h.includes('emp code')) {
          columnIndices.employeeCode = index;
        }
        // Status column
        else if (h.includes('vacant') || h.includes('occupied') || h.includes('status')) {
          columnIndices.status = index;
        }
        // Assigned user column
        else if (h.includes('employee') && h.includes('name') || h.includes('assigned')) {
          columnIndices.assignedUser = index;
        }
        // Workstation number column
        else if (h.includes('workstation number')) {
          columnIndices.workstationNumber = index;
        }
      });
      
      console.log('🗺️ Column mapping:', columnIndices);
      
      // Validate required columns
      if (columnIndices.building === -1) {
        const availableHeaders = rawData.length > 0 ? rawData[0].filter(h => h && typeof h === 'string').join(', ') : 'none';
        throw new Error(`Required "Building" column not found. Available columns: ${availableHeaders}. Please ensure your Excel file has a column that matches: Building, Bldg, Bld, or Structure.`);
      }
      
      if (columnIndices.floor === -1) {
        const availableHeaders = rawData.length > 0 ? rawData[0].filter(h => h && typeof h === 'string').join(', ') : 'none';
        throw new Error(`Required "Floor" column not found. Available columns: ${availableHeaders}. Please ensure your Excel file has a column that matches: Floor, Level, Flr, or Lvl.`);
      }
      
      // Process data rows
      const importedWorkstations: AppWorkstation[] = [];
      const importErrors: string[] = [];
      let successCount = 0;
      
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const rowNumber = i + 2; // Excel row number (1-indexed + header)
        
        try {
          // Skip completely empty rows
          if (!row || row.every(cell => !cell || String(cell).trim() === '')) {
            continue;
          }
          
          // Extract required fields
          const building = String(row[columnIndices.building] || '').trim();
          const floor = String(row[columnIndices.floor] || '').trim();
          
          if (!building) {
            importErrors.push(`Row ${rowNumber}: Building is required`);
            continue;
          }
          
          if (!floor) {
            importErrors.push(`Row ${rowNumber}: Floor is required`);
            continue;
          }
          
          // Extract optional fields
          const zone = String(row[columnIndices.zone] || 'z1').trim().toLowerCase();
          const roomNumber = String(row[columnIndices.roomNumber] || '').trim();
          const roomType = String(row[columnIndices.roomType] || '').trim();
          const employeeCode = String(row[columnIndices.employeeCode] || '').trim();
          const assignedUser = String(row[columnIndices.assignedUser] || '').trim();
          const workstationNumber = String(row[columnIndices.workstationNumber] || '').trim();
          
          // Generate workstation code
          // Define flexible column patterns for better matching
          const columnPatterns = {
            building: /^(building|bldg|bld|structure)$/i,
            floor: /^(floor|level|flr|lvl)$/i,
            zone: /^(zone|area|section|zn)$/i,
            code: /^(workstation.*code|ws.*code|station.*code|code|id)$/i,
            roomNumber: /^(room.*number|room.*no|room|internal.*room|rm.*no|rm.*number)$/i,
            roomType: /^(room.*type|type|category)$/i,
            employeeCode: /^(employee.*code|emp.*code|team.*code|user.*code|person.*code)$/i,
            workstationNumber: /^(workstation.*number|ws.*number|station.*number|desk.*number)$/i,
            status: /^(status|vacant.*occupied|occupied.*vacant|state|condition)$/i,
            assignedUser: /^(assigned.*user|assigned.*name|employee.*name|team.*name|user.*name|name|assigned)$/i
          };
          
          let workstationCode = '';
          if (columnIndices.code !== -1 && row[columnIndices.code]) {
            workstationCode = String(row[columnIndices.code]).trim();
          } else {
            // Generate code from building, floor, zone, and workstation number
            const buildingCode = building.substring(0, 2).toUpperCase();
            const floorCode = floor.toUpperCase();
            const zoneCode = zone.toUpperCase();
            const wsNumber = workstationNumber || String(successCount + 1).padStart(3, '0');
            workstationCode = `${buildingCode}-${floorCode}-${zoneCode}-${wsNumber}`;
          }
          
          // Determine status
          let status = 'vacant';
          if (columnIndices.status !== -1 && row[columnIndices.status]) {
            const statusValue = String(row[columnIndices.status]).trim().toLowerCase();
            if (statusValue.includes('occupied') || statusValue.includes('assigned')) {
              status = 'occupied';
            }
          } else if (assignedUser || employeeCode) {
            status = 'occupied';
          }
          
          // Find building ID
          const getBuildingIdByName = (name: string) => {
            const building = buildings.find(b => 
              b.name.toLowerCase().includes(name.toLowerCase()) ||
              name.toLowerCase().includes(b.name.toLowerCase())
            );
            return building?.id;
          };
          
          const buildingId = getBuildingIdByName(building) || 'building-1';
          
          // Create workstation object
          const newWorkstation: AppWorkstation = {
            id: `imported-${Date.now()}-${i}`,
            code: workstationCode,
            x: 100 + (successCount % 10) * 80, // Auto-position in grid
            y: 100 + Math.floor(successCount / 10) * 60,
            width: 60,
            height: 40,
            zone: zone,
            floor: floor.toLowerCase(),
            building: buildingId,
            status: status,
            assignedUser: assignedUser || undefined,
            employeeCode: employeeCode || undefined,
            type: 'fixed',
            roomNumber: roomNumber || undefined,
            roomType: roomType || undefined
          };
          
          importedWorkstations.push(newWorkstation);
          successCount++;
          
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          importErrors.push(`Row ${rowNumber}: ${errorMessage}`);
        }
      }
      
      console.log(`✅ Import completed: ${successCount} workstations processed`);
      console.log(`⚠️ Import errors: ${importErrors.length}`);
      
      if (importedWorkstations.length === 0) {
        throw new Error('No valid workstations could be imported from the Excel file.');
      }
      
      // Add imported workstations to existing ones
      const updatedWorkstations = [...workstations, ...importedWorkstations];
      setWorkstations(updatedWorkstations);
      
      // Show results
      let message = `Successfully imported ${importedWorkstations.length} workstations!`;
      if (importErrors.length > 0) {
        message += `\n\nWarnings (${importErrors.length}):\n${importErrors.slice(0, 3).join('\n')}`;
        if (importErrors.length > 3) {
          message += `\n... and ${importErrors.length - 3} more warnings`;
        }
        setImportError(message);
      } else {
        setSuccessMessage(message);
      }
      
      // Reset file input
      const event = { target: { value: '' } };
      if (event.target) {
        event.target.value = '';
      }
      
      // Emit data change event
      dataEmitter.emit('workstationsUpdated');
      dataEmitter.emit('dataChanged');
      
      // Update workstations
      setWorkstations(prev => [...prev, ...importedWorkstations]);
      
      // If workstations have assigned users, try to sync with employees
      const workstationsWithUsers = importedWorkstations.filter(ws => ws.assignedUser && ws.employeeCode);
      if (workstationsWithUsers.length > 0) {
        // Update employees with workstation assignments
        setEmployees(prev => prev.map(emp => {
          const matchingWorkstation = workstationsWithUsers.find(ws => 
            ws.employeeCode === emp.employeeCode ||
            ws.assignedUser === `${emp.name} ${emp.surname}`
          );
          
          if (matchingWorkstation) {
            return { ...emp, assignedSeat: matchingWorkstation.code };
          }
          return emp;
        }));
      }
      
      setSuccessMessage(`Successfully imported ${importedWorkstations.length} workstations${importErrors.length > 0 ? ` with ${importErrors.length} warnings` : ''}`);
      setShowImportModal(false);
      
      // Emit data change events
      dataEmitter.emit('workstationsUpdated');
      dataEmitter.emit('dataChanged');
      
    } catch (error) {
      console.error('❌ Excel import failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to import Excel file';
      setImportError(errorMessage);
    } finally {
      setImportLoading(false);
    }
  }, [buildings, setWorkstations, setEmployees, dataEmitter, workstations]);

  // Handle file selection for import
  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        '.xlsx',
        '.xls'
      ];
      
      const isValidType = validTypes.some(type => 
        file.type === type || file.name.toLowerCase().endsWith(type)
      );
      
      if (!isValidType) {
        setImportError('Please select a valid Excel file (.xlsx or .xls)');
        return;
      }
      
      handleImport(file);
    }
  }, [handleImport]);

  // Process import
  const processImport = useCallback(() => {
    try {
      let imported = 0;
      let skipped = 0;

      importData.forEach((row: any) => {
        const code = row['Workstation Code'] || row['Code'] || row['code'];
        const building = row['Building'] || row['building'] || 'building-1';
        const floor = row['Floor'] || row['floor'] || 'fm1';
        const zone = row['Zone'] || row['zone'] || 'z1';

        if (!code) {
          skipped++;
          return;
        }

        // Check if workstation already exists
        const existing = workstations.find(ws => ws.code === code);
        if (existing) {
          skipped++;
          return;
        }

        const workstationData: Omit<AppWorkstation, 'id'> = {
          code,
          building,
          floor,
          zone,
          x: Number(row['X'] || row['x'] || 100),
          y: Number(row['Y'] || row['y'] || 100),
          width: Number(row['Width'] || row['width'] || 60),
          height: Number(row['Height'] || row['height'] || 40),
          roomNumber: row['Room Number'] || row['roomNumber'] || undefined,
          roomType: row['Room Type'] || row['roomType'] || undefined,
          type: (row['Type'] || row['type'] || 'fixed') as 'fixed' | 'shift-based',
          status: 'vacant'
        };

        addWorkstation(workstationData);
        imported++;
      });

      setSuccessMessage(`Import completed: ${imported} workstations imported, ${skipped} skipped`);
      setShowImportModal(false);
      setImportData([]);
      setImportFile(null);
    } catch (error) {
      setErrorMessage('Failed to import workstations. Please check the data format.');
    }
  }, [importData, workstations, addWorkstation]);

  // Handle export
  const handleExport = useCallback(() => {
    try {
      const headers = columnMapping.map(col => col.header);
      const exportData = displayWorkstations.map(ws => {
        const assignedEmployees = getWorkstationEmployees(ws.id);
        return {
          'Building': getBuildingName(ws.building),
          'Floor': ws.floor.toUpperCase(),
          'Zone': ws.zone.toUpperCase(),
          'Workstation Code': ws.code,
          'Room Number': ws.roomNumber || '',
          'Room Type': ws.roomType || '',
          'Type': ws.type,
          'Status': ws.status,
          'Assigned Employees': assignedEmployees.map(emp => `${emp.name} ${emp.surname} (${emp.employeeCode})`).join(', '),
          'Employee Count': assignedEmployees.length,
          'X Position': ws.x,
          'Y Position': ws.y,
          'Width': ws.width,
          'Height': ws.height
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(exportData, { header: headers });
      const exportWorkbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(exportWorkbook, worksheet, 'Workstations');
      
      const excelBuffer = XLSX.write(exportWorkbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      XLSX.writeFile(exportWorkbook, `workstations_${new Date().toISOString().split('T')[0]}.xlsx`);
      setSuccessMessage('Workstations exported successfully');
    } catch (error) {
      setErrorMessage('Failed to export workstations');
    }
  }, [displayWorkstations, getWorkstationEmployees, getBuildingName]);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (successMessage || errorMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
        setErrorMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage, errorMessage]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Workstations</h2>
          <div className="flex items-center space-x-2">
            <p className="text-gray-600 dark:text-gray-300 font-text">Manage workspace assignments and locations</p>
            {user?.role === 'receptionist' && (
              <div className="flex items-center space-x-2">
                <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-sm text-blue-600 dark:text-blue-400 font-medium">
                  Restricted to assigned floors
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {selectedWorkstations.size > 0 && (
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600 dark:text-gray-300">
                {selectedWorkstations.size} selected
              </span>
              <button
                onClick={() => setShowBulkActions(!showBulkActions)}
                className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                Bulk Actions
              </button>
            </div>
          )}
          {!hasPermission('view-workstations') && (
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-accent-600 text-white rounded-lg hover:bg-accent-700 transition-colors flex items-center space-x-2"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          )}
          {hasPermission('manage-workstations') && !hasPermission('view-workstations') && (
            <>
              <label className="px-4 py-2 bg-accent-600 text-white rounded-lg hover:bg-accent-700 transition-colors flex items-center space-x-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Import</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Workstation</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bulk Actions Panel */}
      {showBulkActions && selectedWorkstations.size > 0 && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <CheckSquare className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="font-medium text-blue-900 dark:text-blue-100">
                {selectedWorkstations.size} workstation{selectedWorkstations.size !== 1 ? 's' : ''} selected
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleBulkStatusUpdate('occupied')}
                className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
              >
                Mark as Occupied
              </button>
              <button
                onClick={() => handleBulkStatusUpdate('vacant')}
                className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
              >
                Mark as Vacant
              </button>
              <button
                onClick={handleBulkDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Selected
              </button>
              <button
                onClick={() => {
                  setSelectedWorkstations(new Set());
                  setShowBulkActions(false);
                }}
                className="px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Floor Assignment Info for Receptionist */}
      {user?.role === 'receptionist' && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <Shield className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div>
              <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100">Access Restricted to Assigned Floors</h3>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                You can only manage workstations on floors you're assigned to.
              </p>
              {accessibleFloors.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {accessibleFloors.map((floor, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 text-xs rounded-full"
                    >
                      {getBuildingName(floor.buildingId)} - {floor.floorId.toUpperCase()}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-red-600 dark:text-red-400 mt-2">
                  No floor assignments found. Contact your administrator to assign floors.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Messages */}
      {successMessage && (
        <div className="p-4 rounded-lg flex items-center space-x-2 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300">
          <CheckCircle className="w-5 h-5" />
          <span>{successMessage}</span>
          <button
            onClick={() => setSuccessMessage(null)}
            className="ml-auto text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-lg flex items-center space-x-2 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300">
          <AlertCircle className="w-5 h-5" />
          <span>{errorMessage}</span>
          <button
            onClick={() => setErrorMessage(null)}
            className="ml-auto text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {importError && (
        <div className="p-4 rounded-lg flex items-center space-x-2 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300">
          <AlertCircle className="w-5 h-5" />
          <span className="whitespace-pre-line">{importError}</span>
          <button
            onClick={() => setImportError(null)}
            className="ml-auto text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Total Workstations</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{stats.totalWorkstations}</p>
            </div>
            <Building2 className="w-8 h-8 text-primary-600 dark:text-primary-400" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Assigned</p>
              <p className="text-2xl font-heading text-green-600">{stats.assignedWorkstations}</p>
            </div>
            <Link className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Unassigned</p>
              <p className="text-2xl font-heading text-orange-600">{stats.unassignedWorkstations}</p>
            </div>
            <Unlink className="w-8 h-8 text-orange-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Total Employees</p>
              <p className="text-2xl font-heading text-blue-600">{stats.totalAssignedEmployees}</p>
            </div>
            <Users className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Utilization</p>
              <p className={`text-2xl font-heading ${
                stats.utilizationRate >= 90 ? 'text-red-600' : 
                stats.utilizationRate >= 75 ? 'text-yellow-600' : 'text-green-600'
              }`}>
                {stats.utilizationRate}%
              </p>
            </div>
            <MapPin className="w-8 h-8 text-accent-600 dark:text-accent-400" />
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-4 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search workstations, employees, locations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-gray-400 dark:text-gray-500" />
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {displayWorkstations.length} of {accessibleWorkstations.length} workstations
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <select
            value={filters.building}
            onChange={(e) => setFilters(prev => ({ ...prev, building: e.target.value, floor: '', zone: '' }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Buildings</option>
            {filterOptions.buildings.map(buildingId => (
              <option key={buildingId} value={buildingId}>
                {getBuildingName(buildingId)}
              </option>
            ))}
          </select>

          <select
            value={filters.floor}
            onChange={(e) => setFilters(prev => ({ ...prev, floor: e.target.value, zone: '' }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Floors</option>
            {filterOptions.floors.map(floor => (
              <option key={floor} value={floor}>
                {floor.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={filters.zone}
            onChange={(e) => setFilters(prev => ({ ...prev, zone: e.target.value }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Zones</option>
            {filterOptions.zones.map(zone => (
              <option key={zone} value={zone}>
                {zone.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Status</option>
            <option value="occupied">Occupied</option>
            <option value="vacant">Vacant</option>
          </select>

          <select
            value={filters.assignmentStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, assignmentStatus: e.target.value }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Assignments</option>
            <option value="assigned">Has Employees</option>
            <option value="unassigned">No Employees</option>
          </select>

          <select
            value={filters.roomType}
            onChange={(e) => setFilters(prev => ({ ...prev, roomType: e.target.value }))}
            className="px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
          >
            <option value="">All Room Types</option>
            {filterOptions.roomTypes.map(type => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Workstations Table */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-neutral-700">
            <thead className="bg-gray-50 dark:bg-neutral-700">
              <tr>
                <th className="py-3 px-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <button
                    onClick={handleSelectAll}
                    className="flex items-center space-x-2 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                  >
                    {isAllSelected ? (
                      <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    ) : isPartiallySelected ? (
                      <div className="w-4 h-4 bg-primary-600 dark:bg-primary-400 rounded-sm flex items-center justify-center">
                        <div className="w-2 h-0.5 bg-white"></div>
                      </div>
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                    <span>Select</span>
                  </button>
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Workstation
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Room Details
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  🔗 Assigned Employees
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Status
                </th>
                {hasPermission('manage-workstations') && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-neutral-800 divide-y divide-gray-200 dark:divide-neutral-700">
              {displayWorkstations.map((workstation) => {
                const assignedEmployees = getWorkstationEmployees(workstation.id);
                return (
                  <tr key={workstation.id} className="hover:bg-gray-50 dark:hover:bg-neutral-700">
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleSelectWorkstation(workstation.id)}
                        className="flex items-center justify-center w-4 h-4 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                      >
                        {selectedWorkstations.has(workstation.id) ? (
                          <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                        ) : (
                          <Square className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                        )}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {getBuildingName(workstation.building)}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400">
                          {workstation.floor.toUpperCase()} • {workstation.zone.toUpperCase()}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm">
                        <div className="font-employee text-gray-900 dark:text-white">
                          {workstation.code}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400">
                          {workstation.type}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 dark:text-white">
                        {workstation.roomNumber ? (
                          <div>
                            <div className="font-medium">Room {workstation.roomNumber}</div>
                            {workstation.roomType && (
                              <div className="text-gray-500 dark:text-gray-400">{workstation.roomType}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-500">No room assigned</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm">
                        {assignedEmployees.length > 0 ? (
                          <div className="space-y-1">
                            {assignedEmployees.slice(0, 2).map((emp) => (
                              <div key={emp.id} className="flex items-center space-x-2">
                                <UserIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                                <span className="font-employee text-gray-900 dark:text-white">
                                  {emp.name} {emp.surname}
                                </span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  ({emp.employeeCode})
                                </span>
                                {hasPermission('manage-workstations') && (
                                  <button
                                    onClick={() => handleUnassignEmployee(emp.id)}
                                    className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 ml-2"
                                    title={`Unassign ${emp.name} ${emp.surname}`}
                                  >
                                    <Unlink className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                            {assignedEmployees.length > 2 && (
                              <button
                                onClick={() => setShowWorkstationDetails(workstation)}
                                className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300 text-xs flex items-center space-x-1"
                              >
                                <span>+{assignedEmployees.length - 2} more</span>
                                <Eye className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <span className="text-gray-400 dark:text-gray-500">No employees assigned</span>
                            {hasPermission('manage-workstations') && (
                              <button
                                onClick={() => setShowAssignModal(workstation.id)}
                                className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                                title="Assign employee"
                              >
                                <Link className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        assignedEmployees.length > 0
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                      }`}>
                        {assignedEmployees.length > 0 ? `Assigned (${assignedEmployees.length})` : 'Available'}
                      </span>
                    </td>
                    {hasPermission('manage-workstations') && (
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => setShowWorkstationDetails(workstation)}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                            title="View details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(workstation)}
                            className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                            title="Edit workstation"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(workstation.id)}
                            className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                            title="Delete workstation"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          {assignedEmployees.length === 0 && (
                            <button
                              onClick={() => setShowAssignModal(workstation.id)}
                              className="text-green-600 dark:text-green-400 hover:text-green-900 dark:hover:text-green-300"
                              title="Assign employee"
                            >
                              <Link className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {displayWorkstations.length === 0 && (
          <div className="text-center py-12">
            <Building2 className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No workstations found</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {accessibleWorkstations.length === 0
                ? user?.role === 'receptionist'
                  ? "No workstations found on your assigned floors."
                  : "Get started by adding your first workstation."
                : "Try adjusting your search or filter criteria."
              }
            </p>
          </div>
        )}
      </div>

      {/* Add/Edit Workstation Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                {editingWorkstation ? 'Edit Workstation' : 'Add New Workstation'}
              </h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingWorkstation(null);
                  resetForm();
                  setErrorMessage(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Workstation Code *
                  </label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="e.g., B1-FM1-Z1-001"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Building *
                  </label>
                  <select
                    value={formData.building}
                    onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  >
                    {buildings.map(building => (
                      <option key={building.id} value={building.id}>
                        {building.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Floor *
                  </label>
                  <input
                    type="text"
                    value={formData.floor}
                    onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="e.g., fm1, f1, f2"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Zone *
                  </label>
                  <input
                    type="text"
                    value={formData.zone}
                    onChange={(e) => setFormData({ ...formData, zone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="e.g., z1, z2, za"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Room Number
                  </label>
                  <input
                    type="text"
                    value={formData.roomNumber}
                    onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="e.g., 101, A-205"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Room Type
                  </label>
                  <input
                    type="text"
                    value={formData.roomType}
                    onChange={(e) => setFormData({ ...formData, roomType: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    placeholder="e.g., Office, Meeting Room, Open Space"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Type *
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as 'fixed' | 'shift-based' })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  >
                    <option value="fixed">Fixed</option>
                    <option value="shift-based">Shift-based</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    X Position
                  </label>
                  <input
                    type="number"
                    value={formData.x}
                    onChange={(e) => setFormData({ ...formData, x: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    min="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Y Position
                  </label>
                  <input
                    type="number"
                    value={formData.y}
                    onChange={(e) => setFormData({ ...formData, y: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    min="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Width
                  </label>
                  <input
                    type="number"
                    value={formData.width}
                    onChange={(e) => setFormData({ ...formData, width: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Height
                  </label>
                  <input
                    type="number"
                    value={formData.height}
                    onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    min="1"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingWorkstation(null);
                    resetForm();
                    setErrorMessage(null);
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingWorkstation ? 'Update' : 'Create'} Workstation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Assignment Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Assign Employee</h2>
              <button
                onClick={() => setShowAssignModal(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                  Select an employee to assign to workstation:
                </p>
                <p className="font-employee text-gray-900 dark:text-white mb-4">
                  {workstations.find(ws => ws.id === showAssignModal)?.code}
                </p>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2">
                {getAvailableEmployees().map((employee) => (
                  <button
                    key={employee.id}
                    onClick={() => handleAssignEmployee(showAssignModal!, employee.id)}
                    className="w-full p-3 text-left border border-gray-200 dark:border-neutral-600 rounded-lg hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <UserIcon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                      <div>
                        <div className="font-employee text-gray-900 dark:text-white">
                          {employee.name} {employee.surname}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {employee.employeeCode} • {employee.position}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {getAvailableEmployees().length === 0 && (
                <div className="text-center py-8">
                  <Users className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No available employees</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    All employees are already assigned to workstations.
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={() => setShowAssignModal(null)}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Workstation Details Modal */}
      {showWorkstationDetails && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Workstation Details</h2>
              <button
                onClick={() => setShowWorkstationDetails(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Workstation Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3">Workstation Information</h3>
                  <div className="space-y-2 text-sm">
                    <div><strong>Code:</strong> {showWorkstationDetails.code}</div>
                    <div><strong>Building:</strong> {getBuildingName(showWorkstationDetails.building)}</div>
                    <div><strong>Floor:</strong> {showWorkstationDetails.floor.toUpperCase()}</div>
                    <div><strong>Zone:</strong> {showWorkstationDetails.zone.toUpperCase()}</div>
                    <div><strong>Type:</strong> {showWorkstationDetails.type}</div>
                    {showWorkstationDetails.roomNumber && (
                      <div><strong>Room:</strong> {showWorkstationDetails.roomNumber}</div>
                    )}
                    {showWorkstationDetails.roomType && (
                      <div><strong>Room Type:</strong> {showWorkstationDetails.roomType}</div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3">Position & Size</h3>
                  <div className="space-y-2 text-sm">
                    <div><strong>X Position:</strong> {showWorkstationDetails.x}px</div>
                    <div><strong>Y Position:</strong> {showWorkstationDetails.y}px</div>
                    <div><strong>Width:</strong> {showWorkstationDetails.width}px</div>
                    <div><strong>Height:</strong> {showWorkstationDetails.height}px</div>
                  </div>
                </div>
              </div>

              {/* Assigned Employees */}
              <div>
                <h3 className="text-lg font-title text-gray-900 dark:text-white mb-3">
                  🔗 Assigned Employees ({getWorkstationEmployees(showWorkstationDetails.id).length})
                </h3>
                {getWorkstationEmployees(showWorkstationDetails.id).length > 0 ? (
                  <div className="space-y-3">
                    {getWorkstationEmployees(showWorkstationDetails.id).map((employee) => (
                      <div key={employee.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <UserIcon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                          <div>
                            <div className="font-employee text-gray-900 dark:text-white">
                              {employee.name} {employee.surname}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {employee.employeeCode} • {employee.position} • {employee.department}
                            </div>
                          </div>
                        </div>
                        {hasPermission('manage-workstations') && (
                          <button
                            onClick={() => {
                              handleUnassignEmployee(employee.id);
                              setShowWorkstationDetails(null);
                            }}
                            className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 p-1"
                            title={`Unassign ${employee.name} ${employee.surname}`}
                          >
                            <Unlink className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                    <Users className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No employees assigned</h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      This workstation is available for assignment.
                    </p>
                    {hasPermission('manage-workstations') && (
                      <button
                        onClick={() => {
                          setShowWorkstationDetails(null);
                          setShowAssignModal(showWorkstationDetails.id);
                        }}
                        className="mt-3 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2 mx-auto"
                      >
                        <Link className="w-4 h-4" />
                        <span>Assign Employee</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end space-x-3">
                {hasPermission('manage-workstations') && (
                  <>
                    <button
                      onClick={() => {
                        setShowWorkstationDetails(null);
                        handleEdit(showWorkstationDetails);
                      }}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                    >
                      <Edit className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowWorkstationDetails(null);
                        setShowAssignModal(showWorkstationDetails.id);
                      }}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
                    >
                      <Link className="w-4 h-4" />
                      <span>Assign Employee</span>
                    </button>
                  </>
                )}
                <button
                  onClick={() => setShowWorkstationDetails(null)}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-red-600 dark:text-red-400">Delete Workstation</h2>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-300">
                Are you sure you want to delete this workstation?
              </p>
              
              {(() => {
                const workstation = workstations.find(ws => ws.id === showDeleteConfirm);
                const assignedEmployees = workstation ? getWorkstationEmployees(workstation.id) : [];
                
                return (
                  <div className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg">
                    <div className="font-employee text-gray-900 dark:text-white">
                      {workstation?.code}
                    </div>
                    {assignedEmployees.length > 0 && (
                      <div className="mt-2">
                        <p className="text-sm text-orange-600 dark:text-orange-400 font-medium">
                          ⚠️ This will unassign {assignedEmployees.length} employee(s):
                        </p>
                        <ul className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          {assignedEmployees.map(emp => (
                            <li key={emp.id}>• {emp.name} {emp.surname} ({emp.employeeCode})</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete Workstation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Import Workstations</h2>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportData([]);
                  setImportFile(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">Import Preview</h3>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Found {importData.length} rows in {importFile?.name}. Review the data below before importing.
                </p>
              </div>

              <div className="overflow-x-auto max-h-96">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-neutral-700">
                  <thead className="bg-gray-50 dark:bg-neutral-700">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Code</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Building</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Floor</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Zone</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Room</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Type</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-neutral-800 divide-y divide-gray-200 dark:divide-neutral-700">
                    {importData.slice(0, 10).map((row: any, index) => {
                      const code = row['Workstation Code'] || row['Code'] || row['code'];
                      const existing = workstations.find(ws => ws.code === code);
                      
                      return (
                        <tr key={index} className={existing ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''}>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {code || <span className="text-red-500">Missing</span>}
                            {existing && <span className="ml-2 text-xs text-yellow-600">(Exists)</span>}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {row['Building'] || row['building'] || 'building-1'}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {row['Floor'] || row['floor'] || 'fm1'}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {row['Zone'] || row['zone'] || 'z1'}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {row['Room Number'] || row['roomNumber'] || '-'}
                          </td>
                          <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
                            {row['Type'] || row['type'] || 'fixed'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {importData.length > 10 && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 text-center">
                    ... and {importData.length - 10} more rows
                  </p>
                )}
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => {
                    setShowImportModal(false);
                    setImportData([]);
                    setImportFile(null);
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={processImport}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import {importData.filter((row: any) => {
                    const code = row['Workstation Code'] || row['Code'] || row['code'];
                    return code && !workstations.find(ws => ws.code === code);
                  }).length} Workstations</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Workstations;