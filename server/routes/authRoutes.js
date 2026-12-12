const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.get('/admin-check', authenticate, authorizeRoles('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin access verified.' });
});

module.exports = router;
