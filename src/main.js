import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

const $ = (selector, scope = document) => scope.querySelector(selector);
const app = $('#app');

const settings = {
  night: localStorage.getItem('night') !== 'false',
  sound: localStorage.getItem('sound') !== 'false',
  alertDistance: Number(localStorage.getItem('alertDistance') || 1500),
  layers: JSON.parse(localStorage.getItem('layers') || '{"restrictions":true,"radar":true,"camera":true,"ambush":true,"weigh":true,"fuel":true,"reports":true}')
};

app.innerHTML = `
  <main class="app-shell">
    <section id="mapScreen" class="screen active">
      <div id="map"></div>
      <header class="top-bar">
        <button id="backBtn" class="icon-btn hidden" aria-label="رجوع">←</button>
        <div class="search-wrap">
          <span class="search-icon">⌕</span>
          <input id="search" inputmode="search" autocomplete="off" placeholder="ابحث عن مكان داخل السعودية" />
          <button id="clearSearch" class="clear-search hidden" aria-label="مسح">×</button>
        </div>
        <button id="settingsBtn" class="icon-btn" aria-label="الإعدادات">⚙</button>
      </header>
      <div id="searchResults" class="search-results hidden"></div>

      <div class="speed-card">
        <div class="speed-ring"><span id="speed">0</span><small>كم/س</small></div>
        <div id="limitSign" class="limit-sign hidden"><span id="roadLimit">--</span><small>حد الطريق</small></div>
      </div>

      <div id="weather" class="weather-card"><span>الطقس</span><b>--°</b><small>Open-Meteo</small></div>

      <div class="right-controls">
        <button id="locateBtn" class="round-btn" aria-label="موقعي">◎</button>
        <button id="keyBtn" class="round-btn" aria-label="مفتاح الألوان">▦</button>
      </div>

      <button id="reportBtn" class="report-btn"><span>!</span> بلّغ</button>
      <div id="routeCard" class="route-card hidden">
        <div><b id="routeTitle">المسار</b><small id="routeMeta"></small></div>
        <button id="clearRoute" aria-label="إنهاء المسار">×</button>
      </div>
    </section>

    <section id="alertsScreen" class="screen">
      <header class="page-header"><div><small>تنبيهات الحركة</small><h1>تنبيه اقتراب</h1></div><button class="icon-btn">•••</button></header>
      <div class="page-content">
        <div class="alert-status"><span class="pulse-dot"></span><div><b>المراقبة نشطة</b><small id="alertStatusText">في انتظار تحديد موقعك</small></div></div>
        <h2>التنبيهات القادمة</h2>
        <div id="alertsList" class="list"></div>
        <button id="testAlert" class="secondary-btn">اختبر تنبيهًا تجريبيًا</button>
      </div>
    </section>

    <section id="stationsScreen" class="screen">
      <header class="page-header"><div><small>الخدمات القريبة</small><h1>أقرب المحطات</h1></div><button id="refreshStations" class="icon-btn">↻</button></header>
      <div class="page-content">
        <div class="station-filters"><button class="chip active" data-kind="all">الكل</button><button class="chip" data-kind="fuel">وقود</button><button class="chip" data-kind="service">خدمة</button></div>
        <div id="stationsList" class="list"></div>
      </div>
    </section>

    <section id="restrictionsScreen" class="screen">
      <header class="page-header"><div><small>المعلومات والبلاغات</small><h1>الحظر والبلاغات</h1></div></header>
      <div class="page-content">
        <a id="scheduleDownload" class="schedule-card" download="saudi-truck-ban-schedule.csv" href="data:text/csv;charset=utf-8,%D8%A7%D8%B3%D9%85%20%D8%A7%D9%84%D9%85%D8%AF%D9%8A%D9%86%D8%A9,%D8%A7%D9%84%D8%B3%D8%A8%D8%A8,%D8%A7%D9%84%D9%85%D9%84%D9%81">
          <span>⇩</span><div><b>جداول المنع اليومية</b><small>تنزيل CSV — يعمل بدون تسجيل</small></div>
        </a>
        <h2>بلاغات السائقين</h2>
        <div id="reportsList" class="list"></div>
        <button id="truckNav" class="primary-btn">بدء ملاحة الشاحنات</button>
      </div>
    </section>

    <nav class="bottom-nav">
      <button class="nav-item active" data-screen="mapScreen"><span>⌖</span><small>الخريطة</small></button>
      <button class="nav-item" data-screen="alertsScreen"><span>◉</span><small>تنبيه اقتراب</small></button>
      <button class="nav-item" data-screen="stationsScreen"><span>⛽</span><small>أقرب المحطات</small></button>
      <button class="nav-item" data-screen="restrictionsScreen"><span>⚑</span><small>الحظر والبلاغات</small></button>
    </nav>
  </main>

  <div id="settingsPanel" class="panel hidden">
    <div class="panel-head"><button id="closeSettings" class="icon-btn">×</button><h2>الإعدادات</h2></div>
    <div class="setting-row"><div><b>الوضع الليلي</b><small>إضاءة الخريطة والواجهة</small></div><label class="switch"><input id="nightToggle" type="checkbox"><span></span></label></div>
    <div class="setting-row"><div><b>تنبيه صوتي</b><small>تشغيل قبل الاقتراب</small></div><label class="switch"><input id="soundToggle" type="checkbox"><span></span></label></div>
    <div class="setting-row"><div><b>مسافة التنبيه</b><small>المسافة قبل الخطر</small></div><select id="distanceSetting"><option value="800">800 م</option><option value="1500">1.5 كم</option><option value="3000">3 كم</option></select></div>
    <h3>الطبقات</h3>
    <div id="layerSettings"></div>
  </div>

  <div id="keyPanel" class="panel hidden">
    <div class="panel-head"><button id="closeKey" class="icon-btn">×</button><h2>مفتاح الألوان</h2></div>
    <div class="key-grid">
      <div><i style="background:#ff3b30"></i><span>طريق محظور للشاحنات</span></div>
      <div><i style="background:#ff8a3d"></i><span>رادار ثابت</span></div>
      <div><i style="background:#3aa8ff"></i><span>كاميرا ثابتة</span></div>
      <div><i style="background:#b85cff"></i><span>كمين ثابت</span></div>
      <div><i style="background:#38d39f"></i><span>ميزان حمولة</span></div>
      <div><i style="background:#ffd84d"></i><span>ازدحام — تجريبي</span></div>
      <div><i class="dashed"></i><span>متوقف أو مغلق — تجريبي</span></div>
    </div>
  </div>

  <div id="reportPanel" class="panel hidden">
    <div class="panel-head"><button id="closeReport" class="icon-btn">×</button><h2>إضافة بلاغ جديد</h2></div>
    <div class="report-options">
      <button data-report="congestion"><span style="color:#ffd84d">●</span><b>ازدحام</b></button>
      <button data-report="stopped"><span style="color:#ff3b30">╍</span><b>متوقف / مغلق</b></button>
    </div>
    <small class="expiry-note">تنتهي صلاحية البلاغ بعد 45 دقيقة ويُوسَم «غير مؤكد». يُحفظ على هذا الجهاز ولا يظهر للسائقين الآخرين.</small>
  </div>
`;

const saudiBounds = L.latLngBounds([[16.3, 34.5], [32.2, 55.7]]);
const map = L.map('map', {
  center: [23.8859, 45.0792],
  zoom: 6,
  zoomControl: false,
  attributionControl: true,
  minZoom: 5,
  maxZoom: 19,
  maxBounds: saudiBounds.pad(0.2),
  maxBoundsVisibility: 'soft'
});

const tileUrl = settings.night
  ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
  : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const tiles = L.tileLayer(tileUrl, {
  subdomains: 'abcd',
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
}).addTo(map);
tiles.on('tileerror', () => {
  if (!window.__osmFallback) {
    window.__osmFallback = true;
    tiles.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
  }
});

let userMarker = null;
let accuracyCircle = null;
let headingMarker = null;
let pinMarker = null;
let routeLine = null;
let watchId = null;
let currentPosition = null;
let heading = 0;
let allStations = [];
let allHazards = [];
let reportMarkers = L.layerGroup().addTo(map);
let fetchedReportKey = '';

const markerIcon = (color, text = '') => L.divIcon({
  className: 'custom-marker',
  html: `<div style="background:${color}" class="marker-dot">${text}</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17]
});

function switchScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.screen === id));
  if (id === 'stationsScreen') refreshStations();
  if (id === 'restrictionsScreen') renderReports();
  if (id === 'alertsScreen') renderAlerts();
  setTimeout(() => map.invalidateSize(), 100);
}

document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => switchScreen(btn.dataset.screen)));

function updateLocation(position) {
  const latlng = L.latLng(position.coords.latitude, position.coords.longitude);
  currentPosition = latlng;
  const speedKmh = position.coords.speed != null && position.coords.speed >= 0
    ? position.coords.speed * 3.6
    : 0;
  $('#speed').textContent = Math.round(speedKmh);
  const accuracy = position.coords.accuracy || 20;
  if (!saudiBounds.contains(latlng)) return;
  if (!userMarker) {
    userMarker = L.marker(latlng, { icon: markerIcon('#377dff', '›'), zIndexOffset: 1000 }).addTo(map);
    accuracyCircle = L.circle(latlng, { radius: accuracy, color: '#377dff', fillColor: '#377dff', fillOpacity: 0.12, weight: 1 }).addTo(map);
  } else {
    userMarker.setLatLng(latlng);
    accuracyCircle.setLatLng(latlng).setRadius(accuracy);
  }
  $('#alertStatusText').textContent = 'موقعك مُحدَّث ومنطقة الخطر مراقبة';
  map.setView(latlng, Math.max(map.getZoom(), 13), { animate: true });
  updateWeather(latlng);
  const roadLimits = allHazards.filter(h => h.limit);
  const nearestLimit = roadLimits
    .map(h => ({ ...h, d: map.distance(latlng, [h.lat, h.lng]) }))
    .sort((a, b) => a.d - b.d)[0];
  if (nearestLimit && nearestLimit.d < 300) {
    $('#limitSign').classList.remove('hidden');
    $('#roadLimit').textContent = nearestLimit.limit;
    if (speedKmh > nearestLimit.limit + 5) {
      $('#limitSign').classList.add('over-limit');
      if (settings.sound && !window.__speedWarn) {
        window.__speedWarn = true;
        navigator.vibrate?.([220, 100, 220]);
        setTimeout(() => { window.__speedWarn = false; }, 10000);
      }
    } else {
      $('#limitSign').classList.remove('over-limit');
    }
  } else {
    $('#limitSign').classList.add('hidden');
  }
  renderNearbyHazards();
  if (position.coords.heading != null && Number.isFinite(position.coords.heading)) heading = position.coords.heading;
  userMarker.getElement()?.style.setProperty('--heading', `${heading}deg`);
}

function startLocation() {
  if (!navigator.geolocation) {
    alert('الموقع الجغرافي غير متاح في هذا الجهاز.');
    return;
  }
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(updateLocation, error => {
    $('#alertStatusText').textContent = error.code === 1 ? 'إذن الموقع مطلوب للتنبيهات' : 'تعذر تحديد الموقع';
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 });
  navigator.geolocation.getCurrentPosition(p => updateLocation(p), () => {}, { enableHighAccuracy: true, timeout: 10000 });
}

$('#locateBtn').addEventListener('click', () => {
  startLocation();
  if (currentPosition) map.setView(currentPosition, 15);
});

window.addEventListener('deviceorientation', e => {
  if (e.alpha != null) {
    heading = e.alpha;
    userMarker?.getElement()?.style.setProperty('--heading', `${heading}deg`);
  }
});

const searchInput = $('#search');
let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const q = searchInput.value.trim();
  $('#clearSearch').classList.toggle('hidden', !q);
  if (q.length < 3) return $('#searchResults').classList.add('hidden');
  searchTimer = setTimeout(() => searchPlaces(q), 1000);
});
$('#clearSearch').addEventListener('click', () => {
  searchInput.value = '';
  $('#searchResults').classList.add('hidden');
  $('#clearSearch').classList.add('hidden');
});

async function searchPlaces(query) {
  const box = '16.3,34.5,32.2,55.7';
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=ar&countrycodes=sa&bounded=1&viewbox=${box}&limit=8&q=${encodeURIComponent(query)}`;
  const resultsBox = $('#searchResults');
  resultsBox.innerHTML = '<div class="search-loading">جارِ البحث…</div>';
  resultsBox.classList.remove('hidden');
  try {
    const res = await fetch(url, { headers: { 'Accept-Language': 'ar-SA,ar;q=0.9' } });
    const data = await res.json();
    resultsBox.innerHTML = data.length ? data.map((item, i) => `
      <button data-index="${i}" class="search-result"><span>⌖</span><div><b>${escapeHtml(item.display_name.split(',')[0])}</b><small>${escapeHtml(item.display_name)}</small></div></button>
    `).join('') : '<div class="search-loading">لا توجد نتائج داخل السعودية</div>';
    resultsBox.querySelectorAll('.search-result').forEach((el, i) => el.addEventListener('click', () => selectSearchResult(data[i])));
  } catch {
    resultsBox.innerHTML = '<div class="search-loading">تعذر الاتصال بالبحث</div>';
  }
}

async function reverseAddress(lat, lng) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=ar&lat=${lat}&lon=${lng}&zoom=18`);
    const data = await res.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

function selectSearchResult(item) {
  const latlng = L.latLng(Number(item.lat), Number(item.lon));
  map.setView(latlng, 17);
  placePin(latlng, item.display_name);
  $('#searchResults').classList.add('hidden');
  searchInput.value = item.display_name.split(',')[0];
}

function placePin(latlng, address) {
  if (pinMarker) pinMarker.setLatLng(latlng);
  else pinMarker = L.marker(latlng, { icon: markerIcon('#ff5b5b', ''), draggable: true }).addTo(map);
  pinMarker.bindPopup(`<div class="pin-popup"><b>وجهة مختارة</b><small>${escapeHtml(address)}</small><button id="navigatePin">ملاحة إلى هنا</button></div>`).openPopup();
  pinMarker.off('dragend').on('dragend', async e => {
    const p = e.target.getLatLng();
    const addr = await reverseAddress(p.lat, p.lng);
    pinMarker.setPopupContent(`<div class="pin-popup"><b>وجهة مختارة</b><small>${escapeHtml(addr)}</small><button id="navigatePin">ملاحة إلى هنا</button></div>`);
    setTimeout(bindNavigatePin, 0);
  });
  setTimeout(bindNavigatePin, 0);
}

function bindNavigatePin() {
  $('#navigatePin')?.addEventListener('click', () => navigateTo(pinMarker.getLatLng()));
}

map.on('click', async e => {
  if (e.originalEvent.target.closest('.leaflet-control')) return;
  const address = await reverseAddress(e.latlng.lat, e.latlng.lng);
  placePin(e.latlng, address);
});

async function navigateTo(destination) {
  if (!currentPosition) {
    alert('فعّل موقعك أولًا للملاحة.');
    startLocation();
    return;
  }
  const url = `https://router.project-osrm.org/route/v1/driving/${currentPosition.lng},${currentPosition.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
  $('#routeTitle').textContent = 'مسار تجريبي — راجع قيود الشاحنات';
  $('#routeMeta').textContent = 'جارِ حساب المسار…';
  $('#routeCard').classList.remove('hidden');
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!data.routes?.[0]) throw new Error('no route');
    const route = data.routes[0];
    if (routeLine) map.removeLayer(routeLine);
    routeLine = L.geoJSON(route.geometry, { style: { color: '#3aa8ff', weight: 7, opacity: 0.9 } }).addTo(map);
    map.fitBounds(routeLine.getBounds(), { padding: [80, 80] });
    const km = route.distance / 1000;
    const minutes = Math.round(route.duration / 60);
    $('#routeMeta').textContent = `${km.toFixed(km >= 100 ? 0 : 1)} كم · ${minutes} د`;
  } catch {
    $('#routeMeta').textContent = 'تعذر حساب المسار';
  }
}
$('#clearRoute').addEventListener('click', () => {
  if (routeLine) map.removeLayer(routeLine);
  routeLine = null;
  $('#routeCard').classList.add('hidden');
});

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value ?? '';
  return div.innerHTML;
}

async function updateWeather(latlng) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latlng.lat}&longitude=${latlng.lng}&current=temperature_2m&timezone=AUTO`);
    const data = await res.json();
    $('#weather').innerHTML = `<span>الطقس</span><b>${Math.round(data.current.temperature_2m)}°</b><small>Open-Meteo</small>`;
  } catch {}
}

const hazardLayers = {
  restrictions: L.layerGroup(),
  radar: L.layerGroup(),
  camera: L.layerGroup(),
  ambush: L.layerGroup(),
  weigh: L.layerGroup(),
  fuel: L.layerGroup()
};
Object.values(hazardLayers).forEach(g => g.addTo(map));

const reportStoreKey = 'masar-reports-v1';

function getReports() {
  const now = Date.now();
  const reports = JSON.parse(localStorage.getItem(reportStoreKey) || '[]');
  return reports
    .filter(r => r.expiresAt > now)
    .map(r => ({ ...r, ageLabel: formatAge(now - r.createdAt) }));
}

function saveReports(reports) {
  localStorage.setItem(reportStoreKey, JSON.stringify(reports));
  renderReports();
  renderReportMarkers();
}

function formatAge(ms) {
  const minutes = Math.max(1, Math.floor(ms / 60000));
  return minutes < 60 ? `منذ ${minutes} د` : `منذ ${Math.floor(minutes / 60)} س`;
}

function renderReports() {
  const reports = getReports();
  const box = $('#reportsList');
  box.innerHTML = reports.length ? reports.map(r => `
    <article class="list-card report-card">
      <div class="list-icon ${r.type === 'congestion' ? 'yellow' : 'red'}">${r.type === 'congestion' ? '≋' : '╍'}</div>
      <div class="list-main"><b>${r.type === 'congestion' ? 'ازدحام' : 'متوقف / مغلق'} <em>تجريبي — غير مؤكد</em></b><small>${r.address || `${r.lat.toFixed(4)}, ${r.lng.toFixed(4)}`}</small><small>${r.ageLabel} · ينتهي خلال ${formatRemaining(r.expiresAt)}</small></div>
    </article>
  `).join('') : '<div class="empty-state"><span>○</span><b>لا بلاغات نشطة</b><small>لن يُعرض ازدحام أو توقف دون بلاغ سائق، وهو غير مؤكد لمدة 45 دقيقة.</small></div>';
  renderReportMarkers();
}

function formatRemaining(expiresAt) {
  const minutes = Math.max(0, Math.ceil((expiresAt - Date.now()) / 60000));
  return `${minutes} د`;
}

function renderReportMarkers() {
  reportMarkers.clearLayers();
  getReports().forEach(r => {
    const color = r.type === 'congestion' ? '#ffd84d' : '#ff3b30';
    const icon = L.divIcon({
      className: 'custom-marker',
      html: `<div style="background:${color};${r.type === 'stopped' ? 'border:2px dashed #ffb3b3' : ''}" class="marker-dot">!</div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });
    L.marker([r.lat, r.lng], { icon })
      .bindPopup(`<b>${r.type === 'congestion' ? 'ازدحام' : 'متوقف أو مغلق'} — تجريبي</b><br><small>غير مؤكد · ${formatAge(Date.now() - r.createdAt)}<br>مخزن على الجهاز</small>`)
      .addTo(reportMarkers);
  });
}

$('#reportBtn').addEventListener('click', () => $('#reportPanel').classList.remove('hidden'));
$('#closeReport').addEventListener('click', () => $('#reportPanel').classList.add('hidden'));
document.querySelectorAll('[data-report]').forEach(btn => btn.addEventListener('click', async () => {
  if (!currentPosition) {
    startLocation();
    alert('فعّل الموقع، ثم أعد إرسال البلاغ.');
    return;
  }
  const now = Date.now();
  const address = await reverseAddress(currentPosition.lat, currentPosition.lng);
  const reports = getReports();
  reports.push({
    id: crypto.randomUUID(),
    type: btn.dataset.report,
    lat: currentPosition.lat,
    lng: currentPosition.lng,
    address,
    createdAt: now,
    expiresAt: now + 45 * 60000
  });
  saveReports(reports);
  $('#reportPanel').classList.add('hidden');
}));

async function fetchVisibleMapData() {
  const b = map.getBounds();
  if (b.getNorth() - b.getSouth() > 8 || b.getEast() - b.getWest() > 10) return;
  const key = `${b.getSouth().toFixed(2)},${b.getWest().toFixed(2)},${b.getNorth().toFixed(2)},${b.getEast().toFixed(2)}`;
  if (key === fetchedReportKey) return;
  fetchedReportKey = key;
  const bbox = `${b.getSouth()},${b.getWest()},${b.getNorth()},${b.getEast()}`;
  const query = `[out:json][timeout:20];(
    way["hgv"~"^(no|unsuitable)$"](${bbox});
    way["vehicle"~"^(no|destination)$"]["hgv"~"yes|designated"](${bbox});
    nwr["highway"~"^(motorway|trunk|primary|secondary)$"]["maxspeed"](${bbox});
    nwr["highway"="speed_camera"](${bbox});
    nwr["camera:type"="speed"](${bbox});
    nwr["enforcement"="traffic_signals"](${bbox});
    nwr["amenity"="weighbridge"](${bbox});
    nwr["amenity"="fuel"](${bbox});
  );out tags geom 120;`;
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: `data=${encodeURIComponent(query)}`
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    const data = await res.json();
    drawOverpassData(data.elements);
  } catch (e) {
    console.warn('تعذر جلب بيانات الخريطة:', e);
  }
}

function clearHazardLayers() {
  Object.values(hazardLayers).forEach(g => g.clearLayers());
}

function drawOverpassData(elements) {
  clearHazardLayers();
  allStations = [];
  allHazards = [];
  const seen = new Set();
  elements.forEach(el => {
    const tags = el.tags || {};
    if (el.type === 'node' && el.lat != null && el.lon != null) drawNode(el, tags);
    if (el.type === 'way' && el.geometry?.length) {
      const latlngs = el.geometry.map(p => [p.lat, p.lon]);
      if (tags.hgv === 'no' || tags.vehicle === 'no') {
        L.polyline(latlngs, { color: '#ff3b30', weight: 7, opacity: 0.95 }).bindPopup(`<b>طريق محظور للشاحنات</b><br><small>مصدر: OpenStreetMap<br>جُلب الآن من منطقة الخريطة</small>`).addTo(hazardLayers.restrictions);
        allHazards.push({ kind: 'طريق محظور', lat: latlngs[0][0], lng: latlngs[0][1], source: 'OpenStreetMap', distance: 0 });
      }
      if (tags.maxspeed) {
        const limit = Number(String(tags.maxspeed).match(/\d+/)?.[0]);
        if (limit) {
          L.polyline(latlngs, { opacity: 0 })
            .bindTooltip(`حد المسار: ${limit} كم/س`, { sticky: true })
            .addTo(map);
          allHazards.push({ kind: `حد سرعة مسجل ${limit} كم/س`, lat: latlngs[0][0], lng: latlngs[0][1], source: 'OpenStreetMap', limit });
        }
      }
    }
  });
  applyLayerVisibility();
  if ($('#stationsScreen').classList.contains('active')) refreshStations();
  renderAlerts();
}

function drawNode(el, tags) {
  const latlng = [el.lat, el.lon];
  const name = tags.name || tags['name:ar'] || tags.brand || '';
  let layer = null;
  let kind = '';
  if (tags['camera:type'] === 'speed' || tags.highway === 'speed_camera') {
    layer = hazardLayers.radar; kind = 'رادار ثابت';
  } else if (tags.man_made === 'surveillance' || tags.surveillance === 'public') {
    layer = hazardLayers.camera; kind = 'كاميرا ثابتة';
  } else if (tags.amenity === 'weighbridge') {
    layer = hazardLayers.weigh; kind = 'ميزان حمولة';
  } else if (tags.amenity === 'fuel') {
    layer = hazardLayers.fuel; kind = 'محطة وقود';
    allStations.push({ id: el.id, lat: el.lat, lng: el.lon, name: name || 'محطة وقود', kind: 'fuel', source: 'OpenStreetMap' });
  } else if (tags.amenity === 'police' || tags['man_made'] === 'monitoring_station') {
    layer = hazardLayers.ambush; kind = 'نقطة ثابتة';
  }
  if (!layer) return;
  const colors = { [hazardLayers.radar]: '#ff8a3d', [hazardLayers.camera]: '#3aa8ff', [hazardLayers.weigh]: '#38d39f', [hazardLayers.fuel]: '#38d39f', [hazardLayers.ambush]: '#b85cff' };
  const color = colors[layer];
  const icon = markerIcon(color);
  L.marker(latlng, { icon })
    .bindPopup(`<b>${escapeHtml(name || kind)}</b><br><small>المصدر: OpenStreetMap<br>وقت الجلب: ${new Date().toLocaleTimeString('ar-SA')}<br>${kind}</small>`)
    .addTo(layer);
  allHazards.push({ kind, lat: el.lat, lng: el.lon, source: 'OpenStreetMap' });
}

map.on('moveend', fetchVisibleMapData);
setTimeout(fetchVisibleMapData, 700);
startLocation();
renderReports();

function applyLayerVisibility() {
  Object.entries(hazardLayers).forEach(([key, layer]) => {
    if (settings.layers[key]) layer.addTo(map); else map.removeLayer(layer);
  });
  if (settings.layers.reports) reportMarkers.addTo(map); else map.removeLayer(reportMarkers);
}

function renderNearbyHazards() {
  if (!currentPosition) return;
  const nearby = allHazards.map(h => ({
    ...h,
    distance: map.distance(currentPosition, [h.lat, h.lng])
  })).filter(h => h.distance < settings.alertDistance).sort((a, b) => a.distance - b.distance).slice(0, 8);
  if (nearby.length) renderAlerts(nearby);
  const actionable = nearby.find(h => h.kind && h.kind !== 'حد طريق');
  if (actionable && !window.__proximityWarn) {
    window.__proximityWarn = true;
    navigator.vibrate?.([180, 80, 180]);
    if (settings.sound) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = 720;
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start();
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
        oscillator.stop(ctx.currentTime + 0.7);
      } catch {}
    }
    setTimeout(() => { window.__proximityWarn = false; }, 15000);
  }
}

function renderAlerts(nearest = null) {
  const list = $('#alertsList');
  const alerts = nearest || allHazards.map(h => ({ ...h, distance: currentPosition ? map.distance(currentPosition, [h.lat, h.lng]) : null }))
    .filter(h => h.distance == null || h.distance < settings.alertDistance).sort((a, b) => (a.distance ?? 999999) - (b.distance ?? 999999)).slice(0, 10);
  list.innerHTML = alerts.length ? alerts.map(h => `
    <article class="list-card">
      <div class="list-icon purple">◉</div>
      <div class="list-main"><b>${escapeHtml(h.kind)}</b><small>${h.source} · ${h.distance != null ? `${Math.round(h.distance)} م` : 'وقت جلب الآن'}</small></div>
    </article>
  `).join('') : '<div class="empty-state"><span>✓</span><b>لا خطر قريب معروف</b><small>يعتمد التطبيق على بيانات OpenStreetMap المفتوحة فقط.</small></div>';
}

function refreshStations() {
  const stationItems = allStations.slice();
  if (stationItems.length && currentPosition) {
    stationItems.forEach(s => s.distance = map.distance(currentPosition, [s.lat, s.lng]));
    stationItems.sort((a, b) => a.distance - b.distance);
  }
  const box = $('#stationsList');
  box.innerHTML = stationItems.length ? stationItems.map(s => `
    <article class="list-card">
      <div class="list-icon green">⛽</div>
      <div class="list-main"><b>${escapeHtml(s.name)}</b><small>محطة وقود · ${s.distance != null ? `${(s.distance / 1000).toFixed(1)} كم` : 'المسافة غير متاحة'}</small><small>المصدر: ${s.source}</small></div>
      <button class="nav-small" data-station="${s.id}">ملاحة</button>
    </article>
  `).join('') : '<div class="empty-state"><span>⛽</span><b>لا محطات ضمن منطقة الخريطة</b><small>حرك الخريطة إلى طريق رئيسي وحدّث القائمة.</small></div>';
  box.querySelectorAll('[data-station]').forEach(btn => btn.addEventListener('click', () => {
    const s = stationItems.find(x => String(x.id) === btn.dataset.station);
    switchScreen('mapScreen');
    navigateTo(L.latLng(s.lat, s.lng));
  }));
}
$('#refreshStations').addEventListener('click', () => { fetchVisibleMapData(); refreshStations(); });

$('#settingsBtn').addEventListener('click', () => $('#settingsPanel').classList.remove('hidden'));
$('#closeSettings').addEventListener('click', () => $('#settingsPanel').classList.add('hidden'));
$('#keyBtn').addEventListener('click', () => $('#keyPanel').classList.remove('hidden'));
$('#closeKey').addEventListener('click', () => $('#keyPanel').classList.add('hidden'));

$('#nightToggle').checked = settings.night;
$('#soundToggle').checked = settings.sound;
$('#distanceSetting').value = String(settings.alertDistance);
$('#nightToggle').addEventListener('change', e => {
  settings.night = e.target.checked;
  localStorage.setItem('night', String(settings.night));
  map.removeLayer(tiles);
  tiles.setUrl(settings.night
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png');
  tiles.addTo(map);
  document.documentElement.dataset.theme = settings.night ? 'dark' : 'light';
});
$('#soundToggle').addEventListener('change', e => { settings.sound = e.target.checked; localStorage.setItem('sound', String(settings.sound)); });
$('#distanceSetting').addEventListener('change', e => {
  settings.alertDistance = Number(e.target.value);
  localStorage.setItem('alertDistance', String(settings.alertDistance));
  renderNearbyHazards();
});

const layerNames = {
  restrictions: 'الطرق المحظورة',
  radar: 'الرادارات',
  camera: 'الكاميرات الثابتة',
  ambush: 'الكمائن الثابتة',
  weigh: 'الموازين',
  fuel: 'محطات الوقود',
  reports: 'البلاغات التجريبية'
};
$('#layerSettings').innerHTML = Object.entries(layerNames).map(([key, name]) => `
  <div class="setting-row layer-row"><b>${name}</b><label class="switch"><input type="checkbox" data-layer="${key}" ${settings.layers[key] ? 'checked' : ''}><span></span></label></div>
`).join('');
document.querySelectorAll('[data-layer]').forEach(input => input.addEventListener('change', e => {
  settings.layers[e.target.dataset.layer] = e.target.checked;
  localStorage.setItem('layers', JSON.stringify(settings.layers));
  applyLayerVisibility();
}));
applyLayerVisibility();

document.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  chip.classList.add('active');
  const kind = chip.dataset.kind;
  const cards = $('#stationsList').querySelectorAll('.list-card');
  cards.forEach(card => {
    card.style.display = kind === 'all' || kind === 'fuel' ? 'flex' : 'none';
  });
}));

$('#truckNav').addEventListener('click', () => {
  switchScreen('mapScreen');
  startLocation();
  if (pinMarker) navigateTo(pinMarker.getLatLng());
  else alert('اختر وجهة بالنقر على الخريطة أولاً.');
});

$('#scheduleDownload').addEventListener('click', e => {
  e.preventDefault();
  const csv = '\ufeffالمدينة,التوقيت,المصدر,الحالة\nغير متاح حاليًا,,الجهات الرسمية السعودية,يتطلب مصدر رسمي محدث';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'saudi-truck-ban-schedule.csv';
  link.click();
  URL.revokeObjectURL(url);
});

$('#testAlert').addEventListener('click', async () => {
  if (settings.sound) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = 880;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    oscillator.stop(ctx.currentTime + 0.8);
  }
  if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
  alert('تنبيه تجريبي اقتراب: تحقّق من الطريـق');
});

window.addEventListener('beforeunload', () => {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
