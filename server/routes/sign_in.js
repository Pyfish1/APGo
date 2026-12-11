/*
 * Programmer    : Mr. Isaac Hen Zhi Heng, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : sign_in.js
 * Description   : Signs a student, shuttle staff member or administrator in. Checks the email id and
 *                 password, compares the password hash and starts the session.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// POST /api/sign_in  { email, password }

const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { IsValidEmail, IsValidPassword, Clean } = require('../validate');

const router = express.Router();

// Look up the account by email id, ignoring upper and lower case.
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
  // One message for a wrong email or password, so it does not reveal which accounts exist.
  if (!user || !bcrypt.compareSync(password, user.usr_pwd)) {
    return res.status(401).json({ message: 'Please enter a valid email id and password' });
  }
  // A deactivated account (status D) cannot sign in.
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
