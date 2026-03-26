// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VIBES PAGE CONTROLLER
// Discover other users' personal vibe rooms
// See what friends and other people are watching
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let vibesPageState = {
    currentTab: 'friends',
    userId: null
};

// Initialize Vibes Page
async function initVibesPage() {
    console.log('✨ Initializing Vibes Discovery Page...');
    
    try {
        // Get current user ID
        vibesPageState.userId = window.currentUserId || null;
        
        if (!vibesPageState.userId) {
            console.warn('⚠️ No user ID available');
        }
        
        // Setup UI components
        setupTabs();
        
        // Load initial data
        await loadAndRenderFriendsVibes();
        await loadAndRenderPublicVibes();
        
        console.log('✅ Vibes Discovery Page initialized');
    } catch (error) {
        console.error('❌ Failed to initialize Vibes Page:', error);
    }
}

// Setup Tab Switching
function setupTabs() {
    console.log('✅ Tab switching ready');
}

// Global function for tab switching (called from HTML onclick)
window.switchVibesTab = function(tabName) {
    vibesPageState.currentTab = tabName;
    
    const friendsSection = document.getElementById('friends-vibes-section');
    const publicSection = document.getElementById('public-vibes-section');
    const tabs = document.querySelectorAll('.vibes-tab');
    
    if (tabName === 'friends') {
        if (friendsSection) friendsSection.classList.add('active');
        if (publicSection) publicSection.classList.remove('active');
        
        // Update tab active states
        tabs.forEach(tab => {
            if (tab.textContent.trim() === 'FRIENDS') {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
        
        console.log('👥 Switched to FRIENDS tab');
    } else if (tabName === 'public') {
        if (publicSection) publicSection.classList.add('active');
        if (friendsSection) friendsSection.classList.remove('active');
        
        // Update tab active states
        tabs.forEach(tab => {
            if (tab.textContent.trim() === 'DISCOVER') {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
        
        console.log('🌍 Switched to DISCOVER tab');
    }
};

// Load and Render Friends' Vibes
async function loadAndRenderFriendsVibes() {
    console.log('📥 Loading friends vibes...');
    
    const grid = document.getElementById('friends-vibes-grid');
    if (!grid) {
        console.error('❌ Friends vibes grid not found');
        return;
    }
    
    // Clear existing content
    grid.innerHTML = '<div class="loading">Loading friends vibes...</div>';
    
    try {
        if (!vibesPageState.userId) {
            grid.innerHTML = '<div class="empty-state">Please log in to see friends vibes</div>';
            return;
        }
        
        // Get auth token
        const token = localStorage.getItem('token');
        if (!token) {
            grid.innerHTML = '<div class="empty-state">Please log in to see friends vibes</div>';
            return;
        }
        
        // Load friends' vibe rooms from backend
        const response = await fetch('/api/vibes/friends?limit=20', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await response.json();
        
        // Clear loading message
        grid.innerHTML = '';
        
        if (!data.success || !data.rooms || data.rooms.length === 0) {
            grid.innerHTML = '<div class="empty-state">No friends online yet. Add some friends!</div>';
            return;
        }
        
        // Render each vibe room card
        data.rooms.forEach(room => {
            renderVibeRoomCard(room, grid);
        });
        
        console.log(`✅ Loaded ${data.rooms.length} friends vibes`);
    } catch (error) {
        console.error('❌ Failed to load friends vibes:', error);
        grid.innerHTML = '<div class="error-state">Failed to load friends vibes. Please try again.</div>';
    }
}

// Load and Render Public Vibes
async function loadAndRenderPublicVibes() {
    console.log(`📥 Loading public vibes...`);
    
    const grid = document.getElementById('public-vibes-grid');
    if (!grid) {
        console.error('❌ Public vibes grid not found');
        return;
    }
    
    // Clear existing content
    grid.innerHTML = '<div class="loading">Loading public vibes...</div>';
    
    try {
        const userId = vibesPageState.userId || null;
        
        // Load public vibe rooms from backend
        const response = await fetch(`/api/vibes/discover?userId=${userId}&limit=20`);
        const data = await response.json();
        
        // Clear loading message
        grid.innerHTML = '';
        
        if (!data.success || !data.rooms || data.rooms.length === 0) {
            grid.innerHTML = '<div class="empty-state">No public vibes available</div>';
            return;
        }
        
        // Render each vibe room card
        data.rooms.forEach(room => {
            renderVibeRoomCard(room, grid);
        });
        
        console.log(`✅ Loaded ${data.rooms.length} public vibes`);
    } catch (error) {
        console.error('❌ Failed to load public vibes:', error);
        grid.innerHTML = '<div class="error-state">Failed to load vibes. Please try again.</div>';
    }
}

// Render Vibe Room Card (User's Personal Room)
function renderVibeRoomCard(room, container) {
    if (!room || !container) return;
    
    const card = document.createElement('div');
    card.className = 'content-card vibe-room-card';
    card.setAttribute('data-room-id', room.id);
    
    // User profile section
    const profile = document.createElement('div');
    profile.className = 'vibe-room-profile';
    
    const avatar = document.createElement('div');
    avatar.className = 'profile-avatar';
    avatar.textContent = room.owner ? room.owner.username.charAt(0).toUpperCase() : '?';
    
    const username = document.createElement('div');
    username.className = 'profile-username';
    username.textContent = room.owner ? room.owner.username : 'Unknown User';
    
    profile.appendChild(avatar);
    profile.appendChild(username);
    
    // Activity section
    const activity = document.createElement('div');
    activity.className = 'vibe-room-activity';
    
    const status = document.createElement('div');
    status.className = 'activity-status';
    if (room.is_active_now && room.participant_count > 0) {
        status.innerHTML = `<span class="status-indicator active"></span> Active now`;
    } else {
        status.innerHTML = `<span class="status-indicator"></span> Offline`;
    }
    
    const participants = document.createElement('div');
    participants.className = 'activity-participants';
    participants.textContent = `${room.participant_count} ${room.participant_count === 1 ? 'person' : 'people'} in room`;
    
    activity.appendChild(status);
    activity.appendChild(participants);
    
    // Action button
    const actions = document.createElement('div');
    actions.className = 'vibe-room-actions';
    
    const viewBtn = document.createElement('button');
    viewBtn.className = 'view-vibe-btn';
    viewBtn.textContent = 'View Vibe';
    viewBtn.onclick = () => handleViewVibeRoom(room);
    
    actions.appendChild(viewBtn);
    
    card.appendChild(profile);
    card.appendChild(activity);
    card.appendChild(actions);
    container.appendChild(card);
}

// Handle View Vibe Room
function handleViewVibeRoom(room) {
    console.log('👀 Viewing vibe room:', room);
    
    // TODO: Implement view/join flow
    // For now, show alert
    alert(`Viewing ${room.owner.username}'s vibe room. Join functionality coming soon!`);
}

// Cleanup on page unload
function cleanupVibesPage() {
    console.log('🧹 Cleaning up Vibes Page...');
    // Real-time cleanup will be implemented with Socket.IO in Task 7
}

// Export functions
window.initVibesPage = initVibesPage;
window.cleanupVibesPage = cleanupVibesPage;
window.handleViewVibeRoom = handleViewVibeRoom;

console.log('✅ Vibes Discovery Page controller loaded');
