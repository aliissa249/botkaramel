const { mainKeyboard } = require('../keyboards/mainKeyboards');
const User = require('../models/User');
const config = require('../config/config');

const startHandler = async (ctx) => {
  try {
    const telegramUser = ctx.from;
    
    // إنشاء أو تحديث المستخدم
    await User.createOrUpdate({
      telegram_id: telegramUser.id,
      username: telegramUser.username,
      first_name: telegramUser.first_name,
      last_name: telegramUser.last_name,
      language_code: telegramUser.language_code || 'ar'
    });

    const user = await User.findByTelegramId(telegramUser.id);
    const lang = user.language_code || 'ar';
    
    let welcomeMessage = '';
    
    if (lang === 'en') {
      welcomeMessage = `
🛒 *Welcome to ${config.store.nameEn}!*

We're delighted to have you here! You can order fresh products with the option of delivery to your doorstep or pickup from our store.

📱 *How to get started:*
• Browse products by categories
• Add items to your cart
• Choose delivery or pickup
• Complete your order

💳 *Available payment methods:*
• Cash on delivery/pickup
• Electronic payment via ShamCash

🚚 *Delivery service available in most areas*
📞 *Customer support: ${config.store.phone}*
📍 *Store location: ${config.store.address}*

Click "🛒 Start Shopping" to begin!
      `;
    } else {
      welcomeMessage = `
🛒 *مرحباً بكم في ${config.store.name}!*

نسعد بوجودكم معنا! يمكنكم طلب منتجاتنا الطازجة مع خيار التوصيل إلى باب منزلكم أو الاستلام من المحل.

📱 *كيفية البدء:*
• تصفح المنتجات حسب الفئات
• أضف المنتجات إلى عربة التسوق
• اختر التوصيل أو الاستلام من المحل
• أتمم طلبك

💳 *خيارات الدفع المتاحة:*
• نقداً عند الاستلام أو التوصيل
• الدفع الإلكتروني عبر شام كاش

🚚 *خدمة التوصيل متاحة في معظم المناطق*
📞 *خدمة العملاء: ${config.store.phone}*
📍 *عنوان المحل: ${config.store.address}*

اضغط على "🛒 ابدأ التسوق" للبدء!
      `;
    }

    // إرسال رسالة الترحيب مع الصورة إذا توفرت
    await ctx.replyWithMarkdown(
      welcomeMessage, 
      mainKeyboard(lang)
    );

    // إرسال رسالة ترحيب إضافية للمستخدمين الجدد
    if (!user.phone_number) {
      const phoneMessage = lang === 'en' ? 
        '📱 *Please share your phone number for better service and order updates.*\n\nGo to Settings → Phone Number' :
        '📱 *يرجى مشاركة رقم هاتفكم للحصول على خدمة أفضل وتحديثات الطلب.*\n\nاذهب إلى الإعدادات ← رقم الهاتف';
      
      await ctx.replyWithMarkdown(phoneMessage);
    }

  } catch (error) {
    console.error('خطأ في معالج البداية:', error);
    
    const errorMessage = ctx.from.language_code === 'en' ? 
      '❌ *Sorry, there was an error. Please try again.*' :
      '❌ *عذراً، حدث خطأ. يرجى المحاولة مرة أخرى.*';
    
    await ctx.replyWithMarkdown(errorMessage, mainKeyboard(ctx.from.language_code));
  }
};

module.exports = startHandler;
