// Lógica pura (sin DOM): Elo para dobles, generador del Americano y tablas.

export const POINTS_PER_GAME = 16;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Ranking Elo (ver PRD §5.2) ----------
export const K_PROVISIONAL = 40, K_STANDARD = 24, PROVISIONAL_MATCHES = 10;

export function expected(rA, rB) { return 1 / (1 + Math.pow(10, (rB - rA) / 400)); }

/** Cambio de rating de cada jugador de la pareja A. La pareja B recibe el negativo. */
export function eloDelta(teamA, teamB, pointsA, k = K_STANDARD) {
  const rA = (teamA[0] + teamA[1]) / 2, rB = (teamB[0] + teamB[1]) / 2;
  const sA = pointsA / POINTS_PER_GAME;
  return k * (sA - expected(rA, rB));
}

export function kFor(player) { return player.matches < PROVISIONAL_MATCHES ? K_PROVISIONAL : K_STANDARD; }

/** División (0..3) que corresponde a un rating, con los umbrales de ascenso. */
export function divisionForRating(r) { return r >= 1300 ? 3 : r >= 1100 ? 2 : r >= 900 ? 1 : 0; }

// ---------- Generador del Americano ----------
function key(a, b) { return a < b ? a + '|' + b : b + '|' + a; }

/**
 * Genera la siguiente ronda.
 * - Juegan primero quienes han jugado menos (rotación de descansos).
 * - Se minimiza repetir compañero (peso alto) y rival (peso bajo).
 * @param pool    ids de jugadores disponibles (con check-in)
 * @param rounds  rondas anteriores: [{matches:[{a:[id,id], b:[id,id]}]}]
 * @param courts  canchas disponibles
 */
export function nextRound(pool, rounds, courts, seed = Date.now()) {
  const rnd = mulberry32(seed);
  const played = {}, partner = {}, rival = {};
  pool.forEach(p => (played[p] = 0));
  for (const r of rounds) for (const m of r.matches) {
    [...m.a, ...m.b].forEach(p => (played[p] = (played[p] || 0) + 1));
    partner[key(...m.a)] = (partner[key(...m.a)] || 0) + 1;
    partner[key(...m.b)] = (partner[key(...m.b)] || 0) + 1;
    for (const x of m.a) for (const y of m.b) rival[key(x, y)] = (rival[key(x, y)] || 0) + 1;
  }
  const c = Math.min(courts, Math.floor(pool.length / 4));
  if (c < 1) return null;
  const order = [...pool].sort((x, y) => played[x] - played[y] || rnd() - 0.5);
  const playing = order.slice(0, c * 4), resting = order.slice(c * 4);

  let best = null, bestCost = Infinity;
  for (let t = 0; t < 400; t++) {
    const s = [...playing].sort(() => rnd() - 0.5);
    let cost = 0; const matches = [];
    for (let i = 0; i < s.length; i += 4) {
      const a = [s[i], s[i + 1]], b = [s[i + 2], s[i + 3]];
      cost += 10 * ((partner[key(...a)] || 0) + (partner[key(...b)] || 0));
      for (const x of a) for (const y of b) cost += 2 * (rival[key(x, y)] || 0);
      matches.push({ court: i / 4 + 1, a, b, score: null });
    }
    if (cost < bestCost) { bestCost = cost; best = matches; if (cost === 0) break; }
  }
  return { matches: best, resting };
}

/** Agrupa a los jugadores en pools según el modo de la jornada. */
export function poolsForMode(mode, ids, categoryOf) {
  if (mode !== 'por-categoria') return [{ label: null, ids }];
  const groups = {};
  ids.forEach(id => { (groups[categoryOf(id)] ||= []).push(id); });
  return Object.entries(groups).map(([label, g]) => ({ label, ids: g }));
}

/** Tabla del día: puntos acumulados en partidos con score. */
export function dayStandings(jornada) {
  const t = {};
  const row = id => (t[id] ||= { id, pts: 0, pj: 0, won: 0 });
  for (const r of jornada.rounds) for (const m of r.matches) {
    if (!m.score) continue;
    const [pa, pb] = m.score;
    m.a.forEach(id => { const x = row(id); x.pts += pa; x.pj++; if (pa > pb) x.won++; });
    m.b.forEach(id => { const x = row(id); x.pts += pb; x.pj++; if (pb > pa) x.won++; });
  }
  return Object.values(t).sort((x, y) => y.pts - x.pts || y.won - x.won);
}

// ---------- Importar lista (copiada del Excel o de WhatsApp) ----------
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Devuelve la categoría oficial que corresponde a un texto como "4ta masculino" o "Iniciacion (Mixto)". */
export function matchCategory(text) {
  const t = norm(text);
  if (/inici/.test(t)) return 'Iniciación (Mixto)';
  const m = t.match(/\b([456])\s*(?:ta|a|°|º)\b/) || (/(masc|fem)/.test(t) && t.match(/\b([456])\b/));
  if (!m) return null;
  const fem = /fem/.test(t);
  return { 4: '4ta Masculino', 5: '5ta Masculino', 6: fem ? '6ta Femenino' : '6ta Masculino' }[m[1]];
}

/**
 * Lee una lista pegada y devuelve [{name, category, wait}].
 * - Excel o Sheets: columnas separadas por tab (#, nombre, categoría, teléfono, notas).
 * - WhatsApp: "1. Nombre – 4ta masculino", uno por línea.
 * - "Lista de espera" marca que las filas siguientes van a la espera.
 * Los teléfonos se ignoran a propósito: no se guardan.
 */
export function parseList(text) {
  const rows = []; let wait = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/lista de espera/i.test(line)) { wait = true; continue; }
    if (/\bnombre\b/i.test(line) && /categor/i.test(line)) continue; // encabezado
    let cells = line.split('\t').map(c => c.trim()).filter(Boolean);
    if (cells.length < 2) cells = line.split(/\s+[–—-]\s+|\s*[,;|]\s*|\s{2,}/).map(c => c.trim()).filter(Boolean);
    let index = false;
    if (cells[0] && /^\d{1,3}[.)]?$/.test(cells[0])) { index = true; cells.shift(); }
    else if (cells[0] && /^\d{1,3}[.)]\s+\S/.test(cells[0])) { index = true; cells[0] = cells[0].replace(/^\d{1,3}[.)]\s+/, ''); }
    let category = null, name = null;
    for (const c of cells) {
      const cat = matchCategory(c);
      if (cat && !category) { category = cat; continue; }
      const looksPhone = /^[+\d\s().-]{7,}$/.test(c);
      if (!name && !looksPhone && /\p{L}/u.test(c) && c.length <= 40 && c.split(/\s+/).length <= 5 && !/[:→•✏❌⚠📌🎾👋]/u.test(c)) name = c.replace(/\s+/g, ' ');
    }
    if (!name || (!category && !index)) continue; // texto de bienvenida, filas vacías, etc.
    rows.push({ name, category: category || 'Iniciación (Mixto)', guessed: !category, wait });
  }
  // Quitar duplicados por nombre (alguien que se anotó dos veces)
  const seen = new Set();
  return rows.filter(r => { const k = norm(r.name); if (seen.has(k)) return false; seen.add(k); return true; });
}
