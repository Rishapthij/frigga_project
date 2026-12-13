const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

const activeStatuses = ['Pending', 'In Progress'];
const issueStatuses = [...activeStatuses, 'Resolved'];

function canonicalizeCategory(category) {
  return category.trim().replace(/\s+/g, ' ').toLowerCase();
}

const timelineEntrySchema = new mongoose.Schema({
  action: {
    type: String,
    enum: ['CREATED', 'STATUS_CHANGED', 'NOTE_ADDED'],
    required: true,
  },
  previousStatus: {
    type: String,
    enum: issueStatuses,
    required() { return this.action === 'STATUS_CHANGED'; },
  },
  newStatus: {
    type: String,
    enum: issueStatuses,
    required() { return this.action === 'STATUS_CHANGED'; },
  },
  repairNote: {
    type: String,
    trim: true,
    required() { return this.action === 'NOTE_ADDED'; },
  },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  timestamp: { type: Date, default: Date.now, required: true },
}, { _id: false });

const issueSchema = new mongoose.Schema({
  ticketId: { type: String, required: true, unique: true, trim: true, default: randomUUID },
  equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, required: true, trim: true },
  categoryKey: { type: String },
  description: { type: String, required: true, trim: true },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium',
    required: true,
  },
  status: {
    type: String,
    enum: issueStatuses,
    default: 'Pending',
    required: true,
  },
  repairNotes: { type: String, trim: true },
  // Entries before this offset may also appear in the legacy repairNotes text.
  repairNotesTimelineOffset: { type: Number, min: 0 },
  timeline: { type: [timelineEntrySchema], default: [] },
}, {
  timestamps: true,
  optimisticConcurrency: true,
  // Build Issue indexes explicitly after auditing and backfilling existing records.
  autoIndex: false,
});

issueSchema.statics.canonicalizeCategory = canonicalizeCategory;

issueSchema.pre('validate', function () {
  if (typeof this.category === 'string' && (
    this.isNew || this.isModified('category') || this.isModified('categoryKey')
  )) {
    this.categoryKey = canonicalizeCategory(this.category);
  }
});

issueSchema.index({ equipment: 1, categoryKey: 1 }, {
  name: 'unique_active_issue_per_equipment_category',
  unique: true,
  partialFilterExpression: { status: { $in: activeStatuses } },
});
issueSchema.index({ reportedBy: 1, createdAt: -1, _id: -1 });
issueSchema.index({ equipment: 1, createdAt: -1, _id: -1 });

module.exports = mongoose.model('Issue', issueSchema);
