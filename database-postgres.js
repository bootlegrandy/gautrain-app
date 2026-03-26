/**
 * GOODTV PostgreSQL Database Module
 * 
 * PostgreSQL replacement for SQLite with full compatibility
 * - User management and authentication
 * - Room and participant tracking
 * - Message storage
 * - Content catalog
 * - Upload tracking
 * - Audit logging
 */

const { Pool } = require('pg');

// Database configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'goodtv',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    max: 20, // Maximum number of clients in the pool
    idleTimeoutMillis: 30000, // How long a client is allowed to remain idle before being closed
    connectionTimeoutMillis: 2000, // How long to wait when connecting a new client
};

// Create connection pool
let pool = null;

/**
 * Initialize PostgreSQL connection
 */
async function initDatabase() {
    if (pool) return pool;
    
    try {
        pool = new Pool(dbConfig);
        
        // Test the connection
        const client = await pool.connect();
        await client.query('SELECT NOW()');
        client.release();
        
        console.log('✅ PostgreSQL connection established');
        
        // Initialize tables
        await initTables();
        
        // Run migrations
        await runMigrations();
        
        // Seed default data
        await seedDefaultData();
        
        return pool;
    } catch (error) {
        console.error('❌ Failed to connect to PostgreSQL:', error.message);
        console.log('💡 Make sure PostgreSQL is running and configuration is correct');
        console.log('💡 Check these environment variables:');
        console.log('   - DB_HOST (default: localhost)');
        console.log('   - DB_PORT (default: 5432)');
        console.log('   - DB_NAME (default: goodtv)');
        console.log('   - DB_USER (default: postgres)');
        console.log('   - DB_PASSWORD (default: password)');
        throw error;
    }
}

/**
 * Get database pool
 */
function getDb() {
    if (!pool) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return pool;
}

/**
 * Execute a query with parameters
 */
async function runQuery(sql, params = []) {
    const client = await pool.connect();
    try {
        console.log('🔍 Running query:', sql);
        console.log('🔍 With params:', params);
        
        const result = await client.query(sql, params);
        console.log('✅ Query executed successfully');
        return { success: true, rows: result.rows, rowCount: result.rowCount };
    } catch (error) {
        console.error('❌ Query error:', error.message);
        console.error('❌ SQL:', sql);
        console.error('❌ Params:', params);
        return { success: false, error: error.message };
    } finally {
        client.release();
    }
}

/**
 * Execute a query and return the first row
 */
async function getOne(sql, params = []) {
    const result = await runQuery(sql, params);
    if (result.success && result.rows.length > 0) {
        return result.rows[0];
    }
    return null;
}

/**
 * Execute a query and return all rows
 */
async function getAll(sql, params = []) {
    const result = await runQuery(sql, params);
    if (result.success) {
        return result.rows;
    }
    return [];
}

/**
 * Initialize database tables
 */
async function initTables() {
    const tables = [
        // Admin users table
        `CREATE TABLE IF NOT EXISTS admin_users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(50) DEFAULT 'admin' NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Users table
        `CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            username VARCHAR(50) UNIQUE,
            email VARCHAR(255) UNIQUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Content table
        `CREATE TABLE IF NOT EXISTS content (
            id SERIAL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            type VARCHAR(50) DEFAULT 'post' NOT NULL,
            description TEXT,
            tags TEXT DEFAULT '[]',
            status VARCHAR(50) DEFAULT 'draft' NOT NULL,
            files TEXT DEFAULT '[]',
            author_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            upload_id TEXT,
            playback_id TEXT,
            mux_asset_id TEXT,
            error_message TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Rooms table
        `CREATE TABLE IF NOT EXISTS rooms (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            description TEXT,
            type VARCHAR(50) DEFAULT 'personal' NOT NULL,
            is_active BOOLEAN DEFAULT true,
            is_public BOOLEAN DEFAULT false,
            owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            max_participants INTEGER DEFAULT 10,
            current_content_id INTEGER REFERENCES content(id) ON DELETE SET NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Room participants
        `CREATE TABLE IF NOT EXISTS room_participants (
            id SERIAL PRIMARY KEY,
            room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(room_id, user_id)
        )`,

        // Messages table
        `CREATE TABLE IF NOT EXISTS messages (
            id SERIAL PRIMARY KEY,
            room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            username VARCHAR(100) DEFAULT 'Anonymous',
            content TEXT NOT NULL,
            type VARCHAR(50) DEFAULT 'text',
            metadata TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Conversations table for Alfred AI
        `CREATE TABLE IF NOT EXISTS conversations (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Uploads table
        `CREATE TABLE IF NOT EXISTS uploads (
            id SERIAL PRIMARY KEY,
            filename VARCHAR(255) NOT NULL,
            original_name VARCHAR(255),
            mime_type VARCHAR(100),
            size INTEGER,
            status VARCHAR(50) DEFAULT 'pending' NOT NULL,
            upload_url TEXT,
            asset_id TEXT,
            playback_id TEXT,
            error_message TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Audit logs table
        `CREATE TABLE IF NOT EXISTS audit_logs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            action VARCHAR(255) NOT NULL,
            resource_type VARCHAR(100),
            resource_id VARCHAR(100),
            details TEXT,
            ip_address VARCHAR(45),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Waitlist table
        `CREATE TABLE IF NOT EXISTS waitlist (
            id SERIAL PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            name VARCHAR(255),
            status VARCHAR(50) DEFAULT 'pending' NOT NULL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // User moodboard uploads
        `CREATE TABLE IF NOT EXISTS user_moodboard (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            filename VARCHAR(255) NOT NULL,
            original_name VARCHAR(255),
            file_path TEXT NOT NULL,
            mime_type VARCHAR(100),
            file_size INTEGER,
            media_type VARCHAR(50) DEFAULT 'image' NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Friendships table
        `CREATE TABLE IF NOT EXISTS friendships (
            id SERIAL PRIMARY KEY,
            user_id_1 INTEGER REFERENCES users(id) ON DELETE CASCADE,
            user_id_2 INTEGER REFERENCES users(id) ON DELETE CASCADE,
            status VARCHAR(50) DEFAULT 'pending' NOT NULL,
            initiated_by INTEGER REFERENCES users(id),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id_1, user_id_2)
        )`,

        // User activity tracking
        `CREATE TABLE IF NOT EXISTS user_activity (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            activity_type VARCHAR(100) NOT NULL,
            resource_type VARCHAR(100),
            resource_id VARCHAR(100),
            metadata TEXT DEFAULT '{}',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Vibe profiles
        `CREATE TABLE IF NOT EXISTS vibe_profiles (
            id SERIAL PRIMARY KEY,
            user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            archetype VARCHAR(100),
            traits TEXT DEFAULT '[]',
            preferences TEXT DEFAULT '{}',
            last_calculated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Content views tracking
        `CREATE TABLE IF NOT EXISTS content_views (
            id SERIAL PRIMARY KEY,
            content_id INTEGER REFERENCES content(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            watch_duration INTEGER,
            completed BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // Notifications table
        `CREATE TABLE IF NOT EXISTS notifications (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            type VARCHAR(100) NOT NULL,
            title VARCHAR(255) NOT NULL,
            message TEXT,
            data TEXT DEFAULT '{}',
            is_read BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // User blocks table
        `CREATE TABLE IF NOT EXISTS user_blocks (
            id SERIAL PRIMARY KEY,
            blocker_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            blocked_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(blocker_id, blocked_id)
        )`
    ];

    // Create tables
    for (const tableSql of tables) {
        await runQuery(tableSql);
    }

    // Create indexes
    const indexes = [
        'CREATE INDEX IF NOT EXISTS idx_admin_users_username ON admin_users(username)',
        'CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)',
        'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
        'CREATE INDEX IF NOT EXISTS idx_rooms_owner_id ON rooms(owner_id)',
        'CREATE INDEX IF NOT EXISTS idx_rooms_type ON rooms(type)',
        'CREATE INDEX IF NOT EXISTS idx_room_participants_room ON room_participants(room_id)',
        'CREATE INDEX IF NOT EXISTS idx_room_participants_user ON room_participants(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id)',
        'CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_friendships_user1 ON friendships(user_id_1)',
        'CREATE INDEX IF NOT EXISTS idx_friendships_user2 ON friendships(user_id_2)',
        'CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status)',
        'CREATE INDEX IF NOT EXISTS idx_user_activity_user ON user_activity(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_user_activity_type ON user_activity(activity_type)',
        'CREATE INDEX IF NOT EXISTS idx_user_activity_created ON user_activity(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_content_views_content ON content_views(content_id)',
        'CREATE INDEX IF NOT EXISTS idx_content_views_user ON content_views(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read)',
        'CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at)',
        'CREATE INDEX IF NOT EXISTS idx_user_moodboard_user ON user_moodboard(user_id)',
        'CREATE INDEX IF NOT EXISTS idx_user_moodboard_created ON user_moodboard(created_at)'
    ];

    for (const indexSql of indexes) {
        await runQuery(indexSql);
    }

    console.log('✅ PostgreSQL tables and indexes initialized');
}

// Migration system (similar to SQLite version)
async function initMigrationTable() {
    await runQuery(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id SERIAL PRIMARY KEY,
            version INTEGER UNIQUE NOT NULL,
            name VARCHAR(255) NOT NULL,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

async function isMigrationApplied(version) {
    const result = await getOne('SELECT version FROM schema_migrations WHERE version = $1', [version]);
    return result !== null;
}

async function recordMigration(version, name) {
    const result = await runQuery(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [version, name]
    );
    return result.success;
}

// Migration definitions (same as SQLite)
const migrations = [
    {
        version: 1,
        name: 'add_real_world_tables',
        up: async () => {
            console.log('Running migration 1: add_real_world_tables');
            return true;
        },
        down: async () => {
            return true;
        }
    },
    {
        version: 2,
        name: 'restructure_to_personal_vibe_rooms',
        up: async () => {
            console.log('Running migration 2: restructure_to_personal_vibe_rooms');
            
            // Add columns if they don't exist
            try {
                await runQuery('ALTER TABLE rooms ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT false');
                await runQuery('ALTER TABLE rooms ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
                await runQuery('ALTER TABLE rooms ADD COLUMN IF NOT EXISTS current_content_id INTEGER REFERENCES content(id) ON DELETE SET NULL');
                
                // Copy creator_id to owner_id if it exists (PostgreSQL version)
                await runQuery('UPDATE rooms SET owner_id = creator_id WHERE owner_id IS NULL');
                await runQuery("UPDATE rooms SET type = 'personal' WHERE type IN ('watch', 'vibe')");
                
                console.log('✅ Added vibe room columns');
                return true;
            } catch (error) {
                console.error('❌ Migration 2 error:', error.message);
                return false;
            }
        },
        down: async () => {
            console.log('Rolling back migration 2: restructure_to_personal_vibe_rooms');
            return true;
        }
    },
    {
        version: 3,
        name: 'add_interview_onboarding_tables',
        up: async () => {
            console.log('Running migration 3: add_interview_onboarding_tables');
            
            try {
                await runQuery(`
                    CREATE TABLE IF NOT EXISTS user_profiles (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        interview_completed BOOLEAN DEFAULT false,
                        completed_at TIMESTAMP,
                        
                        content_types TEXT DEFAULT '[]',
                        genres TEXT DEFAULT '[]',
                        moods TEXT DEFAULT '[]',
                        discovery_style VARCHAR(100),
                        viewing_preference VARCHAR(100),
                        visual_style TEXT DEFAULT '[]',
                        cultural_interests TEXT DEFAULT '[]',
                        inspiration TEXT,
                        
                        taste_vector TEXT DEFAULT '[]',
                        taste_signature TEXT,
                        
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                
                await runQuery(`
                    CREATE TABLE IF NOT EXISTS interview_responses (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        question_id INTEGER NOT NULL,
                        question TEXT NOT NULL,
                        answer TEXT NOT NULL,
                        answered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                
                await runQuery(`
                    CREATE TABLE IF NOT EXISTS user_matches (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        matched_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        match_score INTEGER NOT NULL,
                        shared_interests TEXT DEFAULT '[]',
                        computed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                        UNIQUE(user_id, matched_user_id)
                    )
                `);
                
                // Create indexes
                await runQuery('CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id)');
                await runQuery('CREATE INDEX IF NOT EXISTS idx_interview_responses_user_id ON interview_responses(user_id)');
                await runQuery('CREATE INDEX IF NOT EXISTS idx_user_matches_user_id ON user_matches(user_id)');
                await runQuery('CREATE INDEX IF NOT EXISTS idx_user_matches_score ON user_matches(match_score)');
                
                console.log('✅ Created interview tables');
                return true;
            } catch (error) {
                console.error('❌ Migration 3 error:', error.message);
                return false;
            }
        },
        down: async () => {
            console.log('Rolling back migration 3: add_interview_onboarding_tables');
            try {
                await runQuery('DROP TABLE IF EXISTS user_matches');
                await runQuery('DROP TABLE IF EXISTS interview_responses');
                await runQuery('DROP TABLE IF EXISTS user_profiles');
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error.message);
                return false;
            }
        }
    }
];

async function runMigrations() {
    await initMigrationTable();
    
    console.log('🔄 Checking for pending migrations...');
    
    let appliedCount = 0;
    
    for (const migration of migrations) {
        if (!(await isMigrationApplied(migration.version))) {
            console.log(`📦 Applying migration ${migration.version}: ${migration.name}`);
            
            try {
                const success = await migration.up();
                
                if (success) {
                    await recordMigration(migration.version, migration.name);
                    appliedCount++;
                    console.log(`✅ Migration ${migration.version} applied successfully`);
                } else {
                    console.error(`❌ Migration ${migration.version} failed`);
                    throw new Error(`Migration ${migration.version} failed`);
                }
            } catch (error) {
                console.error(`❌ Error applying migration ${migration.version}:`, error.message);
                throw error;
            }
        }
    }
    
    if (appliedCount === 0) {
        console.log('✅ No pending migrations');
    } else {
        console.log(`✅ Applied ${appliedCount} migration(s)`);
    }
}

// Admin user methods
async function createAdminUser(username, email, passwordHash) {
    const result = await runQuery(
        'INSERT INTO admin_users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING *',
        [username, email, passwordHash]
    );
    if (result.success && result.rows.length > 0) {
        return result.rows[0];
    }
    return null;
}

async function getAdminUserByUsername(username) {
    return await getOne('SELECT * FROM admin_users WHERE username = $1', [username]);
}

async function getAdminUser(id) {
    return await getOne('SELECT * FROM admin_users WHERE id = $1', [id]);
}

// User methods
async function createUser(username, email = null) {
    const result = await runQuery(
        'INSERT INTO users (username, email) VALUES ($1, $2) RETURNING *',
        [username, email]
    );
    if (result.success && result.rows.length > 0) {
        const user = result.rows[0];
        
        // Auto-create personal vibe room for new user
        await createPersonalVibeRoom(user.id, user.username);
        
        return user;
    }
    return null;
}

async function getUser(id) {
    return await getOne('SELECT * FROM users WHERE id = $1', [id]);
}

async function getUserByUsername(username) {
    return await getOne('SELECT * FROM users WHERE username = $1', [username]);
}

async function getUserByEmail(email) {
    return await getOne('SELECT * FROM users WHERE email = $1', [email]);
}

// Room methods
async function createRoom(name, type, description, ownerId, maxParticipants = 10) {
    const result = await runQuery(
        'INSERT INTO rooms (name, type, description, owner_id, max_participants) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [name, type, description || null, ownerId, maxParticipants]
    );
    if (result.success && result.rows.length > 0) {
        return result.rows[0];
    }
    return null;
}

async function createPersonalVibeRoom(userId, username) {
    const roomName = `${username}'s Vibe Room`;
    const result = await runQuery(
        'INSERT INTO rooms (name, type, description, owner_id, is_public, max_participants) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [roomName, 'personal', 'My personal vibe room', userId, false, 10]
    );
    if (result.success && result.rows.length > 0) {
        const room = result.rows[0];
        // Auto-join the owner to their room
        await joinRoom(room.id, userId);
        return room;
    }
    return null;
}

async function getUserPersonalRoom(userId) {
    return await getOne('SELECT * FROM rooms WHERE owner_id = $1 AND type = $2', [userId, 'personal']);
}

async function getRoom(id) {
    return await getOne('SELECT * FROM rooms WHERE id = $1', [id]);
}

async function getRooms(options = {}) {
    const { type, isActive, isPublic, limit = 50, offset = 0 } = options;
    let sql = 'SELECT * FROM rooms WHERE 1=1';
    const params = [];
    let paramIndex = 1;
    
    if (type) {
        sql += ` AND type = $${paramIndex++}`;
        params.push(type);
    }
    if (isActive !== undefined) {
        sql += ` AND is_active = $${paramIndex++}`;
        params.push(isActive);
    }
    if (isPublic !== undefined) {
        sql += ` AND is_public = $${paramIndex++}`;
        params.push(isPublic);
    }
    
    sql += ` ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);
    
    return await getAll(sql, params);
}

async function updateRoom(id, updates) {
    const fields = [];
    const params = [];
    let paramIndex = 1;
    
    if (updates.name) { 
        fields.push(`name = $${paramIndex++}`); 
        params.push(updates.name); 
    }
    if (updates.description !== undefined) { 
        fields.push(`description = $${paramIndex++}`); 
        params.push(updates.description); 
    }
    if (updates.type) { 
        fields.push(`type = $${paramIndex++}`); 
        params.push(updates.type); 
    }
    if (updates.maxParticipants) { 
        fields.push(`max_participants = $${paramIndex++}`); 
        params.push(updates.maxParticipants); 
    }
    if (updates.isActive !== undefined) { 
        fields.push(`is_active = $${paramIndex++}`); 
        params.push(updates.isActive); 
    }
    
    if (fields.length === 0) return false;
    
    params.push(id);
    const result = await runQuery(`UPDATE rooms SET ${fields.join(', ')} WHERE id = $${paramIndex}`, params);
    return result.success;
}

async function deactivateRoom(id) {
    return await updateRoom(id, { isActive: false });
}

// Room participants
async function joinRoom(roomId, userId) {
    const result = await runQuery(
        'INSERT INTO room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT (room_id, user_id) DO NOTHING',
        [roomId, userId]
    );
    return result.success;
}

async function leaveRoom(roomId, userId) {
    const result = await runQuery(
        'DELETE FROM room_participants WHERE room_id = $1 AND user_id = $2',
        [roomId, userId]
    );
    return result.success;
}

async function getRoomParticipants(roomId) {
    return await getAll(
        `SELECT u.id, u.username, u.email, rp.joined_at 
         FROM room_participants rp 
         LEFT JOIN users u ON rp.user_id = u.id 
         WHERE rp.room_id = $1`,
        [roomId]
    );
}

async function getUserRooms(userId, options = {}) {
    const { limit = 50, offset = 0 } = options;
    return await getAll(
        `SELECT r.*, COUNT(rp2.id) as member_count
         FROM rooms r
         LEFT JOIN room_participants rp ON r.id = rp.room_id
         LEFT JOIN room_participants rp2 ON r.id = rp2.room_id
         WHERE rp.user_id = $1
         GROUP BY r.id
         ORDER BY r.created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
    );
}

// Seed default data
async function seedDefaultData() {
    console.log('🌱 Checking seed data...');
    
    // Check if admin user exists
    const adminUser = await getAdminUserByUsername('admin');
    if (!adminUser) {
        const bcrypt = require('bcryptjs');
        const passwordHash = await bcrypt.hash('admin123', 10);
        await createAdminUser('admin', 'admin@goodtv.local', passwordHash);
        console.log('✅ Created default admin user (admin/admin123)');
    } else {
        console.log('✅ Admin user already exists');
    }
    
    console.log('✅ Seed data check complete');
}

// Close all connections
async function closeDatabase() {
    if (pool) {
        await pool.end();
        pool = null;
        console.log('✅ PostgreSQL connection pool closed');
    }
}

module.exports = {
    initDatabase,
    getDb,
    runQuery,
    getOne,
    getAll,
    createAdminUser,
    getAdminUserByUsername,
    getAdminUser,
    createUser,
    getUser,
    getUserByUsername,
    getUserByEmail,
    createRoom,
    createPersonalVibeRoom,
    getUserPersonalRoom,
    getRoom,
    getRooms,
    updateRoom,
    deactivateRoom,
    joinRoom,
    leaveRoom,
    getRoomParticipants,
    getUserRooms,
    closeDatabase
};
