const { Telegraf, session } = require('telegraf');
const config = require('./config/config');
const db = require('./database/database');

// معالجات الأوامر
const startHandler = require('./handlers/startHandler');
const { menuHandler } = require('./handlers/menuHandler');
const AdminHandler = require('./handlers/adminHandler');
const AdminProductsHandler = require('./handlers/adminProductsHandler');
const { adminAuth } = require('./middleware/adminAuth');
const NotificationService = require('./services/notificationService');

// إنشاء البوت
const bot = new Telegraf(config.bot.token);

// إنشاء معالجات النظام
const adminHandler = new AdminHandler(bot);
const adminProductsHandler = new AdminProductsHandler();
const notificationService = new NotificationService(bot);
// نسخة مشتركة من معالج الطلبات لإبقاء الحالة المؤقتة
const OrderHandler = require('./handlers/orderHandler');
const orderHandler = new OrderHandler();

// إعداد الجلسات
bot.use(session());

// تهيئة الجلسة الفارغة إذا لم تكن موجودة
bot.use((ctx, next) => {
    ctx.session = ctx.session || {};
    return next();
});

// معالج الأخطاء العام
bot.catch((err, ctx) => {
  console.error(`خطأ في البوت لمستخدم ${ctx.updateType}:`, err);
  
  const errorMessage = ctx.from?.language_code === 'en' ? 
    '❌ *Sorry, something went wrong. Please try again.*' :
    '❌ *عذراً، حدث خطأ. يرجى المحاولة مرة أخرى.*';
  
  ctx.replyWithMarkdown(errorMessage).catch(() => {});
});

// أمر البداية
bot.command('start', startHandler);

// أوامر أساسية أخرى
bot.command('menu', async (ctx) => {
  const { showMainMenu } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showMainMenu(ctx, lang);
});

bot.command('categories', async (ctx) => {
  const { showCategories } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showCategories(ctx, lang);
});

bot.command('cart', async (ctx) => {
  const CartHandler = require('./handlers/cartHandler');
  const cartHandler = new CartHandler();
  await cartHandler.handleShowCart(ctx);
});

bot.command('orders', async (ctx) => {
  await orderHandler.handleMyOrders(ctx);
});

bot.command('offers', async (ctx) => {
  const { showOffers } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showOffers(ctx, lang);
});

bot.command('delivery', async (ctx) => {
  const { showDeliveryInfo } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showDeliveryInfo(ctx, lang);
});

bot.command('support', async (ctx) => {
  const { showSupportInfo } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showSupportInfo(ctx, lang);
});

bot.command('locations', async (ctx) => {
  const { showStoreLocations } = require('./handlers/menuHandler');
  const User = require('./models/User');
  
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  await showStoreLocations(ctx, lang);
});

// أوامر المدير
bot.command('admin', adminAuth, async (ctx) => {
  await adminHandler.showAdminMainMenu(ctx);
});

bot.command('dashboard', adminAuth, async (ctx) => {
  await adminHandler.showDashboard(ctx);
});

bot.command('make_admin', async (ctx) => {
  // فقط المطور يمكنه تعيين مديرين جدد
  const developerId = process.env.DEVELOPER_ID || '123456789'; // يجب تعديل هذا في ملف .env
  
  if (ctx.from.id.toString() !== developerId) {
    await ctx.reply('⛔ هذا الأمر متاح فقط للمطور');
    return;
  }
  
  const args = ctx.message.text.split(' ');
  if (args.length < 2) {
    await ctx.reply('الاستخدام: /make_admin @username أو معرف المستخدم');
    return;
  }
  
  const userId = args[1];
  
  try {
    const User = require('./models/User');
    await User.makeAdmin(parseInt(userId), true);
    await ctx.reply(`✅ تم تعيين المستخدم ${userId} كمدير`);
  } catch (error) {
    console.error('خطأ في تعيين المدير:', error);
    await ctx.reply(`❌ فشل في تعيين المستخدم ${userId} كمدير`);
  }
});

// أمر للرد على العميل من مجموعة الإدارة
bot.command('reply', async (ctx) => {
  try {
    const adminGroupId = process.env.ADMIN_GROUP_ID;
    if (!adminGroupId || ctx.chat?.id?.toString() !== adminGroupId.toString()) {
      return; // السماح بالرد فقط داخل مجموعة الإدارة المحددة
    }
    const parts = ctx.message.text.split(' ').slice(1);
    if (parts.length < 2) {
      await ctx.reply('الاستخدام: /reply <TELEGRAM_ID> <message>');
      return;
    }
    const targetId = parts[0];
    const replyText = parts.slice(1).join(' ');
    await bot.telegram.sendMessage(targetId, `💬 رد من الدعم:\n\n${replyText}`);
    await ctx.reply('✅ تم إرسال الرد');
  } catch (e) {
    console.error('خطأ في تنفيذ /reply:', e);
    await ctx.reply('❌ فشل إرسال الرد');
  }
});

// أمر للحصول على Chat ID (للمطور فقط)
bot.command('get_chat_id', async (ctx) => {
  const developerId = process.env.DEVELOPER_ID || '123456789';
  
  if (ctx.from.id.toString() !== developerId) {
    return; // تجاهل صامت
  }
  
  const chatInfo = {
    chat_id: ctx.chat.id,
    chat_type: ctx.chat.type,
    chat_title: ctx.chat.title || 'بدون عنوان',
    user_id: ctx.from.id,
    user_name: ctx.from.first_name
  };
  
  const message = `📊 **معلومات المحادثة:**
  
🔹 **Chat ID:** \`${chatInfo.chat_id}\`
🔹 **نوع المحادثة:** ${chatInfo.chat_type}
🔹 **عنوان المجموعة:** ${chatInfo.chat_title}
🔹 **معرف المستخدم:** ${chatInfo.user_id}
🔹 **اسم المستخدم:** ${chatInfo.user_name}

📋 **لإعداد هذه المجموعة كمجموعة إدارية:**
\`\`\`
ADMIN_GROUP_ID=${chatInfo.chat_id}
ADMIN_GROUP_ENABLED=true
\`\`\``;

  await ctx.replyWithMarkdown(message);
});

// معالج الرسائل النصية (أزرار القائمة)
bot.on('text', async (ctx) => {
  const text = ctx.message.text;
  
  // تجاهل الأوامر
  if (text.startsWith('/')) {
    return;
  }

  // التقاط رد الإدارة للعميل عند تفعيل جلسة الرد في مجموعة الإدارة
  {
    const adminGroupId = process.env.ADMIN_GROUP_ID;
    if (
      adminGroupId &&
      ctx.chat?.id?.toString() === adminGroupId.toString() &&
      ctx.session.adminReply
    ) {
      const { userId, orderId } = ctx.session.adminReply;
      try {
        await ctx.telegram.sendMessage(
          userId,
          `💬 رد بخصوص الطلب #${(orderId || '').slice(-8)}:\n\n${text}`
        );
        await ctx.reply('✅ تم إرسال الرد للعميل');
      } catch (e) {
        await ctx.reply('❌ فشل إرسال الرد للعميل');
      }
      delete ctx.session.adminReply;
      return;
    }
  }

  
    // التحقق من مراحل الطلب الجارية (رقم الهاتف/الملاحظات)
    {
      const active = orderHandler.activeOrders && orderHandler.activeOrders.get(ctx.from.id);
      if (active) {
        if (active.step === 'phone_number') {
          await orderHandler.handlePhoneNumber(ctx);
          return;
        }
        if (active.step === 'notes') {
          await orderHandler.handleOrderNotes(ctx);
          return;
        }
      }
    }

    // التحقق من جلسات إضافة/تعديل المنتج
    if (ctx.session.productCreation) {
      await adminProductsHandler.handleProductMessage(ctx);
      return;
    }
    if (ctx.session.productEditing) {
      await adminProductsHandler.handleProductEditMessage(ctx);
      return;
    }
    // التحقق من جلسة إضافة كوبون
    if (ctx.session.couponCreation) {
      const couponHandler = require('./handlers/couponHandler');
      await couponHandler.handleCouponMessage(ctx);
      return;
    }
    // التحقق من جلسة تعديل كوبون
    if (ctx.session.couponEditing) {
      const couponHandler = require('./handlers/couponHandler');
      await couponHandler.handleCouponEditMessage(ctx);
      return;
    }
    // التحقق من جلسة البحث عن كوبونات
    if (ctx.session.couponSearch) {
      const couponHandler = require('./handlers/couponHandler');
      await couponHandler.handleCouponSearchMessage(ctx);
      return;
    }
  // معالجة اختيارات طريقة التوصيل والدفع من لوحة الرد
  {
    const choice = text.trim();
    if (choice.includes('توصيل للمنزل') || choice.includes('Home Delivery')) {
      await orderHandler.handleDeliveryMethod(ctx, 'delivery');
      return;
    }
    if (choice.includes('استلام من المحل') || choice.includes('Store Pickup') || choice.includes('Pickup')) {
      await orderHandler.handleDeliveryMethod(ctx, 'pickup');
      return;
    }
    if (choice.includes('الدفع نقداً') || choice.includes('Cash on Delivery') || choice.includes('الدفع عند الاستلام')) {
      await orderHandler.handlePaymentMethod(ctx, 'cash');
      return;
    }
    if (choice.includes('شام كاش') || choice.toLowerCase().includes('sham cash')) {
      await orderHandler.handlePaymentMethod(ctx, 'sham_cash');
      return;
    }
    if (choice.includes('تأكيد الطلب') || choice.toLowerCase().includes('confirm order') || choice.includes('✅')) {
      await orderHandler.handleConfirmOrder(ctx);
      return;
    }
    if (choice.includes('إلغاء') || choice.toLowerCase().includes('cancel') || choice.includes('❌')) {
      // تراجع: العودة لملخص الطلب وخيارات التوصيل
      await orderHandler.handleCheckout(ctx);
      return;
    }
  }

  // اعتراض مراسلة الدعم
  if (ctx.session.awaitingSupport && !text.startsWith('/')) {
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    const backTexts = ['⬅️ رجوع للإعدادات','⬅️ Back to Settings','⬅️ رجوع','⬅️ Back','⬅️ رجوع - Back'];
    if (backTexts.some(bt => text.includes(bt))) {
      delete ctx.session.awaitingSupport;
      const { Markup } = require('telegraf');
      const msg = language === 'en' ? '⚙️ Settings\n\nChoose an option:' : '⚙️ الإعدادات\n\nاختر خياراً:';
      const keyboard = language === 'en'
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
      await ctx.reply(msg, keyboard);
      return;
    }
    // إرسال الرسالة إلى مجموعة الإدارة
    try {
      const adminGroupId = process.env.ADMIN_GROUP_ID;
      const name = `${ctx.from.first_name || ''} ${ctx.from.last_name || ''}`.trim();
      const username = ctx.from.username ? `@${ctx.from.username}` : 'غير متوفر';
      const header = `🆘 رسالة دعم جديدة\n\n👤 الاسم: ${name}\n🆔 Telegram ID: ${ctx.from.id}\n🔹 Username: ${username}\n\n✉️ الرسالة:\n${text}`;
      if (adminGroupId) {
        await bot.telegram.sendMessage(adminGroupId, header);
      }
      delete ctx.session.awaitingSupport;
      const ack = language === 'en' ? '✅ Your message has been forwarded to support. We will contact you soon.' : '✅ تم إرسال رسالتك إلى الدعم، سيتم التواصل معك قريباً.';
      await ctx.reply(ack);
    } catch (e) {
      console.error('خطأ في تحويل رسالة الدعم:', e);
      const err = language === 'en' ? '❌ Error sending message to support' : '❌ حدث خطأ في إرسال الرسالة إلى الدعم';
      await ctx.reply(err);
    }
    return;
  }

  // اعتراض جلسة تثبيت ��لهاتف
  if (ctx.session.awaitingPhone && !text.startsWith('/')) {
    const User = require('./models/User');
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    // السماح بالرجوع من إعدادات الهاتف دون محاولة التحقق من الرقم
    const backTexts = ['⬅️ رجوع للإعدادات','⬅️ Back to Settings','⬅️ رجوع','⬅️ Back','⬅️ رجوع - Back'];
    if (backTexts.some(bt => text.includes(bt))) {
      delete ctx.session.awaitingPhone;
      const { Markup } = require('telegraf');
      const msg = language === 'en' ? '⚙️ Settings\n\nChoose an option:' : '⚙️ الإعدادات\n\nاختر خياراً:';
      const keyboard = language === 'en'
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
      await ctx.reply(msg, keyboard);
      return;
    }
    // تحويل الأرقام العربية إلى إنجليزية ثم إزالة الفراغات والواصلات
    const toLatinDigits = (s) => s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => '٠١٢٣٤٥٦٧٨٩٠١٢٣٤٥٦٧٨٩'.indexOf(d)%10).replace(/[٠-٩]/g, (d)=> '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const normalized = toLatinDigits(text).replace(/\s|-/g, '').trim();
    const phone = normalized;
    const phoneRegex = /^(\+963|0)?9[0-9]{8}$/;
    if (!phoneRegex.test(phone)) {
      const msg = language === 'en'
        ? '❌ Invalid phone number. Please send like: 0987654321'
        : '❌ رقم غير صالح. الرجاء الإرسال بالشكل: 0987654321';
      await ctx.reply(msg);
      return;
    }
    try {
      await User.updatePhoneNumber(ctx.from.id, phone);
      delete ctx.session.awaitingPhone;
      const success = language === 'en' ? '✅ Phone saved successfully' : '✅ تم حفظ رقم الهاتف بنجاح';
      const { mainKeyboard } = require('./keyboards/mainKeyboards');
      await ctx.reply(success, mainKeyboard(language));
    } catch (e) {
      console.error('Error saving phone:', e);
      const err = language === 'en' ? '❌ Error saving phone' : '❌ حدث خطأ أثناء حفظ الرقم';
      await ctx.reply(err);
    }
    return;
  }

  // اعتراض إلغاء/تعديل الطلب عبر رقم مختصر
  if (ctx.session.orderAction && !text.startsWith('/')) {
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    const match = text.match(/[A-Fa-f0-9]{8}$/);
    if (!match) {
      const prompt = language === 'en' ? '❌ Invalid ID. Send last 8 characters.' : '❌ رقم غير صالح. أرسل آخر 8 محارف.';
      await ctx.reply(prompt);
      return;
    }
    const shortId = match[0];
    const OrderHandler = require('./handlers/orderHandler');
    const orderHandler = new OrderHandler();
    if (ctx.session.orderAction === 'cancel') {
      delete ctx.session.orderAction;
      await orderHandler.cancelOrderByUser(ctx, shortId);
      return;
    } else if (ctx.session.orderAction === 'edit') {
      delete ctx.session.orderAction;
      await orderHandler.startEditOrderByUser(ctx, shortId);
      return;
    }
  }

  // إحصائيات الحساب
  if ((text.includes('📊 إحصائيات الحساب') || text.includes('Account Statistics')) && !text.startsWith('/')) {
    try {
      const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
      const User = require('./models/User');
      const { Keyboard } = require('./keyboards');
      const keyboard = new Keyboard();
      const user = await User.findByTelegramId(ctx.from.id);
      if (!user) {
        await ctx.reply(language === 'en' ? '❌ User not found' : '❌ المستخدم غير موجود');
        return;
      }
      const statsRow = await db.get(`
        SELECT 
          COUNT(*) as total_orders,
          SUM(CASE WHEN status='delivered' THEN 1 ELSE 0 END) as delivered_orders,
          SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
          COALESCE(SUM(CASE WHEN status!='cancelled' THEN final_amount ELSE 0 END), 0) as total_spent,
          MAX(created_at) as last_order
        FROM orders
        WHERE user_id = ?
      `, [user.id]);

      const total = statsRow?.total_orders || 0;
      const delivered = statsRow?.delivered_orders || 0;
      const cancelled = statsRow?.cancelled_orders || 0;
      const spent = statsRow?.total_spent || 0;
      const last = statsRow?.last_order ? new Date(statsRow.last_order) : null;

      const msg = language === 'en' ?
        `📊 Account Statistics\n\n` +
        `🧾 Total orders: ${total}\n` +
        `📦 Delivered: ${delivered}\n` +
        `❌ Cancelled: ${cancelled}\n` +
        `💰 Total spent: ${spent.toLocaleString()} SYP\n` +
        (last ? `🕒 Last order: ${last.toLocaleString('en-US')}` : '')
        :
        `📊 إحصائيات الحساب\n\n` +
        `🧾 إجمالي الطلبات: ${total}\n` +
        `📦 المسلمة: ${delivered}\n` +
        `❌ الملغاة: ${cancelled}\n` +
        `💰 إجمالي الإنفاق: ${spent.toLocaleString('ar-SY')} ل.س\n` +
        (last ? `🕒 آخر طلب: ${last.toLocaleString('ar-SY')}` : '');

      await ctx.reply(msg, keyboard.getAccountInfoKeyboard(language));
    } catch (e) {
      console.error('Error building account stats:', e);
      const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
      await ctx.reply(language === 'en' ? '❌ Error fetching statistics' : '❌ خطأ في جلب الإحصائيات');
    }
    return;
  }

  // اعتراض ملاحظات تعديل الطلب
  if (ctx.session.orderEdit && !text.startsWith('/')) {
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    const db = require('./database/database');
    try {
      await db.run('UPDATE orders SET notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [text.trim(), ctx.session.orderEdit.orderId]);
      delete ctx.session.orderEdit;
      const msg = language === 'en' ? '✅ Notes updated successfully' : '✅ تم تحديث الملاحظات بنجاح';
      await ctx.reply(msg);
    } catch (e) {
      console.error('Error updating order notes:', e);
      const err = language === 'en' ? '❌ Error updating notes' : '❌ حدث خطأ أثناء تحديث الملاحظات';
      await ctx.reply(err);
    }
    return;
  }

  // زر تواصل الدعم (عرض معلومات ثم تفعيل المراسلة)
  if ((text.includes('📞 تواصل الدعم') || text.includes('Contact Support')) && !text.startsWith('/')) {
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    const supportMsg = language === 'en' ?
      `📞 Customer Support\n\n🕐 Support Hours: 10:00 AM - 20:00 PM\n\n📱 Phone: +963937175021\n\n📍 Store Address: Syria, Homs, Al-Taweel St., Sh11\n\n💬 How can we help you?\n\n• Order inquiries and tracking\n\n• Product availability questions\n\n• Delivery information\n\n• Payment support\n\n• Technical issues\n\n• Feedback and suggestions\n\n📧 You can also contact us directly through this bot by typing your message.\n\nWe are here to help you 24/7!` :
      `📞 خدمة العملاء\n\n🕐 ساعات الدعم: 10:00 ص - 20:00 م\n\n📱 الهاتف: +963937175021\n\n📍 عنوان المحل: سوريا، حمص ،شارع الطويل ، ش11\n\n💬 كيف يمكننا مساعدتك؟\n\n• استفسارات الطلبات وتتبعها\n\n• أسئلة حول توفر المنتجات\n\n• معلومات التوصيل\n\n• دعم الدفع\n\n• المشاكل التقنية\n\n• الملاحظات والاقتراحات\n\n📧 يمكنك أيضاً التواصل معنا مباشرة عبر هذا البوت بكتابة رسالتك.\n\nنحن هنا لمساعدتك على مدار الساعة!`;
    await ctx.reply(supportMsg);
    ctx.session.awaitingSupport = true;
    return;
  }

  // التعامل مع أزرار القائمة العادية
  if (text.includes('ابدأ التسوق') || 
      text.includes('Start Shopping') ||
      text.includes('عربة التسوق') || 
      text.includes('My Cart') ||
      text.includes('طلباتي') || 
      text.includes('My Orders') ||
      text.includes('العروض') || 
      text.includes('Offers') ||
      text.includes('التوصيل') || 
      text.includes('Delivery') ||
      text.includes('خدمة العملاء') || 
      text.includes('Support') ||
      text.includes('الإعدادات') || 
      text.includes('Settings') ||
      text.includes('فروعنا') || 
      text.includes('Locations') ||
      text.includes('العودة') || 
      text.includes('Back') ||
      text.includes('⬅️ رجوع للإعدادات') ||
      text.includes('⬅️ Back to Settings') ||
      // أزرار الإعدادات المُوسعة
      text.includes('🌐 إعدادات اللغة') || text.includes('Language Settings') ||
      text.includes('📱 إعدادات الهاتف') || text.includes('Phone Settings') ||
      text.includes('📌 تثبيت رقم الهاتف') || text.includes('Set Phone Number') ||
      text.includes('🔔 الإشعارات') || text.includes('Notifications') ||
      text.includes('👤 معلومات الحساب') || text.includes('Account Info') ||
      text.includes('🔒 سياسة الخصوصية') || text.includes('Privacy Policy') ||
      text.includes('❌ إلغاء طلب') || text.includes('Cancel Order') ||
      text.includes('✏️ تعديل طلب') || text.includes('Edit Order') ||
      text.includes('📞 تواصل الدعم') || text.includes('Contact Support')) {
    
    await menuHandler(ctx);
    return;
  }

  // التعامل مع أزرار المدير
  const adminCommands = {
    'لوحة المعلومات': 'dashboard',
    'dashboard': 'dashboard',
    'إدارة الطلبات': 'orders_management',
    'orders management': 'orders_management',
    'إدارة المنتجات': 'products_management',
    'products management': 'products_management',
    'إدارة المستخدمين': 'users_management',
    'users management': 'users_management',
    'تحليلات المبيعات': 'sales_analytics',
    'sales analytics': 'sales_analytics',
    'إدارة المخزون': 'inventory_management',
    'inventory management': 'inventory_management',
    'إدارة الفئات': 'categories_management',
    'categories management': 'categories_management',
    'الإشعارات': 'notifications',
    'notifications': 'notifications',
    'الخروج من لوحة الإدارة': 'exit_admin_panel',
    'exit admin panel': 'exit_admin_panel'
  };

  for (const [key, value] of Object.entries(adminCommands)) {
    if (text.includes(key)) {
      await adminHandler.handleAdminCommand(ctx, value);
      return;
    }
  }
  
  // التعامل مع فئات المنتجات
  const Product = require('./models/Product');
  const User = require('./models/User');
  
  try {
    const user = await User.findByTelegramId(ctx.from.id);
    const lang = user?.language_code || 'ar';
    
    // إزالة الأيقونة من النص للبحث
    const cleanText = text.replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFa-zA-Z\s]/g, '').trim();
    
    const category = await Product.getCategoryByName(cleanText, lang);
    
    if (category) {
      const ProductHandler = (await import('./handlers/productHandler.js')).default;
      const productHandler = new ProductHandler();
      await productHandler.handleShowCategoryProducts(ctx, category.id);
      return;
    }
  } catch (error) {
    console.error('خطأ في معالجة النص:', error);
  }
  
  // رسالة افتراضية للنصوص غير المفهومة
  const user = await User.findByTelegramId(ctx.from.id);
  const lang = user?.language_code || 'ar';
  
  const unknownMessage = lang === 'en' ? 
    "🤔 *Sorry, I didn't understand that.*\n\nPlease use the menu buttons or type /start to see all available options." :
    "🤔 *عذراً، لم أفهم ذلك.*\n\nيرجى استخدام أزرار القائمة أو كتابة /start لرؤية جميع الخيارات المتاحة.";
  
  const { mainKeyboard } = require('./keyboards/mainKeyboards');
  await ctx.replyWithMarkdown(unknownMessage, mainKeyboard(lang));
});

// معالج الأزرار المضمنة (Inline Buttons)
bot.on('callback_query', async (ctx) => {
  try {
    // جواب فوري لتجنب انتهاء صلاحية الاستعلام
    await ctx.answerCbQuery().catch(() => {});
    const data = ctx.callbackQuery.data;
    const User = require('./models/User');
    
    const user = await User.findByTelegramId(ctx.from.id);
    const lang = user?.language_code || 'ar';
    
    if (/^add_\d+$/.test(data)) {
      const productId = parseInt(data.slice(4), 10);
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleAddToCart(ctx, productId, 1);
    } else if (data.startsWith('add_to_cart_')) {
      const parts = data.split('_');
      const productId = parseInt(parts[3], 10);
      const quantity = parseInt(parts[4] || '1', 10);
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleAddToCart(ctx, productId, quantity);
    } else if (data.startsWith('quantity_')) {
      const productId = parseInt(data.replace('quantity_', ''), 10);
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleQuantitySelection(ctx, productId);
    } else if (data.startsWith('update_quantity_')) {
      const parts = data.split('_');
      const productId = parseInt(parts[2], 10);
      const newQty = parseInt(parts[3], 10);
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleUpdateQuantity(ctx, productId, newQty);
    } else if (data.startsWith('remove_item_')) {
      const productId = parseInt(data.replace('remove_item_', ''), 10);
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleRemoveItem(ctx, productId);
    } else if (data.startsWith('cart_decrease_') || data.startsWith('cart_increase_')) {
      const productId = parseInt(data.split('_')[2], 10);
      const delta = data.startsWith('cart_increase_') ? 1 : -1;
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      const items = await cartHandler.cart.getCartItems(ctx.from.id);
      const item = items.find(i => i.product_id === productId);
      const currentQty = item ? item.quantity : 0;
      const newQty = Math.max(0, currentQty + delta);
      await cartHandler.handleUpdateQuantity(ctx, productId, newQty);
    } else if (data.startsWith('increase_') || data.startsWith('decrease_')) {
      const productId = parseInt(data.split('_')[1], 10);
      const delta = data.startsWith('increase_') ? 1 : -1;
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      const items = await cartHandler.cart.getCartItems(ctx.from.id);
      const item = items.find(i => i.product_id === productId);
      const currentQty = item ? item.quantity : 0;
      const newQty = Math.max(0, currentQty + delta);
      await cartHandler.handleUpdateQuantity(ctx, productId, newQty);
    } else if (data === 'show_cart') {
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleShowCart(ctx);
    } else if (data === 'check_inventory') {
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleCheckInventory(ctx);
    } else if (data === 'remove_unavailable') {
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleRemoveUnavailable(ctx);
    } else if (data === 'clear_cart_confirmed') {
      const CartHandler = require('./handlers/cartHandler');
      const cartHandler = new CartHandler();
      await cartHandler.handleClearCart(ctx);
    } else if (data === 'checkout') {
      await orderHandler.handleCheckout(ctx);
    } else if (data === 'set_delivery_address') {
      await orderHandler.handleDeliveryMethod(ctx, 'delivery');
    } else if (data === 'choose_payment' || data === 'choose_payment_method') {
      await orderHandler.handlePaymentMethod(ctx, 'cash');
    } else if (data === 'confirm_order') {
      await orderHandler.handleConfirmOrder(ctx);
    } else if (data.startsWith('category_')) {
      const parts = data.split('_');
      const categoryId = parseInt(parts[1], 10);
      const page = parts.length >= 3 ? parseInt(parts[2], 10) : 1;
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleShowCategoryProducts(ctx, categoryId, page);
    } else if (data.startsWith('product_')) {
      const productId = parseInt(data.replace('product_', ''), 10);
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleShowProductDetails(ctx, productId);
    } else if (data === 'show_categories') {
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      await productHandler.handleShowCategories(ctx);
    } else if (data.startsWith('details_')) {
      const ProductHandler = require('./handlers/productHandler');
      const productHandler = new ProductHandler();
      const productId = parseInt(data.replace('details_', ''), 10);
      await productHandler.handleShowProductDetails(ctx, productId);
    } else if (data.startsWith('admin_reply_')) {
      // تفعيل جلسة رد الإدارة للعميل
      const adminGroupId = process.env.ADMIN_GROUP_ID;
      if (!adminGroupId || ctx.chat?.id?.toString() !== adminGroupId.toString()) {
        await ctx.reply('⛔ هذا الخيار متاح فقط داخل مجموعة الإدارة المحددة');
      } else {
        const parts = data.split('_'); // admin_reply_<userId>_<orderId>
        const userIdStr = parts[2];
        const orderId = parts.slice(3).join('_');
        const userId = parseInt(userIdStr, 10);
        if (!isNaN(userId) && orderId) {
          ctx.session.adminReply = { userId, orderId };
          await ctx.reply('✍️ اكتب الرسالة التي تريد إرسالها للعميل. أرسل /cancel للإلغاء');
        } else {
          await ctx.reply('❌ فشل في قراءة معلومات العميل للرد');
        }
      }
    } else if (
      data.startsWith('admin_category_products_') ||
      data.startsWith('add_product_category_') ||
      data.startsWith('admin_add_product_to_category_') ||
      data.startsWith('edit_product_field_') ||
      data.startsWith('edit_product_') ||
      data.startsWith('admin_edit_product_') ||
      data.startsWith('delete_product_') ||
      data.startsWith('admin_delete_product_') ||
      data.startsWith('toggle_product_') ||
      data.startsWith('admin_products_page_') ||
      data === 'admin_add_product' ||
      data === 'admin_view_all_products' ||
      data === 'admin_low_stock_products' ||
      data === 'admin_back_to_products_management'
    ) {
      await adminProductsHandler.handleProductCallback(ctx);
    } else if (data.startsWith('admin_') || data.startsWith('update_order_') ||
               data.startsWith('orders_') || data === 'refresh_dashboard' || data === 'detailed_analytics' || data.startsWith('admin_coupon') || data.startsWith('toggle_coupon_') || data.startsWith('admin_delete_coupon_') || data.startsWith('admin_edit_coupon_') || data.startsWith('edit_coupon_field_') || data.startsWith('admin_coupons_page_') || data.startsWith('admin_coupons_search_')) {
      // معالجة أزرار المدير
      await adminHandler.handleAdminCallback(ctx);
    }
    
    // تمت الإجابة على الاستعلام مسبقاً
    
  } catch (error) {
    console.error('خطأ في معالجة الزر المضمن:', error);
    
    const errorMessage = ctx.from?.language_code === 'en' ? 
      'Error processing request' : 'خطأ في معالجة الطلب';
    await ctx.reply(errorMessage).catch(() => {});
  }
});

// معالج الصور (تحديث صورة المنتج عبر إرسال صورة مباشرة)
bot.on('photo', async (ctx) => {
  try {
    if (
      ctx.session.productEditing &&
      ctx.session.productEditing.step === 'edit_image_url' &&
      ctx.session.productEditing.productId
    ) {
      const photos = ctx.message.photo || [];
      if (!photos.length) {
        await ctx.reply('❌ لم يتم استلام أي صورة.');
        return;
      }
      const best = photos[photos.length - 1];
      const fileId = best.file_id;
      const productId = ctx.session.productEditing.productId;

      await db.run(
        'UPDATE products SET image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [fileId, productId]
      );

      delete ctx.session.productEditing;
      await ctx.reply('✅ تم تحديث الصورة بنجاح!');
      await adminProductsHandler.showProductManagement(ctx, productId);
      return;
    }
  } catch (error) {
    console.error('خطأ في استقبال الصورة:', error);
    await ctx.reply('❌ حدث خطأ أثناء حفظ الصورة');
  }
});

// معالج الموقع
bot.on('location', async (ctx) => {
  try {
    const { default: orderHandler } = await import('./handlers/orderHandler.js');
    await orderHandler.handleLocationReceived(ctx);
  } catch (error) {
    console.error('خطأ في معالجة الموقع:', error);
  }
});

// معالج رقم الهاتف (مشاركة جهة الاتصال)
bot.on('contact', async (ctx) => {
  try {
    // إذا كان المستخدم ضمن خطوة رقم الهاتف في الطلب، مررها مباشرةً لمسار الطلب
    const active = orderHandler.activeOrders && orderHandler.activeOrders.get(ctx.from.id);
    if (active && active.step === 'phone_number') {
      await orderHandler.handlePhoneNumber(ctx);
      return;
    }

    const User = require('./models/User');
    const language = ctx.from?.language_code === 'en' ? 'en' : 'ar';
    const contactPhone = ctx.message.contact?.phone_number || '';
    // توحيد الصيغة إلى 09XXXXXXXX أو +9639XXXXXXXX
    let phone = contactPhone.replace(/\s|-/g, '').trim();
    if (/^\+9639\d{8}$/.test(phone)) {
      // صيغة دولية صحيحة
    } else if (/^09\d{8}$/.test(phone)) {
      // صيغة محلية صحيحة
    } else if (/^9\d{8}$/.test(phone)) {
      phone = '0' + phone;
    }
    if (!/(^\+9639\d{8}$)|(^09\d{8}$)/.test(phone)) {
      const msg = language === 'en' ? '❌ Invalid shared contact number' : '❌ جهة الاتصال المشتركة تحمل رقم غير صالح';
      await ctx.reply(msg);
      return;
    }
    await User.updatePhoneNumber(ctx.from.id, phone);
    delete ctx.session.awaitingPhone;
    const success = language === 'en' ? '✅ Phone saved successfully' : '✅ تم حفظ رقم الهاتف بنجاح';
    const { mainKeyboard } = require('./keyboards/mainKeyboards');
    await ctx.reply(success, mainKeyboard(language));
  } catch (error) {
    console.error('خطأ في معالجة رقم الهاتف:', error);
  }
});

// تشغيل البوت
const startBot = async () => {
  try {
    // الاتصال بقاعدة البيانات
    await db.connect();
    console.log('✅ تم الاتصال بقاعدة البيانات');
    
    // تشغيل الإشعارات التلقائية
    notificationService.scheduleAutomaticNotifications();
    console.log('📢 تم تفعيل نظام الإشعارات');
    
    // تشغيل البوت
    await bot.launch();
    console.log(`🤖 تم تشغيل البوت بنجاح: @${config.bot.username}`);
    
    // التعامل مع إنهاء البرنامج بشكل لائق
    process.once('SIGINT', () => {
      console.log('🛑 إيقاف البوت...');
      bot.stop('SIGINT');
      db.close();
      process.exit(0);
    });
    
    process.once('SIGTERM', () => {
      console.log('🛑 إيقاف البوت...');
      bot.stop('SIGTERM');
      db.close();
      process.exit(0);
    });
    
  } catch (error) {
    console.error('❌ فشل في تشغيل البوت:', error);
    process.exit(1);
  }
};

// بدء تشغيل البوت إذا تم استدعاؤه مباشرة
if (require.main === module) {
  startBot();
}

module.exports = { bot, startBot };
