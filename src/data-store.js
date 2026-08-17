const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

const FILES = {
  provincesNew: 'provinces-new.json',
  wardsNew: 'wards-new.json',
  provincesOld: 'provinces-old.json',
  districtsOld: 'districts-old.json',
  wardsOld: 'wards-old.json',
  wardMapping: 'ward-mapping-old-to-new.json',
};

let cache = {};
let loadedAt = null;

function loadAll() {
  const next = {};
  for (const [key, filename] of Object.entries(FILES)) {
    const filePath = path.join(DATA_DIR, filename);
    next[key] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }
  cache = next;
  loadedAt = new Date();
  return cache;
}

function get() {
  if (!loadedAt) {
    loadAll();
  }
  return cache;
}

function reload() {
  return loadAll();
}

function getLoadedAt() {
  return loadedAt;
}

module.exports = { get, reload, getLoadedAt };
