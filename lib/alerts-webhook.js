'use strict';

// Proactive Owner Alerts Webhook -> pushes Cookie Expiry (<24h) & AI Quota Exhaustion
// to Abdul MD's /api/external-alert endpoint (or any custom webhook).
// Env: BOT_ALERT_WEBHOOK_URL=https://your-bot.up.railway.app/api/external-alert
//      BOT_ALERT_SECRET=your_shared_secret (defaults to first API_KEYS entry if unset)

const COOLDOWN_MS = 60 * 60 * 1000; // max 1 alert per type per hour
const _sent = new Map();

function getWebhookConfig() {
  const url = String(process.env.BOT_ALERT_WEBHOOK_URL || '').trim();
  const secret = String(
    process.env.BOT_ALERT_SECRET ||
    String(process.env.API_KEYS || '').split(',')[0] ||
    ''
  ).trim();
  return { url, secret, enabled: Boolean(url && secret) };
}

async function notify(type, title, message) {
  const cfg = getWebhookConfig();
  if (!cfg.enabled) return { sent: false, reason: 'unconfigured' };
  const key = String(type || 'alert');
  const now = Date.now();
  if (now - (_sent.get(key) || 0) < COOLDOWN_MS) return { sent: false, reason: 'cooldown' };
  _sent.set(key, now);
  try {
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-alert-secret': cfg.secret,
      },
      body: JSON.stringify({ type: key, title, message, at: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    });
    return { sent: res.ok, status: res.status };
  } catch (e) {
    return { sent: false, error: e?.message || String(e) };
  }
}

module.exports = { notify, getWebhookConfig };
