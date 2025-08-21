const db = require('../database/database');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

class Order {
    // تمت إزالة constructor لأن db تم استيرادها مباشرة

    async createOrder(orderData) {
        const orderId = uuidv4();
        const createdAt = moment().format('YYYY-MM-DD HH:mm:ss');
        
        const query = `
            INSERT INTO orders (
                id, user_id, items, total_amount, delivery_fee,
                final_amount, delivery_method, payment_method,
                delivery_address, delivery_location, status,
                phone_number, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const params = [
            orderId,
            orderData.userId,
            JSON.stringify(orderData.items),
            orderData.totalAmount,
            orderData.deliveryFee || 0,
            orderData.finalAmount,
            orderData.deliveryMethod, // 'delivery' or 'pickup'
            orderData.paymentMethod, // 'cash' or 'sham_cash'
            orderData.deliveryAddress || null,
            orderData.deliveryLocation ? JSON.stringify(orderData.deliveryLocation) : null,
            'pending',
            orderData.phoneNumber,
            orderData.notes || null,
            createdAt
        ];

        try {
            await db.run(query, params);
            return { success: true, orderId };
        } catch (error) {
            console.error('Error creating order:', error);
            return { success: false, error: error.message };
        }
    }

    async getUserOrders(userId, limit = 10) {
        const query = `
            SELECT * FROM orders
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `;
        
        try {
            const orders = await db.all(query, [userId, limit]);
            return orders.map(order => ({
                ...order,
                items: JSON.parse(order.items),
                deliveryLocation: order.delivery_location ? JSON.parse(order.delivery_location) : null,
                estimatedDeliveryTime: order.estimated_delivery_time, // حقل جديد
                adminNotes: order.admin_notes // حقل جديد
            }));
        } catch (error) {
            console.error('Error fetching user orders:', error);
            return [];
        }
    }

    async getOrderById(orderId) {
        const query = 'SELECT * FROM orders WHERE id = ?';
        
        try {
            const order = await db.get(query, [orderId]);
            if (order) {
                return {
                    ...order,
                    items: JSON.parse(order.items),
                    deliveryLocation: order.delivery_location ? JSON.parse(order.delivery_location) : null,
                    estimatedDeliveryTime: order.estimated_delivery_time, // حقل جديد
                    adminNotes: order.admin_notes // حقل جديد
                };
            }
            return null;
        } catch (error) {
            console.error('Error fetching order:', error);
            return null;
        }
    }

    async updateOrderStatus(orderId, status, adminId = null) {
        const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];
        
        if (!validStatuses.includes(status)) {
            return { success: false, error: 'Invalid status' };
        }

        const updatedAt = moment().format('YYYY-MM-DD HH:mm:ss');
        const query = `
            UPDATE orders 
            SET status = ?, updated_at = ?, updated_by = ? 
            WHERE id = ?
        `;

        try {
            const result = await db.run(query, [status, updatedAt, adminId, orderId]);
            if (result.changes > 0) {
                return { success: true };
            }
            return { success: false, error: 'Order not found' };
        } catch (error) {
            console.error('Error updating order status:', error);
            return { success: false, error: error.message };
        }
    }

    async getAllOrders(status = null, limit = 50) {
        let query = `
            SELECT o.*, u.first_name, u.last_name, u.username
            FROM orders o
            LEFT JOIN users u ON o.user_id = u.id
        `;
        let params = [];

        if (status) {
            query += ' WHERE o.status = ?';
            params.push(status);
        }

        query += ' ORDER BY o.created_at DESC LIMIT ?';
        params.push(limit);

        try {
            const orders = await db.all(query, params);
            return orders.map(order => ({
                ...order,
                items: JSON.parse(order.items),
                deliveryLocation: order.delivery_location ? JSON.parse(order.delivery_location) : null,
                estimatedDeliveryTime: order.estimated_delivery_time, // حقل جديد
                adminNotes: order.admin_notes // حقل جديد
            }));
        } catch (error) {
            console.error('Error fetching all orders:', error);
            return [];
        }
    }

    async getOrderStats() {
        const queries = {
            total: 'SELECT COUNT(*) as count FROM orders',
            pending: 'SELECT COUNT(*) as count FROM orders WHERE status = "pending"',
            confirmed: 'SELECT COUNT(*) as count FROM orders WHERE status = "confirmed"',
            preparing: 'SELECT COUNT(*) as count FROM orders WHERE status = "preparing"',
            ready: 'SELECT COUNT(*) as count FROM orders WHERE status = "ready"',
            delivered: 'SELECT COUNT(*) as count FROM orders WHERE status = "delivered"',
            cancelled: 'SELECT COUNT(*) as count FROM orders WHERE status = "cancelled"',
            todayRevenue: `
                SELECT COALESCE(SUM(final_amount), 0) as revenue 
                FROM orders 
                WHERE DATE(created_at) = DATE('now') 
                AND status = 'delivered'
            `
        };

        try {
            const stats = {};
            for (const [key, query] of Object.entries(queries)) {
                const result = await db.get(query);
                stats[key] = key === 'todayRevenue' ? result.revenue : result.count;
            }
            return stats;
        } catch (error) {
            console.error('Error fetching order stats:', error);
            return {};
        }
    }

    async calculateDeliveryFee(distance) {
        // حساب رسوم التوصيل حسب المسافة
        const baseDeliveryFee = 2000; // رسوم أساسية (ليرة سورية)
        const perKmFee = 500; // رسوم إضافية لكل كيلومتر
        const maxDeliveryDistance = 10; // أقصى مسافة توصيل (كيلومتر)

        if (distance > maxDeliveryDistance) {
            return { canDeliver: false, fee: 0, message: 'خارج منطقة التوصيل' };
        }

        const deliveryFee = Math.ceil(baseDeliveryFee + (distance * perKmFee));
        
        return { 
            canDeliver: true, 
            fee: deliveryFee,
            message: `رسوم التوصيل: ${deliveryFee} ليرة سورية`
        };
    }
}

module.exports = Order;
