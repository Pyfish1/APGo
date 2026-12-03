// Shared page helpers – shared foundation (Package 7, owner: Ian Aloysius David)
//
// Every page loads this file, then calls:
//   const user = await APGo.startPage({ roles: ['S'] });   // roles: who may open the page; omit for public pages
//   const data = await APGo.api('/api/view_trips?date=2026-12-01');
//   APGo.showMessage(document.getElementById('msg'), 'Saved', 'success');

(function () {
  // Menu links. Package owners: add your page here when it is ready.
  // roles: S = Student, T = Authorised shuttle staff, A = Administrator
  const NAV = [
    { href: '/home', label: 'Home', roles: ['S'] },
    { href: '/view_trips', label: 'Find a trip', roles: ['S'] },
    { href: '/route_timetable', label: 'Timetable', roles: ['S', 'T', 'A'] },
    { href: '/manage_bookings', label: 'My bookings', roles: ['S'] },
    // Package 4: { href: '/staff_trips', label: 'My trips', roles: ['T'] },
    // Package 6: { href: '/admin_dashboard', label: 'Dashboard', roles: ['A'] },
    { href: '/manage_trips', label: 'Trips', roles: ['A'] },
    { href: '/manage_routes', label: 'Routes', roles: ['A'] },
    { href: '/manage_buses', label: 'Buses', roles: ['A'] },
  ];

  // Colour for each status word used on the pages.
  const STATUS_KIND = {
    Upcoming: 'ok', Scheduled: 'ok', Active: 'ok', Valid: 'ok', Available: 'ok',
    Boarded: 'muted', Departed: 'muted', Used: 'muted',
    'Not boarded': 'warn', Maintenance: 'warn',
    Cancelled: 'bad', 'Trip cancelled': 'bad', Full: 'bad',
  };

  // <span class="badge ok">Upcoming</span>
  function statusBadge(text) {
    return `<span class="badge ${STATUS_KIND[text] || 'muted'}">${escapeHtml(text)}</span>`;
  }

  // Calls the server and returns the JSON reply. Throws an Error with the server's message on failure.
  async function api(url, options = {}) {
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
  async function startPage({ roles } = {}) {
    const { user } = await api('/api/me');
    if (roles && !user) {
      location.href = '/sign_in?next=' + encodeURIComponent(location.pathname + location.search);
      return new Promise(() => {}); // stop the page while redirecting
    }
    if (roles && !roles.includes(user.type)) {
      location.href = '/';
      return new Promise(() => {});
    }
    drawHeader(user);
    return user;
  }

  function drawHeader(user) {
    const header = document.createElement('header');
    header.className = 'site-header';
    const links = user ? NAV.filter((n) => n.roles.includes(user.type)) : [];
    header.innerHTML = `
      <div class="inner">
        <a class="brand" href="/">APGo<small>Campus Connect Shuttle</small></a>
        <nav class="nav">${links
          .map((n) => `<a href="${n.href}"${location.pathname === n.href ? ' class="active"' : ''}>${escapeHtml(n.label)}</a>`)
          .join('')}</nav>
        <div class="user-box">${
          user
            ? `<a href="/my_profile">${escapeHtml(user.firstName)} (${escapeHtml(user.role)})</a><a href="/sign_out">Sign out</a>`
            : `<a href="/sign_in">Sign in</a><a href="/sign_up">Sign up</a>`
        }</div>
      </div>`;
    document.body.prepend(header);
  }

  function showMessage(el, text, type = 'error') {
    el.className = 'message ' + type;
    el.textContent = text || '';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // 2026-12-01 -> Tue, 1 Dec 2026
  function formatDate(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  }

  function todayIso() {
    return new Date().toLocaleDateString('en-CA');
  }

  // Runs fn now and then every `seconds` while the tab is visible (used for live seat counts).
  function every(seconds, fn) {
    fn();
    return setInterval(() => { if (!document.hidden) fn(); }, seconds * 1000);
  }

  window.APGo = { api, startPage, showMessage, escapeHtml, formatDate, todayIso, every, statusBadge };
})();
