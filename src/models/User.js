const db = require('../database/database');

class User {
  // إنشاء أو تحديث مستخدم
  static async createOrUpdate(userData) {
    const {
      telegram_id,
      username,
      first_name,
      last_name,
      language_code = 'ar'
    } = userData;

    try {
      const existingUser = await this.findByTelegramId(telegram_id);
      
      if (existingUser) {
        // تحديث المستخدم الموجود
        await db.run(
          `UPDATE users SET
           username = ?, first_name = ?, last_name = ?,
           language = ?, updated_at = CURRENT_TIMESTAMP
           WHERE telegram_id = ?`,
          [username, first_name, last_name, language_code, telegram_id]
        );
        
        return await this.findByTelegramId(telegram_id);
      } else {
        // إنشاء مستخدم جديد مع is_active=1 و created_at
        await db.run(
          `INSERT INTO users
           (telegram_id, username, first_name, last_name, language, is_active, created_at)
           VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)`,
          [telegram_id, username, first_name, last_name, language_code]
        );
        
        return await this.findByTelegramId(telegram_id);
      }
    } catch (error) {
      console.error('خطأ في إنشاء/تحديث المستخدم:', error);
      throw error;
    }
  }

  // الحصول على مستخدم بواسطة ID مع تضمين is_active
  async getUserById(userId) {
    try {
      return await db.get('SELECT *, is_active as active_status FROM users WHERE id = ?', [userId]);
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  }

  // تحديث لغة المستخدم
  async updateUserLanguage(userId, language) {
    try {
      await db.run(
        'UPDATE users SET language = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [language, userId]
      );
      return { success: true };
    } catch (error) {
      console.error('Error updating language:', error);
      return { success: false, error: error.message };
    }
  }

  // تحديث رقم هاتف المستخدم
  async updateUserPhone(userId, phoneNumber) {
    try {
      await db.run(
        'UPDATE users SET phone_number = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [phoneNumber, userId]
      );
      return { success: true };
    } catch (error) {
      console.error('Error updating phone:', error);
      return { success: false, error: error.message };
    }
  }

  // تحديث إعدادات الإشعارات
  async updateNotificationSettings(userId, settings) {
    try {
      await db.run(
        'UPDATE users SET notification_settings = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [JSON.stringify(settings), userId]
      );
      return { success: true };
    } catch (error) {
      console.error('Error updating notification settings:', error);
      return { success: false, error: error.message };
    }
  }

  // حذف المستخدم
  async deleteUser(userId) {
    try {
      await db.run('DELETE FROM users WHERE id = ?', [userId]);
      return { success: true };
    } catch (error) {
      console.error('Error deleting user:', error);
      return { success: false, error: error.message };
    }
  }

  // البحث عن مستخدم بواسطة Telegram ID
  static async findByTelegramId(telegramId) {
    try {
      return await db.get(
        'SELECT * FROM users WHERE telegram_id = ?',
        [telegramId]
      );
    } catch (error) {
      console.error('خطأ في البحث عن المستخدم:', error);
      throw error;
    }
  }

  // تحديث رقم الهاتف
  static async updatePhoneNumber(telegramId, phoneNumber) {
    try {
      await db.run(
        `UPDATE users SET phone_number = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE telegram_id = ?`,
        [phoneNumber, telegramId]
      );
      
      return await this.findByTelegramId(telegramId);
    } catch (error) {
      console.error('خطأ في تحديث رقم الهاتف:', error);
      throw error;
    }
  }

  // تحديث اللغة المفضلة
  static async updateLanguage(telegramId, languageCode) {
    try {
      await db.run(
        `UPDATE users SET language = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE telegram_id = ?`,
        [languageCode, telegramId]
      );
      
      return await this.findByTelegramId(telegramId);
    } catch (error) {
      console.error('خطأ في تحديث اللغة:', error);
      throw error;
    }
  }

  // التحقق من كون المستخدم مدير
  static async isAdmin(telegramId) {
    try {
      const user = await this.findByTelegramId(telegramId);
      return user ? user.is_admin : false;
    } catch (error) {
      console.error('خطأ في التحقق من صلاحيات المدير:', error);
      return false;
    }
  }

  // تعيين مستخدم كمدير
  static async makeAdmin(telegramId, isAdmin = true) {
    try {
      await db.run(
        `UPDATE users SET is_admin = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE telegram_id = ?`,
        [isAdmin ? 1 : 0, telegramId]
      );
      
      return await this.findByTelegramId(telegramId);
    } catch (error) {
      console.error('خطأ في تعديل صلاحيات المدير:', error);
      throw error;
    }
  }

  // الحصول على جميع المستخدمين
  static async getAllUsers(limit = 50, offset = 0) {
    try {
      return await db.all(
        `SELECT * FROM users 
         ORDER BY created_at DESC 
         LIMIT ? OFFSET ?`,
        [limit, offset]
      );
    } catch (error) {
      console.error('خطأ في الحصول على المستخدمين:', error);
      throw error;
    }
  }

  // عدد المستخدمين النشطين
  static async getActiveUsersCount() {
    try {
      const result = await db.get(
        'SELECT COUNT(*) as count FROM users WHERE is_active = 1'
      );
      return result.count;
    } catch (error) {
      console.error('خطأ في حساب المستخدمين النشطين:', error);
      throw error;
    }
  }

  // تعطيل/تفعيل مستخدم
  static async setActiveStatus(telegramId, isActive = true) {
    try {
      await db.run(
        `UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE telegram_id = ?`,
        [isActive ? 1 : 0, telegramId]
      );
      
      return await this.findByTelegramId(telegramId);
    } catch (error) {
      console.error('خطأ في تعديل حالة المستخدم:', error);
      throw error;
    }
  }
}

module.exports = User;
