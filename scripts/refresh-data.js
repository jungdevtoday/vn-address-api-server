/**
 * Re-pulls the Vietnamese administrative address dataset from VietMap's open
 * GitHub repository (https://github.com/vietmap-company/vietnam_administrative_address)
 * and rebuilds the JSON files this server reads at runtime.
 *
 * This is a one-time / periodic operator task, not something the running
 * server does on its own - re-run manually (or via cron) after VietMap
 * publishes a data update.
 *
 * Does NOT touch ward-mapping-old-to-new.json - that comes from VietMap's
 * mapping spreadsheet and is refreshed separately via scripts/refresh-mapping.py
 * (requires Python 3 + openpyxl, since the spreadsheet parser we vetted is there).
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const RAW_BASE = 'https://raw.githubusercontent.com/vietmap-company/vietnam_administrative_address/main';
const OUT_DIR = path.join(__dirname, '..', 'src', 'data');

const TYPE_LABELS = {
  'thanh-pho': 'Thành phố',
  tinh: 'Tỉnh',
  quan: 'Quận',
  huyen: 'Huyện',
  'thi-xa': 'Thị xã',
  xa: 'Xã',
  phuong: 'Phường',
  'thi-tran': 'Thị trấn',
};

function typeLabel(type) {
  return TYPE_LABELS[type] || type;
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`GET ${url} -> ${res.statusCode}`));
          res.resume();
          return;
        }
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      })
      .on('error', reject);
  });
}

function writeJson(filename, data) {
  fs.writeFileSync(path.join(OUT_DIR, filename), JSON.stringify(data));
}

function groupBy(entries, keyFn, mapFn) {
  const grouped = {};
  for (const entry of entries) {
    const key = keyFn(entry);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(mapFn(entry));
  }
  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }
  return grouped;
}

async function main() {
  console.log('Fetching new-structure data...');
  const provinceNew = await fetchJson(`${RAW_BASE}/admin_new/province.json`);
  const wardNew = await fetchJson(`${RAW_BASE}/admin_new/ward.json`);

  console.log('Fetching old-structure data...');
  const provinceOld = await fetchJson(`${RAW_BASE}/admin_old_2025/province_old.json`);
  const districtOld = await fetchJson(`${RAW_BASE}/admin_old_2025/district_old.json`);
  const wardOld = await fetchJson(`${RAW_BASE}/admin_old_2025/ward_old.json`);

  const provincesNewOut = Object.entries(provinceNew)
    .map(([code, v]) => ({ code, name: v.name, type: typeLabel(v.type) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));

  const wardsNewOut = groupBy(
    Object.entries(wardNew),
    ([, v]) => v.parent_code,
    ([code, v]) => ({ code, name: v.name, type: typeLabel(v.type) })
  );

  const provincesOldOut = Object.entries(provinceOld)
    .map(([code, v]) => ({ code, name: v.name, type: typeLabel(v.type) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));

  const districtsOldOut = groupBy(
    Object.entries(districtOld),
    ([, v]) => v.parent_code,
    ([code, v]) => ({ code, name: v.name, type: typeLabel(v.type) })
  );

  const wardsOldOut = groupBy(
    Object.entries(wardOld),
    ([, v]) => v.parent_code,
    ([code, v]) => ({ code, name: v.name, type: typeLabel(v.type) })
  );

  writeJson('provinces-new.json', provincesNewOut);
  writeJson('wards-new.json', wardsNewOut);
  writeJson('provinces-old.json', provincesOldOut);
  writeJson('districts-old.json', districtsOldOut);
  writeJson('wards-old.json', wardsOldOut);

  console.log(`Wrote ${provincesNewOut.length} new provinces, ${Object.keys(wardsNewOut).length} provinces with wards`);
  console.log(`Wrote ${provincesOldOut.length} old provinces, ${Object.keys(districtsOldOut).length} provinces with districts, ${Object.keys(wardsOldOut).length} districts with wards`);
  console.log('Done. Restart the server (or call the reload mechanism) to pick up the new data.');
  console.log('Note: ward-mapping-old-to-new.json was NOT touched - run scripts/refresh-mapping.py separately if VietMap updated the mapping spreadsheet.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
