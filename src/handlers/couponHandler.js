const Coupon = require('../models/Coupon');
const User = require('../models/User');
const db = require('../database/database');

class CouponHandler {
    constructor() {
        this.adminKeyboard = require('../keyboards/adminKeyboards');
    }

    // عرض قائمة إدارة الكوبونات
    async showCouponsManagement(ctx) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        const message = language === 'ar' ?
            '🎟️ إدارة الكوبونات\n\nاختر العملية التي تريد تنفيذها:' :
            '🎟️ Coupons Management\n\nChoose the operation you want to perform:';

        const keyboard = {
            reply_markup: {
                inline_keyboard: [
                    [{
                        text: language === 'ar' ? '➕ إضافة كوبون جديد' : '➕ Add New Coupon',
                        callback_data: 'admin_add_coupon'
                    }],
                    [{
                        text: language === 'ar' ? '📦 عرض جميع الكوبونات' : '📦 View All Coupons',
                        callback_data: 'admin_view_all_coupons'
                    }],
                    [{
                        text: language === 'ar' ? '📅 الكوبونات منتهية الصلاحية' : '📅 Expired Coupons',
                        callback_data: 'admin_view_expired_coupons'
                    }],
                    [{
                        text: language === 'ar' ? '📊 الكوبونات قيد الاستخدام' : '📊 Coupons in Use',
                        callback_data: 'admin_view_used_coupons'
                    }],
                    [{
                        text: language === 'ar' ? '🔍 البحث عن كوبونات' : '🔍 Search Coupons',
                        callback_data: 'admin_search_coupons'
                    }],
                    [{
                        text: language === 'ar' ? ' العودة للوحة التحكم' : '🔙 Back to Admin Panel',
                        callback_data: 'admin_back_to_panel'
                    }]
                ]
            }
        };

        await ctx.reply(message, keyboard);
    }

    // بدء عملية البحث عن كوبونات
    async startSearchCoupons(ctx) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        ctx.session.couponSearch = {
            step: 'query'
        };

        const message = language === 'ar' ?
            '🔍 الرجاء إرسال نص البحث عن الكوبونات:' :
            '🔍 Please send the search text for coupons:';

        await ctx.reply(message);
    }

    // معالجة رسالة البحث عن كوبونات
    async handleCouponSearchMessage(ctx) {
        if (!ctx.session.couponSearch) return;

        const { step } = ctx.session.couponSearch;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        try {
            switch (step) {
                case 'query':
                    const query = ctx.message.text;
                    // البحث عن الكوبونات
                    await this.searchCoupons(ctx, query);
                    // حذف جلسة البحث
                    delete ctx.session.couponSearch;
                    break;
            }
        } catch (error) {
            console.error('خطأ في معالجة رسالة البحث عن الكوبونات:', error);
            await ctx.reply(language === 'ar' ?
                '❌ حدث خطأ أثناء البحث عن الكوبونات' :
                '❌ An error occurred while searching for coupons');
        }
    }

    // البحث عن كوبونات
    async searchCoupons(ctx, query, page = 1) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            const coupons = await db.all(
                `SELECT * FROM coupons
                 WHERE is_active = 1 AND (code LIKE ? OR description_ar LIKE ? OR description_en LIKE ?)
                 ORDER BY created_at DESC
                 LIMIT ? OFFSET ?`,
                [`%${query}%`, `%${query}%`, `%${query}%`, limit, offset]
            );
            
            const totalCount = await db.get(
                'SELECT COUNT(*) as count FROM coupons WHERE is_active = 1 AND (code LIKE ? OR description_ar LIKE ? OR description_en LIKE ?)',
                [`%${query}%`, `%${query}%`, `%${query}%`]
            );

            if (coupons.length === 0) {
                const messages = {
                    ar: '📦 لا توجد كوبونات تطابق بحثك',
                    en: '📦 No coupons match your search'
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ?
                `🎟️ نتائج البحث عن "${query}":\n\n` :
                `🎟️ Search results for "${query}":\n\n`;

            const inlineButtons = [];
            coupons.forEach((coupon, index) => {
                const formattedCoupon = Coupon.formatCouponInfo(coupon, language);
                const statusEmoji = coupon.is_active ? '✅' : '❌';
                const expiryText = formattedCoupon.expiryText;
                const usesText = formattedCoupon.usesText;

                message += language === 'ar' ?
                    `${offset + index + 1}. ${statusEmoji} ${coupon.code}
📝 الوصف: ${formattedCoupon.description.substring(0, 30)}...
💰 ${formattedCoupon.discountText}
📅 انتهاء الصلاحية: ${expiryText}
📊 الاستخدامات: ${usesText}
📅 تاريخ الإضافة: ${new Date(coupon.created_at).toLocaleDateString('ar-SY')}
` :
                    `${offset + index + 1}. ${statusEmoji} ${coupon.code}
📝 Description: ${formattedCoupon.description.substring(0, 30)}...
💰 ${formattedCoupon.discountText}
📅 Expiry: ${expiryText}
📊 Uses: ${usesText}
📅 Added: ${new Date(coupon.created_at).toLocaleDateString('en-US')}
`;

                // أزرار التعديل والحذف لكل كوبون
                inlineButtons.push([
                    {
                        text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit',
                        callback_data: `admin_edit_coupon_${coupon.id}`
                    },
                    {
                        text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete',
                        callback_data: `admin_delete_coupon_${coupon.id}`
                    }
                ]);
            });

            const totalPages = Math.ceil(totalCount.count / limit);

            // أزرار التنقل
            if (totalPages > 1) {
                const navButtons = [];
                if (page > 1) {
                    navButtons.push({
                        text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous',
                        callback_data: `admin_coupons_search_${query}_page_${page - 1}`
                    });
                }
                navButtons.push({
                    text: `${page}/${totalPages}`,
                    callback_data: 'page_info'
                });
                if (page < totalPages) {
                    navButtons.push({
                        text: language === 'ar' ? '➡️ التالي' : '➡️ Next',
                        callback_data: `admin_coupons_search_${query}_page_${page + 1}`
                    });
                }
                inlineButtons.push(navButtons);
            }

            // زر إضافة كوبون جديد
            inlineButtons.push([{
                text: language === 'ar' ? '➕ إضافة كوبون جديد' : '➕ Add New Coupon',
                callback_data: 'admin_add_coupon'
            }]);

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

        } catch (error) {
            console.error('خطأ في البحث عن الكوبونات:', error);
            await ctx.reply('❌ خطأ في البحث عن الكوبونات');
        }
    }

    // عرض جميع الكوبونات للمدير
    async showAllCoupons(ctx, page = 1, showExpired = false, showUsed = false, searchQuery = null) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            let coupons, totalCount;
            if (searchQuery) {
                // البحث عن كوبونات
                coupons = await db.all(
                    `SELECT * FROM coupons
                     WHERE is_active = 1 AND (code LIKE ? OR description_ar LIKE ? OR description_en LIKE ?)
                     ORDER BY created_at DESC
                     LIMIT ? OFFSET ?`,
                    [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`, limit, offset]
                );
                totalCount = await db.get(
                    'SELECT COUNT(*) as count FROM coupons WHERE is_active = 1 AND (code LIKE ? OR description_ar LIKE ? OR description_en LIKE ?)',
                    [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`]
                );
            } else if (showExpired) {
                // عرض الكوبونات منتهية الصلاحية
                coupons = await db.all(
                    `SELECT * FROM coupons
                     WHERE is_active = 1 AND expires_at < datetime('now')
                     ORDER BY created_at DESC
                     LIMIT ? OFFSET ?`,
                    [limit, offset]
                );
                totalCount = await db.get(
                    'SELECT COUNT(*) as count FROM coupons WHERE is_active = 1 AND expires_at < datetime("now")'
                );
            } else if (showUsed) {
                // عرض الكوبونات قيد الاستخدام
                coupons = await db.all(
                    `SELECT c.*, COUNT(cu.id) as usage_count FROM coupons c
                     LEFT JOIN coupon_usage cu ON c.id = cu.coupon_id
                     WHERE c.is_active = 1
                     GROUP BY c.id
                     HAVING usage_count > 0
                     ORDER BY usage_count DESC
                     LIMIT ? OFFSET ?`,
                    [limit, offset]
                );
                totalCount = await db.get(
                    `SELECT COUNT(*) as count FROM (
                        SELECT c.id FROM coupons c
                        LEFT JOIN coupon_usage cu ON c.id = cu.coupon_id
                        WHERE c.is_active = 1
                        GROUP BY c.id
                        HAVING COUNT(cu.id) > 0
                    )`
                );
            } else {
                // عرض جميع الكوبونات النشطة
                coupons = await Coupon.getAll(limit, offset);
                totalCount = await db.get('SELECT COUNT(*) as count FROM coupons WHERE is_active = 1');
            }

            if (coupons.length === 0) {
                const messages = {
                    ar: searchQuery ?
                        '📦 لا توجد كوبونات تطابق بحثك' :
                        (showExpired ?
                            '📦 لا توجد كوبونات منتهية الصلاحية' :
                            (showUsed ? '📦 لا توجد كوبونات قيد الاستخدام' : '📦 لا توجد كوبونات حالياً')),
                    en: searchQuery ?
                        '📦 No coupons match your search' :
                        (showExpired ?
                            '📦 No expired coupons' :
                            (showUsed ? '📦 No coupons in use' : '📦 No coupons available currently'))
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ?
                (searchQuery ?
                    `🎟️ نتائج البحث عن "${searchQuery}":\n\n` :
                    (showExpired ? '🎟️ الكوبونات منتهية الصلاحية:\n\n' :
                     (showUsed ? '🎟️ الكوبونات قيد الاستخدام:\n\n' : '🎟️ جميع الكوبونات:\n\n'))) :
                (searchQuery ?
                    `🎟️ Search results for "${searchQuery}":\n\n` :
                    (showExpired ? '🎟️ Expired Coupons:\n\n' :
                     (showUsed ? '🎟️ Coupons in Use:\n\n' : '🎟️ All Coupons:\n\n')));

            const inlineButtons = [];
            coupons.forEach((coupon, index) => {
                const formattedCoupon = Coupon.formatCouponInfo(coupon, language);
                const statusEmoji = coupon.is_active ? '✅' : '❌';
                const expiryText = formattedCoupon.expiryText;
                const usesText = formattedCoupon.usesText;
                // الحصول على عدد الاستخدامات الفعلية
                const usageCount = coupon.usage_count || coupon.used_count || 0;

                message += language === 'ar' ?
                    `${offset + index + 1}. ${statusEmoji} ${coupon.code}
📝 الوصف: ${formattedCoupon.description.substring(0, 30)}...
💰 ${formattedCoupon.discountText}
📅 انتهاء الصلاحية: ${expiryText}
📊 الاستخدامات: ${usesText}${showUsed ? ` (${usageCount})` : ''}
📅 تاريخ الإضافة: ${new Date(coupon.created_at).toLocaleDateString('ar-SY')}
` :
                    `${offset + index + 1}. ${statusEmoji} ${coupon.code}
📝 Description: ${formattedCoupon.description.substring(0, 30)}...
💰 ${formattedCoupon.discountText}
📅 Expiry: ${expiryText}
📊 Uses: ${usesText}${showUsed ? ` (${usageCount})` : ''}
📅 Added: ${new Date(coupon.created_at).toLocaleDateString('en-US')}
`;

                // أزرار التعديل والحذف لكل كوبون
                inlineButtons.push([
                    {
                        text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit',
                        callback_data: `admin_edit_coupon_${coupon.id}`
                    },
                    {
                        text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete',
                        callback_data: `admin_delete_coupon_${coupon.id}`
                    }
                ]);
            });

            const totalPages = Math.ceil(totalCount.count / limit);

            // أزرار التنقل
            if (totalPages > 1) {
                const navButtons = [];
                if (page > 1) {
                    navButtons.push({
                        text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous',
                        callback_data: searchQuery ?
                            `admin_coupons_search_${searchQuery}_page_${page - 1}` :
                            `admin_coupons_page_${page - 1}${showExpired ? '_expired' : (showUsed ? '_used' : '')}`
                    });
                }
                navButtons.push({
                    text: `${page}/${totalPages}`,
                    callback_data: 'page_info'
                });
                if (page < totalPages) {
                    navButtons.push({
                        text: language === 'ar' ? '➡️ التالي' : '➡️ Next',
                        callback_data: searchQuery ?
                            `admin_coupons_search_${searchQuery}_page_${page + 1}` :
                            `admin_coupons_page_${page + 1}${showExpired ? '_expired' : (showUsed ? '_used' : '')}`
                    });
                }
                inlineButtons.push(navButtons);
            }

            // زر إضافة كوبون جديد
            inlineButtons.push([{
                text: language === 'ar' ? '➕ إضافة كوبون جديد' : '➕ Add New Coupon',
                callback_data: 'admin_add_coupon'
            }]);

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

        } catch (error) {
            console.error('خطأ في عرض الكوبونات:', error);
            await ctx.reply('❌ خطأ في تحميل الكوبونات');
        }
    }

    // بدء عملية إضافة كوبون جديد
    async startAddCoupon(ctx) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        ctx.session.couponCreation = {
            step: 'code',
            data: {}
        };

        const message = language === 'ar' ?
            '🚀 بدء إضافة كوبون جديد. الرجاء إرسال رمز الكوبون:' :
            '🚀 Starting to add a new coupon. Please send the coupon code:';

        await ctx.reply(message);
    }

    // معالجة رسالة إضافة الكوبون
    async handleCouponMessage(ctx) {
        if (!ctx.session.couponCreation) return;

        const { step, data } = ctx.session.couponCreation;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        try {
            switch (step) {
                case 'code':
                    data.code = ctx.message.text;
                    ctx.session.couponCreation.step = 'description';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف الكوبون (أو إرسال /skip للتخطي):' :
                        '📝 Please send the coupon description (or send /skip to skip):');
                    break;

                case 'description':
                    if (ctx.message.text !== '/skip') {
                        data.description = ctx.message.text;
                    }
                    ctx.session.couponCreation.step = 'discount_type';
                    await ctx.reply(language === 'ar' ?
                        '💰 نوع الخصم:\n1. نسبة مئوية\n2. قيمة ثابتة' :
                        '💰 Discount type:\n1. Percentage\n2. Fixed value');
                    break;

                case 'discount_type':
                    const discountType = ctx.message.text;
                    if (discountType === '1' || discountType === 'نسبة مئوية') {
                        data.discount_type = 'percentage';
                    } else if (discountType === '2' || discountType === 'قيمة ثابتة') {
                        data.discount_type = 'fixed';
                    } else {
                        await ctx.reply(language === 'ar' ?
                            '❌ نوع خصم غير صالح. الرجاء إرسال 1 أو 2:' :
                            '❌ Invalid discount type. Please send 1 or 2:');
                        return;
                    }
                    ctx.session.couponCreation.step = 'discount_value';
                    await ctx.reply(language === 'ar' ?
                        '💰 الرجاء إرسال قيمة الخصم:' :
                        '💰 Please send the discount value:');
                    break;

                case 'discount_value':
                    const discountValue = parseFloat(ctx.message.text);
                    if (isNaN(discountValue) || discountValue <= 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ قيمة خصم غير صالحة. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid discount value. Please send a valid value:');
                        return;
                    }
                    data.discount_value = discountValue;
                    ctx.session.couponCreation.step = 'min_order_amount';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الحد الأدنى لطلب الكوبون (اختياري):' :
                        '🔻 Minimum order amount (optional):');
                    break;

                case 'min_order_amount':
                    const minOrderAmount = parseFloat(ctx.message.text);
                    if (isNaN(minOrderAmount) || minOrderAmount < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أدنى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid minimum value. Please send a valid value:');
                        return;
                    }
                    data.min_order_amount = minOrderAmount;
                    ctx.session.couponCreation.step = 'max_uses';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الحد الأقصى للاستخدام (اختياري):' :
                        '🔻 Maximum uses (optional):');
                    break;

                case 'max_uses':
                    const maxUses = parseInt(ctx.message.text);
                    if (isNaN(maxUses) || maxUses < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أقصى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid maximum value. Please send a valid value:');
                        return;
                    }
                    data.max_uses = maxUses;
                    ctx.session.couponCreation.step = 'expires_at';
                    await ctx.reply(language === 'ar' ?
                        '📅 تاريخ انتهاء الصلاحية (اختياري) - بصيغة YYYY-MM-DD:' :
                        '📅 Expiry date (optional) - in YYYY-MM-DD format:');
                    break;

                case 'expires_at':
                    const expiryDate = ctx.message.text;
                    if (expiryDate !== '/skip') {
                        const date = new Date(expiryDate);
                        if (isNaN(date.getTime())) {
                            await ctx.reply(language === 'ar' ?
                                '❌ تاريخ غير صالح. الرجاء إرسال تاريخ بصيغة YYYY-MM-DD:' :
                                '❌ Invalid date. Please send date in YYYY-MM-DD format:');
                            return;
                        }
                        data.expires_at = expiryDate;
                    }
                    // إضافة الكوبون إلى قاعدة البيانات
                    const result = await Coupon.create(data);
                    
                    await ctx.reply(language === 'ar' ?
                        '✅ تمت إضافة الكوبون بنجاح!' :
                        '✅ Coupon added successfully!');
                    
                    // حذف جلسة الإضافة
                    delete ctx.session.couponCreation;
                    
                    // عرض تفاصيل الكوبون المضاف
                    await this.showCouponDetails(ctx, result.id);
                    break;
            }
        } catch (error) {
            console.error('خطأ في معالجة رسالة إضافة الكوبون:', error);
            await ctx.reply(language === 'ar' ?
                '❌ حدث خطأ أثناء إضافة الكوبون' :
                '❌ An error occurred while adding the coupon');
        }
    }

    // عرض تفاصيل كوبون محدد
    async showCouponDetails(ctx, couponId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            const coupon = await Coupon.findById(couponId);
            if (!coupon) {
                const messages = {
                    ar: 'الكوبون غير موجود',
                    en: 'Coupon not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const formattedCoupon = Coupon.formatCouponInfo(coupon, language);
            const statusText = formattedCoupon.statusText;
            const expiryText = formattedCoupon.expiryText;
            const usesText = formattedCoupon.usesText;

            const message = language === 'ar' ?
                `🎟️ تفاصيل الكوبون
                
📝 الرمز: ${coupon.code}
📝 الوصف: ${formattedCoupon.description}
💰 نوع الخصم: ${coupon.discount_type === 'percentage' ? 'نسبة مئوية' : 'قيمة ثابتة'}
💰 قيمة الخصم: ${formattedCoupon.discountValue}
🔻 الحد الأدنى للطلب: ${coupon.min_order_amount} ل.س
🔻 الحد الأقصى للاستخدام: ${usesText}
📅 تاريخ انتهاء الصلاحية: ${expiryText}
📊 عدد الاستخدامات: ${coupon.used_count}
📅 تاريخ الإضافة: ${new Date(coupon.created_at).toLocaleString('ar-SY')}` :
                `🎟️ Coupon Details
                
📝 Code: ${coupon.code}
📝 Description: ${formattedCoupon.description}
💰 Discount Type: ${coupon.discount_type === 'percentage' ? 'Percentage' : 'Fixed Value'}
💰 Discount Value: ${formattedCoupon.discountValue}
🔻 Minimum Order Amount: ${coupon.min_order_amount} SYP
🔻 Maximum Uses: ${usesText}
📅 Expiry Date: ${expiryText}
📊 Uses Count: ${coupon.used_count}
📅 Created: ${new Date(coupon.created_at).toLocaleString('en-US')}`;

            const keyboard = this.adminKeyboard.getCouponManagementKeyboard(couponId, coupon.is_active, language);

            await ctx.reply(message, keyboard);

        } catch (error) {
            console.error('خطأ في عرض تفاصيل الكوبون:', error);
            await ctx.reply('❌ خطأ في تحميل تفاصيل الكوبون');
        }
    }

    // بدء تعديل كوبون
    async startEditCoupon(ctx, couponId) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        // الحصول على معلومات الكوبون
        const coupon = await Coupon.findById(couponId);
        if (!coupon) {
            const messages = {
                ar: 'الكوبون غير موجود',
                en: 'Coupon not found'
            };
            await ctx.reply(messages[language]);
            return;
        }

        ctx.session.couponEditing = {
            step: 'field_selection',
            couponId: couponId,
            data: coupon
        };

        const message = language === 'ar' ?
            `✏️ تعديل الكوبون "${coupon.code}"
اختر الحقل الذي تريد تعديله:` :
            `✏️ Editing Coupon "${coupon.code}"
Choose the field you want to edit:`;

        const keyboard = {
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: language === 'ar' ? '📝 الرمز' : '📝 Code', callback_data: 'edit_coupon_field_code' },
                        { text: language === 'ar' ? '📄 الوصف' : '📄 Description', callback_data: 'edit_coupon_field_description' }
                    ],
                    [
                        { text: language === 'ar' ? '💰 نوع الخصم' : '💰 Discount Type', callback_data: 'edit_coupon_field_discount_type' },
                        { text: language === 'ar' ? '💰 قيمة الخصم' : '💰 Discount Value', callback_data: 'edit_coupon_field_discount_value' }
                    ],
                    [
                        { text: language === 'ar' ? '🔻 الحد الأدنى للطلب' : '🔻 Minimum Order Amount', callback_data: 'edit_coupon_field_min_order_amount' },
                        { text: language === 'ar' ? '🔻 الحد الأقصى للاستخدام' : '🔻 Maximum Uses', callback_data: 'edit_coupon_field_max_uses' }
                    ],
                    [
                        { text: language === 'ar' ? '📅 تاريخ انتهاء الصلاحية' : '📅 Expiry Date', callback_data: 'edit_coupon_field_expires_at' },
                        { text: language === 'ar' ? '🔙 العودة' : '🔙 Back', callback_data: `admin_coupon_details_${couponId}` }
                    ]
                ]
            }
        };

        await ctx.reply(message, keyboard);
    }

    // تفعيل/إلغاء تفعيل كوبون
    async toggleCouponStatus(ctx, couponId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على حالة الكوبون الحالية
            const coupon = await Coupon.findById(couponId);
            if (!coupon) {
                const messages = {
                    ar: 'الكوبون غير موجود',
                    en: 'Coupon not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const newStatus = coupon.is_active ? 0 : 1;

            // تحديث الحالة
            await Coupon.update(couponId, { is_active: newStatus });

            const messages = {
                ar: newStatus ?
                    '✅ تم تفعيل الكوبون بنجاح' :
                    '❌ تم إلغاء تفعيل الكوبون بنجاح',
                en: newStatus ?
                    '✅ Coupon activated successfully' :
                    '❌ Coupon deactivated successfully'
            };

            await ctx.reply(messages[language]);

            // عرض تفاصيل الكوبون المحدثة
            await this.showCouponDetails(ctx, couponId);

        } catch (error) {
            console.error('خطأ في تغيير حالة الكوبون:', error);
            await ctx.reply('❌ خطأ في تحديث حالة الكوبون');
        }
    }

    // حذف كوبون
    async deleteCoupon(ctx, couponId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على معلومات الكوبون
            const coupon = await Coupon.findById(couponId);
            if (!coupon) {
                const messages = {
                    ar: 'الكوبون غير موجود',
                    en: 'Coupon not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            // حذف الكوبون (تحديث الحالة إلى غير نشط)
            await Coupon.update(couponId, { is_active: 0 });

            const messages = {
                ar: `🗑️ تم حذف الكوبون "${coupon.code}" بنجاح`,
                en: `🗑️ Coupon "${coupon.code}" has been deleted successfully`
            };

            await ctx.reply(messages[language]);

            // العودة لقائمة الكوبونات
            await this.showCouponsManagement(ctx);

        } catch (error) {
            console.error('خطأ في حذف الكوبون:', error);
            await ctx.reply('❌ خطأ في حذف الكوبون');
        }
    }

    // معالج اختيار حقل التعديل للكوبون
    async handleEditCouponFieldSelection(ctx, field) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        ctx.session.couponEditing = {
            step: field,
            couponId: ctx.session.couponEditing?.couponId,
            data: ctx.session.couponEditing?.data || {}
        };

        switch (field) {
            case 'code':
                await ctx.reply(language === 'ar' ?
                    '📝 الرجاء إرسال الرمز الجديد للكوبون:' :
                    '📝 Please send the new coupon code:');
                break;

            case 'description':
                await ctx.reply(language === 'ar' ?
                    '📄 الرجاء إرسال الوصف الجديد للكوبون:' :
                    '📄 Please send the new coupon description:');
                break;

            case 'discount_type':
                await ctx.reply(language === 'ar' ?
                    '💰 نوع الخصم الجديد:\n1. نسبة مئوية\n2. قيمة ثابتة' :
                    '💰 New discount type:\n1. Percentage\n2. Fixed value');
                break;

            case 'discount_value':
                await ctx.reply(language === 'ar' ?
                    '💰 الرجاء إرسال قيمة الخصم الجديدة:' :
                    '💰 Please send the new discount value:');
                break;

            case 'min_order_amount':
                await ctx.reply(language === 'ar' ?
                    '🔻 الحد الأدنى الجديد لطلب الكوبون:' :
                    '🔻 New minimum order amount:');
                break;

            case 'max_uses':
                await ctx.reply(language === 'ar' ?
                    '🔻 الحد الأقصى الجديد للاستخدام:' :
                    '🔻 New maximum uses:');
                break;

            case 'expires_at':
                await ctx.reply(language === 'ar' ?
                    '📅 تاريخ انتهاء الصلاحية الجديد (YYYY-MM-DD):' :
                    '📅 New expiry date (YYYY-MM-DD):');
                break;
        }
    }

    // معالجة رسالة تعديل الكوبون
    async handleCouponEditMessage(ctx) {
        if (!ctx.session.couponEditing) return;

        const { step, couponId, data } = ctx.session.couponEditing;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        try {
            switch (step) {
                case 'code':
                    data.code = ctx.message.text;
                    ctx.session.couponEditing.step = 'description';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف الكوبون (أو إرسال /skip للتخطي):' :
                        '📝 Please send the coupon description (or send /skip to skip):');
                    break;

                case 'description':
                    if (ctx.message.text !== '/skip') {
                        data.description = ctx.message.text;
                    }
                    ctx.session.couponEditing.step = 'discount_type';
                    await ctx.reply(language === 'ar' ?
                        '💰 نوع الخصم:\n1. نسبة مئوية\n2. قيمة ثابتة' :
                        '💰 Discount type:\n1. Percentage\n2. Fixed value');
                    break;

                case 'discount_type':
                    const discountType = ctx.message.text;
                    if (discountType === '1' || discountType === 'نسبة مئوية') {
                        data.discount_type = 'percentage';
                    } else if (discountType === '2' || discountType === 'قيمة ثابتة') {
                        data.discount_type = 'fixed';
                    } else {
                        await ctx.reply(language === 'ar' ?
                            '❌ نوع خصم غير صالح. الرجاء إرسال 1 أو 2:' :
                            '❌ Invalid discount type. Please send 1 or 2:');
                        return;
                    }
                    ctx.session.couponEditing.step = 'discount_value';
                    await ctx.reply(language === 'ar' ?
                        '💰 الرجاء إرسال قيمة الخصم:' :
                        '💰 Please send the discount value:');
                    break;

                case 'discount_value':
                    const discountValue = parseFloat(ctx.message.text);
                    if (isNaN(discountValue) || discountValue <= 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ قيمة خصم غير صالحة. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid discount value. Please send a valid value:');
                        return;
                    }
                    data.discount_value = discountValue;
                    ctx.session.couponEditing.step = 'min_order_amount';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الحد الأدنى لطلب الكوبون (اختياري):' :
                        '🔻 Minimum order amount (optional):');
                    break;

                case 'min_order_amount':
                    const minOrderAmount = parseFloat(ctx.message.text);
                    if (isNaN(minOrderAmount) || minOrderAmount < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أدنى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid minimum value. Please send a valid value:');
                        return;
                    }
                    data.min_order_amount = minOrderAmount;
                    ctx.session.couponEditing.step = 'max_uses';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الحد الأقصى للاستخدام (اختياري):' :
                        '🔻 Maximum uses (optional):');
                    break;

                case 'max_uses':
                    const maxUses = parseInt(ctx.message.text);
                    if (isNaN(maxUses) || maxUses < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أقصى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid maximum value. Please send a valid value:');
                        return;
                    }
                    data.max_uses = maxUses;
                    ctx.session.couponEditing.step = 'expires_at';
                    await ctx.reply(language === 'ar' ?
                        '📅 تاريخ انتهاء الصلاحية (اختياري) - بصيغة YYYY-MM-DD:' :
                        '📅 Expiry date (optional) - in YYYY-MM-DD format:');
                    break;

                case 'expires_at':
                    const expiryDate = ctx.message.text;
                    if (expiryDate !== '/skip') {
                        const date = new Date(expiryDate);
                        if (isNaN(date.getTime())) {
                            await ctx.reply(language === 'ar' ?
                                '❌ تاريخ غير صالح. الرجاء إرسال تاريخ بصيغة YYYY-MM-DD:' :
                                '❌ Invalid date. Please send date in YYYY-MM-DD format:');
                            return;
                        }
                        data.expires_at = expiryDate;
                    }
                    // تحديث الكوبون في قاعدة البيانات
                    await Coupon.update(couponId, data);
                    
                    await ctx.reply(language === 'ar' ?
                        '✅ تم تحديث الكوبون بنجاح!' :
                        '✅ Coupon updated successfully!');
                    
                    // حذف جلسة التعديل
                    delete ctx.session.couponEditing;
                    
                    // عرض تفاصيل الكوبون المحدث
                    await this.showCouponDetails(ctx, couponId);
                    break;
            }
        } catch (error) {
            console.error('خطأ في معالجة رسالة تعديل الكوبون:', error);
            await ctx.reply(language === 'ar' ?
                '❌ حدث خطأ أثناء تعديل الكوبون' :
                '❌ An error occurred while editing the coupon');
        }
    }

    // معالج الأوامر الصوتية والنصوص للكوبونات
    async handleCouponCommand(ctx, command) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';
        
        switch (command) {
            case 'إدارة الكوبونات':
            case 'coupons_management':
                await this.showCouponsManagement(ctx);
                break;
            case 'عرض جميع الكوبونات':
            case 'view_all_coupons':
                await this.showAllCoupons(ctx);
                break;
            case 'عرض الكوبونات منتهية الصلاحية':
            case 'view_expired_coupons':
                await this.showAllCoupons(ctx, 1, true);
                break;
            case 'عرض الكوبونات قيد الاستخدام':
            case 'view_used_coupons':
                await this.showAllCoupons(ctx, 1, false, true);
                break;
            default:
                await this.showCouponsManagement(ctx);
                break;
        }
    }

    // عرض الكوبونات منتهية الصلاحية
    async showExpiredCoupons(ctx) {
        await this.showAllCoupons(ctx, 1, true);
    }

    // عرض الكوبونات قيد الاستخدام
    async showActiveCoupons(ctx) {
        await this.showAllCoupons(ctx, 1, false, true);
    }

    // معالج الأزرار المضمنة للكوبونات
    async handleCouponCallback(ctx) {
        const callbackData = ctx.callbackQuery.data;

        if (callbackData.startsWith('admin_category_products_')) {
            const categoryId = callbackData.replace('admin_category_products_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('admin_product_manage_')) {
            const productId = callbackData.replace('admin_product_manage_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('toggle_product_')) {
            const productId = callbackData.replace('toggle_product_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('admin_delete_product_') || callbackData.startsWith('delete_product_')) {
            const productId = callbackData.replace('admin_delete_product_', '').replace('delete_product_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('admin_edit_product_') || callbackData.startsWith('edit_product_')) {
            const productId = callbackData.replace('admin_edit_product_', '').replace('edit_product_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('admin_products_page_')) {
            const page = parseInt(callbackData.replace('admin_products_page_', ''));
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData === 'admin_add_product') {
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData.startsWith('admin_add_product_to_category_') || callbackData.startsWith('add_product_category_')) {
            const categoryId = callbackData.replace('admin_add_product_to_category_', '').replace('add_product_category_', '');
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData === 'admin_view_all_products') {
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData === 'admin_low_stock_products') {
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData === 'admin_back_to_products_management') {
            // هذا سيتم التعامل معه في ملف adminProductsHandler.js
        } else if (callbackData === 'admin_add_coupon') {
            await this.startAddCoupon(ctx);
        } else if (callbackData === 'admin_view_all_coupons') {
            await this.showAllCoupons(ctx);
        } else if (callbackData === 'admin_view_expired_coupons') {
            await this.showAllCoupons(ctx, 1, true);
        } else if (callbackData === 'admin_view_used_coupons') {
            await this.showAllCoupons(ctx, 1, false, true);
        } else if (callbackData.startsWith('admin_coupons_search_')) {
            const parts = callbackData.split('_');
            const query = parts[3];
            const page = parseInt(parts[5]) || 1;
            await this.showAllCoupons(ctx, page, false, false, query);
        } else if (callbackData.startsWith('admin_coupon_details_')) {
            const couponId = callbackData.replace('admin_coupon_details_', '');
            await this.showCouponDetails(ctx, couponId);
        } else if (callbackData.startsWith('toggle_coupon_')) {
            const couponId = callbackData.replace('toggle_coupon_', '');
            await this.toggleCouponStatus(ctx, couponId);
        } else if (callbackData.startsWith('admin_delete_coupon_')) {
            const couponId = callbackData.replace('admin_delete_coupon_', '');
            await this.deleteCoupon(ctx, couponId);
        } else if (callbackData.startsWith('admin_coupons_page_')) {
            const parts = callbackData.split('_');
            const page = parseInt(parts[3]);
            const type = parts[4] || '';
            
            if (type === 'expired') {
                await this.showAllCoupons(ctx, page, true);
            } else if (type === 'used') {
                await this.showAllCoupons(ctx, page, false, true);
            } else {
                await this.showAllCoupons(ctx, page);
            }
        } else if (callbackData.startsWith('admin_edit_coupon_')) {
            const couponId = callbackData.replace('admin_edit_coupon_', '');
            await this.startEditCoupon(ctx, couponId);
        } else if (callbackData.startsWith('edit_coupon_field_')) {
            const field = callbackData.replace('edit_coupon_field_', '');
            await this.handleEditCouponFieldSelection(ctx, field);
        }
    }
}

module.exports = new CouponHandler();
