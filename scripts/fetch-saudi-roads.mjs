import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';

const bounds = { south: 16.3, west: 34.5, north: 32.2, east: 55.7 };
const tileHeight = 4;
const tileWidth = 4;
const outputDirectory = resolve(process.argv[2] || 'public/roads');
const pbfUrl = 'https://download.geofabrik.de/asia/saudi-arabia-latest.osm.pbf';
const restrictionKeys = [
  'hgv', 'goods', 'vehicle', 'access', 'maxweight', 'maxheight', 'maxwidth',
  'maxaxleload', 'maxlength', 'hgv:conditional', 'goods:conditional',
  'vehicle:conditional', 'access:conditional'
];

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

async function downloadPbf(destination) {
  const response = await fetch(pbfUrl, { signal: AbortSignal.timeout(180000) });
  if (!response.ok || !response.body) {
    throw new Error(`Geofabrik download failed: HTTP ${response.status}`);
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(destination));
  process.stdout.write(`Downloaded Saudi OSM extract (${destination})\n`);
}

function runOsmium(args) {
  execFileSync('osmium', args, { stdio: 'inherit' });
}

function extractCell(filteredPbf, cell, temporaryDirectory) {
  const [south, west, north, east] = cell.bounds;
  const bbox = `${west},${south},${east},${north}`;
  const pbfPath = join(temporaryDirectory, `${cell.id}.osm.pbf`);
  const geojsonPath = join(temporaryDirectory, `${cell.id}.geojson`);
  runOsmium([
    'extract',
    `--bbox=${bbox}`,
    '--strategy=complete_ways',
    filteredPbf,
    `--output=${pbfPath}`,
    '--overwrite'
  ]);
  runOsmium([
    'export',
    pbfPath,
    `--output=${geojsonPath}`,
    '--overwrite',
    '--add-unique-id=type_id'
  ]);
  return geojsonPath;
}

function toFeatureCollection(exported) {
  const seen = new Set();
  const features = [];
  for (const feature of exported.features || []) {
    const tags = feature.properties || {};
    if (feature.geometry?.type !== 'LineString' || !tags.highway) continue;
    const id = String(feature.id || tags['@id'] || '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    features.push({
      type: 'Feature',
      id,
      properties: tags,
      geometry: feature.geometry
    });
  }
  return { type: 'FeatureCollection', features };
}

const temporaryDirectory = await mkdtemp(join(tmpdir(), 'masar-saudi-roads-'));
try {
  const pbfPath = join(temporaryDirectory, 'saudi-arabia.osm.pbf');
  const filteredPbf = join(temporaryDirectory, 'saudi-truck-roads.osm.pbf');
  await downloadPbf(pbfPath);
  const filters = [
    'w/highway=motorway,trunk,primary,secondary,tertiary',
    ...restrictionKeys.map(key => `w/${key}`)
  ];
  runOsmium(['tags-filter', pbfPath, ...filters, `--output=${filteredPbf}`, '--overwrite']);

  await mkdir(outputDirectory, { recursive: true });
  const cells = createCells();
  let totalFeatures = 0;
  let totalCompressedBytes = 0;

  for (let index = 0; index < cells.length; index += 1) {
    const cell = cells[index];
    process.stdout.write(`Extracting Saudi road cell ${index + 1}/${cells.length} (${cell.id})... `);
    const geojsonPath = extractCell(filteredPbf, cell, temporaryDirectory);
    const exported = JSON.parse(await readFile(geojsonPath, 'utf8'));
    const geojson = toFeatureCollection(exported);
    const compressed = gzipSync(Buffer.from(JSON.stringify(geojson)), { level: 9 });
    const filename = `${cell.id}.geojson.gz`;
    await writeFile(resolve(outputDirectory, filename), compressed);
    cell.url = `roads/${filename}`;
    cell.featureCount = geojson.features.length;
    cell.compressedBytes = compressed.length;
    totalFeatures += cell.featureCount;
    totalCompressedBytes += compressed.length;
    process.stdout.write(`${cell.featureCount} roads, ${compressed.length} bytes\n`);
  }

  const index = {
    source: 'OpenStreetMap contributors · Geofabrik Saudi Arabia extract',
    sourceUrl: pbfUrl,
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
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
