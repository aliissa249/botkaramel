const Order = require('../models/Order');
const Cart = require('../models/Cart');
const DeliveryService = require('../services/deliveryService');
const { Keyboard } = require('../keyboards');
const { formatPrice } = require('../utils/language');
const moment = require('moment');

class OrderHandler {
    constructor() {
        this.orderModel = new Order();
        this.cartModel = new Cart();
        this.deliveryService = new DeliveryService();
        this.keyboard = new Keyboard();
        this.activeOrders = new Map(); // لتخزين الطلبات قيد الإنشاء
    }

    // مساعد: جلب الطلب عبر آخر 8 محارف
    async getOrderByShortId(shortId) {
        const orders = await this.orderModel.getUserOrders(0, 100); // لن يُستخدم بهذا الشكل، سنقرأ مباشرة من DB في الطرق أدناه إذا لزم
        return null;
    }

    // إلغاء طلب من قبل المستخدم عبر رقم مختصر (آخر 8)
    async cancelOrderByUser(ctx, shortId) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        try {
            const db = require('../database/database');
            const order = await db.get('SELECT * FROM orders WHERE substr(id, length(id)-7, 8) = ? AND user_id = ?', [shortId, userId]);
            if (!order) {
                const msg = language === 'ar' ? '❌ لم يتم العثور على طلب بهذا الرقم' : '❌ No order found with this ID';
                await ctx.reply(msg);
                return;
            }
            if (order.status !== 'pending' && order.status !== 'confirmed') {
                const msg = language === 'ar' ? '⚠️ لا يمكن إلغاء هذا الطلب في حالته الحالية' : '⚠️ Cannot cancel this order in its current status';
                await ctx.reply(msg);
                return;
            }
            await this.orderModel.updateOrderStatus(order.id, 'cancelled');
            const msg = language === 'ar' ? '✅ تم إلغاء الطلب بنجاح' : '✅ Order cancelled successfully';
            await ctx.reply(msg, this.keyboard.getMainMenuKeyboard(language));
        } catch (e) {
            console.error('Error cancelling order by user:', e);
            const err = language === 'ar' ? '❌ حدث خطأ أثناء الإل��اء' : '❌ Error cancelling order';
            await ctx.reply(err);
        }
    }

    // بدء تعديل ملاحظات الطلب عبر رقم مختصر
    async startEditOrderByUser(ctx, shortId) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        try {
            const db = require('../database/database');
            const order = await db.get('SELECT * FROM orders WHERE substr(id, length(id)-7, 8) = ? AND user_id = ?', [shortId, userId]);
            if (!order) {
                const msg = language === 'ar' ? '❌ لم يتم العثور على طلب بهذا الرقم' : '❌ No order found with this ID';
                await ctx.reply(msg);
                return;
            }
            if (order.status === 'cancelled' || order.status === 'delivered') {
                const msg = language === 'ar' ? '⚠️ لا يمكن تعديل هذا الطلب في حالته الحالية' : '⚠️ Cannot edit this order in its current status';
                await ctx.reply(msg);
                return;
            }
            ctx.session.orderEdit = { orderId: order.id };
            const prompt = language === 'ar' ? '📝 أرسل الملاحظات الجديدة للطلب:' : '📝 Send new order notes:';
            await ctx.reply(prompt);
        } catch (e) {
            console.error('Error starting edit order by user:', e);
            const err = language === 'ar' ? '❌ حدث خطأ' : '❌ Error occurred';
            await ctx.reply(err);
        }
    }

    async handleMyOrders(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            const orders = await this.orderModel.getUserOrders(userId, 10);
            
            if (orders.length === 0) {
                const message = language === 'ar' 
                    ? '📋 لا توجد طلبات سابقة'
                    : '📋 No previous orders';
                
                await ctx.reply(message, this.keyboard.getMainMenuKeyboard(language));
                return;
            }

            let message = language === 'ar' ? '📋 طلباتي:\n\n' : '📋 My Orders:\n\n';
            
            for (const order of orders) {
                const statusText = this.getStatusText(order.status, language);
                const orderDate = moment(order.created_at).format('YYYY/MM/DD HH:mm');
                
                message += language === 'ar'
                    ? `🔸 طلب رقم: ${order.id.slice(-8)}\n`
                    + `📅 التاريخ: ${orderDate}\n`
                    + `💰 المبلغ: ${order.final_amount} ليرة\n`
                    + `📊 الحالة: ${statusText}\n`
                    + `🚚 التوصيل: ${order.delivery_method === 'delivery' ? 'توصيل' : 'استلام'}\n\n`
                    : `🔸 Order #${order.id.slice(-8)}\n`
                    + `📅 Date: ${orderDate}\n`
                    + `💰 Amount: ${order.final_amount} SYP\n`
                    + `📊 Status: ${statusText}\n`
                    + `🚚 Method: ${order.delivery_method === 'delivery' ? 'Delivery' : 'Pickup'}\n\n`;
            }

            const keyboard = this.keyboard.getOrdersKeyboard(language);
            await ctx.reply(message, keyboard);
            
        } catch (error) {
            console.error('Error fetching user orders:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في جلب الطلبات'
                : '❌ Error fetching orders';
            
            await ctx.reply(errorMessage);
        }
    }

    async handleOrderDetails(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        // استخراج رقم الطلب من الرسالة أو السؤال عنه
        const orderIdMatch = ctx.message?.text?.match(/([a-f0-9-]{8,})/);
        
        if (!orderIdMatch) {
            const message = language === 'ar'
                ? 'أرسل رقم الطلب للاطلاع على التفاصيل:'
                : 'Send order ID to view details:';
            
            await ctx.reply(message);
            return;
        }

        const orderId = orderIdMatch[1];
        
        try {
            const order = await this.orderModel.getOrderById(orderId);
            
            if (!order || order.user_id !== userId) {
                const message = language === 'ar' 
                    ? '❌ الطلب غير موجود'
                    : '❌ Order not found';
                
                await ctx.reply(message);
                return;
            }

            const orderDetails = this.formatOrderDetails(order, language);
            const keyboard = this.keyboard.getOrderDetailsKeyboard(order.status, language);
            
            await ctx.reply(orderDetails, keyboard);
            
        } catch (error) {
            console.error('Error fetching order details:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في جلب تفاصيل الطلب'
                : '❌ Error fetching order details';
            
            await ctx.reply(errorMessage);
        }
    }

    async handleCheckout(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            // جلب عناصر العربة
            const cartItems = await this.cartModel.getCartItems(userId);
            
            if (cartItems.length === 0) {
                const message = language === 'ar' 
                    ? '🛒 العربة فارغة! أضف منتجات أولاً'
                    : '🛒 Cart is empty! Add products first';
                
                await ctx.reply(message, this.keyboard.getMainMenuKeyboard(language));
                return;
            }

            // حساب إجمالي المبلغ
            const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

            // إنشاء طلب مؤقت
            const tempOrder = {
                userId,
                items: cartItems,
                subtotal,
                deliveryFee: 0,
                finalAmount: subtotal,
                step: 'delivery_method'
            };

            this.activeOrders.set(userId, tempOrder);

            const orderSummary = this.formatOrderSummary(cartItems, subtotal, language);
            const keyboard = this.keyboard.getDeliveryMethodKeyboard(language);

            await ctx.reply(orderSummary, keyboard);
            
        } catch (error) {
            console.error('Error in checkout:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في إتمام الطلب'
                : '❌ Error processing checkout';
            
            await ctx.reply(errorMessage);
        }
    }

    async handleDeliveryMethod(ctx, method) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder) {
            await this.handleCheckout(ctx);
            return;
        }

        activeOrder.deliveryMethod = method;

        if (method === 'delivery') {
            activeOrder.step = 'delivery_address';
            const message = language === 'ar'
                ? '📍 أرسل عنوانك أو شارك موقعك الحالي:'
                : '📍 Send your address or share your current location:';
            
            const keyboard = this.keyboard.getLocationKeyboard(language);
            await ctx.reply(message, keyboard);
            
        } else {
            // استلام من المحل: تخطي العنوان وطلب رقم الهاتف قبل التأكيد
            activeOrder.deliveryMethod = 'pickup';
            activeOrder.deliveryFee = 0;
            activeOrder.finalAmount = activeOrder.subtotal;
            if (!activeOrder.paymentMethod) {
                activeOrder.paymentMethod = 'cash';
            }
            activeOrder.step = 'phone_number';
            const keyboard = this.keyboard.getPhoneKeyboard('ar');
            await ctx.reply('📱 أرسل رقم هاتفك للتواصل:', keyboard);
        }

        this.activeOrders.set(userId, activeOrder);
    }

    async handleDeliveryAddress(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder || activeOrder.step !== 'delivery_address') {
            return;
        }

        try {
            let deliveryInfo = {};

            if (ctx.message.location) {
                // موقع GPS
                const { latitude, longitude } = ctx.message.location;
                deliveryInfo = {
                    latitude,
                    longitude,
                    address: `موقع GPS: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                };

                // حساب رسوم التوصيل
                const deliveryResult = await this.deliveryService.calculateDeliveryFee(latitude, longitude);
                
                if (!deliveryResult.canDeliver) {
                    await ctx.reply(deliveryResult.message[language]);
                    return;
                }

                activeOrder.deliveryFee = deliveryResult.fee;
                activeOrder.deliveryDistance = deliveryResult.distance;
                activeOrder.estimatedTime = deliveryResult.estimatedTime;

            } else if (ctx.message.text) {
                // عنوان نصي
                const addressText = ctx.message.text;
                const geocodeResult = await this.deliveryService.geocodeAddress(addressText);
                
                if (!geocodeResult.success) {
                    await ctx.reply(geocodeResult.message[language]);
                    return;
                }

                deliveryInfo = {
                    latitude: geocodeResult.latitude,
                    longitude: geocodeResult.longitude,
                    address: addressText,
                    formattedAddress: geocodeResult.formattedAddress
                };

                // حساب رسوم التوصيل
                const deliveryResult = await this.deliveryService.calculateDeliveryFee(
                    geocodeResult.latitude, 
                    geocodeResult.longitude
                );
                
                if (!deliveryResult.canDeliver) {
                    await ctx.reply(deliveryResult.message[language]);
                    return;
                }

                activeOrder.deliveryFee = deliveryResult.fee;
                activeOrder.deliveryDistance = deliveryResult.distance;
                activeOrder.estimatedTime = deliveryResult.estimatedTime;
            }

            activeOrder.deliveryAddress = deliveryInfo.address;
            activeOrder.deliveryLocation = {
                latitude: deliveryInfo.latitude,
                longitude: deliveryInfo.longitude
            };
            activeOrder.finalAmount = activeOrder.subtotal + activeOrder.deliveryFee;
            activeOrder.step = 'payment_method';

            const deliveryMessage = language === 'ar'
                ? `📍 عنوان التوصيل: ${deliveryInfo.address}\n`
                + `💰 رسوم التوصيل: ${activeOrder.deliveryFee} ليرة\n`
                + `🕐 وقت التوصيل المقدر: ${activeOrder.estimatedTime} دقيقة\n\n`
                + `💳 اختر طريقة الدفع:`
                : `📍 Delivery address: ${deliveryInfo.address}\n`
                + `💰 Delivery fee: ${activeOrder.deliveryFee} SYP\n`
                + `🕐 Estimated delivery: ${activeOrder.estimatedTime} minutes\n\n`
                + `💳 Choose payment method:`;

            const keyboard = this.keyboard.getPaymentMethodKeyboard(language);
            await ctx.reply(deliveryMessage, keyboard);

            this.activeOrders.set(userId, activeOrder);

        } catch (error) {
            console.error('Error processing delivery address:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في معالجة العنوان'
                : '❌ Error processing address';
            
            await ctx.reply(errorMessage);
        }
    }

    async handlePaymentMethod(ctx, paymentMethod) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder || activeOrder.step !== 'payment_method') {
            return;
        }

        activeOrder.paymentMethod = paymentMethod;
        activeOrder.step = 'phone_number';

        const message = language === 'ar'
            ? '📱 أرسل رقم هاتفك للتواصل:'
            : '📱 Send your phone number for contact:';

        const keyboard = this.keyboard.getPhoneKeyboard(language);
        await ctx.reply(message, keyboard);

        this.activeOrders.set(userId, activeOrder);
    }

    async handlePhoneNumber(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder || activeOrder.step !== 'phone_number') {
            return;
        }

        let phoneNumber = '';

        if (ctx.message.contact) {
            phoneNumber = ctx.message.contact.phone_number;
        } else if (ctx.message.text) {
            phoneNumber = ctx.message.text.trim();
        }

        if (!this.validatePhoneNumber(phoneNumber)) {
            const message = language === 'ar'
                ? '❌ رقم الهاتف غير صحيح. أرسل رقماً صحيحاً:'
                : '❌ Invalid phone number. Send a valid number:';
            
            await ctx.reply(message);
            return;
        }

        activeOrder.phoneNumber = phoneNumber;
        activeOrder.step = 'notes';

        const message = language === 'ar'
            ? '📝 أضف ملاحظات للطلب (اختياري) أو اكتب "لا توجد":'
            : '📝 Add order notes (optional) or type "none":';

        const keyboard = this.keyboard.getNotesKeyboard(language);
        await ctx.reply(message, keyboard);

        this.activeOrders.set(userId, activeOrder);
    }

    async handleOrderNotes(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder || activeOrder.step !== 'notes') {
            return;
        }

        const notes = ctx.message?.text?.trim();
        if (notes && notes !== 'لا توجد' && notes !== 'none') {
            activeOrder.notes = notes;
        }

        // عرض ملخص الطلب النهائي
        const orderSummary = this.formatFinalOrderSummary(activeOrder, language);
        const keyboard = this.keyboard.getConfirmOrderKeyboard(language);

        await ctx.reply(orderSummary, keyboard);
        
        activeOrder.step = 'confirmation';
        this.activeOrders.set(userId, activeOrder);
    }

    async handleConfirmOrder(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';
        const activeOrder = this.activeOrders.get(userId);

        if (!activeOrder || activeOrder.step !== 'confirmation') {
            return;
        }

        try {
            // ضمان وجود طريقة دفع افتراضية
            if (!activeOrder.paymentMethod) {
                activeOrder.paymentMethod = 'cash';
            }
            // إنشاء الطلب في قاعدة البيانات
            const orderData = {
                userId: activeOrder.userId,
                items: activeOrder.items,
                totalAmount: activeOrder.subtotal,
                deliveryFee: activeOrder.deliveryFee,
                finalAmount: activeOrder.finalAmount,
                deliveryMethod: activeOrder.deliveryMethod,
                paymentMethod: activeOrder.paymentMethod,
                deliveryAddress: activeOrder.deliveryAddress,
                deliveryLocation: activeOrder.deliveryLocation,
                phoneNumber: activeOrder.phoneNumber,
                notes: activeOrder.notes
            };

            const result = await this.orderModel.createOrder(orderData);

            if (result.success) {
                // مسح العربة
                await this.cartModel.clearCart(userId);
                
                // إزالة الطلب المؤقت
                this.activeOrders.delete(userId);

                // رسالة تأكيد للعميل
                const successMessage = language === 'ar'
                    ? `✅ تم تأكيد طلبك بنجاح!\n\n`
                    + `🔸 رقم الطلب: ${result.orderId.slice(-8)}\n`
                    + `💰 المبلغ الإجمالي: ${activeOrder.finalAmount} ليرة\n`
                    + `🕐 وقت التوصيل المقدر: ${activeOrder.estimatedTime || 30} دقيقة\n\n`
                    + `سيتم التواصل معك قريباً لتأكيد الطلب.`
                    : `✅ Order confirmed successfully!\n\n`
                    + `🔸 Order ID: ${result.orderId.slice(-8)}\n`
                    + `💰 Total amount: ${activeOrder.finalAmount} SYP\n`
                    + `🕐 Estimated delivery: ${activeOrder.estimatedTime || 30} minutes\n\n`
                    + `We will contact you soon to confirm the order.`;

                // رسالة مختصرة للعميل
                await ctx.reply('✅ تم إتمام طلبك بنجاح');
                const keyboard = this.keyboard.getMainMenuKeyboard('ar');
                await ctx.reply(successMessage, keyboard);

                // إرسال تفاصيل الطلب لمجموعة الإدارة مع زر الرد
                try {
                  const adminGroupId = process.env.ADMIN_GROUP_ID;
                  if (adminGroupId) {
                    const shortId = result.orderId.slice(-8);
                    const name = `${ctx.from.first_name || ''} ${ctx.from.last_name || ''}`.trim();
                    const username = ctx.from.username ? `@${ctx.from.username}` : 'غير متوفر';
                    let itemsText = '';
                    activeOrder.items.forEach(it => {
                      const n = it.name_ar || it.name || 'منتج';
                      const u = it.unit_ar || it.unit || '';
                      const line = `• ${n} × ${it.quantity} ${u} = ${(it.price * it.quantity).toLocaleString()} ل.س`;
                      itemsText += line + '\n';
                    });
                    const adminMsg =
`🆕 طلب جديد

🔹 رقم الطلب: ${shortId}
👤 العميل: ${name} (${username})
🆔 Telegram ID: ${ctx.from.id}
📱 الهاتف: ${activeOrder.phoneNumber || 'غير متوفر'}
🚚 الطريقة: ${activeOrder.deliveryMethod === 'delivery' ? 'توصيل للمنزل' : 'استلام من المحل'}
💳 الدفع: ${activeOrder.paymentMethod === 'cash' ? 'نقدي' : 'شام كاش'}
${activeOrder.deliveryAddress ? '📍 العنوان: ' + activeOrder.deliveryAddress + '\n' : ''}

🛒 المنتجات:
${itemsText}
💰 المجموع الفرعي: ${activeOrder.subtotal.toLocaleString()} ل.س
🚚 رسوم التوصيل: ${activeOrder.deliveryFee.toLocaleString()} ل.س
💳 المبلغ الإجمالي: ${activeOrder.finalAmount.toLocaleString()} ل.س${activeOrder.notes ? '\n📝 ملاحظات: ' + activeOrder.notes : ''}`;

                    const inline_keyboard = [[{ text: '✉️ رد على العميل', callback_data: `admin_reply_${activeOrder.userId}_${result.orderId}` }]];
                    await ctx.telegram.sendMessage(adminGroupId, adminMsg, { reply_markup: { inline_keyboard } });
                  }
                } catch (e) {
                  console.error('Error notifying admin group:', e);
                }

            } else {
                throw new Error(result.error);
            }

        } catch (error) {
            console.error('Error confirming order:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في تأكيد الطلب. يرجى المحاولة مرة أخرى'
                : '❌ Error confirming order. Please try again';
            
            await ctx.reply(errorMessage);
        }
    }

    formatOrderSummary(items, subtotal, language) {
        // عرض عربي فقط مع دعم أسماء/وحدات الحقول العربية الموجودة في عناصر العربة
        let message = '🛒 ملخص طلبك:\n\n';
        
        items.forEach(item => {
            const name = item.name_ar || item.name || 'منتج';
            const unit = item.unit_ar || item.unit || '';
            message += `• ${name} x ${item.quantity} ${unit} = ${formatPrice(item.price * item.quantity, language)}\n`;
        });
        
        message += `\n💰 المجموع: ${formatPrice(subtotal, language)}\n\n🚚 اختر طريقة التوصيل:`;
        return message;
    }

    formatFinalOrderSummary(order, language) {
        // عرض عربي فقط واعتماد الاسم/الوحدة بالعربية
        let message = '📋 ملخص الطلب النهائي:\n\n';
        
        order.items.forEach(item => {
            const name = item.name_ar || item.name || 'منتج';
            const unit = item.unit_ar || item.unit || '';
            message += `• ${name} x ${item.quantity} ${unit} = ${formatPrice(item.price * item.quantity, language)}\n`;
        });
        
        message += `\n�� المجموع الفرعي: ${formatPrice(order.subtotal, language)}\n`
            + `🚚 رسوم التوصيل: ${formatPrice(order.deliveryFee, language)}\n`
            + `💳 المبلغ الإجمالي: ${formatPrice(order.finalAmount, language)}\n\n`
            + `🚚 التوصيل: ${order.deliveryMethod === 'delivery' ? 'توصيل للمنزل' : 'استلام من المحل'}\n`
            + `💳 الدفع: ${order.paymentMethod === 'cash' ? 'نقدي' : 'شام كاش'}\n`
            + `📱 الهاتف: ${order.phoneNumber}\n`
            + (order.deliveryAddress ? `📍 العنوان: ${order.deliveryAddress}\n` : '')
            + (order.notes ? `📝 ملاحظات: ${order.notes}\n` : '')
            + `\n✅ تأكيد الطلب؟`;
        
        return message;
    }

    formatOrderDetails(order, language) {
        const statusText = this.getStatusText(order.status, 'ar');
        const orderDate = moment(order.created_at).format('YYYY/MM/DD HH:mm');
        
        let message = `📋 تفاصيل الطلب #${order.id.slice(-8)}\n\n`;
        
        message += `📅 تاريخ الطلب: ${orderDate}\n`
            + `📊 الحالة: ${statusText}\n`
            + `🚚 التوصيل: ${order.delivery_method === 'delivery' ? 'توصيل للمنزل' : 'استلام من المحل'}\n`
            + `💳 الدفع: ${order.payment_method === 'cash' ? 'نقدي' : 'شام كاش'}\n`
            + `📱 الهاتف: ${order.phone_number}\n\n`;
        
        if (order.delivery_address) {
            message += `📍 عنوان التوصيل: ${order.delivery_address}\n\n`;
        }
        
        message += '🛒 المنتجات:\n';
        
        order.items.forEach(item => {
            const name = item.name_ar || item.name || 'منتج';
            const unit = item.unit_ar || item.unit || '';
            message += `• ${name} x ${item.quantity} ${unit} = ${formatPrice(item.price * item.quantity, 'ar')}\n`;
        });
        
        message += `\n💰 المجموع الفرعي: ${formatPrice(order.total_amount, 'ar')}\n`
            + `🚚 رسوم التوصيل: ${formatPrice(order.delivery_fee, 'ar')}\n`
            + `💳 المبلغ الإجمالي: ${formatPrice(order.final_amount, 'ar')}`;
        
        if (order.notes) {
            message += `\n\n📝 ملاحظات: ${order.notes}`;
        }
        
        return message;
    }

    getStatusText(status, language) {
        const statusTexts = {
            ar: {
                pending: '⏳ في الانتظار',
                confirmed: '✅ مؤكد',
                preparing: '👨‍🍳 قيد التحضير',
                ready: '📦 جاهز للتوصيل',
                delivered: '🚚 تم التوصيل',
                cancelled: '❌ ملغي'
            },
            en: {
                pending: '⏳ Pending',
                confirmed: '✅ Confirmed',
                preparing: '👨‍🍳 Preparing',
                ready: '📦 Ready',
                delivered: '🚚 Delivered',
                cancelled: '❌ Cancelled'
            }
        };
        
        return statusTexts[language][status] || status;
    }

    validatePhoneNumber(phone) {
        // تحقق من صحة رقم الهاتف السوري
        const phoneRegex = /^(\+963|0)?9[0-9]{8}$/;
        return phoneRegex.test(phone.replace(/[\s-]/g, ''));
    }

    async notifyAdminNewOrder(orderId, orderData) {
        // إشعار الإدارة بطلب جديد
        // يمكن إضافة منطق إرسال رسائل للمديرين هنا
        console.log('New order created:', orderId);
    }
}

module.exports = OrderHandler;
