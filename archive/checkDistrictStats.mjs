import { get } from './src/config/database.js';

const total = await get('SELECT COUNT(*) AS total FROM tenders');

const districts = await get(`
  SELECT COUNT(*) AS districts
  FROM tenders
  WHERE tender_district IS NOT NULL
    AND tender_district != ''
`);

console.log({
  total: total.total,
  districts: districts.districts
});

process.exit(0);