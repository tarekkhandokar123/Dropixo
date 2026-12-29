'use strict';
/* =====================================================================
   DROPIXO — Telegram Mini App (local build, data kept in localStorage)
   When the real backend is ready, replace the functions in the DB object.
   ===================================================================== */

const CONFIG = {
  APP_NAME: 'Dropixo',
  TOKEN: 'DPX',
  BOT_USERNAME: 'DropixoBot',
  APP_SHORT_NAME: '',                 // BotFather mini app short name (optional)
  API_URL: '',                        // '' = same origin (server.js)
  NAME_MAX: 12,

  DAILY: [2, 3, 4, 3, 4, 3, 4],

  RATE: 10000,                        // 1 USDT = 10,000 coins
  FEE: 0.10,
  MIN_WITHDRAW: 1,
  DEPOSIT_ADDRESS: '0x6e27f1aba0cc4e0a39e43efa71c4c2ce9ff46106',

  TASK_VERIFY_MS: 8000,
  SIMULATE_ADS: false,                // real Adzentra SDK enabled
  AD_SECONDS: 5,

  SHARE_FALLBACK_TEXT: 'Dropixo — watch ads, complete tasks & earn USDT.',

  ADS: [
    { id: 'adzentra', name: 'Adzentra', reward: 5, limit: 20, color: '#0263ff', zoneId: 'az_drltl3i7epat' },
    { id: 'monetag',  name: 'Monetag',  reward: 5, limit: 10, color: '#7c3aed', zoneId: '' },
    { id: 'adexium',  name: 'Adexium',  reward: 5, limit: 10, color: '#0ea5e9', widgetId: '' },
    { id: 'adsgram',  name: 'Adsgram',  reward: 5, limit: 10, color: '#f97316', zoneId: 'az_c679303f6885' }
  ],

  // Tasks configured by the admin (will come from the database later)
  ADMIN_TASKS: [
    { id: 'a1', cat: 'channel', title: 'Join Dropixo Channel', link: 'https://t.me/telegram', reward: 50 },
    { id: 'a2', cat: 'bot',     title: 'Start Partner Bot',    link: 'https://t.me/BotFather', reward: 80 },
    { id: 'a3', cat: 'web',     title: 'Visit Our Website',    link: 'https://telegram.org',   reward: 30 }
  ]
};

/* ------------------------------ helpers ------------------------------ */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d });
const fmtBal = n => fmt(n, 2);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const tg = window.Telegram?.WebApp;
const inTG = !!(tg && tg.initData);
const atLeast = v => { try { return tg.isVersionAtLeast(v); } catch (e) { return false; } };

const haptic = {
  tap()  { try { tg.HapticFeedback.impactOccurred('light'); } catch (e) {} },
  tick() { try { tg.HapticFeedback.selectionChanged(); } catch (e) {} },
  ok()   { try { tg.HapticFeedback.notificationOccurred('success'); } catch (e) {} },
  err()  { try { tg.HapticFeedback.notificationOccurred('error'); } catch (e) {} }
};
function toast(msg, isErr = false) {
  const t = $('#toast'); t.textContent = msg; t.classList.toggle('err', isErr); t.classList.add('show');
  isErr ? haptic.err() : haptic.ok();
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2300);
}
function copy(text, msg = 'Copied to clipboard') {
  const done = () => toast(msg);
  const fb = () => { const i = document.createElement('textarea'); i.value = text; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); done(); };
  navigator.clipboard ? navigator.clipboard.writeText(text).then(done).catch(fb) : fb();
}
function confirmBox(msg) {
  return new Promise(r => (inTG && tg.showConfirm) ? tg.showConfirm(msg, r) : r(window.confirm(msg)));
}
function floatText(text, el) {
  const b = el.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'floaty'; f.textContent = text;
  f.style.left = (b.left + b.width / 2 - 20) + 'px'; f.style.top = (b.top - 6) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1100);
}
function openLink(url) {
  try {
    if (inTG && /^https?:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
    else if (inTG) tg.openLink(url);
    else window.open(url, '_blank');
  } catch (e) { window.open(url, '_blank'); }
}

/* ------------------------------ icons ------------------------------ */
const svg = (p, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = {
  earn:    svg('<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.500 0-2.500.8-2.500 1.900s1 1.600 2.500 1.900 2.500.8 2.500 1.900-1 1.900-2.500 1.900c-1.100 0-2-.4-2.500-1.200M12 6.500V8m0 8v1.500"/>'),
  task:    svg('<rect x="4" y="3" width="16" height="18" rx="4"/><path d="m8.500 12 2.500 2.500 4.500-5"/>'),
  refer:   svg('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500M18 8v6M15 11h6"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.200 4-6.500 8-6.500s7.200 2.300 8 6.500"/>'),
  channel: svg('<path d="m21 4-18 7 5.500 2L10 20l3-4.500 4.500 3.500z"/><path d="m8.500 13 8-6"/>'),
  bot:     svg('<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V5M9 13.500v1M15 13.500v1"/><circle cx="12" cy="4" r="1"/>'),
  web:     svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'),
  play:    svg('<path d="m8 5 11 7-11 7z"/>'),
  send:    svg('<path d="M7 17 17 7M8 7h9v9"/>', 2.600),
  receive: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 2.600),
  swap:    svg('<path d="M4 10a8 8 0 0 1 14-4l2 2M20 14a8 8 0 0 1-14 4l-2-2M20 4v4h-4M4 20v-4h4"/>', 2.400),
  copy:    svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'),
  share:   svg('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"/>'),
  plus:    svg('<path d="M12 5v14M5 12h14"/>'),
  trash:   svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  close:   svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.400)
};

/* ------------------------------ user ------------------------------ */
const tgUser = tg?.initDataUnsafe?.user || { id: 100000001, first_name: 'Alex', last_name: 'Morgan', photo_url: '' };
const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'User';

function initialsAvatar(name) {
  const ch = ([...name.trim()][0] || 'U').toUpperCase();
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c14ff5"/><stop offset="1" stop-color="#5b3bff"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/><text x="48" y="65" font-size="46" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
}
function getAvatar() {
  const k = 'dropixo_avatar_' + tgUser.id;
  if (tgUser.photo_url) { try { localStorage.setItem(k, tgUser.photo_url); } catch (e) {} return tgUser.photo_url; }
  return localStorage.getItem(k) || initialsAvatar(fullName);
}
const AVATAR = getAvatar();
const shortName = n => { const a = [...n]; return a.length > CONFIG.NAME_MAX ? a.slice(0, CONFIG.NAME_MAX).join('') + '…' : n; };

/* ------------------------------ state ------------------------------ */
const DB = {
  key: 'dropixo_v2_' + tgUser.id,
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(this.key)); } catch (e) {}
    return Object.assign({ coin: 0, usdt: 0, ticket: 0, dayIdx: 0, lastClaim: '', adDay: '', adCount: {},
      started: {}, done: {}, refs: 0, referrer: null, history: [] }, s || {});
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(S)); } catch (e) {} },
  tasks() { try { return JSON.parse(localStorage.getItem('dropixo_custom_tasks')) || []; } catch (e) { return []; } },
  saveTasks(t) { localStorage.setItem('dropixo_custom_tasks', JSON.stringify(t)); }
};
let S = DB.load();
(function boot() {
  const today = dayKey(), yest = dayKey(new Date(Date.now() - 864e5));
  if (S.lastClaim !== today && S.lastClaim !== yest) S.dayIdx = 0;
  if (S.adDay !== today) { S.adDay = today; S.adCount = {}; }
  const sp = tg?.initDataUnsafe?.start_param;
  if (sp && sp.startsWith('ref_') && !S.referrer && sp.slice(4) !== String(tgUser.id)) S.referrer = sp.slice(4);
  DB.save();
})();
function addHistory(text, amount, unit) {
  S.history.unshift({ text, amount, unit, t: Date.now() });
  S.history = S.history.slice(0, 20);
}

let shownBal = 0;
function renderHeader() {
  const av = $('#hAvatar'); av.src = AVATAR; av.onerror = () => { av.onerror = null; av.src = initialsAvatar(fullName); };
  $('#hName').textContent = shortName(fullName);
  const el = $('#hBal'), from = shownBal, to = S.coin; shownBal = to;
  if (from === to) { el.textContent = fmtBal(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / 700); el.textContent = fmtBal(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ------------------------------ Telegram native UI ------------------------------ */
let mainHandler = null;
function setPrimary(text, fn) {
  const b = $('#pBtn');
  if (inTG && tg.MainButton) {
    clearPrimary(); mainHandler = fn;
    tg.MainButton.setParams({ text, is_visible: true, is_active: true, color: '#8b3dff', text_color: '#ffffff' });
    tg.MainButton.onClick(mainHandler);
    if (b) b.style.display = 'none';
  } else if (b) { b.textContent = text; b.onclick = fn; }
}
function clearPrimary() {
  if (inTG && tg.MainButton) {
    if (mainHandler) tg.MainButton.offClick(mainHandler);
    mainHandler = null; tg.MainButton.hideProgress(); tg.MainButton.hide();
  }
}
function busy(on) {
  if (inTG && tg.MainButton) { on ? tg.MainButton.showProgress(false) : tg.MainButton.hideProgress(); }
  const b = $('#pBtn'); if (b) b.classList.toggle('busy', on);
}
const sheetOpen = () => !$('#sheet').classList.contains('hidden');
function updateBack() {
  if (!inTG || !tg.BackButton) return;
  (sheetOpen() || page !== 'earn') ? tg.BackButton.show() : tg.BackButton.hide();
}
if (inTG) {
  tg.ready(); tg.expand();
  try {
    tg.setHeaderColor('#0b0720'); tg.setBackgroundColor('#0b0720');
    if (atLeast('7.10')) tg.setBottomBarColor('#0b0720');
    tg.disableVerticalSwipes?.();
    tg.BackButton.onClick(() => { haptic.tap(); sheetOpen() ? closeSheet() : go('earn'); });
  } catch (e) {}
}

/* ------------------------------ sheet ------------------------------ */
function openSheet(title, body, primaryText, primaryFn) {
  const w = $('#sheet');
  w.innerHTML = `<div class="sheet"><div class="grab"></div>
    <div class="sh-head"><h3>${esc(title)}</h3><button class="sh-x" id="shX">${ICON.close}</button></div>
    ${body}${primaryText ? '<div style="height:16px"></div><button class="btn full" id="pBtn"></button>' : ''}</div>`;
  w.classList.remove('hidden');
  w.onclick = e => { if (e.target === w && !w.dataset.lock) closeSheet(); };
  $('#shX').onclick = () => { if (!w.dataset.lock) closeSheet(); };
  if (primaryText) setPrimary(primaryText, primaryFn); else clearPrimary();
  updateBack();
}
function closeSheet() {
  const w = $('#sheet'); w.classList.add('hidden'); w.innerHTML = ''; delete w.dataset.lock;
  clearPrimary(); updateBack();
}

/* ------------------------------ router ------------------------------ */
const NAV = [['earn', 'Earn'], ['task', 'Tasks'], ['refer', 'Refer'], ['profile', 'Profile']];
const PAGES = { earn: renderEarn, task: renderTask, refer: renderRefer, profile: renderProfile };
let page = 'earn', taskCat = 'channel', timers = [];

function go(p, silent) {
  timers.forEach(clearInterval); timers = [];
  if (p !== page && !silent) haptic.tick();
  page = p;
  $('#tabbar').innerHTML = NAV.map(([id, l]) => `<button class="tab ${id === p ? 'on' : ''}" data-p="${id}">${ICON[id]}<span>${l}</span></button>`).join('');
  $$('#tabbar .tab').forEach(b => b.onclick = () => { if (b.dataset.p !== page) go(b.dataset.p); });
  const v = $('#view'); v.innerHTML = '<div class="page"></div>';
  PAGES[p](v.firstChild);
  if (!silent) v.scrollTop = 0;
  renderHeader(); updateBack();
}
const redraw = () => { const v = $('#view'), y = v.scrollTop; go(page, true); v.scrollTop = y; };

/* =====================================================================
   EARN
   ===================================================================== */
function renderEarn(el) {
  const claimed = S.lastClaim === dayKey();
  const done = claimed ? (S.dayIdx === 0 ? 7 : S.dayIdx) : S.dayIdx;
  el.innerHTML = `
    <section class="hero">
      <span class="badge">DAILY CHECK-IN</span>
      <h1>Claim your daily reward</h1>
      <p class="sub">Check in every day to build your streak and keep the rewards coming.</p>
      <div class="days">
        ${CONFIG.DAILY.map((r, i) => `<div class="day ${i < done ? 'done' : ''} ${(!claimed && i === S.dayIdx) ? 'now' : ''}">
          Day ${i + 1}<b>${i < done ? '✓' : '+' + r}</b></div>`).join('')}
      </div>
      <div class="progress"><i style="width:${done / 7 * 100}%"></i></div>
      <button class="btn full" id="claimBtn" ${claimed ? 'disabled' : ''}>
        ${claimed ? 'Reward claimed' : `Claim +${CONFIG.DAILY[S.dayIdx]} ${CONFIG.TOKEN}`}</button>
      <div class="next" id="nextIn"></div>
    </section>
    <div class="tiles">
      <button class="tile" data-go="task"><div class="ti">${ICON.play}</div><b>Watch &amp; Earn</b><span>Ads and partner tasks</span></button>
      <button class="tile" data-go="refer"><div class="ti">${ICON.refer}</div><b>Invite Friends</b><span>Grow your rewards</span></button>
    </div>`;
  $$('[data-go]', el).forEach(b => b.onclick = () => go(b.dataset.go));

  if (claimed) {
    const tick = () => {
      const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), s = Math.max(0, Math.floor((m - n) / 1000));
      const p = x => String(x).padStart(2, '0');
      const t = $('#nextIn'); if (t) t.textContent = `Next reward in ${p(Math.floor(s / 3600))}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`;
    };
    tick(); timers.push(setInterval(tick, 1000));
  }
  $('#claimBtn').onclick = async e => {
    const btn = e.currentTarget; if (S.lastClaim === dayKey()) return;
    btn.classList.add('busy'); await sleep(650);
    const r = CONFIG.DAILY[S.dayIdx];
    S.coin += r; S.lastClaim = dayKey(); S.dayIdx = (S.dayIdx + 1) % 7;
    addHistory('Daily check-in', r, CONFIG.TOKEN); DB.save();
    floatText(`+${r} ${CONFIG.TOKEN}`, btn); haptic.ok(); renderHeader(); redraw();
  };
}

/* =====================================================================
   TASKS
   ===================================================================== */
const AdAdapters = {
  // Interstitial Ad (zoneId: az_drltl3i7epat)
  async adzentra(c) {
    if (!window.AdzentraAds || !c.zoneId) {
      toast('Adzentra SDK not loaded yet', true);
      return false;
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => { if (!settled) { settled = true; resolve(!!ok); } };
      const callFn = typeof window.AdzentraAds.showInterstitial === 'function'
        ? window.AdzentraAds.showInterstitial
        : window.AdzentraAds.show;
      callFn({
        zoneId: c.zoneId,
        zone: c.zoneId,
        format: 'Interstitial',
        onReward: function (res) {
          console.log('Interstitial completed!', res);
          done(true);
        },
        onClose: function (res) {
          done(!!(res && res.rewarded));
        }
      });
    });
  },
  // Reward Ads (zoneId: az_c679303f6885)
  async adsgram(c) {
    if (!window.AdzentraAds || !c.zoneId) {
      toast('Adzentra SDK not loaded yet', true);
      return false;
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => { if (!settled) { settled = true; resolve(!!ok); } };
      const callFn = typeof window.AdzentraAds.showReward === 'function'
        ? window.AdzentraAds.showReward
        : window.AdzentraAds.show;
      callFn({
        zoneId: c.zoneId,
        zone: c.zoneId,
        format: 'Reward Ads',
        onReward: function (res) {
          console.log('Reward Ads rewarded!', res);
          done(true);
        },
        onClose: function (res) {
          done(!!(res && res.rewarded));
        }
      });
    });
  },
  async monetag() { return null },
  async adexium() { return null }
};
function simulateAd(name) {
  return new Promise(async res => {
    openSheet(name, `<div class="ad-box"><div class="spin"></div><div class="sub">Loading ad…</div></div>`);
    $('#sheet').dataset.lock = '1';
    await sleep(900);
    let left = CONFIG.AD_SECONDS;
    $('.sheet .ad-box').innerHTML = `<div class="sub">Your reward unlocks when the ad ends</div><div class="timer" id="adT">${left}</div>`;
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
const CATS = [['channel', 'Channels & Groups'], ['bot', 'Bots & Apps'], ['web', 'Websites']];
const allTasks = () => [...CONFIG.ADMIN_TASKS.map(t => ({ ...t, admin: true })), ...DB.tasks()];

function renderTask(el) {
  const list = allTasks().filter(t => t.cat === taskCat);
  el.innerHTML = `
    <h2>Watch &amp; Earn</h2>
    <div class="nets">${CONFIG.ADS.map(n => {
      const c = S.adCount[n.id] || 0, out = c >= n.limit;
      return `<div class="net"><div class="net-top"><div class="net-ico" style="background:${n.color}">${n.name[0]}</div>
        <div><div class="net-name">${n.name}</div><div class="net-meta">+${n.reward} ${CONFIG.TOKEN} · ${c}/${n.limit} today</div></div></div>
        <button class="btn sm full" data-ad="${n.id}" ${out ? 'disabled' : ''} style="padding:10px">${out ? 'Daily limit reached' : ICON.play + ' Watch ad'}</button></div>`;
    }).join('')}</div>

    <h2>Tasks <button class="btn sm ghost" id="addTask">${ICON.plus} Add task</button></h2>
    ${list.length ? list.map(taskHTML).join('') : '<div class="card empty">No tasks available in this category right now.<br>Check back soon.</div>'}
    <div class="cats">${CATS.map(([id, l]) => `<button class="cat ${id === taskCat ? 'on' : ''}" data-c="${id}">${ICON[id]}<span>${l}</span></button>`).join('')}</div>`;

  $$('[data-ad]', el).forEach(b => b.onclick = async () => {
    const net = CONFIG.ADS.find(n => n.id === b.dataset.ad);
    if ((S.adCount[net.id] || 0) >= net.limit) return;
    b.classList.add('busy');
    const ok = await showAd(net);
    if (ok) {
      S.adCount[net.id] = (S.adCount[net.id] || 0) + 1; S.coin += net.reward;
      addHistory(`${net.name} ad reward`, net.reward, CONFIG.TOKEN); DB.save();
      toast(`+${net.reward} ${CONFIG.TOKEN} added to your balance`);
    } else toast('Watch the full ad to receive your reward', true);
    renderHeader(); redraw();
  });
  $$('[data-c]', el).forEach(b => b.onclick = () => { taskCat = b.dataset.c; haptic.tick(); redraw(); });
  $('#addTask', el).onclick = openAddTask;
  $$('[data-t]', el).forEach(b => b.onclick = () => taskAction(b.dataset.t));
  $$('[data-del]', el).forEach(b => b.onclick = () => { DB.saveTasks(DB.tasks().filter(t => t.id !== b.dataset.del)); redraw(); });
}
function taskHTML(t) {
  const st = S.started[t.id], ready = st && Date.now() - st >= CONFIG.TASK_VERIFY_MS;
  let btn;
  if (S.done[t.id]) btn = `<button class="btn sm ghost" disabled>Completed</button>`;
  else if (ready)   btn = `<button class="btn sm" data-t="${t.id}">Claim</button>`;
  else if (st)      btn = `<button class="btn sm busy" disabled>Verifying</button>`;
  else              btn = `<button class="btn sm" data-t="${t.id}">Start</button>`;
  return `<div class="task"><div class="t-ico">${ICON[t.cat]}</div>
    <div class="t-body"><div class="t-title">${esc(t.title)}</div><div class="t-rew">+${fmt(t.reward)} ${CONFIG.TOKEN}</div></div>
    ${t.admin ? '' : `<button class="x-btn" data-del="${t.id}">${ICON.trash}</button>`}${btn}</div>`;
}
function taskAction(id) {
  const t = allTasks().find(x => x.id === id); if (!t || S.done[id]) return;
  if (!S.started[id]) {
    S.started[id] = Date.now(); DB.save(); openLink(t.link); haptic.tap();
    setTimeout(() => { if (page === 'task' && !sheetOpen()) redraw(); }, CONFIG.TASK_VERIFY_MS + 150);
    redraw(); return;
  }
  S.done[id] = true; S.coin += t.reward; addHistory(t.title, t.reward, CONFIG.TOKEN); DB.save();
  toast(`Task completed · +${t.reward} ${CONFIG.TOKEN}`); renderHeader(); redraw();
}
function openAddTask() {
  openSheet('Create a task', `
    <label>Category</label>
    <select class="inp" id="nCat">${CATS.map(([i, l]) => `<option value="${i}" ${i === taskCat ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label>Title</label><input class="inp" id="nTitle" maxlength="40" placeholder="e.g. Join our community">
    <label>Link</label><input class="inp" id="nLink" placeholder="https://t.me/yourchannel">
    <label>Reward per completion (${CONFIG.TOKEN})</label><input class="inp" id="nRew" type="number" inputmode="numeric" min="1" value="50">`,
    'Create task', () => {
      const title = $('#nTitle').value.trim(), link = $('#nLink').value.trim(), reward = +$('#nRew').value;
      if (!title) return toast('Please enter a task title', true);
      if (!/^https?:\/\/\S+\.\S+/.test(link)) return toast('Please enter a valid link', true);
      if (!(reward > 0)) return toast('Please enter a valid reward amount', true);
      const arr = DB.tasks(); arr.push({ id: 'c' + Date.now(), cat: $('#nCat').value, title, link, reward });
      DB.saveTasks(arr); taskCat = $('#nCat').value; closeSheet(); redraw(); toast('Task created');
    });
}

/* =====================================================================
   REFER
   ===================================================================== */
const refLink = () => CONFIG.APP_SHORT_NAME
  ? `https://t.me/${CONFIG.BOT_USERNAME}/${CONFIG.APP_SHORT_NAME}?startapp=ref_${tgUser.id}`
  : `https://t.me/${CONFIG.BOT_USERNAME}?start=ref_${tgUser.id}`;

const MOCK_LB = [['Rakib Hasan', 128], ['Anika Rahman', 96], ['Tanvir Ahmed', 81], ['Sadia Islam', 64], ['Mehedi Hasan', 52],
  ['Nusrat Jahan', 41], ['Fahim Shahriar', 33], ['Mim Akter', 25], ['Sourav Das', 17]];
const leaderboard = () => [...MOCK_LB.map(([n, r]) => ({ n, r, me: false })), { n: fullName, r: S.refs, me: true }]
  .sort((a, b) => b.r - a.r);

function renderRefer(el) {
  const link = refLink(), lb = leaderboard(), rank = lb.findIndex(x => x.me) + 1;
  el.innerHTML = `
    <section class="hero">
      <span class="badge">REFERRAL PROGRAM</span>
      <h1>Invite friends, earn together</h1>
      <p class="sub">Share your personal invite and get rewarded when friends join Dropixo.</p>
      <div class="stats">
        <div class="stat"><b>${fmt(S.refs)}</b><span>Friends invited</span></div>
        <div class="stat"><b>${rank <= 10 ? '#' + rank : '—'}</b><span>Leaderboard rank</span></div>
      </div>
      <div class="linkbox"><span>${esc(link)}</span></div>
      <div class="row2">
        <button class="btn ghost" id="rCopy">${ICON.copy} Copy link</button>
        <button class="btn" id="rShare">${ICON.share} Share invite</button>
      </div>
    </section>

    <div class="card">
      <h2>How it works</h2>
      <div class="step"><i>1</i><div><b>Share your invite</b><span>Send your post to friends, groups or channels.</span></div></div>
      <div class="step"><i>2</i><div><b>Friends join Dropixo</b><span>They open the app through your personal link.</span></div></div>
      <div class="step"><i>3</i><div><b>Earn rewards</b><span>Rewards are added to your balance automatically.</span></div></div>
    </div>

    <div class="card"><h2>Top referrers</h2><div id="lb">${'<div class="sk"></div>'.repeat(5)}</div></div>`;

  $('#rCopy').onclick = () => { haptic.tap(); copy(link, 'Invite link copied'); };
  $('#rShare').onclick = e => sharePost(e.currentTarget);

  setTimeout(() => {
    const box = $('#lb'); if (!box || page !== 'refer') return;
    box.innerHTML = lb.slice(0, 10).map((x, i) => `<div class="lb ${x.me ? 'me' : ''}">
      <div class="rank">${i + 1}</div><img class="avatar" src="${x.me ? esc(AVATAR) : initialsAvatar(x.n)}" alt="">
      <div class="lb-name">${esc(x.n)}</div><div class="lb-ref">${fmt(x.r)} invited</div></div>`).join('');
  }, 650);
}

async function sharePost(btn) {
  btn.classList.add('busy'); haptic.tap();
  try {
    if (!inTG || !atLeast('8.0') || !tg.shareMessage) throw new Error('unsupported');
    const r = await fetch(CONFIG.API_URL + '/api/share-post', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: tg.initData })
    });
    const j = await r.json();
    if (!j.id) throw new Error(j.error || 'no id');
    tg.shareMessage(j.id, sent => { if (sent) toast('Invite sent'); });
  } catch (e) {
    const url = 'https://t.me/share/url?url=' + encodeURIComponent(refLink()) + '&text=' + encodeURIComponent(CONFIG.SHARE_FALLBACK_TEXT);
    openLink(url);
  } finally { btn.classList.remove('busy'); }
}

/* =====================================================================
   PROFILE
   ===================================================================== */
function renderProfile(el) {
  el.innerHTML = `
    <div class="p-head"><img class="avatar" id="pAv" src="${esc(AVATAR)}" alt="">
      <div class="p-name">${esc(fullName)}</div><div class="p-id">ID ${tgUser.id}</div></div>
    <div class="bals">
      <div class="bcard"><small>${CONFIG.TOKEN}</small><b>${fmtBal(S.coin)}</b></div>
      <div class="bcard"><small>USDT</small><b>${fmt(S.usdt, 4)}</b></div>
      <div class="bcard"><small>Tickets</small><b>${fmt(S.ticket)}</b></div>
    </div>
    <div class="acts">
      <button class="act" id="aDep"><i>${ICON.receive}</i>Deposit</button>
      <button class="act" id="aWd"><i>${ICON.send}</i>Withdraw</button>
      <button class="act hot" id="aCv"><i>${ICON.swap}</i>Convert</button>
    </div>
    <div class="card"><h2>Recent activity</h2>
      ${S.history.length ? S.history.slice(0, 8).map(h => `<div class="hist"><div>${esc(h.text)}<small>${new Date(h.t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div>
        <div class="${h.amount >= 0 ? 'plus' : 'minus'}">${h.amount >= 0 ? '+' : '−'}${fmt(Math.abs(h.amount), 4)} ${h.unit}</div></div>`).join('')
        : '<div class="empty">Your activity will appear here.</div>'}</div>`;
  $('#pAv').onerror = e => { e.target.onerror = null; e.target.src = initialsAvatar(fullName); };
  $('#aDep').onclick = openDeposit; $('#aWd').onclick = openWithdraw; $('#aCv').onclick = openConvert;
}

function openDeposit() {
  openSheet('Deposit USDT', `
    <div class="sub">Send USDT on the <b>BEP20 (BNB Smart Chain)</b> network to the address below.</div>
    <div class="addr">${CONFIG.DEPOSIT_ADDRESS}</div>
    <div class="note">Only send USDT via BEP20. Deposits sent on other networks cannot be recovered.</div>`,
    'Copy address', () => copy(CONFIG.DEPOSIT_ADDRESS, 'Address copied'));
}

function openWithdraw() {
  openSheet('Withdraw USDT', `
    <div class="sub">Funds are sent via <b>BEP20</b> to your Binance account using your Binance UID.</div>
    <label>Binance UID</label><input class="inp" id="wUid" inputmode="numeric" placeholder="Enter your Binance UID">
    <label>Amount (USDT)<a id="wMax">Max ${fmt(S.usdt, 4)}</a></label>
    <input class="inp" id="wAmt" type="number" inputmode="decimal" step="any" placeholder="Min. ${CONFIG.MIN_WITHDRAW} USDT">
    <div class="note">Withdrawals are reviewed and processed shortly after you submit a request.</div>`,
    'Withdraw', async () => {
      const uid = $('#wUid').value.trim(), amt = +$('#wAmt').value;
      if (!/^\d{5,15}$/.test(uid)) return toast('Enter a valid Binance UID', true);
      if (!(amt >= CONFIG.MIN_WITHDRAW)) return toast(`Minimum withdrawal is ${CONFIG.MIN_WITHDRAW} USDT`, true);
      if (amt > S.usdt) return toast('Insufficient USDT balance', true);
      if (!await confirmBox(`Withdraw ${amt} USDT to Binance UID ${uid}?`)) return;
      busy(true); await sleep(700);
      S.usdt = +(S.usdt - amt).toFixed(8); addHistory(`Withdrawal to Binance · pending`, -amt, 'USDT'); DB.save();
      busy(false); closeSheet(); toast('Withdrawal request submitted'); redraw();
    });
  $('#wMax').onclick = () => { $('#wAmt').value = S.usdt; };
}

function openConvert(dir = 'c2u') {
  const from = dir === 'c2u' ? CONFIG.TOKEN : 'USDT', to = dir === 'c2u' ? 'USDT' : CONFIG.TOKEN, bal = dir === 'c2u' ? S.coin : S.usdt;
  const calc = a => { const gross = dir === 'c2u' ? a / CONFIG.RATE : a * CONFIG.RATE; return { fee: gross * CONFIG.FEE, net: gross * (1 - CONFIG.FEE) }; };
  const dp = dir === 'c2u' ? 4 : 2;
  openSheet('Convert', `
    <div class="seg"><button data-d="c2u" class="${dir === 'c2u' ? 'on' : ''}">${CONFIG.TOKEN} → USDT</button><button data-d="u2c" class="${dir === 'u2c' ? 'on' : ''}">USDT → ${CONFIG.TOKEN}</button></div>
    <label>Amount (${from})<a id="cMax">Max ${fmt(bal, 4)}</a></label>
    <input class="inp" id="cAmt" type="number" inputmode="decimal" step="any" placeholder="0.00">
    <div class="sum" id="cSum">Rate: 1 USDT = ${fmt(CONFIG.RATE)} ${CONFIG.TOKEN}<br>Conversion fee: ${CONFIG.FEE * 100}%</div>`,
    'Convert', async () => {
      const a = +$('#cAmt').value;
      if (!(a > 0)) return toast('Enter an amount to convert', true);
      if (a > bal) return toast(`Insufficient ${from} balance`, true);
      busy(true); await sleep(600);
      const r = calc(a);
      if (dir === 'c2u') { S.coin -= a; S.usdt = +(S.usdt + r.net).toFixed(8); } else { S.usdt = +(S.usdt - a).toFixed(8); S.coin += r.net; }
      addHistory(`Converted ${from} to ${to}`, +r.net.toFixed(8), to); DB.save();
      busy(false); closeSheet(); toast(`Converted · +${fmt(r.net, dp)} ${to}`); renderHeader(); redraw();
    });
  $$('[data-d]', $('#sheet')).forEach(b => b.onclick = () => { haptic.tick(); openConvert(b.dataset.d); });
  $('#cMax').onclick = () => { $('#cAmt').value = bal; upd(); };
  $('#cAmt').oninput = upd;
  function upd() {
    const r = calc(+$('#cAmt').value || 0);
    $('#cSum').innerHTML = `Rate: 1 USDT = ${fmt(CONFIG.RATE)} ${CONFIG.TOKEN}<br>Fee (${CONFIG.FEE * 100}%): ${fmt(r.fee, dp)} ${to}<br>You receive: <b>${fmt(r.net, dp)} ${to}</b>`;
  }
}

/* ------------------------------ start ------------------------------ */
renderHeader();
go('earn', true);
setTimeout(() => { const s = $('#splash'); s.classList.add('out'); setTimeout(() => s.remove(), 500); }, 1000);

/* ---------- Adexium rewarded ad ---------- */
(function () {
  const WIDGET_ID = '0cbb16a1-47c3-4e46-b83f-fbc83719737d';
  let widget = null, pending = null, timer = null;

  function finish(ok, msg) {
    if (!pending) return;
    clearTimeout(timer);
    const resolve = pending;
    pending = null;
    resolve(ok);
    if (msg) setTimeout(() => toast(msg, true), 50);
  }

  function init() {
    if (widget) return widget;
    widget = new window.AdexiumWidget({ wid: WIDGET_ID, adFormat: 'interstitial' });
    widget.on('adReceived', ads => { clearTimeout(timer); widget.displayAd(ads); });
    widget.on('adPlaybackCompleted', () => finish(true));
    widget.on('adClosed', () => setTimeout(() => finish(false), 500));
    widget.on('noAdFound', () => finish(false, 'No ad available right now'));
    widget.on('requestAdError', () => finish(false, 'Ad failed to load'));
    return widget;
  }

  AdAdapters.adexium = async function () {
    if (!window.AdexiumWidget) {
      setTimeout(() => toast('Adexium not loaded', true), 50);
      return false;
    }
    if (pending) return false;
    return new Promise(resolve => {
      pending = resolve;
      timer = setTimeout(() => finish(false, 'Ad request timed out'), 10000);
      init().requestRewardedAd('interstitial');
    });
  };
})();
