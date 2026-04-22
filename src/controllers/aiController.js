const { getCollection, toId } = require('../db');

function normalizeText(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

function buildPlans(goal, preferences) {
  const normalizedGoal = normalizeText(goal, 'general fitness');
  const normalizedPreferences = normalizeText(preferences, 'balanced progression with recovery focus');

  return {
    workoutPlan: `AI-generated workout plan targeting ${normalizedGoal}. Focus areas: progressive overload, mobility, and recovery windows.`,
    mealPlan: `AI-generated nutrition plan aligned with ${normalizedGoal}. Preferences considered: ${normalizedPreferences}.`,
  };
}

async function generatePlan(req, res, next) {
  try {
    const { member_id, goal, preferences } = req.body;
    const mid = toId(member_id);
    const members = getCollection('members');
    const aiPlans = getCollection('ai_plans');
    const member = await members.findOne({ _id: mid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });

    const { workoutPlan, mealPlan } = buildPlans(goal, preferences);
    const now = new Date();
    const { insertedId } = await aiPlans.insertOne({
      member_id: member._id,
      gym_id: member.gym_id || null,
      goal: normalizeText(goal, 'general fitness'),
      preferences: normalizeText(preferences, ''),
      workout_plan: workoutPlan,
      meal_plan: mealPlan,
      created_by: req.user?.id ? toId(req.user.id) : null,
      created_at: now,
      updated_at: now,
    });

    res.json({
      plan_id: insertedId.toString(),
      member_id: member._id.toString(),
      workout_plan: workoutPlan,
      meal_plan: mealPlan,
      generated_at: now,
    });
  } catch (err) {
    next(err);
  }
}

async function getMemberPlan(req, res, next) {
  try {
    const { member_id } = req.params;
    const mid = toId(member_id);
    const members = getCollection('members');
    const aiPlans = getCollection('ai_plans');
    const member = await members.findOne({ _id: mid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });

    const latestPlan = await aiPlans.find({ member_id: member._id }).sort({ created_at: -1 }).limit(1).next();
    if (!latestPlan) {
      return res.status(404).json({ detail: 'No AI plan found for this member yet' });
    }

    res.json({
      plan_id: latestPlan._id.toString(),
      member_id: member._id.toString(),
      workout_plan: latestPlan.workout_plan,
      meal_plan: latestPlan.meal_plan,
      goal: latestPlan.goal || null,
      preferences: latestPlan.preferences || null,
      generated_at: latestPlan.created_at || null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { generatePlan, getMemberPlan };
