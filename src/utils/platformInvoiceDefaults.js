/** Shared defaults for PDF + email invoices (keep in sync with Master admin platform settings). */
const INVOICE_DOC_ID = 'invoice';

const DEFAULT_INVOICE_SETTINGS = {
  _id: INVOICE_DOC_ID,
  legal_name: 'RUDRANSH INFOTECH PRIVATE LIMITED',
  registered_office: 'Tasgaon, Sangli, Maharashtra – 416312',
  website: 'https://www.rudranshiinfotech.com',
  support_email: 'support@rudranshiinfotech.com',
  support_phone: '',
  company_gstin: '',
  gst_enabled: false,
  gst_rate_percent: 18,
  invoice_due_days: 7,
  notes_text:
    '- This is a subscription-based service for GymPoint SaaS platform.\n- Access will be active for the billing period mentioned above.\n- Late payments may result in temporary suspension of services.',
  terms_text:
    '1. Subscription is billed in advance.\n2. No refunds once the billing cycle starts.\n3. Renewal is automatic unless cancelled before due date.\n4. All disputes are subject to Sangli jurisdiction.',
  signatory_block: '',
  logo_data_url: null,
  updated_at: null,
};

function mergePlatformInvoiceSettings(doc) {
  return { ...DEFAULT_INVOICE_SETTINGS, ...(doc || {}), _id: INVOICE_DOC_ID };
}

module.exports = {
  INVOICE_DOC_ID,
  DEFAULT_INVOICE_SETTINGS,
  mergePlatformInvoiceSettings,
};
