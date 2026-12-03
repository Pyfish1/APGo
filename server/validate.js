// Input format rules – shared foundation (Package 7, owner: Ian Aloysius David)
//
// These follow the rules in the report (7.0.5): formats are checked before USER_T is queried.

// Email id: 10 to 40 characters, with @ and a domain name.
function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length >= 10 &&
    email.length <= 40 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

// APU email id: a valid email id on mail.apu.edu.my or apu.edu.my.
function isValidApuEmail(email) {
  return isValidEmail(email) && /@(mail\.)?apu\.edu\.my$/i.test(email);
}

// Password: 8 to 15 characters, with at least one upper-case letter,
// one lower-case letter, one digit and one symbol.
function isValidPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 15 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

// TP number: TP followed by 6 digits.
function isValidTpNumber(tp) {
  return typeof tp === 'string' && /^TP[0-9]{6}$/.test(tp);
}

// Date as YYYY-MM-DD that really exists (rejects 2026-02-30).
function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime()) && d.toLocaleDateString('en-CA') === value;
}

// Trims text from a form; anything that is not text becomes ''.
function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

module.exports = { isValidEmail, isValidApuEmail, isValidPassword, isValidTpNumber, isValidDate, clean };
