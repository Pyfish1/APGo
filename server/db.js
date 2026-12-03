// Database connection – shared foundation (Package 7, owner: Ian Aloysius David)
//
// Usage in a route file:
//   const { db, nextId, transaction } = require('../db');
//   const user = db.prepare('SELECT * FROM USER_T WHERE usr_id = ?').get(id);
//
// Always use ? placeholders. Never build SQL by joining strings with user input.

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'database', 'bus_booking.db');

if (!fs.existsSync(DB_PATH)) {
  console.error(`Database not found at ${DB_PATH}. Run "npm run db:init" first.`);
  process.exit(1);
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = WAL;');

// ID formats from 7.0.6.2 Database Table Structure.
const ID_FORMATS = {
  USER_T: { column: 'usr_id', prefix: 'U', digits: 4 },
  BUS_T: { column: 'bus_id', prefix: 'B', digits: 4 },
  ROUTE_T: { column: 'rte_id', prefix: 'R', digits: 4 },
  TRIP_T: { column: 'trp_id', prefix: 'T', digits: 7 },
  BOOKING_T: { column: 'bkg_id', prefix: 'K', digits: 9 },
};

// Next ID for a table, e.g. nextId('USER_T') -> 'U0009'.
// Call it inside transaction() so two users cannot get the same ID.
function nextId(table) {
  const fmt = ID_FORMATS[table];
  if (!fmt) throw new Error(`No ID format for table ${table}`);
  const row = db.prepare(`SELECT MAX(${fmt.column}) AS maxId FROM ${table}`).get();
  const last = row.maxId ? Number(row.maxId.slice(fmt.prefix.length)) : 0;
  return fmt.prefix + String(last + 1).padStart(fmt.digits, '0');
}

// Runs fn inside one transaction: everything is saved, or nothing is.
function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Today's date and the current time in the server's time zone, as stored in the database.
function today() {
  return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
}
function nowTime() {
  return new Date().toTimeString().slice(0, 5); // HH:MM
}
function nowDateTime() {
  return `${today()} ${new Date().toTimeString().slice(0, 8)}`; // YYYY-MM-DD HH:MM:SS
}

module.exports = { db, nextId, transaction, today, nowTime, nowDateTime };
