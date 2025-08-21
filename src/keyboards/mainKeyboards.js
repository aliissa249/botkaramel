const { Markup } = require('telegraf');

// لوحة المفاتيح الرئيسية
const mainKeyboard = (lang = 'ar') => {
  if (lang === 'en') {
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
};

// لوحة الفئات
const categoriesKeyboard = (categories, lang = 'ar') => {
  const buttons = [];
  
  for (let i = 0; i < categories.length; i += 2) {
    const row = [];
    const category1 = categories[i];
    const category2 = categories[i + 1];
    
    const name1 = lang === 'en' ? category1.name_en : category1.name_ar;
    const name2 = category2 ? (lang === 'en' ? category2.name_en : category2.name_ar) : null;
    
    row.push(`${category1.icon} ${name1}`);
    if (name2) {
      row.push(`${category2.icon} ${name2}`);
    }
    
    buttons.push(row);
  }
  
  const backText = lang === 'en' ? '⬅️ Back to Main Menu' : '⬅️ العودة للقائمة الرئيسية';
  buttons.push([backText]);
  
  return Markup.keyboard(buttons).resize();
};

// لوحة عربة التسوق
const cartKeyboard = (lang = 'ar') => {
  if (lang === 'en') {
    return Markup.keyboard([
      ['🛒 Continue Shopping', '🗑️ Clear Cart'],
      ['📝 Checkout', '⬅️ Back to Main Menu']
    ]).resize();
  }
  
  return Markup.keyboard([
    ['🛒 متابعة التسوق', '🗑️ إفراغ العربة'],
    ['📝 إتمام الطلب', '⬅️ العودة للقائمة الرئيسية']
  ]).resize();
};

// لوحة الطلب (توصيل أو استلام)
const orderTypeKeyboard = (lang = 'ar') => {
  if (lang === 'en') {
    return Markup.keyboard([
      ['🚚 Delivery', '🏪 Pickup'],
      ['⬅️ Back']
    ]).resize();
  }
  
  return Markup.keyboard([
    ['🚚 توصيل', '🏪 استلام من المحل'],
    ['⬅️ رجوع']
  ]).resize();
};

// لوحة طرق الدفع
const paymentKeyboard = (lang = 'ar') => {
  if (lang === 'en') {
    return Markup.keyboard([
      ['💰 Cash on Delivery', '💳 ShamCash'],
      ['⬅️ Back']
    ]).resize();
  }
  
  return Markup.keyboard([
    ['💰 الدفع نقداً', '💳 شام كاش'],
    ['⬅️ رجوع']
  ]).resize();
};

// لوحة الإعدادات
const settingsKeyboard = (lang = 'ar') => {
  if (lang === 'en') {
    return Markup.keyboard([
      ['🌐 Language: العربية', '📱 Phone Number'],
      ['🔔 Notifications', '⬅️ Back to Main Menu']
    ]).resize();
  }
  
  return Markup.keyboard([
    ['🌐 اللغة: English', '📱 رقم الهاتف'],
    ['🔔 الإشعارات', '⬅️ العودة للقائمة الرئيسية']
  ]).resize();
};

// أزرار مضمنة للمنتجات
const productInlineKeyboard = (productId, lang = 'ar') => {
  if (lang === 'en') {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback('➖', `decrease_${productId}`),
        Markup.button.callback('🛒 Add to Cart', `add_${productId}`),
        Markup.button.callback('➕', `increase_${productId}`)
      ],
      [Markup.button.callback('📝 Product Details', `details_${productId}`)]
    ]);
  }
  
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('➖', `decrease_${productId}`),
      Markup.button.callback('🛒 أضف للعربة', `add_${productId}`),
      Markup.button.callback('➕', `increase_${productId}`)
    ],
    [Markup.button.callback('📝 تفاصيل المنتج', `details_${productId}`)]
  ]);
};

// أزرار مضمنة لعربة التسوق
const cartItemInlineKeyboard = (productId, lang = 'ar') => {
  if (lang === 'en') {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback('➖', `cart_decrease_${productId}`),
        Markup.button.callback('➕', `cart_increase_${productId}`),
        Markup.button.callback('🗑️', `cart_remove_${productId}`)
      ]
    ]);
  }
  
  return Markup.inlineKeyboard([
    [
      Markup.button.callback('➖', `cart_decrease_${productId}`),
      Markup.button.callback('➕', `cart_increase_${productId}`),
      Markup.button.callback('🗑️', `cart_remove_${productId}`)
    ]
  ]);
};

// أزرار الطلبات
const orderStatusInlineKeyboard = (orderId, status, lang = 'ar') => {
  const buttons = [];
  
  if (lang === 'en') {
    buttons.push([Markup.button.callback('📋 Order Details', `order_details_${orderId}`)]);
    
    if (status === 'pending') {
      buttons.push([Markup.button.callback('❌ Cancel Order', `cancel_order_${orderId}`)]);
    } else if (status === 'delivered') {
      buttons.push([Markup.button.callback('⭐ Rate Order', `rate_order_${orderId}`)]);
    }
  } else {
    buttons.push([Markup.button.callback('📋 تفاصيل الطلب', `order_details_${orderId}`)]);
    
    if (status === 'pending') {
      buttons.push([Markup.button.callback('❌ إلغاء الطلب', `cancel_order_${orderId}`)]);
    } else if (status === 'delivered') {
      buttons.push([Markup.button.callback('⭐ تقييم الطلب', `rate_order_${orderId}`)]);
    }
  }
  
  return Markup.inlineKeyboard(buttons);
};

// إزالة لوحة المفاتيح
const removeKeyboard = () => {
  return Markup.removeKeyboard();
};

module.exports = {
  mainKeyboard,
  categoriesKeyboard,
  cartKeyboard,
  orderTypeKeyboard,
  paymentKeyboard,
  settingsKeyboard,
  productInlineKeyboard,
  cartItemInlineKeyboard,
  orderStatusInlineKeyboard,
  removeKeyboard
};
