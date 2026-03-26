/**
 * Database Switcher
 * 
 * Allows switching between SQLite and PostgreSQL databases
 * based on environment configuration
 */

const sqliteDatabase = require('./database');
const postgresDatabase = require('./database-postgres');

// Determine which database to use
const DB_TYPE = process.env.DB_TYPE || 'sqlite'; // Default to SQLite for compatibility

let databaseModule = null;
let isInitialized = false;

async function initDatabase() {
    if (isInitialized) {
        return databaseModule;
    }

    console.log(`🗄️  Initializing ${DB_TYPE.toUpperCase()} database...`);
    
    try {
        if (DB_TYPE === 'postgres') {
            databaseModule = postgresDatabase;
            await databaseModule.initDatabase();
            console.log('✅ PostgreSQL database initialized successfully');
        } else {
            databaseModule = sqliteDatabase;
            await databaseModule.initDatabase();
            console.log('✅ SQLite database initialized successfully');
        }
        
        isInitialized = true;
        return databaseModule;
    } catch (error) {
        console.error(`❌ Failed to initialize ${DB_TYPE} database:`, error.message);
        
        // Fallback to SQLite if PostgreSQL fails
        if (DB_TYPE === 'postgres') {
            console.log('🔄 Falling back to SQLite...');
            databaseModule = sqliteDatabase;
            await databaseModule.initDatabase();
            isInitialized = true;
            console.log('✅ Fallback to SQLite successful');
            return databaseModule;
        }
        
        throw error;
    }
}

function getDatabaseModule() {
    if (!isInitialized) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return databaseModule;
}

function getDatabaseType() {
    return DB_TYPE;
}

// Export all database methods with automatic initialization
const databaseInterface = {
    // Database initialization
    initDatabase,
    
    // Database info
    getDatabaseType,
    getDatabaseModule,
    
    // Query methods (with auto-initialization)
    async runQuery(sql, params = []) {
        await initDatabase();
        return databaseModule.runQuery(sql, params);
    },
    
    async getOne(sql, params = []) {
        await initDatabase();
        return databaseModule.getOne(sql, params);
    },
    
    async getAll(sql, params = []) {
        await initDatabase();
        return databaseModule.getAll(sql, params);
    },
    
    // Admin user methods
    async createAdminUser(username, email, passwordHash) {
        await initDatabase();
        return databaseModule.createAdminUser(username, email, passwordHash);
    },
    
    async getAdminUserByUsername(username) {
        await initDatabase();
        return databaseModule.getAdminUserByUsername(username);
    },
    
    async getAdminUser(id) {
        await initDatabase();
        return databaseModule.getAdminUser(id);
    },
    
    // User methods
    async createUser(username, email = null) {
        await initDatabase();
        return databaseModule.createUser(username, email);
    },
    
    async getUser(id) {
        await initDatabase();
        return databaseModule.getUser(id);
    },
    
    async getUserByUsername(username) {
        await initDatabase();
        return databaseModule.getUserByUsername(username);
    },
    
    async getUserByEmail(email) {
        await initDatabase();
        return databaseModule.getUserByEmail(email);
    },
    
    // Room methods
    async createRoom(name, type, description, ownerId, maxParticipants = 10) {
        await initDatabase();
        return databaseModule.createRoom(name, type, description, ownerId, maxParticipants);
    },
    
    async createPersonalVibeRoom(userId, username) {
        await initDatabase();
        return databaseModule.createPersonalVibeRoom(userId, username);
    },
    
    async getUserPersonalRoom(userId) {
        await initDatabase();
        return databaseModule.getUserPersonalRoom(userId);
    },
    
    async getRoom(id) {
        await initDatabase();
        return databaseModule.getRoom(id);
    },
    
    async getRooms(options = {}) {
        await initDatabase();
        return databaseModule.getRooms(options);
    },
    
    async updateRoom(id, updates) {
        await initDatabase();
        return databaseModule.updateRoom(id, updates);
    },
    
    async deactivateRoom(id) {
        await initDatabase();
        return databaseModule.deactivateRoom(id);
    },
    
    // Room participants
    async joinRoom(roomId, userId) {
        await initDatabase();
        return databaseModule.joinRoom(roomId, userId);
    },
    
    async leaveRoom(roomId, userId) {
        await initDatabase();
        return databaseModule.leaveRoom(roomId, userId);
    },
    
    async getRoomParticipants(roomId) {
        await initDatabase();
        return databaseModule.getRoomParticipants(roomId);
    },
    
    async getUserRooms(userId, options = {}) {
        await initDatabase();
        return databaseModule.getUserRooms(userId, options);
    },
    
    // Database cleanup
    async closeDatabase() {
        if (databaseModule && databaseModule.closeDatabase) {
            await databaseModule.closeDatabase();
        }
        isInitialized = false;
        databaseModule = null;
    },
    
    // Content methods
    async createContent(contentData) {
        await initDatabase();
        return databaseModule.createContent(contentData);
    },
    
    async getContent(id) {
        await initDatabase();
        return databaseModule.getContent(id);
    },
    
    async getContents(options = {}) {
        await initDatabase();
        return databaseModule.getContents(options);
    },
    
    async updateContentStatus(id, status, errorMessage = null) {
        await initDatabase();
        return databaseModule.updateContentStatus(id, status, errorMessage);
    },
    
    // Upload methods
    async createUpload(uploadData) {
        await initDatabase();
        return databaseModule.createUpload(uploadData);
    },
    
    async updateUpload(id, updates) {
        await initDatabase();
        return databaseModule.updateUpload(id, updates);
    },
    
    async updateUploadStatus(id, status, errorMessage = null) {
        await initDatabase();
        return databaseModule.updateUploadStatus(id, status, errorMessage);
    },
    
    async getUpload(id) {
        await initDatabase();
        return databaseModule.getUpload(id);
    },
    
    // Message methods
    async saveMessage(messageData) {
        await initDatabase();
        return databaseModule.saveMessage(messageData);
    },
    
    async getMessagesByRoom(roomId, limit = 50, offset = 0) {
        await initDatabase();
        return databaseModule.getMessagesByRoom(roomId, limit, offset);
    },
    
    async deleteMessagesByRoom(roomId) {
        await initDatabase();
        return databaseModule.deleteMessagesByRoom(roomId);
    }
};

module.exports = databaseInterface;
