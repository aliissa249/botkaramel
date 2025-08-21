const db = require('../database/database');

class Analytics {
    // إحصائيات لوحة المعلومات
    static async getDashboardStats() {
        try {
            const today = new Date().toISOString().split('T')[0];
            const thisMonth = new Date().toISOString().slice(0, 7);
            
            // إحصائيات اليوم
            const todayStats = await db.get(`
                SELECT 
                    COUNT(*) as orders_today,
                    COALESCE(SUM(total_amount), 0) as revenue_today,
                    COUNT(DISTINCT user_id) as customers_today
                FROM orders 
                WHERE date(created_at) = ? AND status != 'cancelled'
            `, [today]);

            // إحصائيات الشهر
            const monthStats = await db.get(`
                SELECT 
                    COUNT(*) as orders_month,
                    COALESCE(SUM(total_amount), 0) as revenue_month,
                    COUNT(DISTINCT user_id) as customers_month
                FROM orders 
                WHERE strftime('%Y-%m', created_at) = ? AND status != 'cancelled'
            `, [thisMonth]);

            // إجمالي العملاء النشطين
            const activeUsers = await db.get(`
                SELECT COUNT(*) as active_users
                FROM users 
                WHERE is_active = 1
            `);

            // عدد المنتجات
            const products = await db.get(`
                SELECT 
                    COUNT(*) as total_products,
                    SUM(CASE WHEN stock_quantity <= min_stock_level THEN 1 ELSE 0 END) as low_stock_products
                FROM products 
                WHERE is_active = 1
            `);

            // الطلبات المعلقة
            const pendingOrders = await db.get(`
                SELECT COUNT(*) as pending_orders
                FROM orders 
                WHERE status = 'pending'
            `);

            return {
                today: {
                    orders: todayStats.orders_today || 0,
                    revenue: todayStats.revenue_today || 0,
                    customers: todayStats.customers_today || 0
                },
                month: {
                    orders: monthStats.orders_month || 0,
                    revenue: monthStats.revenue_month || 0,
                    customers: monthStats.customers_month || 0
                },
                general: {
                    activeUsers: activeUsers.active_users || 0,
                    totalProducts: products.total_products || 0,
                    lowStockProducts: products.low_stock_products || 0,
                    pendingOrders: pendingOrders.pending_orders || 0
                }
            };
        } catch (error) {
            console.error('خطأ في الحصول على إحصائيات لوحة المعلومات:', error);
            throw error;
        }
    }

    // تحليلات المبيعات
    static async getSalesAnalytics(period = 'daily', startDate = null, endDate = null) {
        try {
            let dateFormat, groupBy;
            const today = new Date();
            
            switch (period) {
                case 'daily':
                    dateFormat = '%Y-%m-%d';
                    groupBy = 'date(created_at)';
                    if (!startDate) startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                    if (!endDate) endDate = today.toISOString().split('T')[0];
                    break;
                case 'weekly':
                    dateFormat = '%Y-%W';
                    groupBy = 'strftime("%Y-%W", created_at)';
                    if (!startDate) startDate = new Date(today.getTime() - 12 * 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                    if (!endDate) endDate = today.toISOString().split('T')[0];
                    break;
                case 'monthly':
                    dateFormat = '%Y-%m';
                    groupBy = 'strftime("%Y-%m", created_at)';
                    if (!startDate) startDate = new Date(today.getTime() - 12 * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                    if (!endDate) endDate = today.toISOString().split('T')[0];
                    break;
                default:
                    dateFormat = '%Y-%m-%d';
                    groupBy = 'date(created_at)';
            }

            const salesData = await db.all(`
                SELECT 
                    strftime('${dateFormat}', created_at) as period,
                    COUNT(*) as orders_count,
                    SUM(total_amount) as total_revenue,
                    AVG(total_amount) as avg_order_value,
                    COUNT(DISTINCT user_id) as unique_customers
                FROM orders 
                WHERE date(created_at) >= ? AND date(created_at) <= ? 
                      AND status != 'cancelled'
                GROUP BY ${groupBy}
                ORDER BY period ASC
            `, [startDate, endDate]);

            return salesData;
        } catch (error) {
            console.error('خطأ في الحصول على تحليلات المبيعات:', error);
            throw error;
        }
    }

    // المنتجات الأكثر مبيعاً
    static async getTopSellingProducts(limit = 10, period = null) {
        try {
            let dateFilter = '';
            let params = [];

            if (period) {
                switch (period) {
                    case 'today':
                        dateFilter = 'AND date(o.created_at) = date("now", "localtime")';
                        break;
                    case 'week':
                        dateFilter = 'AND date(o.created_at) >= date("now", "-7 days", "localtime")';
                        break;
                    case 'month':
                        dateFilter = 'AND date(o.created_at) >= date("now", "-30 days", "localtime")';
                        break;
                }
            }

            const topProducts = await db.all(`
                SELECT 
                    p.id,
                    p.name,
                    p.price,
                    c.name as category_name,
                    SUM(ci.quantity) as total_sold,
                    SUM(ci.quantity * ci.price) as total_revenue,
                    COUNT(DISTINCT o.user_id) as unique_buyers
                FROM cart_items ci
                JOIN products p ON ci.product_id = p.id
                JOIN carts cart ON ci.cart_id = cart.id
                JOIN orders o ON o.cart_id = cart.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE o.status != 'cancelled' ${dateFilter}
                GROUP BY p.id
                ORDER BY total_sold DESC
                LIMIT ?
            `, [...params, limit]);

            return topProducts;
        } catch (error) {
            console.error('خطأ في الحصول على المنتجات الأكثر مبيعاً:', error);
            throw error;
        }
    }

    // تحليلات العملاء
    static async getCustomerAnalytics() {
        try {
            // العملاء الأكثر شراءً
            const topCustomers = await db.all(`
                SELECT 
                    u.first_name,
                    u.last_name,
                    u.username,
                    COUNT(o.id) as total_orders,
                    SUM(o.total_amount) as total_spent,
                    AVG(o.total_amount) as avg_order_value,
                    MAX(o.created_at) as last_order_date
                FROM users u
                JOIN orders o ON u.id = o.user_id
                WHERE o.status != 'cancelled'
                GROUP BY u.id
                ORDER BY total_spent DESC
                LIMIT 20
            `);

            // إحصائيات العملاء العامة
            const customerStats = await db.get(`
                SELECT 
                    COUNT(DISTINCT CASE WHEN o.status != 'cancelled' THEN u.id END) as active_customers,
                    COUNT(DISTINCT u.id) as total_customers,
                    AVG(customer_orders.order_count) as avg_orders_per_customer,
                    AVG(customer_orders.total_spent) as avg_spent_per_customer
                FROM users u
                LEFT JOIN (
                    SELECT 
                        user_id,
                        COUNT(*) as order_count,
                        SUM(total_amount) as total_spent
                    FROM orders
                    WHERE status != 'cancelled'
                    GROUP BY user_id
                ) customer_orders ON u.id = customer_orders.user_id
            `);

            // العملاء الجدد خلال آخر 30 يوم
            const newCustomers = await db.get(`
                SELECT COUNT(*) as new_customers_month
                FROM users
                WHERE date(created_at) >= date('now', '-30 days')
            `);

            return {
                topCustomers,
                stats: {
                    ...customerStats,
                    newCustomersThisMonth: newCustomers.new_customers_month
                }
            };
        } catch (error) {
            console.error('خطأ في الحصول على تحليلات العملاء:', error);
            throw error;
        }
    }

    // تحليلات المخزون
    static async getInventoryAnalytics() {
        try {
            // المنتجات منخفضة المخزون
            const lowStockProducts = await db.all(`
                SELECT 
                    p.id,
                    p.name,
                    p.stock_quantity,
                    p.min_stock_level,
                    c.name as category_name,
                    p.price
                FROM products p
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE p.stock_quantity <= p.min_stock_level AND p.is_active = 1
                ORDER BY (p.stock_quantity - p.min_stock_level) ASC
            `);

            // إحصائيات المخزون العامة
            const inventoryStats = await db.get(`
                SELECT 
                    COUNT(*) as total_products,
                    SUM(stock_quantity) as total_stock,
                    AVG(stock_quantity) as avg_stock,
                    SUM(CASE WHEN stock_quantity <= min_stock_level THEN 1 ELSE 0 END) as low_stock_count,
                    SUM(CASE WHEN stock_quantity = 0 THEN 1 ELSE 0 END) as out_of_stock_count,
                    SUM(stock_quantity * price) as total_inventory_value
                FROM products
                WHERE is_active = 1
            `);

            // أسرع المنتجات نفاداً (بناءً على المبيعات الأخيرة)
            const fastMovingProducts = await db.all(`
                SELECT 
                    p.id,
                    p.name,
                    p.stock_quantity,
                    SUM(ci.quantity) as sold_last_30_days,
                    CASE 
                        WHEN SUM(ci.quantity) > 0 THEN 
                            ROUND(p.stock_quantity / (SUM(ci.quantity) / 30.0), 2)
                        ELSE NULL 
                    END as days_until_stockout
                FROM products p
                LEFT JOIN cart_items ci ON p.id = ci.product_id
                LEFT JOIN carts c ON ci.cart_id = c.id
                LEFT JOIN orders o ON o.cart_id = c.id
                WHERE date(o.created_at) >= date('now', '-30 days')
                      AND o.status != 'cancelled'
                      AND p.is_active = 1
                GROUP BY p.id
                HAVING sold_last_30_days > 0
                ORDER BY days_until_stockout ASC
                LIMIT 10
            `);

            return {
                lowStockProducts,
                stats: inventoryStats,
                fastMovingProducts
            };
        } catch (error) {
            console.error('خطأ في الحصول على تحليلات المخزون:', error);
            throw error;
        }
    }

    // تحليلات الطلبات
    static async getOrderAnalytics(period = 'month') {
        try {
            let dateFilter = '';
            switch (period) {
                case 'today':
                    dateFilter = 'date(created_at) = date("now", "localtime")';
                    break;
                case 'week':
                    dateFilter = 'date(created_at) >= date("now", "-7 days", "localtime")';
                    break;
                case 'month':
                    dateFilter = 'date(created_at) >= date("now", "-30 days", "localtime")';
                    break;
                default:
                    dateFilter = '1=1';
            }

            // إحصائيات الطلبات حسب الحالة
            const ordersByStatus = await db.all(`
                SELECT 
                    status,
                    COUNT(*) as count,
                    SUM(total_amount) as total_amount
                FROM orders
                WHERE ${dateFilter}
                GROUP BY status
            `);

            // إحصائيات طرق التوصيل
            const deliveryMethods = await db.all(`
                SELECT 
                    delivery_method,
                    COUNT(*) as count,
                    AVG(total_amount) as avg_amount
                FROM orders
                WHERE ${dateFilter} AND status != 'cancelled'
                GROUP BY delivery_method
            `);

            // إحصائيات طرق الدفع
            const paymentMethods = await db.all(`
                SELECT 
                    payment_method,
                    COUNT(*) as count,
                    SUM(total_amount) as total_amount
                FROM orders
                WHERE ${dateFilter} AND status != 'cancelled'
                GROUP BY payment_method
            `);

            // متوسط وقت تنفيذ الطلبات
            const processingTime = await db.get(`
                SELECT 
                    AVG(JULIANDAY(updated_at) - JULIANDAY(created_at)) * 24 * 60 as avg_processing_minutes
                FROM orders
                WHERE ${dateFilter} AND status = 'delivered'
            `);

            return {
                ordersByStatus,
                deliveryMethods,
                paymentMethods,
                avgProcessingTime: processingTime?.avg_processing_minutes || 0
            };
        } catch (error) {
            console.error('خطأ في الحصول على تحليلات الطلبات:', error);
            throw error;
        }
    }

    // تقرير الأرباح
    static async getProfitAnalysis(period = 'month') {
        try {
            let dateFilter = '';
            switch (period) {
                case 'today':
                    dateFilter = 'date(o.created_at) = date("now", "localtime")';
                    break;
                case 'week':
                    dateFilter = 'date(o.created_at) >= date("now", "-7 days", "localtime")';
                    break;
                case 'month':
                    dateFilter = 'date(o.created_at) >= date("now", "-30 days", "localtime")';
                    break;
                default:
                    dateFilter = '1=1';
            }

            const profitData = await db.all(`
                SELECT 
                    p.name as product_name,
                    p.cost_price,
                    p.price as selling_price,
                    SUM(ci.quantity) as total_sold,
                    SUM(ci.quantity * ci.price) as total_revenue,
                    SUM(ci.quantity * p.cost_price) as total_cost,
                    SUM(ci.quantity * (ci.price - p.cost_price)) as total_profit,
                    CASE 
                        WHEN p.cost_price > 0 THEN
                            ROUND(((p.price - p.cost_price) / p.cost_price) * 100, 2)
                        ELSE 0
                    END as profit_margin_percent
                FROM cart_items ci
                JOIN products p ON ci.product_id = p.id
                JOIN carts c ON ci.cart_id = c.id
                JOIN orders o ON o.cart_id = c.id
                WHERE ${dateFilter} AND o.status != 'cancelled'
                GROUP BY p.id
                ORDER BY total_profit DESC
            `);

            // إجمالي الأرباح
            const totalProfit = await db.get(`
                SELECT 
                    SUM(ci.quantity * (ci.price - p.cost_price)) as total_profit,
                    SUM(ci.quantity * ci.price) as total_revenue,
                    SUM(ci.quantity * p.cost_price) as total_cost
                FROM cart_items ci
                JOIN products p ON ci.product_id = p.id
                JOIN carts c ON ci.cart_id = c.id
                JOIN orders o ON o.cart_id = c.id
                WHERE ${dateFilter} AND o.status != 'cancelled'
            `);

            return {
                productProfits: profitData,
                summary: {
                    totalProfit: totalProfit?.total_profit || 0,
                    totalRevenue: totalProfit?.total_revenue || 0,
                    totalCost: totalProfit?.total_cost || 0,
                    profitMargin: totalProfit?.total_revenue > 0 ? 
                        ((totalProfit.total_profit / totalProfit.total_revenue) * 100).toFixed(2) : 0
                }
            };
        } catch (error) {
            console.error('خطأ في الحصول على تحليل الأرباح:', error);
            throw error;
        }
    }
}

module.exports = Analytics;
