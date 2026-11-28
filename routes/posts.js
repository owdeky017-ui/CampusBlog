const express = require('express');
const db = require('../db');

const router = express.Router();

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect('/login');
  }
  return next();
}

router.get('/posts', (req, res) => {
  const q = req.query.q || '';

  // Deliberate SQL Injection vulnerability: direct string interpolation into LIKE clause
  const sql = q
    ? `SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.title LIKE '%${q}%' OR posts.content LIKE '%${q}%' ORDER BY posts.created_at DESC`
    : 'SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.created_at DESC';

  db.all(sql, (err, posts) => {
    if (err) {
      return res.status(500).send('Database error: ' + err.message);
    }
    return res.render('posts', { title: 'Posts', posts, q });
  });
});

// Must be registered BEFORE /posts/:id so "new" is not matched as a post id
router.get('/posts/new', requireLogin, (req, res) => {
  res.render('post-form', { title: 'New Post', post: null, error: null });
});

router.post('/posts/new', requireLogin, (req, res) => {
  const { title, tags, content } = req.body;
  const sql = 'INSERT INTO posts (user_id, title, content, tags) VALUES (?, ?, ?, ?)';

  // Regular function (not arrow) is needed to access sqlite3's this.lastID
  db.run(sql, [req.session.user.id, title, content, tags || ''], function (err) {
    if (err) {
      return res.status(500).render('post-form', {
        title: 'New Post',
        post: null,
        error: 'Failed to create post: ' + err.message
      });
    }
    return res.redirect(`/posts/${this.lastID}`);
  });
});

router.get('/posts/:id', (req, res) => {
  const postId = req.params.id;
  const postSql = 'SELECT posts.*, users.username, users.email FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?';

  db.get(postSql, [postId], (err, post) => {
    if (err) {
      return res.status(500).send('Database error: ' + err.message);
    }
    if (!post) {
      return res.status(404).send('Post not found');
    }

    const commentSql = 'SELECT comments.*, users.username FROM comments JOIN users ON comments.user_id = users.id WHERE comments.post_id = ? ORDER BY comments.created_at ASC';
    db.all(commentSql, [postId], (err2, comments) => {
      if (err2) {
        return res.status(500).send('Database error: ' + err2.message);
      }
      return res.render('post-detail', { title: post.title, post, comments });
    });
  });
});

router.post('/posts/:id/comments', requireLogin, (req, res) => {
  const postId = req.params.id;
  const { content } = req.body;
  const sql = 'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)';

  db.run(sql, [postId, req.session.user.id, content], (err) => {
    if (err) {
      return res.status(500).send('Failed to post comment: ' + err.message);
    }
    return res.redirect(`/posts/${postId}`);
  });
});

router.get('/posts/:id/edit', requireLogin, (req, res) => {
  const postId = req.params.id;
  // Deliberate Sensitive Data Exposure & missing ownership check (IDOR)
  const sql = 'SELECT posts.*, users.username, users.email AS author_email, users.password AS author_password FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?';

  db.get(sql, [postId], (err, post) => {
    if (err) {
      return res.status(500).send('Database error: ' + err.message);
    }
    if (!post) {
      return res.status(404).send('Post not found');
    }
    return res.render('post-form', { title: 'Edit Post', post, error: null });
  });
});

router.post('/posts/:id/edit', requireLogin, (req, res) => {
  const postId = req.params.id;
  const { title, tags, content } = req.body;
  // Deliberately omits ownership check: any logged-in user can edit another user's post
  const sql = "UPDATE posts SET title = ?, content = ?, tags = ?, updated_at = datetime('now') WHERE id = ?";

  db.run(sql, [title, content, tags || '', postId], (err) => {
    if (err) {
      return res.status(500).send('Failed to update post: ' + err.message);
    }
    return res.redirect(`/posts/${postId}`);
  });
});

module.exports = router;