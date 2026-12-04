// Program: sign_out.js – Process 2.0 Sign-in / Sign-out
// Package 1 – Accounts and Security (owner: Isaac Hen Zhi Heng)
//
// POST /api/sign_out

const express = require('express');

const router = express.Router();

router.post('/', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.json({ message: 'You have signed out' });
  });
});

module.exports = router;
