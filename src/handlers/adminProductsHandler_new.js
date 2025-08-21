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
                    c.name as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                ORDER BY p.created_at DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            const totalCount = await db.get('SELECT COUNT(*) as count FROM products');

            if (products.length === 0) {
                const messages = {
                    ar: '📦 لا توجد منتجات حالياً',
                    en: '📦 No products available currently'
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ?
                '🛍️ جميع المنتجات:\n\n' :
                '🛍️ All Products:\n\n';

            products.forEach((product, index) => {
                const statusEmoji = product.is_active ? '✅' : '❌';
                const stockStatus = product.stock_quantity <= product.min_stock_level ? '⚠️' : '✅';
                const categoryName = language === 'ar' ? product.category_name : product.category_name_en;

                message += language === 'ar' ?
                    `${offset + index + 1}. ${statusEmoji} ${product.name}
💰 السعر: ${product.price} ل.س
📦 المخزون: ${product.stock_quantity} ${stockStatus}
🏷️ الفئة: ${categoryName || 'غير محدد'}
📅 تاريخ الإضافة: ${new Date(product.created_at).toLocaleDateString('ar-SY')}
` :
                    `${offset + index + 1}. ${statusEmoji} ${product.name}
💰 Price: ${product.price} SYP
📦 Stock: ${product.stock_quantity} ${stockStatus}
🏷️ Category: ${categoryName || 'Uncategorized'}
📅 Added: ${new Date(product.created_at).toLocaleDateString('en-US')}
`;
            });

            const totalPages = Math.ceil(totalCount.count / limit);

            // أزرار inline للمنتجات الفردية
            const inlineButtons = [];
            products.forEach(product => {
                inlineButtons.push([{
                    text: `✏️ ${product.name.substring(0, 20)}${product.name.length > 20 ? '...' : ''}`,
                    callback_data: `admin_product_manage_${product.id}`
                }]);
            });

            // أزرار التنقل
            if (totalPages > 1) {
                const navButtons = [];
                if (page > 1) {
                    navButtons.push({
                        text: language === 'ar' ? '⬅️ السابق' : '⬅️ Previous',
                        callback_data: `admin_products_page_${page - 1}`
                    });
                }
                navButtons.push({
                    text: `${page}/${totalPages}`,
                    callback_data: 'page_info'
                });
                if (page < totalPages) {
                    navButtons.push({
                        text: language === 'ar' ? '➡️ التالي' : '➡️ Next',
                        callback_data: `admin_products_page_${page + 1}`
                    });
                }
                inlineButtons.push(navButtons);
            }

            // زر إضافة منتج جديد
            inlineButtons.push([{
                text: language === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product',
                callback_data: 'admin_add_product'
            }]);

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

        } catch (error) {
            console.error('خطأ في عرض المنتجات:', error);
            await ctx.reply('❌ خطأ في تحميل المنتجات');
        }
    }

    // عرض منتجات فئة معينة
    async showCategoryProducts(ctx, categoryId) {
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

            // الحصول على منتجات الفئة
            const products = await db.all(`
                SELECT
                    p.*,
                    c.name as category_name,
                    c.name_en as category_name_en
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.category_id = ?
                ORDER BY p.created_at DESC
            `, [categoryId]);

            if (products.length === 0) {
                const messages = {
                    ar: `📦 لا توجد منتجات في فئة ${categoryName}`,
                    en: `📦 No products in ${categoryName} category`
                };
                await ctx.reply(messages[language]);
                return;
            }

            let message = language === 'ar' ?
                `🛍️ منتجات فئة ${categoryName}:\n\n` :
                `🛍️ ${categoryName} Products:\n\n`;

            const inlineButtons = [];

            products.forEach((product, index) => {
                const statusEmoji = product.is_active ? '✅' : '❌';
                const stockStatus = product.stock_quantity <= product.min_stock_level ? '⚠️' : '✅';

                message += language === 'ar' ?
                    `${index + 1}. ${statusEmoji} ${product.name}
💰 السعر: ${product.price} ل.س
📦 المخزون: ${product.stock_quantity} ${stockStatus}
📅 تاريخ الإضافة: ${new Date(product.created_at).toLocaleDateString('ar-SY')}
` :
                    `${index + 1}. ${statusEmoji} ${product.name}
💰 Price: ${product.price} SYP
📦 Stock: ${product.stock_quantity} ${stockStatus}
📅 Added: ${new Date(product.created_at).toLocaleDateString('en-US')}
`;

                // أزرار العمليات على المنتج
                inlineButtons.push([
                    {
                        text: language === 'ar' ? '✏️ تعديل' : '✏️ Edit',
                        callback_data: `admin_edit_product_${product.id}`
                    },
                    {
                        text: language === 'ar' ? '🗑️ حذف' : '🗑️ Delete',
                        callback_data: `admin_delete_product_${product.id}`
                    }
                ]);
            });

            // أزرار العمليات العامة
            inlineButtons.push([
                {
                    text: language === 'ar' ? '➕ إضافة منتج جديد' : '➕ Add New Product',
                    callback_data: `admin_add_product_to_category_${categoryId}`
                },
                {
                    text: language === 'ar' ? '🔙 العودة' : '🔙 Back',
                    callback_data: 'admin_back_to_products_management'
                }
            ]);

            await ctx.reply(message, {
                reply_markup: {
                    inline_keyboard: inlineButtons
                }
            });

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
                    c.name as category_name,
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

📦 اسم المنتج: ${product.name}
📝 الوصف: ${product.description || 'لا يوجد وصف'}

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

📦 Product Name: ${product.name}
📝 Description: ${product.description || 'No description'}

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

            // العودة لقائمة المنتجات
            await this.showProductsManagement(ctx);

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
                category_id: categoryId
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
                    c.name as category_name,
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

                message += language === 'ar' ?
                    `${index + 1}. ${product.name}
📦 المخزون الحالي: ${product.stock_quantity}
🔻 الحد الأدنى: ${product.min_stock_level}
⚠️ النقص: ${deficit > 0 ? deficit : 0}
🏷️ الفئة: ${categoryName || 'غير محدد'}
` :
                    `${index + 1}. ${product.name}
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
            const categoryId = callbackData.replace('admin_category_products_', '');
            await this.showCategoryProducts(ctx, categoryId);
        } else if (callbackData.startsWith('admin_product_manage_')) {
            const productId = callbackData.replace('admin_product_manage_', '');
            await this.showProductManagement(ctx, productId);
        } else if (callbackData.startsWith('toggle_product_')) {
            const productId = callbackData.replace('toggle_product_', '');
            await this.toggleProductStatus(ctx, productId);
        } else if (callbackData.startsWith('admin_delete_product_')) {
            const productId = callbackData.replace('admin_delete_product_', '');
            await this.deleteProduct(ctx, productId);
        } else if (callbackData.startsWith('admin_edit_product_')) {
            const productId = callbackData.replace('admin_edit_product_', '');
            await this.startEditProduct(ctx, productId);
        } else if (callbackData.startsWith('admin_products_page_')) {
            const page = parseInt(callbackData.replace('admin_products_page_', ''));
            await this.showAllProducts(ctx, page);
        } else if (callbackData === 'admin_add_product') {
            await this.startAddProduct(ctx);
        } else if (callbackData.startsWith('admin_add_product_to_category_')) {
            const categoryId = callbackData.replace('admin_add_product_to_category_', '');
            await this.startAddProduct(ctx, categoryId);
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
            `✏️ تعديل المنتج "${product.name}"
اختر الحقل الذي تريد تعديله:` :
            `✏️ Editing "${product.name}"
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
                case 'name':
                    data.name = ctx.message.text;
                    ctx.session.productEditing.step = 'description';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description (or send /skip to skip):');
                    break;

                case 'description':
                    if (ctx.message.text !== '/skip') {
                        data.description = ctx.message.text;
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
                    ctx.session.productEditing.step = 'category';

                    // عرض الفئات المتاحة
                    const categories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                    const categoryButtons = categories.map(category => {
                        const categoryName = language === 'ar' ? category.name_ar : category.name_en;
                        return [{
                            text: `${category.icon || '🏷️'} ${categoryName}`,
                            callback_data: `edit_product_category_${category.id}`
                        }];
                    });

                    await ctx.reply(language === 'ar' ?
                        '🏷️ اختر فئة المنتج:' :
                        '🏷️ Choose the product category:', {
                        reply_markup: {
                            inline_keyboard: categoryButtons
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
                            name = ?,
                            description = ?,
                            price = ?,
                            category_id = ?,
                            stock_quantity = ?,
                            min_stock_level = ?,
                            image_url = ?,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = ?
                    `, [
                        data.name,
                        data.description,
                        data.price,
                        data.category_id,
                        data.stock_quantity,
                        data.min_stock_level,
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
                    data.name = ctx.message.text;
                    ctx.session.productCreation.step = 'description';
                    await ctx.reply(language === 'ar' ?
                        '📝 الرجاء إرسال وصف المنتج (أو إرسال /skip للتخطي):' :
                        '📝 Please send the product description (or send /skip to skip):');
                    break;

                case 'description':
                    if (ctx.message.text !== '/skip') {
                        data.description = ctx.message.text;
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
                    ctx.session.productCreation.step = 'category';

                    // عرض الفئات المتاحة
                    const categories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                    const categoryButtons = categories.map(category => {
                        const categoryName = language === 'ar' ? category.name_ar : category.name_en;
                        return [{
                            text: `${category.icon || '🏷️'} ${categoryName}`,
                            callback_data: `add_product_category_${category.id}`
                        }];
                    });

                    await ctx.reply(language === 'ar' ?
                        '🏷️ اختر فئة المنتج:' :
                        '🏷️ Choose the product category:', {
                        reply_markup: {
                            inline_keyboard: categoryButtons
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
                    ctx.session.productCreation.step = 'image';
                    await ctx.reply(language === 'ar' ?
                        '🖼️ الرجاء إرسال رابط الصورة (أو إرسال /skip للتخطي):' :
                        '🖼️ Please send the image URL (or send /skip to skip):');
                    break;

                case 'image':
                    if (ctx.message.text !== '/skip') {
                        data.image_url = ctx.message.text;
                    }

                    // إضافة المنتج إلى قاعدة البيانات
                    const result = await db.run(`
                        INSERT INTO products (
                            category_id, name, description, price, 
                            stock_quantity, min_stock_level, image_url, 
                            created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                    `, [
                        data.category_id,
                        data.name,
                        data.description,
                        data.price,
                        data.stock_quantity,
                        data.min_stock_level,
                        data.image_url
                    ]);

                    await ctx.reply(language === 'ar' ?
                        '✅ تمت إضافة المنتج بنجاح!' :
                        '✅ Product added successfully!');

                    // حذف جلسة الإضافة
                    delete ctx.session.productCreation;

                    // عرض تفاصيل المنتج المضاف
                    await this.showProductManagement(ctx, result.lastID);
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
                await ctx.reply(language === 'ar' ?
                    '📝 الرجاء إرسال الاسم الجديد للمنتج:' :
                    '📝 Please send the new product name:');
                break;

            case 'description':
                await ctx.reply(language === 'ar' ?
                    '📄 الرجاء إرسال الوصف الجديد للمنتج:' :
                    '📄 Please send the new product description:');
                break;

            case 'price':
                await ctx.reply(language === 'ar' ?
                    '💰 الرجاء إرسال السعر الجديد للمنتج:' :
                    '💰 Please send the new product price:');
                break;

            case 'category':
                // عرض الفئات المتاحة
                const categories = await db.all('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC');
                const categoryButtons = categories.map(category => {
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
                        inline_keyboard: categoryButtons
                    }
                });
                break;

            case 'stock':
                await ctx.reply(language === 'ar' ?
                    '📦 الرجاء إرسال كمية المخزون الجديدة:' :
                    '📦 Please send the new stock quantity:');
                break;

            case 'image':
                await ctx.reply(language === 'ar' ?
                    '🖼️ الرجاء إرسال رابط الصورة الجديد:' :
                    '🖼️ Please send the new image URL:');
                break;
        }
    }
}

module.exports = AdminProductsHandler;