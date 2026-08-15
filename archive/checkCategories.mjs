import { all, closePool } from "./src/config/database.js";

const rows = await all(
    `SELECT id, url
   FROM source_urls
   WHERE source_id = ?
   ORDER BY id`,
    [13]
);

console.log(`Total Categories: ${rows.length}`);
console.table(rows);

await closePool();