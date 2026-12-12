const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

async function authenticate(req, res, next) {
  const bearer = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (!bearer) {
    return res.status(401).json({ success: false, message: 'Send an Authorization header with a Bearer token.' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) {
    return res.status(503).json({ success: false, message: 'Authentication is unavailable. Set JWT_SECRET on the server.' });
  }

  let payload;
  try {
    payload = jwt.verify(bearer[1], secret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ success: false, message: 'Token is invalid or expired.' });
  }

  if (!mongoose.isObjectIdOrHexString(payload?.sub)) {
    return res.status(401).json({ success: false, message: 'Token is invalid or expired.' });
  }

  // Read the current role from the database so role changes take effect immediately.
  const user = await User.findById(payload.sub).select('name email role createdAt');
  if (!user) {
    return res.status(401).json({ success: false, message: 'User account could not be found.' });
  }

  req.user = user;
  return next();
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication is required.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Your role does not have access to this route.' });
    }

    return next();
  };
}

module.exports = { authenticate, authorizeRoles };
