const db = require('../database/database');

class Product {
  // الحصول على جميع الفئات النشطة
  static async getCategories() {
    try {
      return await db.all(
        'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC'
      );
    } catch (error) {
      console.error('خطأ في الحصول على الفئات:', error);
      throw error;
    }
  }

  // الحصول على فئة بواسطة الاسم
  static async getCategoryByName(name, lang = 'ar') {
    try {
      const field = lang === 'en' ? 'name_en' : 'name_ar';
      return await db.get(
        `SELECT * FROM categories WHERE ${field} = ? AND is_active = 1`,
        [name]
      );
    } catch (error) {
      console.error('خطأ في البحث عن الفئة:', error);
      throw error;
    }
  }

  // الحصول على فئة بواسطة المعرّف
  static async getCategoryById(categoryId) {
    try {
      return await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);
    } catch (error) {
      console.error('خط�� في الحصول على الفئة:', error);
      throw error;
    }
  }

  // الحصول على منتجات فئة معينة (مع إجمالي للترقيم)
  static async getProductsByCategory(categoryId, limit = 20, offset = 0) {
    try {
      const products = await db.all(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE p.category_id = ? AND p.is_active = 1 
         ORDER BY p.is_featured DESC, p.name_ar ASC
         LIMIT ? OFFSET ?`,
        [categoryId, limit, offset]
      );

      const countRow = await db.get(
        `SELECT COUNT(*) as count FROM products WHERE category_id = ? AND is_active = 1`,
        [categoryId]
      );

      return { products, total: countRow.count };
    } catch (error) {
      console.error('خطأ في الحصول على منتجات الفئة:', error);
      throw error;
    }
  }

  // البحث عن منتج بواسطة ID (قديمة)
  static async findById(productId) {
    try {
      return await db.get(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE p.id = ?`,
        [productId]
      );
    } catch (error) {
      console.error('خطأ في البحث عن المنتج:', error);
      throw error;
    }
  }

  // البحث عن منتج بواسطة ID (واجهة صريحة)
  static async getProductById(productId) {
    return await this.findById(productId);
  }

  // واجهة مثيل للوصول للمنتج بحسب ID لتوافق المعالجات الحالية
  async getProductById(productId) {
    return await Product.getProductById(productId);
  }

  // البحث في المنتجات مع دعم الترقيم
  static async searchProducts(query, limit = 10, offset = 0) {
    try {
      const searchTerm = `%${query}%`;

      const products = await db.all(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE (p.name_ar LIKE ? OR p.name_en LIKE ? OR p.description_ar LIKE ? OR p.description_en LIKE ?) 
         AND p.is_active = 1 
         ORDER BY p.is_featured DESC, p.name_ar ASC
         LIMIT ? OFFSET ?`,
        [searchTerm, searchTerm, searchTerm, searchTerm, limit, offset]
      );

      const countRow = await db.get(
        `SELECT COUNT(*) as count FROM products 
         WHERE (name_ar LIKE ? OR name_en LIKE ? OR description_ar LIKE ? OR description_en LIKE ?) 
         AND is_active = 1`,
        [searchTerm, searchTerm, searchTerm, searchTerm]
      );

      return { products, total: countRow.count };
    } catch (error) {
      console.error('خطأ في البحث عن المنتجات:', error);
      throw error;
    }
  }

  // الحصول على المنتجات المميزة
  static async getFeaturedProducts(limit = 10) {
    try {
      return await db.all(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE p.is_featured = 1 AND p.is_active = 1 
         ORDER BY p.created_at DESC
         LIMIT ?`,
        [limit]
      );
    } catch (error) {
      console.error('خطأ في الحصول على المنتجات المميزة:', error);
      throw error;
    }
  }

  // منتجات شائعة (واجهة مكمّلة - حالياً تعتمد على المميزة)
  static async getPopularProducts(limit = 10) {
    try {
      return await db.all(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE p.is_active = 1
         ORDER BY p.is_featured DESC, p.discount_percentage DESC, p.stock_quantity DESC, p.created_at DESC
         LIMIT ?`,
        [limit]
      );
    } catch (error) {
      console.error('خطأ في الحصول على المنتجات الشائعة:', error);
      throw error;
    }
  }

  // الحصول على المنتجات التي عليها خصم
  static async getDiscountedProducts(limit = 10) {
    try {
      return await db.all(
        `SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en
         FROM products p 
         JOIN categories c ON p.category_id = c.id
         WHERE p.discount_percentage > 0 AND p.is_active = 1 
         ORDER BY p.discount_percentage DESC
         LIMIT ?`,
        [limit]
      );
    } catch (error) {
      console.error('خطأ في الحصول على المنتجات المخفضة:', error);
      throw error;
    }
  }

  // إنشاء منتج جديد (للمدير)
  static async create(productData) {
    try {
      const {
        category_id,
        name_ar,
        name_en,
        description_ar,
        description_en,
        price,
        cost_price = price, // سعر التكلفة الافتراضي يسعر البيع
        unit_ar = 'حبة',
        unit_en = 'piece',
        stock_quantity = 0,
        min_stock_level = 5,
        image_url,
        is_featured = 0,
        discount_percentage = 0
      } = productData;

      const result = await db.run(
        `INSERT INTO products
         (category_id, name_ar, name_en, description_ar, description_en,
          price, cost_price, unit_ar, unit_en, stock_quantity, min_stock_level,
          image_url, is_featured, discount_percentage, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [category_id, name_ar, name_en, description_ar, description_en,
         price, cost_price, unit_ar, unit_en, stock_quantity, min_stock_level,
         image_url, is_featured, discount_percentage]
      );

      return await this.findById(result.id || result.lastID);
    } catch (error) {
      console.error('خطأ في إنشاء المنتج:', error);
      throw error;
    }
  }

  // تحديث منتج (للمدير)
  static async update(productId, productData) {
    try {
      const fields = [];
      const values = [];

      Object.keys(productData).forEach(key => {
        if (productData[key] !== undefined) {
          fields.push(`${key} = ?`);
          values.push(productData[key]);
        }
      });

      if (fields.length === 0) {
        throw new Error('لا توجد حقول للتحديث');
      }

      // إضافة updated_at تلقائياً في كل تحديث
      if (!fields.includes('updated_at = ?')) {
        fields.push('updated_at = CURRENT_TIMESTAMP');
      }
      
      values.push(productId);

      await db.run(
        `UPDATE products SET ${fields.join(', ')} WHERE id = ?`,
        values
      );

      return await this.findById(productId);
    } catch (error) {
      console.error('خطأ في تحديث المنتج:', error);
      throw error;
    }
  }

  // حذف منتج (للمدير)
  static async delete(productId) {
    try {
      return await db.run(
        'UPDATE products SET is_active = 0 WHERE id = ?',
        [productId]
      );
    } catch (error) {
      console.error('خطأ في حذف المنتج:', error);
      throw error;
    }
  }

  // تحديث المخزون
  static async updateStock(productId, quantity) {
    try {
      await db.run(
        `UPDATE products SET 
         stock_quantity = stock_quantity + ?, 
         updated_at = CURRENT_TIMESTAMP 
         WHERE id = ?`,
        [quantity, productId]
      );

      return await this.findById(productId);
    } catch (error) {
      console.error('خطأ في تحديث المخزون:', error);
      throw error;
    }
  }

  // التحقق من توفر الكمية
  static async checkAvailability(productId, requestedQuantity) {
    try {
      const product = await this.findById(productId);
      
      if (!product) {
        return { available: false, reason: 'product_not_found' };
      }
      
      if (!product.is_active) {
        return { available: false, reason: 'product_inactive' };
      }
      
      if (product.stock_quantity < requestedQuantity) {
        return { 
          available: false, 
          reason: 'insufficient_stock',
          availableQuantity: product.stock_quantity
        };
      }
      
      return { available: true, product };
    } catch (error) {
      console.error('خطأ في التحقق من التوفر:', error);
      throw error;
    }
  }

  // الحصول على المنتجات منخفضة المخزون
  static async getLowStockProducts() {
    try {
      return await db.all(
        `SELECT p.*, c.name_ar as category_name_ar
         FROM products p
         JOIN categories c ON p.category_id = c.id
         WHERE p.stock_quantity <= p.min_stock_level
         AND p.is_active = 1
         ORDER BY p.stock_quantity ASC`
      );
    } catch (error) {
      console.error('خطأ في الحصول على المنتجات منخفضة المخزون:', error);
      throw error;
    }
  }
  
  // دالة جديدة للحصول على تاريخ المنتج
  static async getProductHistory(productId) {
    try {
      return await db.all(
        `SELECT * FROM inventory_history
         WHERE product_id = ?
         ORDER BY created_at DESC`,
        [productId]
      );
    } catch (error) {
      console.error('خطأ في الحصول على تاريخ المنتج:', error);
      throw error;
    }
  }

  // حساب السعر بعد الخصم
  static calculateDiscountedPrice(price, discountPercentage) {
    return price - (price * discountPercentage / 100);
  }

  // تنسيق معلومات المنتج للعرض
  static formatProductInfo(product, lang = 'ar', quantity = 1) {
    const name = lang === 'en' ? (product.name_en || product.name_ar) : product.name_ar;
    const description = lang === 'en' ? (product.description_en || product.description_ar) : product.description_ar;
    const unit = lang === 'en' ? (product.unit_en || product.unit_ar) : product.unit_ar;
    const categoryName = lang === 'en' ? (product.category_name_en || product.category_name_ar) : product.category_name_ar;
    
    let priceText = `${product.price} ل.س/${unit}`;
    if (product.discount_percentage > 0) {
      const discountedPrice = this.calculateDiscountedPrice(product.price, product.discount_percentage);
      priceText = `~~${product.price}~~ ${discountedPrice} ��.س/${unit} (خصم ${product.discount_percentage}%)`;
    }
    
    const totalPrice = product.discount_percentage > 0 ?
      this.calculateDiscountedPrice(product.price, product.discount_percentage) * quantity :
      product.price * quantity;

    const stockStatus = product.stock_quantity > 0 ?
      (lang === 'en' ? 'In Stock' : 'متوفر') :
      (lang === 'en' ? 'Out of Stock' : 'غير متوفر');

    return {
      name,
      description,
      unit,
      categoryName,
      price: product.price,
      discountedPrice: product.discount_percentage > 0 ?
        this.calculateDiscountedPrice(product.price, product.discount_percentage) :
        product.price,
      priceText,
      totalPrice,
      stockStatus,
      stockQuantity: product.stock_quantity,
      isAvailable: product.stock_quantity > 0
    };
  }
}

module.exports = Product;
