/**
 * GOODTV Database Module
 * 
 * SQLite database with sql.js for:
 * - User management and authentication
 * - Room and participant tracking
 * - Message storage
 * - Content catalog
 * - Upload tracking
 * - Audit logging
 */

const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'goodtv.db');

// Global db instance
let db = null;

// ============================================
// Database Migration System
// ============================================

/**
 * Migration version tracking table
 */
function initMigrationTable() {
    db.run(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            version INTEGER UNIQUE NOT NULL,
            name TEXT NOT NULL,
            applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

/**
 * Check if migration has been applied
 */
function isMigrationApplied(version) {
    const result = getOne('SELECT version FROM schema_migrations WHERE version = ?', [version]);
    return result !== null;
}

/**
 * Record migration as applied
 */
function recordMigration(version, name) {
    return runQuery(
        'INSERT INTO schema_migrations (version, name) VALUES (?, ?)',
        [version, name]
    ).success;
}

/**
 * Migration definitions
 */
const migrations = [
    {
        version: 1,
        name: 'add_real_world_tables',
        up: () => {
            console.log('Running migration 1: add_real_world_tables');
            
            // These tables are already created in initTables()
            // This migration is for tracking purposes
            return true;
        },
        down: () => {
            // Rollback not implemented for initial migration
            return true;
        }
    },
    {
        version: 2,
        name: 'restructure_to_personal_vibe_rooms',
        up: () => {
            console.log('Running migration 2: restructure_to_personal_vibe_rooms');
            
            try {
                // Check if columns already exist
                const tableInfo = db.exec("PRAGMA table_info(rooms)");
                const columns = tableInfo[0] ? tableInfo[0].values.map(row => row[1]) : [];
                
                // Add is_public column if it doesn't exist
                if (!columns.includes('is_public')) {
                    db.run('ALTER TABLE rooms ADD COLUMN is_public INTEGER DEFAULT 0');
                    console.log('✅ Added is_public column');
                }
                
                // Add owner_id column if it doesn't exist
                if (!columns.includes('owner_id')) {
                    db.run('ALTER TABLE rooms ADD COLUMN owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
                    console.log('✅ Added owner_id column');
                    
                    // Copy creator_id to owner_id for existing rooms
                    db.run('UPDATE rooms SET owner_id = creator_id WHERE owner_id IS NULL');
                    console.log('✅ Migrated creator_id to owner_id');
                }
                
                // Add current_content_id column if it doesn't exist
                if (!columns.includes('current_content_id')) {
                    db.run('ALTER TABLE rooms ADD COLUMN current_content_id INTEGER REFERENCES content(id) ON DELETE SET NULL');
                    console.log('✅ Added current_content_id column');
                }
                
                // Update type to 'personal' for all existing rooms
                db.run("UPDATE rooms SET type = 'personal' WHERE type IN ('watch', 'vibe')");
                console.log('✅ Updated room types to personal');
                
                saveDb();
                return true;
            } catch (error) {
                console.error('❌ Migration 2 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 2: restructure_to_personal_vibe_rooms');
            // Rollback would require dropping columns which SQLite doesn't support easily
            // For now, just log
            console.log('⚠️ Rollback not fully implemented for this migration');
            return true;
        }
    },
    {
        version: 3,
        name: 'add_interview_onboarding_tables',
        up: () => {
            console.log('Running migration 3: add_interview_onboarding_tables');
            
            try {
                // User profiles table for psychographic data
                db.run(`
                    CREATE TABLE IF NOT EXISTS user_profiles (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        interview_completed INTEGER DEFAULT 0,
                        completed_at DATETIME,
                        
                        content_types TEXT DEFAULT '[]',
                        genres TEXT DEFAULT '[]',
                        moods TEXT DEFAULT '[]',
                        discovery_style TEXT,
                        viewing_preference TEXT,
                        visual_style TEXT DEFAULT '[]',
                        cultural_interests TEXT DEFAULT '[]',
                        inspiration TEXT,
                        
                        taste_vector TEXT DEFAULT '[]',
                        taste_signature TEXT,
                        
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                console.log('✅ Created user_profiles table');
                
                // Interview responses table for raw Q&A
                db.run(`
                    CREATE TABLE IF NOT EXISTS interview_responses (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        question_id INTEGER NOT NULL,
                        question TEXT NOT NULL,
                        answer TEXT NOT NULL,
                        answered_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);
                console.log('✅ Created interview_responses table');
                
                // User matches table for computed similarity scores
                db.run(`
                    CREATE TABLE IF NOT EXISTS user_matches (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        matched_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        match_score INTEGER NOT NULL,
                        shared_interests TEXT DEFAULT '[]',
                        computed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                        UNIQUE(user_id, matched_user_id)
                    )
                `);
                console.log('✅ Created user_matches table');
                
                // Create indexes for performance
                db.run('CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id)');
                db.run('CREATE INDEX IF NOT EXISTS idx_interview_responses_user_id ON interview_responses(user_id)');
                db.run('CREATE INDEX IF NOT EXISTS idx_user_matches_user_id ON user_matches(user_id)');
                db.run('CREATE INDEX IF NOT EXISTS idx_user_matches_score ON user_matches(match_score)');
                console.log('✅ Created indexes');
                
                saveDb();
                return true;
            } catch (error) {
                console.error('❌ Migration 3 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 3: add_interview_onboarding_tables');
            try {
                db.run('DROP TABLE IF EXISTS user_matches');
                db.run('DROP TABLE IF EXISTS interview_responses');
                db.run('DROP TABLE IF EXISTS user_profiles');
                saveDb();
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error);
                return false;
            }
        }
    },
    {
        version: 4,
        name: 'add_deeper_interview_fields',
        up: () => {
            console.log('Running migration 4: add_deeper_interview_fields');
            
            try {
                // Add new columns for deeper interview questions
                db.run(`ALTER TABLE user_profiles ADD COLUMN taste_change TEXT`);
                db.run(`ALTER TABLE user_profiles ADD COLUMN discovery_process TEXT`);
                db.run(`ALTER TABLE user_profiles ADD COLUMN polarizing_love TEXT`);
                db.run(`ALTER TABLE user_profiles ADD COLUMN obsessions TEXT`);
                db.run(`ALTER TABLE user_profiles ADD COLUMN mood_chase TEXT`);
                
                console.log('✅ Added deeper interview fields to user_profiles');
                
                saveDb();
                return true;
            } catch (error) {
                console.error('❌ Migration 4 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 4: add_deeper_interview_fields');
            try {
                // SQLite doesn't support DROP COLUMN, so we'd need to recreate the table
                // For now, just log that rollback isn't fully supported
                console.log('⚠️  SQLite does not support DROP COLUMN. Manual rollback required.');
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error);
                return false;
            }
        }
    },
    {
        version: 5,
        name: 'add_screening_content_fields',
        up: () => {
            console.log('Running migration 5: add_screening_content_fields');
            
            try {
                // Add screening-specific columns to content table
                db.run(`ALTER TABLE content ADD COLUMN category TEXT`);
                db.run(`ALTER TABLE content ADD COLUMN week_offset INTEGER DEFAULT 0`);
                db.run(`ALTER TABLE content ADD COLUMN director TEXT`);
                db.run(`ALTER TABLE content ADD COLUMN year INTEGER`);
                db.run(`ALTER TABLE content ADD COLUMN runtime TEXT`);
                db.run(`ALTER TABLE content ADD COLUMN emoji TEXT`);
                
                saveDb();
                console.log('✅ Added screening content fields to content table');
                return true;
            } catch (error) {
                console.error('❌ Migration 5 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 5: add_screening_content_fields');
            try {
                // SQLite doesn't support DROP COLUMN easily
                // Would need to recreate table without these columns
                console.log('⚠️ SQLite does not support DROP COLUMN. Manual rollback required.');
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error);
                return false;
            }
        }
    },
    {
        version: 6,
        name: 'add_trailer_support',
        up: () => {
            console.log('Running migration 6: add_trailer_support');
            
            try {
                // Add trailer-related columns to content table
                db.run(`ALTER TABLE content ADD COLUMN trailer_url TEXT`);
                db.run(`ALTER TABLE content ADD COLUMN trailer_type TEXT DEFAULT 'upload'`);
                db.run(`ALTER TABLE content ADD COLUMN trailer_playback_id TEXT`);
                db.run(`ALTER TABLE content ADD COLUMN trailer_files TEXT DEFAULT '[]'`);
                
                // Add thumbnail column
                db.run(`ALTER TABLE content ADD COLUMN thumbnail_url TEXT`);
                
                saveDb();
                console.log('✅ Added trailer and thumbnail support fields to content table');
                return true;
            } catch (error) {
                console.error('❌ Migration 6 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 6: add_trailer_support');
            try {
                // SQLite doesn't support DROP COLUMN easily
                console.log('⚠️ SQLite does not support DROP COLUMN. Manual rollback required.');
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error);
                return false;
            }
        }
    },
    {
        version: 7,
        name: 'add_queue_system_fields',
        up: () => {
            console.log('Running migration 7: add_queue_system_fields');
            
            try {
                // Add queue system columns to content table
                db.run(`ALTER TABLE content ADD COLUMN queue_status TEXT DEFAULT 'pending'`);
                db.run(`ALTER TABLE content ADD COLUMN queue_position INTEGER DEFAULT 0`);
                db.run(`ALTER TABLE content ADD COLUMN scheduled_at DATETIME`);
                db.run(`ALTER TABLE content ADD COLUMN went_live_at DATETIME`);
                
                saveDb();
                console.log('✅ Added queue system fields to content table');
                return true;
            } catch (error) {
                console.error('❌ Migration 7 error:', error);
                return false;
            }
        },
        down: () => {
            console.log('Rolling back migration 7: add_queue_system_fields');
            try {
                // SQLite doesn't support DROP COLUMN easily
                console.log('⚠️ SQLite does not support DROP COLUMN. Manual rollback required.');
                return true;
            } catch (error) {
                console.error('❌ Rollback error:', error);
                return false;
            }
        }
    }
];

/**
 * Run pending migrations
 */
async function runMigrations() {
    // Ensure migration tracking table exists
    initMigrationTable();
    
    console.log('🔄 Checking for pending migrations...');
    
    let appliedCount = 0;
    
    for (const migration of migrations) {
        if (!isMigrationApplied(migration.version)) {
            console.log(`📦 Applying migration ${migration.version}: ${migration.name}`);
            
            try {
                const success = migration.up();
                
                if (success) {
                    recordMigration(migration.version, migration.name);
                    saveDb();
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

/**
 * Rollback last migration (for development/testing)
 */
function rollbackLastMigration() {
    const lastMigration = getOne(
        'SELECT * FROM schema_migrations ORDER BY version DESC LIMIT 1'
    );
    
    if (!lastMigration) {
        console.log('No migrations to rollback');
        return false;
    }
    
    const migration = migrations.find(m => m.version === lastMigration.version);
    
    if (!migration) {
        console.error(`Migration ${lastMigration.version} not found in definitions`);
        return false;
    }
    
    console.log(`Rolling back migration ${migration.version}: ${migration.name}`);
    
    try {
        const success = migration.down();
        
        if (success) {
            runQuery('DELETE FROM schema_migrations WHERE version = ?', [migration.version]);
            saveDb();
            console.log(`✅ Migration ${migration.version} rolled back`);
            return true;
        } else {
            console.error(`❌ Rollback of migration ${migration.version} failed`);
            return false;
        }
    } catch (error) {
        console.error(`❌ Error rolling back migration ${migration.version}:`, error.message);
        return false;
    }
}

/**
 * Initialize database connection
 */
async function initDatabase() {
    if (db) return db;
    
    const SQL = await initSqlJs();
    
    // Try to load existing database
    try {
        if (fs.existsSync(dbPath)) {
            const fileBuffer = fs.readFileSync(dbPath);
            db = new SQL.Database(fileBuffer);
            console.log('✅ Loaded existing database');
        } else {
            db = new SQL.Database();
            console.log('✅ Created new database');
        }
    } catch (err) {
        console.log('Creating new database:', err.message);
        db = new SQL.Database();
    }
    
    // Initialize tables
    initTables();
    
    // Run migrations
    await runMigrations();
    
    // Seed default admin user if not exists
    seedDefaultData();
    
    return db;
}

/**
 * Get database instance (synchronous wrapper)
 */
function getDb() {
    if (!db) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return db;
}

/**
 * Save database to file
 */
function saveDb() {
    if (db) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(dbPath, buffer);
    }
}

// ============================================
// Database Schema Creation
// ============================================

function initTables() {
    // Admin users table
    db.run(`
        CREATE TABLE IF NOT EXISTS admin_users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'admin' NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Users table
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            email TEXT UNIQUE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Content table
    db.run(`
        CREATE TABLE IF NOT EXISTS content (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            type TEXT DEFAULT 'post' NOT NULL,
            description TEXT,
            tags TEXT DEFAULT '[]',
            status TEXT DEFAULT 'draft' NOT NULL,
            files TEXT DEFAULT '[]',
            author_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            upload_id TEXT,
            playback_id TEXT,
            mux_asset_id TEXT,
            error_message TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Rooms table for room management (Personal Vibe Rooms)
    db.run(`
        CREATE TABLE IF NOT EXISTS rooms (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            type TEXT DEFAULT 'personal' NOT NULL,
            is_active INTEGER DEFAULT 1,
            is_public INTEGER DEFAULT 0,
            owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            max_participants INTEGER DEFAULT 10,
            current_content_id INTEGER REFERENCES content(id) ON DELETE SET NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Room participants
    db.run(`
        CREATE TABLE IF NOT EXISTS room_participants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(room_id, user_id)
        )
    `);

    // Messages table for chat
    db.run(`
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            username TEXT DEFAULT 'Anonymous',
            content TEXT NOT NULL,
            type TEXT DEFAULT 'text',
            metadata TEXT DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Conversations table for Alfred AI
    db.run(`
        CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Uploads table for Mux and other uploads
    db.run(`
        CREATE TABLE IF NOT EXISTS uploads (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            original_name TEXT,
            mime_type TEXT,
            size INTEGER,
            status TEXT DEFAULT 'pending' NOT NULL,
            upload_url TEXT,
            asset_id TEXT,
            playback_id TEXT,
            error_message TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Audit logs table
    db.run(`
        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES admin_users(id) ON DELETE SET NULL,
            action TEXT NOT NULL,
            resource_type TEXT,
            resource_id TEXT,
            details TEXT,
            ip_address TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Waitlist table for early access
    db.run(`
        CREATE TABLE IF NOT EXISTS waitlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            name TEXT,
            status TEXT DEFAULT 'pending' NOT NULL,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // User moodboard uploads table
    db.run(`
        CREATE TABLE IF NOT EXISTS user_moodboard (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            filename TEXT NOT NULL,
            original_name TEXT,
            file_path TEXT NOT NULL,
            mime_type TEXT,
            file_size INTEGER,
            media_type TEXT DEFAULT 'image' NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Friendships table for friend relationships
    db.run(`
        CREATE TABLE IF NOT EXISTS friendships (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id_1 INTEGER REFERENCES users(id) ON DELETE CASCADE,
            user_id_2 INTEGER REFERENCES users(id) ON DELETE CASCADE,
            status TEXT DEFAULT 'pending' NOT NULL,
            initiated_by INTEGER REFERENCES users(id),
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id_1, user_id_2)
        )
    `);

    // User activity tracking table
    db.run(`
        CREATE TABLE IF NOT EXISTS user_activity (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            activity_type TEXT NOT NULL,
            resource_type TEXT,
            resource_id TEXT,
            metadata TEXT DEFAULT '{}',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Vibe profiles table for calculated user preferences
    db.run(`
        CREATE TABLE IF NOT EXISTS vibe_profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            archetype TEXT,
            traits TEXT DEFAULT '[]',
            preferences TEXT DEFAULT '{}',
            last_calculated DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Content views tracking table
    db.run(`
        CREATE TABLE IF NOT EXISTS content_views (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            content_id INTEGER REFERENCES content(id) ON DELETE CASCADE,
            user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            watch_duration INTEGER,
            completed BOOLEAN DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Notifications table
    db.run(`
        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            type TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT,
            data TEXT DEFAULT '{}',
            is_read BOOLEAN DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // User blocks table
    db.run(`
        CREATE TABLE IF NOT EXISTS user_blocks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            blocker_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            blocked_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(blocker_id, blocked_id)
        )
    `);

    // Create indexes for performance optimization
    
    // Friendships indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_friendships_user1 ON friendships(user_id_1)');
    db.run('CREATE INDEX IF NOT EXISTS idx_friendships_user2 ON friendships(user_id_2)');
    db.run('CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status)');
    
    // User activity indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_user_activity_user ON user_activity(user_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_user_activity_type ON user_activity(activity_type)');
    db.run('CREATE INDEX IF NOT EXISTS idx_user_activity_created ON user_activity(created_at)');
    
    // Content views indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_content_views_content ON content_views(content_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_content_views_user ON content_views(user_id)');
    
    // Notifications indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read)');
    db.run('CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at)');
    
    // Room participants indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_room_participants_room ON room_participants(room_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_room_participants_user ON room_participants(user_id)');
    
    // Messages indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at)');
    
    // User moodboard indexes
    db.run('CREATE INDEX IF NOT EXISTS idx_user_moodboard_user ON user_moodboard(user_id)');
    db.run('CREATE INDEX IF NOT EXISTS idx_user_moodboard_created ON user_moodboard(created_at)');

    console.log('✅ Database tables and indexes initialized');
}

// ============================================
// Helper Functions
// ============================================

function runQuery(sql, params = []) {
    try {
        console.log('🔍 Running query:', sql);
        console.log('🔍 With params:', params);
        db.run(sql, params);
        saveDb();
        console.log('✅ Query executed successfully');
        return { success: true };
    } catch (error) {
        console.error('❌ Query error:', error.message);
        console.error('❌ SQL:', sql);
        console.error('❌ Params:', params);
        return { success: false, error: error.message };
    }
}

function getOne(sql, params = []) {
    try {
        const stmt = db.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
            const row = stmt.getAsObject();
            stmt.free();
            return row;
        }
        stmt.free();
        return null;
    } catch (error) {
        console.error('getOne error:', error.message);
        return null;
    }
}

function getAll(sql, params = []) {
    try {
        const results = [];
        const stmt = db.prepare(sql);
        stmt.bind(params);
        while (stmt.step()) {
            results.push(stmt.getAsObject());
        }
        stmt.free();
        return results;
    } catch (error) {
        console.error('getAll error:', error.message);
        return [];
    }
}

// ============================================
// Admin User Methods
// ============================================

function createAdminUser(username, email, passwordHash) {
    const result = runQuery(
        'INSERT INTO admin_users (username, email, password_hash) VALUES (?, ?, ?)',
        [username, email, passwordHash]
    );
    if (result.success) {
        return getOne('SELECT * FROM admin_users WHERE id = last_insert_rowid()');
    }
    return null;
}

function getAdminUserByUsername(username) {
    return getOne('SELECT * FROM admin_users WHERE username = ?', [username]);
}

function getAdminUser(id) {
    return getOne('SELECT * FROM admin_users WHERE id = ?', [id]);
}

// ============================================
// User Methods
// ============================================

function createUser(username, email = null) {
    const result = runQuery(
        'INSERT INTO users (username, email) VALUES (?, ?)',
        [username, email]
    );
    if (result.success) {
        // Query by username since last_insert_rowid() doesn't work with sql.js
        const user = getOne('SELECT * FROM users WHERE username = ?', [username]);
        
        // Auto-create personal vibe room for new user
        if (user) {
            createPersonalVibeRoom(user.id, user.username);
        }
        
        return user;
    }
    return null;
}

function getUser(id) {
    return getOne('SELECT * FROM users WHERE id = ?', [id]);
}

function getUserByUsername(username) {
    return getOne('SELECT * FROM users WHERE username = ?', [username]);
}

function getUserByEmail(email) {
    return getOne('SELECT * FROM users WHERE email = ?', [email]);
}

// ============================================
// Room Methods
// ============================================

function createRoom(name, type, description, ownerId, maxParticipants = 10) {
    const result = runQuery(
        'INSERT INTO rooms (name, type, description, owner_id, max_participants) VALUES (?, ?, ?, ?, ?)',
        [name, type, description || null, ownerId, maxParticipants]
    );
    if (result.success) {
        return getOne('SELECT * FROM rooms WHERE id = last_insert_rowid()');
    }
    return null;
}

function createPersonalVibeRoom(userId, username) {
    const roomName = `${username}'s Vibe Room`;
    const result = runQuery(
        'INSERT INTO rooms (name, type, description, owner_id, is_public, max_participants) VALUES (?, ?, ?, ?, ?, ?)',
        [roomName, 'personal', 'My personal vibe room', userId, 0, 10]
    );
    if (result.success) {
        const room = getOne('SELECT * FROM rooms WHERE id = last_insert_rowid()');
        // Auto-join the owner to their room
        if (room) {
            joinRoom(room.id, userId);
        }
        return room;
    }
    return null;
}

function getUserPersonalRoom(userId) {
    return getOne('SELECT * FROM rooms WHERE owner_id = ? AND type = ?', [userId, 'personal']);
}

function getRoom(id) {
    return getOne('SELECT * FROM rooms WHERE id = ?', [id]);
}

function getRooms(options = {}) {
    const { type, isActive, isPublic, limit = 50, offset = 0 } = options;
    let sql = 'SELECT * FROM rooms WHERE 1=1';
    const params = [];
    
    if (type) {
        sql += ' AND type = ?';
        params.push(type);
    }
    if (isActive !== undefined) {
        sql += ' AND is_active = ?';
        params.push(isActive ? 1 : 0);
    }
    if (isPublic !== undefined) {
        sql += ' AND is_public = ?';
        params.push(isPublic ? 1 : 0);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);
    
    return getAll(sql, params);
}

function updateRoom(id, updates) {
    const fields = [];
    const params = [];
    
    if (updates.name) { fields.push('name = ?'); params.push(updates.name); }
    if (updates.description !== undefined) { fields.push('description = ?'); params.push(updates.description); }
    if (updates.type) { fields.push('type = ?'); params.push(updates.type); }
    if (updates.maxParticipants) { fields.push('max_participants = ?'); params.push(updates.maxParticipants); }
    if (updates.isActive !== undefined) { fields.push('is_active = ?'); params.push(updates.isActive ? 1 : 0); }
    
    if (fields.length === 0) return false;
    
    params.push(id);
    return runQuery(`UPDATE rooms SET ${fields.join(', ')} WHERE id = ?`, params).success;
}

function deactivateRoom(id) {
    return updateRoom(id, { isActive: false });
}

// ============================================
// Room Participants
// ============================================

function joinRoom(roomId, userId) {
    return runQuery(
        'INSERT OR IGNORE INTO room_participants (room_id, user_id) VALUES (?, ?)',
        [roomId, userId]
    ).success;
}

function leaveRoom(roomId, userId) {
    return runQuery(
        'DELETE FROM room_participants WHERE room_id = ? AND user_id = ?',
        [roomId, userId]
    ).success;
}

function getRoomParticipants(roomId) {
    return getAll(
        `SELECT u.id, u.username, u.email, rp.joined_at 
         FROM room_participants rp 
         LEFT JOIN users u ON rp.user_id = u.id 
         WHERE rp.room_id = ?`,
        [roomId]
    );
}

function getUserRooms(userId, options = {}) {
    const { limit = 50, offset = 0 } = options;
    return getAll(
        `SELECT r.*, COUNT(rp2.id) as member_count
         FROM rooms r
         INNER JOIN room_participants rp ON r.id = rp.room_id
         LEFT JOIN room_participants rp2 ON r.id = rp2.room_id
         WHERE rp.user_id = ? AND r.is_active = 1
         GROUP BY r.id
         ORDER BY rp.joined_at DESC
         LIMIT ? OFFSET ?`,
        [userId, limit, offset]
    );
}


// ============================================
// Messages
// ============================================

function saveMessage(messageData) {
    const result = runQuery(
        'INSERT INTO messages (room_id, user_id, username, content, type, metadata) VALUES (?, ?, ?, ?, ?, ?)',
        [
            messageData.roomId,
            messageData.userId || null,
            messageData.username || 'Anonymous',
            messageData.content,
            messageData.type || 'text',
            JSON.stringify(messageData.metadata || {})
        ]
    );
    
    if (result.success) {
        return getOne('SELECT * FROM messages WHERE id = last_insert_rowid()');
    }
    return null;
}

function getMessagesByRoom(roomId, limit = 100, offset = 0) {
    return getAll(
        `SELECT * FROM messages WHERE room_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?`,
        [roomId, limit, offset]
    );
}

function deleteMessagesByRoom(roomId) {
    return runQuery('DELETE FROM messages WHERE room_id = ?', [roomId]).success;
}

// ============================================
// Content
// ============================================

function createContent(contentData) {
    try {
        const sql = `INSERT INTO content (title, type, description, tags, status, files, author_id, upload_id, playback_id, mux_asset_id, error_message, created_at, updated_at, category, week_offset, director, year, runtime, emoji) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), ?, ?, ?, ?, ?, ?)`;
        
        const params = [
            contentData.title,
            contentData.type || 'post',
            contentData.description || null,
            JSON.stringify(contentData.tags || []),
            contentData.status || 'draft',
            JSON.stringify(contentData.files || []),
            contentData.authorId || null,
            contentData.uploadId || null,
            contentData.playbackId || null,
            contentData.muxAssetId || null,
            contentData.errorMessage || null,
            contentData.category || null,
            contentData.weekOffset || 0,
            contentData.director || null,
            contentData.year || null,
            contentData.runtime || null,
            contentData.emoji || null
        ];
        
        console.log('🔍 Running INSERT query:', sql);
        console.log('🔍 With params:', params);
        
        // Execute the insert
        db.run(sql, params);
        
        // Get the last inserted ID BEFORE saving (important for sql.js)
        const lastIdResult = db.exec('SELECT last_insert_rowid() as id');
        console.log('🔍 Last ID result:', JSON.stringify(lastIdResult));
        
        if (lastIdResult && lastIdResult[0] && lastIdResult[0].values && lastIdResult[0].values[0]) {
            const insertedId = lastIdResult[0].values[0][0];
            console.log('✅ Inserted content ID:', insertedId);
            
            // Now save the database
            saveDb();
            console.log('✅ Database saved');
            
            // Retrieve and return the inserted record
            const newContent = getOne('SELECT * FROM content WHERE id = ?', [insertedId]);
            console.log('✅ Retrieved content:', newContent);
            return newContent;
        }
        
        console.error('❌ Failed to get inserted ID from result:', lastIdResult);
        return null;
    } catch (error) {
        console.error('❌ createContent error:', error.message);
        console.error('❌ Stack:', error.stack);
        return null;
    }
}

function getContent(id) {
    return getOne('SELECT * FROM content WHERE id = ?', [id]);
}

function getContents(options = {}) {
    const { type, status, limit = 50, offset = 0 } = options;
    let sql = 'SELECT * FROM content WHERE 1=1';
    const params = [];
    
    // Always exclude deleted content
    sql += ' AND status != ?';
    params.push('deleted');
    
    if (type) {
        sql += ' AND type = ?';
        params.push(type);
    }
    if (status) {
        sql += ' AND status = ?';
        params.push(status);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);
    
    return getAll(sql, params);
}

function updateContentStatus(id, status, errorMessage = null) {
    return runQuery(
        'UPDATE content SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, errorMessage, id]
    ).success;
}

function updateContent(id, updateData) {
    const fields = [];
    const params = [];
    
    // Build dynamic update query based on provided data
    if (updateData.trailerUrl !== undefined) {
        fields.push('trailer_url = ?');
        params.push(updateData.trailerUrl);
    }
    if (updateData.trailerType !== undefined) {
        fields.push('trailer_type = ?');
        params.push(updateData.trailerType);
    }
    if (updateData.trailerPlaybackId !== undefined) {
        fields.push('trailer_playback_id = ?');
        params.push(updateData.trailerPlaybackId);
    }
    if (updateData.trailerFiles !== undefined) {
        fields.push('trailer_files = ?');
        params.push(updateData.trailerFiles);
    }
    if (updateData.thumbnailUrl !== undefined) {
        fields.push('thumbnail_url = ?');
        params.push(updateData.thumbnailUrl);
    }
    
    if (fields.length === 0) {
        return { success: true }; // No updates needed
    }
    
    // Add updated_at timestamp and id
    fields.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    
    const sql = `UPDATE content SET ${fields.join(', ')} WHERE id = ?`;
    return runQuery(sql, params).success;
}

// ============================================
// Uploads
// ============================================

function createUpload(uploadData) {
    const result = runQuery(
        `INSERT INTO uploads (filename, original_name, mime_type, size, status, upload_url) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            uploadData.filename,
            uploadData.originalName || null,
            uploadData.mimeType || null,
            uploadData.size || null,
            uploadData.status || 'pending',
            uploadData.uploadUrl || null
        ]
    );
    
    if (result.success) {
        return getOne('SELECT * FROM uploads WHERE id = last_insert_rowid()');
    }
    return null;
}

function updateUploadStatus(id, status, assetId = null, playbackId = null, errorMessage = null) {
    return runQuery(
        `UPDATE uploads SET status = ?, asset_id = ?, playback_id = ?, error_message = ? WHERE id = ?`,
        [status, assetId, playbackId, errorMessage, id]
    ).success;
}

// Wrapper function for updateUpload (used by server.js)
function updateUpload(id, data) {
    return updateUploadStatus(id, data.status, null, data.playbackId, data.errorMessage);
}

function getUpload(id) {
    return getOne('SELECT * FROM uploads WHERE id = ?', [id]);
}

// ============================================
// Conversations (Alfred AI)
// ============================================

function createConversation(userId = null) {
    const result = runQuery(
        'INSERT INTO conversations (user_id) VALUES (?)',
        [userId]
    );
    
    if (result.success) {
        return getOne('SELECT * FROM conversations WHERE id = last_insert_rowid()');
    }
    return null;
}

function saveConversationMessage(conversationId, role, content) {
    // Store messages in a separate table or use metadata
    const messages = getOne(
        'SELECT messages FROM conversations WHERE id = ?',
        [conversationId]
    );
    
    let msgArray = [];
    if (messages && messages.messages) {
        try {
            msgArray = JSON.parse(messages.messages);
        } catch (e) {
            msgArray = [];
        }
    }
    
    msgArray.push({ role, content, timestamp: new Date().toISOString() });
    
    return runQuery(
        'UPDATE conversations SET messages = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [JSON.stringify(msgArray), conversationId]
    ).success;
}

function getConversation(id) {
    return getOne('SELECT * FROM conversations WHERE id = ?', [id]);
}

// ============================================
// Audit Logs
// ============================================

function createAuditLog(logData) {
    const result = runQuery(
        `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details, ip_address) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
            logData.userId || null,
            logData.action,
            logData.resourceType || null,
            logData.resourceId || null,
            JSON.stringify(logData.details || {}),
            logData.ipAddress || null
        ]
    );
    
    return result.success;
}

function getAuditLogs(options = {}) {
    const { userId, action, limit = 100 } = options;
    let sql = 'SELECT * FROM audit_logs WHERE 1=1';
    const params = [];
    
    if (userId) {
        sql += ' AND user_id = ?';
        params.push(userId);
    }
    if (action) {
        sql += ' AND action = ?';
        params.push(action);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(limit);
    
    return getAll(sql, params);
}

// ============================================
// Waitlist
// ============================================

function addToWaitlist(email, name = null) {
    const result = runQuery(
        'INSERT OR IGNORE INTO waitlist (email, name) VALUES (?, ?)',
        [email, name]
    );
    return result.success;
}

function getWaitlistEntries() {
    return getAll('SELECT * FROM waitlist ORDER BY created_at DESC');
}

// ============================================
// User Moodboard
// ============================================

function createMoodboardUpload(uploadData) {
    console.log('💾 Creating moodboard upload:', uploadData);
    
    const result = runQuery(
        `INSERT INTO user_moodboard (user_id, filename, original_name, file_path, mime_type, file_size, media_type) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            uploadData.userId || null,
            uploadData.filename,
            uploadData.originalName || null,
            uploadData.filePath,
            uploadData.mimeType || null,
            uploadData.fileSize || null,
            uploadData.mediaType || 'image'
        ]
    );
    
    console.log('💾 Insert result:', result);
    
    if (!result.success) {
        console.error('❌ Failed to insert into database:', result.error);
        throw new Error(`Database insert failed: ${result.error}`);
    }
    
    // Get the last inserted row
    const lastId = getOne('SELECT MAX(id) as id FROM user_moodboard');
    console.log('💾 Last inserted ID:', lastId);
    
    if (lastId && lastId.id) {
        const upload = getOne('SELECT * FROM user_moodboard WHERE id = ?', [lastId.id]);
        console.log('💾 Retrieved upload:', upload);
        return upload;
    }
    
    console.error('❌ Failed to retrieve created moodboard upload');
    throw new Error('Failed to retrieve created upload');
}

function getUserMoodboard(userId, limit = 50) {
    return getAll(
        'SELECT * FROM user_moodboard WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
        [userId, limit]
    );
}

function deleteMoodboardUpload(id, userId) {
    return runQuery(
        'DELETE FROM user_moodboard WHERE id = ? AND user_id = ?',
        [id, userId]
    ).success;
}

function getMoodboardUpload(id) {
    return getOne('SELECT * FROM user_moodboard WHERE id = ?', [id]);
}

// ============================================
// Seed Default Data
// ============================================

function seedDefaultData() {
    // Check if admin exists
    const adminExists = getAdminUserByUsername('admin');
    
    if (!adminExists) {
        const bcrypt = require('bcryptjs');
        const passwordHash = bcrypt.hashSync('admin123', 10);
        
        createAdminUser('admin', 'admin@goodtv.local', passwordHash);
        console.log('✅ Created default admin user (admin/admin123)');
    }
    
    // Ensure all existing users have personal vibe rooms
    const allUsers = getAll('SELECT * FROM users');
    allUsers.forEach(user => {
        const existingRoom = getUserPersonalRoom(user.id);
        if (!existingRoom) {
            createPersonalVibeRoom(user.id, user.username);
            console.log(`✅ Created personal vibe room for user: ${user.username}`);
        }
    });
    
    console.log('✅ Seed data check complete');
}

// ============================================
// Export Module
// ============================================

module.exports = {
    initDatabase,
    getDb,
    // Helper functions
    runQuery,
    getOne,
    getAll,
    // Admin
    createAdminUser,
    getAdminUserByUsername,
    getAdminUser,
    // Users
    createUser,
    getUser,
    getUserByUsername,
    getUserByEmail,
    // Rooms
    createRoom,
    createPersonalVibeRoom,
    getUserPersonalRoom,
    getRoom,
    getRooms,
    updateRoom,
    deactivateRoom,
    // Participants
    joinRoom,
    leaveRoom,
    getRoomParticipants,
    getUserRooms,
    // Messages
    saveMessage,
    getMessagesByRoom,
    deleteMessagesByRoom,
    // Content
    createContent,
    getContent,
    getContents,
    updateContentStatus,
    updateContent,
    // Uploads
    createUpload,
    updateUploadStatus,
    updateUpload,
    getUpload,
    // Conversations
    createConversation,
    saveConversationMessage,
    getConversation,
    // Audit
    createAuditLog,
    getAuditLogs,
    // Waitlist
    addToWaitlist,
    getWaitlistEntries,
    // User Moodboard
    createMoodboardUpload,
    getUserMoodboard,
    deleteMoodboardUpload,
    getMoodboardUpload,
    // Migrations
    runMigrations,
    rollbackLastMigration,
    // Path for health check
    dbPath
};
