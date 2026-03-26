/**
 * Upload Middleware Module
 * 
 * Configures Multer for handling file uploads with:
 * - Disk storage in public/uploads/
 * - Timestamp-prefixed filenames
 * - Automatic directory creation
 * - Multiple file support
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Upload directory path
const uploadDir = path.join(__dirname, '..', 'public', 'uploads');

/**
 * Ensure upload directory exists
 * Creates the directory if it doesn't exist
 */
function ensureUploadDir() {
    if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
        console.log('✅ Created uploads directory:', uploadDir);
    }
}

// Configure multer storage
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // Ensure directory exists before saving
        ensureUploadDir();
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Generate filename with timestamp prefix
        const timestamp = Date.now();
        const originalName = file.originalname;
        const filename = `${timestamp}-${originalName}`;
        cb(null, filename);
    }
});

// Configure multer with storage and limits
// Use .fields() to accept multiple file field names: files, trailer, thumbnail
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    }
}).fields([
    { name: 'files', maxCount: 10 },
    { name: 'trailer', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 }
]);

// Also export a separate instance for single file uploads (moodboard, etc.)
// Reuse the same storage configuration
const uploadSingle = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    }
});

// Export configured multer instance and utility function
module.exports = {
    upload,
    uploadSingle,
    ensureUploadDir
};
