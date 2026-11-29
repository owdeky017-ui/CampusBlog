const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { logSecurityEvent } = require('../services/auditLogger');
const { isLoginLocked, recordFailedLogin, clearFailedLogin } = require('../middleware/security');

const router = express.Router();
const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/register', (req, res) => {
  res.render('register', { title: 'Register', error: null });
});

router.post('/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim();
  const password = String(req.body.password || '');
  const bio = String(req.body.bio || '').trim();

  if (!USERNAME_RE.test(username) || !EMAIL_RE.test(email) || password.length < 8 || bio.length > 200) {
    logSecurityEvent('INVALID_INPUT', req, `Registration validation failed (userLen=${username.length}, pwLen=${password.length})`);
    return res.status(400).render('register', {
      title: 'Register',
      error: 'Please enter a valid username (3-20 chars), email, and password (at least 8 chars).'
    });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const sql = 'INSERT INTO users (username, password, email, bio) VALUES (?, ?, ?, ?)';
  db.run(sql, [username, passwordHash, email, bio], (err) => {
    if (err) {
      logSecurityEvent('REGISTER_FAILED', req, `Registration DB error for userLen=${username.length}`);
      return res.status(400).render('register', {
        title: 'Register',
        error: 'Unable to complete registration. The username may already be taken.'
      });
    }
    logSecurityEvent('USER_REGISTERED', req, `New account created (username=${username})`);
    return res.redirect('/login');
  });
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Login', error: null });
});

router.post('/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  if (isLoginLocked(req, username)) {
    logSecurityEvent('LOGIN_LOCKED', req, `Rate limit active (userLen=${username.length})`);
    return res.status(429).render('login', {
      title: 'Login',
      error: 'Too many failed login attempts. Please try again in 5 minutes.'
    });
  }

  // Parameterised query eliminates SQL Injection completely
  const sql = 'SELECT id, username, role, password FROM users WHERE username = ?';
  db.get(sql, [username], (err, row) => {
    if (err) {
      return res.status(500).render('error', {
        title: 'Server Error',
        message: 'An unexpected error occurred. Please try again later.'
      });
    }

    const validPassword = row && bcrypt.compareSync(password, row.password);
    if (!validPassword) {
      const attempts = recordFailedLogin(req, username);
      logSecurityEvent('LOGIN_FAILED', req, `Failed login attempt #${attempts} (userLen=${username.length})`);
      return res.status(401).render('login', {
        title: 'Login',
        error: 'Invalid username or password.'
      });
    }

    clearFailedLogin(req, username);
    // Regenerate session ID on login to prevent Session Fixation attacks
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        return res.status(500).render('error', {
          title: 'Server Error',
          message: 'Unable to establish a secure session.'
        });
      }
      req.session.user = { id: row.id, username: row.username, role: row.role };
      req.session.csrfToken = crypto.randomBytes(32).toString('hex');
      logSecurityEvent('LOGIN_SUCCESS', req, `User logged in (role=${row.role})`);
      return res.redirect('/posts');
    });
  });
});

router.post('/logout', (req, res) => {
  logSecurityEvent('LOGOUT', req, 'User logged out');
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).render('error', {
        title: 'Server Error',
        message: 'Logout failed.'
      });
    }
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
});

module.exports = router;