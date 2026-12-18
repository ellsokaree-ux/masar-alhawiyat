import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

const $ = (selector, scope = document) => scope.querySelector(selector);
const app = $('#app');

const defaultLayers = {
  restrictions: true,
  conditional: true,
  unclassified: true,
  radar: true,
  camera: true,
  ambush: true,
  weigh: true,
  fuel: true,
  reports: true
};
const settings = {
  night: localStorage.getItem('night') !== 'false',
  sound: localStorage.getItem('sound') !== 'false',
  alertDistance: Number(localStorage.getItem('alertDistance') || 1500),
  layers: { ...defaultLayers, ...JSON.parse(localStorage.getItem('layers') || '{}') }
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
      <div id="mapDataStatus" class="map-data-status">طرق الشاحنات · OpenStreetMap</div>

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
      <div><i class="road-swatch prohibited"></i><span>منع صريح مسجل للشاحنات</span></div>
      <div><i class="road-swatch conditional"></i><span>قيد وزن / ارتفاع / مرور مشروط</span></div>
      <div><i class="road-swatch unclassified"></i><span>طريق بلا قيد شاحنات مصنف</span></div>
      <div><i class="point-swatch" style="background:#F77F00"></i><span>رادار ثابت</span></div>
      <div><i class="point-swatch" style="background:#3AA8FF"></i><span>كاميرا ثابتة مسجلة</span></div>
      <div><i class="point-swatch" style="background:#8B5CF6"></i><span>نقطة رقابة حدودية مسجلة</span></div>
      <div><i class="point-swatch" style="background:#38D39F"></i><span>ميزان حمولة</span></div>
      <div><i class="point-swatch" style="background:#F9C74F"></i><span>ازدحام — بلاغ غير مؤكد</span></div>
      <div><i class="point-swatch stopped-swatch"></i><span>متوقف / مغلق — بلاغ غير مؤكد</span></div>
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

const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  subdomains: 'abc',
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
}).addTo(map);
map.getContainer().classList.toggle('map-night', settings.night);

let userMarker = null;
let accuracyCircle = null;
let headingMarker = null;
let pinMarker = null;
let routeLine = null;
let watchId = null;
let currentPosition = null;
let followLocation = true;
let heading = 0;
let allStations = [];
let allHazards = [];
let reportMarkers = L.layerGroup().addTo(map);
let fetchedReportKey = '';
let fetchController = null;
let fetchGeneration = 0;
let fetchTimer = null;
let fetchRetryTimer = null;
let fetchRetryCount = 0;
let mapDataFetchedAt = null;
const overpassEndpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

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
map.on('dragstart', () => { followLocation = false; });
window.addEventListener('resize', () => map.invalidateSize({ pan: false, debounceMoveend: true }));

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
  if (followLocation) map.setView(latlng, Math.max(map.getZoom(), 13), { animate: true });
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
  followLocation = true;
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
let searchController = null;
let searchGeneration = 0;
let lastSearchAt = 0;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchController?.abort();
  const q = searchInput.value.trim();
  $('#clearSearch').classList.toggle('hidden', !q);
  if (q.length < 2) {
    $('#searchResults').classList.add('hidden');
    return;
  }
  searchTimer = setTimeout(() => {
    const wait = Math.max(0, 1000 - (Date.now() - lastSearchAt));
    searchTimer = setTimeout(() => searchPlaces(q), wait);
  }, 450);
});
$('#clearSearch').addEventListener('click', () => {
  searchInput.value = '';
  searchController?.abort();
  $('#searchResults').classList.add('hidden');
  $('#clearSearch').classList.add('hidden');
});

async function searchPlaces(query) {
  const generation = ++searchGeneration;
  searchController?.abort();
  searchController = new AbortController();
  lastSearchAt = Date.now();
  const box = '34.5,32.2,55.7,16.3';
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=ar&countrycodes=sa&bounded=1&viewbox=${box}&limit=8&q=${encodeURIComponent(query)}`;
  const resultsBox = $('#searchResults');
  resultsBox.innerHTML = '<div class="search-loading">جارِ البحث…</div>';
  resultsBox.classList.remove('hidden');
  try {
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'ar-SA,ar;q=0.9' },
      signal: searchController.signal
    });
    if (!res.ok) throw new Error(`Search failed: ${res.status}`);
    const data = await res.json();
    if (generation !== searchGeneration || searchInput.value.trim() !== query) return;
    const results = Array.isArray(data) ? data : [];
    resultsBox.innerHTML = results.length ? results.map((item, i) => `
      <button data-index="${i}" class="search-result"><span>⌖</span><div><b>${escapeHtml(item.display_name.split(',')[0])}</b><small>${escapeHtml(item.display_name)}</small></div></button>
    `).join('') : '<div class="search-loading">لا توجد نتائج داخل السعودية</div>';
    resultsBox.querySelectorAll('.search-result').forEach((el, i) => el.addEventListener('click', () => selectSearchResult(results[i])));
  } catch (error) {
    if (error.name === 'AbortError' || generation !== searchGeneration) return;
    resultsBox.innerHTML = '<div class="search-loading">تعذر الاتصال بخدمة البحث. تحقق من الإنترنت وحاول مجددًا.</div>';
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
  followLocation = false;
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
  const panelWasOpen = document.querySelector('.panel:not(.hidden)') != null;
  dismissPanels();
  $('#searchResults').classList.add('hidden');
  if (panelWasOpen) return;
  if (e.originalEvent.target.closest('.leaflet-control')) return;
  followLocation = false;
  const address = await reverseAddress(e.latlng.lat, e.latlng.lng);
  placePin(e.latlng, address);
});

function dismissPanels() {
  ['settingsPanel', 'keyPanel', 'reportPanel'].forEach(id => $(`#${id}`).classList.add('hidden'));
}

document.querySelectorAll('.panel').forEach(panel => {
  panel.addEventListener('click', event => {
    if (!event.target.closest('button, input, select, a, .setting-row, .key-grid, .report-options')) {
      dismissPanels();
    }
  });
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
  conditional: L.layerGroup(),
  unclassified: L.layerGroup(),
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
    const color = r.type === 'congestion' ? '#F9C74F' : '#D90429';
    const icon = L.divIcon({
      className: 'custom-marker',
      html: `<div style="background:${color};${r.type === 'stopped' ? 'border:3px dashed #fff' : ''}" class="marker-dot">!</div>`,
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

function scheduleVisibleMapData() {
  clearTimeout(fetchTimer);
  clearTimeout(fetchRetryTimer);
  fetchTimer = setTimeout(fetchVisibleMapData, 450);
}

function visibleBoundsKey(bounds) {
  return [
    bounds.getSouth(),
    bounds.getWest(),
    bounds.getNorth(),
    bounds.getEast()
  ].map(value => value.toFixed(3)).join(',');
}

function buildVisibleMapQuery(bounds, zoom) {
  const bbox = `${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`;
  const roadClasses = zoom < 12
    ? 'motorway|trunk|primary'
    : 'motorway|trunk|primary|secondary|tertiary';
  const maxElements = Math.min(1200, 200 * 2 ** Math.max(0, zoom - 10));
  const selectors = [
    `way["highway"~"^(${roadClasses})$"](${bbox});`,
    `way["highway"][~"^(hgv|goods|vehicle|access|maxweight|maxheight|maxwidth|maxaxleload|maxlength|hgv:conditional|goods:conditional|vehicle:conditional|access:conditional)$"~"."](${bbox});`,
    `node["highway"="speed_camera"](${bbox});`,
    `node["camera:type"="speed"](${bbox});`,
    `node["man_made"="surveillance"]["surveillance:type"="camera"](${bbox});`,
    `nwr["amenity"~"^(weighbridge|fuel)$"](${bbox});`,
    `nwr["barrier"="border_control"](${bbox});`
  ];
  return `[out:json][timeout:8];(${selectors.join('')});out tags geom ${maxElements};`;
}

async function fetchOverpassData(query, signal) {
  const failures = [];
  for (const endpoint of overpassEndpoints) {
    const requestController = new AbortController();
    const timeoutId = setTimeout(() => requestController.abort(), 10000);
    const abortRequest = () => requestController.abort();
    signal.addEventListener('abort', abortRequest, { once: true });
    try {
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        headers: { Accept: 'application/json' },
        signal: requestController.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.elements)) throw new Error('Invalid Overpass response');
      return { data, endpoint };
    } catch (error) {
      if (signal.aborted) throw error;
      failures.push(`${new URL(endpoint).hostname}: ${error.message}`);
    } finally {
      clearTimeout(timeoutId);
      signal.removeEventListener('abort', abortRequest);
    }
  }
  throw new Error(failures.join('; '));
}

function scheduleMapDataRetry(generation) {
  const delays = [5000, 15000, 30000, 60000];
  const delay = delays[Math.min(fetchRetryCount, delays.length - 1)];
  fetchRetryCount += 1;
  fetchRetryTimer = setTimeout(() => {
    if (generation === fetchGeneration) fetchVisibleMapData();
  }, delay);
  $('#mapDataStatus').textContent = `تعذر جلب بيانات الطرق · إعادة المحاولة بعد ${Math.round(delay / 1000)} ث`;
}

async function fetchVisibleMapData() {
  clearTimeout(fetchRetryTimer);
  const b = map.getBounds();
  const zoom = map.getZoom();
  const maxSpan = Math.max(0.25, 4 / 2 ** Math.max(0, zoom - 10));
  if (zoom < 10 || b.getNorth() - b.getSouth() > maxSpan || b.getEast() - b.getWest() > maxSpan) {
    fetchGeneration += 1;
    fetchController?.abort();
    fetchedReportKey = '';
    fetchRetryCount = 0;
    clearHazardLayers();
    allStations = [];
    allHazards = [];
    $('#mapDataStatus').textContent = 'قرّب الخريطة أكثر لعرض بيانات الطرق';
    renderAlerts();
    return;
  }
  const key = `${zoom}:${visibleBoundsKey(b)}`;
  if (key === fetchedReportKey) return;
  const generation = ++fetchGeneration;
  fetchController?.abort();
  fetchController = new AbortController();
  $('#mapDataStatus').textContent = 'جارٍ تحميل بيانات الطرق من OpenStreetMap…';
  clearHazardLayers();
  allStations = [];
  allHazards = [];
  const query = buildVisibleMapQuery(b, zoom);
  try {
    const { data, endpoint } = await fetchOverpassData(query, fetchController.signal);
    if (generation !== fetchGeneration) return;
    fetchedReportKey = key;
    fetchRetryCount = 0;
    mapDataFetchedAt = new Date();
    drawOverpassData(data.elements || []);
    $('#mapDataStatus').textContent = `OpenStreetMap · ${new URL(endpoint).hostname} · ${dataTimeLabel()}`;
  } catch (e) {
    if (e.name !== 'AbortError' && generation === fetchGeneration) {
      console.warn('تعذر جلب بيانات الخريطة من نقاط Overpass:', e);
      scheduleMapDataRetry(generation);
    }
  }
}

function clearHazardLayers() {
  Object.values(hazardLayers).forEach(g => g.clearLayers());
}

function dataTimeLabel() {
  return mapDataFetchedAt
    ? mapDataFetchedAt.toLocaleString('ar-SA', { dateStyle: 'short', timeStyle: 'short' })
    : 'غير متاح';
}

function isExplicitBan(tags) {
  return ['hgv', 'goods', 'vehicle', 'access'].some(key => tags[key] === 'no');
}

function hasConditionalTruckLimit(tags) {
  const conditionalKeys = ['hgv:conditional', 'goods:conditional', 'vehicle:conditional', 'access:conditional'];
  const limitKeys = ['maxweight', 'maxheight', 'maxwidth', 'maxaxleload', 'maxlength'];
  const restrictedValues = ['destination', 'private', 'delivery', 'permit', 'unsuitable', 'restricted', 'agricultural', 'forestry'];
  const limitedAccess = ['hgv', 'goods', 'vehicle', 'access']
    .some(key => restrictedValues.includes(tags[key]));
  return conditionalKeys.some(key => tags[key]) || limitKeys.some(key => tags[key]) || limitedAccess;
}

function addRoadLine(layer, latlngs, style, title, tags) {
  const time = dataTimeLabel();
  if (style.weight >= 5) {
    L.polyline(latlngs, {
      color: settings.night ? '#101821' : '#FFFFFF',
      weight: style.weight + 4,
      opacity: 0.94,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false,
      className: 'truck-road-outline'
    }).addTo(layer);
  }
  L.polyline(latlngs, { ...style, interactive: true })
    .bindPopup(`<b>${title}</b><br><small>المصدر: OpenStreetMap<br>وقت جلب البيانات: ${time}<br>${escapeHtml(summarizeRestriction(tags))}</small>`)
    .addTo(layer);
}

function summarizeRestriction(tags) {
  return ['hgv', 'goods', 'vehicle', 'access', 'maxweight', 'maxheight', 'maxwidth', 'maxaxleload', 'maxlength', 'hgv:conditional', 'goods:conditional', 'vehicle:conditional', 'access:conditional']
    .filter(key => tags[key])
    .map(key => `${key}: ${tags[key]}`)
    .join(' · ') || 'لا يوجد قيد شاحنات مصنف';
}

function drawOverpassData(elements) {
  clearHazardLayers();
  allStations = [];
  allHazards = [];
  const seen = new Set();
  elements.forEach(el => {
    const id = `${el.type}/${el.id}`;
    if (seen.has(id)) return;
    seen.add(id);
    const tags = el.tags || {};
    if (el.type === 'node' && el.lat != null && el.lon != null) drawNode(el, tags);
    if (el.type === 'way' && el.geometry?.length) {
      const latlngs = el.geometry.map(p => [p.lat, p.lon]);
      if (tags.amenity === 'fuel' || tags.amenity === 'weighbridge' || tags.barrier === 'border_control') {
        const center = latlngs.reduce((sum, point) => [sum[0] + point[0] / latlngs.length, sum[1] + point[1] / latlngs.length], [0, 0]);
        drawNode({ id: el.id, lat: center[0], lon: center[1] }, tags);
      }
      const restriction = isExplicitBan(tags)
        ? 'prohibited'
        : hasConditionalTruckLimit(tags) ? 'conditional' : 'unclassified';
      const styles = {
        prohibited: { color: '#D90429', weight: 7, opacity: 1, lineCap: 'round', lineJoin: 'round', className: 'truck-road prohibited-road' },
        conditional: { color: '#F77F00', weight: 5, opacity: 0.98, dashArray: '10 8', lineCap: 'butt', className: 'truck-road conditional-road' },
        unclassified: { color: '#89929E', weight: 3, opacity: 0.82, lineCap: 'round', className: 'truck-road unclassified-road' }
      };
      const titles = {
        prohibited: 'منع صريح مسجل للشاحنات',
        conditional: 'قيد وزن / ارتفاع / مرور مشروط',
        unclassified: 'طريق بلا قيد شاحنات مصنف في البيانات'
      };
      const layerKey = restriction === 'prohibited' ? 'restrictions' : restriction;
      addRoadLine(hazardLayers[layerKey], latlngs, styles[restriction], titles[restriction], tags);
      if (restriction !== 'unclassified') {
        allHazards.push({
          kind: titles[restriction],
          lat: latlngs[0][0],
          lng: latlngs[0][1],
          source: 'OpenStreetMap',
          restriction
        });
      }
      if (tags.maxspeed) {
        const limit = Number(String(tags.maxspeed).match(/\d+/)?.[0]);
        if (limit) {
          L.polyline(latlngs, { opacity: 0 })
            .bindTooltip(`حد المسار: ${limit} كم/س · OpenStreetMap · ${dataTimeLabel()}`, { sticky: true })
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
  } else if (tags.man_made === 'surveillance' && tags['surveillance:type'] === 'camera') {
    layer = hazardLayers.camera; kind = 'كاميرا ثابتة';
  } else if (tags.amenity === 'weighbridge') {
    layer = hazardLayers.weigh; kind = 'ميزان حمولة';
  } else if (tags.amenity === 'fuel') {
    layer = hazardLayers.fuel; kind = 'محطة وقود';
    allStations.push({ id: el.id, lat: el.lat, lng: el.lon, name: name || 'محطة وقود', kind: 'fuel', source: 'OpenStreetMap' });
  } else if (tags.barrier === 'border_control') {
    layer = hazardLayers.ambush; kind = 'نقطة رقابة حدودية ثابتة';
  }
  if (!layer) return;
  const colors = { [hazardLayers.radar]: '#F77F00', [hazardLayers.camera]: '#3AA8FF', [hazardLayers.weigh]: '#38D39F', [hazardLayers.fuel]: '#38D39F', [hazardLayers.ambush]: '#8B5CF6' };
  const color = colors[layer];
  const icon = markerIcon(color);
  L.marker(latlng, { icon })
    .bindPopup(`<b>${escapeHtml(name || kind)}</b><br><small>المصدر: OpenStreetMap<br>وقت جلب البيانات: ${dataTimeLabel()}<br>${kind}</small>`)
    .addTo(layer);
  allHazards.push({ kind, lat: el.lat, lng: el.lon, source: 'OpenStreetMap' });
}

map.on('moveend', scheduleVisibleMapData);
setTimeout(scheduleVisibleMapData, 700);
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
$('#refreshStations').addEventListener('click', () => { scheduleVisibleMapData(); refreshStations(); });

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
  map.getContainer().classList.toggle('map-night', settings.night);
  document.documentElement.dataset.theme = settings.night ? 'dark' : 'light';
});
$('#soundToggle').addEventListener('change', e => { settings.sound = e.target.checked; localStorage.setItem('sound', String(settings.sound)); });
$('#distanceSetting').addEventListener('change', e => {
  settings.alertDistance = Number(e.target.value);
  localStorage.setItem('alertDistance', String(settings.alertDistance));
  renderNearbyHazards();
});

const layerNames = {
  restrictions: 'المنع الصريح',
  conditional: 'قيود مشروطة / أبعاد',
  unclassified: 'طرق غير مصنفة للشاحنات',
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
