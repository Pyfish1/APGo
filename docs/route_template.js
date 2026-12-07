/*
 * Programmer    : Mr./Ms. <full name>, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : <program name>.js
 * Description   : <line 1: what this program does>
 *                 <line 2: which table(s) it reads or changes>
 * First Written : dd/mm/yyyy
 * Last Modified : dd/mm/yyyy
 */
// Starter server code for a new program. Copy this file to server/routes/<program name>.js
// and fill in the profile above. It is available at /api/<program name> automatically.
//
// GET /api/<program name>          <what it returns>

const express = require('express');
const { db } = require('../db');
const { RequireRole } = require('../auth');
const { Clean } = require('../validate');

const router = express.Router();

// Who may use this program: 'S' student, 'T' shuttle staff, 'A' administrator
router.use(RequireRole('S'));

// SQL keywords in UPPERCASE, table names AP_..._T, attribute names in lowercase, always ? placeholders
const findItem = db.prepare('SELECT * FROM AP_TRIP_T WHERE trp_id = ?');

// Turns a database row into what the page needs (function names start with a capital letter)
function ToItem(row) {
  return { id: row.trp_id, date: row.trp_date };
}

router.get('/', (req, res) => {
  // Check the input format before touching the database
  const id = Clean(req.query.id);
  const row = findItem.get(id);
  if (!row) return res.status(404).json({ message: 'Not found' });
  res.json({ item: ToItem(row) });
});

module.exports = router;
