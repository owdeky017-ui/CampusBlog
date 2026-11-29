const express = require('express');
const db = require('../db');
const { requireAdmin } = require('../middleware/security');
const { logSecurityEvent } = require('../services/auditLogger');

const router = express.Router();

router.get('/admin', requireAdmin, (req, res) => {
  // Never select password column even for administrators
  db.all('SELECT id, username, email, role, created_at FROM users ORDER BY id ASC', (err, users) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load users.' });
    }

    const postSql = 'SELECT posts.id, posts.title, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.id ASC';
    db.all(postSql, (err2, posts) => {
      if (err2) {
        return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load posts.' });
      }

      const logSql = 'SELECT id, event_type, user_id, ip_address, detail, created_at FROM audit_log ORDER BY id DESC LIMIT 20';
      db.all(logSql, (err3, logs) => {
        if (err3) {
          return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load audit logs.' });
        }
        return res.render('admin', { title: 'Admin Dashboard', users, posts, logs });
      });
    });
  });
});

router.post('/admin/posts/:id/delete', requireAdmin, (req, res) => {
  const postId = req.params.id;
  if (!/^\d+$/.test(String(postId))) {
    logSecurityEvent('INVALID_INPUT', req, 'Invalid post ID on admin delete');
    return res.status(400).render('error', { title: 'Bad Request', message: 'Invalid post ID.' });
  }

  db.run('DELETE FROM posts WHERE id = ?', [postId], (err) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to delete post.' });
    }
    logSecurityEvent('POST_DELETED', req, `Admin deleted post #${postId}`);
    return res.redirect('/admin');
  });
});

module.exports = router;