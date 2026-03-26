// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VIBE ROOM CONTROLLER
// Manages the vibe room chat, Spotify integration, and watch mode
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let currentVibeRoomId = null;
let spotifyConnected = false;
let watchModeActive = false;

// Toggle between chat and watch mode
window.toggleWatchMode = function() {
    watchModeActive = !watchModeActive;
    
    const chatSection = document.querySelector('.chat-section');
    const videoSection = document.getElementById('video-player-section');
    const toggleBtn = document.getElementById('watch-toggle-btn');
    
    if (watchModeActive) {
        // Switch to watch mode
        chatSection.classList.add('hidden');
        videoSection.classList.add('active');
        toggleBtn.classList.add('active');
        toggleBtn.innerHTML = '<span>💬</span><span>Chat</span>';
        
        console.log('🎬 Switched to watch mode');
    } else {
        // Switch back to chat mode
        chatSection.classList.remove('hidden');
        videoSection.classList.remove('active');
        toggleBtn.classList.remove('active');
        toggleBtn.innerHTML = '<span>🎬</span><span>Watch</span>';
        
        console.log('💬 Switched to chat mode');
    }
};

// Video player controls
window.togglePlayPause = function() {
    const video = document.getElementById('vibe-room-video');
    const placeholder = document.getElementById('video-placeholder');
    const controls = document.getElementById('video-controls');
    const playBtn = document.querySelector('.video-control-btn');
    
    if (video.paused) {
        video.play();
        video.style.display = 'block';
        placeholder.style.display = 'none';
        controls.style.display = 'flex';
        playBtn.textContent = '⏸';
    } else {
        video.pause();
        playBtn.textContent = '▶';
    }
};

window.seekVideo = function(event) {
    const video = document.getElementById('vibe-room-video');
    const progressBar = event.currentTarget;
    const rect = progressBar.getBoundingClientRect();
    const percent = (event.clientX - rect.left) / rect.width;
    video.currentTime = percent * video.duration;
};

// Update video progress
setInterval(() => {
    const video = document.getElementById('vibe-room-video');
    const progressFill = document.getElementById('video-progress');
    const timeDisplay = document.getElementById('video-time');
    
    if (video && !video.paused) {
        const percent = (video.currentTime / video.duration) * 100;
        progressFill.style.width = percent + '%';
        
        const current = formatTime(video.currentTime);
        const total = formatTime(video.duration);
        timeDisplay.textContent = `${current} / ${total}`;
    }
}, 100);

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Connect to Spotify
window.connectSpotify = function() {
    console.log('🎵 Connecting to Spotify...');
    
    const btn = document.getElementById('spotify-connect-btn');
    const player = document.getElementById('spotify-player');
    
    if (spotifyConnected) {
        // Disconnect
        spotifyConnected = false;
        btn.innerHTML = '<span>🎧</span><span>Connect Spotify</span>';
        player.innerHTML = `
            <div class="spotify-status">
                Connect your Spotify account to share music with the room
            </div>
            
            <div class="spotify-info">
                <div class="spotify-info-title">How it works</div>
                <div class="spotify-info-text">
                    • Connect your Spotify Premium account<br>
                    • Share what you're listening to<br>
                    • Control playback from here<br>
                    • Everyone in the room can see what's playing
                </div>
            </div>
        `;
        return;
    }
    
    // TODO: Implement actual Spotify OAuth flow
    // For now, show a mock connected state
    btn.disabled = true;
    btn.innerHTML = '<span>⏳</span><span>Connecting...</span>';
    
    setTimeout(() => {
        spotifyConnected = true;
        btn.disabled = false;
        btn.innerHTML = '<span>✓</span><span>Connected</span>';
        btn.style.background = '#1DB954';
        
        // Show connected state
        player.innerHTML = `
            <div class="spotify-now-playing">
                <div class="spotify-track-info">
                    <div class="spotify-track-title">No track playing</div>
                    <div class="spotify-track-artist">Start playing music on Spotify</div>
                </div>
                <div class="spotify-controls">
                    <button class="spotify-control-btn" onclick="spotifyPrevious()">⏮</button>
                    <button class="spotify-control-btn" onclick="spotifyPlayPause()">▶</button>
                    <button class="spotify-control-btn" onclick="spotifyNext()">⏭</button>
                </div>
            </div>
            
            <div class="spotify-info">
                <div class="spotify-info-title">Connected</div>
                <div class="spotify-info-text">
                    Your Spotify is now connected! Start playing music and it will appear here.
                </div>
            </div>
        `;
        
        console.log('✅ Spotify connected (mock)');
    }, 1500);
};

// Spotify playback controls
window.spotifyPlayPause = function() {
    console.log('⏯️ Spotify play/pause');
    // TODO: Implement Spotify Web API playback control
};

window.spotifyNext = function() {
    console.log('⏭️ Spotify next track');
    // TODO: Implement Spotify Web API next track
};

window.spotifyPrevious = function() {
    console.log('⏮️ Spotify previous track');
    // TODO: Implement Spotify Web API previous track
};

// Send a chat message in the vibe room
window.sendVibeRoomMessage = function() {
    const input = document.getElementById('vibe-room-input');
    const message = input?.value?.trim();
    
    if (!message) return;
    
    console.log('📤 Sending message:', message);
    
    // TODO: Send message via Supabase realtime
    // For now, just add it to the UI as "self" message
    addMessageToChat('You', message, true);
    
    // Clear input
    input.value = '';
};

// Add a message to the chat UI
function addMessageToChat(sender, text, isSelf = false) {
    const messagesContainer = document.getElementById('vibe-room-messages');
    if (!messagesContainer) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${isSelf ? 'self' : 'other'}`;
    
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    
    const avatar = isSelf ? '😎' : '👤';
    
    messageDiv.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">
            <div class="message-header">
                <span class="message-sender">${sender}</span>
                <span class="message-time">${timeStr}</span>
            </div>
            <div class="message-text">${text}</div>
        </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Leave the current vibe room
window.leaveCurrentVibeRoom = async function() {
    console.log('🚪 Leaving vibe room');
    
    if (!currentVibeRoomId) {
        console.warn('⚠️ No current room to leave');
        window.showPage('vibes');
        return;
    }
    
    try {
        // Leave room via Supabase
        if (window.leaveVibeRoom) {
            await window.leaveVibeRoom(currentVibeRoomId);
        }
        
        // Navigate back to vibes page
        window.showPage('vibes');
        currentVibeRoomId = null;
    } catch (error) {
        console.error('❌ Failed to leave room:', error);
        // Navigate back anyway
        window.showPage('vibes');
    }
};

// Set the current vibe room (called when joining)
window.setCurrentVibeRoom = function(roomId, roomData) {
    currentVibeRoomId = roomId;
    
    // Update room title and info
    const titleEl = document.getElementById('vibe-room-title');
    const membersEl = document.getElementById('vibe-room-members');
    
    if (titleEl && roomData?.name) {
        titleEl.textContent = roomData.name;
    }
    
    if (membersEl && roomData?.member_count) {
        membersEl.textContent = roomData.member_count;
    }
    
    console.log('✅ Set current vibe room:', roomId);
};
