// Vistas, router (hash) y acciones de la UI.
// Dirección de diseño (pasada unslop): cancha de noche, chrome sobrio, un solo acento lima.
// Momentos: los partidos dibujados como canchas y el podio del ranking. Firma: la barra de 16 puntos.
import * as S from './store.js';
import { ME, VENUES, CAL_MARKS, CATEGORIES, LEVEL, DEMO_NOW } from './data.js';
import { dayStandings, parseList } from './logic.js';
import { icon } from './icons.js';

const ui = { tab: {}, rankDiv: 'all', modal: null, sheet: false, rules: false, toast: null, imp: null };
const $app = document.getElementById('app');

// ---------- Helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = id => S.player(id);
const first = id => P(id).name.split(' ')[0];
const short = id => { const [a, b] = P(id).name.split(' '); return `${a} ${b ? b[0] + '.' : ''}`; };
const initials = n => n.split(' ').slice(0, 2).map(w => w[0]).join('');
const avatar = (id, cls = '') => `<span class="av ${cls} ${id === ME ? 'me' : ''}">${esc(initials(P(id).name))}</span>`;
const catShort = c => c.replace(' (Mixto)', '').replace(' Masculino', ' M').replace(' Femenino', ' F');
const cat = c => `<span class="cat"><i class="dot lv${LEVEL[c]}"></i>${esc(catShort(c))}</span>`;
const money = n => 'RD$' + n.toLocaleString('en-US');
const roleName = { player: 'Jugador', mod: 'Moderador', admin: 'Admin' };
const STATUS = { abierta: ['Registro abierto', 'ok'], programada: ['Próximamente', ''], checkin: ['Check-in abierto', 'live'],
  'en-juego': ['En juego', 'live'], cerrada: ['Cerrada', ''] };
const MODE = { revuelto: 'Todos revueltos', 'por-categoria': 'Por categoría', turnos: 'Por turnos' };
const status = j => `<span class="status ${STATUS[j.status][1]}"><i></i>${STATUS[j.status][0]}</span>`;
// "Hoy" es el día de la demo, o el de la lista importada
const today = () => S.state.today || DEMO_NOW.slice(0, 10);
const jtime = j => j.time || VENUES[j.venue].time;
const LONG_DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const LONG_MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const longDate = iso => { const d = new Date(iso + 'T12:00'); return `${LONG_DAYS[d.getDay()]} ${d.getDate()} de ${LONG_MONTHS[d.getMonth()]}`; };
const cap = s => s[0].toUpperCase() + s.slice(1);

export function logo(size = 32) {
  const dots = (n, r, s) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return `<circle cx="${(32 + r * Math.cos(a)).toFixed(2)}" cy="${(32 + r * Math.sin(a)).toFixed(2)}" r="${s}"/>`;
  }).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <g fill="#ECEFE6">${dots(12, 17, 3.1)}${dots(16, 23.5, 2.3)}${dots(20, 29, 1.6)}</g>
    <circle cx="32" cy="32" r="10.5" fill="#C5DC2A"/>
    <path d="M26 24.5c3 4 3 11 0 15M38 24.5c-3 4-3 11 0 15" stroke="#ECEFE6" stroke-width="1.4" fill="none"/></svg>`;
}

// Firma: la barra de 16 puntos. Cada marca es un punto del partido.
function ticks(a, { win = null, avg = false } = {}) {
  const n = Math.round(a);
  return `<span class="ticks ${avg ? 'avg' : ''}" aria-label="${a} de 16">${Array.from({ length: 16 }, (_, i) =>
    `<i class="${i < n ? (win === false ? 'b' : 'a') : ''}${i === 7 ? ' mid' : ''}"></i>`).join('')}</span>`;
}

function chart(values) {
  const w = 320, h = 120, pad = 8, padL = 40;
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(20, max - min);
  const lo = min - span * 0.15, hi = max + span * 0.15;
  const x = i => padL + (i / (values.length - 1)) * (w - padL - pad);
  const y = v => h - ((v - lo) / (hi - lo)) * h;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const grid = [hi - (hi - lo) * 0.2, (hi + lo) / 2, lo + (hi - lo) * 0.2];
  const lx = x(values.length - 1), ly = y(values[values.length - 1]);
  return `<div class="chart"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    ${grid.map(g => `<line x1="${padL}" x2="${w}" y1="${y(g)}" y2="${y(g)}" class="gl"/>`).join('')}
    <path d="${d} L${lx},${h} L${x(0)},${h} Z" class="area"/>
    <path d="${d}" class="ln"/><circle cx="${lx}" cy="${ly}" r="4" class="pt"/></svg>
    <div class="axis">${grid.map(g => `<span style="top:${(y(g) / h * 100).toFixed(1)}%">${Math.round(g)}</span>`).join('')}</div></div>`;
}

function delta(p, ref = '') {
  const h = p.history; const d = h[h.length - 1] - h[h.length - 2];
  const v = d > 0 ? `<span class="pos">+${d}</span>` : d < 0 ? `<span class="neg">−${-d}</span>` : '<span>0</span>';
  return `<span class="mono delta">${v}${ref ? ` <span class="muted">${ref}</span>` : ''}</span>`;
}

function shareWA(text) { window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank'); }
function toast(msg) { ui.toast = msg; render(); setTimeout(() => { ui.toast = null; render(); }, 2200); }

// ---------- Layout ----------
function header() {
  const unread = S.state.notifications.filter(n => !n.read).length;
  return `<header class="top">
    <a href="#/" class="brand" aria-label="Inicio">${logo(32)}<span class="wm"><b>ALL IN PADEL</b><i>LEAGUE</i></span></a>
    <div class="top-r">
      <label class="role"><span>Ver como</span>
        <select data-c="role">${['player', 'mod', 'admin'].map(r => `<option value="${r}" ${S.state.role === r ? 'selected' : ''}>${roleName[r]}</option>`).join('')}</select>
      </label>
      <button class="iconbtn" data-a="openSheet" aria-label="Notificaciones">${icon('bell', 18)}${unread ? `<b class="badge">${unread}</b>` : ''}</button>
    </div></header>`;
}

function nav(route) {
  const items = [['', 'home', 'Inicio'], ['calendario', 'calendar', 'Calendario'], ['jornada/' + S.todayJornada().id, 'court', 'Hoy'], ['ranking', 'trophy', 'Ranking'], ['mas', 'menu', 'Más']];
  return `<nav class="bottom">${items.map(([r, i, l]) => `<a href="#/${r}" class="${route === r.split('/')[0] ? 'on' : ''}">${icon(i, 20)}<span>${l}</span></a>`).join('')}</nav>`;
}

const pageHead = (title, meta = '') => `<div class="phead"><h1>${title}</h1>${meta ? `<span class="meta">${meta}</span>` : ''}</div>`;

// ---------- Vistas ----------
function viewHome() {
  const m = S.me(), j = S.todayJornada(), nd = new Date(today() + 'T12:00');
  const upcoming = S.state.jornadas.filter(x => x.date > today() && x.status !== 'cerrada');
  const last = [...S.state.jornadas].reverse().find(x => x.status === 'cerrada');
  const inToday = j.registered.includes(ME), checked = j.checkedIn.includes(ME);
  const pos = [...S.state.players].sort((a, b) => b.rating - a.rating).findIndex(x => x.id === ME) + 1;
  return `
  ${pageHead(`${cap(LONG_DAYS[nd.getDay()])} ${nd.getDate()} <span class="dim">de ${LONG_MONTHS[nd.getMonth()]}</span>`, `<a href="#/perfil" class="mystat">${cat(m.category)}<b class="num">${m.rating}</b><span class="mono muted">#${pos} general</span></a>`)}

  <a class="card today" href="#/jornada/${j.id}">
    <div class="row between"><span class="eyebrow">Hoy · ${jtime(j)}</span>${status(j)}</div>
    <h2 class="id">${VENUES[j.venue].name}</h2>
    <p class="sec-t">Americano a 16 puntos · ${j.registered.length} de ${S.capacity(j)} jugadores · ${j.courts} canchas</p>
    ${courtsStrip(j)}
    <div class="row between">${inToday
      ? (checked ? `<span class="state ok">${icon('check')}Check-in hecho</span>` : `<span class="state warn">${icon('pin')}Falta tu check-in</span>`)
      : '<span class="state">No estás inscrito</span>'}
      <span class="link">Ver jornada ${icon('right')}</span></div>
  </a>

  ${upcoming.length ? `<section><h3 class="sh">Próximas jornadas</h3><div class="stack">${upcoming.map(jornadaRow).join('')}</div></section>` : ''}

  ${last ? `<section><h3 class="sh">Última jornada</h3>
  <a class="card" href="#/jornada/${last.id}"><div class="row between"><span>${cap(S.fmtDate(last.date))} · ${VENUES[last.venue].short}</span><span class="link">Resultados ${icon('right')}</span></div>
    ${podium(last.podium)}</a></section>` : ''}

  <section><h3 class="sh">Otros eventos</h3><div class="stack">
    <a class="card rowlink" href="#/torneos">${icon('medal', 18)}<span class="grow"><b>Torneo de Navidad</b><small class="muted">4ta y 5ta · parejas fijas</small></span><span class="soon-tag">Pronto</span>${icon('right')}</a>
    <a class="card rowlink" href="#/interliga">${icon('swords', 18)}<span class="grow"><b>Interliga</b><small class="muted">ALL IN contra Liga Invitada</small></span><span class="soon-tag">Pronto</span>${icon('right')}</a>
  </div></section>`;
}

// Mini mapa de las canchas del día: cada cancha se llena según cuántos jugadores hay
function courtsStrip(j) {
  const full = Math.floor(j.registered.length / 4);
  return `<div class="courts">${Array.from({ length: j.courts }, (_, i) => `<span class="mc ${i < full ? 'on' : ''}"><i></i></span>`).join('')}</div>`;
}

function jornadaRow(j) {
  const inIt = j.registered.includes(ME), wait = j.waitlist.includes(ME);
  const pct = Math.min(100, (j.registered.length / S.capacity(j)) * 100);
  let btn = '';
  if (j.status === 'abierta') btn = inIt ? `<span class="state ok">${icon('check')}Inscrito</span>` : wait ? `<span class="state warn">${icon('clock')}En espera</span>`
    : `<button class="btn sm" data-a="signUp" data-j="${j.id}">${j.registered.length >= S.capacity(j) ? 'Lista de espera' : 'Anotarme'}</button>`;
  else if (j.status === 'programada') btn = `<span class="state">Abre ${esc((j.opens || 'pronto').replace('Jue', 'jue'))}</span>`;
  const d = new Date(j.date + 'T12:00');
  return `<div class="card jrow"><a href="#/jornada/${j.id}" class="jlink">
      <span class="date"><b class="num">${d.getDate()}</b><small>${S.fmtDate(j.date).split(' ')[0]}</small><i class="vbar v-${j.venue}"></i></span>
      <span class="grow"><b>${VENUES[j.venue].name}</b><small class="muted">${jtime(j)} · ${MODE[j.mode]}</small>
      <span class="cap"><span class="bar"><i style="width:${pct}%"></i></span><small class="mono muted">${j.registered.length}/${S.capacity(j)}</small></span></span></a>${btn}</div>`;
}

function podium(ids = []) {
  const order = [1, 0, 2].filter(i => ids[i]);
  return `<div class="podium">${order.map(i => `<div class="pd p${i + 1}">${avatar(ids[i])}<small>${esc(first(ids[i]))}</small><span class="step"><b class="num">${i + 1}</b></span></div>`).join('')}</div>`;
}

function viewCalendar() {
  const firstDay = new Date('2026-12-01T12:00'), offset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<div class="cell empty"></div>');
  for (let d = 1; d <= 31; d++) {
    const iso = `2026-12-${String(d).padStart(2, '0')}`;
    const j = S.state.jornadas.find(x => x.date === iso), mark = CAL_MARKS[iso];
    const lbl = j ? jtime(j).replace(':00', '') : mark === 'sin' ? 'Sin liga' : mark === 'confirmar' ? 'Por confirmar' : mark === 'feriado' ? 'Feriado' : '';
    const cls = j ? 'has v-' + j.venue : mark ? 'm-' + mark : '';
    const inner = `<b class="num">${d}</b><small>${lbl}${j && j.registered.includes(ME) ? `<em>${icon('check', 10)}</em>` : ''}</small>`;
    const t = iso === today() ? 'today' : '', past = iso < today() ? 'past' : '';
    cells.push(j ? `<a class="cell ${cls} ${t} ${past}" href="#/jornada/${j.id}">${inner}</a>` : `<div class="cell ${cls} ${t} ${past}">${inner}</div>`);
  }
  return `${pageHead('Calendario', 'Diciembre 2026')}
  <div class="cal"><div class="dow">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span>${d}</span>`).join('')}</div>
  <div class="days">${cells.join('')}</div></div>
  <div class="legend"><span><i class="sw v-house"></i>Pádel House</span><span><i class="sw v-warehouse"></i>Pádel Warehouse</span><span><i class="sw m-confirmar"></i>Por confirmar</span><span><i class="sw m-sin"></i>Sin liga</span></div>
  <div class="stack">${Object.values(VENUES).map(v => `<div class="card venue"><i class="vbar v-${v.color}"></i><span class="grow"><b>${v.name}</b><small class="muted">${v.days}</small></span><span class="num">${v.time}</span></div>`).join('')}</div>
  <div class="actions">${S.can('createJornada') ? `<a class="btn" href="#/admin">${icon('plus')}Crear jornada</a>` : ''}
  <button class="btn ghost" data-a="shareCal">${icon('share')}Compartir por WhatsApp</button></div>`;
}

function viewJornada(id) {
  const j = S.jornada(id);
  if (!j) return '<p>Jornada no encontrada</p>';
  const tabs = j.status === 'cerrada' ? [['res', 'Resultados'], ['lista', 'Inscritos']]
    : [['lista', 'Inscritos'], ['vivo', 'En vivo'], ['tabla', 'Tabla del día']];
  const tab = ui.tab[id] || tabs[0][0];
  const v = VENUES[j.venue];
  return `<a href="#/calendario" class="back">${icon('back')}Calendario</a>
  <div class="card jhead">
    <div class="row between"><span class="eyebrow">${cap(longDate(j.date))} · ${jtime(j)}</span>${status(j)}</div>
    <h2 class="id">${v.name}</h2>
    <div class="facts"><span>${icon('grid')}${j.courts} canchas</span><span>${icon('users')}<span><b class="num">${j.registered.length}</b>/${S.capacity(j)}</span></span><span>${icon('cash')}${money(j.price)}</span><span>${icon('shuffle')}${MODE[j.mode]}</span></div>
    ${j.dayMod ? `<p class="muted small">Moderador del día: ${esc(P(j.dayMod).name)}</p>` : ''}
  </div>
  <div class="seg">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-a="tab" data-j="${id}" data-t="${k}">${l}</button>`).join('')}</div>
  ${tab === 'lista' ? tabLista(j) : tab === 'vivo' ? tabVivo(j) : tab === 'tabla' ? tabTabla(j) : tabResultados(j)}`;
}

function tabLista(j) {
  const mod = S.can('manageList', j), inIt = j.registered.includes(ME), wait = j.waitlist.includes(ME);
  const open = ['abierta', 'checkin'].includes(j.status);
  let mine = '';
  if (j.status === 'programada') mine = `<div class="card note">${icon('clock')}<span>El registro abre el ${esc(j.opens.replace('Jue', 'jueves'))}. Te avisamos cuando abra</span></div>`;
  else if (open) mine = `<div class="card mine">
      ${inIt ? `<div class="row between"><span class="state ok">${icon('check')}Estás inscrito</span><button class="btn sm ghost" data-a="cancel" data-j="${j.id}">Liberar cupo</button></div>
        ${j.status === 'checkin' ? (j.checkedIn.includes(ME) ? `<span class="state ok">${icon('pin')}Check-in hecho</span>`
          : `<button class="btn" data-a="checkin" data-j="${j.id}">${icon('pin')}Hacer check-in</button>`) : ''}
        <div class="row between line"><span class="muted">Tu pago</span>${j.paid.includes(ME) ? `<span class="state ok">${icon('check')}Pagado</span>` : `<span class="state warn">${icon('clock')}Pendiente</span>`}</div>
        <button class="btn ghost" disabled>${icon('cash')}Pagar en línea · próximamente</button>`
      : wait ? `<div class="row between"><span class="state warn">${icon('clock')}En lista de espera, posición ${j.waitlist.indexOf(ME) + 1}</span><button class="btn sm ghost" data-a="cancel" data-j="${j.id}">Salir</button></div>`
      : `<button class="btn" data-a="signUp" data-j="${j.id}">${j.registered.length >= S.capacity(j) ? 'Entrar a la lista de espera' : 'Anotarme'}</button>`}
    </div>`;
  const paidN = j.registered.filter(id => j.paid.includes(id)).length;
  const modBox = mod && j.status !== 'cerrada' ? `<div class="card panel">
      <div class="row between"><span class="ptitle">${icon('shield')}Moderación</span><span class="muted small">${roleName[S.state.role]}</span></div>
      <div class="kv"><span>Cobrado</span><span><b class="num">${money(paidN * j.price)}</b> <span class="muted num">de ${money(j.registered.length * j.price)}</span></span></div>
      <div class="kv"><span>Check-in</span><b class="num">${j.checkedIn.length} de ${j.registered.length}</b></div>
      <div class="row gap wrap">${j.status === 'checkin' ? `<button class="btn sm" data-a="checkInAll" data-j="${j.id}">Check-in de todos</button>` : ''}
      <button class="btn sm ghost" data-a="shareList" data-j="${j.id}">${icon('share')}Compartir lista</button></div>
      ${S.can('roles') ? `<label class="field"><span>Moderador del día</span><select data-c="dayMod" data-j="${j.id}"><option value="">Ninguno</option>${j.registered.map(id => `<option value="${id}" ${j.dayMod === id ? 'selected' : ''}>${esc(P(id).name)}</option>`).join('')}</select></label>` : ''}
    </div>` : '';
  const live = !['abierta', 'programada'].includes(j.status);
  const row = (id, i, wl) => `<li class="${id === ME ? 'me' : ''}"><span class="n num">${i + 1}</span>${avatar(id)}
      <a class="grow" href="#/perfil/${id}"><b>${esc(P(id).name)}</b>${cat(P(id).category)}</a>
      ${!wl && live ? `<span class="flag ${j.checkedIn.includes(id) ? 'on' : ''}" title="Check-in">${icon('pin')}</span>` : ''}
      ${!wl && mod ? `<button class="pay ${j.paid.includes(id) ? 'on' : ''}" data-a="togglePaid" data-j="${j.id}" data-p="${id}">${j.paid.includes(id) ? 'Pagó' : 'Debe'}</button>` : ''}
      ${mod && j.status !== 'cerrada' ? `<button class="iconbtn sm" data-a="remove" data-j="${j.id}" data-p="${id}" aria-label="Quitar">${icon('x')}</button>` : ''}</li>`;
  return `${mine}${modBox}
    <section><h3 class="sh">Inscritos <span class="meta mono">${j.registered.length}/${S.capacity(j)}</span></h3>
    ${j.registered.length ? `<ol class="list">${j.registered.map((id, i) => row(id, i)).join('')}</ol>` : '<p class="muted">Nadie inscrito todavía</p>'}</section>
    <section><h3 class="sh">Lista de espera <span class="meta mono">${j.waitlist.length}</span></h3>
    ${j.waitlist.length ? `<ol class="list">${j.waitlist.map((id, i) => row(id, i, true)).join('')}</ol>` : '<p class="muted small">Vacía. Si alguien cancela, el primero en espera sube solo</p>'}</section>
    ${!mod ? '<p class="muted small">Solo moderadores y admins pueden modificar a otros jugadores</p>' : ''}`;
}

// Momento 1: cada partido es una cancha vista desde arriba
function matchCard(j, ri, mi, m) {
  const canScore = j.status === 'en-juego' && (S.can('scoreAny', j) || [...m.a, ...m.b].includes(ME));
  const [pa, pb] = m.score || [];
  const side = (t, pts, win, cls) => `<div class="side ${cls} ${win ? 'win' : ''} ${m.score && !win ? 'lose' : ''}">
      <span class="names">${t.map(id => `<span class="${id === ME ? 'meName' : ''}">${esc(short(id))}</span>`).join('')}</span>
      <b class="pts num">${pts ?? ''}</b></div>`;
  return `<div class="match">
    <div class="row between mhead"><span>Cancha ${m.court}${m.group ? ` · ${esc(m.group)}` : ''}</span>${m.score ? ticks(pa, { win: pa >= pb }) : '<span class="muted small">Sin score</span>'}</div>
    <div class="court">${side(m.a, pa, m.score && pa > pb, 'sa')}<i class="net"></i>${side(m.b, pb, m.score && pb > pa, 'sb')}</div>
    ${canScore ? `<button class="btn sm ${m.score ? 'ghost' : ''}" data-a="score" data-j="${j.id}" data-r="${ri}" data-m="${mi}">${m.score ? 'Editar score' : 'Anotar score'}</button>` : ''}</div>`;
}

function tabVivo(j) {
  const mod = S.can('rounds', j);
  if (j.status === 'abierta' || j.status === 'programada') return `<div class="card note">${icon('clock')}<span>El Americano arranca el día de la jornada, después del check-in</span></div>`;
  const pending = S.pendingScores(j);
  const controls = mod ? `<div class="card panel"><span class="ptitle">${icon('shield')}Control del Americano</span>
      <p class="muted small">Partidos a 16 puntos, rondas de unos 15 minutos y 1:30 h en total. El generador rota las parejas, evita repetir compañero y reparte los descansos</p>
      <div class="row gap wrap">
        <button class="btn sm" data-a="round" data-j="${j.id}" ${pending || j.checkedIn.length < 4 ? 'disabled' : ''}>${icon('play')}Generar ronda ${j.rounds.length + 1}</button>
        ${j.rounds.length ? `<button class="btn sm ghost" data-a="close" data-j="${j.id}" ${pending ? 'disabled' : ''}>${icon('flag')}Cerrar jornada</button>` : ''}
      </div>${pending ? '<p class="small warnTxt">Faltan scores de la ronda actual</p>' : ''}
      ${j.checkedIn.length < 4 ? '<p class="small warnTxt">Se necesitan al menos 4 jugadores con check-in</p>' : ''}</div>`
    : (!j.rounds.length ? `<div class="card note">${icon('clock')}<span>Esperando que el moderador genere la primera ronda</span></div>` : '');
  const rounds = j.rounds.map((r, ri) => ({ r, ri })).reverse().map(({ r, ri }) => `
    <section><h3 class="sh">Ronda ${r.n}${ri === j.rounds.length - 1 && j.status === 'en-juego' ? ' <span class="status live"><i></i>En curso</span>' : ''}</h3>
    <div class="matches">${r.matches.map((m, mi) => matchCard(j, ri, mi, m)).join('')}</div>
    ${r.resting.length ? `<p class="muted small">Descansan: ${r.resting.map(id => esc(first(id))).join(', ')}</p>` : ''}</section>`).join('');
  return controls + rounds;
}

function standingsTable(j, withDelta) {
  const st = dayStandings(j);
  if (!st.length) return '<p class="muted">Todavía no hay scores</p>';
  return `<div class="card flush"><table class="tbl"><thead><tr><th></th><th>Jugador</th><th class="r">PJ</th><th class="r">G</th><th class="r">Pts</th><th class="hide-s">Promedio de 16</th>${withDelta ? '<th class="r">Rating</th>' : ''}</tr></thead><tbody>
    ${st.map((r, i) => `<tr class="${r.id === ME ? 'me' : ''} ${i === 0 ? 'lead' : ''}"><td class="num muted">${i + 1}</td><td>${esc(P(r.id).name)}</td><td class="r num">${r.pj}</td><td class="r num">${r.won}</td><td class="r num"><b>${r.pts}</b></td>
      <td class="hide-s">${ticks(r.pts / r.pj, { avg: true })}</td>
      ${withDelta ? `<td class="r num ${j.deltas[r.id] >= 0 ? 'pos' : 'neg'}">${j.deltas[r.id] >= 0 ? '+' : '−'}${Math.abs(j.deltas[r.id])}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}

function tabTabla(j) {
  return `${standingsTable(j)}<button class="btn ghost" data-a="shareTable" data-j="${j.id}">${icon('share')}Compartir tabla por WhatsApp</button>`;
}

function tabResultados(j) {
  return `<div class="card champ"><span class="eyebrow">Ganador de la jornada</span>
    <div class="row gap">${avatar(j.podium[0], 'big lead')}<div><h2 class="id">${esc(P(j.podium[0]).name)}</h2><p class="muted">Las cervezas van por su cuenta 🍻</p></div></div>
    ${podium(j.podium)}</div>
    ${j.rounds && j.rounds.length ? standingsTable(j, !!j.deltas) : '<p class="muted small">El detalle de partidos no está en los datos de ejemplo</p>'}
    <button class="btn ghost" data-a="shareTable" data-j="${j.id}">${icon('share')}Compartir resultados por WhatsApp</button>`;
}

// Momento 2: podio y lista del ranking
function viewRanking() {
  const divs = [['all', 'Todas'], ['3', '4ta'], ['2', '5ta'], ['1', '6ta'], ['0', 'Iniciación']];
  const list = S.state.players.filter(p => ui.rankDiv === 'all' || String(LEVEL[p.category]) === ui.rankDiv).sort((a, b) => b.rating - a.rating);
  const near = p => { const up = [900, 1100, 1300][LEVEL[p.category]]; return up && p.rating >= up - 25; };
  const top = list.slice(0, 3);
  return `${pageHead('Ranking', 'Temporada 2026')}
  <div class="seg scroll">${divs.map(([k, l]) => `<button class="${ui.rankDiv === k ? 'on' : ''}" data-a="rankDiv" data-d="${k}">${l}</button>`).join('')}</div>
  ${top.length === 3 ? `<div class="card stage">${[1, 0, 2].map(i => `<a href="#/perfil/${top[i].id}" class="pl p${i + 1}">${avatar(top[i].id, i === 0 ? 'big lead' : '')}
      <span class="nm">${esc(first(top[i].id))}</span><b class="num rt">${top[i].rating}</b><span class="block"><span class="num">${i + 1}</span></span></a>`).join('')}</div>` : ''}
  <div class="lhead"><span>Jugador</span><span class="mono">rating · cambio vs jornada anterior</span></div>
  <ol class="list rank">${list.map((p, i) => `<li class="${p.id === ME ? 'me' : ''}"><span class="n num">${i + 1}</span>${avatar(p.id)}
    <a class="grow" href="#/perfil/${p.id}"><b>${esc(p.name)}</b><span class="row gap">${cat(p.category)}${near(p) ? `<span class="hint">${icon('trend', 12)}Cerca de subir</span>` : ''}</span></a>
    <span class="rt"><b class="num">${p.rating}</b>${delta(p)}</span></li>`).join('')}</ol>
  ${rulesBox()}`;
}

function rulesBox() {
  return `<div class="card rules"><button class="row between plain" data-a="rules"><b>Cómo funciona el ranking</b>${icon(ui.rules ? 'up' : 'down')}</button>
  ${ui.rules ? `<ul>
    <li><b>Entrada.</b> Participas en cualquier evento y ya estás en el ranking, con un puntaje base según tu categoría.</li>
    <li><b>Ganas, sumas. Pierdes, restas.</b> El margen cuenta: ganar 12 a 4 vale más que ganar 9 a 7.</li>
    <li><b>El rival importa.</b> Ganarle a una pareja con más rating suma más. Perder con una de menos rating resta más.</li>
    <li><b>Puntos individuales.</b> No dependes de un compañero fijo.</li>
    <li><b>Faltar no penaliza</b></li>
    <li><b>Divisiones.</b> Dos jornadas seguidas sobre el umbral generan una solicitud de ascenso, y el admin la confirma. Iniciación por debajo de 900, 6ta de 900 a 1099, 5ta de 1100 a 1299 y 4ta desde 1300.</li>
  </ul><p class="muted small">Fórmula: Elo para dobles. El rating de la pareja es el promedio de los dos. Δ = K × (puntos/16 − esperado), con K = 40 en tus primeros 10 partidos y 24 después. Valores por confirmar con la liga.</p>` : ''}</div>`;
}

function viewPerfil(id = ME) {
  const p = P(id); if (!p) return '<p>Jugador no encontrado</p>';
  const mine = id === ME;
  const myReqs = S.state.requests.filter(r => r.playerId === id);
  const pending = myReqs.find(r => r.status === 'pendiente');
  const pos = [...S.state.players].sort((a, b) => b.rating - a.rating).findIndex(x => x.id === id) + 1;
  return `${mine ? '' : `<a href="#/ranking" class="back">${icon('back')}Ranking</a>`}
  <div class="card profile">${avatar(id, 'big')}<div class="grow"><h2>${esc(p.name)}${mine ? ' <span class="muted small">tú</span>' : ''}</h2>
    <span class="row gap">${cat(p.category)}<span class="muted small">${roleName[mine ? S.state.role : p.role]}</span></span>
    ${mine || S.can('manageList') ? `<span class="muted small num">${esc(p.phone)}</span>` : ''}</div></div>
  <div class="stats"><div><small>Rating</small><b class="num">${p.rating}</b>${delta(p)}</div><div><small>General</small><b class="num">#${pos}</b></div><div><small>Partidos</small><b class="num">${p.matches}</b></div><div><small>Jornadas</small><b class="num">${p.jornadas}</b></div></div>
  <div class="card"><div class="row between"><b>Evolución del rating</b>${delta(p, 'vs jornada anterior')}</div>${chart(p.history)}<small class="muted">Últimas ${p.history.length} jornadas</small></div>
  ${mine ? `<div class="card"><b>Categoría</b>
    ${pending ? `<div class="state warn">${icon('clock')}Solicitud pendiente: ${esc(pending.from)} a ${esc(pending.to)}</div><p class="muted small">El admin la revisará</p>`
    : `<form data-f="reqCat" class="form"><label class="field"><span>Solicitar cambio a</span><select name="to">${CATEGORIES.filter(c => c !== p.category).map(c => `<option>${c}</option>`).join('')}</select></label>
      <label class="field"><span>Motivo</span><input name="reason" maxlength="140" placeholder="Ej.: gané 3 de las últimas 4 jornadas" required></label>
      <button class="btn">Enviar solicitud</button></form>`}
    ${myReqs.filter(r => r.status !== 'pendiente').map(r => `<p class="small muted">${r.status === 'aprobada' ? 'Aprobada' : 'Rechazada'}: ${esc(r.from)} a ${esc(r.to)}</p>`).join('')}
  </div>` : ''}`;
}

function viewMas() {
  const links = [['#/importar', 'plus', 'Importar lista del Excel', 'Prueba real'], ['#/perfil', 'user', 'Mi perfil'], ['#/torneos', 'medal', 'Torneos', 'Pronto'], ['#/interliga', 'swords', 'Interliga', 'Pronto']];
  if (S.can('requests')) links.push(['#/admin', 'shield', 'Administración', `${S.state.requests.filter(r => r.status === 'pendiente').length} pendientes`]);
  return `${pageHead('Más')}
  <div class="card flush menu">${links.map(([h, i, l, s]) => `<a class="mrow" href="${h}">${icon(i, 18)}<span class="grow">${l}</span>${s ? `<small class="muted">${s}</small>` : ''}${icon('right')}</a>`).join('')}</div>
  ${rulesBox()}
  <div class="card note col"><b>Sobre esta demo</b><span class="muted small">Es un prototipo con datos inventados. Usa el selector "Ver como" de arriba para probar cada rol: Jugador, Moderador o Admin. Los cambios se guardan solo en este dispositivo.</span>
  <button class="btn sm ghost" data-a="reset">${icon('reset')}Reiniciar demo</button></div>`;
}

function viewAdmin() {
  if (!S.can('requests')) return `<div class="card note">${icon('shield')}<span>Esta sección es solo para admins. Cambia arriba a "Ver como: Admin"</span></div>`;
  const pend = S.state.requests.filter(r => r.status === 'pendiente');
  return `${pageHead('Administración')}
  <section><h3 class="sh">Solicitudes de categoría <span class="meta mono">${pend.length}</span></h3>
  ${pend.length ? `<div class="stack">${pend.map(r => `<div class="card req"><div class="row gap">${avatar(r.playerId)}<div class="grow"><b>${esc(P(r.playerId).name)}</b><small class="muted">${esc(r.from)} a ${esc(r.to)} · rating <span class="num">${P(r.playerId).rating}</span></small></div>${r.auto ? '<span class="soon-tag">Ranking</span>' : ''}</div>
    <p class="small quote">${esc(r.reason)}</p>
    <div class="row gap"><button class="btn sm" data-a="approve" data-r="${r.id}">Aprobar</button><button class="btn sm ghost" data-a="reject" data-r="${r.id}">Rechazar</button></div></div>`).join('')}</div>`
    : '<p class="muted small">No hay solicitudes pendientes</p>'}</section>

  <a class="card rowlink" href="#/importar">${icon('plus', 18)}<span class="grow"><b>Importar lista del Excel</b><small class="muted">Pega la lista y la app arma la jornada</small></span>${icon('right')}</a>

  <section><h3 class="sh">Crear jornada</h3>
  <form class="card form" data-f="newJ">
    <label class="field"><span>Fecha</span><input type="date" name="date" value="2026-12-23" min="2026-12-12" required></label>
    <label class="field"><span>Sede</span><select name="venue">${Object.entries(VENUES).map(([k, v]) => `<option value="${k}">${v.name} · ${v.time}</option>`).join('')}</select></label>
    <div class="grid2"><label class="field"><span>Canchas</span><input type="number" name="courts" value="6" min="1" max="8"></label>
    <label class="field"><span>Precio en RD$</span><input type="number" name="price" value="1200" step="100"></label></div>
    <label class="field"><span>Modo</span><select name="mode">${Object.entries(MODE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <button class="btn">Crear y abrir registro</button></form></section>

  <section><h3 class="sh">Roles</h3>
  <ul class="list">${S.state.players.map(p => `<li>${avatar(p.id)}<span class="grow"><b>${esc(p.name)}</b>${cat(p.category)}</span>
    <select class="mini" data-c="setRole" data-p="${p.id}" ${p.id === ME ? 'disabled' : ''}>${['player', 'mod', 'admin'].map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${roleName[r]}</option>`).join('')}</select></li>`).join('')}</ul></section>`;
}


// ---------- Importar lista (prueba con datos reales, solo en este teléfono) ----------
const TOMORROW = (() => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })();
function viewImport() {
  const st = ui.imp;
  const privacy = `<p class="small muted">La lista se guarda solo en este teléfono. No se sube a ningún lado y los teléfonos no se guardan.</p>`;
  if (!st || !st.rows) {
    const o = st?.opts || { date: TOMORROW, venue: 'house', time: '3:30 pm', courts: '', price: 1200, mode: 'revuelto', clean: 'on' };
    return `<a href="#/mas" class="back">${icon('back')}Más</a>${pageHead('Importar lista')}
    <form class="card form" data-f="importParse">
      <label class="field"><span>Pega aquí las filas del Excel o la lista de WhatsApp</span>
        <textarea name="text" rows="9" required placeholder="1	Nombre Apellido	4ta masculino
2	Nombre Apellido	Iniciación (Mixto)

o así:
1. Nombre Apellido – 5ta">${esc(st?.text || '')}</textarea></label>
      <p class="small muted">En el Excel selecciona las filas (número, nombre, categoría), copia y pega. Si hay "Lista de espera", lo que venga debajo queda en espera.</p>
      <div class="grid2"><label class="field"><span>Fecha</span><input type="date" name="date" value="${o.date}" required></label>
      <label class="field"><span>Hora</span><input name="time" value="${esc(o.time)}"></label></div>
      <label class="field"><span>Sede</span><select name="venue">${Object.entries(VENUES).map(([k, v]) => `<option value="${k}" ${o.venue === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
      <div class="grid2"><label class="field"><span>Canchas</span><input type="number" name="courts" value="${o.courts}" min="1" max="8" placeholder="Auto"></label>
      <label class="field"><span>Precio en RD$</span><input type="number" name="price" value="${o.price}" step="100"></label></div>
      <label class="field"><span>Modo</span><select name="mode">${Object.entries(MODE).map(([k, v]) => `<option value="${k}" ${o.mode === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="clean" ${o.clean ? 'checked' : ''}><span>Empezar limpio: quitar los jugadores inventados de la demo</span></label>
      <button class="btn">Leer lista</button></form>${privacy}`;
  }
  const { rows, opts } = st, playing = rows.filter(r => !r.wait).length;
  const courts = +opts.courts || Math.min(8, Math.max(1, Math.ceil(playing / 4)));
  const guessed = rows.filter(r => r.guessed).length;
  return `<a href="#/importar" class="back" data-a="impBack">${icon('back')}Volver a pegar</a>
  ${pageHead('Revisa la lista', `<span class="mono">${playing} jugadores · ${courts} canchas</span>`)}
  <p class="muted small">${cap(longDate(opts.date))} · ${VENUES[opts.venue].name} · ${esc(opts.time)}. Corrige la categoría si algo salió mal.</p>
  ${guessed ? `<div class="card note">${icon('flag')}<span>${guessed} sin categoría en la lista. Les puse Iniciación: revísalas.</span></div>` : ''}
  ${rows.length ? `<ul class="list imp">${rows.map((r, i) => `<li><span class="mono muted idx">${i + 1}</span><span class="grow"><b>${esc(r.name)}</b>${r.wait ? '<small class="muted">Lista de espera</small>' : ''}</span>
    <select class="mini ${r.guessed ? 'warn' : ''}" data-c="impCat" data-i="${i}" aria-label="Categoría de ${esc(r.name)}">${CATEGORIES.map(c => `<option value="${c}" ${r.category === c ? 'selected' : ''}>${esc(catShort(c))}</option>`).join('')}</select>
    <button class="iconbtn sm" data-a="impDel" data-i="${i}" aria-label="Quitar a ${esc(r.name)}">${icon('x', 16)}</button></li>`).join('')}</ul>`
    : `<div class="card note">${icon('flag')}<span>No encontré nombres. Copia las filas con el número, el nombre y la categoría.</span></div>`}
  ${opts.clean ? `<label class="field"><span>¿Quién eres tú en la lista?</span><select data-c="impMe">${rows.map((r, i) => `<option value="${i}" ${st.me === i ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}<option value="-1" ${st.me === -1 ? 'selected' : ''}>No juego, solo organizo</option></select></label>` : ''}
  <button class="btn block" data-a="importConfirm" ${playing < 4 ? 'disabled' : ''}>${icon('check')}Crear jornada con ${playing} jugadores</button>
  ${playing < 4 ? '<p class="small muted">Hacen falta al menos 4 jugadores.</p>' : ''}
  ${privacy}`;
}

const soon = (title, meta, body) => `<a href="#/mas" class="back">${icon('back')}Más</a>
  <div class="phead"><h1>${title}</h1><span class="soon-tag">Próximamente</span></div><p class="muted">${meta}</p>${body}`;

function viewTorneos() {
  const pairs = [['p01', 'p02'], ['p03', 'p04'], ['p05', 'p06'], ['p07', 'p09'], ['p10', 'p11'], ['p12', 'p25'], ['p13', 'p14'], ['p08', 'p15']];
  const pn = pr => pr.map(id => esc(first(id))).join(' / ');
  return soon('Torneo de Navidad', `4ta y 5ta · parejas fijas · cuadro eliminatorio · ${money(2500)} por persona`,
  `<div class="bracket"><div class="col"><small>Cuartos</small>${[0, 2, 4, 6].map(i => `<div class="bm"><span>${pn(pairs[i])}</span><span>${pn(pairs[i + 1])}</span></div>`).join('')}</div>
  <div class="col"><small>Semifinal</small><div class="bm"><span class="muted">Ganador C1</span><span class="muted">Ganador C2</span></div><div class="bm"><span class="muted">Ganador C3</span><span class="muted">Ganador C4</span></div></div>
  <div class="col"><small>Final</small><div class="bm final"><span>${icon('trophy')}</span><span class="muted">Por definir</span></div></div></div>
  <button class="btn" disabled>Inscribir mi pareja · próximamente</button>`);
}
function viewInterliga() {
  const ids = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10'];
  return soon('Interliga', '4ta y 5ta Masculino · 5 parejas por equipo',
  `<div class="card vs"><div>${logo(48)}<b>ALL IN</b></div><b class="num score">0 – 0</b><div><span class="rival">LI</span><b>Liga Invitada</b></div></div>
  <section><h3 class="sh">El equipo ALL IN</h3>
  <ol class="list">${[0, 2, 4, 6, 8].map((i, k) => `<li><span class="n num">${k + 1}</span><span class="grow"><b>${esc(P(ids[i]).name)} / ${esc(P(ids[i + 1]).name)}</b></span><span class="muted small">Rival por definir</span></li>`).join('')}</ol></section>`);
}

function sheet() {
  if (!ui.sheet) return '';
  return `<div class="overlay" data-a="closeSheet"><div class="sheet" data-stop><div class="row between"><h3>Notificaciones</h3><button class="iconbtn" data-a="closeSheet" aria-label="Cerrar">${icon('x')}</button></div>
    <div class="stack">${S.state.notifications.map(n => `<div class="notif ${n.read ? '' : 'unread'}">${esc(n.text)}</div>`).join('')}</div>
    <p class="muted small">Próximamente: avisos al celular y mensajes automáticos por WhatsApp</p></div></div>`;
}

function modal() {
  if (!ui.modal) return '';
  const { j, r, m, a } = ui.modal; const match = S.jornada(j).rounds[r].matches[m];
  const names = t => t.map(id => esc(short(id))).join(' / ');
  return `<div class="overlay" data-a="closeModal"><div class="sheet" data-stop><div class="row between"><h3>Score · Cancha ${match.court}</h3><button class="iconbtn" data-a="closeModal" aria-label="Cerrar">${icon('x')}</button></div>
    <p class="muted small">Partido a 16 puntos: entre las dos parejas siempre suman 16</p>
    <div class="scorer"><div><small>${names(match.a)}</small><b class="num">${a}</b></div><span class="muted">–</span><div><small>${names(match.b)}</small><b class="num">${16 - a}</b></div></div>
    <div class="scoreticks">${ticks(a, { win: a >= 8 })}</div>
    <div class="row gap center"><button class="iconbtn lg" data-a="sc" data-d="-1" aria-label="Menos">${icon('minus', 18)}</button>
    <input type="range" min="0" max="16" value="${a}" data-c="scRange" class="range" aria-label="Puntos de la primera pareja">
    <button class="iconbtn lg" data-a="sc" data-d="1" aria-label="Más">${icon('plus', 18)}</button></div>
    <button class="btn" data-a="saveScore">Guardar score</button></div></div>`;
}

// ---------- Router ----------
let lastRoute = null;
function route() {
  const [r, arg] = (location.hash.replace(/^#\/?/, '') || '').split('/');
  const views = { '': viewHome, calendario: viewCalendar, jornada: () => viewJornada(arg), ranking: viewRanking,
    perfil: () => viewPerfil(arg), mas: viewMas, admin: viewAdmin, importar: viewImport, torneos: viewTorneos, interliga: viewInterliga };
  return { r, key: location.hash, html: (views[r] || viewHome)() };
}

export function render() {
  const { r, key, html } = route();
  const enter = key !== lastRoute; lastRoute = key; // la entrada solo se anima al cambiar de pantalla
  $app.innerHTML = `${header()}<main class="${enter ? 'enter' : ''}">${html}</main>${nav(r)}${sheet()}${modal()}${ui.toast ? `<div class="toast">${esc(ui.toast)}</div>` : ''}`;
}

// ---------- Acciones ----------
const J = d => S.jornada(d.j);
const actions = {
  tab: d => { ui.tab[d.j] = d.t; },
  rankDiv: d => { ui.rankDiv = d.d; },
  rules: () => { ui.rules = !ui.rules; },
  signUp: d => { const j = J(d); S.signUp(j); toast(j.registered.includes(ME) ? 'Quedaste anotado' : 'Entraste a la lista de espera'); },
  cancel: d => { if (confirm('¿Liberar tu cupo para que otro pueda jugar?')) { S.cancel(J(d)); toast('Cupo liberado'); } },
  checkin: d => { S.toggle(J(d), 'checkedIn', ME); toast('Check-in listo'); },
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
    shareWA(`🎾 *ALL IN PADEL LEAGUE*\n${S.fmtDate(j.date)} · ${VENUES[j.venue].name} · ${jtime(j)}\n\n*Inscritos (${j.registered.length}/${S.capacity(j)})*\n` +
      j.registered.map((id, i) => `${i + 1}. ${P(id).name} – ${P(id).category}`).join('\n') +
      (j.waitlist.length ? `\n\n*Lista de espera*\n` + j.waitlist.map((id, i) => `${i + 1}. ${P(id).name}`).join('\n') : '') + `\n\nAnótate en la app`);
  },
  shareTable: d => {
    const j = J(d); const st = dayStandings(j);
    const lines = st.length ? st.slice(0, 10).map((r, i) => `${i === 0 ? '🍻' : i + 1 + '.'} ${P(r.id).name} – ${r.pts} pts`)
      : (j.podium || []).map((id, i) => `${['🥇', '🥈', '🥉'][i]} ${P(id).name}`);
    shareWA(`🏆 *Resultados ALL IN* · ${S.fmtDate(j.date)} · ${VENUES[j.venue].short}\n\n${lines.join('\n')}\n\nNos vemos en la próxima 🎾`);
  },
  impBack: () => { ui.imp = { text: ui.imp?.text, opts: ui.imp?.opts }; },
  impDel: d => { ui.imp.rows.splice(+d.i, 1); if (ui.imp.me >= ui.imp.rows.length) ui.imp.me = 0; },
  importConfirm: () => {
    const { rows, opts, me } = ui.imp, playing = rows.filter(r => !r.wait).length;
    const courts = +opts.courts || Math.min(8, Math.max(1, Math.ceil(playing / 4)));
    const id = S.importJornada({ ...opts, courts, clean: !!opts.clean, meIndex: me >= 0 ? me : null, rows });
    ui.imp = null; ui.tab[id] = 'lista'; location.hash = '#/jornada/' + id;
    toast('Jornada creada. Ahora ves la app como Admin');
  },
  shareCal: () => shareWA('📅 *Calendario ALL IN · Diciembre 2026*\n\n' + S.state.jornadas.filter(j => j.status !== 'cerrada')
    .map(j => `• ${S.fmtDate(j.date)} – ${VENUES[j.venue].name} (${jtime(j)})`).join('\n')),
};

const changes = {
  role: el => { S.state.role = el.value; S.save(); toast(`Ahora ves la app como ${roleName[el.value]}`); },
  dayMod: el => { S.jornada(el.dataset.j).dayMod = el.value || null; S.save(); },
  setRole: el => S.setRole(el.dataset.p, el.value),
  scRange: el => { ui.modal.a = +el.value; },
  impCat: el => { const r = ui.imp.rows[+el.dataset.i]; r.category = el.value; r.guessed = false; },
  impMe: el => { ui.imp.me = +el.value; },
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
  document.querySelector('.scoreticks').innerHTML = ticks(ui.modal.a, { win: ui.modal.a >= 8 });
});
document.addEventListener('submit', e => {
  const f = e.target; e.preventDefault(); const d = Object.fromEntries(new FormData(f));
  if (f.dataset.f === 'reqCat') { S.requestCategory(d.to, d.reason.trim()); toast('Solicitud enviada al admin'); }
  if (f.dataset.f === 'importParse') {
    const { text, ...opts } = d;
    ui.imp = { text, opts, rows: parseList(text), me: 0 };
    window.scrollTo(0, 0);
  }
  if (f.dataset.f === 'newJ') { const id = S.createJornada(d); location.hash = '#/jornada/' + id; toast('Jornada creada'); }
  render();
});
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
render();
