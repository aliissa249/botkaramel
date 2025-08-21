function createCartKeyboard(items, showCheckout = true, language = 'ar') {
    const keyboard = [];

    if (items && items.length > 0) {
        // Cart management buttons
        keyboard.push([
            {
                text: language === 'ar' ? '🔄 تحديث العربة' : '🔄 Update Cart',
                callback_data: 'update_cart'
            },
            {
                text: language === 'ar' ? '🗑️ إفراغ العربة' : '🗑️ Clear Cart',
                callback_data: 'clear_cart_confirm'
            }
        ]);

        // Item management buttons (show first few items)
        const maxVisibleItems = 3;
        for (let i = 0; i < Math.min(items.length, maxVisibleItems); i++) {
            const item = items[i];
            keyboard.push([
                {
                    text: `📝 ${item.name}`,
                    callback_data: `edit_item_${item.id}`
                },
                {
                    text: language === 'ar' ? '➖' : '➖',
                    callback_data: `decrease_${item.id}`
                },
                {
                    text: `${item.quantity}`,
                    callback_data: `quantity_menu_${item.id}`
                },
                {
                    text: language === 'ar' ? '➕' : '➕',
                    callback_data: `increase_${item.id}`
                }
            ]);
        }

        // Show more items button if needed
        if (items.length > maxVisibleItems) {
            keyboard.push([{
                text: language === 'ar' ? '👁️ عرض جميع العناصر' : '👁️ View all items',
                callback_data: 'show_all_items'
            }]);
        }

        // Inventory check
        keyboard.push([{
            text: language === 'ar' ? '📋 فحص المخزون' : '📋 Check inventory',
            callback_data: 'check_inventory'
        }]);

        // Discount code
        keyboard.push([{
            text: language === 'ar' ? '🏷️ كود خصم' : '🏷️ Discount code',
            callback_data: 'enter_discount'
        }]);

        // Checkout button
        if (showCheckout) {
            keyboard.push([{
                text: language === 'ar' ? '✅ متابعة الدفع' : '✅ Proceed to checkout',
                callback_data: 'checkout'
            }]);
        }
    }

    // Navigation buttons
    keyboard.push([
        {
            text: language === 'ar' ? '🛍️ متابعة التسوق' : '🛍️ Continue shopping',
            callback_data: 'show_categories'
        },
        {
            text: language === 'ar' ? '🏠 القائمة الرئيسية' : '🏠 Main menu',
            callback_data: 'main_menu'
        }
    ]);

    return keyboard;
}

function createQuantityKeyboard(productId, maxQuantity = 10, language = 'ar') {
    const keyboard = [];

    // Quantity buttons (up to 3 per row)
    for (let i = 1; i <= maxQuantity; i += 3) {
        const row = [];
        
        for (let j = i; j < i + 3 && j <= maxQuantity; j++) {
            row.push({
                text: `${j}`,
                callback_data: `update_quantity_${productId}_${j}`
            });
        }
        
        keyboard.push(row);
    }

    // Special quantities
    const specialRow = [];
    
    if (maxQuantity > 10) {
        specialRow.push({
            text: '15',
            callback_data: `update_quantity_${productId}_15`
        });
    }
    
    if (maxQuantity > 15) {
        specialRow.push({
            text: '20',
            callback_data: `update_quantity_${productId}_20`
        });
    }

    specialRow.push({
        text: language === 'ar' ? '🗑️ حذف' : '🗑️ Remove',
        callback_data: `remove_item_${productId}`
    });

    if (specialRow.length > 0) {
        keyboard.push(specialRow);
    }

    // Navigation
    keyboard.push([{
        text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
        callback_data: 'show_cart'
    }]);

    return keyboard;
}

function createCartItemKeyboard(item, language = 'ar') {
    const keyboard = [
        [
            {
                text: language === 'ar' ? '➖' : '➖',
                callback_data: `decrease_${item.id}`
            },
            {
                text: `${item.quantity}`,
                callback_data: `quantity_menu_${item.id}`
            },
            {
                text: language === 'ar' ? '➕' : '➕',
                callback_data: `increase_${item.id}`
            }
        ],
        [
            {
                text: language === 'ar' ? '🗑️ حذف من العربة' : '🗑️ Remove from cart',
                callback_data: `remove_item_${item.id}`
            }
        ],
        [
            {
                text: language === 'ar' ? '📝 تفاصيل المنتج' : '📝 Product details',
                callback_data: `product_${item.id}`
            }
        ],
        [
            {
                text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
                callback_data: 'show_cart'
            }
        ]
    ];

    return keyboard;
}

function createClearCartConfirmKeyboard(language = 'ar') {
    return [
        [
            {
                text: language === 'ar' ? '✅ نعم، إفراغ العربة' : '✅ Yes, clear cart',
                callback_data: 'clear_cart_confirmed'
            }
        ],
        [
            {
                text: language === 'ar' ? '❌ لا، الإلغاء' : '❌ No, cancel',
                callback_data: 'show_cart'
            }
        ]
    ];
}

function createCheckoutKeyboard(language = 'ar') {
    return [
        [
            {
                text: language === 'ar' ? '📍 عنوان التوصيل' : '📍 Delivery address',
                callback_data: 'set_delivery_address'
            }
        ],
        [
            {
                text: language === 'ar' ? '💳 طريقة الدفع' : '💳 Payment method',
                callback_data: 'choose_payment_method'
            }
        ],
        [
            {
                text: language === 'ar' ? '📝 ملاحظات خاصة' : '📝 Special notes',
                callback_data: 'add_order_notes'
            }
        ],
        [
            {
                text: language === 'ar' ? '⏰ وقت التوصيل المفضل' : '⏰ Preferred delivery time',
                callback_data: 'set_delivery_time'
            }
        ],
        [
            {
                text: language === 'ar' ? '✅ تأكيد الطلب' : '✅ Confirm order',
                callback_data: 'confirm_order'
            }
        ],
        [
            {
                text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
                callback_data: 'show_cart'
            }
        ]
    ];
}

function createDiscountKeyboard(language = 'ar') {
    const commonDiscounts = [
        { code: 'WELCOME10', label: language === 'ar' ? '🎉 ترحيب 10%' : '🎉 Welcome 10%' },
        { code: 'SAVE15', label: language === 'ar' ? '💰 وفر 15%' : '💰 Save 15%' },
        { code: 'VIP20', label: language === 'ar' ? '⭐ VIP 20%' : '⭐ VIP 20%' }
    ];

    const keyboard = commonDiscounts.map(discount => ([{
        text: discount.label,
        callback_data: `apply_discount_${discount.code}`
    }]));

    keyboard.push([{
        text: language === 'ar' ? '✏️ إدخال كود مخصص' : '✏️ Enter custom code',
        callback_data: 'enter_custom_discount'
    }]);

    keyboard.push([{
        text: language === 'ar' ? '🔙 العودة للعربة' : '🔙 Back to cart',
        callback_data: 'show_cart'
    }]);

    return keyboard;
}

function createPaymentMethodKeyboard(language = 'ar') {
    return [
        [
            {
                text: language === 'ar' ? '💵 الدفع عند الاستلام' : '💵 Cash on delivery',
                callback_data: 'payment_cash'
            }
        ],
        [
            {
                text: language === 'ar' ? '💳 بطاقة ائتمان' : '💳 Credit card',
                callback_data: 'payment_card'
            }
        ],
        [
            {
                text: language === 'ar' ? '📱 محفظة رقمية' : '📱 Digital wallet',
                callback_data: 'payment_digital'
            }
        ],
        [
            {
                text: language === 'ar' ? '🏧 تحويل بنكي' : '🏧 Bank transfer',
                callback_data: 'payment_transfer'
            }
        ],
        [
            {
                text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
                callback_data: 'checkout'
            }
        ]
    ];
}

function createDeliveryTimeKeyboard(language = 'ar') {
    const timeSlots = [
        { time: '09:00-12:00', label: language === 'ar' ? '🌅 صباحاً (9-12)' : '🌅 Morning (9-12)' },
        { time: '12:00-15:00', label: language === 'ar' ? '☀️ ظهراً (12-3)' : '☀️ Afternoon (12-3)' },
        { time: '15:00-18:00', label: language === 'ar' ? '🌤️ عصراً (3-6)' : '🌤️ Evening (3-6)' },
        { time: '18:00-21:00', label: language === 'ar' ? '🌙 مساءً (6-9)' : '🌙 Night (6-9)' }
    ];

    const keyboard = timeSlots.map(slot => ([{
        text: slot.label,
        callback_data: `delivery_time_${slot.time}`
    }]));

    keyboard.push([{
        text: language === 'ar' ? '📅 تحديد تاريخ آخر' : '📅 Choose different date',
        callback_data: 'choose_delivery_date'
    }]);

    keyboard.push([{
        text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
        callback_data: 'checkout'
    }]);

    return keyboard;
}

function createOrderConfirmationKeyboard(language = 'ar') {
    return [
        [
            {
                text: language === 'ar' ? '✅ تأكيد نهائي' : '✅ Final confirmation',
                callback_data: 'final_confirm_order'
            }
        ],
        [
            {
                text: language === 'ar' ? '📝 تعديل الطلب' : '📝 Edit order',
                callback_data: 'edit_order'
            }
        ],
        [
            {
                text: language === 'ar' ? '❌ إلغاء الطلب' : '❌ Cancel order',
                callback_data: 'cancel_order'
            }
        ]
    ];
}

module.exports = {
    createCartKeyboard,
    createQuantityKeyboard,
    createCartItemKeyboard,
    createClearCartConfirmKeyboard,
    createCheckoutKeyboard,
    createDiscountKeyboard,
    createPaymentMethodKeyboard,
    createDeliveryTimeKeyboard,
    createOrderConfirmationKeyboard
};
