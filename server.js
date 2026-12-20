'use strict';
/* =====================================================================
   Dropixo local server (Node 18+, no dependencies)
   - serves the mini app files
   - POST /api/share-post : validates Telegram initData, then calls Bot API
     savePreparedInlineMessage so the app can open Telegram's native share
     sheet with a ready post (photo + title + button with the user's referral link).

   Run:
     BOT_TOKEN=123:ABC PUBLIC_URL=https://your-https-url node server.js
   Optional:
     SHARE_PHOTO_FILE_ID=<file_id of the photo, from your bot>   (instead of share.jpg)
     BOT_USERNAME=DropixoBot  APP_SHORT_NAME=app  PORT=8000
   ===================================================================== */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const BOT_TOKEN = process.env.BOT_TOKEN;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const BOT_USERNAME = process.env.BOT_USERNAME || 'DropixoBot';
const APP_SHORT_NAME = process.env.APP_SHORT_NAME || '';
const PHOTO_FILE_ID = process.env.SHARE_PHOTO_FILE_ID || '';
const PORT = process.env.PORT || 8000;

// The post users forward — edit freely
const POST = {
  title: '🚀 Dropixo — Watch Ads, Complete Tasks & Earn USDT',
  text: '💎 Daily rewards, every day\n🎯 Simple tasks with instant payouts\n💸 Withdraw USDT via BEP20\n\n👇 Join now and claim your welcome bonus!',
  button: '🎁 Join Dropixo & Claim Bonus'
};

const refLink = id => APP_SHORT_NAME
  ? `https://t.me/${BOT_USERNAME}/${APP_SHORT_NAME}?startapp=ref_${id}`
  : `https://t.me/${BOT_USERNAME}?start=ref_${id}`;

function verifyInitData(initData) {
  const p = new URLSearchParams(initData), hash = p.get('hash');
  if (!hash) return null;
  p.delete('hash');
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(check).digest('hex');
  if (calc !== hash) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400) return null;
  try { return JSON.parse(p.get('user')); } catch (e) { return null; }
}

async function createPreparedMessage(userId) {
  const photo = PHOTO_FILE_ID
    ? { photo_file_id: PHOTO_FILE_ID }
    : { photo_url: `${PUBLIC_URL}/share.jpg`, thumbnail_url: `${PUBLIC_URL}/share.jpg` };
  const result = {
    type: 'photo', id: 'invite_' + userId, ...photo,
    title: 'Dropixo invite',
    caption: `<b>${POST.title}</b>\n\n${POST.text}`, parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [[{ text: POST.button, url: refLink(userId) }]] }
  };
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/savePreparedInlineMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, result, allow_user_chats: true, allow_bot_chats: true, allow_group_chats: true, allow_channel_chats: true })
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || 'Telegram API error');
  return j.result.id;
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/share-post') {
    try {
      if (!BOT_TOKEN) return json(res, 500, { error: 'BOT_TOKEN is not set' });
      let body = ''; for await (const c of req) { body += c; if (body.length > 1e5) break; }
      const user = verifyInitData(JSON.parse(body).initData || '');
      if (!user) return json(res, 401, { error: 'Invalid session' });
      return json(res, 200, { id: await createPreparedMessage(user.id) });
    } catch (e) { console.error(e.message); return json(res, 500, { error: e.message }); }
  }
  // static files (server.js itself is never served)
  let file = decodeURIComponent(req.url.split('?')[0]); if (file === '/') file = '/index.html';
  const full = path.join(__dirname, path.normalize(file));
  if (!full.startsWith(__dirname) || path.basename(full) === 'server.js' || !MIME[path.extname(full)]) { res.writeHead(404); return res.end('Not found'); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)], 'Cache-Control': 'no-store' }); res.end(data);
  });
}).listen(PORT, () => console.log(`Dropixo running on http://localhost:${PORT}`));
