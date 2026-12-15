// POST /api/request — receives the request form and posts it to a private Discord channel.
//
// Needs one environment variable in Vercel (Project → Settings → Environment Variables):
//   DISCORD_WEBHOOK_URL   the webhook link of the Discord channel (Channel settings → Integrations → Webhooks)
// The link is a secret: anyone who has it can write into the channel. Never put it in the code.

const MAX = { name: 80, discord: 40, email: 120, package: 40, software: 20, version: 20, budget: 12, deadline: 10, description: 3000 };
const PACKAGES = ['Not sure yet', 'Fix (€5)', 'Command (€10)', 'Feature (€20)', 'System (€45)', 'Advanced (€75)', 'Network (€100)'];
const SOFTWARE = ['Paper', 'Spigot', 'Folia', 'Velocity', 'BungeeCord'];

// best effort: at most 5 requests per address in 10 minutes (per running instance)
const recent = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > 5;
}

function text(v, max) {
  return String(v == null ? '' : v).replace(/\u0000/g, '').trim().slice(0, max);
}

// Discord would render markdown and links; show what the visitor typed, as typed
function plain(v) {
  return v.replace(/([\\`*_~|>#\[\]()-])/g, '\\$1').replace(/@/g, '@\u200b');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'The request could not be read. Please try again.' });
  }

  // spam trap filled in: pretend everything worked, send nothing
  if (text(body.website, 200)) return res.status(200).json({ ok: true });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) {
    return res.status(429).json({ ok: false, error: 'Too many requests. Please wait a few minutes and try again.' });
  }

  const d = {};
  for (const k of Object.keys(MAX)) d[k] = text(body[k], MAX[k]);
  d.discord = d.discord.replace(/^@/, '');

  const problems = [];
  if (d.name.length < 2) problems.push('name');
  if (!d.discord && !d.email) problems.push('contact');
  if (d.discord && !/^[a-z0-9_.]{2,32}$/i.test(d.discord)) problems.push('discord');
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) problems.push('email');
  if (!d.version) problems.push('version');
  if (d.description.length < 20) problems.push('description');
  if (!PACKAGES.includes(d.package)) d.package = 'Not sure yet';
  if (!SOFTWARE.includes(d.software)) d.software = 'Not given';
  if (d.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(d.deadline)) d.deadline = '';
  if (problems.length) {
    return res.status(400).json({ ok: false, error: 'Some fields are missing or not valid. Please check the form.' });
  }

  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (!webhook || !/^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\//.test(webhook)) {
    console.error('DISCORD_WEBHOOK_URL is not set or not a Discord webhook link');
    return res.status(503).json({ ok: false, error: 'The form isn’t connected yet. Please contact us on Discord in the meantime.' });
  }

  const contact = [d.discord && `Discord: ${plain(d.discord)}`, d.email && `Email: ${plain(d.email)}`].filter(Boolean).join('\n');
  const payload = {
    username: 'Pailworks requests',
    allowed_mentions: { parse: [] }, // never ping @everyone or roles, whatever was typed
    embeds: [{
      title: `New request · ${d.package}`,
      color: 0xd2521f,
      description: plain(d.description).slice(0, 4000),
      fields: [
        { name: 'Name', value: plain(d.name), inline: true },
        { name: 'Contact', value: contact, inline: true },
        { name: '\u200b', value: '\u200b', inline: true },
        { name: 'Software', value: d.software, inline: true },
        { name: 'Minecraft', value: plain(d.version), inline: true },
        { name: 'Budget', value: d.budget ? `€${plain(d.budget)}` : '—', inline: true },
        { name: 'Deadline', value: d.deadline || '—', inline: true }
      ],
      timestamp: new Date().toISOString()
    }]
  };

  try {
    const r = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) {
      console.error('Discord webhook answered', r.status, await r.text().catch(() => ''));
      return res.status(502).json({ ok: false, error: 'Your request could not be delivered. Please try again in a minute.' });
    }
  } catch (err) {
    console.error('Discord webhook failed', err);
    return res.status(502).json({ ok: false, error: 'Your request could not be delivered. Please try again in a minute.' });
  }

  return res.status(200).json({ ok: true });
};
