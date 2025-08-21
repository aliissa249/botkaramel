const { categoriesKeyboard, mainKeyboard } = require('../keyboards/mainKeyboards');
const Product = require('../models/Product');
const User = require('../models/User');
const config = require('../config/config');
const { Markup } = require('telegraf');

const menuHandler = async (ctx) => {
  try {
    const user = await User.findByTelegramId(ctx.from.id);
    const lang = user?.language_code || 'ar';

    const text = ctx.message.text;
    
    // التعامل مع أزرار القائمة المختلفة
    if (text.includes('ابدأ التسوق') || text.includes('Start Shopping')) {
      await showCategories(ctx, lang);
    } else if (text.includes('عربة التسوق') || text.includes('My Cart')) {
      const CartHandler = require('./cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleShowCart(ctx);
    } else if (text.includes('طلباتي') || text.includes('My Orders')) {
      const OrderHandler = require('./orderHandler');
      const orderHandler = new OrderHandler();
      await orderHandler.handleMyOrders(ctx);
    } else if (text.includes('العروض والخصومات') || text.includes('Offers & Coupons')) {
      await showOffers(ctx, lang);
    } else if (text.includes('معلومات التوصيل') || text.includes('Delivery Info')) {
      await showDeliveryInfo(ctx, lang);
    } else if (text.includes('خدمة العملاء') || text.includes('Contact Support')) {
      await showSupportInfo(ctx, lang);
    } else if (text.includes('الإعدادات') || text.includes('Settings')) {
      const user = await User.findByTelegramId(ctx.from.id);
      const lang = user?.language_code || 'ar';

      const message = lang === 'en' ?
        '⚙️ Settings\n\nChoose an option:' :
        '⚙️ الإعدادات\n\nاختر خياراً:';

      const keyboard = lang === 'en'
        ? Markup.keyboard([
            ['📱 Phone Settings'],
            ['❌ Cancel Order', '✏️ Edit Order'],
            ['📞 Contact Support', '👤 Account Info'],
            ['🔒 Privacy Policy', '⬅️ Back to Main Menu']
          ]).resize()
        : Markup.keyboard([
            ['📱 إعدادات الهاتف'],
            ['❌ إلغاء طلب', '✏️ تعديل طلب'],
            ['📞 تواصل الدعم', '👤 معلومات الحساب'],
            ['🔒 سياسة الخصوصية', '⬅️ العودة للقائمة الرئيسية']
          ]).resize();

      await ctx.reply(message, keyboard);
    } else if (text.includes('فروعنا') || text.includes('Store Locations')) {
      await showStoreLocations(ctx, lang);
    } else if (text.includes('العودة للقائمة الرئيسية') || text.includes('Back to Main Menu')) {
      await showMainMenu(ctx, lang);
    } else if (
      text.includes('⬅️ رجوع للإعدادات') ||
      text.includes('⬅️ Back to Settings') ||
      text.includes('⬅️ رجوع') ||
      text.includes('⬅️ Back') ||
      text.includes('⬅️ رجوع - Back')
    ) {
      const message = lang === 'en' ?
        '⚙️ Settings\n\nChoose an option:' :
        '⚙️ الإعدادات\n\nاختر خياراً:';
      const keyboard = lang === 'en'
        ? Markup.keyboard([
            ['📱 Phone Settings'],
            ['❌ Cancel Order', '✏️ Edit Order'],
            ['📞 Contact Support', '👤 Account Info'],
            ['🔒 Privacy Policy', '⬅️ Back to Main Menu']
          ]).resize()
        : Markup.keyboard([
            ['📱 إعدادات الهاتف'],
            ['❌ إلغاء طلب', '✏️ تعديل طلب'],
            ['📞 تواصل الدعم', '👤 معلومات الحساب'],
            ['🔒 سياسة الخصوصية', '⬅️ العودة للقائمة الرئيسية']
          ]).resize();
      await ctx.reply(message, keyboard);
    } else if (text.includes('🌐 إعدادات اللغة') || text.includes('Language Settings')) {
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      await settingsHandler.handleLanguageSettings(ctx);
    } else if (text.includes('📱 إعدادات الهاتف') || text.includes('Phone Settings')) {
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      // تفعيل حالة انتظار إدخال الهاتف (يدوي أو عبر مشاركة جهة الاتصال)
      ctx.session.awaitingPhone = true;
      await settingsHandler.handlePhoneSettings(ctx);
    } else if (text.includes('🔔 الإشعارات') || text.includes('Notifications')) {
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      ctx.session.notificationsActive = true;
      await settingsHandler.handleNotificationSettings(ctx);
    } else if (text.includes('👤 معلومات الحساب') || text.includes('Account Info')) {
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      await settingsHandler.handleAccountInfo(ctx);
    } else if (text.includes('🔒 سياسة الخصوصية') || text.includes('Privacy Policy')) {
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      await settingsHandler.handlePrivacyPolicy(ctx);
    } else if (text.includes('📌 تثبيت رقم الهاتف') || text.includes('Set Phone Number')) {
      // إعادة توجيه إلى إعدادات الهاتف لتوحيد التدفق
      const SettingsHandler = require('./settingsHandler');
      const settingsHandler = new SettingsHandler();
      ctx.session.awaitingPhone = true;
      await settingsHandler.handlePhoneSettings(ctx);
    } else if (text.includes('❌ إلغاء طلب') || text.includes('Cancel Order')) {
      ctx.session.orderAction = 'cancel';
      const prompt = lang === 'en'
        ? '❌ Please send your Order ID (the last 8 characters you see in order details) to cancel.'
        : '❌ يرجى إرسال رقم الطلب (آخر 8 محارف الظاهرة في تفاصيل الطلب) للإلغاء.';
      await ctx.reply(prompt);
    } else if (text.includes('✏️ تعديل طلب') || text.includes('Edit Order')) {
      ctx.session.orderAction = 'edit';
      const prompt = lang === 'en'
        ? '✏️ Please send your Order ID (the last 8 characters) to edit notes.'
        : '✏️ يرجى إرسال رقم الطلب (آخر 8 محارف) لتعديل الملاحظات.';
      await ctx.reply(prompt);
    } else if (text.includes('📞 تواصل الدعم') || text.includes('Contact Support')) {
      // تفعيل نمط مراسلة الدعم
      ctx.session.awaitingSupport = true;
      const prompt = lang === 'en'
        ? '💬 Send your message to support.\nYou can go back with "⬅️ Back to Settings".'
        : '💬 أرسل رسالتك إلى الدعم.\nيمكنك الرجوع عبر زر "⬅️ رجوع للإعدادات".';
      await ctx.reply(prompt);
    }

  } catch (error) {
    console.error('خطأ في معالج القائمة:', error);
    
    const errorMessage = ctx.from.language_code === 'en' ? 
      '❌ *Sorry, there was an error. Please try again.*' :
      '❌ *عذراً، حدث خطأ. يرجى المحاولة مرة أخرى.*';
    
    await ctx.replyWithMarkdown(errorMessage);
  }
};

// عرض الفئات
const showCategories = async (ctx, lang) => {
  try {
    const categories = await Product.getCategories();
    
    if (categories.length === 0) {
      const message = lang === 'en' ? 
        '🚫 *No categories available at the moment.*' :
        '🚫 *لا توجد فئات متاحة في الوقت الحالي.*';
      
      await ctx.replyWithMarkdown(message, mainKeyboard(lang));
      return;
    }

    const message = lang === 'en' ? 
      '🛒 *Choose a category to browse products:*' :
      '🛒 *اختر فئة لتصفح المنتجات:*';
    
    await ctx.replyWithMarkdown(
      message, 
      categoriesKeyboard(categories, lang)
    );

  } catch (error) {
    console.error('خطأ في عرض الفئات:', error);
    throw error;
  }
};

// عرض العروض والخصومات
const showOffers = async (ctx, lang) => {
  try {
    const discountedProducts = await Product.getDiscountedProducts(5);
    const featuredProducts = await Product.getFeaturedProducts(3);
    
    let message = '';
    
    if (lang === 'en') {
      message = '🎁 *Current Offers & Discounts*\n\n';
      
      if (discountedProducts.length > 0) {
        message += '💰 *Discounted Products:*\n';
        discountedProducts.forEach((product, index) => {
          const info = Product.formatProductInfo(product, lang);
          message += `${index + 1}. ${info.name} - ${info.priceText}\n`;
        });
        message += '\n';
      }
      
      if (featuredProducts.length > 0) {
        message += '⭐ *Featured Products:*\n';
        featuredProducts.forEach((product, index) => {
          const info = Product.formatProductInfo(product, lang);
          message += `${index + 1}. ${info.name} - ${info.priceText}\n`;
        });
      }
      
      if (discountedProducts.length === 0 && featuredProducts.length === 0) {
        message += 'No special offers available at the moment.\n';
        message += 'Check back later for exciting deals!';
      }
      
    } else {
      message = '🎁 *العروض والخصومات الحالية*\n\n';
      
      if (discountedProducts.length > 0) {
        message += '💰 *منتجات مخفضة السعر:*\n';
        discountedProducts.forEach((product, index) => {
          const info = Product.formatProductInfo(product, lang);
          message += `${index + 1}. ${info.name} - ${info.priceText}\n`;
        });
        message += '\n';
      }
      
      if (featuredProducts.length > 0) {
        message += '⭐ *منتجات مميزة:*\n';
        featuredProducts.forEach((product, index) => {
          const info = Product.formatProductInfo(product, lang);
          message += `${index + 1}. ${info.name} - ${info.priceText}\n`;
        });
      }
      
      if (discountedProducts.length === 0 && featuredProducts.length === 0) {
        message += 'لا توجد عروض خاصة في الوقت الحالي.\n';
        message += 'تابعونا للحصول على عروض مثيرة!';
      }
    }
    
    await ctx.replyWithMarkdown(message, mainKeyboard(lang));

  } catch (error) {
    console.error('خطأ في عرض العروض:', error);
    throw error;
  }
};

// عرض معلومات التوصيل
const showDeliveryInfo = async (ctx, lang) => {
  let message = '';
  
  if (lang === 'en') {
    message = `
🚚 *Delivery Service Information*

📍 *Service Area:* Within ${config.delivery.maxDistance} km from our store
💰 *Base Delivery Fee:* ${config.delivery.baseFee} SYP
📏 *Per Kilometer Fee:* ${config.delivery.feePerKm} SYP
⏰ *Delivery Hours:* ${config.store.openHour}:00 AM - ${config.store.closeHour}:00 PM

🎯 *How it works:*
• Add items to your cart
• Choose delivery option
• Share your location or enter address
• We'll calculate the exact delivery fee
• Complete your order and wait for delivery

📞 *For delivery inquiries:* ${config.store.phone}

*Note:* Delivery times may vary during peak hours and weather conditions.
    `;
  } else {
    message = `
🚚 *معلومات خدمة التوصيل*

📍 *منطقة الخدمة:* ضمن ${config.delivery.maxDistance} كم من المحل
💰 *رسوم التوصيل الأساسية:* ${config.delivery.baseFee} ل.س
📏 *رسوم الكيلومتر الواحد:* ${config.delivery.feePerKm} ل.س
⏰ *ساعات التوصيل:* ${config.store.openHour}:00 ص - ${config.store.closeHour}:00 م

🎯 *كيف يعمل:*
• أضف المنتجات إلى عربة التسوق
• اختر خيار التوصيل
• شارك موقعك أو أدخل العنوان
• سنحسب رسوم التوصيل الدقيقة
• أتمم طلبك وانتظر التوصيل

📞 *لاستفسارات التوصيل:* ${config.store.phone}

*ملاحظة:* قد تختلف أوقات التوصيل خلال ساعات الذروة والظروف الجوية.
    `;
  }
  
  await ctx.replyWithMarkdown(message, mainKeyboard(lang));
};

// عرض معلومات الدعم
const showSupportInfo = async (ctx, lang) => {
  let message = '';
  
  if (lang === 'en') {
    message = `
📞 *Customer Support*

🕐 *Support Hours:* ${config.store.openHour}:00 AM - ${config.store.closeHour}:00 PM
📱 *Phone:* ${config.store.phone}
📍 *Store Address:* ${config.store.address}

💬 *How can we help you?*
• Order inquiries and tracking
• Product availability questions
• Delivery information
• Payment support
• Technical issues
• Feedback and suggestions

📧 *You can also contact us directly through this bot by typing your message.*

*We're here to help you 24/7!*
    `;
  } else {
    message = `
📞 *خدمة العملاء*

🕐 *ساعات الدعم:* ${config.store.openHour}:00 ص - ${config.store.closeHour}:00 م
📱 *الهاتف:* ${config.store.phone}
📍 *عنوان المحل:* ${config.store.address}

💬 *كيف يمكننا مساعدتك؟*
• استفسارات الطلبات وتتبعها
• أسئلة حول توفر المنتجات
• معلومات التوصيل
• دعم الدفع
• المشاكل التقنية
• الملاحظات والاقتراحات

📧 *يمكنك أيضاً التواصل معنا مباشرة عبر هذا البوت بكتابة رسالتك.*

*نحن هنا لمساعدتك على مدار الساعة!*
    `;
  }
  
  await ctx.replyWithMarkdown(message, mainKeyboard(lang));
};

// عرض مواقع المتاجر
const showStoreLocations = async (ctx, lang) => {
  let message = '';
  
  if (lang === 'en') {
    message = `
🏪 *Our Store Locations*

📍 *Main Store:*
${config.store.address}
📱 Phone: ${config.store.phone}
🕐 Hours: ${config.store.openHour}:00 AM - ${config.store.closeHour}:00 PM

🚗 *Pickup Service Available*
• Order through the bot
• Choose "Pickup" option
• Come to our store at your preferred time
• Show your order number
• Take your fresh products!

💡 *Benefits of Pickup:*
• No delivery fees
• Faster service
• Inspect products before taking
• Personal service from our team

*Looking forward to serving you!*
    `;
  } else {
    message = `
🏪 *فروعنا ومواقعنا*

📍 *المحل الرئيسي:*
${config.store.address}
📱 الهاتف: ${config.store.phone}
🕐 ساعات العمل: ${config.store.openHour}:00 ص - ${config.store.closeHour}:00 م

🚗 *خدمة الاستلام من المحل متاحة*
• اطلب عبر البوت
• اختر خيار "استلام من المحل"
• تعال إلى محلنا في الوقت المناسب لك
• أظهر رقم طلبك
• خذ منتجاتك الطازجة!

💡 *مزايا الاستلام من المحل:*
• لا توجد رسوم توصيل
• خدمة أسرع
• فحص المنتجات قبل الاستلام
• خدمة شخصية من فريقنا

*نتطلع لخدمتكم!*
    `;
  }
  
  await ctx.replyWithMarkdown(message, mainKeyboard(lang));
};

// عرض القائمة الرئيسية
const showMainMenu = async (ctx, lang) => {
  const message = lang === 'en' ? 
    '🏠 *Welcome back to the main menu!*\n\nWhat would you like to do?' :
    '🏠 *أهلاً بعودتك إلى القائمة الرئيسية!*\n\nماذا تريد أن تفعل؟';
  
  await ctx.replyWithMarkdown(message, mainKeyboard(lang));
};

module.exports = {
  menuHandler,
  showCategories,
  showOffers,
  showDeliveryInfo,
  showSupportInfo,
  showStoreLocations,
  showMainMenu
};
