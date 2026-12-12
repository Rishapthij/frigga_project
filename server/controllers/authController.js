const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

async function register(req, res) {
  const { name, email, password } = req.body ?? {};

  if ([name, email, password].some((value) => typeof value !== 'string' || !value.trim())) {
    return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
  }

  if (Array.from(password).length < 8 || bcrypt.truncates(password)) {
    return res.status(400).json({
      success: false,
      message: 'Password must have at least 8 characters and fit within 72 UTF-8 bytes.',
    });
  }

  const student = new User({ name, email, password, role: 'student' });
  try {
    await student.validate();
  } catch (error) {
    if (error.errors?.email) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    throw error;
  }

  // Wait for the unique email index before accepting new accounts.
  await User.init();
  if (await User.exists({ email: student.email })) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }

  student.password = await bcrypt.hash(password, 12);
  try {
    await student.save();
  } catch (error) {
    // The unique index also protects against simultaneous registrations.
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    throw error;
  }

  return res.status(201).json({ success: true, message: 'Student account created.', user: safeUser(student) });
}

async function login(req, res) {
  const { email, password } = req.body ?? {};
  if ([email, password].some((value) => typeof value !== 'string' || !value.trim())) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) {
    return res.status(503).json({ success: false, message: 'Authentication is unavailable. Set JWT_SECRET on the server.' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || bcrypt.truncates(password) || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  }

  const token = jwt.sign({ role: user.role }, secret, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: '1h',
  });

  return res.set('Cache-Control', 'no-store').json({ success: true, token, user: safeUser(user) });
}

function getMe(req, res) {
  return res.json({ success: true, user: safeUser(req.user) });
}

module.exports = { register, login, getMe };
