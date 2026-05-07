const { getCollection, toId } = require('../db');

const TRIAL_DEFAULT = { max_members: 150, max_trainers: 25 };

function unlimited(n) {
  return n == null || n === '' || Number(n) < 0;
}

async function getPlanLimitsForGym(gymId) {
  const gid = toId(gymId);
  if (!gid) return { ...TRIAL_DEFAULT, plan_name: null };
  const gyms = getCollection('gyms');
  const plans = getCollection('plans');
  const gym = await gyms.findOne({ _id: gid }, { projection: { current_plan_id: 1 } });
  if (!gym || !gym.current_plan_id) {
    return { ...TRIAL_DEFAULT, plan_name: null };
  }
  const plan = await plans.findOne({ _id: gym.current_plan_id });
  if (!plan) return { ...TRIAL_DEFAULT, plan_name: null };
  return {
    max_members: unlimited(plan.max_members) ? null : Number(plan.max_members),
    max_trainers: unlimited(plan.max_trainers) ? null : Number(plan.max_trainers),
    plan_name: plan.name || null,
  };
}

async function countActiveMembers(gymId) {
  const gid = toId(gymId);
  const members = getCollection('members');
  return members.countDocuments({
    gym_id: gid,
    $or: [{ status: 'active' }, { status: { $exists: false } }, { status: null }],
  });
}

async function countTrainers(gymId) {
  const gid = toId(gymId);
  const users = getCollection('users');
  return users.countDocuments({ gym_id: gid, role: 'trainer' });
}

async function assertWithinMemberLimit(gymId) {
  const limits = await getPlanLimitsForGym(gymId);
  if (limits.max_members == null) return { ok: true };
  const n = await countActiveMembers(gymId);
  if (n >= limits.max_members) {
    return {
      ok: false,
      detail: `Your ${limits.plan_name || 'current'} plan allows up to ${limits.max_members} active members. Upgrade or contact support for Enterprise.`,
      limit: limits.max_members,
      current: n,
    };
  }
  return { ok: true };
}

async function assertWithinTrainerLimit(gymId) {
  const limits = await getPlanLimitsForGym(gymId);
  if (limits.max_trainers == null) return { ok: true };
  const n = await countTrainers(gymId);
  if (n >= limits.max_trainers) {
    return {
      ok: false,
      detail: `Your ${limits.plan_name || 'current'} plan allows up to ${limits.max_trainers} trainers. Upgrade or contact support for Enterprise.`,
      limit: limits.max_trainers,
      current: n,
    };
  }
  return { ok: true };
}

module.exports = {
  getPlanLimitsForGym,
  assertWithinMemberLimit,
  assertWithinTrainerLimit,
};
