const { getCollection, toId } = require('../db');
const {
  INVOICE_DOC_ID: DOC_ID,
  DEFAULT_INVOICE_SETTINGS: DEFAULTS,
  mergePlatformInvoiceSettings,
} = require('../utils/platformInvoiceDefaults');

const MAX_TEXT = 8000;
const MAX_LOGO = 900_000; // base64 chars ~675KB binary

function clampStr(v, max) {
  if (v == null) return null;
  const s = String(v);
  return s.length > max ? s.slice(0, max) : s;
}

function mergeWithDefaults(doc) {
  return mergePlatformInvoiceSettings(doc);
}

async function ensureDoc() {
  const col = getCollection('site_settings');
  const existing = await col.findOne({ _id: DOC_ID });
  if (existing) return mergeWithDefaults(existing);
  const merged = { ...DEFAULTS, updated_at: new Date() };
  await col.updateOne({ _id: DOC_ID }, { $set: merged }, { upsert: true });
  return merged;
}

async function getInvoiceSettings(req, res, next) {
  try {
    const doc = await ensureDoc();
    res.json(doc);
  } catch (err) {
    next(err);
  }
}

async function updateInvoiceSettings(req, res, next) {
  try {
    const {
      legal_name,
      registered_office,
      website,
      support_email,
      support_phone,
      company_gstin,
      gst_enabled,
      gst_rate_percent,
      invoice_due_days,
      notes_text,
      terms_text,
      signatory_block,
      logo_data_url,
    } = req.body || {};

    const col = getCollection('site_settings');
    const set = {
      updated_at: new Date(),
      updated_by: req.user?.id ? toId(req.user.id) : null,
    };

    if (legal_name !== undefined) set.legal_name = clampStr(legal_name, 200) || DEFAULTS.legal_name;
    if (registered_office !== undefined) set.registered_office = clampStr(registered_office, 400);
    if (website !== undefined) set.website = clampStr(website, 300);
    if (support_email !== undefined) set.support_email = clampStr(support_email, 200);
    if (support_phone !== undefined) set.support_phone = clampStr(support_phone, 80);
    if (company_gstin !== undefined) set.company_gstin = clampStr(company_gstin, 32);
    if (gst_enabled !== undefined) set.gst_enabled = Boolean(gst_enabled);
    if (gst_rate_percent !== undefined) {
      const n = Number(gst_rate_percent);
      set.gst_rate_percent = Number.isFinite(n) ? Math.max(0, Math.min(40, n)) : 18;
    }
    if (invoice_due_days !== undefined) {
      const d = Number(invoice_due_days);
      set.invoice_due_days = Number.isFinite(d) ? Math.max(0, Math.min(90, Math.round(d))) : 7;
    }
    if (notes_text !== undefined) set.notes_text = clampStr(notes_text, MAX_TEXT);
    if (terms_text !== undefined) set.terms_text = clampStr(terms_text, MAX_TEXT);
    if (signatory_block !== undefined) set.signatory_block = clampStr(signatory_block, 800);
    if (logo_data_url !== undefined) {
      const s = logo_data_url === null || logo_data_url === '' ? null : String(logo_data_url);
      if (s && s.length > MAX_LOGO) {
        return res.status(400).json({ detail: 'Logo image is too large. Use a smaller file (max ~600KB).' });
      }
      set.logo_data_url = s;
    }

    await col.updateOne({ _id: DOC_ID }, { $set: set }, { upsert: true });
    const out = await col.findOne({ _id: DOC_ID });
    res.json(mergeWithDefaults(out));
  } catch (err) {
    next(err);
  }
}

module.exports = { getInvoiceSettings, updateInvoiceSettings, ensureDoc };
