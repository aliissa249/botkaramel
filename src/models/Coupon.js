const db = require('../database/database');

class Coupon {
    // إنشاء كوبون جديد
    static async create(couponData) {
        const {
            code,
            description_ar,
            description_en,
            discount_type,
            discount_value,
            min_order_amount = 0,
            max_uses = null,
            expires_at = null
        } = couponData;

        try {
            const result = await db.run(
                `INSERT INTO coupons 
                 (code, description_ar, description_en, discount_type, discount_value, 
                  min_order_amount, max_uses, expires_at, created_at) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                [code, description_ar, description_en, discount_type, discount_value, 
                 min_order_amount, max_uses, expires_at]
            );
            
            return await this.findById(result.id);
        } catch (error) {
            console.error('خطأ في إنشاء الكوبون:', error);
            throw error;
        }
    }

    // البحث عن كوبون بواسطة الرمز
    static async findByCode(code) {
        try {
            return await db.get(
                'SELECT * FROM coupons WHERE code = ? AND is_active = 1',
                [code]
            );
        } catch (error) {
            console.error('خطأ في البحث عن الكوبون:', error);
            throw error;
        }
    }

    // الحصول على كوبون بواسطة ID
    static async findById(id) {
        try {
            return await db.get('SELECT * FROM coupons WHERE id = ?', [id]);
        } catch (error) {
            console.error('خطأ في الحصول على الكوبون:', error);
            throw error;
        }
    }

    // تحديث كوبون
    static async update(id, couponData) {
        try {
            const fields = [];
            const values = [];

            Object.keys(couponData).forEach(key => {
                if (couponData[key] !== undefined) {
                    fields.push(`${key} = ?`);
                    values.push(couponData[key]);
                }
            });

            if (fields.length === 0) {
                throw new Error('لا توجد حقول للتحديث');
            }

            values.push(id);

            await db.run(
                `UPDATE coupons SET ${fields.join(', ')} WHERE id = ?`,
                values
            );

            return await this.findById(id);
        } catch (error) {
            console.error('خطأ في تحديث الكوبون:', error);
            throw error;
        }
    }

    // حذف كوبون
    static async delete(id) {
        try {
            return await db.run(
                'UPDATE coupons SET is_active = 0 WHERE id = ?',
                [id]
            );
        } catch (error) {
            console.error('خطأ في حذف الكوبون:', error);
            throw error;
        }
    }

    // الحصول على جميع الكوبونات
    static async getAll(limit = 50, offset = 0) {
        try {
            return await db.all(
                `SELECT * FROM coupons 
                 WHERE is_active = 1 
                 ORDER BY created_at DESC 
                 LIMIT ? OFFSET ?`,
                [limit, offset]
            );
        } catch (error) {
            console.error('خطأ في الحصول على الكوبونات:', error);
            throw error;
        }
    }

    // التحقق من صلاحية الكوبون
    static async isValid(code, orderAmount = 0) {
        try {
            const coupon = await this.findByCode(code);
            
            if (!coupon) {
                return { valid: false, reason: 'not_found' };
            }
            
            // التحقق من تاريخ انتهاء الصلاحية
            if (coupon.expires_at) {
                const expiryDate = new Date(coupon.expires_at);
                if (new Date() > expiryDate) {
                    return { valid: false, reason: 'expired' };
                }
            }
            
            // التحقق من الحد الأدنى للطلب
            if (orderAmount < coupon.min_order_amount) {
                return { valid: false, reason: 'min_order_amount' };
            }
            
            // التحقق من الحد الأقصى للاستخدام
            if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
                return { valid: false, reason: 'max_uses_reached' };
            }
            
            return { valid: true, coupon };
        } catch (error) {
            console.error('خطأ في التحقق من صلاحية الكوبون:', error);
            throw error;
        }
    }

    // تطبيق الكوبون على الطلب
    static async applyCoupon(code, orderAmount, userId, orderId) {
        try {
            const validation = await this.isValid(code, orderAmount);
            
            if (!validation.valid) {
                return validation;
            }
            
            const { coupon } = validation;
            
            // حساب المبلغ المخفض
            let discountAmount = 0;
            if (coupon.discount_type === 'percentage') {
                discountAmount = (orderAmount * coupon.discount_value) / 100;
            } else if (coupon.discount_type === 'fixed') {
                discountAmount = Math.min(coupon.discount_value, orderAmount);
            }
            
            // تسجيل استخدام الكوبون
            await db.run(
                `INSERT INTO coupon_usage 
                 (coupon_id, user_id, order_id, used_at) 
                 VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
                [coupon.id, userId, orderId]
            );
            
            // تحديث عدد الاستخدامات
            await db.run(
                'UPDATE coupons SET used_count = used_count + 1 WHERE id = ?',
                [coupon.id]
            );
            
            return {
                valid: true,
                coupon,
                discountAmount,
                finalAmount: orderAmount - discountAmount
            };
        } catch (error) {
            console.error('خطأ في تطبيق الكوبون:', error);
            throw error;
        }
    }

    // الحصول على الكوبونات منتهية الصلاحية
    static async getExpiredCoupons(limit = 50, offset = 0) {
        try {
            return await db.all(
                `SELECT * FROM coupons
                 WHERE is_active = 1 AND expires_at < datetime('now')
                 ORDER BY created_at DESC
                 LIMIT ? OFFSET ?`,
                [limit, offset]
            );
        } catch (error) {
            console.error('خطأ في الحصول على الكوبونات منتهية الصلاحية:', error);
            throw error;
        }
    }

    // الحصول على الكوبونات قيد الاستخدام
    static async getActiveCoupons(limit = 50, offset = 0) {
        try {
            return await db.all(
                `SELECT c.*, COUNT(cu.id) as usage_count FROM coupons c
                 LEFT JOIN coupon_usage cu ON c.id = cu.coupon_id
                 WHERE c.is_active = 1
                 GROUP BY c.id
                 HAVING usage_count > 0
                 ORDER BY usage_count DESC
                 LIMIT ? OFFSET ?`,
                [limit, offset]
            );
        } catch (error) {
            console.error('خطأ في الحصول على الكوبونات قيد الاستخدام:', error);
            throw error;
        }
    }

    // تنسيق معلومات الكوبون للعرض
    static formatCouponInfo(coupon, language = 'ar') {
        const description = language === 'en' ?
            (coupon.description_en || coupon.description_ar) :
            coupon.description_ar;
        
        let discountText = '';
        if (coupon.discount_type === 'percentage') {
            discountText = language === 'en' ?
                `${coupon.discount_value}% discount` :
                `خصم ${coupon.discount_value}%`;
        } else if (coupon.discount_type === 'fixed') {
            discountText = language === 'en' ?
                `${coupon.discount_value} ل.س discount` :
                `خصم ${coupon.discount_value} ل.س`;
        }
        
        const statusText = coupon.is_active ?
            (language === 'en' ? 'Active' : 'نشط') :
            (language === 'en' ? 'Inactive' : 'غير نشط');
        
        const expiryText = coupon.expires_at ?
            new Date(coupon.expires_at).toLocaleDateString(language === 'en' ? 'en-US' : 'ar-SY') :
            (language === 'en' ? 'No expiry' : 'لا يوجد تاريخ انتهاء');
        
        const usesText = coupon.max_uses ?
            `${coupon.used_count}/${coupon.max_uses}` :
            (language === 'en' ? 'Unlimited' : 'غير محدود');
        
        return {
            id: coupon.id,
            code: coupon.code,
            description,
            discountType: coupon.discount_type,
            discountValue: coupon.discount_value,
            discountText,
            minOrderAmount: coupon.min_order_amount,
            maxUses: coupon.max_uses,
            usedCount: coupon.used_count,
            expiryDate: coupon.expires_at,
            expiryText,
            usesText,
            status: coupon.is_active,
            statusText,
            createdAt: coupon.created_at
        };
    }
}

module.exports = Coupon;