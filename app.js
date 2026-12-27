(function () {
  const D = window.DATA, E = window.ENG;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'craftsman.v1';

  /* ---------- store ---------- */
  const fresh = () => ({
    v: 1, level: 20, sub: '', ign: {}, limits: E.DEF_LIMITS(), items: [],
    draft: { kind: 'w', base: 'Longsword', props: [], rm: [], ch: {}, dt: null, ign: false, mw: true, loaded: null, name: '' },
    ui: { tab: 'forge', tracker: false },
  });
  let S;
  let mem = null;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const o = JSON.parse(raw), f = fresh(); S = { ...f, ...o, limits: { w: { ...f.limits.w, ...(o.limits || {}).w }, a: { ...f.limits.a, ...(o.limits || {}).a } }, draft: { ...f.draft, ...o.draft }, ui: { ...f.ui, ...o.ui } }; return; }
    } catch (e) { if (mem) { S = mem; return; } }
    S = fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { mem = S; }
  }
  load();
  const V = { sheet: null, q: '', open: { unavail: false, info: {} }, rename: null, del: null, setq: '' };

  const ctx = () => ({ level: S.level, sub: S.sub, limits: S.limits, ign: S.ign });
  const gp = n => (Math.round(n * 100) / 100).toLocaleString('en') + ' gp';
  const GEM = { a: '◇', j: '◈', m: '◆', l: '✦' };
  const DT = { slashing: '🗡', piercing: '➶', bludgeoning: '🔨', fire: '🔥' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function evalItem(it) {
    const an = E.analyze(it, ctx());
    if (!an) return null;
    return { an, o: E.outcome(it, an, ctx()) };
  }

  /* ---------- views ---------- */
  function gems() {
    return E.LK.map(l => `<i class="gem ${l} ${S.level >= E.LV[l] ? 'on' : ''}">${GEM[l]}</i>`).join('');
  }
  function header() {
    return `<header>
      <button class="chip tk" data-act="tracker" aria-label="Craftsman">⚒ <b>${S.level}</b> <span class="gems">${gems()}</span>${S.sub ? '<em>' + esc(S.sub) + '</em>' : ''}</button>
      <button class="ib" data-act="settings" aria-label="Settings">⚙</button>
    </header>
    ${S.ui.tracker ? `<section class="panel tracker">
      <div class="row"><button class="ib" data-act="lvl" data-d="-1">−</button><b class="lv">${S.level}</b><button class="ib" data-act="lvl" data-d="1">+</button>
      <span class="gems big">${gems()}</span></div>
      <div class="subs"><button class="chip ${!S.sub ? 'on' : ''}" data-act="sub" data-v="">∅</button>${D.subclasses.map(x => `<button class="chip ${S.sub === x ? 'on' : ''}" data-act="sub" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    </section>` : ''}`;
  }

  function fmtOutcome(o, it) {
    if (o.kind === 'w') {
      const dm = o.dmg ? o.dmg + (o.mag ? ' +' + o.mag : '') : '—';
      const types = o.canType
        ? ['slashing', 'piercing', 'bludgeoning'].map(t => `<button class="ib sm ${o.dtype === t ? 'on' : ''}" data-act="dt" data-v="${t}" aria-label="${t}">${DT[t]}</button>`).join('')
        : `<span class="dti">${DT[o.dtype] || esc(o.dtype)}</span>`;
      const stats = [
        `🎯 +${o.atk}`,
        o.vers ? `✋✋ ${o.vers}` : '',
        o.scat ? `💥 ${o.scat}` : '',
        o.rng ? `🏹 ${o.rng[0]}/${o.rng[1]}` : '',
        o.reload ? `↻ ${o.reload}` : '',
        o.crit < 20 ? `✸ ${o.crit}–20` : '',
        `⚖ ${Math.round(o.weight * 10) / 10}`,
        ...o.extras.map(x => '＋ ' + esc(x)),
      ].filter(Boolean).map(x => `<span class="st">${x}</span>`).join('');
      return `<div class="big-dmg"><span class="dm">${esc(dm)}</span>${types}<span class="catg">${esc(cap(o.cat))}</span></div>
        <div class="stats">${stats}</div>
        <div class="tags">${o.innate.map(t => `<span class="tg inn">${esc(t)}</span>`).join('')}${o.tags.map(t => `<span class="tg">${esc(t)}</span>`).join('')}</div>`;
    }
    const dex = o.dex === Infinity ? '+Dex' : o.dex > 0 ? `+Dex≤${o.dex}` : '—';
    const stats = [
      `${dex}`, o.str ? `💪 ${o.str}` : '', o.stealth ? '🥷 ✕' : '', `⚖ ${Math.round(o.weight * 10) / 10}`,
    ].filter(Boolean).map(x => `<span class="st">${x}</span>`).join('');
    return `<div class="big-dmg"><span class="dm">🛡 ${o.ac}</span><span class="catg">${esc(cap(o.cat))}${o.exo ? ' ✦' : ''}</span></div><div class="stats">${stats}</div>`;
  }

  function priceBlock(o, it) {
    const saved = it.loaded ? S.items.find(x => x.id === it.loaded) : null;
    let diff = '';
    if (saved) {
      const d = Math.round((o.price - saved.price) * 100) / 100;
      diff = `<span class="diff ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '▲ +' : d < 0 ? '▼ ' : '＝ '}${d === 0 ? '0' : Math.abs(d).toLocaleString('en')}</span>`;
    }
    return `<div class="price"><span>🪙 <b>${gp(o.price)}</b></span>${diff}</div>`;
  }

  const DUPN = {};
  D.props.forEach(p => { const k = p.k + p.n; DUPN[k] = (DUPN[k] || 0) + 1; });
  const tier = p => (DUPN[p.k + p.n] > 1 ? '<em class="sb">' + E.LN[p.l] + '</em>' : '');
  function propRow(p, extra) {
    const open = V.open.info[p.id];
    return `<div class="prow ${p.l}">
      <button class="pbtn" data-act="tog" data-id="${esc(p.id)}"><i class="gem ${p.l} on">${GEM[p.l]}</i><span class="pn">${esc(p.n)}</span>${tier(p)}${p.sub ? '<em class="sb">' + esc(p.sub) + '</em>' : ''}${extra || ''}</button>
      <button class="ib sm" data-act="info" data-id="${esc(p.id)}" aria-label="Info">ⓘ</button>
      ${open ? `<div class="pinfo"><p class="cmp">${esc(p.comp)}</p><p>${esc(p.eff)}</p>${p.note ? '<p class="nt">' + esc(p.note) + '</p>' : ''}</div>` : ''}
    </div>`;
  }

  function forge() {
    const it = S.draft;
    const ev = evalItem(it);
    if (!ev) { it.base = it.kind === 'w' ? 'Longsword' : 'Chain Shirt'; return '<p class="empty">…</p>'; }
    const { an, o } = ev;
    const ign = it.kind === 'w' && !!it.ign;
    const loaded = it.loaded && S.items.find(x => x.id === it.loaded);
    const sel = an.ids.map(id => {
      const p = E.BYID[id], w = an.warns[id], chs = E.CHOICES[id];
      return `<div class="sel ${p.l} ${w ? 'warn' : ''}">
        <button class="pbtn" data-act="tog" data-id="${esc(id)}"><i class="gem ${p.l} on">${GEM[p.l]}</i><span class="pn">${esc(p.n)}</span>${tier(p)}${w ? '<span class="wi">⚠</span>' : ''}<span class="x">✕</span></button>
        ${chs ? `<select data-act="ch" data-id="${esc(id)}"><option value="">?</option>${chs.map(c => `<option ${it.ch[id] === c ? 'selected' : ''}>${c}</option>`).join('')}</select>` : ''}
        ${w ? `<div class="wmsg">${w.map(esc).join(' · ')}</div>` : ''}
      </div>`;
    }).join('');
    const innRows = an.inn.map(x => {
      const p = E.BYID[x.id];
      return `<div class="sel ${p.l} inn ${x.removed ? 'off' : ''} ${x.bad ? 'warn' : ''}">
        <button class="pbtn" data-act="rm" data-id="${esc(x.id)}"><i class="gem ${p.l} on">${GEM[p.l]}</i><span class="pn">${esc(p.n)}</span><em class="sb">base</em>${x.bad ? '<span class="wi">⚠</span>' : ''}<span class="x">${x.removed ? '↺' : '✕'}</span></button>
        ${x.bad ? `<div class="wmsg">Needs: ${esc(p.comp.replace(/^Masterwork /, ''))}</div>` : ''}
      </div>`;
    }).join('');
    const g = an.groups;
    const groups = `
      ${g.avail.length ? `<h3 class="gh av">✔ <small>${g.avail.length}</small></h3>${g.avail.map(x => propRow(x.p)).join('')}` : ''}
      ${g.possible.length ? `<h3 class="gh po">⛓ <small>${g.possible.length}</small></h3>${g.possible.map(x => propRow(x.p, `<span class="path">${x.path.map(id => '+' + esc(E.BYID[id].n)).join(' ')}</span>`)).join('')}` : ''}
      ${g.unavail.length ? `<h3 class="gh un" data-act="unav">🔒 <small>${g.unavail.length}</small> <span>${V.open.unavail ? '▾' : '▸'}</span></h3>${V.open.unavail ? g.unavail.map(x => propRow(x.p, `<span class="path why">${esc(x.why)}</span>`)).join('') : ''}` : ''}`;
    const baseData = it.kind === 'w' ? E.WBY[it.base] : E.ABY[it.base];
    return `
    <div class="pickrow">
      <div class="seg"><button class="ib ${it.kind === 'w' ? 'on' : ''}" data-act="kind" data-v="w">⚔</button><button class="ib ${it.kind === 'a' ? 'on' : ''}" data-act="kind" data-v="a">🛡</button></div>
      <button class="base" data-act="pick">${esc(it.base)}${baseData.hb ? ' <sup>✱</sup>' : ''} <span>▾</span></button>
      <button class="ib ${it.mw !== false ? 'on' : ''}" data-act="mw" aria-label="Masterwork" title="Masterwork (+50 gp${it.kind === 'w' ? ', +1 attack' : ''})">★</button>
      ${it.kind === 'w' ? `<button class="ib ${ign ? 'on' : ''}" data-act="ign" aria-label="Ignore exotic" title="Ignore Exotic for this weapon">✧</button>` : ''}
    </div>
    ${an.base.locked ? `<p class="locked">🚫 ${esc(an.base.locked)}</p>` : ''}
    <section class="card out">${fmtOutcome(o, it)}${priceBlock(o, it)}</section>
    ${innRows || sel ? `<section class="selwrap">${innRows}${sel}</section>` : ''}
    <section class="props">${groups}</section>
    <div class="spacer"></div>
    <div class="bar">
      <input id="nm" placeholder="${esc(it.base)}" value="${esc(it.name)}" maxlength="40">
      <button class="ib" data-act="save" aria-label="Save">💾</button>
      ${loaded ? '<button class="ib" data-act="savenew" aria-label="Save as new">＋</button>' : ''}
      <button class="ib" data-act="clear" aria-label="Clear">↺</button>
    </div>`;
  }

  function vault() {
    if (!S.items.length) return '<p class="empty">📜</p>';
    return S.items.map(it => {
      const ev = evalItem(it);
      if (!ev) return '';
      const { an, o } = ev;
      const title = V.rename === it.id
        ? `<input class="rn" id="rn" value="${esc(it.name)}" maxlength="40">`
        : `<span class="nm">${esc(it.name)}</span>`;
      const head = o.kind === 'w' ? `${esc(o.dmg || '—')}${o.mag ? ' +' + o.mag : ''} ${DT[o.dtype] || ''}` : `🛡 ${o.ac}`;
      const warn = Object.keys(an.warns).length;
      return `<section class="card vi" data-id="${it.id}">
        <div class="vh">${title}<button class="ib sm" data-act="ren" data-id="${it.id}" aria-label="Rename">✎</button></div>
        <div class="vs"><span>${it.kind === 'w' ? '⚔' : '🛡'} ${esc(it.base)}</span><b>${head}</b><span>🪙 ${gp(o.price)}</span>${warn ? '<span class="wi">⚠</span>' : ''}</div>
        <div class="tags">${an.ids.map(id => `<span class="tg ${E.BYID[id].l}">${GEM[E.BYID[id].l]} ${esc(E.BYID[id].n)}</span>`).join('') || '<span class="tg">—</span>'}</div>
        <div class="vb"><button class="ib go" data-act="open" data-id="${it.id}" aria-label="Open in forge">➤</button><button class="ib" data-act="dup" data-id="${it.id}" aria-label="Duplicate">⧉</button><button class="ib ${V.del === it.id ? 'danger' : ''}" data-act="del" data-id="${it.id}" aria-label="Delete">${V.del === it.id ? '✔' : '🗑'}</button></div>
      </section>`;
    }).join('');
  }

  function settings() {
    const L = S.limits;
    const row = (k, ic) => `<div class="lrow"><b>${ic}</b>${E.LK.map(l => `<label class="${l}"><i class="gem ${l} on">${GEM[l]}</i><input type="number" min="0" inputmode="numeric" placeholder="∞" data-act="lim" data-k="${k}" data-l="${l}" value="${L[k][l] == null ? '' : L[k][l]}"></label>`).join('')}</div>`;
    return `<div class="sheet full"><div class="sh">
      <div class="shh"><b>⚙</b><button class="ib" data-act="closeset" aria-label="Close">✕</button></div>
      <h3 class="gh">Property limits <button class="chip" data-act="limreset">↺</button></h3>
      <p class="hint">Max properties per tier on one item. Blank = no limit. ↺ restores rules defaults.</p>${row('w', '⚔')}${row('a', '🛡')}
    </div></div>`;
  }

  function picker() {
    const q = V.q.toLowerCase();
    const k = S.draft.kind;
    let list = '';
    if (k === 'w') {
      const cats = [['simple', 'm'], ['simple', 'r'], ['martial', 'm'], ['martial', 'r'], ['exotic', 'm'], ['exotic', 'r']];
      cats.forEach(([c, r]) => {
        const ws = D.weapons.filter(w => w.c === c && w.r === r && (!q || w.n.toLowerCase().includes(q) || w.ru.toLowerCase().includes(q)));
        if (!ws.length) return;
        list += `<h4>${cap(c)} ${r === 'm' ? '⚔' : '🏹'}</h4>` + ws.map(w => `<button class="irow ${w.n === S.draft.base ? 'on' : ''}" data-act="base" data-v="${esc(w.n)}">${esc(w.n)}${w.hb ? ' <sup>✱</sup>' : ''}<em>${w.d || '—'} · ${esc(w.pt)}</em></button>`).join('');
      });
    } else {
      ['light', 'medium', 'heavy'].forEach(c => {
        const as = D.armors.filter(a => a.c === c && (!q || a.n.toLowerCase().includes(q)));
        if (!as.length) return;
        list += `<h4>${cap(c)}</h4>` + as.map(a => `<button class="irow ${a.n === S.draft.base ? 'on' : ''}" data-act="base" data-v="${esc(a.n)}">${esc(a.n)}${a.hb ? ' <sup>✱</sup>' : ''}<em>AC ${a.ac} · ${esc(a.pt)}</em></button>`).join('');
      });
    }
    return `<div class="sheet"><div class="sh">
      <div class="shh"><input id="pq" placeholder="🔍" value="${esc(V.q)}" autocomplete="off"><button class="ib" data-act="closepick" aria-label="Close">✕</button></div>
      <div class="ilist" id="plist">${list}</div></div></div>`;
  }

  function render() {
    const keepScroll = window.scrollY;
    const tab = S.ui.tab;
    $('#app').innerHTML = header() + `<main>${tab === 'forge' ? forge() : vault()}</main>
      <nav><button class="${tab === 'forge' ? 'on' : ''}" data-act="tab" data-v="forge">🔨</button><button class="${tab === 'vault' ? 'on' : ''}" data-act="tab" data-v="vault">📜${S.items.length ? '<sup>' + S.items.length + '</sup>' : ''}</button></nav>`
      + (V.sheet === 'pick' ? picker() : V.sheet === 'set' ? settings() : '');
    window.scrollTo(0, keepScroll);
    if (V.rename) { const r = $('#rn'); if (r) { r.focus(); r.select(); } }
  }

  /* ---------- actions ---------- */
  const newId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  function snapshot(it) {
    const ev = evalItem(it);
    return ev ? ev.o.price : 0;
  }
  function saveDraft(asNew) {
    const d = S.draft;
    const name = (d.name || '').trim() || d.base;
    const rec = { kind: d.kind, base: d.base, props: [...d.props], rm: [...(d.rm || [])], ch: { ...d.ch }, dt: d.dt, ign: !!d.ign, mw: d.mw !== false, name };
    rec.price = snapshot(rec);
    const ex = !asNew && d.loaded && S.items.find(x => x.id === d.loaded);
    if (ex) Object.assign(ex, rec);
    else { rec.id = newId(); S.items.unshift(rec); d.loaded = rec.id; }
    d.name = name;
    save(); render();
    toast('💾');
  }
  let tt;
  function toast(t) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.textContent = t; el.className = 'show';
    clearTimeout(tt); tt = setTimeout(() => (el.className = ''), 900);
  }
  function setBase(name) {
    const d = S.draft;
    d.base = name; d.dt = null; d.ign = false; d.rm = [];
    V.sheet = null; V.q = '';
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
    const a = b.dataset.act, d = S.draft, id = b.dataset.id, v = b.dataset.v;
    let doSave = true;
    switch (a) {
      case 'tracker': S.ui.tracker = !S.ui.tracker; break;
      case 'lvl': S.level = Math.max(1, Math.min(20, S.level + +b.dataset.d)); break;
      case 'sub': S.sub = v; break;
      case 'settings': V.sheet = 'set'; V.setq = ''; doSave = false; break;
      case 'closeset': V.sheet = null; doSave = false; break;
      case 'tab': S.ui.tab = v; V.del = null; V.rename = null; window.scrollTo(0, 0); break;
      case 'kind':
        if (d.kind !== v) { d.kind = v; d.base = v === 'w' ? 'Longsword' : 'Chain Shirt'; d.props = []; d.rm = []; d.ch = {}; d.dt = null; d.ign = false; d.mw = true; d.loaded = null; d.name = ''; }
        break;
      case 'pick': V.sheet = 'pick'; V.q = ''; doSave = false; break;
      case 'closepick': V.sheet = null; doSave = false; break;
      case 'base': setBase(v); d.props = d.props.filter(p => p[0] === d.kind); break;
      case 'ign': d.ign = !d.ign; break;
      case 'mw': d.mw = d.mw === false; break;
      case 'tog': {
        const i = d.props.indexOf(id);
        if (i >= 0) d.props.splice(i, 1); else d.props.push(id);
        break;
      }
      case 'rm': {
        d.rm = d.rm || [];
        const i = d.rm.indexOf(id);
        if (i >= 0) d.rm.splice(i, 1); else d.rm.push(id);
        break;
      }
      case 'info': V.open.info[id] = !V.open.info[id]; doSave = false; break;
      case 'unav': V.open.unavail = !V.open.unavail; doSave = false; break;
      case 'dt': d.dt = d.dt === v ? null : v; break;
      case 'save': saveDraft(false); return;
      case 'savenew': saveDraft(true); return;
      case 'clear': d.props = []; d.rm = []; d.ch = {}; d.dt = null; d.ign = false; d.mw = true; d.loaded = null; d.name = ''; break;
      case 'ren':
        if (V.rename === id) { commitRename(); return; }
        V.rename = id; doSave = false; break;
      case 'open': {
        const it = S.items.find(x => x.id === id);
        if (it) { S.draft = { kind: it.kind, base: it.base, props: [...it.props], rm: [...(it.rm || [])], ch: { ...it.ch }, dt: it.dt || null, ign: !!it.ign, mw: it.mw !== false, loaded: it.id, name: it.name }; S.ui.tab = 'forge'; window.scrollTo(0, 0); }
        break;
      }
      case 'dup': {
        const it = S.items.find(x => x.id === id);
        if (it) { const c = JSON.parse(JSON.stringify(it)); c.id = newId(); c.name = it.name + ' ⧉'; S.items.splice(S.items.indexOf(it) + 1, 0, c); }
        break;
      }
      case 'del':
        if (V.del === id) {
          S.items = S.items.filter(x => x.id !== id);
          if (S.draft.loaded === id) S.draft.loaded = null;
          V.del = null;
        } else { V.del = id; doSave = false; }
        break;
      case 'limreset': S.limits = E.DEF_LIMITS(); break;
      default: return;
    }
    if (a !== 'del' || V.del === null) { /* keep confirm state otherwise */ }
    if (doSave) save();
    render();
    if (a === 'ign' || a === 'ignw') { /* nothing */ }
  });

  function commitRename() {
    const r = $('#rn');
    const it = S.items.find(x => x.id === V.rename);
    if (r && it) {
      it.name = r.value.trim() || it.name;
      if (S.draft.loaded === it.id) S.draft.name = it.name;
    }
    V.rename = null; save(); render();
  }

  document.addEventListener('change', e => {
    const t = e.target, a = t.dataset && t.dataset.act;
    if (a === 'ch') { if (t.value) S.draft.ch[t.dataset.id] = t.value; else delete S.draft.ch[t.dataset.id]; save(); render(); }
    else if (a === 'lim') { const v = t.value.trim(); S.limits[t.dataset.k][t.dataset.l] = v === '' ? null : Math.max(0, parseInt(v, 10) || 0); save(); }
    else if (t.id === 'rn') commitRename();
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'nm') { S.draft.name = t.value; save(); }
    else if (t.id === 'pq') { V.q = t.value; render(); const p = $('#pq'); p.focus(); p.setSelectionRange(p.value.length, p.value.length); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'rn') commitRename();
    if (e.key === 'Escape' && V.sheet) { V.sheet = null; render(); }
  });

  render();
})();
