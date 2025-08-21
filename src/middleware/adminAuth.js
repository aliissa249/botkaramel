const User = require('../models/User');
const config = require('../config/config');

/**
 * Middleware للتحقق من صلاحيات المدير مع دعم المجموعات
 */
const adminAuth = async (ctx, next) => {
  try {
    const telegramId = ctx.from.id;
    const chatId = ctx.chat.id;
    const chatType = ctx.chat.type;
    
    // إعدادات المجموعة الإدارية
    const adminGroupEnabled = process.env.ADMIN_GROUP_ENABLED === 'true';
    const adminGroupId = process.env.ADMIN_GROUP_ID;
    
    let isAuthorized = false;
    
    // التحقق من صلاحيات المجموعة الإدارية
    if (adminGroupEnabled && adminGroupId) {
      // إذا كانت الرسالة من المجموعة الإدارية
      if (chatId.toString() === adminGroupId) {
        try {
          // التحقق من أن المستخدم مدير في المجموعة
          const chatMember = await ctx.telegram.getChatMember(chatId, telegramId);
          if (['creator', 'administrator'].includes(chatMember.status)) {
            // التحقق الإضافي من كونه مدير في النظام
            const isSystemAdmin = await User.isAdmin(telegramId) || config.admins?.includes(telegramId);
            if (isSystemAdmin) {
              isAuthorized = true;
            }
          }
        } catch (error) {
          console.log('خطأ في التحقق من عضوية المجموعة:', error.message);
        }
      }
      // إذا لم تكن من المجموعة الإدارية، تجاهل الأوامر الإدارية في المجموعات الأخرى
      else if (chatType !== 'private') {
        return; // تجاهل صامت للأوامر في مجموعات أخرى
      }
    }
    
    // التحقق التقليدي للمحادثات الخاصة أو إذا لم تكن المجموعة مفعلة
    if (!isAuthorized && chatType === 'private') {
      isAuthorized = await User.isAdmin(telegramId) || config.admins?.includes(telegramId);
    }
    
    // حل مؤقت - تحقق من DEVELOPER_ID مباشرة
    if (!isAuthorized && telegramId.toString() === process.env.DEVELOPER_ID) {
      isAuthorized = true;
    }
    
    if (!isAuthorized) {
      const user = await User.findByTelegramId(telegramId);
      const language = user?.language_code || 'ar';
      
      let messages;
      if (adminGroupEnabled && adminGroupId) {
        messages = {
          ar: '⛔ للوصول لأوامر الإدارة:\n• استخدم المجموعة الإدارية\n• أو تواصل في المحادثة الخاصة إذا كنت مدير',
          en: '⛔ To access admin commands:\n• Use the admin group\n• Or chat privately if you are an admin'
        };
      } else {
        messages = {
          ar: '⛔ عذراً، هذا الأمر متاح فقط للمديرين',
          en: '⛔ Sorry, this command is only available for admins'
        };
      }
      
      await ctx.reply(messages[language]);
      return;
    }
    
    ctx.isAdmin = true;
    ctx.adminContext = {
      isGroupAdmin: chatType !== 'private' && chatId.toString() === adminGroupId,
      chatType: chatType
    };
    
    await next();
  } catch (error) {
    console.error('خطأ في التحقق من صلاحيات المدير:', error);
    await ctx.reply('❌ خطأ في التحقق من الصلاحيات');
  }
};

/**
 * التحقق السريع من المدير دون middleware
 */
const checkAdminPermission = async (telegramId) => {
  try {
    return await User.isAdmin(telegramId);
  } catch (error) {
    console.error('خطأ في التحقق من صلاحيات المدير:', error);
    return false;
  }
};

module.exports = {
  adminAuth,
  checkAdminPermission
};
