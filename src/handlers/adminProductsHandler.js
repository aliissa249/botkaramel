const db = require('../database/database');
const AdminKeyboard = require('../keyboards/adminKeyboards');
const User = require('../models/User');

class AdminProductsHandler {
    constructor() {
        this.adminKeyboard = new AdminKeyboard();
    }

    // عرض قائمة إدارة المنتجات
    async showProductsManagement(ctx) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        // الحصول على الفئات
        const categories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');

        let message = language === 'ar' ?
            '🛍️ إدارة المنتجات\n\nاختر الفئة التي تريد إدارتها:' :
            '🛍️ Products Management\n\nChoose the category you want to manage:';

        // إنشاء أزرار الفئات
        const categoryButtons = categories.map(category => {
            const categoryName = language === 'ar' ? category.name_ar : category.name_en;
            return [{
                text: `${category.icon || '🏷️'} ${categoryName}`,
                callback_data: `admin_category_products_${category.id}`
            }];
        });

        // إضافة أزرار العمليات العامة
        const generalButtons = [
            [{
                text: language === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product',
                callback_data: 'admin_add_product'
            }],
            [{
                text: language === 'ar' ? '📦 عرض جميع المنتجات' : '📦 View All Products',
                callback_data: 'admin_view_all_products'
            }],
            [{
                text: language === 'ar' ? '⚠️ المنتجات منخفضة المخزون' : '⚠️ Low Stock Products',
                callback_data: 'admin_low_stock_products'
            }],
            [{
                text: language === 'ar' ? '🔙 العودة للوحة التحكم' : '🔙 Back to Admin Panel',
                callback_data: 'admin_back_to_panel'
            }]
        ];

        const inlineKeyboard = [...categoryButtons, ...generalButtons];

        await ctx.reply(message, {
            reply_markup: {
                inline_keyboard: inlineKeyboard
            }
        });
    }

    // عرض جميع المنتجات للمدير
    async showAllProducts(ctx, page = 1) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';
            const limit = 10;
            const offset = (page - 1) * limit;

            const products = await db.all(`
                SELECT
                    p.*,
                    c.name_ar as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.is_active = 1
                ORDER BY p.created_at DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            const totalCount = await db.get('SELECT COUNT(*) as count FROM products WHERE is_active = 1');

            if (products.length === 0) {
                const messages = {
                    ar: '📦 لا توجد منتجات حالياً',
                    en: '📦 No products available currently'
                };
                await ctx.reply(messages[language]);
                return;
            }

            // رسالة رأسية مع الترقيم وإضا��ة منتج جديد
            const totalPages = Math.ceil(totalCount.count / limit);
            const header = language === 'ar' ? `🛍️ جميع المنتجات - الصفحة ${page}/${totalPages}` : `🛍️ All Products - Page ${page}/${totalPages}`;

            const headerKeyboard = [];
            const navRow = [];
            if (page > 1) {
                navRow.push({ text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous', callback_data: `admin_products_page_${page - 1}` });
            }
            navRow.push({ text: `${page}/${totalPages}`, callback_data: 'page_info' });
            if (page < totalPages) {
                navRow.push({ text: language === 'ar' ? '➡️ التالي' : '➡️ Next', callback_data: `admin_products_page_${page + 1}` });
            }
            if (navRow.length) headerKeyboard.push(navRow);
            headerKeyboard.push([{ text: language === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product', callback_data: 'admin_add_product' }]);

            await ctx.reply(header, { reply_markup: { inline_keyboard: headerKeyboard } });

            // إرسال رسالة منفصلة لكل منتج مع أزرار التعديل والحذف أسفله
            for (let index = 0; index < products.length; index++) {
                const product = products[index];
                const statusEmoji = product.is_active ? '✅' : '❌';
                const stockStatus = product.stock_quantity <= product.min_stock_level ? (language === 'ar' ? '⚠️ منخفض' : '⚠️ Low') : (language === 'ar' ? '✅ كافٍ' : '✅ OK');
                const categoryName = language === 'ar' ? product.category_name : product.category_name_en;
                const productName = language === 'ar' ? product.name_ar : product.name_en;

                const prodMsg = language === 'ar' ?
`${offset + index + 1}. ${statusEmoji} ${productName}
💰 السعر: ${product.price} ل.س
📏 الوحدة: ${product.unit_ar || 'غير محددة'}
📦 المخزون: ${product.stock_quantity} (${stockStatus})
🏷️ الفئة: ${categoryName || 'غير محدد'}
📅 تاريخ الإضافة: ${new Date(product.created_at).toLocaleDateString('ar-SY')}` :
`${offset + index + 1}. ${statusEmoji} ${productName}
💰 Price: ${product.price} SYP
📏 Unit: ${product.unit_en || 'Not specified'}
📦 Stock: ${product.stock_quantity} (${stockStatus})
🏷️ Category: ${categoryName || 'Uncategorized'}
📅 Added: ${new Date(product.created_at).toLocaleDateString('en-US')}`;

                const prodKb = [[
                    { text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit', callback_data: `admin_edit_product_${product.id}` },
                    { text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete', callback_data: `admin_delete_product_${product.id}` }
                ]];

                await ctx.reply(prodMsg, { reply_markup: { inline_keyboard: prodKb } });
            }

            return;

        } catch (error) {
            console.error('خطأ في عرض المنتجات:', error);
            await ctx.reply('❌ خطأ في تحميل المنتجات');
        }
    }

    // عرض منتجات فئة معينة
    async showCategoryProducts(ctx, categoryId, page = 1) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على معلومات الفئة
            const category = await db.get('SELECT * FROM categories WHERE id = ?', [categoryId]);
            if (!category) {
                const messages = {
                    ar: 'الفئة غير موجودة',
                    en: 'Category not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const categoryName = language === 'ar' ? category.name_ar : category.name_en;

            // ترقيم المنتجات ضمن الفئة
            const limit = 10;
            const offset = (page - 1) * limit;

            const products = await db.all(`
                SELECT
                    p.*,
                    c.name_ar as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.category_id = ? AND p.is_active = 1
                ORDER BY p.created_at DESC
                LIMIT ? OFFSET ?
            `, [categoryId, limit, offset]);

            const totalRow = await db.get('SELECT COUNT(*) as count FROM products WHERE category_id = ? AND is_active = 1', [categoryId]);
            const totalPages = Math.max(1, Math.ceil((totalRow?.count || 0) / limit));

            if (products.length === 0) {
                const messages = {
                    ar: `📦 لا توجد منتجات في فئة ${categoryName}`,
                    en: `📦 No products in ${categoryName} category`
                };
                await ctx.reply(messages[language]);
                return;
            }

            // رسالة موحدة مع قائمة المنتجات وأزرار لكل منتج أسفل الرسالة لتفادي 429
            let message = language === 'ar' ? `🛍️ منتجات فئة ${categoryName} - الصفحة ${page}/${totalPages}\n\n` : `🛍️ ${categoryName} Products - Page ${page}/${totalPages}\n\n`;
            products.forEach((product, index) => {
                const statusEmoji = product.is_active ? '✅' : '❌';
                const stockStatus = product.stock_quantity <= product.min_stock_level ? (language === 'ar' ? '⚠️ منخفض' : '⚠️ Low') : (language === 'ar' ? '✅ كاف��' : '✅ OK');
                const productName = language === 'ar' ? product.name_ar : product.name_en;
                message += language === 'ar'
                    ? `${offset + index + 1}. ${statusEmoji} ${productName}\n💰 السعر: ${product.price} ل.س\n📏 الوحدة: ${product.unit_ar || 'غير محددة'}\n📦 المخزون: ${product.stock_quantity} (${stockStatus})\n\n`
                    : `${offset + index + 1}. ${statusEmoji} ${productName}\n💰 Price: ${product.price} SYP\n📏 Unit: ${product.unit_en || 'Not specified'}\n📦 Stock: ${product.stock_quantity} (${stockStatus})\n\n`;
            });

            const inline_keyboard = [];
            // أزرار لكل منتج: تعديل / حذف
            products.forEach((product) => {
                const short = (language === 'ar' ? (product.name_ar || '') : (product.name_en || product.name_ar || '')).slice(0, 18);
                inline_keyboard.push([
                    { text: `✏️ ${short}`, callback_data: `admin_edit_product_${product.id}` },
                    { text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete', callback_data: `admin_delete_product_${product.id}` }
                ]);
            });

            // صف الترقيم
            const nav = [];
            if (page > 1) nav.push({ text: language === 'ar' ? '⬅️ السابق' : '⬅️ Prev', callback_data: `admin_category_products_${categoryId}_page_${page - 1}` });
            nav.push({ text: `${page}/${totalPages}`, callback_data: 'page_info' });
            if (page < totalPages) nav.push({ text: language === 'ar' ? '➡️ التالي' : '➡️ Next', callback_data: `admin_category_products_${categoryId}_page_${page + 1}` });
            if (nav.length) inline_keyboard.push(nav);

            // صف عمليات عامة
            inline_keyboard.push([
                { text: language === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product', callback_data: `admin_add_product_to_category_${categoryId}` },
                { text: language === 'ar' ? '🔙 العودة' : '🔙 Back', callback_data: 'admin_back_to_products_management' }
            ]);

            await ctx.reply(message, { reply_markup: { inline_keyboard } });
            return;

        } catch (error) {
            console.error('خطأ في عرض منتجات الفئة:', error);
            await ctx.reply('❌ خطأ في تحميل منتجات الفئة');
        }
    }

    // عرض منتج محدد للإدارة
    async showProductManagement(ctx, productId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            const product = await db.get(`
                SELECT
                    p.*,
                    c.name_ar as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.id = ?
            `, [productId]);

            if (!product) {
                const messages = {
                    ar: 'المنتج غير موجود',
                    en: 'Product not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const categoryName = language === 'ar' ? product.category_name : product.category_name_en;
            const statusText = product.is_active ?
                (language === 'ar' ? '✅ نشط' : '✅ Active') :
                (language === 'ar' ? '❌ غير نشط' : '❌ Inactive');

            const stockStatus = product.stock_quantity <= product.min_stock_level ?
                (language === 'ar' ? '⚠️ منخفض' : '⚠️ Low') :
                (language === 'ar' ? '✅ متوفر' : '✅ Available');

            const message = language === 'ar' ?
                `🛍️ إدارة المنتج

📦 اسم المنتج: ${product.name_ar}
📝 الوصف: ${product.description_ar || 'لا يوجد وصف'}
📏 الوحدة: ${product.unit_ar || 'غير محددة'} / ${product.unit_en || 'Not specified'}

💰 الأسعار:
• سعر البيع: ${product.price} ل.س
• سعر التكلفة: ${product.cost_price || 0} ل.س
• الربح: ${product.price - (product.cost_price || 0)} ل.س

📊 المخزون:
• الكمية الحالية: ${product.stock_quantity}
• الحد الأدنى: ${product.min_stock_level}
• الحالة: ${stockStatus}

🏷️ التصنيف: ${categoryName || 'غير محدد'}
📊 الحالة: ${statusText}

📅 تاريخ الإضافة: ${new Date(product.created_at).toLocaleString('ar-SY')}
🔄 آخر تحديث: ${new Date(product.updated_at).toLocaleString('ar-SY')}` :

                `🛍️ Product Management

📦 Product Name: ${product.name_en}
📝 Description: ${product.description_en || 'No description'}
📏 Unit: ${product.unit_en || 'Not specified'} / ${product.unit_ar || 'غير محددة'}

💰 Pricing:
• Selling Price: ${product.price} SYP
• Cost Price: ${product.cost_price || 0} SYP
• Profit: ${product.price - (product.cost_price || 0)} SYP

📊 Inventory:
• Current Stock: ${product.stock_quantity}
• Minimum Level: ${product.min_stock_level}
• Status: ${stockStatus}

🏷️ Category: ${categoryName || 'Uncategorized'}
📊 Status: ${statusText}

📅 Added: ${new Date(product.created_at).toLocaleString('en-US')}
🔄 Last Updated: ${new Date(product.updated_at).toLocaleString('en-US')}`;

            const keyboard = this.adminKeyboard.getProductManagementKeyboard(productId, product.is_active, language);

            await ctx.reply(message, keyboard);

        } catch (error) {
            console.error('خطأ في عرض تفاصيل المنتج:', error);
            await ctx.reply('❌ خطأ في تحميل تفاصيل المنتج');
        }
    }

    // تفعيل/إلغاء تفعيل منتج
    async toggleProductStatus(ctx, productId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على حالة المنتج الحالية
            const product = await db.get('SELECT is_active FROM products WHERE id = ?', [productId]);
            if (!product) {
                const messages = {
                    ar: 'المنتج غير موجود',
                    en: 'Product not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            const newStatus = product.is_active ? 0 : 1;

            // تحديث الحالة
            await db.run(
                'UPDATE products SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [newStatus, productId]
            );

            const messages = {
                ar: newStatus ?
                    '✅ تم تفعيل المنتج بنجاح' :
                    '❌ تم إلغاء تفعيل المنتج بنجاح',
                en: newStatus ?
                    '✅ Product activated successfully' :
                    '❌ Product deactivated successfully'
            };

            await ctx.reply(messages[language]);

            // عرض تفاصيل المنتج المحدثة
            await this.showProductManagement(ctx, productId);

        } catch (error) {
            console.error('خطأ في تغيير حالة المنتج:', error);
            await ctx.reply('❌ خطأ في تحديث حالة المنتج');
        }
    }

    // حذف منتج
    async deleteProduct(ctx, productId) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            // الحصول على معلومات المنتج
            const product = await db.get('SELECT * FROM products WHERE id = ?', [productId]);
            if (!product) {
                const messages = {
                    ar: 'المنتج غير موجود',
                    en: 'Product not found'
                };
                await ctx.reply(messages[language]);
                return;
            }

            // حذف المنتج (تحديث الحالة إلى غير نشط)
            await db.run(
                'UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [productId]
            );

            const messages = {
                ar: `🗑️ تم حذف المنتج "${product.name}" بنجاح`,
                en: `🗑️ Product "${product.name}" has been deleted successfully`
            };

            await ctx.reply(messages[language]);

            // إعادة تحميل قائمة الفئة لإخفاء المنتج المحذوف فوراً
            if (product.category_id) {
                await this.showCategoryProducts(ctx, product.category_id, 1);
            } else {
                await this.showProductsManagement(ctx);
            }

        } catch (error) {
            console.error('خطأ في حذف المنتج:', error);
            await ctx.reply('❌ خطأ في حذف المنتج');
        }
    }

    // بدء عملية إضافة منتج جديد
    async startAddProduct(ctx, categoryId = null) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        ctx.session.productCreation = {
            step: 'name',
            data: {
                category_id: categoryId,
                stock_quantity: 0,
                min_stock_level: 0
            }
        };

        const message = language === 'ar' ?
            '🚀 بدء إضافة منتج جديد. الرجاء إرسال اسم المنتج:' :
            '🚀 Starting to add a new product. Please send the product name:';

        await ctx.reply(message);
    }

    // عرض المنتجات منخفضة المخزون
    async showLowStockProducts(ctx) {
        try {
            const user = await User.findByTelegramId(ctx.from.id);
            const language = user?.language || 'ar';

            const lowStockProducts = await db.all(`
                SELECT
                    p.*,
                    c.name_ar as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.stock_quantity <= p.min_stock_level AND p.is_active = 1
                ORDER BY (p.stock_quantity - p.min_stock_level) ASC
            `);

            if (lowStockProducts.length === 0) {
                const messages = {
                    ar: '✅ جميع المنتجات لديها مخزون كافي',
                    en: '✅ All products have sufficient stock'
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ?
                `⚠️ المنتجات منخفضة المخزون (${lowStockProducts.length}):\n\n` :
                `⚠️ Low Stock Products (${lowStockProducts.length}):\n\n`;

            const inlineButtons = [];

            lowStockProducts.forEach((product, index) => {
                const categoryName = language === 'ar' ? product.category_name : product.category_name_en;
                const deficit = product.min_stock_level - product.stock_quantity;
                const productName = language === 'ar' ? product.name_ar : product.name_en;

                message += language === 'ar' ?
                    `${index + 1}. ${productName}
📏 الوحدة: ${product.unit_ar || 'غير محددة'}
📦 المخزون الحالي: ${product.stock_quantity}
🔻 الحد الأدنى: ${product.min_stock_level}
⚠️ النقص: ${deficit > 0 ? deficit : 0}
🏷️ الفئة: ${categoryName || 'غير محدد'}
` :
                    `${index + 1}. ${productName}
                   📏 Unit: ${product.unit_en || 'Not specified'}
                   📦 Current Stock: ${product.stock_quantity}
                   🔻 Minimum Level: ${product.min_stock_level}
                   ⚠️ Shortage: ${deficit > 0 ? deficit : 0}
                   🏷️ Category: ${categoryName || 'Uncategorized'}
`;

                // إضافة زر لإضافة مخزون
                inlineButtons.push([{
                    text: `➕ ${product.name.substring(0, 20)}${product.name.length > 20 ? '...' : ''}`,
                    callback_data: `admin_add_stock_${product.id}`
                }]);
            });

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

        } catch (error) {
            console.error('خطأ في عرض المنتجات منخفضة المخزون:', error);
            await ctx.reply('❌ خطأ في تحميل المنتجات منخفضة المخزون');
        }
    }

    // معالج الأوامر الصوتية للمنتجات
    async handleProductCommand(ctx, command) {
        switch (command) {
            case 'إدارة المنتجات':
            case 'Products Management':
                await this.showProductsManagement(ctx);
                break;
            case 'عرض جميع المنتجات':
            case 'View All Products':
                await this.showAllProducts(ctx);
                break;
            case 'منتجات منخفضة المخزون':
            case 'Low Stock Items':
                await this.showLowStockProducts(ctx);
                break;
            default:
                break;
        }
    }

    // معالج الأزرار المضمنة للمنتجات
    async handleProductCallback(ctx) {
        const callbackData = ctx.callbackQuery.data;

        if (callbackData.startsWith('admin_category_products_')) {
            const rest = callbackData.replace('admin_category_products_', '');
            let categoryId = rest;
            let page = 1;
            if (rest.includes('_page_')) {
                const parts = rest.split('_page_');
                categoryId = parts[0];
                page = parseInt(parts[1] || '1', 10) || 1;
            }
            await this.showCategoryProducts(ctx, parseInt(categoryId, 10), page);
        } else if (callbackData.startsWith('admin_product_manage_')) {
            const productId = callbackData.replace('admin_product_manage_', '');
            await this.showProductManagement(ctx, productId);
        } else if (callbackData.startsWith('toggle_product_')) {
            const productId = callbackData.replace('toggle_product_', '');
            await this.toggleProductStatus(ctx, productId);
        } else if (callbackData.startsWith('admin_delete_product_') || callbackData.startsWith('delete_product_')) {
            const productId = callbackData.replace('admin_delete_product_', '').replace('delete_product_', '');
            await this.deleteProduct(ctx, productId);
        } else if (callbackData.startsWith('edit_product_field_')) {
            if (!ctx.session.productEditing || !ctx.session.productEditing.productId) {
                await ctx.reply('المنتج غير موجود أو انتهت الجلسة');
                return;
            }
            const map = {
                'edit_product_field_name': 'name',
                'edit_product_field_description': 'description',
                'edit_product_field_price': 'price',
                'edit_product_field_category': 'category',
                'edit_product_field_stock': 'stock',
                'edit_product_field_image': 'image'
            };
            const field = map[callbackData];
            if (!field) {
                await ctx.reply('خيار غير مدعوم');
                return;
            }
            await this.handleEditFieldSelection(ctx, ctx.session.productEditing.productId, field);
        } else if (callbackData.startsWith('admin_edit_product_') || callbackData.startsWith('edit_product_')) {
            const productId = callbackData.replace('admin_edit_product_', '').replace('edit_product_', '');
            await this.startEditProduct(ctx, productId);
        } else if (callbackData.startsWith('admin_products_page_')) {
            const page = parseInt(callbackData.replace('admin_products_page_', ''));
            await this.showAllProducts(ctx, page);
        } else if (callbackData === 'admin_add_product') {
            await this.startAddProduct(ctx);
        } else if (callbackData.startsWith('admin_add_product_to_category_') || callbackData.startsWith('add_product_category_')) {
            const idStr = callbackData.replace('admin_add_product_to_category_', '').replace('add_product_category_', '');
            const categoryId = parseInt(idStr, 10);
            // إذا كنا داخل جلسة إضافة منتج، قم بتثبيت الفئة وتابع للخطوة التالية (المخزون)
            if (callbackData.startsWith('add_product_category_') && ctx.session.productCreation) {
                ctx.session.productCreation.data = ctx.session.productCreation.data || {};
                ctx.session.productCreation.data.category_id = categoryId;
                ctx.session.productCreation.step = 'stock';
                const user = await User.findByTelegramId(ctx.from.id);
                const language = user?.language || 'ar';
                await ctx.reply(language === 'ar' ? '📦 الرجاء إرسال كمية المخزون:' : '📦 Please send the stock quantity:');
            } else {
                // بدء إضافة منتج جديد ضمن هذه الفئة
                await this.startAddProduct(ctx, categoryId);
            }
        } else if (callbackData.startsWith('edit_product_category_')) {
            // تعيين الفئة أثناء التعديل ثم إظهار تفاصيل المنتج
            if (ctx.session.productEditing) {
                const categoryId = parseInt(callbackData.replace('edit_product_category_', ''), 10);
                const productId = ctx.session.productEditing.productId;
                await db.run('UPDATE products SET category_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [categoryId, productId]);
                delete ctx.session.productEditing;
                const user = await User.findByTelegramId(ctx.from.id);
                const language = user?.language || 'ar';
                await ctx.reply(language === 'ar' ? '✅ تم تحديث فئة المنتج' : '✅ Product category updated');
                await this.showProductManagement(ctx, productId);
            }
        } else if (callbackData === 'admin_view_all_products') {
            await this.showAllProducts(ctx);
        } else if (callbackData === 'admin_low_stock_products') {
            await this.showLowStockProducts(ctx);
        } else if (callbackData === 'admin_back_to_products_management') {
            await this.showProductsManagement(ctx);
        }
    }

    // بدء تعديل منتج
    async startEditProduct(ctx, productId) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        // الحصول على معلومات المنتج
        const product = await db.get('SELECT * FROM products WHERE id = ?', [productId]);
        if (!product) {
            const messages = {
                ar: 'المنتج غير موجود',
                en: 'Product not found'
            };
            await ctx.reply(messages[language]);
            return;
        }

        ctx.session.productEditing = {
            step: 'field_selection',
            productId: productId,
            data: product
        };

        const message = language === 'ar' ?
            `✏️ تعديل المنتج "${product.name_ar}"
اختر الحقل الذي تريد تعديله:` :
            `✏️ Editing "${product.name_en || product.name_ar}"
Choose the field you want to edit:`;

        const keyboard = {
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: language === 'ar' ? '📝 الاسم' : '📝 Name', callback_data: 'edit_product_field_name' },
                        { text: language === 'ar' ? '📄 الوصف' : '📄 Description', callback_data: 'edit_product_field_description' }
                    ],
                    [
                        { text: language === 'ar' ? '💰 السعر' : '💰 Price', callback_data: 'edit_product_field_price' },
                        { text: language === 'ar' ? '🏷️ الفئة' : '🏷️ Category', callback_data: 'edit_product_field_category' }
                    ],
                    [
                        { text: language === 'ar' ? '📦 المخزون' : '📦 Stock', callback_data: 'edit_product_field_stock' },
                        { text: language === 'ar' ? '🖼️ الصورة' : '🖼️ Image', callback_data: 'edit_product_field_image' }
                    ],
                    [
                        { text: language === 'ar' ? '🔙 العودة' : '🔙 Back', callback_data: `admin_product_manage_${productId}` }
                    ]
                ]
            }
        };

        await ctx.reply(message, keyboard);
    }

    // معالجة رسالة تعديل المنتج
    async handleProductEditMessage(ctx) {
        if (!ctx.session.productEditing) return;

        const { step, productId, data } = ctx.session.productEditing;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        try {
            switch (step) {
                case 'edit_name_ar': {
                    const newName = ctx.message.text.trim();
                    if (!newName) {
                        await ctx.reply('❌ الاسم غير صالح. أرسل اسماً صحيحاً:');
                        return;
                    }
                    await db.run('UPDATE products SET name_ar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newName, productId]);
                    delete ctx.session.productEditing;
                    await ctx.reply('✅ تم تحديث الاسم بنجاح!');
                    await this.showProductManagement(ctx, productId);
                    break;
                }
                case 'edit_description_ar': {
                    const newDesc = ctx.message.text === '/skip' ? null : ctx.message.text.trim();
                    await db.run('UPDATE products SET description_ar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newDesc, productId]);
                    delete ctx.session.productEditing;
                    await ctx.reply('✅ تم تحديث الوصف بنجاح!');
                    await this.showProductManagement(ctx, productId);
                    break;
                }
                case 'edit_price': {
                    const priceVal = parseFloat(ctx.message.text);
                    if (isNaN(priceVal) || priceVal <= 0) {
                        await ctx.reply('❌ سعر غير صالح. الرجاء إرسال سعر صحيح:');
                        return;
                    }
                    await db.run('UPDATE products SET price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [priceVal, productId]);
                    delete ctx.session.productEditing;
                    await ctx.reply('✅ تم تحديث السعر بنجاح!');
                    await this.showProductManagement(ctx, productId);
                    break;
                }
                case 'edit_stock': {
                    const stockVal = parseInt(ctx.message.text);
                    if (isNaN(stockVal) || stockVal < 0) {
                        await ctx.reply('❌ كمية مخزون غير صالحة. الرجاء إرسال كمية صحيحة:');
                        return;
                    }
                    await db.run('UPDATE products SET stock_quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [stockVal, productId]);
                    delete ctx.session.productEditing;
                    await ctx.reply('✅ تم تحديث المخزون بنجاح!');
                    await this.showProductManagement(ctx, productId);
                    break;
                }
                case 'edit_image_url': {
                    const img = ctx.message.text === '/skip' ? null : ctx.message.text.trim();
                    await db.run('UPDATE products SET image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [img, productId]);
                    delete ctx.session.productEditing;
                    await ctx.reply('✅ تم تحديث الصورة ب��جاح!');
                    await this.showProductManagement(ctx, productId);
                    break;
                }
                case 'name':
                    data.name_ar = ctx.message.text;
                    ctx.session.productEditing.step = 'description_ar';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج بالعربية (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description in Arabic (or send /skip to skip):');
                    break;

                case 'description_ar':
                    if (ctx.message.text !== '/skip') {
                        data.description_ar = ctx.message.text;
                    }
                    ctx.session.productEditing.step = 'description_en';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج بالإنجليزية (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description in English (or send /skip to skip):');
                    break;

                case 'description_en':
                    if (ctx.message.text !== '/skip') {
                        data.description_en = ctx.message.text;
                    }
                    ctx.session.productEditing.step = 'price';
                    await ctx.reply(language === 'ar' ?
                        '💰 الرجاء إرسال سعر المنتج:' :
                        '💰 Please send the product price:');
                    break;

                case 'price':
                    const price = parseFloat(ctx.message.text);
                    if (isNaN(price) || price <= 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ سعر غير صالح. الرجاء إرسال سعر صحيح:' :
                            '❌ Invalid price. Please send a valid price:');
                        return;
                    }
                    data.price = price;
                    ctx.session.productEditing.step = 'name_en';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال الاسم الجديد للمنتج بالإنجليزية:' :
                        '📝 Please send the new product name in English:');
                    break;

                case 'name_en':
                    data.name_en = ctx.message.text;
                    ctx.session.productEditing.step = 'category';
                    // عرض الفئات المتاحة
                    const availableCategories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                    const categorySelectionButtons = availableCategories.map(category => {
                        const categoryName = language === 'ar' ? category.name_ar : category.name_en;
                        return [{
                            text: `${category.icon || '🏷️'} ${categoryName}`,
                            callback_data: `edit_product_category_${category.id}`
                        }];
                    });

                    await ctx.reply(language === 'ar' ?
                        '🏷️ اختر الفئة الجديدة للمنتج:' :
                        '🏷️ Choose the new product category:', {
                        reply_markup: {
                            inline_keyboard: categorySelectionButtons
                        }
                    });

                    break;

                case 'category':
                    // تم التعامل معها في handleProductCallback
                    break;

                case 'stock':
                    const stock = parseInt(ctx.message.text);
                    if (isNaN(stock) || stock < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ كمية مخزون غير صالحة. الرجاء إرسال كمية صحيحة:' :
                            '❌ Invalid stock quantity. Please send a valid quantity:');
                        return;
                    }
                    data.stock_quantity = stock;
                    ctx.session.productEditing.step = 'min_stock';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الرجاء إرسال الحد الأدنى للمخزون:' :
                        '🔻 Please send the minimum stock level:');
                    break;

                case 'min_stock':
                    const minStock = parseInt(ctx.message.text);
                    if (isNaN(minStock) || minStock < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أدنى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid minimum value. Please send a valid value:');
                        return;
                    }
                    data.min_stock_level = minStock;
                    ctx.session.productEditing.step = 'unit_ar';
                    await ctx.reply(language === 'ar' ?
                        '📏 الرجاء إرسال وحدة المنتج بالعربية (مثلاً: كيلوغرام، قطعة، علبة):' :
                        '📏 Please send the product unit in Arabic (e.g., kilogram, piece, can):');
                    break;

                case 'unit_ar':
                    data.unit_ar = ctx.message.text;
                    ctx.session.productEditing.step = 'unit_en';
                    await ctx.reply(language === 'ar' ?
                        '📏 الرجاء إرسال وحدة المنتج بالإنجليزية (مثلاً: kilogram, piece, can):' :
                        '📏 Please send the product unit in English (e.g., kilogram, piece, can):');
                    break;

                case 'unit_en':
                    data.unit_en = ctx.message.text;
                    ctx.session.productEditing.step = 'image';
                    await ctx.reply(language === 'ar' ?
                        '🖼️ الرجاء إرسال رابط الصورة (أو إرسال /skip للتخطي):' :
                        '🖼️ Please send the image URL (or send /skip to skip):');
                    break;

                case 'image':
                    if (ctx.message.text !== '/skip') {
                        data.image_url = ctx.message.text;
                    }

                    // تحديث المنتج في قاعدة البيانات
                    await db.run(`
                        UPDATE products SET
                            name_ar = ?,
                            name_en = ?,
                            description_ar = ?,
                            description_en = ?,
                            price = ?,
                            category_id = ?,
                            stock_quantity = ?,
                            min_stock_level = ?,
                            unit_ar = ?,
                            unit_en = ?,
                            image_url = ?,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, [
                        data.name_ar,
                        data.name_en,
                        data.description_ar,
                        data.description_en,
                        data.price,
                        data.category_id,
                        data.stock_quantity,
                        data.min_stock_level,
                        data.unit_ar,
                        data.unit_en,
                        data.image_url,
                        productId
                    ]);

                    await ctx.reply(language === 'ar' ?
                        '✅ تم تحديث المنتج بنجاح!' :
                        '✅ Product updated successfully!');

                    // حذف جلسة التعديل
                    delete ctx.session.productEditing;

                    // عرض تفاصيل المنتج المحدث
                    await this.showProductManagement(ctx, productId);
                    break;
            }
        } catch (error) {
            console.error('خطأ في معالجة رسالة تعديل المنتج:', error);
            await ctx.reply(language === 'ar' ?
                '❌ حدث خطأ أثناء تعديل المنتج' :
                '❌ An error occurred while editing the product');
        }
    }

    // معالجة رسالة إضافة المنتج
    async handleProductMessage(ctx) {
        if (!ctx.session.productCreation) return;

        const { step, data } = ctx.session.productCreation;
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        try {
            switch (step) {
                case 'name':
                    data.name_ar = ctx.message.text;
                    ctx.session.productCreation.step = 'description_ar';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج بالعربية (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description in Arabic (or send /skip to skip):');
                    break;

                case 'description_ar':
                    if (ctx.message.text !== '/skip') {
                        data.description_ar = ctx.message.text;
                    }
                    ctx.session.productCreation.step = 'description_en';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج بالإنجليزية (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description in English (or send /skip to skip):');
                    break;

                case 'description_en':
                    if (ctx.message.text !== '/skip') {
                        data.description_en = ctx.message.text;
                    }
                    ctx.session.productCreation.step = 'price';
                    await ctx.reply(language === 'ar' ?
                        '💰 الرجاء إرسال سعر المنتج:' :
                        '💰 Please send the product price:');
                    break;

                case 'price':
                    const price = parseFloat(ctx.message.text);
                    if (isNaN(price) || price <= 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ سعر غير صالح. الرجاء إرسال سعر صحيح:' :
                            '❌ Invalid price. Please send a valid price:');
                        return;
                    }
                    data.price = price;
                    ctx.session.productCreation.step = 'name_en';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال اسم المنتج بالإنجليزية:' :
                        '📝 Please send the product name in English:');
                    break;

                case 'name_en':
                    data.name_en = ctx.message.text;
                    ctx.session.productCreation.step = 'category';
                    // عرض الفئات المتاحة
                    const availableCategories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                    const categorySelectionButtons = availableCategories.map(category => {
                        const categoryName = language === 'ar' ? category.name_ar : category.name_en;
                        return [{
                            text: `${category.icon || '🏷️'} ${categoryName}`,
                            callback_data: `add_product_category_${category.id}`
                        }];
                    });

                    await ctx.reply(language === 'ar' ?
                        '🏷️ اختر الفئة للمنتج:' :
                        '🏷️ Choose the product category:', {
                        reply_markup: {
                            inline_keyboard: categorySelectionButtons
                        }
                    });

                    break;

                case 'category':
                    // تم التعامل معها في handleProductCallback
                    break;

                case 'stock':
                    const stock = parseInt(ctx.message.text);
                    if (isNaN(stock) || stock < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ كمية مخزون غير صالحة. الرجاء إرسال كمية صحيحة:' :
                            '❌ Invalid stock quantity. Please send a valid quantity:');
                        return;
                    }
                    data.stock_quantity = stock;
                    ctx.session.productCreation.step = 'min_stock';
                    await ctx.reply(language === 'ar' ?
                        '🔻 الرجاء إرسال الحد الأدنى للمخزون:' :
                        '🔻 Please send the minimum stock level:');
                    break;

                case 'min_stock':
                    const minStock = parseInt(ctx.message.text);
                    if (isNaN(minStock) || minStock < 0) {
                        await ctx.reply(language === 'ar' ?
                            '❌ حد أدنى غير صالح. الرجاء إرسال قيمة صحيحة:' :
                            '❌ Invalid minimum value. Please send a valid value:');
                        return;
                    }
                    data.min_stock_level = minStock;
                    ctx.session.productCreation.step = 'unit_ar';
                    await ctx.reply(language === 'ar' ?
                        '📏 الرجاء إرسال وحدة المنتج بالعربية (مثلاً: كيلوغرام، قطعة، علبة):' :
                        '📏 Please send the product unit in Arabic (e.g., kilogram, piece, can):');
                    break;

                case 'unit_ar':
                    data.unit_ar = ctx.message.text;
                    ctx.session.productCreation.step = 'unit_en';
                    await ctx.reply(language === 'ar' ?
                        '📏 الرجاء إرسال وحدة المنتج بالإنجليزية (مثلاً: kilogram, piece, can):' :
                        '📏 Please send the product unit in English (e.g., kilogram, piece, can):');
                    break;

                case 'unit_en':
                    data.unit_en = ctx.message.text;
                    ctx.session.productCreation.step = 'image';
                    await ctx.reply(language === 'ar' ?
                        '🖼️ الرجاء إرسال رابط الصورة (أو إرسال /skip للتخطي):' :
                        '🖼️ Please send the image URL (or send /skip to skip):');
                    break;

                case 'image':
                    if (ctx.message.text !== '/skip') {
                        data.image_url = ctx.message.text;
                    }

                    // تحقق من اختيار الفئة قبل الإدراج
                    if (!data.category_id) {
                        const availableCategories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                        const categoryButtons = availableCategories.map(category => {
                            const categoryName = language === 'ar' ? category.name_ar : category.name_en;
                            return [{
                                text: `${category.icon || '🏷️'} ${categoryName}`,
                                callback_data: `add_product_category_${category.id}`
                            }];
                        });
                        ctx.session.productCreation.step = 'category';
                        await ctx.reply(language === 'ar' ?
                            '🏷️ يرجى اختيار فئة المنتج من الأزرار التالية:' :
                            '🏷️ Please choose the product category from the buttons below:', {
                            reply_markup: { inline_keyboard: categoryButtons }
                        });
                        return;
                    }

                    // قيم افتراضية آمنة
                    if (typeof data.stock_quantity !== 'number' || isNaN(data.stock_quantity)) data.stock_quantity = 0;
                    if (typeof data.min_stock_level !== 'number' || isNaN(data.min_stock_level)) data.min_stock_level = 0;
                    if (!data.unit_ar) data.unit_ar = 'حبة';
                    if (!data.unit_en) data.unit_en = 'piece';

                    // إضافة المنتج إلى قاعدة البيانات
                    try {
                        const result = await db.run(`
                            INSERT INTO products (
                                category_id, name_ar, name_en, description_ar, description_en, price,
                                stock_quantity, min_stock_level, unit_ar, unit_en, image_url,
                                created_at, updated_at
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                        `, [
                            data.category_id,
                            data.name_ar,
                            data.name_en,
                            data.description_ar,
                            data.description_en,
                            data.price,
                            data.stock_quantity,
                            data.min_stock_level,
                            data.unit_ar,
                            data.unit_en,
                            data.image_url
                        ]);

                        await ctx.reply(language === 'ar' ?
                            '✅ تمت إضافة المنتج بنجاح!' :
                            '✅ Product added successfully!');

                        // حذف جلسة الإضافة
                        delete ctx.session.productCreation;

                        // عرض تفاصيل المنتج المضاف
                        await this.showProductManagement(ctx, result.id);
                    } catch (e) {
                        console.error('خطأ أثناء إضافة المنتج:', e);
                        await ctx.reply(language === 'ar' ? '❌ فشل إضافة المنتج. تأكد من اكتمال جميع الحقول.' : '❌ Failed to add product. Please ensure all fields are complete.');
                    }
                    break;
            }
        } catch (error) {
            console.error('خطأ في معالجة رسالة إضافة المنتج:', error);
            await ctx.reply(language === 'ar' ?
                '❌ حدث خطأ أثناء إضافة المنتج' :
                '❌ An error occurred while adding the product');
        }
    }

    // معالجة اختيار حقل التعديل
    async handleEditFieldSelection(ctx, productId, field) {
        const user = await User.findByTelegramId(ctx.from.id);
        const language = user?.language || 'ar';

        ctx.session.productEditing = {
            step: field,
            productId: productId,
            data: ctx.session.productEditing?.data || {}
        };

        switch (field) {
            case 'name':
                ctx.session.productEditing.step = 'edit_name_ar';
                await ctx.reply('📝 الرجاء إرسال الاسم الجديد للمنتج بالعربية:');
                break;

            case 'description':
                ctx.session.productEditing.step = 'edit_description_ar';
                await ctx.reply('📄 الرجاء إرسال الوصف الجديد للمنتج بالعربية (أو /skip للتخطي):');
                break;

            case 'price':
                ctx.session.productEditing.step = 'edit_price';
                await ctx.reply('💰 الرجاء إرسال السعر الجديد للمنتج:');
                break;

            case 'category':
                // عرض الفئات المتاحة (بالعربية فقط)
                const categories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                const categoryButtons = categories.map(category => [{
                    text: `${category.icon || '🏷️'} ${category.name_ar}`,
                    callback_data: `edit_product_category_${category.id}`
                }]);

                await ctx.reply('🏷️ اختر الفئة الجديدة للمنتج:', {
                    reply_markup: {
                        inline_keyboard: categoryButtons
                    }
                });
                break;

            case 'stock':
                ctx.session.productEditing.step = 'edit_stock';
                await ctx.reply('📦 الرجاء إرسال كمية المخزون الجديدة:');
                break;

            case 'image':
                ctx.session.productEditing.step = 'edit_image_url';
                await ctx.reply('🖼️ الرجاء ��رسال رابط الصورة الجديد (أو /skip للتخطي):');
                break;
        }
    }
}

module.exports = AdminProductsHandler;
