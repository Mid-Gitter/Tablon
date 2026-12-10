// =====================================================
//  Tablón — notas + corcho de ideas + calendario
//  Todo se guarda en el propio navegador (localStorage).
// =====================================================

const STORAGE_KEY = 'tablon-v1';
const $ = (sel) => document.querySelector(sel);

// ---------- Datos ----------
function loadData() {
  const empty = { notes: [], pins: [], tasks: [], links: [] }; // links = hilos entre ideas
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return empty;
  }
}
let data = loadData();
const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Fechas como texto "2026-12-10" (hora local, sin líos de zonas horarias)
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayStr = () => ymd(new Date());
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); // "diciembre" → "Diciembre"

// ---------- Pestañas ----------
const VIEWS = ['notas', 'corcho', 'calendario'];
function showView(name) {
  if (!VIEWS.includes(name)) name = 'notas';
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${name}`));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
  history.replaceState(null, '', `#${name}`);
  if (name === 'notas') renderNotes();
  if (name === 'corcho') renderBoard();
  if (name === 'calendario') renderCalendar();
}
document.querySelectorAll('.tab').forEach((t) => (t.onclick = () => showView(t.dataset.view)));

// =====================================================
//  NOTAS
// =====================================================
let currentNoteId = null;
const noteTitle = $('#noteTitle');
const noteBody = $('#noteBody');

function relTime(ts) {
  const d = new Date(ts);
  return ymd(d) === todayStr()
    ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

function renderNoteList() {
  const q = $('#noteSearch').value.trim().toLowerCase();
  const list = data.notes
    .filter((n) => (n.title + ' ' + n.body).toLowerCase().includes(q))
    .sort((a, b) => b.updated - a.updated);
  const box = $('#noteList');
  box.innerHTML = '';
  if (!list.length) {
    box.innerHTML = `<p class="empty">${q ? 'Nada coincide con la búsqueda' : 'Aún no hay notas'}</p>`;
    return;
  }
  for (const n of list) {
    const btn = document.createElement('button');
    btn.className = 'note-item' + (n.id === currentNoteId ? ' active' : '');
    const t = document.createElement('strong');
    t.textContent = n.title || 'Sin título';
    const s = document.createElement('span');
    s.textContent = n.body.split('\n').find((l) => l.trim()) || 'Vacía';
    const time = document.createElement('time');
    time.textContent = relTime(n.updated);
    btn.append(t, s, time);
    btn.onclick = () => openNote(n.id);
    box.append(btn);
  }
}

function renderNotes() {
  renderNoteList();
  const note = data.notes.find((n) => n.id === currentNoteId);
  $('#noteEmpty').hidden = !!note;
  $('#noteForm').hidden = !note;
  $('#view-notas').classList.toggle('editing', !!note);
  if (note) {
    noteTitle.value = note.title;
    noteBody.value = note.body;
    $('#noteSaved').textContent = 'Guardado · ' + relTime(note.updated);
  }
}

function openNote(id) {
  currentNoteId = id;
  renderNotes();
}

$('#newNoteBtn').onclick = () => {
  const n = { id: uid(), title: '', body: '', updated: Date.now() };
  data.notes.push(n);
  save();
  $('#noteSearch').value = '';
  openNote(n.id);
  noteTitle.focus();
};

function onNoteInput() {
  const n = data.notes.find((x) => x.id === currentNoteId);
  if (!n) return;
  n.title = noteTitle.value;
  n.body = noteBody.value;
  n.updated = Date.now();
  save();
  $('#noteSaved').textContent = 'Guardado · ' + relTime(n.updated);
  renderNoteList();
}
noteTitle.oninput = onNoteInput;
noteBody.oninput = onNoteInput;
$('#noteSearch').oninput = renderNoteList;

$('#deleteNoteBtn').onclick = () => {
  if (!confirm('¿Borrar esta nota?')) return;
  data.notes = data.notes.filter((n) => n.id !== currentNoteId);
  currentNoteId = null;
  save();
  renderNotes();
};
$('#noteBack').onclick = () => { currentNoteId = null; renderNotes(); };

// =====================================================
//  CORCHO (pizarra de ideas)
// =====================================================
const COLORS = ['#fff59d', '#ffcdd2', '#bbdefb', '#c8e6c9', '#ffe0b2', '#e1bee7'];
const board = $('#board');
const SVG_NS = 'http://www.w3.org/2000/svg';
let topZ = 1;
const pinEls = new Map(); // id de la idea → su elemento en pantalla

// Capa transparente encima del corcho donde se dibujan los hilos
const strings = document.createElementNS(SVG_NS, 'svg');
strings.classList.add('strings');
const cutBtn = document.createElement('button');
cutBtn.className = 'cut-btn';
cutBtn.textContent = '✂️';
cutBtn.title = 'Cortar este hilo';
cutBtn.hidden = true;
board.append(strings, cutBtn);

let selectedLink = null;   // hilo pulsado (muestra las tijeras)
let drawingFrom = null;    // { pin, x, y } mientras tiendes un hilo nuevo

function renderBoard() {
  board.querySelectorAll('.pin').forEach((el) => el.remove());
  pinEls.clear();
  topZ = Math.max(1, ...data.pins.map((p) => p.z || 1));
  data.pins.forEach((p) => board.append(makePin(p)));
  drawStrings();
}

// ---------- Hilos rojos ----------

// Punto exacto de la chincheta, teniendo en cuenta que la nota está un poco girada
function tackPoint(p) {
  const el = pinEls.get(p.id);
  const w = el.offsetWidth, h = el.offsetHeight;
  const rot = el.classList.contains('dragging') ? 0 : p.rot;
  const a = (rot * Math.PI) / 180;
  const oy = 13 - h / 2; // la chincheta está a 13px del borde de arriba
  return { x: p.x + w / 2 - oy * Math.sin(a), y: p.y + h / 2 + oy * Math.cos(a) };
}

// Curva de un hilo entre dos puntos: cae un poco por su peso, como un hilo de verdad
function sag(A, B) {
  const dist = Math.hypot(B.x - A.x, B.y - A.y);
  const c = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + Math.min(90, dist * 0.18) };
  // Zona "pulsable" del hilo: la misma curva pero sin las puntas, para no tapar las chinchetas
  const at = (t) => ({
    x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * c.x + t * t * B.x,
    y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * c.y + t * t * B.y,
  });
  const trim = Math.min(0.45, 22 / Math.max(dist, 1));
  let hit = '';
  for (let i = 0; i <= 20; i++) {
    const q = at(trim + ((1 - 2 * trim) * i) / 20);
    hit += (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1);
  }
  return {
    d: `M${A.x},${A.y} Q${c.x},${c.y} ${B.x},${B.y}`,
    hit,
    mid: at(0.5),
  };
}

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function drawStrings() {
  strings.replaceChildren();
  const byId = new Map(data.pins.map((p) => [p.id, p]));
  const knotted = new Set();
  let selMid = null;

  const addString = (A, B, extraClass, linkId) => {
    const { d, hit, mid } = sag(A, B);
    strings.append(
      svgEl('path', { d, class: 'string-shadow' }),
      svgEl('path', { d, class: 'string ' + extraClass }),
      svgEl('path', { d, class: 'string-twist' }), // textura de hilo trenzado
    );
    if (linkId) strings.append(svgEl('path', { d: hit, class: 'string-hit', 'data-id': linkId }));
    return mid;
  };

  for (const l of data.links) {
    const a = byId.get(l.a), b = byId.get(l.b);
    if (!a || !b) continue;
    const mid = addString(tackPoint(a), tackPoint(b), l.id === selectedLink ? 'selected' : '', l.id);
    if (l.id === selectedLink) selMid = mid;
    knotted.add(a.id).add(b.id);
  }

  // Hilo que estás tendiendo ahora mismo (sigue al ratón o al dedo)
  if (drawingFrom) {
    addString(tackPoint(drawingFrom.pin), drawingFrom, 'temp', null);
    knotted.add(drawingFrom.pin.id);
  }

  // Un nudito atado alrededor de cada chincheta que tiene hilo
  for (const id of knotted) {
    const { x, y } = tackPoint(byId.get(id));
    const g = svgEl('g', { class: 'knot', transform: `translate(${x},${y})` });
    g.append(
      svgEl('circle', { r: 8.5 }),
      svgEl('path', { d: 'M-6,5 C-3,9 3,9 6,5' }),        // vuelta del nudo
      svgEl('path', { d: 'M2,8 q4,6 1,13' }),             // cabo suelto
      svgEl('path', { d: 'M-2,8 q-5,4 -3,10' }),          // otro cabo
    );
    strings.append(g);
  }

  cutBtn.hidden = !selMid;
  if (selMid) {
    cutBtn.style.left = selMid.x + 'px';
    cutBtn.style.top = selMid.y + 'px';
  }
}

// Pulsar un hilo lo selecciona; pulsar en otro sitio lo deselecciona
board.addEventListener('pointerdown', (e) => {
  if (e.target === cutBtn) return;
  const id = e.target.dataset && e.target.dataset.id;
  if (id) { e.stopPropagation(); selectedLink = id; drawStrings(); return; }
  if (selectedLink) { selectedLink = null; drawStrings(); }
}, true);

cutBtn.onclick = () => {
  data.links = data.links.filter((l) => l.id !== selectedLink);
  selectedLink = null;
  save();
  drawStrings();
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selectedLink) { selectedLink = null; drawStrings(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLink && !e.target.closest('input, textarea')) cutBtn.onclick();
});

// Arrastrar desde la chincheta tiende un hilo hasta la nota donde lo sueltes
function startString(e, p) {
  e.preventDefault();
  e.stopPropagation();
  const tack = e.currentTarget;
  tack.setPointerCapture(e.pointerId);
  const toBoard = (ev) => {
    const r = board.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  drawingFrom = { pin: p, ...toBoard(e) };
  board.classList.add('stringing');
  drawStrings();

  const move = (ev) => {
    Object.assign(drawingFrom, toBoard(ev));
    const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pin');
    board.querySelectorAll('.pin.target').forEach((el) => el.classList.remove('target'));
    if (over && over !== pinEls.get(p.id)) over.classList.add('target');
    drawStrings();
  };
  let finished = false;
  const up = (ev) => {
    if (finished) return; // puede llegar por pointerup y lostpointercapture a la vez
    finished = true;
    tack.removeEventListener('pointermove', move);
    tack.removeEventListener('pointerup', up);
    tack.removeEventListener('pointercancel', up);
    tack.removeEventListener('lostpointercapture', up);
    board.classList.remove('stringing');
    board.querySelectorAll('.pin.target').forEach((el) => el.classList.remove('target'));
    const over = ev.type === 'pointerup' && document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pin');
    const target = over && data.pins.find((x) => pinEls.get(x.id) === over);
    const exists = target && data.links.some((l) =>
      (l.a === p.id && l.b === target.id) || (l.a === target.id && l.b === p.id));
    if (target && target.id !== p.id && !exists) {
      data.links.push({ id: uid(), a: p.id, b: target.id });
      save();
    }
    drawingFrom = null;
    drawStrings();
  };
  tack.addEventListener('pointermove', move);
  tack.addEventListener('pointerup', up);
  tack.addEventListener('pointercancel', up);
  // si sueltas fuera de la ventana no llega "pointerup", pero sí esto: así el hilo nunca se queda colgando
  tack.addEventListener('lostpointercapture', up);
}

function makePin(p) {
  const el = document.createElement('div');
  el.className = 'pin';
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  el.style.zIndex = p.z || 1;
  el.style.setProperty('--c', p.color);
  el.style.setProperty('--r', p.rot + 'deg');

  const actions = document.createElement('div');
  actions.className = 'pin-actions';
  const colorBtn = document.createElement('button');
  colorBtn.textContent = '🎨';
  colorBtn.title = 'Cambiar color';
  colorBtn.onclick = () => {
    p.color = COLORS[(COLORS.indexOf(p.color) + 1) % COLORS.length];
    el.style.setProperty('--c', p.color);
    save();
  };
  const delBtn = document.createElement('button');
  delBtn.textContent = '✕';
  delBtn.title = 'Quitar del corcho';
  delBtn.onclick = () => {
    if (p.text.trim() && !confirm('¿Quitar esta idea del corcho?')) return;
    data.pins = data.pins.filter((x) => x.id !== p.id);
    data.links = data.links.filter((l) => l.a !== p.id && l.b !== p.id); // sus hilos también
    save();
    el.remove();
    pinEls.delete(p.id);
    drawStrings();
  };
  actions.append(colorBtn, delBtn);

  const tack = document.createElement('div');
  tack.className = 'tack';
  tack.title = 'Arrastra hasta otra idea para unirlas con hilo';
  tack.addEventListener('pointerdown', (e) => startString(e, p));

  const ta = document.createElement('textarea');
  ta.value = p.text;
  ta.placeholder = 'Una idea…';
  ta.oninput = () => { p.text = ta.value; save(); };
  ta.onblur = () => el.classList.remove('editing');

  el.append(tack, actions, ta);
  pinEls.set(p.id, el);

  // Arrastrar mueve la nota; un clic sin mover la abre para escribir.
  // (Funciona con ratón y con el dedo.)
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .tack')) return;
    if (el.classList.contains('editing') && e.target === ta) return; // escribiendo: deja seleccionar texto
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY, ox = p.x, oy = p.y;
    let moved = false;
    p.z = ++topZ;
    el.style.zIndex = p.z;
    el.setPointerCapture(e.pointerId);
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
      if (!moved) { moved = true; ta.blur(); el.classList.add('dragging'); }
      p.x = Math.max(0, Math.min(board.offsetWidth - el.offsetWidth, ox + ev.clientX - startX));
      p.y = Math.max(0, Math.min(board.offsetHeight - el.offsetHeight, oy + ev.clientY - startY));
      el.style.left = p.x + 'px';
      el.style.top = p.y + 'px';
      drawStrings(); // los hilos acompañan a la nota
    };
    const up = () => {
      el.classList.remove('dragging');
      drawStrings();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (moved) save();
      else startEditing(el);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });
  return el;
}

function startEditing(el) {
  const ta = el.querySelector('textarea');
  el.classList.add('editing');
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

$('#newPinBtn').onclick = () => {
  const wrap = $('#boardWrap');
  // aparece en la zona que estás viendo, repartida al azar para no taparse
  const spanX = Math.max(0, wrap.clientWidth - 230);
  const spanY = Math.max(0, wrap.clientHeight - 200);
  const p = {
    id: uid(),
    text: '',
    color: COLORS[data.pins.length % COLORS.length],
    rot: Math.round((Math.random() * 6 - 3) * 10) / 10,
    x: Math.round(wrap.scrollLeft + 20 + Math.random() * spanX),
    y: Math.round(wrap.scrollTop + 20 + Math.random() * spanY),
    z: ++topZ,
  };
  data.pins.push(p);
  save();
  const el = makePin(p);
  board.append(el);
  startEditing(el);
};

// =====================================================
//  CALENDARIO + TAREAS
// =====================================================
let viewMonth = new Date(); viewMonth.setDate(1);
let selectedDay = todayStr();
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function tasksOn(day) { return data.tasks.filter((t) => t.date === day); }

function renderCalendar() {
  $('#monthLabel').textContent = cap(viewMonth.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));
  const grid = $('#calGrid');
  grid.innerHTML = '';
  WEEKDAYS.forEach((w) => {
    const h = document.createElement('div');
    h.className = 'cal-head';
    h.textContent = w;
    grid.append(h);
  });

  // Empezamos en el lunes de la semana del día 1
  const start = new Date(viewMonth);
  start.setDate(1 - ((viewMonth.getDay() + 6) % 7));
  const today = todayStr();

  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = ymd(d);
    const tasks = tasksOn(key);

    const cell = document.createElement('button');
    cell.className = 'day';
    if (d.getMonth() !== viewMonth.getMonth()) cell.classList.add('other');
    if (key === today) cell.classList.add('today');
    if (key === selectedDay) cell.classList.add('selected');
    if (tasks.length) cell.classList.add('has-tasks');

    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = d.getDate();
    cell.append(num);

    tasks.slice(0, 3).forEach((t) => {
      const c = document.createElement('span');
      c.className = 'chip' + (t.done ? ' done' : '');
      c.textContent = t.text;
      cell.append(c);
    });
    if (tasks.length > 3) {
      const m = document.createElement('span');
      m.className = 'more';
      m.textContent = `+${tasks.length - 3} más`;
      cell.append(m);
    }
    cell.onclick = () => { selectedDay = key; renderCalendar(); };
    grid.append(cell);
  }
  renderDayPanel();
}

function taskItem(t, showDate) {
  const li = document.createElement('li');
  li.className = 'task' + (t.done ? ' done' : '');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = t.done;
  cb.onchange = () => { t.done = cb.checked; save(); renderCalendar(); };
  const txt = document.createElement('span');
  txt.className = 'txt';
  txt.textContent = t.text;
  li.append(cb, txt);
  if (showDate) {
    const when = document.createElement('span');
    when.className = 'when' + (t.date < todayStr() ? ' late' : '');
    when.textContent = t.date === todayStr() ? 'Hoy'
      : parseYmd(t.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    when.title = 'Ir a ese día';
    when.onclick = () => {
      selectedDay = t.date;
      viewMonth = parseYmd(t.date); viewMonth.setDate(1);
      renderCalendar();
    };
    li.append(when);
  }
  const x = document.createElement('button');
  x.className = 'x';
  x.textContent = '✕';
  x.title = 'Borrar tarea';
  x.onclick = () => { data.tasks = data.tasks.filter((k) => k.id !== t.id); save(); renderCalendar(); };
  li.append(x);
  return li;
}

function renderDayPanel() {
  const d = parseYmd(selectedDay);
  $('#dayLabel').textContent = selectedDay === todayStr()
    ? 'Hoy, ' + d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
    : cap(d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));

  const dayBox = $('#dayTasks');
  dayBox.innerHTML = '';
  const dayTasks = tasksOn(selectedDay);
  if (!dayTasks.length) dayBox.innerHTML = '<li class="empty">Nada apuntado este día</li>';
  dayTasks.forEach((t) => dayBox.append(taskItem(t, false)));

  const pendBox = $('#pendingTasks');
  pendBox.innerHTML = '';
  const pending = data.tasks.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date));
  if (!pending.length) pendBox.innerHTML = '<li class="empty">¡Todo hecho! 🎉</li>';
  pending.forEach((t) => pendBox.append(taskItem(t, true)));
}

$('#taskForm').onsubmit = (e) => {
  e.preventDefault();
  const text = $('#taskInput').value.trim();
  if (!text) return;
  data.tasks.push({ id: uid(), text, date: selectedDay, done: false });
  save();
  $('#taskInput').value = '';
  renderCalendar();
};
$('#prevMonth').onclick = () => { viewMonth.setMonth(viewMonth.getMonth() - 1); renderCalendar(); };
$('#nextMonth').onclick = () => { viewMonth.setMonth(viewMonth.getMonth() + 1); renderCalendar(); };
$('#todayBtn').onclick = () => {
  viewMonth = new Date(); viewMonth.setDate(1);
  selectedDay = todayStr();
  renderCalendar();
};

// =====================================================
//  Copia de seguridad (descargar / restaurar)
// =====================================================
$('#exportBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tablon-copia-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};
$('#importInput').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed.notes) || !Array.isArray(parsed.pins) || !Array.isArray(parsed.tasks)) throw 0;
    if (!confirm('Esto sustituye todo lo que tienes ahora por la copia. ¿Seguir?')) return;
    if (!Array.isArray(parsed.links)) parsed.links = []; // copias antiguas, sin hilos
    data = parsed;
    save();
    currentNoteId = null;
    showView(location.hash.slice(1));
  } catch {
    alert('Ese archivo no parece una copia de Tablón.');
  } finally {
    e.target.value = '';
  }
};

// ---------- Arranque ----------
showView(location.hash.slice(1));

// Modo sin conexión / app instalable
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Sin modo offline:', err));
}
