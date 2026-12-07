// Program: recover_password.js – Process 3.0 Recover Password
// Package 1 – Accounts and Security (owner: Isaac Hen Zhi Heng)
//
// POST /api/recover_password  { email }
//
// Saves a one-time reset token (valid 30 minutes) and sends the reset link.
// Email sending is not set up yet, so while developing the link is returned to the
// page and printed in the server console instead (never in production).

const crypto = require('node:crypto');
const express = require('express');
const { db } = require('../db');
const { IsValidEmail, Clean } = require('../validate');

const router = express.Router();
const TOKEN_MINUTES = 30;

const findByEmail = db.prepare(
  'SELECT usr_id, usr_status FROM AP_USER_T WHERE usr_email_id = ? COLLATE NOCASE'
);
const saveToken = db.prepare(
  'UPDATE AP_USER_T SET usr_reset_token = ?, usr_reset_expiry = ? WHERE usr_id = ?'
);

router.post('/', (req, res) => {
  const email = Clean(req.body.email);

  if (!IsValidEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email id', field: 'email' });
  }
  const user = findByEmail.get(email);
  if (!user || user.usr_status !== 'A') {
    return res.status(404).json({ message: 'No account was found for this email id', field: 'email' });
  }

  // The link carries the token; the database keeps only its SHA-256 hash.
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiry = new Date(Date.now() + TOKEN_MINUTES * 60 * 1000);
  const expiryText = `${expiry.toLocaleDateString('en-CA')} ${expiry.toTimeString().slice(0, 8)}`;
  saveToken.run(tokenHash, expiryText, user.usr_id);

  const link = `${req.protocol}://${req.get('host')}/reset_password?token=${token}`;
  const reply = { message: 'A password reset link has been sent to your email id' };
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[development] Password reset link for ${email}: ${link}`);
    reply.devLink = link;
  }
  res.json(reply);
});

module.exports = router;
