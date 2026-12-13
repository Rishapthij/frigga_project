const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');

const requiredFields = ['equipmentId', 'name', 'category', 'location'];
const editableFields = [...requiredFields, 'equipmentNumber', 'status'];
const statuses = Equipment.schema.path('status').enumValues;
const statusMessage = 'Status must be Available, Under Maintenance, or Not Working.';

function readEquipmentFields(body, creating = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Send equipment fields as a JSON object.' };
  }

  const entries = Object.entries(body);
  if (entries.length === 0 && !creating) {
    return { error: 'Provide at least one equipment field to update.' };
  }

  const fields = {};
  for (const [key, value] of entries) {
    if (!editableFields.includes(key)) {
      return { error: 'The request contains an unsupported equipment field.' };
    }
    if (typeof value !== 'string' || (key !== 'equipmentNumber' && !value.trim())) {
      return { error: key === 'equipmentNumber' ? 'equipmentNumber must be text.' : key + ' must be non-empty text.' };
    }
    fields[key] = value.trim();
  }

  if (creating) {
    const missing = requiredFields.find((key) => !fields[key]);
    if (missing) return { error: missing + ' is required.' };
  }

  if (fields.status && !statuses.includes(fields.status)) {
    return { error: statusMessage };
  }

  return { fields };
}

function sendWriteError(error, res) {
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: 'An item with this equipment ID already exists.' });
  }
  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ success: false, message: 'Check the equipment fields and try again.' });
  }
  throw error;
}

async function listEquipment(req, res) {
  const filters = {};
  for (const field of ['search', 'category', 'location', 'status']) {
    const value = req.query[field];
    if (value === undefined) continue;
    if (typeof value !== 'string') {
      return res.status(400).json({ success: false, message: field + ' must be a single text value.' });
    }

    const text = value.trim();
    if (!text) continue;
    if (field === 'status' && !statuses.includes(text)) {
      return res.status(400).json({ success: false, message: statusMessage });
    }

    if (field === 'search') {
      // Match literal text even when the search contains regular expression characters.
      const escaped = text.replace(/[.*+?^()|[\]{}\\$]/g, '\\$&');
      const match = new RegExp(escaped, 'i');
      filters.$or = [{ name: match }, { equipmentId: match }];
    } else {
      filters[field] = text;
    }
  }

  const equipment = await Equipment.find(filters).sort({ name: 1, equipmentId: 1 });
  return res.json({ success: true, equipment });
}

async function getEquipment(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: 'Enter a valid MongoDB equipment ID.' });
  }

  const equipment = await Equipment.findById(id);
  if (!equipment) {
    return res.status(404).json({ success: false, message: 'Equipment not found.' });
  }
  return res.json({ success: true, equipment });
}

async function addEquipment(req, res) {
  const { fields, error } = readEquipmentFields(req.body, true);
  if (error) return res.status(400).json({ success: false, message: error });

  try {
    // The unique index handles attempts to save the same ID at the same time.
    await Equipment.init();
    const equipment = await Equipment.create(fields);
    return res.status(201).json({ success: true, message: 'Equipment added.', equipment });
  } catch (writeError) {
    return sendWriteError(writeError, res);
  }
}

async function updateEquipment(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: 'Enter a valid MongoDB equipment ID.' });
  }

  const { fields, error } = readEquipmentFields(req.body);
  if (error) return res.status(400).json({ success: false, message: error });

  try {
    await Equipment.init();
    const equipment = await Equipment.findByIdAndUpdate(id, { $set: fields }, {
      returnDocument: 'after',
      runValidators: true,
    });

    if (!equipment) {
      return res.status(404).json({ success: false, message: 'Equipment not found.' });
    }
    return res.json({ success: true, message: 'Equipment updated.', equipment });
  } catch (writeError) {
    return sendWriteError(writeError, res);
  }
}

module.exports = { listEquipment, getEquipment, addEquipment, updateEquipment };
