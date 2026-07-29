import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initializeDatabase } from './db/init.js';
import discoveryRoutes from './routes/discovery.js';
import proposalsRoutes from './routes/proposals.js';
import authRoutes from './routes/auth.js';
import usersRoutes from './routes/users.js';
import companiesRoutes from './routes/companies.js';
import sourcesRoutes from './routes/sources.js';
import sourceUrlsRoutes from './routes/sourceUrls.js';
import researchHistoryRoutes from './routes/researchHistory.js';
import activityLogsRoutes from './routes/activityLogs.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Configure CORS to allow the React frontend running on port 3000
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:3001', 'http://127.0.0.1:3001', 'http://localhost:3002', 'http://127.0.0.1:3002'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Middlewares
app.use(express.json());

// Mount API routes
app.use('/api/v1/discovery', discoveryRoutes);
app.use('/api/v1/proposals', proposalsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/sources', sourcesRoutes);
app.use('/api/source-urls', sourceUrlsRoutes);
app.use('/api/research-history', researchHistoryRoutes);
app.use('/api/activity-logs', activityLogsRoutes);

// Root route for sanity check
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'SBI LeadGen Intelligence Platform API',
    version: '1.0.0'
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error('[Error Handler]:', err);
  res.status(err.status || 500).json({
    error: err.name || 'InternalServerError',
    message: err.message || 'An unexpected error occurred on the server.'
  });
});

// Initialize database and start the server
async function startServer() {
  try {
    console.log('Initializing MySQL database...');
    await initializeDatabase();
    
    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(`SBI LeadGen Intelligence Platform Backend is ONLINE`);
      console.log(`Server URL: http://localhost:${PORT}`);
      console.log(`CORS enabled for origins: http://localhost:3000`);
      console.log(`====================================================`);
    });
  } catch (error) {
    console.error('Critical: Failed to boot the backend server:', error);
    process.exit(1);
  }
}

startServer();
