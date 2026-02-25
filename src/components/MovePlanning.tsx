import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import type { AppMoveRequest } from '../types';
import { movePlanningService } from '../services/movePlanningService';
import { Calendar, Users, Building2, MapPin, Plus, CreditCard as Edit, Trash2, X, AlertCircle, CheckCircle, Clock, User as UserIcon, Briefcase, Home, Building, Search, Filter, Save, Eye, EyeOff } from 'lucide-react';

interface MoveRequestLocal {
  id: string;
  type: 'employee' | 'team' | 'unit' | 'department' | 'directorate';
  entityId: string;
  entityName: string;
  currentLocation?: string;
  targetWorkstationId: string;
  targetWorkstationCode: string;
  scheduledDate: string;
  reason: string;
  status: 'planned' | 'approved' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  requestedBy: string;
  requestedDate: string;
  approvedBy?: string;
  approvedDate?: string;
  notes?: string;
  affectedEmployees: string[];
}

const MovePlanning: React.FC = () => {
  const { hasPermission } = useAuth();
  const { user } = useAuth();
  const {
    employees,
    workstations,
    buildings,
    dataEmitter,
    updateEmployee,
    updateWorkstation,
    getBuildingName = (id: string) => buildings.find(b => b.id === id)?.name || id
  } = useData();

  // State management
  const [moveRequests, setMoveRequests] = useState<MoveRequestLocal[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMove, setEditingMove] = useState<MoveRequestLocal | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filter states
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    type: 'employee' as MoveRequestLocal['type'],
    entityId: '',
    entityName: '',
    targetWorkstationId: '',
    scheduledDate: '',
    reason: '',
    priority: 'medium' as MoveRequestLocal['priority'],
    notes: ''
  });

  // Data change handler
  const handleDataChange = useCallback(() => {
    setLastUpdate(Date.now());
  }, []);

  // Helper to create move request items in the database
  const createMoveRequestItems = useCallback(async (moveRequestId: string, moveRequest: MoveRequestLocal) => {
    const { getEffectiveClient } = await import('../lib/database');
    const client = getEffectiveClient();

    // Get current employee info if employee move
    const employee = moveRequest.type === 'employee'
      ? employees.find(emp => emp.id === moveRequest.entityId)
      : null;

    const targetWorkstation = workstations.find(ws => ws.id === moveRequest.targetWorkstationId);

    if (!targetWorkstation) return;

    const items = [];

    if (moveRequest.type === 'employee' && employee) {
      items.push({
        move_request_id: moveRequestId,
        item_type: 'employee',
        entity_id: moveRequest.entityId,
        entity_name: moveRequest.entityName,
        entity_code: employee.employeeNumber,
        current_building: employee.buildingId,
        current_floor: employee.floor,
        current_workstation_id: employee.workstationId,
        current_workstation_code: workstations.find(ws => ws.id === employee.workstationId)?.code,
        target_building: targetWorkstation.buildingId,
        target_floor: targetWorkstation.floor,
        target_zone: targetWorkstation.zone,
        target_workstation_id: moveRequest.targetWorkstationId,
        target_workstation_code: moveRequest.targetWorkstationCode,
        item_status: 'planned'
      });
    } else if (moveRequest.affectedEmployees) {
      // For team/group moves
      for (const empId of moveRequest.affectedEmployees) {
        const emp = employees.find(e => e.id === empId);
        if (emp) {
          items.push({
            move_request_id: moveRequestId,
            item_type: 'employee',
            entity_id: empId,
            entity_name: emp.name,
            entity_code: emp.employeeNumber,
            current_building: emp.buildingId,
            current_floor: emp.floor,
            current_workstation_id: emp.workstationId,
            current_workstation_code: workstations.find(ws => ws.id === emp.workstationId)?.code,
            target_building: targetWorkstation.buildingId,
            target_floor: targetWorkstation.floor,
            target_zone: targetWorkstation.zone,
            item_status: 'planned'
          });
        }
      }
    }

    if (items.length > 0) {
      const { error } = await client.from('move_request_items').insert(items);
      if (error) {
        console.error('Failed to create move request items:', error);
      }
    }
  }, [employees, workstations]);

  // Event listener setup
  useEffect(() => {
    const events = ['dataChanged', 'workstationsUpdated', 'employeesUpdated'];
    events.forEach(event => dataEmitter.on(event, handleDataChange));
    return () => events.forEach(event => dataEmitter.off(event, handleDataChange));
  }, [dataEmitter, handleDataChange]);

  // Load move requests from database
  const loadMoveRequests = useCallback(async () => {
    try {
      const result = await movePlanningService.getAll({});

      if (!result || !result.requests) {
        console.warn('No move requests returned from service');
        setMoveRequests([]);
        return;
      }

      // Convert database format to local format
      const localRequests: MoveRequestLocal[] = result.requests.map((req: any) => {
        try {
          return {
            id: req.id,
            type: req.metadata?.entityType || (req.move_type === 'individual' ? 'employee' : 'team'),
            entityId: req.metadata?.entityId || '',
            entityName: req.title?.split(': ')[1] || req.title || 'Unknown',
            currentLocation: req.metadata?.currentLocation,
            targetWorkstationId: req.metadata?.targetWorkstationId || '',
            targetWorkstationCode: req.metadata?.targetWorkstationCode || '',
            scheduledDate: req.scheduled_start_date || req.requested_date || new Date().toISOString().split('T')[0],
            reason: req.business_reason || '',
            status: req.status === 'draft' ? 'planned' :
                    req.status === 'in_progress' ? 'in_progress' :
                    req.status as any,
            priority: (req.priority || 'medium') as any,
            requestedBy: req.requested_by_name || 'Unknown',
            requestedDate: req.requested_date || new Date().toISOString().split('T')[0],
            approvedBy: req.approval_status === 'approved' ? req.updated_by : undefined,
            approvedDate: req.approval_status === 'approved' && req.updated_at ? req.updated_at.split('T')[0] : undefined,
            notes: req.description || '',
            affectedEmployees: req.metadata?.affectedEmployees || []
          };
        } catch (mapError) {
          console.error('Error mapping move request:', req, mapError);
          return null;
        }
      }).filter(Boolean) as MoveRequestLocal[];

      setMoveRequests(localRequests);
    } catch (error) {
      console.error('Failed to load move requests:', error);
      setErrorMessage('Failed to load move requests from database');
      // Set empty array so UI doesn't break
      setMoveRequests([]);
    }
  }, []);

  useEffect(() => {
    loadMoveRequests();
  }, [loadMoveRequests, lastUpdate]);

  // Get entities based on type
  const getEntitiesByType = useCallback((type: MoveRequestLocal['type']) => {
    let filteredEmployees = employees;
    
    // For managers, only show their team members
    if (user?.role === 'manager' && user?.department) {
      filteredEmployees = employees.filter(emp => emp.department === user.department);
    }
    
    switch (type) {
      case 'employee':
        return filteredEmployees.map(emp => ({
          id: emp.id,
          name: `${emp.name} ${emp.surname}`,
          currentLocation: emp.assignedSeat,
          affectedEmployees: [emp.id]
        }));
      case 'team':
        const teams = [...new Set(filteredEmployees.map(emp => emp.teamName))].map(teamName => ({
          id: teamName,
          name: teamName,
          currentLocation: 'Multiple locations',
          affectedEmployees: filteredEmployees.filter(emp => emp.teamName === teamName).map(emp => emp.id)
        }));
        return teams;
      case 'unit':
        const units = [...new Set(filteredEmployees.map(emp => emp.unitName))].map(unitName => ({
          id: unitName,
          name: unitName,
          currentLocation: 'Multiple locations',
          affectedEmployees: filteredEmployees.filter(emp => emp.unitName === unitName).map(emp => emp.id)
        }));
        return units;
      case 'department':
        const departments = [...new Set(filteredEmployees.map(emp => emp.department))].map(dept => ({
          id: dept,
          name: dept,
          currentLocation: 'Multiple locations',
          affectedEmployees: filteredEmployees.filter(emp => emp.department === dept).map(emp => emp.id)
        }));
        return departments;
      case 'directorate':
        const directorates = [...new Set(filteredEmployees.map(emp => emp.directorate))].map(dir => ({
          id: dir,
          name: dir,
          currentLocation: 'Multiple locations',
          affectedEmployees: filteredEmployees.filter(emp => emp.directorate === dir).map(emp => emp.id)
        }));
        return directorates;
      default:
        return [];
    }
  }, [employees, user]);

  // Get available workstations (vacant only)
  const availableWorkstations = useMemo(() => {
    // Get selected entity to determine affected employees count
    const selectedEntity = formData.entityId ? 
      getEntitiesByType(formData.type).find(entity => entity.id === formData.entityId) : null;
    
    const affectedCount = selectedEntity ? selectedEntity.affectedEmployees.length : 1;
    
    // For individual employees, show all vacant workstations
    if (formData.type === 'employee' || affectedCount <= 1) {
      return workstations.filter(ws => ws.status === 'vacant');
    }
    
    // For groups, we need to find zones/areas with enough consecutive vacant workstations
    const vacantWorkstations = workstations.filter(ws => ws.status === 'vacant');
    
    // Group vacant workstations by building-floor-zone
    const workstationsByZone = vacantWorkstations.reduce((acc: Record<string, any>, ws) => {
      const zoneKey = `${ws.building}-${ws.floor}-${ws.zone}`;
      if (!acc[zoneKey]) {
        acc[zoneKey] = [];
      }
      acc[zoneKey].push(ws);
      return acc;
    }, {});
    
    // Find zones that have enough vacant workstations
    const suitableWorkstations: any[] = [];
    Object.entries(workstationsByZone).forEach(([zoneKey, zoneWorkstations]) => {
      if (zoneWorkstations.length >= affectedCount) {
        // Add all workstations from zones that can accommodate the group
        suitableWorkstations.push(...zoneWorkstations);
      }
    });
    
    return suitableWorkstations;
  }, [workstations, formData.type, formData.entityId, getEntitiesByType, lastUpdate]);

  // Filtered move requests
  const filteredMoveRequests = useMemo(() => {
    return moveRequests.filter(request => {
      const matchesType = filterType === 'all' || request.type === filterType;
      const matchesStatus = filterStatus === 'all' || request.status === filterStatus;
      const matchesSearch = !searchTerm || 
        request.entityName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.targetWorkstationCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        request.reason.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchesType && matchesStatus && matchesSearch;
    });
  }, [moveRequests, filterType, filterStatus, searchTerm]);

  // Validate workstation availability
  const validateWorkstation = useCallback((workstationId: string, excludeRequestId?: string) => {
    const workstation = workstations.find(ws => ws.id === workstationId);
    if (!workstation) {
      return { isValid: false, message: 'Workstation not found' };
    }

    if (workstation.status === 'occupied') {
      return { isValid: false, message: `Workstation ${workstation.code} is currently occupied by ${workstation.assignedUser}` };
    }

    // Check if workstation is already planned for the same date
    const conflictingRequest = moveRequests.find(req => 
      req.id !== excludeRequestId &&
      req.targetWorkstationId === workstationId &&
      req.status !== 'cancelled' &&
      req.status !== 'completed'
    );

    if (conflictingRequest) {
      return { 
        isValid: false, 
        message: `Workstation ${workstation.code} is already planned for ${conflictingRequest.entityName} on ${conflictingRequest.scheduledDate}` 
      };
    }

    return { isValid: true, message: '' };
  }, [workstations, moveRequests]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validate required fields
    if (!formData.entityId || !formData.targetWorkstationId || !formData.scheduledDate || !formData.reason) {
      setErrorMessage('Please fill in all required fields');
      return;
    }

    // Validate workstation availability
    const validation = validateWorkstation(formData.targetWorkstationId, editingMove?.id);
    if (!validation.isValid) {
      setErrorMessage(validation.message);
      return;
    }

    // Get entity details
    const entities = getEntitiesByType(formData.type);
    const selectedEntity = entities.find(entity => entity.id === formData.entityId);
    if (!selectedEntity) {
      setErrorMessage('Selected entity not found');
      return;
    }

    // Get target workstation
    const targetWorkstation = workstations.find(ws => ws.id === formData.targetWorkstationId);
    if (!targetWorkstation) {
      setErrorMessage('Target workstation not found');
      return;
    }

    try {
      const moveRequest: MoveRequestLocal = {
        id: editingMove?.id || `move-${Date.now()}`,
        type: formData.type,
        entityId: formData.entityId,
        entityName: selectedEntity.name,
        currentLocation: selectedEntity.currentLocation,
        targetWorkstationId: formData.targetWorkstationId,
        targetWorkstationCode: targetWorkstation.code,
        scheduledDate: formData.scheduledDate,
        reason: formData.reason,
        status: editingMove?.status || 'planned',
        priority: formData.priority,
        requestedBy: user?.name || 'Current User',
        requestedDate: editingMove?.requestedDate || new Date().toISOString().split('T')[0],
        notes: formData.notes,
        affectedEmployees: selectedEntity.affectedEmployees
      };

      // Save to database
      const dbMoveRequest = {
        title: `${moveRequest.type} move: ${moveRequest.entityName}`,
        description: moveRequest.notes,
        moveType: moveRequest.type === 'employee' ? 'individual' : 'team',
        moveScope: 'workstation',
        priority: moveRequest.priority,
        requestedDate: moveRequest.requestedDate,
        scheduledStartDate: moveRequest.scheduledDate,
        requestedByName: moveRequest.requestedBy,
        businessReason: moveRequest.reason,
        metadata: {
          entityType: moveRequest.type,
          entityId: moveRequest.entityId,
          entityName: moveRequest.entityName,
          currentLocation: moveRequest.currentLocation,
          targetWorkstationId: moveRequest.targetWorkstationId,
          targetWorkstationCode: moveRequest.targetWorkstationCode,
          affectedEmployees: moveRequest.affectedEmployees
        }
      };

      let createdRequestId: string;

      if (editingMove) {
        await movePlanningService.update(moveRequest.id, {
          title: dbMoveRequest.title,
          description: dbMoveRequest.description,
          business_reason: dbMoveRequest.businessReason,
          scheduled_start_date: dbMoveRequest.scheduledStartDate,
          metadata: dbMoveRequest.metadata
        } as any);
        createdRequestId = moveRequest.id;
        setSuccessMessage('Move request updated successfully');
      } else {
        const result = await movePlanningService.create(dbMoveRequest);
        if (!result.success) {
          throw new Error(result.error || 'Failed to create move request');
        }
        createdRequestId = result.requestId!;
        setSuccessMessage('Move request created successfully');

        // Create move request items for tracking
        await createMoveRequestItems(createdRequestId, moveRequest);
      }

      // Reload from database
      await loadMoveRequests();

      setShowAddModal(false);
      setEditingMove(null);
      resetForm();

      dataEmitter.emit('moveRequestUpdated');
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('Error saving move request:', error);
      setErrorMessage('Failed to save move request. Please try again.');
    }
  }, [formData, editingMove, moveRequests, validateWorkstation, getEntitiesByType, workstations, dataEmitter, user]);

  // Reset form
  const resetForm = useCallback(() => {
    setFormData({
      type: 'employee',
      entityId: '',
      entityName: '',
      targetWorkstationId: '',
      scheduledDate: '',
      reason: '',
      priority: 'medium',
      notes: ''
    });
  }, []);

  // Handle edit
  const handleEdit = useCallback((request: MoveRequestLocal) => {
    setFormData({
      type: request.type,
      entityId: request.entityId,
      entityName: request.entityName,
      targetWorkstationId: request.targetWorkstationId,
      scheduledDate: request.scheduledDate,
      reason: request.reason,
      priority: request.priority,
      notes: request.notes || ''
    });
    setEditingMove(request);
    setShowAddModal(true);
  }, []);

  // Handle delete
  const handleDelete = useCallback(async (id: string) => {
    try {
      await movePlanningService.delete(id);

      // Reload from database
      await loadMoveRequests();

      setShowDeleteConfirm(null);
      setSuccessMessage('Move request deleted successfully');

      dataEmitter.emit('moveRequestDeleted');
      dataEmitter.emit('dataChanged');
    } catch (error) {
      console.error('Error deleting move request:', error);
      setErrorMessage('Failed to delete move request. Please try again.');
    }
  }, [loadMoveRequests, dataEmitter]);

  // Handle status change
  const handleStatusChange = useCallback(async (id: string, newStatus: MoveRequestLocal['status']) => {
    try {
      const moveRequest = moveRequests.find(req => req.id === id);
      if (!moveRequest) {
        setErrorMessage('Move request not found');
        return;
      }

      // Update move request status in the database
      const updateResult = await movePlanningService.updateStatus(
        id,
        newStatus,
        user?.name || 'Current User',
        newStatus === 'completed' ? 'Move completed and changes applied automatically' : undefined
      );

      if (!updateResult.success) {
        setErrorMessage(`Failed to update move request: ${updateResult.error}`);
        return;
      }

      // If completing the move, apply the changes using database function
      if (newStatus === 'completed') {
        const { getEffectiveClient } = await import('../lib/database');
        const client = getEffectiveClient();
        const { data, error } = await client.rpc('apply_completed_move', {
          p_move_request_id: id,
          p_completed_by: user?.name || 'Current User'
        });

        if (error) {
          console.error('Error applying move:', error);
          setErrorMessage('Move status updated but failed to apply changes. Please apply manually.');
        } else if (data && !data.success) {
          setErrorMessage(`Move status updated but: ${data.error}`);
        } else {
          const affected = data?.affected_count || 0;
          const errors = data?.error_count || 0;
          if (errors > 0) {
            setSuccessMessage(`Move completed with ${affected} changes and ${errors} errors`);
          } else {
            setSuccessMessage(`Move completed successfully! ${affected} employee(s) relocated.`);
          }
        }
      } else {
        setSuccessMessage(`Move request ${newStatus} successfully`);
      }

      // Reload from database
      await loadMoveRequests();

      dataEmitter.emit('moveRequestStatusChanged');
      dataEmitter.emit('dataChanged');
      dataEmitter.emit('employeesUpdated');
      dataEmitter.emit('workstationsUpdated');

    } catch (error) {
      console.error('Error changing move request status:', error);
      setErrorMessage('Failed to update move request. Please try again.');
    }
  }, [moveRequests, loadMoveRequests, dataEmitter, user]);

  // Get type icon
  const getTypeIcon = useCallback((type: MoveRequestLocal['type']) => {
    switch (type) {
      case 'employee': return <UserIcon className="w-4 h-4" />;
      case 'team': return <Users className="w-4 h-4" />;
      case 'unit': return <Briefcase className="w-4 h-4" />;
      case 'department': return <Building className="w-4 h-4" />;
      case 'directorate': return <Building2 className="w-4 h-4" />;
      default: return <MapPin className="w-4 h-4" />;
    }
  }, []);

  // Get status color
  const getStatusColor = useCallback((status: MoveRequestLocal['status']) => {
    switch (status) {
      case 'planned': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'approved': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'completed': return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
      case 'cancelled': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300';
    }
  }, []);

  // Get priority color
  const getPriorityColor = useCallback((priority: MoveRequestLocal['priority']) => {
    switch (priority) {
      case 'urgent': return 'bg-red-500';
      case 'high': return 'bg-orange-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  }, []);

  // Clear messages after 5 seconds
  useEffect(() => {
    if (errorMessage || successMessage) {
      const timer = setTimeout(() => {
        setErrorMessage(null);
        setSuccessMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage, successMessage]);

  // Statistics
  const stats = useMemo(() => ({
    total: moveRequests.length,
    planned: moveRequests.filter(req => req.status === 'planned').length,
    approved: moveRequests.filter(req => req.status === 'approved').length,
    inProgress: moveRequests.filter(req => req.status === 'in_progress').length,
    completed: moveRequests.filter(req => req.status === 'completed').length
  }), [moveRequests]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Move Planning</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">Plan and manage upcoming employee moves</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="px-4 py-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors flex items-center space-x-2"
          >
            <Filter className="w-4 h-4" />
            <span>Filters</span>
            {showFilters ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          {hasPermission('manage-employees') && (
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Plan Move</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Messages */}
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Total Requests</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{stats.total}</p>
            </div>
            <Calendar className="w-8 h-8 text-primary-600 dark:text-primary-400" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Planned</p>
              <p className="text-2xl font-heading text-blue-600">{stats.planned}</p>
            </div>
            <Clock className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Approved</p>
              <p className="text-2xl font-heading text-green-600">{stats.approved}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">In Progress</p>
              <p className="text-2xl font-heading text-yellow-600">{stats.inProgress}</p>
            </div>
            <div className="w-8 h-8 bg-yellow-100 dark:bg-yellow-900 rounded-full flex items-center justify-center">
              <div className="w-3 h-3 bg-yellow-500 dark:bg-yellow-400 rounded-full animate-pulse"></div>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Completed</p>
              <p className="text-2xl font-heading text-gray-600">{stats.completed}</p>
            </div>
            <div className="w-8 h-8 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search moves..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              />
            </div>
            
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Types</option>
              <option value="employee">Employee</option>
              <option value="team">Team</option>
              <option value="unit">Unit</option>
              <option value="department">Department</option>
              <option value="directorate">Directorate</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Status</option>
              <option value="planned">Planned</option>
              <option value="approved">Approved</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
              <Filter className="w-4 h-4 mr-2" />
              {filteredMoveRequests.length} of {moveRequests.length} requests
            </div>
          </div>
        </div>
      )}

      {/* Move Requests List */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="p-6">
          <div className="space-y-4">
            {filteredMoveRequests.map((request) => (
              <div
                key={request.id}
                className="border border-gray-200 dark:border-neutral-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-4">
                    <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium bg-gray-100 dark:bg-neutral-700 text-gray-800 dark:text-gray-200`}>
                      {getTypeIcon(request.type)}
                      <span className="capitalize">{request.type}</span>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full ${getPriorityColor(request.priority)}`}></div>
                      <span className="text-sm text-gray-600 dark:text-gray-400 capitalize">{request.priority}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(request.status)}`}>
                      {request.status.replace('-', ' ')}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400">{request.scheduledDate}</span>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div>
                    <h3 className="font-employee text-gray-900 dark:text-white">{request.entityName}</h3>
                    <p className="text-sm font-notes text-gray-600 dark:text-gray-300">
                      From: {request.currentLocation || 'Not assigned'}
                    </p>
                    <p className="text-sm font-notes text-gray-600 dark:text-gray-300">
                      To: {request.targetWorkstationCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-text text-gray-700 dark:text-gray-300 mb-1">
                      <strong>Reason:</strong> {request.reason}
                    </p>
                    <p className="text-sm font-notes text-gray-500 dark:text-gray-400">
                      Affects {request.affectedEmployees.length} employee{request.affectedEmployees.length !== 1 ? 's' : ''}
                    </p>
                  </div>
                </div>
                
                {request.notes && (
                  <div className="mb-3 p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg">
                    <p className="text-sm font-text text-gray-700 dark:text-gray-300">
                      <strong>Notes:</strong> {request.notes}
                    </p>
                  </div>
                )}
                
                {hasPermission('manage-employees') && (
                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-neutral-700">
                    <div className="flex items-center space-x-2">
                      {request.status === 'planned' && (
                        <button
                          onClick={() => handleStatusChange(request.id, 'approved')}
                          className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700 transition-colors"
                        >
                          Approve
                        </button>
                      )}
                      {request.status === 'approved' && (
                        <button
                          onClick={() => handleStatusChange(request.id, 'in_progress')}
                          className="px-3 py-1 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700 transition-colors"
                        >
                          Start Move
                        </button>
                      )}
                      {request.status === 'in_progress' && (
                        <button
                          onClick={() => handleStatusChange(request.id, 'completed')}
                          className="px-3 py-1 bg-gray-600 text-white text-sm rounded hover:bg-gray-700 transition-colors"
                        >
                          Complete
                        </button>
                      )}
                      {(request.status === 'planned' || request.status === 'approved') && (
                        <button
                          onClick={() => handleStatusChange(request.id, 'cancelled')}
                          className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleEdit(request)}
                        className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setShowDeleteConfirm(request.id)}
                        className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          
          {filteredMoveRequests.length === 0 && (
            <div className="text-center py-12">
              <Calendar className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
              <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No move requests found</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {moveRequests.length === 0 
                  ? "Get started by planning your first move."
                  : "Try adjusting your search or filter criteria."
                }
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Move Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                {editingMove ? 'Edit Move Request' : 'Plan New Move'}
              </h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingMove(null);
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
                    Move Type *
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => {
                      setFormData({ 
                        ...formData, 
                        type: e.target.value as MoveRequestLocal['type'],
                        entityId: '',
                        entityName: ''
                      });
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  >
                    <option value="employee">Employee</option>
                    <option value="team">Team</option>
                    <option value="unit">Unit</option>
                    <option value="department">Department</option>
                    <option value="directorate">Directorate</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Select {formData.type} *
                  </label>
                  <select
                    value={formData.entityId}
                    onChange={(e) => {
                      const selectedEntity = getEntitiesByType(formData.type).find(entity => entity.id === e.target.value);
                      setFormData({ 
                        ...formData, 
                        entityId: e.target.value,
                        entityName: selectedEntity?.name || ''
                      });
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  >
                    <option value="">Select {formData.type}...</option>
                    {getEntitiesByType(formData.type).map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name} {entity.currentLocation && `(${entity.currentLocation})`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Target Workstation *
                  </label>
                  {(() => {
                    const selectedEntity = formData.entityId ? 
                      getEntitiesByType(formData.type).find(entity => entity.id === formData.entityId) : null;
                    const affectedCount = selectedEntity ? selectedEntity.affectedEmployees.length : 0;
                    
                    return (
                      <div className="space-y-2">
                        {affectedCount > 1 && (
                          <div className="text-sm text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 p-2 rounded">
                            <span className="font-medium">Group Move:</span> Need to accommodate {affectedCount} employees. 
                            Showing zones with sufficient vacant workstations.
                          </div>
                        )}
                        <select
                          value={formData.targetWorkstationId}
                          onChange={(e) => setFormData({ ...formData, targetWorkstationId: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                          required
                        >
                          <option value="">Select workstation...</option>
                          {availableWorkstations.map((ws) => {
                            // Group workstations by zone for better organization
                            const zoneKey = `${ws.building}-${ws.floor}-${ws.zone}`;
                            const zoneWorkstations = availableWorkstations.filter(w => 
                              w.building === ws.building && w.floor === ws.floor && w.zone === ws.zone
                            );
                            
                            return (
                              <option key={ws.id} value={ws.id}>
                                {ws.code} - {getBuildingName(ws.building)} {ws.floor.toUpperCase()} {ws.zone.toUpperCase()}
                                {affectedCount > 1 ? ` (Zone has ${zoneWorkstations.length} vacant)` : ''}
                              </option>
                            );
                          })}
                        </select>
                        {availableWorkstations.length === 0 && (
                          <div className="space-y-1">
                            <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                            {affectedCount > 1 
                              ? `No zones found with ${affectedCount} or more vacant workstations`
                              : 'No vacant workstations available'
                            }
                            </p>
                            {affectedCount > 1 && (
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                Consider splitting the move into smaller groups or freeing up workstations in the same zone.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Scheduled Date *
                  </label>
                  <input
                    type="date"
                    value={formData.scheduledDate}
                    onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as MoveRequestLocal['priority'] })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Reason for Move *
                </label>
                <textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Explain the reason for this move..."
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Additional Notes
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Any additional notes or requirements..."
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingMove(null);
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
                  <span>{editingMove ? 'Update' : 'Create'} Move Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-red-600 dark:text-red-400">Delete Move Request</h2>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Are you sure you want to delete this move request? This action cannot be undone.
            </p>
            
            <div className="flex justify-end space-x-3">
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
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MovePlanning;