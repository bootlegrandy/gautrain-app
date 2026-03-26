/**
 * GOODTV Admin Server
 * 
 * Dedicated server for staff/admin operations:
 * - Content upload and management
 * - User management
 * - Analytics dashboard
 * - System administration
 * 
 * Runs on port 3002 (separate from main app on 3001)
 */

const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
require('dotenv').config();

// Import modules
const databaseModule = require('./src/database');
const { authenticateToken, requireAdmin, generateAccessToken } = require('./src/auth');
const { upload, ensureUploadDir } = require('./src/upload-middleware');

// Import upload monitoring
const { logUpload, logError, monitorRequests } = require('./upload-monitor');

// Create admin router
const adminRouter = express.Router();

// Admin Authentication
adminRouter.post('/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password required' });
        }
        
        const user = databaseModule.getAdminUserByUsername(username);
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Verify password
        const bcrypt = require('bcryptjs');
        const validPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = generateAccessToken(user.id);
        res.json({ 
            success: true, 
            token,
            user: { id: user.id, username: user.username, role: user.role }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

adminRouter.post('/auth/logout', (req, res) => {
    res.json({ success: true, message: 'Logged out successfully' });
});

adminRouter.get('/auth/verify', authenticateToken, requireAdmin, (req, res) => {
    res.json({ 
        success: true, 
        user: { 
            id: req.user.id, 
            username: req.user.username, 
            role: req.user.role 
        } 
    });
});

// Content upload endpoint (supports both direct file upload and Mux)
adminRouter.post('/content/upload', authenticateToken, requireAdmin, upload, async (req, res) => {
    try {
        logUpload('🚀 Upload request received', {
            method: req.method,
            url: req.url,
            contentType: req.get('Content-Type'),
            hasFiles: req.files && (req.files.files?.length > 0 || req.files.trailer?.length > 0 || req.files.thumbnail?.length > 0),
            fileCount: req.files ? ((req.files.files?.length || 0) + (req.files.trailer?.length || 0) + (req.files.thumbnail?.length || 0)) : 0
        });
        
        const { 
            title, 
            type, 
            description, 
            tags, 
            status, 
            useMux,
            // Screening-specific fields
            category,
            weekOffset,
            director,
            year,
            runtime,
            emoji
        } = req.body;
        
        logUpload('📋 Upload data parsed', {
            title,
            type,
            category,
            weekOffset,
            status,
            useMux,
            hasScreeningFields: !!(category || weekOffset || director || year || runtime || emoji)
        });
        
        // Validate required fields
        if (!title || !type) {
            return res.status(400).json({ 
                error: 'Validation failed',
                details: {
                    title: !title ? 'Title is required' : undefined,
                    type: !type ? 'Type is required' : undefined
                }
            });
        }
        
        // Parse tags if provided
        let tagsArray = [];
        if (tags) {
            try {
                tagsArray = tags.split(',').map(tag > tag.trim()).filter(tag > tag);
            } catch (e) {
                tagsArray = [];
            }
        }
        
// Content upload endpoint - direct file upload (supports files, trailer, thumbnail)
        const files = req.files?.files || [];
        const trailer = req.files?.trailer?.[0];
        const thumbnail = req.files?.thumbnail?.[0];
        const filePaths = files.map(file => `uploads/${file.filename}`);
        const trailerPath = trailer ? `uploads/${trailer.filename}` : null;
        const thumbnailPath = thumbnail ? `uploads/${thumbnail.filename}` : null;
        
        // Create content record
        const content = databaseModule.createContent({
            title,
            type,
            description: description || null,
            tags: tagsArray,
            status: status || 'draft',
            files: filePaths,
            trailerUrl: trailerPath,
            thumbnailUrl: thumbnailPath,
            authorId: req.user.id,
            uploadId: null,
            playbackId: null,
            muxAssetId: null,
            errorMessage: null,
            // Screening-specific fields
            category: category || null,
            weekOffset: weekOffset ? parseInt(weekOffset) : 0,
            director: director || null,
            year: year ? parseInt(year) : null,
            runtime: runtime || null,
            emoji: emoji || null
        });
        
        if (!content) {
            return res.status(500).json({ error: 'Failed to create content record' });
        }
        
        res.json({
            success: true,
            content: {
                ...content,
                tags: JSON.parse(content.tags || '[]'),
                files: JSON.parse(content.files || '[]')
            }
        });
    } catch (error) {
        logError(error, {
            endpoint: '/content/upload',
            method: req.method,
            body: req.body,
            files: req.files,
            user: req.user
        });
        res.status(500).json({ error: 'Upload failed', message: error.message });
    }
});

// Get all content (admin only)
adminRouter.get('/content', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { type, status, limit = 50, offset = 0 } = req.query;
        
        const content = databaseModule.getContents({
            type: type || undefined,
            status: status || undefined,
            limit: parseInt(limit),
            offset: parseInt(offset)
        });
        
        // Parse JSON fields
        const parsedContent = content.map(item => ({
            ...item,
            tags: JSON.parse(item.tags || '[]'),
            files: JSON.parse(item.files || '[]')
        }));
        
        res.json({
            success: true,
            content: parsedContent,
            pagination: {
                limit: parseInt(limit),
                offset: parseInt(offset),
                total: parsedContent.length
            }
        });
    } catch (error) {
        console.error('Content listing error:', error);
        res.status(500).json({ error: 'Failed to list content' });
    }
});

// Get single content item (admin only)
adminRouter.get('/content/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const content = databaseModule.getContent(req.params.id);
        
        if (!content) {
            return res.status(404).json({ error: 'Content not found' });
        }
        
        res.json({
            success: true,
            content: {
                ...content,
                tags: JSON.parse(content.tags || '[]'),
                files: JSON.parse(content.files || '[]')
            }
        });
    } catch (error) {
        console.error('Content fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch content' });
    }
});

// Update content (admin only)
adminRouter.put('/content/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { title, description, tags, status, type } = req.body;
        const content = databaseModule.getContent(req.params.id);
        
        if (!content) {
            return res.status(404).json({ error: 'Content not found' });
        }
        
        // Update status if provided
        if (status) {
            databaseModule.updateContentStatus(req.params.id, status);
        }
        
        const updatedContent = databaseModule.getContent(req.params.id);
        
        res.json({
            success: true,
            content: {
                ...updatedContent,
                tags: JSON.parse(updatedContent.tags || '[]'),
                files: JSON.parse(updatedContent.files || '[]')
            }
        });
    } catch (error) {
        console.error('Content update error:', error);
        res.status(500).json({ error: 'Failed to update content' });
    }
});

// Delete content (admin only)
adminRouter.delete('/content/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const content = await databaseModule.getContent(req.params.id);
        
        if (!content) {
            return res.status(404).json({ error: 'Content not found' });
        }
        
        // Delete associated files if they exist
        const files = JSON.parse(content.files || '[]');
        const fs = require('fs');
        const path = require('path');
        
        files.forEach(filePath => {
            const fullPath = path.join(__dirname, 'public', filePath);
            if (fs.existsSync(fullPath)) {
                try {
                    fs.unlinkSync(fullPath);
                    console.log(`Deleted file: ${fullPath}`);
                } catch (err) {
                    console.error(`Failed to delete file: ${fullPath}`, err);
                }
            }
        });
        
        // Mark as deleted
        await databaseModule.updateContentStatus(req.params.id, 'deleted');
        
        res.json({
            success: true,
            message: 'Content deleted successfully'
        });
    } catch (error) {
        console.error('Content deletion error:', error);
        res.status(500).json({ error: 'Failed to delete content' });
    }
});

// Get screening content by category
adminRouter.get('/screenings', async (req, res) => {
    try {
        const { category, status = 'published' } = req.query;
        
        let query = `
            SELECT * FROM content 
            WHERE type = 'screening' 
            AND status = ?
        `;
        let params = [status];
        
        if (category) {
            query += ` AND category = ?`;
            params.push(category);
        }
        
        query += ` ORDER BY week_offset ASC, created_at ASC`;
        
        const screenings = await databaseModule.getAll(query, params);
        
        // Parse JSON fields and format for frontend
        const formattedScreenings = screenings.map(item => ({
            id: item.id,
            title: item.title,
            category: item.category,
            categoryDisplay: item.category ? item.category.toUpperCase().replace('-', ' / ') : 'SCREENINGS',
            director: item.director,
            year: item.year,
            runtime: item.runtime,
            description: item.description,
            emoji: item.emoji || '🎬',
            weekOffset: item.week_offset || 0,
            playbackId: item.playback_id,
            muxAssetId: item.mux_asset_id,
            files: JSON.parse(item.files || '[]'),
            tags: JSON.parse(item.tags || '[]'),
            status: item.status,
            createdAt: item.created_at
        }));
        
        res.json({
            success: true,
            screenings: formattedScreenings
        });
    } catch (error) {
        console.error('Screenings fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch screenings' });
    }
});

// Queue Management
adminRouter.post('/queue/enqueue', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { contentId, scheduledAt, position } = req.body;
        
        if (!contentId) {
            return res.status(400).json({ error: 'contentId is required' });
        }
        
        // Check if content exists
        const content = databaseModule.getContent(contentId);
        if (!content) {
            return res.status(404).json({ error: 'Content not found' });
        }
        
        // Add to queue
        const queueItem = databaseModule.addToQueue({
            contentId,
            scheduledAt: scheduledAt || null,
            position: position || 0
        });
        
        res.json({
            success: true,
            queueItem
        });
    } catch (error) {
        console.error('Queue enqueue error:', error);
        res.status(500).json({ error: 'Failed to enqueue content' });
    }
});

adminRouter.get('/queue', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const queue = databaseModule.getQueue();
        
        // Enrich queue with content details
        const enrichedQueue = await Promise.all(queue.map(async item => {
            const content = databaseModule.getContent(item.content_id);
            return {
                ...item,
                content: content ? {
                    id: content.id,
                    title: content.title,
                    type: content.type,
                    thumbnailUrl: content.thumbnail_url
                } : null
            };
        }));
        
        res.json({
            success: true,
            queue: enrichedQueue
        });
    } catch (error) {
        console.error('Queue fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch queue' });
    }
});

adminRouter.put('/queue/reorder', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const { queueItems } = req.body;
        
        if (!queueItems || !Array.isArray(queueItems)) {
            return res.status(400).json({ error: 'queueItems array is required' });
        }
        
        // Reorder queue
        queueItems.forEach((item, index) => {
            databaseModule.updateQueuePosition(item.id, index);
        });
        
        res.json({
            success: true,
            message: 'Queue reordered successfully'
        });
    } catch (error) {
        console.error('Queue reorder error:', error);
        res.status(500).json({ error: 'Failed to reorder queue' });
    }
});

adminRouter.post('/queue/promote/:id', authenticateToken, requireAdmin, async (req, res) => {
    try {
        const queueItem = databaseModule.getQueueItem(req.params.id);
        
        if (!queueItem) {
            return res.status(404).json({ error: 'Queue item not found' });
        }
        
        // Promote to top
        databaseModule.promoteQueueItem(req.params.id);
        
        res.json({
            success: true,
            message: 'Queue item promoted to top'
        });
    } catch (error) {
        console.error('Queue promote error:', error);
        res.status(500).json({ error: 'Failed to promote queue item' });
    }
});

// Configuration
const ADMIN_PORT = process.env.ADMIN_PORT || 3002;
const app = express();
const server = http.createServer(app);

// Middleware
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
}));
app.use(express.json({ limit: '25mb' }));

// Add request monitoring
monitorRequests(app);

// Serve admin static files
app.use(express.static(path.join(__dirname, 'admin-public')));
// Serve dist folder for compiled assets
app.use('/dist', express.static(path.join(__dirname, 'dist')));
// Also serve main public folder for shared assets
app.use(express.static(path.join(__dirname, 'public')));

// Request logging middleware
app.use((req, res, next) => {
    console.log(`🔐 ADMIN: ${req.method} ${req.url}`);
    next();
});

// Ensure upload directory exists
ensureUploadDir();

// ============================================
// Health Check
// ============================================

app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        server: 'admin',
        port: ADMIN_PORT,
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ============================================
// Monitoring Endpoints
// ============================================

// Serve upload logs for monitoring
app.get('/upload-debug.log', (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');
        const logFile = path.join(__dirname, 'upload-debug.log');
        
        if (fs.existsSync(logFile)) {
            const logContent = fs.readFileSync(logFile, 'utf8');
            res.type('text/plain').send(logContent);
        } else {
            res.type('text/plain').send('# No logs yet\n');
        }
    } catch (error) {
        res.status(500).send('# Error reading logs\n');
    }
});

// Clear logs endpoint
app.post('/clear-logs', (req, res) => {
    try {
        const fs = require('fs');
        const path = require('path');
        const logFile = path.join(__dirname, 'upload-debug.log');
        
        if (fs.existsSync(logFile)) {
            fs.writeFileSync(logFile, '');
        }
        
        res.json({ success: true, message: 'Logs cleared' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear logs' });
    }
});

// Serve monitoring dashboard
app.get('/monitor', (req, res) => {
    res.sendFile(path.join(__dirname, 'monitor-uploads.html'));
});

// Mount admin router at /api/admin
app.use('/api/admin', adminRouter);

// ============================================
// Static File Serving
// ============================================

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin-public', 'index.html'));
});

// ============================================
// Error Handling Middleware
// ============================================

app.use((err, req, res, next) => {
    console.error('Admin server error:', err);
    res.status(500).json({ 
        error: 'Internal server error',
        message: process.env.DEBUG === 'true' ? err.message : undefined
    });
});

// ============================================
// Server Startup
// ============================================

async function startAdminServer() {
    try {
        // Initialize database (shared with main server)
        await databaseModule.initDatabase();
        console.log('✅ Database initialized (shared)');
        
        // Start HTTP server
        server.listen(ADMIN_PORT, () => {
            console.log(`🔐 GOODTV Admin Server running on http://localhost:${ADMIN_PORT}`);
            console.log(`📊 Admin Dashboard: http://localhost:${ADMIN_PORT}/`);
            console.log(`🏥 Health check: http://localhost:${ADMIN_PORT}/api/health`);
        });
    } catch (error) {
        console.error('Failed to start admin server:', error);
        process.exit(1);
    }
}

// Handle graceful shutdown
const shutdown = async () => {
    console.log('\n🛑 Shutting down admin server gracefully...');
    server.close(() => {
        console.log('✅ Admin server closed');
        process.exit(0);
    });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Export for testing
module.exports = { app, server, startAdminServer };

// Start server if run directly
if (require.main === module) {
    startAdminServer();
}
