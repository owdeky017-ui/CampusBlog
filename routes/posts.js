const express = require('express');
const db = require('../db');
const { requireLogin } = require('../middleware/security');
const { logSecurityEvent } = require('../services/auditLogger');

const router = express.Router();

function isPositiveInt(value) {
  return /^\d+$/.test(String(value));
}

router.get('/posts', (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);

  // Parameterised LIKE query prevents SQL Injection
  const sql = q
    ? 'SELECT posts.id, posts.user_id, posts.title, posts.tags, posts.created_at, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.title LIKE ? OR posts.content LIKE ? ORDER BY posts.created_at DESC'
    : 'SELECT posts.id, posts.user_id, posts.title, posts.tags, posts.created_at, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.created_at DESC';
  const params = q ? [`%${q}%`, `%${q}%`] : [];

  db.all(sql, params, (err, posts) => {
    if (err) {
      return res.status(500).render('error', {
        title: 'Server Error',
        message: 'Unable to load posts right now.'
      });
    }
    return res.render('posts', { title: 'Posts', posts, q });
  });
});

router.get('/posts/new', requireLogin, (req, res) => {
  res.render('post-form', { title: 'New Post', post: null, error: null });
});

router.post('/posts/new', requireLogin, (req, res) => {
  const title = String(req.body.title || '').trim();
  const tags = String(req.body.tags || '').trim();
  const content = String(req.body.content || '').trim();

  if (!title || title.length > 150 || !content || content.length > 5000 || tags.length > 100) {
    logSecurityEvent('INVALID_INPUT', req, `Invalid new post input (titleLen=${title.length}, contentLen=${content.length})`);
    return res.status(400).render('post-form', {
      title: 'New Post',
      post: null,
      error: 'Title (1-150 chars) and content (1-5000 chars) are required.'
    });
  }

  const sql = 'INSERT INTO posts (user_id, title, content, tags) VALUES (?, ?, ?, ?)';
  db.run(sql, [req.session.user.id, title, content, tags], function (err) {
    if (err) {
      return res.status(500).render('error', {
        title: 'Server Error',
        message: 'Unable to publish post right now.'
      });
    }
    return res.redirect(`/posts/${this.lastID}`);
  });
});

router.get('/posts/:id', (req, res) => {
  const postId = req.params.id;
  if (!isPositiveInt(postId)) {
    logSecurityEvent('INVALID_INPUT', req, 'Non-numeric post ID requested');
    return res.status(400).render('error', { title: 'Bad Request', message: 'Invalid post ID.' });
  }

  // Only select required columns; omit author email and password
  const postSql = 'SELECT posts.id, posts.user_id, posts.title, posts.content, posts.tags, posts.created_at, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?';
  db.get(postSql, [postId], (err, post) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load post.' });
    }
    if (!post) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Post not found.' });
    }

    const commentSql = 'SELECT comments.id, comments.content, comments.created_at, users.username FROM comments JOIN users ON comments.user_id = users.id WHERE comments.post_id = ? ORDER BY comments.created_at ASC';
    db.all(commentSql, [postId], (err2, comments) => {
      if (err2) {
        return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load comments.' });
      }
      return res.render('post-detail', { title: post.title, post, comments });
    });
  });
});

router.post('/posts/:id/comments', requireLogin, (req, res) => {
  const postId = req.params.id;
  const content = String(req.body.content || '').trim();
  if (!isPositiveInt(postId) || !content || content.length > 1000) {
    logSecurityEvent('INVALID_INPUT', req, `Invalid comment submission (len=${content.length})`);
    return res.status(400).render('error', { title: 'Bad Request', message: 'Comment must be between 1 and 1000 characters.' });
  }

  db.run('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)', [postId, req.session.user.id, content], (err) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to save comment.' });
    }
    return res.redirect(`/posts/${postId}`);
  });
});

router.get('/posts/:id/edit', requireLogin, (req, res) => {
  const postId = req.params.id;
  if (!isPositiveInt(postId)) {
    return res.status(400).render('error', { title: 'Bad Request', message: 'Invalid post ID.' });
  }

  db.get('SELECT id, user_id, title, content, tags FROM posts WHERE id = ?', [postId], (err, post) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to load post.' });
    }
    if (!post) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Post not found.' });
    }
    // Ownership authorisation prevents IDOR (horizontal privilege escalation)
    if (post.user_id !== req.session.user.id && req.session.user.role !== 'admin') {
      logSecurityEvent('ACCESS_DENIED', req, `Blocked edit attempt on post #${postId}`);
      return res.status(403).render('error', { title: 'Forbidden', message: 'You can only edit your own posts.' });
    }
    return res.render('post-form', { title: 'Edit Post', post, error: null });
  });
});

router.post('/posts/:id/edit', requireLogin, (req, res) => {
  const postId = req.params.id;
  const title = String(req.body.title || '').trim();
  const tags = String(req.body.tags || '').trim();
  const content = String(req.body.content || '').trim();

  if (!isPositiveInt(postId) || !title || title.length > 150 || !content || content.length > 5000 || tags.length > 100) {
    logSecurityEvent('INVALID_INPUT', req, `Invalid edit input on post #${postId}`);
    return res.status(400).render('error', { title: 'Bad Request', message: 'Invalid post data.' });
  }

  db.get('SELECT id, user_id FROM posts WHERE id = ?', [postId], (err, post) => {
    if (err) {
      return res.status(500).render('error', { title: 'Server Error', message: 'Unable to update post.' });
    }
    if (!post) {
      return res.status(404).render('error', { title: 'Not Found', message: 'Post not found.' });
    }
    if (post.user_id !== req.session.user.id && req.session.user.role !== 'admin') {
      logSecurityEvent('ACCESS_DENIED', req, `Blocked POST edit on post #${postId}`);
      return res.status(403).render('error', { title: 'Forbidden', message: 'You can only edit your own posts.' });
    }

    const sql = "UPDATE posts SET title = ?, content = ?, tags = ?, updated_at = datetime('now') WHERE id = ?";
    db.run(sql, [title, content, tags, postId], (err2) => {
      if (err2) {
        return res.status(500).render('error', { title: 'Server Error', message: 'Unable to update post.' });
      }
      return res.redirect(`/posts/${postId}`);
    });
  });
});

module.exports = router;