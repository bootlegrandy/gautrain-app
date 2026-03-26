// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MY VIBE CONTROLLER
// Psychographic profile + morphing chat interface + moodboard uploads
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let myVibeState = {
    chatOpen: false,
    messages: [],
    moodboardUploads: []
};

// Alfred YouTube Curator State
let alfredState = {
    messageBuffer: null,
    contextEngine: null,
    recommendationRenderer: null,
    embeddedPlayer: null
};

// Open Chat Interface
function openMyVibeChat() {
    console.log('💬 Opening My Vibe chat...');
    
    const profileCard = document.getElementById('profile-card');
    const profileView = document.getElementById('profile-view');
    const chatInterface = document.getElementById('chat-interface');
    const moodboard = document.getElementById('moodboard');
    
    if (!profileCard || !chatInterface) {
        console.error('❌ My Vibe elements not found');
        return;
    }
    
    // Start expansion animation
    profileCard.classList.add('morphing');
    moodboard.classList.add('chat-active');
    
    // Hide profile content
    setTimeout(() => {
        profileView.classList.add('hidden');
    }, 200);
    
    // Show chat interface
    setTimeout(() => {
        chatInterface.classList.add('active');
        myVibeState.chatOpen = true;
        
        // Scroll to bottom of messages
        scrollToBottom();
    }, 500);
}

// Close Chat Interface
function closeMyVibeChat() {
    console.log('💬 Closing My Vibe chat...');
    
    const profileCard = document.getElementById('profile-card');
    const profileView = document.getElementById('profile-view');
    const chatInterface = document.getElementById('chat-interface');
    const moodboard = document.getElementById('moodboard');
    
    if (!profileCard || !chatInterface) return;
    
    // Hide chat interface
    chatInterface.classList.remove('active');
    
    setTimeout(() => {
        // Shrink card back
        profileCard.classList.remove('morphing');
        moodboard.classList.remove('chat-active');
        
        // Show profile content
        setTimeout(() => {
            profileView.classList.remove('hidden');
            myVibeState.chatOpen = false;
        }, 300);
    }, 200);
}

// Send Message
function sendMyVibeMessage(event) {
    // Prevent form submission refresh
    if (event) {
        event.preventDefault();
    }
    
    const input = document.getElementById('my-vibe-input');
    const messagesContainer = document.getElementById('my-vibe-messages');
    
    if (!input || !messagesContainer) return;
    
    const messageText = input.value.trim();
    if (!messageText) return;
    
    console.log('📤 Sending message:', messageText);
    
    // Clear input immediately for better UX
    input.value = '';
    
    // Get user info
    const userId = localStorage.getItem('userId');
    const username = localStorage.getItem('username') || 'You';
    
    // Check if Socket.IO is connected
    if (!window.socket || !window.socket.connected) {
        console.error('❌ Socket.IO not connected');
        alert('Connection lost. Please refresh the page.');
        return;
    }
    
    // Emit message via Socket.IO (using My Vibe room)
    const roomId = 'my-vibe'; // My Vibe personal room
    
    window.socket.emit('chat:message', {
        roomId: roomId,
        content: messageText,
        type: 'text'
    });
    
    console.log('✅ Message sent via Socket.IO');
}

// Send Alfred Response (now handled by server)
function sendAlfredResponse(userMessage) {
    // Alfred responses are now handled by the server via ChatService
    // This function is kept for backwards compatibility but does nothing
    console.log('🤖 Alfred response will be handled by server');
}

// Render Message
function renderMessage(message) {
    const messagesContainer = document.getElementById('my-vibe-messages');
    if (!messagesContainer) return;
    
    const messageEl = document.createElement('div');
    // Add specific class for Alfred messages for NEON styling
    messageEl.className = `message ${message.type === 'own' ? 'own' : ''} ${message.type === 'alfred' ? 'alfred' : ''}`;
    
    messageEl.innerHTML = `
        <div class="message-avatar">${message.avatar}</div>
        <div class="message-content">
            <div class="message-sender">${message.sender}</div>
            <div class="message-text">${message.text}</div>
            <div class="message-time">${message.time}</div>
        </div>
    `;
    
    messagesContainer.appendChild(messageEl);
}

// Scroll to Bottom
function scrollToBottom() {
    const messagesContainer = document.getElementById('my-vibe-messages');
    if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Format Time
function formatTime(date) {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? '0' + minutes : minutes;
    return `${displayHours}:${displayMinutes} ${ampm}`;
}

// Initialize My Vibe
function initializeMyVibe() {
    console.log('✨ Initializing My Vibe...');
    
    // Load user's moodboard
    loadMoodboard();
    
    // Load message history
    loadMessageHistory();
    
    // Setup Socket.IO listeners
    setupMyVibeSocketListeners();
    
    // Initialize Alfred YouTube curator
    initializeAlfredCurator();
    
    // ESC key to close chat
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && myVibeState.chatOpen) {
            closeMyVibeChat();
        }
    });
    
    console.log('✅ My Vibe initialized');
}

// Initialize Alfred YouTube Curator
function initializeAlfredCurator() {
    console.log('🤖 Initializing Alfred YouTube curator...');
    
    try {
        // Initialize message buffer
        alfredState.messageBuffer = new MessageBuffer(20);
        
        // Initialize context engine
        const roomId = 'my-vibe'; // My Vibe personal room
        alfredState.contextEngine = new ContextEngine(roomId, alfredState.messageBuffer);
        
        // Initialize recommendation renderer
        const messagesContainer = document.getElementById('my-vibe-messages');
        if (messagesContainer) {
            alfredState.recommendationRenderer = new RecommendationRenderer(messagesContainer);
            
            // Set up play video callback
            alfredState.recommendationRenderer.onPlayVideo = (videoId) => {
                playAlfredVideo(videoId);
            };
        }
        
        // Start context engine
        alfredState.contextEngine.start();
        
        console.log('✅ Alfred YouTube curator initialized');
    } catch (error) {
        console.error('❌ Failed to initialize Alfred curator:', error);
    }
}

// Play Alfred recommended video
function playAlfredVideo(videoId) {
    console.log('🎬 Playing Alfred recommended video:', videoId);
    
    // Open watch interface if not already open
    if (!document.getElementById('watch-interface').classList.contains('active')) {
        openMyVibeWatch();
    }
    
    // Wait for watch interface to open, then load video
    setTimeout(() => {
        // Initialize embedded player if not already done
        if (!alfredState.embeddedPlayer) {
            alfredState.embeddedPlayer = new EmbeddedPlayer('my-vibe-video-player', window.socket);
            alfredState.embeddedPlayer.setRoomId('my-vibe');
        }
        
        // Load the video
        alfredState.embeddedPlayer.loadVideo(videoId);
    }, 600);
}

// Check for Alfred recommendations
async function checkAlfredRecommendations() {
    if (!alfredState.contextEngine) return;
    
    try {
        const result = await alfredState.contextEngine.checkForRecommendations();
        
        if (result && result.recommendations && result.recommendations.length > 0) {
            console.log('🎬 Alfred recommendations received:', result);
            
            // Render recommendations in chat
            if (alfredState.recommendationRenderer) {
                alfredState.recommendationRenderer.renderRecommendations(
                    result.recommendations,
                    result.contextMessage
                );
                
                scrollToBottom();
            }
        }
    } catch (error) {
        console.error('❌ Failed to check Alfred recommendations:', error);
    }
}

// Setup Socket.IO listeners for My Vibe chat
function setupMyVibeSocketListeners() {
    if (!window.socket) {
        console.warn('⚠️ Socket.IO not available');
        return;
    }
    
    const roomId = 'my-vibe';
    
    // Join My Vibe room
    window.socket.emit('join-room', roomId);
    console.log('🔗 Joined My Vibe room');
    
    // Listen for incoming messages
    window.socket.on('chat:message', (message) => {
        console.log('📥 Received chat message:', message);
        
        // Add to Alfred's message buffer
        if (alfredState.messageBuffer && message.content) {
            alfredState.messageBuffer.addMessage({
                userId: message.userId,
                username: message.username || 'User',
                content: message.content,
                timestamp: Date.now()
            });
        }
        
         // Don't render our own messages twice
         const userId = localStorage.getItem('userId');
         if (message.userId && message.userId == userId) {
             // This is our own message, render it
             renderMessage({
                 id: message.id,
                 type: 'own',
                 sender: 'You',
                 text: message.content,
                 time: formatTime(new Date(message.createdAt)),
                 avatar: '👤'
             });
             scrollToBottom();
         } else {
             // Someone else's message
             renderMessage({
                 id: message.id,
                 type: 'other',
                 sender: message.username,
                 text: message.content,
                 time: formatTime(new Date(message.createdAt)),
                 avatar: '👥'
             });
             scrollToBottom();
         }
        
        myVibeState.messages.push(message);
        
        // Check for Alfred recommendations
        checkAlfredRecommendations();
    });
    
    // Listen for Alfred responses
    window.socket.on('chat:alfred-response', (response) => {
        console.log('🤖 Received Alfred response:', response);
        
         renderMessage({
             id: response.id,
             type: 'alfred',
             sender: 'Alfred',
             text: response.content,
             time: formatTime(new Date(response.createdAt)),
             avatar: '🤖'
         });
         scrollToBottom();
        
        myVibeState.messages.push(response);
    });
    
    // Listen for typing indicators
    window.socket.on('chat:typing', (data) => {
        console.log('⌨️ User typing:', data);
        // TODO: Show typing indicator in UI
    });
    
    // Listen for errors
    window.socket.on('chat:error', (error) => {
        console.error('❌ Chat error:', error);
        alert('Chat error: ' + error.error);
    });
    
    console.log('✅ Socket.IO listeners setup for My Vibe');
}

// Load message history from server
async function loadMessageHistory() {
    const roomId = 'my-vibe';
    const userId = localStorage.getItem('userId');
    
    if (!userId) {
        console.log('⚠️ No user ID, skipping message history load');
        return;
    }
    
    try {
        const response = await fetch(`/api/communication/rooms/${roomId}/messages?limit=50`);
        const data = await response.json();
        
        if (data.success && data.messages) {
            console.log(`✅ Loaded ${data.messages.length} messages`);
            
             // Render each message
             data.messages.forEach(msg => {
                 const isOwn = msg.user_id && msg.user_id == userId;
                 const messageType = msg.type === 'alfred' ? 'alfred' : (isOwn ? 'own' : 'other');
                 
                 renderMessage({
                     id: msg.id,
                     type: messageType,
                     sender: msg.type === 'alfred' ? 'Alfred' : (isOwn ? 'You' : msg.username),
                     text: msg.content,
                     time: formatTime(new Date(msg.created_at)),
                     avatar: msg.type === 'alfred' ? '🤖' : (isOwn ? '👤' : '👥')
                 });
             });
             
             // Scroll to bottom after loading messages
             scrollToBottom();
            
            myVibeState.messages = data.messages;
        }
    } catch (error) {
        console.error('❌ Failed to load message history:', error);
    }
}

// Export functions
window.openMyVibeChat = openMyVibeChat;
window.closeMyVibeChat = closeMyVibeChat;
window.sendMyVibeMessage = sendMyVibeMessage;
window.initializeMyVibe = initializeMyVibe;
window.uploadToMoodboard = uploadToMoodboard;
window.deleteMoodboardItem = deleteMoodboardItem;
window.loadMoodboard = loadMoodboard;
window.testAlfredRecommendations = testAlfredRecommendations;

// Test Alfred Recommendations (for demo purposes)
async function testAlfredRecommendations() {
    console.log('🧪 Testing Alfred recommendations...');
    
    // Open chat if not already open
    if (!myVibeState.chatOpen) {
        openMyVibeChat();
        await new Promise(resolve => setTimeout(resolve, 600));
    }
    
    // Show loading message
    const messagesContainer = document.getElementById('my-vibe-messages');
    if (!messagesContainer) {
        alert('Please open My Vibe chat first');
        return;
    }
    
    const loadingMsg = document.createElement('div');
    loadingMsg.style.cssText = 'padding: 15px; text-align: center; color: #00ffcc; background: rgba(0,255,255,0.1); border-radius: 8px; margin: 10px 0;';
    loadingMsg.innerHTML = '🤖 Alfred is analyzing... (this is a test with mock data)';
    messagesContainer.appendChild(loadingMsg);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Create mock recommendations
    setTimeout(() => {
        loadingMsg.remove();
        
        const mockRecommendations = [
            {
                videoId: 'dQw4w9WgXcQ',
                title: 'The Art of Wes Anderson - A Visual Essay',
                channelName: 'Criterion Collection',
                thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
                duration: 'PT10M30S'
            },
            {
                videoId: 'jNQXAC9IVRw',
                title: 'A24 Films: The New Wave of Independent Cinema',
                channelName: 'MUBI',
                thumbnailUrl: 'https://i.ytimg.com/vi/jNQXAC9IVRw/mqdefault.jpg',
                duration: 'PT15M20S'
            }
        ];
        
        const contextMessage = "I noticed you're into cinematic aesthetics! Here are some curated videos that match that vibe. (This is a test - real Alfred needs API keys)";
        
        if (alfredState.recommendationRenderer) {
            alfredState.recommendationRenderer.renderRecommendations(
                mockRecommendations,
                contextMessage
            );
            scrollToBottom();
        }
    }, 2000);
}

console.log('✅ My Vibe controller loaded');


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MOODBOARD UPLOAD FUNCTIONALITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MOODBOARD UPLOAD FUNCTIONALITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Upload files to moodboard
async function uploadToMoodboard(event) {
    const files = event.target.files;
    if (!files || files.length === 0) {
        console.log('⚠️ No files selected');
        return;
    }
    
    console.log(`📤 Uploading ${files.length} file(s) to moodboard...`);
    
    // Get auth token
    const token = localStorage.getItem('authToken');
    if (!token) {
        console.error('❌ No auth token found');
        alert('Please log in to upload to your moodboard');
        event.target.value = ''; // Clear file input
        return;
    }
    
    console.log('✅ Auth token found:', token.substring(0, 20) + '...');
    
    // Hide empty state if visible
    hideMoodboardEmptyState();
    
    // Upload each file
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        console.log(`📁 Processing file ${i + 1}/${files.length}:`, file.name, file.type, file.size);
        
        // Validate file type
        if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
            console.error('❌ Invalid file type:', file.type);
            alert(`${file.name} is not an image or video`);
            continue;
        }
        
        // Validate file size
        const maxSize = file.type.startsWith('video/') ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
        if (file.size > maxSize) {
            console.error('❌ File too large:', file.size, 'Max:', maxSize);
            alert(`${file.name} is too large. Max size: ${file.type.startsWith('video/') ? '50MB' : '10MB'}`);
            continue;
        }
        
        // Create form data
        const formData = new FormData();
        formData.append('file', file);
        
        console.log('📤 Sending upload request...');
        
        // Show uploading indicator
        const uploadingDiv = document.createElement('div');
        uploadingDiv.className = 'moodboard-uploading';
        uploadingDiv.innerHTML = `
            <div style="text-align: center; padding: 20px; color: rgba(255,255,255,0.8); background: rgba(0,0,0,0.5); border-radius: 10px; margin: 10px;">
                <div style="font-size: 24px; margin-bottom: 10px;">⏳</div>
                <div>Uploading ${file.name}...</div>
            </div>
        `;
        const moodboard = document.getElementById('moodboard');
        if (moodboard) moodboard.appendChild(uploadingDiv);
        
        try {
            const response = await fetch('/api/user/moodboard/upload', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });
            
            // Remove uploading indicator
            if (uploadingDiv && uploadingDiv.parentNode) {
                uploadingDiv.remove();
            }
            
            console.log('📥 Response status:', response.status);
            
            const data = await response.json();
            console.log('📥 Response data:', data);
            
            if (response.status === 401) {
                // Token expired or invalid
                console.error('❌ Authentication failed - token may be expired');
                alert('Your session has expired. Please refresh the page and log in again.');
                
                // Clear expired token
                localStorage.removeItem('authToken');
                localStorage.removeItem('userId');
                localStorage.removeItem('username');
                
                // Show landing page
                if (typeof showLandingPage === 'function') {
                    showLandingPage();
                }
                
                event.target.value = '';
                return;
            }
            
            if (data.success) {
                console.log('✅ Upload successful:', data.upload);
                myVibeState.moodboardUploads.push(data.upload);
                
                // Add to moodboard display
                addToMoodboardDisplay(data.upload);
                
                // Show success message briefly
                const successDiv = document.createElement('div');
                successDiv.style.cssText = 'position: fixed; top: 20px; right: 20px; background: rgba(0,255,0,0.2); color: white; padding: 15px 20px; border-radius: 10px; z-index: 10000;';
                successDiv.textContent = `✅ ${file.name} uploaded!`;
                document.body.appendChild(successDiv);
                setTimeout(() => successDiv.remove(), 3000);
            } else {
                console.error('❌ Upload failed:', data.error);
                alert(`Upload failed: ${data.error}`);
            }
        } catch (error) {
            // Remove uploading indicator
            if (uploadingDiv && uploadingDiv.parentNode) {
                uploadingDiv.remove();
            }
            
            console.error('❌ Upload error:', error);
            alert('Upload failed. Please try again.');
        }
    }
    
    // Clear file input
    event.target.value = '';
    console.log('✅ Upload process complete');
}

// Add uploaded item to moodboard display
function addToMoodboardDisplay(upload) {
    console.log('🎨 Adding to moodboard display:', upload);
    
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) {
        console.error('❌ Moodboard element not found');
        return;
    }
    
    // Create container
    const container = document.createElement('div');
    container.className = 'moodboard-item-container';
    container.dataset.uploadId = upload.id;
    
    console.log('📦 Creating container for upload ID:', upload.id);
    
    // Create media element
    let mediaElement;
    if (upload.media_type === 'video') {
        console.log('🎥 Creating video element');
        mediaElement = document.createElement('video');
        mediaElement.className = 'moodboard-item';
        mediaElement.autoplay = true;
        mediaElement.muted = true;
        mediaElement.loop = true;
        mediaElement.playsInline = true;
        
        const source = document.createElement('source');
        source.src = upload.file_path;
        source.type = upload.mime_type;
        mediaElement.appendChild(source);
    } else {
        console.log('🖼️ Creating image element');
        mediaElement = document.createElement('img');
        mediaElement.className = 'moodboard-item';
        mediaElement.src = upload.file_path;
        mediaElement.alt = upload.original_name;
    }
    
    // Create delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'moodboard-delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.onclick = () => deleteMoodboardItem(upload.id);
    
    container.appendChild(mediaElement);
    container.appendChild(deleteBtn);
    
    // Add to moodboard (replace oldest default item or append)
    const defaultItems = moodboard.querySelectorAll('.moodboard-video');
    console.log('📊 Found', defaultItems.length, 'default items in moodboard');
    
    if (defaultItems.length > 0) {
        // Replace the last default item
        console.log('🔄 Replacing last default item');
        defaultItems[defaultItems.length - 1].replaceWith(container);
    } else {
        console.log('➕ Appending to moodboard');
        moodboard.appendChild(container);
    }
    
    console.log('✅ Added to moodboard display');
}

// Delete moodboard item
async function deleteMoodboardItem(uploadId) {
    if (!confirm('Delete this from your moodboard?')) return;
    
    console.log('🗑️ Deleting moodboard item:', uploadId);
    
    const token = localStorage.getItem('authToken');
    if (!token) {
        alert('Please log in to delete items');
        return;
    }
    
    try {
        const response = await fetch(`/api/user/moodboard/${uploadId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        const data = await response.json();
        
        if (data.success) {
            console.log('✅ Delete successful');
            
            // Remove from state
            myVibeState.moodboardUploads = myVibeState.moodboardUploads.filter(u => u.id !== uploadId);
            
            // Remove from display
            const container = document.querySelector(`[data-upload-id="${uploadId}"]`);
            if (container) {
                container.remove();
            }
        } else {
            console.error('❌ Delete failed:', data.error);
            alert(`Delete failed: ${data.error}`);
        }
    } catch (error) {
        console.error('❌ Delete error:', error);
        alert('Delete failed. Please try again.');
    }
}

// Load user's moodboard uploads
async function loadMoodboard() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        console.log('⚠️ No auth token, skipping moodboard load');
        showMoodboardEmptyState();
        return;
    }
    
    // Show loading state
    showMoodboardLoading();
    
    try {
        const response = await fetch('/api/user/moodboard', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        const data = await response.json();
        
        // Hide loading state
        hideMoodboardLoading();
        
        if (data.success) {
            console.log(`✅ Loaded ${data.uploads.length} moodboard items`);
            myVibeState.moodboardUploads = data.uploads;
            
            if (data.uploads.length === 0) {
                showMoodboardEmptyState();
            } else {
                hideMoodboardEmptyState();
                // Add each upload to display
                data.uploads.forEach(upload => {
                    addToMoodboardDisplay(upload);
                });
            }
        }
    } catch (error) {
        console.error('❌ Failed to load moodboard:', error);
        hideMoodboardLoading();
        showMoodboardError();
    }
}

// Show moodboard loading state
function showMoodboardLoading() {
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) return;
    
    // Remove existing loading indicator if any
    const existing = moodboard.querySelector('.moodboard-loading');
    if (existing) existing.remove();
    
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'moodboard-loading';
    loadingDiv.innerHTML = `
        <div style="text-align: center; padding: 40px; color: rgba(255,255,255,0.6);">
            <div style="font-size: 24px; margin-bottom: 10px;">⏳</div>
            <div>Loading your moodboard...</div>
        </div>
    `;
    moodboard.appendChild(loadingDiv);
}

// Hide moodboard loading state
function hideMoodboardLoading() {
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) return;
    
    const loading = moodboard.querySelector('.moodboard-loading');
    if (loading) loading.remove();
}

// Show moodboard empty state
function showMoodboardEmptyState() {
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) return;
    
    // Remove existing empty state if any
    const existing = moodboard.querySelector('.moodboard-empty');
    if (existing) existing.remove();
    
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'moodboard-empty';
    emptyDiv.innerHTML = `
        <div style="text-align: center; padding: 40px; color: rgba(255,255,255,0.6);">
            <div style="font-size: 48px; margin-bottom: 20px;">🎨</div>
            <div style="font-size: 18px; margin-bottom: 10px;">Your moodboard is empty</div>
            <div style="font-size: 14px; opacity: 0.8;">Upload images and videos to personalize your vibe</div>
        </div>
    `;
    moodboard.appendChild(emptyDiv);
}

// Hide moodboard empty state
function hideMoodboardEmptyState() {
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) return;
    
    const empty = moodboard.querySelector('.moodboard-empty');
    if (empty) empty.remove();
}

// Show moodboard error state
function showMoodboardError() {
    const moodboard = document.getElementById('moodboard');
    if (!moodboard) return;
    
    const errorDiv = document.createElement('div');
    errorDiv.className = 'moodboard-error';
    errorDiv.innerHTML = `
        <div style="text-align: center; padding: 40px; color: rgba(255,100,100,0.8);">
            <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
            <div style="font-size: 18px; margin-bottom: 10px;">Failed to load moodboard</div>
            <div style="font-size: 14px; opacity: 0.8;">Please try refreshing the page</div>
        </div>
    `;
    moodboard.appendChild(errorDiv);
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INVITE FRIENDS FUNCTIONALITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Open Invite Friends Modal
async function openInviteFriendsModal() {
    console.log('👥 Opening invite friends modal...');
    
    const modal = document.getElementById('invite-friends-modal');
    if (!modal) {
        console.error('❌ Invite modal not found');
        return;
    }
    
    modal.style.display = 'flex';
    
    // Load user's personal room info
    await loadPersonalRoomInfo();
}

// Close Invite Friends Modal
function closeInviteFriendsModal() {
    console.log('👥 Closing invite friends modal...');
    
    const modal = document.getElementById('invite-friends-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Load Personal Room Info
async function loadPersonalRoomInfo() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        console.error('❌ No auth token');
        return;
    }
    
    try {
        const response = await fetch('/api/my-vibe-room', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        const data = await response.json();
        
        if (data.success && data.room) {
            console.log('✅ Loaded personal room:', data.room);
            
            // Update room link
            const roomLink = `${window.location.origin}/room/${data.room.id}`;
            const roomLinkInput = document.getElementById('room-link-input');
            if (roomLinkInput) {
                roomLinkInput.value = roomLink;
            }
            
            // Update room code (use room ID as code for now)
            const roomCodeInput = document.getElementById('room-code-input');
            if (roomCodeInput) {
                roomCodeInput.value = data.room.id.substring(0, 8).toUpperCase();
            }
            
            // Update privacy buttons
            updatePrivacyButtons(data.room.is_public);
        } else {
            console.error('❌ Failed to load room:', data.error);
        }
    } catch (error) {
        console.error('❌ Error loading room:', error);
    }
}

// Update Privacy Buttons
function updatePrivacyButtons(isPublic) {
    const publicBtn = document.getElementById('privacy-public-btn');
    const privateBtn = document.getElementById('privacy-private-btn');
    
    if (publicBtn && privateBtn) {
        if (isPublic) {
            publicBtn.classList.add('active');
            privateBtn.classList.remove('active');
        } else {
            publicBtn.classList.remove('active');
            privateBtn.classList.add('active');
        }
    }
}

// Set Room Privacy
async function setRoomPrivacy(isPublic) {
    console.log('🔒 Setting room privacy:', isPublic ? 'public' : 'private');
    
    const token = localStorage.getItem('authToken');
    if (!token) {
        alert('Please log in to change room privacy');
        return;
    }
    
    try {
        const response = await fetch('/api/my-vibe-room/privacy', {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ isPublic })
        });
        
        const data = await response.json();
        
        if (data.success) {
            console.log('✅ Privacy updated');
            updatePrivacyButtons(isPublic);
            
            // Show success message
            const message = isPublic 
                ? '🌍 Your room is now public and visible in discovery!' 
                : '🔒 Your room is now private and invite-only.';
            
            showToast(message);
        } else {
            console.error('❌ Failed to update privacy:', data.error);
            alert('Failed to update privacy: ' + data.error);
        }
    } catch (error) {
        console.error('❌ Error updating privacy:', error);
        alert('Failed to update privacy. Please try again.');
    }
}

// Copy Room Link
function copyRoomLink() {
    const input = document.getElementById('room-link-input');
    if (!input) return;
    
    input.select();
    document.execCommand('copy');
    
    console.log('📋 Room link copied');
    showToast('📋 Room link copied to clipboard!');
}

// Copy Room Code
function copyRoomCode() {
    const input = document.getElementById('room-code-input');
    if (!input) return;
    
    input.select();
    document.execCommand('copy');
    
    console.log('📋 Room code copied');
    showToast('📋 Room code copied to clipboard!');
}

// Show Toast Notification
function showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: rgba(0, 255, 204, 0.2);
        border: 1px solid #00ffcc;
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        z-index: 10001;
        font-size: 0.9rem;
        box-shadow: 0 4px 20px rgba(0, 255, 204, 0.3);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.transition = 'opacity 0.3s ease';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Export functions
window.openInviteFriendsModal = openInviteFriendsModal;
window.closeInviteFriendsModal = closeInviteFriendsModal;
window.setRoomPrivacy = setRoomPrivacy;
window.copyRoomLink = copyRoomLink;
window.copyRoomCode = copyRoomCode;

// Close modal when clicking outside
document.addEventListener('click', (e) => {
    const modal = document.getElementById('invite-friends-modal');
    if (modal && e.target === modal) {
        closeInviteFriendsModal();
    }
});


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WATCH FUNCTIONALITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let myVibeWatchState = {
    isPlaying: false,
    currentTime: 0,
    duration: 0
};

// Open Watch Interface
function openMyVibeWatch() {
    console.log('🎬 Opening My Vibe watch...');
    
    const profileCard = document.getElementById('profile-card');
    const profileView = document.getElementById('profile-view');
    const watchInterface = document.getElementById('watch-interface');
    const moodboard = document.getElementById('moodboard');
    
    if (!profileCard || !watchInterface) {
        console.error('❌ My Vibe watch elements not found');
        return;
    }
    
    // Start expansion animation
    profileCard.classList.add('morphing');
    moodboard.classList.add('chat-active');
    
    // Hide profile content
    setTimeout(() => {
        profileView.classList.add('hidden');
    }, 200);
    
    // Show watch interface
    setTimeout(() => {
        watchInterface.classList.add('active');
        
        // Initialize video player
        initializeMyVibeVideoPlayer();
    }, 500);
}

// Close Watch Interface
function closeMyVibeWatch() {
    console.log('🎬 Closing My Vibe watch...');
    
    const profileCard = document.getElementById('profile-card');
    const profileView = document.getElementById('profile-view');
    const watchInterface = document.getElementById('watch-interface');
    const moodboard = document.getElementById('moodboard');
    const video = document.getElementById('my-vibe-video');
    
    if (!profileCard || !watchInterface) return;
    
    // Pause video
    if (video) {
        video.pause();
    }
    
    // Hide watch interface
    watchInterface.classList.remove('active');
    
    setTimeout(() => {
        // Shrink card back
        profileCard.classList.remove('morphing');
        moodboard.classList.remove('chat-active');
        
        // Show profile content
        setTimeout(() => {
            profileView.classList.remove('hidden');
        }, 300);
    }, 200);
}

// Initialize Video Player
function initializeMyVibeVideoPlayer() {
    const video = document.getElementById('my-vibe-video');
    const playBtn = document.getElementById('my-vibe-play-btn');
    const timeline = document.getElementById('my-vibe-timeline');
    const progress = document.getElementById('my-vibe-progress');
    const currentTimeDisplay = document.getElementById('my-vibe-current-time');
    const durationDisplay = document.getElementById('my-vibe-duration');
    const fullscreenBtn = document.getElementById('my-vibe-fullscreen-btn');
    const videoContainer = document.querySelector('.watch-video-container');
    
    if (!video || !playBtn) {
        console.error('❌ Video player elements not found');
        return;
    }
    
    console.log('🎬 Initializing video player...');
    
    // Video loaded metadata
    video.addEventListener('loadedmetadata', () => {
        myVibeWatchState.duration = video.duration;
        durationDisplay.textContent = formatVideoTime(video.duration);
        console.log('📹 Video metadata loaded');
    });
    
    // Video time update
    video.addEventListener('timeupdate', () => {
        myVibeWatchState.currentTime = video.currentTime;
        currentTimeDisplay.textContent = formatVideoTime(video.currentTime);
        
        // Update progress bar
        const progressPercent = (video.currentTime / video.duration) * 100;
        progress.style.width = progressPercent + '%';
    });
    
    // Video ended
    video.addEventListener('ended', () => {
        myVibeWatchState.isPlaying = false;
        playBtn.innerHTML = '▶';
    });
    
    // Play button click
    playBtn.addEventListener('click', () => {
        if (video.paused) {
            video.play();
            playBtn.innerHTML = '❚❚';
            myVibeWatchState.isPlaying = true;
        } else {
            video.pause();
            playBtn.innerHTML = '▶';
            myVibeWatchState.isPlaying = false;
        }
    });
    
    // Timeline click
    timeline.addEventListener('click', (e) => {
        const rect = timeline.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const percent = clickX / rect.width;
        video.currentTime = percent * video.duration;
    });
    
    // Fullscreen button click
    if (fullscreenBtn && videoContainer) {
        fullscreenBtn.addEventListener('click', () => {
            toggleFullscreen(videoContainer);
        });
    }
    
    // Listen for fullscreen changes
    document.addEventListener('fullscreenchange', () => {
        if (document.fullscreenElement) {
            fullscreenBtn.innerHTML = '⛶';
        } else {
            fullscreenBtn.innerHTML = '⛶';
            videoContainer.classList.remove('fullscreen');
        }
    });
    
    console.log('✅ Video player initialized');
}

// Toggle Fullscreen
function toggleFullscreen(element) {
    if (!document.fullscreenElement) {
        // Enter fullscreen
        if (element.requestFullscreen) {
            element.requestFullscreen();
        } else if (element.webkitRequestFullscreen) {
            element.webkitRequestFullscreen();
        } else if (element.msRequestFullscreen) {
            element.msRequestFullscreen();
        }
        element.classList.add('fullscreen');
        console.log('🖥️ Entered fullscreen');
    } else {
        // Exit fullscreen
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
        element.classList.remove('fullscreen');
        console.log('🖥️ Exited fullscreen');
    }
}

// Format Video Time
function formatVideoTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// Export functions
window.openMyVibeWatch = openMyVibeWatch;
window.closeMyVibeWatch = closeMyVibeWatch;


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WATCH MODE SELECTION & ALFRED INTEGRATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Watch Mode Selection
function selectWatchMode(mode) {
    console.log('🎬 Selecting watch mode:', mode);
    
    const modeSelection = document.getElementById('watch-mode-selection');
    const alfredContainer = document.getElementById('alfred-mode-container');
    const goodtvContainer = document.getElementById('goodtv-mode-container');
    
    // Hide all
    modeSelection.style.display = 'none';
    alfredContainer.style.display = 'none';
    goodtvContainer.style.display = 'none';
    
    if (mode === 'selection') {
        modeSelection.style.display = 'block';
    } else if (mode === 'alfred') {
        alfredContainer.style.display = 'block';
        
        // Check if user has API key saved
        const savedKey = localStorage.getItem('youtubeApiKey');
        if (savedKey) {
            document.getElementById('alfred-api-setup').style.display = 'none';
            document.getElementById('alfred-chat-interface').style.display = 'block';
        } else {
            document.getElementById('alfred-api-setup').style.display = 'block';
            document.getElementById('alfred-chat-interface').style.display = 'none';
        }
    } else if (mode === 'goodtv') {
        goodtvContainer.style.display = 'block';
        // Initialize video player for GOODTV content
        setTimeout(() => initializeMyVibeVideoPlayer(), 100);
    }
}

// Save YouTube API Key
function saveYouTubeApiKey() {
    const input = document.getElementById('youtube-api-key-input');
    const apiKey = input.value.trim();
    
    if (!apiKey) {
        alert('Please enter a valid API key');
        return;
    }
    
    // Save to localStorage
    localStorage.setItem('youtubeApiKey', apiKey);
    
    console.log('✅ YouTube API key saved');
    
    // Show chat interface
    document.getElementById('alfred-api-setup').style.display = 'none';
    document.getElementById('alfred-chat-interface').style.display = 'block';
    
    // Show success message
    showToast('✅ API key saved! You can now chat with Alfred.');
}

// Send Alfred YouTube Message
async function sendAlfredYouTubeMessage() {
    const input = document.getElementById('alfred-chat-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    input.value = '';
    
    const messagesContainer = document.getElementById('alfred-chat-messages');
    
    // Add user message
    const userMsg = document.createElement('div');
    userMsg.style.cssText = 'margin-bottom: 15px; text-align: right;';
    userMsg.innerHTML = `
        <div style="display: inline-block; padding: 10px 15px; background: rgba(0,255,204,0.2); border-radius: 10px; max-width: 70%;">
            <div style="color: #00ffcc; font-size: 0.8rem; margin-bottom: 5px;">You</div>
            <div style="color: white;">${message}</div>
        </div>
    `;
    messagesContainer.appendChild(userMsg);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Show loading
    const loadingMsg = document.createElement('div');
    loadingMsg.style.cssText = 'margin-bottom: 15px;';
    loadingMsg.innerHTML = `
        <div style="display: inline-block; padding: 10px 15px; background: rgba(102,126,234,0.2); border-radius: 10px;">
            <div style="color: #667eea; font-size: 0.8rem; margin-bottom: 5px;">🤖 Alfred</div>
            <div style="color: white;">Thinking...</div>
        </div>
    `;
    messagesContainer.appendChild(loadingMsg);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Call API
    try {
        const apiKey = localStorage.getItem('youtubeApiKey');
        const response = await fetch('/api/alfred/youtube-recommend', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                roomId: 'my-vibe',
                messages: [{
                    userId: localStorage.getItem('userId'),
                    username: localStorage.getItem('username') || 'User',
                    content: message,
                    timestamp: Date.now()
                }],
                userApiKey: apiKey
            })
        });
        
        const data = await response.json();
        loadingMsg.remove();
        
        if (data.recommendations && data.recommendations.length > 0) {
            // Show Alfred's response
            const alfredMsg = document.createElement('div');
            alfredMsg.style.cssText = 'margin-bottom: 15px;';
            alfredMsg.innerHTML = `
                <div style="display: inline-block; padding: 10px 15px; background: rgba(102,126,234,0.2); border-radius: 10px; max-width: 70%;">
                    <div style="color: #667eea; font-size: 0.8rem; margin-bottom: 5px;">🤖 Alfred</div>
                    <div style="color: white; margin-bottom: 15px;">${data.contextMessage}</div>
                    ${data.recommendations.map(rec => `
                        <div style="margin-top: 10px; padding: 10px; background: rgba(0,0,0,0.3); border-radius: 8px; cursor: pointer;" onclick="playAlfredVideo('${rec.videoId}')">
                            <img src="${rec.thumbnailUrl}" style="width: 100%; border-radius: 5px; margin-bottom: 8px;" />
                            <div style="font-size: 0.9rem; font-weight: bold; margin-bottom: 5px;">${rec.title}</div>
                            <div style="font-size: 0.8rem; color: #888;">${rec.channelName}</div>
                            <button style="margin-top: 8px; padding: 6px 12px; background: #00ffcc; color: #000; border: none; border-radius: 5px; cursor: pointer;">▶ Play</button>
                        </div>
                    `).join('')}
                </div>
            `;
            messagesContainer.appendChild(alfredMsg);
        } else {
            const alfredMsg = document.createElement('div');
            alfredMsg.style.cssText = 'margin-bottom: 15px;';
            alfredMsg.innerHTML = `
                <div style="display: inline-block; padding: 10px 15px; background: rgba(102,126,234,0.2); border-radius: 10px; max-width: 70%;">
                    <div style="color: #667eea; font-size: 0.8rem; margin-bottom: 5px;">🤖 Alfred</div>
                    <div style="color: white;">I couldn't find any videos matching that vibe. Try being more specific about artists, films, or themes you're interested in!</div>
                </div>
            `;
            messagesContainer.appendChild(alfredMsg);
        }
        
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    } catch (error) {
        console.error('Alfred error:', error);
        loadingMsg.remove();
        
        const errorMsg = document.createElement('div');
        errorMsg.style.cssText = 'margin-bottom: 15px;';
        errorMsg.innerHTML = `
            <div style="display: inline-block; padding: 10px 15px; background: rgba(255,0,0,0.2); border-radius: 10px; max-width: 70%;">
                <div style="color: #ff6b6b; font-size: 0.8rem; margin-bottom: 5px;">❌ Error</div>
                <div style="color: white;">Failed to get recommendations. Check your API key and try again.</div>
            </div>
        `;
        messagesContainer.appendChild(errorMsg);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Export functions
window.selectWatchMode = selectWatchMode;
window.saveYouTubeApiKey = saveYouTubeApiKey;
window.sendAlfredYouTubeMessage = sendAlfredYouTubeMessage;
