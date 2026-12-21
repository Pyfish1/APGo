/*
 * Programmer    : Mr. Ian Aloysius David, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : server.js
 * Description   : Starts the APGo web server. Loads every program in server/routes and every page in
 *                 public, and sends each signed-in user to the home page for their role.
 * First Written : 29/11/2026
 * Last Modified : 21/12/2026
 */
// Every program in server/routes/ is mounted automatically at /api/<program name>,
// and every page in public/ is served at /<program name> (for example /sign_in).
// Package owners add their own route file and page; they do not need to edit this file.

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const session = require('express-session');
const { AttachUser, ROLE_HOME } = require('./server/auth');

const app = express();
const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.json({ limit: '100kb' }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'apgo-development-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 },
  })
);
app.use(AttachUser);

// The signed-in user, used by every page to build the menu.
app.get('/api/me', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: req.user, home: HomeFor(req.user.type), pages: PageNames() });
});

// The pages that exist (sign_in, home, ...), so the menu only links to pages that have been pushed.
function PageNames() {
  return fs.readdirSync(PUBLIC_DIR).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
}

// Mount every program's API: server/routes/sign_in.js -> /api/sign_in
// (The folder may not exist yet on a fresh copy before any package has pushed a program.)
const routesDir = path.join(__dirname, 'server', 'routes');
const programs = fs.existsSync(routesDir) ? fs.readdirSync(routesDir) : [];
for (const file of programs.filter((f) => f.endsWith('.js')).sort()) {
  const name = path.basename(file, '.js');
  app.use(`/api/${name}`, require(path.join(routesDir, file)));
}

// "/" sends each user to the home page for their role.
app.get('/', (req, res) => {
  res.redirect(req.user ? HomeFor(req.user.type) : '/sign_in');
});

// Pages: public/sign_in.html is served at /sign_in
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

// Unknown API calls and pages
app.use('/api', (req, res) => res.status(404).json({ message: 'This action does not exist.' }));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));

// Anything that throws ends up here, so the user always gets a clear message.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api')) {
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
  res.status(500).send('Something went wrong. Please try again.');
});

// Home page for a role. Until that package's page exists, use the next page that does
// (administrators get the trip schedule until Package 6 adds the dashboard), then My profile.
const ROLE_FALLBACK = { A: ['/manage_trips'] };
function HomeFor(type) {
  for (const page of [ROLE_HOME[type], ...(ROLE_FALLBACK[type] || [])]) {
    if (page && fs.existsSync(path.join(PUBLIC_DIR, `${page.slice(1)}.html`))) return page;
  }
  return '/my_profile';
}

app.listen(PORT, () => {
  console.log(`APGo is running at http://localhost:${PORT}`);
});
