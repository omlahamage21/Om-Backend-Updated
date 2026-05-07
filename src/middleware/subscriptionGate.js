const { getCollection, toId } = require('../db');

const GRACE_DAYS = 3;

function toIso(d) {
  try {
    if (!d) return null;
    const dt = d instanceof Date ? d : new Date(d);
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toISOString();
  } catch {
    return null;
  }
}

function computeBillingState(gym) {
  const now = Date.now();
  const subExp = gym?.subscription_expiry ? new Date(gym.subscription_expiry).getTime() : null;
  if (subExp && !Number.isNaN(subExp) && subExp > now) {
    return {
      billing_state: 'active',
      subscription_expiry: toIso(gym.subscription_expiry),
      trial_expires_at: toIso(gym.trial_expires_at),
      grace_expires_at: null,
    };
  }

  const trialExp = gym?.trial_expires_at ? new Date(gym.trial_expires_at).getTime() : null;
  if (trialExp && !Number.isNaN(trialExp)) {
    if (trialExp > now) {
      const grace = trialExp + GRACE_DAYS * 24 * 60 * 60 * 1000;
      return {
        billing_state: 'trial',
        subscription_expiry: toIso(gym.subscription_expiry),
        trial_expires_at: toIso(gym.trial_expires_at),
        grace_expires_at: new Date(grace).toISOString(),
      };
    }
    const grace = trialExp + GRACE_DAYS * 24 * 60 * 60 * 1000;
    if (grace > now) {
      return {
        billing_state: 'grace',
        subscription_expiry: toIso(gym.subscription_expiry),
        trial_expires_at: toIso(gym.trial_expires_at),
        grace_expires_at: new Date(grace).toISOString(),
      };
    }
    return {
      billing_state: 'expired',
      subscription_expiry: toIso(gym.subscription_expiry),
      trial_expires_at: toIso(gym.trial_expires_at),
      grace_expires_at: new Date(grace).toISOString(),
    };
  }

  return {
    billing_state: 'expired',
    subscription_expiry: toIso(gym.subscription_expiry),
    trial_expires_at: null,
    grace_expires_at: null,
  };
}

async function subscriptionGate(req, res, next) {
  try {
    if (!req.user || req.user.role !== 'gym_admin') return next();
    const gid = req.user.gym_id ? toId(req.user.gym_id) : null;
    if (!gid) return next();

    const gyms = getCollection('gyms');
    const gym = await gyms.findOne(
      { _id: gid },
      { projection: { subscription_expiry: 1, trial_expires_at: 1 } }
    );

    const state = computeBillingState(gym);
    req.billing = state;

    if (state.billing_state === 'active' || state.billing_state === 'trial' || state.billing_state === 'grace') {
      return next();
    }

    return res.status(402).json({
      detail: 'Your subscription has expired. Please choose a plan to continue using GymPoint.',
      ...state,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { subscriptionGate, computeBillingState, GRACE_DAYS };

