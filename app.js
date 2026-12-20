'use strict';
/* =====================================================================
   DROPIXO — Telegram Mini App (localhost / localStorage version)
   পরে ডাটাবেজ হলে শুধু "DB" অবজেক্টের ভেতরের ফাংশনগুলো API call দিয়ে বদলাতে হবে।
   ===================================================================== */

/* ------------------------------ CONFIG ------------------------------ */
const CONFIG = {
  APP_NAME: 'Dropixo',
  TOKEN: 'DPX',                       // অ্যাপের টোকেনের নাম (পরিবর্তন করতে পারো)
  BOT_USERNAME: 'DropixoBot',
  APP_SHORT_NAME: '',                 // BotFather-এ mini app short name থাকলে বসাও, না থাকলে ?start= লিংক হবে
  NAME_MAX: 12,                       // হেডারে নামের সর্বোচ্চ অক্ষর

  DAILY: [2, 3, 4, 3, 4, 3, 4],       // ৭ দিনের ডেইলি বোনাস

  RATE: 10000,                        // 1 USDT = 10,000 coin
  FEE: 0.10,                          // convert fee 10%
  MIN_WITHDRAW: 1,                    // USDT
  DEPOSIT_ADDRESS: '0x6e27f1aba0cc4e0a39e43efa71c4c2ce9ff46106',

  TASK_WAIT_MS: 8000,                 // টাস্ক ওপেন করার কতক্ষণ পর Claim করা যাবে
  SIMULATE_ADS: true,                 // localhost-এ ফেক অ্যাড (৫ সেকেন্ড টাইমার). আসল SDK বসালে false করবে
  AD_SECONDS: 5,

  ADS: [                              // ৪টা অ্যাড নেটওয়ার্ক
    { id: 'monetag', name: 'Monetag', reward: 5, limit: 10, color: '#7c3aed', zoneId: '' },
    { id: 'adexium', name: 'Adexium', reward: 5, limit: 10, color: '#0ea5e9', widgetId: '' },
    { id: 'adsgram', name: 'Adsgram', reward: 5, limit: 10, color: '#f97316', blockId: '' },
    { id: 'tadsads', name: 'Tadsads', reward: 5, limit: 10, color: '#10b981', widgetId: '' }
  ],

  // এডমিন প্যানেল থেকে যে টাস্ক সেট হবে (এখন ডামি; পরে ডাটাবেজ থেকে আসবে)
  ADMIN_TASKS: [
    { id: 'a1', cat: 'channel', title: 'Join Dropixo Channel', link: 'https://t.me/telegram', reward: 50 },
    { id: 'a2', cat: 'bot',     title: 'Start Partner Bot',    link: 'https://t.me/BotFather', reward: 80 },
    { id: 'a3', cat: 'web',     title: 'Visit Our Website',    link: 'https://telegram.org',   reward: 30 }
  ],

  // Refer পোস্ট
  POST_IMAGE: 'https://t.me/dogscoin_channel/667',
  POST_TITLE: '🚀 Dropixo — Watch Ads, Complete Tasks & Earn USDT!',
  POST_TEXT:  '💎 Daily bonus every day\n🎯 Easy tasks, instant rewards\n💸 Withdraw USDT (BEP20)\n\n👇 Join now and start earning!',
  POST_BUTTON:'🎁 Join Dropixo & Claim Bonus'
};

/* ------------------------------ HELPERS ------------------------------ */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function copy(text, msg = 'Copied ✅') {
  const done = () => toast(msg);
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  else fallback();
  function fallback() {
    const i = document.createElement('textarea'); i.value = text; document.body.appendChild(i);
    i.select(); document.execCommand('copy'); i.remove(); done();
  }
}
function haptic(type = 'light') { try { tg?.HapticFeedback?.impactOccurred(type); } catch (e) {} }

/* ------------------------------ ICONS ------------------------------ */
const svg = (p, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
const ICON = {
  earn:    svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5c0-1 1-1.7 2.5-1.7s2.5.7 2.5 1.7-1 1.6-2.5 1.9-2.5.9-2.5 1.9 1 1.8 2.5 1.8 2.5-.8 2.5-1.8"/>'),
  task:    svg('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
  refer:   svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M18 8v6M15 11h6"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.200 2.300 8 6.500"/>'),
  channel: svg('<path d="m21 4-18 7 5.500 2L10 20l3-4.500 4.500 3.500z"/><path d="m8.500 13 8-6"/>'),
  bot:     svg('<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13.500v1M15 13.500v1"/><circle cx="12" cy="3.500" r="1"/>'),
  web:     svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  play:    svg('<path d="m8 5 11 7-11 7z"/>'),
  send:    svg('<path d="M7 17 17 7M8 7h9v9"/>', 'stroke-width="2.600"'),
  receive: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 'stroke-width="2.600"'),
  swap:    svg('<path d="M4 10a8 8 0 0 1 14-4l2 2M20 14a8 8 0 0 1-14 4l-2-2M20 4v4h-4M4 20v-4h4"/>', 'stroke-width="2.400"'),
  copy:    svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  share:   svg('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>'),
  plus:    svg('<path d="M12 5v14M5 12h14"/>'),
  trash:   svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>')
};

/* ------------------------------ USER ------------------------------ */
const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  try { tg.setHeaderColor('#120b2e'); tg.setBackgroundColor('#120b2e'); tg.disableVerticalSwipes?.(); } catch (e) {}
}
// Telegram-এর বাইরে (localhost ব্রাউজারে) টেস্ট ইউজার
const tgUser = tg?.initDataUnsafe?.user || { id: 100000001, first_name: 'Test', last_name: 'User Dropixo Demo', photo_url: '' };
const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'User';

function initialsAvatar(name) {
  const ch = ([...name.trim()][0] || 'U').toUpperCase();
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c84ff0"/><stop offset="1" stop-color="#4b3bff"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/><text x="48" y="64" font-size="46" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
}
// প্রোফাইল পিকচার: সরাসরি Telegram থেকে; একবার নিয়ে ক্যাশ করা হয় (প্রতিবার DB থেকে নয়)
function getAvatar() {
  const k = 'dropixo_avatar_' + tgUser.id;
  if (tgUser.photo_url) { try { localStorage.setItem(k, tgUser.photo_url); } catch (e) {} return tgUser.photo_url; }
  return localStorage.getItem(k) || initialsAvatar(fullName);
}
const AVATAR = getAvatar();
const shortName = n => { const a = [...n]; return a.length > CONFIG.NAME_MAX ? a.slice(0, CONFIG.NAME_MAX).join('') + '…' : n; };

/* ------------------------------ STATE / "DB" ------------------------------ */
const DB = {
  key: 'dropixo_v1_' + tgUser.id,
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(this.key)); } catch (e) {}
    return Object.assign({
      coin: 0, usdt: 0, ticket: 0,
      dayIdx: 0, lastClaim: '',
      adDay: '', adCount: {},
      started: {}, done: {},
      refs: 0, referrer: null, history: []
    }, s || {});
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(S)); } catch (e) {} },
  loadTasks() { try { return JSON.parse(localStorage.getItem('dropixo_custom_tasks')) || []; } catch (e) { return []; } },
  saveTasks(t) { localStorage.setItem('dropixo_custom_tasks', JSON.stringify(t)); }
};
let S = DB.load();

(function boot() {
  const today = dayKey(), yest = dayKey(new Date(Date.now() - 864e5));
  if (S.lastClaim !== today && S.lastClaim !== yest) S.dayIdx = 0;   // একদিন মিস করলে আবার ১ম দিন
  if (S.adDay !== today) { S.adDay = today; S.adCount = {}; }
  const sp = tg?.initDataUnsafe?.start_param;                        // রেফারার ধরা
  if (sp && sp.startsWith('ref_') && !S.referrer && sp.slice(4) !== String(tgUser.id)) S.referrer = sp.slice(4);
  DB.save();
})();

function addHistory(type, text, amount, unit) {
  S.history.unshift({ type, text, amount, unit, t: Date.now() });
  S.history = S.history.slice(0, 20);
}
function renderHeader() {
  $('#hAvatar').src = AVATAR;
  $('#hName').textContent = shortName(fullName);
  $('#hBal').textContent = fmt(S.coin, 2).replace(/\.00$/, '');
}

/* ------------------------------ SHEET ------------------------------ */
function openSheet(html) {
  const w = $('#sheet');
  w.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  w.classList.remove('hidden');
  w.onclick = e => { if (e.target === w && !w.dataset.lock) closeSheet(); };
}
function closeSheet() { const w = $('#sheet'); w.classList.add('hidden'); w.innerHTML = ''; delete w.dataset.lock; }

/* ------------------------------ ROUTER ------------------------------ */
const PAGES = { earn: renderEarn, task: renderTask, refer: renderRefer, profile: renderProfile };
const NAV = [['earn', 'Earn'], ['task', 'Task'], ['refer', 'Refer'], ['profile', 'Profile']];
let page = 'earn', taskCat = 'channel';

function go(p) {
  page = p;
  $('#tabbar').innerHTML = NAV.map(([id, label]) =>
    `<button class="tab ${id === p ? 'on' : ''}" data-p="${id}">${ICON[id]}<span>${label}</span></button>`).join('');
  $$('#tabbar .tab').forEach(b => b.onclick = () => { haptic(); go(b.dataset.p); });
  const v = $('#view'); v.innerHTML = '<div class="page"></div>';
  PAGES[p](v.firstChild); v.scrollTop = 0;
  renderHeader();
}

/* =====================================================================
   EARN — Daily bonus
   ===================================================================== */
function renderEarn(el) {
  const today = dayKey();
  const claimed = S.lastClaim === today;
  const doneCount = claimed ? (S.dayIdx === 0 ? 7 : S.dayIdx) : S.dayIdx;
  el.innerHTML = `
    <div class="card">
      <h2>🎁 Daily Bonus</h2>
      <div class="sub">প্রতিদিন ক্লেইম করো। একদিন মিস করলে আবার ১ম দিন থেকে শুরু হবে।</div>
      <div class="days">
        ${CONFIG.DAILY.map((r, i) => `
          <div class="day ${i < doneCount ? 'done' : ''} ${(!claimed && i === S.dayIdx) ? 'now' : ''}">
            D${i + 1}<b>${i < doneCount ? '✓' : '+' + r}</b>
          </div>`).join('')}
      </div>
      <button class="btn full" id="claimBtn" ${claimed ? 'disabled' : ''}>
        ${claimed ? 'আজকের বোনাস নেওয়া হয়েছে ✅' : `Claim +${CONFIG.DAILY[S.dayIdx]} ${CONFIG.TOKEN}`}
      </button>
    </div>`;
  $('#claimBtn').onclick = () => {
    if (S.lastClaim === dayKey()) return;
    const r = CONFIG.DAILY[S.dayIdx];
    S.coin += r; S.lastClaim = dayKey(); S.dayIdx = (S.dayIdx + 1) % 7;
    addHistory('bonus', 'Daily bonus', r, CONFIG.TOKEN);
    DB.save(); haptic('medium'); toast(`+${r} ${CONFIG.TOKEN} 🎉`); go('earn');
  };
}

/* =====================================================================
   TASK — Ads networks + categories
   ===================================================================== */
const AdAdapters = {
  // আসল SDK বসানোর জায়গা। প্রতিটা ফাংশন true (দেখা শেষ) / false (বাতিল) রিটার্ন করবে।
  async adsgram(cfg) {
    const c = window.Adsgram?.init({ blockId: cfg.blockId });
    try { const r = await c.show(); return !!r.done; } catch (e) { return false; }
  },
  async monetag(cfg)  { /* TODO: window['show_' + cfg.zoneId]().then(() => true) */ return null; },
  async adexium(cfg)  { /* TODO: Adexium widget rewarded show */ return null; },
  async tadsads(cfg)  { /* TODO: Tads rewarded show */ return null; }
};

function simulateAd(name) {
  return new Promise(res => {
    let left = CONFIG.AD_SECONDS;
    openSheet(`<h3>📺 ${esc(name)} Ad</h3><div class="sub">টেস্ট মোড — আসল অ্যাডের বদলে টাইমার।</div>
      <div class="timer" id="adT">${left}</div>`);
    $('#sheet').dataset.lock = '1';
    const iv = setInterval(() => {
      left--; const t = $('#adT'); if (t) t.textContent = left;
      if (left <= 0) { clearInterval(iv); closeSheet(); res(true); }
    }, 1000);
  });
}
async function showAd(net) {
  if (!CONFIG.SIMULATE_ADS) {
    const r = await AdAdapters[net.id]?.(net);
    if (r !== null && r !== undefined) return r;
  }
  return simulateAd(net.name);
}

function allTasks() {
  return [...CONFIG.ADMIN_TASKS.map(t => ({ ...t, admin: true })), ...DB.loadTasks()];
}
const CATS = [['channel', 'Channel / Group'], ['bot', 'Bot / Mini App'], ['web', 'Web Visit']];

function renderTask(el) {
  const list = allTasks().filter(t => t.cat === taskCat);
  el.innerHTML = `
    <h2>📺 Watch & Earn</h2>
    <div class="nets">
      ${CONFIG.ADS.map(n => {
        const c = S.adCount[n.id] || 0, out = c >= n.limit;
        return `<div class="net">
          <div class="net-top">
            <div class="net-ico" style="background:${n.color}">${n.name[0]}</div>
            <div><div class="net-name">${n.name}</div><div class="net-meta">+${n.reward} ${CONFIG.TOKEN} · ${c}/${n.limit}</div></div>
          </div>
          <button class="btn sm full" data-ad="${n.id}" ${out ? 'disabled' : ''}>${ICON.play.replace('<svg', '<svg width="14" height="14"')} ${out ? 'Limit' : 'Watch'}</button>
        </div>`;
      }).join('')}
    </div>

    <h2>Tasks <button class="btn sm ghost" id="addTask">${ICON.plus.replace('<svg', '<svg width="14" height="14"')} Ad Task</button></h2>
    <div id="taskList">
      ${list.length ? list.map(taskHTML).join('') : '<div class="empty">এই ক্যাটাগরিতে এখন কোনো টাস্ক নেই</div>'}
    </div>

    <div class="cats" style="margin-top:6px">
      ${CATS.map(([id, label]) => `<button class="cat ${id === taskCat ? 'on' : ''}" data-c="${id}">${ICON[id]}<span>${label}</span></button>`).join('')}
    </div>`;

  $$('[data-ad]', el).forEach(b => b.onclick = async () => {
    const net = CONFIG.ADS.find(n => n.id === b.dataset.ad);
    if ((S.adCount[net.id] || 0) >= net.limit) return;
    b.disabled = true;
    const ok = await showAd(net);
    if (ok) {
      S.adCount[net.id] = (S.adCount[net.id] || 0) + 1; S.coin += net.reward;
      addHistory('ad', net.name + ' ad', net.reward, CONFIG.TOKEN);
      DB.save(); haptic('medium'); toast(`+${net.reward} ${CONFIG.TOKEN} 🎉`);
    } else toast('অ্যাড সম্পূর্ণ দেখা হয়নি');
    go('task');
  });
  $$('[data-c]', el).forEach(b => b.onclick = () => { taskCat = b.dataset.c; go('task'); });
  $('#addTask', el).onclick = openAddTask;
  $$('[data-t]', el).forEach(b => b.onclick = () => taskAction(b.dataset.t));
  $$('[data-del]', el).forEach(b => b.onclick = () => {
    DB.saveTasks(DB.loadTasks().filter(t => t.id !== b.dataset.del)); go('task');
  });
}

function taskHTML(t) {
  const done = S.done[t.id], st = S.started[t.id];
  const ready = st && Date.now() - st >= CONFIG.TASK_WAIT_MS;
  let btn;
  if (done) btn = `<button class="btn sm ghost" disabled>Done ✓</button>`;
  else if (ready) btn = `<button class="btn sm" data-t="${t.id}">Claim</button>`;
  else if (st) btn = `<button class="btn sm ghost" data-t="${t.id}">Checking…</button>`;
  else btn = `<button class="btn sm" data-t="${t.id}">Start</button>`;
  return `<div class="task">
    <div class="t-ico">${ICON[t.cat]}</div>
    <div class="t-body"><div class="t-title">${esc(t.title)}</div><div class="t-rew">+${fmt(t.reward)} ${CONFIG.TOKEN}</div></div>
    ${t.admin ? '' : `<button class="t-ico" data-del="${t.id}" style="width:34px;height:34px;color:var(--err)">${ICON.trash}</button>`}
    ${btn}
  </div>`;
}

function openLink(url) {
  try {
    if (tg && /^https?:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
    else if (tg) tg.openLink(url);
    else window.open(url, '_blank');
  } catch (e) { window.open(url, '_blank'); }
}
function taskAction(id) {
  const t = allTasks().find(x => x.id === id); if (!t || S.done[id]) return;
  const st = S.started[id];
  if (!st) {
    S.started[id] = Date.now(); DB.save(); openLink(t.link);
    setTimeout(() => { if (page === 'task') go('task'); }, CONFIG.TASK_WAIT_MS + 100);
    go('task'); return;
  }
  if (Date.now() - st < CONFIG.TASK_WAIT_MS) return toast('আরেকটু অপেক্ষা করো ⏳');
  // TODO (backend): এখানে সার্ভারে join/visit ভেরিফাই করবে (getChatMember ইত্যাদি)
  S.done[id] = true; S.coin += t.reward;
  addHistory('task', t.title, t.reward, CONFIG.TOKEN);
  DB.save(); haptic('medium'); toast(`+${t.reward} ${CONFIG.TOKEN} 🎉`); go('task');
}
function openAddTask() {
  openSheet(`<h3>➕ Add Task</h3>
    <label>Category</label>
    <select class="inp" id="nCat">${CATS.map(([i, l]) => `<option value="${i}" ${i === taskCat ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label>Title</label><input class="inp" id="nTitle" maxlength="40" placeholder="Task title">
    <label>Link</label><input class="inp" id="nLink" placeholder="https://t.me/...">
    <label>Reward (${CONFIG.TOKEN})</label><input class="inp" id="nRew" type="number" min="1" value="50">
    <div style="height:14px"></div><button class="btn full" id="nSave">Save Task</button>`);
  $('#nSave').onclick = () => {
    const title = $('#nTitle').value.trim(), link = $('#nLink').value.trim(), reward = +$('#nRew').value;
    if (!title || !/^https?:\/\//.test(link) || !(reward > 0)) return toast('সব তথ্য ঠিকভাবে দাও');
    const arr = DB.loadTasks(); arr.push({ id: 'c' + Date.now(), cat: $('#nCat').value, title, link, reward });
    DB.saveTasks(arr); taskCat = $('#nCat').value; closeSheet(); go('task'); toast('Task added ✅');
  };
}

/* =====================================================================
   REFER — link, forwardable post, top-10 leaderboard
   ===================================================================== */
function refLink() {
  return CONFIG.APP_SHORT_NAME
    ? `https://t.me/${CONFIG.BOT_USERNAME}/${CONFIG.APP_SHORT_NAME}?startapp=ref_${tgUser.id}`
    : `https://t.me/${CONFIG.BOT_USERNAME}?start=ref_${tgUser.id}`;
}
// Telegram Bot API-র sendPhoto এর পেলোড (পরে ব্যাকএন্ডে এটাই পাঠাবে)
function buildPost() {
  return {
    photo: CONFIG.POST_IMAGE,
    caption: `<b>${CONFIG.POST_TITLE}</b>\n\n${CONFIG.POST_TEXT}`,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [[{ text: CONFIG.POST_BUTTON, url: refLink() }]] }
  };
}
const MOCK_LB = [
  ['Rakib Hasan', 128], ['Anika Rahman', 96], ['Tanvir Ahmed', 81], ['Sadia Islam', 64], ['Mehedi Hasan Rony', 52],
  ['Nusrat Jahan', 41], ['Fahim Shahriar', 33], ['Mim Akter', 25], ['Sourav Das', 17]
];
function renderRefer(el) {
  const link = refLink(), post = buildPost();
  const rows = [...MOCK_LB.map(([n, r]) => ({ n, r, me: false })), { n: fullName, r: S.refs, me: true }]
    .sort((a, b) => b.r - a.r).slice(0, 10);
  el.innerHTML = `
    <div class="card">
      <h2>👥 Invite Friends</h2>
      <div class="sub">তোমার লিংকে জয়েন করলে প্রতিটি রেফারে বোনাস পাবে।</div>
      <div class="linkbox"><span id="rl">${esc(link)}</span></div>
      <div class="row2">
        <button class="btn" id="rCopy">${ICON.copy.replace('<svg', '<svg width="16" height="16"')} Copy</button>
        <button class="btn ghost" id="rShare">${ICON.share.replace('<svg', '<svg width="16" height="16"')} Share</button>
      </div>
    </div>

    <div class="card">
      <h2>📣 Ready Post</h2>
      <div class="sub">নিচের পোস্টে ছবি, টাইটেল ও বাটন — সবকিছুতে তোমার রেফার লিংক।</div>
      <div class="post">
        <div class="post-img">🎁<img src="${esc(post.photo)}" alt="" onerror="this.remove()"></div>
        <div class="post-cap">${post.caption.replace(/\n/g, '<br>')}</div>
        <div class="post-btn">${esc(post.reply_markup.inline_keyboard[0][0].text)}</div>
      </div>
      <button class="btn full" id="pShare">${ICON.share.replace('<svg', '<svg width="16" height="16"')} Share Post</button>
    </div>

    <div class="card">
      <h2>🏆 Top 10 Referrers</h2>
      ${rows.map((x, i) => `<div class="lb ${x.me ? 'me' : ''}">
        <div class="rank">${i + 1}</div>
        <img class="avatar" src="${x.me ? esc(AVATAR) : initialsAvatar(x.n)}" alt="">
        <div class="lb-name">${esc(x.n)}</div>
        <div class="lb-ref">${fmt(x.r)} refs</div></div>`).join('')}
    </div>`;

  const shareUrl = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(CONFIG.POST_TITLE);
  $('#rCopy').onclick = () => copy(link, 'Link copied ✅');
  $('#rShare').onclick = () => openLink(shareUrl);
  // লোকাল মোডে share-link ব্যবহার হচ্ছে। ব্যাকএন্ডে savePreparedInlineMessage + tg.shareMessage(id) দিয়ে
  // ছবি+বাটনসহ সম্পূর্ণ পোস্ট ফরওয়ার্ড করা যাবে (buildPost() এর পেলোড ব্যবহার হবে)।
  $('#pShare').onclick = () => { console.log('POST PAYLOAD', buildPost()); openLink(shareUrl); };
}

/* =====================================================================
   PROFILE — balances, deposit / withdraw / convert
   ===================================================================== */
function renderProfile(el) {
  el.innerHTML = `
    <div class="p-head">
      <img class="avatar" src="${esc(AVATAR)}" alt="">
      <div class="p-name">${esc(fullName)}</div>
      <div class="p-id">ID: ${tgUser.id}</div>
    </div>
    <div class="bals">
      <div class="bcard"><small>${CONFIG.TOKEN}</small><b>${fmt(S.coin, 2)}</b></div>
      <div class="bcard"><small>USDT</small><b>${fmt(S.usdt, 4)}</b></div>
      <div class="bcard"><small>Ticket</small><b>${fmt(S.ticket)}</b></div>
    </div>
    <div class="acts">
      <button class="act" id="aDep"><i>${ICON.receive}</i>Deposit</button>
      <button class="act" id="aWd"><i>${ICON.send}</i>Withdraw</button>
      <button class="act hot" id="aCv"><i>${ICON.swap}</i>Convert</button>
    </div>
    <div class="card">
      <h2>History</h2>
      ${S.history.length ? S.history.slice(0, 8).map(h => `<div class="hist">
        <div>${esc(h.text)}<small>${new Date(h.t).toLocaleString()}</small></div>
        <div class="${h.amount >= 0 ? 'plus' : 'minus'}">${h.amount >= 0 ? '+' : ''}${fmt(h.amount, 4)} ${h.unit}</div></div>`).join('')
        : '<div class="empty">কোনো হিস্ট্রি নেই</div>'}
    </div>`;
  $('#aDep').onclick = openDeposit;
  $('#aWd').onclick = openWithdraw;
  $('#aCv').onclick = openConvert;
}

function openDeposit() {
  openSheet(`<h3>⬇️ Deposit USDT</h3>
    <div class="sub">Network: <b>BEP20 (BSC)</b></div>
    <div class="linkbox"><span>${CONFIG.DEPOSIT_ADDRESS}</span></div>
    <button class="btn full" id="dCopy">${ICON.copy.replace('<svg', '<svg width="16" height="16"')} Copy Address</button>
    <div class="note">⚠️ শুধু BEP20 নেটওয়ার্কে USDT পাঠাও। অন্য নেটওয়ার্কে পাঠালে ফান্ড হারাবে। অটো ডিপোজিট ডিটেক্ট ব্যাকএন্ড হলে চালু হবে।</div>`);
  $('#dCopy').onclick = () => copy(CONFIG.DEPOSIT_ADDRESS, 'Address copied ✅');
}

function openWithdraw() {
  openSheet(`<h3>⬆️ Withdraw USDT</h3>
    <div class="sub">Network: <b>BEP20</b> · Binance UID-তে পাঠানো হবে</div>
    <label>Binance UID</label><input class="inp" id="wUid" inputmode="numeric" placeholder="e.g. 123456789">
    <label>Amount (USDT) — Balance: ${fmt(S.usdt, 4)}</label>
    <input class="inp" id="wAmt" type="number" step="any" min="${CONFIG.MIN_WITHDRAW}" placeholder="Min ${CONFIG.MIN_WITHDRAW}">
    <div style="height:14px"></div><button class="btn full" id="wGo">Submit Withdraw</button>
    <div class="note">Minimum: ${CONFIG.MIN_WITHDRAW} USDT. রিকোয়েস্ট Pending থাকবে; ব্যাকএন্ড/এডমিন অনুমোদন করবে।</div>`);
  $('#wGo').onclick = () => {
    const uid = $('#wUid').value.trim(), amt = +$('#wAmt').value;
    if (!/^\d{5,15}$/.test(uid)) return toast('সঠিক Binance UID দাও');
    if (!(amt >= CONFIG.MIN_WITHDRAW)) return toast(`Minimum ${CONFIG.MIN_WITHDRAW} USDT`);
    if (amt > S.usdt) return toast('ব্যালেন্স যথেষ্ট নেই');
    S.usdt = +(S.usdt - amt).toFixed(8);
    addHistory('withdraw', `Withdraw → UID ${uid} (Pending)`, -amt, 'USDT');
    DB.save(); closeSheet(); toast('Withdraw request submitted ✅'); go('profile');
  };
}

function openConvert() {
  let dir = 'c2u';   // c2u: coin → USDT, u2c: USDT → coin
  const draw = () => {
    const from = dir === 'c2u' ? CONFIG.TOKEN : 'USDT', to = dir === 'c2u' ? 'USDT' : CONFIG.TOKEN;
    const bal = dir === 'c2u' ? S.coin : S.usdt;
    openSheet(`<h3>🔄 Convert</h3>
      <div class="seg">
        <button data-d="c2u" class="${dir === 'c2u' ? 'on' : ''}">${CONFIG.TOKEN} → USDT</button>
        <button data-d="u2c" class="${dir === 'u2c' ? 'on' : ''}">USDT → ${CONFIG.TOKEN}</button>
      </div>
      <label>Amount (${from}) — Balance: ${fmt(bal, 4)} <a id="cMax" style="color:var(--p);float:right;cursor:pointer">MAX</a></label>
      <input class="inp" id="cAmt" type="number" step="any" min="0" placeholder="0">
      <div class="sum" id="cSum">Rate: 1 USDT = ${fmt(CONFIG.RATE)} ${CONFIG.TOKEN} · Fee ${CONFIG.FEE * 100}%</div>
      <div style="height:14px"></div><button class="btn full" id="cGo">Convert</button>`);
    $$('[data-d]', $('#sheet')).forEach(b => b.onclick = () => { dir = b.dataset.d; draw(); });
    $('#cMax').onclick = () => { $('#cAmt').value = bal; upd(); };
    $('#cAmt').oninput = upd;
    $('#cGo').onclick = go_;
    function calc(a) {
      const gross = dir === 'c2u' ? a / CONFIG.RATE : a * CONFIG.RATE;
      return { gross, fee: gross * CONFIG.FEE, net: gross * (1 - CONFIG.FEE) };
    }
    function upd() {
      const a = +$('#cAmt').value || 0, r = calc(a), d = dir === 'c2u' ? 4 : 2;
      $('#cSum').innerHTML = `Fee (${CONFIG.FEE * 100}%): ${fmt(r.fee, d)} ${to}<br>You get: <b>${fmt(r.net, d)} ${to}</b>`;
    }
    function go_() {
      const a = +$('#cAmt').value;
      if (!(a > 0)) return toast('Amount দাও');
      if (a > bal) return toast('ব্যালেন্স যথেষ্ট নেই');
      const r = calc(a);
      if (dir === 'c2u') { S.coin -= a; S.usdt = +(S.usdt + r.net).toFixed(8); }
      else               { S.usdt = +(S.usdt - a).toFixed(8); S.coin += r.net; }
      addHistory('convert', `Convert ${from} → ${to}`, +r.net.toFixed(8), to);
      DB.save(); closeSheet(); haptic('medium'); toast('Converted ✅'); go('profile');
    }
  };
  draw();
}

/* ------------------------------ START ------------------------------ */
go('earn');
