// Estado de la demo (guardado en localStorage) y acciones de negocio.
import { seedState, ME, LEVEL, LEVEL_NAME, CATEGORIES, DIV_FLOOR, BASE_RATING, VENUES } from './data.js';
import { nextRound, poolsForMode, eloDelta, kFor, dayStandings, divisionForRating } from './logic.js';

const KEY = 'allin-demo-v4';
export let state = load();

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 4) return s; } catch {}
  return seedState();
}
export function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
export function reset() { state = seedState(); save(); }

// ---------- Consultas ----------
export const player = id => state.players.find(p => p.id === id);
export const me = () => player(ME);
export const jornada = id => state.jornadas.find(j => j.id === id);
export const todayJornada = () => jornada(state.todayId) || jornada('j1212') || state.jornadas[state.jornadas.length - 1];

// Permisos: el rol global viene del selector de la demo. El moderador del día solo aplica en su jornada.
export function can(action, j) {
  const r = state.role;
  const isMod = r === 'mod' || r === 'admin' || (j && j.dayMod === ME);
  switch (action) {
    case 'manageList': case 'scoreAny': case 'rounds': case 'payments': case 'close': return isMod;
    case 'createJornada': case 'roles': case 'requests': return r === 'admin';
    default: return true;
  }
}

function notify(text) { state.notifications.unshift({ id: 'n' + Date.now() + Math.random(), text, read: false }); }

// ---------- Registro ----------
export function capacity(j) { return j.courts * 4; }

export function signUp(j, id = ME) {
  if (j.registered.includes(id) || j.waitlist.includes(id)) return;
  if (j.registered.length < capacity(j)) j.registered.push(id);
  else j.waitlist.push(id);
  save();
}

export function cancel(j, id = ME) {
  const wasIn = j.registered.includes(id);
  j.registered = j.registered.filter(x => x !== id);
  j.waitlist = j.waitlist.filter(x => x !== id);
  j.checkedIn = (j.checkedIn || []).filter(x => x !== id);
  if (wasIn && j.waitlist.length) {
    const up = j.waitlist.shift();
    j.registered.push(up);
    notify(`${player(up).name} pasó de la lista de espera a jugar el ${fmtDate(j.date)}`);
  }
  save();
}

export function toggle(j, field, id) {
  const arr = (j[field] ||= []);
  j[field] = arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id];
  save();
}

export function checkInAll(j) { j.checkedIn = [...j.registered]; save(); }

// ---------- Americano ----------
export function generateRound(j) {
  const pool = j.checkedIn.filter(id => j.registered.includes(id));
  const pools = poolsForMode(j.mode, pool, id => LEVEL_NAME[LEVEL[player(id).category]]);
  let courtOffset = 0; const matches = []; const resting = [];
  for (const p of pools) {
    const courts = Math.max(0, Math.min(j.courts - courtOffset, Math.floor(p.ids.length / 4)));
    const prev = j.rounds.map(r => ({ matches: r.matches.filter(m => p.ids.includes(m.a[0])) }));
    const r = courts ? nextRound(p.ids, prev, courts, Date.now() + courtOffset) : null;
    if (!r) { resting.push(...p.ids); continue; }
    r.matches.forEach(m => { m.court += courtOffset; m.group = p.label; });
    courtOffset += courts; matches.push(...r.matches); resting.push(...r.resting);
  }
  if (!matches.length) return false;
  j.rounds.push({ n: j.rounds.length + 1, matches, resting });
  j.status = 'en-juego';
  save(); return true;
}

export function setScore(j, roundIdx, matchIdx, pointsA) {
  j.rounds[roundIdx].matches[matchIdx].score = [pointsA, 16 - pointsA];
  save();
}

export const pendingScores = j => j.rounds.some(r => r.matches.some(m => !m.score));

/** Cierra la jornada: aplica Elo partido a partido, guarda podio y genera sugerencias de ascenso. */
export function closeJornada(j) {
  const before = Object.fromEntries(state.players.map(p => [p.id, p.rating]));
  for (const r of j.rounds) for (const m of r.matches) {
    if (!m.score) continue;
    const A = m.a.map(player), B = m.b.map(player);
    const k = Math.max(...[...A, ...B].map(kFor));
    const d = eloDelta(A.map(p => p.rating), B.map(p => p.rating), m.score[0], k);
    A.forEach(p => { p.rating += d; p.matches++; });
    B.forEach(p => { p.rating -= d; p.matches++; });
  }
  const participants = new Set(j.rounds.flatMap(r => r.matches.flatMap(m => [...m.a, ...m.b])));
  for (const id of participants) {
    const p = player(id);
    p.rating = Math.round(p.rating); p.history.push(p.rating); p.jornadas++;
    maybeSuggestMove(p);
  }
  const st = dayStandings(j);
  j.podium = st.slice(0, 3).map(x => x.id);
  j.deltas = Object.fromEntries([...participants].map(id => [id, player(id).rating - before[id]]));
  j.status = 'cerrada';
  notify(`${player(j.podium[0]).name} ganó la jornada del ${fmtDate(j.date)}. Las cervezas van por su cuenta 🍻`);
  if (participants.has(ME)) {
    const d = j.deltas[ME];
    notify(`Tu rating ${d >= 0 ? 'subió ' + d : 'bajó ' + -d} puntos y quedó en ${me().rating}`);
  }
  save();
}

// Ascenso: 2 jornadas seguidas sobre el umbral. Descenso: 2 jornadas 50 pts bajo el límite.
function maybeSuggestMove(p) {
  const lvl = LEVEL[p.category], h = p.history.slice(-2);
  if (h.length < 2 || state.requests.some(r => r.playerId === p.id && r.status === 'pendiente')) return;
  const female = p.category.includes('Femenino');
  let to = null, why = '';
  if (h.every(r => divisionForRating(r) > lvl) && lvl < 3) {
    to = categoryForLevel(lvl + 1, female); why = 'subir';
  } else if (lvl > 0 && h.every(r => r < DIV_FLOOR[lvl] - 50)) {
    to = categoryForLevel(lvl - 1, female); why = 'bajar';
  }
  if (!to) return;
  state.requests.push({ id: 'r' + Date.now() + p.id, playerId: p.id, from: p.category, to,
    reason: `Sugerido por el ranking: 2 jornadas seguidas para ${why} de categoría`, status: 'pendiente', auto: true });
}
function categoryForLevel(lvl, female) {
  const opts = CATEGORIES.filter(c => LEVEL[c] === lvl);
  return opts.find(c => c.includes(female ? 'Femenino' : 'Masculino')) || opts[0] || null;
}

// ---------- Solicitudes, roles, jornadas ----------
export function requestCategory(to, reason) {
  state.requests.push({ id: 'r' + Date.now(), playerId: ME, from: me().category, to, reason, status: 'pendiente', auto: false });
  save();
}
export function resolveRequest(id, ok) {
  const r = state.requests.find(x => x.id === id);
  r.status = ok ? 'aprobada' : 'rechazada';
  if (ok) player(r.playerId).category = r.to;
  if (r.playerId === ME) notify(ok ? `Aprobado tu cambio a ${r.to}` : `Tu solicitud de cambio a ${r.to} fue rechazada`);
  save();
}
export function setRole(id, role) { player(id).role = role; save(); }

export function createJornada({ date, venue, courts, price, mode }) {
  const id = 'j' + date.replace(/-/g, '').slice(4) + Math.floor(Math.random() * 99);
  state.jornadas.push({ id, date, venue, status: 'abierta', courts: +courts, price: +price, mode,
    registered: [], waitlist: [], checkedIn: [], paid: [], rounds: [] });
  state.jornadas.sort((a, b) => a.date.localeCompare(b.date));
  notify(`Nueva jornada el ${fmtDate(date)}. El registro está abierto`);
  save(); return id;
}

// ---------- Importar lista pegada del Excel o de WhatsApp ----------
const normName = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Crea la jornada de una lista real. Todo queda solo en este teléfono (localStorage); no se guardan teléfonos.
 * clean: borra los datos inventados y deja solo la gente de la lista. meIndex: la fila de quien usa el teléfono.
 */
export function importJornada({ date, venue, time, courts, price, mode, clean, meIndex, rows }) {
  const newPlayer = (id, r) => {
    const base = BASE_RATING[LEVEL[r.category]];
    return { id, name: r.name, category: r.category, rating: base, history: [base, base], matches: 0, jornadas: 0, phone: '', role: 'player' };
  };
  const ids = [];
  if (clean) {
    let n = 0;
    state.players = rows.map((r, i) => newPlayer(i === meIndex ? ME : 'x' + ++n, r));
    if (meIndex == null || !rows[meIndex]) state.players.unshift(newPlayer(ME, { name: 'Organizador', category: 'Iniciación (Mixto)' }));
    rows.forEach((r, i) => ids.push(i === meIndex ? ME : state.players.find(p => p.name === r.name).id));
    Object.assign(state, { jornadas: [], requests: [], notifications: [], imported: true });
  } else {
    const stamp = Date.now().toString(36);
    rows.forEach((r, i) => {
      let p = state.players.find(x => normName(x.name) === normName(r.name));
      if (!p) { p = newPlayer(`x${stamp}${i}`, r); state.players.push(p); }
      ids.push(p.id);
    });
  }
  const id = 'j' + date.replace(/-/g, '').slice(4) + 'i' + Date.now().toString(36).slice(-3);
  const registered = ids.filter((_, i) => !rows[i].wait), waitlist = ids.filter((_, i) => rows[i].wait);
  state.jornadas.push({ id, date, venue, time: time || VENUES[venue].time, status: 'checkin', courts: +courts, price: +price, mode,
    registered, waitlist, checkedIn: [], paid: [], rounds: [], imported: true });
  state.jornadas.sort((a, b) => a.date.localeCompare(b.date));
  Object.assign(state, { todayId: id, today: date, role: 'admin' });
  notify(`Lista importada: ${registered.length} jugadores para el ${fmtDate(date)}. Haz check-in a medida que lleguen`);
  save(); return id;
}

// ---------- Utilidades ----------
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fmtDate(iso) {
  const d = new Date(iso + 'T12:00:00');
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
