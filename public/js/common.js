/*
 * Programmer    : Mr. Ian Aloysius David, G R O U P, Asia Pacific University of Technology & Innovation (APU)
 * Program Name  : common.js
 * Description   : Shared page helpers loaded by every page: the menu, calls to the server,
 *                 messages, dates, status labels and timed refresh for live seats.
 * First Written : 29/11/2026
 * Last Modified : 21/12/2026
 */
// Every page loads this file, then calls:
//   const user = await APGo.StartPage({ roles: ['S'] });   // roles: who may open the page; omit for public pages
//   const data = await APGo.Api('/api/view_trips?date=2026-12-01');
//   APGo.ShowMessage(document.getElementById('msg'), 'Saved', 'success');

(function () {
  // Menu links. A link only shows once its page exists (see PageNames in server.js).
  // roles: S = Student, T = Authorised shuttle staff, A = Administrator
  const NAV = [
    { href: '/home', label: 'Home', roles: ['S'] },
    { href: '/view_trips', label: 'Find a trip', roles: ['S'] },
    { href: '/staff_trips', label: "Today's trips", roles: ['T'] },
    { href: '/validate_boarding', label: 'Validate ticket', roles: ['T'] },
    { href: '/route_timetable', label: 'Timetable', roles: ['S', 'T'] },
    { href: '/manage_bookings', label: 'My bookings', roles: ['S'] },
    { href: '/admin_dashboard', label: 'Dashboard', roles: ['A'] },
    { href: '/manage_trips', label: 'Trips', roles: ['A'] },
    { href: '/manage_routes', label: 'Routes', roles: ['A'] },
    { href: '/manage_buses', label: 'Buses', roles: ['A'] },
    { href: '/manage_users', label: 'Users', roles: ['A'] },
    { href: '/view_reservations', label: 'Bookings', roles: ['A'] },
    { href: '/reports', label: 'Reports', roles: ['A'] },
  ];

  // Colour for each status word used on the pages.
  const STATUS_KIND = {
    Upcoming: 'ok', Scheduled: 'ok', Active: 'ok', Valid: 'ok', Available: 'ok',
    Boarded: 'muted', Departed: 'muted', Used: 'muted',
    'Already used': 'muted', Inactive: 'muted',
    'Not boarded': 'warn', Maintenance: 'warn', 'Wrong trip': 'warn',
    Cancelled: 'bad', 'Trip cancelled': 'bad', Full: 'bad', Invalid: 'bad',
  };

  // <span class="badge ok">Upcoming</span>
  function StatusBadge(text) {
    return `<span class="badge ${STATUS_KIND[text] || 'muted'}">${EscapeHtml(text)}</span>`;
  }

  // Calls the server and returns the JSON reply. Throws an Error with the server's message on failure.
  async function Api(url, options = {}) {
    const init = { method: options.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    let res;
    try {
      res = await fetch(url, init);
    } catch (e) {
      throw new Error('Cannot reach the server. Check your connection and try again.');
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty reply */ }
    if (!res.ok) {
      const err = new Error(data.message || 'Something went wrong. Please try again.');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // Draws the header and checks access. Returns the signed-in user (or null on public pages).
  async function StartPage({ roles } = {}) {
    const { user, pages } = await Api('/api/me');
    if (roles && !user) {
      location.href = '/sign_in?next=' + encodeURIComponent(location.pathname + location.search);
      return new Promise(() => {}); // stop the page while redirecting
    }
    if (roles && !roles.includes(user.type)) {
      location.href = '/';
      return new Promise(() => {});
    }
    DrawHeader(user, pages);
    return user;
  }

  function DrawHeader(user, pages) {
    const header = document.createElement('header');
    header.className = 'site-header';
    const links = user
      ? NAV.filter((n) => n.roles.includes(user.type) && (!pages || pages.includes(n.href.slice(1))))
      : [];
    // A long menu (the administrator's) gets its own row on smaller screens (style.css).
    if (links.length > 5) header.classList.add('many-links');
    header.innerHTML = `
      <div class="inner">
        <a class="brand" href="/">APGo<small>Campus Connect Shuttle</small></a>
        <nav class="nav">${links
          .map((n) => `<a href="${n.href}"${location.pathname === n.href ? ' class="active"' : ''}>${EscapeHtml(n.label)}</a>`)
          .join('')}</nav>
        <div class="user-box">${
          user
            ? `<a href="/my_profile">${EscapeHtml(user.firstName)} (${EscapeHtml(user.role)})</a><a href="/sign_out">Sign out</a>`
            : `<a href="/sign_in">Sign in</a><a href="/sign_up">Sign up</a>`
        }</div>
      </div>`;
    document.body.prepend(header);
  }

  function ShowMessage(el, text, type = 'error') {
    el.className = 'message ' + type;
    el.textContent = text || '';
  }

  function EscapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // 2026-12-01 -> Tue, 1 Dec 2026
  function FormatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function TodayIso() {
    return new Date().toLocaleDateString('en-CA');
  }

  // Runs fn now and then every `seconds` while the tab is visible (used for live seat counts).
  function Every(seconds, fn) {
    fn();
    return setInterval(() => { if (!document.hidden) fn(); }, seconds * 1000);
  }

  window.APGo = { Api, StartPage, ShowMessage, EscapeHtml, FormatDate, TodayIso, Every, StatusBadge };
})();
