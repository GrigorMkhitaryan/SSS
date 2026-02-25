import { query, transaction } from '../config/database.js';

// Get all employees
export const getAllEmployees = async (req, res) => {
  try {
    const result = await query(`
      SELECT * FROM employees
      ORDER BY created_at DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error('Get all employees error:', error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
};

// Get employee by ID
export const getEmployeeById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query('SELECT * FROM employees WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ error: 'Failed to fetch employee' });
  }
};

// Create employee
export const createEmployee = async (req, res) => {
  try {
    const employeeData = req.body;

    // Check for duplicate email
    const existing = await query('SELECT id FROM employees WHERE email = $1', [
      employeeData.email,
    ]);

    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Employee with this email already exists' });
    }

    // Generate employee code if not provided
    let employeeCode = employeeData.employee_code;
    if (!employeeCode) {
      const codeResult = await query(`
        SELECT 'EMP' || LPAD(FLOOR(RANDOM() * 999999)::TEXT, 6, '0') as code
      `);
      employeeCode = codeResult.rows[0].code;
    }

    const result = await query(
      `INSERT INTO employees (
        employee_code, email, name, surname, father_name, role,
        workstation_number, has_shared_workstation, position,
        team_code, team_name, unit_code, unit_name,
        department_code, department, directorate_code, directorate,
        company_code, company_name, office_location, assigned_seat,
        phone_number, emergency_contact, start_date, gender, status,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, NOW(), NOW()
      ) RETURNING *`,
      [
        employeeCode,
        employeeData.email,
        employeeData.name || '',
        employeeData.surname || '',
        employeeData.father_name,
        employeeData.role || 'employee',
        employeeData.workstation_number,
        employeeData.has_shared_workstation || false,
        employeeData.position || 'Employee',
        employeeData.team_code,
        employeeData.team_name,
        employeeData.unit_code,
        employeeData.unit_name,
        employeeData.department_code,
        employeeData.department || 'General',
        employeeData.directorate_code,
        employeeData.directorate || 'General',
        employeeData.company_code,
        employeeData.company_name || 'Company',
        employeeData.office_location,
        employeeData.assigned_seat,
        employeeData.phone_number,
        employeeData.emergency_contact,
        employeeData.start_date,
        employeeData.gender,
        employeeData.status || 'active',
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ error: 'Failed to create employee' });
  }
};

// Update employee
export const updateEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Build dynamic update query
    const fields = [];
    const values = [];
    let paramCount = 1;

    Object.keys(updates).forEach((key) => {
      if (key !== 'id' && key !== 'created_at') {
        fields.push(`${key} = $${paramCount}`);
        values.push(updates[key]);
        paramCount++;
      }
    });

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    fields.push('updated_at = NOW()');
    values.push(id);

    const result = await query(
      `UPDATE employees SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
};

// Delete employee
export const deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    await transaction(async (client) => {
      // Unassign from workstation if assigned
      await client.query(
        `UPDATE workstations SET status = 'vacant', assigned_user = NULL,
         employee_code = NULL, employee_name = NULL, updated_at = NOW()
         WHERE assigned_user = $1`,
        [id]
      );

      // Deactivate assignments
      await client.query(
        `UPDATE workstation_assignments SET is_active = false, unassigned_at = NOW()
         WHERE employee_id = $1 AND is_active = true`,
        [id]
      );

      // Delete employee
      const result = await client.query('DELETE FROM employees WHERE id = $1 RETURNING *', [id]);

      if (result.rows.length === 0) {
        throw new Error('Employee not found');
      }
    });

    res.json({ message: 'Employee deleted successfully' });
  } catch (error) {
    console.error('Delete employee error:', error);
    if (error.message === 'Employee not found') {
      return res.status(404).json({ error: 'Employee not found' });
    }
    res.status(500).json({ error: 'Failed to delete employee' });
  }
};

// Bulk insert employees
export const bulkInsertEmployees = async (req, res) => {
  try {
    const { employees } = req.body;

    if (!Array.isArray(employees) || employees.length === 0) {
      return res.status(400).json({ error: 'Invalid employees data' });
    }

    const results = await transaction(async (client) => {
      const inserted = [];

      for (const emp of employees) {
        // Check for duplicate
        const existing = await client.query('SELECT id FROM employees WHERE email = $1', [
          emp.email,
        ]);

        if (existing.rows.length > 0) {
          continue; // Skip duplicates
        }

        // Generate employee code if needed
        let employeeCode = emp.employee_code;
        if (!employeeCode) {
          const codeResult = await client.query(`
            SELECT 'EMP' || LPAD(FLOOR(RANDOM() * 999999)::TEXT, 6, '0') as code
          `);
          employeeCode = codeResult.rows[0].code;
        }

        const result = await client.query(
          `INSERT INTO employees (
            employee_code, email, name, surname, position, department,
            directorate, company_name, status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', NOW(), NOW()) RETURNING *`,
          [
            employeeCode,
            emp.email,
            emp.name || '',
            emp.surname || '',
            emp.position || 'Employee',
            emp.department || 'General',
            emp.directorate || 'General',
            emp.company_name || 'Company',
          ]
        );

        inserted.push(result.rows[0]);
      }

      return inserted;
    });

    res.status(201).json({
      message: `Inserted ${results.length} employees`,
      employees: results,
    });
  } catch (error) {
    console.error('Bulk insert error:', error);
    res.status(500).json({ error: 'Failed to bulk insert employees' });
  }
};
