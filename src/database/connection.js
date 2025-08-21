const sqlite3 = require('sqlite3').verbose();
const { promisify } = require('util');
const config = require('../config/config');

// Create database connection with promisified methods
class DatabaseConnection {
    constructor() {
        this.db = new sqlite3.Database(config.database.path);
        
        // Enable foreign key constraints
        this.db.run("PRAGMA foreign_keys = ON");
        
        // Promisify methods for async/await support
        this.db.runAsync = promisify(this.db.run).bind(this.db);
        this.db.getAsync = promisify(this.db.get).bind(this.db);
        this.db.allAsync = promisify(this.db.all).bind(this.db);
    }

    async run(sql, params = []) {
        try {
            return await new Promise((resolve, reject) => {
                this.db.run(sql, params, function(err) {
                    if (err) {
                        console.error('Database run error:', err);
                        reject(err);
                    } else {
                        resolve({ 
                            lastID: this.lastID, 
                            changes: this.changes 
                        });
                    }
                });
            });
        } catch (error) {
            console.error('Database run error:', error);
            throw error;
        }
    }

    async get(sql, params = []) {
        try {
            return await new Promise((resolve, reject) => {
                this.db.get(sql, params, (err, row) => {
                    if (err) {
                        console.error('Database get error:', err);
                        reject(err);
                    } else {
                        resolve(row);
                    }
                });
            });
        } catch (error) {
            console.error('Database get error:', error);
            throw error;
        }
    }

    async all(sql, params = []) {
        try {
            return await new Promise((resolve, reject) => {
                this.db.all(sql, params, (err, rows) => {
                    if (err) {
                        console.error('Database all error:', err);
                        reject(err);
                    } else {
                        resolve(rows || []);
                    }
                });
            });
        } catch (error) {
            console.error('Database all error:', error);
            throw error;
        }
    }

    async exec(sql) {
        try {
            return await new Promise((resolve, reject) => {
                this.db.exec(sql, (err) => {
                    if (err) {
                        console.error('Database exec error:', err);
                        reject(err);
                    } else {
                        resolve();
                    }
                });
            });
        } catch (error) {
            console.error('Database exec error:', error);
            throw error;
        }
    }

    // Transaction support
    async beginTransaction() {
        return this.run('BEGIN TRANSACTION');
    }

    async commit() {
        return this.run('COMMIT');
    }

    async rollback() {
        return this.run('ROLLBACK');
    }

    // Batch operations
    async batch(operations) {
        try {
            await this.beginTransaction();
            
            for (const operation of operations) {
                await this.run(operation.sql, operation.params);
            }
            
            await this.commit();
        } catch (error) {
            await this.rollback();
            throw error;
        }
    }

    // Prepared statements support
    prepare(sql) {
        return this.db.prepare(sql);
    }

    // Close connection
    close() {
        return new Promise((resolve, reject) => {
            this.db.close((err) => {
                if (err) {
                    console.error('Database close error:', err);
                    reject(err);
                } else {
                    console.log('Database connection closed');
                    resolve();
                }
            });
        });
    }

    // Health check
    async isHealthy() {
        try {
            await this.get('SELECT 1 as health_check');
            return true;
        } catch (error) {
            console.error('Database health check failed:', error);
            return false;
        }
    }

    // Get database info
    async getInfo() {
        try {
            const version = await this.get('SELECT sqlite_version() as version');
            const tables = await this.all(`
                SELECT name FROM sqlite_master 
                WHERE type='table' AND name NOT LIKE 'sqlite_%'
                ORDER BY name
            `);
            
            return {
                version: version.version,
                tables: tables.map(t => t.name),
                path: config.database.path
            };
        } catch (error) {
            console.error('Error getting database info:', error);
            return null;
        }
    }
}

// Create singleton instance
const dbConnection = new DatabaseConnection();

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('Closing database connection...');
    try {
        await dbConnection.close();
    } catch (error) {
        console.error('Error closing database:', error);
    }
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('Closing database connection...');
    try {
        await dbConnection.close();
    } catch (error) {
        console.error('Error closing database:', error);
    }
    process.exit(0);
});

module.exports = dbConnection;
