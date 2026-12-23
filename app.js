/* ===== StreamHub demo — shared core + storefront ===== */
(function () {
  'use strict';

  var KEYS = {
    services:'sh.services.v1', orders:'sh.orders.v1', users:'sh.users.v1',
    session:'sh.session.v1', counter:'sh.counter.v1', lang:'sh.lang.v1'
  };
  var CURRENCY = { ar:'دج', fr:'DA' };
  /* the store owner's WhatsApp — change this one line to re-point every order button */
  var WHATSAPP = '213663366876';

  var DEFAULT_USERS = [
    { id:'u-owner', username:'admin', pass:'admin123', name:'المالك', role:'admin' },
    { id:'u-emp',   username:'employee', pass:'employee123', name:'الموظف', role:'employee' }
  ];

  /* ---------- storage ---------- */
  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      var v = JSON.parse(raw);
      return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { console.warn('storage full', e); }
  }
  function uid(p) { return (p || 'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function getServices() {
    var list = read(KEYS.services, null);
    if (!Array.isArray(list) || !list.length) {
      list = JSON.parse(JSON.stringify(DEFAULT_SERVICES)).map(function (s) {
        s.durations = (s.durations || []).map(function (d, i) {
          return { id: s.id + '_d' + i, label: { ar: d.label.ar, fr: d.label.fr }, price: d.price };
        });
        return s;
      });
      write(KEYS.services, list);
    }
    return list;
  }
  function saveServices(list) { write(KEYS.services, list); }

  function getOrders() { return read(KEYS.orders, []); }
  function saveOrders(list) { write(KEYS.orders, list); }

  function getUsers() {
    var list = read(KEYS.users, null);
    if (!Array.isArray(list) || !list.length) { list = DEFAULT_USERS.slice(); write(KEYS.users, list); }
    return list;
  }
  function saveUsers(list) { write(KEYS.users, list); }

  function nextCode() {
    var n = Number(read(KEYS.counter, 41)) + 1;
    write(KEYS.counter, n);
    return n;
  }

  /* ---------- i18n ---------- */
  var lang = read(KEYS.lang, 'ar');
  if (lang !== 'ar' && lang !== 'fr') lang = 'ar';
  function t(key) {
    var d = I18N[lang] || I18N.ar;
    return d[key] !== undefined ? d[key] : (I18N.ar[key] !== undefined ? I18N.ar[key] : key);
  }
  function tx(obj) {
    if (!obj) return '';
    return obj[lang] || obj.ar || obj.fr || '';
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
    var btn = document.getElementById('langBtn');
    if (btn) btn.textContent = lang === 'ar' ? 'FR' : 'ع';
    document.dispatchEvent(new CustomEvent('sh:lang', { detail: { lang: lang } }));
  }
  function setLang(next) {
    lang = next;
    write(KEYS.lang, next);
    applyLang();
  }
  function bindLang() {
    var btn = document.getElementById('langBtn');
    if (!btn) return;
    btn.addEventListener('click', function () { setLang(lang === 'ar' ? 'fr' : 'ar'); });
  }

  /* ---------- format ---------- */
  var nf = new Intl.NumberFormat('fr-FR');
  function money(n) { return '\u2068' + nf.format(Number(n) || 0).replace(/[\u202f\u00a0]/g, ' ') + '\u2069 ' + CURRENCY[lang]; }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var p = function (x) { return String(x).padStart(2, '0'); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function catName(id) {
    var c = CATS.filter(function (x) { return x.id === id; })[0];
    return c ? (lang === 'ar' ? c.ar : c.fr) : (id || '');
  }
  function catList() { return CATS.map(function (c) { return { id: c.id, name: lang === 'ar' ? c.ar : c.fr }; }); }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* ---------- demo orders ---------- */
  function seedOrders() {
    if (localStorage.getItem(KEYS.orders) !== null) return;
    var now = Date.now(), h = 3600 * 1000;
    if (localStorage.getItem(KEYS.counter) === null) write(KEYS.counter, 41);
    var list = [
      { id:uid('o'), code:41, name:'عميل تجريبي', phone:'0550 00 00 01',
        serviceId:'netflix', serviceName:{ ar:'نتفليكس', fr:'Netflix' },
        durationLabel:{ ar:'3 أشهر', fr:'3 mois' }, price:4000, note:'', status:'new',
        account:'', createdAt:new Date(now - 2*h).toISOString(), updatedAt:new Date(now - 2*h).toISOString(), seed:true },
      { id:uid('o'), code:40, name:'عميل تجريبي', phone:'0550 00 00 02',
        serviceId:'iptv', serviceName:{ ar:'IPTV', fr:'IPTV' },
        durationLabel:{ ar:'3 أشهر', fr:'3 mois' }, price:3200, note:'', status:'paid',
        account:'', createdAt:new Date(now - 26*h).toISOString(), updatedAt:new Date(now - 20*h).toISOString(), seed:true },
      { id:uid('o'), code:39, name:'عميل تجريبي', phone:'0550 00 00 03',
        serviceId:'spotify', serviceName:{ ar:'سبوتيفاي', fr:'Spotify' },
        durationLabel:{ ar:'سنة', fr:'12 mois' }, price:6500, note:'', status:'activated',
        account:'demo.spotify@mail.com\nMot de passe : ••••••••\nProfil : 3',
        createdAt:new Date(now - 52*h).toISOString(), updatedAt:new Date(now - 50*h).toISOString(), seed:true }
    ];
    write(KEYS.orders, list);
  }

  /* ---------- storefront ---------- */
  var currentCat = 'all';

  function serviceCard(s) {
    var min = Math.min.apply(null, s.durations.map(function (d) { return Number(d.price) || 0; }));
    var mark = (s.mark || (s.name[lang] || s.name.ar || '?')).slice(0, 3);
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'svc';
    el.style.setProperty('--hue', s.hue || 265);
    el.setAttribute('data-svc', s.id);
    el.innerHTML =
      '<span class="svc-top">' +
        '<span class="svc-mark' + (mark.length > 1 ? ' txt' : '') + '">' + escapeHtml(mark) + '</span>' +
        '<span class="svc-name"><b>' + escapeHtml(tx(s.name)) + '</b><span>' + escapeHtml(catName(s.cat)) + '</span></span>' +
      '</span>' +
      '<span class="svc-foot">' +
        '<span class="svc-price">' + t('svc.from') + '<b>' + (min > 0 ? money(min) : t('order.quote')) + '</b></span>' +
        '<span class="svc-go" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '</span>';
    el.addEventListener('click', function () { openOrder(s.id); });
    return el;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }

  function renderCats() {
    var box = document.getElementById('cats');
    if (!box) return;
    var services = getServices();
    var used = {};
    services.forEach(function (s) { used[s.cat] = (used[s.cat] || 0) + 1; });
    box.innerHTML = '';
    var all = document.createElement('button');
    all.type = 'button'; all.className = 'cat';
    all.setAttribute('aria-selected', String(currentCat === 'all'));
    all.innerHTML = escapeHtml(t('cats.all')) + '<span class="n">' + services.length + '</span>';
    all.addEventListener('click', function () { currentCat = 'all'; renderCats(); renderGrid(); });
    box.appendChild(all);
    CATS.forEach(function (c) {
      if (!used[c.id]) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cat';
      b.setAttribute('aria-selected', String(currentCat === c.id));
      b.innerHTML = escapeHtml(lang === 'ar' ? c.ar : c.fr) + '<span class="n">' + used[c.id] + '</span>';
      b.addEventListener('click', function () { currentCat = c.id; renderCats(); renderGrid(); });
      box.appendChild(b);
    });
  }

  function renderGrid() {
    var grid = document.getElementById('serviceGrid');
    if (!grid) return;
    grid.innerHTML = '';
    var services = getServices().filter(function (s) { return currentCat === 'all' || s.cat === currentCat; });
    services.forEach(function (s) { grid.appendChild(serviceCard(s)); });

    var add = document.createElement('button');
    add.type = 'button';
    add.className = 'svc svc-add';
    add.innerHTML = '<span class="plus" aria-hidden="true">+</span><b>' + escapeHtml(t('add.title')) + '</b><span>' + escapeHtml(t('add.sub')) + '</span>';
    add.addEventListener('click', function () { openOrder('custom'); });
    grid.appendChild(add);
  }

  /* ---------- order dialog ---------- */
  var modal, form, durWrap, sumEl, svcSel;

  function allServices() { return getServices().concat([CUSTOM_SERVICE]); }

  function fillServiceSelect(selectedId) {
    svcSel.innerHTML = '';
    allServices().forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.id;
      o.textContent = tx(s.name);
      if (s.id === selectedId) o.selected = true;
      svcSel.appendChild(o);
    });
  }

  function renderDurations(serviceId, keepId) {
    var svc = allServices().filter(function (s) { return s.id === serviceId; })[0];
    if (!svc) return;
    durWrap.className = 'dur-row' + (svc.durations.length <= 2 ? ' two' : '');
    durWrap.innerHTML = '';
    svc.durations.forEach(function (d, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dur';
      b.setAttribute('data-dur', d.id);
      b.setAttribute('aria-pressed', String(keepId ? d.id === keepId : i === 0));
      b.innerHTML = '<span>' + escapeHtml(tx(d.label)) + '</span><b>' + (Number(d.price) > 0 ? money(d.price) : t('order.quote')) + '</b>';
      b.addEventListener('click', function () {
        durWrap.querySelectorAll('.dur').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        updateSum();
      });
      durWrap.appendChild(b);
    });
    updateSum();
  }

  function selectedDuration() {
    var on = durWrap.querySelector('.dur[aria-pressed="true"]');
    return on ? on.getAttribute('data-dur') : null;
  }

  function currentSelection() {
    var svc = allServices().filter(function (s) { return s.id === svcSel.value; })[0];
    if (!svc) return null;
    var dur = svc.durations.filter(function (d) { return d.id === selectedDuration(); })[0] || svc.durations[0];
    return { svc: svc, dur: dur };
  }

  function updateSum() {
    var sel = currentSelection();
    if (!sel) return;
    sumEl.textContent = Number(sel.dur.price) > 0 ? money(sel.dur.price) : t('order.quote');
  }

  function openOrder(serviceId) {
    if (!modal) return;
    document.getElementById('orderStep').hidden = false;
    document.getElementById('doneStep').hidden = true;
    form.reset();
    form.querySelectorAll('.err').forEach(function (e) { e.hidden = true; });
    form.querySelectorAll('input').forEach(function (e) { e.removeAttribute('aria-invalid'); });
    fillServiceSelect(serviceId || 'netflix');
    renderDurations(svcSel.value);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var f = document.getElementById('fName');
      if (f && !window.matchMedia('(max-width:760px)').matches) f.focus();
    }, 60);
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  function showDone(order) {
    document.getElementById('orderStep').hidden = true;
    var done = document.getElementById('doneStep');
    done.hidden = false;
    var rows = [
      [t('order.code'), '#' + String(order.code).padStart(4, '0')],
      [t('order.service'), tx(order.serviceName)],
      [t('order.duration'), tx(order.durationLabel)],
      [t('order.total'), order.price > 0 ? money(order.price) : t('order.quote')]
    ];
    document.getElementById('receipt').innerHTML = rows.map(function (r, i) {
      return '<div class="r-row"><span>' + escapeHtml(r[0]) + '</span><b class="' + (i === 0 ? 'r-code' : '') + '">' + escapeHtml(r[1]) + '</b></div>';
    }).join('');
    document.getElementById('waLink').href = 'https://wa.me/' + WHATSAPP;
  }

  function initStore() {
    modal = document.getElementById('orderModal');
    if (!modal) return;
    form = document.getElementById('orderForm');
    durWrap = document.getElementById('durRow');
    sumEl = document.getElementById('sumPrice');
    svcSel = document.getElementById('fService');

    renderCats();
    renderGrid();

    svcSel.addEventListener('change', function () { renderDurations(svcSel.value); });

    modal.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-close')) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = document.getElementById('fName');
      var phoneEl = document.getElementById('fPhone');
      var name = nameEl.value.trim();
      var digits = phoneEl.value.replace(/\D/g, '');
      var ok = true;

      document.querySelector('[data-err="name"]').hidden = name.length >= 2;
      nameEl.setAttribute('aria-invalid', String(name.length < 2));
      if (name.length < 2) ok = false;

      document.querySelector('[data-err="phone"]').hidden = digits.length >= 8 && digits.length <= 15;
      phoneEl.setAttribute('aria-invalid', String(!(digits.length >= 8 && digits.length <= 15)));
      if (!(digits.length >= 8 && digits.length <= 15)) ok = false;

      if (!ok) return;

      var sel = currentSelection();
      if (!sel) return;

      var order = {
        id: uid('o'),
        code: nextCode(),
        name: name,
        phone: phoneEl.value.trim(),
        serviceId: sel.svc.id,
        serviceName: { ar: sel.svc.name.ar, fr: sel.svc.name.fr },
        durationLabel: { ar: sel.dur.label.ar, fr: sel.dur.label.fr },
        price: Number(sel.dur.price) || 0,
        note: (document.getElementById('fNote') || {}).value ? document.getElementById('fNote').value.trim() : '',
        status: 'new',
        account: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      var list = getOrders();
      list.unshift(order);
      saveOrders(list);
      showDone(order);
    });

    document.getElementById('againBtn').addEventListener('click', function () {
      document.getElementById('doneStep').hidden = true;
      document.getElementById('orderStep').hidden = false;
      form.reset();
      form.querySelectorAll('.err').forEach(function (e) { e.hidden = true; });
      fillServiceSelect('netflix');
      renderDurations('netflix');
    });

    document.addEventListener('sh:lang', function () { renderCats(); renderGrid(); });
  }

  /* ---------- boot ---------- */
  function boot() {
    getServices(); getUsers(); seedOrders();
    bindLang();
    applyLang();
    if (document.getElementById('serviceGrid')) initStore();
    document.dispatchEvent(new CustomEvent('sh:ready'));
  }

  window.SH = {
    KEYS: KEYS, CURRENCY: CURRENCY,
    get lang() { return lang; },
    setLang: setLang, t: t, tx: tx, money: money, fmtDate: fmtDate, catName: catName, catList: catList,
    getServices: getServices, saveServices: saveServices,
    getOrders: getOrders, saveOrders: saveOrders,
    getUsers: getUsers, saveUsers: saveUsers,
    read: read, write: write, uid: uid, toast: toast, escapeHtml: escapeHtml, seedOrders: seedOrders
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
