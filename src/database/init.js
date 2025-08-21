const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const config = require('../config/config');

// إنشاء مجلد قاعدة البيانات إذا لم يكن موجوداً
const dbDir = path.dirname(config.database.path);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(config.database.path);

// إنشاء الجداول
const createTables = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // جدول المستخدمين
      db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        telegram_id INTEGER UNIQUE NOT NULL,
        username TEXT,
        first_name TEXT,
        last_name TEXT,
        phone_number TEXT,
        language TEXT DEFAULT 'ar',
        is_admin BOOLEAN DEFAULT 0,
        is_active BOOLEAN DEFAULT 1,
        notification_settings TEXT DEFAULT '{"orderUpdates": true, "promotions": true, "newProducts": false, "generalNews": false}',
        total_orders INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // جدول الفئات
      db.run(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        description_ar TEXT,
        description_en TEXT,
        icon TEXT,
        is_active BOOLEAN DEFAULT 1,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // جدول المنتجات
      db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER,
        name_ar TEXT NOT NULL,
        name_en TEXT,
        description_ar TEXT,
        description_en TEXT,
        price DECIMAL(10,2) NOT NULL,
        unit_ar TEXT DEFAULT 'حبة',
        unit_en TEXT DEFAULT 'piece',
        stock_quantity INTEGER DEFAULT 0,
        min_stock_level INTEGER DEFAULT 5,
        image_url TEXT,
        is_active BOOLEAN DEFAULT 1,
        is_featured BOOLEAN DEFAULT 0,
        discount_percentage DECIMAL(5,2) DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories (id)
      )`);

      // جدول عربة التسوق
      db.run(`CREATE TABLE IF NOT EXISTS carts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (telegram_id)
      )`);

      // جدول عناصر عربة التسوق
      db.run(`CREATE TABLE IF NOT EXISTS cart_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cart_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        price DECIMAL(10, 2) NOT NULL,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products (id)
      )`);

      // جدول الطلبات
      db.run(`CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        items TEXT NOT NULL,
        total_amount DECIMAL(10,2) NOT NULL,
        delivery_fee DECIMAL(10,2) DEFAULT 0,
        final_amount DECIMAL(10,2) NOT NULL,
        delivery_method TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        delivery_address TEXT,
        delivery_location TEXT,
        status TEXT DEFAULT 'pending',
        phone_number TEXT NOT NULL,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_by INTEGER,
        FOREIGN KEY (user_id) REFERENCES users (telegram_id)
      )`);

      // جدول عناصر الطلبات
      db.run(`CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price DECIMAL(10,2) NOT NULL,
        total_price DECIMAL(10,2) NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
      )`);

      // جدول كوبونات الخصم
      db.run(`CREATE TABLE IF NOT EXISTS coupons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        description_ar TEXT,
        description_en TEXT,
        discount_type TEXT NOT NULL,
        discount_value DECIMAL(10,2) NOT NULL,
        min_order_amount DECIMAL(10,2) DEFAULT 0,
        max_uses INTEGER DEFAULT NULL,
        used_count INTEGER DEFAULT 0,
        expires_at DATETIME,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // جدول استخدام الكوبونات
      db.run(`CREATE TABLE IF NOT EXISTS coupon_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        coupon_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        order_id INTEGER NOT NULL,
        used_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (coupon_id) REFERENCES coupons (id),
        FOREIGN KEY (user_id) REFERENCES users (telegram_id),
        FOREIGN KEY (order_id) REFERENCES orders (id)
      )`);

      // جدول التقييمات
      db.run(`CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        order_id INTEGER,
        product_id INTEGER,
        rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
        comment TEXT,
        type TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (telegram_id),
        FOREIGN KEY (order_id) REFERENCES orders (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
      )`);

      // جدول الدعم الفني
      db.run(`CREATE TABLE IF NOT EXISTS support_tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT DEFAULT 'open',
        priority TEXT DEFAULT 'medium',
        admin_response TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        closed_at DATETIME,
        FOREIGN KEY (user_id) REFERENCES users (telegram_id)
      )`);

      // جدول سجل العمليات الإدارية
      db.run(`CREATE TABLE IF NOT EXISTS admin_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL,
        action_type TEXT NOT NULL,
        action_description TEXT NOT NULL,
        affected_table TEXT,
        affected_record_id INTEGER,
        old_values TEXT,
        new_values TEXT,
        ip_address TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES users (telegram_id)
      )`);

      // جدول الإحصائيات اليومية
      db.run(`CREATE TABLE IF NOT EXISTS daily_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date DATE UNIQUE NOT NULL,
        total_orders INTEGER DEFAULT 0,
        completed_orders INTEGER DEFAULT 0,
        cancelled_orders INTEGER DEFAULT 0,
        total_revenue DECIMAL(10,2) DEFAULT 0,
        total_users INTEGER DEFAULT 0,
        new_users INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // جدول الإشعارات
      db.run(`CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        target_users TEXT,
        scheduled_for DATETIME,
        sent_at DATETIME,
        status TEXT DEFAULT 'pending',
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users (telegram_id)
      )`);

      // جدول تحليل المنتجات
      db.run(`CREATE TABLE IF NOT EXISTS product_analytics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        date DATE NOT NULL,
        views_count INTEGER DEFAULT 0,
        cart_additions INTEGER DEFAULT 0,
        purchases_count INTEGER DEFAULT 0,
        revenue DECIMAL(10,2) DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES products (id),
        UNIQUE(product_id, date)
      )`);

      resolve();
    });
  });
};

// إدراج البيانات الأولية
const insertInitialData = () => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // إدراج فئات أساسية
      const categories = [
        { name_ar: 'خضروات وفواكه', name_en: 'Fruits & Vegetables', icon: '🥕', sort_order: 1 },
        { name_ar: 'منتجات الألبان', name_en: 'Dairy Products', icon: '🥛', sort_order: 2 },
        { name_ar: 'اللحوم والدواجن', name_en: 'Meat & Poultry', icon: '🥩', sort_order: 3 },
        { name_ar: 'المخبوزات', name_en: 'Bakery', icon: '🍞', sort_order: 4 },
        { name_ar: 'المشروبات', name_en: 'Beverages', icon: '🥤', sort_order: 5 },
        { name_ar: 'المعلبات والمواد الغذائية', name_en: 'Canned & Grocery', icon: '🥫', sort_order: 6 },
        { name_ar: 'مواد التنظيف', name_en: 'Cleaning Products', icon: '🧽', sort_order: 7 },
        { name_ar: 'العناية الشخصية', name_en: 'Personal Care', icon: '🧴', sort_order: 8 }
      ];

      const insertCategory = db.prepare(`INSERT OR IGNORE INTO categories 
        (name_ar, name_en, icon, sort_order) VALUES (?, ?, ?, ?)`);
      
      categories.forEach(category => {
        insertCategory.run(category.name_ar, category.name_en, category.icon, category.sort_order);
      });
      
      insertCategory.finalize();

      // إدراج منتجات عينة
      const sampleProducts = [
        { category_id: 1, name_ar: 'طماطم', name_en: 'Tomatoes', price: 150, unit_ar: 'كيلو', unit_en: 'kg' },
        { category_id: 1, name_ar: 'خيار', name_en: 'Cucumber', price: 100, unit_ar: 'كيلو', unit_en: 'kg' },
        { category_id: 1, name_ar: 'تفاح أحمر', name_en: 'Red Apples', price: 200, unit_ar: 'كيلو', unit_en: 'kg' },
        { category_id: 2, name_ar: 'حليب طازج', name_en: 'Fresh Milk', price: 80, unit_ar: 'لتر', unit_en: 'liter' },
        { category_id: 2, name_ar: 'جبنة بيضاء', name_en: 'White Cheese', price: 300, unit_ar: 'كيلو', unit_en: 'kg' },
        { category_id: 3, name_ar: 'لحم غنم', name_en: 'Lamb Meat', price: 1500, unit_ar: 'كيلو', unit_en: 'kg' },
        { category_id: 4, name_ar: 'خبز عربي', name_en: 'Arabic Bread', price: 25, unit_ar: 'رغيف', unit_en: 'loaf' },
        { category_id: 5, name_ar: 'مياه معدنية', name_en: 'Mineral Water', price: 30, unit_ar: 'زجاجة', unit_en: 'bottle' }
      ];

      const insertProduct = db.prepare(`INSERT OR IGNORE INTO products 
        (category_id, name_ar, name_en, price, unit_ar, unit_en, stock_quantity) 
        VALUES (?, ?, ?, ?, ?, ?, 100)`);
      
      sampleProducts.forEach(product => {
        insertProduct.run(
          product.category_id, product.name_ar, product.name_en, 
          product.price, product.unit_ar, product.unit_en
        );
      });
      
      insertProduct.finalize();

      resolve();
    });
  });
};

// تشغيل الإعداد
const initDatabase = async () => {
  try {
    console.log('🗄️ إنشاء قاعدة البيانات...');
    await createTables();
    console.log('✅ تم إنشاء الجداول بنجاح');
    
    console.log('📝 إدراج البيانات الأولية...');
    await insertInitialData();
    console.log('✅ تم إدراج البيانات الأولية بنجاح');
    
    console.log('🎉 تم إعداد قاعدة البيانات بنجاح!');
    db.close();
  } catch (error) {
    console.error('❌ خطأ في إعداد قاعدة البيانات:', error);
    db.close();
    process.exit(1);
  }
};

// تشغيل الإعداد إذا تم استدعاء الملف مباشرة
if (require.main === module) {
  initDatabase();
}

module.exports = { initDatabase };
