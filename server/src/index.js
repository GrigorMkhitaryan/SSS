import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import employeeRoutes from './routes/employees.js';
import workstationRoutes from './routes/workstations.js';
import buildingRoutes from './routes/buildings.js';
import floorRoutes from './routes/floors.js';
import moveRequestRoutes from './routes/moveRequests.js';
import auditRoutes from './routes/audit.js';
import orgRoutes from './routes/org.js';
import floorMapRoutes from './routes/floorMaps.js';
import permissionRoutes from './routes/permissions.js';
import jiraRoutes from './routes/jira.js';
import realtimeRoutes, { setupDatabaseListeners } from './routes/realtime.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

// Middleware
app.use(helmet());
app.use(compression());
app.use(morgan('combined'));
app.use(cors({
  origin: CORS_ORIGIN.split(','),
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/workstations', workstationRoutes);
app.use('/api/buildings', buildingRoutes);
app.use('/api/floors', floorRoutes);
app.use('/api/floor-maps', floorMapRoutes);
app.use('/api/move-requests', moveRequestRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/org', orgRoutes);
app.use('/api/permissions', permissionRoutes);
app.use('/api/jira', jiraRoutes);
app.use('/api/realtime', realtimeRoutes);

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 CORS enabled for: ${CORS_ORIGIN}`);
  console.log(`🔌 Database mode: PostgreSQL`);
  console.log(`⚡ Realtime updates: SSE enabled`);

  setupDatabaseListeners();
});

export default app;
