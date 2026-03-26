# Admin Content Upload - Quick Start Guide

## 🚀 Getting Started

### Architecture

GOODTV now runs on **two separate servers**:

1. **Main Server** (Port 3001) - Public-facing app
   - User interface
   - Public content API
   - Vibe rooms, watch rooms
   - Real-time features

2. **Admin Server** (Port 3002) - Staff/admin operations
   - Admin dashboard
   - Content upload and management
   - User management
   - Analytics

### 1. Start Both Servers

**Option A: Use the startup script (Windows)**
```bash
start-servers.bat
```

**Option B: Start manually**

Terminal 1 - Main Server:
```bash
node server.js
```

Terminal 2 - Admin Server:
```bash
node admin-server.js
```

### 2. Access Admin Panel

Open your browser and navigate to:
```
http://localhost:3002/
```

### 3. Login

Use the default admin credentials:
- **Username:** `admin`
- **Password:** `admin123`

## 📤 Upload Content

### Option 1: Direct File Upload

1. Click the **"📤 Upload Content"** button
2. Drag & drop files or click the upload area to browse
3. Fill in the form:
   - **Title** (required): Name of your content
   - **Type**: post, page, or video
   - **Description**: Optional description
   - **Tags**: Comma-separated tags (e.g., "cinema, film, review")
   - **Status**: draft, pending, or published
4. Click **"Upload Content"**

### Option 2: Mux Video Upload

1. Click the **"🎥 Upload Video (Mux)"** button
2. Fill in video details:
   - **Title** (required)
   - **Description** (optional)
   - **Tags** (optional)
3. Select a video file
4. Click **"🚀 Start Upload"**
5. Wait for upload to complete
6. Video will be processed by Mux automatically

**Note:** Mux upload requires environment variables:
```env
MUX_TOKEN_ID=your_token_id
MUX_TOKEN_SECRET=your_token_secret
```

## 📋 View Content

### In Admin Panel

1. Click **"Content Management"** in the navigation
2. View all uploaded content in the table
3. See content details: title, type, status, creation date

### Via API

**Get all content (admin only):**
```bash
# Note: Admin endpoints are now on port 3002
curl http://localhost:3002/api/content \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Get published content (public - main server):**
```bash
# Public content is still on main server (port 3001)
curl http://localhost:3001/api/content
```

## 🔍 Test the Upload

### Test Direct Upload

1. Create a test file (e.g., `test.txt` with some content)
2. Upload via admin panel
3. Check `public/uploads/` directory - you should see your file with timestamp prefix
4. File should be accessible at: `http://localhost:3001/uploads/{timestamp}-test.txt`

### Test Mux Upload (if configured)

1. Get a sample video file (MP4 format recommended)
2. Upload via Mux upload modal
3. Check admin panel - content should show as "draft"
4. After Mux processes the video, webhook will update status to "published"

## 🧪 API Testing with cURL

### Upload Content (Direct)

```bash
# Admin server on port 3002
curl -X POST http://localhost:3002/api/content/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "title=Test Content" \
  -F "type=post" \
  -F "description=This is a test" \
  -F "tags=test,demo" \
  -F "status=published" \
  -F "files=@/path/to/your/file.jpg"
```

### Get All Content

```bash
# Admin server
curl http://localhost:3002/api/content \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Get Published Content (Public)

```bash
# Main server - public endpoint
curl http://localhost:3001/api/content
```

## 📁 File Structure

```
project/
├── server.js               # Main server (port 3001)
├── admin-server.js         # Admin server (port 3002) ⭐ NEW
├── start-servers.bat       # Startup script ⭐ NEW
├── public/
│   ├── index.html          # Main app
│   ├── admin.html          # (deprecated - moved to admin-public)
│   └── uploads/            # Uploaded files stored here
│       └── {timestamp}-{filename}
├── admin-public/           # Admin server files ⭐ NEW
│   └── index.html          # Admin dashboard
├── src/
│   └── upload-middleware.js # Multer configuration
└── data/
    └── goodtv.db           # Shared database
```

## ✅ Verification Checklist

- [ ] Both servers start without errors
- [ ] Main server accessible at http://localhost:3001
- [ ] Admin server accessible at http://localhost:3002
- [ ] Admin login modal appears
- [ ] Can login with admin credentials
- [ ] Admin dashboard loads after login
- [ ] Upload modal opens
- [ ] Can select and preview files
- [ ] Upload completes successfully
- [ ] Content appears in Content Management table
- [ ] Files are saved in `public/uploads/`
- [ ] Files are accessible via HTTP (through main server)
- [ ] Public API on main server returns published content

## 🐛 Troubleshooting

### Upload fails with "Authentication required"
- Make sure you're logged in to the admin panel
- Check that JWT_SECRET is set in environment variables

### Files not appearing in uploads directory
- Check file permissions on `public/uploads/`
- Verify multer middleware is loaded correctly

### Mux upload fails
- Verify MUX_TOKEN_ID and MUX_TOKEN_SECRET are set
- Check Mux dashboard for API errors
- Ensure webhook URL is configured in Mux settings

### Content not showing in admin panel
- Check browser console for JavaScript errors
- Verify `/api/admin/content` endpoint returns data
- Check database for content records

## 🎉 Success!

If you can upload a file and see it in the Content Management table, the implementation is working correctly!

## Next Steps

1. Upload some test content
2. Verify files are accessible
3. Test Mux video upload (if configured)
4. Integrate content display on home page
5. Add more content types and features
