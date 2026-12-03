// Sign-in sessions and role checks – shared foundation (Package 7, owner: Ian Aloysius David)
//
// Usage in a route file:
//   const { requireLogin, requireRole } = require('../auth');
//   router.get('/', requireRole('S'), (req, res) => { ... req.user.id ... });
//
// User types: S = Student, T = Authorised shuttle staff, A = Administrator.

const { db } = require('./db');

// The page each role lands on after signing in (owned by Packages 2, 4 and 6).
const ROLE_HOME = { S: '/home', T: '/staff_trips', A: '/admin_dashboard' };
const ROLE_NAMES = { S: 'Student', T: 'Authorised Shuttle Staff', A: 'Administrator' };

const findUser = db.prepare(
  `SELECT usr_id, usr_fname, usr_lname, usr_email_id, usr_type, usr_status
     FROM USER_T WHERE usr_id = ?`
);

// Loads the signed-in user (if any) into req.user on every request.
function attachUser(req, res, next) {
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

function requireLogin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Please sign in first.' });
  next();
}

// requireRole('A') or requireRole('S', 'T')
function requireRole(...types) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Please sign in first.' });
    if (!types.includes(req.user.type)) {
      return res.status(403).json({ message: 'You do not have access to this page.' });
    }
    next();
  };
}

module.exports = { attachUser, requireLogin, requireRole, ROLE_HOME, ROLE_NAMES };
