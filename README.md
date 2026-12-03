# APGo – Campus Connect Shuttle Booking

Web-based bus ticket booking system with real-time seat availability for APU's Campus Connect shuttle service.
Built with HTML, CSS and JavaScript (front end), Node.js with Express (server) and SQLite (database).

## Run it on your computer

Needs **Node.js 22.13 or later**.

```
npm install
npm run db:init
npm start
```

Then open http://localhost:3000.

- `npm run dev` restarts the server automatically when you save a file.
- `npm run db:reset` rebuilds the database with fresh test data (do this after `database/schema.sql` or `database/seed.sql` changes).
- Test accounts are listed in [database/README.md](database/README.md).

## How the code is organised

| Folder / file | What it holds | Owner |
|---|---|---|
| `server.js` | Starts the server; mounts every program automatically | Package 7 |
| `server/db.js`, `server/auth.js`, `server/validate.js` | Database connection, sign-in sessions and role checks, input format rules | Package 7 |
| `server/bookings.js` | Booking look-ups shared by the booking programs and the digital ticket | Package 3 |
| `server/routes/<program>.js` | The server side of one program, available at `/api/<program>` | Package owner |
| `public/<program>.html` | The screen for one program, available at `/<program>` | Package owner |
| `public/css/style.css`, `public/js/common.js` | Shared styles and page helpers (menu, API calls, messages) | Package 7 |
| `database/` | Schema, test data and setup script | Package 7 |
| `docs/PROGRAMS.md` | The 25 programs and screens, by package | Package 7 |

**Adding a program:** copy `docs/page_template.html` to `public/<program>.html`, create `server/routes/<program>.js` (copy the pattern from `server/routes/view_trips.js`), and add your page to the `NAV` list at the top of `public/js/common.js`. You do not need to edit `server.js`.

## Rules for everyone's code

1. Program names are lower case with underscores and must match `docs/PROGRAMS.md` (they are also the names used in the report).
2. Always use `?` placeholders in SQL: `db.prepare('SELECT * FROM USER_T WHERE usr_id = ?').get(id)`.
3. Check formats with `server/validate.js` before touching the database.
4. Protect every route with `requireLogin` or `requireRole('S' | 'T' | 'A')` from `server/auth.js`.
5. Reply with `{ message: '...' }` on errors, using the exact messages from the structured English in the report.
