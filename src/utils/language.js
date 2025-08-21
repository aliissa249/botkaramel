// Language utility functions for the Carmel Supermarket Bot

const DEFAULT_LANGUAGE = 'ar';

/**
 * Get user's preferred language from context
 * @param {Object} ctx - Telegraf context object
 * @returns {string} Language code ('ar' or 'en')
 */
function getLanguage(ctx) {
    // Check user session first
    if (ctx.session && ctx.session.language) {
        return ctx.session.language;
    }

    // Check user's Telegram language
    if (ctx.from && ctx.from.language_code) {
        const langCode = ctx.from.language_code.toLowerCase();
        
        // Arabic language codes
        if (langCode.startsWith('ar')) {
            return 'ar';
        }
        
        // English language codes
        if (langCode.startsWith('en')) {
            return 'en';
        }
        
        // Hebrew (use Arabic as it's more common in the region)
        if (langCode.startsWith('he')) {
            return 'ar';
        }
    }

    // Default to Arabic
    return DEFAULT_LANGUAGE;
}

/**
 * Set user's preferred language
 * @param {Object} ctx - Telegraf context object
 * @param {string} language - Language code ('ar' or 'en')
 */
function setLanguage(ctx, language) {
    if (!ctx.session) {
        ctx.session = {};
    }
    
    ctx.session.language = language;
}

/**
 * Get localized text
 * @param {string} key - Text key
 * @param {string} language - Language code
 * @param {Object} params - Parameters for text interpolation
 * @returns {string} Localized text
 */
function getText(key, language = 'ar', params = {}) {
    const texts = {
        // Common
        'welcome': {
            ar: 'مرحباً بك في سوبر ماركت كرميل! 🛒',
            en: 'Welcome to Carmel Supermarket! 🛒'
        },
        'main_menu': {
            ar: 'القائمة الرئيسية',
            en: 'Main Menu'
        },
        'back': {
            ar: '🔙 رجوع',
            en: '🔙 Back'
        },
        'cancel': {
            ar: '❌ إلغاء',
            en: '❌ Cancel'
        },
        'confirm': {
            ar: '✅ تأكيد',
            en: '✅ Confirm'
        },
        'loading': {
            ar: '⏳ جاري التحميل...',
            en: '⏳ Loading...'
        },
        'error': {
            ar: '❌ حدث خطأ، يرجى المحاولة مرة أخرى',
            en: '❌ An error occurred, please try again'
        },
        'success': {
            ar: '✅ تم بنجاح',
            en: '✅ Success'
        },

        // Products
        'products': {
            ar: '🛍️ المنتجات',
            en: '🛍️ Products'
        },
        'categories': {
            ar: '📂 الفئات',
            en: '📂 Categories'
        },
        'search': {
            ar: '🔍 البحث',
            en: '🔍 Search'
        },
        'popular_products': {
            ar: '🔥 المنتجات الأكثر شهرة',
            en: '🔥 Popular Products'
        },
        'no_products': {
            ar: '🚫 لا توجد منتجات متاحة',
            en: '🚫 No products available'
        },
        'product_details': {
            ar: '📋 تفاصيل المنتج',
            en: '📋 Product Details'
        },
        'available': {
            ar: '✅ متوفر',
            en: '✅ Available'
        },
        'out_of_stock': {
            ar: '❌ غير متوفر',
            en: '❌ Out of stock'
        },
        'price': {
            ar: '💰 السعر',
            en: '💰 Price'
        },
        'currency': {
            ar: 'ش.ج',
            en: 'ILS'
        },

        // Cart
        'cart': {
            ar: '🛒 عربة التسوق',
            en: '🛒 Shopping Cart'
        },
        'empty_cart': {
            ar: '🛒 عربة التسوق فارغة',
            en: '🛒 Shopping cart is empty'
        },
        'add_to_cart': {
            ar: '➕ إضافة للعربة',
            en: '➕ Add to cart'
        },
        'remove_from_cart': {
            ar: '🗑️ حذف من العربة',
            en: '🗑️ Remove from cart'
        },
        'quantity': {
            ar: '🔢 الكمية',
            en: '🔢 Quantity'
        },
        'subtotal': {
            ar: '💰 المجموع الفرعي',
            en: '💰 Subtotal'
        },
        'total': {
            ar: '💵 المجموع النهائي',
            en: '💵 Total'
        },
        'clear_cart': {
            ar: '🗑️ إفراغ العربة',
            en: '🗑️ Clear cart'
        },
        'checkout': {
            ar: '✅ إتمام الطلب',
            en: '✅ Checkout'
        },

        // Order
        'order': {
            ar: '📋 الطلب',
            en: '📋 Order'
        },
        'order_summary': {
            ar: '📋 ملخص الطلب',
            en: '📋 Order Summary'
        },
        'delivery_address': {
            ar: '📍 عنوان التوصيل',
            en: '📍 Delivery Address'
        },
        'payment_method': {
            ar: '💳 طريقة الدفع',
            en: '💳 Payment Method'
        },
        'delivery_time': {
            ar: '⏰ وقت التوصيل',
            en: '⏰ Delivery Time'
        },
        'order_notes': {
            ar: '📝 ملاحظات الطلب',
            en: '📝 Order Notes'
        },

        // User actions
        'continue_shopping': {
            ar: '🛍️ متابعة التسوق',
            en: '🛍️ Continue Shopping'
        },
        'view_orders': {
            ar: '📋 طلباتي',
            en: '📋 My Orders'
        },
        'settings': {
            ar: '⚙️ الإعدادات',
            en: '⚙️ Settings'
        },
        'language_settings': {
            ar: '🌐 إعدادات اللغة',
            en: '🌐 Language Settings'
        },
        'contact_support': {
            ar: '📞 تواصل معنا',
            en: '📞 Contact Support'
        },

        // Messages
        'added_to_cart': {
            ar: 'تم إضافة {{product}} للعربة',
            en: '{{product}} added to cart'
        },
        'removed_from_cart': {
            ar: 'تم حذف {{product}} من العربة',
            en: '{{product}} removed from cart'
        },
        'quantity_updated': {
            ar: 'تم تحديث كمية {{product}} إلى {{quantity}}',
            en: '{{product}} quantity updated to {{quantity}}'
        },
        'cart_cleared': {
            ar: 'تم إفراغ عربة التسوق',
            en: 'Shopping cart cleared'
        },
        'order_placed': {
            ar: 'تم تقديم طلبك بنجاح! رقم الطلب: {{orderNumber}}',
            en: 'Your order has been placed successfully! Order number: {{orderNumber}}'
        },

        // Errors
        'product_not_found': {
            ar: '🚫 المنتج غير موجود',
            en: '🚫 Product not found'
        },
        'insufficient_stock': {
            ar: '🚫 الكمية المطلوبة غير متاحة. المتوفر: {{available}}',
            en: '🚫 Requested quantity not available. Available: {{available}}'
        },
        'cart_error': {
            ar: '❌ حدث خطأ في عربة التسوق',
            en: '❌ Cart error occurred'
        },
        'order_error': {
            ar: '❌ حدث خطأ في معالجة الطلب',
            en: '❌ Order processing error'
        },

        // Search
        'search_products': {
            ar: '🔍 البحث في المنتجات',
            en: '🔍 Search Products'
        },
        'search_results': {
            ar: '🔍 نتائج البحث عن: "{{query}}"',
            en: '🔍 Search results for: "{{query}}"'
        },
        'no_search_results': {
            ar: '🔍 لم يتم العثور على منتجات تحتوي على: "{{query}}"',
            en: '🔍 No products found containing: "{{query}}"'
        },
        'enter_search_term': {
            ar: '🔍 أدخل كلمة البحث:',
            en: '🔍 Enter search term:'
        },

        // Pagination
        'page_info': {
            ar: 'صفحة {{current}} من {{total}}',
            en: 'Page {{current}} of {{total}}'
        },
        'previous': {
            ar: '◀️ السابق',
            en: '◀️ Previous'
        },
        'next': {
            ar: 'التالي ▶️',
            en: 'Next ▶️'
        }
    };

    const text = texts[key];
    if (!text) {
        console.warn(`Missing text for key: ${key}`);
        return key;
    }

    let localizedText = text[language] || text[DEFAULT_LANGUAGE] || key;

    // Replace parameters in text
    Object.keys(params).forEach(param => {
        const placeholder = `{{${param}}}`;
        localizedText = localizedText.replace(new RegExp(placeholder, 'g'), params[param]);
    });

    return localizedText;
}

/**
 * Get currency symbol based on language
 * @param {string} language - Language code
 * @returns {string} Currency symbol
 */
function getCurrency(language = 'ar') {
    return language === 'ar' ? 'ل.س' : 'SYP';
}

/**
 * Format price with currency
 * @param {number} price - Price amount
 * @param {string} language - Language code
 * @returns {string} Formatted price
 */
function formatPrice(price, language = 'ar') {
    const currency = getCurrency(language);
    const formattedPrice = parseFloat(price).toFixed(2);
    
    return language === 'ar' 
        ? `${formattedPrice} ${currency}`
        : `${currency} ${formattedPrice}`;
}

/**
 * Format number based on language (for RTL/LTR)
 * @param {number} number - Number to format
 * @param {string} language - Language code
 * @returns {string} Formatted number
 */
function formatNumber(number, language = 'ar') {
    if (language === 'ar') {
        // Use Arabic-Indic numerals for Arabic
        return number.toString();
    } else {
        // Use Western Arabic numerals for English
        return number.toLocaleString('en-US');
    }
}

/**
 * Get direction for UI elements
 * @param {string} language - Language code
 * @returns {string} Direction ('rtl' or 'ltr')
 */
function getDirection(language = 'ar') {
    return language === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Check if language is supported
 * @param {string} language - Language code to check
 * @returns {boolean} Whether language is supported
 */
function isLanguageSupported(language) {
    return ['ar', 'en'].includes(language);
}

/**
 * Get available languages
 * @returns {Array} Array of available language objects
 */
function getAvailableLanguages() {
    return [
        { code: 'ar', name: 'العربية', flag: '🇵🇸' },
        { code: 'en', name: 'English', flag: '🇺🇸' }
    ];
}

module.exports = {
    getLanguage,
    setLanguage,
    getText,
    getCurrency,
    formatPrice,
    formatNumber,
    getDirection,
    isLanguageSupported,
    getAvailableLanguages,
    DEFAULT_LANGUAGE
};
