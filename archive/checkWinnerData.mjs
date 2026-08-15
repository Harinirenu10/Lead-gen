import { all, closePool } from "./src/config/database.js";

const rows = await all(`
SELECT
    tender_id,
    title,
    winning_company_name,
    winning_bid_amount,
    winning_bid_amount_value
FROM tenders
ORDER BY winning_bid_amount_value DESC
LIMIT 20;
`);

console.table(rows);

await closePool();