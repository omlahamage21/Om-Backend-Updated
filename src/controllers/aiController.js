const { getCollection, toId } = require('../db');

async function generatePlan(req, res, next) {
  try {
    const { member_id, goal, preferences } = req.body;
    const mid = toId(member_id);
    const member = await getCollection('members').findOne({ _id: mid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });
    const workoutPlan = `AI-generated workout plan for goal: ${goal || 'fitness'}`;
    const mealPlan = 'AI-generated meal plan tailored to your preferences.';
    res.json({
      member_id: member._id.toString(),
      workout_plan: workoutPlan,
      meal_plan: mealPlan,
    });
  } catch (err) {
    next(err);
  }
}

async function getMemberPlan(req, res, next) {
  try {
    const { member_id } = req.params;
    const mid = toId(member_id);
    const member = await getCollection('members').findOne({ _id: mid });
    if (!member) return res.status(404).json({ detail: 'Member not found' });
    res.json({
      member_id: member._id.toString(),
      workout_plan: 'Existing AI workout plan for this member.',
      meal_plan: 'Existing AI meal plan for this member.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { generatePlan, getMemberPlan };
