const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();

const dbPath = process.env.DB_PATH || path.join(__dirname, 'blog.db');
const schema = fs.readFileSync(path.join(__dirname, 'init_db.sql'), 'utf8');

const db = new sqlite3.Database(dbPath);

db.exec(schema, (err) => {
  if (err) {
    console.error('[init] schema failed:', err.message);
    process.exit(1);
  }

  // Hash seed passwords with bcryptjs (cost factor 10) instead of storing plaintext
  const adminHash = bcrypt.hashSync('admin123', 10);
  const aliceHash = bcrypt.hashSync('password', 10);

  db.serialize(() => {
    db.run(
      'INSERT INTO users (username, password, email, bio, role) VALUES (?, ?, ?, ?, ?)',
      ['admin', adminHash, 'admin@campusblog.local', 'Site administrator', 'admin']
    );
    db.run(
      'INSERT INTO users (username, password, email, bio, role) VALUES (?, ?, ?, ?, ?)',
      ['alice', aliceHash, 'alice@campusblog.local', 'Final year CS student', 'user']
    );
    db.run(
      'INSERT INTO posts (user_id, title, content, tags) VALUES (?, ?, ?, ?)',
      [1, 'Library Extended Hours for Exam Season', 'The main campus library will stay open until 11:00 PM on weekdays starting next Monday. Quiet study rooms on Floor 3 can be booked at the front desk.', 'campus,library,exams']
    );
    db.run(
      'INSERT INTO posts (user_id, title, content, tags) VALUES (?, ?, ?, ?)',
      [2, 'Best Coffee Spots Near Campus for Late Study', 'Tried the new cafe across from the Mayor Street entrance today. Good espresso, plenty of power sockets, and free Wi-Fi for group study sessions.', 'campus-life,coffee,study'],
      (err2) => {
        if (err2) {
          console.error('[init] seed failed:', err2.message);
          process.exit(1);
        }
        console.log('[init] secure database created at', dbPath);
        db.close();
      }
    );
  });
});