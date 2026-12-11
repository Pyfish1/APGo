/*
 * Programmer    : Mr. Isaac Hen Zhi Heng, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : sign_up.js
 * Description   : Creates a new student account from the sign-up form. Checks the name, APU email id,
 *                 TP number and password, then saves the student with a hashed password.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// POST /api/sign_up  { fname, lname, email, tp, password, contact? }

const express = require('express');
const bcrypt = require('bcryptjs');
const { db, NextId, Transaction } = require('../db');
const { IsValidApuEmail, IsValidPassword, IsValidTpNumber, Clean } = require('../validate');

const router = express.Router();

// Finds an account that already uses this email id or TP number.
const findExisting = db.prepare(
  'SELECT usr_id FROM AP_USER_T WHERE usr_email_id = ? COLLATE NOCASE OR usr_tp_no = ?'
);
// Adds the new student: type S (student) and status A (active).
const insertUser = db.prepare(
  `INSERT INTO AP_USER_T (usr_id, usr_fname, usr_lname, usr_tp_no, usr_email_id, usr_pwd, usr_contact_no, usr_type, usr_status)
   VALUES (?, ?, ?, ?, ?, ?, ?, 'S', 'A')`
);

router.post('/', (req, res) => {
  const fname = Clean(req.body.fname);
  const lname = Clean(req.body.lname);
  const email = Clean(req.body.email);
  // TP numbers are stored in capitals (TP123456).
  const tp = Clean(req.body.tp).toUpperCase();
  const contact = Clean(req.body.contact);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  // Check every field before touching the database.
  if (!fname || !lname || fname.length > 50 || lname.length > 50) {
    return res.status(400).json({ message: 'Please enter your first and last name', field: 'fname' });
  }
  if (!IsValidApuEmail(email) || !IsValidTpNumber(tp)) {
    return res.status(400).json({ message: 'Please enter a valid APU email id and TP number', field: 'email' });
  }
  // Contact number: 7 to 20 digits, spaces, + or -. It may be left empty.
  if (contact && !/^[0-9+\-\s]{7,20}$/.test(contact)) {
    return res.status(400).json({ message: 'Please enter a valid contact number', field: 'contact' });
  }
  if (!IsValidPassword(password)) {
    return res.status(400).json({ message: 'Please enter a valid password', field: 'password' });
  }
  if (findExisting.get(email, tp)) {
    return res.status(409).json({ message: 'An account with this email id or TP number already exists', field: 'email' });
  }

  // Store only a bcrypt hash of the password, never the password itself.
  const hash = bcrypt.hashSync(password, 10);
  try {
    Transaction(() => {
      insertUser.run(NextId('AP_USER_T'), fname, lname, tp, email, hash, contact || null);
    });
  } catch (err) {
    // Two sign-ups with the same email at the same moment: the database's UNIQUE rule catches it.
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ message: 'An account with this email id or TP number already exists', field: 'email' });
    }
    throw err;
  }
  res.status(201).json({ message: 'Your account has been created' });
});

module.exports = router;
