const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

const issueSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true, trim: true, default: randomUUID },
  equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium',
    required: true,
  },
  status: {
    type: String,
    enum: ['Pending', 'In Progress', 'Resolved'],
    default: 'Pending',
    required: true,
  },
  repairNotes: { type: String, trim: true },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Issue', issueSchema);
