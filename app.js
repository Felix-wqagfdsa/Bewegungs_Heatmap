'use strict';
/* Pinkelkarte – Bewegungs-Heatmap + Pinkelorte. Alle Daten bleiben in IndexedDB auf dem Gerät. */

// ---------- Einstellungen ----------
const CFG = {
  maxAccuracy: 50,     // Punkte mit schlechterer GPS-Genauigkeit (m) werden verworfen
  minDistance: 15,     // erst nach so vielen Metern Bewegung wird ein neuer Punkt gespeichert …
  maxInterval: 60000,  // … oder spätestens nach 60 s (Verweildauer zählt in der Heatmap)
};

// Läuft die Seite in der iOS-App (Capacitor)? Dann native Plugins statt Browser-APIs.
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const BG = NATIVE ? Capacitor.registerPlugin('BackgroundGeolocation') : null;
const FS = NATIVE ? Capacitor.registerPlugin('Filesystem') : null;
const SHARE = NATIVE ? Capacitor.registerPlugin('Share') : null;

// ---------- IndexedDB ----------
const dbReady = new Promise((resolve, reject) => {
  const req = indexedDB.open('pinkelkarte', 1);
  req.onupgradeneeded = () => {
    const db = req.result;
    const pts = db.createObjectStore('points', { keyPath: 'id', autoIncrement: true });
    pts.createIndex('t', 't');
    db.createObjectStore('spots', { keyPath: 'id', autoIncrement: true });
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function dbOp(store, mode, fn) {
  const db = await dbReady;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const r = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
    tx.onerror = () => reject(tx.error);
  });
}
const getAll = (s) => dbOp(s, 'readonly', (st) => st.getAll());
const getSince = (t) => dbOp('points', 'readonly', (st) => st.index('t').getAll(IDBKeyRange.lowerBound(t)));
const put = (s, v) => dbOp(s, 'readwrite', (st) => st.put(v));
const del = (s, id) => dbOp(s, 'readwrite', (st) => st.delete(id));
const clear = (s) => dbOp(s, 'readwrite', (st) => st.clear());
const count = (s) => dbOp(s, 'readonly', (st) => st.count());
const bulkAdd = (s, items) => dbOp(s, 'readwrite', (st) => { items.forEach((i) => st.put(i)); });

// ---------- Helfer ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (t) => new Date(t).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const toLocalInput = (t) => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
function distance(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
let toastTimer;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
const prefs = JSON.parse(localStorage.getItem('pk-prefs') || '{}');
const savePrefs = () => localStorage.setItem('pk-prefs', JSON.stringify(prefs));

// ---------- Karte ----------
const map = L.map('map', { zoomControl: false }).setView(prefs.view?.c || [51.16, 10.45], prefs.view?.z || 6);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19, attribution: '© OpenStreetMap',
}).addTo(map);
map.on('moveend', () => { prefs.view = { c: [map.getCenter().lat, map.getCenter().lng], z: map.getZoom() }; savePrefs(); });

const heat = L.heatLayer([], { radius: 16, blur: 18, maxZoom: 17, minOpacity: 0.35 });
const spotLayer = L.layerGroup();
let meMarker = null, meCircle = null;

function showMe(lat, lng, acc) {
  if (!meMarker) {
    meMarker = L.marker([lat, lng], { icon: L.divIcon({ className: '', html: '<div class="me-icon"></div>', iconSize: [18, 18] }), interactive: false }).addTo(map);
    meCircle = L.circle([lat, lng], { radius: acc, weight: 1, color: '#2f80ed', fillOpacity: 0.1, interactive: false }).addTo(map);
  } else {
    meMarker.setLatLng([lat, lng]); meCircle.setLatLng([lat, lng]).setRadius(acc);
  }
}

// ---------- Heatmap ----------
let rangeStart = 0;
async function loadHeat() {
  const days = Number($('range').value);
  rangeStart = days === 0 ? 0 : days === 1 ? new Date().setHours(0, 0, 0, 0) : Date.now() - days * 864e5;
  const pts = await getSince(rangeStart);
  heat.setLatLngs(pts.map((p) => [p.lat, p.lng]));
  return pts;
}

// ---------- Aufzeichnung ----------
let watchId = null, lastSaved = null, wakeLock = null, sessionCount = 0, firstFix = true;

async function lockScreen() {
  if (!$('keepAwake').checked || !('wakeLock' in navigator) || watchId === null) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch { /* nicht erlaubt */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') lockScreen(); });

function startTracking() {
  sessionCount = 0; firstFix = true;
  if (NATIVE) {
    // iOS-App: native Aufzeichnung, läuft auch bei gesperrtem Bildschirm weiter
    watchId = 'pending';
    BG.addWatcher({
      backgroundTitle: 'Pinkelkarte zeichnet auf',
      backgroundMessage: 'Deine Bewegung wird für die Heatmap aufgezeichnet.',
      requestPermissions: true,
      stale: false,
      distanceFilter: 10,
    }, (loc, err) => {
      if (err) {
        if (err.code === 'NOT_AUTHORIZED') {
          stopTracking();
          if (confirm('Die Pinkelkarte braucht Zugriff auf deinen Standort. Einstellungen öffnen?')) BG.openSettings();
        }
        return;
      }
      if (loc) onPosition({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy }, timestamp: loc.time });
    }).then((id) => { if (watchId === 'pending') watchId = id; else BG.removeWatcher({ id }); });
  } else {
    if (!('geolocation' in navigator)) return toast('Dieses Gerät kann keinen Standort liefern.');
    watchId = navigator.geolocation.watchPosition(onPosition, onPosError,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    lockScreen();
  }
  prefs.tracking = true; savePrefs();
  updateTrackUI();
}
function stopTracking() {
  if (watchId !== null) {
    if (NATIVE) { if (watchId !== 'pending') BG.removeWatcher({ id: watchId }); }
    else navigator.geolocation.clearWatch(watchId);
  }
  watchId = null; lastSaved = null;
  wakeLock?.release().catch(() => {}); wakeLock = null;
  prefs.tracking = false; savePrefs();
  updateTrackUI();
  if (sessionCount) toast(`${sessionCount} Punkte gespeichert`);
  refreshStats();
}
function updateTrackUI() {
  const on = watchId !== null;
  $('btnTrack').textContent = on ? '■ Stopp' : '▶ Aufzeichnen';
  $('btnTrack').classList.toggle('recording', on);
  $('status').classList.toggle('hidden', !on);
  $('statusText').textContent = `Aufzeichnung läuft · ${sessionCount} Punkte`;
}

async function onPosition(pos) {
  const { latitude: lat, longitude: lng, accuracy } = pos.coords;
  showMe(lat, lng, accuracy);
  if (firstFix) { map.setView([lat, lng], Math.max(map.getZoom(), 16)); firstFix = false; }
  if (accuracy > CFG.maxAccuracy) return;
  const t = pos.timestamp || Date.now();
  if (lastSaved && distance(lastSaved, { lat, lng }) < CFG.minDistance && t - lastSaved.t < CFG.maxInterval) return;
  const p = { t, lat: +lat.toFixed(6), lng: +lng.toFixed(6), acc: Math.round(accuracy) };
  lastSaved = p;
  await put('points', p);
  sessionCount++;
  if (t >= rangeStart) heat.addLatLng([p.lat, p.lng]);
  $('statusText').textContent = `Aufzeichnung läuft · ${sessionCount} Punkte`;
}
function onPosError(err) {
  if (err.code === err.PERMISSION_DENIED) {
    toast('Standortzugriff verweigert – bitte in den Einstellungen erlauben.');
    stopTracking();
  } else {
    $('statusText').textContent = 'Warte auf GPS …';
  }
}
$('btnTrack').onclick = () => (watchId === null ? startTracking() : stopTracking());

// ---------- Pinkelorte ----------
const spotIcon = L.divIcon({ className: '', html: '<div class="spot-icon">💧</div>', iconSize: [26, 26], iconAnchor: [13, 24], popupAnchor: [0, -22] });
let spots = [];

async function loadSpots() {
  spots = (await getAll('spots')).sort((a, b) => b.t - a.t);
  spotLayer.clearLayers();
  for (const s of spots) {
    const m = L.marker([s.lat, s.lng], { icon: spotIcon }).addTo(spotLayer);
    m.bindPopup(() => {
      const div = document.createElement('div');
      div.innerHTML = `<b>${esc(s.note) || 'Pinkelort'}</b><br>${fmtDate(s.t)}<br>` +
        `<span style="color:#d4a72c">${'★'.repeat(s.rating || 0)}</span>${'☆'.repeat(5 - (s.rating || 0))}<br>`;
      const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = 'Bearbeiten';
      b.onclick = () => { map.closePopup(); openSpot(s); };
      div.append(b); return div;
    });
  }
  renderSpotList();
}

function renderSpotList() {
  const ul = $('spotList');
  ul.innerHTML = spots.length ? '' : '<p class="muted small">Noch keine Pinkelorte eingetragen.</p>';
  for (const s of spots) {
    const li = document.createElement('li');
    li.innerHTML = `<span>💧</span><div class="t"><div>${esc(s.note) || 'Pinkelort'}</div><small>${fmtDate(s.t)} · ${'★'.repeat(s.rating || 0)}</small></div>`;
    li.onclick = () => { $('menu').close(); map.setView([s.lat, s.lng], 18); };
    ul.append(li);
  }
}

let editing = null, rating = 3;
function setStars(v) { rating = v; document.querySelectorAll('#stars button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= v)); }
document.querySelectorAll('#stars button').forEach((b) => (b.onclick = () => setStars(+b.dataset.v)));

function openSpot(spot) {
  editing = spot;
  const f = $('spotForm');
  $('spotTitle').textContent = spot.id ? 'Pinkelort bearbeiten' : 'Neuer Pinkelort';
  $('spotCoords').textContent = `${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`;
  f.note.value = spot.note || '';
  f.when.value = toLocalInput(spot.t);
  setStars(spot.rating ?? 3);
  $('spotDelete').hidden = !spot.id;
  $('spotDialog').showModal();
}
$('spotDialog').addEventListener('close', async () => {
  if ($('spotDialog').returnValue !== 'save' || !editing) return;
  const f = $('spotForm');
  const s = { ...editing, note: f.note.value.trim(), t: new Date(f.when.value).getTime() || Date.now(), rating };
  await put('spots', s);
  toast(editing.id ? 'Gespeichert' : '💧 Pinkelort eingetragen');
  editing = null;
  await loadSpots(); refreshStats();
});
$('spotDelete').onclick = async () => {
  if (!editing?.id || !confirm('Diesen Pinkelort löschen?')) return;
  await del('spots', editing.id);
  editing = null; $('spotDialog').close(); await loadSpots(); refreshStats();
};

$('btnSpot').onclick = () => {
  if (!('geolocation' in navigator)) return toast('Kein Standort verfügbar – lange auf die Karte drücken.');
  toast('Bestimme Standort …');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude: lat, longitude: lng, accuracy } = pos.coords;
      showMe(lat, lng, accuracy);
      map.setView([lat, lng], Math.max(map.getZoom(), 17));
      openSpot({ lat: +lat.toFixed(6), lng: +lng.toFixed(6), t: Date.now(), acc: Math.round(accuracy) });
    },
    () => toast('Standort nicht verfügbar – lange auf die Karte drücken, um manuell einzutragen.'),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
};
// Langer Druck / Rechtsklick auf die Karte
map.on('contextmenu', (e) => openSpot({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6), t: Date.now() }));

// ---------- Menü ----------
async function refreshStats() {
  const [n, all] = await Promise.all([count('points'), getAll('points')]);
  let km = 0;
  for (let i = 1; i < all.length; i++) {
    // Lücken > 10 min oder Sprünge > 2 km gelten als neue Strecke
    if (all[i].t - all[i - 1].t < 600000) { const d = distance(all[i - 1], all[i]); if (d < 2000) km += d; }
  }
  $('stats').innerHTML =
    `<div><b>${n.toLocaleString('de-DE')}</b><span>GPS-Punkte</span></div>` +
    `<div><b>${(km / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })}</b><span>km unterwegs</span></div>` +
    `<div><b>${spots.length}</b><span>Pinkelorte</span></div>`;
}
$('btnMenu').onclick = () => { refreshStats(); $('menu').showModal(); };
$('menuClose').onclick = () => $('menu').close();
$('menu').addEventListener('click', (e) => { if (e.target === $('menu')) $('menu').close(); });

$('range').value = prefs.range ?? '0';
$('range').onchange = () => { prefs.range = $('range').value; savePrefs(); loadHeat(); };
function bindToggle(id, layer) {
  const el = $(id); el.checked = prefs[id] ?? true;
  const apply = () => { el.checked ? layer.addTo(map) : map.removeLayer(layer); prefs[id] = el.checked; savePrefs(); };
  el.onchange = apply; apply();
}
bindToggle('showHeat', heat);
bindToggle('showSpots', spotLayer);
$('keepAwake').checked = prefs.keepAwake ?? true;
$('keepAwake').onchange = () => { prefs.keepAwake = $('keepAwake').checked; savePrefs(); $('keepAwake').checked ? lockScreen() : wakeLock?.release(); };

// ---------- Backup ----------
$('btnExport').onclick = async () => {
  const data = { app: 'pinkelkarte', version: 1, exported: new Date().toISOString(), points: await getAll('points'), spots: await getAll('spots') };
  const name = `pinkelkarte-${new Date().toISOString().slice(0, 10)}.json`;
  if (NATIVE) {
    try {
      const { uri } = await FS.writeFile({ path: name, data: JSON.stringify(data), directory: 'CACHE', encoding: 'utf8' });
      await SHARE.share({ title: 'Pinkelkarte Backup', files: [uri] });
    } catch (e) { if (!/cancel/i.test(e?.message || '')) toast('Export fehlgeschlagen: ' + (e?.message || e)); }
    return;
  }
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Pinkelkarte Backup' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('fileImport').onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'pinkelkarte') throw new Error('Keine Pinkelkarte-Datei');
    const valid = (x) => Number.isFinite(x?.lat) && Number.isFinite(x?.lng) && Number.isFinite(x?.t);
    const haveT = new Set((await getAll('points')).map((p) => p.t));
    const newPts = (data.points || []).filter((p) => valid(p) && !haveT.has(p.t)).map(({ id, ...p }) => p);
    const haveS = new Set(spots.map((s) => `${s.t}|${s.lat}|${s.lng}`));
    const newSpots = (data.spots || []).filter((s) => valid(s) && !haveS.has(`${s.t}|${s.lat}|${s.lng}`)).map(({ id, ...s }) => s);
    await bulkAdd('points', newPts); await bulkAdd('spots', newSpots);
    toast(`Importiert: ${newPts.length} Punkte, ${newSpots.length} Pinkelorte`);
    await Promise.all([loadHeat(), loadSpots()]); refreshStats();
  } catch (err) { toast('Import fehlgeschlagen: ' + err.message); }
};
$('btnClearTrack').onclick = async () => {
  if (!confirm('Alle Bewegungsdaten unwiderruflich löschen? (Pinkelorte bleiben)')) return;
  await clear('points'); await loadHeat(); refreshStats(); toast('Bewegungsdaten gelöscht');
};
$('btnClearAll').onclick = async () => {
  if (!confirm('Wirklich ALLES löschen – Bewegungsdaten und Pinkelorte?')) return;
  await clear('points'); await clear('spots'); await Promise.all([loadHeat(), loadSpots()]); refreshStats(); toast('Alles gelöscht');
};

// ---------- Start ----------
(async () => {
  if (NATIVE) {
    $('keepAwake').closest('label').hidden = true; // nativ nicht nötig
    $('persistInfo').textContent = 'Die Daten liegen nur in dieser App. Beim Löschen der App sind sie weg – also ab und zu ein Backup exportieren.';
  } else if (navigator.storage?.persist) {
    const ok = await navigator.storage.persist().catch(() => false);
    $('persistInfo').textContent = ok
      ? 'Speicher ist als dauerhaft markiert. Trotzdem ab und zu ein Backup exportieren.'
      : 'Der Browser darf die Daten bei Speichermangel löschen – App zum Startbildschirm hinzufügen und regelmäßig ein Backup exportieren.';
  }
  await Promise.all([loadHeat(), loadSpots()]);
  if (prefs.tracking) startTracking(); // nach Neuladen weiter aufzeichnen
})();

if (!NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
