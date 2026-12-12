// Vistas, router (hash) y acciones de la UI.
import * as S from './store.js';
import { ME, VENUES, CAL_MARKS, CATEGORIES, LEVEL, LEVEL_NAME, DEMO_NOW } from './data.js';
import { dayStandings } from './logic.js';

const ui = { tab: {}, rankDiv: 'all', modal: null, sheet: false, rules: false, toast: null };
const $app = document.getElementById('app');

// ---------- Helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = id => S.player(id);
const first = id => P(id).name.split(' ')[0];
const initials = n => n.split(' ').slice(0, 2).map(w => w[0]).join('');
const avatar = (id, cls = '') => `<span class="av ${cls} ${id === ME ? 'me' : ''}">${esc(initials(P(id).name))}</span>`;
const catChip = c => `<span class="chip cat-${LEVEL[c]}">${esc(c.replace(' (Mixto)', ''))}</span>`;
const money = n => 'RD$' + n.toLocaleString('en-US');
const roleName = { player: 'Jugador', mod: 'Moderador', admin: 'Admin' };
const STATUS = { abierta: ['Registro abierto', 'ok'], programada: ['Próximamente', 'muted'], checkin: ['Hoy · Check-in', 'live'],
  'en-juego': ['En juego', 'live'], cerrada: ['Cerrada', 'muted'] };
const MODE = { revuelto: 'Todos revueltos', 'por-categoria': 'Separado por categoría', turnos: 'Por turnos' };
const statusPill = j => `<span class="pill ${STATUS[j.status][1]}">${STATUS[j.status][0]}</span>`;
const nowDate = DEMO_NOW.slice(0, 10);

export function logo(size = 40) {
  const dots = (n, r, s) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `<circle cx="${32 + r * Math.cos(a)}" cy="${32 + r * Math.sin(a)}" r="${s}"/>`;
  }).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#F4F1E4">${dots(12, 17, 3.1)}${dots(16, 23.5, 2.3)}${dots(20, 29, 1.6)}</g>
    <circle cx="32" cy="32" r="10.5" fill="#C5DC2A"/>
    <path d="M26 24.5c3 4 3 11 0 15M38 24.5c-3 4-3 11 0 15" stroke="#F4F1E4" stroke-width="1.4" fill="none"/></svg>`;
}

function spark(values, w = 280, h = 56) {
  const min = Math.min(...values) - 5, max = Math.max(...values) + 5;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / (max - min)) * h}`).join(' ');
  const last = pts.split(' ').pop().split(',');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#C5DC2A" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="#C5DC2A"/></svg>`;
}

function trend(p) {
  const h = p.history; const d = h[h.length - 1] - h[h.length - 2];
  return d > 0 ? `<span class="up">▲${d}</span>` : d < 0 ? `<span class="down">▼${-d}</span>` : `<span class="muted">–</span>`;
}

function shareWA(text) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); }

function toast(msg) { ui.toast = msg; render(); setTimeout(() => { ui.toast = null; render(); }, 2200); }

// ---------- Layout ----------
function header() {
  const unread = S.state.notifications.filter(n => !n.read).length;
  return `<header class="top">
    <a href="#/" class="brand">${logo(36)}<span><b>ALL IN PADEL</b><i>L E A G U E</i></span></a>
    <div class="top-r">
      <label class="role">Ver como
        <select data-c="role">${['player', 'mod', 'admin'].map(r => `<option value="${r}" ${S.state.role === r ? 'selected' : ''}>${roleName[r]}</option>`).join('')}</select>
      </label>
      <button class="bell" data-a="openSheet" aria-label="Notificaciones">🔔${unread ? `<b>${unread}</b>` : ''}</button>
    </div></header>`;
}

function nav(route) {
  const items = [['', '🏠', 'Inicio'], ['calendario', '📅', 'Calendario'], ['jornada/j1212', '🎾', 'Hoy'], ['ranking', '🏆', 'Ranking'], ['mas', '☰', 'Más']];
  return `<nav class="bottom">${items.map(([r, i, l]) => `<a href="#/${r}" class="${route === r.split('/')[0] ? 'on' : ''}"><span>${i}</span>${l}</a>`).join('')}</nav>`;
}

// ---------- Vistas ----------
function viewHome() {
  const m = S.me(), j = S.todayJornada();
  const upcoming = S.state.jornadas.filter(x => x.date > nowDate && x.status !== 'cerrada');
  const last = [...S.state.jornadas].reverse().find(x => x.status === 'cerrada');
  const inToday = j.registered.includes(ME), checked = j.checkedIn.includes(ME);
  return `
  <section class="hello"><h1>Hola, ${esc(first(ME))} 👋</h1>
    <a href="#/perfil" class="mini-rating">${catChip(m.category)} <b>${m.rating}</b> ${trend(m)}</a></section>

  <a class="card hero band" href="#/jornada/${j.id}">
    <div class="row between"><span class="kicker">HOY · ${S.fmtDate(j.date)}</span>${statusPill(j)}</div>
    <h2>${VENUES[j.venue].name}</h2>
    <p class="muted">${VENUES[j.venue].time} · Americano a 16 pts · ${j.registered.length}/${S.capacity(j)} jugadores</p>
    <div class="row gap">${inToday
      ? (checked ? '<span class="pill ok">✓ Check-in hecho</span>' : '<span class="pill warn">Falta tu check-in</span>')
      : '<span class="pill muted">No estás inscrito</span>'}
      <span class="go">Ver jornada →</span></div>
  </a>

  <h3 class="sec">Próximas jornadas</h3>
  ${upcoming.map(jornadaRow).join('')}

  ${last ? `<h3 class="sec">Última jornada</h3>
  <a class="card" href="#/jornada/${last.id}"><div class="row between"><b>${S.fmtDate(last.date)} · ${VENUES[last.venue].short}</b><span class="muted">Ver →</span></div>
    ${podium(last.podium)}</a>` : ''}

  <div class="grid2">
    <a class="card tile" href="#/torneos"><span>🏅</span><b>Torneos</b><small>Próximamente</small></a>
    <a class="card tile" href="#/interliga"><span>⚔️</span><b>Interliga</b><small>Próximamente</small></a>
  </div>`;
}

function jornadaRow(j) {
  const inIt = j.registered.includes(ME), wait = j.waitlist.includes(ME);
  const pct = Math.min(100, (j.registered.length / S.capacity(j)) * 100);
  let btn = '';
  if (j.status === 'abierta') btn = inIt ? '<span class="pill ok">✓ Inscrito</span>' : wait ? '<span class="pill warn">En espera</span>'
    : `<button class="btn sm" data-a="signUp" data-j="${j.id}">${j.registered.length >= S.capacity(j) ? 'Lista de espera' : 'Anotarme'}</button>`;
  else if (j.status === 'programada') btn = `<span class="pill muted">Abre ${esc(j.opens || 'pronto')}</span>`;
  return `<div class="card jrow"><a href="#/jornada/${j.id}" class="jlink">
      <div class="date v-${j.venue}"><b>${new Date(j.date + 'T12:00').getDate()}</b><small>${S.fmtDate(j.date).split(' ')[0]}</small></div>
      <div class="grow"><b>${VENUES[j.venue].name}</b><small class="muted">${VENUES[j.venue].time} · ${j.registered.length}/${S.capacity(j)} · ${MODE[j.mode]}</small>
      <div class="bar"><i style="width:${pct}%"></i></div></div></a>${btn}</div>`;
}

function podium(ids = []) {
  const medal = ['🥇', '🥈', '🥉'];
  return `<div class="podium">${ids.map((id, i) => `<div>${avatar(id)}<small>${medal[i]} ${esc(first(id))}</small></div>`).join('')}</div>`;
}

function viewCalendar() {
  const first = new Date('2026-12-01T12:00'), offset = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<div class="cell empty"></div>');
  for (let d = 1; d <= 31; d++) {
    const iso = `2026-12-${String(d).padStart(2, '0')}`;
    const j = S.state.jornadas.find(x => x.date === iso), mark = CAL_MARKS[iso];
    const lbl = j ? VENUES[j.venue].short : mark === 'sin' ? 'Sin liga' : mark === 'confirmar' ? 'Por confirmar' : mark === 'feriado' ? '🎄 Feriado' : '';
    const cls = j ? 'v-' + j.venue : mark ? 'm-' + mark : '';
    const inner = `<b>${d}</b><small>${lbl}</small>${j && j.registered.includes(ME) ? '<em>✓</em>' : ''}`;
    cells.push(j ? `<a class="cell ${cls} ${iso === nowDate ? 'today' : ''}" href="#/jornada/${j.id}">${inner}</a>`
      : `<div class="cell ${cls} ${iso === nowDate ? 'today' : ''}">${inner}</div>`);
  }
  return `<h1 class="title">Calendario <span class="tag">Diciembre 2026</span></h1>
  <div class="cal"><div class="dow">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<span>${d}</span>`).join('')}</div>
  <div class="days">${cells.join('')}</div></div>
  <div class="legend"><span class="v-warehouse">Pádel Warehouse</span><span class="v-house">Pádel House</span><span class="m-sin">Sin liga</span><span class="m-confirmar">Por confirmar</span><span class="m-feriado">Feriado</span></div>
  <div class="grid2">${Object.values(VENUES).map(v => `<div class="card venue v-${v.color}-b"><b>${v.name}</b><small>${v.days}</small><span class="pill ok">Desde ${v.time}</span></div>`).join('')}</div>
  ${S.can('createJornada') ? '<a class="btn block" href="#/admin/nueva">＋ Crear jornada</a>' : ''}
  <button class="btn ghost block" data-a="shareCal">Compartir calendario por WhatsApp</button>`;
}

function viewJornada(id) {
  const j = S.jornada(id);
  if (!j) return '<p>Jornada no encontrada.</p>';
  const tabs = j.status === 'cerrada' ? [['res', 'Resultados'], ['lista', 'Inscritos']]
    : [['lista', 'Inscritos'], ['vivo', 'En vivo'], ['tabla', 'Tabla del día']];
  const tab = ui.tab[id] || tabs[0][0];
  const v = VENUES[j.venue];
  return `<a href="#/calendario" class="back">← Calendario</a>
  <div class="card hero band">
    <div class="row between"><span class="kicker">${S.fmtDate(j.date).toUpperCase()} · ${v.time}</span>${statusPill(j)}</div>
    <h2>${v.name}</h2>
    <div class="facts"><span>🎾 ${j.courts} canchas</span><span>👥 ${j.registered.length}/${S.capacity(j)}</span><span>💵 ${money(j.price)}</span><span>🔀 ${MODE[j.mode]}</span></div>
    ${j.dayMod ? `<p class="muted small">Moderador del día: <b>${esc(P(j.dayMod).name)}</b></p>` : ''}
  </div>
  <div class="tabs">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-a="tab" data-j="${id}" data-t="${k}">${l}</button>`).join('')}</div>
  ${tab === 'lista' ? tabLista(j) : tab === 'vivo' ? tabVivo(j) : tab === 'tabla' ? tabTabla(j) : tabResultados(j)}`;
}

function tabLista(j) {
  const mod = S.can('manageList', j), inIt = j.registered.includes(ME), wait = j.waitlist.includes(ME);
  const open = ['abierta', 'checkin'].includes(j.status);
  let mine = '';
  if (j.status === 'programada') mine = `<div class="card note">📝 El registro abre el <b>${esc(j.opens)}</b>. Te avisamos cuando abra.</div>`;
  else if (open) mine = `<div class="card me-box">
      ${inIt ? `<div class="row between"><b>✓ Estás inscrito</b><button class="btn sm ghost" data-a="cancel" data-j="${j.id}">Cancelar mi cupo</button></div>
        ${j.status === 'checkin' ? (j.checkedIn.includes(ME) ? '<span class="pill ok">✓ Check-in hecho</span>'
          : `<button class="btn block" data-a="checkin" data-j="${j.id}">📍 Hacer check-in (ya llegué)</button>`) : ''}
        <div class="row between pay"><span>Tu pago: ${j.paid.includes(ME) ? '<span class="pill ok">✓ Pagado</span>' : '<span class="pill warn">⏳ Pendiente</span>'}</span>
        <button class="btn sm" disabled title="Próximamente">Pagar en línea · pronto</button></div>`
      : wait ? `<div class="row between"><b>⏳ Estás en lista de espera (#${j.waitlist.indexOf(ME) + 1})</b><button class="btn sm ghost" data-a="cancel" data-j="${j.id}">Salir</button></div>`
      : `<button class="btn block" data-a="signUp" data-j="${j.id}">${j.registered.length >= S.capacity(j) ? 'Entrar a lista de espera' : 'Anotarme'}</button>`}
    </div>`;
  const paidN = j.registered.filter(id => j.paid.includes(id)).length;
  const modBox = mod && j.status !== 'cerrada' ? `<div class="card mod">
      <div class="row between"><b>🛠 Panel de moderación</b><span class="muted small">${roleName[S.state.role]}</span></div>
      <div class="row between"><span>Cobrado</span><b>${money(paidN * j.price)} <span class="muted">/ ${money(j.registered.length * j.price)}</span></b></div>
      <div class="row between"><span>Check-in</span><b>${j.checkedIn.length}/${j.registered.length}</b></div>
      <div class="row gap wrap">${j.status === 'checkin' ? `<button class="btn sm" data-a="checkInAll" data-j="${j.id}">Check-in de todos (demo)</button>` : ''}
      <button class="btn sm ghost" data-a="shareList" data-j="${j.id}">📲 Compartir lista</button></div>
      ${S.can('roles') ? `<label class="field">Moderador del día<select data-c="dayMod" data-j="${j.id}"><option value="">— Ninguno —</option>${j.registered.map(id => `<option value="${id}" ${j.dayMod === id ? 'selected' : ''}>${esc(P(id).name)}</option>`).join('')}</select></label>` : ''}
    </div>` : '';
  const row = (id, i, wl) => `<li class="${id === ME ? 'meRow' : ''}"><span class="n">${i + 1}</span>${avatar(id)}
      <div class="grow"><a href="#/perfil/${id}"><b>${esc(P(id).name)}</b></a>${catChip(P(id).category)}</div>
      ${!wl && j.status !== 'abierta' && j.status !== 'programada' ? `<span class="ico ${j.checkedIn.includes(id) ? 'ok' : ''}" title="Check-in">📍</span>` : ''}
      ${!wl && mod ? `<button class="ico btnico ${j.paid.includes(id) ? 'ok' : 'warn'}" data-a="togglePaid" data-j="${j.id}" data-p="${id}" title="Pago">${j.paid.includes(id) ? '✓$' : '⏳$'}</button>` : ''}
      ${mod && j.status !== 'cerrada' ? `<button class="ico btnico" data-a="remove" data-j="${j.id}" data-p="${id}" title="Quitar">✕</button>` : ''}</li>`;
  return `${mine}${modBox}
    <h3 class="sec">Inscritos <span class="muted">${j.registered.length}/${S.capacity(j)}</span></h3>
    ${j.registered.length ? `<ol class="plist">${j.registered.map((id, i) => row(id, i)).join('')}</ol>` : '<p class="muted">Nadie inscrito todavía.</p>'}
    <h3 class="sec">Lista de espera <span class="muted">${j.waitlist.length}</span></h3>
    ${j.waitlist.length ? `<ol class="plist">${j.waitlist.map((id, i) => row(id, i, true)).join('')}</ol>` : '<p class="muted small">Vacía. Si alguien cancela, el primero en espera sube automáticamente.</p>'}
    ${!mod ? '<p class="muted small">⚠️ Solo moderadores y admins pueden modificar a otros jugadores.</p>' : ''}`;
}

function matchCard(j, ri, mi, m) {
  const canScore = S.can('scoreAny', j) || [...m.a, ...m.b].includes(ME);
  const team = (t, pts, win) => `<div class="team ${win ? 'win' : ''}">${t.map(id => `<span class="${id === ME ? 'meName' : ''}">${esc(first(id))} ${esc(P(id).name.split(' ')[1]?.[0] || '')}.</span>`).join('')}<b>${pts ?? '–'}</b></div>`;
  const [pa, pb] = m.score || [];
  return `<div class="match"><div class="court">Cancha ${m.court}${m.group ? ` · ${esc(m.group)}` : ''}</div>
    ${team(m.a, pa, m.score && pa > pb)}${team(m.b, pb, m.score && pb > pa)}
    ${j.status === 'en-juego' && canScore ? `<button class="btn sm ${m.score ? 'ghost' : ''}" data-a="score" data-j="${j.id}" data-r="${ri}" data-m="${mi}">${m.score ? 'Editar' : 'Anotar score'}</button>` : ''}</div>`;
}

function tabVivo(j) {
  const mod = S.can('rounds', j);
  if (j.status === 'abierta' || j.status === 'programada') return '<div class="card note">El Americano arranca el día de la jornada, después del check-in.</div>';
  const pending = S.pendingScores(j);
  const controls = mod ? `<div class="card mod"><b>🛠 Control del Americano</b>
      <p class="muted small">Partidos a 16 puntos · rondas de ~15 min · 1:30 h en total. El generador rota las parejas, evita repetir compañero y reparte los descansos.</p>
      <div class="row gap wrap">
        <button class="btn sm" data-a="round" data-j="${j.id}" ${pending || j.checkedIn.length < 4 ? 'disabled' : ''}>${j.rounds.length ? `Generar ronda ${j.rounds.length + 1}` : 'Generar ronda 1'}</button>
        ${j.rounds.length ? `<button class="btn sm ghost" data-a="close" data-j="${j.id}" ${pending ? 'disabled' : ''}>🏁 Cerrar jornada</button>` : ''}
      </div>${pending ? '<p class="small warnTxt">Faltan scores de la ronda actual.</p>' : ''}
      ${j.checkedIn.length < 4 ? '<p class="small warnTxt">Se necesitan al menos 4 jugadores con check-in.</p>' : ''}</div>`
    : (!j.rounds.length ? '<div class="card note">⏳ Esperando que el moderador genere la primera ronda.</div>' : '');
  const rounds = [...j.rounds].map((r, ri) => ({ r, ri })).reverse().map(({ r, ri }) => `
    <h3 class="sec">Ronda ${r.n}</h3><div class="matches">${r.matches.map((m, mi) => matchCard(j, ri, mi, m)).join('')}</div>
    ${r.resting.length ? `<p class="muted small">Descansan: ${r.resting.map(id => esc(first(id))).join(', ')}</p>` : ''}`).join('');
  return controls + rounds;
}

function standingsTable(j, withDelta) {
  const st = dayStandings(j);
  if (!st.length) return '<p class="muted">Todavía no hay scores.</p>';
  return `<table class="tbl"><thead><tr><th>#</th><th>Jugador</th><th>PJ</th><th>G</th><th>Pts</th>${withDelta ? '<th>Rating</th>' : ''}</tr></thead><tbody>
    ${st.map((r, i) => `<tr class="${r.id === ME ? 'meRow' : ''}"><td>${i === 0 ? '🍻' : i + 1}</td><td>${esc(P(r.id).name)}</td><td>${r.pj}</td><td>${r.won}</td><td><b>${r.pts}</b></td>
      ${withDelta ? `<td class="${j.deltas[r.id] >= 0 ? 'up' : 'down'}">${j.deltas[r.id] >= 0 ? '+' : ''}${j.deltas[r.id]}</td>` : ''}</tr>`).join('')}</tbody></table>`;
}

function tabTabla(j) {
  return `${standingsTable(j)}<button class="btn ghost block" data-a="shareTable" data-j="${j.id}">📲 Compartir tabla por WhatsApp</button>`;
}

function tabResultados(j) {
  return `<div class="card champ band"><span class="kicker">GANADOR DE LA JORNADA</span>
    <div class="row gap">${avatar(j.podium[0], 'big')}<div><h2>${esc(P(j.podium[0]).name)}</h2><p>Las cervezas 🍻 van por su cuenta</p></div></div></div>
    ${podium(j.podium)}
    ${j.rounds && j.rounds.length ? standingsTable(j, !!j.deltas) : '<p class="muted small">Detalle de partidos no disponible en los datos de ejemplo.</p>'}
    <button class="btn ghost block" data-a="shareTable" data-j="${j.id}">📲 Compartir resultados por WhatsApp</button>`;
}

function viewRanking() {
  const divs = [['all', 'Todas'], ['3', '4ta'], ['2', '5ta'], ['1', '6ta'], ['0', 'Iniciación']];
  const list = S.state.players.filter(p => ui.rankDiv === 'all' || String(LEVEL[p.category]) === ui.rankDiv).sort((a, b) => b.rating - a.rating);
  const near = p => { const lvl = LEVEL[p.category]; const up = [900, 1100, 1300][lvl]; return up && p.rating >= up - 25; };
  return `<h1 class="title">Ranking <span class="tag">Temporada 2026</span></h1>
  <div class="tabs scroll">${divs.map(([k, l]) => `<button class="${ui.rankDiv === k ? 'on' : ''}" data-a="rankDiv" data-d="${k}">${l}</button>`).join('')}</div>
  <ol class="rank">${list.map((p, i) => `<li class="${p.id === ME ? 'meRow' : ''}"><span class="n">${i + 1}</span>${avatar(p.id)}
    <a class="grow" href="#/perfil/${p.id}"><b>${esc(p.name)}</b><span class="row gap">${catChip(p.category)}${near(p) ? '<span class="chip hot">🔥 Cerca de subir</span>' : ''}</span></a>
    <div class="rt"><b>${p.rating}</b>${trend(p)}</div></li>`).join('')}</ol>
  ${rulesBox()}`;
}

function rulesBox() {
  return `<div class="card rules"><button class="row between linkish" data-a="rules"><b>¿Cómo funciona el ranking?</b><span>${ui.rules ? '▲' : '▼'}</span></button>
  ${ui.rules ? `<ul>
    <li><b>Entrada:</b> participas en cualquier evento y ya estás en el ranking, con un puntaje base según tu categoría.</li>
    <li><b>Ganas, sumas; pierdes, restas.</b> El margen cuenta: ganar 12-4 vale más que ganar 9-7.</li>
    <li><b>El rival importa:</b> ganarle a una pareja con más rating suma mucho más. Perder con una de menos rating resta más.</li>
    <li><b>Puntos individuales:</b> no dependes de un compañero fijo.</li>
    <li><b>Faltar no penaliza.</b></li>
    <li><b>Divisiones:</b> 2 jornadas seguidas sobre el umbral generan una solicitud de ascenso, y el admin la confirma. Iniciación &lt;900 · 6ta 900–1099 · 5ta 1100–1299 · 4ta ≥1300.</li>
  </ul><p class="muted small">Fórmula: Elo para dobles. Rating de la pareja = promedio. Δ = K × (puntos/16 − esperado). K = 40 en tus primeros 10 partidos y 24 después. Valores por confirmar con la liga.</p>` : ''}</div>`;
}

function viewPerfil(id = ME) {
  const p = P(id); if (!p) return '<p>Jugador no encontrado.</p>';
  const mine = id === ME;
  const myReqs = S.state.requests.filter(r => r.playerId === id);
  const pending = myReqs.find(r => r.status === 'pendiente');
  const pos = [...S.state.players].sort((a, b) => b.rating - a.rating).findIndex(x => x.id === id) + 1;
  return `${mine ? '' : '<a href="#/ranking" class="back">← Ranking</a>'}
  <div class="card profile band">${avatar(id, 'big')}<div><h2>${esc(p.name)}${mine ? ' <small class="muted">(tú)</small>' : ''}</h2>
    <div class="row gap">${catChip(p.category)}<span class="chip">${roleName[mine ? S.state.role : p.role]}</span></div>
    ${mine || S.can('manageList') ? `<p class="muted small">📱 ${esc(p.phone)}</p>` : ''}</div></div>
  <div class="stats"><div><b>${p.rating}</b><small>Rating</small></div><div><b>#${pos}</b><small>General</small></div><div><b>${p.matches}</b><small>Partidos</small></div><div><b>${p.jornadas}</b><small>Jornadas</small></div></div>
  <div class="card"><div class="row between"><b>Evolución</b>${trend(p)}</div>${spark(p.history)}<p class="muted small">Últimas ${p.history.length} jornadas</p></div>
  ${mine ? `<div class="card"><b>Categoría</b>
    ${pending ? `<p>⏳ Solicitud pendiente: <b>${esc(pending.from)} → ${esc(pending.to)}</b></p><p class="muted small">El admin la revisará.</p>`
    : `<form data-f="reqCat" class="form"><label class="field">Solicitar cambio a<select name="to">${CATEGORIES.filter(c => c !== p.category).map(c => `<option>${c}</option>`).join('')}</select></label>
      <label class="field">Motivo<input name="reason" maxlength="140" placeholder="Ej.: gané 3 de las últimas 4 jornadas" required></label>
      <button class="btn block">Enviar solicitud</button></form>`}
    ${myReqs.filter(r => r.status !== 'pendiente').map(r => `<p class="small muted">${r.status === 'aprobada' ? '✅' : '❌'} ${esc(r.from)} → ${esc(r.to)}</p>`).join('')}
  </div>` : ''}`;
}

function viewMas() {
  const links = [['#/perfil', '👤', 'Mi perfil'], ['#/torneos', '🏅', 'Torneos', 'Próximamente'], ['#/interliga', '⚔️', 'Interliga', 'Próximamente']];
  if (S.can('requests')) links.push(['#/admin', '🛠', 'Administración', `${S.state.requests.filter(r => r.status === 'pendiente').length} pendientes`]);
  return `<h1 class="title">Más</h1>
  <div class="menu">${links.map(([h, i, l, s]) => `<a class="card row gap" href="${h}"><span class="mi">${i}</span><b class="grow">${l}</b>${s ? `<small class="muted">${s}</small>` : ''}<span>›</span></a>`).join('')}</div>
  ${rulesBox()}
  <div class="card note small"><b>Sobre esta demo</b><br>Es un prototipo con datos inventados. Usa el selector <b>"Ver como"</b> arriba para probar cada rol: Jugador, Moderador o Admin. Los cambios se guardan en este dispositivo.
  <button class="btn sm ghost block" data-a="reset">↺ Reiniciar demo</button></div>`;
}

function viewAdmin(sub) {
  if (!S.can('requests')) return `<div class="card note">🔒 Esta sección es solo para admins. Cambia a <b>"Ver como: Admin"</b> arriba.</div>`;
  const pend = S.state.requests.filter(r => r.status === 'pendiente');
  return `<h1 class="title">Administración</h1>
  <h3 class="sec">Solicitudes de categoría <span class="muted">${pend.length}</span></h3>
  ${pend.length ? pend.map(r => `<div class="card req"><div class="row gap">${avatar(r.playerId)}<div class="grow"><b>${esc(P(r.playerId).name)}</b><small>${esc(r.from)} → <b>${esc(r.to)}</b></small></div>${r.auto ? '<span class="chip hot">Auto</span>' : ''}</div>
    <p class="small">“${esc(r.reason)}”</p><p class="muted small">Rating actual: ${P(r.playerId).rating}</p>
    <div class="row gap"><button class="btn sm" data-a="approve" data-r="${r.id}">Aprobar</button><button class="btn sm ghost" data-a="reject" data-r="${r.id}">Rechazar</button></div></div>`).join('')
    : '<p class="muted small">No hay solicitudes pendientes.</p>'}

  <h3 class="sec" id="nueva">Crear jornada</h3>
  <form class="card form" data-f="newJ">
    <label class="field">Fecha<input type="date" name="date" value="2026-12-23" min="2026-12-12" required></label>
    <label class="field">Sede<select name="venue">${Object.entries(VENUES).map(([k, v]) => `<option value="${k}">${v.name} · ${v.time}</option>`).join('')}</select></label>
    <div class="grid2"><label class="field">Canchas<input type="number" name="courts" value="6" min="1" max="8"></label>
    <label class="field">Precio (RD$)<input type="number" name="price" value="1200" step="100"></label></div>
    <label class="field">Modo<select name="mode">${Object.entries(MODE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <button class="btn block">Crear y abrir registro</button></form>

  <h3 class="sec">Roles</h3>
  <ul class="plist">${S.state.players.map(p => `<li>${avatar(p.id)}<div class="grow"><b>${esc(p.name)}</b>${catChip(p.category)}</div>
    <select data-c="setRole" data-p="${p.id}" ${p.id === ME ? 'disabled' : ''}>${['player', 'mod', 'admin'].map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${roleName[r]}</option>`).join('')}</select></li>`).join('')}</ul>`;
}

function soon(title, body) {
  return `<a href="#/mas" class="back">← Más</a><div class="soon">PRÓXIMAMENTE</div><h1 class="title">${title}</h1>${body}`;
}
function viewTorneos() {
  const pairs = [['p01', 'p02'], ['p03', 'p04'], ['p05', 'p06'], ['p07', 'p09'], ['p10', 'p11'], ['p12', 'p25'], ['p13', 'p14'], ['p08', 'p15']];
  const pn = pr => pr.map(id => esc(first(id))).join(' / ');
  return soon('Torneo Navidad · 4ta y 5ta', `<p class="muted">Parejas fijas · cuadro eliminatorio · ${money(2500)} por persona</p>
  <div class="bracket"><div class="col"><small>Cuartos</small>${[0, 2, 4, 6].map(i => `<div class="bm"><span>${pn(pairs[i])}</span><span>${pn(pairs[i + 1])}</span></div>`).join('')}</div>
  <div class="col"><small>Semis</small><div class="bm"><span>Ganador C1</span><span>Ganador C2</span></div><div class="bm"><span>Ganador C3</span><span>Ganador C4</span></div></div>
  <div class="col"><small>Final</small><div class="bm gold"><span>🏆</span><span>?</span></div></div></div>
  <button class="btn block" disabled>Inscribir mi pareja · pronto</button>`);
}
function viewInterliga() {
  const ids = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10'];
  return soon('Interliga', `<div class="card vs band"><div>${logo(48)}<b>ALL IN</b></div><h2>0 – 0</h2><div><span class="rival">LI</span><b>Liga Invitada</b></div></div>
  <h3 class="sec">El equipo ALL IN · 4ta y 5ta Masculino</h3>
  <ol class="plist">${[0, 2, 4, 6, 8].map((i, k) => `<li><span class="n">${String(k + 1).padStart(2, '0')}</span><div class="grow"><b>${esc(P(ids[i]).name)} / ${esc(P(ids[i + 1]).name)}</b></div><span class="muted">vs ?</span></li>`).join('')}</ol>`);
}

function sheet() {
  if (!ui.sheet) return '';
  return `<div class="overlay" data-a="closeSheet"><div class="sheet" data-stop><div class="row between"><h3>Notificaciones</h3><button class="linkish" data-a="closeSheet">Cerrar</button></div>
    ${S.state.notifications.map(n => `<div class="notif ${n.read ? '' : 'unread'}">${esc(n.text)}</div>`).join('')}
    <p class="muted small">🔜 Próximamente: push al celular y mensajes automáticos por WhatsApp.</p></div></div>`;
}

function modal() {
  if (!ui.modal) return '';
  const { j, r, m, a } = ui.modal; const match = S.jornada(j).rounds[r].matches[m];
  const names = t => t.map(id => esc(first(id))).join(' / ');
  return `<div class="overlay" data-a="closeModal"><div class="sheet" data-stop><h3>Score · Cancha ${match.court}</h3>
    <p class="muted small">Partido a 16 puntos: el total siempre suma 16.</p>
    <div class="scorer"><div><small>${names(match.a)}</small><b>${a}</b></div><span>–</span><div><small>${names(match.b)}</small><b>${16 - a}</b></div></div>
    <div class="row gap center"><button class="btn" data-a="sc" data-d="-1">− A</button><button class="btn" data-a="sc" data-d="1">+ A</button></div>
    <input type="range" min="0" max="16" value="${a}" data-c="scRange" class="range">
    <button class="btn block" data-a="saveScore">Guardar score</button></div></div>`;
}

// ---------- Router ----------
function route() {
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
  const [r, arg] = parts;
  const views = { '': viewHome, calendario: viewCalendar, jornada: () => viewJornada(arg), ranking: viewRanking,
    perfil: () => viewPerfil(arg), mas: viewMas, admin: () => viewAdmin(arg), torneos: viewTorneos, interliga: viewInterliga };
  return { r, html: (views[r] || viewHome)() };
}

export function render() {
  const { r, html } = route();
  $app.innerHTML = `${header()}<main>${html}</main>${nav(r)}${sheet()}${modal()}${ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : ''}`;
}

// ---------- Acciones ----------
const J = d => S.jornada(d.j);
const actions = {
  tab: d => { ui.tab[d.j] = d.t; },
  rankDiv: d => { ui.rankDiv = d.d; },
  rules: () => { ui.rules = !ui.rules; },
  signUp: d => { const j = J(d); S.signUp(j); toast(j.registered.includes(ME) ? '✓ ¡Anotado!' : 'Estás en la lista de espera'); },
  cancel: d => { if (confirm('¿Liberar tu cupo para que otro pueda jugar?')) { S.cancel(J(d)); toast('Cupo liberado'); } },
  checkin: d => { S.toggle(J(d), 'checkedIn', ME); toast('📍 Check-in listo'); },
  checkInAll: d => S.checkInAll(J(d)),
  togglePaid: d => S.toggle(J(d), 'paid', d.p),
  remove: d => { if (confirm(`¿Quitar a ${P(d.p).name} de la lista?`)) S.cancel(J(d), d.p); },
  round: d => { S.generateRound(J(d)); ui.tab[d.j] = 'vivo'; },
  score: d => { const s = J(d).rounds[d.r].matches[d.m].score; ui.modal = { j: d.j, r: +d.r, m: +d.m, a: s ? s[0] : 8 }; },
  sc: d => { ui.modal.a = Math.max(0, Math.min(16, ui.modal.a + +d.d)); },
  saveScore: () => { const { j, r, m, a } = ui.modal; S.setScore(S.jornada(j), r, m, a); ui.modal = null; },
  closeModal: () => { ui.modal = null; },
  close: d => { if (confirm('¿Cerrar la jornada y actualizar el ranking?')) { S.closeJornada(J(d)); ui.tab[d.j] = 'res'; } },
  openSheet: () => { ui.sheet = true; setTimeout(() => { S.state.notifications.forEach(n => (n.read = true)); S.save(); }, 50); },
  closeSheet: () => { ui.sheet = false; },
  approve: d => { S.resolveRequest(d.r, true); toast('Categoría actualizada'); },
  reject: d => S.resolveRequest(d.r, false),
  reset: () => { if (confirm('¿Reiniciar todos los datos de la demo?')) { S.reset(); location.hash = '#/'; } },
  shareList: d => {
    const j = J(d);
    shareWA(`🎾 *ALL IN PADEL LEAGUE*\n${S.fmtDate(j.date)} · ${VENUES[j.venue].name} · ${VENUES[j.venue].time}\n\n*Inscritos (${j.registered.length}/${S.capacity(j)})*\n` +
      j.registered.map((id, i) => `${i + 1}. ${P(id).name} – ${P(id).category}`).join('\n') +
      (j.waitlist.length ? `\n\n*Lista de espera*\n` + j.waitlist.map((id, i) => `${i + 1}. ${P(id).name}`).join('\n') : '') + `\n\n👉 Anótate en la app`);
  },
  shareTable: d => {
    const j = J(d); const st = dayStandings(j);
    const lines = st.length ? st.slice(0, 10).map((r, i) => `${i === 0 ? '🍻' : i + 1 + '.'} ${P(r.id).name} – ${r.pts} pts`)
      : (j.podium || []).map((id, i) => `${['🥇', '🥈', '🥉'][i]} ${P(id).name}`);
    shareWA(`🏆 *Resultados ALL IN* · ${S.fmtDate(j.date)} · ${VENUES[j.venue].short}\n\n${lines.join('\n')}\n\n¡Nos vemos en la próxima! 🎾`);
  },
  shareCal: () => shareWA('📅 *Calendario ALL IN · Diciembre 2026*\n\n' + S.state.jornadas.filter(j => j.status !== 'cerrada')
    .map(j => `• ${S.fmtDate(j.date)} – ${VENUES[j.venue].name} (${VENUES[j.venue].time})`).join('\n')),
};

const changes = {
  role: (el) => { S.state.role = el.value; S.save(); toast(`Ahora ves la app como ${roleName[el.value]}`); },
  dayMod: (el) => { S.jornada(el.dataset.j).dayMod = el.value || null; S.save(); },
  setRole: (el) => S.setRole(el.dataset.p, el.value),
  scRange: (el) => { ui.modal.a = +el.value; },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  if (el.classList.contains('overlay') && e.target.closest('[data-stop]')) return;
  e.preventDefault();
  actions[el.dataset.a]?.(el.dataset);
  render();
});
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el) { changes[el.dataset.c](el); render(); } });
// Mientras se arrastra el slider solo se actualizan los números, sin re-render (no se pierde el arrastre)
document.addEventListener('input', e => {
  if (e.target.dataset.c !== 'scRange') return;
  changes.scRange(e.target);
  const b = document.querySelectorAll('.scorer b'); b[0].textContent = ui.modal.a; b[1].textContent = 16 - ui.modal.a;
});
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault(); const d = Object.fromEntries(new FormData(f));
  if (f.dataset.f === 'reqCat') { S.requestCategory(d.to, d.reason.trim()); toast('Solicitud enviada al admin'); }
  if (f.dataset.f === 'newJ') { const id = S.createJornada(d); location.hash = '#/jornada/' + id; toast('Jornada creada'); }
  render();
});
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
render();
