const express = require('express');
const db = require('../db');

const router = express.Router();

// Deliberate Broken Access Control: no authentication or admin role check
router.get('/admin', (req, res) => {
  db.all('SELECT * FROM users ORDER BY id ASC', (err, users) => {
    if (err) {
      return res.status(500).send('Database error: ' + err.message);
    }

    const postSql = 'SELECT posts.id, posts.title, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.id ASC';
    db.all(postSql, (err2, posts) => {
      if (err2) {
        return res.status(500).send('Database error: ' + err2.message);
      }
      return res.render('admin', { title: 'Admin Dashboard', users, posts });
    });
  });
});

// Deliberately lacks admin role check and CSRF protection
router.post('/admin/posts/:id/delete', (req, res) => {
  db.run('DELETE FROM posts WHERE id = ?', [req.params.id], (err) => {
    if (err) {
      return res.status(500).send('Delete failed: ' + err.message);
    }
    return res.redirect('/admin');
  });
});

module.exports = router;