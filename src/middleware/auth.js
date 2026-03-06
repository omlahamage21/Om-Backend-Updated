const jwt = require('jsonwebtoken');
const config = require('../config');
const { getCollection, toId, toResponse } = require('../db');

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ detail: 'Could not validate credentials' });
  }
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, config.secretKey);
    const userId = toId(decoded.sub);
    if (!userId) return res.status(401).json({ detail: 'Could not validate credentials' });

    const users = getCollection('users');
    users
      .findOne({ _id: userId }, { projection: { hashed_password: 0 } })
      .then((user) => {
        if (!user || !user.is_active) {
          return res.status(401).json({ detail: 'Could not validate credentials' });
        }
        req.user = {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          gym_id: user.gym_id ? user.gym_id.toString() : undefined,
          onboarding_completed: user.onboarding_completed !== false,
        };
        next();
      })
      .catch(() => res.status(401).json({ detail: 'Could not validate credentials' }));
  } catch (err) {
    return res.status(401).json({ detail: 'Could not validate credentials' });
  }
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ detail: 'Unauthorized' });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ detail: 'Insufficient permissions' });
    }
    next();
  };
}

function optionalAuthenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, config.secretKey);
    const userId = toId(decoded.sub);
    if (!userId) {
      req.user = null;
      return next();
    }
    const users = getCollection('users');
    users
      .findOne({ _id: userId }, { projection: { hashed_password: 0 } })
      .then((user) => {
        if (!user || !user.is_active) {
          req.user = null;
        } else {
          req.user = {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role,
            gym_id: user.gym_id ? user.gym_id.toString() : undefined,
            onboarding_completed: user.onboarding_completed !== false,
          };
        }
        next();
      })
      .catch(() => {
        req.user = null;
        next();
      });
  } catch {
    req.user = null;
    next();
  }
}

module.exports = { authenticate, requireRoles, optionalAuthenticate };
