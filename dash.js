/* ===== StreamHub demo — dashboard (roles, orders, services CRUD, users) ===== */
(function () {
  'use strict';
  var SH = window.SH;
  if (!SH) return;

  var STATUSES = ['new', 'paid', 'activated', 'done'];
  var me = null;
  var view = 'orders';
  var filterStatus = 'all';
  var query = '';
  var openPanels = {};
  var editingSvcId = null;

  function t(k) { return SH.t(k); }
  function tx(o) { return SH.tx(o); }
  function money(n) { return SH.money(n); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function isAdmin() { return !!me && me.role === 'admin'; }

  /* ---------- session ---------- */
  function findUser(username, pass) {
    return SH.getUsers().filter(function (u) {
      return u.username.toLowerCase() === String(username).trim().toLowerCase() && u.pass === pass;
    })[0];
  }
  function restoreSession() {
    var s = SH.read(SH.KEYS.session, null);
    if (!s || !s.userId) return null;
    return SH.getUsers().filter(function (u) { return u.id === s.userId; })[0] || null;
  }

  /* ---------- views ---------- */
  function showGate() {
    document.getElementById('gate').hidden = false;
    document.getElementById('dashApp').hidden = true;
  }
  function showApp() {
    document.getElementById('gate').hidden = true;
    document.getElementById('dashApp').hidden = false;
    document.getElementById('whoName').textContent = me.name;
    var chip = document.getElementById('whoRole');
    chip.textContent = t(me.role === 'admin' ? 'role.admin' : 'role.employee');
    chip.className = 'role-chip' + (me.role === 'admin' ? '' : ' employee');
    document.querySelectorAll('[data-admin]').forEach(function (b) {
      b.hidden = !isAdmin();
    });
    renderAll();
  }
  function switchView(next) {
    view = next;
    document.querySelectorAll('.dash-nav [data-view]').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.getAttribute('data-view') === next));
    });
    ['orders', 'customers', 'services', 'users'].forEach(function (v) {
      var sec = document.getElementById('view' + v.charAt(0).toUpperCase() + v.slice(1));
      if (sec) sec.hidden = v !== next;
    });
    renderAll();
  }

  /* ---------- stats ---------- */
  function renderStats() {
    var box = document.getElementById('stats');
    var orders = SH.getOrders();
    var revenue = orders.filter(function (o) {
      return ['paid', 'activated', 'done'].indexOf(o.status) !== -1;
    }).reduce(function (s, o) { return s + (Number(o.price) || 0); }, 0);
    var data = [
      { k: 'dash.stat.orders', v: String(orders.length), s: 'dash.stat.ordersSub', accent: 'rgba(139,92,255,.4)' },
      { k: 'dash.stat.new', v: String(orders.filter(function (o) { return o.status === 'new'; }).length), s: 'dash.stat.newSub', accent: 'rgba(255,200,97,.4)' },
      { k: 'dash.stat.revenue', v: money(revenue), s: 'dash.stat.revenueSub', accent: 'rgba(56,224,160,.35)' },
      { k: 'dash.stat.active', v: String(orders.filter(function (o) { return o.status === 'activated'; }).length), s: 'dash.stat.activeSub', accent: 'rgba(62,230,240,.35)' }
    ];
    box.innerHTML = '';
    data.forEach(function (d) {
      var c = el('div', 'stat');
      c.style.setProperty('--accent', d.accent);
      c.appendChild(el('span', '', t(d.k)));
      c.appendChild(el('b', '', d.v));
      c.appendChild(el('small', '', t(d.s)));
      box.appendChild(c);
    });
  }

  /* ---------- orders ---------- */
  function renderFilters() {
    var box = document.getElementById('filters');
    box.innerHTML = '';
    var opts = [{ id: 'all', label: t('dash.filter.all') }].concat(STATUSES.map(function (s) {
      return { id: s, label: t('status.' + s) };
    }));
    opts.forEach(function (o) {
      var b = el('button', 'cat', o.label);
      b.type = 'button';
      b.setAttribute('aria-selected', String(filterStatus === o.id));
      b.addEventListener('click', function () { filterStatus = o.id; renderFilters(); renderOrders(); });
      box.appendChild(b);
    });
  }

  function orderRow(o) {
    var row = el('article', 'order');
    row.setAttribute('data-id', o.id);

    var main = el('div', 'o-main');

    var code = el('div', 'o-code', '#' + String(o.code).padStart(4, '0'));
    code.appendChild(el('i', '', SH.fmtDate(o.createdAt)));
    main.appendChild(code);

    var cust = el('div', 'o-cust');
    var nm = el('b', '', o.name);
    if (o.seed) {
      var tag = el('span', 'tag-demo', lang() === 'ar' ? 'تجريبي' : 'démo');
      nm.appendChild(tag);
    }
    cust.appendChild(nm);
    var tel = el('a', '', o.phone);
    tel.href = 'tel:' + String(o.phone).replace(/\s/g, '');
    cust.appendChild(tel);
    main.appendChild(cust);

    var svc = el('div', 'o-svc');
    svc.appendChild(el('b', '', tx(o.serviceName)));
    svc.appendChild(document.createTextNode(tx(o.durationLabel)));
    main.appendChild(svc);

    main.appendChild(el('div', 'o-price', o.price > 0 ? money(o.price) : t('order.quote')));

    var st = el('div', 'o-status');
    var sel = el('select');
    sel.setAttribute('aria-label', 'status');
    STATUSES.forEach(function (s) {
      var op = el('option', '', t('status.' + s));
      op.value = s;
      if (o.status === s) op.selected = true;
      sel.appendChild(op);
    });
    sel.addEventListener('change', function () {
      var list = SH.getOrders();
      var target = list.filter(function (x) { return x.id === o.id; })[0];
      if (!target) return;
      target.status = sel.value;
      target.updatedAt = new Date().toISOString();
      SH.saveOrders(list);
      renderStats();
      SH.toast(t('common.saved'));
    });
    st.appendChild(sel);
    main.appendChild(st);

    if (isAdmin()) {
      var del = el('button', 'o-del');
      del.type = 'button';
      del.title = t('dash.delete');
      del.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var armed = false, timer = null;
      del.addEventListener('click', function () {
        if (!armed) {
          armed = true;
          del.classList.add('btn-danger');
          SH.toast(t('dash.deleteQ'));
          timer = setTimeout(function () { armed = false; del.classList.remove('btn-danger'); }, 3000);
          return;
        }
        clearTimeout(timer);
        SH.saveOrders(SH.getOrders().filter(function (x) { return x.id !== o.id; }));
        SH.toast(t('common.deleted'));
        renderAll();
      });
      main.appendChild(del);
    }

    row.appendChild(main);

    var extra = el('div', 'o-extra');
    var toggle = el('button', 'o-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-expanded', String(!!openPanels[o.id]));
    toggle.appendChild(document.createTextNode(t('dash.details')));
    var caret = el('span', 'caret', '▼');
    toggle.appendChild(caret);
    if (o.account) {
      var dot = el('span', 'saved-hint', '●');
      dot.style.marginInlineStart = '4px';
      toggle.appendChild(dot);
    }
    extra.appendChild(toggle);

    var panel = el('div', 'o-panel');
    panel.hidden = !openPanels[o.id];
    if (o.note) {
      var note = el('div', 'o-saved');
      note.style.background = 'rgba(255,200,97,.06)';
      note.style.borderColor = 'rgba(255,200,97,.22)';
      note.style.direction = lang() === 'ar' ? 'rtl' : 'ltr';
      note.textContent = t('dash.note') + ': ' + o.note;
      panel.appendChild(note);
    }
    var ta = el('textarea');
    ta.placeholder = t('dash.detailsPh');
    ta.spellcheck = false;
    ta.value = o.account || '';
    panel.appendChild(ta);

    var rowBtn = el('div', 'row');
    var save = el('button', 'btn btn-primary btn-sm', t('dash.save'));
    save.type = 'button';
    var hint = el('span', 'saved-hint', t('dash.saved'));
    hint.hidden = true;
    save.addEventListener('click', function () {
      var list = SH.getOrders();
      var target = list.filter(function (x) { return x.id === o.id; })[0];
      if (!target) return;
      target.account = ta.value.trim();
      target.updatedAt = new Date().toISOString();
      SH.saveOrders(list);
      hint.hidden = false;
      setTimeout(function () { hint.hidden = true; }, 2000);
      SH.toast(t('common.saved'));
    });
    rowBtn.appendChild(save);
    rowBtn.appendChild(hint);
    panel.appendChild(rowBtn);
    extra.appendChild(panel);

    toggle.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      openPanels[o.id] = open;
    });

    row.appendChild(extra);
    return row;
  }

  function lang() { return SH.lang; }

  function renderOrders() {
    var list = SH.getOrders().filter(function (o) {
      if (filterStatus !== 'all' && o.status !== filterStatus) return false;
      if (!query) return true;
      var q = query.toLowerCase();
      return (o.name || '').toLowerCase().indexOf(q) !== -1 ||
             (o.phone || '').replace(/\s/g, '').indexOf(q.replace(/\s/g, '')) !== -1 ||
             String(o.code).indexOf(q) !== -1;
    });
    var box = document.getElementById('orderList');
    box.innerHTML = '';
    list.forEach(function (o) { box.appendChild(orderRow(o)); });
    document.getElementById('empty').hidden = list.length > 0;
    document.getElementById('seedNote').hidden = !SH.getOrders().some(function (o) { return o.seed; });
  }

  /* ---------- customers ---------- */
  function renderCustomers() {
    var orders = SH.getOrders();
    var map = {};
    orders.forEach(function (o) {
      var key = (o.phone || '').replace(/\s/g, '') || o.name;
      if (!map[key]) map[key] = { name: o.name, phone: o.phone, count: 0, total: 0, last: o.createdAt };
      map[key].count++;
      map[key].total += Number(o.price) || 0;
      if (new Date(o.createdAt) > new Date(map[key].last)) map[key].last = o.createdAt;
    });
    var rows = Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return new Date(b.last) - new Date(a.last); });

    var box = document.getElementById('customerList');
    box.innerHTML = '';
    rows.forEach(function (c) {
      var row = el('div', 'srow');
      row.style.gridTemplateColumns = '1.4fr 1fr 1fr .8fr';
      var nm = el('div', 'nm');
      nm.appendChild(el('b', '', c.name));
      nm.appendChild(el('span', '', c.phone));
      row.appendChild(nm);
      row.appendChild(el('div', 'cat-n', t('cust.col.orders') + ': ' + c.count));
      var pr = el('div', 'prices');
      var chip = el('span', 'price-chip', t('cust.col.spent') + ' ');
      var b = el('b', '', money(c.total));
      chip.appendChild(b);
      pr.appendChild(chip);
      row.appendChild(pr);
      row.appendChild(el('div', 'cat-n', SH.fmtDate(c.last)));
      box.appendChild(row);
    });
    document.getElementById('custEmpty').hidden = rows.length > 0;
  }

  /* ---------- services CRUD ---------- */
  function renderServices() {
    var box = document.getElementById('svcList');
    var services = SH.getServices();
    box.innerHTML = '';
    services.forEach(function (s) {
      var row = el('div', 'srow');
      var mk = s.mark || tx(s.name).slice(0, 2);
      var mark = el('span', 'svc-mark' + (mk.length > 1 ? ' txt' : ''), mk);
      mark.style.setProperty('--hue', s.hue || 265);
      row.appendChild(mark);

      var nm = el('div', 'nm');
      nm.appendChild(el('b', '', tx(s.name)));
      nm.appendChild(el('span', '', (lang() === 'ar' ? s.name.fr : s.name.ar) || ''));
      row.appendChild(nm);

      row.appendChild(el('div', 'cat-n', SH.catName(s.cat)));

      var prices = el('div', 'prices');
      s.durations.forEach(function (d) {
        var chip = el('span', 'price-chip', tx(d.label) + ' ');
        chip.appendChild(el('b', '', Number(d.price) > 0 ? money(d.price) : t('order.quote')));
        prices.appendChild(chip);
      });
      row.appendChild(prices);

      var acts = el('div', 'acts');
      var edit = el('button', 'icon-btn');
      edit.type = 'button';
      edit.title = t('svc.edit');
      edit.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 20h4l10-10-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      edit.addEventListener('click', function () { openSvcModal(s); });
      acts.appendChild(edit);

      var del = el('button', 'icon-btn danger');
      del.type = 'button';
      del.title = t('svc.delete');
      del.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var armed = false, timer = null;
      del.addEventListener('click', function () {
        if (!armed) {
          armed = true; del.classList.add('danger-armed');
          del.style.color = '#ff9aa8';
          SH.toast(t('svc.deleteQ'));
          timer = setTimeout(function () { armed = false; del.style.color = ''; }, 3000);
          return;
        }
        clearTimeout(timer);
        SH.saveServices(SH.getServices().filter(function (x) { return x.id !== s.id; }));
        SH.toast(t('common.deleted'));
        renderServices();
      });
      acts.appendChild(del);
      row.appendChild(acts);

      box.appendChild(row);
    });
    document.getElementById('svcEmpty').hidden = services.length > 0;
  }

  function durRowEditor(label, price) {
    var row = el('div', 'dur-edit-row');
    var a = el('input'); a.type = 'text'; a.placeholder = t('svc.durLabel') + ' (ع)'; a.value = label.ar || ''; a.setAttribute('data-f', 'ar');
    var b = el('input'); b.type = 'text'; b.placeholder = t('svc.durLabel') + ' (FR)'; b.value = label.fr || ''; b.setAttribute('data-f', 'fr'); b.dir = 'ltr';
    var p = el('input'); p.type = 'number'; p.min = '0'; p.step = '100'; p.value = String(price || 0); p.setAttribute('data-f', 'price'); p.dir = 'ltr';
    var x = el('button', 'icon-btn', '×');
    x.type = 'button';
    x.addEventListener('click', function () {
      if (row.parentNode.children.length <= 1) return;
      row.remove();
    });
    row.appendChild(a); row.appendChild(b); row.appendChild(p); row.appendChild(x);
    return row;
  }

  function openSvcModal(svc) {
    editingSvcId = svc ? svc.id : null;
    document.getElementById('svcModalTitle').textContent = t(svc ? 'svc.editTitle' : 'svc.newTitle');
    document.getElementById('sNameAr').value = svc ? (svc.name.ar || '') : '';
    document.getElementById('sNameFr').value = svc ? (svc.name.fr || '') : '';
    document.getElementById('sMark').value = svc ? (svc.mark || '') : '';
    document.getElementById('sHue').value = svc ? (svc.hue || 265) : 265;

    var catSel = document.getElementById('sCat');
    catSel.innerHTML = '';
    SH.catList().forEach(function (c) {
      var o = el('option', '', c.name);
      o.value = c.id;
      if (svc && svc.cat === c.id) o.selected = true;
      catSel.appendChild(o);
    });

    var ed = document.getElementById('durEditor');
    ed.innerHTML = '';
    var durs = svc ? svc.durations : [{ label: { ar: 'شهر', fr: '1 mois' }, price: 0 }];
    durs.forEach(function (d) { ed.appendChild(durRowEditor(d.label, d.price)); });

    document.getElementById('svcErr').hidden = true;
    document.getElementById('svcModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function saveSvc(e) {
    e.preventDefault();
    var nameAr = document.getElementById('sNameAr').value.trim();
    var nameFr = document.getElementById('sNameFr').value.trim();
    var err = document.getElementById('svcErr');
    if (!nameAr && !nameFr) {
      err.textContent = t('svc.errName');
      err.hidden = false;
      return;
    }
    var durs = [];
    var rows = document.querySelectorAll('#durEditor .dur-edit-row');
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var ar = r.querySelector('[data-f="ar"]').value.trim();
      var fr = r.querySelector('[data-f="fr"]').value.trim();
      var price = Number(r.querySelector('[data-f="price"]').value);
      if (!ar && !fr) continue;
      if (isNaN(price) || price < 0) {
        err.textContent = t('svc.errPrice');
        err.hidden = false;
        return;
      }
      durs.push({ id: SH.uid('d'), label: { ar: ar || fr, fr: fr || ar }, price: price });
    }
    if (!durs.length) {
      err.textContent = t('svc.errPrice');
      err.hidden = false;
      return;
    }
    var list = SH.getServices();
    var payload = {
      name: { ar: nameAr || nameFr, fr: nameFr || nameAr },
      cat: document.getElementById('sCat').value,
      mark: document.getElementById('sMark').value.trim() || (nameAr || nameFr).slice(0, 2),
      hue: Number(document.getElementById('sHue').value) || 265,
      durations: durs
    };
    if (editingSvcId) {
      list = list.map(function (s) {
        if (s.id !== editingSvcId) return s;
        return Object.assign({}, s, payload);
      });
    } else {
      payload.id = SH.uid('svc');
      list.push(payload);
    }
    SH.saveServices(list);
    document.getElementById('svcModal').hidden = true;
    document.body.style.overflow = '';
    SH.toast(t('common.saved'));
    renderServices();
  }

  /* ---------- users ---------- */
  function renderUsers() {
    var box = document.getElementById('userList');
    var users = SH.getUsers();
    box.innerHTML = '';
    users.forEach(function (u) {
      var row = el('div', 'srow');
      row.style.gridTemplateColumns = '1.2fr 1fr .7fr auto';
      var nm = el('div', 'nm');
      nm.appendChild(el('b', '', u.name));
      nm.appendChild(el('span', '', '@' + u.username));
      row.appendChild(nm);
      var chip = el('span', 'role-chip' + (u.role === 'admin' ? '' : ' employee'), t('role.' + u.role));
      var wrap = el('div', 'cat-n');
      wrap.appendChild(chip);
      row.appendChild(wrap);
      row.appendChild(el('div', 'cat-n', u.role === 'admin' ? '—' : '—'));

      var acts = el('div', 'acts');
      if (u.id !== me.id) {
        var del = el('button', 'icon-btn danger');
        del.type = 'button';
        del.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        var armed = false, timer = null;
        del.addEventListener('click', function () {
          if (!armed) {
            armed = true; del.style.color = '#ff9aa8';
            SH.toast(t('dash.deleteQ'));
            timer = setTimeout(function () { armed = false; del.style.color = ''; }, 3000);
            return;
          }
          clearTimeout(timer);
          SH.saveUsers(SH.getUsers().filter(function (x) { return x.id !== u.id; }));
          renderUsers();
          SH.toast(t('common.deleted'));
        });
        acts.appendChild(del);
      }
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  function saveUser(e) {
    e.preventDefault();
    var err = document.getElementById('userErr');
    var name = document.getElementById('uName').value.trim();
    var username = document.getElementById('uUser').value.trim();
    var pass = document.getElementById('uPass').value.trim();
    var role = document.getElementById('uRole').value;
    if (!name || !username || !pass) { err.textContent = t('users.errUser'); err.hidden = false; return; }
    var users = SH.getUsers();
    if (users.some(function (u) { return u.username.toLowerCase() === username.toLowerCase(); })) {
      err.textContent = t('users.errDup');
      err.hidden = false;
      return;
    }
    users.push({ id: SH.uid('u'), name: name, username: username, pass: pass, role: role });
    SH.saveUsers(users);
    document.getElementById('userModal').hidden = true;
    document.body.style.overflow = '';
    document.getElementById('userForm').reset();
    renderUsers();
    SH.toast(t('common.saved'));
  }

  /* ---------- wiring ---------- */
  function renderAll() {
    renderStats();
    renderFilters();
    renderOrders();
    renderCustomers();
    if (isAdmin()) { renderServices(); renderUsers(); }
  }

  function init() {
    var session = restoreSession();
    if (session) { me = session; showApp(); } else { showGate(); }

    document.getElementById('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var u = document.getElementById('lUser').value;
      var p = document.getElementById('lPass').value;
      var found = findUser(u, p);
      var errBox = document.getElementById('loginErr');
      if (!found) { errBox.hidden = false; return; }
      errBox.hidden = true;
      SH.write(SH.KEYS.session, { userId: found.id, at: new Date().toISOString() });
      me = found;
      showApp();
    });

    document.getElementById('logoutBtn').addEventListener('click', function () {
      SH.write(SH.KEYS.session, null);
      me = null;
      showGate();
    });

    document.querySelectorAll('.dash-nav [data-view]').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.getAttribute('data-view')); });
    });

    document.getElementById('search').addEventListener('input', function (e) {
      query = e.target.value.trim();
      renderOrders();
    });

    document.getElementById('clearSeed').addEventListener('click', function () {
      SH.saveOrders(SH.getOrders().filter(function (o) { return !o.seed; }));
      renderAll();
      SH.toast(t('common.deleted'));
    });

    document.getElementById('addSvc').addEventListener('click', function () { openSvcModal(null); });
    document.getElementById('addUser').addEventListener('click', function () {
      document.getElementById('userErr').hidden = true;
      document.getElementById('userForm').reset();
      document.getElementById('userModal').hidden = false;
      document.body.style.overflow = 'hidden';
    });
    document.getElementById('svcForm').addEventListener('submit', saveSvc);
    document.getElementById('userForm').addEventListener('submit', saveUser);
    document.getElementById('addDur').addEventListener('click', function () {
      document.getElementById('durEditor').appendChild(durRowEditor({ ar: '', fr: '' }, 0));
    });

    document.querySelectorAll('.modal').forEach(function (m) {
      m.addEventListener('click', function (e) {
        if (e.target.hasAttribute('data-close')) {
          m.hidden = true;
          document.body.style.overflow = '';
        }
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('.modal').forEach(function (m) {
        if (!m.hidden) { m.hidden = true; document.body.style.overflow = ''; }
      });
    });

    document.addEventListener('sh:lang', function () {
      if (!me) return;
      document.getElementById('whoName').textContent = me.name;
      var chip = document.getElementById('whoRole');
      chip.textContent = t(me.role === 'admin' ? 'role.admin' : 'role.employee');
      renderAll();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
