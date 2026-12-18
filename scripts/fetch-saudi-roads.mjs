import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const bounds = { south: 16.3, west: 34.5, north: 32.2, east: 55.7 };
const tileHeight = 4;
const tileWidth = 4;
const outputDirectory = resolve(process.argv[2] || 'public/roads');
const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];
const truckRestrictionKeys = [
  'hgv', 'goods', 'vehicle', 'access', 'maxweight', 'maxheight', 'maxwidth',
  'maxaxleload', 'maxlength', 'hgv:conditional', 'goods:conditional',
  'vehicle:conditional', 'access:conditional'
].join('|');

const pause = ms => new Promise(resolvePause => setTimeout(resolvePause, ms));

function createCells() {
  const cells = [];
  for (let south = bounds.south, row = 0; south < bounds.north; south += tileHeight, row += 1) {
    for (let west = bounds.west, column = 0; west < bounds.east; west += tileWidth, column += 1) {
      cells.push({
        id: `r${row}c${column}`,
        bounds: [
          Number(south.toFixed(3)),
          Number(west.toFixed(3)),
          Number(Math.min(south + tileHeight, bounds.north).toFixed(3)),
          Number(Math.min(west + tileWidth, bounds.east).toFixed(3))
        ]
      });
    }
  }
  return cells;
}

function createQuery([south, west, north, east]) {
  const bbox = `${south},${west},${north},${east}`;
  return `[out:json][timeout:25];(
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${bbox});
    way["highway"][~"^(${truckRestrictionKeys})$"~"."](${bbox});
  );out tags geom;`;
}

async function fetchCell(cell) {
  const query = createQuery(cell.bounds);
  const failures = [];
  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (payload.remark) throw new Error(payload.remark);
      if (!Array.isArray(payload.elements)) throw new Error('Invalid Overpass response');
      return payload.elements;
    } catch (error) {
      failures.push(`${new URL(endpoint).hostname}: ${error.message}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`${cell.id} failed on all Overpass endpoints: ${failures.join('; ')}`);
}

function toFeatureCollection(elements) {
  const seen = new Set();
  const features = [];
  for (const element of elements) {
    if (element.type !== 'way' || !element.tags?.highway || !element.geometry?.length) continue;
    const id = String(element.id);
    if (seen.has(id)) continue;
    seen.add(id);
    const coordinates = element.geometry
      .filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lon))
      .map(point => [point.lon, point.lat]);
    if (coordinates.length < 2) continue;
    features.push({
      type: 'Feature',
      id: `way/${id}`,
      properties: element.tags,
      geometry: { type: 'LineString', coordinates }
    });
  }
  return { type: 'FeatureCollection', features };
}

await mkdir(outputDirectory, { recursive: true });
const cells = createCells();
let totalFeatures = 0;
let totalCompressedBytes = 0;

for (let index = 0; index < cells.length; index += 1) {
  const cell = cells[index];
  process.stdout.write(`Fetching Saudi road cell ${index + 1}/${cells.length} (${cell.id})... `);
  const elements = await fetchCell(cell);
  const geojson = toFeatureCollection(elements);
  const compressed = gzipSync(Buffer.from(JSON.stringify(geojson)), { level: 9 });
  const filename = `${cell.id}.geojson.gz`;
  await writeFile(resolve(outputDirectory, filename), compressed);
  cell.url = `roads/${filename}`;
  cell.featureCount = geojson.features.length;
  cell.compressedBytes = compressed.length;
  totalFeatures += cell.featureCount;
  totalCompressedBytes += compressed.length;
  process.stdout.write(`${cell.featureCount} roads, ${compressed.length} bytes\n`);
  if (index < cells.length - 1) await pause(750);
}

const index = {
  source: 'OpenStreetMap contributors via Overpass API',
  attribution: '© OpenStreetMap contributors',
  generatedAt: new Date().toISOString(),
  coverage: bounds,
  tileSizeDegrees: { latitude: tileHeight, longitude: tileWidth },
  totalFeatures,
  totalCompressedBytes,
  cells
};
await writeFile(resolve(outputDirectory, 'index.json'), `${JSON.stringify(index)}\n`);
process.stdout.write(`Generated ${cells.length} Saudi road cells: ${totalFeatures} features, ${totalCompressedBytes} compressed bytes\n`);
