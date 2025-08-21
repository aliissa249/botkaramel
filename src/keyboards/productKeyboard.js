function createCategoryKeyboard(categories, language = 'ar') {
    const keyboard = [];
    
    categories.forEach(category => {
        const categoryName = language === 'ar' ? category.name_ar : category.name_en;
        keyboard.push([{
            text: `${category.icon || '📦'} ${categoryName}`,
            callback_data: `category_${category.id}`
        }]);
    });

    // Add additional options
    keyboard.push([
        {
            text: language === 'ar' ? '🔍 البحث في المنتجات' : '🔍 Search Products',
            callback_data: 'search_products'
        }
    ]);

    keyboard.push([
        {
            text: language === 'ar' ? '🔥 المنتجات الأكثر شهرة' : '🔥 Popular Products',
            callback_data: 'popular_products'
        }
    ]);

    keyboard.push([
        {
            text: language === 'ar' ? '🛒 عربة التسوق' : '🛒 Shopping Cart',
            callback_data: 'show_cart'
        },
        {
            text: language === 'ar' ? '🔙 القائمة الرئيسية' : '🔙 Main Menu',
            callback_data: 'main_menu'
        }
    ]);

    return keyboard;
}

function createProductKeyboard(products, categoryId, currentPage, totalPages, language = 'ar') {
    const keyboard = [];

    // Product buttons (2 per row)
    for (let i = 0; i < products.length; i += 2) {
        const row = [];
        
        const product1 = products[i];
        const name1 = language === 'ar' ? product1.name_ar : product1.name_en;
        const status1 = product1.stock_quantity > 0 ? '✅' : '❌';
        
        row.push({
            text: `${status1} ${name1}`,
            callback_data: `product_${product1.id}`
        });

        if (i + 1 < products.length) {
            const product2 = products[i + 1];
            const name2 = language === 'ar' ? product2.name_ar : product2.name_en;
            const status2 = product2.stock_quantity > 0 ? '✅' : '❌';
            
            row.push({
                text: `${status2} ${name2}`,
                callback_data: `product_${product2.id}`
            });
        }
        
        keyboard.push(row);
    }

    // Pagination
    if (totalPages > 1) {
        const paginationRow = [];
        
        if (currentPage > 1) {
            paginationRow.push({
                text: language === 'ar' ? '◀️ السابق' : '◀️ Previous',
                callback_data: `category_${categoryId}_${currentPage - 1}`
            });
        }
        
        paginationRow.push({
            text: `${currentPage}/${totalPages}`,
            callback_data: 'page_info'
        });
        
        if (currentPage < totalPages) {
            paginationRow.push({
                text: language === 'ar' ? 'التالي ▶️' : 'Next ▶️',
                callback_data: `category_${categoryId}_${currentPage + 1}`
            });
        }
        
        keyboard.push(paginationRow);
    }

    // Navigation buttons
    keyboard.push([
        {
            text: language === 'ar' ? '🔙 الفئات' : '🔙 Categories',
            callback_data: 'show_categories'
        },
        {
            text: language === 'ar' ? '🛒 العربة' : '🛒 Cart',
            callback_data: 'show_cart'
        }
    ]);

    return keyboard;
}

function createProductDetailKeyboard(product, showAddToCart = true, language = 'ar') {
    const keyboard = [];

    if (showAddToCart && product.stock_quantity > 0) {
        // Quantity selection row
        const quantityRow = [];
        
        if (product.stock_quantity >= 1) {
            quantityRow.push({
                text: '1',
                callback_data: `add_to_cart_${product.id}_1`
            });
        }
        
        if (product.stock_quantity >= 2) {
            quantityRow.push({
                text: '2',
                callback_data: `add_to_cart_${product.id}_2`
            });
        }
        
        if (product.stock_quantity >= 3) {
            quantityRow.push({
                text: '3',
                callback_data: `add_to_cart_${product.id}_3`
            });
        }
        
        if (product.stock_quantity > 3) {
            quantityRow.push({
                text: language === 'ar' ? 'المزيد...' : 'More...',
                callback_data: `quantity_${product.id}`
            });
        }

        if (quantityRow.length > 0) {
            keyboard.push([{
                text: language === 'ar' ? '➕ إضافة للعربة:' : '➕ Add to cart:',
                callback_data: 'add_to_cart_info'
            }]);
            keyboard.push(quantityRow);
        }
    }

    // Additional actions
    const actionRow = [];
    
    if (product.stock_quantity > 0) {
        actionRow.push({
            text: language === 'ar' ? '🔔 تنبيه عند التوفر' : '🔔 Notify when available',
            callback_data: `notify_${product.id}`
        });
    }

    actionRow.push({
        text: language === 'ar' ? '📤 مشاركة' : '📤 Share',
        callback_data: `share_${product.id}`
    });

    if (actionRow.length > 0) {
        keyboard.push(actionRow);
    }

    // Navigation
    keyboard.push([
        {
            text: language === 'ar' ? '🔙 الفئة' : '🔙 Category',
            callback_data: `category_${product.category_id}`
        },
        {
            text: language === 'ar' ? '🛒 العربة' : '🛒 Cart',
            callback_data: 'show_cart'
        }
    ]);

    return keyboard;
}

function createSearchKeyboard(language = 'ar') {
    return [
        [{
            text: language === 'ar' ? '🔍 البحث بالاسم' : '🔍 Search by name',
            callback_data: 'search_by_name'
        }],
        [{
            text: language === 'ar' ? '📂 البحث بالفئة' : '📂 Search by category',
            callback_data: 'search_by_category'
        }],
        [{
            text: language === 'ar' ? '💰 البحث بالسعر' : '💰 Search by price',
            callback_data: 'search_by_price'
        }],
        [{
            text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
            callback_data: 'show_categories'
        }]
    ];
}

function createPriceRangeKeyboard(language = 'ar') {
    const ranges = [
        { min: 0, max: 10, label: language === 'ar' ? 'أقل من 10 ش.ج' : 'Under 10 ILS' },
        { min: 10, max: 25, label: language === 'ar' ? '10-25 ش.ج' : '10-25 ILS' },
        { min: 25, max: 50, label: language === 'ar' ? '25-50 ش.ج' : '25-50 ILS' },
        { min: 50, max: 100, label: language === 'ar' ? '50-100 ش.ج' : '50-100 ILS' },
        { min: 100, max: null, label: language === 'ar' ? 'أكثر من 100 ش.ج' : 'Over 100 ILS' }
    ];

    const keyboard = ranges.map(range => ([{
        text: range.label,
        callback_data: `price_range_${range.min}_${range.max || 'max'}`
    }]));

    keyboard.push([{
        text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
        callback_data: 'search_products'
    }]);

    return keyboard;
}

function createSortKeyboard(language = 'ar') {
    return [
        [{
            text: language === 'ar' ? '📈 السعر: من الأقل للأعلى' : '📈 Price: Low to High',
            callback_data: 'sort_price_asc'
        }],
        [{
            text: language === 'ar' ? '📉 السعر: من الأعلى للأقل' : '📉 Price: High to Low',
            callback_data: 'sort_price_desc'
        }],
        [{
            text: language === 'ar' ? '🔤 الاسم: أ-ي' : '🔤 Name: A-Z',
            callback_data: 'sort_name_asc'
        }],
        [{
            text: language === 'ar' ? '🔤 الاسم: ي-أ' : '🔤 Name: Z-A',
            callback_data: 'sort_name_desc'
        }],
        [{
            text: language === 'ar' ? '⭐ الأكثر شهرة' : '⭐ Most Popular',
            callback_data: 'sort_popular'
        }],
        [{
            text: language === 'ar' ? '🆕 الأحدث' : '🆕 Newest',
            callback_data: 'sort_newest'
        }],
        [{
            text: language === 'ar' ? '🔙 رجوع' : '🔙 Back',
            callback_data: 'show_categories'
        }]
    ];
}

module.exports = {
    createCategoryKeyboard,
    createProductKeyboard,
    createProductDetailKeyboard,
    createSearchKeyboard,
    createPriceRangeKeyboard,
    createSortKeyboard
};
