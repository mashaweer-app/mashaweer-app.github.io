'use strict';
const IS_APK = location.protocol === 'file:' || /; wv\)/.test(navigator.userAgent);
const CFG = Object.assign({API: '', API2: null, GOOGLE_CLIENT_ID: ''}, window.MASHAWEER || {});
const RIDES_ENABLED = true;
const CENTER = [31.502, 26.769]; // طهطا
const KEY = 'mashaweer.session';
let S = JSON.parse(localStorage.getItem(KEY) || 'null') || {token: '', user: null};
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const $app = document.getElementById('app');
let tab = 'home', map = null, timer = null, watchId = null;
const BK = 'mashaweer.base';
function bases() { const l = [CFG.API2, CFG.API].filter((x, i, a) => x != null && x !== undefined && a.indexOf(x) === i); const w = localStorage.getItem(BK); if (w !== null && l.indexOf(w) > 0) { l.splice(l.indexOf(w), 1); l.unshift(w); } return l; }
async function api(path, body) {
  const opts = () => ({method: body ? 'POST' : 'GET', headers: {'content-type': 'application/json', ...(S.token ? {authorization: 'Bearer ' + S.token} : {})}, body: body ? JSON.stringify(body) : undefined});
  const list = bases(); let r = null;
  for (let i = 0; i < list.length && !r; i++) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), i < list.length - 1 ? 8000 : 25000);
    const x = await fetch(list[i] + path, {...opts(), signal: ac.signal}).catch(() => null); clearTimeout(tm);
    if (x && ![502, 503, 504].includes(x.status)) { r = x; try { localStorage.setItem(BK, list[i]); } catch (e) {} }
  }
  if (!r) throw new Error('مفيش اتصال أو السيرفر بطيء، جرّب تاني');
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
  destroyMap();
  $app.className = dark ? 'dark' : '';
  $app.innerHTML = `<div class="top"><button aria-label="رجوع" id="bk">${back ? '→' : '☰'}</button><h2>${title}</h2><button aria-label="إشعارات"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a6 6 0 0 0-6 6v4l-2 3h16l-2-3V8a6 6 0 0 0-6-6zm-2 18a2 2 0 0 0 4 0z"/></svg></button></div>
  <div class="body">${body}</div>
  ${tabs ? `<nav class="tabs">${[['home', 'الرئيسية', I.home], ['orders', 'طلباتي', I.list], ['me', 'حسابي', I.user]].map(([k, l, ic]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${ic}${l}</button>`).join('')}</nav>` : ''}`;
  document.getElementById('bk').onclick = () => back ? back() : null;
  $app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; route(); });
}

function mountMap(el, onTap) {
  if (!window.maplibregl || !document.createElement('canvas').getContext('webgl')) { document.getElementById(el).innerHTML = '<div class="empty">الخريطة غير مدعومة على هذا الجهاز. اكتب العنوان في الخانات.</div>'; return {remove() {}}; }
  map = new maplibregl.Map({container: el, style: 'https://tiles.openfreemap.org/styles/liberty', center: CENTER, zoom: 13.5,
    maxBounds: [[31.3, 26.6], [31.7, 26.95]], attributionControl: {compact: true}});
  map.on('click', e => onTap(e.lngLat));
  return map;
}

function destroyMap() { if (map) { map.remove(); map = null; } if (timer) { clearInterval(timer); timer = null; } }
const SIGN = n => `<div class="logo-top">${LOGO(90)}</div>`;

function splash() {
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
function authView(mode = 'login', pre = {}) {
  destroyMap(); $app.className = 'auth';
  const login = mode === 'login';
  $app.innerHTML = `<div class="authbox">${LOGO(100)}<h1>مشاوير</h1><p class="tag">مشوارك .. في أمان</p>
  <div class="card">
   <div class="seg" id="am"><button data-m="login" class="${login ? 'on' : ''}">تسجيل الدخول</button><button data-m="signup" class="${login ? '' : 'on'}">حساب جديد</button></div>
   ${login ? `<label>البريد أو رقم الموبايل</label><input id="id" dir="ltr" value="${esc(pre.id || '')}" autocomplete="username">
     <label>كلمة السر</label><input id="pw" type="password" dir="ltr" autocomplete="current-password">
     <button class="btn" id="go">دخول</button>` :
    `<label>الاسم الثلاثي</label><input id="nm" value="${esc(pre.nm || '')}">
     <label>رقم الموبايل</label><input id="ph" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(pre.ph || '')}">
     <label>البريد الإلكتروني (Gmail)</label><input id="em" dir="ltr" type="email" value="${esc(pre.em || '')}">
     <label>كلمة السر (٨ حروف على الأقل)</label><input id="pw" type="password" dir="ltr" autocomplete="new-password">
     <div id="codebox" style="display:none"><label>كود التحقق اللي وصلك على البريد</label><input id="cd" inputmode="numeric" dir="ltr" maxlength="6"></div>
     <button class="btn" id="go">إرسال كود التحقق</button>`}
   ${CFG.GOOGLE_CLIENT_ID && !IS_APK ? '<div class="or">أو</div><div id="gbtn" style="display:flex;justify-content:center"></div>' : ''}
  </div></div>`;
  $app.querySelectorAll('#am button').forEach(b => b.onclick = () => authView(b.dataset.m));
  const v = i => (document.getElementById(i)?.value || '').trim();
  const btn = document.getElementById('go');
  if (login) btn.onclick = () => go(api('/auth/login', {identifier: v('id'), password: document.getElementById('pw').value}), r => done(r));
  else {
    let sent = false;
    btn.onclick = () => {
      if (!sent) return go(api('/auth/request-code', {email: v('em')}), () => { sent = true; document.getElementById('codebox').style.display = 'block'; btn.textContent = 'إنشاء الحساب'; toast('بعتنا الكود على بريدك'); });
      go(api('/auth/signup', {name: v('nm'), phone: v('ph'), email: v('em'), password: document.getElementById('pw').value, code: v('cd')}), r => done(r));
    };
  }
  if (CFG.GOOGLE_CLIENT_ID && !IS_APK) loadGoogle();
}
function done(r) { S.token = r.token; S.user = r.user; save(); tab = 'home'; r.needsPhone ? phoneView() : route(); }
function loadGoogle() {
  const init = () => { google.accounts.id.initialize({client_id: CFG.GOOGLE_CLIENT_ID, callback: x => go(api('/auth/google', {credential: x.credential}), done)}); const el = document.getElementById('gbtn'); if (el) google.accounts.id.renderButton(el, {theme: 'outline', size: 'large', text: 'continue_with', locale: 'ar'}); };
  if (window.google?.accounts) return init();
  const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = init; document.head.appendChild(sc);
}
function phoneView() {
  destroyMap(); $app.className = 'auth';
  $app.innerHTML = `<div class="authbox">${LOGO(90)}<div class="card"><b>خطوة أخيرة</b><label>رقم الموبايل (للتواصل في التوصيل)</label><input id="ph" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"><button class="btn" id="go">حفظ ومتابعة</button></div></div>`;
  document.getElementById('go').onclick = () => go(api('/me', {phone: document.getElementById('ph').value.trim()}), r => { S.user = r.user; save(); route(); });
}

function route() { tab === 'orders' ? ordersView() : tab === 'me' ? meView() : homeView(); }

function homeView() {
  shell('مشاوير', `
  <div class="hero"><h3>أهلاً ${esc((S.user.name || '').split(' ')[0])} في مشاوير</h3><div class="loc"><svg width="14" height="14" viewBox="0 0 24 24" fill="#F5A623"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/></svg> طهطا</div><div style="position:absolute;left:10px;top:8px;opacity:.95">${LOGO(70)}</div></div>
  <div class="tiles">
    <button class="tile t-ride ${RIDES_ENABLED ? '' : 'off'}" id="t-ride">${I.car}<span>مشاوير الركاب</span>${RIDES_ENABLED ? '' : '<small>قريباً</small>'}</button>
    <button class="tile t-parcel" id="t-parcel">${I.box}<span>توصيل الأغراض</span></button>
    <button class="tile t-food" id="t-food">${I.fork}<span>توصيل الطلبات</span></button>
  </div>
  <div class="sec">آخر طلباتك</div><div id="recent"><div class="card empty">...</div></div>`);
  document.getElementById('t-food').onclick = () => orderForm('food');
  document.getElementById('t-parcel').onclick = () => orderForm('parcel');
  document.getElementById('t-ride').onclick = () => RIDES_ENABLED ? orderForm('ride') : toast('خدمة الركاب قريباً بإذن الله');
  go(api('/orders'), r => { const el = document.getElementById('recent'); if (!el) return; el.innerHTML = r.orders.length ? r.orders.slice(0, 3).map(orderCard).join('') : '<div class="card empty">لا توجد طلبات بعد.<br>اختار خدمة من الأعلى وابدأ.</div>'; bindCards(); });
}
const orderCard = o => `<div class="card" data-o="${o.id}"><div class="row"><b>${KIND[o.kind]}</b><span class="pill ${ST[o.status][1]}">${ST[o.status][0]}</span></div><div class="hint">${esc(o.from) || 'نقطة على الخريطة'} ← ${esc(o.to) || 'نقطة على الخريطة'}<br>${fmt(o.at)}</div></div>`;
const bindCards = () => $app.querySelectorAll('[data-o]').forEach(c => c.onclick = () => orderView(c.dataset.o));

function orderForm(kind) {
  const draft = {kind, fromLL: null, toLL: null, vehicle: 'car'}, isRide = kind === 'ride';
  shell(KIND[kind], `
  <div class="card">
   ${isRide ? `<label>نوع المركبة</label><div class="seg" id="veh"><button data-v="car" class="on">سيارة</button><button data-v="moto">موتوسيكل</button><button data-v="tuk">توكتوك</button></div><div class="hint">السعر يُتفق عليه مع السائق.</div>` : ''}
   <label>${kind === 'food' ? 'المحل / المطعم (الاستلام من)' : isRide ? 'من (موقعك)' : 'الاستلام من'}</label><input id="from" placeholder="اكتب العنوان أو اسم المكان">
   <label>${isRide ? 'إلى (وجهتك)' : 'التوصيل إلى'}</label><input id="to" placeholder="اكتب العنوان أو اسم المكان">
   <label>حدد على الخريطة</label>
   <div class="seg" id="m"><button data-m="from" class="on">نقطة الاستلام</button><button data-m="to">نقطة التوصيل</button></div>
   <div class="map" id="map"></div><div class="hint">اضغط على الخريطة لتحديد الموقع (اختياري).</div>
   ${isRide ? '' : `<label>${kind === 'food' ? 'الطلب (إيه المطلوب؟)' : 'وصف الغرض'}</label><textarea id="desc" placeholder="${kind === 'food' ? 'اكتب الأصناف والكميات' : 'مثال: شنطة صغيرة، مستندات...'}"></textarea>`}
   <div class="hint">الدفع كاش للسائق، والسعر يتفق عليه معه. رقمك (${esc(S.user.phone || '')}) هيظهر للسائق بعد ما يقبل الطلب.</div>
  </div>
  <button class="btn or" id="go">${isRide ? 'طلب الرحلة' : 'تأكيد الطلب'}</button>`, {back: homeView, tabs: false});
  let mode = 'from', mk = {};
  const m = mountMap('map', ll => {
    draft[mode + 'LL'] = [+ll.lng.toFixed(5), +ll.lat.toFixed(5)];
    if (mk[mode]) mk[mode].remove();
    mk[mode] = new maplibregl.Marker({color: mode === 'from' ? '#2F6FE4' : '#E5383B'}).setLngLat(ll).addTo(map);
  });
  document.querySelectorAll('#m button').forEach(b => b.onclick = () => { mode = b.dataset.m; document.querySelectorAll('#m button').forEach(x => x.classList.toggle('on', x === b)); });
  const veh = document.getElementById('veh');
  if (veh) veh.querySelectorAll('button').forEach(b => b.onclick = () => { draft.vehicle = b.dataset.v; veh.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  document.getElementById('go').onclick = () => {
    const v = id => (document.getElementById(id)?.value || '').trim();
    Object.assign(draft, {from: v('from'), to: v('to'), desc: v('desc')});
    if (!(draft.from || draft.fromLL)) return toast('حدد مكان الاستلام');
    if (!(draft.to || draft.toLL)) return toast('حدد مكان التوصيل');
    if (!isRide && !draft.desc) return toast('اكتب وصف الطلب');
    go(api('/orders', draft), r => orderView(r.order.id));
  };
}

function stepper(st) {
  const order = ['new', 'accepted', 'picked', 'done'], i = order.indexOf(st);
  return `<div class="steps">${order.map((k, j) => `<div class="${j <= i ? 'd' : ''}"><i></i>${ST[k][0]}</div>`).join('')}</div>`;
}
function orderView(id) {
  shell('تفاصيل الطلب', '<div class="card empty">...</div>', {back: () => { tab = 'orders'; ordersView(); }});
  const draw = r => {
    const o = r.order, [lbl, cls] = ST[o.status], el = document.querySelector('.body'); if (!el) return;
    el.innerHTML = `<div class="card">
     <div class="row"><b>${KIND[o.kind]}</b><span class="pill ${cls}">${lbl}</span></div>
     ${o.status !== 'cancelled' ? stepper(o.status) : ''}
     <p>من: ${esc(o.from) || 'نقطة على الخريطة'}<br>إلى: ${esc(o.to) || 'نقطة على الخريطة'}</p>
     ${o.desc ? `<p>${esc(o.desc)}</p>` : ''}
     <div class="hint">رقم الطلب ${esc(o.id)} · ${fmt(o.at)}</div>
     ${o.driver ? `<p>السائق: <b>${esc(o.driver)}</b></p>` : o.status === 'new' ? '<p class="hint">في انتظار قبول سائق...</p>' : ''}
     ${o.driverLoc ? '<div class="map" id="map"></div><div class="hint">مكان السائق الآن على الخريطة</div>' : ''}
    </div>${o.status === 'new' ? '<button class="btn red" id="cx">إلغاء الطلب</button>' : ''}`;
    if (o.driverLoc) { if (!map) mountMap('map', () => {}); if (map) { if (window._dm) window._dm.remove(); window._dm = new maplibregl.Marker({color: '#F5A623'}).setLngLat(o.driverLoc.ll).addTo(map); map.setCenter(o.driverLoc.ll); } }
    const cx = document.getElementById('cx'); if (cx) cx.onclick = () => go(api('/orders/' + id + '/cancel', {}), () => orderView(id));
  };
  const poll = () => api('/orders/' + id).then(draw).catch(e => toast(e.message));
  poll(); timer = setInterval(poll, 6000);
}
function ordersView() {
  shell('طلباتي', '<div class="card empty">...</div>');
  go(api('/orders'), r => { const el = document.querySelector('.body'); if (!el) return; el.innerHTML = r.orders.length ? r.orders.map(orderCard).join('') : '<div class="card empty">لا توجد طلبات بعد.<br>اطلب أول توصيلة من الرئيسية.</div>'; bindCards(); });
}

function meView() {
  const u = S.user;
  shell('حسابي', `<div class="card"><b>${esc(u.name)}</b><div class="hint" dir="ltr" style="text-align:right">${esc(u.email)}<br>${esc(u.phone || '')}</div></div>
   <button class="btn" id="drv">${u.role === 'driver' ? 'فتح وضع السائق' : 'الدخول كسائق'}</button>
   <button class="btn ghost" id="out">تسجيل الخروج</button><div class="lock">مشاوير · طهطا</div>`);
  document.getElementById('drv').onclick = () => u.role === 'driver' ? driverView() : go(api('/me/driver', {driver: true}), r => { S.user = r.user; save(); driverView(); });
  document.getElementById('out').onclick = () => { S = {token: '', user: null}; save(); authView(); };
}

let online = false;
function driverView() {
  shell('وضع السائق', '<div id="dv"></div>', {dark: true, tabs: false});
  const draw = d => {
    const el = document.getElementById('dv'); if (!el) return;
    const open = online ? d.open : [];
    el.innerHTML = `<div class="sw"><span class="dot ${online ? '' : 'off'}"></span>${online ? 'متصل الآن' : 'غير متصل'}</div>
     <div class="power ${online ? '' : 'off'}" id="pw"><div>${I.car}</div></div>
     <p style="text-align:center">${online ? (open.length || d.mine.length ? '' : 'في انتظار طلبات جديدة...') : 'اضغط للاتصال واستقبال الطلبات'}</p>
     <div class="stats"><div><b>${ar(d.done)}</b><span>توصيلات مكتملة</span></div><div><b>${ar(d.mine.length)}</b><span>طلبات جارية</span></div></div>
     ${d.mine.map(o => `<div class="card dc"><b>${KIND[o.kind]}</b><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div>${o.desc ? `<div class="hint">${esc(o.desc)}</div>` : ''}<div class="hint">العميل: ${esc(o.customer)} · <a href="tel:${esc(o.customerPhone)}">${esc(o.customerPhone)}</a></div>
       <button class="btn or" data-n="${o.id}">${o.status === 'accepted' ? 'تم استلام الغرض' : 'تم التوصيل'}</button></div>`).join('')}
     ${open.map(o => `<div class="card dc"><div class="row"><b>${KIND[o.kind]}</b><span class="hint">${fmt(o.at)}</span></div><div class="hint">${esc(o.from) || 'نقطة'} ← ${esc(o.to) || 'نقطة'}</div>${o.desc ? `<div class="hint">${esc(o.desc)}</div>` : ''}<button class="btn" data-a="${o.id}">قبول الطلب</button></div>`).join('')}
     <button class="btn ghost" id="back">العودة لوضع العميل</button>`;
    document.getElementById('pw').onclick = () => { online = !online; if (online) startGps(); else stopGps(); refresh(); };
    document.getElementById('back').onclick = () => { online = false; stopGps(); tab = 'home'; route(); };
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => go(api('/driver/orders/' + b.dataset.a + '/accept', {}), refresh));
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => go(api('/driver/orders/' + b.dataset.n + '/next', {}), refresh));
  };
  const refresh = () => api('/driver/orders').then(draw).catch(e => toast(e.message));
  refresh(); timer = setInterval(refresh, 6000);
}
function startGps() {
  if (!navigator.geolocation) return toast('الجهاز لا يدعم تحديد الموقع');
  let last = 0;
  watchId = navigator.geolocation.watchPosition(p => { if (Date.now() - last < 8000) return; last = Date.now(); api('/driver/location', {lng: p.coords.longitude, lat: p.coords.latitude}).catch(() => {}); }, () => toast('فعّل الموقع (GPS) عشان العملاء يشوفوك'), {enableHighAccuracy: true});
}
function stopGps() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }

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
    if (!(v.versionCode > (CFG.CODE || 0)) || document.getElementById('upd')) return;
    const isApk = IS_APK;
    const b = document.createElement('div'); b.id = 'upd';
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;background:#F5A623;color:#14284B;padding:12px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;font-weight:bold;font-family:inherit';
    b.innerHTML = '<span>فيه تحديث جديد متاح الآن (' + v.version + ')</span><a style="background:#14284B;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none" href="' + (isApk ? SITE + '/' : 'javascript:location.reload()') + '">' + (isApk ? 'حدّث الآن' : 'تحديث') + '</a>';
    document.body.appendChild(b);
  }).catch(() => {});
}
checkUpdate(); setInterval(checkUpdate, 600000);
splash();
