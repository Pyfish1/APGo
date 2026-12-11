/*
 * Programmer    : Mr. Isaac Hen Zhi Heng, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : sign_out.js
 * Description   : Signs the user out by ending their session and removing the session cookie,
 *                 so the page can offer a link to sign in again.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// POST /api/sign_out

const express = require('express');

const router = express.Router();

router.post('/', (req, res, next) => {
  // End the session on the server, so the old cookie no longer works.
  req.session.destroy((err) => {
    if (err) return next(err);
    // Remove the session cookie from the browser.
    res.clearCookie('connect.sid');
    res.json({ message: 'You have signed out' });
  });
});

module.exports = router;
