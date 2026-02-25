import React, { memo, useMemo } from 'react';
import type { AppWorkstation } from '../../types';
import { User as UserIcon, CreditCard as Edit, Trash2 } from 'lucide-react';
/**
 * Memoized Workstation Row Component
 * Optimized for performance in large lists
 */

interface WorkstationRowProps {
  workstation: AppWorkstation;
  getBuildingName: (buildingId: string) => string;
  hasPermission: (permission: string) => boolean;
  onEdit: (workstation: AppWorkstation) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: 'occupied' | 'vacant') => void;
}

const WorkstationRow: React.FC<WorkstationRowProps> = memo(({
  workstation,
  getBuildingName = (id: string) => id,
  hasPermission,
  onEdit,
  onDelete,
  onStatusChange
}) => {
  const buildingName = useMemo(() => getBuildingName(workstation.building), [getBuildingName, workstation.building]);
  
  return (
    <tr className="border-b border-gray-100 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-700">
      <td className="py-3 px-4 text-gray-900 dark:text-white">
        {buildingName}
      </td>
      <td className="py-3 px-4 text-gray-900 dark:text-white">
        {workstation.floor.toUpperCase()}
      </td>
      <td className="py-3 px-4 text-gray-900 dark:text-white">
        {workstation.zone.toUpperCase()}
      </td>
      <td className="py-3 px-4 text-gray-900 dark:text-white font-employee">
        {workstation.code}
      </td>
      <td className="py-3 px-4 text-gray-900 dark:text-white">
        {workstation.roomNumber ? (
          <div>
            <div className="font-medium">{workstation.roomNumber}</div>
            {workstation.roomType && (
              <div className="text-sm text-gray-500 dark:text-gray-400">{workstation.roomType}</div>
            )}
          </div>
        ) : (
          <span className="text-gray-400 dark:text-gray-500">-</span>
        )}
      </td>
      <td className="py-3 px-4">
        {hasPermission('manage-workstations') ? (
          <select
            value={workstation.status}
            onChange={(e) => onStatusChange(workstation.id, e.target.value as 'occupied' | 'vacant')}
            className={`px-2 py-1 text-xs font-medium rounded-full border-0 focus:ring-2 focus:ring-primary-500 ${
              workstation.status === 'occupied' 
                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            }`}
            aria-label={`Status for workstation ${workstation.code}`}
          >
            <option value="occupied">Occupied</option>
            <option value="vacant">Available</option>
          </select>
        ) : (
          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
            workstation.status === 'occupied' 
              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
              : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
          }`}>
            {workstation.status === 'occupied' ? 'Occupied' : 'Available'}
          </span>
        )}
      </td>
      <td className="py-3 px-4 text-gray-900 dark:text-white">
        {workstation.assignedUser ? (
          <div className="flex items-center space-x-2">
            <UserIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
            <span className="font-employee">{workstation.assignedUser}</span>
          </div>
        ) : (
          <span className="text-gray-400 dark:text-gray-500">Not Assigned</span>
        )}
      </td>
      {hasPermission('manage-workstations') && (
        <td className="py-3 px-4">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onEdit(workstation)}
              className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300 transition-colors p-1"
              aria-label={`Edit workstation ${workstation.code}`}
              title={`Edit workstation ${workstation.code}`}
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(workstation.id)}
              className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 transition-colors p-1"
              aria-label={`Delete workstation ${workstation.code}`}
              title={`Delete workstation ${workstation.code}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      )}
    </tr>
  );
});

WorkstationRow.displayName = 'WorkstationRow';


export default WorkstationRow;