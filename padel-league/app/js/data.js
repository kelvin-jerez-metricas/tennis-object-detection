// Datos de ejemplo de la demo. TODOS los nombres y teléfonos son inventados.
import { mulberry32 } from './logic.js';

export const DEMO_NOW = '2026-12-12T14:00:00'; // "hoy" en la demo: sábado de Pádel House
export const ME = 'p08';

export const CATEGORIES = ['Iniciación (Mixto)', '6ta Femenino', '6ta Masculino', '5ta Masculino', '4ta Masculino'];
export const LEVEL = { 'Iniciación (Mixto)': 0, '6ta Femenino': 1, '6ta Masculino': 1, '5ta Masculino': 2, '4ta Masculino': 3 };
export const LEVEL_NAME = ['Iniciación', '6ta', '5ta', '4ta'];
export const BASE_RATING = [800, 1000, 1200, 1400];
// Límite inferior de cada división (Iniciación no tiene límite inferior)
export const DIV_FLOOR = [-Infinity, 900, 1100, 1300];

export const VENUES = {
  house: { name: 'Pádel House', short: 'House', days: 'Sábados', time: '3:00 pm', courts: 6, color: 'house' },
  warehouse: { name: 'Pádel Warehouse', short: 'Warehouse', days: 'Miércoles y Jueves', time: '7:00 pm', courts: 6, color: 'warehouse' },
};

const RAW = [
  ['p01', 'Rafael Taveras', '4ta Masculino'], ['p02', 'Diego Almonte', '4ta Masculino'],
  ['p03', 'Javier Cabral', '4ta Masculino'], ['p04', 'Héctor Lantigua', '4ta Masculino'],
  ['p05', 'Pablo Ureña', '4ta Masculino'], ['p06', 'Esteban Polanco', '4ta Masculino'],
  ['p07', 'Luis Fermín Brito', '5ta Masculino'], ['p08', 'Andrés Rosario', '5ta Masculino'],
  ['p09', 'Manuel Abreu', '5ta Masculino'], ['p10', 'Ricardo Paulino', '5ta Masculino'],
  ['p11', 'Tomás Valerio', '5ta Masculino'], ['p12', 'Emilio Batista', '5ta Masculino'],
  ['p13', 'Joel Cordero', '6ta Masculino'], ['p14', 'Samuel Pichardo', '6ta Masculino'],
  ['p15', 'Iván Félix', '6ta Masculino'], ['p16', 'Carolina Tavárez', '6ta Femenino'],
  ['p17', 'Laura Bisonó', '6ta Femenino'], ['p18', 'Paola Mercedes', '6ta Femenino'],
  ['p19', 'Daniela Báez', '6ta Femenino'], ['p20', 'Sofía Liriano', 'Iniciación (Mixto)'],
  ['p21', 'Mariela Cruz', 'Iniciación (Mixto)'], ['p22', 'Andrea Holguín', 'Iniciación (Mixto)'],
  ['p23', 'Kevin Frías', 'Iniciación (Mixto)'], ['p24', 'Patricia Medina', 'Iniciación (Mixto)'],
  ['p25', 'Gerardo Núñez', '5ta Masculino'], ['p26', 'Valeria Ozuna', '6ta Femenino'],
];

function seedPlayers() {
  const rnd = mulberry32(2026);
  return RAW.map(([id, name, category], i) => {
    const lvl = LEVEL[category];
    let r = BASE_RATING[lvl] + Math.round((rnd() - 0.5) * 160);
    const history = [];
    for (let k = 0; k < 8; k++) { history.unshift(r); r -= Math.round((rnd() - 0.45) * 30); }
    const rating = history[history.length - 1];
    return {
      id, name, category, rating, history,
      matches: 18 + Math.floor(rnd() * 40),
      jornadas: 4 + Math.floor(rnd() * 12),
      phone: `809-555-${String(1000 + i * 137).slice(-4)}`, // ficticio
      role: id === 'p03' ? 'mod' : 'player',
    };
  });
}

function seedJornadas() {
  const ids = RAW.map(r => r[0]);
  const today = ids.slice(0, 24);
  return [
    { id: 'j1205', date: '2026-12-05', venue: 'house', status: 'cerrada', courts: 6, price: 1200, mode: 'revuelto',
      podium: ['p02', 'p09', 'p05'], registered: [], waitlist: [] },
    { id: 'j1209', date: '2026-12-09', venue: 'warehouse', status: 'cerrada', courts: 6, price: 1200, mode: 'revuelto',
      podium: ['p01', 'p04', 'p12'], registered: [], waitlist: [] },
    { id: 'j1210', date: '2026-12-10', venue: 'warehouse', status: 'cerrada', courts: 6, price: 1200, mode: 'revuelto',
      podium: ['p06', 'p08', 'p03'], registered: [], waitlist: [] },
    { id: 'j1212', date: '2026-12-12', venue: 'house', status: 'checkin', courts: 6, price: 1200, mode: 'revuelto',
      registered: today, waitlist: ['p25', 'p26'],
      checkedIn: today.filter((_, i) => i % 3 !== 0 && ids[i] !== ME),
      paid: today.filter((_, i) => i % 4 !== 1), dayMod: null, rounds: [] },
    { id: 'j1216', date: '2026-12-16', venue: 'warehouse', status: 'abierta', courts: 6, price: 1200, mode: 'revuelto',
      registered: ['p01', 'p02', 'p04', 'p05', 'p07', 'p09', 'p10', 'p13', 'p14', 'p16', 'p17', 'p20', 'p21', 'p23', 'p11'],
      waitlist: [], checkedIn: [], paid: [], rounds: [] },
    { id: 'j1217', date: '2026-12-17', venue: 'warehouse', status: 'abierta', courts: 6, price: 1200, mode: 'por-categoria',
      registered: ['p03', 'p06', 'p12', 'p15', 'p18', 'p19', 'p22', 'p24'], waitlist: [], checkedIn: [], paid: [], rounds: [] },
    { id: 'j1219', date: '2026-12-19', venue: 'house', status: 'programada', courts: 6, price: 1200, mode: 'revuelto',
      opens: 'Jue 17, 10:00 am', registered: [], waitlist: [], checkedIn: [], paid: [], rounds: [] },
  ];
}

// Días del calendario de diciembre sin jornada creada
export const CAL_MARKS = {
  '2026-12-02': 'sin', '2026-12-03': 'sin', '2026-12-23': 'confirmar', '2026-12-24': 'sin',
  '2026-12-25': 'feriado', '2026-12-26': 'sin', '2026-12-30': 'sin', '2026-12-31': 'sin',
};

export function seedState() {
  return {
    v: 3,
    role: 'player',
    players: seedPlayers(),
    jornadas: seedJornadas(),
    requests: [
      { id: 'r1', playerId: 'p13', from: '6ta Masculino', to: '5ta Masculino', reason: 'Gané 3 de las últimas 4 jornadas.', status: 'pendiente', auto: false },
      { id: 'r2', playerId: 'p20', from: 'Iniciación (Mixto)', to: '6ta Femenino', reason: 'Sugerido por el ranking: 2 jornadas sobre el umbral.', status: 'pendiente', auto: true },
    ],
    notifications: [
      { id: 'n1', text: '🎾 Hoy hay liga en Pádel House a las 3:00 pm. ¡Haz check-in al llegar!', read: false },
      { id: 'n2', text: '📈 Tu rating subió +9 en la jornada del miércoles.', read: false },
      { id: 'n3', text: '📝 El registro del sábado 19 abre el jueves 17 a las 10:00 am.', read: true },
    ],
  };
}
