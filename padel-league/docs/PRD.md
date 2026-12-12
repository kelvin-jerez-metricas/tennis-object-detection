# ALL IN Padel League — PRD del prototipo (demo)

> Documento vivo. Se arma a partir de la sesión de preguntas.
> Lo marcado con **⚠️ Por confirmar** son supuestos que hay que validar con el organizador.

## 1. Objetivo

Hacer una **demo clicable**, primero para móvil y abierta desde un link, que muestre al organizador de la liga cómo sería una app para coordinarla y reemplazar el Excel compartido y los mensajes de WhatsApp.

- Sin servidor ni cuentas reales. Usa datos de ejemplo **inventados**: ningún nombre ni teléfono real.
- Trae un selector de rol (Jugador / Moderador / Admin) para recorrer la demo con cada perfil.

## 2. Contexto actual (cómo funciona hoy)

- **Registro:** un Excel compartido. Abre los **jueves a las 10:00 am**.
- Cada jugador escribe su nombre, su categoría y su teléfono (obligatorio).
- Cada quien se anota o se borra solo. Solo los admins pueden modificar a otro jugador.
- Cupo según las canchas reservadas (por ejemplo, 6 canchas). Hay **lista de espera**.
- **Categorías:** Iniciación (Mixto), 6ta Femenino, 6ta Masculino, 5ta Masculino y 4ta Masculino.
- **Sedes y horarios:**
  - Pádel Warehouse: miércoles y jueves desde las 7:00 pm.
  - Pádel House (al lado del Botánico): sábados desde las 3:00 pm.
- Publican un **calendario mensual**. Cada día tiene un estado: sede, *Sin liga*, *Por confirmar* o *Feriado*.
- **Costo:** unos RD$1,200 por jornada. Los torneos especiales cuestan aparte (por ejemplo, RD$2,500).
- **Formato de la jornada:** **Pádel Americano**.
  - Partidos a **16 puntos**, con pareja aleatoria. Después de cada partido se rota de pareja.
  - Se juega durante unos **1:30 h**.
  - Se suman los puntos de cada jugador y al final hay un **ganador individual** (premio: cervezas 🍻).
- **Otros eventos:** torneos con parejas fijas (por ejemplo, Halloween 4ta Masculino) e **Interliga** (ALL IN contra otra liga, por equipos de parejas).

## 3. Roles

| Acción | Jugador | Moderador | Admin |
|---|:-:|:-:|:-:|
| Perfil propio (nombre, categoría, teléfono, foto) | ✅ | ✅ | ✅ |
| Anotarse o cancelar en una jornada (solo a sí mismo) | ✅ | ✅ | ✅ |
| Lista de espera con promoción automática | ✅ | ✅ | ✅ |
| Check-in el día de la liga | ✅ | ✅ | ✅ |
| Registrar el score de **su** partido | ✅ | ✅ | ✅ |
| Solicitar ascenso o cambio de categoría | ✅ | ✅ | ✅ |
| Registrar o corregir **cualquier** score | ❌ | ✅ | ✅ |
| Mover o borrar a otro jugador de la lista | ❌ | ✅ | ✅ |
| Generar rondas y cerrar la jornada | ❌ | ✅ | ✅ |
| Marcar pagos (✅/⏳) | ❌ | ✅ | ✅ |
| Crear jornadas (fecha, sede, canchas, cupo, precio, modo) | ❌ | ❌ | ✅ |
| Asignar roles; aprobar o rechazar solicitudes de categoría | ❌ | ❌ | ✅ |

- **Moderador:** puede ser **fijo** o asignado **solo para una jornada**.
- ⚠️ Por confirmar: la matriz completa con el organizador.

## 4. Decisiones tomadas

| # | Tema | Decisión |
|---|---|---|
| 1 | Tipo de prototipo | Demo clicable con datos de ejemplo |
| 2 | Formato | Americano a 16 puntos, parejas rotativas, 1:30 h, ganador individual |
| 3 | Categorías y turnos | **Configurables** por jornada: todos revueltos, por turnos o separados por categoría. La demo muestra "todos revueltos" |
| 4 | Roles | Matriz de la sección 3 |
| 5 | Pagos | Control manual (pagado o pendiente, total de la jornada) + botón "Pagar en línea — próximamente" |
| 6 | Notificaciones | Campanita dentro de la app + botones "Compartir por WhatsApp" con mensajes listos. Push y WhatsApp automáticos: próximamente |
| 7 | Dispositivo | Móvil primero, abierta desde un link e instalable como PWA |
| 8 | Datos | Inventados |
| 9 | Branding | ALL IN Padel League (ver sección 6) |

## 5. Ranking de temporada

### 5.1 Reglas (según el reel oficial de la liga)

- **Entrada:** participar en cualquier evento de la liga ya te mete en el ranking, con un puntaje base. No hay que inscribirse aparte.
- **Los puntos dependen de dos factores:**
  1. **Resultado:** si ganas, sumas; si pierdes, restas.
  2. **Ranking del rival:** ganarle a alguien mejor rankeado suma más. Perder con alguien peor rankeado resta más.
- **Divisiones:** si acumulas suficientes puntos subes de categoría. Si pierdes muchos, bajas.
- **Asistencia:** faltar **no** penaliza ni afecta el ranking.
- **Los puntos son individuales**, no por pareja. Así nadie queda atado a un mismo compañero.

### 5.2 Propuesta de implementación (⚠️ Por confirmar — es un modelo tipo Elo)

Estas reglas son, en la práctica, un **rating Elo adaptado a dobles**. Así se calcularía:

**Rating inicial según la categoría.** Así el número coincide con la división:

| Categoría | Rating inicial | Rango de la división |
|---|---|---|
| Iniciación | 800 | < 900 |
| 6ta | 1000 | 900 – 1099 |
| 5ta | 1200 | 1100 – 1299 |
| 4ta | 1400 | ≥ 1300 |

**Cálculo en cada partido de 16 puntos:**

1. **Rating de cada pareja:** el promedio de sus dos jugadores. `R_A = (r1 + r2) / 2`, y lo mismo para `R_B`.
2. **Resultado esperado de A:** `E_A = 1 / (1 + 10^((R_B − R_A) / 400))`.
3. **Resultado real de A, con margen:** `S_A = puntos_A / 16`. Ganar 12-4 cuenta más que ganar 9-7, y un 8-8 cuenta como empate.
4. **Cambio para cada jugador de la pareja A:** `Δ = K × (S_A − E_A)`. Los de la pareja B reciben `−Δ`.
   - `K = 40` en los primeros 10 partidos de un jugador (provisional, para que se ubique rápido).
   - `K = 24` después de esos 10 partidos.

Así se cumplen las reglas:
- Ganarle a una pareja más fuerte da un Δ grande, porque `E_A` era bajo.
- Perder con una pareja más débil quita mucho, porque `E_A` era alto.
- Ausentarse no cambia nada, porque solo cuentan los partidos jugados.

**Ascenso y descenso, con histéresis para que nadie suba y baje cada semana:**

- **Ascenso:** pasar el umbral de la división superior y **mantenerse 2 jornadas seguidas**. Entonces la app genera una **solicitud de ascenso** y el admin la confirma.
- **Descenso:** caer **50 puntos por debajo** del límite inferior de su división, también durante 2 jornadas seguidas.
- El jugador también puede **solicitar** un cambio manual, y el admin lo aprueba (ver sección 3).

**Ejemplo:**
- Pareja A (1150 y 1250) le gana **11-5** a la pareja B (1350 y 1450).
- `R_A = 1200` y `R_B = 1400`, así que `E_A ≈ 0.24`. El resultado real es `S_A = 11/16 ≈ 0.69`.
- Con `K = 24`, cada jugador de A gana **+11**, y cada jugador de B pierde **−11**.

### 5.3 Qué mostrar en la app

- Tabla del ranking por división, con flechas de tendencia (↑ ↓).
- Perfil del jugador: rating actual, gráfico de evolución, partidos jugados y mejor victoria (contra el rival de mayor rating).
- Al cerrar la jornada: un resumen de "quién subió más" y "quién está cerca de ascender".
- Una sección "¿Cómo funciona el ranking?" con estas reglas explicadas de forma simple.

## 6. Branding

- **Fondo:** verde oliva muy oscuro, casi negro (`#2E3328` aprox.).
- **Acento:** verde lima neón (`#C5DC2A` aprox.), con blanco crema en los detalles.
- **Logo:** pelota lima rodeada de puntos en forma radial.
- **Tipografía:** sans itálica condensada y gruesa en los títulos, con "L E A G U E" espaciado debajo.
- **Estilo gráfico:** bandas lima inclinadas, deportivo y dinámico.

## 7. Alcance de la demo (✅ confirmado)

| Módulo | Estado |
|---|---|
| Perfil, roles y solicitud de ascenso | ✅ Demo |
| Calendario mensual con sedes y estados | ✅ Demo |
| Registro de jornada: cupo, lista de espera, check-in | ✅ Demo |
| Americano en vivo: rondas, scores, tabla del día | ✅ Demo |
| Ranking de temporada (sección 5) | ✅ Demo |
| Pagos (control) y compartir por WhatsApp | ✅ Demo |
| Torneos con parejas fijas y llaves | 🔜 Pantalla de muestra |
| Interliga | 🔜 Pantalla de muestra |

## 8. Preguntas abiertas

- Validar la matriz de roles con el organizador.
- Confirmar los valores del ranking: K, ratings iniciales, umbrales y histéresis.
- ¿Los puntos del Americano del día (la suma de puntos para el ganador de las cervezas) también afectan al ranking, o el ranking solo usa el Elo?

## 9. Implementación de la demo (v0.1)

- **Ubicación:** `padel-league/app/`. Es un sitio estático en JS puro con módulos ES, sin dependencias ni build.
  - `js/data.js`: datos de ejemplo (inventados).
  - `js/logic.js`: lógica pura (Elo para dobles, generador del Americano, tabla del día).
  - `js/store.js`: estado en localStorage, permisos por rol y acciones de negocio.
  - `js/app.js`: vistas, router por hash y eventos.
- **Probar en local:** `cd padel-league/app && python3 -m http.server` y abrir http://localhost:8000.
- **Desplegar:** es un sitio estático, así que se corre `npx vercel deploy --prod` dentro de `app/`, o se arrastra la carpeta a app.netlify.com/drop.
- **Para la versión real (B):** reemplazar `store.js` por un backend (por ejemplo, Supabase con auth y RLS por rol). `logic.js` se reutiliza tal cual.

## 10. Dirección de diseño (v0.2)

Pasada de diseño con el método de [unslop](https://github.com/heydamir/unslop), de Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licencia CC BY 4.0.

- **Producto:** la app de una liga de pádel amateur en Santo Domingo, para anotarse, jugar el Americano del día y seguir el ranking.
- **Carácter:** competitiva, de panas, al grano.
- **Mundo:** la cancha de noche. Grama sintética, líneas blancas, la pelota lima y el marcador del club.
- **Color:** neutros en grafito apenas oliva y **un solo acento**, el lima de la marca (`#C5DC2A`), reservado para la acción principal, el líder y el dato clave.
- **Tipografía:** Barlow para toda la interfaz. La itálica condensada (Barlow Condensed) se usa **solo en la identidad**: el logo, el nombre de la sede y el ganador del día.
- **Íconos:** un solo set de líneas (lucide), con trazo 1.5. Sin emojis en la interfaz; solo quedan las 🍻 del ganador, como contenido.
- **Momentos:**
  1. Cada partido dibujado como una cancha vista desde arriba.
  2. El podio y la curva de rating en el ranking y el perfil.
- **Firma:** la barra de 16 puntos (16 marcas). Aparece en cada partido, en el formulario del score y en la tabla del día (como promedio por partido).
- **Movimiento:** una sola curva de animación. La entrada se anima solo al cambiar de pantalla, y se respeta `prefers-reduced-motion`.

### v0.3: unslop completo

- **Skill instalado** en `.claude/skills/unslop`. Al abrir una sesión nueva de Claude Code en este repo se puede invocar con `/unslop`.
- **Revisión de la v0.2** contra `signs.md`: modo pulido, porque solo quedaban señales leves.
  - Layout de escritorio con barra lateral de 248px, en vez de una columna angosta.
  - Todos los cambios dicen contra qué se comparan ("vs jornada anterior").
  - Monoespaciada (JetBrains Mono) para cifras y metadatos.
  - Sin emoji en la tabla del día.
  - Título del inicio con la parte del mes atenuada.
- **Video del antes y después:** `padel-league/unslop-story/allin-unslop.mp4`. Se genera desde `story.html` con `node .claude/skills/unslop/scripts/story.mjs`.
- **Sin imágenes generadas:** la sesión no tiene herramienta de imágenes, y el método indica que las pantallas de app no las necesitan.

### v0.4: importar la lista real
- **Más → Importar lista del Excel** (también desde Administración). Se pegan las filas copiadas del Excel (columnas separadas por tab) o una lista de WhatsApp (`1. Nombre – 4ta masculino`).
- El lector reconoce las categorías ("4ta masculino", "Iniciacion (Mixto)", "6ta Femenino"…), ignora encabezados, textos de bienvenida y teléfonos, y quita duplicados. Lo que venga debajo de "Lista de espera" queda en espera.
- Antes de crear la jornada se revisa la lista: se corrige la categoría, se quita gente y se elige "¿Quién eres tú?".
- "Empezar limpio" quita los jugadores inventados. La jornada queda en check-in y la app pasa a ver como Admin. Cada jugador nuevo empieza con el rating base de su categoría (provisional, K=40).
- **Privacidad:** la lista vive solo en el teléfono (localStorage). No se sube al repo ni a ningún servidor, y los teléfonos no se guardan. "Reiniciar demo" vuelve a los datos inventados.
