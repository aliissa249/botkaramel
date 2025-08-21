const db = require('../database/database');
const User = require('../models/User');

class NotificationService {
    constructor(bot) {
        this.bot = bot;
        this.adminNotifications = {
            newOrder: true,
            lowStock: true,
            salesUpdates: true,
            userActivity: false
        };
    }

    // إرسال إشعار للمديرين
    async notifyAdmins(message, options = {}) {
        try {
            const admins = await this.getAdminUsers();
            
            for (const admin of admins) {
                if (admin.is_active) {
                    try {
                        await this.bot.telegram.sendMessage(
                            admin.telegram_id,
                            `🔔 إشعار إداري\n\n${message}`,
                            { 
                                parse_mode: 'HTML',
                                ...options 
                            }
                        );
                    } catch (error) {
                        console.error(`خطأ في إرسال إشعار للمدير ${admin.telegram_id}:`, error);
                    }
                }
            }
        } catch (error) {
            console.error('خطأ في إرسال إشعارات المديرين:', error);
        }
    }

    // إشعار طلب جديد
    async notifyNewOrder(orderData) {
        if (!this.adminNotifications.newOrder) return;

        const { id, customer_name, total_amount, items_count, delivery_method } = orderData;
        
        const message = `🆕 طلب جديد رقم: <code>${id}</code>

👤 العميل: ${customer_name}
💰 المبلغ الإجمالي: ${total_amount} ل.س
📦 عدد المنتجات: ${items_count}
🚚 طريقة التوصيل: ${delivery_method === 'delivery' ? 'توصيل منزلي' : 'استلام من المحل'}

⏰ وقت الطلب: ${new Date().toLocaleString('ar-SY')}`;

        await this.notifyAdmins(message, {
            reply_markup: {
                inline_keyboard: [
                    [{
                        text: '📋 عرض التفاصيل',
                        callback_data: `admin_order_details_${id}`
                    }],
                    [{
                        text: '✅ قبول الطلب',
                        callback_data: `update_order_${id}_confirmed`
                    }]
                ]
            }
        });
    }

    // إشعار نفاد المخزون
    async notifyLowStock(productData) {
        if (!this.adminNotifications.lowStock) return;

        const name = productData.name_ar || productData.name_en || productData.name || 'منتج';
        const categoryName = productData.category_name_ar || productData.category_name_en || productData.category_name || 'غير محدد';
        const currentStock = (productData.stock_quantity !== undefined ? productData.stock_quantity : productData.current_stock) ?? 0;
        const minStock = productData.min_stock_level ?? 0;
        
        const message = `⚠️ تحذير مخزون منخفض

📦 المنتج: ${name}
🏷️ الفئة: ${categoryName}
📊 المخزون الحالي: ${currentStock}
🔻 الحد الأدنى: ${minStock}

🔔 يحتاج المنتج لإعادة تموين`;

        await this.notifyAdmins(message, {
            reply_markup: {
                inline_keyboard: [
                    [{
                        text: '➕ إضافة مخزون',
                        callback_data: `add_stock_${productData.id}`
                    }],
                    [{
                        text: '📊 تقرير المخزون',
                        callback_data: 'inventory_report'
                    }]
                ]
            }
        });
    }

    // إشعار تحديث حالة الطلب
    async notifyOrderStatusUpdate(orderData, oldStatus, newStatus) {
        const statusTexts = {
            'pending': '🔄 معلق',
            'confirmed': '✅ مؤكد',
            'preparing': '👨‍🍳 قيد التحضير',
            'ready': '🚚 جاهز للتوصيل',
            'delivered': '📦 تم التسليم',
            'cancelled': '❌ ملغي'
        };

        const message = `🔄 تحديث حالة الطلب

🔢 رقم الطلب: <code>${orderData.id}</code>
👤 العميل: ${orderData.customer_name}

📊 الحالة السابقة: ${statusTexts[oldStatus]}
📈 الحالة الجديدة: ${statusTexts[newStatus]}

⏰ وقت التحديث: ${new Date().toLocaleString('ar-SY')}`;

        // إشعار العميل
        if (orderData.telegram_id) {
            try {
                await this.bot.telegram.sendMessage(
                    orderData.telegram_id,
                    message,
                    { parse_mode: 'HTML' }
                );
            } catch (error) {
                console.error('خطأ في إرسال إشعار للعميل:', error);
            }
        }

        // إشعار المديرين
        await this.notifyAdmins(message);
    }

    // إشعارات المبيعات اليومية
    async sendDailySalesReport() {
        if (!this.adminNotifications.salesUpdates) return;

        try {
            const today = new Date().toISOString().split('T')[0];
            
            const stats = await db.get(`
                SELECT 
                    COUNT(*) as orders_count,
                    SUM(total_amount) as total_revenue,
                    AVG(total_amount) as avg_order_value,
                    COUNT(DISTINCT user_id) as unique_customers
                FROM orders 
                WHERE date(created_at) = ? AND status != 'cancelled'
            `, [today]);

            const topProducts = await db.all(`
                SELECT 
                    p.name,
                    SUM(ci.quantity) as total_sold,
                    SUM(ci.quantity * ci.price) as revenue
                FROM cart_items ci
                JOIN products p ON ci.product_id = p.id
                JOIN carts c ON ci.cart_id = c.id
                JOIN orders o ON o.cart_id = c.id
                WHERE date(o.created_at) = ? AND o.status != 'cancelled'
                GROUP BY p.id
                ORDER BY total_sold DESC
                LIMIT 5
            `, [today]);

            let message = `📊 تقرير المبيعات اليوم

📅 التاريخ: ${new Date().toLocaleDateString('ar-SY')}

📦 عدد الطلبات: ${stats.orders_count}
💰 إجمالي الإيرادات: ${stats.total_revenue || 0} ل.س
📈 متوسط قيمة الطلب: ${Math.round(stats.avg_order_value || 0)} ل.س
👥 عدد العملاء: ${stats.unique_customers}

🏆 المنتجات الأكثر مبيعاً:`;

            topProducts.forEach((product, index) => {
                message += `\n${index + 1}. ${product.name} - ${product.total_sold} قطعة`;
            });

            await this.notifyAdmins(message);
        } catch (error) {
            console.error('خطأ في إرسال تقرير المبيعات اليومي:', error);
        }
    }

    // إشعار مستخدم جديد
    async notifyNewUser(userData) {
        if (!this.adminNotifications.userActivity) return;

        const message = `👤 مستخدم جديد انضم

🆔 الاسم: ${userData.first_name} ${userData.last_name || ''}
📱 المعرف: @${userData.username || 'غير متوفر'}
🌐 اللغة: ${userData.language === 'ar' ? 'العربية' : 'English'}

⏰ وقت الانضمام: ${new Date().toLocaleString('ar-SY')}`;

        await this.notifyAdmins(message);
    }

    // إرسال رسالة جماعية
    async sendBroadcastMessage(message, targetGroup = 'all', language = null) {
        try {
            let users;
            
            switch (targetGroup) {
                case 'active':
                    users = await db.all('SELECT telegram_id, language FROM users WHERE is_active = 1');
                    break;
                case 'admins':
                    users = await db.all('SELECT telegram_id, language FROM users WHERE is_admin = 1');
                    break;
                default:
                    users = await db.all('SELECT telegram_id, language FROM users WHERE is_active = 1');
            }

            // فلترة حسب اللغة إذا تم تحديدها
            if (language) {
                users = users.filter(user => user.language === language);
            }

            let successCount = 0;
            let failureCount = 0;

            for (const user of users) {
                try {
                    await this.bot.telegram.sendMessage(
                        user.telegram_id,
                        `📢 رسالة إدارية\n\n${message}`,
                        { parse_mode: 'HTML' }
                    );
                    successCount++;
                    
                    // تأخير بسيط لتجنب حدود التليجرام
                    await new Promise(resolve => setTimeout(resolve, 100));
                } catch (error) {
                    failureCount++;
                    console.error(`خطأ في إرسال رسالة للمستخدم ${user.telegram_id}:`, error);
                }
            }

            const report = `📊 تقرير الرسالة الجماعية

✅ تم الإرسال بنجاح: ${successCount}
❌ فشل الإرسال: ${failureCount}
📱 إجمالي المستهدفين: ${users.length}`;

            await this.notifyAdmins(report);
            return { successCount, failureCount, totalTargeted: users.length };
        } catch (error) {
            console.error('خطأ في الرسالة الجماعية:', error);
            throw error;
        }
    }

    // الحصول على المديرين
    async getAdminUsers() {
        try {
            return await db.all('SELECT * FROM users WHERE is_admin = 1 AND is_active = 1');
        } catch (error) {
            console.error('خطأ في الحصول على المديرين:', error);
            return [];
        }
    }

    // تحديث إعدادات الإشعارات
    updateNotificationSettings(settings) {
        this.adminNotifications = { ...this.adminNotifications, ...settings };
    }

    // جدولة الإشعارات التلقائية
    scheduleAutomaticNotifications() {
        // تقرير مبيعات يومي في الساعة 11 مساءً
        setInterval(async () => {
            const now = new Date();
            if (now.getHours() === 23 && now.getMinutes() === 0) {
                await this.sendDailySalesReport();
            }
        }, 60000); // فحص كل دقيقة

        // فحص المخزون المنخفض كل 6 ساعات
        setInterval(async () => {
            await this.checkLowStockItems();
        }, 6 * 60 * 60 * 1000);
    }

    // فحص المنتجات منخفضة المخزون
    async checkLowStockItems() {
        try {
            const lowStockItems = await db.all(`
                SELECT 
                    p.*,
                    c.name_ar as category_name_ar,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.stock_quantity <= p.min_stock_level AND p.is_active = 1
            `);

            for (const item of lowStockItems) {
                await this.notifyLowStock(item);
            }
        } catch (error) {
            console.error('خطأ في فحص المخزون المنخفض:', error);
        }
    }
}

module.exports = NotificationService;
