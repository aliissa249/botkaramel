require('dotenv').config();

module.exports = {
  bot: {
    token: process.env.BOT_TOKEN,
    username: process.env.BOT_USERNAME
  },
  
  database: {
    path: process.env.DB_PATH || './database/carmel_supermarket.db'
  },
  
  store: {
    name: process.env.STORE_NAME || 'سوبر ماركت كرميل',
    nameEn: process.env.STORE_NAME_EN || 'Carmel Supermarket',
    phone: process.env.STORE_PHONE || '+963123456789',
    address: process.env.STORE_ADDRESS || 'دمشق، سوريا',
    openHour: parseInt(process.env.STORE_OPEN_HOUR) || 8,
    closeHour: parseInt(process.env.STORE_CLOSE_HOUR) || 22
  },
  
  delivery: {
    baseFee: parseInt(process.env.DELIVERY_FEE_BASE) || 500,
    feePerKm: parseInt(process.env.DELIVERY_FEE_PER_KM) || 100,
    maxDistance: parseInt(process.env.MAX_DELIVERY_DISTANCE) || 20
  },
  
  shamcash: {
    apiUrl: process.env.SHAMCASH_API_URL,
    merchantId: process.env.SHAMCASH_MERCHANT_ID,
    apiKey: process.env.SHAMCASH_API_KEY
  },
  
  admins: process.env.ADMIN_IDS ? 
    process.env.ADMIN_IDS.split(',').map(id => parseInt(id.trim())) : 
    [],
  
  environment: process.env.NODE_ENV || 'development'
};
