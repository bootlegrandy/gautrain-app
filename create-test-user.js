const http = require('http');

// Create a new user with valid password length
const testData = JSON.stringify({
    username: 'testuser',
    password: 'validpass123'
});

const options = {
    hostname: 'localhost',
    port: 3001,
    path: '/api/admin/auth/login',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': testData.length
    }
};

const req = http.request(options, (res) => {
    console.log(`Status: ${res.statusCode}`);
    
    let data = '';
    res.on('data', (chunk) => {
        data += chunk;
    });
    
    res.on('end', () => {
        console.log('Response:', data);
        try {
            const parsed = JSON.parse(data);
            if (parsed.success) {
                console.log('✅ Test user created successfully!');
                console.log('User:', parsed.user);
                console.log('Token:', parsed.token.substring(0, 50) + '...');
                
                // Test room creation with this token
                testRoomCreation(parsed.token);
            } else {
                console.log('❌ Failed to create test user');
            }
        } catch (e) {
            console.log('❌ Failed to parse JSON');
        }
    });
});

req.on('error', (e) => {
    console.error(`Request error: ${e.message}`);
});

function testRoomCreation(token) {
    console.log('\n🏠 Testing room creation validation...');
    
    // Test 1: Invalid room (missing name)
    const invalidData = JSON.stringify({ type: 'personal' });
    
    const options1 = {
        hostname: 'localhost',
        port: 3001,
        path: '/api/rooms',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': invalidData.length,
            'Authorization': `Bearer ${token}`
        }
    };

    const req1 = http.request(options1, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
            console.log(`❌ Missing name test: Status ${res.statusCode}`);
            try {
                const parsed = JSON.parse(data);
                if (parsed.error === 'Validation failed') {
                    console.log('✅ Validation working correctly!');
                    parsed.details.forEach(detail => {
                        console.log(`   • ${detail.field}: ${detail.message}`);
                    });
                }
            } catch (e) {
                console.log('Response:', data);
            }
            
            // Test 2: Valid room
            testValidRoom(token);
        });
    });

    req1.write(invalidData);
    req1.end();
}

function testValidRoom(token) {
    const validData = JSON.stringify({
        name: 'Test Room',
        type: 'personal',
        maxParticipants: 10
    });
    
    const options2 = {
        hostname: 'localhost',
        port: 3001,
        path: '/api/rooms',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': validData.length,
            'Authorization': `Bearer ${token}`
        }
    };

    const req2 = http.request(options2, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
            console.log(`✅ Valid room test: Status ${res.statusCode}`);
            if (res.statusCode === 200) {
                console.log('✅ Room creation successful!');
            } else {
                console.log('Response:', data);
            }
        });
    });

    req2.write(validData);
    req2.end();
}

req.write(testData);
req.end();
