# Mux Integration Map - Complete Overview

This document maps out exactly where and how Mux is integrated in your codebase.

---

## 1. Backend Integration (Node.js)

### 1.1 Server.js - Mux Endpoints

**Location**: `server.js` lines 490-600

#### Upload URL Endpoint
```javascript
POST /api/admin/uploads/mux-url
```
- **Auth**: Requires JWT token + admin role
- **Purpose**: Creates a Mux direct upload URL
- **Request Body**:
  ```json
  {
    "filename": "my-video.mp4"
  }
  ```
- **Response**:
  ```json
  {
    "success": true,
    "uploadUrl": "https://storage.googleapis.com/...",
    "uploadId": "abc123",
    "expiresAt": "2024-01-01T00:00:00.000Z"
  }
  ```
- **What it does**:
  1. Checks for `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET` env vars
  2. Creates Mux upload using `@mux/mux-node` SDK
  3. Stores upload record in SQLite database
  4. Returns upload URL for client to PUT video file

#### Upload Status Endpoint
```javascript
GET /api/admin/uploads/:uploadId/status
```
- **Auth**: Requires JWT token + admin role
- **Purpose**: Check status of a Mux upload
- **Response**:
  ```json
  {
    "success": true,
    "upload": {
      "id": 1,
      "filename": "my-video.mp4",
      "status": "completed",
      "playback_id": "xyz789",
      "created_at": "2024-01-01T00:00:00.000Z"
    }
  }
  ```

#### Webhook Endpoint
```javascript
POST /api/webhooks/mux
```
- **Auth**: None (public webhook)
- **Purpose**: Receives Mux webhook events
- **Handles**:
  - `video.upload.asset_created` - Upload completed successfully
  - `video.asset.errored` - Upload failed
- **What it does**:
  1. Receives webhook from Mux
  2. Updates upload status in database
  3. Stores playback ID for streaming

---

### 1.2 Database.js - Mux Data Storage

**Location**: `src/database.js`

#### Uploads Table Schema
```sql
CREATE TABLE uploads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    original_name TEXT,
    mime_type TEXT,
    size INTEGER,
    status TEXT DEFAULT 'pending' NOT NULL,
    upload_url TEXT,
    asset_id TEXT,
    playback_id TEXT,
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
```

#### Content Table Schema (with Mux fields)
```sql
CREATE TABLE content (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    type TEXT DEFAULT 'post' NOT NULL,
    description TEXT,
    tags TEXT DEFAULT '[]',
    status TEXT DEFAULT 'draft' NOT NULL,
    files TEXT DEFAULT '[]',
    author_id INTEGER REFERENCES admin_users(id),
    upload_id TEXT,
    playback_id TEXT,
    mux_asset_id TEXT,  -- Mux asset ID
    error_message TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
```

#### Database Functions
- `createUpload(uploadData)` - Create new upload record
- `updateUploadStatus(id, status, assetId, playbackId, errorMessage)` - Update upload
- `updateUpload(id, data)` - Wrapper for server.js
- `getUpload(id)` - Get upload by ID
- `createContent(contentData)` - Create content with Mux fields
- `updateContentStatus(id, status, errorMessage)` - Update content status

---

## 2. Environment Variables

**Required in `.env`**:
```env
MUX_TOKEN_ID=your_mux_token_id
MUX_TOKEN_SECRET=your_mux_token_secret
```

**Status Check**:
```javascript
// In server.js /api/status endpoint
features: {
    mux: !!(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET)
}
```

---

## 3. NPM Package

**Package**: `@mux/mux-node`

**Usage in server.js**:
```javascript
const Mux = require('@mux/mux-node');
const mux = new Mux({
    tokenId: process.env.MUX_TOKEN_ID,
    tokenSecret: process.env.MUX_TOKEN_SECRET
});

const upload = await mux.video.uploads.create({
    cors_origin: '*',
    new_asset_settings: {
        playback_policy: ['public'],
        passthrough: filename || 'video'
    }
});
```

---

## 4. Frontend Integration (Missing)

### 4.1 What's NOT Connected Yet

❌ **No frontend code calls Mux endpoints**
- `public/index.html` doesn't reference Mux
- `public/js/watch-room.js` doesn't upload to Mux
- `public/js/vibe-room.js` doesn't use Mux playback

### 4.2 What Needs to Be Added

#### Upload Flow (Frontend → Backend → Mux)
```javascript
// In watch-room.js or admin panel
async function uploadVideoToMux(file) {
    // 1. Get upload URL from backend
    const response = await fetch('http://localhost:3001/api/admin/uploads/mux-url', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
            filename: file.name
        })
    });
    
    const { uploadUrl, uploadId } = await response.json();
    
    // 2. Upload file directly to Mux
    await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
            'Content-Type': file.type
        }
    });
    
    // 3. Poll for completion
    return uploadId;
}
```

#### Playback Flow (Load Mux video)
```javascript
// In watch-room.js
async function loadMuxVideo(playbackId) {
    const videoUrl = `https://stream.mux.com/${playbackId}.m3u8`;
    
    // Use HLS.js for playback
    if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(videoUrl);
        hls.attachMedia(videoElement);
    } else if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
        videoElement.src = videoUrl;
    }
}
```

---

## 5. Integration with Supabase

### 5.1 Current State
- ✅ Mux integrated in Node.js backend
- ✅ Supabase integrated in frontend
- ❌ **NOT connected together**

### 5.2 How to Connect Them

#### Option A: Store Mux Data in Supabase
Update Supabase schema to include Mux fields:

```sql
-- Add to vibe_rooms table
ALTER TABLE vibe_rooms
ADD COLUMN mux_upload_id TEXT,
ADD COLUMN mux_playback_id TEXT,
ADD COLUMN mux_asset_id TEXT,
ADD COLUMN current_video_url TEXT;
```

Update Mux webhook to write to Supabase:
```javascript
// In server.js webhook
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

app.post('/api/webhooks/mux', async (req, res) => {
    const { type, data } = req.body;
    
    if (type === 'video.upload.asset_created') {
        const playbackId = data.playback_ids?.[0]?.id;
        
        // Update Supabase
        await supabase
            .from('vibe_rooms')
            .update({
                mux_playback_id: playbackId,
                current_video_url: `https://stream.mux.com/${playbackId}.m3u8`
            })
            .eq('id', roomId);
    }
    
    res.json({ received: true });
});
```

#### Option B: Keep Separate (Hybrid)
- Node.js backend handles Mux uploads
- Supabase handles rooms and real-time
- Frontend calls both APIs

---

## 6. Complete Flow Diagram

```
┌─────────────┐
│   Frontend  │
│ (index.html)│
└──────┬──────┘
       │
       │ 1. Request upload URL
       ↓
┌─────────────────────────────┐
│   Node.js Backend           │
│   (server.js)               │
│                             │
│   POST /api/admin/uploads/  │
│        mux-url              │
└──────┬──────────────────────┘
       │
       │ 2. Create upload
       ↓
┌─────────────┐
│     Mux     │
│   Service   │
└──────┬──────┘
       │
       │ 3. Return upload URL
       ↓
┌─────────────────────────────┐
│   Node.js Backend           │
│   Returns URL to frontend   │
└──────┬──────────────────────┘
       │
       │ 4. Upload URL
       ↓
┌─────────────┐
│   Frontend  │
│ PUT to Mux  │
└──────┬──────┘
       │
       │ 5. Upload video file
       ↓
┌─────────────┐
│     Mux     │
│  Processing │
└──────┬──────┘
       │
       │ 6. Webhook: asset_created
       ↓
┌─────────────────────────────┐
│   Node.js Backend           │
│   POST /api/webhooks/mux    │
│                             │
│   Updates database with     │
│   playback_id               │
└──────┬──────────────────────┘
       │
       │ 7. Store in SQLite
       ↓
┌─────────────┐
│  Database   │
│  (uploads)  │
└─────────────┘
```

---

## 7. Testing

### Test Mux Integration
```bash
# 1. Check if Mux is configured
curl http://localhost:3001/api/status

# 2. Login to get admin token
curl -X POST http://localhost:3001/api/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# 3. Get upload URL
curl -X POST http://localhost:3001/api/admin/uploads/mux-url \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"filename":"test-video.mp4"}'

# 4. Upload video to Mux URL (returned from step 3)
curl -X PUT "UPLOAD_URL_FROM_STEP_3" \
  --upload-file video.mp4

# 5. Check upload status
curl http://localhost:3001/api/admin/uploads/UPLOAD_ID/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 8. Next Steps to Complete Integration

### High Priority
1. ✅ Mux backend (done)
2. ⏳ Add Mux fields to Supabase schema
3. ⏳ Create upload UI in frontend
4. ⏳ Add HLS.js for video playback
5. ⏳ Connect Mux webhook to Supabase

### Medium Priority
6. ⏳ Video player controls in watch room
7. ⏳ Upload progress indicator
8. ⏳ Video thumbnail generation

### Low Priority
9. ⏳ Video analytics from Mux
10. ⏳ Multiple quality options
11. ⏳ Subtitle support

---

## 9. Key Files Reference

| File | Purpose | Mux Integration |
|------|---------|-----------------|
| `server.js` | Main backend | Mux upload endpoints + webhooks |
| `src/database.js` | Database layer | Uploads table + content table |
| `public/index.html` | Frontend | ❌ Not connected yet |
| `public/js/watch-room.js` | Watch room | ❌ Not connected yet |
| `public/js/vibe-room.js` | Vibe room | ❌ Not connected yet |
| `.env` | Config | `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET` |
| `package.json` | Dependencies | `@mux/mux-node` |

---

## Summary

**What's Working**:
- ✅ Mux SDK integrated in Node.js backend
- ✅ Upload URL generation endpoint
- ✅ Webhook handler for upload completion
- ✅ Database storage for upload metadata
- ✅ Admin authentication for uploads

**What's Missing**:
- ❌ Frontend upload UI
- ❌ Video playback with HLS.js
- ❌ Connection to Supabase
- ❌ Video player in watch room
- ❌ Upload progress tracking

**Architecture**:
- Backend: Node.js (server.js) handles Mux API
- Database: SQLite stores upload metadata
- Frontend: Needs to call backend endpoints
- Supabase: Can store playback IDs for rooms
