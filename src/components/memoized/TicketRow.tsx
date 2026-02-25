/**
 * Memoized Ticket Row Component
 * Optimized for performance in large lists
 */
import React, { memo } from 'react';
import type { JiraTicket } from '../../types';
import { 
  Clock, 
  User as UserIcon, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  MapPin,
  Calendar
} from 'lucide-react';

interface TicketRowProps {
  ticket: JiraTicket;
  hasPermission: (permission: string) => boolean;
  onTicketAction: (ticketId: string, action: 'process' | 'ignore' | 'retry') => void;
  onTicketClick: (ticket: JiraTicket) => void;
  getTypeIcon: (type: string) => React.ReactElement;
  getTypeColor: (type: string) => string;
  getStatusColor: (status: string) => string;
  getPriorityColor: (priority: string) => string;
}

const TicketRow: React.FC<TicketRowProps> = memo(({
  ticket,
  hasPermission,
  onTicketAction,
  onTicketClick,
  getTypeIcon,
  getTypeColor,
  getStatusColor,
  getPriorityColor
}) => {
  return (
    <div
      className="border border-gray-200 dark:border-neutral-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
      onClick={() => onTicketClick(ticket)}
      role="button"
      tabIndex={0}
      aria-label={`Ticket ${ticket.id} - ${ticket.ticketSummary}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTicketClick(ticket);
        }
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium ${getTypeColor(ticket.issueType)}`}>
            {getTypeIcon(ticket.issueType)}
            <span className="capitalize">{ticket.issueType.replace('-', ' ')}</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${getPriorityColor(ticket.priority)}`}></div>
            <span className="text-sm text-gray-600 capitalize">{ticket.priority}</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(ticket.status)}`}>
            {ticket.status.replace('-', ' ')}
          </span>
          <span className="text-sm text-gray-500">#{ticket.id}</span>
        </div>
      </div>
      
      <div className="mt-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-employee text-gray-900 dark:text-white">{ticket.ticketSummary}</h3>
            <p className="text-sm font-notes text-gray-600 dark:text-gray-300">{ticket.aprName} • {ticket.ticketKey}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-notes text-gray-500 dark:text-gray-400">Created: {new Date(ticket.createdAt).toLocaleDateString()}</p>
            <p className="text-sm font-notes text-gray-500 dark:text-gray-400">Reporter: {ticket.reporterName}</p>
          </div>
        </div>
        
        <p className="mt-2 text-sm font-text text-gray-700 dark:text-gray-300">{ticket.description || 'No description provided'}</p>
      </div>
      
      {hasPermission('view-jira-queue') && ticket.status === 'new' && (
        <div className="mt-4 flex items-center space-x-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onTicketAction(ticket.id, 'process');
            }}
            className="px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 transition-colors"
            aria-label={`Process ticket ${ticket.id}`}
          >
            Process
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onTicketAction(ticket.id, 'ignore');
            }}
            className="px-3 py-1 bg-gray-600 text-white text-sm rounded hover:bg-gray-700 transition-colors"
            aria-label={`Ignore ticket ${ticket.id}`}
          >
            Ignore
          </button>
        </div>
      )}
    </div>
  );
});

TicketRow.displayName = 'TicketRow';

export default TicketRow;