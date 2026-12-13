const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const Issue = require('../models/Issue');

const activeStatuses = ['Pending', 'In Progress'];
const statuses = Issue.schema.path('status').enumValues;
const priorities = Issue.schema.path('priority').enumValues;
const nextStatus = { Pending: 'In Progress', 'In Progress': 'Resolved' };
const activeIndexName = 'unique_active_issue_per_equipment_category';
const maximumOffset = 10000;
const summaryFields = 'ticketId equipment reportedBy category priority status createdAt updatedAt __v';
const detailFields = summaryFields + ' description repairNotes repairNotesTimelineOffset timeline';

function errorResponse(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function hasOnlyFields(body, allowed) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every((key) => allowed.includes(key));
}

function validText(value, maximum) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maximum;
}

function combineRepairNotes(legacyText, timeline, offset) {
  const legacyBlocks = legacyText ? legacyText.split('\n\n') : [];
  const additionalNotes = [];
  for (const [index, entry] of timeline.entries()) {
    if (entry?.action !== 'NOTE_ADDED' || !entry.repairNote) continue;

    // Match only full note blocks in older entries, and consume each match once.
    if (index < offset && legacyBlocks.length) {
      const blocks = entry.repairNote.split('\n\n');
      const start = legacyBlocks.findIndex((_, position) =>
        blocks.every((block, i) => legacyBlocks[position + i] === block));
      if (start !== -1) {
        legacyBlocks.fill(null, start, start + blocks.length);
        continue;
      }
    }
    additionalNotes.push(entry.repairNote);
  }
  return additionalNotes.length ? [legacyText, ...additionalNotes].filter(Boolean).join('\n\n') : legacyText;
}

function serializeIssue(issue) {
  const { __v, categoryKey, repairNotesTimelineOffset, ...fields } = issue.toObject();
  if (fields.timeline === null) fields.timeline = [];
  if (fields.timeline?.length) {
    fields.repairNotes = combineRepairNotes(
      fields.repairNotes, fields.timeline, repairNotesTimelineOffset ?? fields.timeline.length,
    );
  }
  return { ...fields, revision: __v ?? 0 };
}

function visibleIssues(user) {
  return user.role === 'student' ? { reportedBy: user._id } : {};
}

function isPositiveInteger(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

async function listIssues(req, res) {
  const { page = '1', limit = '25', status, equipmentId } = req.query;
  if (!isPositiveInteger(page) || !isPositiveInteger(limit) || Number(limit) > 100) {
    return errorResponse(res, 400, 'Use a positive page number and a limit from 1 to 100.');
  }
  const pageNumber = Number(page);
  const pageSize = Number(limit);
  const offset = (pageNumber - 1) * pageSize;
  if (offset > maximumOffset) {
    return errorResponse(res, 400, 'The requested page is out of range. Narrow your filters and try again.');
  }

  const filter = visibleIssues(req.user);
  if (status !== undefined) {
    if (!statuses.includes(status)) return errorResponse(res, 400, 'Select a valid issue status.');
    filter.status = status;
  }
  if (equipmentId !== undefined) {
    if (!mongoose.isObjectIdOrHexString(equipmentId)) {
      return errorResponse(res, 400, 'Enter a valid MongoDB equipment ID.');
    }
    filter.equipment = equipmentId;
  }

  const [issues, total] = await Promise.all([
    Issue.find(filter).select(summaryFields).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(pageSize),
    Issue.countDocuments(filter),
  ]);
  const totalPages = Math.min(Math.ceil(total / pageSize), Math.floor(maximumOffset / pageSize) + 1);
  return res.json({
    success: true,
    issues: issues.map(serializeIssue),
    pagination: { page: pageNumber, limit: pageSize, total, totalPages },
  });
}

async function getIssue(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return errorResponse(res, 400, 'Enter a valid MongoDB issue ID.');
  }
  const issue = await Issue.findOne({ _id: id, ...visibleIssues(req.user) }).select(detailFields);
  if (!issue) return errorResponse(res, 404, 'Issue not found.');
  return res.json({ success: true, issue: serializeIssue(issue) });
}

async function findActiveIssue(equipment, categoryKey) {
  const matches = await Issue.find({
    equipment,
    status: { $in: activeStatuses },
    // Include unmigrated records with no key when checking this equipment.
    categoryKey: { $in: [categoryKey, null, ''] },
  }).select('equipment reportedBy ticketId category categoryKey status');
  return matches.find((issue) =>
    (issue.categoryKey || (issue.category && Issue.canonicalizeCategory(issue.category))) === categoryKey);
}

function duplicateResponse(res, existing, user) {
  const issue = { equipment: existing.equipment, category: existing.category, status: existing.status };
  if (existing.reportedBy?.equals(user._id)) {
    issue._id = existing._id;
    issue.ticketId = existing.ticketId;
  }
  return res.status(409).json({
    success: false,
    code: 'ACTIVE_ISSUE_EXISTS',
    message: 'An active issue already exists for this equipment and category.',
    issue,
  });
}

async function hasActiveIssueIndex(equipment, categoryKey) {
  try {
    const indexes = await Issue.listIndexes();
    const matches = indexes.some(({ name, unique, key, partialFilterExpression: filter }) => (
      name === activeIndexName && unique === true && key.equipment === 1 && key.categoryKey === 1 &&
      Object.keys(key).length === 2 && filter && Object.keys(filter).length === 1 &&
      filter.status?.$in?.length === activeStatuses.length &&
      activeStatuses.every((status) => filter.status.$in.includes(status))
    ));
    if (!matches) return false;

    // Index listings can include builds in progress. Check the index is usable.
    await Issue.findOne({ equipment, categoryKey, status: { $in: activeStatuses } })
      .hint(activeIndexName).select('_id');
    return true;
  } catch (error) {
    if (error.code === 2 || error.code === 26) return false;
    throw error;
  }
}

async function createIssue(req, res) {
  if (!hasOnlyFields(req.body, ['equipmentId', 'category', 'description', 'priority'])) {
    return errorResponse(res, 400, 'Send only equipmentId, category, description, and priority.');
  }
  const { equipmentId, category, description, priority } = req.body;
  if (!mongoose.isObjectIdOrHexString(equipmentId)) {
    return errorResponse(res, 400, 'Enter a valid MongoDB equipment ID.');
  }
  if (!validText(category, 100) || !validText(description, 2000)) {
    return errorResponse(res, 400, 'Enter a category of up to 100 characters and a description of up to 2,000 characters.');
  }
  if (!priorities.includes(priority)) {
    return errorResponse(res, 400, 'Priority must be Low, Medium, or High.');
  }
  if (!await Equipment.exists({ _id: equipmentId })) {
    return errorResponse(res, 404, 'Equipment not found.');
  }

  const categoryKey = Issue.canonicalizeCategory(category);
  const duplicate = await findActiveIssue(equipmentId, categoryKey);
  if (duplicate) return duplicateResponse(res, duplicate, req.user);

  // A lookup alone cannot prevent two simultaneous inserts.
  if (!await hasActiveIssueIndex(equipmentId, categoryKey)) {
    return errorResponse(res, 503, 'Issue reporting is unavailable until the active-issue index is ready.');
  }

  try {
    const issue = await Issue.create({
      equipment: equipmentId,
      reportedBy: req.user._id,
      category,
      description,
      priority,
      timeline: [{ action: 'CREATED', actor: req.user._id, newStatus: 'Pending', timestamp: new Date() }],
    });
    return res.status(201).json({ success: true, message: 'Issue reported.', issue: serializeIssue(issue) });
  } catch (error) {
    if (error.code === 11000) {
      const existing = await findActiveIssue(equipmentId, categoryKey);
      if (existing) return duplicateResponse(res, existing, req.user);
      return errorResponse(res, 409, 'An issue changed or a ticket ID conflicted. Refresh and try again.');
    }
    if (error instanceof mongoose.Error.ValidationError) {
      return errorResponse(res, 400, 'Check the issue fields and try again.');
    }
    throw error;
  }
}

async function updateIssue(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return errorResponse(res, 400, 'Enter a valid MongoDB issue ID.');
  }
  if (!hasOnlyFields(req.body, ['revision', 'status', 'repairNote'])) {
    return errorResponse(res, 400, 'Send only revision, status, and repairNote.');
  }
  const { revision, status, repairNote } = req.body;
  if (!Number.isSafeInteger(revision) || revision < 0) {
    return errorResponse(res, 400, 'Provide a valid issue revision.');
  }
  if (status === undefined && repairNote === undefined) {
    return errorResponse(res, 400, 'Provide a status change or a repair note.');
  }
  if (status !== undefined && !statuses.includes(status)) {
    return errorResponse(res, 400, 'Select a valid issue status.');
  }
  if (repairNote !== undefined && !validText(repairNote, 2000)) {
    return errorResponse(res, 400, 'Enter a repair note of up to 2,000 characters.');
  }

  const current = await Issue.findById(id).select('status repairNotes repairNotesTimelineOffset timeline __v');
  if (!current) return errorResponse(res, 404, 'Issue not found.');
  if ((current.__v ?? 0) !== revision) {
    return errorResponse(res, 409, 'This issue was updated. Refresh before trying again.');
  }
  if (status !== undefined && nextStatus[current.status] !== status) {
    return errorResponse(res, 409, 'Issues must move from Pending to In Progress to Resolved.');
  }

  const changes = { __v: revision + 1 };
  const entries = [];
  const event = { actor: req.user._id, timestamp: new Date() };
  if (status !== undefined) {
    changes.status = status;
    entries.push({ ...event, action: 'STATUS_CHANGED', previousStatus: current.status, newStatus: status });
  }
  if (repairNote !== undefined) {
    if (current.repairNotes && current.repairNotesTimelineOffset == null) {
      changes.repairNotesTimelineOffset = current.timeline?.length ?? 0;
    }
    entries.push({ ...event, action: 'NOTE_ADDED', repairNote: repairNote.trim() });
  }

  // The revision guards the status, repair notes, and timeline in the same write.
  const filter = { _id: id, __v: current.__v ?? null };
  // $push creates a missing array, but a stored null must be replaced first.
  const update = current.timeline === null
    ? { $set: { ...changes, timeline: entries } }
    : { $set: changes, $push: { timeline: { $each: entries } } };
  try {
    const issue = await Issue.findOneAndUpdate(filter, update, {
      returnDocument: 'after',
      runValidators: true,
    }).select(detailFields);
    if (!issue) return errorResponse(res, 409, 'This issue was updated. Refresh before trying again.');
    return res.json({ success: true, message: 'Issue updated.', issue: serializeIssue(issue) });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return errorResponse(res, 400, 'Check the issue fields and try again.');
    }
    throw error;
  }
}

module.exports = { createIssue, listIssues, getIssue, updateIssue };
