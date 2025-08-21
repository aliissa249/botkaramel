const Product = require('../models/Product');
const Cart = require('../models/Cart');
const { createProductKeyboard, createCategoryKeyboard, createProductDetailKeyboard } = require('../keyboards/productKeyboard');
const { getLanguage } = require('../utils/language');

class ProductHandler {
    constructor() {
        this.product = new Product();
        this.cart = new Cart();
        this.itemsPerPage = 6;
    }

    async handleShowCategories(ctx) {
        try {
            const language = getLanguage(ctx);
            const categories = await Product.getCategories();

            if (!categories || categories.length === 0) {
                const message = language === 'ar' 
                    ? '🚫 لا توجد فئات متاحة حالياً'
                    : '🚫 No categories available at the moment';
                
                return ctx.reply(message);
            }

            const message = language === 'ar' 
                ? '🛍️ اختر الفئة المناسبة:'
                : '🛍️ Choose a category:';

            const keyboard = createCategoryKeyboard(categories, language);
            
            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing categories:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض الفئات'
                : '❌ Error displaying categories';
            
            return ctx.reply(message);
        }
    }

    async handleShowCategoryProducts(ctx, categoryId, page = 1) {
        try {
            const language = getLanguage(ctx);
            const offset = (page - 1) * this.itemsPerPage;
            
            const result = await Product.getProductsByCategory(
                categoryId,
                this.itemsPerPage,
                offset
            );

            if (!result.products || result.products.length === 0) {
                const message = language === 'ar' 
                    ? '🚫 لا توجد منتجات في هذه الفئة'
                    : '🚫 No products in this category';
                
                return ctx.reply(message);
            }

            const category = await Product.getCategoryById(categoryId);
            const categoryName = language === 'ar' ? category.name_ar : category.name_en;

            let message = language === 'ar' 
                ? `🛒 منتجات فئة: ${categoryName}\n\n`
                : `🛒 Products in: ${categoryName}\n\n`;

            result.products.forEach((product, index) => {
                const name = language === 'ar' ? product.name_ar : product.name_en;
                const description = language === 'ar' ? product.description_ar : product.description_en;
                const unit = language === 'ar' ? product.unit_ar : product.unit_en;
                const status = product.stock_quantity > 0
                    ? (language === 'ar' ? '✅ متوفر' : '✅ Available')
                    : (language === 'ar' ? '❌ غير متوفر' : '❌ Out of stock');

                message += `${offset + index + 1}. ${name}\n`;
                message += `💰 ${product.price} ${language === 'ar' ? 'ش.ج' : 'ILS'}/${unit}\n`;
                message += `📦 ${status}\n`;
                if (description) {
                    message += `📝 ${description.substring(0, 50)}${description.length > 50 ? '...' : ''}\n`;
                }
                message += '\n';
            });

            const totalPages = Math.ceil(result.total / this.itemsPerPage);
            message += language === 'ar' 
                ? `📄 صفحة ${page} من ${totalPages}`
                : `📄 Page ${page} of ${totalPages}`;

            const keyboard = createProductKeyboard(
                result.products, 
                categoryId, 
                page, 
                totalPages, 
                language
            );

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing category products:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض المنتجات'
                : '❌ Error displaying products';
            
            return ctx.reply(message);
        }
    }

    async handleShowProductDetails(ctx, productId, showAddToCart = true) {
        try {
            const language = getLanguage(ctx);
            const product = await Product.getProductById(productId);

            if (!product) {
                const message = language === 'ar' 
                    ? '🚫 المنتج غير موجود'
                    : '🚫 Product not found';
                
                return ctx.reply(message);
            }

            const name = language === 'ar' ? product.name_ar : product.name_en;
            const description = language === 'ar' ? product.description_ar : product.description_en;
            const categoryName = language === 'ar' ? product.category_name_ar : product.category_name_en;
            const unit = language === 'ar' ? product.unit_ar : product.unit_en;
            
            const status = product.stock_quantity > 0
                ? (language === 'ar' ? '✅ متوفر' : '✅ Available')
                : (language === 'ar' ? '❌ غير متوفر' : '❌ Out of stock');

            let message = `🛍️ ${name}\n\n`;
            message += `📂 ${language === 'ar' ? 'الفئة' : 'Category'}: ${categoryName}\n`;
            message += `💰 ${language === 'ar' ? 'السعر' : 'Price'}: ${product.price} ${language === 'ar' ? 'ش.ج' : 'ILS'}/${unit}\n`;
            message += `📦 ${language === 'ar' ? 'الحالة' : 'Status'}: ${status}\n`;
            message += `🔢 ${language === 'ar' ? 'الكمية المتاحة' : 'Available quantity'}: ${product.stock_quantity} ${unit}\n\n`;
            
            if (description) {
                message += `📝 ${language === 'ar' ? 'الوصف' : 'Description'}:\n${description}\n\n`;
            }

            const keyboard = createProductDetailKeyboard(
                product, 
                showAddToCart && product.stock_quantity > 0, 
                language
            );

            const imageRef = typeof product.image_url === 'string' ? product.image_url.trim() : null;
            if (imageRef) {
                try {
                    // تيليجرام يدعم تمرير URL مباشر أو file_id مباشرة
                    return await ctx.replyWithPhoto(imageRef, {
                        caption: message,
                        reply_markup: { inline_keyboard: keyboard }
                    });
                } catch (e) {
                    // في حال فشل إرسال الصورة لأي سبب، أرسل نص فقط
                }
            }

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing product details:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض تفاصيل المنتج'
                : '❌ Error displaying product details';
            
            return ctx.reply(message);
        }
    }

    async handleAddToCart(ctx, productId, quantity = 1) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const product = await Product.getProductById(productId);
            
            if (!product) {
                const message = language === 'ar' 
                    ? '🚫 المنتج غير موجود'
                    : '🚫 Product not found';
                
                return ctx.answerCbQuery(message);
            }

            if (product.stock_quantity < quantity) {
                const message = language === 'ar' 
                    ? `🚫 الكمية المطلوبة غير متاحة. المتوفر: ${product.stock_quantity}`
                    : `🚫 Requested quantity not available. Available: ${product.stock_quantity}`;
                
                return ctx.answerCbQuery(message);
            }

            const result = await this.cart.addItem(
                userId, 
                productId, 
                quantity, 
                product.price
            );

            if (result.success) {
                const productName = language === 'ar' ? product.name_ar : product.name_en;
                const message = language === 'ar' 
                    ? `✅ تم إضافة ${productName} للعربة`
                    : `✅ ${productName} added to cart`;
                
                return ctx.answerCbQuery(message);
            }
        } catch (error) {
            console.error('Error adding to cart:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في إضافة المنتج للعربة'
                : '❌ Error adding product to cart';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleSearchProducts(ctx, searchTerm, page = 1) {
        try {
            const language = getLanguage(ctx);
            const offset = (page - 1) * this.itemsPerPage;
            
            const result = await Product.searchProducts(
                searchTerm, 
                this.itemsPerPage, 
                offset
            );

            if (!result.products || result.products.length === 0) {
                const message = language === 'ar' 
                    ? `🔍 لم يتم العثور على منتجات تحتوي على: "${searchTerm}"`
                    : `🔍 No products found containing: "${searchTerm}"`;
                
                return ctx.reply(message);
            }

            let message = language === 'ar' 
                ? `🔍 نتائج البحث عن: "${searchTerm}"\n\n`
                : `🔍 Search results for: "${searchTerm}"\n\n`;

            result.products.forEach((product, index) => {
                const name = language === 'ar' ? product.name_ar : product.name_en;
                const description = language === 'ar' ? product.description_ar : product.description_en;
                const categoryName = language === 'ar' ? product.category_name_ar : product.category_name_en;
                const unit = language === 'ar' ? product.unit_ar : product.unit_en;
                const status = product.stock_quantity > 0
                    ? (language === 'ar' ? '✅ متوفر' : '✅ Available')
                    : (language === 'ar' ? '❌ غير متوفر' : '❌ Out of stock');

                message += `${offset + index + 1}. ${name}\n`;
                message += `📂 ${categoryName}\n`;
                message += `💰 ${product.price} ${language === 'ar' ? 'ش.ج' : 'ILS'}/${unit}\n`;
                message += `📦 ${status}\n`;
                if (description) {
                    message += `📝 ${description.substring(0, 40)}${description.length > 40 ? '...' : ''}\n`;
                }
                message += '\n';
            });

            const totalPages = Math.ceil(result.total / this.itemsPerPage);
            message += language === 'ar' 
                ? `📄 صفحة ${page} من ${totalPages}`
                : `📄 Page ${page} of ${totalPages}`;

            const keyboard = result.products.map(product => ([
                {
                    text: language === 'ar' ? product.name_ar : product.name_en,
                    callback_data: `product_${product.id}`
                }
            ]));

            // Add pagination
            if (totalPages > 1) {
                const paginationRow = [];
                
                if (page > 1) {
                    paginationRow.push({
                        text: language === 'ar' ? '◀️ السابق' : '◀️ Previous',
                        callback_data: `search_${searchTerm}_${page - 1}`
                    });
                }
                
                if (page < totalPages) {
                    paginationRow.push({
                        text: language === 'ar' ? 'التالي ▶️' : 'Next ▶️',
                        callback_data: `search_${searchTerm}_${page + 1}`
                    });
                }
                
                if (paginationRow.length > 0) {
                    keyboard.push(paginationRow);
                }
            }

            keyboard.push([{
                text: language === 'ar' ? '🔙 العودة للقائمة الرئيسية' : '🔙 Back to main menu',
                callback_data: 'main_menu'
            }]);

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error searching products:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في البحث'
                : '❌ Error during search';
            
            return ctx.reply(message);
        }
    }

    async handleQuantitySelection(ctx, productId) {
        try {
            const language = getLanguage(ctx);
            const product = await Product.getProductById(productId);
            
            if (!product || product.stock_quantity === 0) {
                const message = language === 'ar' 
                    ? '🚫 المنتج غير متوفر'
                    : '🚫 Product not available';
                
                return ctx.answerCbQuery(message);
            }

            const productName = language === 'ar' ? product.name_ar : product.name_en;
            const message = language === 'ar' 
                ? `🔢 اختر الكمية لـ ${productName}:`
                : `🔢 Select quantity for ${productName}:`;

            const maxQuantity = Math.min(product.stock_quantity, 10);
            const keyboard = [];

            for (let i = 1; i <= maxQuantity; i++) {
                if (keyboard.length === 0 || keyboard[keyboard.length - 1].length === 3) {
                    keyboard.push([]);
                }
                keyboard[keyboard.length - 1].push({
                    text: `${i}`,
                    callback_data: `add_to_cart_${productId}_${i}`
                });
            }

            keyboard.push([{
                text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
                callback_data: `product_${productId}`
            }]);

            return ctx.editMessageReplyMarkup({
                inline_keyboard: keyboard
            });
        } catch (error) {
            console.error('Error handling quantity selection:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في اختيار الكمية'
                : '❌ Error selecting quantity';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handlePopularProducts(ctx) {
        try {
            const language = getLanguage(ctx);
            const products = await Product.getPopularProducts(this.itemsPerPage);

            if (!products || products.length === 0) {
                const message = language === 'ar' 
                    ? '🚫 لا توجد منتجات مشهورة حالياً'
                    : '🚫 No popular products at the moment';
                
                return ctx.reply(message);
            }

            let message = language === 'ar' 
                ? '🔥 المنتجات الأكثر شهرة:\n\n'
                : '🔥 Most Popular Products:\n\n';

            products.forEach((product, index) => {
                const name = language === 'ar' ? product.name_ar : product.name_en;
                const categoryName = language === 'ar' ? product.category_name_ar : product.category_name_en;
                const unit = language === 'ar' ? product.unit_ar : product.unit_en;
                const status = product.stock_quantity > 0
                    ? (language === 'ar' ? '✅ متوفر' : '✅ Available')
                    : (language === 'ar' ? '❌ غير متوفر' : '❌ Out of stock');

                message += `${index + 1}. ${name}\n`;
                message += `📂 ${categoryName}\n`;
                message += `💰 ${product.price} ${language === 'ar' ? 'ش.ج' : 'ILS'}/${unit}\n`;
                message += `📦 ${status}\n\n`;
            });

            const keyboard = products.map(product => ([
                {
                    text: language === 'ar' ? product.name_ar : product.name_en,
                    callback_data: `product_${product.id}`
                }
            ]));

            keyboard.push([{
                text: language === 'ar' ? '🔙 العودة للقائمة الرئيسية' : '🔙 Back to main menu',
                callback_data: 'main_menu'
            }]);

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing popular products:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض المنتجات المشهورة'
                : '❌ Error displaying popular products';
            
            return ctx.reply(message);
        }
    }
}

module.exports = ProductHandler;
