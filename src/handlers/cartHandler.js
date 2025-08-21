const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { createCartKeyboard, createQuantityKeyboard } = require('../keyboards/cartKeyboard');
const { getLanguage } = require('../utils/language');

class CartHandler {
    constructor() {
        this.cart = new Cart();
        this.product = new Product();
    }

    async handleShowCart(ctx, showCheckout = true) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const cartSummary = await this.cart.getCartSummary(userId, language);

            if (cartSummary.isEmpty) {
                const message = language === 'ar' 
                    ? '🛒 عربة التسوق فارغة\n\nابدأ التسوق واضف المنتجات لعربتك!'
                    : '🛒 Your cart is empty\n\nStart shopping and add products to your cart!';

                const keyboard = [[
                    {
                        text: language === 'ar' ? '🛍️ تصفح المنتجات' : '🛍️ Browse Products',
                        callback_data: 'show_categories'
                    }
                ]];

                return ctx.reply(message, {
                    reply_markup: { inline_keyboard: keyboard }
                });
            }

            let message = language === 'ar' 
                ? '🛒 عربة التسوق:\n\n'
                : '🛒 Shopping Cart:\n\n';

            let itemNumber = 1;
            for (const item of cartSummary.items) {
                const availability = item.available
                    ? (language === 'ar' ? '✅' : '✅')
                    : (language === 'ar' ? '❌ غير متوفر' : '❌ Unavailable');

                message += `${itemNumber}. ${item.name}\n`;
                message += `   🔢 ${language === 'ar' ? 'الكمية' : 'Quantity'}: ${item.quantity} ${item.unit}\n`;
                message += `   💰 ${language === 'ar' ? 'السعر' : 'Price'}: ${item.price} ${language === 'ar' ? 'ش.ج' : 'ILS'}/${item.unit}\n`;
                message += `   💵 ${language === 'ar' ? 'المجموع' : 'Total'}: ${item.total.toFixed(2)} ${language === 'ar' ? 'ش.ج' : 'ILS'}\n`;
                message += `   📦 ${availability}\n\n`;
                itemNumber++;
            }

            message += '━━━━━━━━━━━━━━━━━━━━\n';
            message += language === 'ar' 
                ? `🔢 إجمالي العناصر: ${cartSummary.totals.itemCount}\n`
                : `🔢 Total items: ${cartSummary.totals.itemCount}\n`;
            
            message += language === 'ar' 
                ? `💰 المجموع الفرعي: ${cartSummary.totals.subtotal} ش.ج\n`
                : `💰 Subtotal: ${cartSummary.totals.subtotal} ILS\n`;

            if (cartSummary.totals.discount > 0) {
                message += language === 'ar' 
                    ? `🏷️ الخصم: -${cartSummary.totals.discount} ش.ج\n`
                    : `🏷️ Discount: -${cartSummary.totals.discount} ILS\n`;
            }

            message += language === 'ar' 
                ? `💵 المجموع النهائي: ${cartSummary.totals.total} ش.ج`
                : `💵 Total: ${cartSummary.totals.total} ILS`;

            // Check for availability issues
            if (!cartSummary.availability.isValid) {
                message += '\n\n⚠️ ';
                message += language === 'ar' 
                    ? 'هناك مشاكل في توفر بعض المنتجات'
                    : 'There are availability issues with some products';
            }

            const keyboard = createCartKeyboard(
                cartSummary.items, 
                showCheckout && cartSummary.availability.isValid, 
                language
            );

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing cart:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض عربة التسوق'
                : '❌ Error displaying shopping cart';
            
            return ctx.reply(message);
        }
    }

    async handleUpdateQuantity(ctx, productId, newQuantity) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const product = await this.product.getProductById(productId);
            
            if (!product) {
                const message = language === 'ar' 
                    ? '🚫 المنتج غير موجود'
                    : '🚫 Product not found';
                
                return ctx.answerCbQuery(message);
            }

            if (newQuantity > product.stock_quantity) {
                const message = language === 'ar' 
                    ? `🚫 الكمية المطلوبة غير متاحة. المتوفر: ${product.stock_quantity}`
                    : `🚫 Requested quantity not available. Available: ${product.stock_quantity}`;
                
                return ctx.answerCbQuery(message);
            }

            const cart = await this.cart.getOrCreateCart(userId);
            await this.cart.updateItemQuantity(cart.id, productId, newQuantity);

            const productName = language === 'ar' ? product.name_ar : product.name_en;
            
            if (newQuantity === 0) {
                const message = language === 'ar' 
                    ? `🗑️ تم حذف ${productName} من العربة`
                    : `🗑️ ${productName} removed from cart`;
                
                ctx.answerCbQuery(message);
            } else {
                const message = language === 'ar' 
                    ? `✅ تم تحديث كمية ${productName} إلى ${newQuantity}`
                    : `✅ ${productName} quantity updated to ${newQuantity}`;
                
                ctx.answerCbQuery(message);
            }

            // Refresh cart display
            return this.handleShowCart(ctx);
        } catch (error) {
            console.error('Error updating quantity:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في تحديث الكمية'
                : '❌ Error updating quantity';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleRemoveItem(ctx, productId) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const product = await this.product.getProductById(productId);
            const cart = await this.cart.getOrCreateCart(userId);
            
            await this.cart.removeItem(cart.id, productId);

            const productName = product 
                ? (language === 'ar' ? product.name_ar : product.name_en)
                : (language === 'ar' ? 'المنتج' : 'Product');

            const message = language === 'ar' 
                ? `🗑️ تم حذف ${productName} من العربة`
                : `🗑️ ${productName} removed from cart`;
            
            ctx.answerCbQuery(message);

            // Refresh cart display
            return this.handleShowCart(ctx);
        } catch (error) {
            console.error('Error removing item:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في حذف المنتج'
                : '❌ Error removing product';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleClearCart(ctx) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            await this.cart.clearCart(userId);

            const message = language === 'ar' 
                ? '🗑️ تم إفراغ عربة التسوق'
                : '🗑️ Cart cleared';

            const keyboard = [[
                {
                    text: language === 'ar' ? '🛍️ تصفح المنتجات' : '🛍️ Browse Products',
                    callback_data: 'show_categories'
                }
            ]];

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error clearing cart:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في إفراغ العربة'
                : '❌ Error clearing cart';
            
            return ctx.reply(message);
        }
    }

    async handleQuantityMenu(ctx, productId) {
        try {
            const language = getLanguage(ctx);
            const product = await this.product.getProductById(productId);
            
            if (!product) {
                const message = language === 'ar' 
                    ? '🚫 المنتج غير موجود'
                    : '🚫 Product not found';
                
                return ctx.answerCbQuery(message);
            }

            const productName = language === 'ar' ? product.name_ar : product.name_en;
            const message = language === 'ar' 
                ? `🔢 تحديد الكمية لـ ${productName}:`
                : `🔢 Set quantity for ${productName}:`;

            const keyboard = createQuantityKeyboard(
                productId, 
                Math.min(product.stock_quantity, 20), 
                language
            );

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error showing quantity menu:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عرض قائمة الكمية'
                : '❌ Error showing quantity menu';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleCheckInventory(ctx) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const availability = await this.cart.checkItemsAvailability(userId);

            if (availability.isValid) {
                const message = language === 'ar' 
                    ? '✅ جميع المنتجات في عربتك متوفرة'
                    : '✅ All products in your cart are available';
                
                return ctx.answerCbQuery(message);
            }

            let message = '';
            
            if (availability.unavailableItems.length > 0) {
                message += language === 'ar' 
                    ? '❌ المنتجات غير المتوفرة:\n'
                    : '❌ Unavailable products:\n';
                
                availability.unavailableItems.forEach(item => {
                    const name = language === 'ar' ? item.name_ar : item.name_en;
                    const reason = item.issue === 'inactive' 
                        ? (language === 'ar' ? 'غير نشط' : 'inactive')
                        : (language === 'ar' ? 'نفد المخزون' : 'out of stock');
                    
                    message += `• ${name} (${reason})\n`;
                });
            }

            if (availability.lowStockItems.length > 0) {
                message += language === 'ar' 
                    ? '\n⚠️ منتجات بكمية محدودة:\n'
                    : '\n⚠️ Limited stock products:\n';
                
                availability.lowStockItems.forEach(item => {
                    const name = language === 'ar' ? item.name_ar : item.name_en;
                    const unit = language === 'ar' ? item.unit_ar : item.unit_en;
                    message += language === 'ar'
                        ? `• ${name} (متوفر: ${item.available_quantity} ${unit}، مطلوب: ${item.quantity} ${unit})\n`
                        : `• ${name} (available: ${item.available_quantity} ${unit}, requested: ${item.quantity} ${unit})\n`;
                });
            }

            const keyboard = [
                [{
                    text: language === 'ar' ? '🗑️ حذف العناصر غير المتوفرة' : '🗑️ Remove unavailable items',
                    callback_data: 'remove_unavailable'
                }],
                [{
                    text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
                    callback_data: 'show_cart'
                }]
            ];

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error checking inventory:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في فحص المخزون'
                : '❌ Error checking inventory';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleRemoveUnavailable(ctx) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            await this.cart.removeUnavailableItems(userId);

            const message = language === 'ar' 
                ? '🗑️ تم حذف المنتجات غير المتوفرة من العربة'
                : '🗑️ Unavailable products removed from cart';
            
            ctx.answerCbQuery(message);

            // Refresh cart display
            return this.handleShowCart(ctx);
        } catch (error) {
            console.error('Error removing unavailable items:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في حذف المنتجات غير المتوفرة'
                : '❌ Error removing unavailable products';
            
            return ctx.answerCbQuery(message);
        }
    }

    async handleCheckout(ctx) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            const cartSummary = await this.cart.getCartSummary(userId, language);
            
            if (cartSummary.isEmpty) {
                const message = language === 'ar' 
                    ? '🛒 عربة التسوق فارغة'
                    : '🛒 Cart is empty';
                
                return ctx.answerCbQuery(message);
            }

            if (!cartSummary.availability.isValid) {
                const message = language === 'ar' 
                    ? '⚠️ يرجى حل مشاكل توفر المنتجات أولاً'
                    : '⚠️ Please resolve product availability issues first';
                
                return ctx.answerCbQuery(message);
            }

            let message = language === 'ar' 
                ? '🛒 مراجعة الطلب:\n\n'
                : '🛒 Order Review:\n\n';

            cartSummary.items.forEach((item, index) => {
                message += `${index + 1}. ${item.name}\n`;
                message += `   ${item.quantity} ${item.unit} × ${item.price} = ${item.total.toFixed(2)} ${language === 'ar' ? 'ش.ج' : 'ILS'}\n\n`;
            });

            message += '━━━━━━━━━━━━━━━━━━━━\n';
            message += language === 'ar' 
                ? `💵 المجموع النهائي: ${cartSummary.totals.total} ش.ج\n\n`
                : `💵 Total: ${cartSummary.totals.total} ILS\n\n`;

            message += language === 'ar' 
                ? '📋 اختر خيار للمتابعة:'
                : '📋 Choose an option to continue:';

            const keyboard = [
                [{
                    text: language === 'ar' ? '✅ تأكيد الطلب' : '✅ Confirm Order',
                    callback_data: 'confirm_order'
                }],
                [{
                    text: language === 'ar' ? '📍 تحديد عنوان التوصيل' : '📍 Set delivery address',
                    callback_data: 'set_delivery_address'
                }],
                [{
                    text: language === 'ar' ? '💳 اختيار طريقة الدفع' : '💳 Choose payment method',
                    callback_data: 'choose_payment'
                }],
                [{
                    text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
                    callback_data: 'show_cart'
                }]
            ];

            return ctx.reply(message, {
                reply_markup: { inline_keyboard: keyboard }
            });
        } catch (error) {
            console.error('Error during checkout:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في عملية الدفع'
                : '❌ Error during checkout';
            
            return ctx.reply(message);
        }
    }

    async handleGetCartCount(userId) {
        try {
            return await this.cart.getCartItemCount(userId);
        } catch (error) {
            console.error('Error getting cart count:', error);
            return 0;
        }
    }

    async handleApplyDiscount(ctx, discountCode) {
        try {
            const language = getLanguage(ctx);
            const userId = ctx.from.id;
            
            // Here you can implement discount code validation
            // For now, we'll use a simple example
            const validDiscounts = {
                'WELCOME10': 10,
                'SAVE15': 15,
                'VIP20': 20
            };

            const discountPercentage = validDiscounts[discountCode.toUpperCase()];
            
            if (!discountPercentage) {
                const message = language === 'ar' 
                    ? '❌ كود الخصم غير صحيح'
                    : '❌ Invalid discount code';
                
                return ctx.answerCbQuery(message);
            }

            const totals = await this.cart.calculateTotal(userId, discountPercentage);

            const message = language === 'ar' 
                ? `✅ تم تطبيق خصم ${discountPercentage}%\nوفرت: ${totals.discount} ش.ج`
                : `✅ ${discountPercentage}% discount applied\nYou saved: ${totals.discount} ILS`;
            
            ctx.answerCbQuery(message);

            // Refresh cart display with discount
            return this.handleShowCart(ctx);
        } catch (error) {
            console.error('Error applying discount:', error);
            const language = getLanguage(ctx);
            const message = language === 'ar' 
                ? '❌ حدث خطأ في تطبيق الخصم'
                : '❌ Error applying discount';
            
            return ctx.answerCbQuery(message);
        }
    }
}

module.exports = CartHandler;
