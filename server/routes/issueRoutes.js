const express = require('express');
const { createIssue, listIssues, getIssue, updateIssue } = require('../controllers/issueController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();
const canReadIssues = authorizeRoles('student', 'staff', 'admin');

router.use(authenticate);
router.get('/', canReadIssues, listIssues);
router.get('/:id', canReadIssues, getIssue);
router.post('/', authorizeRoles('student'), createIssue);
router.patch('/:id', authorizeRoles('staff', 'admin'), updateIssue);

module.exports = router;
