# DGSpace Management System - User Guide

## 🎯 Getting Started

### Accessing the System

1. **Open your web browser** and navigate to the DGSpace application
2. **Login with your credentials**:
   - **System Admin**: `admin@dgspace.com` / `password`
   - **HR Business Partner**: `hr@dgspace.com` / `password`
   - **Manager**: `manager@dgspace.com` / `password`
   - **Receptionist**: `reception@dgspace.com` / `password`

3. **Dashboard Overview**: After login, you'll see the main dashboard with:
   - Navigation sidebar on the left
   - Main content area in the center
   - User profile and controls in the top right

### Interface Overview

#### Navigation Sidebar
- **Dashboard**: Main overview and analytics
- **Employees**: Employee management and assignments
- **Workstations**: Workspace management and status
- **Floor Map**: Interactive floor plan visualization
- **Reports**: Analytics and data export
- **Move Planning**: Employee relocation management
- **Notifications**: System alerts and updates
- **Settings**: System configuration and preferences

#### Top Navigation Bar
- **Search Bar**: Global search across employees and workstations
- **User Profile**: Current user information
- **Theme Toggle**: Switch between light and dark modes
- **Logout Button**: Sign out of the system

## 👥 Employee Management

### Viewing Employees

1. **Navigate to Employees** from the sidebar
2. **Employee List View**:
   - See all employees in a table format
   - View employee details: name, code, position, department
   - Check assignment status and workstation assignments
   - Use search and filters to find specific employees

### Adding New Employees

1. **Click "Add Employee"** button
2. **Fill in Employee Information**:
   - **Personal Details**: Name, surname, father's name
   - **Contact Information**: Email, phone number
   - **Employment Details**: Employee code, position, start date
   - **Organizational Structure**: Department, unit, team, directorate
   - **Workstation Preferences**: Shared workstation option

3. **Assign Workstation** (Optional):
   - Select from available vacant workstations
   - Choose appropriate location based on team/department

4. **Save Employee**: Click "Save" to create the employee record

### Editing Employee Information

1. **Find the employee** using search or browse the list
2. **Click the Edit button** (pencil icon) next to the employee
3. **Modify information** in the edit form
4. **Update workstation assignment** if needed
5. **Save changes** to update the employee record

### Managing Employee Assignments

#### Assigning Workstations
1. **Select an employee** without a workstation assignment
2. **Click "Assign Workstation"**
3. **Choose from available workstations**:
   - Filter by building, floor, or zone
   - See workstation details and location
4. **Confirm assignment**

#### Reassigning Employees
1. **Select an employee** with an existing assignment
2. **Click "Reassign"**
3. **Choose new workstation** from available options
4. **Confirm reassignment** (previous workstation becomes vacant)

#### Unassigning Employees
1. **Select an assigned employee**
2. **Click "Unassign"**
3. **Confirm unassignment** (workstation becomes vacant)

### Bulk Operations

#### Import from Excel
1. **Click "Import from Excel"**
2. **Select your Excel file** with employee data
3. **Map columns** to system fields:
   - Match Excel headers to employee properties
   - Preview data mapping
4. **Review import preview**
5. **Confirm import** to add employees

#### Export to Excel
1. **Click "Export to Excel"**
2. **Choose export options**:
   - All employees or filtered results
   - Select specific columns to include
3. **Download Excel file** with employee data

## 🏢 Workstation Management

### Viewing Workstations

1. **Navigate to Workstations** from the sidebar
2. **Workstation Overview**:
   - See all workstations in table format
   - View location details: building, floor, zone
   - Check occupancy status: occupied or vacant
   - See assigned employee information

### Managing Workstation Status

#### Changing Status
1. **Find the workstation** you want to update
2. **Click the status dropdown** (if you have permissions)
3. **Select new status**:
   - **Occupied**: Workstation is in use
   - **Vacant**: Workstation is available

#### Bulk Status Updates
1. **Select multiple workstations** using checkboxes
2. **Choose bulk action** from the dropdown
3. **Apply status change** to all selected workstations

### Adding New Workstations

1. **Click "Add Workstation"** (System Admin only)
2. **Enter workstation details**:
   - **Location**: Building, floor, zone
   - **Workstation Code**: Unique identifier
   - **Room Information**: Room number and type
   - **Position**: X, Y coordinates for floor map

3. **Save workstation** to add to the system

### Workstation Details

#### Viewing Details
- **Workstation Code**: Unique identifier
- **Location**: Building, floor, zone hierarchy
- **Room Information**: Room number and type
- **Assignment**: Current employee assignment
- **Status**: Occupied or vacant
- **Position**: Coordinates for floor map display

#### Editing Workstations
1. **Click the Edit button** next to a workstation
2. **Modify workstation information**
3. **Update location or room details**
4. **Save changes**

## 🗺️ Floor Map Visualization

### Navigating Floor Maps

1. **Navigate to Floor Map** from the sidebar
2. **Select Building and Floor**:
   - Use dropdown menus to choose location
   - Floor map loads automatically

3. **Interactive Controls**:
   - **Zoom**: Use mouse wheel or zoom buttons
   - **Pan**: Click and drag to move around
   - **Reset View**: Return to default zoom and position

### Understanding the Floor Map

#### Visual Elements
- **Workstations**: Rectangles showing desk positions
- **Zones**: Colored areas representing different departments
- **Status Colors**:
  - **Red**: Occupied workstations
  - **Green**: Vacant workstations
- **Labels**: Workstation codes and employee names

#### Map Features
- **Real-time Status**: Colors update based on current assignments
- **Click for Details**: Click workstations to see information
- **Search Integration**: Find specific workstations or employees
- **Zone Visibility**: Toggle zone overlays on/off

### PDF Floor Plan Overlay

#### Uploading Floor Plans (System Admin only)
1. **Click "Upload Floor Plan"**
2. **Select PDF file** with architectural drawings
3. **Choose page number** if multi-page PDF
4. **Adjust opacity** for overlay visibility
5. **Position and scale** the overlay as needed
6. **Save floor plan** configuration

#### Using PDF Overlays
- **Toggle Visibility**: Show/hide PDF overlay
- **Adjust Opacity**: Make overlay more or less transparent
- **Navigate Pages**: Switch between PDF pages if applicable

## 📊 Reports and Analytics

### Accessing Reports

1. **Navigate to Reports** from the sidebar
2. **Choose Report Type**:
   - **Occupancy Report**: Workspace utilization analysis
   - **Directorate Allocation**: Employee distribution by organization
   - **Employee Assignments**: Assignment status overview

### Occupancy Reports

#### Viewing Occupancy Data
- **Total Workstations**: Overall workspace count
- **Occupied vs. Vacant**: Current utilization status
- **Utilization Rate**: Percentage of occupied workstations
- **Location Breakdown**: Data by building, floor, and zone

#### Filtering Options
- **Building Filter**: Focus on specific buildings
- **Floor Filter**: Analyze particular floors
- **Zone Filter**: Examine specific zones
- **Date Range**: Historical data analysis (if available)

### Directorate Allocation Reports

#### Understanding Allocation
- **Employee Distribution**: How employees are spread across locations
- **Department Analysis**: Departmental workspace usage
- **Team Clustering**: Team proximity and collaboration opportunities
- **Organizational Hierarchy**: Directorate and unit distributions

### Employee Assignment Reports

#### Assignment Status
- **Assigned Employees**: Employees with workstation assignments
- **Unassigned Employees**: Employees without workstations
- **Shared Workstations**: Employees using shared spaces
- **Assignment History**: Changes over time

### Exporting Reports

1. **Configure your report** with desired filters
2. **Click "Export to Excel"**
3. **Choose export format**:
   - Summary data only
   - Detailed records
   - Charts and visualizations
4. **Download Excel file** with report data

## 📅 Move Planning

### Understanding Move Planning

Move Planning helps you coordinate employee relocations, whether for individuals, teams, or entire departments.

### Creating Move Requests

1. **Navigate to Move Planning** from the sidebar
2. **Click "Plan Move"**
3. **Select Move Type**:
   - **Employee**: Individual employee relocation
   - **Team**: Entire team move
   - **Unit**: Unit-level relocation
   - **Department**: Department move
   - **Directorate**: Large-scale organizational move

4. **Choose Entity**: Select the specific employee, team, etc.
5. **Select Target Location**: Choose destination workstation(s)
6. **Set Schedule**: Pick move date and time
7. **Add Details**:
   - **Reason**: Explanation for the move
   - **Priority**: Urgency level
   - **Notes**: Additional information

8. **Save Move Request**

### Managing Move Requests

#### Request Status
- **Planned**: Move request created, awaiting approval
- **Approved**: Move approved, ready for execution
- **In Progress**: Move currently being executed
- **Completed**: Move finished successfully
- **Cancelled**: Move request cancelled

#### Updating Move Status
1. **Find the move request** in the list
2. **Click status action buttons**:
   - **Approve**: Approve planned moves
   - **Start Move**: Begin approved moves
   - **Complete**: Mark moves as finished
   - **Cancel**: Cancel planned or approved moves

### Move Coordination

#### Planning Considerations
- **Workstation Availability**: Ensure target locations are vacant
- **Team Proximity**: Keep team members close together
- **Resource Requirements**: Consider IT, facilities support
- **Timeline Coordination**: Avoid conflicts with other moves

#### Bulk Moves
- **Team Moves**: Automatically find zones with sufficient vacant workstations
- **Department Moves**: Coordinate multiple team relocations
- **Phased Moves**: Plan moves in stages to minimize disruption

## 🔔 Notifications and Alerts

### System Notifications

#### Types of Notifications
- **Occupancy Alerts**: High utilization warnings
- **Move Updates**: Move planning status changes
- **Data Changes**: Import/export completion
- **System Updates**: Maintenance and updates

#### Managing Notifications
1. **Navigate to Notifications** from the sidebar
2. **View notification list** with timestamps
3. **Mark as read** or dismiss notifications
4. **Configure notification preferences** (if available)

### Real-time Updates

The system provides real-time updates for:
- **Workstation Status Changes**: Immediate occupancy updates
- **Employee Assignments**: Assignment changes across the system
- **Move Progress**: Live move status updates
- **Data Synchronization**: Import/export progress

## ⚙️ Settings and Configuration

### User Preferences

1. **Navigate to Settings** from the sidebar
2. **General Settings**:
   - **Theme**: Switch between light and dark modes
   - **Language**: Select interface language (if available)
   - **Notifications**: Configure alert preferences

### System Settings (Admin Only)

#### Data Management
- **Cache Management**: Clear system cache for performance
- **Data Backup**: Create manual backups
- **Import/Export Settings**: Configure default options

#### User Management
- **Role Configuration**: Modify role permissions
- **Access Control**: Manage user access levels
- **Session Settings**: Configure login and session options

### Theme Customization

#### Switching Themes
- **Light Mode**: Default bright interface
- **Dark Mode**: Dark interface for low-light environments
- **Auto Switch**: Follow system theme (if available)

#### Theme Features
- **Consistent Colors**: All components adapt to selected theme
- **Accessibility**: High contrast options for better visibility
- **Persistence**: Theme choice saved across sessions

## 🔍 Search and Filtering

### Global Search

#### Using the Search Bar
1. **Click the search bar** in the top navigation
2. **Type your search term**:
   - Employee names or codes
   - Workstation codes or locations
   - Department or team names

3. **View search results** with highlighted matches
4. **Click results** to navigate to specific records

### Advanced Filtering

#### Employee Filters
- **Department**: Filter by organizational unit
- **Status**: Active, inactive, on leave
- **Assignment**: Assigned or unassigned employees
- **Location**: Filter by building or floor

#### Workstation Filters
- **Status**: Occupied or vacant workstations
- **Location**: Building, floor, zone hierarchy
- **Type**: Fixed or shared workstations
- **Room Type**: Office, meeting room, etc.

### Saved Searches

#### Creating Saved Searches
1. **Configure your filters** and search criteria
2. **Click "Save Search"** (if available)
3. **Name your search** for easy reference
4. **Access saved searches** from the filter menu

## 📱 Mobile and Responsive Usage

### Mobile Interface

The system is fully responsive and works on mobile devices:

#### Mobile Navigation
- **Hamburger Menu**: Tap to open/close sidebar
- **Touch Gestures**: Swipe and tap interactions
- **Responsive Tables**: Horizontal scrolling for data tables
- **Mobile-Optimized Forms**: Touch-friendly input fields

#### Mobile Features
- **Floor Map Navigation**: Pinch to zoom, drag to pan
- **Quick Actions**: Swipe gestures for common actions
- **Offline Capability**: Basic functionality without internet
- **Touch-Optimized**: Large buttons and touch targets

### Tablet Usage

#### Tablet-Specific Features
- **Split View**: Side-by-side data viewing
- **Enhanced Touch**: Optimized for tablet interactions
- **Landscape Mode**: Better use of screen real estate
- **Stylus Support**: Precision input for floor map editing

## 🆘 Troubleshooting and Support

### Common Issues

#### Login Problems
- **Check credentials**: Verify email and password
- **Clear browser cache**: Remove stored login data
- **Try different browser**: Test with another browser

#### Data Not Loading
- **Refresh the page**: Reload to fetch latest data
- **Check internet connection**: Ensure stable connectivity
- **Clear browser storage**: Reset localStorage data

#### Performance Issues
- **Close other tabs**: Free up browser memory
- **Clear cache**: Remove temporary files
- **Update browser**: Use latest browser version

### Getting Help

#### Self-Service Options
- **User Guide**: This comprehensive guide
- **Tooltips**: Hover over interface elements for help
- **Demo Data**: Use sample data to learn features
- **Error Messages**: Read system error messages carefully

#### Support Resources
- **Documentation**: Complete technical documentation
- **FAQ**: Frequently asked questions
- **Video Tutorials**: Step-by-step video guides (if available)
- **Community Forum**: User community discussions

### Data Recovery

#### Backup and Restore
- **Automatic Backups**: System creates automatic backups
- **Manual Export**: Export data before major changes
- **Import Recovery**: Restore from exported files
- **Browser Storage**: Data persists in browser localStorage

#### Emergency Procedures
- **Data Loss**: Contact system administrator immediately
- **System Errors**: Document error messages and steps
- **Access Issues**: Verify user permissions and role assignments

---

## 🎉 Congratulations!

You now have a comprehensive understanding of the DGSpace Management System. This guide covers all major features and functionality. Remember:

- **Start with the Dashboard** to get an overview
- **Use Search and Filters** to find information quickly
- **Export data regularly** for backup purposes
- **Explore different views** to find what works best for you
- **Contact support** if you need additional help

The system is designed to be intuitive and user-friendly. Take time to explore each section and discover how it can help you manage your workspace more effectively.

**Happy workspace managing!** 🏢✨