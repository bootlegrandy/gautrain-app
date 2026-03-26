const multer = require('multer'); 
const path = require('path');  
const fs = require('fs');  
const uploadDir = path.join(__dirname, '..', 'public', 'uploads'); 
function ensureUploadDir() { if (!fs.existsSync(uploadDir)) { fs.mkdirSync(uploadDir, { recursive: true }); } } 
const storage = multer.diskStorage({ destination: function(req, file, cb) { ensureUploadDir(); cb(null, uploadDir); }, filename: function(req, file, cb) { cb(null, Date.now() + '-' + file.originalname); } }); 
const upload = multer({ storage: storage, limits: { fileSize: 100*1024*1024 } }).fields([{ name: 'files', maxCount: 10 }, { name: 'trailer', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]); 
const uploadSingle = multer({ storage: storage, limits: { fileSize: 100*1024*1024 } }); 
const uploadArray = multer({ storage: storage, limits: { fileSize: 100*1024*1024 } }).array('files', 10); 
module.exports = { upload, uploadSingle, uploadArray, ensureUploadDir }; 
