// Program: sign_in.js – Process 2.0 Sign-in / Sign-out
// Package 1 – Accounts and Security (owner: Isaac Hen Zhi Heng)
//
// POST /api/sign_in  { email, password }

const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { IsValidEmail, IsValidPassword, Clean } = require('../validate');

const router = express.Router();

const findByEmail = db.prepare(
  'SELECT usr_id, usr_pwd, usr_status FROM AP_USER_T WHERE usr_email_id = ? COLLATE NOCASE'
);

router.post('/', (req, res, next) => {
  const email = Clean(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!IsValidEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email id', field: 'email' });
  }
  if (!IsValidPassword(password)) {
    return res.status(400).json({ message: 'Please enter a valid password', field: 'password' });
  }

  const user = findByEmail.get(email);
  if (!user || !bcrypt.compareSync(password, user.usr_pwd)) {
    return res.status(401).json({ message: 'Please enter a valid email id and password' });
  }
  if (user.usr_status !== 'A') {
    return res.status(403).json({ message: 'This account has been deactivated. Please contact the administrator.' });
  }

  // New session id on sign-in, so an old session cookie cannot be reused.
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.userId = user.usr_id;
    res.json({ message: 'Signed in' });
  });
});

module.exports = router;
