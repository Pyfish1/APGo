/*
 * Programmer    : Mr. Ivan Ho Jing Ming, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : manage_users.js
 * Description   : Manage user accounts for administrators: lists the users in AP_USER_T, adds shuttle
 *                 staff and administrator accounts, and activates or deactivates an account.
 * First Written : 21/12/2026
 * Last Modified : 21/12/2026
 */
// GET  /api/manage_users?type=&status=&q=     users, filtered by type, status and a search
// POST /api/manage_users                      { firstName, lastName, email, contact, type, password }
// POST /api/manage_users/U0007/status         { status: 'A' | 'I' }  activate or deactivate
//
// Students sign up themselves (sign_up.js), so only shuttle staff (T) and administrators (A) are added here.

const express = require('express');
const bcrypt = require('bcryptjs');
const { db, NextId, Transaction } = require('../db');
const { RequireRole, ROLE_NAMES } = require('../auth');
const { IsValidApuEmail, IsValidPassword, Clean } = require('../validate');

const router = express.Router();
// Administrators only.
router.use(RequireRole('A'));

const MSG_INVALID = 'Please complete all fields correctly';

const allUsers = db.prepare(
  `SELECT usr_id, usr_fname, usr_lname, usr_tp_no, usr_email_id, usr_contact_no, usr_type, usr_status
     FROM AP_USER_T ORDER BY usr_id`
);
const emailTaken = db.prepare('SELECT 1 FROM AP_USER_T WHERE usr_email_id = ?');
const insertUser = db.prepare(
  `INSERT INTO AP_USER_T (usr_id, usr_fname, usr_lname, usr_tp_no, usr_email_id, usr_pwd,
                          usr_contact_no, usr_type, usr_status)
   VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 'A')`
);
const findUser = db.prepare('SELECT usr_id, usr_status FROM AP_USER_T WHERE usr_id = ?');
const setStatus = db.prepare('UPDATE AP_USER_T SET usr_status = ? WHERE usr_id = ?');

// Turns a user row into one line of the list (never the password).
function ToUser(row, me) {
  return {
    id: row.usr_id,
    name: `${row.usr_fname} ${row.usr_lname}`,
    email: row.usr_email_id,
    tpNumber: row.usr_tp_no,
    contact: row.usr_contact_no,
    type: row.usr_type,
    typeName: ROLE_NAMES[row.usr_type],
    status: row.usr_status === 'A' ? 'Active' : 'Inactive',
    isMe: row.usr_id === me,
  };
}

router.get('/', (req, res) => {
  const type = Clean(req.query.type);
  const status = Clean(req.query.status);
  const q = Clean(req.query.q).toLowerCase();
  if ((type && !['S', 'T', 'A'].includes(type)) || (status && !['A', 'I'].includes(status))) {
    return res.status(400).json({ message: MSG_INVALID });
  }
  const users = allUsers.all()
    .filter((u) => (!type || u.usr_type === type) && (!status || u.usr_status === status))
    .filter((u) => !q || [`${u.usr_fname} ${u.usr_lname}`, u.usr_email_id, u.usr_tp_no]
      .some((v) => String(v || '').toLowerCase().includes(q)))
    .map((u) => ToUser(u, req.user.id));
  res.json({ users, message: users.length ? '' : 'No users match the filters' });
});

router.post('/', (req, res) => {
  const body = req.body || {};
  const firstName = Clean(body.firstName);
  const lastName = Clean(body.lastName);
  const email = Clean(body.email);
  const contact = Clean(body.contact);
  const type = Clean(body.type);
  const password = typeof body.password === 'string' ? body.password : '';

  // Every field except the contact number is needed, and the account type must be staff or administrator.
  if (!firstName || !lastName || !email || !password || !['T', 'A'].includes(type) ||
      firstName.length > 50 || lastName.length > 50) {
    return res.status(400).json({ message: MSG_INVALID });
  }
  if (!IsValidApuEmail(email)) return res.status(400).json({ message: 'Please enter a valid email id' });
  if (!IsValidPassword(password)) return res.status(400).json({ message: 'Please enter a valid password' });
  if (contact && !/^[0-9+\- ]{7,20}$/.test(contact)) {
    return res.status(400).json({ message: 'Please enter a valid contact number' });
  }

  const created = Transaction(() => {
    if (emailTaken.get(email)) return null;
    const id = NextId('AP_USER_T');
    insertUser.run(id, firstName, lastName, email, bcrypt.hashSync(password, 10), contact || null, type);
    return id;
  });
  if (!created) return res.status(409).json({ message: 'An account with this email id already exists' });
  res.status(201).json({ message: 'The account has been created', id: created });
});

router.post('/:id/status', (req, res) => {
  const status = Clean(req.body && req.body.status);
  if (!['A', 'I'].includes(status)) return res.status(400).json({ message: MSG_INVALID });
  const row = /^U[0-9]{4}$/.test(req.params.id) ? findUser.get(req.params.id) : null;
  if (!row) return res.status(404).json({ message: 'This account does not exist' });
  // An administrator cannot lock themselves out.
  if (status === 'I' && row.usr_id === req.user.id) {
    return res.status(400).json({ message: 'You cannot deactivate your own account' });
  }
  // A deactivated user is signed out on their next request (AttachUser in server/auth.js).
  setStatus.run(status, row.usr_id);
  res.json({ message: status === 'I' ? 'The account has been deactivated' : 'The account has been activated' });
});

module.exports = router;
