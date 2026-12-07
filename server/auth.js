/*
 * Programmer    : Mr. Ian Aloysius David, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : auth.js
 * Description   : Keeps users signed in with sessions and checks their role, so each program can
 *                 allow only students, shuttle staff or administrators.
 * First Written : 29/11/2026
 * Last Modified : 07/12/2026
 */
// Usage in a route file:
//   const { RequireLogin, RequireRole } = require('../auth');
//   router.get('/', RequireRole('S'), (req, res) => { ... req.user.id ... });
//
// User types: S = Student, T = Authorised shuttle staff, A = Administrator.

const { db } = require('./db');

// The page each role lands on after signing in (owned by Packages 2, 4 and 6).
const ROLE_HOME = { S: '/home', T: '/staff_trips', A: '/admin_dashboard' };
const ROLE_NAMES = { S: 'Student', T: 'Authorised Shuttle Staff', A: 'Administrator' };

const findUser = db.prepare(
  `SELECT usr_id, usr_fname, usr_lname, usr_email_id, usr_type, usr_status
     FROM AP_USER_T WHERE usr_id = ?`
);

// Loads the signed-in user (if any) into req.user on every request.
function AttachUser(req, res, next) {
  req.user = null;
  const id = req.session && req.session.userId;
  if (!id) return next();
  const row = findUser.get(id);
  if (!row || row.usr_status !== 'A') {
    // Deleted or deactivated while signed in: end the session.
    return req.session.destroy(() => next());
  }
  req.user = {
    id: row.usr_id,
    firstName: row.usr_fname,
    lastName: row.usr_lname,
    email: row.usr_email_id,
    type: row.usr_type,
    role: ROLE_NAMES[row.usr_type],
  };
  next();
}

function RequireLogin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Please sign in first.' });
  next();
}

// RequireRole('A') or RequireRole('S', 'T')
function RequireRole(...types) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Please sign in first.' });
    if (!types.includes(req.user.type)) {
      return res.status(403).json({ message: 'You do not have access to this page.' });
    }
    next();
  };
}

module.exports = { AttachUser, RequireLogin, RequireRole, ROLE_HOME, ROLE_NAMES };
