/**
 * Check current database state
 */

const databaseModule = require('./src/database');

async function checkDbState() {
    console.log('🔍 Checking database state...\n');
    
    try {
        // Initialize database
        await databaseModule.initDatabase();
        
        // Check rooms table schema
        console.log('📋 Rooms table schema:');
        const db = databaseModule.getDb();
        const tableInfo = db.exec("PRAGMA table_info(rooms)");
        
        if (tableInfo[0]) {
            console.log('Columns:');
            tableInfo[0].values.forEach(row => {
                console.log(`  - ${row[1]} (${row[2]})`);
            });
        }
        console.log('');
        
        // Check all rooms
        console.log('📦 Current rooms in database:');
        const rooms = databaseModule.getRooms({ limit: 100 });
        console.log(`Total rooms: ${rooms.length}\n`);
        
        rooms.forEach(room => {
            console.log(`Room ID ${room.id}:`);
            console.log(`  Name: ${room.name}`);
            console.log(`  Type: ${room.type}`);
            console.log(`  Owner ID: ${room.owner_id}`);
            console.log(`  Creator ID: ${room.creator_id}`);
            console.log(`  Is Public: ${room.is_public}`);
            console.log(`  Current Content ID: ${room.current_content_id}`);
            console.log('');
        });
        
        // Check migrations
        console.log('🔄 Applied migrations:');
        const migrations = databaseModule.getAll('SELECT * FROM schema_migrations ORDER BY version');
        migrations.forEach(m => {
            console.log(`  v${m.version}: ${m.name} (${m.applied_at})`);
        });
        console.log('');
        
        // Check users
        console.log('👥 Users:');
        const users = databaseModule.getAll('SELECT * FROM users');
        users.forEach(u => {
            const personalRoom = databaseModule.getUserPersonalRoom(u.id);
            console.log(`  - ${u.username} (ID: ${u.id}) - Has personal room: ${personalRoom ? 'YES' : 'NO'}`);
        });
        
    } catch (error) {
        console.error('❌ Error:', error);
        console.error(error.stack);
    }
}

checkDbState();
