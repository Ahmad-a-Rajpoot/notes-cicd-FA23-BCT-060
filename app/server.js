const express = require('express');
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const app = express();
app.use(express.urlencoded({ extended: false }));

// Reject form posts that come from another site (basic CSRF protection)
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (req.method === 'POST' && origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).send('Cross-site request rejected');
  }
  return next();
});

// Pass errors from async handlers to Express instead of crashing the process
const handle = (fn) => (req, res, next) => fn(req, res).catch(next);

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function init() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await pool.query(
        'CREATE TABLE IF NOT EXISTS notes (id SERIAL PRIMARY KEY, text TEXT NOT NULL, created TIMESTAMP DEFAULT NOW())',
      );
      return;
    } catch (err) {
      console.log(`database not ready (attempt ${attempt}): ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  throw new Error('database unavailable');
}

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ status: 'error', database: 'unreachable' });
  }
});

app.get('/', handle(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM notes ORDER BY id DESC');
  const items = rows
    .map(
      (r) => `<li><span class="note-text">${escapeHtml(r.text)}</span>
<form method="post" action="/delete/${r.id}"><button class="delete">Delete</button></form></li>`,
    )
    .join('\n');
  res.send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Notes</title>
<style>
body { font-family: sans-serif; max-width: 560px; margin: 40px auto; padding: 0 16px; }
li { display: flex; justify-content: space-between; margin: 8px 0; }
li form { margin: 0; }
#note-input { width: 75%; padding: 6px; }
</style>
</head>
<body>
<h1>Notes</h1>
<form method="post" action="/add">
<input id="note-input" name="text" placeholder="Write a note" required>
<button id="add-button">Add</button>
</form>
<p id="count">${rows.length} note(s) stored in PostgreSQL</p>
<ul id="notes">
${items}
</ul>
</body>
</html>`);
}));

app.post('/add', handle(async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  if (text) {
    await pool.query('INSERT INTO notes (text) VALUES ($1)', [text]);
  }
  res.redirect('/');
}));

app.post('/delete/:id', handle(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).send('Invalid note id');
  }
  await pool.query('DELETE FROM notes WHERE id = $1', [id]);
  return res.redirect('/');
}));

app.use((err, req, res, next) => {
  console.error(err.message);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(500).send('Something went wrong');
});

init().then(() => app.listen(3000, () => console.log('listening on 3000')));
