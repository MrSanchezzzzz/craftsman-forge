/* Craftsman rules engine: pure functions, no DOM. */
(function () {
  const D = window.DATA;
  const LV = { a: 2, j: 5, m: 11, l: 17 };
  const FEE = { a: 0, j: 100, m: 250, l: 400 };
  const LN = { a: 'Apprentice', j: 'Journeyman', m: 'Master', l: 'Legendary' };
  const LK = ['a', 'j', 'm', 'l'];
  const DEF_LIMITS = () => ({
    w: { a: null, j: 1, m: 1, l: 1 },
    a: { a: 3, j: 1, m: 1, l: 1 },
  });
  const BPS = ['slashing', 'piercing', 'bludgeoning'];
  const S1 = ['1d4', '1d6', '1d8', '1d10', '1d12'];
  const S2 = ['2d4', '2d4+1', '2d6', '2d6+1', '2d8', '2d8+1', '2d10', '2d10+1', '2d12'];
  const DIE = [4, 6, 8, 10, 12];

  function parseD(s) {
    if (!s) return null;
    const m = /^(\d)d(\d+)(?:\s*\+\s*(\d+))?$/.exec(s.replace(/\s/g, ''));
    if (!m) return null;
    const n = +m[1], di = DIE.indexOf(+m[2]), k = +(m[3] || 0);
    if (di < 0 || n > 2) return null;
    return n === 1 ? { n: 1, i: di + k } : { n: 2, i: 2 * di + k };
  }
  function dStr(d) {
    if (!d) return null;
    let s;
    if (d.n === 1) s = d.i <= 4 ? S1[d.i] : '1d12+' + (d.i - 4);
    else s = d.i <= 8 ? S2[d.i] : '2d12+' + (d.i - 8);
    return s.replace('+', ' +');
  }
  const step = (s, k) => { if (s.dmg) s.dmg.i = Math.max(0, s.dmg.i + k); };
  function rg(s, dn) {
    if (!s.rng) return;
    const [n, l] = s.rng, r = l / n, nn = Math.max(5, n + dn);
    s.rng = [nn, Math.round(nn * r)];
  }
  const setD = (s, str) => { s.dmg = parseD(str); };

  /* ---------- weapon exceptions (sidebar) ---------- */
  const EXC = {};
  const exc = (names, fn) => names.forEach(n => (EXC[n] = fn));
  exc(['assault rifle'], s => { setD(s, '2d6+1'); s.reload = 10; });
  exc(['handaxe'], s => setD(s, '1d4'));
  exc(['hunting rifle'], s => setD(s, '2d6+1'));
  exc(['bayonet', 'whip'], s => setD(s, '1d6'));
  exc(['blowgun', 'bolas', 'bomb', 'net'], s => { s.locked = 'Cannot be modified'; });
  exc(['boomerang', 'doomerang', 'throwing dagger'], s => { rg(s, 40); s.innate.push('Aerodynamic'); });
  exc(['catchpole', 'trident'], s => setD(s, '1d8'));
  exc(['gatling gun'], s => { setD(s, '2d8+1'); s.reload = 10; });
  exc(['handgun', 'revolver'], s => { s.rng = [50, 200]; });
  exc(['javelin'], s => { s.rng = [20, 60]; });
  exc(['lance'], s => { s.tags.add('Two-handed'); setD(s, '1d8'); });
  exc(['light cannon'], s => setD(s, '2d12+1'));
  exc(['longbow'], s => { s.rng = [100, 400]; });
  exc(['magnum', 'explosive magnum'], s => { s.tags.add('Two-handed'); s.rng = [100, 400]; });
  exc(['musket', 'volley gun'], s => setD(s, '2d8+1'));
  exc(['parlor gun'], s => setD(s, '2d4+1'));
  exc(['rocket launcher'], s => { setD(s, '2d12+1'); s.tags.add('Mounted'); });

  /* ---------- rules ---------- */
  const R = {};
  const rule = (id, req, ap) => { R[id] = { req, ap: ap || (() => {}) }; };
  const T = (s, t) => s.tags.has(t);
  const ex = s => s.cat === 'exotic';
  const mx = s => s.cat !== 'simple';
  const mel = s => !s.ranged;
  const tag = t => s => { s.tags.add(t); };
  const both = (...f) => s => { f.forEach(g => g(s)); };

  // weapons: apprentice
  rule('w:a:Aerodynamic', s => T(s, 'Thrown'), s => rg(s, 40));
  rule('w:a:Automatic', s => s.ranged && T(s, 'Reload'), s => { s.tags.add('Automatic'); step(s, -1); rg(s, -20); });
  rule('w:a:Balanced', s => ex(s) && T(s, 'Heavy'), tag('Balanced'));
  rule('w:a:Concealable', s => T(s, 'Light'), tag('Concealed'));
  rule('w:a:Elegant', s => ex(s) && ((mel(s) && T(s, 'Light')) || (s.ranged && T(s, 'Light') && T(s, 'Thrown'))), s => { s.tags.add('Elegant'); step(s, 1); });
  rule('w:a:Exotic', s => s.cat === 'martial', s => { s.cat = 'exotic'; step(s, 1); });
  rule('w:a:Extended Magazine', s => mx(s) && T(s, 'Reload'), s => { if (s.reload) s.reload *= 2; s.xmag = true; });
  rule('w:a:Finesse', s => (mel(s) && !T(s, 'Two-handed')) || (s.ranged && T(s, 'Thrown')), tag('Finesse'));
  rule('w:a:Firearm', s => s.ranged && (T(s, 'Loading') || T(s, 'Reload')) && !T(s, 'Tension'), s => {
    s.tags.add('Firearm');
    if (s.dmg) { if (s.dmg.n === 1) s.dmg = { n: 2, i: s.dmg.i + 4 - 2 }; else s.dmg.i += 4; }
  });
  rule('w:a:Fist', s => mel(s) && T(s, 'Light'), tag('Fist'));
  rule('w:a:Foregrip', s => s.ranged && T(s, 'Ammunition') && !T(s, 'Two-handed'), tag('Foregrip'));
  rule('w:a:Heavy', s => mx(s) && T(s, 'Two-handed') && !T(s, 'Double'), s => { s.tags.add('Heavy'); if (mel(s)) step(s, 1); else rg(s, 20); });
  rule('w:a:Light', s => !T(s, 'Two-handed') && !T(s, 'Versatile'), s => { s.tags.add('Light'); step(s, -1); });
  rule('w:a:Loading', s => s.ranged && T(s, 'Ammunition') && !T(s, 'Reload'), s => { s.tags.add('Loading'); step(s, 1); });
  rule('w:a:Martial', s => s.cat === 'simple', s => { s.cat = 'martial'; step(s, 1); });
  rule('w:a:Parrying', s => ex(s) && mel(s) && (T(s, 'Finesse') || T(s, 'Light')), s => { s.tags.add('Parrying'); step(s, -1); });
  rule('w:a:Reach', s => mx(s) && mel(s) && (T(s, 'Finesse') || T(s, 'Two-handed')), s => { s.tags.add('Reach'); step(s, -1); });
  rule('w:a:Reload', s => s.ranged && T(s, 'Ammunition') && !T(s, 'Loading'), s => { s.tags.add('Reload'); s.reload = 5; });
  rule('w:a:Returning', s => mx(s) && T(s, 'Light') && T(s, 'Thrown'), tag('Returning'));
  rule('w:a:Scatter', s => s.ranged && T(s, 'Ammunition') && T(s, 'Two-handed') && !T(s, 'Sighted'), s => {
    s.tags.add('Scatter'); step(s, -1);
    if (s.rng) { const n = Math.max(5, s.rng[0] - 70); s.rng = [n, n * 3]; }
    s.scatter = true;
  });
  rule('w:a:Sighted', s => mx(s) && s.ranged && T(s, 'Ammunition') && !T(s, 'Scatter'), s => { s.tags.add('Sighted'); rg(s, 50); });
  rule('w:a:Superheavy', s => ex(s) && mel(s) && T(s, 'Heavy'), s => { s.tags.add('Superheavy'); step(s, 1); });
  rule('w:a:Switch', s => ex(s), s => { s.tags.add('Switch'); step(s, -1); });
  rule('w:a:Thrown', s => mel(s) && !T(s, 'Two-handed'), s => { s.tags.add('Thrown'); if (!s.rng) s.rng = [20, 60]; });
  rule('w:a:Trip', s => mx(s) && mel(s), tag('Trip'));
  rule('w:a:Two-Handed', s => !['Finesse', 'Foregrip', 'Light', 'Thrown', 'Versatile'].some(t => T(s, t)), s => { s.tags.add('Two-handed'); step(s, 1); if (s.ranged) rg(s, 50); });
  rule('w:a:Versatile', s => mel(s) && !T(s, 'Light') && !T(s, 'Two-handed'), tag('Versatile'));
  rule('w:a:Enchanted', () => true, tag('Enchanted'));
  // journeyman
  rule('w:j:Counterweighted', s => ex(s) && T(s, 'Two-handed'), tag('Counterweighted'));
  rule('w:j:Double', s => ex(s) && mel(s) && !T(s, 'Heavy'), s => { s.tags.add('Double'); step(s, -1); });
  rule('w:j:Explosive', s => mx(s) && s.ranged, s => { s.tags.add('Explosive'); step(s, -1); if (BPS.includes(s.dtype)) { s.dtype = 'fire'; s.dtLock = true; } });
  rule('w:j:Heat', s => mx(s) && s.ranged && T(s, 'Firearm'), s => { s.tags.add('Heat'); step(s, 1); });
  const magical = s => { s.mag++; };
  rule('w:j:Magical', ex, magical);
  rule('w:m:Magical', ex, magical);
  rule('w:l:Magical', ex, magical);
  rule('w:j:Massive', s => ex(s) && mel(s) && T(s, 'Superheavy'), s => { s.tags.add('Massive'); step(s, 2); });
  rule('w:j:Mounted', s => mx(s) && s.ranged && T(s, 'Heavy'), s => { s.tags.add('Mounted'); step(s, 2); });
  rule('w:j:Precision', s => ex(s) && mel(s) && T(s, 'Elegant'), s => { s.tags.add('Precision'); s.extras.push('+1d6 w/ advantage'); });
  rule('w:j:Rocket', ex, s => { s.tags.add('Rocket'); step(s, -1); s.extras.push('+1d4'); });
  rule('w:j:Sniper', s => ex(s) && s.ranged && T(s, 'Ammunition') && !T(s, 'Scatter'), s => { if (s.rng) s.rng = [s.rng[0], s.rng[0] * 8]; });
  rule('w:j:Tension', s => ex(s) && s.ranged && !T(s, 'Firearm'), tag('Tension'));
  rule('w:j:Twinshot', s => ex(s) && s.ranged, tag('Twinshot'));
  // master
  rule('w:m:Adamantine', s => ex(s) && mel(s) && (T(s, 'Heavy') || T(s, 'Versatile')), s => step(s, 2));
  rule('w:m:Blessed', ex, s => s.extras.push('+1d4 radiant'));
  rule('w:m:Earthshatter', s => ex(s) && T(s, 'Massive'), s => step(s, 2));
  rule('w:m:Elemental', ex, (s, ch) => s.extras.push('+1d6 ' + (ch || 'elemental')));
  rule('w:m:Keen', s => ex(s) && mel(s) && (T(s, 'Finesse') || T(s, 'Versatile')), s => { s.crit = Math.min(s.crit, 19); });
  rule('w:m:Mithral', s => ex(s) && mel(s) && T(s, 'Finesse'), s => { step(s, 2); s.weight = s.weight / 2; });
  rule('w:m:Serrated', s => ex(s) && s.dtype === 'slashing', s => s.extras.push('+1d8 on 2nd hit'));
  rule('w:m:Slaying', ex, (s, ch) => s.extras.push('+1d12 ' + (ch || 'chosen type')));
  rule('w:m:Vampiric', ex, s => s.extras.push('+1d4 necrotic, heal'));
  rule('w:m:Venom', ex, s => s.extras.push('+1d8 poison'));
  // legendary
  rule('w:l:Crushing', s => ex(s) && s.dtype === 'bludgeoning');
  rule('w:l:Deadly', s => ex(s) && s.ranged && T(s, 'Firearm'));
  rule('w:l:Penetrating', s => ex(s) && (T(s, 'Ammunition') || T(s, 'Thrown')) && s.dtype === 'piercing');
  rule('w:l:Seeking', s => ex(s) && s.ranged);
  rule('w:l:Swift', s => ex(s) && mel(s) && T(s, 'Elegant'));
  rule('w:l:Threatening', s => ex(s) && mel(s));
  rule('w:l:Vorpal', s => ex(s) && s.dtype === 'slashing', s => s.extras.push('crit +4d8'));
  rule('w:l:Net', s => ex(s) && s.ranged && !T(s, 'Firearm'));
  rule('w:l:Electroshock', ex);
  rule('w:l:Pneumatic', s => ex(s) && mel(s));
  rule('w:l:Burst Fire', s => ex(s) && T(s, 'Firearm') && T(s, 'Automatic'));
  rule('w:l:Devastating', ex, s => { s.crit = Math.min(s.crit, 18); });

  // armor
  const aEx = s => s.exo;
  const aC = (...c) => s => c.includes(s.cat);
  rule('a:a:Cleated', aC('medium', 'heavy'));
  rule('a:a:Climbing', s => aEx(s) && s.cat === 'light');
  rule('a:a:Comfortable', () => true);
  rule('a:a:Environmental', () => true);
  rule('a:a:Exotic', s => !s.exo, s => { s.exo = true; s.ac += 1; });
  rule('a:a:Integrated', aEx);
  rule('a:a:Quick-Change', () => true);
  rule('a:a:Retractable', s => aEx(s) && aC('medium', 'heavy')(s));
  rule('a:a:Scaled', s => aEx(s) && s.cat === 'light', s => { s.ac += 3; s.dex = Math.min(s.dex, 2); });
  rule('a:a:Spiked', aC('heavy'));
  rule('a:j:Adamantine', s => aEx(s) && s.cat === 'heavy');
  rule('a:j:Arcane', aEx);
  rule('a:j:Arrow-Catching', s => aEx(s) && aC('medium', 'heavy')(s));
  rule('a:j:Diving', aEx);
  rule('a:j:Juggernaut', s => aEx(s) && s.cat === 'heavy', s => { s.str = Math.max(s.str || 0, 16); });
  rule('a:j:Maneuvering', s => aEx(s) && aC('light', 'medium')(s));
  rule('a:j:Mithral', aC('medium', 'heavy'), s => { s.weight /= 2; s.str = null; s.stealth = false; if (s.cat === 'medium') s.dex = 3; });
  rule('a:j:Resistance', () => true);
  rule('a:m:Animated', s => aEx(s) && s.cat === 'heavy');
  rule('a:m:Cloaking', s => aEx(s) && s.cat === 'light');
  rule('a:m:Clockwork', s => aEx(s) && s.cat === 'heavy');
  rule('a:m:Glamoured', aEx, s => { s.stealth = false; });
  rule('a:m:Trollskin', s => aEx(s) && s.cat === 'medium');
  rule('a:m:Winged', s => aEx(s) && s.cat === 'light');
  rule('a:l:Colossal', s => aEx(s) && s.cat === 'heavy');
  rule('a:l:Etherealness', aEx);
  rule('a:l:Fleet', s => aEx(s) && s.cat === 'light');
  rule('a:l:Immortal', s => aEx(s) && aC('medium', 'heavy')(s));
  rule('a:l:Mirrored', s => aEx(s) && s.cat === 'light');
  rule('a:l:Spellguard', aEx);
  rule('a:l:Warding', s => aEx(s) && s.cat === 'medium');
  rule('a:l:Forge Plate', s => aEx(s) && s.cat === 'heavy');
  rule('a:l:Invincible', aEx);
  rule('a:l:Resonant', aEx);

  // a property that grants a tag the weapon already has can't be applied again
  const DUP = { 'Two-Handed': 'Two-handed', 'Concealable': 'Concealed' };
  // base-weapon traits that are also properties; they show as selected and can be removed
  const INN = {}; // property id -> tag
  const INN_NAMES = ['Balanced','Concealable','Elegant','Finesse','Fist','Foregrip','Heavy','Light','Loading','Parrying','Reach','Reload','Returning','Superheavy','Switch','Thrown','Trip','Two-Handed','Versatile'];
  ['Automatic','Balanced','Concealable','Elegant','Finesse','Firearm','Fist','Foregrip','Heavy','Light','Loading','Parrying','Reach','Reload','Returning','Scatter','Sighted','Superheavy','Switch','Thrown','Trip','Two-Handed','Versatile','Enchanted','Counterweighted','Double','Explosive','Heat','Massive','Mounted','Precision','Rocket','Tension','Twinshot'].forEach(n => {
    const id = Object.keys(R).find(k => k.startsWith('w:') && k.endsWith(':' + n));
    if (!id) return;
    const t = DUP[n] || n, old = R[id].req;
    R[id].req = s => !s.tags.has(t) && old(s);
    if (INN_NAMES.includes(n)) INN[id] = t;
  });
  // what taking a trait away does to the weapon (reverse of its property effect)
  const UNDO = {
    'w:a:Two-Handed': s => { step(s, -1); if (s.ranged) rg(s, -50); },
    'w:a:Heavy': s => { if (!s.ranged) step(s, -1); else rg(s, -20); },
    'w:a:Light': s => step(s, 1),
    'w:a:Reach': s => step(s, 1),
    'w:a:Loading': s => step(s, -1),
    'w:a:Reload': s => { s.reload = null; },
    'w:a:Thrown': s => { if (!s.ranged) s.rng = null; },
    'w:a:Elegant': s => step(s, -1),
    'w:a:Parrying': s => step(s, 1),
    'w:a:Switch': s => step(s, 1),
    'w:a:Superheavy': s => step(s, -1),
    'w:a:Martial': s => { s.cat = 'simple'; step(s, -1); },
  };

  const PROPS = D.props.filter(p => R[p.id]);
  const BYID = {};
  D.props.forEach(p => (BYID[p.id] = p));
  const missing = D.props.filter(p => !R[p.id]).map(p => p.id);
  if (missing.length) console.warn('props without rules', missing);

  const CHOICES = {
    'w:m:Elemental': ['acid', 'cold', 'fire', 'lightning', 'thunder'],
    'w:m:Slaying': ['aberration', 'beast', 'celestial', 'construct', 'dragon', 'elemental', 'fey', 'fiend', 'giant', 'monstrosity', 'ooze', 'plant', 'undead'],
    'a:j:Resistance': ['acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'radiant', 'slashing', 'thunder'],
  };

  /* ---------- state ---------- */
  const WBY = {}, ABY = {};
  D.weapons.forEach(w => (WBY[w.n] = w));
  D.armors.forEach(a => (ABY[a.n] = a));

  function initState(kind, name, opts) {
    opts = opts || {};
    if (kind === 'w') {
      const w = WBY[name];
      if (!w) return null;
      const ign = !!opts.ign;
      const dt = opts.dt && BPS.includes(w.t) && BPS.includes(opts.dt) ? opts.dt : w.t;
      const s = {
        kind: 'w', base: w, tags: new Set(w.p), cat: ign ? 'exotic' : w.c, ign, ranged: w.r === 'r',
        dmg: parseD(w.d), dtype: dt, rng: w.rg ? [...w.rg] : null, reload: null, weight: w.w,
        mag: 0, crit: 20, extras: [], innate: [], locked: false, scatter: false, dtLock: false, xmag: false,
      };
      const e = EXC[w.n.toLowerCase()];
      if (e) { s.tags.delete('Special'); e(s); }
      s.inn = Object.keys(INN).filter(id => s.tags.has(INN[id]));
      if (!ign && w.c === 'martial') s.inn.push('w:a:Martial'); // martial base weapons carry the Martial trait
      (opts.rm || []).forEach(id => {
        if (!s.inn.includes(id)) return;
        if (UNDO[id]) UNDO[id](s);
        s.tags.delete(INN[id]);
      });
      return s;
    }
    const a = ABY[name];
    if (!a) return null;
    return {
      kind: 'a', base: a, tags: new Set(), cat: a.c, exo: !!opts.ign, ac: a.ac,
      dex: a.dex === 'full' ? Infinity : a.dex, str: a.str, stealth: a.st, weight: a.w, extras: [],
    };
  }
  function cloneState(s) {
    const c = { ...s, tags: new Set(s.tags), extras: [...s.extras], innate: s.innate ? [...s.innate] : s.innate };
    if (s.dmg) c.dmg = { ...s.dmg };
    if (s.rng) c.rng = [...s.rng];
    return c;
  }
  function apply(s, id, ch) { R[id].ap(s, ch); return s; }
  function applyAll(s0, ids, chs) {
    const s = cloneState(s0);
    ids.forEach(id => apply(s, id, chs && chs[id]));
    return s;
  }

  function counts(ids) {
    const c = { a: 0, j: 0, m: 0, l: 0 };
    ids.forEach(id => { c[BYID[id].l]++; });
    return c;
  }
  const limitOf = (lim, kind, l) => (lim[kind][l] == null ? Infinity : lim[kind][l]);

  /* ctx: {level, sub, limits} */
  function analyze(item, ctx) {
    const ign = !!item.ign;
    const mw = item.mw !== false;
    const base = initState(item.kind, item.base, { ign, dt: item.dt, rm: item.rm });
    if (!base) return null;
    const ids = item.props.filter(id => BYID[id]);
    const final = applyAll(base, ids, item.ch);
    const out = { base, final, ids, warns: {}, groups: null, ign, inn: [] };
    if (item.kind === 'w' && !base.locked) {
      const orig = initState('w', item.base, { ign, dt: item.dt });
      const chk = (st, id) => { if (id === 'w:a:Martial') return true; const c = cloneState(st); c.tags.delete(INN[id]); return R[id].req(c); };
      orig.inn.forEach(id => {
        const removed = id === 'w:a:Martial' ? base.cat === 'simple' : !base.tags.has(INN[id]);
        const bad = !removed && chk(orig, id) && !chk(base, id);
        out.inn.push({ id, removed, bad });
      });
    }
    const cnt = counts(ids);
    // warnings for selected
    ids.forEach(id => {
      const p = BYID[id], w = [];
      const others = applyAll(base, ids.filter(x => x !== id), item.ch);
      if (base.locked) w.push(base.locked);
      if (!mw) w.push('Not masterwork');
      if (!R[id].req(others)) w.push('Needs: ' + p.comp.replace(/^Masterwork /, ''));
      if (ctx.level < LV[p.l]) w.push('Needs level ' + LV[p.l]);
      if (p.sub && p.sub !== ctx.sub) w.push('Subclass: ' + p.sub);
      if (cnt[p.l] > limitOf(ctx.limits, item.kind, p.l)) w.push('Over limit (' + limitOf(ctx.limits, item.kind, p.l) + ')');
      if (ign && (id === 'w:a:Exotic' || id === 'w:a:Martial' || id === 'a:a:Exotic')) w.push('Not needed (exotic ignored)');
      if (w.length) out.warns[id] = w;
    });
    // classification
    const innIds = new Set(out.inn.map(x => x.id));
    const elig = PROPS.filter(p => p.k === item.kind && (!p.sub || p.sub === ctx.sub) && !innIds.has(p.id));
    const sel = new Set(ids);
    const open = elig.filter(p => !sel.has(p.id));
    const levelOk = p => ctx.level >= LV[p.l];
    const slotOk = (p, c) => c[p.l] < limitOf(ctx.limits, item.kind, p.l);
    const skip = p => base.locked || !mw || (ign && (p.id === 'w:a:Exotic' || p.id === 'w:a:Martial' || p.id === 'a:a:Exotic'));
    const avail = [], possible = [], unavail = [];
    const paths = {};
    const seen = new Set();
    const cands = open.filter(p => levelOk(p) && !skip(p));
    function rec(state, c, path, depth) {
      for (const p of cands) {
        if (path.includes(p.id) || !slotOk(p, c) || !R[p.id].req(state)) continue;
        if (path.length && (!paths[p.id] || paths[p.id].length > path.length)) paths[p.id] = path.slice();
      }
      if (depth === 3) return;
      for (const q of cands) {
        if (path.includes(q.id) || !slotOk(q, c) || !R[q.id].req(state)) continue;
        const key = [...path, q.id].sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const ns = cloneState(state);
        apply(ns, q.id, item.ch && item.ch[q.id]);
        const nc = { ...c }; nc[q.l]++;
        rec(ns, nc, [...path, q.id], depth + 1);
      }
    }
    rec(final, cnt, [], 0);
    open.forEach(p => {
      let why = null;
      if (base.locked) why = base.locked;
      else if (!mw) why = 'Not masterwork';
      else if (skip(p)) why = 'Not needed';
      else if (!levelOk(p)) why = 'Needs level ' + LV[p.l];
      else if (!slotOk(p, cnt)) why = 'Limit reached';
      if (why) { unavail.push({ p, why }); return; }
      if (R[p.id].req(final)) avail.push({ p });
      else if (paths[p.id]) possible.push({ p, path: paths[p.id] });
      else unavail.push({ p, why: 'Needs: ' + p.comp.replace(/^Masterwork /, '') });
    });
    out.groups = { avail, possible, unavail };
    return out;
  }

  function outcome(item, an, ctx) {
    const s = an.final, base = an.base, o = { kind: item.kind };
    let cost = base.base.cost + (item.mw !== false ? 50 : 0);
    an.ids.forEach(id => { cost += FEE[BYID[id].l]; });
    o.price = Math.round(cost * 100) / 100;
    if (item.kind === 'w') {
      o.cat = s.cat;
      o.dmg = dStr(s.dmg);
      o.dtype = s.dtype;
      o.mag = s.mag;
      o.atk = s.mag > 0 ? s.mag : (item.mw !== false ? 1 : 0);
      o.vers = s.tags.has('Versatile') && s.dmg ? dStr({ ...s.dmg, i: s.dmg.i + 1 }) : null;
      o.scat = s.scatter && s.dmg ? dStr({ ...s.dmg, i: s.dmg.i + 2 }) : null;
      o.rng = s.rng;
      o.reload = s.reload;
      o.weight = s.weight;
      o.crit = s.crit;
      o.extras = s.extras;
      o.tags = [...s.tags].filter(t => t !== 'Special' || !(EXC[base.base.n.toLowerCase()]));
      o.innate = s.innate;
      o.canType = BPS.includes(base.base.t) && !s.dtLock;
    } else {
      o.cat = s.cat; o.exo = s.exo; o.ac = s.ac; o.dex = s.dex; o.str = s.str; o.stealth = s.stealth; o.weight = s.weight;
    }
    return o;
  }

  window.ENG = { LV, FEE, LN, LK, DEF_LIMITS, BPS, CHOICES, BYID, WBY, ABY, analyze, outcome, initState };
})();
