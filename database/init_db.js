// Creates the Campus Connect Shuttle SQLite database from schema.sql (+ seed.sql).
//
// Usage:
//   node init_db.js                     -> creates ./bus_booking.db with test data
//   node init_db.js path/to/file.db     -> creates the database at that path
//   node init_db.js --no-seed           -> tables only, no test data
//   node init_db.js --reset             -> deletes an existing database first
//
// Needs Node.js 22.13 or later (built-in node:sqlite, no npm packages).

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const args = process.argv.slice(2);
const noSeed = args.includes('--no-seed');
const reset = args.includes('--reset');
const dbPath = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, 'bus_booking.db'));

if (fs.existsSync(dbPath)) {
  if (!reset) {
    console.error(`${dbPath} already exists. Run again with --reset to delete it and start over.`);
    process.exit(1);
  }
  fs.rmSync(dbPath);
}

const db = new DatabaseSync(dbPath);
try {
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  if (!noSeed) db.exec(fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8'));

  const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  console.log(`Created ${dbPath}`);
  for (const t of ['USER_T', 'BUS_T', 'ROUTE_T', 'TRIP_T', 'BOOKING_T']) {
    console.log(`  ${t.padEnd(10)} ${count(t)} rows`);
  }
} catch (err) {
  db.close();
  fs.rmSync(dbPath, { force: true });
  console.error(`Database not created: ${err.message}`);
  process.exit(1);
}
db.close();
