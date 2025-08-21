const db = require('../database/connection');

class Cart {
    constructor() {
        this.tableName = 'carts';
        this.itemsTableName = 'cart_items';
    }

    async initTables() {
        const cartTableSQL = `
            CREATE TABLE IF NOT EXISTS ${this.tableName} (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
        `;

        const cartItemsTableSQL = `
            CREATE TABLE IF NOT EXISTS ${this.itemsTableName} (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cart_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                quantity INTEGER NOT NULL DEFAULT 1,
                price DECIMAL(10, 2) NOT NULL,
                added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (cart_id) REFERENCES ${this.tableName} (id) ON DELETE CASCADE,
                FOREIGN KEY (product_id) REFERENCES products (id)
            )
        `;

        await db.exec(cartTableSQL);
        await db.exec(cartItemsTableSQL);
    }

    async getOrCreateCart(userId) {
        try {
            let cart = await db.get(
                `SELECT * FROM ${this.tableName} WHERE user_id = ?`,
                [userId]
            );

            if (!cart) {
                const result = await db.run(
                    `INSERT INTO ${this.tableName} (user_id) VALUES (?)`,
                    [userId]
                );
                cart = { id: result.lastID, user_id: userId };
            }

            return cart;
        } catch (error) {
            throw new Error(`Error getting or creating cart: ${error.message}`);
        }
    }

    async addItem(userId, productId, quantity = 1, price) {
        try {
            const cart = await this.getOrCreateCart(userId);
            
            const existingItem = await db.get(
                `SELECT * FROM ${this.itemsTableName} 
                 WHERE cart_id = ? AND product_id = ?`,
                [cart.id, productId]
            );

            if (existingItem) {
                return await this.updateItemQuantity(
                    cart.id, 
                    productId, 
                    existingItem.quantity + quantity
                );
            } else {
                const result = await db.run(
                    `INSERT INTO ${this.itemsTableName} 
                     (cart_id, product_id, quantity, price) 
                     VALUES (?, ?, ?, ?)`,
                    [cart.id, productId, quantity, price]
                );

                await this.updateCartTimestamp(cart.id);
                return { success: true, itemId: result.lastID };
            }
        } catch (error) {
            throw new Error(`Error adding item to cart: ${error.message}`);
        }
    }

    async updateItemQuantity(cartId, productId, newQuantity) {
        try {
            if (newQuantity <= 0) {
                return await this.removeItem(cartId, productId);
            }

            await db.run(
                `UPDATE ${this.itemsTableName} 
                 SET quantity = ? 
                 WHERE cart_id = ? AND product_id = ?`,
                [newQuantity, cartId, productId]
            );

            await this.updateCartTimestamp(cartId);
            return { success: true };
        } catch (error) {
            throw new Error(`Error updating item quantity: ${error.message}`);
        }
    }

    async removeItem(cartId, productId) {
        try {
            await db.run(
                `DELETE FROM ${this.itemsTableName} 
                 WHERE cart_id = ? AND product_id = ?`,
                [cartId, productId]
            );

            await this.updateCartTimestamp(cartId);
            return { success: true };
        } catch (error) {
            throw new Error(`Error removing item from cart: ${error.message}`);
        }
    }

    async getCartItems(userId) {
        try {
            const cart = await this.getOrCreateCart(userId);
            
            const items = await db.all(`
                SELECT
                    ci.*,
                    p.name_ar,
                    p.name_en,
                    p.description_ar,
                    p.description_en,
                    p.image_url,
                    p.price,
                    p.stock_quantity,
                    p.is_active,
                    p.unit_ar,
                    p.unit_en,
                    c.name_ar as category_ar,
                    c.name_en as category_en
                FROM ${this.itemsTableName} ci
                JOIN products p ON ci.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE ci.cart_id = ?
                ORDER BY ci.added_at DESC
            `, [cart.id]);

            return items;
        } catch (error) {
            throw new Error(`Error getting cart items: ${error.message}`);
        }
    }

    async calculateTotal(userId, discountPercentage = 0) {
        try {
            const items = await this.getCartItems(userId);
            
            let subtotal = 0;
            let itemCount = 0;
            
            for (const item of items) {
                if (item.is_active && item.stock_quantity >= item.quantity) {
                    subtotal += item.price * item.quantity;
                    itemCount += item.quantity;
                }
            }

            const discount = (subtotal * discountPercentage) / 100;
            const total = subtotal - discount;

            return {
                subtotal: parseFloat(subtotal.toFixed(2)),
                discount: parseFloat(discount.toFixed(2)),
                total: parseFloat(total.toFixed(2)),
                itemCount,
                validItems: items.filter(item => 
                    item.is_active && item.stock_quantity >= item.quantity
                ).length
            };
        } catch (error) {
            throw new Error(`Error calculating cart total: ${error.message}`);
        }
    }

    async clearCart(userId) {
        try {
            const cart = await this.getOrCreateCart(userId);
            
            await db.run(
                `DELETE FROM ${this.itemsTableName} WHERE cart_id = ?`,
                [cart.id]
            );

            await this.updateCartTimestamp(cart.id);
            return { success: true };
        } catch (error) {
            throw new Error(`Error clearing cart: ${error.message}`);
        }
    }

    async getCartItemCount(userId) {
        try {
            const cart = await this.getOrCreateCart(userId);
            
            const result = await db.get(
                `SELECT SUM(quantity) as total_items 
                 FROM ${this.itemsTableName} 
                 WHERE cart_id = ?`,
                [cart.id]
            );

            return result.total_items || 0;
        } catch (error) {
            throw new Error(`Error getting cart item count: ${error.message}`);
        }
    }

    async checkItemsAvailability(userId) {
        try {
            const items = await this.getCartItems(userId);
            const unavailableItems = [];
            const lowStockItems = [];

            for (const item of items) {
                if (!item.is_active) {
                    unavailableItems.push({
                        ...item,
                        issue: 'inactive'
                    });
                } else if (item.stock_quantity < item.quantity) {
                    if (item.stock_quantity === 0) {
                        unavailableItems.push({
                            ...item,
                            unit_ar: item.unit_ar,
                            unit_en: item.unit_en,
                            issue: 'out_of_stock'
                        });
                    } else {
                        lowStockItems.push({
                            ...item,
                            unit_ar: item.unit_ar,
                            unit_en: item.unit_en,
                            available_quantity: item.stock_quantity,
                            issue: 'low_stock'
                        });
                    }
                }
            }

            return {
                isValid: unavailableItems.length === 0 && lowStockItems.length === 0,
                unavailableItems,
                lowStockItems,
                totalItems: items.length
            };
        } catch (error) {
            throw new Error(`Error checking items availability: ${error.message}`);
        }
    }

    async updateCartTimestamp(cartId) {
        try {
            await db.run(
                `UPDATE ${this.tableName} 
                 SET updated_at = CURRENT_TIMESTAMP 
                 WHERE id = ?`,
                [cartId]
            );
        } catch (error) {
            console.error('Error updating cart timestamp:', error);
        }
    }

    async removeUnavailableItems(userId) {
        try {
            const cart = await this.getOrCreateCart(userId);
            
            await db.run(`
                DELETE FROM ${this.itemsTableName} 
                WHERE cart_id = ? 
                AND product_id IN (
                    SELECT p.id FROM products p 
                    WHERE p.is_active = 0 OR p.stock_quantity = 0
                )
            `, [cart.id]);

            await this.updateCartTimestamp(cart.id);
            return { success: true };
        } catch (error) {
            throw new Error(`Error removing unavailable items: ${error.message}`);
        }
    }

    async getCartSummary(userId, language = 'ar') {
        try {
            const items = await this.getCartItems(userId);
            const totals = await this.calculateTotal(userId);
            const availability = await this.checkItemsAvailability(userId);

            return {
                items: items.map(item => ({
                    id: item.product_id,
                    name: language === 'ar' ? item.name_ar : item.name_en,
                    unit: language === 'ar' ? item.unit_ar : item.unit_en,
                    quantity: item.quantity,
                    price: item.price,
                    total: item.price * item.quantity,
                    available: item.is_active && item.stock_quantity >= item.quantity,
                    stock: item.stock_quantity
                })),
                totals,
                availability,
                isEmpty: items.length === 0
            };
        } catch (error) {
            throw new Error(`Error getting cart summary: ${error.message}`);
        }
    }
}

module.exports = Cart;
