const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema({
  equipmentId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  equipmentNumber: { type: String, trim: true },
  status: {
    type: String,
    enum: ['Available', 'Under Maintenance', 'Not Working'],
    default: 'Available',
    required: true,
  },
});

module.exports = mongoose.model('Equipment', equipmentSchema);
