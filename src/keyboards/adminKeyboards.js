const { InlineKeyboard } = require('grammy');
const { Keyboard } = require('grammy');

class AdminKeyboard {
  // لوحة المفاتيح الرئيسية للإدارة (مضمنة)
  getAdminMainMenuKeyboard(language = 'ar') {
    const buttons = language === 'en' ?
      [
        [{ text: '📊 Dashboard', callback_data: 'admin_dashboard' }],
        [{ text: '📋 Orders Management', callback_data: 'admin_orders_management' }],
        [{ text: '🛍️ Products Management', callback_data: 'admin_products_management' }],
        [{ text: '👥 Users Management', callback_data: 'admin_users_management' }],
        [{ text: '📈 Sales Analytics', callback_data: 'admin_sales_analytics' }],
        [{ text: '📦 Inventory Management', callback_data: 'admin_inventory_management' }],
        [{ text: '🏪 Categories Management', callback_data: 'admin_categories_management' }],
        [{ text: '🔔 Notifications', callback_data: 'admin_notifications' }],
        [{ text: '🎟️ Coupons Management', callback_data: 'admin_coupons_management' }],
        [{ text: '🚪 Exit Admin Panel', callback_data: 'admin_exit_panel' }]
      ] :
      [
        [{ text: '📊 لوحة المعلومات', callback_data: 'admin_dashboard' }],
        [{ text: '📋 إدارة الطلبات', callback_data: 'admin_orders_management' }],
        [{ text: '🛍️ إدارة المنتجات', callback_data: 'admin_products_management' }],
        [{ text: '👥 إدارة المستخدمين', callback_data: 'admin_users_management' }],
        [{ text: '📈 تحليلات المبيعات', callback_data: 'admin_sales_analytics' }],
        [{ text: '📦 إدارة المخزون', callback_data: 'admin_inventory_management' }],
        [{ text: '🏪 إدارة الفئات', callback_data: 'admin_categories_management' }],
        [{ text: '🎟️ إدارة الكوبونات', callback_data: 'admin_coupons_management' }],
        [{ text: '🔔 الإشعارات', callback_data: 'admin_notifications' }],
        [{ text: '🚪 الخروج من لوحة الإدارة', callback_data: 'admin_exit_panel' }]
      ];

    return { reply_markup: { inline_keyboard: buttons } };
  }

    // لوحة إدارة الطلبات (أزرار مضمنة متوافقة مع Telegraf)
    getOrdersManagementKeyboard(language = 'ar') {
        const rows = language === 'en'
            ? [
                [{ text: '📋 All Orders', callback_data: 'orders_all_page_1' }],
                [
                  { text: '🔄 Pending', callback_data: 'orders_pending_page_1' },
                  { text: '✅ Confirmed', callback_data: 'orders_confirmed_page_1' }
                ],
                [
                  { text: '👨‍🍳 Preparing', callback_data: 'orders_preparing_page_1' },
                  { text: '🚚 Ready', callback_data: 'orders_ready_page_1' }
                ],
                [
                  { text: '📦 Delivered', callback_data: 'orders_delivered_page_1' },
                  { text: '❌ Cancelled', callback_data: 'orders_cancelled_page_1' }
                ],
                [{ text: '⬅️ Back to Admin Menu', callback_data: 'admin_dashboard' }]
              ]
            : [
                [{ text: '📋 جميع الطلبات', callback_data: 'orders_all_page_1' }],
                [
                  { text: '🔄 المعلقة', callback_data: 'orders_pending_page_1' },
                  { text: '✅ المؤكدة', callback_data: 'orders_confirmed_page_1' }
                ],
                [
                  { text: '👨‍🍳 قيد التحضير', callback_data: 'orders_preparing_page_1' },
                  { text: '🚚 جاهزة للتوصيل', callback_data: 'orders_ready_page_1' }
                ],
                [
                  { text: '📦 المسلمة', callback_data: 'orders_delivered_page_1' },
                  { text: '❌ الملغية', callback_data: 'orders_cancelled_page_1' }
                ],
                [{ text: '⬅️ رجوع للوحة المعلومات', callback_data: 'admin_dashboard' }]
              ];
        return { reply_markup: { inline_keyboard: rows } };
    }

    // لوحة إدارة المنتجات (محدثة لـ grammy)
    getProductsManagementKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('➕ Add New Product').text('✏️ Edit Product').row()
                .text('🗑️ Delete Product').text('👁️ View All Products').row()
                .text('🔄 Enable/Disable Product').text('📈 Product Analytics').row()
                .text('📷 Update Product Images').text('🏷️ Manage Prices').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('➕ إضافة منتج جديد').text('✏️ تعديل منتج').row()
                .text('🗑️ حذف منتج').text('👁️ عرض جميع المنتجات').row()
                .text('🔄 تفعيل/إلغاء تفعيل منتج').text('📈 تحليلات المنتجات').row()
                .text('📷 تحديث صور المنتج').text('🏷️ إدارة الأسعار').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // لوحة إدارة المستخدمين (محدثة لـ grammy)
    getUsersManagementKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('👥 All Users').text('🔍 Search User').row()
                .text('📊 User Statistics').text('🚫 Blocked Users').row()
                .text('👑 Admin Users').text('📈 Active Users').row()
                .text('🆕 New Users Today').text('📧 Send Broadcast').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('👥 جميع المستخدمين').text('🔍 البحث عن مستخدم').row()
                .text('📊 إحصائيات المستخدمين').text('🚫 المستخدمون المحظورون').row()
                .text('👑 المديرون').text('📈 المستخدمون النشطون').row()
                .text('🆕 المستخدمون الجدد اليوم').text('📧 إرسال رسالة جماعية').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // لوحة تحليلات المبيعات (محدثة لـ grammy)
    getSalesAnalyticsKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('📅 Daily Sales').text('📊 Weekly Sales').row()
                .text('📈 Monthly Sales').text('📉 Yearly Sales').row()
                .text('🏆 Top Products').text('💰 Revenue Report').row()
                .text('📋 Sales by Category').text('📊 Profit Analysis').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('📅 مبيعات يومية').text('📊 مبيعات أسبوعية').row()
                .text('📈 مبيعات شهرية').text('📉 مبيعات سنوية').row()
                .text('🏆 المنتجات الأكثر مبيعاً').text('💰 تقرير الإيرادات').row()
                .text('📋 المبيعات حسب الفئة').text('📊 تحليل الأرباح').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // لوحة إدارة المخزون (محدثة لـ grammy)
    getInventoryManagementKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('📦 Stock Levels').text('⚠️ Low Stock Items').row()
                .text('📈 Stock History').text('➕ Add Stock').row()
                .text('➖ Reduce Stock').text('🔔 Stock Alerts').row()
                .text('📊 Inventory Report').text('🔄 Reorder Items').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('📦 مستويات المخزون').text('⚠️ منتجات منخفضة المخزون').row()
                .text('📈 تاريخ المخزون').text('➕ إضافة مخزون').row()
                .text('➖ تقليل المخزون').text('🔔 تنبيهات المخزون').row()
                .text('📊 تقرير المخزون').text('🔄 إعادة طلب المنتجات').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // لوحة إدارة الفئات (محدثة لـ grammy)
    getCategoriesManagementKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('➕ Add Category').text('✏️ Edit Category').row()
                .text('🗑️ Delete Category').text('👁️ View Categories').row()
                .text('🔄 Enable/Disable Category').text('📊 Category Analytics').row()
                .text('🏷️ Manage Category Order').text('📷 Category Images').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('➕ إضافة فئة').text('✏️ تعديل فئة').row()
                .text('🗑️ حذف فئة').text('👁️ عرض الفئات').row()
                .text('🔄 تفعيل/إلغاء تفعيل فئة').text('📊 تحليلات الفئات').row()
                .text('🏷️ إدارة ترتيب الفئات').text('📷 صور الفئات').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // لوحة الإشعارات (محدثة لـ grammy)
    getNotificationsKeyboard(language = 'ar') {
        const keyboard = new Keyboard();
        
        if (language === 'en') {
            keyboard
                .text('🔔 New Order Alerts').text('📦 Low Stock Alerts').row()
                .text('💰 Sales Notifications').text('👥 User Activity').row()
                .text('⚙️ Notification Settings').text('📧 Broadcast Message').row()
                .text('📊 Notification History').text('🔕 Mute All').row()
                .text('⬅️ Back to Admin Menu');
        } else {
            keyboard
                .text('🔔 تنبيهات الطلبات الجديدة').text('📦 تنبيهات نقص المخزون').row()
                .text('💰 إشعارات المبيعات').text('👥 نشاط المستخدمين').row()
                .text('⚙️ إعدادات الإشعارات').text('📧 رسالة جماعية').row()
                .text('📊 تاريخ الإشعارات').text('🔕 كتم جميع الإشعارات').row()
                .text('⬅️ رجوع للقائمة الرئيسية');
        }
        
        return keyboard.resized();
    }

    // أزرار تحديث حالة الطلب
    getOrderStatusUpdateKeyboard(orderId, currentStatus, language = 'ar') {
        const statuses = {
            ar: {
                'pending': { text: '🔄 معلق', next: 'confirmed' },
                'confirmed': { text: '✅ مؤكد', next: 'preparing' },
                'preparing': { text: '👨‍🍳 قيد التحضير', next: 'ready' },
                'ready': { text: '🚚 جاهز للتوصيل', next: 'delivered' },
                'delivered': { text: '📦 تم التسليم', next: null },
                'cancelled': { text: '❌ ملغي', next: null }
            },
            en: {
                'pending': { text: '🔄 Pending', next: 'confirmed' },
                'confirmed': { text: '✅ Confirmed', next: 'preparing' },
                'preparing': { text: '👨‍🍳 Preparing', next: 'ready' },
                'ready': { text: '🚚 Ready for Delivery', next: 'delivered' },
                'delivered': { text: '📦 Delivered', next: null },
                'cancelled': { text: '❌ Cancelled', next: null }
            }
        };

        const buttons = [];
        const statusMap = statuses[language];

        // إضافة زر التحديث للحالة التالية
        if (statusMap[currentStatus]?.next) {
            const nextStatus = statusMap[currentStatus].next;
            buttons.push([
                Markup.button.callback(
                    `⬆️ ${statusMap[nextStatus].text}`,
                    `update_order_${orderId}_${nextStatus}`
                )
            ]);
        }

        // إضافة زر الإلغاء (إذا لم يكن الطلب ملغياً أو مسلماً)
        if (currentStatus !== 'cancelled' && currentStatus !== 'delivered') {
            buttons.push([
                Markup.button.callback(
                    language === 'ar' ? '❌ إلغاء الطلب' : '❌ Cancel Order',
                    `update_order_${orderId}_cancelled`
                )
            ]);
        }

        // أزرار إضافية
        buttons.push([
            Markup.button.callback(
                language === 'ar' ? '📋 تفاصيل الطلب' : '📋 Order Details',
                `admin_order_details_${orderId}`
            )
        ]);

        return Markup.inlineKeyboard(buttons);
    }

    // أزرار إدارة المنتج
    getProductManagementKeyboard(productId, isActive, language = 'ar') {
        // Return a plain Telegraf-compatible inline keyboard object
        const inline_keyboard = language === 'en'
          ? [
              [
                { text: '✏️ Edit', callback_data: `edit_product_${productId}` },
                { text: '📷 Images', callback_data: `product_images_${productId}` }
              ],
              [
                { text: isActive ? '🔴 Disable' : '🟢 Enable', callback_data: `toggle_product_${productId}` },
                { text: '🗑️ Delete', callback_data: `delete_product_${productId}` }
              ]
            ]
          : [
              [
                { text: '✏️ تعديل', callback_data: `edit_product_${productId}` },
                { text: '📷 الصور', callback_data: `product_images_${productId}` }
              ],
              [
                { text: isActive ? '🔴 إلغاء تفعيل' : '🟢 تفعيل', callback_data: `toggle_product_${productId}` },
                { text: '🗑️ حذف', callback_data: `delete_product_${productId}` }
              ]
            ];
        return { reply_markup: { inline_keyboard } };
    }

    // أزرار إدارة الكوبون
    getCouponManagementKeyboard(couponId, isActive, language = 'ar') {
        const keyboard = new InlineKeyboard();

        if (language === 'en') {
            keyboard
                .text('✏️ Edit', `admin_edit_coupon_${couponId}`)
                .text('🗑️ Delete', `admin_delete_coupon_${couponId}`).row();
            keyboard
                .text(
                    isActive ? '🔴 Disable' : '🟢 Enable',
                    `toggle_coupon_${couponId}`
                ).row();
            keyboard
                .text('⬅️ Back', `admin_coupon_details_${couponId}`);
        } else {
            keyboard
                .text('✏️ تعديل', `admin_edit_coupon_${couponId}`)
                .text('🗑️ حذف', `admin_delete_coupon_${couponId}`).row();
            keyboard
                .text(
                    isActive ? '🔴 إلغاء تفعيل' : '🟢 تفعيل',
                    `toggle_coupon_${couponId}`
                ).row();
            keyboard
                .text('⬅️ رجوع', `admin_coupon_details_${couponId}`);
        }

        return { reply_markup: keyboard };
    }

    // أزرار اختيار حقل التعديل للمنتج
    getEditProductFieldsKeyboard(productId, language = 'ar') {
        const keyboard = new InlineKeyboard();

        if (language === 'en') {
            keyboard.text('✏️ Name (AR)', `edit_product_field_${productId}_name`).row();
            keyboard.text('✏️ Name (EN)', `edit_product_field_${productId}_name_en`).row();
            keyboard.text('💰 Price', `edit_product_field_${productId}_price`).row();
            keyboard.text('📝 Description (AR)', `edit_product_field_${productId}_description`).row();
            keyboard.text('📝 Description (EN)', `edit_product_field_${productId}_description_en`).row();
            keyboard.text('🏷️ Category', `edit_product_field_${productId}_category`).row();
            keyboard.text('⬅️ Back', `admin_product_manage_${productId}`);
        } else {
            keyboard.text('✏️ الاسم (العربية)', `edit_product_field_${productId}_name`).row();
            keyboard.text('✏️ الاسم (الإنجليزية)', `edit_product_field_${productId}_name_en`).row();
            keyboard.text('💰 السعر', `edit_product_field_${productId}_price`).row();
            keyboard.text('📝 الوصف (العربية)', `edit_product_field_${productId}_description`).row();
            keyboard.text('📝 الوصف (الإنجليزية)', `edit_product_field_${productId}_description_en`).row();
            keyboard.text('🏷️ الفئة', `edit_product_field_${productId}_category`).row();
            keyboard.text('⬅️ رجوع', `admin_product_manage_${productId}`);
        }

        return { reply_markup: keyboard };
    }

    // أزرار إدارة المستخدم
    getUserManagementKeyboard(userId, isActive, isAdmin, language = 'ar') {
        const buttons = [];

        if (language === 'en') {
            buttons.push([
                Markup.button.callback(
                    isActive ? '🚫 Block' : '✅ Unblock',
                    `toggle_user_${userId}`
                ),
                Markup.button.callback('📊 Statistics', `user_stats_${userId}`)
            ]);
            
            if (!isAdmin) {
                buttons.push([
                    Markup.button.callback('👑 Make Admin', `make_admin_${userId}`)
                ]);
            }
        } else {
            buttons.push([
                Markup.button.callback(
                    isActive ? '🚫 حظر' : '✅ إلغاء حظر',
                    `toggle_user_${userId}`
                ),
                Markup.button.callback('📊 الإحصائيات', `user_stats_${userId}`)
            ]);
            
            if (!isAdmin) {
                buttons.push([
                    Markup.button.callback('👑 جعله مدير', `make_admin_${userId}`)
                ]);
            }
        }

        return Markup.inlineKeyboard(buttons);
    }

    // لوحة التأكيد
    getConfirmationKeyboard(action, itemId, language = 'ar') {
        if (language === 'en') {
            return Markup.inlineKeyboard([
                [
                    Markup.button.callback('✅ Confirm', `confirm_${action}_${itemId}`),
                    Markup.button.callback('❌ Cancel', `cancel_${action}_${itemId}`)
                ]
            ]);
        }
        
        return Markup.inlineKeyboard([
            [
                Markup.button.callback('✅ تأكيد', `confirm_${action}_${itemId}`),
                Markup.button.callback('❌ إلغاء', `cancel_${action}_${itemId}`)
            ]
        ]);
    }

    // لوحة الترقيم للقوائم الطويلة
    getPaginationKeyboard(currentPage, totalPages, baseCallback, language = 'ar') {
        const buttons = [];

        if (currentPage > 1) {
            buttons.push(Markup.button.callback(
                language === 'ar' ? '⬅️ السابق' : '⬅️ Previous',
                `${baseCallback}_${currentPage - 1}`
            ));
        }

        buttons.push(Markup.button.callback(
            `${currentPage}/${totalPages}`,
            'page_info'
        ));

        if (currentPage < totalPages) {
            buttons.push(Markup.button.callback(
                language === 'ar' ? '➡️ التالي' : '➡️ Next',
                `${baseCallback}_${currentPage + 1}`
            ));
        }

        return Markup.inlineKeyboard([buttons]);
    }
}

module.exports = AdminKeyboard;
