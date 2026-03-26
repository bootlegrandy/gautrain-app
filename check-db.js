const databaseModule = require('./src/database');

async function checkDatabase() {
    try {
        await databaseModule.initDatabase();
        
        // Check admin users
        const adminUsers = databaseModule.getAll('SELECT * FROM admin_users');
        console.log('Admin users:', adminUsers);
        
        // Test creating a new admin user
        const bcrypt = require('bcryptjs');
        const passwordHash = await bcrypt.hash('testpass', 10);
        console.log('Password hash for "testpass":', passwordHash);
        
        // Test password comparison
        const isValid = await bcrypt.compare('testpass', passwordHash);
        console.log('Password comparison result:', isValid);
        
    } catch (error) {
        console.error('Database error:', error);
    }
}

checkDatabase();
