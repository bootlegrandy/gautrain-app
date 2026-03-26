const express = require('express');
const router = express.Router();
const ChatService = require('./services/ChatService');

// In-memory storage for chat system (fallback when DB unavailable)
let messages = [];
let connectedUsers = new Map();

// Database module reference (initialized later)
let db = null;

/**
 * Initialize the communication module with database
 * @param {Object} database - Database module instance
 */
function initialize(database) {
    db = database;
    console.log('✅ Communication module initialized with database');
}

/**
 * Add a message with database persistence
 * @param {Object} msg - Message data
 * @returns {Object} Saved message
 */
function addMessage(msg) {
    const message = {
        ...msg,
        timestamp: new Date().toISOString(),
        id: 'msg_' + Math.random().toString(36).substr(2, 9)
    };
    
    // Persist to database if available
    if (db && db.saveMessage) {
        try {
            const saved = db.saveMessage({
                roomId: msg.roomId,
                userId: msg.userId || null,
                username: msg.username || 'Anonymous',
                content: msg.message || msg.content,
                type: msg.type || 'text',
                metadata: msg.metadata || {}
            });
            message.id = saved.id || message.id;
            message.persisted = true;
        } catch (error) {
            console.warn('⚠️ Failed to persist message to DB:', error.message);
        }
    }
    
    // Keep in-memory fallback
    messages.push(message);
    
    // Keep only last 100 messages in memory
    if (messages.length > 100) {
        messages = messages.slice(-100);
    }
    
    return message;
}

/**
 * Get messages for a specific room from database
 * @param {string} roomId - Room ID
 * @param {number} limit - Maximum number of messages
 * @param {number} offset - Offset for pagination
 * @returns {Array} Messages
 */
function getRoomMessages(roomId, limit = 100, offset = 0) {
    if (db && db.getMessagesByRoom) {
        return db.getMessagesByRoom(roomId, limit, offset);
    }
    
    // Fallback to in-memory
    return messages
        .filter(m => m.roomId === roomId)
        .slice(offset, offset + limit);
}

// Get all messages (legacy endpoint)
router.get('/messages', (req, res) => {
    res.json(messages);
});

// Get messages for a specific room with pagination
router.get('/rooms/:roomId/messages', (req, res) => {
    const { roomId } = req.params;
    const limit = Math.min(parseInt(req.query.limit) || 100, 1000);
    const offset = parseInt(req.query.offset) || 0;
    
    try {
        const roomMessages = getRoomMessages(roomId, limit, offset);
        res.json({
            success: true,
            roomId,
            messages: roomMessages,
            pagination: {
                limit,
                offset,
                count: roomMessages.length
            }
        });
    } catch (error) {
        console.error('Error fetching room messages:', error);
        res.status(500).json({ 
            error: 'Failed to fetch messages',
            message: error.message 
        });
    }
});

// Clear messages (legacy endpoint)
router.delete('/messages', (req, res) => {
    messages = [];
    res.json({ success: true });
});

// Export function to be called from main server
function initializeChatHandlers(io) {
    // Vibe Room participants tracking
    const vibeRoomParticipants = new Map();

    // Handle new connections
    io.on('connection', (socket) => {
        console.log('🔗 User connected to chat:', socket.id);
        
        // Handle Vibe Room joining
        socket.on('join-vibe-room', (data) => {
            const { username, room } = data;
            
            // Store participant info
            const participant = {
                id: socket.id,
                username: username,
                joinedAt: new Date().toISOString()
            };
            
            vibeRoomParticipants.set(socket.id, participant);
            
            socket.join(room);
            socket.vibeRoom = room;
            socket.vibeUsername = username;
            
            console.log(`🎭 ${username} joined Vibe Room`);
            
            // Get all participants
            const participants = Array.from(vibeRoomParticipants.values());
            
            // Notify the new user of current participants
            socket.emit('participants-update', participants);
            
            // Broadcast to room that user joined
            socket.to(room).emit('user-joined', {
                username: username,
                participants: participants
            });
        });
        
        // Handle Vibe Room messages
        socket.on('vibe-message', (data) => {
    const { room, message, username, userId } = data;
    
    console.log(`💬 Vibe Room message from ${username}: ${message.substring(0, 50)}...`);
    
    // Persist to database
    const savedMessage = addMessage({
        roomId  : room,
        userId  : userId || null,
        username: username || 'Anonymous',
        content : message,
        type    : 'text',
    });
    
    // Broadcast to room
    io.to(room).emit('vibe-message', {
        id       : savedMessage.id,
        room,
        username,
        userId,
        message,
        timestamp: savedMessage.timestamp,
        persisted: savedMessage.persisted,
    });
});
        
        // Handle user registration for chat
        socket.on('register-user', (userData) => {
            const user = {
                userId: userData.userId,
                username: userData.username,
                socketId: socket.id,
                joinedAt: new Date().toISOString()
            };
            
            connectedUsers.set(userData.userId, user);
            socket.userId = userData.userId;
            socket.username = userData.username;
            
            console.log(`👤 Chat user registered: ${userData.username} (${userData.userId})`);
            
            // Send current users list to the new user
            socket.emit('users-list', Array.from(connectedUsers.values()));
            
            // Broadcast to all users that someone joined
            socket.broadcast.emit('user-joined', user);
        });
        
        // Handle room-specific message
        socket.on('room-message', (messageData) => {
            const { roomId, message, username, userId, type = 'text' } = messageData;
            
            // Persist to database
            const savedMessage = addMessage({
                roomId,
                userId,
                username: username || 'Anonymous',
                content: message,
                type,
                metadata: {}
            });
            
            console.log(`💬 Room message in ${roomId} from ${username}: ${message.substring(0, 50)}...`);
            
            // Broadcast to room only (not all users)
            io.to(roomId).emit('new-message', {
                id: savedMessage.id,
                roomId,
                userId,
                username: username || 'Anonymous',
                message,
                type,
                timestamp: savedMessage.timestamp,
                persisted: savedMessage.persisted
            });
        });
        
        // Handle general message (legacy)
        socket.on('send-message', (messageData) => {
            const message = addMessage(messageData);
            console.log(`💬 New chat message from ${messageData.username}: ${messageData.message}`);

            // Broadcast message to all connected users
            io.emit('new-message', message);
        });

        // Handle holographic chat messages
        socket.on('send-holographic-message', (messageData) => {
            console.log(`🎭 Holographic message from ${messageData.username}: ${messageData.message}`);

            // Broadcast holographic message to all connected users
            io.emit('holographic-message', messageData);
        });

        // Handle holographic user registration
        socket.on('register-holographic-user', (userData) => {
            console.log(`🎭 Holographic user registered: ${userData.username}`);

            // Store user info
            socket.holographicUsername = userData.username;
            socket.holographicUserId = userData.userId;

            // Broadcast user joined to all other users
            socket.broadcast.emit('user-joined-holographic', userData);
        });
        
        // Handle avatar updates for chat integration
        socket.on('avatar-update', (data) => {
            console.log(`🎭 Avatar update from ${data.userId}`);
            
            // Broadcast avatar update to other users
            socket.broadcast.emit('avatar-update', data);
        });
        
        // Handle room joining
        socket.on('join-room', (roomId) => {
            socket.join(roomId);
            console.log(`👤 User ${socket.username || socket.id} joined room: ${roomId}`);
            
            // Notify room members
            socket.to(roomId).emit('user-joined-room', {
                socketId: socket.id,
                userId: socket.userId,
                username: socket.username,
                roomId,
                timestamp: new Date().toISOString()
            });
        });
        
        // Handle room leaving
        socket.on('leave-room', (roomId) => {
            socket.leave(roomId);
            console.log(`👋 User ${socket.username || socket.id} left room: ${roomId}`);
            
            // Notify room members
            socket.to(roomId).emit('user-left-room', {
                socketId: socket.id,
                userId: socket.userId,
                username: socket.username,
                roomId,
                timestamp: new Date().toISOString()
            });
        });
        
        // ============================================
        // NEW REAL-TIME CHAT HANDLERS (Task 3.2)
        // ============================================
        
        // Handle chat message with ChatService
        socket.on('chat:message', async (data) => {
            try {
                const { roomId, content, type = 'text' } = data;
                const userId = socket.userId;
                
                if (!userId) {
                    socket.emit('chat:error', { error: 'User not authenticated' });
                    return;
                }
                
                console.log(`💬 Chat message from user ${userId} in room ${roomId}`);
                
                // Save message using ChatService
                const message = await ChatService.sendMessage(roomId, userId, content, type);
                
                // Broadcast to room
                io.to(roomId).emit('chat:message', {
                    id: message.id,
                    roomId: message.room_id,
                    userId: message.user_id,
                    username: message.username,
                    content: message.content,
                    type: message.type,
                    createdAt: message.created_at
                });
                
                // Check for Alfred mention
                if (ChatService.ALFRED_MENTION_PATTERN.test(content)) {
                    console.log('🤖 Alfred mentioned, processing...');
                    
                    // Get recent messages for context
                    const recentMessages = await ChatService.getMessages(roomId, 10);
                    
                    // Handle Alfred mention
                    const alfredResponse = await ChatService.handleAlfredMention(message, recentMessages);
                    
                    if (alfredResponse) {
                        // Broadcast Alfred response
                        io.to(roomId).emit('chat:alfred-response', {
                            id: alfredResponse.id,
                            roomId: alfredResponse.room_id,
                            content: alfredResponse.content,
                            type: 'alfred',
                            createdAt: alfredResponse.created_at,
                            replyTo: message.id
                        });
                    }
                }
            } catch (error) {
                console.error('❌ Chat message error:', error);
                socket.emit('chat:error', { error: error.message });
            }
        });
        
        // Handle typing indicator
        socket.on('chat:typing', (data) => {
            const { roomId, isTyping } = data;
            const userId = socket.userId;
            const username = socket.username;
            
            if (!userId) return;
            
            // Broadcast typing status to room (except sender)
            socket.to(roomId).emit('chat:typing', {
                userId,
                username,
                isTyping
            });
        });
        
        // ============================================
        // END NEW REAL-TIME CHAT HANDLERS
        // ============================================
        
        // Handle user disconnection
        socket.on('disconnect', () => {
            console.log('🔌 Chat user disconnected:', socket.id);
            
            // Handle Vibe Room disconnection
            if (socket.vibeRoom) {
                const username = socket.vibeUsername;
                vibeRoomParticipants.delete(socket.id);
                
                const participants = Array.from(vibeRoomParticipants.values());
                
                // Notify room members
                socket.to(socket.vibeRoom).emit('user-left', {
                    username: username,
                    participants: participants
                });
                
                // Update all participants
                io.to(socket.vibeRoom).emit('participants-update', participants);
                
                console.log(`👋 ${username} left Vibe Room`);
            }
            
            if (socket.userId) {
                const user = connectedUsers.get(socket.userId);
                if (user) {
                    connectedUsers.delete(socket.userId);
                    
                    // Broadcast to all users that someone left
                    socket.broadcast.emit('user-left', {
                        userId: socket.userId,
                        username: socket.username
                    });
                    
                    console.log(`👋 Chat user left: ${socket.username} (${socket.userId})`);
                }
            }
        });
    });
    
    console.log('✅ Chat WebSocket handlers initialized successfully');
}

module.exports = { 
    router, 
    addMessage, 
    getRoomMessages,
    initializeChatHandlers,
    initialize // Export initialization function
};
