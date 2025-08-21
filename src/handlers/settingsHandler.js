const User = require('../models/User');
const { Keyboard } = require('../keyboards');

class SettingsHandler {
    constructor() {
        this.userModel = new User();
        this.keyboard = new Keyboard();
        this.availableLanguages = ['ar', 'en'];
    }

    async handleSettings(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            const user = await User.findByTelegramId(userId);
            
            if (!user) {
                const message = language === 'ar' 
                    ? '❌ المستخدم غير موجود'
                    : '❌ User not found';
                await ctx.reply(message);
                return;
            }

            const settingsMessage = this.formatSettingsMessage(user, language);
            const keyboard = this.keyboard.getSettingsKeyboard(language);

            await ctx.reply(settingsMessage, keyboard);

        } catch (error) {
            console.error('Error in settings:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في جلب الإعدادات'
                : '❌ Error loading settings';
            await ctx.reply(errorMessage);
        }
    }

    async handleLanguageSettings(ctx) {
        const language = ctx.session?.language || 'ar';

        const message = language === 'ar'
            ? '🌐 اختر اللغة المفضلة:\n\nChoose your preferred language:'
            : '🌐 Choose your preferred language:\n\nاختر اللغة المفضلة:';

        const keyboard = this.keyboard.getLanguageKeyboard();
        await ctx.reply(message, keyboard);
    }

    async handleSetLanguage(ctx, selectedLanguage) {
        const userId = ctx.from.id;
        const currentLanguage = ctx.session?.language || 'ar';

        if (!this.availableLanguages.includes(selectedLanguage)) {
            const message = currentLanguage === 'ar' 
                ? '❌ لغة غير مدعومة'
                : '❌ Unsupported language';
            await ctx.reply(message);
            return;
        }

        try {
            // تحديث اللغة في قاعدة البيانات
            const result = await User.updateLanguage(userId, selectedLanguage);
            
            if (result.success) {
                // تحديث الجلسة
                ctx.session.language = selectedLanguage;

                const message = selectedLanguage === 'ar'
                    ? '✅ تم تغيير اللغة إلى العربية بنجاح'
                    : '✅ Language changed to English successfully';

                const keyboard = this.keyboard.getMainMenuKeyboard(selectedLanguage);
                await ctx.reply(message, keyboard);

            } else {
                throw new Error(result.error);
            }

        } catch (error) {
            console.error('Error changing language:', error);
            const errorMessage = currentLanguage === 'ar' 
                ? '❌ حدث خطأ في تغيير اللغة'
                : '❌ Error changing language';
            await ctx.reply(errorMessage);
        }
    }

    async handlePhoneSettings(ctx) {
        const language = ctx.session?.language || 'ar';

        const message = language === 'ar'
            ? '📱 إدارة رقم الهاتف:\n\nأرسل رقم هاتف جديد أو شارك رقمك:'
            : '📱 Phone number management:\n\nSend a new phone number or share your contact:';

        const keyboard = this.keyboard.getPhoneSettingsKeyboard(language);
        await ctx.reply(message, keyboard);
    }

    async handleUpdatePhone(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        let phoneNumber = '';

        if (ctx.message.contact) {
            phoneNumber = ctx.message.contact.phone_number;
        } else if (ctx.message.text) {
            phoneNumber = ctx.message.text.trim();
        }

        if (!this.validatePhoneNumber(phoneNumber)) {
            const message = language === 'ar'
                ? '❌ رقم الهاتف غير صحيح. يرجى إدخال رقم هاتف سوري صحيح:'
                : '❌ Invalid phone number. Please enter a valid Syrian phone number:';
            
            await ctx.reply(message);
            return;
        }

        try {
            const result = await User.updatePhoneNumber(userId, phoneNumber);
            
            if (result.success) {
                const message = language === 'ar'
                    ? `✅ تم تحديث رقم الهاتف بنجاح\n\n📱 الرقم الجديد: ${phoneNumber}`
                    : `✅ Phone number updated successfully\n\n📱 New number: ${phoneNumber}`;

                const keyboard = this.keyboard.getSettingsKeyboard(language);
                await ctx.reply(message, keyboard);

            } else {
                throw new Error(result.error);
            }

        } catch (error) {
            console.error('Error updating phone:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في تحديث رقم الهاتف'
                : '❌ Error updating phone number';
            await ctx.reply(errorMessage);
        }
    }

    async handleNotificationSettings(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            const user = await User.findByTelegramId(userId);
            
            if (!user) {
                const message = language === 'ar' 
                    ? '❌ المستخدم غير موجود'
                    : '❌ User not found';
                await ctx.reply(message);
                return;
            }

            const notificationSettings = JSON.parse(user.notification_settings || '{}');
            const message = this.formatNotificationSettings(notificationSettings, language);
            const keyboard = this.keyboard.getNotificationSettingsKeyboard(notificationSettings, language);

            await ctx.reply(message, keyboard);

        } catch (error) {
            console.error('Error in notification settings:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في جلب إعدادات الإشعارات'
                : '❌ Error loading notification settings';
            await ctx.reply(errorMessage);
        }
    }

    async handleToggleNotification(ctx, notificationType) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        const validTypes = ['orderUpdates', 'promotions', 'newProducts', 'generalNews'];
        
        if (!validTypes.includes(notificationType)) {
            return;
        }

        try {
            const user = await User.findByTelegramId(userId);
            const currentSettings = JSON.parse(user.notification_settings || '{}');
            
            // تبديل حالة الإشعار
            currentSettings[notificationType] = !currentSettings[notificationType];
            
            const result = await this.userModel.updateNotificationSettings(user.id, currentSettings);
            
            if (result.success) {
                const notificationNames = {
                    ar: {
                        orderUpdates: 'تحديثات الطلبات',
                        promotions: 'العروض والتخفيضات',
                        newProducts: 'المنتجات الجديدة',
                        generalNews: 'الأخبار العامة'
                    },
                    en: {
                        orderUpdates: 'Order Updates',
                        promotions: 'Promotions',
                        newProducts: 'New Products',
                        generalNews: 'General News'
                    }
                };

                const status = currentSettings[notificationType] ? 
                    (language === 'ar' ? 'مفعل' : 'enabled') : 
                    (language === 'ar' ? 'معطل' : 'disabled');

                const message = language === 'ar'
                    ? `✅ تم تحديث إعدادات الإشعارات\n\n${notificationNames.ar[notificationType]}: ${status}`
                    : `✅ Notification settings updated\n\n${notificationNames.en[notificationType]}: ${status}`;

                const keyboard = this.keyboard.getNotificationSettingsKeyboard(currentSettings, language);
                await ctx.reply(message, keyboard);

            } else {
                throw new Error(result.error);
            }

        } catch (error) {
            console.error('Error updating notifications:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في تحديث إعدادات الإشعارات'
                : '❌ Error updating notification settings';
            await ctx.reply(errorMessage);
        }
    }

    async handleAccountInfo(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            const user = await User.findByTelegramId(userId);
            
            if (!user) {
                const message = language === 'ar' 
                    ? '❌ المستخدم غير موجود'
                    : '❌ User not found';
                await ctx.reply(message);
                return;
            }

            const accountInfo = this.formatAccountInfo(user, language);
            const keyboard = this.keyboard.getAccountInfoKeyboard(language);

            await ctx.reply(accountInfo, keyboard);

        } catch (error) {
            console.error('Error fetching account info:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في جلب معلومات الحساب'
                : '❌ Error loading account information';
            await ctx.reply(errorMessage);
        }
    }

    async handleDeleteAccount(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        const warning = language === 'ar'
            ? '⚠️ تحذير: حذف الحساب\n\n'
            + 'سيتم حذف جميع بياناتك نهائياً:\n'
            + '• معلومات الحساب\n'
            + '• تاريخ الطلبات\n'
            + '• إعدادات الحساب\n\n'
            + '❗ هذا الإجراء لا يمكن التراجع عنه\n\n'
            + 'هل أنت متأكد من رغبتك في حذف حسابك؟'
            : '⚠️ Warning: Account Deletion\n\n'
            + 'All your data will be permanently deleted:\n'
            + '• Account information\n'
            + '• Order history\n'
            + '• Account settings\n\n'
            + '❗ This action cannot be undone\n\n'
            + 'Are you sure you want to delete your account?';

        const keyboard = this.keyboard.getDeleteConfirmationKeyboard(language);
        await ctx.reply(warning, keyboard);
    }

    async handleConfirmDeleteAccount(ctx) {
        const userId = ctx.from.id;
        const language = ctx.session?.language || 'ar';

        try {
            const user = await User.findByTelegramId(userId);
            if (!user) {
                const message = language === 'ar' 
                    ? '❌ المستخدم غير موجود'
                    : '❌ User not found';
                await ctx.reply(message);
                return;
            }
            const result = await this.userModel.deleteUser(user.id);
            
            if (result.success) {
                const message = language === 'ar'
                    ? '✅ تم حذف حسابك بنجاح\n\nشكراً لاستخدامك خدماتنا'
                    : '✅ Your account has been deleted successfully\n\nThank you for using our services';

                await ctx.reply(message);
                
                // مسح الجلسة
                ctx.session = {};

            } else {
                throw new Error(result.error);
            }

        } catch (error) {
            console.error('Error deleting account:', error);
            const errorMessage = language === 'ar' 
                ? '❌ حدث خطأ في حذف الحساب'
                : '❌ Error deleting account';
            await ctx.reply(errorMessage);
        }
    }

    async handlePrivacyPolicy(ctx) {
        const language = ctx.session?.language || 'ar';

        const privacyPolicy = language === 'ar'
            ? '🔒 سياسة الخصوصية\n\n'
            + 'نحن في سوبر ماركت كرميل نلتزم بحماية خصوصيتك:\n\n'
            + '📋 المعلومات التي نجمعها:\n'
            + '• الاسم ورقم الهاتف\n'
            + '• عناوين التوصيل\n'
            + '• تفضيلات التسوق\n\n'
            + '🔒 كيف نحمي بياناتك:\n'
            + '• تشفير جميع البيانات\n'
            + '• عدم مشاركة المعلومات مع أطراف ثالثة\n'
            + '• حماية معاملات الدفع\n\n'
            + '📞 للاستفسارات: اتصل بنا'
            : '🔒 Privacy Policy\n\n'
            + 'At Carmel Supermarket, we are committed to protecting your privacy:\n\n'
            + '📋 Information we collect:\n'
            + '• Name and phone number\n'
            + '• Delivery addresses\n'
            + '• Shopping preferences\n\n'
            + '🔒 How we protect your data:\n'
            + '• Encrypt all data\n'
            + '• No sharing with third parties\n'
            + '• Secure payment processing\n\n'
            + '📞 For inquiries: Contact us';

        const keyboard = this.keyboard.getBackKeyboard(language);
        await ctx.reply(privacyPolicy, keyboard);
    }

    formatSettingsMessage(user, language) {
        const notificationSettings = JSON.parse(user.notification_settings || '{}');
        const orderNotifications = notificationSettings.orderUpdates !== false ? 
            (language === 'ar' ? 'مفعل' : 'enabled') : 
            (language === 'ar' ? 'معطل' : 'disabled');

        return language === 'ar'
            ? `⚙️ الإعدادات\n\n`
            + `👤 الاسم: ${user.first_name} ${user.last_name || ''}\n`
            + `📱 الهاتف: ${user.phone_number || 'غير محدد'}\n`
            + `🌐 اللغة: ${user.language === 'ar' ? 'العربية' : 'English'}\n`
            + `🔔 إشعارات الطلبات: ${orderNotifications}\n`
            + `📅 تاريخ التسجيل: ${new Date(user.created_at).toLocaleDateString('ar-SY')}`
            : `⚙️ Settings\n\n`
            + `👤 Name: ${user.first_name} ${user.last_name || ''}\n`
            + `📱 Phone: ${user.phone_number || 'Not set'}\n`
            + `🌐 Language: ${user.language === 'ar' ? 'العربية' : 'English'}\n`
            + `🔔 Order notifications: ${orderNotifications}\n`
            + `📅 Member since: ${new Date(user.created_at).toLocaleDateString('en-US')}`;
    }

    formatNotificationSettings(settings, language) {
        const getStatus = (enabled) => enabled !== false ? 
            (language === 'ar' ? '✅ مفعل' : '✅ Enabled') : 
            (language === 'ar' ? '❌ معطل' : '❌ Disabled');

        return language === 'ar'
            ? `🔔 إعدادات الإشعارات\n\n`
            + `📦 تحديثات الطلبات: ${getStatus(settings.orderUpdates)}\n`
            + `🎯 العروض والتخفيضات: ${getStatus(settings.promotions)}\n`
            + `🆕 المنتجات الجديدة: ${getStatus(settings.newProducts)}\n`
            + `📢 الأخبار العامة: ${getStatus(settings.generalNews)}`
            : `🔔 Notification Settings\n\n`
            + `📦 Order Updates: ${getStatus(settings.orderUpdates)}\n`
            + `🎯 Promotions: ${getStatus(settings.promotions)}\n`
            + `🆕 New Products: ${getStatus(settings.newProducts)}\n`
            + `📢 General News: ${getStatus(settings.generalNews)}`;
    }

    formatAccountInfo(user, language) {
        const joinDate = new Date(user.created_at);
        const daysSinceJoin = Math.floor((Date.now() - joinDate.getTime()) / (1000 * 60 * 60 * 24));

        return language === 'ar'
            ? `👤 معلومات الحساب\n\n`
            + `🆔 المعرف: ${user.id}\n`
            + `👤 الاسم: ${user.first_name} ${user.last_name || ''}\n`
            + `📱 الهاتف: ${user.phone_number || 'غير محدد'}\n`
            + `🌐 اللغة: ${user.language === 'ar' ? 'العربية' : 'English'}\n`
            + `📅 تاريخ التسجيل: ${joinDate.toLocaleDateString('ar-SY')}\n`
            + `⏰ عضو منذ: ${daysSinceJoin} يوم\n`
            + `🛒 إجمالي الطلبات: ${user.total_orders || 0}`
            : `👤 Account Information\n\n`
            + `🆔 ID: ${user.id}\n`
            + `👤 Name: ${user.first_name} ${user.last_name || ''}\n`
            + `📱 Phone: ${user.phone_number || 'Not set'}\n`
            + `🌐 Language: ${user.language === 'ar' ? 'العربية' : 'English'}\n`
            + `📅 Join date: ${joinDate.toLocaleDateString('en-US')}\n`
            + `⏰ Member for: ${daysSinceJoin} days\n`
            + `🛒 Total orders: ${user.total_orders || 0}`;
    }

    validatePhoneNumber(phone) {
        // تحقق من صحة رقم الهاتف السوري
        const phoneRegex = /^(\+963|0)?9[0-9]{8}$/;
        return phoneRegex.test(phone.replace(/[\s-]/g, ''));
    }
}

module.exports = SettingsHandler;
