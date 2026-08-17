const express = require('express');
const dataStore = require('../data-store');

const router = express.Router();

function ok(res, data) {
  res.json({ success: true, data });
}

function fail(res, status, message) {
  res.status(status).json({ success: false, message });
}

// GET /api/v1/provinces?structure=new|old
router.get('/provinces', (req, res) => {
  const structure = req.query.structure === 'old' ? 'old' : 'new';
  const data = dataStore.get();
  const provinces = structure === 'old' ? data.provincesOld : data.provincesNew;
  ok(res, provinces);
});

// GET /api/v1/districts/:provinceCode  (old structure only)
router.get('/districts/:provinceCode', (req, res) => {
  const data = dataStore.get();
  const districts = data.districtsOld[req.params.provinceCode] || [];
  ok(res, districts);
});

// GET /api/v1/wards/:parentCode?structure=new|old
router.get('/wards/:parentCode', (req, res) => {
  const structure = req.query.structure === 'old' ? 'old' : 'new';
  const data = dataStore.get();
  const table = structure === 'old' ? data.wardsOld : data.wardsNew;
  const wards = table[req.params.parentCode] || [];
  ok(res, wards);
});

// GET /api/v1/wards-bulk?structure=new|old  (all wards, grouped by parent - for client-side autocomplete)
router.get('/wards-bulk', (req, res) => {
  const structure = req.query.structure === 'old' ? 'old' : 'new';
  const data = dataStore.get();
  const table = structure === 'old' ? data.wardsOld : data.wardsNew;
  ok(res, table);
});

// GET /api/v1/ward-mapping/:oldWardCode
router.get('/ward-mapping/:oldWardCode', (req, res) => {
  const data = dataStore.get();
  const candidates = data.wardMapping[req.params.oldWardCode] || [];
  ok(res, candidates);
});

module.exports = router;
