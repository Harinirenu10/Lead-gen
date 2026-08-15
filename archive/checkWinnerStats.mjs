import { get, closePool } from "./src/config/database.js";

const result = await get(`
SELECT
    COUNT(*) AS total,
    SUM(winning_company_name IS NOT NULL) AS winners_found,
    SUM(winning_bid_amount_value IS NOT NULL) AS amounts_found
FROM tenders;
`);

console.log(result);

await closePool();