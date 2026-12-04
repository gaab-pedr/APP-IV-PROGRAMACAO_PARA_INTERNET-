const express = require('express');
const Database = require('better-sqlite3');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'amabile.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function envFile() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
envFile();
const PORT = Number(process.env.PORT || 3000);

const schema = `
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT 'Administrador',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
  description TEXT NOT NULL DEFAULT '',
  ingredients TEXT NOT NULL DEFAULT '',
  allergens TEXT NOT NULL DEFAULT '',
  weight TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  protocol TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT 'Encomenda',
  desired_date TEXT,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'recebido',
  total_cents INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price_cents INTEGER NOT NULL,
  subtotal_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;
db.exec(schema);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function checkPassword(password, stored) {
  const [salt, expected] = String(stored).split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}
function brl(cents) { return (Number(cents || 0) / 100).toFixed(2); }
function productOut(row) {
  if (!row) return null;
  return { ...row, price: row.price_cents / 100, active: Boolean(row.active), featured: Boolean(row.featured), image: row.image || null };
}
function orderOut(row) {
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(row.id);
  return { ...row, total: row.total_cents / 100, items: items.map(i => ({ ...i, unit_price: i.unit_price_cents / 100, subtotal: i.subtotal_cents / 100 })) };
}
function protocol() { return `ENC-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`; }
function cookieToken(req) { return (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith('amabile_session='))?.split('=')[1]; }
function auth(req, res, next) {
  const token = cookieToken(req);
  if (!token) return res.status(401).json({ error: 'Login administrativo necessário.' });
  const row = db.prepare(`SELECT s.*, a.email, a.name FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token=? AND s.expires_at > datetime('now')`).get(token);
  if (!row) return res.status(401).json({ error: 'Sessão expirada.' });
  req.admin = row; next();
}

const seedProducts = [
  ['Caixa Afeto','Presentes',6800,'16 bombons artesanais com recheios cremosos e acabamento delicado.','Chocolate, creme, açúcar e castanhas.','Pode conter leite, soja e castanhas.','240 g','img/caixa-afeto.jpg','Mais pedido',1,12],
  ['Trufas da Casa','Trufas',4200,'Seleção de 8 trufas feitas em pequenos lotes, com cacau intenso.','Chocolate, creme de leite e cacau.','Contém leite; pode conter soja.','160 g','img/trufas.jpg','Artesanal',2,20],
  ['Barra 70% Cacau','Barras',2400,'Chocolate escuro de sabor profundo, final elegante e textura aveludada.','Massa de cacau, açúcar e manteiga de cacau.','Pode conter leite e soja.','90 g','img/barra.jpg','',3,24],
  ['Kit Café da Tarde','Presentes',7800,'Duas barras, quatro trufas e um toque de carinho para compartilhar.','Chocolate, cacau, castanhas e açúcar.','Contém leite e castanhas.','420 g','img/caixa-afeto.jpg','Para dividir',4,8],
  ['Trufa de Caramelo','Trufas',800,'Casquinha de chocolate ao leite, caramelo salgado e flor de sal.','Chocolate, leite, açúcar e flor de sal.','Contém leite; pode conter soja.','25 g','img/trufas.jpg','',5,30],
  ['Barra Crocante','Barras',2600,'Chocolate ao leite com castanhas tostadas e crocância na medida.','Chocolate ao leite e castanhas.','Contém leite e castanhas.','100 g','img/barra.jpg','',6,18]
];
if (db.prepare('SELECT COUNT(*) n FROM products').get().n === 0) {
  const insert = db.prepare(`INSERT INTO products (name,category,price_cents,description,ingredients,allergens,weight,image,badge,featured,stock) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  const tx = db.transaction(() => seedProducts.forEach(p => insert.run(...p)));
  tx();
}
const adminEmail = process.env.ADMIN_EMAIL || 'admin@amabile.local';
const adminPassword = process.env.ADMIN_PASSWORD || 'Amabile@2026!';
if (!db.prepare('SELECT id FROM admins WHERE email=?').get(adminEmail)) db.prepare('INSERT INTO admins(name,email,password_hash) VALUES (?,?,?)').run('Administrador Amabile', adminEmail, hashPassword(adminPassword));

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(ROOT));

app.get('/api/health', (req,res) => res.json({ ok: true, database: 'sqlite' }));
app.get('/api/products', (req,res) => {
  const rows = db.prepare('SELECT * FROM products WHERE active=1 ORDER BY featured, name').all();
  res.json({ products: rows.map(productOut) });
});
app.get('/api/products/:id', (req,res) => {
  const row = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Produto não encontrado.' });
  res.json({ product: productOut(row) });
});
app.post('/api/orders', (req,res) => {
  const { customer_name, phone, email='', subject='Encomenda', desired_date='', message='', items=[] } = req.body || {};
  if (!customer_name || !phone || !message || !Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Nome, telefone, mensagem e pelo menos um produto são obrigatórios.' });
  const selected=[];
  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(Number(item.product_id));
    const quantity = Math.max(1, Math.floor(Number(item.quantity || 0)));
    if (!product || !quantity) continue;
    selected.push({ product, quantity });
  }
  if (!selected.length) return res.status(400).json({ error: 'Nenhum produto válido foi informado.' });
  const total = selected.reduce((sum, x) => sum + x.product.price_cents * x.quantity, 0);
  const p = protocol();
  const tx = db.transaction(() => {
    const order = db.prepare(`INSERT INTO orders(protocol,customer_name,phone,email,subject,desired_date,message,total_cents) VALUES (?,?,?,?,?,?,?,?)`).run(p,customer_name,phone,email,subject,desired_date || null,message,total);
    const insert = db.prepare(`INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price_cents,subtotal_cents) VALUES (?,?,?,?,?,?)`);
    selected.forEach(x => insert.run(order.lastInsertRowid,x.product.id,x.product.name,x.quantity,x.product.price_cents,x.product.price_cents*x.quantity));
  });
  tx();
  res.status(201).json({ protocol: p, total: total / 100, message: 'Encomenda registrada no servidor.' });
});

app.post('/api/auth/login', (req,res) => {
  const { email, password } = req.body || {};
  const admin = db.prepare('SELECT * FROM admins WHERE email=?').get(String(email || '').trim().toLowerCase());
  if (!admin || !checkPassword(String(password || ''), admin.password_hash)) return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  const token = crypto.randomBytes(32).toString('hex');
  const days = Number(process.env.SESSION_DAYS || 7);
  db.prepare('INSERT INTO sessions(token,admin_id,expires_at) VALUES (?,?,datetime(\'now\', ?))').run(token,admin.id,`+${days} days`);
  res.setHeader('Set-Cookie', `amabile_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${days*86400}`);
  res.json({ admin: { id: admin.id, name: admin.name, email: admin.email } });
});
app.post('/api/auth/logout', (req,res) => { const token=cookieToken(req); if(token) db.prepare('DELETE FROM sessions WHERE token=?').run(token); res.setHeader('Set-Cookie','amabile_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'); res.json({ ok:true }); });
app.get('/api/admin/me', auth, (req,res) => res.json({ admin: { id:req.admin.admin_id, name:req.admin.name, email:req.admin.email } }));
app.get('/api/admin/dashboard', auth, (req,res) => {
  const status = db.prepare(`SELECT status, COUNT(*) count FROM orders GROUP BY status`).all();
  const totals = db.prepare(`SELECT COUNT(*) orders, COALESCE(SUM(total_cents),0) revenue FROM orders`).get();
  res.json({ orders: totals.orders, revenue: totals.revenue/100, by_status: status });
});
app.get('/api/admin/products', auth, (req,res) => res.json({ products: db.prepare('SELECT * FROM products ORDER BY active DESC, featured, name').all().map(productOut) }));
app.post('/api/admin/products', auth, (req,res) => {
  const p=req.body||{}; if(!p.name||!p.category) return res.status(400).json({error:'Nome e categoria são obrigatórios.'});
  const r=db.prepare(`INSERT INTO products(name,category,price_cents,description,ingredients,allergens,weight,image,badge,featured,stock,active,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)`).run(p.name,p.category,Math.round(Number(p.price||0)*100),p.description||'',p.ingredients||'',p.allergens||'',p.weight||'',p.image||'',p.badge||'',Number(p.featured||0),Math.max(0,Number(p.stock||0)),p.active===false?0:1);
  res.status(201).json({ product: productOut(db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid)) });
});
app.put('/api/admin/products/:id', auth, (req,res) => {
  const p=req.body||{}; if(!p.name||!p.category) return res.status(400).json({error:'Nome e categoria são obrigatórios.'});
  const r=db.prepare(`UPDATE products SET name=?,category=?,price_cents=?,description=?,ingredients=?,allergens=?,weight=?,image=?,badge=?,featured=?,stock=?,active=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(p.name,p.category,Math.round(Number(p.price||0)*100),p.description||'',p.ingredients||'',p.allergens||'',p.weight||'',p.image||'',p.badge||'',Number(p.featured||0),Math.max(0,Number(p.stock||0)),p.active===false?0:1,req.params.id);
  if(!r.changes) return res.status(404).json({error:'Produto não encontrado.'});
  res.json({ product: productOut(db.prepare('SELECT * FROM products WHERE id=?').get(req.params.id)) });
});
app.delete('/api/admin/products/:id', auth, (req,res) => { const r=db.prepare('UPDATE products SET active=0,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(req.params.id); if(!r.changes) return res.status(404).json({error:'Produto não encontrado.'}); res.json({ok:true}); });
app.get('/api/admin/orders', auth, (req,res) => res.json({ orders: db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all().map(orderOut) }));
app.patch('/api/admin/orders/:id', auth, (req,res) => { const allowed=['recebido','em_analise','confirmado','em_producao','pronto','concluido','cancelado']; if(!allowed.includes(req.body.status)) return res.status(400).json({error:'Status inválido.'}); const r=db.prepare(`UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(req.body.status,req.params.id); if(!r.changes) return res.status(404).json({error:'Encomenda não encontrada.'}); res.json({order:orderOut(db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id))}); });

app.get('/admin', (req,res) => res.sendFile(path.join(ROOT,'admin.html')));
app.listen(PORT, () => console.log(`Amabile Chocolates em http://localhost:${PORT}`));
