const { Markup } = require('telegraf');

class Keyboard {
    // القائمة الرئيسية
    getMainMenuKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['🛒 Start Shopping', '🛍️ My Cart'],
                ['📋 My Orders', '🎁 Offers & Coupons'],
                ['🚚 Delivery Info', '📞 Contact Support'],
                ['⚙️ Settings', '🏪 Store Locations']
            ]).resize().persistent();
        }
        
        return Markup.keyboard([
            ['🛒 ابدأ التسوق', '🛍️ عربة التسوق'],
            ['📋 طلباتي', '🎁 العروض والخصومات'],
            ['🚚 معلومات التوصيل', '📞 خدمة العملاء'],
            ['⚙️ الإعدادات', '🏪 فروعنا']
        ]).resize().persistent();
    }

    // كيبورد الطلبات
    getOrdersKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['🔍 Order Details', '📊 Order Status'],
                ['📞 Contact Support', '⬅️ Back to Main Menu']
            ]).resize();
        }

        return Markup.keyboard([
            ['🔍 تفاصيل الطلب', '📊 حالة الطلب'],
            ['📞 خدمة العملاء', '⬅️ العودة للقائمة الرئيسية']
        ]).resize();
    }

    // كيبورد تفاصيل الطلب
    getOrderDetailsKeyboard(status, language = 'ar') {
        const buttons = [];

        if (language === 'en') {
            if (status === 'pending') {
                buttons.push(['❌ Cancel Order']);
            } else if (status === 'delivered') {
                buttons.push(['⭐ Rate Order']);
            }
            buttons.push(['📋 My Orders', '⬅️ Back to Main Menu']);
        } else {
            if (status === 'pending') {
                buttons.push(['❌ إلغاء الطلب']);
            } else if (status === 'delivered') {
                buttons.push(['⭐ تقييم الطلب']);
            }
            buttons.push(['📋 طلباتي', '⬅️ العودة للقائمة الرئيسية']);
        }

        return Markup.keyboard(buttons).resize();
    }

    // كيبورد طريقة التوصيل
    getDeliveryMethodKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['🚚 Home Delivery', '🏪 Store Pickup'],
                ['⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            ['🚚 توصيل للمنزل', '🏪 استلام من المحل'],
            ['⬅️ رجوع']
        ]).resize();
    }

    // كيبورد طريقة الدفع
    getPaymentMethodKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['💰 Cash on Delivery', '💳 Sham Cash'],
                ['⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            ['💰 الدفع نقداً', '💳 شام كاش'],
            ['⬅️ رجوع']
        ]).resize();
    }

    // كيبورد الموقع
    getLocationKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                [{ text: '📍 Share Current Location', request_location: true }],
                ['✍️ Enter Address Manually', '⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            [{ text: '📍 مشاركة الموقع الحالي', request_location: true }],
            ['✍️ إدخال العنوان يدوياً', '⬅️ رجوع']
        ]).resize();
    }

    // كيبورد رقم الهاتف
    getPhoneKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                [{ text: '📱 Share Phone Number', request_contact: true }],
                ['✍️ Enter Manually', '⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            [{ text: '📱 مشاركة رقم الهاتف', request_contact: true }],
            ['✍️ إدخال يدوي', '⬅️ رجوع']
        ]).resize();
    }

    // كيبورد الملاحظات
    getNotesKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['No notes', '⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            ['لا توجد ملاحظات', '⬅️ رجوع']
        ]).resize();
    }

    // كيبورد تأكيد الطلب
    getConfirmOrderKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['✅ Confirm Order', '❌ Cancel'],
                ['✏️ Edit Order', '⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            ['✅ تأكيد الطلب', '❌ إلغاء'],
            ['✏️ تعديل الطلب', '⬅️ رجوع']
        ]).resize();
    }

    // الإعدادات
    getSettingsKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['🌐 Language Settings', '📱 Phone Settings'],
                ['🔔 Notifications', '👤 Account Info'],
                ['🔒 Privacy Policy', '⬅️ Back to Main Menu']
            ]).resize();
        }

        return Markup.keyboard([
            ['🌐 إعدادات اللغة', '📱 إعدادات الهاتف'],
            ['🔔 الإشعارات', '👤 معلومات الحساب'],
            ['🔒 سياسة الخصوصية', '⬅️ العودة للقائمة الرئيسية']
        ]).resize();
    }

    // إعدادات اللغة
    getLanguageKeyboard() {
        return Markup.keyboard([
            ['🇸🇦 العربية', '🇺🇸 English'],
            ['⬅️ رجوع - Back']
        ]).resize();
    }

    // إعدادات الهاتف
    getPhoneSettingsKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                [{ text: '📱 Share New Number', request_contact: true }],
                ['⬅️ Back']
            ]).resize();
        }

        return Markup.keyboard([
            [{ text: '📱 مشاركة رقم جديد', request_contact: true }],
            ['⬅️ رجوع']
        ]).resize();
    }

    // إعدادات الإشعارات
    getNotificationSettingsKeyboard(settings, language = 'ar') {
        const getToggleText = (enabled, onText, offText) => {
            return enabled !== false ? `✅ ${onText}` : `❌ ${offText}`;
        };

        if (language === 'en') {
            return Markup.keyboard([
                [getToggleText(settings.orderUpdates, 'Order Updates', 'Order Updates')],
                [getToggleText(settings.promotions, 'Promotions', 'Promotions')],
                [getToggleText(settings.newProducts, 'New Products', 'New Products')],
                [getToggleText(settings.generalNews, 'General News', 'General News')],
                ['⬅️ Back to Settings']
            ]).resize();
        }

        return Markup.keyboard([
            [getToggleText(settings.orderUpdates, 'تحديثات الطلبات', 'تحديثات الطلبات')],
            [getToggleText(settings.promotions, 'العروض والتخفيضات', 'العروض والتخفيضات')],
            [getToggleText(settings.newProducts, 'المنتجات الجديدة', 'المنتجات الجديدة')],
            [getToggleText(settings.generalNews, 'الأخبار العامة', 'الأخبار العامة')],
            ['⬅️ رجوع للإعدادات']
        ]).resize();
    }

    // معلومات الحساب
    getAccountInfoKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['📊 Account Statistics'],
                ['⬅️ Back to Settings']
            ]).resize();
        }

        return Markup.keyboard([
            ['📊 إحصائيات الحساب'],
            ['⬅️ رجوع للإعدادات']
        ]).resize();
    }

    // تأكيد حذف الحساب
    getDeleteConfirmationKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['⚠️ Yes, Delete My Account', '❌ Cancel'],
                ['⬅️ Back to Account Info']
            ]).resize();
        }

        return Markup.keyboard([
            ['⚠️ نعم، احذف حسابي', '❌ إلغاء'],
            ['⬅️ رجوع لمعلومات الحساب']
        ]).resize();
    }

    // الرجوع
    getBackKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.keyboard([
                ['⬅️ Back to Settings']
            ]).resize();
        }

        return Markup.keyboard([
            ['⬅️ رجوع للإعدادات']
        ]).resize();
    }

    // إزالة لوحة المفاتيح
    removeKeyboard() {
        return Markup.removeKeyboard();
    }

    // أزرار مضمنة للطلبات
    getOrderInlineKeyboard(orderId, status, language = 'ar') {
        const buttons = [];

        if (language === 'en') {
            buttons.push([Markup.button.callback('📋 Details', `order_details_${orderId}`)]);
            
            if (status === 'pending') {
                buttons.push([Markup.button.callback('❌ Cancel', `cancel_order_${orderId}`)]);
            } else if (status === 'delivered') {
                buttons.push([Markup.button.callback('⭐ Rate', `rate_order_${orderId}`)]);
            }
        } else {
            buttons.push([Markup.button.callback('📋 التفاصيل', `order_details_${orderId}`)]);
            
            if (status === 'pending') {
                buttons.push([Markup.button.callback('❌ إلغاء', `cancel_order_${orderId}`)]);
            } else if (status === 'delivered') {
                buttons.push([Markup.button.callback('⭐ تقييم', `rate_order_${orderId}`)]);
            }
        }

        return Markup.inlineKeyboard(buttons);
    }

    // أزرار التنقل السريع
    getQuickActionsKeyboard(language = 'ar') {
        if (language === 'en') {
            return Markup.inlineKeyboard([
                [
                    Markup.button.callback('🛒 Shop', 'quick_shop'),
                    Markup.button.callback('📋 Orders', 'quick_orders')
                ],
                [
                    Markup.button.callback('🛍️ Cart', 'quick_cart'),
                    Markup.button.callback('⚙️ Settings', 'quick_settings')
                ]
            ]);
        }

        return Markup.inlineKeyboard([
            [
                Markup.button.callback('🛒 تسوق', 'quick_shop'),
                Markup.button.callback('📋 طلبات', 'quick_orders')
            ],
            [
                Markup.button.callback('🛍️ العربة', 'quick_cart'),
                Markup.button.callback('⚙️ إعدادات', 'quick_settings')
            ]
        ]);
    }
}

module.exports = { Keyboard };
