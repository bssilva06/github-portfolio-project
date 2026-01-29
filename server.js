require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const portfolioRoutes = require('./routes/portfolioRoutes');
const { apiLimiter } = require('./middleware/rateLimiter');
const portfolioGenerator = require('./services/portfolioGenerator');

const app = express();
const PORT = process.env.PORT || 3000;

// CORS configuration - allow all origins for now (can restrict later)
const corsOptions = {
  origin: '*',  // Allow all origins (both localhost and production)
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
  maxAge: 86400 // 24 hours
};

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Apply general rate limiting to all API routes
app.use('/api', apiLimiter);

// API Routes
app.use('/api', portfolioRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'GitHub Portfolio Generator API',
    version: '1.0.0',
    endpoints: {
      'POST /api/analyze-github': 'Analyze a GitHub user profile and repositories',
      'POST /api/generate-site': 'Generate a portfolio website',
      'GET /api/download/:filename': 'Download generated portfolio',
      'GET /health': 'Health check endpoint'
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);

  res.status(err.status || 500).json({
    error: err.name || 'Internal Server Error',
    message: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err.message
  });
});

// Cleanup old generated files every hour
const CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour
setInterval(() => {
  portfolioGenerator.cleanupOldFiles();
}, CLEANUP_INTERVAL);

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║         GitHub Portfolio Generator API                 ║
╠════════════════════════════════════════════════════════╣
║  Server running on: http://localhost:${PORT}              ║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(39)}║
╚════════════════════════════════════════════════════════╝
  `);

  // Initial cleanup on startup
  portfolioGenerator.cleanupOldFiles();
});

module.exports = app;
