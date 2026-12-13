const express = require('express');
const { getDashboardAnalytics } = require('../controllers/analyticsController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', authenticate, authorizeRoles('admin'), getDashboardAnalytics);

module.exports = router;
