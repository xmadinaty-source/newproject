const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const initDatabase = require('./database');

let db;
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ============ AUTH ============
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'اسم المستخدم وكلمة المرور مطلوبان' });
  }
  const admin = db.prepare('SELECT * FROM admin LIMIT 1').get();
  if (!admin || admin.username !== username) {
    return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
  }
  if (!bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
  }
  res.json({ success: true, message: 'تم الدخول بنجاح' });
});

app.post('/api/change-credentials', (req, res) => {
  const { currentUsername, currentPassword, newUsername, newPassword } = req.body || {};
  if (!currentUsername || !currentPassword) {
    return res.status(400).json({ success: false, message: 'التحقق من البيانات الحالية مطلوب' });
  }
  const admin = db.prepare('SELECT * FROM admin LIMIT 1').get();
  if (!admin || admin.username !== currentUsername || !bcrypt.compareSync(currentPassword, admin.password_hash)) {
    return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور الحالية غير صحيحة' });
  }
  const updates = [];
  const params = [];
  if (newUsername && newUsername.trim()) {
    updates.push('username = ?');
    params.push(newUsername.trim());
  }
  if (newPassword && newPassword.length >= 4) {
    updates.push('password_hash = ?');
    params.push(bcrypt.hashSync(newPassword, 10));
  }
  if (updates.length === 0) {
    return res.status(400).json({ success: false, message: 'يجب إدخال اسم مستخدم أو كلمة مرور جديدة' });
  }
  params.push(admin.id);
  db.prepare(`UPDATE admin SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(...params);
  res.json({ success: true, message: 'تم تحديث البيانات بنجاح' });
});

// ============ PROJECTS (public) ============
app.get('/api/projects', (req, res) => {
  const rows = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  res.json(rows);
});

// ============ PROJECTS (admin) ============
app.post('/api/admin/projects', (req, res) => {
  const { title_ar, title_en, description_ar, description_en, tools, image_url, link } = req.body || {};
  if (!title_ar || !title_ar.trim()) {
    return res.status(400).json({ success: false, message: 'عنوان المشروع مطلوب' });
  }
  db.prepare(`
    INSERT INTO projects (title_ar, title_en, description_ar, description_en, tools, image_url, link)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    title_ar.trim(),
    title_en || '',
    description_ar || '',
    description_en || '',
    tools || '',
    image_url || '',
    link || ''
  );
  res.json({ success: true, message: 'تم إضافة المشروع بنجاح' });
});

app.put('/api/admin/projects/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { title_ar, title_en, description_ar, description_en, tools, image_url, link } = req.body || {};
  if (!title_ar || !title_ar.trim()) {
    return res.status(400).json({ success: false, message: 'عنوان المشروع مطلوب' });
  }
  db.prepare(`
    UPDATE projects SET title_ar=?, title_en=?, description_ar=?, description_en=?, tools=?, image_url=?, link=?
    WHERE id=?
  `).run(title_ar.trim(), title_en || '', description_ar || '', description_en || '', tools || '', image_url || '', link || '', id);
  res.json({ success: true, message: 'تم تحديث المشروع' });
});

app.delete('/api/admin/projects/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  res.json({ success: true, message: 'تم حذف المشروع' });
});

// ============ ARTICLES (public) ============
app.get('/api/articles', (req, res) => {
  const rows = db.prepare('SELECT * FROM articles ORDER BY created_at DESC').all();
  res.json(rows);
});

app.get('/api/articles/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const row = db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'المقال غير موجود' });
  res.json(row);
});

// ============ ARTICLES (admin) ============
app.post('/api/admin/articles', (req, res) => {
  const { title_ar, title_en, content_ar, content_en, excerpt_ar, excerpt_en } = req.body || {};
  if (!title_ar || !title_ar.trim()) {
    return res.status(400).json({ success: false, message: 'عنوان المقال مطلوب' });
  }
  db.prepare(`
    INSERT INTO articles (title_ar, title_en, content_ar, content_en, excerpt_ar, excerpt_en)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    title_ar.trim(),
    title_en || '',
    content_ar || '',
    content_en || '',
    excerpt_ar || '',
    excerpt_en || ''
  );
  res.json({ success: true, message: 'تم إضافة المقال بنجاح' });
});

app.put('/api/admin/articles/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { title_ar, title_en, content_ar, content_en, excerpt_ar, excerpt_en } = req.body || {};
  if (!title_ar || !title_ar.trim()) {
    return res.status(400).json({ success: false, message: 'عنوان المقال مطلوب' });
  }
  db.prepare(`
    UPDATE articles SET title_ar=?, title_en=?, content_ar=?, content_en=?, excerpt_ar=?, excerpt_en=?
    WHERE id=?
  `).run(title_ar.trim(), title_en || '', content_ar || '', content_en || '', excerpt_ar || '', excerpt_en || '', id);
  res.json({ success: true, message: 'تم تحديث المقال' });
});

app.delete('/api/admin/articles/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare('DELETE FROM articles WHERE id = ?').run(id);
  res.json({ success: true, message: 'تم حذف المقال' });
});

// ============ CONTACT ============
app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: 'الاسم والبريد والرسالة مطلوبة' });
  }
  db.prepare('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)').run(name.trim(), email.trim(), message.trim());
  res.json({ success: true, message: 'تم إرسال رسالتك بنجاح، سنتواصل معك قريباً' });
});

// Serve frontend
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html')));
app.get('/admin/*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html')));

async function start() {
  db = await initDatabase();
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

start();
