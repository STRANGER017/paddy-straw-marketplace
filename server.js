const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const { db, init } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

init();

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use(session({
  secret: 'replace-this-secret-in-prod',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 day
}));

// Serve static front-end
app.use(express.static(path.join(__dirname, 'public')));

// Helpers
function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: 'Unauthorized' });
    if (req.session.role !== role) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}

// API Endpoints

// Register
app.post('/api/register', async (req, res) => {
  const { username, password, role, name, location } = req.body;
  if (!username || !password || !role || !['farmer', 'industry'].includes(role)) {
    return res.status(400).json({ error: 'Missing or invalid fields' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const stmt = db.prepare(`INSERT INTO users (username, password_hash, role, name, location) VALUES (?, ?, ?, ?, ?)`);
    stmt.run(username, hash, role, name || '', location || '', function(err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) {
          return res.status(409).json({ error: 'Username already exists' });
        }
        return res.status(500).json({ error: 'DB error', details: err.message });
      }
      return res.json({ success: true, userId: this.lastID });
    });
    stmt.finalize();
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get(`SELECT id, password_hash, role, name, location FROM users WHERE username = ?`, [username], async (err, row) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });
    const match = await bcrypt.compare(password, row.password_hash);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });
    // Set session
    req.session.userId = row.id;
    req.session.role = row.role;
    req.session.username = username;
    req.session.name = row.name;
    req.session.location = row.location;
    res.json({ success: true, role: row.role, name: row.name });
  });
});

// Logout
app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

// Current user
app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.json({ loggedIn: false });
  res.json({
    loggedIn: true,
    userId: req.session.userId,
    username: req.session.username,
    role: req.session.role,
    name: req.session.name,
    location: req.session.location
  });
});

// Create demand (industry only)
app.post('/api/demands', requireRole('industry'), (req, res) => {
  const { title, description, quantity, unit, price_per_unit, location } = req.body;
  const industry_id = req.session.userId;
  if (!title || !quantity) return res.status(400).json({ error: 'Missing required fields' });
  const stmt = db.prepare(`INSERT INTO demands (industry_id, title, description, quantity, unit, price_per_unit, location) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  stmt.run(industry_id, title, description || '', quantity, unit || 'kg', price_per_unit || 0, location || req.session.location || '', function(err) {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ success: true, demandId: this.lastID });
  });
  stmt.finalize();
});

// Get demands
app.get('/api/demands', requireAuth, (req, res) => {
  // If farmer: see all demands. If industry: see only own demands.
  if (req.session.role === 'farmer') {
    db.all(`SELECT d.*, u.name as industry_name, u.location as industry_location FROM demands d JOIN users u ON d.industry_id = u.id ORDER BY d.created_at DESC`, [], (err, rows) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      res.json({ demands: rows });
    });
  } else {
    db.all(`SELECT d.*, u.name as industry_name FROM demands d JOIN users u ON d.industry_id = u.id WHERE d.industry_id = ? ORDER BY d.created_at DESC`, [req.session.userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      res.json({ demands: rows });
    });
  }
});

// Get single demand
app.get('/api/demands/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  db.get(`SELECT d.*, u.name as industry_name, u.location as industry_location FROM demands d JOIN users u ON d.industry_id = u.id WHERE d.id = ?`, [id], (err, row) => {
    if (err) return res.status(500).json({ error: 'DB error' });
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json({ demand: row });
  });
});

// Make offer (farmer)
app.post('/api/offers', requireRole('farmer'), (req, res) => {
  const { demand_id, quantity, message } = req.body;
  const farmer_id = req.session.userId;
  if (!quantity || !demand_id) return res.status(400).json({ error: 'Missing fields' });
  const stmt = db.prepare(`INSERT INTO offers (farmer_id, demand_id, quantity, message) VALUES (?, ?, ?, ?)`);
  stmt.run(farmer_id, demand_id, quantity, message || '', function(err) {
    if (err) return res.status(500).json({ error: 'DB error' });
    res.json({ success: true, offerId: this.lastID });
  });
  stmt.finalize();
});

// Get offers
app.get('/api/offers', requireAuth, (req, res) => {
  if (req.session.role === 'industry') {
    // Get offers for this industry's demands
    db.all(
      `SELECT o.*, u.name as farmer_name, u.location as farmer_location, d.title as demand_title
       FROM offers o
       JOIN users u ON o.farmer_id = u.id
       JOIN demands d ON o.demand_id = d.id
       WHERE d.industry_id = ?
       ORDER BY o.created_at DESC`,
      [req.session.userId],
      (err, rows) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json({ offers: rows });
      }
    );
  } else {
    // farmer: see their offers
    db.all(
      `SELECT o.*, d.title as demand_title, u.name as industry_name
       FROM offers o
       JOIN demands d ON o.demand_id = d.id
       JOIN users u ON d.industry_id = u.id
       WHERE o.farmer_id = ?
       ORDER BY o.created_at DESC`,
      [req.session.userId],
      (err, rows) => {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json({ offers: rows });
      }
    );
  }
});

// Industry can update offer status (accept/reject)
app.post('/api/offers/:id/status', requireRole('industry'), (req, res) => {
  const offerId = req.params.id;
  const { status } = req.body; // accepted or rejected
  if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

  // Ensure the offer belongs to a demand owned by this industry
  db.get(
    `SELECT o.id FROM offers o JOIN demands d ON o.demand_id = d.id WHERE o.id = ? AND d.industry_id = ?`,
    [offerId, req.session.userId],
    (err, row) => {
      if (err) return res.status(500).json({ error: 'DB error' });
      if (!row) return res.status(403).json({ error: 'Not allowed' });

      const stmt = db.prepare(`UPDATE offers SET status = ? WHERE id = ?`);
      stmt.run(status, offerId, function(err) {
        if (err) return res.status(500).json({ error: 'DB error' });
        res.json({ success: true });
      });
      stmt.finalize();
    }
  );
});

// Fallback: serve index
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});