const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'data.db');

function createDbWrapper(db) {
  const saveDb = () => {
    try {
      const data = db.export();
      const buf = Buffer.from(data);
      fs.writeFileSync(dbPath, buf);
    } catch (e) {}
  };

  return {
    prepare(sql) {
      return {
        get(...params) {
          const stmt = db.prepare(sql);
          if (params.length > 0) stmt.bind(params);
          const result = stmt.step() ? stmt.getAsObject() : undefined;
          stmt.free();
          return result;
        },
        run(...params) {
          if (params.length > 0) {
            db.run(sql, params);
          } else {
            db.run(sql);
          }
          saveDb();
          return {};
        },
        all(...params) {
          const stmt = db.prepare(sql);
          if (params.length > 0) stmt.bind(params);
          const results = [];
          while (stmt.step()) results.push(stmt.getAsObject());
          stmt.free();
          return results;
        }
      };
    },
    exec(sql) {
      db.run(sql);
      saveDb();
    }
  };
}

async function initDatabase() {
  const SQL = await initSqlJs();
  let db;

  if (fs.existsSync(dbPath)) {
    const buf = fs.readFileSync(dbPath);
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS admin (
      id INTEGER PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_ar TEXT NOT NULL,
      title_en TEXT,
      description_ar TEXT,
      description_en TEXT,
      tools TEXT,
      image_url TEXT,
      link TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title_ar TEXT NOT NULL,
      title_en TEXT,
      content_ar TEXT,
      content_en TEXT,
      excerpt_ar TEXT,
      excerpt_en TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const wrap = createDbWrapper(db);

  const defaultHash = bcrypt.hashSync('admin123', 10);
  const existingAdmin = wrap.prepare('SELECT id FROM admin LIMIT 1').get();
  if (!existingAdmin) {
    wrap.prepare('INSERT INTO admin (username, password_hash) VALUES (?, ?)').run('admin', defaultHash);
  }

  const projectCount = wrap.prepare('SELECT COUNT(*) as c FROM projects').get();
  if (projectCount.c === 0) {
    const insertProject = wrap.prepare(`
      INSERT INTO projects (title_ar, title_en, description_ar, description_en, tools, link)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertProject.run('تحليل مبيعات مع Power BI', 'Sales Analysis with Power BI',
      'لوحة تحكم تفاعلية لتحليل المبيعات والاتجاهات باستخدام Power BI مع توصيات قرارية.',
      'Interactive sales dashboard with trends and decision recommendations.', 'Power BI, Excel', '');
    insertProject.run('قاعدة بيانات العملاء - MySQL', 'Customer Database - MySQL',
      'تصميم وإدارة قاعدة بيانات للعملاء مع استعلامات وتقارير.',
      'Design and manage customer database with queries and reports.', 'MySQL, Excel', '');
    insertProject.run('تصور بيانات Tableau', 'Tableau Data Visualization',
      'تصورات وخرائط ورسوم بيانية لبيانات الأعمال باستخدام Tableau.',
      'Business data visualizations, maps and charts using Tableau.', 'Tableau, Excel', '');
  }

  const articleCount = wrap.prepare('SELECT COUNT(*) as c FROM articles').get();
  if (articleCount.c === 0) {
    wrap.prepare(`
      INSERT INTO articles (title_ar, title_en, excerpt_ar, content_ar)
      VALUES (?, ?, ?, ?)
    `).run(
      'كيف تبدأ في تحليل البيانات باستخدام Excel',
      'How to Start Data Analysis with Excel',
      'نظرة سريعة على الخطوات الأولى لتحليل البيانات باستخدام Excel.',
      'Excel من أقوى الأدوات المتاحة لتحليل البيانات. في هذا المقال نستعرض كيفية تنظيم البيانات، استخدام الجداول المحورية، وإنشاء رسوم بيانية ذات معنى. الخطوة الأولى هي تنظيم بياناتك في جداول واضحة ثم استخدام الدوال والتقنيات المناسبة لاستخراج الرؤى.'
    );
  }

  return wrap;
}

module.exports = initDatabase;
