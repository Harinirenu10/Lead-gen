import { get, closePool } from "./src/config/database.js";

const row = await get(`
SELECT COUNT(*) AS total
FROM tenders
`);

console.log(row);

await closePool();