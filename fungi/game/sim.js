// Game logic for "Грибница": a growing hyphal network, food on the forest floor, a tree partner and springtails.
// No rendering here, so it can run headless for balance tests.

export function rng(seed = 1) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  return r;
}

export const TRAITS = {
  fast: { name: 'Быстрые кончики', desc: 'Нити растут на четверть быстрее.' },
  thrift: { name: 'Экономные нити', desc: 'Сеть тратит на своё содержание на треть меньше сахара.' },
  cellulase: { name: 'Сильная целлюлаза', desc: 'Листья перевариваются на 40% быстрее.' },
  protease: { name: 'Нюх на белок', desc: 'Азот из мёртвых жуков всасывается на 40% быстрее.' },
  bitter: { name: 'Горький вкус', desc: 'Коллемболы кусают вдвое реже, а отпугнуть их ничего не стоит.' },
  stalk: { name: 'Высокая ножка', desc: 'Шляпка выше, споры летят дальше: спор в полтора раза больше.' },
  tips: { name: 'Больше кончиков', desc: 'Одновременно растут на 3 кончика больше.' },
  partner: { name: 'Хороший партнёр', desc: 'Дерево даёт за азот на 30% больше сахара.' },
  smell: { name: 'Чуткие кончики', desc: 'Кончики чуют еду вдвое дальше.' },
};

export function mods(traits) {
  const c = (id) => traits.filter((t) => t === id).length;
  return {
    speed: 1.25 ** c('fast'),
    upkeep: 0.7 ** c('thrift'),
    digest: 1.4 ** c('cellulase'),
    protein: 1.4 ** c('protease'),
    bite: 0.5 ** c('bitter'),
    scareCost: c('bitter') ? 0 : 3,
    spores: 1.5 ** c('stalk'),
    stalk: 1 + 0.35 * c('stalk'),
    maxTips: 6 + 3 * c('tips'),
    partner: 1.3 ** c('partner'),
    smell: Math.min(4, 2 ** c('smell')),
  };
}

export const NEED = { net: 500, sugar: 180, n: 35 };
export const SEASON = 360;
const STEP = 1.1;           // length of one hyphal segment
const GROW_COST = 0.16;     // sugar per unit of length
const UPKEEP = 0.003;       // sugar per segment per second
const CELL = 4;

const key = (ix, iz) => (ix + 500) * 1000 + (iz + 500);

export function makeWorld({ seed = 1, W = 120, H = 80, traits = [], gen = 1 } = {}) {
  const r = rng(seed);
  const m = mods(traits);
  const g = gen - 1;
  const w = {
    r, m, W, H, traits, seed, gen,
    need: { net: Math.round(NEED.net * (1 + 0.12 * g)), sugar: Math.round(NEED.sugar * (1 + 0.15 * g)), n: Math.round(NEED.n * (1 + 0.15 * g)) },
    time: 0, season: SEASON, sugar: 30, n: 0,
    nodes: [], grid: new Map(), alive: 0,
    tips: [], patches: [], tails: [], tree: null,
    state: 'play', lostWhy: '', events: [], seen: new Set(),
    starveT: 0, resting: false, tradeRate: 1, lowTradeT: 0, sanctioned: false,
    nextTail: 35, nextDrop: 20, drops: 0, pruneT: 0, pruned: 0, fruit: null, spores: 0,
    absorbing: [], treeFlow: 0,
  };

  // the spore germinates on the left, the tree stands on the right
  const sx = -W * 0.3 + r.range(-4, 4), sz = r.range(-H * 0.15, H * 0.15);
  addNode(w, sx, sz, -1);
  for (let i = 0; i < 3; i++) w.tips.push(newTip(0, (i / 3) * Math.PI * 2 + r() * 0.8));
  w.nodes[0].tip = true;

  const tx = W * 0.22 + r.range(-5, 5), tz = r.range(-H * 0.2, H * 0.2);
  w.tree = { x: tx, z: tz, rootR: 8, contacts: [], connected: false };

  const free = (x, z, rad) => {
    if (Math.abs(x) > W / 2 - rad - 2 || Math.abs(z) > H / 2 - rad - 2) return false;
    if (Math.hypot(x - tx, z - tz) < 4 + rad) return false;
    if (Math.hypot(x - sx, z - sz) < 5 + rad) return false;
    return w.patches.every((p) => p.amt < 1 || Math.hypot(p.x - x, p.z - z) > p.r + rad + 2);
  };
  const place = w.place = (kind, near) => {
    for (let k = 0; k < 200; k++) {
      const rad = kind === 'leaf' ? r.range(2.6, 4.6) : r.range(1.1, 1.6);
      let x, z;
      if (near) { const a = r() * Math.PI * 2, d = r.range(near[0], near[1]); x = sx + Math.cos(a) * d; z = sz + Math.sin(a) * d; }
      else { x = r.range(-W / 2, W / 2); z = r.range(-H / 2, H / 2); }
      if (!free(x, z, rad)) continue;
      const amt = kind === 'leaf' ? r.range(25, 45) : r.range(8, 13);
      const p = { kind, x, z, r: rad, amt, max: amt, seed: r() * 1e6 | 0, fed: 0, born: w.time };
      w.patches.push(p);
      return p;
    }
  };
  place('leaf', [8, 13]);
  place('leaf', [10, 16]);
  place('bug', [12, 20]);
  for (let i = 0; i < 9; i++) place('leaf');
  for (let i = 0; i < 6; i++) place('bug');
  w.tails.push(newTail(w));
  return w;
}

function newTip(node, h, target = null) { return { node, h, idle: 0, target, prog: 0, dead: false }; }

function newTail(w) {
  const r = w.r, side = r() * 4 | 0;
  const x = side === 0 ? -w.W / 2 + 1 : side === 1 ? w.W / 2 - 1 : r.range(-w.W / 2, w.W / 2);
  const z = side === 2 ? -w.H / 2 + 1 : side === 3 ? w.H / 2 - 1 : r.range(-w.H / 2, w.H / 2);
  return { x, z, h: r() * 6.28, scared: 0, fx: 0, fz: 0, cd: 2, target: -1, retarget: 0, hop: 0 };
}

function addNode(w, x, z, p) {
  const id = w.nodes.length;
  w.nodes.push({ x, z, p, alive: true, nk: 0, kids: [], tip: false, flow: 0, acc: 0, last: w.time, born: w.time });
  if (p >= 0) { w.nodes[p].nk++; w.nodes[p].kids.push(id); }
  const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
  let c = w.grid.get(k);
  if (!c) w.grid.set(k, (c = []));
  c.push(id);
  w.alive++;
  const t = w.tree;
  if (t && Math.hypot(x - t.x, z - t.z) < t.rootR) t.contacts.push(id);
  return id;
}

function kill(w, id) {
  const nd = w.nodes[id];
  if (!nd.alive) return;
  nd.alive = false;
  w.alive--;
  if (nd.p >= 0) w.nodes[nd.p].nk--;
  if (nd.tip) { for (const t of w.tips) if (t.node === id) t.dead = true; nd.tip = false; }
}

export function nodesNear(w, x, z, rad, fn) {
  const x0 = Math.floor((x - rad) / CELL), x1 = Math.floor((x + rad) / CELL);
  const z0 = Math.floor((z - rad) / CELL), z1 = Math.floor((z + rad) / CELL);
  const r2 = rad * rad;
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
    const c = w.grid.get(key(ix, iz));
    if (!c) continue;
    for (const id of c) {
      const nd = w.nodes[id];
      if (!nd.alive) continue;
      const dx = nd.x - x, dz = nd.z - z;
      if (dx * dx + dz * dz <= r2) fn(id, nd, dx * dx + dz * dz);
    }
  }
}

const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const turn = (h, a, k) => { const d = wrap(a - h); return h + Math.max(-k, Math.min(k, d)); };

function patchAt(w, x, z) {
  for (const p of w.patches) if (p.amt > 0.5 && Math.hypot(p.x - x, p.z - z) < p.r) return p;
  return null;
}

function smellFood(w, x, z, rad) {
  let best = null, bd = rad;
  for (const p of w.patches) {
    if (p.amt < 2) continue;
    const d = Math.hypot(p.x - x, p.z - z) - p.r;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function emit(w, ev, once = true) {
  if (once && w.seen.has(ev)) return;
  w.seen.add(ev);
  w.events.push(ev);
}

// carry an amount of food from a node up to the spore, so the busy paths thicken
function pushFlow(w, id, amt) {
  let guard = 0;
  while (id >= 0 && guard++ < 5000) { const nd = w.nodes[id]; if (!nd.alive) break; nd.acc += amt; id = nd.p; }
}

function grow(w, dt) {
  const { m, r } = w;
  if (w.resting) return;
  const speed = 2.4 * m.speed;
  const tips = w.tips.slice();
  for (const tip of tips) {
    if (tip.dead) continue;
    tip.prog += speed * dt;
    while (tip.prog >= STEP && !tip.dead) {
      const cost = GROW_COST * STEP;
      if (w.sugar < cost) { tip.prog = 0; break; }
      tip.prog -= STEP;
      w.sugar -= cost;
      extend(w, tip, r, m);
    }
  }
  w.tips = w.tips.filter((t) => !t.dead);
}

function extend(w, tip, r, m) {
  const nd = w.nodes[tip.node];
  let h = tip.h + (r() - 0.5) * 0.55;
  if (tip.target) {
    const dx = tip.target.x - nd.x, dz = tip.target.z - nd.z;
    h = turn(h, Math.atan2(dz, dx), 0.45);
    if (dx * dx + dz * dz < 4) tip.target = null;
  } else {
    const f = smellFood(w, nd.x, nd.z, 7 * m.smell);
    if (f && Math.hypot(f.x - nd.x, f.z - nd.z) > f.r * 0.5) h = turn(h, Math.atan2(f.z - nd.z, f.x - nd.x), 0.22);
  }
  let nx = nd.x + Math.cos(h) * STEP, nz = nd.z + Math.sin(h) * STEP;
  const lim = (x, half) => Math.abs(x) > half - 1;
  if (lim(nx, w.W / 2) || lim(nz, w.H / 2)) {
    h = turn(h, Math.atan2(-nd.z, -nd.x), 1.2);
    nx = nd.x + Math.cos(h) * STEP; nz = nd.z + Math.sin(h) * STEP;
    if (lim(nx, w.W / 2) || lim(nz, w.H / 2)) { tip.dead = true; nd.tip = false; return; }
  }
  tip.h = h;
  nd.tip = false;
  const id = addNode(w, nx, nz, tip.node);
  w.nodes[id].tip = true;
  tip.node = id;
  const food = patchAt(w, nx, nz);
  tip.idle = food ? 0 : tip.idle + 1;
  const pBranch = food ? 0.14 : 0.022;
  if (w.tips.length < m.maxTips && r() < pBranch) {
    w.tips.push(newTip(id, h + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.7)));
  }
  if (tip.idle > 35 && !tip.target) { tip.dead = true; w.nodes[id].tip = false; }
}

function absorb(w, dt) {
  const { m } = w;
  w.absorbing.length = 0;
  for (const p of w.patches) {
    if (p.amt <= 0) continue;
    const ids = [];
    nodesNear(w, p.x, p.z, p.r, (id) => ids.push(id));
    p.fed = ids.length;
    if (!ids.length) continue;
    const leaf = p.kind === 'leaf';
    const each = leaf ? 0.7 * m.digest : 0.3 * m.protein;
    const cap = leaf ? 3 * m.digest : 1.6 * m.protein;
    const got = Math.min(p.amt, Math.min(cap, ids.length * each) * dt);
    p.amt -= got;
    if (leaf) { w.sugar += got; emit(w, 'food'); } else { w.n += got; emit(w, 'bug'); }
    const k = Math.min(3, ids.length);
    for (let i = 0; i < k; i++) {
      const id = ids[(i * 7919) % ids.length];
      pushFlow(w, id, got / k);
      w.absorbing.push({ id, kind: p.kind });
    }
    for (const id of ids) w.nodes[id].last = w.time;
  }
}

function trade(w, dt) {
  const t = w.tree;
  t.contacts = t.contacts.filter((id) => w.nodes[id].alive);
  const was = t.connected;
  t.connected = t.contacts.length > 0;
  w.treeFlow = 0;
  if (!t.connected) return;
  if (!was) emit(w, 'tree');
  const give = Math.min(w.n, w.tradeRate * dt);
  w.n -= give;
  let sugar = give * 5 * w.m.partner;
  if (give / dt < 0.1) {
    w.lowTradeT += dt;
    if (w.lowTradeT > 8) { if (!w.sanctioned) emit(w, 'sanction', false); w.sanctioned = true; }
    sugar += (w.sanctioned ? 0.05 : 0.5) * dt;
  } else {
    w.lowTradeT = 0;
    w.sanctioned = false;
    sugar += 0.5 * dt;
  }
  w.sugar += sugar;
  w.treeFlow = sugar / dt;
  const id = t.contacts[(w.time * 3 | 0) % t.contacts.length];
  pushFlow(w, id, sugar);
  for (const c of t.contacts) w.nodes[c].last = w.time;
  w.absorbing.push({ id, kind: 'tree' });
}

function settleFlow(w, dt) {
  const k = Math.min(1, dt * 0.6);
  for (const nd of w.nodes) {
    if (!nd.alive) continue;
    nd.flow += (nd.acc / dt - nd.flow) * k;
    nd.acc = 0;
    if (nd.flow > 0.04) nd.last = w.time;
  }
}

function upkeep(w, dt) {
  w.sugar -= w.alive * UPKEEP * w.m.upkeep * dt;
  if (w.sugar <= 0) { w.sugar = 0; w.starveT += dt; emit(w, 'starve'); } else w.starveT = 0;
}

function leaves(w) {
  const out = [];
  const n = w.nodes.length;
  for (let i = 1; i < n; i++) { const nd = w.nodes[i]; if (nd.alive && nd.nk === 0 && !nd.tip) out.push(i); }
  return out;
}

function prune(w, dt) {
  w.pruneT -= dt;
  if (w.pruneT > 0) return;
  w.pruneT = 0.5;
  const lv = leaves(w);
  let killed = 0;
  for (const id of lv) {
    const nd = w.nodes[id];
    if (w.time - nd.last > 10 && w.time - nd.born > 10 && nd.flow < 0.04) {
      kill(w, id); w.sugar += 0.05; killed++; w.pruned++;
      if (killed >= 10) break;
    }
  }
  if (w.pruned > 25) emit(w, 'prune');
  if (w.starveT > 0) {
    // starving: the network digests itself from the ends
    const all = lv.length ? lv : [];
    for (let i = 0; i < Math.min(3, all.length); i++) { kill(w, all[all.length - 1 - i]); w.sugar += 0.05; }
    if (!all.length) for (const t of w.tips) if (w.nodes[t.node].p >= 0) { kill(w, t.node); break; }
  }
}

function tailsStep(w, dt) {
  const { r, m } = w;
  if (w.time > w.nextTail && w.tails.length < 5) { w.tails.push(newTail(w)); w.nextTail = w.time + 45; }
  for (const t of w.tails) {
    t.cd -= dt;
    t.hop = Math.max(0, t.hop - dt);
    let speed = 2.2, goal = null;
    if (t.scared > 0) {
      t.scared -= dt;
      speed = 7;
      goal = Math.atan2(t.z - t.fz, t.x - t.fx);
    } else {
      t.retarget -= dt;
      if (t.retarget <= 0 || t.target < 0 || !w.nodes[t.target]?.alive) {
        t.retarget = 1.5;
        t.target = -1;
        let bd = 1e9;
        // tips and loose ends are the tastiest
        nodesNear(w, t.x, t.z, 14, (id, nd, d2) => {
          if (nd.p < 0 || nd.nk > 0) return;
          const s = d2 * (nd.tip ? 0.5 : 1);
          if (s < bd) { bd = s; t.target = id; }
        });
      }
      if (t.target >= 0) {
        const nd = w.nodes[t.target];
        const d = Math.hypot(nd.x - t.x, nd.z - t.z);
        goal = Math.atan2(nd.z - t.z, nd.x - t.x);
        if (d < 0.9) {
          speed = 0;
          if (t.cd <= 0) {
            t.cd = 1.3 / m.bite;
            const p = nd.p;
            kill(w, t.target);
            emit(w, 'bite');
            t.target = p >= 0 && w.nodes[p].alive && w.nodes[p].nk === 0 && w.nodes[p].p >= 0 ? p : -1;
          }
        }
      }
    }
    if (goal == null) goal = t.h + (r() - 0.5) * 1.2;
    t.h = turn(t.h, goal, 4 * dt + 0.05);
    t.x += Math.cos(t.h) * speed * dt;
    t.z += Math.sin(t.h) * speed * dt;
    const hx = w.W / 2 - 1, hz = w.H / 2 - 1;
    if (Math.abs(t.x) > hx || Math.abs(t.z) > hz) {
      t.x = Math.max(-hx, Math.min(hx, t.x)); t.z = Math.max(-hz, Math.min(hz, t.z));
      t.h += Math.PI * 0.7;
    }
  }
}

function decay(w, dt) {
  // autumn: new leaves and dead insects keep falling
  if (w.time > w.nextDrop) {
    w.nextDrop = w.time + 15;
    const p = w.place(w.drops++ % 3 === 2 ? 'bug' : 'leaf');
    if (p) w.events.push('drop');
  }
  for (const p of w.patches) if (p.amt > 0) p.amt = Math.max(0, p.amt - (p.kind === 'leaf' ? 0.08 : 0.015) * dt);
}

export function step(w, dt) {
  w.events.length = 0;
  if (w.state === 'fruit') {
    w.fruit.t += dt;
    w.time += dt;
    if (w.fruit.t > 9) { w.state = 'won'; emit(w, 'won', false); }
    return;
  }
  if (w.state !== 'play') return;
  w.time += dt;
  w.season -= dt;
  grow(w, dt);
  absorb(w, dt);
  trade(w, dt);
  settleFlow(w, dt);
  upkeep(w, dt);
  prune(w, dt);
  tailsStep(w, dt);
  decay(w, dt);
  if ((w.alive <= 1 && !w.tips.length) || w.starveT > 30) { w.state = 'lost'; w.lostWhy = 'starve'; emit(w, 'lost', false); }
  else if (w.season <= 0) { w.season = 0; w.state = 'lost'; w.lostWhy = 'time'; emit(w, 'lost', false); }
}

// a tap on the ground: scare a springtail, steer a tip, or start a new branch
export function tap(w, x, z) {
  if (w.state !== 'play') return { kind: 'none' };
  for (const t of w.tails) {
    if (Math.hypot(t.x - x, t.z - z) < 4) {
      if (w.sugar < w.m.scareCost) return { kind: 'poor' };
      w.sugar -= w.m.scareCost;
      for (const o of w.tails) if (Math.hypot(o.x - x, o.z - z) < 7) { o.scared = 5; o.fx = x; o.fz = z; o.target = -1; }
      return { kind: 'scare' };
    }
  }
  let n0 = -1, d0 = 1e9;
  for (let i = 0; i < w.nodes.length; i++) {
    const nd = w.nodes[i];
    if (!nd.alive) continue;
    const d = Math.hypot(nd.x - x, nd.z - z);
    if (d < d0) { d0 = d; n0 = i; }
  }
  let bt = null, bd = 1e9;
  for (const t of w.tips) {
    const nd = w.nodes[t.node];
    const d = Math.hypot(nd.x - x, nd.z - z);
    if (d < bd) { bd = d; bt = t; }
  }
  const target = { x, z };
  const full = w.tips.length >= w.m.maxTips;
  if (bt && (bd < d0 + 8 || full)) { bt.target = target; bt.idle = 0; return { kind: 'redirect', node: bt.node }; }
  if (full || n0 < 0) return { kind: 'none' };
  if (w.sugar < 1.5) return { kind: 'poor' };
  w.sugar -= 1.5;
  const nd = w.nodes[n0];
  const tip = newTip(n0, Math.atan2(z - nd.z, x - nd.x), target);
  w.tips.push(tip);
  nd.tip = true;
  return { kind: 'branch', node: n0 };
}

export function fruitStatus(w) {
  return {
    net: w.alive, sugar: w.sugar, n: w.n, need: w.need,
    ok: w.state === 'play' && w.alive >= w.need.net && w.sugar >= w.need.sugar && w.n >= w.need.n,
  };
}

export function startFruit(w) {
  if (!fruitStatus(w).ok) return false;
  let best = 0, bf = -1;
  for (let i = 0; i < w.nodes.length; i++) {
    const nd = w.nodes[i];
    if (nd.alive && nd.flow > bf && Math.hypot(nd.x - w.tree.x, nd.z - w.tree.z) > 6) { bf = nd.flow; best = i; }
  }
  w.sugar -= w.need.sugar;
  w.n -= w.need.n;
  const nd = w.nodes[best];
  w.fruit = { x: nd.x, z: nd.z, t: 0, height: 5.5 * w.m.stalk };
  w.spores = Math.round((w.alive * 2500 + w.sugar * 12000 + w.n * 20000 + w.season * 3000) * w.m.spores);
  w.state = 'fruit';
  return true;
}

// three spores to pick from, each with one new mutation
export function offerMutations(r) {
  const ids = Object.keys(TRAITS);
  const out = [];
  while (out.length < 3) { const id = ids[r() * ids.length | 0]; if (!out.includes(id)) out.push(id); }
  return out;
}
