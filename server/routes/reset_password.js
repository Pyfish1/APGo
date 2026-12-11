/*
 * Programmer    : Mr. Isaac Hen Zhi Heng, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : reset_password.js
 * Description   : Lets the user set a new password from the reset link. Checks the link's token has
 *                 not expired, saves the new password hash and clears the token.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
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

// Returns the user for a valid, unexpired token, or null. Only the token's hash is stored.
function UserForToken(token) {
  // A real token is 64 hex characters; anything else is refused at once.
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return findByToken.get(hash, NowDateTime());
}

// Called when the page opens, so an expired link shows a message instead of the form.
router.get('/', (req, res) => {
  if (!UserForToken(Clean(req.query.token))) {
    return res.status(400).json({ message: 'This reset link has expired' });
  }
  res.json({ valid: true });
});

router.post('/', (req, res) => {
  const token = Clean(req.body.token);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const user = UserForToken(token);
  if (!user) {
    return res.status(400).json({ message: 'This reset link has expired' });
  }
  if (!IsValidPassword(password)) {
    return res.status(400).json({ message: 'Please enter a valid password', field: 'password' });
  }
  // Save the new hash and clear the token, so the link cannot be used twice.
  savePassword.run(bcrypt.hashSync(password, 10), user.usr_id);
  res.json({ message: 'Your password has been reset' });
});

module.exports = router;
