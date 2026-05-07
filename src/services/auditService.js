const { getCollection, toId } = require('../db');

function safeStr(v) {
  if (v === undefined) return null;
  if (v === null) return null;
  return String(v);
}

/**
 * Best-effort audit event logging. Never throws.
 */
async function logAuditEvent({
  req,
  actor,
  action,
  entity_type,
  entity_id,
  gym_id,
  summary,
  meta,
}) {
  try {
    const audits = getCollection('audit_events');
    const now = new Date();

    const actorId = actor && actor.id ? toId(actor.id) : null;
    const gymId = gym_id ? toId(gym_id) : (actor && actor.gym_id ? toId(actor.gym_id) : null);
    const entityId = entity_id ? toId(entity_id) : null;

    await audits.insertOne({
      actor_id: actorId,
      actor_role: safeStr(actor?.role),
      actor_email: safeStr(actor?.email),
      actor_name: safeStr(actor?.name),
      action: safeStr(action),
      entity_type: safeStr(entity_type),
      entity_id: entityId,
      gym_id: gymId,
      summary: safeStr(summary),
      meta: meta || null,
      ip: safeStr(req?.ip),
      user_agent: safeStr(req?.headers?.['user-agent']),
      created_at: now,
    });
  } catch (_) {
    // Intentionally ignore audit failures.
  }
}

module.exports = { logAuditEvent };

