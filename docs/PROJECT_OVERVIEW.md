# DGSpace Management System - Project Overview

## 🏢 What is DGSpace?

DGSpace is a comprehensive workspace management system designed for modern organizations to efficiently manage employees, workstations, and office space utilization. It provides real-time occupancy tracking, interactive floor maps, and powerful analytics for optimal workspace planning.

## 🎯 Project Goals

- **Workspace Optimization**: Maximize office space utilization through data-driven insights
- **Employee Management**: Streamline employee onboarding, assignments, and relocations
- **Real-time Monitoring**: Provide live occupancy data and utilization metrics
- **Strategic Planning**: Support facilities and HR decision-making with comprehensive analytics
- **User-Friendly Interface**: Deliver an intuitive experience for all user roles

## 🌟 Key Features

### 📊 **Dashboard & Analytics**
- Real-time occupancy monitoring with interactive charts
- Workspace utilization metrics and trends
- Comprehensive search functionality across all data
- Dark/light theme support for user preference

### 👥 **Employee Management**
- Complete CRUD operations with persistent localStorage storage
- Excel import/export functionality with intelligent column mapping
- Advanced filtering and search capabilities
- Bulk operations support for efficiency
- Automatic seat assignment integration

### 🏢 **Workstation Management**
- Interactive floor maps with PDF overlay support
- Real-time status tracking (occupied/vacant)
- Room type and number management
- Bulk status updates for operational efficiency
- Persistent occupancy data across sessions

### 📈 **Reports & Analytics**
- Occupancy summary reports with filtering
- Workstation details with advanced analytics
- Employee assignment tracking and analysis
- Department breakdown and utilization analysis
- Excel export functionality for all reports

### 🗺️ **Floor Map Visualization**
- Interactive SVG-based floor plans
- PDF overlay support for architectural drawings
- Zone-based organization and color coding
- Real-time workstation status visualization
- Zoom, pan, and navigation functionality

### 🎫 **Move Planning**
- Employee relocation request management
- Move workflow with approval processes
- Status tracking and timeline management
- Priority-based queue management
- Impact analysis for team moves

## 🎭 **User Roles & Permissions**

### **System Admin**
- Full system access and configuration
- User management and role assignment
- Complete CRUD operations on all entities
- System settings and maintenance

### **HR Business Partner**
- Full employee management capabilities
- Comprehensive reporting and analytics
- Move planning and coordination
- Limited workstation management (view/export only)
- No Jira queue or user management access

### **Manager**
- Employee viewing and limited adding
- Report access for team insights
- Floor map navigation
- Jira queue viewing (no processing)

### **Receptionist**
- Floor-specific access based on assignments
- Basic employee and workstation management
- Limited to assigned building areas
- Front desk operational support

## 🏗️ **Technical Architecture**

### **Frontend Stack**
- **React 18**: Modern React with hooks and functional components
- **TypeScript**: Full type safety and developer experience
- **Tailwind CSS**: Utility-first styling with custom design system
- **Vite**: Fast build tool and development server

### **State Management**
- **React Context API**: Global state management
- **useReducer**: Complex state logic handling
- **Custom Hooks**: Reusable state logic
- **Event Emitters**: Real-time data synchronization

### **Data Persistence**
- **localStorage**: Primary data storage
- **Backup System**: Automatic data backups
- **Import/Export**: Excel file handling
- **Session Continuity**: Data persists across browser sessions

### **UI/UX Features**
- **Responsive Design**: Mobile-first approach
- **Dark Mode**: Complete theme system
- **Accessibility**: WCAG compliant components
- **Performance**: Lazy loading and memoization

## 📁 **Project Structure**

```
src/
├── components/           # React components
│   ├── Dashboard.tsx     # Main navigation and layout
│   ├── EmployeeManagement.tsx
│   ├── Workstations.tsx
│   ├── FloorMap.tsx
│   ├── Reports.tsx
│   ├── MovePlanning.tsx
│   ├── JiraQueue.tsx
│   └── memoized/        # Performance-optimized components
├── contexts/            # React Context providers
│   ├── AuthContext.tsx  # Authentication and permissions
│   ├── DataContext.tsx  # Data management and persistence
│   └── ThemeContext.tsx # Theme switching
├── hooks/              # Custom React hooks
├── reducers/           # State management reducers
├── types/              # TypeScript type definitions
├── test/               # Test files and utilities
└── docs/               # Project documentation
```

## 🚀 **Getting Started**

### **Prerequisites**
- Node.js 18+ and npm
- Modern web browser
- Basic understanding of React and TypeScript

### **Quick Start**
```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

### **Demo Access**
- **System Admin**: admin@dgspace.com / password
- **HR Business Partner**: hr@dgspace.com / password
- **Manager**: manager@dgspace.com / password
- **Receptionist**: reception@dgspace.com / password

## 🔧 **Configuration**

### **Environment Variables** (Optional)
```env
# Error Monitoring
VITE_SENTRY_DSN=your_sentry_dsn

# Session Recording
VITE_LOGROCKET_APP_ID=your_logrocket_id

# App Version
VITE_APP_VERSION=2.1.0
```

### **Customization**
- **Colors**: Modify `tailwind.config.js`
- **Fonts**: Update Google Fonts in `src/index.css`
- **Buildings**: Configure in `DataContext.tsx`
- **Permissions**: Adjust in `AuthContext.tsx`

## 📊 **Data Model**

### **Core Entities**
- **Users/Employees**: Personal info, roles, assignments
- **Workstations**: Location, status, assignments
- **Buildings**: Hierarchical structure (Building > Floor > Zone)
- **Move Requests**: Relocation planning and tracking

### **Relationships**
- Users ↔ Workstations (many-to-one)
- Workstations → Buildings/Floors/Zones
- Move Requests → Users/Workstations

## 🔒 **Security & Privacy**

- **Role-based Access Control**: Granular permissions
- **Data Validation**: Input sanitization and validation
- **Local Storage**: Client-side data persistence
- **Audit Logging**: Action tracking for compliance
- **Error Handling**: Graceful error recovery

## 📈 **Performance Features**

- **Lazy Loading**: Route-based code splitting
- **Memoization**: React.memo for expensive components
- **Event Optimization**: Debounced search and updates
- **Cache Management**: Efficient data caching
- **Bundle Optimization**: Tree shaking and minification

## 🧪 **Testing Strategy**

- **Unit Tests**: Component and utility testing
- **Integration Tests**: Context and reducer testing
- **Type Safety**: Full TypeScript coverage
- **Error Boundaries**: Graceful error handling

## 🚀 **Deployment**

- **Static Hosting**: Fully client-side application
- **Netlify**: Current deployment platform
- **Build Process**: Optimized production builds
- **Environment Support**: Development and production configs

## 📝 **Version History**

- **v2.1.0**: Current version with PDF support and enhanced features
- **v2.0.0**: Major rewrite with persistence and analytics
- **v1.0.0**: Initial release with basic functionality

## 🤝 **Contributing**

1. Fork the repository
2. Create feature branch
3. Follow TypeScript and React best practices
4. Test thoroughly
5. Submit pull request

## 📞 **Support**

- Review documentation in `/docs` folder
- Check component comments for implementation details
- Use demo credentials for testing
- Verify data persistence features

---

**DGSpace Management System v2.1.0** - Comprehensive workspace management for modern organizations.