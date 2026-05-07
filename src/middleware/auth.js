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
        const approval = user.approval_status || 'approved';
        if ((user.role === 'trainer' || user.role === 'member') && approval !== 'approved') {
          return res.status(403).json({
            detail:
              approval === 'rejected'
                ? 'Your account was rejected by the gym admin. Please contact the gym for help.'
                : 'Your account is pending approval by the gym admin.',
            approval_status: approval,
          });
        }

        // Expiry enforcement: if access has expired, block trainer/member access.
        // Effective expiry = min(user.access_expires_at, gym.subscription_expiry) when both are set.
        if ((user.role === 'trainer' || user.role === 'member') && user.gym_id) {
          const gyms = getCollection('gyms');
          gyms
            .findOne({ _id: toId(user.gym_id) }, { projection: { subscription_expiry: 1 } })
            .then((gym) => {
              const userExp = user.access_expires_at ? new Date(user.access_expires_at) : null;
              const gymExp = gym?.subscription_expiry ? new Date(gym.subscription_expiry) : null;
              const candidates = [userExp, gymExp].filter((d) => d && !Number.isNaN(d.getTime()));
              const effective = candidates.length ? new Date(Math.min(...candidates.map((d) => d.getTime()))) : null;

              if (effective && effective.getTime() < Date.now()) {
                return res.status(403).json({
                  detail: 'Your account access has expired. Please contact your gym admin.',
                  access_expires_at: effective.toISOString(),
                  access_status: 'expired',
                });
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
          return;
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
