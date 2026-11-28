const path = require('path');
const express = require('express');
const session = require('express-session');
const authRoutes = require('./routes/auth');
const postsRoutes = require('./routes/posts');
const profileRoutes = require('./routes/profile');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'campusblog-dev-secret',
  resave: false,
  saveUninitialized: false
}));

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.get('/', (req, res) => {
  res.render('home', { title: 'CampusBlog' });
});

app.use('/', authRoutes);
app.use('/', postsRoutes);
app.use('/', profileRoutes);
app.use('/', adminRoutes);

// Express 5 catch-all 404 handler (app.get('*') was removed in Express 5)
app.use((req, res) => {
  res.status(404).send('Not found');
});

app.listen(PORT, () => {
  console.log(`[app] CampusBlog running at http://localhost:${PORT}`);
});
