import React, { useState, useEffect } from 'react';
import { X, Calendar, MapPin, Clock, Save } from 'lucide-react';
import { supabase, isSupabaseAvailable, getEffectiveClient } from '../lib/database';

interface Floor {
  id: string;
  building_id: string;
  name: string;
  display_name: string;
  floor_number?: number;
}

interface Building {
  id: string;
  name: string;
  display_name: string;
}

interface FloorAssignment {
  floorId: string;
  buildingId: string;
  assignmentType: 'temporary' | 'permanent';
  startDate?: string;
  endDate?: string;
}

interface FloorAssignmentModalProps {
  userId: string;
  userName: string;
  onClose: () => void;
  onSave: (assignments: FloorAssignment[]) => Promise<void>;
}

export const FloorAssignmentModal: React.FC<FloorAssignmentModalProps> = ({
  userId,
  userName,
  onClose,
  onSave,
}) => {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loadingBuildings, setLoadingBuildings] = useState(true);
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [selectedBuilding, setSelectedBuilding] = useState<string>('');
  const [assignments, setAssignments] = useState<FloorAssignment[]>([]);
  const [assignmentType, setAssignmentType] = useState<'temporary' | 'permanent'>('permanent');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadBuildings();
  }, []);

  useEffect(() => {
    if (selectedBuilding) {
      loadFloors(selectedBuilding);
    } else {
      setFloors([]);
    }
  }, [selectedBuilding]);

  const loadBuildings = async () => {
    if (!isSupabaseAvailable()) {
      setLoadingBuildings(false);
      return;
    }

    try {
      const client = getEffectiveClient();
      if (!client) return;

      const { data, error } = await client
        .from('buildings')
        .select('id, name, display_name')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;
      setBuildings(data || []);
    } catch (err) {
      console.error('Error loading buildings:', err);
      setError('Failed to load buildings');
    } finally {
      setLoadingBuildings(false);
    }
  };

  const loadFloors = async (buildingId: string) => {
    setLoadingFloors(true);
    try {
      const client = getEffectiveClient();
      if (!client) return;

      const { data, error } = await client
        .from('floors')
        .select('id, building_id, name, display_name, floor_number')
        .eq('building_id', buildingId)
        .eq('is_active', true)
        .order('floor_number');

      if (error) throw error;
      setFloors(data || []);
    } catch (err) {
      console.error('Error loading floors:', err);
      setError('Failed to load floors');
    } finally {
      setLoadingFloors(false);
    }
  };

  const handleAddFloor = (floorId: string) => {
    const floor = floors.find(f => f.id === floorId);
    if (!floor) return;

    if (assignmentType === 'temporary' && (!startDate || !endDate)) {
      setError('Please select both start and end dates for temporary assignment');
      return;
    }

    if (assignmentType === 'temporary' && new Date(startDate) >= new Date(endDate)) {
      setError('End date must be after start date');
      return;
    }

    const newAssignment: FloorAssignment = {
      floorId,
      buildingId: floor.building_id,
      assignmentType,
      ...(assignmentType === 'temporary' && {
        startDate,
        endDate,
      }),
    };

    setAssignments(prev => [...prev, newAssignment]);
    setError(null);
  };

  const handleRemoveAssignment = (index: number) => {
    setAssignments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (assignments.length === 0) {
      setError('Please add at least one floor assignment');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      await onSave(assignments);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to save floor assignments');
    } finally {
      setSaving(false);
    }
  };

  const getFloorDisplayName = (floorId: string): string => {
    const floor = floors.find(f => f.id === floorId);
    const building = buildings.find(b => b.id === floor?.building_id);
    return floor && building ? `${building.display_name} - ${floor.display_name}` : 'Unknown Floor';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Assign Floors to Receptionist
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {userName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <MapPin className="w-4 h-4 inline mr-1" />
                Building
              </label>
              <select
                value={selectedBuilding}
                onChange={(e) => setSelectedBuilding(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                disabled={loadingBuildings}
              >
                <option value="">Select a building...</option>
                {buildings.map(building => (
                  <option key={building.id} value={building.id}>
                    {building.display_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Floor
              </label>
              <select
                disabled={!selectedBuilding || loadingFloors}
                className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                onChange={(e) => e.target.value && handleAddFloor(e.target.value)}
                value=""
              >
                <option value="">Select a floor to add...</option>
                {floors.map(floor => (
                  <option key={floor.id} value={floor.id}>
                    {floor.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              <Clock className="w-4 h-4 inline mr-1" />
              Assignment Type
            </label>
            <div className="flex space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  value="permanent"
                  checked={assignmentType === 'permanent'}
                  onChange={() => setAssignmentType('permanent')}
                  className="w-4 h-4 text-primary-600 border-gray-300 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Permanent</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  value="temporary"
                  checked={assignmentType === 'temporary'}
                  onChange={() => setAssignmentType('temporary')}
                  className="w-4 h-4 text-primary-600 border-gray-300 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Temporary</span>
              </label>
            </div>
          </div>

          {assignmentType === 'temporary' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 dark:bg-neutral-700/50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {assignments.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Assigned Floors ({assignments.length})
              </h3>
              <div className="space-y-2">
                {assignments.map((assignment, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {getFloorDisplayName(assignment.floorId)}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                        {assignment.assignmentType === 'permanent' ? (
                          <span className="inline-flex items-center">
                            <Clock className="w-3 h-3 mr-1" />
                            Permanent Assignment
                          </span>
                        ) : (
                          <span className="inline-flex items-center">
                            <Calendar className="w-3 h-3 mr-1" />
                            {assignment.startDate} to {assignment.endDate}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveAssignment(index)}
                      className="text-red-600 hover:text-red-800 p-1"
                      title="Remove assignment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-neutral-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-white dark:bg-neutral-700 border border-gray-300 dark:border-neutral-600 rounded-lg hover:bg-gray-50 dark:hover:bg-neutral-600 transition-colors"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              disabled={saving || assignments.length === 0}
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Assignments</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
