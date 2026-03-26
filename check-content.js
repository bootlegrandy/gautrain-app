const databaseModule = require('./src/database');

async function checkContent() {
    await databaseModule.initDatabase();
    
    console.log('\n=== ALL CONTENT ===');
    const allContent = databaseModule.getContents({ limit: 100 });
    console.log('Total content items:', allContent.length);
    allContent.forEach(item => {
        console.log(`\nID: ${item.id}`);
        console.log(`Title: ${item.title}`);
        console.log(`Status: ${item.status}`);
        console.log(`Type: ${item.type}`);
        console.log(`Files: ${item.files}`);
    });
    
    console.log('\n=== PUBLISHED CONTENT ===');
    const publishedContent = databaseModule.getContents({ status: 'published', limit: 100 });
    console.log('Published content items:', publishedContent.length);
    publishedContent.forEach(item => {
        console.log(`\nID: ${item.id}`);
        console.log(`Title: ${item.title}`);
        console.log(`Status: ${item.status}`);
    });
}

checkContent().catch(console.error);
