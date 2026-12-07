'use strict';
const IS_APK = location.protocol === 'file:' || /; wv\)/.test(navigator.userAgent);
const CFG = Object.assign({API: '', API2: null, GOOGLE_CLIENT_ID: ''}, window.MASHAWEER || {});
let SHELL = {code: 0, name: ''};
try { if (window.AndroidBridge && AndroidBridge.versionCode) { SHELL.code = +AndroidBridge.versionCode() || 0; SHELL.name = String(AndroidBridge.versionName() || ''); SHELL.via = 'bridge'; } } catch (e) {}
if (!SHELL.code) { try { const q = new URLSearchParams(location.search); if (+q.get('c') > 0) SHELL = {code: +q.get('c'), name: q.get('n') || '', via: 'url'}; } catch (e) {} }
let RIDES_ENABLED = true;
const CENTER = [31.502, 26.769]; // طهطا
const KEY = 'mashaweer.session';
let S = JSON.parse(localStorage.getItem(KEY) || 'null') || {token: '', user: null};
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const $app = document.getElementById('app');
let tab = 'home', map = null, timer = null, watchId = null;
const BK = 'mashaweer.base';
function bases() { const l = [CFG.API2, CFG.API].filter((x, i, a) => x != null && x !== undefined && a.indexOf(x) === i); const w = localStorage.getItem(BK); if (w !== null && l.indexOf(w) > 0) { l.splice(l.indexOf(w), 1); l.unshift(w); } return l; }
async function api(path, body, quiet) {
  const opts = () => ({method: body ? 'POST' : 'GET', headers: {'content-type': 'application/json', ...(S.token ? {authorization: 'Bearer ' + S.token} : {})}, body: body ? JSON.stringify(body) : undefined});
  const list = quiet ? bases().slice(0, 1) : bases(); let r = null; const slp = ms => new Promise(f => setTimeout(f, ms));
  for (let i = 0; i < list.length && !r; i++) {
    const last = i === list.length - 1, tries = last || quiet ? 1 : 3;
    for (let k = 0; k < tries && !r; k++) {
      const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), quiet ? 10000 : last ? 20000 : 10000);
      const x = await fetch(list[i] + path, {...opts(), signal: ac.signal}).catch(() => null); clearTimeout(tm);
      if (x && ![502, 503, 504].includes(x.status)) { r = x; try { localStorage.setItem(BK, list[i]); } catch (e) {} }
      else if (k < tries - 1) await slp(700 * (k + 1));
    }
  }
  if (!r) throw new Error('السيرفر مشغول أو مفيش اتصال. اضغط تاني، ومش هيتكرر الطلب');
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && S.token && path !== '/auth/login') { S = {token: '', user: null}; save(); authView(); throw new Error(j.error || 'سجّل الدخول'); }
  if (!r.ok) throw new Error(j.error || 'حصل خطأ');
  return j;
}
const go = (p, ok) => { const bt = document.getElementById('go'), old = bt && bt.textContent; if (bt) { bt.disabled = true; bt.textContent = 'جاري التنفيذ...'; } const back = () => { if (bt && document.body.contains(bt)) { bt.disabled = false; if (bt.textContent === 'جاري التنفيذ...') bt.textContent = old; } }; return p.then(r => { back(); return ok(r); }).catch(e => { back(); toast(e.message || 'حصل خطأ، جرّب تاني'); }); };
const KIND = {food: 'توصيل الطلبات', parcel: 'توصيل الأغراض', ride: 'مشاوير الركاب'};
const ST = {new: ['جديد', 's-new'], accepted: ['تم القبول', 's-acc'], picked: ['تم الاستلام', 's-pick'], done: ['تم التوصيل', 's-done'], cancelled: ['ملغي', 's-can']};
const I = {
  fork: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-3.5 4-3.5 7v3h3.5"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"><path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/></svg>',
  car: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M4 16v-4l2-5h12l2 5v4M4 16h16M4 16v2h3v-2M17 16v2h3v-2"/><circle cx="8" cy="13" r=".8"/><circle cx="16" cy="13" r=".8"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6z"/></svg>'
};
const LOGO = (w = 120) => `<svg width="${w}" viewBox="0 0 120 100"><path d="M60 6c-13 0-22 9-22 21 0 15 22 34 22 34s22-19 22-34C82 15 73 6 60 6z" fill="#F5A623"/><circle cx="60" cy="27" r="8" fill="#14284B"/><path d="M8 88c26-16 66-18 104-6" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 74c18-8 34-10 52-9" stroke="#F5A623" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ar = n => String(n);
const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; $app.appendChild(t); setTimeout(() => t.remove(), 2600); };
const fmt = ts => new Date(ts).toLocaleString('ar-EG', {hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short'});

function shell(title, body, {back, dark, tabs = true} = {}) {
  destroyMap(); window.__backFn = back || null; window.__ptr = null; window.__tabs = tabs;
  $app.className = dark ? 'dark' : '';
  $app.innerHTML = `<div class="top"><button aria-label="رجوع" id="bk">${back ? '→' : '☰'}</button><h2>${title}</h2><button aria-label="إشعارات" id="bell" style="position:relative"><b class="bdg" style="display:none"></b><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a6 6 0 0 0-6 6v4l-2 3h16l-2-3V8a6 6 0 0 0-6-6zm-2 18a2 2 0 0 0 4 0z"/></svg></button></div>
  <div class="body">${body}</div>
  ${tabs ? `<nav class="tabs">${[['home', 'الرئيسية', I.home], ['orders', 'طلباتي', I.list], ['me', 'حسابي', I.user]].map(([k, l, ic]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${ic}${l}</button>`).join('')}</nav>` : ''}`;
  document.getElementById('bk').onclick = () => back ? back() : openMenu();
  document.getElementById('bell').onclick = () => updatesView();
  $app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; route(); });
}

function mountMap(el, onTap) {
  if (!window.maplibregl || !document.createElement('canvas').getContext('webgl')) { document.getElementById(el).innerHTML = '<div class="empty">الخريطة غير مدعومة على هذا الجهاز. اكتب العنوان في الخانات.</div>'; return {remove() {}}; }
  if (!window.__rtl) { window.__rtl = 1; try { maplibregl.setRTLTextPlugin(new URL('lib/mapbox-gl-rtl-text.min.js', document.baseURI).href, true); } catch (e) {} }
  map = new maplibregl.Map({container: el, style: 'https://tiles.openfreemap.org/styles/liberty', center: CENTER, zoom: 13.5,
    maxBounds: [[31.3, 26.6], [31.7, 26.95]], attributionControl: {compact: true}});
  map.on('click', e => onTap(e.lngLat));
  const m = map; let ok = false; const warn = () => { const c = document.getElementById(el); if (c && !c.querySelector('.mwarn')) { const d = document.createElement('div'); d.className = 'mwarn'; d.textContent = 'الخريطة بطيئة أو مش بتتحمل على الشبكة دي. استخدم رابط "افتح في الخرائط".'; c.appendChild(d); } };
  m.once('load', () => { ok = true; }); m.on('error', () => { if (!ok) warn(); }); setTimeout(() => { if (!ok) warn(); }, 9000);
  return map;
}

// سحب للتحديث
(function () {
  let y0 = null, dy = 0, el = null, lastMove = 0, shownAt = 0, busy = false;
  const ind = () => { if (!el || !el.isConnected) { el = document.createElement('div'); el.className = 'ptr'; $app.appendChild(el); shownAt = Date.now(); } return el; };
  const hide = () => { document.querySelectorAll('.ptr').forEach(x => x.remove()); el = null; };
  const end = () => {
    if (y0 == null) return; const ok = dy > 80; y0 = null; dy = 0;
    if (!ok || busy) return hide();
    const f = window.__refresh || window.__ptr || (window.__tabs && S.token && S.user ? route : null);
    if (!f) return hide();
    busy = true;
    try { f(); pollNt(); } catch (e) {}
    hide(); ind().textContent = 'جاري التحديث...'; ind().style.transform = 'translateY(50px)';
    setTimeout(() => { hide(); busy = false; }, 1200);
  };
  document.addEventListener('touchstart', e => { hide(); y0 = null; const b = e.target.closest && e.target.closest('.body'); if (busy || !b || e.target.closest('.map') || document.getElementById('drawer') || b.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; lastMove = Date.now(); }, {passive: true});
  document.addEventListener('touchmove', e => { if (y0 == null) return; lastMove = Date.now(); dy = e.touches[0].clientY - y0; if (dy > 20) { const i = ind(); i.textContent = dy > 80 ? 'سيب للتحديث' : 'اسحب للتحديث'; i.style.transform = 'translateY(' + Math.min(dy / 2, 50) + 'px)'; } else hide(); }, {passive: true});
  ['touchend', 'touchcancel', 'blur'].forEach(ev => (ev === 'blur' ? window : document).addEventListener(ev, end, {passive: true}));
  // حارس: لو الإصبع اتشال ومحصلش touchend، أو الشارة فضلت ظاهرة
  setInterval(() => { const now = Date.now();
    if (y0 != null && now - lastMove > 1500) end();
    if (!busy && document.querySelector('.ptr') && y0 == null) hide();
    if (document.querySelector('.ptr') && now - shownAt > 4000) { hide(); busy = false; } }, 250);
})();
// polling هادي: مفيش رسالة خطأ في الخلفية، وبنكرر تلقائي
function quietPoll(fetcher, draw) {
  let busy = false, fails = 0;
  return () => { if (busy) return; busy = true;
    fetcher().then(r => { fails = 0; if (document.activeElement && document.activeElement.classList.contains('pin')) return; const h = document.getElementById('weak'); if (h) h.remove(); draw(r); }).catch(() => { fails++;
      if (fails >= 5 && !document.getElementById('weak')) { const b = document.querySelector('.body'); if (b) { const d = document.createElement('div'); d.id = 'weak'; d.className = 'hint'; d.style.cssText = 'text-align:center;color:#8a5a00'; d.textContent = 'النت تعبان شوية، بنحاول تاني لوحدنا'; b.prepend(d); } } })
      .finally(() => { busy = false; }); };
}
function destroyMap() { if (window.nearStop) { window.nearStop(); window.nearStop = null; }  if (map) { map.remove(); map = null; } if (timer) { clearInterval(timer); timer = null; } if(window.fastStop){window.fastStop();window.fastStop=null;}window.__refresh = null; }
const SIGN = n => `<div class="logo-top">${LOGO(90)}</div>`;

function splash() { window.__backFn = null;
  $app.className = '';
  $app.innerHTML = `<div class="splash">${LOGO(150)}<h1>مشاوير</h1><p>مشوارك .. في أمان</p><small>جاري التحميل...</small></div>`;
  setTimeout(boot, 1000);
}
async function boot() {
  window.__booted = true;
  if (!S.token) return authView();
  const guard = setTimeout(() => { if ($app.querySelector('.splash')) authView(); }, 8000);
  try { S.user = (await api('/me')).user; clearTimeout(guard); save(); tab = 'home'; route(); } catch (e) { clearTimeout(guard); if (S.token) { toast(e.message); authView(); } }
}

/* ---------- sign in / sign up ---------- */
function authView(mode = 'login', pre = {}) { window.__backFn = null; window.__authMode = mode;
  destroyMap(); $app.className = 'auth';
  const login = mode === 'login';
  $app.innerHTML = `<div class="authbox">${LOGO(100)}<h1>مشاوير</h1><p class="tag">مشوارك .. في أمان</p>
  <div class="card">
   <div class="seg" id="am"><button data-m="login" class="${login ? 'on' : ''}">تسجيل الدخول</button><button data-m="signup" class="${login ? '' : 'on'}">حساب جديد</button></div>
   ${login ? `<label>البريد أو رقم الموبايل</label><input id="id" dir="ltr" value="${esc(pre.id || '')}" autocomplete="username">
     <label>كلمة السر</label><input id="pw" type="password" dir="ltr" autocomplete="current-password">
     <button class="btn" id="go">دخول</button>` :
    `<div class="roles"><button data-r="customer" class="${(pre.role || 'customer') === 'customer' ? 'on' : ''}">${I.user}<b>عميل</b><span>اطلب مشوار أو توصيل</span></button><button data-r="driver" class="${pre.role === 'driver' ? 'on' : ''}">${I.car}<b>سائق</b><span>استقبل الطلبات واكسب</span></button></div>
     <div id="vehbox" style="display:${pre.role === 'driver' ? 'block' : 'none'}"><label>نوع مركبتك</label><div class="seg" id="veh"><button data-v="car" class="on">سيارة</button><button data-v="moto">موتوسيكل</button><button data-v="other">أخرى</button></div><input id="vt" maxlength="30" placeholder="اكتب نوع مركبتك (مثال: توكتوك، عجلة)" style="display:none;margin-top:8px"></div>
     <label>الاسم الثلاثي</label><input id="nm" value="${esc(pre.nm || '')}">
     <label>رقم الموبايل</label><input id="ph" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(pre.ph || '')}">
     <label>البريد الإلكتروني (Gmail)</label><input id="em" dir="ltr" type="email" value="${esc(pre.em || '')}">
     <label>كلمة السر (٨ حروف على الأقل)</label><input id="pw" type="password" dir="ltr" autocomplete="new-password">
     <div class="card" style="margin:10px 0"><label style="display:flex;gap:8px;align-items:flex-start;font-size:14px"><input type="checkbox" id="tc" style="width:22px;height:22px;flex:none;margin-top:2px"><span>قرأت ووافقت على شروط الاستخدام وسياسة الخصوصية</span></label><details style="margin-top:6px"><summary class="hint" style="cursor:pointer">اقرأ الشروط والسياسة</summary><div class="doc" style="max-height:260px;overflow:auto;font-size:13px">${PAGES.terms}${PAGES.privacy}</div></details></div>
     <div id="codebox" style="display:none"><label>كود التحقق اللي وصلك على البريد</label><input id="cd" inputmode="numeric" dir="ltr" maxlength="6"><button class="btn ghost" id="rs" type="button" style="margin-top:8px">إعادة إرسال الكود</button><div class="hint" style="margin-top:6px">لو الكود موصلش أو الإيميل غلط، عدّل الإيميل فوق واضغط إعادة إرسال الكود</div></div>
     <button class="btn" id="go">إرسال كود التحقق</button>`}
   ${CFG.GOOGLE_CLIENT_ID && !IS_APK ? '<div class="or">أو</div><div id="gbtn" style="display:flex;justify-content:center"></div>' : ''}
  </div></div>`;
  $app.querySelectorAll('#am button').forEach(b => b.onclick = () => authView(b.dataset.m));
  const v = i => (document.getElementById(i)?.value || '').trim();
  let role = pre.role === 'driver' ? 'driver' : 'customer', vehicle = pre.vehicle || 'car';
  $app.querySelectorAll('.roles button').forEach(b => b.onclick = () => { role = b.dataset.r; $app.querySelectorAll('.roles button').forEach(x => x.classList.toggle('on', x === b)); document.getElementById('vehbox').style.display = role === 'driver' ? 'block' : 'none'; });
  $app.querySelectorAll('#veh button').forEach(b => { b.classList.toggle('on', b.dataset.v === vehicle); b.onclick = () => { vehicle = b.dataset.v; $app.querySelectorAll('#veh button').forEach(x => x.classList.toggle('on', x === b)); document.getElementById('vt').style.display = vehicle === 'other' ? 'block' : 'none'; }; });
  const btn = document.getElementById('go');
  if (login) btn.onclick = () => go(api('/auth/login', {identifier: v('id'), password: document.getElementById('pw').value}), r => done(r));
  else {
    let sent = false;
    document.getElementById('rs').onclick = () => { if (!sent) return toast('اطلب الكود الأول من الزرار الأساسي'); const rs = document.getElementById('rs'); rs.disabled = true; let n = 60; rs.textContent = 'استنى ' + n + ' ثانية...'; const tm = setInterval(() => { n--; if (n <= 0) { clearInterval(tm); rs.disabled = false; rs.textContent = 'إعادة إرسال الكود'; } else rs.textContent = 'استنى ' + n + ' ثانية...'; }, 1000); go(api('/auth/request-code', {email: v('em')}), () => toast('بعتنا كود جديد على ' + v('em'))); };
    btn.onclick = () => {
      if (role === 'driver' && vehicle === 'other') { const vt0 = v('vt'); if (vt0.length < 2 || vt0.length > 30 || /[<>&"'`\\{}\[\]]/.test(vt0)) return toast('اكتب نوع مركبتك: ٢ إلى ٣٠ حرف من غير رموز'); }
      if (!document.getElementById('tc').checked) return toast('لازم توافق على الشروط وسياسة الخصوصية الأول');
      if (!sent) return go(api('/auth/request-code', {email: v('em')}), () => { sent = true; document.getElementById('codebox').style.display = 'block'; btn.textContent = 'إنشاء الحساب'; toast('بعتنا الكود على بريدك'); });
      const vt = v('vt'); if (role === 'driver' && vehicle === 'other' && (vt.length < 2 || vt.length > 30 || /[<>&"'`\\{}\[\]]/.test(vt))) return toast('اكتب نوع مركبتك: ٢ إلى ٣٠ حرف من غير رموز');
      go(api('/auth/signup', {name: v('nm'), phone: v('ph'), email: v('em'), password: document.getElementById('pw').value, code: v('cd'), role, terms: TERMS_V, vehicle: role === 'driver' ? vehicle : undefined, vehicleText: role === 'driver' && vehicle === 'other' ? vt : undefined}), r => done(r));
    };
  }
  if (CFG.GOOGLE_CLIENT_ID && !IS_APK) loadGoogle();
}
function done(r) { S.token = r.token; S.user = r.user; save(); tab = 'home'; r.needsPhone ? phoneView() : r.user.role === 'driver' ? driverView() : route(); }
function loadGoogle() {
  const init = () => { google.accounts.id.initialize({client_id: CFG.GOOGLE_CLIENT_ID, callback: x => go(api('/auth/google', {credential: x.credential}), done)}); const el = document.getElementById('gbtn'); if (el) google.accounts.id.renderButton(el, {theme: 'outline', size: 'large', text: 'continue_with', locale: 'ar'}); };
  if (window.google?.accounts) return init();
  const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = init; document.head.appendChild(sc);
}
function phoneView() { window.__backFn = null;
  destroyMap(); $app.className = 'auth';
  $app.innerHTML = `<div class="authbox">${LOGO(90)}<div class="card"><b>خطوة أخيرة</b><label>رقم الموبايل (للتواصل في التوصيل)</label><input id="ph" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"><button class="btn" id="go">حفظ ومتابعة</button></div></div>`;
  document.getElementById('go').onclick = () => go(api('/me', {phone: document.getElementById('ph').value.trim()}), r => { S.user = r.user; save(); route(); });
}

function termsGate() {
  shell('الشروط وسياسة الخصوصية', `<div class="card"><b>محتاجين موافقتك</b><div class="hint">الشروط وسياسة الخصوصية اتحدّثوا. اقرأهم ووافق عشان تكمل.</div></div><div class="card doc" style="font-size:14px">${PAGES.terms}${PAGES.privacy}</div>
   <div class="card"><label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="tg" style="width:22px;height:22px;flex:none"><span>قرأت ووافقت على شروط الاستخدام وسياسة الخصوصية</span></label></div>
   <button class="btn" id="tgo">موافق وأكمل</button><button class="btn ghost" id="tout">تسجيل الخروج</button>`, {tabs: false});
  document.getElementById('tout').onclick = logout;
  document.getElementById('tgo').onclick = () => { if (!document.getElementById('tg').checked) return toast('لازم تعلّم على الموافقة'); go(api('/me/terms', {version: TERMS_V}), r => { S.user = r.user; save(); route(); }); };
}

// ---- إعداد الإشعارات (أندرويد فقط) ----
function nDiag() { try { if (window.AndroidBridge && AndroidBridge.diag) return JSON.parse(AndroidBridge.diag() || '{}'); } catch (e) {} return null; }
function nFmt(ts) { if (!ts) return 'لسه مفيش'; try { return new Date(ts).toLocaleTimeString('ar-EG', {hour: '2-digit', minute: '2-digit', second: '2-digit'}); } catch (e) { return '-'; } }
function notifPanel() {
  const d = nDiag(); if (!d) return '';
  const ok = x => x ? 'تمام' : 'لا';
  return `<div id="npanel"><div class="hint">الإشعارات مسموحة: ${ok(d.notif)} · قناة الطلبات: ${d.chan >= 4 ? 'تمام' : d.chan < 0 ? 'هتتعمل مع أول إشعار' : 'لا (مستواها قليل)'} · البطارية بدون قيود: ${ok(d.battery)}<br>تسجيل الجهاز للإشعارات: ${d.tokstat ? esc(d.tokstat.split(' @ ')[0] === '200' ? 'تمام' : 'مشكلة، كود ' + d.tokstat.split(' @ ')[0]) : 'لسه'} · آخر إشعار وصل والتطبيق مفتوح: ${nFmt(d.lastpush)}<br><span dir="ltr">${esc(d.brand || '')} · Android ${esc(String(d.sdk || ''))}</span></div>
  <button class="btn" id="n1">١. السماح بالإشعارات</button><button class="btn" id="n2">٢. البطارية: بدون قيود</button><button class="btn" id="n3">٣. فتح إعدادات التشغيل التلقائي</button><button class="btn ghost" id="n4">٤. جرّب وصول الإشعارات (هيوصلك إشعار بعد ١٥ ثانية)</button>
  <div class="hint">التشغيل التلقائي في بعض الموبايلات (شاومي، سامسونج، أوبو...) أندرويد مبيسمحش للتطبيق يفعّله بنفسه. بنفتحلك الصفحة، وإنت بس بتشغّل مشاوير فيها. بعد زر ٤ اقفل التطبيق وانتظر.</div></div>`;
}
function notifBind(root) {
  const g = id => root.querySelector('#' + id); if (!g('n1')) return;
  const rf = () => setTimeout(() => { const p = root.querySelector('#npanel'); if (p) { p.outerHTML = notifPanel(); notifBind(root); } }, 1500);
  g('n1').onclick = () => { try { AndroidBridge.reqNotif(); } catch (e) {} rf(); };
  g('n2').onclick = () => { try { AndroidBridge.reqBattery(); } catch (e) {} rf(); };
  g('n3').onclick = () => { try { AndroidBridge.openAutostart(); } catch (e) {} };
  g('n4').onclick = () => api('/push-test', {delay: 15}).then(() => toast('هيوصلك إشعار بعد ١٥ ثانية. اقفل التطبيق دلوقتي')).catch(er => toast(er.message));
}
function notifOnboard() {
  try { if (!S.token || !nDiag() || localStorage.getItem('mashaweer.onb2') === '1' || document.getElementById('nob')) return; } catch (e) { return; }
  const b = document.createElement('div'); b.id = 'nob'; b.className = 'ubox-wrap';
  b.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
  b.innerHTML = '<div class="card" style="max-width:420px;width:100%"><h3>خلّي الإشعارات توصلك</h3><p class="hint">عشان توصلك الطلبات والرسايل حتى والتطبيق مقفول، فعّل الخطوات دي مرة واحدة.</p>' + notifPanel() + '<button class="btn ghost" id="nobx">تم، كمّل</button></div>';
  document.body.appendChild(b); notifBind(b);
  b.querySelector('#nobx').onclick = () => { try { localStorage.setItem('mashaweer.onb2', '1'); } catch (e) {} b.remove(); };
}
let custSynced = false;
function route() { if (S.token && S.user && S.user.role !== 'driver' && !custSynced) { custSynced = true; watchBg(true); } if (S.token && S.user && S.user.termsOk !== false) setTimeout(notifOnboard, 1200); if (S.token && S.user && S.user.termsOk === false) return termsGate(); if (S.token && S.user && S.user.role === 'driver' && tab !== 'me') return driverView(); tab === 'orders' ? ordersView() : tab === 'me' ? meView() : homeView(); }

function homeView() { if (S.user && S.user.role === 'driver') return driverView();
  shell('مشاوير', `
  <div class="hero"><h3>أهلاً ${esc((S.user.name || '').split(' ')[0])} في مشاوير</h3><div class="loc"><svg width="14" height="14" viewBox="0 0 24 24" fill="#F5A623"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/></svg> طهطا</div><div style="position:absolute;left:10px;top:8px;opacity:.95">${LOGO(70)}</div></div>
  <div class="tiles">
    <button class="tile t-ride ${RIDES_ENABLED ? '' : 'off'}" id="t-ride">${I.car}<span>مشاوير الركاب</span>${RIDES_ENABLED ? '' : '<small>قريباً</small>'}</button>
    <button class="tile t-parcel" id="t-parcel">${I.box}<span>توصيل الأغراض</span></button>
    <button class="tile t-food" id="t-food">${I.fork}<span>توصيل الطلبات</span></button>
  </div>
  <button class="btn ghost" id="drvbtn" style="margin:10px 0">🚗 السائقين المتاحين دلوقتي</button>
  ${nearbyBox('hmap')}<div class="sec">آخر طلباتك</div><div id="recent"><div class="card empty">...</div></div>`);
  document.getElementById('t-food').onclick = () => orderForm('food');
  document.getElementById('t-parcel').onclick = () => orderForm('parcel');
  document.getElementById('t-ride').onclick = () => RIDES_ENABLED ? orderForm('ride') : toast('خدمة الركاب قريباً بإذن الله');
  document.getElementById('drvbtn').onclick = () => driversView(); startNearby('hmap');
  go(api('/orders'), r => { const el = document.getElementById('recent'); if (!el) return; el.innerHTML = r.orders.length ? r.orders.slice(0, 3).map(orderCard).join('') : '<div class="card empty">لا توجد طلبات بعد.<br>اختار خدمة من الأعلى وابدأ.</div>'; bindCards(); });
}
function nearbyBox(mapId) { return `<div class="card"><b>السائقين المتاحين قريب منك</b><div class="hint">في نطاق ٥ كم. الأزرق للسائقين، والأحمر لموقعك. مواقع السائقين تقريبية لحماية الخصوصية، والتحديث كل ٣٠ ثانية. الظهور مش ضمان قبول الطلب.</div><button class="btn ghost near-loc" type="button">حدد موقعي لعرض السائقين</button><div class="near-status hint">جاري تحديد موقعك...</div></div>${mapId ? `<div class="map big" id="${mapId}"></div>` : ''}<div class="near-list"></div>`; }
function startNearby(mapId, sharedMap) {
  let stopped=false,busy=false,loc=null,markers=[],tick=null,meMarker=null,centered=false;
  const status=document.querySelector('.near-status'),list=document.querySelector('.near-list');
  const m=sharedMap || (mapId ? mountMap(mapId,()=>{}) : null);
  const clear=()=>{markers.forEach(x=>x.remove());markers=[];};
  const setStatus=t=>{if(!stopped&&status)status.textContent=t;};
  const refresh=async()=>{
    if(stopped||busy||document.hidden)return;
    if(!loc || Date.now()-loc.at>90000){clear();if(list)list.innerHTML='';setStatus('حدد موقعك الحالي عشان نعرض السائقين القريبين.');return;}
    busy=true;
    try { const r=await api('/drivers/online?lng='+loc.ll[0]+'&lat='+loc.ll[1],null,true);if(stopped)return;clear();
      setStatus(r.drivers.length ? r.drivers.length+' سائق متاح في نطاق ٥ كم · آخر تحديث '+new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}) : 'مفيش سائقين متاحين ظاهرين قريب منك دلوقتي. تقدر تعمل طلب عادي.');
      if(list)list.innerHTML=r.drivers.map(d=>`<div class="card"><div class="row"><b>${esc(d.name)}</b><span>${d.avg ? '★ '+esc(d.avg)+' ('+esc(d.ratings)+')' : 'لسه مفيش تقييم'}</span></div><div class="hint">${esc(d.vehicle)}</div></div>`).join('');
      if(map && m===map){const groups={};r.drivers.forEach(d=>{const k=d.ll.join(',');(groups[k]||(groups[k]=[])).push(d);});Object.values(groups).forEach(g=>{const el=document.createElement('div');el.className='near-pin';el.textContent=g.length>1?String(g.length):'●';el.setAttribute('aria-label',(g.length>1?g.length+' سائقين قريبين':'سائق قريب')+'، موقع تقريبي');const text='سائق قريب منك';markers.push(new maplibregl.Marker({element:el}).setLngLat(g[0].ll).setPopup(new maplibregl.Popup({offset:20}).setText(text+' · مواقع تقريبية')).addTo(map));});if(mapId && !centered){map.easeTo({center:loc.ll,zoom:13});centered=true;}}
    } catch(e){clear();if(list)list.innerHTML='';setStatus('مش قادرين نحدّث السائقين دلوقتي. جرّب تحديد موقعك تاني.');} finally{busy=false;}
  };
  const locate=(focus=false)=>{if(!navigator.geolocation)return setStatus('تحديد الموقع مش مدعوم على الجهاز ده.');if(!loc)setStatus('جاري تحديد موقعك...');navigator.geolocation.getCurrentPosition(p=>{if(stopped)return;const ll=[p.coords.longitude,p.coords.latitude];if(ll[0]<31.3||ll[0]>31.7||ll[1]<26.6||ll[1]>26.95){clear();if(list)list.innerHTML='';loc=null;if(meMarker){meMarker.remove();meMarker=null;}return setStatus('موقعك خارج نطاق طهطا.');}loc={ll,at:p.timestamp||Date.now()};if(map)map.__customerLL=ll;if(map && map===m){if(meMarker)meMarker.remove();const el=document.createElement('div');el.className='customer-pin';el.textContent='أنت';meMarker=new maplibregl.Marker({element:el}).setLngLat(ll).setPopup(new maplibregl.Popup({offset:18}).setText('موقعك الحالي')).addTo(map);if(focus){document.getElementById(mapId||'map')?.scrollIntoView({block:'center',behavior:'smooth'});const bb=new maplibregl.LngLatBounds(ll,ll);markers.forEach(x=>bb.extend(x.getLngLat()));map.fitBounds(bb,{padding:65,maxZoom:15});centered=true;}}refresh();},()=>{clear();if(list)list.innerHTML='';loc=null;if(meMarker){meMarker.remove();meMarker=null;}setStatus('اسمح بتحديد موقعك لعرض السائقين القريبين.');},{enableHighAccuracy:true,timeout:12000,maximumAge:15000});};
  document.querySelectorAll('.near-loc').forEach(b=>b.onclick=()=>locate(true));locate();tick=setInterval(()=>{if(!document.hidden)locate();},30000);
  window.nearStop=()=>{stopped=true;clearInterval(tick);clear();if(meMarker)meMarker.remove();};
}
function driversView() {shell('السائقين القريبين',nearbyBox('dmap'),{back:()=>route(),tabs:false});startNearby('dmap');}
// ---------- السعر ----------
function estimateBox(o) { return o.estimate && !o.price ? `<div class="card pbox"><b>السعر التقريبي: ${esc(o.estimate)} جنيه</b><div class="hint">تقدير عند إنشاء الطلب، مش سعر متفق عليه. السعر النهائي لازم توافقوا عليه الاتنين.</div></div>` : ''; }
function priceBox(o, side) { return estimateBox(o) + agreedBox(o, side); }
function agreedBox(o, side) {
  if (!o.driver || !['accepted', 'picked'].includes(o.status) && !o.price) return o.price ? `<div class="card pbox"><b>السعر المتفق عليه: ${o.price} جنيه</b><div class="hint">الدفع كاش للسائق</div></div>` : '';
  if (o.price) return `<div class="card pbox"><b>السعر المتفق عليه: ${o.price} جنيه</b><div class="hint">الدفع كاش للسائق، التطبيق مش بيتعامل مع فلوس</div></div>`;
  const other = side === 'customer' ? 'السائق' : 'العميل';
  const inp = `<input class="pin" id="pp-${o.id}" inputmode="numeric" dir="ltr" maxlength="4" placeholder="السعر بالجنيه">`;
  const mk = l => `<button class="btn or" data-po="${o.id}">${l}</button>`;
  if (!o.offer) return `<div class="card pbox"><b>السعر</b><div class="hint">لسه ما اتفقتوش على السعر. اقترح سعر وهيوصل ${other}.</div>${inp}${mk('اقترح السعر')}</div>`;
  if (o.offer.by === side) return `<div class="card pbox"><b>عرضك: ${o.offer.price} جنيه</b><div class="hint">في انتظار رد ${other}. تقدر تغيّر العرض:</div>${inp}${mk('تغيير العرض')}</div>`;
  return `<div class="card pbox"><b>${other} اقترح: ${o.offer.price} جنيه</b><button class="btn" data-pa="${o.id}" data-pr="${o.offer.price}">موافق</button><div class="hint" style="margin-top:10px">أو اقترح سعر تاني:</div>${inp}${mk('اقترح سعر تاني')}<button class="btn ghost" data-pd="${o.id}">رفض العرض</button></div>`;
}
function bindPrice(root, after) {
  root.querySelectorAll('[data-po]').forEach(b => b.onclick = () => { const id = b.dataset.po, v = (document.getElementById('pp-' + id).value || '').trim(); if (!/^\d{1,4}$/.test(v) || +v < 1 || +v > 5000) return toast('اكتب سعر صحيح من ١ إلى ٥٠٠٠ جنيه'); go(api('/orders/' + id + '/offer', {price: +v}), () => { toast('تم إرسال العرض'); after(); }); });
  root.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => go(api('/orders/' + b.dataset.pa + '/offer/accept', {price: +b.dataset.pr}), () => { toast('تم الاتفاق على السعر'); after(); }));
  root.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => go(api('/orders/' + b.dataset.pd + '/offer/decline', {}), () => { toast('تم رفض العرض'); after(); }));
}
const orderCard = o => `<div class="card" data-o="${o.id}"><div class="row"><b>${KIND[o.kind]}</b><span class="pill ${ST[o.status][1]}">${ST[o.status][0]}</span></div><div class="hint">${esc(o.from) || 'نقطة على الخريطة'} ← ${esc(o.to) || 'نقطة على الخريطة'}<br>${fmt(o.at)}</div></div>`;
const bindCards = () => $app.querySelectorAll('[data-o]').forEach(c => c.onclick = () => orderView(c.dataset.o));

const hav = (a, b) => { const R = 6371, d = Math.PI / 180, dl = (b[1] - a[1]) * d, dg = (b[0] - a[0]) * d, x = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * d) * Math.cos(b[1] * d) * Math.sin(dg / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const TC = [31.4982, 26.7640], TV = [["ساحل طهطا", 31.4975, 26.7653, 15], ["شطورة", 31.4828, 26.7689, 15], ["بنهو", 31.5158, 26.747, 15], ["السوالم", 31.5114, 26.7847, 15], ["الحريدية القبلية", 31.4699, 26.7628, 25], ["جزيرة الخزندارية", 31.5284, 26.7682, 25], ["الشيخ زين الدين", 31.5099, 26.8031, 25], ["الصوامعة غرب", 31.5402, 26.7398, 25], ["بنجا", 31.4738, 26.8032, 25], ["الحريدية البحرية", 31.4528, 26.7644, 25], ["بني عمار", 31.5184, 26.7271, 25], ["الشيخ مسعود", 31.4485, 26.7721, 25], ["بني حرب", 31.4451, 26.7965, 35], ["نجع حمد", 31.4313, 26.771, 35], ["الجريدات", 31.437, 26.8013, 35], ["الصوالح", 31.4313, 26.7816, 35], ["الكوم الأصفر", 31.4231, 26.762, 35], ["عرب بخواج", 31.4948, 26.8192, 35], ["الجبيرات", 31.417, 26.7402, 45], ["كوم بدر", 31.4163, 26.7752, 45], ["نزلة القاضي", 31.4169, 26.7733, 45], ["داود", 31.4199, 26.8055, 45], ["نزلة عمارة", 31.4028, 26.7569, 45], ["الشيخ رحومة", 31.4199, 26.7949, 45], ["الصفيحة", 31.4057, 26.7919, 45], ["حاجر مشطا", 31.3742, 26.7956, 60], ["الخزندارية", 31.5399, 26.7865, null],["القبيصات", 31.4662, 26.7574, 25]];
const tBand = k => k <= 3.5 ? 15 : k <= 6.5 ? 25 : k <= 9.5 ? 35 : k <= 12.5 ? 45 : k <= 17 ? 60 : null;
const tPt = p => { let b = null, bd = 1e9; TV.forEach(v => { const d = hav(p, [v[1], v[2]]); if (d < bd) { bd = d; b = v; } }); if (b && bd <= 1.2) return b[3]; if (hav(p, TC) <= 3.5) return 15; if (b && bd <= 2) return b[3]; return tBand(hav(p, TC) * 1.35); };
const tahtaPrice = (a, b) => { const x = tPt(a), y = tPt(b); return x == null || y == null ? null : Math.max(x, y); };
function orderForm(kind) {
  const draft = {kind, fromLL: null, toLL: null, vehicle: 'car'}, isRide = kind === 'ride';
  shell(KIND[kind], `
  <div class="card">
   ${isRide ? `<label>نوع المركبة</label><div class="seg" id="veh"><button data-v="car" class="on">سيارة</button><button data-v="moto">موتوسيكل</button><button data-v="tuk">توكتوك</button></div><div class="hint">السعر يُتفق عليه مع السائق.</div>` : ''}
   <label>حدد على الخريطة (الأسهل)</label>
   <div class="seg" id="m"><button data-m="from" class="on">نقطة الاستلام</button><button data-m="to">نقطة التوصيل</button></div>
   <button class="btn ghost" id="loc" type="button">حدد موقعي الحالي</button>
   <div class="map big" id="map"></div><div class="hint" id="mh">اضغط على الخريطة لتحديد الموقع (اختياري).</div>
   <div id="est"></div>${nearbyBox(null)}
   <label>${kind === 'food' ? 'المحل / المطعم (الاستلام من)' : isRide ? 'من (موقعك)' : 'الاستلام من'}</label><input id="from" placeholder="اكتب اسم المكان بالظبط (مثلاً: محطة طهطا)" autocomplete="off"><div id="sg-from"></div><div id="pl-from"></div>
   <label>${isRide ? 'إلى (وجهتك)' : 'التوصيل إلى'}</label><input id="to" placeholder="اكتب اسم المكان بالظبط (مثلاً: مستشفى طهطا)" autocomplete="off"><div id="sg-to"></div><div id="pl-to"></div>
   ${isRide ? '' : `<label>${kind === 'food' ? 'الطلب (إيه المطلوب؟)' : 'وصف الغرض'}</label><textarea id="desc" placeholder="${kind === 'food' ? 'اكتب الأصناف والكميات' : 'مثال: شنطة صغيرة، مستندات...'}"></textarea>`}
   <div class="hint">الدفع كاش للسائق، والسعر يتفق عليه معه. رقمك (${esc(S.user.phone || '')}) هيظهر للسائق بعد ما يقبل الطلب.</div>
  </div>
  <button class="btn or" id="go">${isRide ? 'طلب الرحلة' : 'تأكيد الطلب'}</button>`, {back: homeView, tabs: false});
  let mode = 'from', mk = {}, PR = null; window.setTimeout(() => placeChips(draft, isRide), 50);
  const pin = (md, ll) => { // ll = [lng,lat]
    draft[md + 'LL'] = [+ll[0].toFixed(5), +ll[1].toFixed(5)];
    if (mk[md]) mk[md].remove();
    if (!map) return;
    const el = document.createElement('div'); el.className = 'pin2 pn-' + md; el.textContent = md === 'from' ? 'من' : 'إلى';
    mk[md] = new maplibregl.Marker({element: el, anchor: 'bottom'}).setLngLat(ll).addTo(map);
    drawRoute();
  };
  const setMode = md => { mode = md; document.querySelectorAll('#m button').forEach(x => x.classList.toggle('on', x.dataset.m === md)); };
  let estSeq = 0;
  const drawRoute = async () => {
    draft.est=null; const a = draft.fromLL, b = draft.toLL, box = document.getElementById('est');
    const clearLine = () => { try { if (map && map.getSource('rt')) { map.removeLayer('rt'); map.removeSource('rt'); } } catch (e) {} };
    if (!a || !b) { clearLine(); if (box) box.innerHTML = PR && PR.on ? '<div class="card pbox"><div class="hint">حدد نقطة الاستلام والتوصيل على الخريطة وهنحسبلك السعر التقريبي.</div></div>' : ''; return; }
    const seq = ++estSeq; let km = null, geo = null, approx = false;
    try { const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000); const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${a[0]},${a[1]};${b[0]},${b[1]}?overview=full&geometries=geojson`, {signal: ctl.signal})).json(); if (r.routes && r.routes[0]) { km = r.routes[0].distance / 1000; geo = r.routes[0].geometry; } } catch (e) {}
    if (seq !== estSeq) return;
    if (km == null) { km = hav(a, b) * 1.35; approx = true; }
    clearLine();
    if (geo && map) { const add = () => { try { map.addSource('rt', {type: 'geojson', data: {type: 'Feature', geometry: geo}}); map.addLayer({id: 'rt', type: 'line', source: 'rt', paint: {'line-color': '#2F6FE4', 'line-width': 5, 'line-opacity': .85}}); } catch (e) {} }; map.isStyleLoaded() ? add() : map.once('load', add); }
    if (map) { const bb = new maplibregl.LngLatBounds(a, a).extend(b); map.fitBounds(bb, {padding: 50, maxZoom: 16, duration: 500}); }
    if (box && PR && PR.on) {
      const k2 = isRide ? draft.vehicle : 'delivery', r = (PR.perKm || {})[k2], bs = (PR.bases || {})[k2] ?? PR.base ?? 0, mn = (PR.mins || {})[k2] ?? PR.min ?? 0, est = tahtaPrice(a, b);
      if (est == null) { box.innerHTML = `<div class="card pbox"><b>السعر بالاتفاق مع السائق</b><div class="hint">المسافة حوالي ${km.toFixed(1)} كم. السعر لسه مش محدد للمنطقة دي، بتتفق عليه مع السائق.</div></div>`; draft.est = null; return; }
      box.innerHTML = `<div class="card pbox"><b>السعر: ${est} جنيه</b><div class="hint">${est === 15 ? 'سعر ثابت ١٥ جنيه داخل مدينة طهطا.' : 'سعر حسب المسافة داخل مركز طهطا.'} الدفع كاش للسائق، والسعر النهائي بتتفقوا عليه إنتم الاتنين.</div></div>`; draft.est = est;
    }
  };
  const locate = (auto) => {
    if (!navigator.geolocation) return auto || toast('الجهاز لا يدعم تحديد الموقع');
    const h = document.getElementById('mh'); if (h && !auto) h.textContent = 'بحدد موقعك...';
    navigator.geolocation.getCurrentPosition(p => {
      const ll = [p.coords.longitude, p.coords.latitude];
      if (ll[0] < 31.3 || ll[0] > 31.7 || ll[1] < 26.6 || ll[1] > 26.95) { if (h) h.textContent = 'موقعك خارج طهطا. حدد النقطة على الخريطة.'; return auto || toast('موقعك مش في طهطا'); }
      const md = auto ? (kind === 'food' ? 'to' : 'from') : mode; pin(md, ll); setMode(md);
      if (map) map.easeTo({center: ll, zoom: 16}); if (h) h.textContent = 'تم تحديد موقعك. تقدر تحرك النقطة بالضغط على مكان تاني.';
    }, () => { if (h) h.textContent = auto ? 'اضغط على الخريطة لتحديد الموقع (اختياري).' : 'مقدرتش أحدد موقعك. اتأكد إن الموقع شغال وإن التطبيق مسموح له.'; }, {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000});
  };
  const m = mountMap('map', ll => pin(mode, [ll.lng, ll.lat])); startNearby(null, map);
  const BB = '31.3,26.6,31.7,26.95';
  const geoSearch = async q => {
    const ctl = () => { const c = new AbortController(); setTimeout(() => c.abort(), 7000); return c.signal; };
    try { const r = await (await fetch('https://photon.komoot.io/api/?limit=5&bbox=' + BB + '&lat=26.769&lon=31.502&q=' + encodeURIComponent(q), {signal: ctl()})).json();
      const l = (r.features || []).map(f => { const x = f.properties || {}; return {name: x.name || x.street || '', sub: [x.street && x.name ? x.street : '', x.city || x.county || x.district || ''].filter(Boolean).join('، '), ll: f.geometry.coordinates}; }).filter(x => x.name && x.ll[0] > 31.3 && x.ll[0] < 31.7 && x.ll[1] > 26.6 && x.ll[1] < 26.95);
      if (l.length) return l; } catch (e) {}
    try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&bounded=1&accept-language=ar&viewbox=31.3,26.95,31.7,26.6&q=' + encodeURIComponent(q), {signal: ctl()})).json();
      return r.map(x => ({name: x.name || x.display_name.split(',')[0], sub: x.display_name.split(',').slice(1, 3).join('،').trim(), ll: [+x.lon, +x.lat]})); } catch (e) {}
    return null;
  };
  const bindSearch = f => {
    const inp = document.getElementById(f), host = document.getElementById('sg-' + f); let tm = null, seq = 0;
    const run = async () => {
      const q = inp.value.trim(); if (q.length < 3) { host.innerHTML = ''; return; }
      const my = ++seq; host.innerHTML = '<div class="hint">بدوّر على المكان...</div>';
      const res = await geoSearch(q); if (my !== seq) return;
      if (res === null) { host.innerHTML = '<div class="hint">مقدرتش أدوّر دلوقتي. حدد المكان على الخريطة.</div>'; return; }
      if (!res.length) { host.innerHTML = '<div class="hint">ملقيتش المكان ده في طهطا. جرّب اسم تاني أو حدده على الخريطة.</div>'; return; }
      const choose = (x, byUser) => { pin(f, x.ll); setMode(f); if (map && !(draft.fromLL && draft.toLL)) map.easeTo({center: x.ll, zoom: 16}); if (byUser) inp.value = x.name; };
      choose(res[0], false);
      host.innerHTML = '<div class="hint">اتحدد على الخريطة: <b>' + esc(res[0].name) + (res[0].sub ? ' (' + esc(res[0].sub) + ')' : '') + '</b>. لو مش ده، اختار:</div>' + res.map((x, i) => '<button class="chip" type="button" data-sg="' + i + '">' + esc(x.name) + (x.sub ? ' - ' + esc(x.sub) : '') + '</button>').join(' ');
      host.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { const x = res[+b.dataset.sg]; choose(x, true); host.innerHTML = '<div class="hint">اتحدد على الخريطة: <b>' + esc(x.name) + '</b></div>'; });
    };
    inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 900); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tm); run(); inp.blur(); } });
  };
  bindSearch('from'); bindSearch('to');
  document.getElementById('loc').onclick = () => locate(false);
  fetch('https://mashaweer-app.github.io/pricing.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.json()).then(r => { PR = r; drawRoute(); }).catch(() => {}); drawRoute();
  window.setTimeout(() => locate(true), 400);
  document.querySelectorAll('#m button').forEach(b => b.onclick = () => { mode = b.dataset.m; document.querySelectorAll('#m button').forEach(x => x.classList.toggle('on', x === b)); });
  const veh = document.getElementById('veh');
  if (veh) veh.querySelectorAll('button').forEach(b => b.onclick = () => { draft.vehicle = b.dataset.v; veh.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); drawRoute(); });
  document.getElementById('go').onclick = () => {
    const v = id => (document.getElementById(id)?.value || '').trim();
    Object.assign(draft, {from: v('from'), to: v('to'), desc: v('desc')}); draft.cid = draft.cid || ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    if (!(draft.from || draft.fromLL)) return toast('حدد مكان الاستلام');
    if (!(draft.to || draft.toLL)) return toast('حدد مكان التوصيل');
    if (!isRide && !draft.desc) return toast('اكتب وصف الطلب');
    go(api('/orders', draft), r => orderView(r.order.id));
  };
}


// ---- أماكني ----
function placesView() {
  shell('أماكني المحفوظة', '<div class="card empty">...</div>', {back: () => route(), tabs: false});
  go(api('/places'), r => { const el = document.querySelector('.body'); if (!el) return;
    el.innerHTML = '<div class="card"><b>أماكنك (' + ar(r.places.length) + ' من ١٠)</b><div class="hint">بتظهر لك وانت بتعمل طلب، تضغط عليها والعنوان يتكتب لوحده. تضيف مكان جديد من شاشة الطلب بزر "حفظ".</div></div>' +
      (r.places.length ? r.places.map(p => '<div class="card"><b>' + esc(p.name) + '</b><div class="hint">' + placeTxt(p.text, p.ll) + '</div><button class="btn red" data-del="' + p.id + '">مسح</button></div>').join('') : '<div class="card empty">لسه مفيش أماكن محفوظة</div>');
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'اضغط تاني لتأكيد المسح'; return; } go(api('/places/' + b.dataset.del + '/delete', {}), () => placesView()); }); });
}
// ---- بلّغ عن مشكلة ----
function problemView() {
  let kind = 'bug';
  shell('بلّغ عن مشكلة', `<div class="card"><b>إيه المشكلة؟</b><div class="seg" id="pk" style="margin-top:10px"><button data-k="bug" class="on">عطل في التطبيق</button><button data-k="user">مشكلة مع شخص</button><button data-k="safety">أمان</button><button data-k="other">أخرى</button></div>
   <label>اشرح المشكلة</label><textarea id="ptx" maxlength="1000" placeholder="اكتب اللي حصل بالتفصيل. لو في رقم طلب اكتبه."></textarea>
   <div class="hint">البلاغ ده بيوصل لإدارة مشاوير وبتراجعه. ما تكتبش كلمات سر أو أرقام كروت.</div><button class="btn or" id="psend">إرسال البلاغ</button></div>`, {back: () => route(), tabs: false});
  document.querySelectorAll('#pk button').forEach(b => b.onclick = () => { kind = b.dataset.k; document.querySelectorAll('#pk button').forEach(x => x.classList.toggle('on', x === b)); });
  document.getElementById('psend').onclick = () => { const t = document.getElementById('ptx').value.trim(); if (t.length < 5) return toast('اكتب المشكلة الأول'); const m = t.match(/\bM[0-9A-F]{8}\b/i); go(api('/problems', {kind, text: t, orderId: m ? m[0].toUpperCase() : undefined}), () => { toast('وصل بلاغك، شكراً'); route(); }); };
}
const KINDS_P = {bug: 'عطل', user: 'مشكلة مع شخص', safety: 'أمان', other: 'أخرى'};
function adminReportsView() {
  shell('البلاغات والمشاكل', '<div class="card empty">...</div>', {back: () => route(), tabs: false});
  go(api('/admin/problems'), p => go(api('/admin/reports'), r => { const el = document.querySelector('.body'); if (!el) return;
    const fd = x => { try { return new Date(x).toLocaleString('ar-EG', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}); } catch (e) { return ''; } };
    el.innerHTML = '<div class="card"><b>مشاكل مبلّغ عنها (' + ar(p.problems.length) + ')</b></div>' +
      (p.problems.length ? p.problems.map(x => '<div class="card"><b>' + esc(KINDS_P[x.kind] || x.kind) + (x.status === 'done' ? ' · تم' : ' · جديد') + '</b><div class="hint">' + esc(x.name) + ' · ' + esc(x.email) + (x.phone ? ' · <span dir="ltr">' + esc(x.phone) + '</span>' : '') + (x.order_id ? '<br>الطلب: ' + esc(x.order_id) : '') + ' · ' + fd(x.created_at) + '</div><p>' + esc(x.body) + '</p>' + (x.status === 'done' ? '' : '<button class="btn ghost" data-pr="' + x.id + '">تم التعامل معاها</button>') + '</div>').join('') : '<div class="card empty">مفيش</div>') +
      '<div class="card"><b>بلاغات الشات (' + ar(r.reports.length) + ')</b></div>' +
      (r.reports.length ? r.reports.map(x => '<div class="card"><b>' + esc(x.reporter) + ' بلّغ عن ' + esc(x.reported) + '</b><div class="hint">الطلب ' + esc(x.order_id || '-') + ' · ' + fd(x.created_at) + '<br>' + esc(x.reason || '') + '</div>' + (x.chat.length ? '<div class="hint">آخر رسائل الشات:' + x.chat.map(m => '<br>' + (m.sender_id === x.reporter_id ? esc(x.reporter) : esc(x.reported)) + ': ' + esc(m.body)).join('') + '</div>' : '') + '</div>').join('') : '<div class="card empty">مفيش</div>');
    el.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => go(api('/admin/problems/' + b.dataset.pr + '/resolve', {}), () => adminReportsView())); }));
}
// ---- أماكن محفوظة في شاشة الطلب ----
function placeChips(draft, isRide) {
  const host = document.getElementById('pl-from'); if (!host) return;
  go(api('/places', undefined, true), r => {
    const list = r.places || [];
    const row = (field, llk) => `<div class="hint" style="margin:4px 0">${list.length ? 'أماكنك: ' + list.map(p => `<button class="chip" data-f="${field}" data-i="${p.id}">${esc(p.name)}</button>`).join(' ') : ''} <button class="chip" data-sv="${field}">+ حفظ المكان ده</button></div><div id="sv-${field}"></div>`;
    document.getElementById('pl-from').innerHTML = row('from'); document.getElementById('pl-to').innerHTML = row('to');
    document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const p = list.find(x => String(x.id) === b.dataset.i); if (!p) return; const f = b.dataset.f; document.getElementById(f).value = p.text || p.name; draft[f + 'LL'] = p.ll || null; toast('تم اختيار ' + p.name); });
    document.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { const f = b.dataset.sv, txt = document.getElementById(f).value.trim(), ll = draft[f + 'LL']; if (!txt && !ll) return toast('اكتب العنوان أو حدد نقطة على الخريطة الأول'); const h = document.getElementById('sv-' + f); h.innerHTML = '<input id="svn-' + f + '" maxlength="30" placeholder="اسم المكان (مثلاً: البيت، الشغل)"><button class="btn ghost" id="svg-' + f + '">حفظ</button>'; document.getElementById('svg-' + f).onclick = () => go(api('/places', {name: document.getElementById('svn-' + f).value, text: txt || undefined, ll}), () => { toast('اتحفظ'); placeChips(draft, isRide); }); });
  });
}

function stepper(st) {
  const order = ['new', 'accepted', 'picked', 'done'], i = order.indexOf(st);
  return `<div class="steps">${order.map((k, j) => `<div class="${j <= i ? 'd' : ''}"><i></i>${ST[k][0]}</div>`).join('')}</div>`;
}
const mapsLink = ll => 'https://www.google.com/maps?q=' + ll[1] + ',' + ll[0];
const placeTxt = (t, ll) => t ? esc(t) : 'نقطة على الخريطة' + (ll ? ` · <a href="${mapsLink(ll)}">افتح في الخرائط</a>` : '');
const starsH = v => { v = +v || 0; return '<span class="stars-r" aria-label="' + v + ' من 5">' + [0, 1, 2, 3, 4].map(i => '<i style="--f:' + Math.round(Math.max(0, Math.min(1, v - i)) * 100) + '%">★</i>').join('') + '</span>'; };
const avgTxt = (v, n) => v ? ' · ' + starsH(v) + ' ' + String(v).replace('.', '٫') + (n ? ' (' + ar(n) + ' تقييم)' : '') : '';
const histRow = o => `<div class="card dc"><div class="row"><b>${KIND[o.kind]}</b><span class="hint">${fmt(o.at)}</span></div><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div><div class="hint">العميل: ${esc(o.customer)}${o.price ? ' · السعر: <b>' + ar(o.price) + ' جنيه</b>' : ''}</div><div class="hint">الحالة: ${o.returned ? 'رجّعته' : ({done: 'مكتمل', cancelled: 'ملغي', accepted: 'جاري', picked: 'جاري'}[o.status] || o.status)}</div></div>`;
function historyView(type, title) {
  shell(title, '<div id="hv"><p class="hint" style="text-align:center">جاري التحميل...</p></div>', {dark: true, tabs: false, back: () => driverView()});
  api('/driver/history?type=' + type).then(r => { const el = document.getElementById('hv'); if (!el) return; el.innerHTML = r.orders.length ? r.orders.map(histRow).join('') : '<p class="hint" style="text-align:center">مفيش طلبات هنا لسه</p>'; }).catch(e => { console.log('HISTERR', e && e.message); const el = document.getElementById('hv'); if (el) el.innerHTML = '<p class="hint" style="text-align:center">مش قادرين نحمّل دلوقتي، ارجع وجرب تاني</p>'; });
}
function countUp(el) { const to = +el.dataset.n || 0; if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = ar(to); return; } let t0 = null; const step = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / 600); el.textContent = ar(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
function pickBox(o, side) {
  if (!o.driver || !['accepted', 'picked', 'done'].includes(o.status)) return '';
  if (side === 'customer') return `<div class="card pbox"><b>${o.status === 'accepted' ? 'السائق لسه ما استلمش الغرض' : 'تم استلام طلبك'}</b></div>`;
  if (o.status !== 'accepted') return '';
  return `<div class="card pbox"><b>تأكيد الاستلام</b><div class="hint">أكد بعد ما تستلم الغرض.</div><button class="btn or" data-pk="${esc(o.id)}">تم استلام الغرض</button></div>`;
}
function bindPick(root, after) { root.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => go(api('/orders/' + b.dataset.pk + '/pickup', {}), r => { toast('تم تأكيد استلام الطلب'); after(); })); }
function delBox(o, side) {
  if (o.status !== 'picked' || !o.driver) return '';
  const mine = side === 'customer' ? o.delCust : o.delDrv, ot = side === 'customer' ? o.delDrv : o.delCust, otherN = side === 'customer' ? 'السائق' : 'العميل';
  return `<div class="card pbox"><b>تأكيد التوصيل</b><div class="hint">التوصيل يتم لما العميل والسائق يأكدوا الاتنين، وبعدها كل طرف يقيّم التاني.</div><div class="hint">أنت: ${mine ? '✓ أكدت' : 'لسه'} · ${otherN}: ${ot ? '✓ أكد' : 'لسه'}</div>${mine ? '' : `<button class="btn or" data-dv="${o.id}">${side === 'customer' ? 'تم الاستلام' : 'تم التوصيل'}</button>`}</div>`;
}
function bindDel(root, after) { root.querySelectorAll('[data-dv]').forEach(b => b.onclick = () => go(api('/orders/' + b.dataset.dv + '/delivered', {}), r => { toast(r.status === 'done' ? 'تم تأكيد التوصيل من الطرفين' : 'تم تأكيدك، في انتظار الطرف التاني'); after(); })); }
function moveDriverMarker(loc) {
  if(loc && loc.at && Date.now()-Date.parse(loc.at)>15000)loc=null;
  if(loc && map){if(!window._dm||window._dmMap!==map){window._dm=new maplibregl.Marker({color:'#2F6FE4'}).setLngLat(loc.ll).setPopup(new maplibregl.Popup().setText('سائق طلبك')).addTo(map);window._dmMap=map;}else{const marker=window._dm,m=map,a=marker.getLngLat(),b=loc.ll,t0=performance.now();const move=t=>{if(map!==m||window._dm!==marker)return;const k=Math.min(1,(t-t0)/700);marker.setLngLat([a.lng+(b[0]-a.lng)*k,a.lat+(b[1]-a.lat)*k]);if(k<1)requestAnimationFrame(move);};requestAnimationFrame(move);}}
  else if(window._dm){window._dm.remove();window._dm=null;window._dmMap=null;}
}
function orderView(id) {
  shell('تفاصيل الطلب', '<div id="odetail"><div class="card empty">...</div></div><div id="ordernear">'+nearbyBox('omap')+'</div>', {back: () => { tab = 'orders'; ordersView(); }});
  const draw = r => {
    const o = r.order, [lbl, cls] = ST[o.status], el = document.getElementById('odetail'); if (!el) return;
    const keep = map && document.getElementById('map');
    el.innerHTML = `<div class="card">
     <div class="row"><b>${KIND[o.kind]}</b><span class="pill ${cls}">${lbl}</span></div>
     ${o.status !== 'cancelled' ? stepper(o.status) : ''}
     <p>من: ${placeTxt(o.from, o.fromLL)}<br>إلى: ${placeTxt(o.to, o.toLL)}</p>
     ${o.desc ? `<p>${esc(o.desc)}</p>` : ''}
     <div class="hint">رقم الطلب ${esc(o.id)} · ${fmt(o.at)}</div>
     ${o.driver ? `<p>السائق: <b>${esc(o.driver)}</b>${avgTxt(o.driverAvg, o.driverRatings)}${o.driverVehicle ? ' · ' + esc(o.driverVehicle) : ''}${o.driverPhone ? `<br>رقم التواصل: <a href="tel:${esc(o.driverPhone)}" dir="ltr">${esc(o.driverPhone)}</a>` : ''}</p>` : o.status === 'new' ? '<p class="hint">في انتظار قبول سائق...</p>' : ''}
     ${o.driverLoc ? `<div class="hint">موقع السائق بيتحدث حوالي كل ثانيتين والتطبيق مفتوح، حسب GPS والنت. لو آخر موقع قديم بنخفيه لحد ما يتحدث · <button type="button" class="btn ghost" id="show-driver">موقع السائق على الخريطة</button> <a href="${mapsLink(o.driverLoc.ll)}">افتح في الخرائط</a></div>` : ''}
    </div>${priceBox(o, 'customer')}${pickBox(o, 'customer')}${delBox(o, 'customer')}${o.status === 'done' && o.driver ? (o.rating ? `<div class="card" style="text-align:center">تقييمك للسائق: ${starsH(o.rating)}</div>` : `<div class="card" style="text-align:center"><b>قيّم السائق</b><div class="stars" id="st">${[1, 2, 3, 4, 5].map(n => `<button data-s="${n}" class="sb">★</button>`).join('')}</div></div>`) : ''}${o.status === 'new' || o.status === 'accepted' ? '<button class="btn red" id="cx">إلغاء الطلب</button>' : ''}`;
    if (o.driver && ['accepted', 'picked'].includes(o.status)) { const cb = document.createElement('button'); cb.className = 'btn ghost'; cb.id = 'chat'; chatBtn(cb, id, '💬 شات مع السائق'); cb.onclick = () => chatView(id, () => orderView(id)); const pb = el.querySelector('.card'); pb.insertAdjacentElement('afterend', cb); }
    bindPrice(el, () => window.__refresh && window.__refresh()); bindPick(el, () => window.__refresh && window.__refresh()); bindDel(el, () => window.__refresh && window.__refresh());
    if (keep) { const nw = document.getElementById('map'); if (nw) { nw.replaceWith(keep); try { map.resize(); } catch (e) {} } else { map.remove(); map = null; } }
    document.querySelectorAll('#st [data-s]').forEach(b => b.onclick = () => { hiStars(b); go(api('/orders/' + id + '/rate', {stars: +b.dataset.s}), () => { toast('شكراً على تقييمك'); window.__refresh && window.__refresh(); }); });
    moveDriverMarker(o.driverLoc);
    const showDriver=document.getElementById('show-driver');if(showDriver)showDriver.onclick=()=>{const el=document.getElementById('omap');if(el)el.scrollIntoView({block:'center',behavior:'smooth'});if(map){const bb=new maplibregl.LngLatBounds(o.driverLoc.ll,o.driverLoc.ll);if(map.__customerLL)bb.extend(map.__customerLL);map.fitBounds(bb,{padding:65,maxZoom:15});}if(window._dm)window._dm.togglePopup();};
    const cx = document.getElementById('cx'); if (cx) cx.onclick = () => go(api('/orders/' + id + '/cancel', {}), () => orderView(id));
  };
  startNearby('omap');
  const poll = quietPoll(() => api('/orders/' + id, null, true), draw);
  window.__refresh = poll; poll(); timer = setInterval(()=>{if(!document.hidden)poll();}, 10000);
  let fastBusy=false,fastDead=false,fastDelay=2000,fastTimer;
  const fast=async()=>{if(fastDead)return;if(document.hidden){fastTimer=setTimeout(fast,2000);return;}if(!fastBusy){fastBusy=true;try{const r=await api('/orders/'+id+'/location',null,true);if(!fastDead){moveDriverMarker(r.driverLoc);fastDelay=r.active?2000:10000;}}catch(e){fastDelay=Math.min(30000,fastDelay*2);}finally{fastBusy=false;}}if(!fastDead)fastTimer=setTimeout(fast,fastDelay);};fastTimer=setTimeout(fast,2000);window.fastStop=()=>{fastDead=true;clearTimeout(fastTimer);};
}
const SEEN_K = 'mashaweer.chatseen'; let seenM = {}; try { seenM = JSON.parse(localStorage.getItem(SEEN_K) || '{}'); } catch (e) {}
const unreadN = {};
const chatBadge = id => unreadN[id] ? '<span class="cbadge">' + (unreadN[id] > 9 ? '9+' : unreadN[id]) + '</span>' : '';
const chatBtn = (b, id, label) => { b.dataset.cid = id; b.dataset.label = label; b.innerHTML = label + chatBadge(id); };
const updBadges = () => document.querySelectorAll('[data-cid]').forEach(b => { b.innerHTML = b.dataset.label + chatBadge(b.dataset.cid); });
const markSeen = (id, last) => { seenM[id] = Math.max(seenM[id] || 0, last || 0); try { localStorage.setItem(SEEN_K, JSON.stringify(seenM)); } catch (e) {} if (unreadN[id]) { unreadN[id] = 0; updBadges(); } };
let chatTickBusy = false;
setInterval(async () => {
  if (document.hidden || !S.token || chatTickBusy || document.getElementById('cm')) return;
  const ids = [...new Set([...document.querySelectorAll('[data-cid]')].map(b => b.dataset.cid))]; if (!ids.length) return;
  chatTickBusy = true;
  try { for (const id of ids) { try { const r = await api('/orders/' + id + '/messages?after=' + (seenM[id] || 0), null, true), n = (r.messages || []).filter(m => !m.mine).length; if (n !== (unreadN[id] || 0)) { unreadN[id] = n; updBadges(); } } catch (e) {} } } finally { chatTickBusy = false; }
}, 7000);
function chatView(id, back) {
  shell('الشات', `<div id="cm" class="cm"><div class="hint" style="text-align:center">...</div></div><div id="cmore"></div>
   <div class="cin" id="cin"><input id="ct" maxlength="500" placeholder="اكتب رسالة..." autocomplete="off"><button class="btn" id="cs">إرسال</button></div>
   <div class="hint" style="text-align:center">الشات نصي فقط ومتاح أثناء الطلب · <a href="#" id="cb">حظر</a> · <a href="#" id="cr">إبلاغ</a></div>`, {back, tabs: false});
  let last = 0, sending = false; const box = () => document.getElementById('cm');
  const add = ms => { const el = box(); if (!el) return; if (!last) el.innerHTML = ''; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80 || !last;
    ms.forEach(m => { last = Math.max(last, m.id); const d = document.createElement('div'); d.className = 'msg ' + (m.mine ? 'me' : 'ot'); d.innerHTML = esc(m.text) + '<small>' + new Date(m.at).toLocaleTimeString('ar-EG', {hour: '2-digit', minute: '2-digit'}) + '</small>'; el.appendChild(d); });
    if (!last) el.innerHTML = '<div class="hint" style="text-align:center">مفيش رسائل لسه. ابدأ المحادثة.</div>'; if (near) el.scrollTop = el.scrollHeight; markSeen(id, last); };
  const poll = quietPoll(() => api('/orders/' + id + '/messages?after=' + last, null, true), r => {
    if (r.messages.length) add(r.messages); else if (!last && box()) box().innerHTML = '<div class="hint" style="text-align:center">مفيش رسائل لسه. ابدأ المحادثة.</div>';
    const ci = document.getElementById('cin'), cm = document.getElementById('cmore'); if (!ci) return;
    ci.style.display = r.canSend ? '' : 'none'; cm.innerHTML = r.canSend ? '' : `<div class="hint" style="text-align:center;color:#b3262c">${r.blocked ? 'الشات متوقف (تم الحظر)' : 'الشات اتقفل بعد انتهاء الطلب'}</div>`; });
  const send = () => { const t = document.getElementById('ct'); const v = t.value.trim(); if (!v || sending) return; sending = true;
    api('/orders/' + id + '/messages', {text: v}).then(() => { t.value = ''; poll(); }).catch(e => toast(e.message)).finally(() => { sending = false; }); };
  document.getElementById('cs').onclick = send; document.getElementById('ct').onkeydown = e => { if (e.key === 'Enter') send(); };
  const two = (e, msg, fn) => { e.preventDefault(); if (!e.target.dataset.c) { e.target.dataset.c = 1; e.target.textContent = msg; return; } fn(); };
  document.getElementById('cb').onclick = e => two(e, 'اضغط تاني لتأكيد الحظر', () => go(api('/orders/' + id + '/block', {}), () => { toast('تم الحظر'); poll(); }));
  document.getElementById('cr').onclick = e => two(e, 'اضغط تاني لتأكيد الإبلاغ', () => go(api('/orders/' + id + '/report', {reason: 'بلاغ من الشات'}), () => toast('تم تسجيل البلاغ')));
  window.__refresh = poll; poll(); timer = setInterval(poll, 4000);
}
function ordersView() { if (S.user && S.user.role === 'driver') return driverView();
  shell('طلباتي', '<div class="card empty">...</div>'); window.__ptr = ordersView;
  go(api('/orders'), r => { const el = document.querySelector('.body'); if (!el) return; el.innerHTML = r.orders.length ? r.orders.map(orderCard).join('') : '<div class="card empty">لا توجد طلبات بعد.<br>اطلب أول توصيلة من الرئيسية.</div>'; bindCards(); });
}

function meView() {
  const u = S.user;
  shell('حسابي', `<div class="card"><b>${esc(u.name)}</b><div class="hint" dir="ltr" style="text-align:right">${esc(u.email)}<br>${esc(u.phone || '')}</div><div class="hint">نوع الحساب: ${u.role === 'driver' ? 'سائق' + (u.vehicle ? ' (' + (u.vehicle === 'moto' ? 'موتوسيكل' : u.vehicle === 'other' ? esc(u.vehicleText || 'أخرى') : 'سيارة') + ')' : '') : 'عميل'}</div></div>
   ${u.role === 'driver' ? `<div class="card"><b>رقم التواصل مع العملاء</b><div class="hint">بيظهر للعميل بعد ما تقبل طلبه، وللمالك. لو سبته فاضي بنستخدم رقم موبايلك.</div><input id="cph" inputmode="numeric" dir="ltr" maxlength="11" value="${esc(u.contactPhone || '')}" placeholder="${esc(u.phone || '01xxxxxxxxx')}"><button class="btn ghost" id="cphs">حفظ رقم التواصل</button></div>` : ''}
   ${u.role !== 'driver' ? '<button class="btn ghost" id="editp">تعديل البيانات</button>' : ''}
   <button class="btn ghost" id="menu2">القائمة</button>
   <button class="btn ghost" id="out">تسجيل الخروج</button><div class="lock">مشاوير · طهطا</div><div class="hint" dir="ltr" style="text-align:center;font-size:11px;opacity:.7;margin-top:6px">${esc(VER)} · web ${esc(CFG.WEB || '-')} · ${esc(u.role)} · ${esc(u.email)}</div>`, u.role === 'driver' ? {tabs: false, back: () => { tab = 'home'; driverView(); }} : undefined);
  
  const cs = document.getElementById('cphs'); if (cs) cs.onclick = () => { const x = document.getElementById('cph').value.trim(); if (!/^01[0125]\d{8}$/.test(x)) return toast('اكتب رقم موبايل مصري صحيح'); go(api('/me', {contactPhone: x}), r => { S.user = r.user; save(); toast('تم حفظ رقم التواصل'); }); };
  const ep = document.getElementById('editp'); if (ep) ep.onclick = editProfileView;
  document.getElementById('menu2').onclick = openMenu;
  document.getElementById('out').onclick = logout;
}
function editProfileView() {
  const u = S.user || {};
  shell('تعديل البيانات', `<div class="card"><b>بياناتك</b><div class="hint">غيّر اسمك أو رقم موبايلك، والتعديل بيتحفظ في حسابك على طول.</div>
   <label>الاسم</label><input id="epn" maxlength="40" value="${esc(u.name || '')}" placeholder="اكتب اسمك">
   <label>رقم الموبايل</label><input id="epp" inputmode="numeric" dir="ltr" maxlength="11" value="${esc(u.phone || '')}" placeholder="01xxxxxxxxx">
   <div class="hint">١١ رقم يبدأ بـ ٠١، وبيستخدم للتواصل في التوصيل.</div>
   <button class="btn" id="eps">حفظ التعديلات</button>
   <div class="hint" id="epok" style="display:none;color:var(--green);font-weight:700;text-align:center">تم حفظ البيانات بنجاح</div></div>`, {back: () => { tab = 'me'; route(); }, tabs: false});
  document.getElementById('eps').onclick = () => {
    const b = document.getElementById('eps');
    const n = (document.getElementById('epn').value || '').trim().replace(/\s+/g, ' ');
    const p = (document.getElementById('epp').value || '').trim();
    if (n.length < 2 || n.length > 40 || /[<>&"'`\\{}\[\]]/.test(n)) return toast('اكتب اسم صحيح: ٢ إلى ٤٠ حرف من غير رموز');
    if (!/^01[0125]\d{8}$/.test(p)) return toast('اكتب رقم موبايل مصري صحيح: ١١ رقم يبدأ بـ ٠١');
    if (n === (u.name || '') && p === (u.phone || '')) return toast('مفيش تغيير في البيانات');
    b.disabled = true;
    api('/me', {name: n, phone: p}).then(r => { b.disabled = false; S.user = r.user; save(); const ok = document.getElementById('epok'); if (ok) ok.style.display = 'block'; toast('تم حفظ البيانات بنجاح'); }).catch(er => { b.disabled = false; toast(er.message || 'حصل خطأ، جرّب تاني'); });
  };
}
function hiStars(b) { const n = +b.dataset.s; b.parentNode.querySelectorAll('.sb').forEach(x => x.classList.toggle('on', +x.dataset.s <= n)); }
function watchBg(on) { try { if (window.AndroidBridge && AndroidBridge.watch) AndroidBridge.watch(on ? S.token : ''); } catch (e) {} }
function logout() { if(S.user&&S.user.role==='driver'){api('/driver/visibility',{consent:nearConsent,online:false}).catch(()=>{});stopGps();presenceLoaded=false;} watchBg(false); custSynced = false; S = {token: '', user: null}; save(); authView(); }

let online = false, bgSynced = false, onlineInit = false, nearConsent = false, presenceLoaded = false, gpsBeat = null, gpsLast = null, driverActive = false;
function driverView() { if (!presenceLoaded) { presenceLoaded=true; api('/driver/visibility').then(r=>{nearConsent=r.consent;syncVisibility();}).catch(()=>{presenceLoaded=false;}); } window.__backFn = null; if (!onlineInit) { onlineInit = true; try { online = localStorage.getItem('mashaweer.online') !== '0'; } catch (e) { online = true; } if (online) startGps(); } if (!bgSynced) { bgSynced = true; watchBg(online); }
  shell('وضع السائق', '<div id="dv"></div>', {dark: true, tabs: false});
  const draw = d => {
    const el = document.getElementById('dv'); if (!el) return;
    driverActive=d.mine.some(o=>['accepted','picked'].includes(o.status));
    const open = online ? d.open : [];
    el.innerHTML = `<div class="sw"><span class="dot ${online ? '' : 'off'}"></span>${online ? 'متصل الآن' : 'غير متصل'}</div>
     <div class="card hint" id="online-notice">وأنت متصل، موقعك التقريبي بيظهر للعملاء القريبين. لما تختار غير متصل، بتختفي عندهم مع التحديث الجاي (خلال حوالي ٣٠ ثانية لو النت شغال). موقعك الدقيق ورقمك بيظهروا بس للعميل اللي قبلت طلبه وأثناء الطلب.</div>
     <div class="power ${online ? '' : 'off'}" id="pw"><div>${I.car}</div></div>
     <p style="text-align:center">${online ? (open.length || d.mine.length ? '' : 'في انتظار طلبات جديدة...') : 'اضغط للاتصال واستقبال الطلبات'}</p>
<div class="dash"><div class="dc1"><span>إجمالي الأرباح (الأسعار المتفق عليها)</span><b><span class="cnt" data-n="${d.earnings || 0}">${ar(d.earnings || 0)}</span> <small>جنيه</small></b></div><div class="dc2" data-h="done" role="button"><span>✔ مكتملة</span><b class="cnt" data-n="${d.done}">${ar(d.done)}</b></div><div class="dc3" data-h="active" role="button"><span>⏳ جارية</span><b class="cnt" data-n="${d.mine.length}">${ar(d.mine.length)}</b></div><div class="dc4" data-h="cancelled" role="button"><span>✖ ملغية</span><b class="cnt" data-n="${(d.cancelled || 0) + (d.returned || 0)}">${ar((d.cancelled || 0) + (d.returned || 0))}</b></div><div class="dc5"><span>تقييمك</span><b>${d.rating ? ar(d.rating) : '-'}</b>${d.rating ? starsH(d.rating) : ''}${d.ratings ? '<small>(' + ar(d.ratings) + ' تقييم)</small>' : ''}</div></div>
     ${d.commission ? `<div class="card pbox" style="${d.commission.locked ? 'border:2px solid #b3262c' : d.commission.warn ? 'border:2px solid #F5A623' : ''}"><b>عمولة التطبيق (${ar(d.commission.rate)}٪ من السعر المتفق عليه)</b><div class="hint">المستحق عليك الآن: <b>${ar(d.commission.balance)} جنيه</b>${d.commission.paid ? ' · اتسدد قبل كده: ' + ar(d.commission.paid) + ' جنيه' : ''}</div><div class="hint">الدفع للعميل كاش ليك. ${d.commission.payTo ? 'العمولة بتتسدد لصاحب التطبيق أسبوعياً على: <b dir="ltr">' + esc(d.commission.payTo) + '</b>' : 'العمولة بتتسدد لصاحب التطبيق أسبوعياً بفودافون كاش أو إنستاباي (تواصل معاه من "تواصل معنا").'} لو المستحق وصل ${ar(d.commission.limit)} جنيه بيتوقف قبول الطلبات الجديدة لحد السداد.</div>${d.commission.locked ? '<div class="hint" style="color:#b3262c"><b>قبول الطلبات الجديدة متوقف لحد ما تسدد العمولة.</b></div>' : ''}</div>` : ''}
     ${d.mine.map(o => `<div class="card dc" data-oid="${o.id}"><b>${KIND[o.kind]}</b><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div>${o.desc ? `<div class="hint">${esc(o.desc)}</div>` : ''}<div class="hint">العميل: ${esc(o.customer)} · <a href="tel:${esc(o.customerPhone)}">${esc(o.customerPhone)}</a>${avgTxt(o.custAvg, o.custRatings)}</div>
       <button class="btn ghost" data-nav="${esc(o.id)}">موقع العميل والطريق إليه</button>${priceBox(o, 'driver')}${pickBox(o, 'driver')}${delBox(o, 'driver')}${o.status === 'accepted' ? `<button class="btn ghost" data-rt="${o.id}">ارجاع الطلب</button>` : ''}</div>`).join('')}
     ${(d.toRate || []).map(o => `<div class="card" style="text-align:center"><b>قيّم العميل ${esc(o.customer)}</b><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div><div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-rc="${o.id}" data-s="${n}" class="sb">★</button>`).join('')}</div></div>`).join('')}
     ${open.map(o => o.busy ? `<div class="card dc" style="opacity:.7"><div class="row"><b>${KIND[o.kind]}</b><span class="hint">${fmt(o.at)}</span></div><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div><div class="hint" style="color:#b3262c"><b>مشغول: حاليا باتفاق مع سائق آخر</b></div></div>` : `<div class="card dc"><div class="row"><b>${KIND[o.kind]}</b><span class="hint">${fmt(o.at)}</span></div><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div>${estimateBox(o)}${o.needsDriver ? '<div class="hint" style="color:#0a7f3f"><b>حاليا العميل يحتاج الى سائق</b></div>' : ''}${o.desc ? `<div class="hint">${esc(o.desc)}</div>` : ''}${o.custAvg ? `<div class="hint">تقييم العميل: ${starsH(o.custAvg)} ${String(o.custAvg).replace('.', '٫')}${o.custRatings ? ' (' + ar(o.custRatings) + ' تقييم)' : ''}</div>` : ''}<button class="btn" data-a="${o.id}">قبول الطلب</button></div>`).join('')}`;
    document.getElementById('pw').onclick = () => { online = !online; try { localStorage.setItem('mashaweer.online', online ? '1' : '0'); } catch (e) {} if (online) startGps(); else stopGps(); watchBg(online); syncVisibility(); refresh(); };
    el.querySelectorAll('[data-h]').forEach(c => c.onclick = () => historyView(c.dataset.h, ({done: 'الطلبات المكتملة', active: 'الطلبات الجارية', cancelled: 'الطلبات الملغية'})[c.dataset.h]));
    if (!el.dataset.anim) { el.dataset.anim = 1; el.querySelectorAll('.cnt').forEach(countUp); }
    el.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>driverNav(d.mine.find(o=>o.id===b.dataset.nav)));
    bindPrice(el, refresh); bindPick(el, refresh); bindDel(el, refresh);
    el.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { hiStars(b); go(api('/orders/' + b.dataset.rc + '/rate-customer', {stars: +b.dataset.s}), () => { toast('شكراً على تقييمك'); refresh(); }); });
    el.querySelectorAll('.dc[data-oid]').forEach(dc => { const c = document.createElement('button'); c.className = 'btn ghost'; chatBtn(c, dc.dataset.oid, '💬 شات مع العميل'); c.onclick = () => chatView(dc.dataset.oid, () => driverView()); dc.appendChild(c); });
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => go(api('/driver/orders/' + b.dataset.a + '/accept', {}), refresh));
    el.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'اضغط تاني للتأكيد'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'ارجاع الطلب'; }, 4000); return; } go(api('/driver/orders/' + b.dataset.rt + '/return', {}), () => { toast('رجّعت الطلب'); refresh(); }); });
  };
  const refresh = quietPoll(() => api('/driver/orders', null, true), draw);
  window.__refresh = refresh; refresh(); timer = setInterval(() => { if (!document.hidden) refresh(); }, 15000);
}
function driverNav(o) {
  if(!o)return;
  const target=o.kind==='food'?o.toLL:o.fromLL, label=o.kind==='food'?'موقع توصيل الطلب للعميل':'نقطة مقابلة العميل / الاستلام', address=o.kind==='food'?o.to:o.from;
  shell('موقع العميل',`<div class="card"><b>${label}</b><p>${esc(address||'نقطة محددة على الخريطة')}</p><div class="hint">الأحمر: الموقع المحدد في الطلب، مش تتبع حي لحركة العميل. الأزرق: موقعك الحالي. اتأكد من نقطة المقابلة في الشات لو العميل غيّر مكانه.</div></div>${target?'<div class="map big" id="navmap"></div><button class="btn" id="nav-route">افتح موقع العميل في الخرائط</button>':'<div class="card">مفيش نقطة خريطة محفوظة للطلب ده. اسأل العميل عن موقع المقابلة في الشات.</div>'}`,{back:()=>driverView(),tabs:false});
  if(!target)return;
  mountMap('navmap',()=>{});const m=map;if(!m)return;
  new maplibregl.Marker({color:'#D62839'}).setLngLat(target).setPopup(new maplibregl.Popup().setText(label)).addTo(m);m.jumpTo({center:target,zoom:15});
  document.getElementById('nav-route').onclick=()=>{location.href=mapsLink(target);};
  let own=null;const locate=()=>{if(document.hidden||map!==m||!navigator.geolocation)return;navigator.geolocation.getCurrentPosition(p=>{if(map!==m)return;const ll=[p.coords.longitude,p.coords.latitude];if(!own){own=new maplibregl.Marker({color:'#2F6FE4'}).setLngLat(ll).setPopup(new maplibregl.Popup().setText('موقعك كسائق')).addTo(m);m.fitBounds(new maplibregl.LngLatBounds(target,target).extend(ll),{padding:65,maxZoom:15});}else own.setLngLat(ll);},()=>{}, {enableHighAccuracy:true,timeout:12000,maximumAge:15000});};locate();timer=setInterval(locate,10000);
}
function syncVisibility() { if(S.token && S.user && S.user.role==='driver') return api('/driver/visibility',{consent:nearConsent,online:online}).catch(()=>{}); }
function startGps() {
  if (!navigator.geolocation) return toast('الجهاز لا يدعم تحديد الموقع');
  if (watchId != null) navigator.geolocation.clearWatch(watchId); if(gpsBeat)clearInterval(gpsBeat);
  let lastSend=0,sending=false,sendBackoff=0;
  const send=()=>{const gap=Math.max(driverActive?2000:8000,sendBackoff);if(sending||Date.now()-lastSend<gap||!online||!gpsLast||Date.now()-gpsLast.at>15000)return;lastSend=Date.now();sending=true;api('/driver/location',{lng:gpsLast.ll[0],lat:gpsLast.ll[1]}).then(()=>{sendBackoff=0;}).catch(()=>{sendBackoff=Math.min(30000,sendBackoff?sendBackoff*2:4000);}).finally(()=>{sending=false;});};
  watchId=navigator.geolocation.watchPosition(p=>{gpsLast={ll:[p.coords.longitude,p.coords.latitude],at:p.timestamp||Date.now()};send();},()=>toast('فعّل الموقع (GPS) عشان العملاء يشوفوك'),{enableHighAccuracy:true,maximumAge:1000});
  gpsBeat=setInterval(()=>{if(!document.hidden && online && (driverActive || Date.now()-lastSend>=30000))navigator.geolocation.getCurrentPosition(p=>{gpsLast={ll:[p.coords.longitude,p.coords.latitude],at:p.timestamp||Date.now()};send();},()=>{}, {enableHighAccuracy:true,timeout:5000,maximumAge:1000});},2000);
}
function stopGps() { if(watchId!=null)navigator.geolocation.clearWatch(watchId);watchId=null;if(gpsBeat)clearInterval(gpsBeat);gpsBeat=null; }

const EYE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b7a90" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b7a90" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 20C5 20 1 12 1 12a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/></svg>';
function addEyes() {
  document.querySelectorAll('input[type=password]:not([data-eye]), input[data-eye="0"]').forEach(i => {
    i.dataset.eye = '1';
    const w = document.createElement('div'); w.style.cssText = 'position:relative';
    i.parentNode.insertBefore(w, i); w.appendChild(i); i.style.paddingLeft = '46px';
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'إظهار كلمة السر'); b.innerHTML = EYE;
    b.style.cssText = 'position:absolute;left:4px;top:50%;transform:translateY(-50%);width:40px;height:40px;border:0;background:transparent;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer';
    b.onclick = () => { const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = show ? EYE_OFF : EYE; b.setAttribute('aria-label', show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'); };
    w.appendChild(b);
  });
}
new MutationObserver(addEyes).observe(document.body, {childList: true, subtree: true}); addEyes();

function checkUpdate() {
  const SITE = 'https://mashaweer-app.github.io';
  fetch(SITE + '/version.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.json()).then(v => {
    window.__srv = v.versionCode; if (!SHELL.code || !(Number(v.versionCode) > SHELL.code) || document.getElementById('upd')) return;
    try { if (sessionStorage.getItem('mashaweer.updx') === String(v.versionCode)) return; } catch (e) {}
    const isApk = IS_APK;
    const b = document.createElement('div'); b.id = 'upd';
    b.innerHTML = '<div class="ubox"><svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="#F5A623" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg><h3>تحديث جديد متاح</h3><p>الإصدار ' + esc(v.version) + ' جاهز. حدّث دلوقتي عشان تاخد آخر التحسينات.</p><p style="font-size:11px">مثبت عندك: ' + SHELL.code + ' · الأحدث: ' + Number(v.versionCode) + '</p><a class="btn or" id="updgo" href="' + (isApk ? SITE + '/downloads/mashaweer-' + esc(v.version) + '.apk?v=' + v.versionCode : 'javascript:location.reload()') + '">حدّث الآن</a><button class="btn ghost" id="updlater">لاحقاً</button></div>';
    document.body.appendChild(b);
    document.getElementById('updlater').onclick = () => { try { sessionStorage.setItem('mashaweer.updx', String(v.versionCode)); } catch (e) {} b.remove(); };
  }).catch(() => {});
}
checkUpdate(); setInterval(checkUpdate, 600000);
splash();

// ---------- القائمة والصفحات ----------
const SITE_URL = 'https://mashaweer-app.github.io/';
const VER = SHELL.name || CFG.VERSION || '1.14';
const FS = {s: 0.92, m: 1, l: 1.15, xl: 1.3};
function applyFs() { try { $app.style.zoom = FS[localStorage.getItem('mashaweer.fs')] || 1; document.body.classList.toggle('dk', localStorage.getItem('mashaweer.theme') === 'dark'); } catch (e) {} }
applyFs();
function closeMenu() { const m = document.getElementById('drawer'); if (m) m.remove(); if (window.__backFn === closeMenu) window.__backFn = null; }
function openMenu() {
  if (document.getElementById('drawer')) return closeMenu();
  const items = [['user', 'حسابي', () => { tab = 'me'; route(); }], ...(S.user && S.user.role !== 'driver' ? [['edit', 'تعديل البيانات', editProfileView]] : []), ['help', 'طريقة الاستخدام', () => page('طريقة الاستخدام', PAGES.how)], ...(S.user && S.user.role !== 'driver' ? [['info', 'أماكني المحفوظة', placesView]] : []), ['gear', 'الإعدادات', settingsView],
    ['lock', 'سياسة الخصوصية', () => page('سياسة الخصوصية', PAGES.privacy)], ['doc', 'شروط الاستخدام', () => page('شروط الاستخدام', PAGES.terms)], ['info', 'عن مشاوير', () => page('عن مشاوير', PAGES.about)],
    ...(S.user && S.user.admin ? [['user', 'لوحة المالك (السائقين)', adminView], ['doc', 'البلاغات والمشاكل', adminReportsView], ['info', 'موقع التحليلات (للمالك)', () => { location.href = 'https://mashaweer-app.github.io/owner/'; }]] : []), ['mail', 'بلّغ عن مشكلة', problemView], ['mail', 'تواصل معنا', contactView], ['share', 'مشاركة التطبيق', shareView], ['out', 'تسجيل الخروج', logout], ['lock', 'حذف حسابي', deleteView]];
  const d = document.createElement('div'); d.id = 'drawer';
  d.innerHTML = `<div class="dbg"></div><div class="dpn"><div class="dhd">${LOGO(56)}<b>مشاوير</b><small>${esc(S.user ? S.user.name : '')}</small></div>${items.map((x, i) => `<button data-i="${i}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MI[x[0]]}</svg>${x[1]}</button>`).join('')}<div class="lock">الإصدار ${VER}</div></div>`;
  $app.appendChild(d); window.__backFn = closeMenu;
  d.querySelector('.dbg').onclick = closeMenu;
  d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const f = items[b.dataset.i][2]; closeMenu(); f(); });
}
const MI = {user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h7M9 17h7"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5h.01"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>', share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>', out: '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>'};
function deleteView() {
  shell('حذف الحساب', `<div class="card"><b>حذف حسابي</b><div class="hint">هنمسح اسمك ورقمك وبريدك وكلمة السر ومحادثاتك وعناوين طلباتك. سجل الطلبات بيفضل بدون أي بيانات شخصية. الحذف نهائي ومينفعش نرجّعه.</div>
   <div class="hint">لو عندك طلب شغال، أو إنت سائق وعليك عمولة مستحقة، لازم تخلّصهم الأول.</div>
   <label>كلمة السر (سيبها فاضية لو دخلت بجوجل)</label><input id="dpw" type="password" autocomplete="current-password">
   <button class="btn red" id="dgo">حذف حسابي نهائياً</button></div>`, {back: () => route(), tabs: false});
  document.getElementById('dgo').onclick = e => { const b = e.target; if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'اضغط تاني للتأكيد: حذف نهائي'; return; } b.disabled = true; api('/me/delete', {confirm: true, password: document.getElementById('dpw').value}).then(() => { S = {token: '', user: null}; save(); toast('تم حذف حسابك'); authView(); }).catch(er => { b.disabled = false; b.dataset.c = ''; b.textContent = 'حذف حسابي نهائياً'; toast(er.message); }); };
}
function adminView() {
  shell('لوحة المالك', '<div class="card empty">...</div>', {back: () => route(), tabs: false});
  go(api('/admin/drivers'), r => { const el = document.querySelector('.body'); if (!el) return;
    el.innerHTML = `<div class="card" id="acc"><b>الحسابات</b><div class="hint">...</div></div><div class="card"><b>إجمالي السائقين: ${ar(r.drivers.length)}</b><div class="hint">توصيلات مكتملة: ${ar(r.totalDone)} · إجمالي الأرباح (الأسعار المتفق عليها): ${ar(r.totalEarned)} جنيه<br>إجمالي عمولتك المستحقة: <b>${ar(r.totalBalance)} جنيه</b></div></div><div class="card"><b>رقم استلام العمولة</b><div class="hint">فودافون كاش / إنستاباي. بيظهر للسائقين في كارت العمولة. سيبه فاضي لو مش عايز تظهره.</div><input class="pin" id="payto" dir="ltr" maxlength="60" placeholder="مثال: فودافون كاش 01xxxxxxxxx"><button class="btn" id="payto-s">حفظ الرقم</button></div>` +
      (r.drivers.map(d => `<div class="card"><b>${esc(d.name)}</b>${avgTxt(d.rating)}<div class="hint">الموبايل: ${d.phone ? `<a href="tel:${esc(d.phone)}" dir="ltr">${esc(d.phone)}</a>` : 'غير مسجل'}<br>${esc(d.email)}${d.vehicle ? '<br>المركبة: ' + esc(d.vehicle) : ''}</div><div class="hint">طلبات مكتملة: <b>${ar(d.done)}</b> · جارية: ${ar(d.active)}<br>الأرباح: <b>${ar(d.earned)} جنيه</b> (من ${ar(d.priced)} طلب له سعر متفق عليه)</div><div class="hint">عمولتك ${ar(d.commission.rate)}٪: مستحق <b style="color:${d.commission.locked ? '#b3262c' : 'inherit'}">${ar(d.commission.balance)} جنيه</b> · اتسدد ${ar(d.commission.paid)}${d.commission.locked ? ' · <b>موقوف عن الطلبات</b>' : ''}</div><input class="pin" id="sa-${d.id}" inputmode="decimal" dir="ltr" placeholder="المبلغ المستلم بالجنيه"><button class="btn ghost" data-st="${d.id}">تسجيل سداد</button></div>`).join('') || '<div class="card empty">مفيش سائقين لسه.</div>') + '<div class="hint" style="text-align:center">الأرباح مجموع الأسعار اللي اتفق عليها العميل والسائق. الدفع كاش بينهم والتطبيق مش بيتعامل مع فلوس. "تسجيل سداد" بتسجل بس إنك استلمت العمولة خارج التطبيق.</div>';
    go(api('/admin/users'), u => { const a = document.getElementById('acc'); if (!a) return;
      const row = x => `<div class="hint"><b>${esc(x.name)}</b><br>${esc(x.email)}${x.phone ? ' · <span dir="ltr">' + esc(x.phone) + '</span>' : ''}</div>`;
      a.innerHTML = `<b>الحسابات: ${ar(u.total)}</b><div class="hint"><button class="btn" id="acc-c" style="margin:4px 0">عملاء: ${ar(u.customers.length)}</button> <button class="btn" id="acc-d" style="margin:4px 0">سواقين: ${ar(u.drivers.length)}</button></div><div id="acc-l"></div>`;
      const show = (id, list, t) => { const l = document.getElementById('acc-l'); if (l.dataset.k === id) { l.dataset.k = ''; l.innerHTML = ''; return; } l.dataset.k = id; l.innerHTML = '<div class="hint"><b>' + t + '</b></div>' + (list.length ? list.map(row).join('') : '<div class="hint">مفيش حسابات</div>'); };
      document.getElementById('acc-c').onclick = () => show('c', u.customers, 'العملاء');
      document.getElementById('acc-d').onclick = () => show('d', u.drivers, 'السواقين');
    });
    go(api('/admin/settings'), x => { const i = document.getElementById('payto'); if (i) i.value = x.payTo || ''; });
    document.getElementById('payto-s').onclick = () => go(api('/admin/settings', {payTo: document.getElementById('payto').value}), () => toast('تم حفظ الرقم'));
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const id = b.dataset.st, v = Number(document.getElementById('sa-' + id).value); if (!(v > 0)) return toast('اكتب المبلغ المستلم'); if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'اضغط تاني لتأكيد تسجيل ' + v + ' جنيه'; return; } go(api('/admin/drivers/' + id + '/settle', {amount: v}), () => { toast('تم تسجيل السداد'); adminView(); }); }); });
}
function page(title, html) { shell(title, `<div class="card doc">${html}</div>`, {back: () => route(), tabs: false}); }
const TERMS_V = '2026-11-28b';
const PAGES = {
how: `<h3>إزاي تستخدم مشاوير</h3>
<p><b>لو عميل:</b></p><ol><li>اختار الخدمة من الرئيسية: مشاوير الركاب، توصيل أغراض، أو توصيل طلبات.</li><li>حدد نقطة البداية والوصول (على الخريطة أو بالكتابة) واكتب تفاصيل لو محتاج.</li><li>اضغط تأكيد الطلب. أول سائق يقبل الطلب هو اللي هيقوم بيه.</li><li>بعد القبول هتشوف اسم السائق ورقمه، وتتابع مكانه على الخريطة.</li><li>الدفع كاش للسائق، والسعر بتتفق عليه معاه.</li><li>تقدر تلغي الطلب طالما لسه جديد ومحدش قبله.</li></ol>
<p><b>لو سائق:</b></p><ol><li>افتح شاشة السائق واضغط زر الاتصال عشان تبقى متاح.</li><li>هتظهرلك الطلبات الجديدة، اضغط قبول على اللي يناسبك.</li><li>غيّر حالة الطلب: تم الاستلام ثم تم التوصيل.</li><li>مكانك بيتشارك مع العميل طول ما إنت متصل وعندك طلب.</li></ol>
<p>التطبيق للاستخدام داخل طهطا فقط.</p>`,
privacy: `<h3>سياسة الخصوصية</h3><p class="hint">النسخة ${TERMS_V}</p>
<p>مشاوير تطبيق في طهطا، صاحبه شريف أشرف. دي بياناتك وإحنا بنستخدمها بس لتشغيل التطبيق.</p>
<p><b>اللي بنخزنه:</b></p><ul><li>الاسم ورقم الموبايل والبريد الإلكتروني.</li><li>كلمة السر بتتخزن مشفرة ومش بنقدر نشوفها.</li><li>طلباتك: العناوين أو النقط على الخريطة، الوصف، السعر المتفق عليه، الحالة، والتقييمات.</li><li>الأماكن اللي بتحفظها في حسابك، والمشاكل اللي بتبلّغ عنها.</li><li>رسائل الشات بين العميل والسائق، والحظر والبلاغات.</li><li>لو سائق: نوع المركبة، رقم التواصل اللي بتحدده، ومكانك الحالي طول ما إنت متصل (آخر مكان بس، بدون سجل تتبع).</li><li>لو سائق: عمولة التطبيق المستحقة والمسددة.</li><li>موافقتك على الشروط ونسختها ووقتها.</li></ul>
<p><b>مين بيشوف بياناتك:</b></p><ul><li>السائق اللي يقبل طلبك بيشوف اسمك ورقمك وتفاصيل الطلب.</li><li>العميل اللي طلبه اتقبل بيشوف اسم السائق ورقم التواصل بتاعه ومكانه الحالي وتقييمه.</li><li>الطرفين بيشوفوا رسائل الشات بينهم.</li><li>صاحب التطبيق (شريف أشرف) بيقدر يشوف قائمة السائقين: الاسم ورقم التواصل والبريد ونوع المركبة وعدد الطلبات المكتملة والأرباح والعمولة.</li><li>صاحب التطبيق بيقدر يشوف قائمة كل الحسابات (عملاء وسائقين): الاسم والبريد ورقم الموبايل.</li><li>النظام بيراجع رسائل الشات والبلاغات والطلبات عشان الأمان ومنع الإساءة والاحتيال.</li><li>السائق وهو متصل، العملاء القريبين في نطاق ٥ كم يقدروا يشوفوا اسمه الأول ونوع مركبته وتقييمه وموقعه التقريبي (حوالي ٥٠٠ متر)، وهو متصل ومش في طلب. لما السائق يختار غير متصل، بيختفي عند العملاء مع التحديث الجاي (خلال حوالي ٣٠ ثانية لو النت شغال). الموقع الدقيق ورقم السائق بيظهروا بس للعميل اللي قبل طلبه وأثناء الطلب.</li><li>مش بنبيع بياناتك ولا بنعرض إعلانات.</li></ul>
<p><b>خدمات خارجية:</b> الخريطة وأسماء الأماكن بتيجي من خدمات خرائط خارجية، وهي بتستقبل طلبات تحميل الخريطة والمواقع من جهازك. كود التحقق بيتبعت على بريدك عن طريق خدمة بريد. الخادم والتخزين على خدمات استضافة سحابية مجانية.</p>
<p><b>حذف بياناتك:</b> تقدر تحذف حسابك من القائمة (حذف حسابي). بنمسح اسمك ورقمك وبريدك وكلمة سرك ومحادثاتك وعناوين طلباتك، ويفضل سجل الطلبات والعمولة بدون بيانات شخصية. مينفعش الحذف وعندك طلب شغال أو عمولة مستحقة.</p>
<p><b>تواصل:</b> mashaweer.project@gmail.com</p>`,
terms: `<h3>شروط الاستخدام</h3><p class="hint">النسخة ${TERMS_V}</p>
<p><b>١. مين إحنا:</b> مشاوير تطبيق للمشاوير والتوصيل داخل طهطا، صاحبه شريف أشرف. للتواصل: mashaweer.project@gmail.com.</p>
<p><b>٢. إيه هي الخدمة:</b> مشاوير بيربط بين العميل والسائق بس. الطلبات ممكن تكون ركاب أو أغراض أو طعام. التطبيق مش بيوصّل بنفسه ومش بيملك مركبات، ومش طرف في الاتفاق بين العميل والسائق.</p>
<p><b>٣. الحساب:</b> لازم تسجل ببيانات صحيحة. نوع الحساب (عميل أو سائق) بيتحدد وقت التسجيل ومش بيتغير. إنت المسؤول عن كلمة السر بتاعتك وعن كل اللي يحصل من حسابك.</p>
<p><b>٤. السعر والدفع:</b> العميل والسائق بيتفقوا على السعر جوه التطبيق. الدفع كاش للسائق وقت التسليم. التطبيق مش بيستلم ولا بيحوّل ولا بيحتفظ بأي فلوس، ومفيش دفع إلكتروني.</p>
<p><b>٥. عمولة السائقين:</b> التطبيق بياخد ٥٪ من السعر المتفق عليه على كل طلب اتسلّم. السائق بيسدد العمولة لصاحب التطبيق خارج التطبيق (فودافون كاش أو إنستاباي) كل أسبوع تقريباً، وصاحب التطبيق بيسجّل السداد. لو المستحق على السائق وصل ١٠٠ جنيه بيتوقف قبول الطلبات الجديدة لحد ما يسدد. السعر المسجل هو اللي اتفق عليه الطرفين في التطبيق، والسائق ملتزم يسجل السعر الحقيقي.</p>
<p><b>٦. تأكيد الاستلام والتقييم:</b> استلام الغرض بيتأكد من السائق بس، وبيظهر للعميل إن طلبه اتستلم. التوصيل بيتأكد من العميل والسائق الاتنين، وبعد تأكيد التوصيل كل طرف يقدر يقيّم التاني. التقييم لازم يكون صادق.</p>
<p><b>٧. الشات:</b> الشات نصي بس ومتاح أثناء الطلب. ممنوع الإساءة أو التهديد أو التحرش أو الاحتيال أو أي محتوى مخالف للقانون. تقدر تحظر الطرف التاني أو تبلّغ عنه، والبلاغات بتتسجل وصاحب التطبيق ممكن يوقف أي حساب يخالف الشروط. النظام بيراجع رسائل الشات والبلاغات والطلبات عشان الأمان ومنع الإساءة والاحتيال.</p>
<p><b>٨. الموقع ورقم التواصل:</b> السائق وهو متصل بيظهر بموقع تقريبي للعملاء القريبين. لما يختار غير متصل بيختفي عندهم مع التحديث الجاي (خلال حوالي ٣٠ ثانية لو النت شغال). موقعه الدقيق ورقم التواصل بيظهروا بس للعميل اللي قبل طلبه وأثناء الطلب، ورقم العميل بيظهر للسائق اللي قبل طلبه.</p>
<p><b>٩. المسؤولية:</b> التطبيق مقدّم "زي ما هو" بدون ضمان إنه يشتغل بدون أخطاء أو انقطاع. التنفيذ الفعلي للمشوار أو التوصيل مسؤولية السائق والعميل. بالقدر اللي القانون بيسمح بيه، صاحب التطبيق مش مسؤول عن تأخير أو تلف أو ضياع أغراض أو إصابات أو خلافات بين العميل والسائق أو سلوك أي طرف، ولا عن أي خسارة ناتجة عن استخدام التطبيق. اتفق مع الطرف التاني على التفاصيل قبل التنفيذ.</p>
<p><b>١٠. التزامات السائق:</b> السائق مسؤول عن مركبته ورخصته وعن الالتزام بأي تراخيص أو قواعد مرور أو قوانين تنطبق على نشاطه، وخصوصاً نقل الركاب.</p>
<p><b>١١. ممنوعات:</b> ممنوع طلب أو توصيل أي حاجة مخالفة للقانون أو خطرة. ممنوع إساءة استخدام التطبيق أو محاولة اختراقه أو عمل حسابات وهمية.</p>
<p><b>١٢. حذف الحساب:</b> تقدر تحذف حسابك من القائمة (حذف حسابي). مينفعش الحذف وعندك طلب شغال، أو لو إنت سائق وعليك عمولة مستحقة.</p>
<p><b>١٣. تغيير الشروط:</b> ممكن نعدّل الشروط وسياسة الخصوصية. لما النسخة تتغير هنطلب منك الموافقة عليها تاني قبل ما تكمل.</p>
<p><b>١٤. تواصل:</b> أي استفسار أو شكوى على mashaweer.project@gmail.com.</p>`,
about: `<h3>عن مشاوير</h3><p>مشاوير تطبيق للمشاوير والتوصيل داخل مدينة طهطا: ركاب، أغراض، وطلبات.</p><p>الفكرة إن أي حد في طهطا يطلب بسهولة، وأي سائق يستقبل طلبات قريبة منه.</p><p><b>صاحب التطبيق:</b> شريف أشرف</p><p><b>العلامة:</b> مشاوير</p><p>الإصدار ${VER}</p>`
};
function settingsView() {
  const cur = localStorage.getItem('mashaweer.fs') || 'm';
  shell('الإعدادات', `<div class="card"><b>حجم الخط</b><div class="seg" id="fs" style="margin-top:10px">${[['s', 'صغير'], ['m', 'عادي'], ['l', 'كبير'], ['xl', 'كبير جداً']].map(([k, l]) => `<button data-k="${k}" class="${cur === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="card"><b>الشكل</b><div class="seg" id="th" style="margin-top:10px"><button data-k="light" class="${localStorage.getItem('mashaweer.theme') !== 'dark' ? 'on' : ''}">فاتح</button><button data-k="dark" class="${localStorage.getItem('mashaweer.theme') === 'dark' ? 'on' : ''}">داكن</button></div></div>
  <div class="card"><b>الإصدار</b><div class="hint">مشاوير ${VER} · نسخة الويب ${esc(CFG.WEB || '-')}</div><div class="hint" dir="ltr" style="text-align:right;font-size:11px">installed code: ${SHELL.code || 'unknown'} (${SHELL.via || 'none'}) · server code: ${window.__srv || '?'}</div><button class="btn ghost" id="upd2">التحقق من التحديثات</button></div>
  ${nDiag() ? '<div class="card"><b>الإشعارات</b>' + notifPanel() + '</div>' : ''}<div class="card"><b>الحساب</b><div class="hint">${esc(S.user ? S.user.email : '')}</div><button class="btn ghost" id="out2">تسجيل الخروج</button></div>`, {back: () => route(), tabs: false});
  $app.querySelectorAll('#fs button').forEach(b => b.onclick = () => { localStorage.setItem('mashaweer.fs', b.dataset.k); applyFs(); settingsView(); });
  notifBind($app);
  $app.querySelectorAll('#th button').forEach(b => b.onclick = () => { localStorage.setItem('mashaweer.theme', b.dataset.k); applyFs(); settingsView(); });
  document.getElementById('out2').onclick = logout;
  document.getElementById('upd2').onclick = () => fetch(SITE_URL + 'version.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.json()).then(v => { window.__srv = v.versionCode; toast(!SHELL.code ? 'مش قادر أعرف إصدار التطبيق المثبت' : Number(v.versionCode) > SHELL.code ? 'فيه إصدار أحدث: ' + v.version + '، هيظهرلك تنبيه التحديث' : 'إنت على آخر إصدار'); }).catch(() => toast('مفيش اتصال'));
}
function contactView() {
  shell('تواصل معنا', `<div class="card doc"><h3>تواصل معنا</h3><p>عندك مشكلة أو اقتراح أو عايز تمسح حسابك؟ ابعتلنا على البريد وهنرد عليك.</p><p dir="ltr" style="text-align:right"><b>mashaweer.project@gmail.com</b></p><a class="btn or" style="display:block;text-align:center;text-decoration:none" href="mailto:mashaweer.project@gmail.com?subject=${encodeURIComponent('مشاوير ' + VER + ' - مشكلة أو اقتراح')}">إرسال بريد</a><p class="hint">اكتب في الرسالة اسمك ورقم موبايلك المسجل، ووصف المشكلة.</p></div>`, {back: () => route(), tabs: false});
}
function shareView() {
  const txt = 'جرّب تطبيق مشاوير: مشاوير وتوصيل جوه طهطا.';
  shell('مشاركة التطبيق', `<div class="card doc"><h3>شارك مشاوير</h3><p>ابعت رابط التحميل لأصحابك في طهطا:</p><p dir="ltr" style="text-align:center"><b>${SITE_URL}</b></p><button class="btn or" id="shr">مشاركة</button><button class="btn ghost" id="cpy">نسخ الرابط</button></div>`, {back: () => route(), tabs: false});
  document.getElementById('shr').onclick = () => navigator.share ? navigator.share({title: 'مشاوير', text: txt, url: SITE_URL}).catch(() => {}) : copy();
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(SITE_URL) : Promise.reject()).then(() => toast('تم نسخ الرابط')).catch(() => toast('انسخ الرابط من الصفحة'));
  document.getElementById('cpy').onclick = copy;
}
// ---------- الإشعارات ----------
const NTK = 'mashaweer.nt', SNK = 'mashaweer.seen';
const ntGet = () => { try { return JSON.parse(localStorage.getItem(NTK) || '[]'); } catch (e) { return []; } };
const ntSet = l => { try { localStorage.setItem(NTK, JSON.stringify(l.slice(0, 60))); } catch (e) {} };
function badge() { const n = ntGet().filter(x => !x.r && x.u === (S.user && S.user.id)).length; document.querySelectorAll('#bell .bdg').forEach(e => { e.style.display = n ? 'flex' : 'none'; e.textContent = n > 9 ? '9+' : n; }); }
function pushNt(title, txt, order) {
  const l = ntGet(); l.unshift({t: Date.now(), title, txt, order, r: 0, u: S.user.id}); ntSet(l); badge();
  try { if (window.AndroidBridge) AndroidBridge.notify(title, txt); } catch (e) {}
  if (!document.querySelector('.toast')) toast(title + ': ' + txt);
}
let polling = false;
async function pollNt() {
  if (polling || !S.token || !S.user) return; polling = true;
  try {
    let seen = {}; try { seen = JSON.parse(localStorage.getItem(SNK + S.user.id) || 'null') || {}; } catch (e) {}
    const first = !Object.keys(seen).length && !localStorage.getItem(SNK + S.user.id + 'init');
    const next = {};
    const mine = (await api('/orders', null, true)).orders;
    mine.forEach(o => { next['o' + o.id] = o.status; const p = seen['o' + o.id];
      const sg = 'f' + o.id, ps = (o.offer ? o.offer.by + ':' + o.offer.price : '') + '|' + (o.price || ''); next[sg] = ps; if (seen[sg] != null && seen[sg] !== ps) { if (o.price && !(seen[sg].split('|')[1])) pushNt('تم الاتفاق على السعر', o.price + ' جنيه، كاش للسائق', o.id); else if (o.offer && o.offer.by === 'driver') pushNt('عرض سعر من السائق', o.offer.price + ' جنيه', o.id); }
      if (p && p !== o.status) { const m = {accepted: ['تم قبول طلبك', 'سائق قبل طلبك وهيتواصل معاك'], picked: ['تم استلام طلبك', 'السائق استلم الطلب وفي الطريق'], done: ['تم التوصيل', 'طلبك اتوصّل'], cancelled: ['تم إلغاء الطلب', 'الطلب اتلغى']}[o.status]; if (m) pushNt(m[0], m[1], o.id); } });
    if (S.user.role === 'driver') {
      const d = await api('/driver/orders', null, true);
      d.mine.forEach(o => { const sg = 'f' + o.id, ps = (o.offer ? o.offer.by + ':' + o.offer.price : '') + '|' + (o.price || ''); next[sg] = ps; if (seen[sg] != null && seen[sg] !== ps) { if (o.price && !(seen[sg].split('|')[1])) pushNt('تم الاتفاق على السعر', o.price + ' جنيه', null); else if (o.offer && o.offer.by === 'customer') pushNt('عرض سعر من العميل', o.offer.price + ' جنيه', null); } });
      d.open.forEach(o => { next['n' + o.id] = 1; if (!seen['n' + o.id] && !first) pushNt('طلب جديد', KIND[o.kind] + ': ' + (o.from || 'نقطة على الخريطة') + ' ← ' + (o.to || 'نقطة على الخريطة'), null); });
    }
    localStorage.setItem(SNK + S.user.id, JSON.stringify(next)); localStorage.setItem(SNK + S.user.id + 'init', '1');
  } catch (e) {}
  polling = false;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (window.__refresh) window.__refresh(); pollNt(); } }); window.addEventListener('focus', () => { if (window.__refresh) window.__refresh(); });
setInterval(pollNt, 20000); setTimeout(pollNt, 3000);
function updatesView() {
  const l = ntGet().filter(x => x.u === S.user.id);
  const all = ntGet().map(x => ({...x, r: x.u === S.user.id ? 1 : x.r})); ntSet(all); badge();
  window.__ptrN = 1; shell('الإشعارات', l.length ? `<div class="row" style="margin-bottom:8px"><span class="hint">آخر الإشعارات</span><a href="#" id="clr" class="hint">مسح الكل</a></div>` + l.map((x, i) => `<div class="card" data-n="${i}"><b>${esc(x.title)}</b><div class="hint">${esc(x.txt)}</div><div class="hint">${fmt(x.t)}</div></div>`).join('') : '<div class="card empty">مفيش إشعارات دلوقتي.<br>هتظهر هنا لما حالة طلبك تتغير، ولو سائق لما يجيلك طلب جديد.</div>', {back: () => route(), tabs: false});
  window.__ptr = updatesView; const c = document.getElementById('clr'); if (c) c.onclick = e => { e.preventDefault(); ntSet(ntGet().filter(x => x.u !== S.user.id)); updatesView(); };
  $app.querySelectorAll('[data-n]').forEach(el => el.onclick = () => { const x = l[el.dataset.n]; if (x.order) orderView(x.order); else if (S.user.role === 'driver') driverView(); });
  pollNt();
}
api('/health').then(j => { RIDES_ENABLED = j.rides !== false; }).catch(() => {});

window.__appBack = () => {
  try {
    const u = document.getElementById('updlater'); if (u) { u.click(); return true; }
    if (window.__backFn) { const f = window.__backFn; window.__backFn = null; f(); return true; }
    const b = document.getElementById('back'); if (b) { b.click(); return true; }
    if (S.token && S.user && tab !== 'home' && !$app.querySelector('.splash')) { tab = 'home'; route(); return true; }
    if (!S.token && window.__authMode === 'signup') { authView('login'); return true; }
  } catch (e) {}
  return false;
};

window.__openOrder = id => { try { if (S.user && S.user.role === 'driver') driverView(); else orderView && orderView(id); } catch (e) {} };
