-- تحديث جدول المستخدمين لإضافة حقل المدير
ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0;

-- تحديث جدول المنتجات لإضافة حقول إضافية
ALTER TABLE products ADD COLUMN cost_price REAL DEFAULT 0;
ALTER TABLE products ADD COLUMN min_stock_level INTEGER DEFAULT 5;
ALTER TABLE products ADD COLUMN is_featured INTEGER DEFAULT 0;
ALTER TABLE products ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE products ADD COLUMN updated_at DATETIME DEFAULT CURRENT_TIMESTAMP;

-- تحديث جدول الطلبات لإضافة معلومات إضافية
ALTER TABLE orders ADD COLUMN customer_phone TEXT;
ALTER TABLE orders ADD COLUMN delivery_location TEXT; -- إحداثيات GPS
ALTER TABLE orders ADD COLUMN estimated_delivery_time DATETIME;
ALTER TABLE orders ADD COLUMN admin_notes TEXT;

-- إنشاء جدول الإشعارات الإدارية
CREATE TABLE IF NOT EXISTS admin_notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL, -- 'new_order', 'low_stock', 'sales_report'
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    related_id TEXT, -- معرف العنصر المرتبط (طلب، منتج، إلخ)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- إنشاء جدول سجل العمليات الإدارية
CREATE TABLE IF NOT EXISTS admin_activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_id INTEGER NOT NULL,
    action TEXT NOT NULL, -- 'update_order', 'add_product', etc.
    details TEXT, -- JSON with action details
    target_type TEXT, -- 'order', 'product', 'user'
    target_id TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES users (id)
);

-- إنشاء جدول المخزون التاريخي
CREATE TABLE IF NOT EXISTS inventory_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    change_type TEXT NOT NULL, -- 'add', 'remove', 'sale', 'adjustment'
    quantity_change INTEGER NOT NULL,
    previous_quantity INTEGER NOT NULL,
    new_quantity INTEGER NOT NULL,
    reason TEXT,
    admin_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products (id),
    FOREIGN KEY (admin_id) REFERENCES users (id)
);

-- إنشاء فهارس للأداء
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products (stock_quantity, min_stock_level);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_type ON admin_notifications (type, is_read);
CREATE INDEX IF NOT EXISTS idx_inventory_history_product ON inventory_history (product_id, created_at);

-- إدراج بعض البيانات الافتراضية للاختبار
INSERT OR IGNORE INTO users (telegram_id, first_name, username, is_admin, language) 
VALUES (123456789, 'مدير النظام', 'admin', 1, 'ar');

-- تحديث المنتجات الموجودة لتضمين الحد الأدنى للمخزون
UPDATE products SET min_stock_level = 5 WHERE min_stock_level IS NULL OR min_stock_level = 0;
