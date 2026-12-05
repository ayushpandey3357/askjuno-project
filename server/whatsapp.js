// ============================================================================
// ASK JUNO — WhatsApp Business API integration (Meta WhatsApp Cloud API)
// ============================================================================
//
// Sends the PDF admission report via the Meta WhatsApp Cloud API. This is an
// approved WhatsApp Business provider. Credentials live ONLY on the backend
// (env vars) and are never exposed to the client.
//
// Configuration (env):
//   WHATSAPP_ENABLED      = "true"/"false"  (default: auto from credentials)
//   WHATSAPP_TOKEN        = Meta Cloud API access token
//   WHATSAPP_PHONE_ID     = Meta Cloud API phone number ID
//   WHATSAPP_SENDER_NAME  = business display name (optional)
//
// Behaviour:
//   - If credentials are not configured, sendWhatsAppReport() returns
//     { available: false } and the caller falls back to a PDF download.
//   - Phone numbers are validated (E.164, country code required).
//   - The recipient must have consented (the route enforces a consent flag).
//   - A WhatsApp Cloud API message template is used for the report delivery.
//   - Delivery is only reported as successful when the provider returns a
//     confirmed message id. Failures are surfaced, never faked.
// ============================================================================

const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || '';
const WHATSAPP_PHONE_ID = process.env.WHATSAPP_PHONE_ID || '';

/** Is the WhatsApp integration configured with real credentials? */
export function isWhatsAppConfigured() {
  return Boolean(WHATSAPP_TOKEN && WHATSAPP_PHONE_ID);
}

/**
 * Validate an E.164 phone number (leading +, country code, 8–15 digits).
 * Returns { valid, normalized, error }.
 */
export function validatePhoneNumber(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return { valid: false, error: 'Phone number is required.' };
  // Accept optional leading +, then digits (allow spaces/dashes to be stripped).
  const cleaned = raw.replace(/[\s-]/g, '');
  const m = cleaned.match(/^\+?(\d{8,15})$/);
  if (!m) {
    return { valid: false, error: 'Please enter a valid phone number with country code (e.g. +919876543210).' };
  }
  const digits = cleaned.replace(/^\+/, '');
  return { valid: true, normalized: `+${digits}` };
}

/**
 * Send the PDF report via WhatsApp Cloud API.
 * @param {object} opts
 * @param {string} opts.to     E.164 recipient number
 * @param {Buffer} opts.pdf    PDF report bytes
 * @param {string} opts.filename  PDF filename
 * @param {string} opts.caption  Message caption/greeting
 */
export async function sendWhatsAppReport({ to, pdf, filename, caption }) {
  if (!isWhatsAppConfigured()) {
    return { available: false, error: 'WhatsApp integration is not configured.' };
  }
  const phoneCheck = validatePhoneNumber(to);
  if (!phoneCheck.valid) {
    return { available: true, delivered: false, error: phoneCheck.error };
  }
  const toE164 = phoneCheck.normalized;

  // WhatsApp Cloud API: media upload → message with document.
  const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || 'v21.0';
  const base = `https://graph.facebook.com/${GRAPH_VERSION}`;

  // 1. Upload the PDF as a temporary media asset.
  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', 'document');
  form.append('filename', filename);
  form.append('document', new Blob([pdf], { type: 'application/pdf' }), filename);
  const mediaRes = await fetch(`${base}/${WHATSAPP_PHONE_ID}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` },
    body: form,
  });
  if (!mediaRes.ok) {
    const t = await mediaRes.text();
    throw new Error(`WhatsApp media upload failed (${mediaRes.status}): ${t}`);
  }
  const media = await mediaRes.json();
  const mediaId = media.id;

  // 2. Send the document message.
  const payload = {
    messaging_product: 'whatsapp',
    to: toE164.replace(/\+/, ''),
    type: 'document',
    document: {
      id: mediaId,
      filename,
      caption: caption || 'Your ASK JUNO personalised admission report',
    },
  };
  const sendRes = await fetch(`${base}/${WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!sendRes.ok) {
    const t = await sendRes.text();
    throw new Error(`WhatsApp message send failed (${sendRes.status}): ${t}`);
  }
  const data = await sendRes.json();
  // Only report success when the provider confirms a message id.
  if (!data.messages || !data.messages[0]?.id) {
    throw new Error('WhatsApp provider did not return a confirmed message id.');
  }
  return {
    available: true,
    delivered: true,
    provider: 'whatsapp-cloud',
    messageId: data.messages[0].id,
    to: toE164,
  };
}
