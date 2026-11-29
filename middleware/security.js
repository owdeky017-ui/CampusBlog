const crypto = require('crypto');
const { logSecurityEvent } = require('../services/auditLogger');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 5 * 60 * 1000;
const loginAttempts = new Map();

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    logSecurityEvent('ACCESS_DENIED', req, `Denied access to ${req.originalUrl}`);
    return res.status(403).render('error', {
      title: 'Forbidden',
      message: 'You do not have permission to access this page.'
    });
  }
  return next();
}

// Synchronizer Token Pattern (OWASP recommended stateful CSRF defence)
function csrfProtection(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (req.method === 'POST') {
    const submitted = (req.body && req.body._csrf) || '';
    const expected = req.session.csrfToken;
    const valid =
      typeof submitted === 'string' &&
      submitted.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(expected));

    if (!valid) {
      logSecurityEvent('CSRF_REJECTED', req, `Invalid CSRF token on ${req.originalUrl}`);
      return res.status(403).render('error', {
        title: 'Forbidden',
        message: 'Invalid or missing security token. Please refresh and try again.'
      });
    }
  }
  return next();
}

function getAttemptKey(req, username) {
  return `${req.ip || 'unknown'}:${String(username || '').toLowerCase()}`;
}

function isLoginLocked(req, username) {
  const entry = loginAttempts.get(getAttemptKey(req, username));
  if (!entry) {
    return false;
  }
  if (Date.now() > entry.lockedUntil) {
    loginAttempts.delete(getAttemptKey(req, username));
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedLogin(req, username) {
  const key = getAttemptKey(req, username);
  const current = loginAttempts.get(key) || { count: 0, lockedUntil: 0 };
  current.count += 1;
  current.lockedUntil = Date.now() + LOCK_WINDOW_MS;
  loginAttempts.set(key, current);
  return current.count;
}

function clearFailedLogin(req, username) {
  loginAttempts.delete(getAttemptKey(req, username));
}

module.exports = {
  requireLogin,
  requireAdmin,
  csrfProtection,
  isLoginLocked,
  recordFailedLogin,
  clearFailedLogin
};