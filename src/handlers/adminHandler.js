const User = require('../models/User');
const Analytics = require('../models/Analytics');
const AdminKeyboard = require('../keyboards/adminKeyboards');
const NotificationService = require('../services/notificationService');
const db = require('../database/database');

class AdminHandler {
    constructor(bot) {
        this.bot = bot;
        this.adminKeyboard = new AdminKeyboard();
        this.notificationService = new NotificationService(bot);
    }

    // تحليلات مفصلة
    async showDetailedAnalytics(ctx) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // إحصائيات اليوم
            const today = await db.get(`
                SELECT 
                    COUNT(*) AS orders,
                    SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) AS delivered,
                    SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled,
                    COALESCE(SUM(CASE WHEN status!='cancelled' THEN final_amount ELSE 0 END), 0) AS revenue
                FROM orders
                WHERE DATE(created_at) = DATE('now')
            `);

            // إحصائيات آخر 7 أيام
            const week = await db.get(`
                SELECT 
                    COUNT(*) AS orders,
                    SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) AS delivered,
                    SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled,
                    COALESCE(SUM(CASE WHEN status!='cancelled' THEN final_amount ELSE 0 END), 0) AS revenue
                FROM orders
                WHERE DATE(created_at) >= DATE('now','-6 day')
            `);

            // توزيع ا��حالات الكلي
            const statuses = await db.all(`
                SELECT status, COUNT(*) AS count
                FROM orders
                GROUP BY status
            `);

            const statusMap = statuses.reduce((acc, r) => { acc[r.status] = r.count; return acc; }, {});

            const msg = language === 'en'
                ? `📈 Detailed Analytics\n\n`
                  + `📅 Today:\n`
                  + `• Orders: ${today?.orders || 0}\n`
                  + `• Delivered: ${today?.delivered || 0}\n`
                  + `• Cancelled: ${today?.cancelled || 0}\n`
                  + `• Revenue: ${(today?.revenue || 0).toLocaleString()} SYP\n\n`
                  + `🗓️ Last 7 days:\n`
                  + `• Orders: ${week?.orders || 0}\n`
                  + `• Delivered: ${week?.delivered || 0}\n`
                  + `• Cancelled: ${week?.cancelled || 0}\n`
                  + `• Revenue: ${(week?.revenue || 0).toLocaleString()} SYP\n\n`
                  + `📊 Status distribution (all time):\n`
                  + `• Pending: ${statusMap['pending'] || 0}\n`
                  + `• Confirmed: ${statusMap['confirmed'] || 0}\n`
                  + `• Preparing: ${statusMap['preparing'] || 0}\n`
                  + `• Ready: ${statusMap['ready'] || 0}\n`
                  + `• Delivered: ${statusMap['delivered'] || 0}\n`
                  + `• Cancelled: ${statusMap['cancelled'] || 0}`
                : `📈 تحليلات مفصلة\n\n`
                  + `📅 اليوم:\n`
                  + `• الطلبات: ${today?.orders || 0}\n`
                  + `• المسلمة: ${today?.delivered || 0}\n`
                  + `• الملغاة: ${today?.cancelled || 0}\n`
                  + `• الإيراد: ${(today?.revenue || 0).toLocaleString('ar-SY')} ل.س\n\n`
                  + `🗓️ آخر 7 أيام:\n`
                  + `• الطلبات: ${week?.orders || 0}\n`
                  + `• المسلمة: ${week?.delivered || 0}\n`
                  + `• الملغاة: ${week?.cancelled || 0}\n`
                  + `• الإيراد: ${(week?.revenue || 0).toLocaleString('ar-SY')} ل.س\n\n`
                  + `📊 توزيع الحالات (كل الوقت):\n`
                  + `• معلق: ${statusMap['pending'] || 0}\n`
                  + `• مؤكد: ${statusMap['confirmed'] || 0}\n`
                  + `• قيد التحضير: ${statusMap['preparing'] || 0}\n`
                  + `• جاهز للتوصيل: ${statusMap['ready'] || 0}\n`
                  + `• تم التسليم: ${statusMap['delivered'] || 0}\n`
                  + `• ملغي: ${statusMap['cancelled'] || 0}`;

            await ctx.reply(msg, {
                reply_markup: {
                    inline_keyboard: [
                        [{ text: language === 'ar' ? '🔄 تحديث' : '🔄 Refresh', callback_data: 'detailed_analytics' }],
                        [{ text: language === 'ar' ? '⬅️ رجوع للوحة المعلومات' : '⬅️ Back to Dashboard', callback_data: 'admin_dashboard' }]
                    ]
                }
            });
        } catch (error) {
            console.error('خطأ في عرض التحليلات المفصلة:', error);
            await ctx.reply('❌ خطأ في تحميل التحليلات المفصلة');
        }
    }

    // التحقق من صلاحيات المدير
    async checkAdminPermission(ctx) {
        const telegramId = ctx.from.id;
        const isAdmin = await User.isAdmin(telegramId);
        
        if (!isAdmin) {
            const user = await User.findByTelegramId(telegramId);
            const language = user?.language || 'ar';
            
            const messages = {
                ar: '⛔ عذراً، هذا الأمر متاح فقط للمديرين',
                en: '⛔ Sorry, this command is only available for admins'
            };
            
            await ctx.reply(messages[language]);
            return false;
        }
        return true;
    }

    // القائمة الرئيسية للإدارة
    async showAdminMainMenu(ctx) {
        if (!(await this.checkAdminPermission(ctx))) return;

        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        
        const messages = {
            ar: `🔧 مرحباً بك في لوحة الإدارة

أهلاً ${user?.first_name || 'مدير'}! اختر ما تريد إدارته:`,
            en: `🔧 Welcome to Admin Panel

Hello ${user?.first_name || 'Admin'}! Choose what you want to manage:`
        };

        const keyboard = this.adminKeyboard.getAdminMainMenuKeyboard(language);
        
        await ctx.reply(messages[language], keyboard);
    }

    // لوحة المعلومات والإحصائيات
    async showDashboard(ctx) {
        if (!(await this.checkAdminPermission(ctx))) return;

        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            
            const stats = await Analytics.getDashboardStats();
            
            const messages = {
                ar: `📊 لوحة المعلومات

📅 إحصائيات اليوم:
• الطلبات: ${stats.today.orders}
• الإيرادات: ${stats.today.revenue.toLocaleString()} ل.س
• العملاء: ${stats.today.customers}

📈 إحصائيات الشهر:
• الطلبات: ${stats.month.orders}
• الإيرادات: ${stats.month.revenue.toLocaleString()} ل.س
• العملاء: ${stats.month.customers}

📊 إحصائيات عامة:
• المستخدمون النشطون: ${stats.general.activeUsers}
• إجمالي المنتجات: ${stats.general.totalProducts}
• منتجات منخفضة المخزون: ${stats.general.lowStockProducts}
• طلبات معلقة: ${stats.general.pendingOrders}

⏰ آخر تحديث: ${new Date().toLocaleString('ar-SY')}`,
                
                en: `📊 Dashboard

📅 Today's Statistics:
• Orders: ${stats.today.orders}
• Revenue: ${stats.today.revenue.toLocaleString()} SYP
• Customers: ${stats.today.customers}

📈 This Month's Statistics:
• Orders: ${stats.month.orders}
• Revenue: ${stats.month.revenue.toLocaleString()} SYP
• Customers: ${stats.month.customers}

📊 General Statistics:
• Active Users: ${stats.general.activeUsers}
• Total Products: ${stats.general.totalProducts}
• Low Stock Products: ${stats.general.lowStockProducts}
• Pending Orders: ${stats.general.pendingOrders}

⏰ Last Updated: ${new Date().toLocaleString('en-US')}`
            };

            await ctx.reply(messages[language], {
                reply_markup: {
                    inline_keyboard: [
                        [{
                            text: language === 'ar' ? '🔄 تحديث' : '🔄 Refresh',
                            callback_data: 'refresh_dashboard'
                        }],
                        [{
                            text: language === 'ar' ? '📈 تحليلات مفصلة' : '📈 Detailed Analytics',
                            callback_data: 'detailed_analytics'
                        }]
                    ]
                }
            });
        } catch (error) {
            console.error('خطأ في عرض لوحة المعلومات:', error);
            await ctx.reply('❌ خطأ في تحميل لوحة المعلومات');
        }
    }

    // إدارة الطلبات
    async showOrdersManagement(ctx) {
        if (!(await this.checkAdminPermission(ctx))) return;

        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        
        const messages = {
            ar: '📋 إدارة الطلبات\n\nاختر نوع الطلبات التي تريد عرضها:',
            en: '📋 Orders Management\n\nChoose the type of orders you want to view:'
        };

        const keyboard = this.adminKeyboard.getOrdersManagementKeyboard(language);
        await ctx.reply(messages[language], keyboard);
    }

    // عرض الطلبات حسب النوع
    async showOrdersByType(ctx, orderType = 'all', page = 1) {
        if (!(await this.checkAdminPermission(ctx))) return;

        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            let whereClause = '1=1';
            switch (orderType) {
                case 'pending': whereClause = "status = 'pending'"; break;
                case 'confirmed': whereClause = "status = 'confirmed'"; break;
                case 'preparing': whereClause = "status = 'preparing'"; break;
                case 'ready': whereClause = "status = 'ready'"; break;
                case 'delivered': whereClause = "status = 'delivered'"; break;
                case 'cancelled': whereClause = "status = 'cancelled'"; break;
            }

            const orders = await db.all(`
                SELECT 
                    o.*,
                    u.first_name,
                    u.last_name,
                    u.username
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                WHERE ${whereClause}
                ORDER BY o.created_at DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            const totalCount = await db.get(`
                SELECT COUNT(*) as count FROM orders WHERE ${whereClause}
            `);

            if (orders.length === 0) {
                const messages = {
                    ar: 'لا توجد طلبات من هذا النوع',
                    en: 'No orders of this type found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ? 
                `📋 الطلبات ${this.getOrderTypeTitle(orderType, language)}\n\n` :
                `📋 ${this.getOrderTypeTitle(orderType, language)} Orders\n\n`;

            orders.forEach((order, index) => {
                const customerName = `${order.first_name || ''} ${order.last_name || ''}`.trim();
                const statusEmoji = this.getStatusEmoji(order.status);
                
                message += language === 'ar' ?
                    `${offset + index + 1}. 🆔 ${order.id.slice(-8)}
👤 ${customerName || order.username || 'غير معروف'}
💰 ${order.total_amount} ل.س
${statusEmoji} ${this.getStatusText(order.status, language)}
📅 ${new Date(order.created_at).toLocaleString('ar-SY')}
\n` :
                    `${offset + index + 1}. 🆔 ${order.id.slice(-8)}
👤 ${customerName || order.username || 'Unknown'}
💰 ${order.total_amount} SYP
${statusEmoji} ${this.getStatusText(order.status, language)}
📅 ${new Date(order.created_at).toLocaleString('en-US')}
\n`;
            });

            const totalPages = Math.ceil(totalCount.count / limit);
            
            // أزرار inline للطلبات الفردية
            const inlineButtons = [];
            orders.forEach(order => {
                inlineButtons.push([{
                    text: `📋 ${order.id.slice(-8)}`,
                    callback_data: `admin_order_details_${order.id}`
                }]);
            });

            // أزرار التنقل
            if (totalPages > 1) {
                const navButtons = [];
                if (page > 1) {
                    navButtons.push({
                        text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous',
                        callback_data: `orders_${orderType}_page_${page - 1}`
                    });
                }
                navButtons.push({
                    text: `${page}/${totalPages}`,
                    callback_data: 'page_info'
                });
                if (page < totalPages) {
                    navButtons.push({
                        text: language === 'ar' ? '➡️ التالي' : '➡️ Next',
                        callback_data: `orders_${orderType}_page_${page + 1}`
                    });
                }
                inlineButtons.push(navButtons);
            }

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

        } catch (error) {
            console.error('خطأ في عرض الطلبات:', error);
            await ctx.reply('❌ خطأ في تحميل الطلبات');
        }
    }

    // تفاصيل طلب محدد للمدير
    async showOrderDetails(ctx, orderId) {
        if (!(await this.checkAdminPermission(ctx))) return;

        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            const order = await db.get(`
                SELECT 
                    o.*,
                    u.first_name,
                    u.last_name,
                    u.username,
                    u.phone_number
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                WHERE o.id = ?
            `, [orderId]);

            if (!order) {
                const messages = {
                    ar: 'الطلب غير موجود',
                    en: 'Order not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const customerName = `${order.first_name || ''} ${order.last_name || ''}`.trim();
            const items = JSON.parse(order.items || '[]');

            let itemsList = '';
            items.forEach((item, index) => {
                itemsList += language === 'ar' ?
                    `${index + 1}. ${item.name}
   الكمية: ${item.quantity}
   السعر: ${item.price} ل.س
   المجموع: ${item.quantity * item.price} ل.س\n\n` :
                    `${index + 1}. ${item.name}
   Qty: ${item.quantity}
   Price: ${item.price} SYP
   Total: ${item.quantity * item.price} SYP\n\n`;
            });

            const message = language === 'ar' ? 
                `📋 تفاصيل الطلب

🆔 رقم الطلب: ${order.id}
👤 العميل: ${customerName || order.username || 'غير معروف'}
📱 الهاتف: ${order.phone_number || order.customer_phone || 'غير محدد'}

📦 المنتجات:
${itemsList}

💰 المجموع الفرعي: ${order.subtotal} ل.س
🚚 رسوم التوصيل: ${order.delivery_fee || 0} ل.س
💳 المجموع الكلي: ${order.total_amount} ل.س

🚚 طريقة التوصيل: ${order.delivery_method === 'delivery' ? 'توصيل منزلي' : 'استلام من المحل'}
💳 طريقة الدفع: ${order.payment_method === 'cash' ? 'نقداً' : 'شام كاش'}

📍 عنوان التوصيل: ${order.delivery_address || 'غير محدد'}
📝 ملاحظات: ${order.notes || 'لا توجد ملاحظات'}

📊 الحالة: ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status, language)}
📅 تاريخ الطلب: ${new Date(order.created_at).toLocaleString('ar-SY')}
🔄 آخر تحديث: ${new Date(order.updated_at).toLocaleString('ar-SY')}` :
                
                `📋 Order Details

🆔 Order ID: ${order.id}
👤 Customer: ${customerName || order.username || 'Unknown'}
📱 Phone: ${order.phone_number || order.customer_phone || 'Not specified'}

📦 Products:
${itemsList}

💰 Subtotal: ${order.subtotal} SYP
🚚 Delivery Fee: ${order.delivery_fee || 0} SYP
💳 Total Amount: ${order.total_amount} SYP

🚚 Delivery Method: ${order.delivery_method === 'delivery' ? 'Home Delivery' : 'Store Pickup'}
💳 Payment Method: ${order.payment_method === 'cash' ? 'Cash' : 'Sham Cash'}

📍 Delivery Address: ${order.delivery_address || 'Not specified'}
📝 Notes: ${order.notes || 'No notes'}

📊 Status: ${this.getStatusEmoji(order.status)} ${this.getStatusText(order.status, language)}
📅 Order Date: ${new Date(order.created_at).toLocaleString('en-US')}
🔄 Last Updated: ${new Date(order.updated_at).toLocaleString('en-US')}`;

            const keyboard = this.adminKeyboard.getOrderStatusUpdateKeyboard(orderId, order.status, language);
            
            await ctx.reply(message, keyboard);

        } catch (error) {
            console.error('خطأ في عرض تفاصيل الطلب:', error);
            await ctx.reply('❌ خطأ في تحميل تفاصيل الطلب');
        }
    }

    // تحديث حالة الطلب
    async updateOrderStatus(ctx, orderId, newStatus) {
        if (!(await this.checkAdminPermission(ctx))) return;

        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على الطلب الحالي
            const currentOrder = await db.get('SELECT * FROM orders WHERE id = ?', [orderId]);
            if (!currentOrder) {
                const messages = {
                    ar: 'الطلب غير موجود',
                    en: 'Order not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const oldStatus = currentOrder.status;

            // تحديث الحالة
            await db.run(
                'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [newStatus, orderId]
            );

            // الحصول على بيانات الطلب المحدثة
            const updatedOrder = await db.get(`
                SELECT 
                    o.*,
                    u.first_name,
                    u.last_name,
                    u.telegram_id
                FROM orders o
                LEFT JOIN users u ON o.user_id = u.id
                WHERE o.id = ?
            `, [orderId]);

            // إرسال إشعار للعميل
            await this.notificationService.notifyOrderStatusUpdate(updatedOrder, oldStatus, newStatus);

            const messages = {
                ar: `✅ تم تحديث حالة الطلب بنجاح

🆔 رقم الطلب: ${orderId.slice(-8)}
📊 الحالة الجديدة: ${this.getStatusEmoji(newStatus)} ${this.getStatusText(newStatus, language)}`,
                en: `✅ Order status updated successfully

🆔 Order ID: ${orderId.slice(-8)}
📊 New Status: ${this.getStatusEmoji(newStatus)} ${this.getStatusText(newStatus, language)}`
            };

            await ctx.reply(messages[language]);

            // عرض تفاصيل الطلب المحدثة
            await this.showOrderDetails(ctx, orderId);

        } catch (error) {
            console.error('خطأ في تحديث حالة الطلب:', error);
            await ctx.reply('❌ خطأ في تحديث حالة الطلب');
        }
    }

    // مساعدين للنصوص والرموز
    getStatusEmoji(status) {
        const emojis = {
            'pending': '🔄',
            'confirmed': '✅',
            'preparing': '👨‍🍳',
            'ready': '🚚',
            'delivered': '📦',
            'cancelled': '❌'
        };
        return emojis[status] || '❓';
    }

    getStatusText(status, language) {
        const texts = {
            ar: {
                'pending': 'معلق',
                'confirmed': 'مؤكد',
                'preparing': 'قيد التحضير',
                'ready': 'جاهز للتوصيل',
                'delivered': 'تم التسليم',
                'cancelled': 'ملغي'
            },
            en: {
                'pending': 'Pending',
                'confirmed': 'Confirmed',
                'preparing': 'Preparing',
                'ready': 'Ready for Delivery',
                'delivered': 'Delivered',
                'cancelled': 'Cancelled'
            }
        };
        return texts[language][status] || status;
    }

    getOrderTypeTitle(type, language) {
        const titles = {
            ar: {
                'all': 'جميع',
                'pending': 'المعلقة',
                'confirmed': 'المؤكدة',
                'preparing': 'قيد التحضير',
                'ready': 'الجاهزة للتوصيل',
                'delivered': 'المسلمة',
                'cancelled': 'الملغية'
            },
            en: {
                'all': 'All',
                'pending': 'Pending',
                'confirmed': 'Confirmed',
                'preparing': 'Preparing',
                'ready': 'Ready for Delivery',
                'delivered': 'Delivered',
                'cancelled': 'Cancelled'
            }
        };
        return titles[language][type] || type;
    }

    // معالج الأوامر الصوتية والنصوص
    async handleAdminCommand(ctx, command) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        
        switch (command) {
            case 'admin':
            case 'لوحة_الإدارة':
                await this.showAdminMainMenu(ctx);
                break;
            case 'لوحة المعلومات':
            case 'dashboard':
                await this.showDashboard(ctx);
                break;
            case 'إدارة الطلبات':
            case 'orders_management':
                await this.showOrdersManagement(ctx);
                break;
            case 'إدارة المنتجات':
            case 'products_management':
                const { default: adminProductsHandler } = await import('./adminProductsHandler.js');
                const productsHandler = new adminProductsHandler();
                await productsHandler.showProductsManagement(ctx);
                break;
            case 'إدارة الكوبونات':
            case 'coupons_management':
                const couponHandler = require('./couponHandler');
                await couponHandler.showCouponsManagement(ctx);
                break;
            case 'إدارة المستخدمين':
            case 'users_management':
                await this.showUsersManagement(ctx);
                break;
            case 'تحليلات المبيعات':
            case 'sales_analytics':
                await ctx.reply(language === 'ar' ?
                    '📈 تحليلات المبيعات قيد التطوير' :
                    '📈 Sales analytics is under development');
                break;
            case 'إدارة المخزون':
            case 'inventory_management':
                const { default: adminProductsHandler2 } = await import('./adminProductsHandler.js');
                const productsHandler2 = new adminProductsHandler2();
                await productsHandler2.showLowStockProducts(ctx);
                break;
            case 'إدارة الفئات':
            case 'categories_management':
                await this.showCategoriesManagement(ctx);
                break;
            case 'الإشعارات':
            case 'notifications':
                await ctx.reply(language === 'ar' ?
                    '🔔 الإشعارات قيد التطوير' :
                    '🔔 Notifications is under development');
                break;
            case 'الخروج من لوحة الإدارة':
            case 'exit_admin_panel':
                await ctx.reply(language === 'ar' ?
                    '👋 تم الخروج من لوحة الإدارة' :
                    '👋 Exited admin panel');
                await this.showMainMenu(ctx, language);
                break;
            default:
                await this.showAdminMainMenu(ctx);
                break;
        }
    }

    // معالج الأزرار المضمنة للمدير
    async handleAdminCallback(ctx) {
        const callbackData = ctx.callbackQuery.data;
        
        if (callbackData.startsWith('admin_order_details_')) {
            const orderId = callbackData.replace('admin_order_details_', '');
            await this.showOrderDetails(ctx, orderId);
        } else if (callbackData.startsWith('update_order_')) {
            const parts = callbackData.replace('update_order_', '').split('_');
            const orderId = parts.slice(0, -1).join('_');
            const newStatus = parts[parts.length - 1];
            await this.updateOrderStatus(ctx, orderId, newStatus);
        } else if (callbackData.startsWith('orders_')) {
            const parts = callbackData.split('_');
            const orderType = parts[1];
            const page = parseInt(parts[3]) || 1;
            await this.showOrdersByType(ctx, orderType, page);
        } else if (callbackData === 'refresh_dashboard') {
            await this.showDashboard(ctx);
        } else if (callbackData === 'detailed_analytics') {
            await this.showDetailedAnalytics(ctx);
        } else if (callbackData === 'admin_dashboard') {
            await this.showDashboard(ctx);
        } else if (callbackData === 'admin_orders_management') {
            await this.showOrdersManagement(ctx);
        } else if (callbackData === 'admin_products_management') {
            const { default: adminProductsHandler } = await import('./adminProductsHandler.js');
            const productsHandler = new adminProductsHandler();
            await productsHandler.showProductsManagement(ctx);
        } else if (callbackData === 'admin_coupons_management') {
            const couponHandler = require('./couponHandler');
            await couponHandler.showCouponsManagement(ctx);
        } else if (callbackData === 'admin_users_management') {
            await this.showUsersManagement(ctx);
        } else if (callbackData === 'admin_sales_analytics') {
            await ctx.reply('📈 تحليلات المبيعات قيد التطوير');
        } else if (callbackData === 'admin_inventory_management') {
            const { default: adminProductsHandler } = await import('./adminProductsHandler.js');
            const productsHandler = new adminProductsHandler();
            await productsHandler.showLowStockProducts(ctx);
        } else if (callbackData === 'admin_categories_management') {
            await this.showCategoriesManagement(ctx);
        } else if (callbackData === 'admin_add_category') {
            await this.startAddCategory(ctx);
        } else if (callbackData.startsWith('admin_category_details_')) {
            const id = parseInt(callbackData.replace('admin_category_details_', ''), 10);
            await this.showCategoryDetails(ctx, id);
        } else if (callbackData.startsWith('toggle_category_')) {
            const id = parseInt(callbackData.replace('toggle_category_', ''), 10);
            await this.toggleCategoryStatus(ctx, id);
        } else if (callbackData.startsWith('admin_delete_category_')) {
            const id = parseInt(callbackData.replace('admin_delete_category_', ''), 10);
            await this.deleteCategory(ctx, id);
        } else if (callbackData.startsWith('admin_edit_category_')) {
            const id = parseInt(callbackData.replace('admin_edit_category_', ''), 10);
            await this.startEditCategory(ctx, id);
        } else if (callbackData.startsWith('admin_move_category_')) {
            // format: admin_move_category_<id>_up or _down
            const parts = callbackData.split('_');
            const id = parseInt(parts[3], 10);
            const direction = parts[4];
            await this.moveCategory(ctx, id, direction);
        } else if (callbackData.startsWith('admin_categories_page_')) {
            const page = parseInt(callbackData.replace('admin_categories_page_', ''), 10) || 1;
            await this.showCategoriesManagement(ctx, page);
        } else if (callbackData === 'admin_notifications') {
            await ctx.reply('🔔 الإشعارات قيد التطوير');
        } else if (callbackData.startsWith('admin_users_filter_')) {
            const filter = callbackData.replace('admin_users_filter_', '');
            await this.showUsersManagement(ctx, 1, filter);
        } else if (callbackData.startsWith('admin_users_') && callbackData.includes('_page_')) {
            const parts = callbackData.split('_');
            // Format: admin_users_<filter>_page_<n>
            const filter = parts[2];
            const page = parseInt(parts[4] || '1', 10);
            await this.showUsersManagement(ctx, page, filter);
        } else if (callbackData.startsWith('admin_user_details_')) {
            const telegramId = callbackData.replace('admin_user_details_', '');
            await this.showUserDetails(ctx, telegramId);
        } else if (callbackData.startsWith('admin_toggle_user_')) {
            const telegramId = callbackData.replace('admin_toggle_user_', '');
            await this.toggleUserActive(ctx, telegramId);
        } else if (callbackData.startsWith('admin_make_admin_')) {
            const telegramId = callbackData.replace('admin_make_admin_', '');
            await this.toggleUserAdmin(ctx, telegramId);
        } else if (callbackData.startsWith('admin_revoke_admin_')) {
            const telegramId = callbackData.replace('admin_revoke_admin_', '');
            await this.toggleUserAdmin(ctx, telegramId, false);
        } else if (callbackData.startsWith('admin_user_stats_')) {
            const telegramId = callbackData.replace('admin_user_stats_', '');
            await this.showUserStats(ctx, telegramId);
        } else if (callbackData === 'admin_exit_panel') {
            await ctx.reply('👋 تم الخروج من لوحة الإدارة');
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            const { showMainMenu } = require('./menuHandler');
            await showMainMenu(ctx, language);
        } else {
            // معالج الأزرار المضمنة للكوبونات
            const couponHandler = require('./couponHandler');
            await couponHandler.handleCouponCallback(ctx);
        }
    }

    // إدارة المستخدمين - عرض القائمة الرئيسية مع التصفية والترقيم
    async showUsersManagement(ctx, page = 1, filter = 'all') {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            let whereClause = '1=1';
            switch (filter) {
                case 'active':
                    whereClause = 'is_active = 1';
                    break;
                case 'blocked':
                    whereClause = 'is_active = 0';
                    break;
                case 'admins':
                    whereClause = 'is_admin = 1';
                    break;
                case 'new_today':
                    whereClause = "DATE(created_at) = DATE('now')";
                    break;
                default:
                    whereClause = '1=1';
            }

            const users = await db.all(
                `SELECT * FROM users
                 WHERE ${whereClause}
                 ORDER BY created_at DESC
                 LIMIT ? OFFSET ?`,
                [limit, offset]
            );
            const totalCountRow = await db.get(`SELECT COUNT(*) as count FROM users WHERE ${whereClause}`);
            const totalCount = totalCountRow?.count || 0;
            const totalPages = Math.max(1, Math.ceil(totalCount / limit));

            const titleMap = {
                ar: {
                    all: '👥 جميع المستخدمين',
                    active: '✅ المستخدمون النشطون',
                    blocked: '🚫 المستخدمون المحظورون',
                    admins: '👑 المديرون',
                    new_today: '🆕 المستخدمون الجدد اليوم'
                },
                en: {
                    all: '👥 All Users',
                    active: '✅ Active Users',
                    blocked: '🚫 Blocked Users',
                    admins: '👑 Admin Users',
                    new_today: '🆕 New Users Today'
                }
            };

            let message = language === 'ar'
                ? `${titleMap.ar[filter] || titleMap.ar.all}\n\n`
                : `${titleMap.en[filter] || titleMap.en.all}\n\n`;

            if (users.length === 0) {
                message += language === 'ar' ? 'لا يوجد مستخدمون' : 'No users found';
            } else {
                users.forEach((u, idx) => {
                    const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || (u.username ? `@${u.username}` : 'بدون اسم');
                    const active = u.is_active ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'محظور' : 'Blocked');
                    const admin = u.is_admin ? (language === 'ar' ? 'مدير' : 'Admin') : (language === 'ar' ? 'مستخدم' : 'User');
                    const created = new Date(u.created_at).toLocaleString(language === 'ar' ? 'ar-SY' : 'en-US');
                    message += language === 'ar'
                        ? `${offset + idx + 1}. 👤 ${name}
🆔 ${u.telegram_id}
🔖 ${admin} • ${active}
📅 ${created}\n\n`
                        : `${offset + idx + 1}. 👤 ${name}
🆔 ${u.telegram_id}
🔖 ${admin} • ${active}
📅 ${created}\n\n`;
                });
            }

            const inline_keyboard = [];
            // أزرار لكل مستخدم لعرض التفاصيل
            users.forEach(u => {
                const nameShort = (u.first_name || u.username || 'User');
                inline_keyboard.push([
                    { text: `👤 ${nameShort} • ${String(u.telegram_id).slice(-4)}`, callback_data: `admin_user_details_${u.telegram_id}` }
                ]);
            });

            // أزرار الترقيم
            if (totalPages > 1) {
                const nav = [];
                if (page > 1) {
                    nav.push({ text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous', callback_data: `admin_users_${filter}_page_${page - 1}` });
                }
                nav.push({ text: `${page}/${totalPages}`, callback_data: 'page_info' });
                if (page < totalPages) {
                    nav.push({ text: language === 'ar' ? '➡️ التالي' : '➡️ Next', callback_data: `admin_users_${filter}_page_${page + 1}` });
                }
                inline_keyboard.push(nav);
            }

            // أزرار الفلاتر
            inline_keyboard.push([
                { text: language === 'ar' ? '👥 الكل' : '👥 All', callback_data: 'admin_users_filter_all' },
                { text: language === 'ar' ? '✅ النشطون' : '✅ Active', callback_data: 'admin_users_filter_active' },
                { text: language === 'ar' ? '🚫 المحظورون' : '🚫 Blocked', callback_data: 'admin_users_filter_blocked' }
            ]);
            inline_keyboard.push([
                { text: language === 'ar' ? '👑 المديرون' : '👑 Admins', callback_data: 'admin_users_filter_admins' },
                { text: language === 'ar' ? '🆕 الجدد اليوم' : '🆕 New Today', callback_data: 'admin_users_filter_new_today' },
                { text: language === 'ar' ? '⬅️ لوحة المعلومات' : '⬅️ Dashboard', callback_data: 'admin_dashboard' }
            ]);

            await ctx.reply(message, { reply_markup: { inline_keyboard } });
        } catch (error) {
            console.error('خطأ في عرض إدارة المستخدمين:', error);
            await ctx.reply('❌ خطأ في تحميل إدارة المستخدمين');
        }
    }

    // تفاصيل مستخدم محدد للمدير
    async showUserDetails(ctx, telegramId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const user = await User.findByTelegramId(telegramId);
            if (!user) {
                await ctx.reply(language === 'ar' ? 'المستخدم غير موجود' : 'User not found');
                return;
            }
            const name = `${user.first_name || ''} ${user.last_name || ''}`.trim() || (user.username ? `@${user.username}` : (language === 'ar' ? 'بدون اسم' : 'No name'));
            const created = user.created_at ? new Date(user.created_at).toLocaleString(language === 'ar' ? 'ar-SY' : 'en-US') : '-';
            const updated = user.updated_at ? new Date(user.updated_at).toLocaleString(language === 'ar' ? 'ar-SY' : 'en-US') : '-';
            const activeText = user.is_active ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'محظور' : 'Blocked');
            const adminText = user.is_admin ? (language === 'ar' ? 'مدير' : 'Admin') : (language === 'ar' ? 'مستخدم' : 'User');

            const msg = language === 'ar' ?
`👤 تفاصيل المستخدم

الاسم: ${name}
المعرف: ${user.telegram_id}
اسم المستخدم: ${user.username ? '@' + user.username : 'غير متوفر'}
الحالة: ${activeText}
الصلاحية: ${adminText}
الهاتف: ${user.phone_number || 'غير محدد'}
اللغة: ${user.language || 'ar'}
أُنشئ: ${created}
آخر تحديث: ${updated}`
            :
`👤 User Details

Name: ${name}
Telegram ID: ${user.telegram_id}
Username: ${user.username ? '@' + user.username : 'N/A'}
Status: ${activeText}
Role: ${adminText}
Phone: ${user.phone_number || 'N/A'}
Language: ${user.language || 'ar'}
Created: ${created}
Updated: ${updated}`;

            const inline_keyboard = [];
            inline_keyboard.push([
                { text: user.is_active ? (language === 'ar' ? '🚫 حظر' : '🚫 Block') : (language === 'ar' ? '✅ إلغاء الحظر' : '✅ Unblock'), callback_data: `admin_toggle_user_${user.telegram_id}` },
                { text: language === 'ar' ? '📊 الإحصائيات' : '📊 Statistics', callback_data: `admin_user_stats_${user.telegram_id}` }
            ]);
            inline_keyboard.push([
                { text: user.is_admin ? (language === 'ar' ? '⬇️ إلغاء مدير' : '⬇️ Revoke Admin') : (language === 'ar' ? '👑 جعله مدير' : '👑 Make Admin'), callback_data: user.is_admin ? `admin_revoke_admin_${user.telegram_id}` : `admin_make_admin_${user.telegram_id}` }
            ]);
            inline_keyboard.push([
                { text: language === 'ar' ? '⬅️ رجوع' : '⬅️ Back', callback_data: 'admin_users_management' }
            ]);

            await ctx.reply(msg, { reply_markup: { inline_keyboard } });
        } catch (error) {
            console.error('خطأ في عرض تفاصيل المستخدم:', error);
            await ctx.reply('❌ خطأ في تحميل تفاصيل المستخدم');
        }
    }

    // تبديل حالة تفعيل/حظر مستخدم
    async toggleUserActive(ctx, telegramId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const user = await User.findByTelegramId(telegramId);
            if (!user) {
                await ctx.reply(language === 'ar' ? 'المستخدم غير موجود' : 'User not found');
                return;
            }
            const newActive = user.is_active ? 0 : 1;
            await User.setActiveStatus(telegramId, newActive === 1);
            await ctx.reply(language === 'ar' ? (newActive ? '✅ تم تفعيل المستخدم' : '🚫 تم حظر المستخدم') : (newActive ? '✅ User activated' : '🚫 User blocked'));
            await this.showUserDetails(ctx, telegramId);
        } catch (error) {
            console.error('خطأ في تغيير حالة المستخدم:', error);
            await ctx.reply('❌ خطأ في تغيير حالة المستخدم');
        }
    }

    // تبديل حالة المدير
    async toggleUserAdmin(ctx, telegramId, make = undefined) {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const user = await User.findByTelegramId(telegramId);
            if (!user) {
                await ctx.reply(language === 'ar' ? 'المستخدم غير موجود' : 'User not found');
                return;
            }
            const newIsAdmin = make === undefined ? (!user.is_admin) : make;
            await User.makeAdmin(telegramId, newIsAdmin);
            await ctx.reply(language === 'ar' ? (newIsAdmin ? '👑 تم منحه صلاحية المدير' : '⬇️ تم إلغاء صلاحية المدير') : (newIsAdmin ? '👑 Granted admin role' : '⬇️ Revoked admin role'));
            await this.showUserDetails(ctx, telegramId);
        } catch (error) {
            console.error('خطأ في تبديل صلاحية المدير:', error);
            await ctx.reply('❌ خطأ في تبديل صلاحية المدير');
        }
    }

    // إحصائيات مستخدم
    async showUserStats(ctx, telegramId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const user = await User.findByTelegramId(telegramId);
            if (!user) {
                await ctx.reply(language === 'ar' ? 'المستخدم غير موجود' : 'User not found');
                return;
            }
            const statsRow = await db.get(`
                SELECT 
                  COUNT(*) as total_orders,
                  SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered_orders,
                  SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
                  COALESCE(SUM(CASE WHEN status!='cancelled' THEN final_amount ELSE 0 END), 0) as total_spent,
                  MAX(created_at) as last_order
                FROM orders
                WHERE user_id = ?
            `, [user.id]);

            const total = statsRow?.total_orders || 0;
            const delivered = statsRow?.delivered_orders || 0;
            const cancelled = statsRow?.cancelled_orders || 0;
            const spent = statsRow?.total_spent || 0;
            const last = statsRow?.last_order ? new Date(statsRow.last_order) : null;

            const msg = language === 'ar' ?
`📊 إحصائيات المستخدم

👤 ${user.first_name || ''} ${user.last_name || ''} ${user.username ? '(' + '@' + user.username + ')' : ''}
🆔 ${user.telegram_id}
🧾 إجمالي الطلبات: ${total}
📦 المسلمة: ${delivered}
❌ الملغاة: ${cancelled}
💰 إجمالي الإنفاق: ${spent.toLocaleString('ar-SY')} ل.س
${last ? '🕒 آخر طلب: ' + last.toLocaleString('ar-SY') : ''}`
            :
`📊 User Statistics

👤 ${user.first_name || ''} ${user.last_name || ''} ${user.username ? '(' + '@' + user.username + ')' : ''}
🆔 ${user.telegram_id}
🧾 Total orders: ${total}
📦 Delivered: ${delivered}
❌ Cancelled: ${cancelled}
💰 Total spent: ${spent.toLocaleString()} SYP
${last ? '🕒 Last order: ' + last.toLocaleString('en-US') : ''}`;

            await ctx.reply(msg, { reply_markup: { inline_keyboard: [[{ text: language === 'ar' ? '⬅️ رجوع' : '⬅️ Back', callback_data: `admin_user_details_${telegramId}` }]] } });
        } catch (error) {
            console.error('خطأ في عرض إحصائيات المستخدم:', error);
            await ctx.reply('❌ خطأ في عرض إحصائيات المستخدم');
        }
    }
    // إدارة الفئات - عرض القائمة مع التحكم
    async showCategoriesManagement(ctx, page = 1) {
        if (!(await this.checkAdminPermission(ctx))) return;
        try {
            const adminUser = await User.findByTelegramId(ctx.from.id);
            const language = adminUser?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            const categories = await db.all(
                `SELECT * FROM categories ORDER BY sort_order ASC, name_ar ASC LIMIT ? OFFSET ?`,
                [limit, offset]
            );
            const totalRow = await db.get('SELECT COUNT(*) as count FROM categories');
            const totalPages = Math.max(1, Math.ceil((totalRow?.count || 0) / limit));

            const header = language === 'ar' ? `🏪 إدارة الفئات - الصفحة ${page}/${totalPages}` : `🏪 Categories Management - Page ${page}/${totalPages}`;
            const headerKb = [];
            const nav = [];
            if (page > 1) nav.push({ text: language === 'ar' ? '⬅️ السابق' : '⬅️ Prev', callback_data: `admin_categories_page_${page - 1}` });
            nav.push({ text: `${page}/${totalPages}`, callback_data: 'page_info' });
            if (page < totalPages) nav.push({ text: language === 'ar' ? '➡️ التالي' : '➡️ Next', callback_data: `admin_categories_page_${page + 1}` });
            if (nav.length) headerKb.push(nav);
            headerKb.push([
                { text: language === 'ar' ? '➕ إضافة فئة' : '➕ Add Category', callback_data: 'admin_add_category' },
                { text: language === 'ar' ? '📊 لوحة المعلومات' : '📊 Dashboard', callback_data: 'admin_dashboard' }
            ]);
            await ctx.reply(header, { reply_markup: { inline_keyboard: headerKb } });

            if (!categories.length) {
                await ctx.reply(language === 'ar' ? 'لا توجد فئات حالياً' : 'No categories found');
                return;
            }

            // إرسال كل فئة برسالة منفصلة مع أزرار التحكم أسفلها
            for (let i = 0; i < categories.length; i++) {
                const c = categories[i];
                const name = language === 'ar' ? (c.name_ar || '-') : (c.name_en || c.name_ar || '-');
                const status = c.is_active ? (language === 'ar' ? '✅ نشطة' : '✅ Active') : (language === 'ar' ? '❌ غير نشطة' : '❌ Inactive');
                const icon = c.icon || '🏷️';
                const msg = language === 'ar'
                    ? `${offset + i + 1}. ${icon} ${name}\n🔢 الترتيب: ${c.sort_order}\n📊 الحالة: ${status}`
                    : `${offset + i + 1}. ${icon} ${name}\n🔢 Order: ${c.sort_order}\n📊 Status: ${status}`;
                const row1 = [
                    { text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit', callback_data: `admin_edit_category_${c.id}` },
                    { text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete', callback_data: `admin_delete_category_${c.id}` }
                ];
                const row2 = [
                    { text: c.is_active ? (language === 'ar' ? '🔴 تعطيل' : '🔴 Disable') : (language === 'ar' ? '🟢 تفعيل' : '🟢 Enable'), callback_data: `toggle_category_${c.id}` },
                    { text: language === 'ar' ? '⬆️ أعلى' : '⬆️ Up', callback_data: `admin_move_category_${c.id}_up` },
                    { text: language === 'ar' ? '⬇️ أسفل' : '⬇️ Down', callback_data: `admin_move_category_${c.id}_down` }
                ];
                await ctx.reply(msg, { reply_markup: { inline_keyboard: [row1, row2] } });
            }
        } catch (e) {
            console.error('خطأ في إدارة الفئات:', e);
            await ctx.reply('❌ خطأ في إدارة الفئات');
        }
    }

    async startAddCategory(ctx) {
        const adminUser = await User.findByTelegramId(ctx.from.id);
        const language = adminUser?.language || 'ar';
        ctx.session.categoryCreation = { step: 'name_ar', data: {} };
        await ctx.reply(language === 'ar' ? '🆕 إضافة فئة جديدة\n\nأرسل اسم الفئة بالعربية:' : '🆕 Add new category\n\nSend Arabic name:');
    }

    async handleCategoryMessage(ctx) {
        if (!ctx.session.categoryCreation) return;
        const { step, data } = ctx.session.categoryCreation;
        const adminUser = await User.findByTelegramId(ctx.from.id);
        const language = adminUser?.language || 'ar';
        try {
            if (step === 'name_ar') {
                data.name_ar = ctx.message.text.trim();
                ctx.session.categoryCreation.step = 'name_en';
                await ctx.reply(language === 'ar' ? 'أرسل اسم الفئة بالإنجليزية:' : 'Send English name:');
            } else if (step === 'name_en') {
                data.name_en = ctx.message.text.trim();
                ctx.session.categoryCreation.step = 'icon';
                await ctx.reply(language === 'ar' ? 'أرسل الأيقونة (إيموجي) أو /skip للتخطي:' : 'Send icon (emoji) or /skip to skip:');
            } else if (step === 'icon') {
                data.icon = ctx.message.text === '/skip' ? null : ctx.message.text.trim();
                // احسب sort_order التالي
                const row = await db.get('SELECT COALESCE(MAX(sort_order),0)+1 as next FROM categories');
                const nextOrder = row?.next || 1;
                await db.run(
                    `INSERT INTO categories (name_ar, name_en, icon, is_active, sort_order, created_at) VALUES (?, ?, ?, 1, ?, CURRENT_TIMESTAMP)`,
                    [data.name_ar, data.name_en, data.icon, nextOrder]
                );
                delete ctx.session.categoryCreation;
                await ctx.reply(language === 'ar' ? '✅ تم إضافة الفئة بنجاح' : '✅ Category added successfully');
                await this.showCategoriesManagement(ctx);
            }
        } catch (e) {
            console.error('خطأ في إضافة الفئة:', e);
            await ctx.reply(language === 'ar' ? '❌ فشل إضافة الفئة' : '❌ Failed to add category');
        }
    }

    async startEditCategory(ctx, categoryId) {
        const adminUser = await User.findByTelegramId(ctx.from.id);
        const language = adminUser?.language || 'ar';
        const cat = await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);
        if (!cat) {
            await ctx.reply(language === 'ar' ? 'الفئة غير موجودة' : 'Category not found');
            return;
        }
        ctx.session.categoryEditing = { step: 'field', categoryId, data: cat };
        const kb = {
            reply_markup: {
                inline_keyboard: [
                    [ { text: language === 'ar' ? '📝 الاسم (AR)' : '📝 Name (AR)', callback_data: 'edit_category_field_name_ar' }, { text: language === 'ar' ? '📝 الاسم (EN)' : '📝 Name (EN)', callback_data: 'edit_category_field_name_en' } ],
                    [ { text: language === 'ar' ? '🏷️ الأيقونة' : '🏷️ Icon', callback_data: 'edit_category_field_icon' }, { text: language === 'ar' ? '🔢 الترتيب' : '🔢 Order', callback_data: 'edit_category_field_sort' } ],
                    [ { text: language === 'ar' ? '⬅️ رجوع' : '⬅️ Back', callback_data: 'admin_categories_management' } ]
                ]
            }
        };
        const msg = language === 'ar' ? `✏️ تعديل الفئة "${cat.name_ar}"\nاختر الحقل للتعديل:` : `✏️ Edit category "${cat.name_en || cat.name_ar}"\nChoose field:`;
        await ctx.reply(msg, kb);
    }

    async handleCategoryEditMessage(ctx) {
        if (!ctx.session.categoryEditing) return;
        const { step, categoryId, data } = ctx.session.categoryEditing;
        const adminUser = await User.findByTelegramId(ctx.from.id);
        const language = adminUser?.language || 'ar';
        try {
            if (step === 'name_ar') {
                data.name_ar = ctx.message.text.trim();
                await db.run('UPDATE categories SET name_ar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [data.name_ar, categoryId]);
                delete ctx.session.categoryEditing;
                await ctx.reply(language === 'ar' ? '✅ تم تحديث الاسم العربي' : '✅ Arabic name updated');
                await this.showCategoryDetails(ctx, categoryId);
            } else if (step === 'name_en') {
                data.name_en = ctx.message.text.trim();
                await db.run('UPDATE categories SET name_en = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [data.name_en, categoryId]);
                delete ctx.session.categoryEditing;
                await ctx.reply(language === 'ar' ? '✅ تم تحديث الاسم الإنجليزي' : '✅ English name updated');
                await this.showCategoryDetails(ctx, categoryId);
            } else if (step === 'icon') {
                data.icon = ctx.message.text.trim();
                await db.run('UPDATE categories SET icon = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [data.icon, categoryId]);
                delete ctx.session.categoryEditing;
                await ctx.reply(language === 'ar' ? '✅ تم تحديث الأيقونة' : '✅ Icon updated');
                await this.showCategoryDetails(ctx, categoryId);
            } else if (step === 'sort') {
                const n = parseInt(ctx.message.text.trim(), 10);
                if (isNaN(n)) {
                    await ctx.reply(language === 'ar' ? '❌ قيمة غير صالحة. أرسل رقماً.' : '❌ Invalid value. Send a number.');
                    return;
                }
                await db.run('UPDATE categories SET sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [n, categoryId]);
                delete ctx.session.categoryEditing;
                await ctx.reply(language === 'ar' ? '✅ تم تحديث الترتيب' : '✅ Order updated');
                await this.showCategoriesManagement(ctx);
            }
        } catch (e) {
            console.error('خطأ في تعديل الفئة:', e);
            await ctx.reply(language === 'ar' ? '❌ فشل تعديل الفئة' : '❌ Failed to edit category');
        }
    }

    async toggleCategoryStatus(ctx, categoryId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        const cat = await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);
        if (!cat) { await ctx.reply('Category not found'); return; }
        const newStatus = cat.is_active ? 0 : 1;
        await db.run('UPDATE categories SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStatus, categoryId]);
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        await ctx.reply(newStatus ? (language === 'ar' ? '✅ تم تفعيل الفئة' : '✅ Category enabled') : (language === 'ar' ? '❌ تم تعطيل الفئة' : '❌ Category disabled'));
        await this.showCategoryDetails(ctx, categoryId);
    }

    async deleteCategory(ctx, categoryId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        await db.run('UPDATE categories SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [categoryId]);
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        await ctx.reply(language === 'ar' ? '🗑️ تم حذف/تعطيل الفئة' : '🗑️ Category deleted/disabled');
        await this.showCategoriesManagement(ctx);
    }

    async moveCategory(ctx, categoryId, direction) {
        if (!(await this.checkAdminPermission(ctx))) return;
        const current = await db.get('SELECT id, sort_order FROM categories WHERE id = ?', [categoryId]);
        if (!current) return;
        let neighbor;
        if (direction === 'up') {
            neighbor = await db.get('SELECT id, sort_order FROM categories WHERE sort_order < ? ORDER BY sort_order DESC LIMIT 1', [current.sort_order]);
        } else {
            neighbor = await db.get('SELECT id, sort_order FROM categories WHERE sort_order > ? ORDER BY sort_order ASC LIMIT 1', [current.sort_order]);
        }
        if (!neighbor) return;
        await db.run('UPDATE categories SET sort_order = ? WHERE id = ?', [neighbor.sort_order, current.id]);
        await db.run('UPDATE categories SET sort_order = ? WHERE id = ?', [current.sort_order, neighbor.id]);
        await this.showCategoriesManagement(ctx);
    }

    async showCategoryDetails(ctx, categoryId) {
        if (!(await this.checkAdminPermission(ctx))) return;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        const c = await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);
        if (!c) { await ctx.reply(language === 'ar' ? 'الفئة غير موجودة' : 'Category not found'); return; }
        const name = language === 'ar' ? (c.name_ar || '-') : (c.name_en || c.name_ar || '-');
        const status = c.is_active ? (language === 'ar' ? '✅ نشطة' : '✅ Active') : (language === 'ar' ? '❌ غير نشطة' : '❌ Inactive');
        const icon = c.icon || '🏷️';
        const msg = language === 'ar'
            ? `🏷️ تفاصيل الفئة\n\nالاسم: ${name}\nالأيقونة: ${icon}\nالترتيب: ${c.sort_order}\nالحالة: ${status}`
            : `🏷️ Category Details\n\nName: ${name}\nIcon: ${icon}\nOrder: ${c.sort_order}\nStatus: ${status}`;
        const kb = [
            [ { text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit', callback_data: `admin_edit_category_${c.id}` }, { text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete', callback_data: `admin_delete_category_${c.id}` } ],
            [ { text: c.is_active ? (language === 'ar' ? '🔴 تعطيل' : '🔴 Disable') : (language === 'ar' ? '🟢 تفعيل' : '🟢 Enable'), callback_data: `toggle_category_${c.id}` } ],
            [ { text: language === 'ar' ? '⬅️ رجوع' : '⬅️ Back', callback_data: 'admin_categories_management' } ]
        ];
        await ctx.reply(msg, { reply_markup: { inline_keyboard: kb } });
    }
}

module.exports = AdminHandler;
