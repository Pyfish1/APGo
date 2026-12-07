// Program: reset_password.js – Process 3.0 Recover Password
// Package 1 – Accounts and Security (owner: Isaac Hen Zhi Heng)
//
// GET  /api/reset_password?token=...   check the link before showing the form
// POST /api/reset_password  { token, password }

const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, NowDateTime } = require('../db');
const { IsValidPassword, Clean } = require('../validate');

const router = express.Router();

const findByToken = db.prepare(
  `SELECT usr_id FROM AP_USER_T
    WHERE usr_reset_token = ? AND usr_reset_expiry > ? AND usr_status = 'A'`
);
const savePassword = db.prepare(
  'UPDATE AP_USER_T SET usr_pwd = ?, usr_reset_token = NULL, usr_reset_expiry = NULL WHERE usr_id = ?'
);

function userForToken(token) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return findByToken.get(hash, NowDateTime());
}

router.get('/', (req, res) => {
  if (!userForToken(Clean(req.query.token))) {
    return res.status(400).json({ message: 'This reset link has expired' });
  }
  res.json({ valid: true });
});

router.post('/', (req, res) => {
  const token = Clean(req.body.token);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const user = userForToken(token);
  if (!user) {
    return res.status(400).json({ message: 'This reset link has expired' });
  }
  if (!IsValidPassword(password)) {
    return res.status(400).json({ message: 'Please enter a valid password', field: 'password' });
  }
  savePassword.run(bcrypt.hashSync(password, 10), user.usr_id);
  res.json({ message: 'Your password has been reset' });
});

module.exports = router;
