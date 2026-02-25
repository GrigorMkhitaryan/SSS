import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseAvailable, getEffectiveClient } from '../lib/database';
import { useData } from '../contexts/DataContext';
import {
  buildingService,
  floorService,
  orgEntityService,
  dependencyService,
  renameHistoryService,
  type Building,
  type Floor,
  type OrgEntity,
  type DeleteResult,
  type RenameResult
} from '../services/buildingService';
import { Building2, Home, Plus, CreditCard as Edit, Trash2, X, Save, AlertCircle, CheckCircle, Users, MapPin, Search, Filter, Eye, EyeOff, ChevronDown, ChevronRight, Archive, History, Shield, RefreshCw } from 'lucide-react';

const BuildingsOrgStructure: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { dataEmitter } = useData();
  
  const [activeTab, setActiveTab] = useState<'locations' | 'organization'>('locations');
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Record<string, Floor[]>>({});
  const [orgEntities, setOrgEntities] = useState<OrgEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modal states
  const [showCreateBuildingModal, setShowCreateBuildingModal] = useState(false);
  const [showCreateFloorModal, setShowCreateFloorModal] = useState(false);
  const [showCreateOrgModal, setShowCreateOrgModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRenameHistoryModal, setShowRenameHistoryModal] = useState(false);

  // Edit states
  const [editingEntity, setEditingEntity] = useState<any>(null);
  const [editingType, setEditingType] = useState<'building' | 'floor' | 'org'>('building');
  const [deletingEntity, setDeletingEntity] = useState<any>(null);
  const [deleteMode, setDeleteMode] = useState<'restrict' | 'soft' | 'force'>('restrict');
  const [dependencies, setDependencies] = useState<any>(null);

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [expandedBuildings, setExpandedBuildings] = useState<Set<string>>(new Set());
  const [expandedOrgEntities, setExpandedOrgEntities] = useState<Set<string>>(new Set());

  // Form states
  const [buildingForm, setBuildingForm] = useState({
    name: '',
    address: '',
    description: ''
  });

  const [floorForm, setFloorForm] = useState({
    buildingId: '',
    name: '',
    floorNumber: '',
    description: ''
  });

  const [orgForm, setOrgForm] = useState({
    type: 'department' as 'directorate' | 'department' | 'unit' | 'team',
    parentId: '',
    directorateId: '',
    departmentId: '',
    unitId: '',
    name: '',
    code: '',
    description: ''
  });

  // Check permissions
  if (!hasPermission('system-settings') && !hasPermission('manage-employees')) {
    return (
      <div className="p-8 text-center">
        <Shield className="w-12 h-12 mx-auto mb-4 text-gray-400" />
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Access Denied</h3>
        <p className="text-gray-600 dark:text-gray-400">
          You don't have permission to manage buildings and organizational structure.
        </p>
      </div>
    );
  }

  // Load data
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if database is available
      if (!isSupabaseAvailable()) {
        setError('Database not available. Buildings & Org Structure requires database connection.');
        setLoading(false);
        return;
      }

      // Check if required tables exist by testing a simple query
      try {
        const client = getEffectiveClient();
        await client.from('buildings').select('count', { count: 'exact', head: true });
      } catch (tableError: any) {
        if (tableError.code === 'PGRST205' || tableError.message?.includes('Could not find the table')) {
          setFatalError('Required database tables are missing. Please run the database migrations first.');
          setBuildings([]);
          setFloors([]);
          setOrgEntities([]);
          setLoading(false);
          return;
        }
        throw tableError;
      }

      // Load buildings
      const buildingsData = await buildingService.getAll();
      setBuildings(buildingsData);

      // Load floors for each building
      const floorsData: Record<string, Floor[]> = {};
      for (const building of buildingsData) {
        try {
          floorsData[building.id] = await floorService.getByBuilding(building.id);
        } catch (err) {
          console.warn(`Failed to load floors for building ${building.id}:`, err);
          floorsData[building.id] = [];
        }
      }
      setFloors(floorsData);

      // Load organizational hierarchy
      const orgData = await orgEntityService.getHierarchy();
      setOrgEntities(orgData);

    } catch (err) {
      console.error('Failed to load buildings and org structure:', err);
      if (err instanceof Error) {
        if (err.message.includes('Could not find the table')) {
          setFatalError('Database tables are missing. Please apply the required migrations to create the buildings and organizational structure tables.');
        } else {
          setFatalError(`Failed to load data: ${err.message}`);
        }
      } else {
        setFatalError('Failed to load buildings and org structure');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Memoized org entity lists for cascading dropdowns
  const directorates = useMemo(() =>
    orgEntities.filter(e => e.type === 'directorate'),
    [orgEntities]
  );

  const availableDepartments = useMemo(() =>
    orgEntities.filter(e =>
      e.type === 'department' &&
      (!orgForm.directorateId || e.parentId === orgForm.directorateId)
    ),
    [orgEntities, orgForm.directorateId]
  );

  const availableUnits = useMemo(() =>
    orgEntities.filter(e =>
      e.type === 'unit' &&
      (!orgForm.departmentId || e.parentId === orgForm.departmentId)
    ),
    [orgEntities, orgForm.departmentId]
  );

  // Handle building creation
  const handleCreateBuilding = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (!buildingForm.name.trim()) {
        setError('Building name is required');
        return;
      }

      await buildingService.create({
        name: buildingForm.name,
        address: buildingForm.address,
        description: buildingForm.description,
        createdBy: user ? `${user.name} ${user.surname}` : 'system'
      });

      setSuccess('Building created successfully');
      setShowCreateBuildingModal(false);
      setBuildingForm({ name: '', address: '', description: '' });
      await loadData();
      dataEmitter.emit('buildingsUpdated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create building');
    }
  }, [buildingForm, user, loadData, dataEmitter]);

  // Handle floor creation
  const handleCreateFloor = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (!floorForm.buildingId || !floorForm.name.trim()) {
        setError('Building and floor name are required');
        return;
      }

      await floorService.create({
        buildingId: floorForm.buildingId,
        name: floorForm.name,
        floorNumber: floorForm.floorNumber ? parseInt(floorForm.floorNumber) : undefined,
        description: floorForm.description,
        createdBy: user ? `${user.name} ${user.surname}` : 'system'
      });

      setSuccess('Floor created successfully');
      setShowCreateFloorModal(false);
      setFloorForm({ buildingId: '', name: '', floorNumber: '', description: '' });
      await loadData();
      dataEmitter.emit('floorsUpdated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create floor');
    }
  }, [floorForm, user, loadData, dataEmitter]);

  // Handle org entity creation
  const handleCreateOrgEntity = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (!orgForm.name.trim()) {
        setError('Entity name is required');
        return;
      }

      // Determine the correct parent ID based on type
      let parentId: string | undefined;
      if (orgForm.type === 'department') {
        parentId = orgForm.directorateId || orgForm.parentId || undefined;
      } else if (orgForm.type === 'unit') {
        parentId = orgForm.departmentId || orgForm.parentId || undefined;
      } else if (orgForm.type === 'team') {
        parentId = orgForm.unitId || orgForm.parentId || undefined;
      }

      await orgEntityService.create({
        type: orgForm.type,
        parentId,
        name: orgForm.name,
        code: orgForm.code,
        description: orgForm.description,
        createdBy: user ? `${user.name} ${user.surname}` : 'system'
      });

      setSuccess(`${orgForm.type} created successfully`);
      setShowCreateOrgModal(false);
      setOrgForm({ type: 'department', parentId: '', directorateId: '', departmentId: '', unitId: '', name: '', code: '', description: '' });
      await loadData();
      dataEmitter.emit('orgEntitiesUpdated');
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to create ${orgForm.type}`);
    }
  }, [orgForm, user, loadData, dataEmitter]);

  // Handle rename
  const handleRename = useCallback(async () => {
    setError(null);

    try {
      let result: RenameResult;
      const renamedBy = user ? `${user.name} ${user.surname}` : 'system';

      if (editingType === 'building') {
        result = await buildingService.rename(editingEntity.id, editingEntity.name, renamedBy);
      } else if (editingType === 'floor') {
        result = await floorService.rename(editingEntity.id, editingEntity.name, renamedBy);
      } else {
        result = await orgEntityService.rename(
          editingEntity.id, 
          editingEntity.name, 
          editingEntity.code, 
          renamedBy
        );
      }

      if (result.success) {
        setSuccess(`${editingType} renamed successfully. ${result.affectedWorkstations || 0} workstations and ${result.affectedEmployees || 0} employees updated.`);
        setShowEditModal(false);
        setEditingEntity(null);
        await loadData();
        dataEmitter.emit('dataChanged');
      } else {
        setError(result.error || 'Rename failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename');
    }
  }, [editingEntity, editingType, user, loadData, dataEmitter]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    setError(null);

    try {
      let result: DeleteResult;
      const deletedBy = user ? `${user.name} ${user.surname}` : 'system';

      if (editingType === 'building') {
        result = await buildingService.delete(deletingEntity.id, deleteMode, deletedBy);
      } else if (editingType === 'floor') {
        result = await floorService.delete(deletingEntity.id, deleteMode, deletedBy);
      } else {
        result = await orgEntityService.delete(deletingEntity.id, deleteMode, deletedBy);
      }

      if (result.success) {
        setSuccess(`${editingType} ${deleteMode === 'soft' ? 'archived' : 'deleted'} successfully`);
        setShowDeleteModal(false);
        setDeletingEntity(null);
        setDependencies(null);
        await loadData();
        dataEmitter.emit('dataChanged');
      } else {
        setError(result.error || 'Delete failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
    }
  }, [deletingEntity, editingType, deleteMode, user, loadData, dataEmitter]);

  // Prepare delete
  const prepareDelete = useCallback(async (entity: any, type: 'building' | 'floor' | 'org') => {
    try {
      setDeletingEntity(entity);
      setEditingType(type);

      if (type === 'building') {
        const deps = await dependencyService.checkBuildingDependencies(entity.id);
        setDependencies(deps);
      } else if (type === 'floor') {
        const deps = await dependencyService.checkFloorDependencies(entity.id);
        setDependencies(deps);
      }

      setShowDeleteModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check dependencies');
    }
  }, []);

  // Toggle building expansion
  const toggleBuildingExpansion = useCallback((buildingId: string) => {
    setExpandedBuildings(prev => {
      const newSet = new Set(prev);
      if (newSet.has(buildingId)) {
        newSet.delete(buildingId);
      } else {
        newSet.add(buildingId);
      }
      return newSet;
    });
  }, []);

  // Clear messages
  useEffect(() => {
    if (error || success) {
      const timer = setTimeout(() => {
        setError(null);
        setSuccess(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error, success]);

  // Filtered buildings
  const filteredBuildings = useMemo(() => {
    if (!searchTerm) return buildings;
    return buildings.filter(building =>
      building.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      building.address?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [buildings, searchTerm]);

  // Filtered org entities
  const filteredOrgEntities = useMemo(() => {
    if (!searchTerm) return orgEntities;
    return orgEntities.filter(entity =>
      entity.displayName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entity.code?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [orgEntities, searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        <span className="ml-3 text-gray-600 dark:text-gray-300">Loading structure data...</span>
      </div>
    );
  }

  if (fatalError) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Buildings & Org Structure</h2>
            <p className="text-gray-600 dark:text-gray-300 font-text">Manage buildings, floors, and organizational hierarchy</p>
          </div>
        </div>

        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-lg font-medium text-red-800 dark:text-red-200 mb-2">
                Database Setup Required
              </h3>
              <p className="text-red-700 dark:text-red-300 mb-4">
                {fatalError}
              </p>

              {fatalError?.includes('tables are missing') && (
                <div className="bg-red-100 dark:bg-red-900/30 rounded-lg p-4 mb-4">
                  <h4 className="font-medium text-red-800 dark:text-red-200 mb-2">Required Actions:</h4>
                  <ol className="text-sm text-red-700 dark:text-red-300 space-y-1 list-decimal list-inside">
                    <li>The database tables need to be created. Contact your administrator.</li>
                    <li>Required migrations: <code className="bg-red-200 dark:bg-red-800 px-1 rounded">create_buildings_floors_tables</code></li>
                    <li>Click "Retry" below after migrations are applied</li>
                  </ol>
                </div>
              )}
              
              <button
                onClick={loadData}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Buildings & Org Structure</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">
            Manage buildings, floors, and organizational hierarchy with full synchronization
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowRenameHistoryModal(true)}
            className="px-4 py-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors flex items-center space-x-2"
          >
            <History className="w-4 h-4" />
            <span>Rename History</span>
          </button>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="px-4 py-2 bg-gray-100 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors flex items-center space-x-2"
          >
            <Filter className="w-4 h-4" />
            <span>Filters</span>
            {showFilters ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Status Messages */}
      {error && (
        <div className="p-4 rounded-lg flex items-center space-x-2 bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-lg flex items-center space-x-2 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300">
          <CheckCircle className="w-5 h-5" />
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="ml-auto">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      {showFilters && (
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search buildings, floors, or organizations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="border-b border-gray-200 dark:border-neutral-700">
          <nav className="flex space-x-8 px-6">
            <button
              onClick={() => setActiveTab('locations')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors flex items-center space-x-2 ${
                activeTab === 'locations'
                  ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Locations</span>
            </button>
            <button
              onClick={() => setActiveTab('organization')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors flex items-center space-x-2 ${
                activeTab === 'organization'
                  ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Organization</span>
            </button>
          </nav>
        </div>

        <div className="p-6">
          {/* Locations Tab */}
          {activeTab === 'locations' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-title text-gray-900 dark:text-white">Buildings & Floors</h3>
                <button
                  onClick={() => setShowCreateBuildingModal(true)}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Building</span>
                </button>
              </div>

              <div className="space-y-4">
                {filteredBuildings.map((building) => (
                  <div
                    key={building.id}
                    className="border border-gray-200 dark:border-neutral-700 rounded-lg p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => toggleBuildingExpansion(building.id)}
                          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                        >
                          {expandedBuildings.has(building.id) ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        <Building2 className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                        <div>
                          <h4 className="font-employee text-gray-900 dark:text-white">
                            {building.displayName}
                          </h4>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {floors[building.id]?.length || 0} floors • 
                            {building.address && ` ${building.address}`}
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => {
                            setEditingEntity({ ...building });
                            setEditingType('building');
                            setShowEditModal(true);
                          }}
                          className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                          title="Edit building"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => prepareDelete(building, 'building')}
                          className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                          title="Delete building"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Floors */}
                    {expandedBuildings.has(building.id) && (
                      <div className="mt-4 ml-8 space-y-2">
                        <div className="flex items-center justify-between">
                          <h5 className="text-sm font-medium text-gray-700 dark:text-gray-300">Floors</h5>
                          <button
                            onClick={() => {
                              setFloorForm({ ...floorForm, buildingId: building.id });
                              setShowCreateFloorModal(true);
                            }}
                            className="text-sm px-3 py-1 bg-secondary-600 text-white rounded hover:bg-secondary-700 transition-colors flex items-center space-x-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Floor</span>
                          </button>
                        </div>
                        
                        {floors[building.id]?.map((floor) => (
                          <div
                            key={floor.id}
                            className="flex items-center justify-between p-3 bg-gray-50 dark:bg-neutral-700 rounded-lg"
                          >
                            <div className="flex items-center space-x-2">
                              <Home className="w-4 h-4 text-secondary-600 dark:text-secondary-400" />
                              <span className="font-text text-gray-900 dark:text-white">
                                {floor.displayName}
                              </span>
                              {floor.floorNumber && (
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  (Level {floor.floorNumber})
                                </span>
                              )}
                            </div>
                            
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => {
                                  setEditingEntity({ ...floor });
                                  setEditingType('floor');
                                  setShowEditModal(true);
                                }}
                                className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                                title="Edit floor"
                              >
                                <Edit className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => prepareDelete(floor, 'floor')}
                                className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                                title="Delete floor"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                        
                        {(!floors[building.id] || floors[building.id].length === 0) && (
                          <div className="text-center py-4 text-gray-500 dark:text-gray-400 text-sm">
                            No floors in this building
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {filteredBuildings.length === 0 && (
                <div className="text-center py-12">
                  <Building2 className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No buildings found</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {buildings.length === 0 
                      ? "Get started by creating your first building."
                      : "Try adjusting your search criteria."
                    }
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Organization Tab */}
          {activeTab === 'organization' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-title text-gray-900 dark:text-white">Organizational Hierarchy</h3>
                <button
                  onClick={() => setShowCreateOrgModal(true)}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Entity</span>
                </button>
              </div>

              <div className="space-y-2">
                {filteredOrgEntities
                  .filter(entity => entity.type === 'directorate')
                  .map((directorate) => (
                    <div key={directorate.id} className="border border-gray-200 dark:border-neutral-700 rounded-lg">
                      <div className="p-4 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <button
                            onClick={() => {
                              const newSet = new Set(expandedOrgEntities);
                              if (newSet.has(directorate.id)) {
                                newSet.delete(directorate.id);
                              } else {
                                newSet.add(directorate.id);
                              }
                              setExpandedOrgEntities(newSet);
                            }}
                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                          >
                            {expandedOrgEntities.has(directorate.id) ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                          <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                          <div>
                            <h4 className="font-employee text-gray-900 dark:text-white">
                              {directorate.displayName}
                            </h4>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              Directorate • Code: {directorate.code}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => {
                              setEditingEntity({ ...directorate });
                              setEditingType('org');
                              setShowEditModal(true);
                            }}
                            className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                            title="Edit directorate"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => prepareDelete(directorate, 'org')}
                            className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                            title="Delete directorate"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Departments under this directorate */}
                      {expandedOrgEntities.has(directorate.id) && (
                        <div className="border-t border-gray-200 dark:border-neutral-700 p-4 bg-gray-50 dark:bg-neutral-700">
                          {filteredOrgEntities
                            .filter(entity => entity.type === 'department' && entity.parentId === directorate.id)
                            .map((department) => (
                              <div key={department.id} className="flex items-center justify-between p-2 hover:bg-gray-100 dark:hover:bg-neutral-600 rounded">
                                <div className="flex items-center space-x-2">
                                  <div className="w-4 h-4" /> {/* Spacer for alignment */}
                                  <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                  <span className="font-text text-gray-900 dark:text-white">
                                    {department.displayName}
                                  </span>
                                  <span className="text-xs text-gray-500 dark:text-gray-400">
                                    ({department.code})
                                  </span>
                                </div>
                                
                                <div className="flex items-center space-x-1">
                                  <button
                                    onClick={() => {
                                      setEditingEntity({ ...department });
                                      setEditingType('org');
                                      setShowEditModal(true);
                                    }}
                                    className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300"
                                    title="Edit department"
                                  >
                                    <Edit className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => prepareDelete(department, 'org')}
                                    className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300"
                                    title="Delete department"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  ))}
              </div>

              {filteredOrgEntities.filter(e => e.type === 'directorate').length === 0 && (
                <div className="text-center py-12">
                  <Users className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No organizational structure found</h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Get started by creating your first directorate.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create Building Modal */}
      {showCreateBuildingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create Building</h2>
              <button
                onClick={() => {
                  setShowCreateBuildingModal(false);
                  setBuildingForm({ name: '', address: '', description: '' });
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateBuilding} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Building Name *
                </label>
                <input
                  type="text"
                  value={buildingForm.name}
                  onChange={(e) => setBuildingForm({ ...buildingForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Enter building name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={buildingForm.address}
                  onChange={(e) => setBuildingForm({ ...buildingForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Enter building address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={buildingForm.description}
                  onChange={(e) => setBuildingForm({ ...buildingForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Enter building description"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateBuildingModal(false);
                    setBuildingForm({ name: '', address: '', description: '' });
                    setError(null);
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
                  <span>Create Building</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Floor Modal */}
      {showCreateFloorModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create Floor</h2>
              <button
                onClick={() => {
                  setShowCreateFloorModal(false);
                  setFloorForm({ buildingId: '', name: '', floorNumber: '', description: '' });
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateFloor} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Building *
                </label>
                <select
                  value={floorForm.buildingId}
                  onChange={(e) => setFloorForm({ ...floorForm, buildingId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  required
                >
                  <option value="">Select building...</option>
                  {buildings.map((building) => (
                    <option key={building.id} value={building.id}>
                      {building.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Floor Name *
                </label>
                <input
                  type="text"
                  value={floorForm.name}
                  onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="e.g., Floor 1, Ground Floor"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Floor Number
                </label>
                <input
                  type="number"
                  value={floorForm.floorNumber}
                  onChange={(e) => setFloorForm({ ...floorForm, floorNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="e.g., 1, 2, -1 for basement"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={floorForm.description}
                  onChange={(e) => setFloorForm({ ...floorForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="Enter floor description"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateFloorModal(false);
                    setFloorForm({ buildingId: '', name: '', floorNumber: '', description: '' });
                    setError(null);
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
                  <span>Create Floor</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Org Entity Modal */}
      {showCreateOrgModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create Organization Entity</h2>
              <button
                onClick={() => {
                  setShowCreateOrgModal(false);
                  setOrgForm({ type: 'department', parentId: '', name: '', code: '', description: '' });
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateOrgEntity} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Entity Type *
                </label>
                <select
                  value={orgForm.type}
                  onChange={(e) => setOrgForm({ 
                    ...orgForm, 
                    type: e.target.value as 'directorate' | 'department' | 'unit' | 'team',
                    parentId: '' // Reset parent when type changes
                  })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  required
                >
                  <option value="directorate">Directorate</option>
                  <option value="department">Department</option>
                  <option value="unit">Unit</option>
                  <option value="team">Team</option>
                </select>
              </div>

              {/* Department requires Directorate */}
              {orgForm.type === 'department' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Parent Directorate *
                  </label>
                  <select
                    value={orgForm.directorateId}
                    onChange={(e) => setOrgForm({ ...orgForm, directorateId: e.target.value, parentId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    required
                  >
                    <option value="">Select Directorate...</option>
                    {directorates.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.displayName} ({entity.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Unit requires Directorate then Department */}
              {orgForm.type === 'unit' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Parent Directorate *
                    </label>
                    <select
                      value={orgForm.directorateId}
                      onChange={(e) => setOrgForm({
                        ...orgForm,
                        directorateId: e.target.value,
                        departmentId: '',
                        parentId: ''
                      })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      required
                    >
                      <option value="">Select Directorate...</option>
                      {directorates.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.displayName} ({entity.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Parent Department *
                    </label>
                    <select
                      value={orgForm.departmentId}
                      onChange={(e) => setOrgForm({ ...orgForm, departmentId: e.target.value, parentId: e.target.value })}
                      disabled={!orgForm.directorateId}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      required
                    >
                      <option value="">{orgForm.directorateId ? 'Select Department...' : 'Select Directorate First'}</option>
                      {availableDepartments.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.displayName} ({entity.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Team requires Directorate, Department, then Unit */}
              {orgForm.type === 'team' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Parent Directorate *
                    </label>
                    <select
                      value={orgForm.directorateId}
                      onChange={(e) => setOrgForm({
                        ...orgForm,
                        directorateId: e.target.value,
                        departmentId: '',
                        unitId: '',
                        parentId: ''
                      })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      required
                    >
                      <option value="">Select Directorate...</option>
                      {directorates.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.displayName} ({entity.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Parent Department *
                    </label>
                    <select
                      value={orgForm.departmentId}
                      onChange={(e) => setOrgForm({
                        ...orgForm,
                        departmentId: e.target.value,
                        unitId: '',
                        parentId: ''
                      })}
                      disabled={!orgForm.directorateId}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      required
                    >
                      <option value="">{orgForm.directorateId ? 'Select Department...' : 'Select Directorate First'}</option>
                      {availableDepartments.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.displayName} ({entity.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Parent Unit *
                    </label>
                    <select
                      value={orgForm.unitId}
                      onChange={(e) => setOrgForm({ ...orgForm, unitId: e.target.value, parentId: e.target.value })}
                      disabled={!orgForm.departmentId}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      required
                    >
                      <option value="">{orgForm.departmentId ? 'Select Unit...' : 'Select Department First'}</option>
                      {availableUnits.map((entity) => (
                        <option key={entity.id} value={entity.id}>
                          {entity.displayName} ({entity.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={orgForm.name}
                  onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder={`Enter ${orgForm.type} name`}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Code
                </label>
                <input
                  type="text"
                  value={orgForm.code}
                  onChange={(e) => setOrgForm({ ...orgForm, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder="e.g., TECH, HR, ENG"
                  maxLength={10}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={orgForm.description}
                  onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  placeholder={`Enter ${orgForm.type} description`}
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateOrgModal(false);
                    setOrgForm({ type: 'department', parentId: '', directorateId: '', departmentId: '', unitId: '', name: '', code: '', description: '' });
                    setError(null);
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
                  <span>Create {orgForm.type}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && editingEntity && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Edit {editingType === 'org' ? editingEntity.type : editingType}
              </h2>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingEntity(null);
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={editingEntity.name || editingEntity.displayName || ''}
                  onChange={(e) => setEditingEntity({ ...editingEntity, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  required
                />
              </div>

              {editingType === 'org' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    value={editingEntity.code || ''}
                    onChange={(e) => setEditingEntity({ ...editingEntity, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                    maxLength={10}
                  />
                </div>
              )}

              {editingType === 'building' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={editingEntity.address || ''}
                    onChange={(e) => setEditingEntity({ ...editingEntity, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                  />
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingEntity(null);
                    setError(null);
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRename}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingEntity && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-red-600 dark:text-red-400">
                Delete {editingType === 'org' ? deletingEntity.type : editingType}
              </h2>
              <button
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeletingEntity(null);
                  setDependencies(null);
                  setError(null);
                }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-300">
                Are you sure you want to delete "{deletingEntity.displayName || deletingEntity.name}"?
              </p>

              {dependencies && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                  <h4 className="font-medium text-yellow-900 dark:text-yellow-200 mb-2">Dependencies Found:</h4>
                  <ul className="text-sm text-yellow-800 dark:text-yellow-300 space-y-1">
                    {dependencies.floors > 0 && <li>• {dependencies.floors} floors</li>}
                    {dependencies.workstations > 0 && <li>• {dependencies.workstations} workstations</li>}
                    {dependencies.employees > 0 && <li>• {dependencies.employees} employee assignments</li>}
                  </ul>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Delete Mode
                </label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="restrict"
                      checked={deleteMode === 'restrict'}
                      onChange={(e) => setDeleteMode(e.target.value as 'restrict')}
                      className="text-primary-600 focus:ring-primary-500"
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                      Restrict - Block if dependencies exist
                    </span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      value="soft"
                      checked={deleteMode === 'soft'}
                      onChange={(e) => setDeleteMode(e.target.value as 'soft')}
                      className="text-primary-600 focus:ring-primary-500"
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                      Archive - Hide from UI but keep data
                    </span>
                  </label>
                  {hasPermission('system-settings') && (
                    <label className="flex items-center">
                      <input
                        type="radio"
                        value="force"
                        checked={deleteMode === 'force'}
                        onChange={(e) => setDeleteMode(e.target.value as 'force')}
                        className="text-red-600 focus:ring-red-500"
                      />
                      <span className="ml-2 text-sm text-red-700 dark:text-red-300">
                        Force Delete - Remove all data (Admin only)
                      </span>
                    </label>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setDeletingEntity(null);
                    setDependencies(null);
                    setError(null);
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  className={`px-4 py-2 text-white rounded-lg transition-colors flex items-center space-x-2 ${
                    deleteMode === 'force' 
                      ? 'bg-red-600 hover:bg-red-700' 
                      : deleteMode === 'soft'
                      ? 'bg-yellow-600 hover:bg-yellow-700'
                      : 'bg-gray-600 hover:bg-gray-700'
                  }`}
                >
                  {deleteMode === 'soft' ? <Archive className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                  <span>
                    {deleteMode === 'soft' ? 'Archive' : deleteMode === 'force' ? 'Force Delete' : 'Delete'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuildingsOrgStructure;