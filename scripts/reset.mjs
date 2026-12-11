// Deletes ALL app data (keeps the tables). Usage: npm run reset -- --yes
import { neon } from "@neondatabase/serverless";
if (!process.argv.includes("--yes")) { console.log("Refusing without --yes"); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);
await sql.query("truncate batches, attempts, appeals, payouts, ratings, topups, runs, spaces, images, guests, creators restart identity cascade");
console.log("All data deleted.");
