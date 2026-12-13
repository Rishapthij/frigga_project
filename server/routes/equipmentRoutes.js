const express = require('express');
const { listEquipment, getEquipment, addEquipment, updateEquipment } = require('../controllers/equipmentController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);
router.get('/', listEquipment);
router.get('/:id', getEquipment);
router.post('/', authorizeRoles('admin'), addEquipment);
router.put('/:id', authorizeRoles('admin'), updateEquipment);

module.exports = router;
