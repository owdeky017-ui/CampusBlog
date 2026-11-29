const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/security');
const { logSecurityEvent } = require('../services/auditLogger');

const router = express.Router();

router.get('/profile', requireLogin, (req, res) => {
  // Explicit column projection excludes password hash
  const sql = 'SELECT id, username, email, bio, role, created_at FROM users WHERE id = ?';
  db.get(sql, [req.session.user.id], (err, user) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load profile.' });
    }
    if (!user) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Account not found.' });
    }
    return res.render('profile', { title: 'Profile', user });
  });
});

// GDPR Right of Access: export personal data without exposing password hash
router.get('/profile/export', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.get('SELECT id, username, email, bio, role, created_at FROM users WHERE id = ?', [userId], (err, user) => {
    if (err || !user) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to export data.' });
    }
    db.all('SELECT id, title, content, tags, created_at FROM posts WHERE user_id = ?', [userId], (err2, posts) => {
      if (err2) {
        return res.status(500).render('error', { title: 'Server Error', message: 'Unable to export data.' });
      }
      db.all('SELECT id, post_id, content, created_at FROM comments WHERE user_id = ?', [userId], (err3, comments) => {
        if (err3) {
          return res.status(500).render('error', { title: 'Server Error', message: 'Unable to export data.' });
        }
        logSecurityEvent('DATA_EXPORTED', req, 'User exported personal data (GDPR)');
        res.setHeader('Content-Disposition', 'attachment; filename="campusblog-personal-data.json"');
        return res.json({ user, posts, comments });
      });
    });
  });
});

// GDPR Right to be Forgotten: erase user records while anonymising audit trail
router.post('/profile/delete', requireLogin, (req, res) => {
  const userId = req.session.user.id;
  db.serialize(() => {
    db.run('DELETE FROM comments WHERE user_id = ?', [userId]);
    db.run('DELETE FROM posts WHERE user_id = ?', [userId]);
    db.run('UPDATE audit_log SET user_id = NULL WHERE user_id = ?', [userId]);
    db.run('DELETE FROM users WHERE id = ?', [userId], (err) => {
      if (err) {
        return res.status(500).render('error', { title: 'Server Error', message: 'Unable to delete account.' });
      }
      logSecurityEvent('ACCOUNT_DELETED', req, 'User erased account (GDPR Right to be Forgotten)');
      req.session.destroy(() => {
        res.clearCookie('connect.sid');
        return res.redirect('/register');
      });
    });
  });
});

module.exports = router;