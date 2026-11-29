const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const { csrfProtection } = require('./middleware/security');
const authRoutes = require('./routes/auth');
const postsRoutes = require('./routes/posts');
const profileRoutes = require('./routes/profile');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Security headers via Helmet (CSP, X-Frame-Options, X-Content-Type-Options, hides X-Powered-By)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      baseUri: ["'self'"],
      upgradeInsecureRequests: null
    }
  },
  frameguard: { action: 'deny' }
}));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'campusblog-secure-dev-fallback-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 30 * 60 * 1000
  }
}));

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.use(csrfProtection);

app.get('/', (req, res) => {
  res.render('home', { title: 'CampusBlog' });
});

app.use('/', authRoutes);
app.use('/', postsRoutes);
app.use('/', profileRoutes);
app.use('/', adminRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you requested does not exist.'
  });
});

app.listen(PORT, () => {
  console.log(`[app] CampusBlog (secure) running at http://localhost:${PORT}`);
});