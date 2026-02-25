/**
 * Validation Utilities
 * Comprehensive validation functions for data integrity
 */
import type { AppUser, AppWorkstation, AppFloorAssignment } from '../types';

/**
 * Employee validation functions
 */
export const employeeValidation = {
  validateRequired(employee: Partial<AppUser>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!employee.employeeCode?.trim()) errors.push('Employee code is required');
    if (!employee.name?.trim()) errors.push('First name is required');
    if (!employee.surname?.trim()) errors.push('Last name is required');
    if (!employee.email?.trim()) errors.push('Email is required');
    if (!employee.role) errors.push('Role is required');
    if (!employee.position?.trim()) errors.push('Position is required');
    if (!employee.department?.trim()) errors.push('Department is required');
    
    return {
      isValid: errors.length === 0,
      errors
    };
  },

  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  validateEmployeeCode(code: string, existingCodes: string[] = []): { isValid: boolean; error?: string } {
    if (!code || typeof code !== 'string' || !code.trim()) {
      return { isValid: false, error: 'Employee code is required' };
    }
    
    if (code.length < 3) {
      return { isValid: false, error: 'Employee code must be at least 3 characters' };
    }
    
    if (existingCodes.includes(code)) {
      return { isValid: false, error: 'Employee code already exists' };
    }
    
    return { isValid: true };
  }
};

/**
 * Workstation validation functions
 */
export const workstationValidation = {
  validateRequired(workstation: Partial<AppWorkstation>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!workstation.code || typeof workstation.code !== 'string' || !workstation.code.trim()) {
      errors.push('Workstation code is required');
    }
    if (!workstation.building || typeof workstation.building !== 'string' || !workstation.building.trim()) {
      errors.push('Building is required');
    }
    if (!workstation.floor || typeof workstation.floor !== 'string' || !workstation.floor.trim()) {
      errors.push('Floor is required');
    }
    if (!workstation.zone || typeof workstation.zone !== 'string' || !workstation.zone.trim()) {
      errors.push('Zone is required');
    }
    if (typeof workstation.x !== 'number') errors.push('X position must be a number');
    if (typeof workstation.y !== 'number') errors.push('Y position must be a number');
    
    return {
      isValid: errors.length === 0,
      errors
    };
  },

  validateCode(code: string, existingCodes: string[] = []): { isValid: boolean; error?: string } {
    if (!code || typeof code !== 'string' || !code.trim()) {
      return { isValid: false, error: 'Workstation code is required' };
    }
    
    if (existingCodes.includes(code)) {
      return { isValid: false, error: 'Workstation code already exists' };
    }
    
    return { isValid: true };
  },

  validatePosition(x: number, y: number): { isValid: boolean; error?: string } {
    if (typeof x !== 'number' || typeof y !== 'number') {
      return { isValid: false, error: 'Position coordinates must be numbers' };
    }
    
    if (x < 0 || y < 0) {
      return { isValid: false, error: 'Position coordinates cannot be negative' };
    }
    
    return { isValid: true };
  }
};

/**
 * Floor assignment validation functions
 */
export const floorAssignmentValidation = {
  validateRequired(assignment: Partial<AppFloorAssignment>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!assignment.employeeId?.trim()) errors.push('Employee ID is required');
    if (!assignment.buildingId?.trim()) errors.push('Building ID is required');
    if (!assignment.floorId?.trim()) errors.push('Floor ID is required');
    if (!assignment.assignedBy?.trim()) errors.push('Assigned by is required');
    
    return {
      isValid: errors.length === 0,
      errors
    };
  },

  validateDateRange(startDate?: string, endDate?: string): { isValid: boolean; error?: string } {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (start >= end) {
        return { isValid: false, error: 'End date must be after start date' };
      }
    }
    
    return { isValid: true };
  }
};

/**
 * General data validation utilities
 */
export const dataValidation = {
  /**
   * Sanitize string input
   */
  sanitizeString(input: string): string {
    if (!input || typeof input !== 'string') {
      return '';
    }
    return input?.trim().replace(/[<>]/g, '') || '';
  },

  /**
   * Validate required fields in any object
   */
  validateRequiredFields(obj: any, requiredFields: string[]): { isValid: boolean; missingFields: string[] } {
    if (!obj || typeof obj !== 'object') {
      return {
        isValid: false,
        missingFields: requiredFields
      };
    }
    
    if (!Array.isArray(requiredFields)) {
      console.warn('requiredFields must be an array');
      return {
        isValid: false,
        missingFields: []
      };
    }
    
    const missingFields: string[] = [];
    
    requiredFields.forEach(field => {
      const value = obj[field];
      if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) {
        missingFields.push(field);
      }
    });
    
    return {
      isValid: missingFields.length === 0,
      missingFields
    };
  },

  /**
   * Validate ID format (UUID or custom format)
   */
  validateId(id: string): boolean {
    if (!id || typeof id !== 'string' || !id.trim()) return false;
    
    // Check for UUID format or custom ID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const customIdRegex = /^[a-zA-Z0-9-_]+$/;
    
    return uuidRegex.test(id) || customIdRegex.test(id);
  }
};

/**
 * Data transformation utilities
 */
export const dataTransformation = {
  /**
   * Normalize employee data for consistency
   */
  normalizeEmployee(employee: Partial<AppUser>): Partial<AppUser> {
    if (!employee || typeof employee !== 'object') {
      return {};
    }
    
    return {
      ...employee,
      name: dataValidation.sanitizeString(employee.name || ''),
      surname: dataValidation.sanitizeString(employee.surname || ''),
      email: employee.email?.toLowerCase()?.trim() || '',
      employeeCode: employee.employeeCode?.toUpperCase()?.trim() || '',
      department: dataValidation.sanitizeString(employee.department || ''),
      position: dataValidation.sanitizeString(employee.position || ''),
      fatherName: dataValidation.sanitizeString(employee.fatherName || ''),
      phoneNumber: dataValidation.sanitizeString(employee.phoneNumber || ''),
      emergencyContact: dataValidation.sanitizeString(employee.emergencyContact || '')
    };
  },

  /**
   * Normalize workstation data for consistency
   */
  normalizeWorkstation(workstation: Partial<AppWorkstation>): Partial<AppWorkstation> {
    if (!workstation || typeof workstation !== 'object') {
      return {};
    }
    
    return {
      ...workstation,
      code: workstation.code?.toUpperCase()?.trim() || '',
      building: workstation.building?.toLowerCase()?.trim() || '',
      floor: workstation.floor?.toLowerCase()?.trim() || '',
      zone: workstation.zone?.toLowerCase()?.trim() || '',
      x: Math.round(Number(workstation.x) || 0),
      y: Math.round(Number(workstation.y) || 0),
      width: Math.round(Number(workstation.width) || 60),
      height: Math.round(Number(workstation.height) || 40),
      roomNumber: dataValidation.sanitizeString(workstation.roomNumber || ''),
      roomType: dataValidation.sanitizeString(workstation.roomType || ''),
      assignedUser: dataValidation.sanitizeString(workstation.assignedUser || ''),
      employeeCode: workstation.employeeCode?.toUpperCase()?.trim() || ''
    };
  }
};