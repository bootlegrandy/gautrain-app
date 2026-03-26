const databaseModule = require('./src/database');

async function checkSchema() {
    console.log('🔍 Checking database schema...');
    
    await databaseModule.initDatabase();
    
    try {
        // Get table schema
        const schema = await databaseModule.getAll("PRAGMA table_info(content)");
        console.log(`\n📋 Content table columns (${schema.length}):`);
        schema.forEach(col => {
            console.log(`  ${col.cid}: ${col.name} (${col.type}) ${col.notnull ? 'NOT NULL' : ''} ${col.dflt_value ? `DEFAULT ${col.dflt_value}` : ''}`);
        });
        
        // Check if new columns exist
        const hasCategory = schema.some(col => col.name === 'category');
        const hasWeekOffset = schema.some(col => col.name === 'week_offset');
        const hasDirector = schema.some(col => col.name === 'director');
        
        console.log(`\n✅ New screening columns:`);
        console.log(`  - category: ${hasCategory ? 'EXISTS' : 'MISSING'}`);
        console.log(`  - week_offset: ${hasWeekOffset ? 'EXISTS' : 'MISSING'}`);
        console.log(`  - director: ${hasDirector ? 'EXISTS' : 'MISSING'}`);
        
        // Check migration table
        const migrations = await databaseModule.getAll("SELECT * FROM schema_migrations ORDER BY version");
        console.log(`\n📋 Applied migrations:`);
        migrations.forEach(mig => {
            console.log(`  - Version ${mig.version}: ${mig.name} (${mig.applied_at})`);
        });
        
    } catch (error) {
        console.error('❌ Schema check error:', error);
    }
    
    process.exit(0);
}

checkSchema().catch(console.error);
