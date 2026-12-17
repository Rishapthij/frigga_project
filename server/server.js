const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const equipmentRoutes = require('./routes/equipmentRoutes');
const issueRoutes = require('./routes/issueRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

dotenv.config({ path: path.join(__dirname, '.env'), quiet: true });

const app = express();
const port = Number(process.env.PORT || 5000);

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'LabFix API is running.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/analytics', analyticsRoutes);

const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

if (fs.existsSync(clientIndexPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(clientIndexPath);
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) {
    console.error('An unexpected API error occurred.');
  }

  const message = error.type === 'entity.parse.failed'
    ? 'Request body contains invalid JSON.'
    : 'The request could not be processed.';
  return res.status(status).json({ success: false, message });
});

async function startServer() {
  try {
    await connectDB();
    const server = app.listen(port, (error) => {
      if (error) {
        console.error(`LabFix could not listen on port ${port} (${error.code}).`);
        process.exit(1);
      }

      console.log(`LabFix API listening on port ${server.address().port}.`);
    });
  } catch (error) {
    console.error(`LabFix startup failed. ${error.message}`);
    process.exit(1);
  }
}

startServer();
