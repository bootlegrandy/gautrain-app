// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VIBE ROOM DATA SERVICE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Load user's matched vibe rooms (YOUR VIBES tab)
async function loadYourVibes() {
    const userId = window.getUserId ? window.getUserId() : null;
    
    if (!userId) {
        console.warn('⚠️ No userId, cannot load matched vibes');
        return [];
    }

    try {
        // Get user's matched rooms
        const { data: userRooms, error } = await window.supabase
            .from('user_vibe_rooms')
            .select(`
                vibe_room_id,
                vibe_rooms (*)
            `)
            .eq('user_id', userId)
            .eq('vibe_rooms.room_type', 'matched');

        if (error) throw error;

        if (!userRooms || userRooms.length === 0) {
            console.log('📭 No matched vibes found');
            return [];
        }

        // Extract vibe_rooms from the nested structure
        const rooms = userRooms
            .map(item => item.vibe_rooms)
            .filter(room => room !== null);

        console.log('✅ Loaded', rooms.length, 'matched vibes');
        return rooms;
        
    } catch (error) {
        console.error('❌ Failed to load your vibes:', error);
        return [];
    }
}

// Load discovery vibe rooms (DISCOVER tab)
async function loadDiscoveryRooms(filter = 'active', limit = 50) {
    try {
        let query = window.supabase
            .from('vibe_rooms')
            .select('*')
            .eq('is_public', true)
            .eq('room_type', 'discovery')
            .limit(limit);

        // Apply filter
        if (filter === 'active') {
            query = query.order('active_count', { ascending: false });
        } else if (filter === 'recent') {
            query = query.order('created_at', { ascending: false });
        }

        const { data: rooms, error } = await query;

        if (error) throw error;

        if (!rooms || rooms.length === 0) {
            console.log('📭 No discovery rooms found');
            return [];
        }

        console.log('✅ Loaded', rooms.length, 'discovery rooms');
        return rooms;
        
    } catch (error) {
        console.error('❌ Failed to load discovery rooms:', error);
        return [];
    }
}

// Create vibe room card (KEEP EXISTING UI LOGIC)
function createVibeRoomCard(roomData) {
    const card = document.createElement('div');
    card.className = 'vibe-room-card content-card';
    card.dataset.roomId = roomData.id;

    const tagsDisplay = roomData.tags?.join(' • ') || 'No tags';
    const currentlyWatching = roomData.current_video_title 
        ? `${roomData.current_video_title} (${roomData.current_video_year || ''})`
        : 'Nothing playing';

    card.innerHTML = `
        <div class="room-header">
            <h3 class="room-name content-title">${roomData.name}</h3>
            <div class="room-tags content-meta">${tagsDisplay}</div>
        </div>
        <div class="room-status">
            <p class="currently-watching content-creator">Currently watching: <span class="content-title">${currentlyWatching}</span></p>
            <div class="room-stats content-meta">
                <span class="member-count">${roomData.member_count || 0} MEMBERS</span>
                <span class="active-count">• ${roomData.active_count || 0} ACTIVE</span>
            </div>
        </div>
        <div class="room-actions">
            <button class="view-btn" onclick="viewRoomPreview('${roomData.id}')">VIEW</button>
            <button class="join-btn" onclick="joinVibeRoomFromCard('${roomData.id}')">JOIN</button>
        </div>
    `;

    return card;
}

// Join vibe room from card (NEW - replaces backend API)
async function joinVibeRoomFromCard(roomId) {
    const userId = window.getUserId ? window.getUserId() : null;
    
    if (!userId) {
        alert('Please sign in to join vibe rooms');
        return;
    }

    try {
        // Check if already a member
        const { data: existingMembership } = await window.supabase
            .from('user_vibe_rooms')
            .select('*')
            .eq('user_id', userId)
            .eq('vibe_room_id', roomId)
            .single();

        if (!existingMembership) {
            // Join the room
            const { error: joinError } = await window.supabase
                .from('user_vibe_rooms')
                .insert({
                    user_id: userId,
                    vibe_room_id: roomId,
                    role: 'member',
                    is_active_now: true
                });

            if (joinError) throw joinError;
        } else {
            // Update to active
            const { error: updateError } = await window.supabase
                .from('user_vibe_rooms')
                .update({ is_active_now: true })
                .eq('user_id', userId)
                .eq('vibe_room_id', roomId);

            if (updateError) throw updateError;
        }

        console.log('✅ Joined vibe room:', roomId);
        
        // Navigate to active room (keep existing logic)
        if (window.enterActiveVibeRoom) {
            window.enterActiveVibeRoom(roomId);
        } else {
            // Fallback navigation
            window.location.hash = 'vibe-room';
            if (window.showPage) {
                window.showPage('vibe-room');
            }
        }
        
    } catch (error) {
        console.error('❌ Failed to join vibe room:', error);
        alert('Failed to join room. Please try again.');
    }
}

// Leave vibe room (NEW)
async function leaveVibeRoomSupabase(roomId) {
    const userId = window.getUserId ? window.getUserId() : null;
    
    if (!userId) return;

    try {
        const { error } = await window.supabase
            .from('user_vibe_rooms')
            .update({ is_active_now: false })
            .eq('user_id', userId)
            .eq('vibe_room_id', roomId);

        if (error) throw error;

        console.log('✅ Left vibe room:', roomId);
        
    } catch (error) {
        console.error('❌ Failed to leave vibe room:', error);
    }
}

// Update currently watching in vibe room (NEW)
async function updateCurrentlyWatching(roomId, videoTitle, videoYear) {
    try {
        const { error } = await window.supabase
            .from('vibe_rooms')
            .update({
                current_video_title: videoTitle,
                current_video_year: videoYear,
                updated_at: new Date().toISOString()
            })
            .eq('id', roomId);

        if (error) throw error;

        console.log('✅ Updated currently watching:', videoTitle);
        
    } catch (error) {
        console.error('❌ Failed to update currently watching:', error);
    }
}

// View room preview (placeholder - you can implement modal later)
function viewRoomPreview(roomId) {
    console.log('View room preview:', roomId);
    // TODO: Show bottom sheet modal with room details
    // For now, just join directly
    joinVibeRoomFromCard(roomId);
}

// Filter discovery rooms (NEW)
function filterDiscovery(filter) {
    // Remove active class from all filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    // Add active class to clicked button
    if (event && event.target) {
        event.target.classList.add('active');
    }

    // Reload discovery rooms with filter
    loadDiscoveryRooms(filter);
}

// Switch between YOUR VIBES and DISCOVER tabs (NEW)
function switchVibesTab(tabName) {
    // Hide all tab contents
    document.querySelectorAll('.vibes-tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all tabs
    document.querySelectorAll('.vibes-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    // Show selected tab
    const section = document.getElementById(`${tabName}-section`);
    if (section) {
        section.classList.add('active');
    }

    // Activate corresponding tab button
    if (event && event.target) {
        event.target.classList.add('active');
    }

    // Load data for the selected tab
    if (tabName === 'your-vibes') {
        loadAndRenderYourVibes();
    } else if (tabName === 'discover') {
        loadAndRenderDiscoveryRooms();
    }
}

// Load and render YOUR VIBES
async function loadAndRenderYourVibes() {
    const grid = document.getElementById('your-vibes-grid');
    if (!grid) return;

    grid.innerHTML = '<div style="text-align: center; color: rgba(0, 255, 204, 0.6); padding: 40px;">Loading your vibes...</div>';

    const rooms = await loadYourVibes();

    grid.innerHTML = '';

    if (rooms.length === 0) {
        grid.innerHTML = `
            <div class="no-rooms-message">
                <p>No matched vibes yet. Complete your interview to get matched!</p>
            </div>
        `;
        return;
    }

    rooms.forEach(room => {
        const card = createVibeRoomCard(room);
        grid.appendChild(card);
    });
}

// Load and render DISCOVER rooms
async function loadAndRenderDiscoveryRooms(filter = 'active') {
    const grid = document.getElementById('discover-grid');
    if (!grid) return;

    grid.innerHTML = '<div style="text-align: center; color: rgba(0, 255, 204, 0.6); padding: 40px;">Loading discovery rooms...</div>';

    const rooms = await loadDiscoveryRooms(filter);

    grid.innerHTML = '';

    if (rooms.length === 0) {
        grid.innerHTML = `
            <div class="no-rooms-message">
                <p>No discovery rooms available. Check back later!</p>
            </div>
        `;
        return;
    }

    rooms.forEach(room => {
        const card = createVibeRoomCard(room);
        grid.appendChild(card);
    });
}

// Get a single vibe room by ID
async function getVibeRoomById(roomId) {
    try {
        const { data: room, error } = await window.supabase
            .from('vibe_rooms')
            .select('*')
            .eq('id', roomId)
            .single();

        if (error) throw error;

        console.log('✅ Loaded room:', room);
        return room;
        
    } catch (error) {
        console.error('❌ Failed to load room:', error);
        return null;
    }
}

// Export functions for global access
window.loadYourVibes = loadYourVibes;
window.loadDiscoveryRooms = loadDiscoveryRooms;
window.createVibeRoomCard = createVibeRoomCard;
window.joinVibeRoomFromCard = joinVibeRoomFromCard;
window.joinVibeRoom = joinVibeRoomFromCard; // Alias for simpler API
window.leaveVibeRoomSupabase = leaveVibeRoomSupabase;
window.leaveVibeRoom = leaveVibeRoomSupabase; // Alias for simpler API
window.updateCurrentlyWatching = updateCurrentlyWatching;
window.viewRoomPreview = viewRoomPreview;
window.filterDiscovery = filterDiscovery;
window.switchVibesTab = switchVibesTab;
window.loadAndRenderYourVibes = loadAndRenderYourVibes;
window.loadAndRenderDiscoveryRooms = loadAndRenderDiscoveryRooms;
window.getVibeRoomById = getVibeRoomById;
