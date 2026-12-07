// Program: my_profile.js – view and update your own account
// Package 1 – Accounts and Security (owner: Isaac Hen Zhi Heng)
//
// GET /api/my_profile
// PUT /api/my_profile            { contact }
// PUT /api/my_profile/password   { current, password }

const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { RequireLogin } = require('../auth');
const { IsValidPassword, Clean } = require('../validate');

const router = express.Router();
router.use(RequireLogin);

const getProfile = db.prepare(
  `SELECT usr_id, usr_fname, usr_lname, usr_tp_no, usr_email_id, usr_contact_no, usr_type
     FROM AP_USER_T WHERE usr_id = ?`
);
const getHash = db.prepare('SELECT usr_pwd FROM AP_USER_T WHERE usr_id = ?');
const saveContact = db.prepare('UPDATE AP_USER_T SET usr_contact_no = ? WHERE usr_id = ?');
const savePassword = db.prepare('UPDATE AP_USER_T SET usr_pwd = ? WHERE usr_id = ?');

router.get('/', (req, res) => {
  const p = getProfile.get(req.user.id);
  res.json({
    id: p.usr_id,
    firstName: p.usr_fname,
    lastName: p.usr_lname,
    tpNumber: p.usr_tp_no,
    email: p.usr_email_id,
    contact: p.usr_contact_no || '',
    role: req.user.role,
  });
});

router.put('/', (req, res) => {
  const contact = Clean(req.body.contact);
  if (contact && !/^[0-9+\-\s]{7,20}$/.test(contact)) {
    return res.status(400).json({ message: 'Please enter a valid contact number', field: 'contact' });
  }
  saveContact.run(contact || null, req.user.id);
  res.json({ message: 'Your details have been saved' });
});

router.put('/password', (req, res) => {
  const current = typeof req.body.current === 'string' ? req.body.current : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!bcrypt.compareSync(current, getHash.get(req.user.id).usr_pwd)) {
    return res.status(400).json({ message: 'Your current password is not correct', field: 'current' });
  }
  if (!IsValidPassword(password)) {
    return res.status(400).json({ message: 'Please enter a valid password', field: 'password' });
  }
  savePassword.run(bcrypt.hashSync(password, 10), req.user.id);
  res.json({ message: 'Your password has been changed' });
});

module.exports = router;
