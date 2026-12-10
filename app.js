// =====================================================
//  Tablón — notas + corcho de ideas + calendario
//  Todo se guarda en el propio navegador (localStorage).
// =====================================================

const STORAGE_KEY = 'tablon-v1';
const $ = (sel) => document.querySelector(sel);

// ---------- Datos ----------
function loadData() {
  const empty = { notes: [], pins: [], tasks: [] };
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
let topZ = 1;

function renderBoard() {
  board.innerHTML = '';
  topZ = Math.max(1, ...data.pins.map((p) => p.z || 1));
  data.pins.forEach((p) => board.append(makePin(p)));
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
    save();
    el.remove();
  };
  actions.append(colorBtn, delBtn);

  const ta = document.createElement('textarea');
  ta.value = p.text;
  ta.placeholder = 'Una idea…';
  ta.oninput = () => { p.text = ta.value; save(); };
  ta.onblur = () => el.classList.remove('editing');

  el.append(actions, ta);

  // Arrastrar mueve la nota; un clic sin mover la abre para escribir.
  // (Funciona con ratón y con el dedo.)
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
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
    };
    const up = () => {
      el.classList.remove('dragging');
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
