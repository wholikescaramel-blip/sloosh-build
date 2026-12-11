// Prints the private creator link, in case no device has it any more.
//   npm run creator-link -- https://sloosh-build.vercel.app
import { createHmac } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const sql = neon(process.env.DATABASE_URL);
const rows = await sql`select id from creators order by id limit 1`;
if (!rows[0]) {
  console.log("No creator yet. Open /creator in the app and tap Start as the creator.");
  process.exit(0);
}
const id = rows[0].id;
const sig = createHmac("sha256", process.env.SESSION_SECRET).update(`link:${id}`).digest("hex");
console.log(`${base}/creator/open?key=${id}.${sig}`);
