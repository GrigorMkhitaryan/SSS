import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { useJiraHandoffStore } from '../stores/jiraHandoffStore';
import type { AppUser } from '../types';
import { Users, Plus, Search, Filter, Download, Upload, CreditCard as Edit, Trash2, X, Save, AlertCircle, CheckCircle, User as UserIcon, Mail, Phone, Building, Calendar, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/database';

interface OrgEntity {
  id: string;
  type: 'directorate' | 'department' | 'unit' | 'team';
  code: string;
  name: string;
  display_name: string | null;
  parent_id: string | null;
  level: number | null;
  is_active: boolean;
}

const EmployeeManagement: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const { consumeHandoff, clear: clearHandoff } = useJiraHandoffStore();
  const jiraHandoff = useJiraHandoffStore();
  const {
    employees,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    importEmployees,
    workstations,
    assignEmployeeToWorkstation,
    unassignEmployeeFromWorkstation,
    dataEmitter
  } = useData();

  // State management
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDepartment, setFilterDepartment] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterAssignment, setFilterAssignment] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState<string | null>(null);
  const [prefilledData, setPrefilledData] = useState<any>(null);
  const [editingEmployee, setEditingEmployee] = useState<AppUser | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [jiraTicketKey, setJiraTicketKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [orgEntities, setOrgEntities] = useState<OrgEntity[]>([]);
  const [selectedDirectorateId, setSelectedDirectorateId] = useState<string>('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');

  // Fetch organization entities
  useEffect(() => {
    const fetchOrgEntities = async () => {
      try {
        const { data, error } = await supabase
          .from('org_entities')
          .select('*')
          .eq('is_active', true)
          .order('type', { ascending: true })
          .order('name', { ascending: true });

        if (error) throw error;
        setOrgEntities(data || []);
      } catch (error) {
        console.error('Failed to fetch org entities:', error);
      }
    };

    fetchOrgEntities();
  }, []);

  // Memoized org entity lists
  const directorates = useMemo(() =>
    orgEntities.filter(e => e.type === 'directorate'),
    [orgEntities]
  );

  const departments = useMemo(() =>
    orgEntities.filter(e =>
      e.type === 'department' &&
      (!selectedDirectorateId || e.parent_id === selectedDirectorateId)
    ),
    [orgEntities, selectedDirectorateId]
  );

  const units = useMemo(() =>
    orgEntities.filter(e =>
      e.type === 'unit' &&
      (!selectedDepartmentId || e.parent_id === selectedDepartmentId)
    ),
    [orgEntities, selectedDepartmentId]
  );

  const teams = useMemo(() =>
    orgEntities.filter(e =>
      e.type === 'team' &&
      (!selectedUnitId || e.parent_id === selectedUnitId)
    ),
    [orgEntities, selectedUnitId]
  );

  // Dynamic stats calculation
  const employeeStats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter(emp => emp.status === 'active').length;
    const assigned = employees.filter(emp => emp.assignedSeat).length;
    const unassigned = employees.filter(emp => !emp.assignedSeat && emp.status === 'active').length;
    const admins = employees.filter(emp => emp.role === 'system-admin').length;
    const receptionists = employees.filter(emp => emp.role === 'receptionist').length;
    
    return {
      total,
      active,
      assigned,
      unassigned,
      admins,
      receptionists,
      assignmentRate: total > 0 ? Math.round((assigned / total) * 100) : 0
    };
  }, [employees]);

  // Form data state
  const [formData, setFormData] = useState({
    employeeCode: '',
    name: '',
    surname: '',
    fatherName: '',
    email: '',
    role: 'employee' as AppUser['role'],
    position: '',
    department: '',
    directorate: '',
    companyName: '',
    teamCode: '',
    teamName: '',
    unitCode: '',
    unitName: '',
    departmentCode: '',
    directorateCode: '',
    companyCode: '',
    officeLocation: '',
    phoneNumber: '',
    emergencyContact: '',
    startDate: '',
    hasSharedWorkstation: false,
    status: 'active',
    gender: ''
  });

  // Handle org entity selection
  const handleDirectorateChange = useCallback((directorateId: string) => {
    setSelectedDirectorateId(directorateId);
    setSelectedDepartmentId('');
    setSelectedUnitId('');

    const directorate = orgEntities.find(e => e.id === directorateId);
    if (directorate) {
      setFormData(prev => ({
        ...prev,
        directorate: directorate.display_name || directorate.name,
        directorateCode: directorate.code,
        department: '',
        departmentCode: '',
        unitName: '',
        unitCode: '',
        teamName: '',
        teamCode: ''
      }));
    }
  }, [orgEntities]);

  const handleDepartmentChange = useCallback((departmentId: string) => {
    setSelectedDepartmentId(departmentId);
    setSelectedUnitId('');

    const department = orgEntities.find(e => e.id === departmentId);
    if (department) {
      setFormData(prev => ({
        ...prev,
        department: department.display_name || department.name,
        departmentCode: department.code,
        unitName: '',
        unitCode: '',
        teamName: '',
        teamCode: ''
      }));
    }
  }, [orgEntities]);

  const handleUnitChange = useCallback((unitId: string) => {
    setSelectedUnitId(unitId);

    const unit = orgEntities.find(e => e.id === unitId);
    if (unit) {
      setFormData(prev => ({
        ...prev,
        unitName: unit.display_name || unit.name,
        unitCode: unit.code,
        teamName: '',
        teamCode: ''
      }));
    }
  }, [orgEntities]);

  const handleTeamChange = useCallback((teamId: string) => {
    const team = orgEntities.find(e => e.id === teamId);
    if (team) {
      setFormData(prev => ({
        ...prev,
        teamName: team.display_name || team.name,
        teamCode: team.code
      }));
    }
  }, [orgEntities]);

  // Auto-increment employee code generator
  const generateEmployeeCode = useCallback(() => {
    const existingCodes = employees
      .map(emp => emp.employeeCode)
      .filter(code => code.match(/^EMP\d{4}$/))
      .map(code => parseInt(code.replace('EMP', '')))
      .sort((a, b) => b - a);
    
    const nextNumber = existingCodes.length > 0 ? existingCodes[0] + 1 : 1;
    return `EMP${nextNumber.toString().padStart(4, '0')}`;
  }, [employees]);

  // Filter employees (must be declared before functions that use it)
  const filteredEmployees = useMemo(() => {
    return employees.filter(employee => {
      const matchesSearch = !searchTerm || 
        employee.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        employee.surname.toLowerCase().includes(searchTerm.toLowerCase()) ||
        employee.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        employee.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        employee.department.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDepartment = filterDepartment === 'all' || employee.department === filterDepartment;
      const matchesStatus = filterStatus === 'all' || employee.status === filterStatus;
      
      let matchesAssignment = true;
      if (filterAssignment === 'assigned') {
        matchesAssignment = !!employee.assignedSeat;
      } else if (filterAssignment === 'unassigned') {
        matchesAssignment = !employee.assignedSeat;
      }

      return matchesSearch && matchesDepartment && matchesStatus && matchesAssignment;
    });
  }, [employees, searchTerm, filterDepartment, filterStatus, filterAssignment]);

  // Get unique departments for filter
  const uniqueDepartments = useMemo(() => {
    return [...new Set(employees.map(emp => emp.department))].sort();
  }, [employees]);

  // Get available workstations for assignment
  const availableWorkstations = useMemo(() => {
    return workstations.filter(ws => ws.status === 'vacant');
  }, [workstations]);

  // Export to Excel
  const handleExport = useCallback(async () => {
    try {
      const exportData = filteredEmployees.map(employee => ({
        'Employee Code': employee.employeeCode,
        'Name': employee.name,
        'Surname': employee.surname,
        'Father Name': employee.fatherName,
        'Email': employee.email,
        'Role': employee.role,
        'Position': employee.position,
        'Department': employee.department,
        'Directorate': employee.directorate,
        'Company': employee.companyName,
        'Team': employee.teamName,
        'Unit': employee.unitName,
        'Office Location': employee.officeLocation,
        'Assigned Seat': employee.assignedSeat || 'Not Assigned',
        'Status': employee.status,
        'Phone': employee.phoneNumber,
        'Emergency Contact': employee.emergencyContact,
        'Start Date': employee.startDate,
        'Shared Workstation': employee.hasSharedWorkstation ? 'Yes' : 'No'
      }));

      const XLSX = (await import('xlsx')).default;
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees');

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      const { saveAs } = await import('file-saver');
      saveAs(blob, `employees_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error('Export failed:', error);
      setErrorMessage('Failed to export data');
    }
  }, [filteredEmployees]);

  // Form validation
  const validateForm = useCallback((): boolean => {
    const errors: Record<string, string> = {};
    
    // Required fields validation
    if (!formData.employeeCode.trim()) {
      errors.employeeCode = 'Employee code is required';
    } else if (formData.employeeCode.length < 3) {
      errors.employeeCode = 'Employee code must be at least 3 characters';
    } else {
      // Check for duplicate employee code (excluding current employee when editing)
      const existingEmployee = employees.find(emp => 
        emp.employeeCode === formData.employeeCode && 
        emp.id !== editingEmployee?.id
      );
      if (existingEmployee) {
        errors.employeeCode = 'Employee code already exists';
      }
    }

    // Required fields validation
    if (!formData.name.trim()) {
      errors.name = 'First name is required';
    }

    if (!formData.surname.trim()) {
      errors.surname = 'Last name is required';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Please enter a valid email address';
    } else {
      // Check for duplicate email (excluding current employee when editing)
      const existingEmployee = employees.find(emp => 
        emp.email === formData.email && 
        emp.id !== editingEmployee?.id
      );
      if (existingEmployee) {
        errors.email = 'Email address already exists';
      }
    }

    if (!formData.position.trim()) {
      errors.position = 'Position is required';
    }

    if (!formData.department.trim()) {
      errors.department = 'Department is required';
    }

    if (!formData.directorate.trim()) {
      errors.directorate = 'Directorate is required';
    }

    if (!formData.companyName.trim()) {
      errors.companyName = 'Company name is required';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }, [formData, employees, editingEmployee]);

  // Reset form
  const resetForm = useCallback(() => {
    setFormData({
      employeeCode: generateEmployeeCode(),
      name: '',
      surname: '',
      fatherName: '',
      email: '',
      role: 'employee',
      position: '',
      department: '',
      directorate: '',
      companyName: '',
      teamCode: '',
      teamName: '',
      unitCode: '',
      unitName: '',
      departmentCode: '',
      directorateCode: '',
      companyCode: '',
      officeLocation: '',
      phoneNumber: '',
      emergencyContact: '',
      startDate: '',
      hasSharedWorkstation: false,
      status: 'active',
      gender: ''
    });
    setFormErrors({});
    setEditingEmployee(null);
    setJiraTicketKey(null);
    setSelectedDirectorateId('');
    setSelectedDepartmentId('');
    setSelectedUnitId('');
  }, [generateEmployeeCode]);

  // Auto-generate employee code when form opens
  useEffect(() => {
    if ((showAddModal || showEditModal) && !editingEmployee && !formData.employeeCode) {
      const generatedCode = generateEmployeeCode();
      setFormData(prev => ({ ...prev, employeeCode: generatedCode }));
    }
  }, [showAddModal, showEditModal, editingEmployee, formData.employeeCode, generateEmployeeCode]);

  // Check for Jira handoff data on component mount and when employees change
  useEffect(() => {
    const handoffData = consumeHandoff();
    if (handoffData) {
      console.log('📋 Received Jira handoff data:', handoffData);
      
      // Auto-open the add modal with prefilled data
      setFormData({
        employeeCode: handoffData.prefill.employeeCode || generateEmployeeCode(),
        name: handoffData.prefill.firstName || '',
        surname: handoffData.prefill.lastName || '',
        fatherName: handoffData.prefill.fatherName || '',
        email: handoffData.prefill.email || '',
        role: 'employee', // Default as specified
        position: handoffData.prefill.position || 'Game Presenters G Team',
        department: handoffData.prefill.department || '',
        directorate: handoffData.prefill.directorate || '',
        companyName: handoffData.prefill.company || '',
        phoneNumber: handoffData.prefill.phone || '',
        startDate: handoffData.prefill.startDate || '',
        teamName: handoffData.prefill.teamName || '',
        unitName: handoffData.prefill.unitName || '',
        gender: handoffData.prefill.gender || '',
        hasSharedWorkstation: false,
        teamCode: '',
        unitCode: '',
        departmentCode: '',
        directorateCode: '',
        companyCode: '',
        officeLocation: '',
        emergencyContact: '',
        status: 'active'
      });
      
      setJiraTicketKey(handoffData.ticketKey);
      setShowAddModal(true);
      
      // Clear the handoff data after consuming
      clearHandoff();
    }
  }, [consumeHandoff, clearHandoff, generateEmployeeCode]);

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

  // Pre-fill form when modal opens with Jira data
  useEffect(() => {
    if (showAddModal && prefilledData && !editingEmployee) {
      try {
        setFormData({
          employeeCode: generateEmployeeCode(),
          name: prefilledData.name || '',
          surname: prefilledData.surname || '',
          fatherName: prefilledData.fatherName || '',
          email: prefilledData.email || '',
          role: 'employee',
          position: prefilledData.position || '',
          department: prefilledData.department || '',
          directorate: prefilledData.directorate || '',
          companyName: prefilledData.companyName || '',
          phoneNumber: prefilledData.phoneNumber || '',
          startDate: prefilledData.startDate || '',
          unitName: prefilledData.unitName || '',
          teamName: prefilledData.teamName || '',
          gender: prefilledData.gender || '',
          hasSharedWorkstation: false,
          teamCode: '',
          unitCode: '',
          departmentCode: '',
          directorateCode: '',
          companyCode: '',
          officeLocation: '',
          emergencyContact: '',
          status: 'active'
        });
      } catch (error) {
        console.error('Error pre-filling form:', error);
      }
    }
  }, [showAddModal, prefilledData, editingEmployee, generateEmployeeCode]);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    setLoading(true);
    // Clear previous messages
    setSuccessMessage(null);
    setErrorMessage(null);

    // Validate form
    if (!validateForm()) {
      setErrorMessage('Please fix the validation errors before submitting');
      setLoading(false);
      return;
    }

    setIsSubmitting(true);

    try {
      // Prepare employee data
      const employeeData: Omit<AppUser, 'id'> = {
        employeeCode: formData.employeeCode.trim(),
        name: formData.name.trim(),
        surname: formData.surname.trim(),
        fatherName: formData.fatherName.trim(),
        email: formData.email.toLowerCase().trim(),
        role: formData.role,
        position: formData.position.trim(),
        department: formData.department.trim(),
        directorate: formData.directorate.trim(),
        companyName: formData.companyName.trim(),
        teamCode: formData.teamCode.trim(),
        teamName: formData.teamName.trim(),
        unitCode: formData.unitCode.trim(),
        unitName: formData.unitName.trim(),
        departmentCode: formData.departmentCode.trim(),
        directorateCode: formData.directorateCode.trim(),
        companyCode: formData.companyCode.trim(),
        officeLocation: formData.officeLocation.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        emergencyContact: formData.emergencyContact.trim(),
        startDate: formData.startDate || undefined,
        hasSharedWorkstation: formData.hasSharedWorkstation,
        status: formData.status
      };

      console.log('🔄 Creating employee with data:', formData);

      if (editingEmployee) {
        // Update existing employee
        await updateEmployee(editingEmployee.id, employeeData);
        setSuccessMessage(`Employee ${employeeData.name} ${employeeData.surname} updated successfully`);
        setShowEditModal(false);
      } else {
        // Add new employee
        console.log('✅ Employee updated successfully');
        await addEmployee(employeeData);
        setSuccessMessage(`Employee ${employeeData.name} ${employeeData.surname} added successfully`);
        console.log('✅ Employee created successfully');
        setShowAddModal(false);
        
        // If this employee was created from a Jira ticket, update the ticket status
        if (jiraTicketKey) {
          try {
            console.log('🎫 Updating Jira ticket status for completed employee creation:', jiraTicketKey);
            
            // Import jira service to update ticket status
            const { jiraTicketService } = await import('../services/jiraService');
            await jiraTicketService.updateStatus(jiraTicketKey, 'completed', user ? `${user.name} ${user.surname}` : 'System User');
            
            // Log audit entry for Jira ticket completion
            const { auditLogger } = await import('../services/auditService');
            await auditLogger.logSystemAction(
              'JIRA_TICKET_COMPLETED', 
              `Jira ticket ${jiraTicketKey} completed - Employee ${employeeData.name} ${employeeData.surname} created successfully`,
              {
                ticketKey: { from: null, to: jiraTicketKey },
                employeeName: { from: null, to: `${employeeData.name} ${employeeData.surname}` },
              },
              user
            );
            
            console.log('✅ Jira ticket marked as completed and logged to audit');
            
            // Also emit a general data change event
            dataEmitter.emit('dataChanged');
            
            // Force a small delay to ensure all updates are processed
            setTimeout(() => {
              dataEmitter.emit('jiraQueueRefresh');
            }, 100);
            // Emit event to refresh Jira queue
          } catch (error) {
            console.error('Failed to update Jira ticket status:', error);
          }
        }
      }
      
      // Clear Jira handoff data after successful creation
      if (jiraHandoff) {
        clearHandoff();
        console.log('🧹 Cleared Jira handoff data after successful employee creation');
      }
      
      setJiraTicketKey(null);

      // Reset form and close modal
      resetForm();

    } catch (error) {
      console.error('Failed to save employee:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save employee. Please try again.');
      if (error instanceof Error) {
        if (error.message.includes('Employee code') && error.message.includes('already exists')) {
          setErrorMessage(error.message);
        } else if (error.message.includes('Email') && error.message.includes('already exists')) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage(error.message);
        }
      } else {
        setErrorMessage('Failed to save employee. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
      setLoading(false);
    }
  }, [addEmployee, updateEmployee, formData, editingEmployee, resetForm, validateForm, jiraHandoff, clearHandoff, jiraTicketKey, user, dataEmitter]);

  // Handle edit
  const handleEdit = useCallback((employee: AppUser) => {
    setFormData({
      employeeCode: employee.employeeCode,
      name: employee.name,
      surname: employee.surname,
      fatherName: employee.fatherName || '',
      email: employee.email,
      role: employee.role,
      position: employee.position,
      department: employee.department,
      directorate: employee.directorate,
      companyName: employee.companyName,
      teamCode: employee.teamCode || '',
      teamName: employee.teamName || '',
      unitCode: employee.unitCode || '',
      unitName: employee.unitName || '',
      departmentCode: employee.departmentCode || '',
      directorateCode: employee.directorateCode || '',
      companyCode: employee.companyCode || '',
      officeLocation: employee.officeLocation || '',
      phoneNumber: employee.phoneNumber || '',
      emergencyContact: employee.emergencyContact || '',
      startDate: employee.startDate || '',
      hasSharedWorkstation: employee.hasSharedWorkstation,
      status: employee.status,
      gender: ''
    });
    setEditingEmployee(employee);
    setFormErrors({});
    setShowEditModal(true);
  }, []);

  // Handle delete
  const handleDelete = useCallback(async (id: string) => {
    try {
      const employeeToDelete = employees.find(emp => emp.id === id);
      await deleteEmployee(id);
      setSuccessMessage(`Employee ${employeeToDelete?.name} ${employeeToDelete?.surname} deleted successfully`);
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error('Failed to delete employee:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to delete employee');
    }
  }, [employees, deleteEmployee]);

  // Handle assignment
  const handleAssignment = useCallback(async (employeeId: string, workstationId: string) => {
    try {
      const result = await assignEmployeeToWorkstation(employeeId, workstationId);
      if (result && !result.success) {
        setErrorMessage(result.message);
      } else {
        const employee = employees.find(emp => emp.id === employeeId);
        const workstation = workstations.find(ws => ws.id === workstationId);
        setSuccessMessage(`${employee?.name} ${employee?.surname} assigned to ${workstation?.code} successfully`);
      }
      setShowAssignModal(null);
    } catch (error) {
      console.error('Failed to assign employee:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to assign employee');
    }
  }, [assignEmployeeToWorkstation, employees, workstations]);

  // Handle unassignment
  const handleUnassignment = useCallback(async (workstationId: string) => {
    try {
      await unassignEmployeeFromWorkstation(workstationId);
      setSuccessMessage('Employee unassigned successfully');
    } catch (error) {
      console.error('Failed to unassign employee:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Failed to unassign employee');
    }
  }, [unassignEmployeeFromWorkstation]);

  // Import from Excel
  const handleImport = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const XLSX = (await import('xlsx')).default;
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      // Transform Excel data to employee format
      const importedEmployees: AppUser[] = jsonData.map((row: any, index: number) => ({
        id: `import-${Date.now()}-${index}`,
        employeeCode: row['Employee Code'] || `EMP${Date.now()}${index}`,
        name: row['Name'] || '',
        surname: row['Surname'] || '',
        fatherName: row['Father Name'] || '',
        email: row['Email'] || '',
        role: (row['Role'] as AppUser['role']) || 'employee',
        position: row['Position'] || 'Employee',
        department: row['Department'] || 'General',
        directorate: row['Directorate'] || 'General',
        companyName: row['Company'] || 'Company',
        teamCode: row['Team Code'] || '',
        teamName: row['Team'] || '',
        unitCode: row['Unit Code'] || '',
        unitName: row['Unit'] || '',
        departmentCode: row['Department Code'] || '',
        directorateCode: row['Directorate Code'] || '',
        companyCode: row['Company Code'] || '',
        officeLocation: row['Office Location'] || '',
        assignedSeat: row['Assigned Seat'] || undefined,
        status: (row['Status'] as AppUser['status']) || 'active',
        phoneNumber: row['Phone'] || '',
        emergencyContact: row['Emergency Contact'] || '',
        startDate: row['Start Date'] || '',
        hasSharedWorkstation: row['Shared Workstation'] === 'Yes',
        workstationNumber: row['Workstation Number'] || undefined
      }));

      await importEmployees(importedEmployees);
      setSuccessMessage(`Successfully imported ${importedEmployees.length} employees`);
    } catch (error) {
      console.error('Import failed:', error);
      setErrorMessage('Failed to import employees. Please check the file format.');
    }

    // Reset file input
    event.target.value = '';
  }, [importEmployees]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading text-gray-900 dark:text-white">Employee Management</h2>
          <p className="text-gray-600 dark:text-gray-300 font-text">
            Manage employee records and workstation assignments
          </p>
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
          
          <button
            onClick={handleExport}
            className="px-4 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors flex items-center space-x-2"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
          
          <label className="px-4 py-2 bg-accent-600 text-white rounded-lg hover:bg-accent-700 transition-colors cursor-pointer flex items-center space-x-2">
            <Upload className="w-4 h-4" />
            <span>Import</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImport}
              className="hidden"
            />
          </label>
          
          {hasPermission('add-employee') && (
            <button
              onClick={() => {
                resetForm();
                setShowAddModal(true);
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Messages */}
      {successMessage && (
        <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center space-x-2">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-green-800 dark:text-green-300">{successMessage}</span>
          <button
            onClick={() => setSuccessMessage(null)}
            className="ml-auto text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          <span className="text-red-800 dark:text-red-300">{errorMessage}</span>
          <button
            onClick={() => setErrorMessage(null)}
            className="ml-auto text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Total Employees</p>
              <p className="text-2xl font-heading text-gray-900 dark:text-white">{employees.length}</p>
            </div>
            <Users className="w-8 h-8 text-primary-600 dark:text-primary-400" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Active</p>
              <p className="text-2xl font-heading text-green-600">
                {employees.filter(emp => emp.status === 'active').length}
              </p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Assigned</p>
              <p className="text-2xl font-heading text-blue-600">
                {employees.filter(emp => emp.assignedSeat).length}
              </p>
            </div>
            <Building className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-text text-gray-600 dark:text-gray-300">Unassigned</p>
              <p className="text-2xl font-heading text-orange-600">
                {employees.filter(emp => !emp.assignedSeat).length}
              </p>
            </div>
            <AlertCircle className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white dark:bg-neutral-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
              />
            </div>
            
            <select
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Departments</option>
              {uniqueDepartments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="on-leave">On Leave</option>
              <option value="maternity-leave">Maternity Leave</option>
            </select>

            <select
              value={filterAssignment}
              onChange={(e) => setFilterAssignment(e.target.value)}
              className="px-4 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">All Assignments</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>

            <div className="flex items-center text-sm text-gray-600 dark:text-gray-300">
              <Filter className="w-4 h-4 mr-2" />
              {filteredEmployees.length} of {employees.length} employees
            </div>
          </div>
        </div>
      )}

      {/* Employee List */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-gray-200 dark:border-neutral-700 overflow-hidden">
        {filteredEmployees.length === 0 ? (
          <div className="p-8 text-center">
            <Users className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No employees found</h3>
            <p className="text-gray-600 dark:text-gray-400">
              {employees.length === 0 
                ? "Get started by adding your first employee."
                : "Try adjusting your search or filter criteria."
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-neutral-700">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Employee
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Role & Department
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Assignment
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  {hasPermission('manage-employees') && (
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-neutral-700">
                {filteredEmployees.map((employee) => (
                  <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-neutral-700">
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900 rounded-full flex items-center justify-center">
                          <UserIcon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                        </div>
                        <div>
                          <div className="font-employee text-gray-900 dark:text-white">
                            {employee.name} {employee.surname}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {employee.employeeCode}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-sm text-gray-900 dark:text-white">
                          <Mail className="w-4 h-4 text-gray-400" />
                          <span>{employee.email}</span>
                        </div>
                        {employee.phoneNumber && (
                          <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                            <Phone className="w-4 h-4 text-gray-400" />
                            <span>{employee.phoneNumber}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {employee.position}
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {employee.department}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-500 capitalize">
                          {employee.role.replace('-', ' ')}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {employee.assignedSeat ? (
                        <div className="flex items-center space-x-2">
                          <Building className="w-4 h-4 text-green-600 dark:text-green-400" />
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {employee.assignedSeat}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <AlertCircle className="w-4 h-4 text-orange-500" />
                          <span className="text-sm text-gray-500 dark:text-gray-400">Not Assigned</span>
                          {hasPermission('manage-employees') && availableWorkstations.length > 0 && (
                            <button
                              onClick={() => setShowAssignModal(employee.id)}
                              className="text-xs px-2 py-1 bg-primary-600 text-white rounded hover:bg-primary-700 transition-colors"
                            >
                              Assign
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        employee.status === 'active' 
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                          : employee.status === 'on-leave'
                          ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                          : employee.status === 'maternity-leave'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
                      }`}>
                        {employee.status.replace('-', ' ')}
                      </span>
                    </td>
                    {hasPermission('manage-employees') && (
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleEdit(employee)}
                            className="text-primary-600 dark:text-primary-400 hover:text-primary-900 dark:hover:text-primary-300 transition-colors p-1"
                            title="Edit employee"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setShowDeleteConfirm(employee.id)}
                            className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-300 transition-colors p-1"
                            title="Delete employee"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          {employee.assignedSeat && (
                            <button
                              onClick={() => {
                                const workstation = workstations.find(ws => ws.code === employee.assignedSeat);
                                if (workstation) {
                                  handleUnassignment(workstation.id);
                                }
                              }}
                              className="text-orange-600 dark:text-orange-400 hover:text-orange-900 dark:hover:text-orange-300 transition-colors p-1 text-xs px-2 py-1 bg-orange-100 dark:bg-orange-900/30 rounded"
                              title="Unassign from workstation"
                            >
                              Unassign
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Employee Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-neutral-800 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {editingEmployee ? 'Edit Employee' : 'Add New Employee'}
                </h2>
                {jiraTicketKey && (
                  <div className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded-full text-sm">
                    From Jira: {jiraTicketKey}
                  </div>
                )}
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setShowEditModal(false);
                    resetForm();
                    setJiraTicketKey(null);
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Basic Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Basic Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Employee Code *
                      </label>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          value={formData.employeeCode}
                          onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                          className={`flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                            formErrors.employeeCode ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                          }`}
                          placeholder="EMP0001"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const generatedCode = generateEmployeeCode();
                            setFormData({ ...formData, employeeCode: generatedCode });
                          }}
                          className="px-3 py-2 bg-secondary-600 text-white rounded-lg hover:bg-secondary-700 transition-colors text-sm"
                          title="Auto-generate employee code"
                        >
                          Auto
                        </button>
                      </div>
                      {formErrors.employeeCode && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.employeeCode}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Gender
                      </label>
                      <select
                        value={formData.gender || ''}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      >
                        <option value="">Select Gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                        <option value="prefer-not-to-say">Prefer not to say</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        First Name *
                      </label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.name ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                        placeholder="John"
                      />
                      {formErrors.name && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.email ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                        placeholder="john.doe@company.com"
                      />
                      {formErrors.email && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        value={formData.surname}
                        onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.surname ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                        placeholder="Doe"
                      />
                      {formErrors.surname && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.surname}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Father's Name
                      </label>
                      <input
                        type="text"
                        value={formData.fatherName}
                        onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="Robert"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={formData.phoneNumber}
                        onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="+1234567890"
                      />
                    </div>
                  </div>
                </div>

                {/* Employment Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Employment Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Position *
                      </label>
                      <input
                        type="text"
                        value={formData.position}
                        onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.position ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                        placeholder="Software Engineer"
                      />
                      {formErrors.position && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.position}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Role
                      </label>
                      <select
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value as AppUser['role'] })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      >
                        <option value="employee">Employee</option>
                        <option value="manager">Manager</option>
                        <option value="hr-business-partner">HR Business Partner</option>
                        <option value="receptionist">Receptionist</option>
                        {user?.role === 'system-admin' && (
                          <option value="system-admin">System Admin</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Directorate *
                      </label>
                      <select
                        value={selectedDirectorateId}
                        onChange={(e) => handleDirectorateChange(e.target.value)}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.directorate ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                      >
                        <option value="">Select Directorate</option>
                        {directorates.map(dir => (
                          <option key={dir.id} value={dir.id}>
                            {dir.display_name || dir.name} ({dir.code})
                          </option>
                        ))}
                      </select>
                      {formErrors.directorate && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.directorate}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Department *
                      </label>
                      <select
                        value={selectedDepartmentId}
                        onChange={(e) => handleDepartmentChange(e.target.value)}
                        disabled={!selectedDirectorateId}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed ${
                          formErrors.department ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                      >
                        <option value="">{selectedDirectorateId ? 'Select Department' : 'Select Directorate First'}</option>
                        {departments.map(dept => (
                          <option key={dept.id} value={dept.id}>
                            {dept.display_name || dept.name} ({dept.code})
                          </option>
                        ))}
                      </select>
                      {formErrors.department && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.department}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Unit
                      </label>
                      <select
                        value={selectedUnitId}
                        onChange={(e) => handleUnitChange(e.target.value)}
                        disabled={!selectedDepartmentId}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="">{selectedDepartmentId ? 'Select Unit (Optional)' : 'Select Department First'}</option>
                        {units.map(unit => (
                          <option key={unit.id} value={unit.id}>
                            {unit.display_name || unit.name} ({unit.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Team
                      </label>
                      <select
                        value={formData.teamCode}
                        onChange={(e) => handleTeamChange(e.target.value)}
                        disabled={!selectedUnitId && !selectedDepartmentId}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="">{selectedUnitId || selectedDepartmentId ? 'Select Team (Optional)' : 'Select Unit/Department First'}</option>
                        {teams.map(team => (
                          <option key={team.id} value={team.id}>
                            {team.display_name || team.name} ({team.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Company *
                      </label>
                      <input
                        type="text"
                        value={formData.companyName}
                        onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white ${
                          formErrors.companyName ? 'border-red-500' : 'border-gray-300 dark:border-neutral-600'
                        }`}
                        placeholder="Tech Corp"
                      />
                      {formErrors.companyName && (
                        <p className="text-red-600 dark:text-red-400 text-xs mt-1">{formErrors.companyName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Organizational Structure */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Organizational Structure</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Team Name
                      </label>
                      <input
                        type="text"
                        value={formData.teamName}
                        onChange={(e) => setFormData({ ...formData, teamName: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="Development Team"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Team Code
                      </label>
                      <input
                        type="text"
                        value={formData.teamCode}
                        onChange={(e) => setFormData({ ...formData, teamCode: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="DEV01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Unit Name
                      </label>
                      <input
                        type="text"
                        value={formData.unitName}
                        onChange={(e) => setFormData({ ...formData, unitName: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="IT Unit"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Unit Code
                      </label>
                      <input
                        type="text"
                        value={formData.unitCode}
                        onChange={(e) => setFormData({ ...formData, unitCode: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="IT01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Department Code
                      </label>
                      <input
                        type="text"
                        value={formData.departmentCode}
                        onChange={(e) => setFormData({ ...formData, departmentCode: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="ENG01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Directorate Code
                      </label>
                      <input
                        type="text"
                        value={formData.directorateCode}
                        onChange={(e) => setFormData({ ...formData, directorateCode: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="TECH01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Company Code
                      </label>
                      <input
                        type="text"
                        value={formData.companyCode}
                        onChange={(e) => setFormData({ ...formData, companyCode: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="TC01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Office Location
                      </label>
                      <input
                        type="text"
                        value={formData.officeLocation}
                        onChange={(e) => setFormData({ ...formData, officeLocation: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="Building A, Floor 3"
                      />
                    </div>
                  </div>
                </div>

                {/* Additional Information */}
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Additional Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Emergency Contact
                      </label>
                      <input
                        type="text"
                        value={formData.emergencyContact}
                        onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                        placeholder="+1234567890"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Status
                      </label>
                      <select
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value as AppUser['status'] })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-neutral-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="on-leave">On Leave</option>
                        <option value="maternity-leave">Maternity Leave</option>
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={formData.hasSharedWorkstation}
                          onChange={(e) => setFormData({ ...formData, hasSharedWorkstation: e.target.checked })}
                          className="rounded border-gray-300 dark:border-neutral-600 text-primary-600 focus:ring-primary-500"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Has Shared Workstation
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex items-center justify-end space-x-4 pt-6 border-t border-gray-200 dark:border-neutral-700">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setShowEditModal(false);
                      resetForm();
                      setJiraTicketKey(null);
                    }}
                    className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-neutral-700 rounded-lg hover:bg-gray-200 dark:hover:bg-neutral-600 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || loading}
                    className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting || loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>{editingEmployee ? 'Update Employee' : 'Add Employee'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center space-x-3 mb-4">
              <AlertCircle className="w-6 h-6 text-red-600" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Confirm Delete</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Are you sure you want to delete this employee? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end space-x-3">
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

      {/* Assignment Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-neutral-800 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Assign Workstation</h3>
              <button
                onClick={() => setShowAssignModal(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                Select a workstation to assign to this employee:
              </p>
              <div className="max-h-60 overflow-y-auto space-y-2">
                {availableWorkstations.map((workstation) => (
                  <button
                    key={workstation.id}
                    onClick={() => handleAssignment(showAssignModal, workstation.id)}
                    className="w-full text-left p-3 border border-gray-200 dark:border-neutral-600 rounded-lg hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
                  >
                    <div className="font-medium text-gray-900 dark:text-white">
                      {workstation.code}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      Floor {workstation.floor} • {workstation.type}
                    </div>
                  </button>
                ))}
              </div>
              {availableWorkstations.length === 0 && (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">
                  No available workstations found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeManagement;