import { all, closePool } from "./src/config/database.js";

const rows = await all(`
-- PUT YOUR SQL HERE
SELECT * FROM tenders LIMIT 10;
`);

console.table(rows);

await closePool();