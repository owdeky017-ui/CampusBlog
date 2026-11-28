const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/register', (req, res) => {
  res.render('register', { title: 'Register', error: null });
});

router.post('/register', (req, res) => {
  const { username, email, password, bio } = req.body;

  // Deliberately omits server-side input validation and stores plaintext password (SDE)
  const sql = 'INSERT INTO users (username, password, email, bio) VALUES (?, ?, ?, ?)';
  db.run(sql, [username, password, email, bio || ''], (err) => {
    if (err) {
      // Deliberately exposes raw database error details (violates Fail Securely)
      return res.status(400).render('register', {
        title: 'Register',
        error: 'Registration failed: ' + err.message
      });
    }
    return res.redirect('/login');
  });
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Login', error: null });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  // Deliberate SQL Injection vulnerability: direct string interpolation into SQL query
  const sql = `SELECT * FROM users WHERE username='${username}' AND password='${password}'`;
  db.get(sql, (err, row) => {
    if (err) {
      return res.status(500).render('login', {
        title: 'Login',
        error: 'Database error: ' + err.message
      });
    }
    if (!row) {
      return res.status(401).render('login', {
        title: 'Login',
        error: 'Invalid credentials'
      });
    }
    req.session.user = { id: row.id, username: row.username, role: row.role };
    return res.redirect('/posts');
  });
});

router.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).send('Logout failed');
    }
    return res.redirect('/login');
  });
});

module.exports = router;