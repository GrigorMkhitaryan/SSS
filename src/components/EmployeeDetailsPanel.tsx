import React, { useState, useEffect } from 'react';
import { X, MapPin, Building, Briefcase, User, ExternalLink, Calendar } from 'lucide-react';
import { supabase } from '../lib/database';

interface EmployeeDetails {
  id: string;
  name: string;
  employee_code: string;
  position: string;
  department: string;
  company_name: string;
  workstation_code: string | null;
  building: string | null;
  floor: string | null;
  zone: string | null;
  room_number: string | null;
  room_type: string | null;
  status: string;
  created_at: string;
}

interface EmployeeDetailsPanelProps {
  employeeId: string;
  onClose: () => void;
}

export default function EmployeeDetailsPanel({ employeeId, onClose }: EmployeeDetailsPanelProps) {
  const [employee, setEmployee] = useState<EmployeeDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [assignmentHistory, setAssignmentHistory] = useState<number>(0);

  useEffect(() => {
    const fetchEmployeeDetails = async () => {
      setLoading(true);
      try {
        const { data: empData, error: empError } = await supabase
          .from('employees')
          .select('*')
          .eq('id', employeeId)
          .maybeSingle();

        if (empError) throw empError;

        if (!empData) {
          setEmployee(null);
          return;
        }

        let workstationDetails = null;
        if (empData.employee_code) {
          const { data: wsData, error: wsError } = await supabase
            .from('workstations')
            .select('code, building, floor, zone, room_number, room_type')
            .eq('employee_code', empData.employee_code)
            .maybeSingle();

          if (!wsError && wsData) {
            workstationDetails = wsData;
          }
        }

        const employeeDetails: EmployeeDetails = {
          id: empData.id,
          name: empData.name,
          employee_code: empData.employee_code,
          position: empData.position,
          department: empData.department,
          company_name: empData.company_name,
          workstation_code: workstationDetails?.code || null,
          building: workstationDetails?.building || null,
          floor: workstationDetails?.floor || null,
          zone: workstationDetails?.zone || null,
          room_number: workstationDetails?.room_number || null,
          room_type: workstationDetails?.room_type || null,
          status: empData.status || 'active',
          created_at: empData.created_at,
        };

        setEmployee(employeeDetails);

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const { count } = await supabase
          .from('audit_logs')
          .select('*', { count: 'exact', head: true })
          .eq('entity_id', employeeId)
          .gte('created_at', thirtyDaysAgo.toISOString());

        setAssignmentHistory(count || 0);
      } catch (error) {
        console.error('Error fetching employee details:', error);
        setEmployee(null);
      } finally {
        setLoading(false);
      }
    };

    fetchEmployeeDetails();
  }, [employeeId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (loading) {
    return (
      <>
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity"
          onClick={onClose}
        />
        <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 overflow-hidden flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-800"></div>
        </div>
      </>
    );
  }

  if (!employee) {
    return (
      <>
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity"
          onClick={onClose}
        />
        <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 overflow-y-auto">
          <div className="p-6 text-center">
            <p className="text-slate-600">Employee details not found</p>
            <button
              onClick={onClose}
              className="mt-4 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
          <h2 className="text-xl font-semibold text-slate-900">Employee Details</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center space-x-4 pb-6 border-b border-slate-200">
            <div className="w-16 h-16 bg-gradient-to-br from-slate-100 to-slate-200 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-slate-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-2xl font-bold text-slate-900">{employee.name}</h3>
              <p className="text-sm text-slate-500">{employee.employee_code}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2 text-slate-500 mb-2">
                <Briefcase className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">Position</span>
              </div>
              <p className="text-slate-900 font-medium">{employee.position}</p>
            </div>

            <div>
              <div className="flex items-center space-x-2 text-slate-500 mb-2">
                <Building className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">Department</span>
              </div>
              <p className="text-slate-900 font-medium">{employee.department}</p>
              {employee.company_name && (
                <p className="text-sm text-slate-500 mt-1">{employee.company_name}</p>
              )}
            </div>

            {employee.workstation_code && (
              <div>
                <div className="flex items-center space-x-2 text-slate-500 mb-2">
                  <MapPin className="w-4 h-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Current Workstation</span>
                </div>
                <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600">Workstation:</span>
                    <span className="text-sm font-medium text-slate-900">{employee.workstation_code}</span>
                  </div>
                  {employee.building && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Building:</span>
                      <span className="text-sm font-medium text-slate-900">{employee.building}</span>
                    </div>
                  )}
                  {employee.floor && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Floor:</span>
                      <span className="text-sm font-medium text-slate-900">{employee.floor}</span>
                    </div>
                  )}
                  {employee.zone && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Zone:</span>
                      <span className="text-sm font-medium text-slate-900">{employee.zone}</span>
                    </div>
                  )}
                  {employee.room_number && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Room:</span>
                      <span className="text-sm font-medium text-slate-900">
                        {employee.room_number}
                      </span>
                    </div>
                  )}
                  {employee.room_type && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">Room Type:</span>
                      <span className="text-sm font-medium text-slate-900">
                        {employee.room_type}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center space-x-2 text-slate-500 mb-2">
                <Calendar className="w-4 h-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">Status</span>
              </div>
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                employee.status === 'active'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-800'
              }`}>
                {employee.status.charAt(0).toUpperCase() + employee.status.slice(1)}
              </span>
            </div>
          </div>

          {assignmentHistory > 0 && (
            <div className="bg-slate-50 rounded-lg p-4 mt-6">
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Activity Overview</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">Recent activities (30 days):</span>
                  <span className="text-lg font-bold text-slate-900">{assignmentHistory}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 mt-2">
                  <div
                    className="bg-slate-800 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (assignmentHistory / 10) * 100)}%` }}
                  ></div>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Changes and updates in the last month
                </p>
              </div>
            </div>
          )}

          <div className="pt-6 border-t border-slate-200">
            <a
              href="/login"
              className="w-full flex items-center justify-center px-4 py-3 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors duration-200"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View full details (requires login)
            </a>
          </div>

          <p className="text-xs text-center text-slate-400 mt-4">
            Showing public information only. Login for complete employee profile.
          </p>
        </div>
      </div>
    </>
  );
}
