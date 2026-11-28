const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/profile', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }

  // Deliberate Sensitive Data Exposure: SELECT * fetches plaintext password column
  db.get('SELECT * FROM users WHERE id = ?', [req.session.user.id], (err, user) => {
    if (err) {
      return res.status(500).send('Database error: ' + err.message);
    }
    if (!user) {
      return res.status(404).send('User not found');
    }
    return res.render('profile', { title: 'Profile', user });
  });
});

module.exports = router;