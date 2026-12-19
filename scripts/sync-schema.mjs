// Copies db/schema.sql into packages/store/src/schema.ts so the app can apply it at runtime.
// Run with: npm run schema:sync. A store test fails if the two drift apart.
import { readFileSync, writeFileSync } from "node:fs";
const sql = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const body = `// Generated from db/schema.sql by scripts/sync-schema.mjs. Do not edit by hand.\nexport const SCHEMA_SQL = ${JSON.stringify(sql)};\n`;
writeFileSync(new URL("../packages/store/src/schema.ts", import.meta.url), body);
console.log("schema.ts updated");
