# Floor Assignment Feature for Receptionists

## Overview

When creating or managing a user with the **Receptionist** role, you can now assign floors with two assignment types:

1. **Permanent Assignment** - No end date, linked to building structure
2. **Temporary Assignment** - Requires start and end dates

## How It Works

### Creating a New Receptionist

1. Go to **User Management**
2. Click **Create New User**
3. Fill in user details and select **Receptionist** role
4. Submit the form
5. **Floor Assignment Modal** automatically appears
6. Select building and floors to assign
7. Choose assignment type (Permanent or Temporary)
8. If Temporary, select start and end dates
9. Add multiple floor assignments as needed
10. Click **Save Assignments**

### Assigning Floors to Existing Receptionist

1. Go to **User Management**
2. Find a receptionist user
3. Click the **View** (eye) icon
4. Click **Assign Floors** button
5. Follow the same floor assignment process

## Floor Assignment Modal Features

### Building & Floor Selection
- **Building Dropdown**: Select the building first
- **Floor Dropdown**: Shows floors for selected building
- Floors are automatically added to assignment list

### Assignment Types

#### Permanent Assignment
- No expiration date
- Linked to permanent building structure
- Ideal for regular reception staff

#### Temporary Assignment
- Requires **Start Date** and **End Date**
- Perfect for:
  - Temporary coverage
  - Rotation schedules
  - Short-term assignments
  - Training periods

### Visual Feedback
- See all assigned floors in a list
- Each assignment shows:
  - Building and floor name
  - Assignment type (Permanent/Temporary)
  - Dates (for temporary assignments)
- Remove assignments with X button

## Database Structure

Floor assignments are stored in the `receptionist_floor_assignments` table with:
- `user_id` - The receptionist user
- `floor_id` - The assigned floor
- `building_id` - The building
- `assignment_type` - 'permanent' or 'temporary'
- `start_date` - For temporary assignments
- `end_date` - For temporary assignments
- `is_active` - Active status
- `assigned_by` - Who created the assignment

## Permissions

Only users with `system-settings` permission (System Administrators) can:
- Create new receptionists
- Assign floors to receptionists
- Modify floor assignments

## Technical Details

### New Files
- `src/components/FloorAssignmentModal.tsx` - Modal component for floor assignments

### Modified Files
- `src/components/UserManagement.tsx` - Integrated floor assignment functionality

### Key Features
- Validates date ranges for temporary assignments
- Prevents duplicate floor assignments
- Automatically loads buildings and floors from database
- Supports multiple floor assignments in one session
- Real-time validation and error handling
