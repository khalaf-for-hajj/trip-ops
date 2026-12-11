'use strict';
// =====================================================================
//  غرفة عمليات الرحلة — حملة الخلف للحج والعمرة (النسخة الثانية)
// =====================================================================

// ---------------- الثوابت ----------------
const ROLES = { supervisor: 'مشرف', admin: 'إداري باص', meals: 'فريق الوجبات', viewer: 'متابع' };
const AUD = {
  admins:  { t: 'للإداري فقط — ليس للنشر', c: 'b-admins', i: '🚫', groups: [] },
  men:     { t: 'للنشر: قروب الرجال', c: 'b-men', i: '👳', groups: ['men'] },
  women:   { t: 'للنشر: قروب النساء', c: 'b-women', i: '🧕', groups: ['women'] },
  both:    { t: 'للنشر: الرجال والنساء', c: 'b-both', i: '👥', groups: ['men', 'women'] },
  general: { t: 'للنشر: القروب العام', c: 'b-general', i: '📢', groups: ['general'] }
};
const GROUPS = { men: 'قروب الرجال', women: 'قروب النساء', general: 'القروب العام' };
const KINDS = { task: 'مهمة', publish: 'للنشر', info: 'للاطلاع' };
const EVENTS = [
  { k: 'move', t: 'تحركنا', i: '🚌' },
  { k: 'rest', t: 'توقف / استراحة', i: '☕' },
  { k: 'prayer', t: 'توقف للصلاة', i: '🕌' },
  { k: 'miqat_in', t: 'وصلنا الميقات', i: '🕋' },
  { k: 'miqat_out', t: 'خرجنا من الميقات', i: '➡️' },
  { k: 'makkah', t: 'دخلنا مكة', i: '🌙' },
  { k: 'haram', t: 'وصلنا الحرم', i: '🕋' },
  { k: 'hotel', t: 'وصلنا الفندق', i: '🏨' },
  { k: 'all_done', t: 'انتهى الجميع من الأعمال', i: '✅' },
  { k: 'return_move', t: 'انطلقنا للعودة', i: '🔙' },
  { k: 'return_home', t: 'وصلنا الأحساء', i: '🏠' },
  { k: 'delay', t: 'عطل / تأخير', i: '⚠️' }
];
const EV_LABEL = Object.fromEntries(EVENTS.map(e => [e.k, e.i + ' ' + e.t]));
Object.assign(EV_LABEL, { meal_60: '🍽️ باقي ساعة على المطعم', meal_10: '🍽️ باقي 10 دقائق على المطعم', meal_arrived: '🍽️ وصلنا المطعم' });
const ETA = { '60': 'باقي ساعة', '10': 'باقي 10 دقائق', arrived: 'وصل' };
const COUNT_PRESETS = ['رجال', 'نساء', 'كادر رجال', 'كادر نساء', 'سواقين', 'وجبات', 'بدون واتساب'];
const STAT_MAP = { 'رجال': 'men', 'نساء': 'women', 'كادر رجال': 'staff_m', 'كادر نساء': 'staff_w', 'سواقين': 'drivers' };
const REPORT_ITEMS = ['وشاح', 'هدية', 'وجبات', 'ماء / ثلج', 'أجهزة تواصل', 'ضيافة', 'عطل بالباص', 'أخرى'];
const STAFF_ROLES = ['سير الرحلة', 'الإداري', 'المرشد / الشيخ', 'الكادر الرجالي', 'الكادر النسائي', 'المرشدة', 'مشرفة / ممرضة'];
const SERVICES = ['التفويج', 'المطبخ', 'بوفيه 24', 'الصوتيات', 'إدارة الكوادر', 'الإدارة', 'الإعلامية', 'الضيوف', 'المسائل الفقهية', 'المشتريات', 'التنسيق مع النساء'];
const QTY_MODES = { fixed: 'عدد ثابت', pilgrims: 'بعدد المعتمرين', women: 'بعدد المعتمرات', men: 'بعدد الرجال المعتمرين', all: 'بعدد الجميع (مع الكادر والسواقين)', people: 'بعدد المعتمرين والكادر', women_all: 'بعدد النساء مع الكادر النسائي', men_all: 'بعدد الرجال مع الكادر الرجالي', staff: 'بعدد الكادر', none: 'بدون عدد' };
const PREP_ST = { doing: ['تحت التجهيز', 'b-amb'], done: ['تم الانتهاء', 'b-ok'], cancel: ['ملغية', 'b-gray'] };
const ERR = { not_found: 'الرقم غير مسجّل. تواصل مع المشرف لإضافتك.', bad_phone: 'اكتب رقم الجوال كاملًا', bad_pin: 'الرمز السري غير صحيح',
  forbidden: 'لا تملك صلاحية لهذا الإجراء', no_trip: 'اختر الرحلة أولًا', unknown_action: 'إجراء غير معروف', too_big: 'الملف كبير جدًا (الحد 8 ميجابايت)' };

// ---------------- الحالة ----------------
let TOKEN = localStorage.getItem('kops_token') || '';
let TRIP_ID = +localStorage.getItem('kops_trip') || 0;
let S = null, TAB = '', SUB = 'staff', lastHash = '', pendingRender = false, pollTimer = null, TRIPS = [], GLOBAL_SUP = false;
let postFilter = 'all', roadBus = 0, progDay = '', progAud = 'men', CMP = null;
const imgCache = {}, fileCache = {}, openPhases = new Set();

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
const fmtT = d => d ? new Intl.DateTimeFormat('ar', { hour: 'numeric', minute: '2-digit', numberingSystem: 'latn' }).format(new Date(d)) : '';
const fmtDT = d => d ? new Intl.DateTimeFormat('ar', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', numberingSystem: 'latn' }).format(new Date(d)) : '';
function ago(d) {
  if (!d) return '';
  const m = Math.round((Date.now() - new Date(d)) / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `قبل ${m} د`;
  const h = Math.floor(m / 60);
  if (h < 24) return `قبل ${h} س${m % 60 ? ' و' + (m % 60) + ' د' : ''}`;
  return fmtDT(d);
}
// تنسيق الجوال: 5xxxxxxxx ← 05xxxxxxxx
const ph = p => { const d = String(p || '').replace(/\D/g, '').replace(/^(00966|966)/, ''); return /^5\d{8}$/.test(d) ? '0' + d : d; };
const wa = p => { const d = ph(p).replace(/^0/, ''); return d ? 'https://wa.me/966' + d : ''; };
const callBtns = p => p ? `<a class="btn s" href="tel:${esc(ph(p))}">📞</a><a class="btn s" href="${esc(wa(p))}" target="_blank" rel="noopener">واتساب</a>` : '';
const extraPhones = p => (p && Array.isArray(p.phones) ? p.phones : []).filter(x => x && x.phone);
const phLine = (ic, label, phone) => `<div class="phl"><span class="muted lb">${ic} ${esc(label)}</span><span dir="ltr" class="num">${esc(ph(phone))}</span><span class="sp"></span>${callBtns(phone)}</div>`;
const extraLines = (p, btns = true) => extraPhones(p).map(x => `<div class="xph"><span class="muted">📱 ${esc(x.label || 'رقم آخر')}:</span> <span dir="ltr">${esc(ph(x.phone))}</span>${btns ? `<a class="btn s" href="tel:${esc(ph(x.phone))}">📞</a><a class="btn s" href="${esc(wa(x.phone))}" target="_blank" rel="noopener">💬</a>` : ''}</div>`).join('');
const personOf = x => S.people?.find(p => p.id === x.person_id) || S.people?.find(p => p.name === x.name);
const staffPhone = x => personOf(x)?.phone || x.phone;
const PEOPLE_CATS = ['إداري باص', 'مرشد / شيخ', 'كادر رجالي', 'كادر نسائي', 'مرشدة', 'مشرفة / ممرضة', 'الإدارة والخدمات'];
let teamQ = '', teamCat = '';
const isNew = d => d && (Date.now() - new Date(d)) < 24 * 3600 * 1000;
// «جديد» في توزيع الطاقم: فقط ما تغيّر بعد الإدخال الأول بأكثر من 15 دقيقة
const staffNew = x => { if (!isNew(x.updated_at)) return false; const first = Math.min(...S.staff.map(s => +new Date(s.updated_at))); return +new Date(x.updated_at) - first > 15 * 60000; };
const toLocalInput = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const fromLocalInput = v => v ? new Date(v).toISOString() : null;
const role = () => S?.me?.role;
const isSup = () => role() === 'supervisor';
const myBus = () => role() === 'meals' ? 0 : S?.me?.bus_no;
const buses = () => Array.from({ length: S?.trip?.bus_count || 0 }, (_, i) => i + 1);
const resp = (pid, bus) => S.responses.find(r => r.post_id === pid && r.bus_no === bus);
const postBuses = p => (p.buses && p.buses.length) ? p.buses : buses();
const isDone = (p, b) => { const r = resp(p.id, b); return p.kind === 'publish' ? r?.status === 'done' : !!r && r.status !== 'issue'; };
const adminOf = b => [...new Set(S.members.filter(m => m.role === 'admin' && m.bus_no === b).map(m => m.name))].join('، ');
const stopById = id => S.stops.find(s => s.id === id);
const order = (sid, b) => S.orders.find(o => o.stop_id === sid && o.bus_no === b);
const stat = b => S.bus_stats.find(x => x.bus_no === b) || {};
const busTotal = b => { const s = stat(b); return (s.men || 0) + (s.women || 0) + (s.staff_m || 0) + (s.staff_w || 0) + (s.drivers || 0); };
const pilgrims = b => { const s = stat(b); return (s.men || 0) + (s.women || 0); };
const check = (item, b) => S.supply_checks.find(c => c.item_id === item && c.bus_no === b);
const phaseOf = p => p.phase || 'بدون مرحلة';
const progressBar = (n, t, color) => `<div class="bar"><span style="width:${t ? Math.round(100 * n / t) : 0}%;${color ? 'background:' + color : ''}"></span></div>`;

function toast(msg, alert) {
  const d = document.createElement('div');
  d.textContent = msg; if (alert) d.className = 'alert';
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), alert ? 7000 : 3200);
}

// ---------------- الاتصال ----------------
async function rpc(fn, body) {
  const h = { 'Content-Type': 'application/json', apikey: CONFIG.SUPABASE_KEY };
  if (String(CONFIG.SUPABASE_KEY).startsWith('eyJ')) h.Authorization = 'Bearer ' + CONFIG.SUPABASE_KEY;
  const r = await fetch(`${CONFIG.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('تعذّر الاتصال (' + r.status + ')');
  return r.json();
}
async function api(action, data = {}) {
  const res = await rpc('api', { p_token: TOKEN, p_action: action, p_data: Object.assign({ trip_id: TRIP_ID || null }, data) });
  if (res && res.error === 'auth') { logout(true); throw new Error('انتهت الجلسة، سجّل الدخول من جديد'); }
  if (res && res.error) throw new Error(res.msg || ERR[res.error] || res.error);
  return res;
}
async function act(action, data, okMsg) {
  try { const r = await api(action, data); if (okMsg) toast(okMsg); await refresh(true); return r || true; }
  catch (e) { toast(e.message, true); return false; }
}

// ---------------- الدخول والرحلات ----------------
let LOGO_OK = null;
function logoHTML(white) {
  if (LOGO_OK === false) return 'الخلف';
  return `<img src="${white ? BRAND.logoWhite : BRAND.logo}" alt="حملة الخلف" onload="LOGO_OK=true" onerror="LOGO_OK=false;this.replaceWith(document.createTextNode('الخلف'))">`;
}
function showLogin(needPin, phone) {
  stopPoll();
  $('#hdr').classList.add('hide'); $('#nav').classList.add('hide');
  $('#main').innerHTML = `
  <div class="login">
    <div class="big">${logoHTML()}</div>
    <h2 style="margin:6px 0 2px">غرفة عمليات الرحلة</h2>
    <div class="muted">${esc(BRAND.name)}</div>
    <div class="card" style="margin-top:18px;text-align:right">
      <label class="f">رقم الجوال</label>
      <input id="lphone" type="tel" inputmode="tel" placeholder="05xxxxxxxx" value="${esc(phone || '')}" autocomplete="tel">
      <div id="pinbox" class="${needPin ? '' : 'hide'}"><label class="f">الرمز السري</label><input id="lpin" type="tel" inputmode="numeric" placeholder="••••"></div>
      <div class="actions"><button class="btn p" data-act="login">دخول</button></div>
      <div class="muted" style="margin-top:10px">للمشرف والإداريين وفريق الوجبات المسجّلين فقط.</div>
    </div>
  </div>`;
  setTimeout(() => (needPin ? $('#lpin') : $('#lphone'))?.focus(), 50);
}
async function doLogin() {
  const phone = $('#lphone').value, pin = $('#lpin')?.value || null;
  try {
    const r = await rpc('login', { p_phone: phone, p_pin: pin });
    if (r.error === 'pin_required') { showLogin(true, phone); toast('هذا الحساب محمي برمز سري'); return; }
    if (r.error) { toast(ERR[r.error] || r.error, true); return; }
    TOKEN = r.token; localStorage.setItem('kops_token', TOKEN);
    toast('أهلًا ' + r.name);
    await chooseTrip();
  } catch (e) { toast(e.message, true); }
}
function logout(silent) {
  TOKEN = ''; localStorage.removeItem('kops_token'); S = null; lastHash = '';
  if (!silent) toast('تم تسجيل الخروج');
  showLogin();
}
async function chooseTrip(forcePick) {
  try { const r = await api('trips'); TRIPS = r.trips; GLOBAL_SUP = r.global_supervisor; }
  catch (e) { toast(e.message, true); return; }
  const valid = TRIPS.find(t => t.id === TRIP_ID);
  if (!forcePick && valid) return enterTrip(TRIP_ID);
  const active = TRIPS.filter(t => t.active);
  if (!forcePick && TRIPS.length === 1) return enterTrip(TRIPS[0].id);
  if (!forcePick && active.length === 1 && !GLOBAL_SUP) return enterTrip(active[0].id);
  stopPoll();
  $('#nav').classList.add('hide'); $('#hdr').classList.remove('hide');
  $('#hlogo').innerHTML = logoHTML(true);
  $('#htrip').textContent = 'اختر الرحلة'; $('#hme').textContent = '';
  $('#main').innerHTML = `
    <div class="sec"><h2>الرحلات</h2></div>
    ${TRIPS.map(t => `<div class="card ${t.active ? '' : 'done'}" style="cursor:pointer" data-act="entertrip" data-id="${t.id}">
      <div class="row"><b>${esc(t.name)}</b><span class="sp"></span>${t.active ? '<span class="badge b-ok">نشطة</span>' : '<span class="badge b-gray">منتهية</span>'}</div>
      <div class="muted">${esc(t.start_date || '')} ${t.end_date ? '← ' + esc(t.end_date) : ''} · ${t.bus_count} حافلات · ${ROLES[t.my_role] || ''}</div></div>`).join('') || '<div class="empty">لا توجد رحلات بعد</div>'}
    ${GLOBAL_SUP ? `<div class="card"><h3>➕ رحلة جديدة</h3>
      <label class="f">اسم الرحلة</label><input type="text" id="ntname" placeholder="عمرة رجب — الرحلة الثانية 1448">
      <div class="row"><div class="sp"><label class="f">من</label><input type="date" id="ntfrom"></div><div class="sp"><label class="f">إلى</label><input type="date" id="ntto"></div><div style="width:110px"><label class="f">الحافلات</label><input type="number" id="ntbus" value="7" min="1" max="40"></div></div>
      <div class="actions"><button class="btn p" data-act="newtrip">إنشاء الرحلة</button></div></div>` : ''}
    <div class="actions"><button class="btn" data-act="logout">تسجيل الخروج</button></div>`;
}
async function enterTrip(id) {
  TRIP_ID = id; localStorage.setItem('kops_trip', id);
  lastHash = ''; S = null; TAB = '';
  $('#main').innerHTML = '<div class="empty">جارٍ التحميل…</div>';
  await refresh(true); startPoll();
}

// ---------------- التحديث الدوري والتنبيهات ----------------
// ---------------- الإصدار والتحديث التلقائي ----------------
const APP_VERSION = '14';
async function checkVersion(auto) {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); const { v } = await r.json();
    if (v && v !== APP_VERSION) {
      const go = () => { const u = new URL(location.href); u.searchParams.set('v', v); location.replace(u.href); };
      // أول تشغيل: انتقال مباشر للإصدار الجديد. أثناء الاستخدام: شريط تنبيه حتى لا يضيع ما يكتبه
      if (auto && new URL(location.href).searchParams.get('v') !== v && !document.querySelector('#modal.open')) return go();
      const b = $('#updbar'); b.style.display = 'block'; b.onclick = go;
    }
  } catch (e) {}
}
checkVersion(true); setInterval(() => checkVersion(false), 3 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(false); });
function startPoll() { stopPoll(); pollTimer = setInterval(() => { if (!document.hidden) refresh(); }, (CONFIG.POLL_SECONDS || 15) * 1000); }
function stopPoll() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) refresh(); });
let lastTouch = 0;
['pointerdown', 'touchstart'].forEach(t => document.addEventListener(t, () => { lastTouch = Date.now(); }, { passive: true, capture: true }));
function busy() {
  if ($('#modal').classList.contains('open')) return true;
  if (Date.now() - lastTouch < 2500) return true;
  const a = document.activeElement;
  return a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox';
}
async function refresh(force) {
  if (!TOKEN || !TRIP_ID) return;
  let st;
  try { st = await api('state'); $('#sync').classList.remove('err'); }
  catch (e) { $('#sync').classList.add('err'); if (force) toast(e.message, true); return; }
  const { now, ...rest } = st;
  const h = JSON.stringify(rest);
  if (h === lastHash && !force) { dueReminders(); return; }
  const prev = S; S = st; lastHash = h;
  if (prev) detectNew(prev, S);
  dueReminders();
  if (force || !busy()) { pendingRender = false; $('#pending').style.display = 'none'; render(); }
  else { pendingRender = true; $('#pending').style.display = 'block'; }
}
const flushPending = () => { if (pendingRender && !busy()) { pendingRender = false; $('#pending').style.display = 'none'; render(); } };
document.addEventListener('focusout', () => setTimeout(flushPending, 300));
setInterval(flushPending, 1500);

function detectNew(prev, cur) {
  const msgs = [], r = cur.me.role;
  const old = new Set(prev.posts.map(p => p.id + ':' + p.status));
  cur.posts.forEach(p => { if (p.status === 'approved' && !old.has(p.id + ':approved') && p.created_by !== cur.me.id) msgs.push(`${p.kind === 'publish' ? '📣' : '📌'} ${KINDS[p.kind]} جديدة: ${p.title}`); });
  const oldEv = new Set(prev.events.map(e => e.id));
  cur.events.filter(e => !oldEv.has(e.id)).forEach(e => {
    if (r === 'meals' && e.kind.startsWith('meal_')) msgs.push(`باص ${e.bus_no}: ${EV_LABEL[e.kind]} — ${cur.stops.find(s => s.id === e.stop_id)?.name || ''}`);
    if (r === 'supervisor' && ['delay', 'all_done', 'haram', 'return_home'].includes(e.kind)) msgs.push(`باص ${e.bus_no}: ${EV_LABEL[e.kind]} ${e.note ? '— ' + e.note : ''}`);
  });
  const oldRep = new Set(prev.reports.map(x => x.id));
  if (r !== 'admin') cur.reports.filter(x => !oldRep.has(x.id)).forEach(x => msgs.push(`⚠️ بلاغ من ${x.bus_no ? 'باص ' + x.bus_no : 'فريق الوجبات'}: ${x.item}${x.qty ? ' × ' + x.qty : ''}`));
  if (r === 'admin') cur.orders.filter(o => o.bus_no === cur.me.bus_no && o.ready && !prev.orders.find(p => p.stop_id === o.stop_id && p.bus_no === o.bus_no && p.ready))
    .forEach(o => msgs.push(`🍽️ وجبات باصك جاهزة في ${cur.stops.find(s => s.id === o.stop_id)?.name || 'المطعم'}`));
  if (r === 'supervisor') cur.responses.filter(x => x.status === 'issue' && !prev.responses.find(p => p.post_id === x.post_id && p.bus_no === x.bus_no && p.status === 'issue'))
    .forEach(x => msgs.push(`⚠️ باص ${x.bus_no} لديه ملاحظة على: ${cur.posts.find(p => p.id === x.post_id)?.title || ''}`));
  if (r !== 'supervisor') { const oldStaff = new Map(prev.staff.map(x => [x.id, x.updated_at]));
    if (cur.staff.some(x => oldStaff.get(x.id) !== x.updated_at)) msgs.push('👥 تحديث في توزيع الطاقم'); }
  msgs.slice(0, 4).forEach(m => { toast(m, true); notify(m); });
  if (msgs.length && navigator.vibrate) navigator.vibrate([200, 100, 200]);
}
// تذكير الإداري عند حلول موعد النشر
function dueReminders() {
  if (!S || role() !== 'admin') return;
  const b = myBus();
  S.posts.filter(p => p.kind === 'publish' && p.status === 'approved' && p.publish_at && new Date(p.publish_at) <= new Date() && resp(p.id, b)?.status !== 'done')
    .forEach(p => {
      const k = 'kops_due_' + p.id + '_' + p.publish_at;
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, '1');
      const m = `🕒 حان موعد نشر: ${p.title}`;
      toast(m, true); notify(m);
    });
}
let swReg = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swReg = r; r.update().catch(() => {}); }).catch(() => {});

function notify(body) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  const opt = { body, icon: 'icon-192.png', badge: 'icon-192.png', lang: 'ar', dir: 'rtl' };
  if (swReg) swReg.showNotification('غرفة عمليات الرحلة', opt).catch(() => {});
  else try { new Notification('غرفة عمليات الرحلة', opt); } catch (e) {}
}

// ---------------- الهيكل ----------------
function tabsFor(r) {
  if (r === 'supervisor') return [['dash', '📊', 'اللوحة'], ['posts', '📝', 'الرسائل'], ['org', '🗂️', 'التنظيم'], ['meals', '🍽️', 'الوجبات'], ['info', '📍', 'المرجع'], ['settings', '⚙️', 'الإعداد']];
  if (r === 'admin') return [['tasks', '📌', 'مهامي'], ['publish', '📣', 'للنشر'], ['road', '🚌', 'الطريق'], ['mybus', '🎒', 'باصي'], ['info', '📍', 'المرجع']];
  if (r === 'meals') return [['meals', '🍽️', 'الوجبات'], ['tasks', '📌', 'المهام'], ['report', '⚠️', 'البلاغات'], ['info', '📍', 'المرجع']];
  return [['dash', '📊', 'اللوحة'], ['posts', '📝', 'الرسائل'], ['org', '🗂️', 'التنظيم'], ['meals', '🍽️', 'الوجبات'], ['info', '📍', 'المرجع']];
}
function badgeCount(tab) {
  const b = myBus();
  if (tab === 'tasks') return S.posts.filter(p => p.kind !== 'publish' && p.status === 'approved' && !resp(p.id, b)).length;
  if (tab === 'publish') return S.posts.filter(p => p.kind === 'publish' && p.status === 'approved' && resp(p.id, b)?.status !== 'done').length;
  if (tab === 'report') return S.reports.filter(r => r.status === 'open').length;
  if (tab === 'dash') return S.reports.filter(r => r.status === 'open').length + S.responses.filter(r => r.status === 'issue').length;
  if (tab === 'posts') return isSup() ? S.posts.filter(p => p.status === 'draft').length : 0;
  if (tab === 'mybus') return S.supplies.filter(i => !check(i.id, b)?.received).length ? 1 : 0;
  if (tab === 'meals' && role() === 'meals') return S.orders.filter(o => (o.eta === '10' || o.eta === 'arrived') && !o.ready && o.delivered == null).length;
  return 0;
}
function render() {
  if (!S) return;
  $('#hdr').classList.remove('hide');
  $('#hlogo').innerHTML = logoHTML(true);
  $('#htrip').textContent = S.trip.name;
  $('#hme').textContent = `${S.me.name} · ${ROLES[S.me.role]}${S.me.role === 'admin' ? ' · باص ' + S.me.bus_no : ''}`;
  const tabs = tabsFor(role());
  if (!tabs.find(t => t[0] === TAB)) TAB = tabs[0][0];
  const nav = $('#nav'); nav.classList.remove('hide');
  const navHTML = tabs.map(([k, i, t]) => { const n = badgeCount(k); return `<button type="button" data-tab="${k}" class="${k === TAB ? 'on' : ''}"><span class="ic">${i}</span>${t}${n ? `<span class="dot">${n}</span>` : ''}</button>`; }).join('');
  if (nav._html !== navHTML) { nav.innerHTML = navHTML; nav._html = navHTML; }
  const views = { dash: vDash, posts: vPosts, tasks: vTasks, publish: vPublish, road: vRoad, meals: vMeals, report: vReport, info: vInfo, settings: vSettings, org: vOrg, mybus: vMyBus };
  const y = window.scrollY;
  $('#main').innerHTML = (views[TAB] || vDash)() + `<div class="muted" style="text-align:center;font-size:11.5px;margin-top:18px">الإصدار ${APP_VERSION}</div>`;
  window.scrollTo(0, y);
  hydrate();
}

// ---------------- عناصر مشتركة ----------------
function audBadge(p) { const a = AUD[p.audience] || AUD.admins; return `<span class="badge ${a.c}">${a.i} ${a.t}</span>`; }
function postMeta(p) {
  const bits = [];
  if (p.phase) bits.push(`<span class="badge b-gray">${esc(p.phase)}</span>`);
  if (p.status === 'draft') bits.push('<span class="badge b-draft">مسودة</span>');
  if (p.status === 'archived') bits.push('<span class="badge b-gray">ملغية</span>');
  if (p.pinned) bits.push('<span class="badge b-amb">📌 مثبّتة</span>');
  if (p.to_meals) bits.push('<span class="badge b-meals">🍽️ لفريق الوجبات</span>');
  if (p.buses && p.buses.length) bits.push(`<span class="badge b-gray">باص ${p.buses.join('، ')}</span>`);
  if (p.due_at) bits.push(`<span class="badge ${new Date(p.due_at) < new Date() ? 'b-admins' : 'b-amb'}">⏰ قبل ${fmtDT(p.due_at)}</span>`);
  return bits.join(' ');
}
const linkBtn = p => p.link ? `<a class="btn s" href="${esc(p.link)}" target="_blank" rel="noopener">🔗 فتح الرابط</a>` : '';
const groupsOf = p => (AUD[p.audience] || AUD.admins).groups;
function filesHTML(files) {
  if (!files || !files.length) return '';
  const imgs = files.filter(f => /^image\//.test(f.mime)), rest = files.filter(f => !/^image\//.test(f.mime));
  return (imgs.length ? `<div class="fimgs">${imgs.map(f => `<img class="fileimg" data-file="${f.id}" data-act="fileopen" data-id="${f.id}" alt="${esc(f.name)}">`).join('')}</div>` : '') +
    (rest.length ? filesChips(rest) : '');
}
function filesChips(files) {
  return `<div class="chips" style="margin-top:8px">${files.map(f => `<button class="chip" data-act="fileopen" data-id="${f.id}">${/image/.test(f.mime) ? '🖼️' : /pdf/.test(f.mime) ? '📄' : /audio/.test(f.mime) ? '🔉' : '📎'} ${esc(f.name)}</button>`).join('')}</div>`;
}

// مصدر المنشور
const isVisual = f => /^(image|video)\//.test(f.mime);
const originOf = p => p.origin || (p.template ? 'card' : (p.files || []).some(isVisual) ? 'media' : 'text');
const waitingDesign = p => originOf(p) === 'media' && !(p.files || []).some(isVisual) && p.status !== 'archived';
const ORIGINS = { media: ['🖼️ تصميم جاهز من اللجنة الإعلامية', 'b-purple'], card: ['🎨 بطاقة بقوالب الحملة', 'b-gray'], text: ['✍️ نص فقط', 'b-gray'] };

// الملفات
async function getFile(id) {
  if (fileCache[id]) return fileCache[id];
  const r = await api('file_get', { id });
  const bin = atob(r.b64.replace(/\s/g, ''));
  const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const blob = new Blob([u8], { type: r.mime });
  fileCache[id] = { blob, url: URL.createObjectURL(blob), name: r.name, mime: r.mime };
  return fileCache[id];
}
async function fileToB64(file) {
  let blob = file, name = file.name, mime = file.type || 'application/octet-stream';
  if (/^image\//.test(mime) && !/gif/.test(mime)) {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    const sc = Math.min(1, 1600 / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg';
  }
  if (blob.size > 8 * 1024 * 1024) throw new Error('الملف كبير جدًا (الحد 8 ميجابايت)');
  const b64 = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
  return { name, mime, b64 };
}
async function uploadFiles(fileList) {
  const out = [];
  for (const f of fileList) {
    try { toast('جارٍ رفع ' + f.name); const d = await fileToB64(f); const r = await api('file_put', d); out.push({ id: r.id, name: d.name, mime: d.mime }); }
    catch (e) { toast(e.message, true); }
  }
  return out;
}

// البطاقات
function programRows(day, aud) { return S.program.filter(r => r.day_label === day && (r.audience === aud || r.audience === 'both')).sort((a, b) => a.sort - b.sort || a.id - b.id); }
function cardData(p) {
  const c = p.card || {};
  const d = { title: c.title, lines: c.lines ?? String(p.body || '').split('\n'), link: p.link, qr: !!c.qr, tag: c.tag || '', pill: c.pill };
  if (p.template === 'program') {
    const aud = c.audience || (p.audience === 'women' ? 'women' : 'men');
    Object.assign(d, { rows: programRows(c.day, aud), day: c.day, date: c.date || '', audienceLabel: aud === 'women' ? 'برنامج النساء' : 'برنامج الرجال' });
  }
  return d;
}
async function cardBlob(p) {
  const key = p.id + ':' + p.updated_at + ':' + (p.template === 'program' ? JSON.stringify(programRows(p.card?.day, p.card?.audience || 'men')) : '');
  if (imgCache[key]) return imgCache[key];
  const data = cardData(p);
  const img = (p.files || []).find(f => /^image\//.test(f.mime));
  if (img && p.template === 'poster') { try { const f = await getFile(img.id); data.photo = await loadImg(f.url); } catch (e) {} }
  const c = document.createElement('canvas');
  await drawCard(c, p.template, data);
  const blob = await cardToBlob(c);
  imgCache[key] = { url: URL.createObjectURL(blob), blob };
  return imgCache[key];
}
const fileObs = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fileObs.unobserve(e.target); loadFileImg(e.target); } }), { rootMargin: '300px' }) : null;
async function loadFileImg(im) { try { im.src = (await getFile(+im.dataset.file)).url; im.classList.add('ok'); } catch (e) { im.classList.add('bad'); } }
function hydrate() {
  $$('img[data-file]:not([src])').forEach(im => fileObs ? fileObs.observe(im) : loadFileImg(im));
  $$('img[data-card]').forEach(async im => {
    const p = S.posts.find(x => x.id === +im.dataset.card); if (!p) return;
    try { im.src = (await cardBlob(p)).url; } catch (e) {}
  });
  $$('img[data-busicon]').forEach(async im => {
    const [b, g] = im.dataset.busicon.split(':');
    const k = 'bus' + b + g; if (!imgCache[k]) { const c = document.createElement('canvas'); await drawBusIcon(c, +b, g); const blob = await cardToBlob(c, 'image/png'); imgCache[k] = { url: URL.createObjectURL(blob), blob }; }
    im.src = imgCache[k].url;
  });
}
// نص الواتساب: يحذف رموز تنسيق البطاقة ويُبقي *التمييز* لأنه يعمل في الواتساب
const plainBody = t => String(t || '').split('\n').map(l => l.replace(/^\s*>\s*/, '').replace(/^(.+?)\s*\|\s*(.+)$/, '$1: $2')).join('\n');
function shareText(p) { let t = plainBody(p.body); if (p.link && !t.includes(p.link)) t += (t ? '\n\n' : '') + p.link; return t; }
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('تم النسخ'); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('تم النسخ'); } catch (x) { toast('لم يتم النسخ', true); } ta.remove(); }
}
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function shareFiles(files, text) {
  if (navigator.canShare && navigator.canShare({ files })) { if (text) await copyText(text); await navigator.share(text ? { files, text } : { files }); return true; }
  return false;
}
async function sharePost(p) {
  const text = shareText(p);
  try {
    const files = [];
    if (p.template) { const { blob } = await cardBlob(p); files.push(new File([blob], `khalaf-${p.id}.jpg`, { type: 'image/jpeg' })); }
    for (const f of (p.files || [])) { try { const x = await getFile(f.id); files.push(new File([x.blob], x.name, { type: x.mime })); } catch (e) {} }
    if (files.length) {
      if (await shareFiles(files, text)) return;
      files.forEach(f => downloadBlob(f, f.name));
      if (text) await copyText(text);
      toast('نُزّلت الملفات ونُسخ النص — أرسلها في القروب');
      return;
    }
    if (navigator.share) { await navigator.share({ text }); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  } catch (e) { if (e.name !== 'AbortError') toast('تعذّرت المشاركة: ' + e.message, true); }
}

// =====================================================================
//  الإداري: مهامي
// =====================================================================
function taskCard(p, bus, readOnly) {
  const r = resp(p.id, bus);
  const checks = new Set(r?.checks || []), vals = r?.vals || {};
  const cl = Array.isArray(p.checklist) ? p.checklist : [], cf = Array.isArray(p.count_fields) ? p.count_fields : [];
  const st = r ? (r.status === 'issue' ? `<span class="badge b-amb">⚠️ ملاحظة ${fmtT(r.updated_at)}</span>` : r.status === 'seen' ? `<span class="badge b-ok">👁 اطّلعت ${fmtT(r.updated_at)}</span>` : `<span class="badge b-ok">✅ تم ${fmtT(r.updated_at)}</span>`) : '';
  return `<div class="card ${r && r.status !== 'issue' ? 'done' : ''} ${p.pinned && !r ? 'hl' : ''}" data-post="${p.id}">
    <div class="row">${audBadge(p)} ${postMeta(p)}<span class="sp"></span><span class="muted">${ago(p.created_at)}</span></div>
    <h3>${p.kind === 'info' ? 'ℹ️ ' : ''}${esc(p.title)}</h3>
    ${p.body ? `<div class="body">${linkify(plainBody(p.body))}</div>` : ''}
    ${p.template ? `<img class="cardimg" data-card="${p.id}" alt="">` : ''}
    ${linkBtn(p)}${filesHTML(p.files)}
    ${cl.length ? `<div style="margin-top:8px">${cl.map((c, i) => `<label class="ck"><input type="checkbox" data-ck="${i}" ${checks.has(i) ? 'checked' : ''} ${readOnly ? 'disabled' : ''}><span>${esc(c)}</span></label>`).join('')}</div>` : ''}
    ${cf.length ? (() => { const sf = cf.filter(f => STAT_MAP[f]), of = cf.filter(f => !STAT_MAP[f]), st = stat(bus);
      return (sf.length ? `<div class="statview"><div class="row"><b>📋 أعداد الباص</b><span class="sp"></span>${readOnly ? '' : '<button class="btn s" data-act="tab" data-tab="mybus">✏️ تعديل في «باصي»</button>'}</div>
        <div class="sv">${sf.map(f => `<div><b>${st[STAT_MAP[f]] ?? '—'}</b>${esc(f)}</div>`).join('')}</div>
        ${sf.some(f => st[STAT_MAP[f]] == null) ? '<div class="muted" style="font-size:12.5px;color:var(--amb)">⚠️ بعض الأعداد لم تُسجّل بعد — سجّلها من «باصي».</div>' : ''}</div>` : '') +
        (of.length ? `<div class="cf">${of.map(f => `<label>${esc(f)}${numPick(`data-cf="${esc(f)}"`, vals[f], 60, readOnly)}</label>`).join('')}</div>` : ''); })() : ''}
    ${readOnly ? '' : `
    <textarea data-note placeholder="ملاحظة (اختياري)" style="min-height:44px;margin-top:10px">${esc(r?.note || '')}</textarea>
    <div class="row" style="margin-top:6px">${st}</div>
    <div class="actions">
      ${p.kind === 'info'
        ? `<button class="btn ${r ? 'on' : 'p'}" data-act="respond" data-st="seen" data-id="${p.id}">👁 اطّلعت</button>`
        : `<button class="btn ${r?.status === 'done' ? 'on' : 'p'}" data-act="respond" data-st="done" data-id="${p.id}">✅ تم الإنجاز</button>
           <button class="btn w" data-act="respond" data-st="issue" data-id="${p.id}">⚠️ يوجد ملاحظة</button>`}
      ${r ? `<button class="btn s" data-act="respond" data-st="clear" data-id="${p.id}">↶ تراجع</button>` : ''}
    </div>`}
  </div>`;
}
function byPhase(list) {
  const order = PHASES.concat(['بدون مرحلة']);
  return list.slice().sort((a, b) => (order.indexOf(phaseOf(a)) - order.indexOf(phaseOf(b))) || ((a.seq || 999) - (b.seq || 999)) || (new Date(a.created_at) - new Date(b.created_at)));
}
function vTasks() {
  const b = myBus();
  const list = byPhase(S.posts.filter(p => p.kind !== 'publish' && p.status === 'approved'));
  const pending = list.filter(p => !resp(p.id, b) || resp(p.id, b).status === 'issue');
  const done = list.filter(p => resp(p.id, b) && resp(p.id, b).status !== 'issue');
  return `<div class="sec"><h2>📌 بانتظار التنفيذ (${pending.length})</h2></div>
    ${pending.map(p => taskCard(p, b)).join('') || '<div class="empty">لا توجد مهام معلّقة 🌹</div>'}
    ${done.length ? `<div class="sec"><h2>✅ منجزة (${done.length})</h2></div>${done.map(p => taskCard(p, b)).join('')}` : ''}`;
}

// =====================================================================
//  الإداري: للنشر
// =====================================================================
function pubCard(p, bus) {
  const r = resp(p.id, bus), vals = r?.vals || {}, gs = groupsOf(p);
  const early = p.publish_at && new Date(p.publish_at) > new Date();
  const due = p.publish_at && !early && r?.status !== 'done';
  return `<div class="card ${r?.status === 'done' ? 'done' : ''} ${due ? 'hl' : ''}" data-post="${p.id}">
    <div class="row">${audBadge(p)} ${postMeta(p)}<span class="sp"></span><span class="muted">${ago(p.created_at)}</span></div>
    ${p.publish_at ? `<div style="margin-top:6px"><span class="badge ${early ? 'b-amb' : due ? 'b-admins' : 'b-ok'}">🕒 ${early ? 'يُنشر ' : due ? 'حان موعد النشر: ' : 'موعد النشر: '}${fmtDT(p.publish_at)}</span></div>` : ''}
    <h3>${esc(p.title)}</h3>
    ${p.template ? `<img class="cardimg" data-card="${p.id}" alt="">` : ''}
    ${p.body ? `<div class="body">${linkify(plainBody(p.body))}</div>` : ''}
    ${linkBtn(p)}${filesHTML(p.files)}
    <div class="actions">
      <button class="btn p" data-act="share" data-id="${p.id}">📤 مشاركة ${p.template || p.files?.length ? 'الصورة والنص' : 'النص'}</button>
      <button class="btn" data-act="copy" data-id="${p.id}">📋 نسخ النص</button>
      ${p.template ? `<button class="btn" data-act="dl" data-id="${p.id}">⬇️ تنزيل الصورة</button>` : ''}
    </div>
    ${gs.length ? `<div style="margin-top:12px"><div class="muted" style="margin-bottom:6px">بعد النشر اضغط على القروب:</div>
      <div class="chips">${gs.map(g => `<button class="chip ${vals[g] ? 'on' : ''}" data-act="pubmark" data-g="${g}" data-id="${p.id}">${vals[g] ? '✓ ' : ''}نُشر في ${GROUPS[g]}</button>`).join('')}</div></div>` : ''}
  </div>`;
}
function vPublish() {
  const b = myBus();
  const list = byPhase(S.posts.filter(p => p.kind === 'publish' && p.status === 'approved'));
  const pending = list.filter(p => resp(p.id, b)?.status !== 'done');
  const done = list.filter(p => resp(p.id, b)?.status === 'done');
  return `<div class="card" style="background:#fffdf6"><div class="muted">🔴 للإداري فقط · 🔵 قروب الرجال · 🟣 قروب النساء · 🟢 القروب العام — لا تنشر رسالة في غير قروبها.</div></div>
    <div class="sec"><h2>📣 بانتظار النشر (${pending.length})</h2></div>
    ${pending.map(p => pubCard(p, b)).join('') || '<div class="empty">لا توجد رسائل بانتظار النشر</div>'}
    ${done.length ? `<div class="sec"><h2>✅ تم نشرها (${done.length})</h2></div>${done.map(p => pubCard(p, b)).join('')}` : ''}`;
}

// =====================================================================
//  الطريق
// =====================================================================
function vRoad() {
  let b = myBus(), pick = '';
  if (isSup()) {
    if (!roadBus) roadBus = 1; b = roadBus;
    pick = `<div class="card"><div class="muted" style="margin-bottom:6px">تسجيل نيابة عن الباص:</div><div class="chips">${buses().map(x => `<button class="chip ${x === b ? 'on' : ''}" data-act="roadbus" data-b="${x}">باص ${x}</button>`).join('')}</div></div>`;
  }
  const mine = S.events.filter(e => e.bus_no === b).slice(0, 10);
  return `${pick}
    <div class="sec"><h2>🚌 حالة الباص ${b}</h2></div>
    <div class="muted" style="margin:-4px 2px 8px">اضغط الزر مرة واحدة — يتحوّل للأصفر أثناء الإرسال ثم للأخضر مع وقت التسجيل.</div>
    <div class="grid">${EVENTS.map(e => { const last = S.events.find(x => x.bus_no === b && x.kind === e.k);
      return `<button type="button" class="ev ${last ? 'did' : ''}" data-act="event" data-k="${e.k}" data-b="${b}"><span class="i">${e.i}</span>${e.t}${last ? `<small>✓ ${fmtT(last.created_at)}</small>` : '<span class="tap">اضغط للتسجيل</span>'}</button>`; }).join('')}</div>
    <div class="card feed" style="margin-top:12px">${mine.map(e => `<div>${EV_LABEL[e.kind] || esc(e.kind)} ${e.stop_id ? '· ' + esc(stopById(e.stop_id)?.name || '') : ''} ${e.note ? '— ' + esc(e.note) : ''} <span class="muted">· ${ago(e.created_at)}</span>${isSup() ? ` <a href="#" data-act="evdel" data-id="${e.id}" class="muted">حذف</a>` : ''}</div>`).join('') || '<div class="muted">لم يُسجّل شيء بعد</div>'}</div>
    <div class="sec"><h2>🍽️ محطات الوجبات</h2></div>
    ${S.stops.map(s => stopCardAdmin(s, b)).join('') || '<div class="empty">لم يضف المشرف محطات وجبات بعد</div>'}`;
}
function stopHead(s) {
  return `<div class="row"><b style="font-size:16.5px">${esc(s.name)}</b><span class="badge b-meals">${esc(s.meal)}</span>${s.day_label ? `<span class="badge b-gray">${esc(s.day_label)}</span>` : ''}${s.planned_time ? `<span class="badge b-gray">🕒 ${esc(s.planned_time)}</span>` : ''}</div>
  <div class="row" style="margin-top:8px">${s.map_url ? `<a class="btn s" href="${esc(s.map_url)}" target="_blank" rel="noopener">📍 الموقع</a>` : ''}${s.contact_phone ? `<a class="btn s" href="tel:${esc(s.contact_phone)}">📞 ${esc(s.contact_name || 'اتصال')}</a>` : ''}</div>`;
}
function stopCardAdmin(s, b) {
  const o = order(s.id, b) || {};
  const mism = o.delivered != null && o.requested != null && o.delivered !== o.requested;
  const def = o.requested ?? (busTotal(b) || '');
  return `<div class="card" data-stop="${s.id}">
    ${stopHead(s)}
    <div class="row" style="margin-top:10px;align-items:flex-end">
      <div style="width:140px"><label class="f" style="margin-top:0">عدد الوجبات</label>${numPick('data-req', def, 120)}</div>
      <button class="btn s ${o.requested != null ? 'on' : ''}" data-act="mealcount" data-s="${s.id}" data-b="${b}" style="margin-bottom:3px">${o.requested != null ? '✓ محفوظ' : 'حفظ العدد'}</button>
      <span class="sp"></span>${o.ready ? '<span class="badge b-ok">✅ الوجبات جاهزة</span>' : '<span class="badge b-gray">⏳ لم تُجهّز بعد</span>'}
    </div>
    ${o.requested == null && def ? '<div class="muted" style="margin-top:4px">العدد المقترح من بيانات الباص شاملًا الكادر والسواقين — راجعه ثم احفظ.</div>' : o.requested != null && o.delivered == null && o.requested === busTotal(b) ? '<div class="muted" style="margin-top:4px">🔄 يتحدّث تلقائيًا إذا غيّرت أعداد الباص. إذا كتبت عددًا مختلفًا يبقى كما كتبته.</div>' : ''}
    <div class="muted" style="margin-top:10px">أبلغ فريق الوجبات بموعد الوصول:</div>
    <div class="chips" style="margin-top:6px">${Object.entries(ETA).map(([k, t]) => `<button class="chip tapb ${o.eta === k ? 'on' : ''}" data-act="mealeta" data-eta="${k}" data-s="${s.id}" data-b="${b}">${t}</button>`).join('')}</div>
    ${o.eta_at ? `<div class="muted" style="margin-top:4px">آخر تحديث: ${ETA[o.eta] || ''} · ${ago(o.eta_at)}</div>` : ''}
    <div class="row" style="margin-top:12px;align-items:flex-end">
      <div style="width:140px"><label class="f" style="margin-top:0">المستلَم فعليًا</label>${numPick('data-del', o.delivered, 120)}</div>
      <button class="btn ${o.delivered != null ? 'on' : 'p'} s" data-act="mealrecv" data-s="${s.id}" data-b="${b}" style="margin-bottom:3px">✅ تأكيد الاستلام</button>
    </div>
    <input type="text" data-dnote placeholder="ملاحظة على الاستلام (اختياري)" value="${esc(o.note || '')}" style="margin-top:8px">
    ${o.delivered != null ? `<div style="margin-top:6px"><span class="badge ${mism ? 'b-admins' : 'b-ok'}">${mism ? `⚠️ المطلوب ${o.requested} والمستلم ${o.delivered}` : `استُلمت ${o.delivered} وجبة ${fmtT(o.delivered_at)}`}</span></div>` : ''}
  </div>`;
}

// =====================================================================
//  الإداري: باصي (البيانات، الأيقونات، الطاقم، العهدة، البلاغات)
// =====================================================================
function expectedQty(item, b) {
  const s = stat(b), has = k => s[k] != null, n = (...ks) => ks.reduce((a, k) => a + (s[k] || 0), 0);
  const m = { pilgrims: [['men', 'women'], 'بعدد المعتمرين'], women: [['women'], 'بعدد المعتمرات'], men: [['men'], 'بعدد الرجال'],
    all: [['men', 'women', 'staff_m', 'staff_w', 'drivers'], 'بعدد الجميع'], people: [['men', 'women', 'staff_m', 'staff_w'], 'بعدد المعتمرين والكادر'],
    women_all: [['women', 'staff_w'], 'بعدد النساء'], men_all: [['men', 'staff_m'], 'بعدد الرجال'], staff: [['staff_m', 'staff_w'], 'بعدد الكادر'] }[item.qty_mode];
  if (m) return m[0].some(has) ? String(n(...m[0])) : m[1];
  if (item.qty_mode === 'none') return '—';
  return item.qty || '—';
}
// ما يتأثر بأعداد الباص: يظهر تحت نموذج الأعداد
function statEffects(b) {
  const auto = S.supplies.filter(i => QTY_MODES[i.qty_mode] && !['fixed', 'none'].includes(i.qty_mode));
  if (!busTotal(b)) return '';
  const meals = S.stops.length ? `🍽️ وجبات الطريق: <b>${busTotal(b)}</b> لكل محطة (${S.stops.length})` : '';
  const sup = auto.slice(0, 6).map(i => `${esc(i.name)}: <b>${esc(expectedQty(i, b))}</b>`).join(' · ');
  return meals || sup ? `<div class="effects">🔄 يتحدّث تلقائيًا: ${[meals, sup].filter(Boolean).join(' · ')}${auto.length > 7 ? ` · و${auto.length - 6} بنود أخرى في العهدة` : auto.length === 7 ? ' · وبند آخر في العهدة' : ''}</div>` : '';
}
// اختيار الأرقام بعجلة الجوال (في الآيفون تظهر عجلة الأرقام) بدل الكتابة
function numPick(attrs, val, max, dis) {
  const v = val === null || val === undefined || val === '' ? '' : +val, top = Math.max(max, v === '' ? 0 : v);
  return `<select class="np" ${attrs} ${dis ? 'disabled' : ''}><option value="" ${v === '' ? 'selected' : ''}>—</option>${Array.from({ length: top + 1 }, (_, i) => `<option ${i === v ? 'selected' : ''}>${i}</option>`).join('')}</select>`;
}
const BS_MAX = { men: 80, women: 80, staff_m: 15, staff_w: 15, drivers: 5 };
function busStatsForm(b, compact) {
  const s = stat(b);
  const f = (k, t) => `<label>${compact ? t.replace('كادر ', 'ك.') : t}${numPick(`data-bs="${k}"`, s[k], BS_MAX[k])}</label>`;
  return `<div class="card" data-bstat="${b}">
    ${compact ? `<div class="row"><b>باص ${b}</b> <span class="muted">${esc(adminOf(b))}</span><span class="sp"></span>${isSup() && buses().length > 1 ? `<button class="btn s r" data-act="busdel" data-b="${b}" title="حذف الباص">🗑️</button>` : ''}</div>` : '<h3>📋 بيانات الباص</h3>'}
    <div class="cf ${compact ? 'cf5' : ''}">${f('men', 'رجال')}${f('women', 'نساء')}${f('staff_m', 'كادر رجال')}${f('staff_w', 'كادر نساء')}${f('drivers', 'سواقين')}</div>
    <div class="row" style="margin-top:8px"><span class="muted">المجموع: <b class="bstot">${(s.men || 0) + (s.women || 0) + (s.staff_m || 0) + (s.staff_w || 0)}</b> + <span class="bsdrv">${s.drivers || 0}</span> سواقين${s.updated_at ? ' · ' + ago(s.updated_at) : ''}</span><span class="sp"></span>
    <button class="btn s p" data-act="bstatsave" data-b="${b}">حفظ</button></div>${statEffects(b)}</div>`;
}
function suppliesForBus(b, editable) {
  const cats = {};
  S.supplies.forEach(i => (cats[i.category] = cats[i.category] || []).push(i));
  if (!S.supplies.length) return '<div class="empty">لم يُضف المشرف بنود العهدة بعد</div>';
  const got = S.supplies.filter(i => check(i.id, b)?.received).length;
  const ret = S.supplies.filter(i => i.returnable), retd = ret.filter(i => check(i.id, b)?.returned).length;
  return `<div class="card"><div class="row"><b>الاستلام</b><span class="sp"></span><span class="muted">${got}/${S.supplies.length}</span></div>${progressBar(got, S.supplies.length)}
    ${ret.length ? `<div class="row" style="margin-top:8px"><b>التسليم بعد الرحلة</b><span class="sp"></span><span class="muted">${retd}/${ret.length}</span></div>${progressBar(retd, ret.length, 'var(--gold)')}` : ''}
    ${editable ? `<div class="actions"><button class="btn s" data-act="supplyall" data-b="${b}" data-f="received">✅ استلمت كل البنود</button>${ret.length ? `<button class="btn s" data-act="supplyall" data-b="${b}" data-f="returned">↩ سلّمت كل المسترجعات</button>` : ''}</div>` : ''}</div>` +
    Object.entries(cats).map(([c, items]) => `<div class="sec"><h2>${esc(c)}</h2></div><div class="card" style="padding:6px 12px">${items.map(i => {
      const ck = check(i.id, b) || {};
      return `<div class="sup" data-item="${i.id}">
        <div class="sp"><b>${esc(i.name)}</b><div class="muted">${esc(expectedQty(i, b))}${i.returnable ? ' · <span style="color:var(--gold)">يُسترجع</span>' : ''}${ck.received_at ? ' · استُلم ' + fmtT(ck.received_at) : ''}</div></div>
        ${editable ? `<button class="chip ${ck.received ? 'on' : ''}" data-act="supply" data-id="${i.id}" data-b="${b}" data-f="received">${ck.received ? '✓ ' : ''}استلمت</button>
        ${i.returnable ? `<button class="chip ${ck.returned ? 'on' : ''}" data-act="supply" data-id="${i.id}" data-b="${b}" data-f="returned">${ck.returned ? '✓ ' : ''}سلّمت</button>` : ''}` :
        `${ck.received ? '<span class="badge b-ok">✓</span>' : '<span class="badge b-gray">—</span>'}`}
      </div>`; }).join('')}</div>`).join('');
}
function staffOfBus(b) {
  const list = S.staff.filter(x => x.bus_no === b);
  return list.length ? list.map(x => `<div class="srow"><div class="sp"><div class="muted" style="font-size:12.5px">${esc(x.role)}</div><b>${esc(x.name)}</b>${staffNew(x) ? ' <span class="badge b-amb">جديد</span>' : ''}</div>${callBtns(staffPhone(x))}</div>`).join('') : '<div class="muted">لم يُسجّل طاقم لهذا الباص بعد</div>';
}
function vMyBus() {
  const b = myBus();
  return busStatsForm(b) +
    `<div class="sec"><h2>🎨 أيقونات قروبات الباص</h2></div>
     <div class="card"><div class="row" style="justify-content:center;gap:16px">
      ${['men', 'women'].map(g => `<div style="text-align:center"><img data-busicon="${b}:${g}" style="width:130px;height:130px;border-radius:50%;background:#579d95" alt=""><div class="actions" style="justify-content:center"><button class="btn s" data-act="iconshare" data-b="${b}" data-g="${g}">⬇️ ${g === 'men' ? 'رجال' : 'نساء'}</button></div></div>`).join('')}
     </div><div class="muted" style="text-align:center">نزّل الأيقونة وضعها صورةً لقروب الباص.</div></div>
    <div class="sec"><h2>👥 طاقم الباص ${b}</h2></div><div class="card">${staffOfBus(b)}</div>
    <div class="sec"><h2>🎒 العهدة</h2></div>${suppliesForBus(b, true)}
    <div class="sec"><h2>⚠️ بلاغ نقص أو مشكلة</h2></div>${reportForm()}${reportList(S.reports)}`;
}

// =====================================================================
//  الوجبات
// =====================================================================
function vMeals() {
  const canReady = role() === 'meals' || isSup();
  const head = isSup() ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="stopedit">➕ إضافة محطة وجبات</button></div>` : '';
  return head + (S.stops.map(s => {
    let tr = 0, td = 0;
    const rows = buses().map(b => {
      const o = order(s.id, b) || {};
      const exp = o.requested ?? (busTotal(b) || null);
      tr += exp || 0; td += o.delivered || 0;
      const mism = o.delivered != null && o.requested != null && o.delivered !== o.requested;
      const etaCls = o.eta === 'arrived' ? 'y' : o.eta === '10' ? 'w' : '';
      return `<tr><td title="${esc(adminOf(b))}"><b>${b}</b></td><td><b>${exp ?? '—'}</b>${o.requested == null && exp ? '<div class="muted" style="font-size:11px">من بيانات الباص</div>' : ''}</td>
        <td class="${etaCls}">${o.eta ? `${ETA[o.eta]}<div class="muted" style="font-size:11.5px">${ago(o.eta_at)}</div>` : '—'}</td>
        <td>${canReady ? `<button class="btn s ${o.ready ? 'on' : ''}" data-act="mealready" data-s="${s.id}" data-b="${b}" data-v="${o.ready ? 0 : 1}">${o.ready ? '✅ جاهزة' : 'جاهزة؟'}</button>` : (o.ready ? '✅' : '—')}</td>
        <td class="${o.delivered == null ? '' : mism ? 'x' : 'y'}">${o.delivered ?? '—'}${o.note ? `<div class="muted" style="font-size:11.5px">${esc(o.note)}</div>` : ''}</td></tr>`;
    }).join('');
    return `<div class="card">${stopHead(s)}
      ${isSup() ? `<div class="row" style="margin-top:6px"><button class="btn s" data-act="stopedit" data-id="${s.id}">✏️ تعديل</button><button class="btn s r" data-act="stopdel" data-id="${s.id}">حذف</button></div>` : ''}
      <div class="tbl fit" style="margin-top:10px"><table><thead><tr><th>باص</th><th>المطلوب</th><th>الوصول</th><th>التجهيز</th><th>المستلم</th></tr></thead>
      <tbody>${rows}<tr class="tot"><td>المجموع</td><td>${tr}</td><td></td><td></td><td>${td}</td></tr></tbody></table></div></div>`;
  }).join('') || '<div class="empty">لا توجد محطات وجبات بعد</div>');
}

// =====================================================================
//  البلاغات
// =====================================================================
function reportForm() {
  return `<div class="card">
    <div class="chips" id="ritems">${REPORT_ITEMS.map(x => `<button class="chip" data-act="ritem" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label class="f">البند</label><input type="text" id="ritem" placeholder="مثال: وشاح نسائي">
    <div class="row"><div style="width:120px"><label class="f">العدد</label>${numPick('id="rqty"', '', 60)}</div>
    <div class="sp"><label class="f">تفاصيل</label><input type="text" id="rnote" placeholder="للمرشدة والكادرة…"></div></div>
    <div class="actions"><button class="btn p" data-act="report">إرسال البلاغ</button></div></div>`;
}
function reportList(list) {
  const canResolve = role() === 'meals' || isSup();
  return list.map(r => `<div class="card ${r.status === 'resolved' ? 'done' : ''}">
    <div class="row"><b>${r.bus_no ? 'باص ' + r.bus_no : 'فريق الوجبات'}</b><span class="badge ${r.status === 'open' ? 'b-admins' : 'b-ok'}">${r.status === 'open' ? 'مفتوح' : 'تمت المعالجة'}</span><span class="sp"></span><span class="muted">${ago(r.created_at)}</span></div>
    <div class="body"><b>${esc(r.item)}</b>${r.qty ? ' × ' + r.qty : ''}${r.note ? ' — ' + esc(r.note) : ''}</div>
    ${r.resolved_by && r.status === 'resolved' ? `<div class="muted">عالجه: ${esc(r.resolved_by)} ${fmtT(r.resolved_at)}</div>` : ''}
    ${canResolve ? `<div class="actions"><button class="btn s ${r.status === 'open' ? 'p' : ''}" data-act="resolve" data-id="${r.id}">${r.status === 'open' ? '✅ تمت المعالجة' : '↶ إعادة فتح'}</button></div>` : ''}
  </div>`).join('') || '<div class="empty">لا توجد بلاغات</div>';
}
function vReport() { return (role() === 'meals' ? `<div class="sec"><h2>⚠️ بلاغ جديد</h2></div>${reportForm()}` : '') + `<div class="sec"><h2>البلاغات</h2></div>` + reportList(S.reports); }

// =====================================================================
//  المرجع (للجميع): البرنامج، الطاقم، المعلومات، الفريق
// =====================================================================
// اختيار اليوم والوقت من قوائم
const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
function tripDays() {
  const t = S.trip || {}, out = [];
  if (t.start_date) {
    const a = new Date(t.start_date + 'T12:00'), b = new Date((t.end_date || t.start_date) + 'T12:00');
    for (let d = new Date(a), i = 0; d <= b && i < 14; d.setDate(d.getDate() + 1), i++) out.push(WEEKDAYS[(d.getDay() + 1) % 7]);
  }
  return out;
}
function daySelect(id, cur) {
  const opts = [...new Set([...programDays(), ...tripDays(), ...WEEKDAYS, ...(cur ? [cur] : [])])];
  return `<select id="${id}" data-daysel><option value="">— اختر —</option>${opts.map(o => `<option ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('')}<option value="__new">✏️ يوم آخر…</option></select>`;
}
function timeSelect(id, cur) {
  const m = String(cur || '').match(/(\d{1,2})[:.](\d{2})\s*(ص|م)?/), h = m ? +m[1] : '', mi = m ? m[2] : '00', per = m ? (m[3] || (h >= 12 ? 'م' : 'ص')) : 'م';
  const h12 = h === '' ? '' : ((h % 12) || 12), mins = [...new Set(['00', '15', '30', '45', mi])].sort();
  return `<div class="row tsel" id="${id}"><select data-t="h"><option value="">الساعة</option>${Array.from({ length: 12 }, (_, i) => i + 1).map(x => `<option ${x === h12 ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <b>:</b><select data-t="m">${mins.map(x => `<option ${x === mi ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <select data-t="p"><option value="ص" ${per === 'ص' ? 'selected' : ''}>صباحًا</option><option value="م" ${per === 'م' ? 'selected' : ''}>مساءً</option></select></div>`;
}
// ---------- وقت فقرات البرنامج: ساعة محددة أو وقت مرتبط بالصلاة ----------
const PRAYER_MIN = { 'الفجر': 300, 'الشروق': 375, 'الظهر': 725, 'العصر': 935, 'المغرب': 1055, 'العشاء': 1145 };
const NAMED_TIMES = ['الفجر', 'بعد الفجر', 'الشروق', 'بعد الإفطار', 'الظهر', 'بعد الظهر', 'بعد الغداء', 'العصر', 'بعد العصر', 'المغرب', 'بعد المغرب', 'العشاء', 'بعد العشاء', 'بعد وجبة العشاء', 'قبل النوم'];
const PERIODS = ['صباحًا', 'ظهرًا', 'عصرًا', 'مساءً'];
function parseClock(t) {
  const m = String(t || '').match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*(\S*)/); if (!m) return null;
  let h = +m[1]; const mi = +m[2], w = m[3] || '';
  const pm = /م|ظهر|عصر|مساء|ليل/.test(w) && !/صباح|^ص$|فجر/.test(w);
  if (pm && h < 12) h += 12; if (!pm && h === 12 && /ليل|صباح|^ص$/.test(w)) h = 0;
  if (!w && h < 6) h += 12; // «4:30» بدون تحديد تُعدّ عصرًا
  return { h, mi, min: h * 60 + mi };
}
// مفتاح الترتيب الزمني: ساعة محددة أو صلاة؛ وغيرها (بعد الغداء، بعد المسابقة) يتبع الفقرة التي قبله
function timeKey(t) {
  const c = parseClock(t); if (c) return c.min;
  const s = String(t || '').trim(), b = s.replace(/^بعد\s+(صلاة\s+)?/, '').replace(/^صلاة\s+/, '');
  if (PRAYER_MIN[b] != null) return PRAYER_MIN[b] + (s.startsWith('بعد') ? 1 : 0);
  return null;
}
function orderedIds(rows) {
  let prev = -1;
  return rows.map((r, i) => { let k = timeKey(r.time_label); if (k == null) k = prev + 0.001; prev = k; return { id: r.id, k, i }; })
    .sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.id);
}
async function resortDay(day, moveId, afterId) {
  let rows = S.program.filter(r => r.day_label === day).sort((a, b) => a.sort - b.sort || a.id - b.id);
  if (moveId) { const m = rows.find(r => r.id === moveId); if (m) { rows = rows.filter(r => r !== m); const i = afterId ? rows.findIndex(r => r.id === afterId) + 1 : afterId === 0 ? 0 : rows.length; rows.splice(i, 0, m); } }
  const ids = orderedIds(rows);
  if (ids.join() !== S.program.filter(r => r.day_label === day).sort((a, b) => a.sort - b.sort || a.id - b.id).map(r => r.id).join() || moveId) { await api('program_order', { ids }); await refresh(true); }
}
function progTimeSelect(id, cur) {
  const c = parseClock(cur), named = !c && cur ? cur : '';
  const h12 = c ? ((c.h % 12) || 12) : '', mi = c ? String(c.mi).padStart(2, '0') : '00';
  const per = c ? (c.h < 12 ? 'صباحًا' : c.h < 15 ? 'ظهرًا' : c.h < 18 ? 'عصرًا' : 'مساءً') : 'صباحًا';
  const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')); if (!mins.includes(mi)) mins.push(mi);
  const nm = [...new Set([...NAMED_TIMES, ...(named ? [named] : [])])];
  return `<div id="${id}" class="ptime">
    <select data-t="k"><option value="" ${!named ? 'selected' : ''}>🕒 ساعة محددة</option><optgroup label="وقت مرتبط">${nm.map(x => `<option ${x === named ? 'selected' : ''}>${esc(x)}</option>`).join('')}</optgroup><option value="__new">✏️ وقت آخر (مثل: بعد المسابقة)…</option></select>
    <div class="row tsel" style="margin-top:6px;${named ? 'display:none' : ''}"><select data-t="h"><option value="">الساعة</option>${Array.from({ length: 12 }, (_, i) => i + 1).map(x => `<option ${x === h12 ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <b>:</b><select data-t="m">${mins.map(x => `<option ${x === mi ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <select data-t="p">${PERIODS.map(x => `<option ${x === per ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>`;
}
function progTimeValue(id) {
  const w = $('#' + id), k = $('[data-t=k]', w).value;
  if (k) return k;
  const h = $('[data-t=h]', w).value; return h ? `${h}:${$('[data-t=m]', w).value} ${$('[data-t=p]', w).value}` : '';
}
document.addEventListener('change', e => {
  const w = e.target.closest('.ptime'); if (!w) return;
  const k = $('[data-t=k]', w);
  if (e.target === k && k.value === '__new') {
    const v = (prompt('اكتب الوقت (مثال: بعد المسابقة، بعد الوصول للفندق):') || '').trim();
    if (v) { const o = document.createElement('option'); o.textContent = v; k.insertBefore(o, k.options[0].nextSibling); k.value = v; } else k.value = '';
  }
  if (e.target === k) { $('.tsel', w).style.display = k.value ? 'none' : ''; const a = $('#pg_afterw'); if (a) a.style.display = k.value && timeKey(k.value) == null ? '' : 'none'; }
  if (e.target.matches('[data-t=h]') && e.target.value) { // اقتراح الفترة حسب الساعة
    const h = +e.target.value, p = $('[data-t=p]', w); p.value = h >= 5 && h <= 11 ? 'صباحًا' : h === 12 || h <= 2 ? 'ظهرًا' : h <= 5 ? 'عصرًا' : 'مساءً';
  }
});
function timeValue(id) { const w = $('#' + id); const h = $('[data-t=h]', w).value; return h ? `${h}:${$('[data-t=m]', w).value} ${$('[data-t=p]', w).value}` : ''; }
document.addEventListener('change', e => {
  const sel = e.target.closest('select[data-daysel]'); if (!sel || sel.value !== '__new') return;
  const v = (prompt('اكتب اليوم (مثال: يوم العودة، الخميس 5 رجب):') || '').trim();
  if (!v) { sel.value = ''; return; }
  const o = document.createElement('option'); o.textContent = v; sel.insertBefore(o, sel.options[1]); sel.value = v;
});
function programDays() { const d = []; S.program.forEach(r => { if (!d.includes(r.day_label)) d.push(r.day_label); }); return d; }
function programTable(day, aud, editable) {
  const rows = programRows(day, aud);
  if (!rows.length) return '<div class="empty">لا يوجد برنامج لهذا اليوم</div>';
  return `<div class="tbl"><table><thead><tr><th>#</th><th>الوقت</th><th style="text-align:right">البرنامج</th><th>المنفذ</th>${editable ? '<th></th>' : ''}</tr></thead><tbody>
    ${rows.map((r, i) => `<tr><td class="seq">${i + 1}</td><td><b>${esc(r.time_label || '')}</b></td><td class="t">${r.title ? `<b style="color:var(--gold)">${esc(r.title)}</b> | ` : ''}${esc(r.detail || '')}</td><td style="white-space:normal">${esc(r.executor || '')}</td>
      ${editable ? `<td><button class="btn s" data-act="progedit" data-id="${r.id}">✏️</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function programPicker() {
  const days = programDays();
  if (!progDay || !days.includes(progDay)) progDay = days[0] || '';
  return `<div class="chips" style="margin-bottom:8px">${days.map(d => `<button class="chip ${d === progDay ? 'on' : ''}" data-act="progday" data-v="${esc(d)}">${esc(d)}</button>`).join('')}</div>
    <div class="chips" style="margin-bottom:10px">${[['men', 'برنامج الرجال'], ['women', 'برنامج النساء']].map(([k, t]) => `<button class="chip ${progAud === k ? 'on' : ''}" data-act="progaud" data-v="${k}">${t}</button>`).join('')}</div>`;
}
function staffDistribution(editable) {
  const groups = {};
  S.staff.filter(x => x.bus_no == null).forEach(x => (groups[x.grp || 'أخرى'] = groups[x.grp || 'أخرى'] || []).push(x));
  const mover = x => editable && x.role !== 'سير الرحلة' && (x.bus_no || x.grp === 'بدون باص') ? `<select class="mv" data-move="${x.id}" title="نقل إلى حافلة أخرى">${x.bus_no ? '' : '<option value="" selected>🚌 اختر</option>'}${buses().map(b => `<option value="${b}" ${b === x.bus_no ? 'selected' : ''}>🚌 ${b}</option>`).join('')}${x.bus_no ? '<option value="">إخراج</option>' : ''}</select>` : '';
  const xbtn = x => extraPhones(personOf(x)).map(e => `<a class="btn s" href="tel:${esc(ph(e.phone))}" title="${esc(e.label || 'رقم آخر')}">📱</a>`).join('');
  const row = x => `<div class="srow"><div class="sp"><div class="muted" style="font-size:12.5px">${esc(x.role)}</div><b>${esc(x.name)}</b>${staffNew(x) ? ' <span class="badge b-amb">جديد</span>' : ''}</div>${mover(x)}${staffPhone(x) ? `<a class="btn s" href="tel:${esc(ph(staffPhone(x)))}">📞</a>` : (x.role !== 'سير الرحلة' && editable ? '<span class="badge b-amb">بلا رقم</span>' : '')}${xbtn(x)}${editable ? `<button class="btn s" data-act="staffedit" data-id="${x.id}">✏️</button>` : ''}</div>`;
  return buses().map(b => { const l = S.staff.filter(x => x.bus_no === b); return `<div class="card"><div class="row"><b>🚌 باص ${b}</b><span class="sp"></span>${editable ? `<button class="btn s" data-act="staffedit" data-bus="${b}">➕</button>` : ''}</div>${l.map(row).join('') || '<div class="muted">—</div>'}</div>`; }).join('') +
    Object.entries(groups).map(([g, l]) => `<div class="card"><div class="row"><b>${esc(g)}</b><span class="sp"></span>${editable ? `<button class="btn s" data-act="staffedit" data-grp="${esc(g)}">➕</button>` : ''}</div>${l.map(row).join('')}</div>`).join('');
}
function vInfo() {
  const cats = {};
  S.info.forEach(i => (cats[i.category] = cats[i.category] || []).push(i));
  const contacts = S.members.filter(m => m.role !== 'viewer');
  const days = programDays();
  return (isSup() ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="infoedit">➕ إضافة معلومة</button></div>` : '') +
    (days.length ? `<div class="sec"><h2>🗓️ البرنامج اليومي</h2></div>${programPicker()}${programTable(progDay, progAud)}` : '') +
    Object.entries(cats).map(([c, items]) => `<div class="sec"><h2>${esc(c)}</h2></div>` + items.map(i => `<div class="card">
      <h3>${esc(i.title)}</h3>${i.body ? `<div class="body">${linkify(i.body)}</div>` : ''}${filesHTML(i.files)}
      <div class="row">${i.map_url ? `<a class="btn s" href="${esc(i.map_url)}" target="_blank" rel="noopener">${/maps|goo\.gl/.test(i.map_url) ? '📍 الموقع' : '🔗 فتح'}</a><button class="btn s" data-act="copyraw" data-t="${esc(i.title + '\n' + i.map_url)}">📋</button>` : ''}${i.phone ? `<a class="btn s" href="tel:${esc(i.phone)}">📞 ${esc(i.phone)}</a>` : ''}
      ${isSup() ? `<span class="sp"></span><button class="btn s" data-act="infoedit" data-id="${i.id}">✏️</button><button class="btn s r" data-act="infodel" data-id="${i.id}">حذف</button>` : ''}</div></div>`).join('')).join('') +
    (S.staff.length ? `<div class="sec"><h2>👥 توزيع الطاقم</h2></div>${staffDistribution(false)}` : '') +
    ((S.people || []).length ? `<details class="card"><summary><b>📇 دليل الفريق — كل الأسماء والأرقام</b></summary>${teamDirectory(false)}</details>` : '') +
    `<div class="sec"><h2>📇 فريق الرحلة في التطبيق</h2></div><div class="card">${contacts.map(m => `<div class="row" style="padding:6px 0;border-bottom:1px dashed var(--line)"><b>${esc(m.name)}</b><span class="badge b-gray">${ROLES[m.role]}${m.bus_no ? ' · باص ' + m.bus_no : ''}</span><span class="sp"></span><a class="btn s" href="tel:0${esc(m.phone)}">📞</a><a class="btn s" href="https://wa.me/966${esc(m.phone)}" target="_blank" rel="noopener">واتساب</a></div>`).join('') || '<div class="muted">—</div>'}</div>`;
}

// =====================================================================
//  المشرف: اللوحة
// =====================================================================
function vDash() {
  const active = S.posts.filter(p => p.status === 'approved');
  const openReps = S.reports.filter(r => r.status === 'open');
  const issues = S.responses.filter(r => r.status === 'issue');
  const totalP = buses().reduce((a, b) => a + pilgrims(b), 0);
  const tot = active.reduce((a, p) => a + postBuses(p).length, 0), done = active.reduce((a, p) => a + postBuses(p).filter(b => isDone(p, b)).length, 0);
  const prepAll = S.prep.filter(x => x.status !== 'cancel'), prepDone = prepAll.filter(x => x.status === 'done').length;
  const supTot = S.supplies.length * buses().length, supGot = S.supply_checks.filter(c => c.received).length;
  const busCards = buses().map(b => {
    const ev = S.events.find(e => e.bus_no === b);
    const ps = active.filter(p => postBuses(p).includes(b));
    const d = ps.filter(p => isDone(p, b)).length;
    const rep = openReps.filter(r => r.bus_no === b).length;
    const s = stat(b);
    return `<div class="bus"><div class="row"><b>باص ${b}</b><span class="sp"></span><span class="badge ${d === ps.length ? 'b-ok' : 'b-amb'}">${d}/${ps.length}</span>${rep ? `<span class="badge b-admins">⚠️ ${rep}</span>` : ''}</div>
      <div class="muted">${esc(adminOf(b) || '—')}${s.men != null || s.women != null ? ` · 👳 ${s.men || 0} · 🧕 ${s.women || 0}` : ''}</div>
      ${progressBar(d, ps.length)}
      <div style="margin-top:4px;font-size:14px">${ev ? `${EV_LABEL[ev.kind] || esc(ev.kind)} <span class="muted">· ${ago(ev.created_at)}</span>` : '<span class="muted">لا تحديث</span>'}</div></div>`;
  }).join('');
  const track = byPhase(active).slice(-40);
  const table = track.length ? `<div class="tbl"><table><thead><tr><th style="text-align:right">الرسالة</th>${buses().map(b => `<th>${b}</th>`).join('')}<th>🍽️</th></tr></thead><tbody>
    ${track.map(p => {
      const pb = postBuses(p), cf = Array.isArray(p.count_fields) ? p.count_fields : [], sums = {};
      const cells = buses().map(b => {
        if (!pb.includes(b)) return '<td style="color:#bbb">—</td>';
        const r = resp(p.id, b);
        cf.forEach(f => { const v = +(r?.vals?.[f] ?? NaN); if (!isNaN(v)) sums[f] = (sums[f] || 0) + v; });
        if (!r) return '<td class="n" style="color:#bbb">·</td>';
        if (p.kind === 'publish') { const gs = groupsOf(p); const n = gs.filter(g => r.vals?.[g]).length;
          return `<td class="${n === gs.length ? 'y' : 'w'}" title="${esc(gs.map(g => GROUPS[g] + (r.vals?.[g] ? ' ✓' : ' ✗')).join('، '))}">${n === gs.length ? '✅' : n + '/' + gs.length}</td>`; }
        const vals = cf.map(f => r.vals?.[f]).filter(v => v !== undefined && v !== '').join('/');
        return `<td class="${r.status === 'issue' ? 'x' : 'y'}" title="${esc(r.note || '')}">${r.status === 'issue' ? '⚠️' : r.status === 'seen' ? '👁' : '✅'}${vals ? `<div style="font-size:12px">${esc(vals)}</div>` : ''}</td>`;
      }).join('');
      const t = cf.length ? cf.map(f => `${esc(f)}: <b>${sums[f] || 0}</b>`).join(' · ') : '';
      return `<tr><td class="t">${p.kind === 'publish' ? '📣' : p.kind === 'info' ? 'ℹ️' : '📌'} ${esc(p.title)}${t ? `<div class="muted" style="font-size:12.5px;margin-top:3px">${t}</div>` : ''}</td>${cells}<td>${p.to_meals ? (resp(p.id, 0) ? '✅' : '·') : ''}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="empty">لا توجد رسائل معتمدة بعد — من «الرسائل» حمّل الخطة النموذجية واعتمد ما تحتاجه.</div>';
  return `
    <div class="kpi">
      <div><b>${totalP || '—'}</b>معتمرون</div>
      <div><b>${tot ? Math.round(100 * done / tot) : 0}%</b>إنجاز المهام والنشر</div>
      <div><b style="color:${issues.length ? 'var(--amb)' : ''}">${issues.length}</b>ملاحظات</div>
      <div><b style="color:${openReps.length ? 'var(--red)' : ''}">${openReps.length}</b>بلاغات مفتوحة</div>
      ${prepAll.length ? `<div><b>${prepDone}/${prepAll.length}</b>مهام التجهيز</div>` : ''}
      ${supTot ? `<div><b>${Math.round(100 * supGot / supTot)}%</b>استلام العهدة</div>` : ''}
    </div>
    ${isSup() && S.trip.report_key ? `<div class="actions"><a class="btn" href="report.html?k=${esc(S.trip.report_key)}" target="_blank" rel="noopener">📈 تقرير الإدارة لهذه الرحلة</a></div>` : ''}
    <div class="sec"><h2>🚌 الحافلات</h2></div><div class="grid">${busCards}</div>
    <div class="sec"><h2>📋 متابعة الإنجاز</h2><span class="muted">✅ تم · ⚠️ ملاحظة · · لم يتم</span></div>${table}
    ${issues.length ? `<div class="sec"><h2>⚠️ ملاحظات الإداريين</h2></div>${issues.map(r => `<div class="card"><b>باص ${r.bus_no}</b> — ${esc(S.posts.find(p => p.id === r.post_id)?.title || '')}<div class="body">${esc(r.note || 'بدون تفاصيل')}</div><div class="muted">${ago(r.updated_at)}</div></div>`).join('')}` : ''}
    ${openReps.length ? `<div class="sec"><h2>🚨 بلاغات مفتوحة</h2></div>${reportList(openReps)}` : ''}
    <div class="sec"><h2>🕒 آخر التحديثات</h2></div>
    <div class="card feed">${S.events.slice(0, 20).map(e => `<div><b>باص ${e.bus_no}</b> · ${EV_LABEL[e.kind] || esc(e.kind)}${e.stop_id ? ' · ' + esc(stopById(e.stop_id)?.name || '') : ''}${e.note ? ' — ' + esc(e.note) : ''} <span class="muted">· ${ago(e.created_at)}</span></div>`).join('') || '<div class="muted">لا تحديثات بعد</div>'}</div>`;
}

// =====================================================================
//  المشرف: الرسائل (خطة الرحلة بالمراحل)
// =====================================================================
function vPosts() {
  const counts = { all: S.posts.filter(p => p.status !== 'archived').length, draft: 0, approved: 0, archived: 0, waiting: S.posts.filter(waitingDesign).length, lib: S.posts.filter(p => p.lib_id && p.status !== 'archived').length };
  S.posts.forEach(p => counts[p.status]++);
  const list = byPhase(S.posts.filter(p => postFilter === 'all' ? p.status !== 'archived' : postFilter === 'waiting' ? waitingDesign(p) : postFilter === 'lib' ? p.lib_id && p.status !== 'archived' : p.status === postFilter));
  const phases = {};
  list.forEach(p => (phases[phaseOf(p)] = phases[phaseOf(p)] || []).push(p));
  if (!openPhases.size) Object.keys(phases).forEach(k => openPhases.add(k));
  const card = p => {
    const pb = postBuses(p), d = pb.filter(b => isDone(p, b)).length;
    return `<div class="card">
      <div class="row">${p.seq ? `<span class="badge b-gray">#${p.seq}</span>` : ''}<span class="badge b-gray">${KINDS[p.kind]}</span>${audBadge(p)}${originOf(p) === 'media' ? ' <span class="badge b-purple">🖼️ اللجنة الإعلامية</span>' : ''}${p.lib_id ? ' <span class="badge b-amb">⭐ ثابت</span>' : ''}${waitingDesign(p) ? ' <span class="badge b-admins">⏳ بانتظار التصميم</span>' : ''} ${p.status === 'draft' ? '<span class="badge b-draft">مسودة</span>' : ''}${p.status === 'archived' ? '<span class="badge b-gray">ملغية</span>' : ''}<span class="sp"></span>${p.status === 'approved' ? `<span class="badge ${d === pb.length ? 'b-ok' : 'b-amb'}">${d}/${pb.length}</span>` : ''}</div>
      <h3>${esc(p.title)}</h3>
      ${p.body ? `<div class="body" style="max-height:6em;overflow:hidden">${linkify(p.body)}</div>` : '<div class="muted">لا يوجد نص بعد</div>'}
      ${p.template ? `<img class="cardimg" data-card="${p.id}" alt="" style="max-width:220px">` : ''}${filesHTML(p.files)}
      <div class="muted">${p.publish_at ? '🕒 النشر: ' + fmtDT(p.publish_at) + ' · ' : ''}${p.buses?.length ? 'باص ' + p.buses.join('، ') + ' · ' : ''}${p.to_meals ? 'لفريق الوجبات · ' : ''}${fmtDT(p.updated_at)}</div>
      ${isSup() ? `<div class="actions">
        ${p.status === 'draft' ? `<button class="btn p s" data-act="pstatus" data-v="approved" data-id="${p.id}">✅ اعتماد وإرسال</button>` : ''}
        ${waitingDesign(p) ? `<label class="btn s w" style="cursor:pointer">📤 رفع التصميم<input type="file" data-upfor="${p.id}" multiple accept="image/*,video/*,application/pdf" hidden></label>` : ''}
        <button class="btn s" data-act="compose" data-id="${p.id}">✏️ تعديل</button>
        <button class="btn s" data-act="compose" data-id="${p.id}" data-copy="1">⧉ نسخ</button>
        ${p.lib_id ? '' : `<button class="btn s" data-act="tolib" data-id="${p.id}">⭐ للمكتبة</button>`}
        ${p.status === 'approved' ? `<button class="btn s" data-act="alertadmins" data-id="${p.id}">🔔 تنبيه الإداريين</button>` : ''}
        ${p.kind === 'publish' ? `<button class="btn s" data-act="share" data-id="${p.id}">📤 مشاركة</button>` : ''}
        ${p.status !== 'archived' ? `<button class="btn s" data-act="pstatus" data-v="archived" data-id="${p.id}">🚫 إلغاء</button>` : `<button class="btn s" data-act="pstatus" data-v="draft" data-id="${p.id}">↶ إعادة</button>`}
        <button class="btn s r" data-act="pdel" data-id="${p.id}">حذف</button>
      </div>` : ''}</div>`;
  };
  return `${isSup() ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="compose">➕ رسالة جديدة</button><button class="btn" data-act="library">📚 المكتبة الثابتة</button>${!S.posts.length ? '<button class="btn w" data-act="seedplan">📥 تحميل الخطة النموذجية للعمرة</button>' : ''}</div>` : ''}
    <div class="chips" style="margin:12px 0">${[['all', 'الكل'], ['draft', 'مسودات'], ['approved', 'معتمدة'], ['waiting', '⏳ بانتظار التصميم'], ['lib', '⭐ ثابتة'], ['archived', 'ملغية']].filter(([k]) => counts[k] || ['all', 'draft', 'approved'].includes(k) || postFilter === k).map(([k, t]) => `<button class="chip ${postFilter === k ? 'on' : ''}" data-act="pfilter" data-v="${k}">${t} (${counts[k]})</button>`).join('')}</div>
    ${Object.entries(phases).map(([ph, ps]) => {
      const appr = ps.filter(p => p.status === 'approved').length;
      return `<div class="phase" data-act="phase" data-v="${esc(ph)}"><span>${openPhases.has(ph) ? '▾' : '▸'} ${esc(ph)}</span><span class="muted">${appr}/${ps.length} معتمدة</span></div>
        ${openPhases.has(ph) ? ps.map(card).join('') : ''}`;
    }).join('') || '<div class="empty">لا توجد رسائل هنا</div>'}`;
}

// ---------- محرر الرسالة ----------
function openComposer(id, copy, preset) {
  const src = id ? S.posts.find(p => p.id === id) : null;
  CMP = src ? JSON.parse(JSON.stringify(src)) : Object.assign({ kind: 'task', audience: 'admins', buses: [], title: '', body: '', checklist: [], count_fields: [], template: null, card: {}, link: '', to_meals: false, pinned: false, phase: PHASES[0], files: [] }, preset || {});
  if (copy) { delete CMP.id; delete CMP.lib_id; CMP.title += ' (نسخة)'; CMP.status = 'draft'; }
  if (!CMP.origin) CMP.origin = src ? originOf(src) : CMP.kind === 'publish' ? 'media' : 'text';
  CMP.buses = CMP.buses || []; CMP.card = CMP.card || {}; CMP.files = CMP.files || [];
  renderComposer();
}
function renderComposer() {
  const c = CMP;
  const days = programDays();
  const tplBtns = `<div class="tplpick"><button type="button" data-act="ctpl" data-v="" class="${!c.template ? 'on' : ''}" style="background:#8a8f8d">بدون بطاقة</button>${CARD_TEMPLATES.map(t => `<button type="button" data-act="ctpl" data-v="${t.id}" class="${(TEMPLATE_ALIAS[c.template] || c.template) === t.id ? 'on' : ''}" style="background:${t.color}">${esc(t.name)}</button>`).join('')}</div>`;
  const tpl = TEMPLATE_ALIAS[c.template] || c.template;
  const org = c.origin || originOf(c), vis = c.files.filter(isVisual);
  const srcPick = `<div class="chips">${Object.entries(ORIGINS).map(([k, [t]]) => `<button type="button" class="chip tapb ${org === k ? 'on' : ''}" data-act="corigin" data-v="${k}">${t}</button>`).join('')}</div>`;
  openModal(`
    <div class="row"><h2>${c.id ? 'تعديل رسالة' : 'رسالة جديدة'}</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <label class="f">نوع الرسالة</label>
    <div class="chips">${[['task', '📌 مهمة للإداريين'], ['publish', '📣 للنشر في القروبات'], ['info', 'ℹ️ للاطلاع فقط']].map(([k, t]) => `<button type="button" class="chip ${c.kind === k ? 'on' : ''}" data-act="ckind" data-v="${k}">${t}</button>`).join('')}</div>
    ${c.kind === 'publish' ? `<label class="f">أين تُنشر؟</label><div class="chips">${['men', 'women', 'both', 'general'].map(k => `<button type="button" class="chip ${c.audience === k ? 'on' : ''}" data-act="caud" data-v="${k}">${AUD[k].i} ${AUD[k].t.replace('للنشر: ', '')}</button>`).join('')}</div>` : `<div style="margin-top:8px"><span class="badge b-admins">🚫 للإداري فقط — ليس للنشر</span></div>`}
    <div class="row"><div class="sp"><label class="f">المرحلة</label><select id="c_phase">${PHASES.map(ph => `<option ${c.phase === ph ? 'selected' : ''}>${ph}</option>`).join('')}</select></div>
      <div style="width:100px"><label class="f">الترتيب</label><input type="number" id="c_seq" value="${c.seq ?? ''}"></div></div>
    <label class="f">الحافلات</label>
    <div class="chips"><button type="button" class="chip ${!c.buses.length ? 'on' : ''}" data-act="cbus" data-v="all">كل الحافلات</button>${buses().map(b => `<button type="button" class="chip ${c.buses.includes(b) ? 'on' : ''}" data-act="cbus" data-v="${b}">${b}</button>`).join('')}</div>
    <label class="f">العنوان</label><input type="text" id="c_title" value="${esc(c.title)}" placeholder="مثال: موقع استلام الغداء">
    <label class="f">${c.kind === 'publish' ? 'نص الرسالة (يُرسل مع الصورة)' : 'التفاصيل'}</label>
    <textarea id="c_body" style="min-height:130px" placeholder="السطر الأول عنوان البطاقة · «-» نقطة · «>» سطر ذهبي · «الوقت | النشاط» جدول · *كلمة* تمييز">${esc(c.body)}</textarea>
    <label class="f">رابط (موقع، ملف، تطبيق) — اختياري</label><input type="url" id="c_link" value="${esc(c.link || '')}" placeholder="https://maps.app.goo.gl/...">
    <label class="f">مصدر الصورة / التصميم</label>${srcPick}
    ${org === 'media' ? `<div class="dropz ${vis.length ? 'has' : ''}">
        ${vis.length ? `<div class="fimgs">${vis.map(f => /^image/.test(f.mime) ? `<img class="fileimg" data-file="${f.id}" alt="">` : `<span class="pill">🎬 ${esc(f.name)}</span>`).join('')}</div>` : '<div style="font-size:15px;font-weight:700">⏳ بانتظار التصميم من اللجنة الإعلامية</div><div class="muted">احفظها مسودة الآن، وارفع التصميم عند وصوله — تظهر في «بانتظار التصميم».</div>'}
        <label class="btn p" style="margin-top:8px;cursor:pointer">📤 ${vis.length ? 'إضافة / تغيير التصميم' : 'رفع التصميم'}<input type="file" id="c_files" multiple accept="image/*,video/*,application/pdf" hidden></label></div>` : `
    <label class="f">مرفقات (صور، PDF، صوت) — اختياري</label>
    <div class="row"><input type="file" id="c_files" multiple accept="image/*,video/*,application/pdf,audio/*" style="flex:1"></div>`}
    ${c.files.length ? `<div class="chips" style="margin-top:6px">${c.files.map((f, i) => `<span class="pill">${/image/.test(f.mime) ? '🖼️' : /video/.test(f.mime) ? '🎬' : '📄'} ${esc(f.name)} <a href="#" data-act="cfiledel" data-i="${i}">✕</a></span>`).join('')}</div>` : ''}
    ${c.kind === 'task' ? `
      <label class="f">بنود يؤشّر عليها الإداري (بند في كل سطر)</label>
      <textarea id="c_check" placeholder="فتح مجموعة الباص رجال / نساء&#10;مطابقة عدد الرجال مع الكشف">${esc((c.checklist || []).join('\n'))}</textarea>
      <label class="f">أعداد يُدخلها الإداري</label>
      <div class="chips">${COUNT_PRESETS.map(f => `<button type="button" class="chip ${(c.count_fields || []).includes(f) ? 'on' : ''}" data-act="ccf" data-v="${esc(f)}">${esc(f)}</button>`).join('')}</div>
      <div class="row" style="margin-top:6px"><input type="text" id="c_cfnew" placeholder="حقل آخر، مثال: أجهزة استقبال" style="flex:1"><button type="button" class="btn s" data-act="ccfadd">إضافة</button></div>
      ${(c.count_fields || []).filter(f => !COUNT_PRESETS.includes(f)).map(f => `<span class="pill">${esc(f)} <a href="#" data-act="ccf" data-v="${esc(f)}">✕</a></span>`).join('')}
      <div class="muted">رجال، نساء، كادر، سواقين تُحفظ تلقائيًا في بيانات الباص.</div>
      <label class="f">مطلوب قبل (اختياري)</label><input type="datetime-local" id="c_due" value="${toLocalInput(c.due_at)}">` : ''}
    ${c.kind === 'publish' ? `<label class="f">موعد النشر (يصل تذكير للإداريين عند حلوله)</label><input type="datetime-local" id="c_pub" value="${toLocalInput(c.publish_at)}">` : ''}
    ${org === 'card' ? `<label class="f">قالب البطاقة</label>${tplBtns}` : ''}
    ${tpl === 'notice' || tpl === 'poster' ? `
      <div class="row"><div class="sp"><label class="f">عنوان الشريط</label><input type="text" id="c_pill" value="${esc(c.card.pill ?? '')}" placeholder="${tpl === 'notice' ? 'تنويه مهم / أخي المعتمر / حرصًا على سلامتكم' : 'لرحلات العمرة الرجبية 1448هـ'}"></div>
      <div class="sp"><label class="f">وسم بالترويسة</label><input type="text" id="c_tag" value="${esc(c.card.tag || '')}" placeholder="الرحلة الأولى"></div></div>
      <label class="f">محتوى البطاقة (اتركه فارغًا لاستخدام نص الرسالة)</label>
      <textarea id="c_clines" style="min-height:110px">${esc((c.card.lines ?? []).join('\n'))}</textarea>
      <label class="ck" style="border:0"><input type="checkbox" id="c_qr" ${c.card.qr ? 'checked' : ''}><span>إضافة رمز QR للرابط</span></label>
      ${tpl === 'poster' ? '<div class="muted">أول صورة في المرفقات تظهر داخل الإعلان.</div>' : ''}` : ''}
    ${tpl === 'program' ? `
      <div class="row"><div class="sp"><label class="f">اليوم (من البرنامج)</label><select id="c_day">${days.map(d => `<option ${c.card.day === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}${!days.length ? '<option value="">أضف البرنامج من «التنظيم ← البرنامج»</option>' : ''}</select></div>
      <div class="sp"><label class="f">برنامج</label><select id="c_paud"><option value="men" ${c.card.audience !== 'women' ? 'selected' : ''}>الرجال</option><option value="women" ${c.card.audience === 'women' ? 'selected' : ''}>النساء</option></select></div></div>
      <label class="f">التاريخ</label><input type="text" id="c_date" value="${esc(c.card.date || '')}" placeholder="1 رجب 1448هـ">` : ''}
    ${c.template && org === 'card' ? '<canvas class="prev" id="c_prev"></canvas>' : ''}
    <div style="margin-top:12px">
      <label class="ck"><input type="checkbox" id="c_meals" ${c.to_meals ? 'checked' : ''}><span>🍽️ تظهر أيضًا لفريق الوجبات</span></label>
      <label class="ck"><input type="checkbox" id="c_pin" ${c.pinned ? 'checked' : ''}><span>📌 تثبيت في الأعلى</span></label>
      <label class="ck"><input type="checkbox" id="c_lib" ${c.toLib ? 'checked' : ''}><span>${c.lib_id ? '⭐ هذا منشور ثابت — حدّث نسخته في المكتبة بهذا التعديل' : '⭐ منشور ثابت يتكرر كل رحلة — احفظه في المكتبة'}</span></label>
    </div>
    <div class="actions">
      <button class="btn" data-act="csave" data-v="draft">💾 حفظ كمسودة</button>
      <button class="btn p" data-act="csave" data-v="approved">✅ اعتماد وإرسال للإداريين</button>
    </div>`);
  drawPreview(); hydrate();
}
function readComposer() {
  const c = CMP, v = id => $('#' + id)?.value;
  if (!c) return;
  c.title = v('c_title') ?? c.title; c.body = v('c_body') ?? c.body; c.link = v('c_link') ?? c.link;
  if ($('#c_phase')) c.phase = v('c_phase');
  if ($('#c_seq')) c.seq = v('c_seq') ? +v('c_seq') : null;
  if ($('#c_check')) c.checklist = v('c_check').split('\n').map(x => x.trim()).filter(Boolean);
  if ($('#c_due')) c.due_at = fromLocalInput(v('c_due'));
  if ($('#c_pub')) c.publish_at = fromLocalInput(v('c_pub'));
  if ($('#c_clines')) { const l = v('c_clines'); c.card.lines = l.trim() ? l.split('\n') : undefined; c.card.qr = $('#c_qr').checked; c.card.pill = v('c_pill') || undefined; c.card.tag = v('c_tag') || undefined; }
  if ($('#c_day')) { c.card.day = v('c_day'); c.card.audience = v('c_paud'); c.card.date = v('c_date'); }
  if ($('#c_meals')) c.to_meals = $('#c_meals').checked;
  if ($('#c_pin')) c.pinned = $('#c_pin').checked;
  if ($('#c_lib')) c.toLib = $('#c_lib').checked;
}
let prevTimer = null;
function drawPreview() {
  clearTimeout(prevTimer);
  prevTimer = setTimeout(async () => {
    const cv = $('#c_prev'); if (!cv || !CMP?.template) return;
    readComposer();
    const fake = Object.assign({}, CMP, { id: 'x', updated_at: Date.now() });
    const data = cardData(fake);
    const img = CMP.files.find(f => /^image\//.test(f.mime));
    if (img && CMP.template === 'poster') { try { data.photo = await loadImg((await getFile(img.id)).url); } catch (e) {} }
    drawCard(cv, CMP.template, data);
  }, 300);
}
document.addEventListener('input', e => { if (e.target.closest('#sheet') && CMP) drawPreview(); });
document.addEventListener('change', async e => {
  if (e.target.id === 'c_files' && CMP) { readComposer(); const up = await uploadFiles([...e.target.files]); CMP.files.push(...up); renderComposer(); return; }
  if (e.target.closest('#sheet') && CMP) drawPreview();
});
function postPayload(c, status) {
  return { id: c.id || null, origin: c.origin || originOf(c), kind: c.kind, title: c.title.trim(), body: c.body, audience: c.audience, buses: c.buses, to_meals: c.to_meals,
    template: c.template || null, card: c.template ? c.card : {}, link: c.link, checklist: c.kind === 'task' ? c.checklist : [], count_fields: c.kind === 'task' ? c.count_fields : [],
    publish_at: c.kind === 'publish' ? c.publish_at : null, due_at: c.kind === 'task' ? c.due_at : null, status, pinned: c.pinned, phase: c.phase, seq: c.seq, files: c.files };
}
async function saveComposer(status) {
  readComposer();
  const c = CMP;
  if (!c.title.trim()) { toast('اكتب عنوان الرسالة', true); return; }
  if (c.kind !== 'publish') c.audience = 'admins'; else if (c.audience === 'admins') c.audience = 'both';
  if (c.origin !== 'card') c.template = null;
  if (status === 'approved' && waitingDesign(c) && !confirm('لم يُرفع التصميم بعد. اعتمادها بدون تصميم؟')) return;
  const payload = postPayload(c, status);
  try {
    const r = await api('post_save', payload);
    if (c.toLib) { try { await api('lib_save', { post_id: r.id || c.id }); } catch (e) { toast('لم تُحفظ في المكتبة: ' + e.message, true); } }
    closeModal();
    toast((status === 'draft' ? 'حُفظت كمسودة' : 'اعتُمدت وأُرسلت للإداريين') + (c.toLib ? ' · ⭐ وحُفظت في المكتبة' : ''));
    await refresh(true);
    if (status === 'approved') alertAdmins(r.id || c.id);
  } catch (e) { toast(e.message, true); }
}
function appURL() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
function alertAdmins(id) {
  const p = S.posts.find(x => x.id === id); if (!p) return;
  const txt = `${p.kind === 'publish' ? '📣 رسالة جديدة للنشر' : p.kind === 'info' ? 'ℹ️ للاطلاع' : '📌 مهمة جديدة'}: ${p.title}${p.buses?.length ? ' (باص ' + p.buses.join('، ') + ')' : ''}${p.publish_at ? '\n🕒 موعد النشر: ' + fmtDT(p.publish_at) : ''}\nافتح غرفة العمليات:\n${appURL()}`;
  openModal(`<h2>🔔 تنبيه في قروب الإداريين</h2>
    <div class="muted">أرسل هذا التنبيه القصير في قروب الإداريين ليفتحوا التطبيق:</div>
    <div class="card body" style="margin-top:10px">${linkify(txt)}</div>
    <div class="actions"><button class="btn" data-act="copyraw" data-t="${esc(txt)}">📋 نسخ</button><a class="btn p" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">فتح الواتساب</a><button class="btn" data-act="closemodal">إغلاق</button></div>`);
}

// =====================================================================
//  التنظيم: الطاقم، العهدة، التجهيز، البرنامج، بيانات الباصات، الطريق
// =====================================================================
function vOrg() {
  const subs = [['team', '📇 دليل الفريق'], ['staff', '👥 توزيع الرحلة'], ['supplies', '🎒 العهدة'], ['prep', '🧰 التجهيز'], ['program', '🗓️ البرنامج'], ['buses', '🚌 بيانات الباصات'], ...(isSup() ? [['road', '🛣️ الطريق']] : [])];
  if (!subs.find(s => s[0] === SUB)) SUB = 'staff';
  const head = `<div class="chips" style="margin-bottom:12px">${subs.map(([k, t]) => `<button class="chip ${SUB === k ? 'on' : ''}" data-act="sub" data-v="${k}">${t}</button>`).join('')}</div>`;
  const ed = isSup();
  if (SUB === 'road') return head + vRoad();
  if (SUB === 'team') { const r = head + teamDirectory(ed); setTimeout(() => { if (teamQ) $('#teamq')?.dispatchEvent(new Event('input', { bubbles: true })); }, 0); return r; }
  if (SUB === 'staff') return head + (ed ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="staffedit">➕ إضافة</button><button class="btn" data-act="staffbulk">📋 لصق من Excel</button><button class="btn" data-act="staffcopy">📤 نسخ التوزيع كنص</button>
      ${!S.staff.length && typeof STAFF_RAJAB1 !== 'undefined' ? '<button class="btn w" data-act="staffseed">📥 تحميل توزيع رحلة رجب الأولى</button>' : ''}
      ${S.staff.some(x => x.role === 'الإداري' && x.bus_no) ? '<button class="btn" data-act="membersfromstaff">📲 إضافة إداريي الباصات للتطبيق</button>' : ''}</div>` : '') +
    `<div class="muted" style="margin:8px 2px">أي تعديل يظهر بعلامة «جديد» ويصل تنبيه للإداريين.</div>` + (S.staff.length ? staffDistribution(ed) : '<div class="empty">لم يُسجّل توزيع الطاقم بعد</div>');
  if (SUB === 'supplies') {
    const matrix = S.supplies.length ? `<div class="tbl"><table><thead><tr><th style="text-align:right">البند</th><th>الكمية</th>${buses().map(b => `<th>${b}</th>`).join('')}</tr></thead><tbody>
      ${S.supplies.map(i => `<tr><td class="t">${esc(i.name)}${i.returnable ? ' <span style="color:var(--gold)">↩</span>' : ''}${ed ? ` <a href="#" data-act="supplyedit" data-id="${i.id}">✏️</a>` : ''}</td><td style="white-space:normal">${esc(i.qty_mode === 'fixed' ? i.qty || '' : QTY_MODES[i.qty_mode])}</td>
        ${buses().map(b => { const c = check(i.id, b); return `<td class="${c?.returned ? 'y' : c?.received ? 'y' : ''}">${c?.returned ? '↩' : c?.received ? '✓' : '·'}</td>`; }).join('')}</tr>`).join('')}
      <tr class="tot"><td>المستلم</td><td></td>${buses().map(b => `<td>${S.supplies.filter(i => check(i.id, b)?.received).length}</td>`).join('')}</tr></tbody></table></div>` : '<div class="empty">لا توجد بنود عهدة — أضفها أو حمّل الخطة النموذجية</div>';
    return head + (ed ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="supplyedit">➕ بند جديد</button></div>` : '') +
      `<div class="muted" style="margin:8px 2px">✓ استلمه الإداري · ↩ سلّمه بعد الرحلة · · لم يُستلم. الكميات «بعدد المعتمرين» تُحسب من بيانات كل باص.</div>` + matrix;
  }
  if (SUB === 'prep') {
    const all = S.prep, done = all.filter(x => x.status === 'done').length, act = all.filter(x => x.status !== 'cancel').length;
    return head + `<div class="card"><div class="row"><b>مهام التجهيز قبل الرحلة</b><span class="sp"></span><span class="muted">${done}/${act}</span></div>${progressBar(done, act)}</div>` +
      (ed ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="prepedit">➕ مهمة تجهيز</button></div>` : '') +
      (all.map(x => `<div class="card ${x.status !== 'doing' ? 'done' : ''}"><div class="row"><b>${esc(x.title)}</b><span class="sp"></span><span class="badge ${PREP_ST[x.status][1]}">${PREP_ST[x.status][0]}</span></div>
        <div class="muted">${x.owner ? '👤 ' + esc(x.owner) : ''}${x.updated_by ? ' · آخر تحديث: ' + esc(x.updated_by) + ' ' + ago(x.updated_at) : ''}</div>
        ${x.note ? `<div class="body" style="color:var(--red)">${esc(x.note)}</div>` : ''}
        ${ed ? `<div class="chips" style="margin-top:8px">${Object.entries(PREP_ST).map(([k, [t]]) => `<button class="chip ${x.status === k ? 'on' : ''}" data-act="prepst" data-id="${x.id}" data-v="${k}">${t}</button>`).join('')}<button class="chip" data-act="prepedit" data-id="${x.id}">✏️</button></div>` : ''}</div>`).join('') || '<div class="empty">لا توجد مهام تجهيز</div>');
  }
  if (SUB === 'program') {
    const days = programDays();
    const picker = days.length ? programPicker() : '';
    return head + (ed ? `<div class="actions" style="margin-top:0"><button class="btn p" data-act="progbulk">📋 إضافة يوم (لصق)</button><button class="btn" data-act="progedit">➕ فقرة</button>${progDay ? `<button class="btn" data-act="progpost">📣 إنشاء رسالة نشر لهذا اليوم</button>` : ''}</div>` : '') +
      (days.length ? picker + programTable(progDay, progAud, ed) : '<div class="empty">لا يوجد برنامج بعد</div>');
  }
  if (SUB === 'buses') {
    const tot = k => buses().reduce((a, b) => a + (stat(b)[k] || 0), 0);
    return head + `<div class="kpi"><div><b>${tot('men')}</b>رجال</div><div><b>${tot('women')}</b>نساء</div><div><b>${tot('staff_m') + tot('staff_w')}</b>كادر</div><div><b>${tot('drivers')}</b>سواقين</div></div>` +
      (ed ? `<div class="card"><div class="row"><b>🚌 عدد باصات الرحلة: ${buses().length}</b><span class="sp"></span><button class="btn p s" data-act="busadd">➕ إضافة باص</button></div>
        <div class="muted" style="margin-top:4px">لحذف باص اضغط 🗑️ بجانبه. الباصات التي بعده يتأخر رقمها رقمًا واحدًا.</div></div>` + buses().map(b => busStatsForm(b, true)).join('') : `<div class="tbl"><table><thead><tr><th>باص</th><th>رجال</th><th>نساء</th><th>كادر</th><th>سواقين</th></tr></thead><tbody>${buses().map(b => { const s = stat(b); return `<tr><td>${b}</td><td>${s.men ?? '—'}</td><td>${s.women ?? '—'}</td><td>${(s.staff_m || 0) + (s.staff_w || 0)}</td><td>${s.drivers ?? '—'}</td></tr>`; }).join('')}</tbody></table></div>`);
  }
  return head;
}
const PHONE_LABELS = ['رقم آخر', 'واتساب', 'العمل', 'المنزل', 'الزوجة', 'قريب للطوارئ'];
const phoneRow = x => { const l = x.label || 'رقم آخر', opts = PHONE_LABELS.includes(l) ? PHONE_LABELS : [l, ...PHONE_LABELS];
  return `<div class="phrow"><input type="tel" data-xp dir="ltr" placeholder="05xxxxxxxx" value="${esc(x.phone ? ph(x.phone) : '')}">
  <select data-xl>${opts.map(o => `<option ${o === l ? 'selected' : ''}>${esc(o)}</option>`).join('')}<option value="__new">✏️ وصف آخر…</option></select><button type="button" class="btn s r" data-act="delphone" title="حذف الرقم">✕</button></div>`; };
const today = () => new Date().toISOString().slice(0, 10);
const csvBlob = rows => new Blob(['\ufeff' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
let RESTORE_SRC = null, LIB = [];
// تحديث المجموع مباشرة عند تحريك الأرقام، وتنبيه بأن هناك تغييرًا لم يُحفظ
document.addEventListener('change', e => {
  const sel = e.target.closest('select[data-bs]'); if (!sel) return;
  const c = sel.closest('[data-bstat]'), v = k => +($(`[data-bs=${k}]`, c).value || 0);
  $('.bstot', c).textContent = v('men') + v('women') + v('staff_m') + v('staff_w'); $('.bsdrv', c).textContent = v('drivers');
  const btn = $('[data-act=bstatsave]', c); btn.textContent = '💾 حفظ التغيير'; btn.classList.add('dirty');
});
// رفع تصميم اللجنة الإعلامية مباشرة على المنشور
document.addEventListener('change', async e => {
  const inp = e.target.closest('input[data-upfor]'); if (!inp || !inp.files.length) return;
  const p = S.posts.find(x => x.id === +inp.dataset.upfor); if (!p) return;
  const up = await uploadFiles([...inp.files]); if (!up.length) return;
  const c = Object.assign({}, p, { files: [...(p.files || []), ...up], origin: 'media', template: null });
  await act('post_save', postPayload(c, p.status), '✅ رُفع التصميم');
});
document.addEventListener('change', e => {
  const sel = e.target.closest('select[data-xl]'); if (!sel || sel.value !== '__new') return;
  const v = (prompt('اكتب وصف الرقم (مثال: رقم الأخ، رقم السعودية الثاني):') || '').trim();
  if (!v) { sel.selectedIndex = 0; return; }
  const o = document.createElement('option'); o.textContent = v; sel.insertBefore(o, sel.firstChild); sel.value = v;
});
function restoreDialog(src, staffN, otherTrip) {
  RESTORE_SRC = src;
  openModal(`<div class="row"><h2>استعادة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <div class="muted">ماذا تستعيد؟ ما تختاره يعود كما كان في النسخة تمامًا.</div>
    <label class="ck"><input type="checkbox" id="rs_people" checked><span>📇 دليل الفريق (الأسماء والأرقام والمهام)</span></label>
    ${staffN ? `<label class="ck"><input type="checkbox" id="rs_staff" ${otherTrip ? '' : 'checked'}><span>👥 توزيع الطاقم (${staffN}) إلى رحلة «${esc(S.trip.name)}»${otherTrip ? ' — ⚠️ النسخة من رحلة أخرى' : ''}</span></label>` : ''}
    <div class="actions"><button class="btn p" data-act="dorestore">استعادة</button></div>`);
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'restorefile' || !e.target.files[0]) return;
  try { const data = JSON.parse(await e.target.files[0].text()); e.target.value = '';
    if (!Array.isArray(data.people)) throw new Error('هذا ليس ملف نسخة احتياطية من التطبيق');
    restoreDialog({ data }, (data.staff || []).length, data.trip_id && data.trip_id !== S.trip.id);
  } catch (err) { toast(err.message || 'تعذّر قراءة الملف', true); }
});
function teamDirectory(editable) {
  const ppl = (S.people || []);
  const inTrip = p => S.staff.filter(x => x.person_id === p.id || x.name === p.name).map(x => x.bus_no ? `باص ${x.bus_no} — ${x.role}` : (x.grp === 'المسؤوليات' ? x.role : `${x.grp}: ${x.role}`));
  const cats = PEOPLE_CATS.filter(c => ppl.some(p => p.category === c)).concat([...new Set(ppl.map(p => p.category))].filter(c => !PEOPLE_CATS.includes(c)));
  const noPhone = ppl.filter(p => !p.phone).length;
  return `<div class="card"><div class="row"><b>📇 دليل الفريق الدائم</b><span class="sp"></span><span class="muted">${ppl.length} شخص${noPhone ? ` · <span style="color:var(--amb)">${noPhone} بلا رقم</span>` : ''}</span></div>
      <div class="muted" style="margin-top:4px">يبقى لكل الرحلات. التوزيع على الباصات يختلف من رحلة لأخرى، والأسماء والأرقام والمهام الدائمة تُحفظ هنا مرة واحدة.</div>
      <input type="search" id="teamq" placeholder="🔎 بحث بالاسم أو الرقم أو المهمة" value="${esc(teamQ)}" style="margin-top:10px">
      <div class="chips" style="margin-top:8px"><button class="chip ${!teamCat ? 'on' : ''}" data-act="teamcat" data-v="">الكل</button>${cats.map(c => `<button class="chip ${teamCat === c ? 'on' : ''}" data-act="teamcat" data-v="${esc(c)}">${esc(c)} (${ppl.filter(p => p.category === c).length})</button>`).join('')}</div>
      ${editable ? `<div class="actions"><button class="btn p s" data-act="personedit">➕ شخص</button><button class="btn s" data-act="peoplebulk">📋 لصق قائمة</button>${typeof TEAM_DIRECTORY !== 'undefined' && !ppl.length ? `<button class="btn w s" data-act="peopleseed">📥 تحميل فريق رحلة رجب الأولى (${TEAM_DIRECTORY.length})</button>` : ''}<button class="btn s" data-act="exportpeople">📊 تصدير Excel</button><button class="btn s" data-act="snaps">🛟 نقاط الاستعادة</button></div>` : ''}</div>
    ${cats.filter(c => !teamCat || c === teamCat).map(c => `<div class="sec"><h2>${esc(c)}</h2></div><div class="card" style="padding:6px 12px">${ppl.filter(p => p.category === c).map(p => {
      const t = inTrip(p), xs = extraPhones(p).length;
      return `<div class="srow person" data-q="${esc((p.name + ' ' + (p.phone || '') + ' ' + extraPhones(p).map(x => x.phone + ' ' + (x.label || '')).join(' ') + ' ' + (p.tasks || '') + ' ' + t.join(' ')).toLowerCase())}"><div class="sp">
        <b>${esc(p.name)}</b>${p.phone && !xs ? ` <span class="muted" dir="ltr">${esc(ph(p.phone))}</span>` : !p.phone ? ' <span class="badge b-amb">بلا رقم</span>' : ''}
        ${p.tasks ? `<div class="muted" style="font-size:13px">🗂️ ${esc(p.tasks)}</div>` : ''}
        ${xs ? `<div class="phl-box">${p.phone ? phLine('📞', 'الأساسي', p.phone) : ''}${extraPhones(p).map(x => phLine('📱', x.label || 'رقم آخر', x.phone)).join('')}</div>` : ''}
        ${t.length ? `<div style="font-size:13px;color:var(--g)">🚌 في هذه الرحلة: ${esc(t.join(' · '))}</div>` : ''}
        ${p.notes && editable ? `<div class="muted" style="font-size:12.5px;color:var(--amb)">⚠️ ${esc(p.notes)}</div>` : ''}</div>
        ${xs ? '' : callBtns(p.phone)}${editable ? `<button class="btn s" data-act="personedit" data-id="${p.id}">✏️</button>` : ''}</div>`; }).join('')}</div>`).join('') || '<div class="empty">الدليل فارغ</div>'}`;
}
document.addEventListener('input', e => {
  if (e.target.id !== 'teamq') return;
  teamQ = e.target.value.trim().toLowerCase();
  $$('.person').forEach(r => r.style.display = !teamQ || r.dataset.q.includes(teamQ) ? '' : 'none');
});
function staffAsText() {
  let t = `👥 توزيع الطاقم — ${S.trip.name}\n`;
  buses().forEach(b => { const l = S.staff.filter(x => x.bus_no === b); if (!l.length) return; t += `\n🚌 باص ${b}\n` + l.map(x => `- ${x.role}: ${x.name}${staffPhone(x) ? ' ' + ph(staffPhone(x)) : ''}`).join('\n') + '\n'; });
  const g = {}; S.staff.filter(x => x.bus_no == null).forEach(x => (g[x.grp || 'أخرى'] = g[x.grp || 'أخرى'] || []).push(x));
  Object.entries(g).forEach(([k, l]) => { t += `\n▪️ ${k}\n` + l.map(x => `- ${x.role}: ${x.name}`).join('\n') + '\n'; });
  return t;
}

// =====================================================================
//  المشرف: الإعداد
// =====================================================================
function vSettings() {
  const t = S.trip, byRole = r => S.members.filter(m => m.role === r), others = TRIPS.filter(x => x.id !== t.id);
  const rep = t.report_key ? new URL('report.html?k=' + t.report_key, appURL()).href : '';
  const season = S.season_key ? new URL('report.html?s=' + S.season_key, appURL()).href : '';
  return `
  <div class="card"><h3>🧭 الرحلة</h3>
    <label class="f">اسم الرحلة</label><input type="text" id="t_name" value="${esc(t.name)}">
    <div class="row"><div class="sp"><label class="f">من</label><input type="date" id="t_from" value="${esc(t.start_date || '')}"></div><div class="sp"><label class="f">إلى</label><input type="date" id="t_to" value="${esc(t.end_date || '')}"></div>
    <div style="width:110px"><label class="f">الحافلات</label><input type="number" id="t_bus" value="${t.bus_count}" min="1" max="40"></div></div>
    <label class="ck"><input type="checkbox" id="t_active" ${t.active ? 'checked' : ''}><span>رحلة نشطة</span></label>
    <div class="actions"><button class="btn p" data-act="tripsave">حفظ</button></div></div>

  <div class="card"><h3>📈 روابط تقارير الإدارة (بدون دخول)</h3>
    <div class="muted">من يملك الرابط يرى الإحصائيات والرسوم البيانية فقط، بدون أرقام جوالات.</div>
    <label class="f">تقرير هذه الرحلة</label><div class="body" dir="ltr" style="text-align:left;font-size:13px;word-break:break-all">${esc(rep)}</div>
    <div class="actions"><button class="btn s" data-act="copyraw" data-t="${esc(rep)}">📋 نسخ</button><a class="btn s" href="${esc(rep)}" target="_blank" rel="noopener">فتح</a><button class="btn s r" data-act="reprotate">تغيير الرابط</button></div>
    ${season ? `<label class="f">تقرير الموسم (كل الرحلات)</label><div class="body" dir="ltr" style="text-align:left;font-size:13px;word-break:break-all">${esc(season)}</div>
    <div class="actions"><button class="btn s" data-act="copyraw" data-t="${esc(season)}">📋 نسخ</button><a class="btn s" href="${esc(season)}" target="_blank" rel="noopener">فتح</a><button class="btn s r" data-act="reprotate" data-season="1">تغيير الرابط</button></div>` : ''}</div>

  <div class="card"><h3>👥 فريق الرحلة في التطبيق</h3>
    ${['supervisor', 'admin', 'meals', 'viewer'].map(r => byRole(r).length ? `<div class="muted" style="margin-top:10px;font-weight:700">${ROLES[r]}</div>` + byRole(r).map(m => `<div class="srow"><div class="sp"><b>${esc(m.name)}</b>${m.bus_no ? ` <span class="badge b-gray">باص ${m.bus_no}</span>` : ''}${m.has_pin ? ' <span class="badge b-gray">🔒</span>' : ''}<div class="muted" dir="ltr" style="text-align:right">0${esc(m.phone)}</div></div><button class="btn s" data-act="memedit" data-id="${m.id}">✏️</button><button class="btn s r" data-act="memdel" data-id="${m.id}">✕</button></div>`).join('') : '').join('')}
    <div class="actions"><button class="btn p" data-act="memedit">➕ إضافة شخص</button><button class="btn" data-act="membulk">📋 إضافة مجموعة</button></div></div>

  <div class="card"><h3>🛟 النسخ الاحتياطي ونقاط الاستعادة</h3>
    <div class="muted">يحفظ التطبيق نقطة استعادة تلقائيًا كل يوم، وقبل أي لصق جماعي أو حذف باص أو إزالة من الدليل أو استعادة. ولك أن تنزّل نسخة كاملة على جهازك.</div>
    <div class="actions"><button class="btn p" data-act="backupall">💾 تنزيل نسخة كاملة</button><button class="btn" data-act="snaps">🛟 نقاط الاستعادة</button><button class="btn" data-act="snapmake">📸 حفظ نقطة الآن</button></div>
    <div class="actions" style="margin-top:6px"><button class="btn s" data-act="exportpeople">📊 دليل الفريق (Excel)</button><button class="btn s" data-act="exportstaff">📊 توزيع هذه الرحلة (Excel)</button><label class="btn s" style="cursor:pointer">📤 استعادة من ملف<input type="file" id="restorefile" accept=".json,application/json" hidden></label></div></div>

  ${!(S.posts.length || S.supplies.length || S.prep.length) ? `<div class="card"><h3>📥 الخطة النموذجية لرحلة العمرة</h3>
    <div class="muted">${PLAN_POSTS.length} رسالة ومهمة موزعة على مراحل الرحلة، و${PLAN_SUPPLIES.length} بند عهدة، و${PLAN_PREP.length} مهمة تجهيز، والمرجع، والبرنامج اليومي. تُحمَّل الرسائل كمسودات.</div>
    <div class="actions"><button class="btn w" data-act="seedplan">تحميل الخطة لهذه الرحلة</button></div></div>` : ''}

  ${others.length ? `<div class="card"><h3>⧉ النسخ من رحلة سابقة</h3>
    <select id="cp_from">${others.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    ${[['cp_mem', 'فريق الرحلة في التطبيق', 1], ['cp_info', 'المرجع', 1], ['cp_stops', 'محطات الوجبات', 1], ['cp_sup', 'بنود العهدة', 1], ['cp_prep', 'مهام التجهيز (تبدأ من جديد)', 1], ['cp_prog', 'البرنامج اليومي', 1], ['cp_staff', 'توزيع الطاقم', 0], ['cp_posts', 'الرسائل (كمسودات)', 1]]
      .map(([id, t, on]) => `<label class="ck"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${t}</span></label>`).join('')}
    <div class="actions"><button class="btn p" data-act="tripcopy">نسخ إلى هذه الرحلة</button></div></div>` : ''}

  <div class="card"><h3>📲 رابط التطبيق</h3><div class="body" dir="ltr" style="text-align:left">${esc(appURL())}</div>
    <div class="actions"><button class="btn" data-act="copyraw" data-t="${esc(appURL())}">📋 نسخ الرابط</button><button class="btn" data-act="notif">🔔 تفعيل الإشعارات</button></div>
    <div class="muted">للآيفون: افتح الرابط في Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية» حتى تعمل الإشعارات.</div></div>
  <div class="actions"><button class="btn" data-act="trippick">⇄ رحلة أخرى / رحلة جديدة</button><button class="btn r" data-act="logout">تسجيل الخروج</button></div>`;
}
const busOfName = n => S.staff.find(x => x.name === n && x.bus_no && x.role !== 'سير الرحلة')?.bus_no;
function pplDatalist() { return `<datalist id="ppl_list">${(S.people || []).map(p => { const b = busOfName(p.name); return `<option value="${esc(p.name)}">${b ? '🚌 في باص ' + b + ' · ' : ''}${esc(p.category)}${p.phone ? ' · ' + ph(p.phone) : ''}</option>`; }).join('')}</datalist>`; }
// نقل شخص بين الحافلات من القائمة بجانب اسمه
document.addEventListener('change', async e => {
  const sel = e.target.closest('select[data-move]'); if (!sel) return;
  const x = S.staff.find(s => s.id === +sel.dataset.move); if (!x) return;
  const to = sel.value;
  if (!to && !confirm(`إخراج «${x.name}» من الحافلة ونقله إلى الخدمات المساندة؟`)) { sel.value = x.bus_no; return; }
  await act('staff_move', { id: x.id, staff_bus: to }, to ? `نُقل «${x.name}» إلى باص ${to}` : 'أُخرج من الحافلة');
});
// تعبئة الرقم تلقائيًا عند اختيار اسم من الدليل
document.addEventListener('change', e => {
  const map = { st_name: 'st_phone', m_name: 'm_phone' };
  if (!map[e.target.id]) return;
  const p = (S.people || []).find(x => x.name === e.target.value.trim());
  const t = $('#' + map[e.target.id]);
  if (p && p.phone && t && !t.value) t.value = ph(p.phone);
  if (p && e.target.id === 'm_name' && $('#m_role') && p.category === 'إداري باص') $('#m_role').value = 'admin';
  if (e.target.id === 'st_name' || e.target.id === 'st_unit') staffWarn();
});
function staffWarn() {
  const w = $('#st_warn'); if (!w) return;
  const name = $('#st_name').value.trim(), unit = $('#st_unit').value, b = busOfName(name), id = +($('[data-act=staffsave]')?.dataset.id || 0);
  const self = S.staff.find(x => x.id === id);
  const clash = b && unit.startsWith('bus:') && !(self && self.name === name && self.bus_no === b) && +unit.slice(4) !== b;
  w.innerHTML = clash ? `⚠️ «${esc(name)}» مسجّل في باص ${b}. لتغيير باصه استخدم قائمة النقل 🚌 بجانب اسمه.` : (b && !unit.startsWith('bus:') ? `ℹ️ «${esc(name)}» في باص ${b}، ويمكن إضافته هنا لمهمة إضافية.` : '');
}
function memberForm(m) {
  m = m || { role: 'admin' };
  openModal(`<div class="row"><h2>${m.id ? 'تعديل' : 'إضافة'} شخص</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <label class="f">الاسم</label><input type="text" id="m_name" value="${esc(m.name || '')}" list="ppl_list" autocomplete="off">${pplDatalist()}
    <label class="f">رقم الجوال</label><input type="tel" id="m_phone" value="${m.phone ? '0' + esc(m.phone) : ''}" placeholder="05xxxxxxxx" dir="ltr">
    <label class="f">الدور</label><select id="m_role">${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${m.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <label class="f">رقم الباص (للإداري)</label><select id="m_bus"><option value="">—</option>${buses().map(b => `<option ${m.bus_no === b ? 'selected' : ''}>${b}</option>`).join('')}</select>
    <label class="f">رمز سري (اختياري — يُنصح به للمشرفين)</label><input type="tel" id="m_pin" value="${esc(m.pin || '')}" inputmode="numeric">
    ${!m.id && GLOBAL_SUP ? `<label class="ck"><input type="checkbox" id="m_global"><span>مشرف عام لكل الرحلات</span></label>` : ''}
    <div class="actions"><button class="btn p" data-act="memsave" data-id="${m.id || ''}">حفظ</button></div>`);
}

// ---------------- نافذة منبثقة ----------------
function openModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.add('open'); }
function closeModal() {
  $('#modal').classList.remove('open'); $('#sheet').innerHTML = ''; CMP = null;
  if (pendingRender) { pendingRender = false; $('#pending').style.display = 'none'; render(); }
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
const field = (label, id, val, type = 'text', extra = '') => `<label class="f">${label}</label><input type="${type}" id="${id}" value="${esc(val ?? '')}" ${extra}>`;
const parseRows = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => l.split(/\t|\s*\|\s*|،\s*|,\s*/).map(x => x.trim()));

// =====================================================================
//  الأزرار
// =====================================================================
const A = {
  login: doLogin,
  logout: () => logout(),
  tab: el => { TAB = el.dataset.tab; render(); window.scrollTo(0, 0); },
  sub: el => { SUB = el.dataset.v; render(); },
  trippick: () => chooseTrip(true),
  entertrip: el => enterTrip(+el.dataset.id),
  applypending: () => { pendingRender = false; $('#pending').style.display = 'none'; render(); },
  newtrip: async () => {
    const name = $('#ntname').value.trim(); if (!name) return toast('اكتب اسم الرحلة', true);
    try { const r = await api('trip_save', { trip_id: null, name, start_date: $('#ntfrom').value, end_date: $('#ntto').value, bus_count: $('#ntbus').value }); toast('أُنشئت الرحلة'); TRIPS = (await api('trips')).trips; await enterTrip(r.id); TAB = 'settings'; render(); } catch (e) { toast(e.message, true); }
  },
  notif: async () => {
    if (!('Notification' in window)) return toast('المتصفح لا يدعم الإشعارات. على الآيفون أضف التطبيق للشاشة الرئيسية أولًا.', true);
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'تم تفعيل الإشعارات' : 'لم يتم السماح بالإشعارات', p !== 'granted');
  },
  respond: async el => {
    const card = el.closest('[data-post]'), id = +el.dataset.id, st = el.dataset.st;
    const checks = $$('[data-ck]', card).filter(x => x.checked).map(x => +x.dataset.ck);
    const vals = {}; $$('[data-cf]', card).forEach(x => { if (x.value !== '') vals[x.dataset.cf] = +x.value; });
    const note = $('[data-note]', card)?.value || '';
    const p = S.posts.find(x => x.id === id);
    if (st === 'done' && p.checklist?.length && checks.length < p.checklist.length && !confirm('لم تؤشّر على كل البنود. تأكيد الإنجاز؟')) return;
    if (st === 'issue' && !note.trim()) { toast('اكتب الملاحظة أولًا', true); $('[data-note]', card)?.focus(); return; }
    // أعداد الباص تُعدّل من «باصي» فقط، وتُرفق بالرد كما هي
    (p.count_fields || []).forEach(f => { const k = STAT_MAP[f]; if (k && stat(myBus())[k] != null) vals[f] = stat(myBus())[k]; });
    act('respond', { post_id: id, status: st, checks, vals, note }, st === 'clear' ? 'تم التراجع' : st === 'issue' ? 'أُرسلت الملاحظة للمشرف' : 'تم ✅');
  },
  pubmark: el => {
    const id = +el.dataset.id, g = el.dataset.g, p = S.posts.find(x => x.id === id), r = resp(id, myBus());
    const vals = Object.assign({}, r?.vals || {}); vals[g] = !vals[g];
    const all = groupsOf(p).every(x => vals[x]);
    act('respond', { post_id: id, status: all ? 'done' : 'seen', vals, checks: [] }, vals[g] ? 'سُجّل النشر في ' + GROUPS[g] : 'أُلغي التسجيل');
  },
  share: el => sharePost(S.posts.find(x => x.id === +el.dataset.id)),
  copy: el => copyText(shareText(S.posts.find(x => x.id === +el.dataset.id))),
  copyraw: el => copyText(el.dataset.t),
  dl: async el => { const p = S.posts.find(x => x.id === +el.dataset.id); downloadBlob((await cardBlob(p)).blob, `khalaf-${p.id}.jpg`); },
  fileopen: async el => {
    try { const f = await getFile(+el.dataset.id);
      if (/image|pdf|audio/.test(f.mime)) window.open(f.url, '_blank'); else downloadBlob(f.blob, f.name);
    } catch (e) { toast(e.message, true); }
  },
  iconshare: async el => {
    const b = +el.dataset.b, g = el.dataset.g, k = 'bus' + b + g;
    if (!imgCache[k]) { const c = document.createElement('canvas'); await drawBusIcon(c, b, g); imgCache[k] = { blob: await cardToBlob(c, 'image/png') }; }
    const file = new File([imgCache[k].blob], `باص-${b}-${g === 'men' ? 'رجال' : 'نساء'}.png`, { type: 'image/png' });
    try { if (!(await shareFiles([file]))) downloadBlob(file, file.name); } catch (e) { downloadBlob(file, file.name); }
  },
  roadbus: el => { roadBus = +el.dataset.b; render(); },
  event: async el => {
    if (el.classList.contains('sending')) return;
    const k = el.dataset.k, b = +el.dataset.b, label = EVENTS.find(e => e.k === k)?.t; let note = '';
    const last = S.events.find(x => x.bus_no === b && x.kind === k);
    if (last && k !== 'delay' && Date.now() - new Date(last.created_at) < 30 * 60000 && !confirm(`سجّلت «${label}» ${ago(last.created_at)}. تسجيلها مرة أخرى؟`)) return;
    if (k === 'delay') { note = prompt('اكتب سبب العطل أو التأخير ومدته المتوقعة:') || ''; if (!note) return; }
    el.classList.add('sending'); el.disabled = true;
    el.querySelector('.tap')?.remove();
    const small = el.querySelector('small') || el.appendChild(document.createElement('small'));
    small.textContent = '⏳ جارٍ التسجيل…';
    if (navigator.vibrate) navigator.vibrate(30);
    const ok = await act('event', { kind: k, note, bus_no: b });
    if (ok) { toast(`✅ سُجّل: ${label}`); if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
      const nb = document.querySelector(`.ev[data-k="${k}"][data-b="${b}"]`); if (nb) { nb.classList.add('flash'); setTimeout(() => nb.classList.remove('flash'), 950); } }
    else { el.classList.remove('sending'); el.disabled = false; small.textContent = '⚠️ لم يُسجّل، حاول مرة أخرى'; }
  },
  evdel: (el, e) => { e.preventDefault(); act('event_delete', { id: +el.dataset.id }, 'حُذف'); },
  mealcount: el => { const c = el.closest('[data-stop]'); act('meal_count', { stop_id: +el.dataset.s, requested: $('[data-req]', c).value, bus_no: +el.dataset.b }, 'حُفظ العدد'); },
  mealeta: el => act('meal_eta', { stop_id: +el.dataset.s, eta: el.dataset.eta, bus_no: +el.dataset.b }, 'أُبلغ فريق الوجبات'),
  mealrecv: el => { const c = el.closest('[data-stop]'); const v = $('[data-del]', c).value; if (v === '') return toast('اكتب عدد الوجبات المستلمة', true); act('meal_receive', { stop_id: +el.dataset.s, delivered: v, note: $('[data-dnote]', c).value, bus_no: +el.dataset.b }, 'سُجّل الاستلام'); },
  mealready: el => act('meal_ready', { stop_id: +el.dataset.s, target_bus: +el.dataset.b, ready: el.dataset.v === '1' }),
  ritem: el => { $('#ritem').value = el.dataset.v; $$('#ritems .chip').forEach(x => x.classList.toggle('on', x === el)); },
  report: () => { const item = $('#ritem').value.trim(); if (!item) return toast('اختر البند أو اكتبه', true); act('report', { item, qty: $('#rqty').value, note: $('#rnote').value }, 'أُرسل البلاغ'); },
  resolve: el => act('report_resolve', { id: +el.dataset.id }, 'تم التحديث'),
  busadd: async () => { const n = buses().length + 1; if (await act('bus_add', {}, `أُضيف باص ${n}`)) { /* refreshed */ } },
  busdel: async el => {
    const b = +el.dataset.b, n = buses().length;
    const st = S.staff.filter(x => x.bus_no === b).length, ev = S.events.filter(x => x.bus_no === b).length;
    const msg = [`حذف باص ${b}؟`,
      st ? `• طاقمه (${st}) ينتقل إلى «بدون باص» لتوزّعه من جديد.` : '',
      ev ? `• تُحذف سجلات الطريق والردود والوجبات والعهدة الخاصة به.` : '• تُحذف ردوده وبياناته إن وجدت.',
      b < n ? `• الباصات ${b + 1}–${n} تصبح ${b}–${n - 1}.` : ''].filter(Boolean).join('\n');
    if (!confirm(msg)) return;
    if (b < n && !confirm(`تأكيد: أرقام الباصات بعد ${b} ستتغيّر. متابعة؟`)) return;
    await act('bus_delete', { bus: b }, `حُذف باص ${b}`);
  },
  bstatsave: el => {
    const c = el.closest('[data-bstat]'), d = { bus_no: +el.dataset.b };
    $$('[data-bs]', c).forEach(x => d[x.dataset.bs] = x.value);
    act('bus_stats_save', d).then(r => { if (r) toast(`✅ حُفظت الأعداد (${r.total})${r.meals_updated ? ` وتحدّثت وجبات ${r.meals_updated} محطة` : ''}${S.supplies.some(i => !['fixed', 'none'].includes(i.qty_mode)) ? ' والعهدة' : ''}`); });
  },
  supply: el => {
    const id = +el.dataset.id, b = +el.dataset.b, f = el.dataset.f, c = check(id, b) || {};
    const d = { item_id: id, bus_no: b, received: !!c.received, returned: !!c.returned, recv_qty: c.recv_qty, note: c.note };
    d[f] = !d[f]; if (f === 'returned' && d.returned) d.received = true;
    act('supply_check', d);
  },
  supplyall: async el => {
    const b = +el.dataset.b, f = el.dataset.f;
    if (!confirm(f === 'received' ? 'تأكيد استلام كل البنود؟' : 'تأكيد تسليم كل البنود المسترجعة؟')) return;
    const items = S.supplies.filter(i => f === 'received' ? !check(i.id, b)?.received : (i.returnable && !check(i.id, b)?.returned));
    for (const i of items) { const c = check(i.id, b) || {}; try { await api('supply_check', { item_id: i.id, bus_no: b, received: true, returned: f === 'returned' ? true : !!c.returned }); } catch (e) {} }
    toast('تم'); refresh(true);
  },
  // المشرف — الرسائل
  pfilter: el => { postFilter = el.dataset.v; render(); },
  phase: el => { const v = el.dataset.v; openPhases.has(v) ? openPhases.delete(v) : openPhases.add(v); render(); },
  compose: el => openComposer(el.dataset.id ? +el.dataset.id : null, el.dataset.copy === '1'),
  ckind: el => { readComposer(); CMP.kind = el.dataset.v; if (CMP.kind === 'publish' && CMP.audience === 'admins') CMP.audience = 'both'; if (CMP.kind === 'publish' && !CMP.id && CMP.origin === 'text' && !CMP.files.length) CMP.origin = 'media'; renderComposer(); },
  caud: el => { readComposer(); CMP.audience = el.dataset.v; renderComposer(); },
  cbus: el => { readComposer(); const v = el.dataset.v; if (v === 'all') CMP.buses = []; else { const b = +v; CMP.buses = CMP.buses.includes(b) ? CMP.buses.filter(x => x !== b) : [...CMP.buses, b].sort((a, c) => a - c); } renderComposer(); },
  tolib: async el => { if (confirm('حفظ هذا المنشور في المكتبة الثابتة ليُستخدم في كل رحلة؟')) await act('lib_save', { post_id: +el.dataset.id }, '⭐ حُفظ في المكتبة الثابتة'); },
  library: async () => {
    let r; try { r = await api('lib_list', {}); } catch (e) { return toast(e.message, true); }
    LIB = r.list;
    const ph = {}; LIB.forEach(l => (ph[l.phase || 'أخرى'] = ph[l.phase || 'أخرى'] || []).push(l));
    openModal(`<div class="row"><h2>📚 المكتبة الثابتة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      <div class="muted">منشورات ومهام تتكرر كل رحلة. اختر ما تريد وأضفه لهذه الرحلة كمسودات، ثم اعتمده في وقته. لإضافة منشور للمكتبة: «⭐ للمكتبة» على أي رسالة.</div>
      ${LIB.length ? `<div class="actions"><button class="btn s" data-act="libpickall">☑️ تحديد غير المضاف</button></div>` + Object.entries(ph).map(([k, l]) => `<div class="sec"><h2>${esc(k)}</h2></div><div class="card" style="padding:4px 12px">${l.map(x => `<div class="srow">
        <label class="ck" style="border:0;flex:1;padding:4px 0"><input type="checkbox" data-lib="${x.id}" ${x.in_trip ? 'disabled' : ''}><span><b>${esc(x.title)}</b> <span class="muted" style="font-size:12.5px">${KINDS[x.kind] || ''}${x.files?.some(isVisual) ? ' · 🖼️ تصميم' : x.template ? ' · 🎨 بطاقة' : ''}${x.in_trip ? ' · ✓ موجودة في الرحلة' : ''}</span></span></label>
        <button class="btn s r" data-act="libdel" data-id="${x.id}" title="حذف من المكتبة">🗑️</button></div>`).join('')}</div>`).join('') +
        `<div class="actions"><button class="btn p" data-act="libadd">➕ إضافة المحدد لهذه الرحلة</button></div>` : '<div class="empty">المكتبة فارغة — اضغط «⭐ للمكتبة» على المنشورات الثابتة</div>'}`);
  },
  libpickall: () => $$('input[data-lib]:not(:disabled)').forEach(x => x.checked = true),
  libadd: async () => {
    const ids = $$('input[data-lib]:checked').map(x => +x.dataset.lib);
    if (!ids.length) return toast('اختر منشورًا واحدًا على الأقل', true);
    const r = await act('lib_add', { ids });
    if (r) { closeModal(); toast(`أُضيف ${r.added} كمسودات — راجعها واعتمدها`); postFilter = 'draft'; TAB = 'posts'; render(); }
  },
  libdel: async el => { if (confirm('حذف هذا المنشور من المكتبة؟ (لا يُحذف من الرحلات)') && await act('lib_delete', { id: +el.dataset.id }, 'حُذف من المكتبة')) A.library(); },
  corigin: el => { readComposer(); CMP.origin = el.dataset.v; if (CMP.origin === 'card') { if (!CMP.template) CMP.template = 'notice'; } else CMP.template = null; renderComposer(); },
  ctpl: el => { readComposer(); CMP.template = el.dataset.v || null; if (CMP.template === 'program' && !CMP.card.day) CMP.card.day = programDays()[0]; renderComposer(); },
  ccf: (el, e) => { e?.preventDefault(); readComposer(); const f = el.dataset.v; CMP.count_fields = CMP.count_fields.includes(f) ? CMP.count_fields.filter(x => x !== f) : [...CMP.count_fields, f]; renderComposer(); },
  ccfadd: () => { readComposer(); const f = $('#c_cfnew').value.trim(); if (f && !CMP.count_fields.includes(f)) CMP.count_fields.push(f); renderComposer(); },
  cfiledel: (el, e) => { e.preventDefault(); readComposer(); CMP.files.splice(+el.dataset.i, 1); renderComposer(); },
  csave: el => saveComposer(el.dataset.v),
  closemodal: () => closeModal(),
  pstatus: el => act('post_status', { id: +el.dataset.id, status: el.dataset.v }, el.dataset.v === 'approved' ? 'اعتُمدت' : el.dataset.v === 'archived' ? 'أُلغيت' : 'أُعيدت كمسودة').then(ok => { if (ok && el.dataset.v === 'approved') alertAdmins(+el.dataset.id); }),
  pdel: el => { if (confirm('حذف الرسالة نهائيًا مع ردود الإداريين عليها؟')) act('post_delete', { id: +el.dataset.id }, 'حُذفت'); },
  alertadmins: el => alertAdmins(+el.dataset.id),
  seedplan: async () => {
    const has = S.posts.length || S.supplies.length || S.prep.length;
    if (!confirm(has ? 'هذه الرحلة فيها بيانات. ستُضاف الخطة النموذجية فوقها (قد يتكرر بعضها). متابعة؟' : 'تحميل الخطة النموذجية لرحلة العمرة لهذه الرحلة؟')) return;
    const r = await act('seed', UMRAH_PLAN, 'حُمّلت الخطة — راجع الرسائل واعتمدها مرحلة بمرحلة');
    if (r) { TAB = 'posts'; postFilter = 'all'; render(); }
  },
  // التنظيم
  staffedit: el => {
    const x = el.dataset.id ? S.staff.find(s => s.id === +el.dataset.id) : { bus_no: el.dataset.bus ? +el.dataset.bus : null, grp: el.dataset.grp || (el.dataset.bus ? null : 'الخدمات المساندة') };
    const isBus = x.bus_no != null;
    openModal(`<div class="row"><h2>${x.id ? 'تعديل' : 'إضافة'} في توزيع الطاقم</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      <label class="f">القسم</label><select id="st_unit">${buses().map(b => `<option value="bus:${b}" ${x.bus_no === b ? 'selected' : ''}>باص ${b}</option>`).join('')}
        ${[...new Set(['الخدمات المساندة', 'المسؤوليات', ...S.staff.filter(s => s.grp).map(s => s.grp)])].map(g => `<option value="grp:${esc(g)}" ${!isBus && x.grp === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
      <label class="f">الدور / المهمة</label><input type="text" id="st_role" list="st_roles" value="${esc(x.role || '')}"><datalist id="st_roles">${[...STAFF_ROLES, ...SERVICES].map(r => `<option>${r}</option>`).join('')}</datalist>
      ${field('الاسم (اختر من دليل الفريق أو اكتب اسمًا جديدًا)', 'st_name', x.name, 'text', 'list="ppl_list" autocomplete="off"')}${pplDatalist()}${field('الجوال', 'st_phone', ph(staffPhone(x) || ''), 'tel', 'dir="ltr"')}
      <div id="st_warn" style="color:var(--amb);font-size:14px;margin-top:6px"></div>
      <div class="muted">الشخص الواحد في حافلة واحدة فقط، ويمكن أن تكون له مهام إضافية في الخدمات المساندة والمسؤوليات. الاسم الجديد يُضاف تلقائيًا لدليل الفريق.</div>
      <div class="actions"><button class="btn p" data-act="staffsave" data-id="${x.id || ''}">حفظ</button>${x.id ? `<button class="btn r" data-act="staffdel" data-id="${x.id}">حذف</button>` : ''}</div>`);
  },
  staffsave: async el => {
    const [k, v] = $('#st_unit').value.split(':');
    const d = { id: el.dataset.id || null, staff_bus: k === 'bus' ? v : '', grp: k === 'grp' ? v : '', role: $('#st_role').value.trim(), name: $('#st_name').value.trim(), phone: $('#st_phone').value.trim() };
    if (!d.role || !d.name) return toast('الدور والاسم مطلوبان', true);
    if (await act('staff_save', d, 'حُفظ')) closeModal();
  },
  staffdel: async el => { if (confirm('حذف؟') && await act('staff_delete', { id: +el.dataset.id }, 'حُذف')) closeModal(); },
  staffbulk: () => openModal(`<div class="row"><h2>لصق توزيع الطاقم</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <div class="muted">سطر لكل شخص: <b>القسم | الدور | الاسم | الجوال</b>. القسم رقم الباص أو اسم المجموعة (مثل: الخدمات المساندة، المسؤوليات). يمكن النسخ من Excel مباشرة.</div>
    <textarea id="sbulk" style="min-height:220px" placeholder="1 | الإداري | توفيق المطوع | 0500155187&#10;1 | المرشد / الشيخ | الشيخ مرتضى العبدالكريم | 0546605111&#10;الخدمات المساندة | التفويج | ياسر الصالح&#10;المسؤوليات | الإشراف العام والمتابعة | حبيب ناصر الخلف"></textarea>
    <label class="ck"><input type="checkbox" id="sreplace"><span>استبدال التوزيع الحالي بالكامل (إصدار جديد)</span></label>
    <div class="actions"><button class="btn p" data-act="staffbulksave">إضافة</button></div>`),
  staffbulksave: async () => {
    const rows = parseRows($('#sbulk').value).map(([u, r, n, ph]) => ({ bus_no: /^\d+$/.test(u || '') ? u : '', grp: /^\d+$/.test(u || '') ? '' : (u || 'أخرى'), role: r, name: n, phone: ph || '' })).filter(r => r.role && r.name);
    if (!rows.length) return toast('لم أجد أسطرًا صالحة', true);
    const r = await act('staff_bulk', { rows, replace: $('#sreplace').checked });
    if (r) { closeModal(); toast(`أُضيف ${r.added}`); if (r.skipped?.length) toast('لم يُكرَّر (موجود في حافلة أخرى أو مكرر): ' + r.skipped.join('، '), true); }
  },
  staffcopy: () => copyText(staffAsText()),
  teamcat: el => { teamCat = el.dataset.v; render(); },
  staffseed: async () => {
    if (!confirm('تحميل توزيع الطاقم كما في «الإصدار الرابع» لرحلة رجب الأولى؟ يمكنك تعديله بعدها.')) return;
    if (typeof TEAM_DIRECTORY !== 'undefined' && !(S.people || []).length) await api('people_bulk', { rows: TEAM_DIRECTORY });
    const r = await act('staff_bulk', { rows: STAFF_RAJAB1 });
    if (r) { toast(`حُمّل التوزيع (${r.added})`); if (r.skipped?.length) toast('لم يُكرَّر: ' + r.skipped.join('، '), true); }
  },
  membersfromstaff: async () => {
    if (!confirm('إضافة كل «إداري» في توزيع الباصات كمستخدم في التطبيق برقم جواله؟')) return;
    const r = await act('members_from_staff', {}, 'أُضيف إداريو الباصات للتطبيق');
    if (r && r.missing?.length) toast('بدون رقم جوال (أكمله من دليل الفريق): ' + r.missing.join('، '), true);
  },
  peopleseed: async () => {
    if (!confirm(`تحميل ${TEAM_DIRECTORY.length} شخصًا من أوراق رحلة رجب الأولى؟ تُضاف الأسماء غير الموجودة فقط، ولا يتغيّر شيء مما عدّلته.`)) return;
    const r = await act('people_bulk', { rows: TEAM_DIRECTORY, mode: 'seed' });
    if (r) toast(`أُضيف ${r.added} — والموجود بقي كما عدّلته (${r.kept})`);
  },
  exportpeople: () => {
    const ppl = S.people || [];
    const rows = [['الاسم', 'الجوال', 'أرقام أخرى', 'الفئة', 'الجنس', 'المهام الدائمة', 'ملاحظات', 'في هذه الرحلة']].concat(ppl.map(p => [p.name, p.phone ? ph(p.phone) : '',
      extraPhones(p).map(x => `${x.label || 'رقم آخر'}: ${ph(x.phone)}`).join(' ، '), p.category, p.gender === 'f' ? 'امرأة' : 'رجل', p.tasks || '', p.notes || '',
      S.staff.filter(x => x.person_id === p.id || x.name === p.name).map(x => x.bus_no ? `باص ${x.bus_no} — ${x.role}` : `${x.grp}: ${x.role}`).join(' ، ')]));
    downloadBlob(csvBlob(rows), `دليل فريق حملة الخلف ${today()}.csv`); toast('نُزّل الملف — يفتح في Excel');
  },
  exportstaff: () => {
    const rows = [['الباص / المجموعة', 'الدور', 'الاسم', 'الجوال', 'أرقام أخرى']].concat(S.staff.slice().sort((a, b) => (a.bus_no ?? 99) - (b.bus_no ?? 99) || a.sort - b.sort).map(x => [x.bus_no ? `باص ${x.bus_no}` : (x.grp || ''), x.role, x.name,
      staffPhone(x) ? ph(staffPhone(x)) : '', extraPhones(personOf(x)).map(e => ph(e.phone)).join(' ، ')]));
    downloadBlob(csvBlob(rows), `توزيع ${S.trip.name} ${today()}.csv`); toast('نُزّل الملف — يفتح في Excel');
  },
  backupall: async () => {
    try { const r = await api('backup_all', {}); downloadBlob(new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' }), `نسخة احتياطية - حملة الخلف - ${today()}.json`);
      toast('نُزّلت النسخة — احفظها في مكان آمن (Drive أو واتساب لنفسك)'); } catch (e) { toast(e.message, true); }
  },
  snapmake: async () => { const label = prompt('اسم لنقطة الاستعادة (اختياري):', 'بعد مراجعة الدليل'); if (label === null) return; await act('snapshot_make', { label }, '📸 حُفظت نقطة استعادة'); },
  snaps: async () => {
    let r; try { r = await api('snapshot_list', {}); } catch (e) { return toast(e.message, true); }
    openModal(`<div class="row"><h2>🛟 نقاط الاستعادة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      <div class="muted">كل نقطة تحفظ دليل الفريق كاملًا وتوزيع الطاقم لرحلتها. الاستعادة نفسها تحفظ نقطة قبلها، فيمكن التراجع عنها.</div>
      <div class="actions"><button class="btn p s" data-act="snapmake">📸 حفظ نقطة الآن</button></div>
      ${r.list.map(x => `<div class="srow"><div class="sp"><b>${esc(x.label)}</b>${x.auto ? '' : ' <span class="badge b-ok">يدوية</span>'}
        <div class="muted" style="font-size:12.5px">${esc(fmtDT(x.created_at))} · ${x.people} في الدليل · ${x.staff} في توزيع ${esc(x.trip || '—')}${x.by ? ' · ' + esc(x.by) : ''}</div></div>
        <button class="btn s" data-act="snapdl" data-id="${x.id}" title="تنزيل">💾</button><button class="btn s w" data-act="snaprestore" data-id="${x.id}" data-trip="${x.trip_id || ''}" data-n="${x.staff}">استعادة</button></div>`).join('') || '<div class="empty">لا توجد نقاط بعد</div>'}`);
  },
  snapdl: async el => { try { const r = await api('snapshot_get', { id: +el.dataset.id }); downloadBlob(new Blob([JSON.stringify(r.data, null, 1)], { type: 'application/json' }), `نقطة استعادة ${el.dataset.id}.json`); } catch (e) { toast(e.message, true); } },
  snaprestore: el => restoreDialog({ id: +el.dataset.id }, +el.dataset.n, el.dataset.trip && +el.dataset.trip !== S.trip.id),
  dorestore: async el => {
    const people = $('#rs_people').checked, staff = $('#rs_staff')?.checked || false;
    if (!people && !staff) return toast('اختر ما تريد استعادته', true);
    if (!confirm('تأكيد الاستعادة؟ (تُحفظ نقطة قبلها للتراجع)')) return;
    const r = await act('snapshot_restore', { ...RESTORE_SRC, people, staff });
    if (r) { closeModal(); toast(`✅ استُعيد${people ? ` الدليل (${r.people})` : ''}${staff ? ` والتوزيع (${r.staff})` : ''}`); }
  },
  personedit: el => {
    const p = el.dataset.id ? S.people.find(x => x.id === +el.dataset.id) : { category: 'إداري باص', gender: 'm' };
    openModal(`<div class="row"><h2>${p.id ? 'تعديل' : 'إضافة'} في دليل الفريق</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      ${field('الاسم', 'pp_name', p.name)}${field('الجوال الأساسي', 'pp_phone', ph(p.phone || ''), 'tel', 'dir="ltr" placeholder="05xxxxxxxx"')}
      <label class="f">أرقام أخرى</label><div id="pp_phones">${extraPhones(p).map(x => phoneRow(x)).join('')}</div>
      <button type="button" class="btn s" data-act="addphone" style="margin-top:6px">➕ إضافة رقم آخر</button><datalist id="phlabels">${PHONE_LABELS.map(l => `<option>${l}</option>`).join('')}</datalist>
      <div class="row"><div class="sp"><label class="f">الفئة</label><select id="pp_cat">${[...new Set([...PEOPLE_CATS, p.category])].map(c => `<option ${p.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div style="width:120px"><label class="f">الجنس</label><select id="pp_g"><option value="m" ${p.gender !== 'f' ? 'selected' : ''}>رجل</option><option value="f" ${p.gender === 'f' ? 'selected' : ''}>امرأة</option></select></div></div>
      <label class="f">المهام الدائمة في الحملة (يمكن أكثر من مهمة)</label><textarea id="pp_tasks" placeholder="مثال: الصوتيات + البروجكترات">${esc(p.tasks || '')}</textarea>
      ${field('ملاحظات', 'pp_notes', p.notes)}
      <div class="actions"><button class="btn p" data-act="personsave" data-id="${p.id || ''}">حفظ</button>${p.id ? `<button class="btn r" data-act="persondel" data-id="${p.id}">إزالة من الدليل</button>` : ''}</div>`);
  },
  addphone: () => { $('#pp_phones').insertAdjacentHTML('beforeend', phoneRow({})); const i = $$('#pp_phones .phrow input[data-xp]'); i[i.length - 1].focus(); },
  delphone: el => el.closest('.phrow').remove(),
  personsave: async el => {
    const phones = $$('#pp_phones .phrow').map(r => ({ phone: $('[data-xp]', r).value.trim(), label: $('[data-xl]', r).value.trim() })).filter(x => x.phone);
    const d = { id: el.dataset.id || null, phones, name: $('#pp_name').value.trim(), phone: $('#pp_phone').value, category: $('#pp_cat').value, gender: $('#pp_g').value, tasks: $('#pp_tasks').value.trim(), notes: $('#pp_notes').value.trim() };
    if (!d.name) return toast('اكتب الاسم', true);
    if (await act('people_save', d, 'حُفظ في الدليل')) closeModal();
  },
  persondel: async el => { if (confirm('إزالة هذا الشخص من الدليل؟ (لا يُحذف من توزيع الرحلات السابقة)') && await act('people_delete', { id: +el.dataset.id }, 'أُزيل')) closeModal(); },
  peoplebulk: () => openModal(`<div class="row"><h2>لصق قائمة في دليل الفريق</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <div class="muted">سطر لكل شخص: <b>الاسم | الجوال | الفئة | المهام</b>. الفئات: ${PEOPLE_CATS.join('، ')}.<br>الاسم الموجود في الدليل <b>لا تتغير بياناته</b>: يُكمَّل الفارغ فقط، والرقم المختلف يُضاف «رقمًا آخر».</div>
    <textarea id="pbulk" style="min-height:220px" placeholder="جاسم الموسى | 0544404050 | إداري باص | تنظيم الحواريات&#10;زكية البخيتان | 0551823474 | كادر نسائي"></textarea>
    <div class="actions"><button class="btn p" data-act="peoplebulksave">إضافة</button></div>`),
  peoplebulksave: async () => {
    const rows = $('#pbulk').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [name, phone, category, tasks] = l.split(/\t|\s*\|\s*/).map(x => (x || '').trim());
      return { name, phone, category: category || 'الإدارة والخدمات', gender: /نسائي|مرشدة|ممرضة/.test(category || '') ? 'f' : 'm', tasks }; }).filter(r => r.name);
    if (!rows.length) return toast('لم أجد أسطرًا صالحة', true);
    const r = await act('people_bulk', { rows });
    if (r) { closeModal(); toast(`أُضيف ${r.added} جديد${r.updated ? ` · ${r.updated} موجود (كُمّلت الحقول الفارغة فقط)` : ''}`); }
  },
  supplyedit: (el, e) => {
    e?.preventDefault();
    const i = el.dataset.id ? S.supplies.find(x => x.id === +el.dataset.id) : { qty_mode: 'fixed', category: 'تجهيزات الحافلة' };
    openModal(`<div class="row"><h2>${i.id ? 'تعديل' : 'إضافة'} بند عهدة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      <label class="f">التصنيف</label><input type="text" id="su_cat" list="su_cats" value="${esc(i.category)}"><datalist id="su_cats">${[...new Set(['تجهيزات الحافلة', 'المحتويات الإدارية', 'أجهزة التواصل', ...S.supplies.map(x => x.category)])].map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
      ${field('البند', 'su_name', i.name)}
      <div class="row"><div class="sp"><label class="f">الكمية</label><select id="su_mode">${Object.entries(QTY_MODES).map(([k, t]) => `<option value="${k}" ${i.qty_mode === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="sp">${field('العدد (للثابت)', 'su_qty', i.qty)}</div></div>
      <label class="ck"><input type="checkbox" id="su_ret" ${i.returnable ? 'checked' : ''}><span>يُسترجع بعد الرحلة (عهدة مستردة)</span></label>
      <div class="actions"><button class="btn p" data-act="supplysave" data-id="${i.id || ''}">حفظ</button>${i.id ? `<button class="btn r" data-act="supplydel" data-id="${i.id}">حذف</button>` : ''}</div>`);
  },
  supplysave: async el => {
    if (!$('#su_name').value.trim()) return toast('اكتب البند', true);
    if (await act('supply_save', { id: el.dataset.id || null, category: $('#su_cat').value, name: $('#su_name').value, qty_mode: $('#su_mode').value, qty: $('#su_qty').value, returnable: $('#su_ret').checked, sort: el.dataset.id ? S.supplies.find(x => x.id === +el.dataset.id).sort : S.supplies.length + 1 }, 'حُفظ')) closeModal();
  },
  supplydel: async el => { if (confirm('حذف البند وسجلات استلامه؟') && await act('supply_delete', { id: +el.dataset.id }, 'حُذف')) closeModal(); },
  prepst: el => act('prep_save', { id: +el.dataset.id, status: el.dataset.v }),
  prepedit: el => {
    const x = el.dataset.id ? S.prep.find(p => p.id === +el.dataset.id) : {};
    openModal(`<div class="row"><h2>${x.id ? 'تعديل' : 'إضافة'} مهمة تجهيز</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      ${field('المهمة', 'pr_title', x.title)}${field('المسؤول', 'pr_owner', x.owner)}
      <label class="f">ملاحظات</label><textarea id="pr_note">${esc(x.note || '')}</textarea>
      <div class="actions"><button class="btn p" data-act="prepsave" data-id="${x.id || ''}">حفظ</button>${x.id ? `<button class="btn r" data-act="prepdel" data-id="${x.id}">حذف</button>` : ''}</div>`);
  },
  prepsave: async el => { if (!$('#pr_title').value.trim()) return toast('اكتب المهمة', true); if (await act('prep_save', { id: el.dataset.id || null, title: $('#pr_title').value, owner: $('#pr_owner').value, note: $('#pr_note').value }, 'حُفظ')) closeModal(); },
  prepdel: async el => { if (confirm('حذف المهمة؟') && await act('prep_delete', { id: +el.dataset.id }, 'حُذفت')) closeModal(); },
  progday: el => { progDay = el.dataset.v; render(); },
  progaud: el => { progAud = el.dataset.v; render(); },
  progedit: el => {
    const r = el.dataset.id ? S.program.find(x => x.id === +el.dataset.id) : { day_label: progDay, audience: progAud };
    openModal(`<div class="row"><h2>${r.id ? 'تعديل' : 'إضافة'} فقرة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      <label class="f">اليوم</label>${daySelect('pg_day', r.day_label)}
      <label class="f">برنامج</label><select id="pg_aud"><option value="men" ${r.audience === 'men' ? 'selected' : ''}>الرجال</option><option value="women" ${r.audience === 'women' ? 'selected' : ''}>النساء</option><option value="both" ${r.audience === 'both' ? 'selected' : ''}>الجميع</option></select>
      <label class="f">الوقت</label>${progTimeSelect('pg_time', r.time_label)}
      <div id="pg_afterw" style="${r.time_label && timeKey(r.time_label) == null ? '' : 'display:none'}"><label class="f">مكانها في البرنامج: تأتي بعد</label>
        <select id="pg_after"><option value="0">— أول البرنامج —</option>${(() => { const day = S.program.filter(x => x.day_label === (r.day_label || progDay) && x.id !== r.id).sort((a, b) => a.sort - b.sort || a.id - b.id);
          const prev = r.id ? (() => { const all = S.program.filter(x => x.day_label === r.day_label).sort((a, b) => a.sort - b.sort || a.id - b.id); const i = all.findIndex(x => x.id === r.id); return i > 0 ? all[i - 1].id : 0; })() : day[day.length - 1]?.id;
          return day.map(x => `<option value="${x.id}" ${x.id === prev ? 'selected' : ''}>${esc((x.time_label || '') + ' — ' + (x.title || x.detail || ''))}</option>`).join(''); })()}</select></div>
      ${field('عنوان الفقرة', 'pg_title', r.title)}${field('التفاصيل', 'pg_detail', r.detail)}${field('المنفذ', 'pg_exec', r.executor)}
      <div class="muted" style="margin-top:6px">🔢 الرقم والترتيب يُحسبان تلقائيًا حسب الوقت.</div>
      <div class="actions"><button class="btn p" data-act="progsave" data-id="${r.id || ''}">حفظ</button>${r.id ? `<button class="btn r" data-act="progdel" data-id="${r.id}">حذف</button>` : ''}</div>`);
  },
  progsave: async el => {
    const old = el.dataset.id ? S.program.find(x => x.id === +el.dataset.id) : null;
    const d = { id: el.dataset.id || null, day_label: $('#pg_day').value.trim(), audience: $('#pg_aud').value, time_label: progTimeValue('pg_time'), title: $('#pg_title').value, detail: $('#pg_detail').value, executor: $('#pg_exec').value, sort: old ? old.sort : 9999 };
    if (!d.day_label) return toast('اختر اليوم', true);
    if (!d.time_label) return toast('اختر الوقت', true);
    const after = timeKey(d.time_label) == null ? +$('#pg_after').value : null;
    const r = await act('program_save', d, 'حُفظت');
    if (r) { progDay = d.day_label; closeModal(); await resortDay(d.day_label, after != null ? (r.id || +d.id) : null, after); if (old && old.day_label !== d.day_label) await resortDay(old.day_label); }
  },
  progdel: async el => { if (confirm('حذف الفقرة؟') && await act('program_delete', { id: +el.dataset.id }, 'حُذفت')) closeModal(); },
  progbulk: () => openModal(`<div class="row"><h2>إضافة برنامج يوم</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <label class="f">اليوم</label>${daySelect('pb_day', '')}
    <label class="f">برنامج</label><select id="pb_aud"><option value="men">الرجال</option><option value="women">النساء</option></select>
    <label class="f">الفقرات — سطر لكل فقرة: الوقت | العنوان | التفاصيل | المنفذ</label>
    <textarea id="pb_rows" style="min-height:220px" placeholder="11:15 صباحًا | أربع ركعات وأجر عظيم | صلاة جعفر الطيار | الشيخ أحمد المشعل"></textarea>
    <label class="ck"><input type="checkbox" id="pb_rep" checked><span>استبدال برنامج هذا اليوم إن وُجد</span></label>
    <div class="actions"><button class="btn p" data-act="progbulksave">حفظ</button></div>`),
  progbulksave: async () => {
    const day = $('#pb_day').value.trim(); if (!day) return toast('اكتب اليوم', true);
    const rows = $('#pb_rows').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [t, a, b, c] = l.split(/\t|\s*\|\s*/).map(x => x.trim()); return { time_label: t, title: a, detail: b, executor: c }; });
    const aud = $('#pb_aud').value;
    if (await act('program_bulk', { day_label: day, audience: aud, rows, replace: $('#pb_rep').checked }, 'حُفظ البرنامج')) { progDay = day; progAud = aud; closeModal(); await resortDay(day); }
  },
  progpost: () => openComposer(null, false, { kind: 'publish', audience: progAud === 'women' ? 'women' : 'men', title: `البرنامج اليومي — ${progDay}`, template: 'program', card: { day: progDay, audience: progAud }, body: progAud === 'men' ? '🚫 قروب الرجال فقط — للنساء برنامج مستقل' : '' }),
  // الإعداد
  tripsave: () => act('trip_save', { name: $('#t_name').value, start_date: $('#t_from').value, end_date: $('#t_to').value, bus_count: $('#t_bus').value, active: $('#t_active').checked }, 'حُفظت الرحلة'),
  tripcopy: () => { if (confirm('نسخ البيانات المختارة إلى هذه الرحلة؟')) act('trip_copy', { from_trip: +$('#cp_from').value, members: $('#cp_mem').checked, info: $('#cp_info').checked, stops: $('#cp_stops').checked, supplies: $('#cp_sup').checked, prep: $('#cp_prep').checked, program: $('#cp_prog').checked, staff: $('#cp_staff').checked, posts: $('#cp_posts').checked }, 'تم النسخ'); },
  reprotate: el => { if (confirm('سيتوقف الرابط القديم عن العمل. متابعة؟')) act('report_rotate', { season: el.dataset.season === '1' }, 'تغيّر الرابط'); },
  memedit: el => memberForm(el.dataset.id ? S.members.find(m => m.id === +el.dataset.id) : null),
  memsave: async el => {
    const d = { id: el.dataset.id || null, name: $('#m_name').value.trim(), phone: $('#m_phone').value, role: $('#m_role').value, bus_no: $('#m_bus').value, pin: $('#m_pin').value, global: $('#m_global')?.checked || false };
    if (!d.name || !d.phone) return toast('الاسم والجوال مطلوبان', true);
    if (d.role === 'admin' && !d.bus_no) return toast('اختر رقم الباص للإداري', true);
    if (await act('member_save', d, 'حُفظ')) closeModal();
  },
  memdel: el => { if (confirm('حذف هذا الشخص من الرحلة؟')) act('member_delete', { id: +el.dataset.id }, 'حُذف'); },
  membulk: () => openModal(`<div class="row"><h2>إضافة مجموعة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
    <div class="muted">سطر لكل شخص: الاسم، الجوال، رقم الباص. واكتب «وجبات» لفريق الوجبات، و«متابع» للعرض فقط، و«مشرف» للمشرف.</div>
    <textarea id="bulk" style="min-height:200px" placeholder="جاسم الموسى، 0500000000، 3&#10;حبيب حجي محمد الخلف، 0560000000، وجبات"></textarea>
    <div class="actions"><button class="btn p" data-act="bulksave">إضافة</button></div>`),
  bulksave: async () => {
    const lines = parseRows($('#bulk').value); let ok = 0, bad = 0;
    for (const [name, phone, b] of lines) {
      if (!name || !phone) { bad++; continue; }
      const r = /وجب/.test(b || '') ? 'meals' : /متابع/.test(b || '') ? 'viewer' : /مشرف/.test(b || '') ? 'supervisor' : 'admin';
      try { await api('member_save', { name, phone, role: r, bus_no: /^\d+$/.test(b || '') ? b : '' }); ok++; } catch (e) { bad++; }
    }
    closeModal(); toast(`أُضيف ${ok}${bad ? ' — لم يُضف: ' + bad : ''}`, !!bad); refresh(true);
  },
  infoedit: el => {
    const i = el.dataset.id ? S.info.find(x => x.id === +el.dataset.id) : { files: [] };
    const cats = [...new Set(['مواقع', 'الفندق', 'تعليمات الحافلة', 'الضيافة', 'أرقام التواصل', 'تطبيقات الحملة', ...S.info.map(x => x.category)])];
    window._infoFiles = (i.files || []).slice();
    openModal(`<div class="row"><h2>${i.id ? 'تعديل' : 'إضافة'} معلومة</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      ${field('التصنيف', 'i_cat', i.category || 'مواقع', 'text', 'list="catlist"')}<datalist id="catlist">${cats.map(c => `<option>${esc(c)}</option>`).join('')}</datalist>
      ${field('العنوان', 'i_title', i.title)}
      <label class="f">التفاصيل</label><textarea id="i_body">${esc(i.body || '')}</textarea>
      ${field('رابط (موقع أو تطبيق)', 'i_map', i.map_url, 'url')}${field('رقم الهاتف', 'i_phone', i.phone, 'tel', 'dir="ltr"')}${field('الترتيب', 'i_sort', i.sort || 0, 'number')}
      <label class="f">مرفقات (مثل الكروكي أو جدول الباصات)</label><input type="file" id="i_files" multiple accept="image/*,application/pdf">
      <div id="i_flist" class="chips" style="margin-top:6px">${(i.files || []).map(f => `<span class="pill">${esc(f.name)}</span>`).join('')}</div>
      <div class="actions"><button class="btn p" data-act="infosave" data-id="${i.id || ''}">حفظ</button></div>`);
    $('#i_files').addEventListener('change', async e => { const up = await uploadFiles([...e.target.files]); window._infoFiles.push(...up); $('#i_flist').innerHTML = window._infoFiles.map(f => `<span class="pill">${esc(f.name)}</span>`).join(''); });
  },
  infosave: async el => {
    if (!$('#i_title').value.trim()) return toast('اكتب العنوان', true);
    if (await act('info_save', { id: el.dataset.id || null, category: $('#i_cat').value, title: $('#i_title').value, body: $('#i_body').value, map_url: $('#i_map').value, phone: $('#i_phone').value, sort: $('#i_sort').value, files: window._infoFiles || [] }, 'حُفظ')) closeModal();
  },
  infodel: el => { if (confirm('حذف المعلومة؟')) act('info_delete', { id: +el.dataset.id }, 'حُذفت'); },
  stopedit: el => {
    const s = el.dataset.id ? stopById(+el.dataset.id) : {};
    openModal(`<div class="row"><h2>${s.id ? 'تعديل' : 'إضافة'} محطة وجبات</h2><span class="sp"></span><button class="btn s" data-act="closemodal">✕</button></div>
      ${field('اسم المطعم / المحطة', 's_name', s.name, 'text', 'placeholder="مطعم المكي — الرياض"')}
      <div class="row"><div class="sp"><label class="f">الوجبة</label><select id="s_meal">${['فطور', 'غداء', 'عشاء', 'ضيافة'].map(m => `<option ${s.meal === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="sp"><label class="f">اليوم</label>${daySelect('s_day', s.day_label)}</div></div>
      <label class="f">الوقت المتوقع</label>${timeSelect('s_time', s.planned_time)}
      ${field('رابط الموقع', 's_map', s.map_url, 'url')}
      <div class="row"><div class="sp">${field('المسؤول بالمطعم', 's_cname', s.contact_name)}</div><div class="sp">${field('جواله', 's_cphone', s.contact_phone, 'tel', 'dir="ltr"')}</div></div>
      ${field('الترتيب', 's_sort', s.sort || 0, 'number')}
      <div class="actions"><button class="btn p" data-act="stopsave" data-id="${s.id || ''}">حفظ</button></div>`);
  },
  stopsave: async el => {
    if (!$('#s_name').value.trim()) return toast('اكتب اسم المحطة', true);
    if (await act('stop_save', { id: el.dataset.id || null, name: $('#s_name').value, meal: $('#s_meal').value, day_label: $('#s_day').value, planned_time: timeValue('s_time'), map_url: $('#s_map').value, contact_name: $('#s_cname').value, contact_phone: $('#s_cphone').value, sort: $('#s_sort').value }, 'حُفظت')) closeModal();
  },
  stopdel: el => { if (confirm('حذف المحطة وكل بياناتها؟')) act('stop_delete', { id: +el.dataset.id }, 'حُذفت'); }
};

// الشريط السفلي: الانتقال من أول لمسة
let navDown = null;
$('#nav').addEventListener('pointerdown', e => { navDown = e.target.closest('button[data-tab]'); });
$('#nav').addEventListener('pointerup', e => {
  const b = e.target.closest('button[data-tab]');
  if (b && b === navDown) { e.preventDefault(); if (TAB !== b.dataset.tab) { TAB = b.dataset.tab; render(); window.scrollTo(0, 0); } }
  navDown = null;
});
$('#nav').addEventListener('click', e => e.preventDefault());
// إحساس بالضغط على كل الأزرار
document.addEventListener('pointerdown', e => { const b = e.target.closest('[data-act],.btn,.chip,nav button'); if (b) { b.classList.add('pressing'); setTimeout(() => b.classList.remove('pressing'), b.classList.contains('ev') ? 480 : 220); } }, { passive: true });

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = A[el.dataset.act];
  if (fn) {
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    const r = fn(el, e);
    // زر ينتظر الخادم: يظهر عليه ⏳ حتى ينتهي، فلا يُضغط مرتين
    if (r && typeof r.then === 'function' && el.tagName === 'BUTTON' && !el.classList.contains('ev')) { el.classList.add('busy'); r.finally(() => el.classList.remove('busy')); }
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'lphone' || e.target.id === 'lpin')) doLogin(); });

// ---------------- البدء ----------------
if (!window.CONFIG || CONFIG.SUPABASE_URL.includes('YOUR-PROJECT')) {
  $('#main').innerHTML = '<div class="card" style="margin-top:20vh"><h3>⚙️ لم يُضبط الربط بعد</h3><div class="body">افتح ملف config.js وضع رابط مشروع Supabase والمفتاح العام، ثم أعد تحميل الصفحة.</div></div>';
} else if (TOKEN) chooseTrip(); else showLogin();
