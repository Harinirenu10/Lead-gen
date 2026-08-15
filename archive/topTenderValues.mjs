import { all, closePool } from "./src/config/database.js";

const rows = await all(`
SELECT
    title,
    amount,
    amount_value
FROM tenders
ORDER BY amount_value DESC
LIMIT 20;
`);

console.table(rows);

await closePool();