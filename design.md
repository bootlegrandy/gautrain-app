# Design Document: Admin Content Upload

## Overview

This design implements a comprehensive admin content upload system for GOODTV that supports both direct file uploads and Mux video uploads. The system extends the existing Express.js backend with new endpoints, file upload middleware, and webhook integration to provide administrators with a complete content management solution.

The design leverages existing infrastructure including JWT authentication, SQLite database functions, and Mux integration while adding Multer middleware for file handling and new REST endpoints for content CRUD operations.

## Architecture

### System Components

```
┌─────────────────┐
│  Admin Panel    │
│  (admin.html)   │
└────────┬────────┘
         │ HTTP/Multipart
         ▼
┌─────────────────────────────────────────┐
│         Express.js Server               │
│  ┌───────────────────────────────────┐  │
│  │  Authentication Middleware        │  │
│  │  - authenticateToken              │  │
│  │  - requireAdmin                   │  │
│  └───────────────┬───────────────────┘  │
│                  ▼                       │
│  ┌───────────────────────────────────┐  │
│  │  Multer Middleware                │  │
│  │  - File upload handling           │  │
│  │  - Storage configuration          │  │
│  └───────────────┬───────────────────┘  │
│                  ▼                       │
│  ┌───────────────────────────────────┐  │
│  │  Content Upload Routes            │  │
│  │  - POST /api/admin/content/upload │  │
│  │  - GET  /api/admin/content        │  │
│  │  - GET  /api/admin/content/:id    │  │
│  │  - PUT  /api/admin/content/:id    │  │
│  │  - DELETE /api/admin/content/:id  │  │
│  └───────────────┬───────────────────┘  │
│                  ▼                       │
│  ┌───────────────────────────────────┐  │
│  │  Database Module (database.js)    │  │
│  │  - createContent()                │  │
│  │  - getContent()                   │  │
│  │  - getContents()                  │  │
│  │  - createUpload()                 │  │
│  │  - updateUpload()                 │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
         │                    ▲
         │ Mux API            │ Webhook
         ▼                    │
┌─────────────────────────────┴───────────┐
│           Mux Service                   │
│  - Direct upload URLs                   │
│  - Video processing                     │
│  - Webhook notifications                │
└─────────────────────────────────────────┘
```

### Data Flow

**Direct File Upload Flow:**
1. Admin submits form with files and metadata (useMux=false)
2. Multer middleware processes multipart data and saves files
3. Content endpoint creates Content_Record with file paths
4. Response returns created content with file URLs

**Mux Upload Flow:**
1. Admin requests Mux upload (useMux=true)
2. Server creates Mux upload URL via API
3. Server creates Content_Record with upload_id
4. Response returns Mux upload URL
5. Admin panel uploads directly to Mux
6. Mux processes video and sends webhook
7. Webhook handler updates Content_Record with playback_id

## Components and Interfaces

### 1. Multer Configuration Module

**File:** `src/upload-middleware.js`


**Purpose:** Configure Multer middleware for handling file uploads with proper storage settings.

**Interface:**
```javascript
// Export configured multer instance
module.exports = {
  upload: MulterInstance,
  ensureUploadDir: Function
}
```

**Configuration:**
- Storage: Disk storage in `public/uploads/`
- Filename: `{timestamp}-{originalname}`
- File size limit: 100MB per file
- Multiple files: Supported via `upload.array('files')`

**Functions:**

```javascript
ensureUploadDir()
  Purpose: Create uploads directory if it doesn't exist
  Returns: void
  Side effects: Creates public/uploads/ directory
```

### 2. Content Upload Route Handler

**File:** `server.js` (new routes section)

**Endpoints:**

```javascript
POST /api/admin/content/upload
  Authentication: Required (JWT + Admin role)
  Content-Type: multipart/form-data
  
  Request Body:
    - title: string (required)
    - type: string (required) - e.g., 'video', 'image', 'post'
    - description: string (optional)
    - tags: string (optional) - JSON array as string
    - status: string (optional) - 'draft' | 'published' | 'archived'
    - useMux: string (optional) - 'true' | 'false'
    - files: File[] (optional) - uploaded files
  
  Response (useMux=false):
    {
      success: boolean,
      content: {
        id: number,
        title: string,
        type: string,
        description: string,
        tags: string[],
        status: string,
        files: string[],
        author_id: number,
        created_at: string,
        updated_at: string
      }
    }
  
  Response (useMux=true):
    {
      success: boolean,
      uploadUrl: string,
      uploadId: string,
      contentId: number,
      expiresAt: string
    }
  
  Errors:
    - 400: Missing required fields or validation error
    - 401: Authentication required
    - 403: Admin access required
    - 500: Upload or database error
```

```javascript
GET /api/admin/content
  Authentication: Required (JWT + Admin role)
  
  Query Parameters:
    - type: string (optional) - filter by content type
    - status: string (optional) - filter by status
    - limit: number (optional, default: 50) - pagination limit
    - offset: number (optional, default: 0) - pagination offset
  
  Response:
    {
      success: boolean,
      content: Content[],
      pagination: {
        limit: number,
        offset: number,
        total: number
      }
    }
```

```javascript
GET /api/admin/content/:id
  Authentication: Required (JWT + Admin role)
  
  Response:
    {
      success: boolean,
      content: Content
    }
  
  Errors:
    - 404: Content not found
```

```javascript
PUT /api/admin/content/:id
  Authentication: Required (JWT + Admin role)
  Content-Type: application/json
  
  Request Body:
    - title: string (optional)
    - description: string (optional)
    - tags: string[] (optional)
    - status: string (optional)
    - type: string (optional)
  
  Response:
    {
      success: boolean,
      content: Content
    }
  
  Errors:
    - 404: Content not found
```

```javascript
DELETE /api/admin/content/:id
  Authentication: Required (JWT + Admin role)
  
  Response:
    {
      success: boolean,
      message: string
    }
  
  Errors:
    - 404: Content not found
```

### 3. Enhanced Webhook Handler

**File:** `server.js` (modify existing webhook)

**Purpose:** Extend existing Mux webhook to link completed uploads to content records.

**Webhook Events:**

```javascript
video.upload.asset_created
  Data: { id, playback_ids, asset_id }
  Actions:
    1. Find Content_Record with matching upload_id
    2. Update Content_Record with playback_id and mux_asset_id
    3. Set status to 'published'
    4. Update Upload_Record status to 'completed'

video.asset.errored
  Data: { id, errors }
  Actions:
    1. Find Content_Record with matching mux_asset_id
    2. Set status to 'failed'
    3. Store error_message
    4. Update Upload_Record status to 'failed'
```

### 4. Database Schema Extensions

**Existing Tables Used:**

```sql
-- content table (already exists)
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
  mux_asset_id TEXT,
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)

-- uploads table (already exists)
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

**No schema changes required** - existing tables support all needed fields.

## Data Models

### Content Model

```typescript
interface Content {
  id: number;
  title: string;
  type: string;                    // 'video' | 'image' | 'post' | 'audio'
  description: string | null;
  tags: string[];                  // Stored as JSON string in DB
  status: string;                  // 'draft' | 'published' | 'archived' | 'failed'
  files: string[];                 // Array of file paths, stored as JSON string
  author_id: number | null;
  upload_id: string | null;        // Mux upload ID
  playback_id: string | null;      // Mux playback ID
  mux_asset_id: string | null;     // Mux asset ID
  error_message: string | null;
  created_at: string;              // ISO 8601 timestamp
  updated_at: string;              // ISO 8601 timestamp
}
```

### Upload Model

```typescript
interface Upload {
  id: number;
  filename: string;
  original_name: string | null;
  mime_type: string | null;
  size: number | null;             // File size in bytes
  status: string;                  // 'pending' | 'completed' | 'failed'
  upload_url: string | null;       // Mux upload URL
  asset_id: string | null;         // Mux asset ID
  playback_id: string | null;      // Mux playback ID
  error_message: string | null;
  created_at: string;              // ISO 8601 timestamp
}
```

### Upload Request Model

```typescript
interface UploadRequest {
  title: string;                   // Required
  type: string;                    // Required
  description?: string;
  tags?: string;                   // JSON array as string
  status?: string;                 // Default: 'draft'
  useMux?: boolean;                // Default: false
  files?: File[];                  // Multipart files
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After analyzing all acceptance criteria, several properties were identified as redundant or overlapping:

- Requirements 2.5, 3.2, and 10.1 all specify file storage location - combined into Property 1
- Requirements 3.4 and 10.2 both specify timestamp prefixing - combined into Property 2
- Requirements 3.5 and 10.6 both specify multiple file support - combined into Property 3
- Requirements 2.8, 4.7, 5.10, 7.3, 7.4 all test authentication errors - combined into examples
- Requirements 2.9, 4.8, 5.11, 7.6 all test authorization errors - combined into examples
- Requirements 2.10 and 9.5 both test validation errors - combined into Property 4
- Requirements 3.6 and 9.1 both test file upload error handling - combined into Property 5

### Core Properties

**Property 1: File Storage Location Consistency**
*For any* file uploaded with useMux=false, the file SHALL be stored in the public/uploads/ directory and the file path SHALL be accessible via HTTP at /uploads/{filename}
**Validates: Requirements 2.5, 3.2, 10.1, 10.4**

**Property 2: Filename Timestamp Preservation**
*For any* uploaded file, the stored filename SHALL contain a timestamp prefix and SHALL preserve the original file extension
**Validates: Requirements 3.4, 10.2, 10.3**

**Property 3: Multiple File Upload Support**
*For any* content upload request with multiple files, all files SHALL be saved and all file paths SHALL be stored in the Content_Record files array
**Validates: Requirements 3.5, 10.6**

**Property 4: Request Validation**
*For any* upload request missing required fields (title or type), the system SHALL return a 400 error with validation details
**Validates: Requirements 2.10, 9.5**

**Property 5: File Upload Error Handling**
*For any* file upload that fails due to filesystem or processing errors, the system SHALL return a 500 error with a descriptive message
**Validates: Requirements 3.6, 9.1**

**Property 6: Content Record Creation**
*For any* successful file upload with useMux=false, a Content_Record SHALL be created with the uploaded file paths, and the response SHALL contain the complete Content_Record
**Validates: Requirements 2.6, 2.7**

**Property 7: Multipart Data Acceptance**
*For any* valid multipart/form-data request with accepted fields (title, type, description, tags, status, useMux, files), the system SHALL process the request successfully
**Validates: Requirements 2.2, 2.3**

**Property 8: Content Listing with Filters**
*For any* GET request to /api/admin/content with type or status filters, all returned Content_Records SHALL match the specified filter criteria
**Validates: Requirements 4.4, 4.5**

**Property 9: Content Listing Pagination**
*For any* GET request to /api/admin/content with limit and offset parameters, the response SHALL contain exactly limit records starting from offset position
**Validates: Requirements 4.3**

**Property 10: Content Ordering**
*For any* GET request to /api/admin/content, the returned Content_Records SHALL be ordered by created_at timestamp in descending order (newest first)
**Validates: Requirements 4.6**

**Property 11: Content Retrieval by ID**
*For any* valid content ID, GET /api/admin/content/:id SHALL return the Content_Record with that ID
**Validates: Requirements 5.2**

**Property 12: Content Update**
*For any* valid content ID and update request with fields (title, description, tags, status, type), the Content_Record SHALL be updated with the new values and the updated_at timestamp SHALL be newer than the previous value
**Validates: Requirements 5.5, 5.6**

**Property 13: Content Deletion**
*For any* valid content ID, after DELETE /api/admin/content/:id, querying for that ID SHALL return a 404 error
**Validates: Requirements 5.8**

**Property 14: File Cleanup on Deletion**
*For any* content with local files, after deletion, the associated files SHALL not exist in the filesystem
**Validates: Requirements 5.9**

**Property 15: Webhook Data Extraction**
*For any* valid Mux webhook payload with video.upload.asset_created event, the system SHALL extract upload_id and playback_id from the payload
**Validates: Requirements 6.1**

**Property 16: Webhook Content Matching**
*For any* Mux webhook with upload_id, the system SHALL find the Content_Record with matching upload_id
**Validates: Requirements 6.2**

**Property 17: Webhook Content Update on Success**
*For any* matching Content_Record when a video.upload.asset_created webhook is received, the Content_Record SHALL be updated with playback_id, mux_asset_id, and status set to 'published'
**Validates: Requirements 6.3, 6.4**

**Property 18: Webhook Content Update on Error**
*For any* matching Content_Record when a video.asset.errored webhook is received, the Content_Record SHALL be updated with status 'failed' and the error_message SHALL be stored
**Validates: Requirements 6.5, 6.6**

**Property 19: JSON Serialization for Tags and Files**
*For any* content creation with tags or files arrays, the database SHALL store them as JSON string representations, and retrieval SHALL parse them back into arrays
**Validates: Requirements 8.6, 8.7, 8.8**

**Property 20: Production Error Sanitization**
*For any* error response in production mode, the response SHALL not contain stack traces or internal implementation details
**Validates: Requirements 9.6**

**Property 21: Relative File Paths**
*For any* file stored in the database, the file path SHALL be relative to the public directory (e.g., "uploads/file.jpg")
**Validates: Requirements 10.5**

**Property 22: Public Content Filtering**
*For any* GET request to /api/content, all returned Content_Records SHALL have status='published' and SHALL NOT include draft or archived content
**Validates: Requirements 11.3**

**Property 23: Public Content Type Filtering**
*For any* GET request to /api/content with type parameter, all returned Content_Records SHALL match the specified type
**Validates: Requirements 11.4**

**Property 24: Public Content Pagination**
*For any* GET request to /api/content with limit and offset parameters, the response SHALL contain exactly limit records starting from offset position
**Validates: Requirements 11.5**

### Example-Based Tests

These are specific scenarios that should be tested with concrete examples:

**Example 1: Admin Panel Accessibility**
Verify that GET /admin.html returns 200 status with HTML content
**Validates: Requirements 1.1, 1.2**

**Example 2: Mux Upload URL Creation**
Verify that POST /api/admin/content/upload with useMux=true returns a Mux upload URL without processing files
**Validates: Requirements 2.4**

**Example 3: Authentication Errors**
Verify that requests without auth token, with invalid token, or with expired token return 401 errors
**Validates: Requirements 2.8, 4.7, 5.10, 7.3, 7.4, 7.5**

**Example 4: Authorization Errors**
Verify that requests from non-admin users return 403 errors
**Validates: Requirements 2.9, 4.8, 5.11, 7.6**

**Example 5: Endpoint Existence**
Verify that all specified endpoints exist and don't return 404 for valid requests
**Validates: Requirements 2.1, 4.1, 5.1, 5.4, 5.7**

**Example 6: Content Not Found**
Verify that GET /api/admin/content/:id with non-existent ID returns 404
**Validates: Requirements 5.3**

**Example 7: Mux API Failure Handling**
Verify that when Mux API fails, the system returns 500 error with descriptive message
**Validates: Requirements 9.2**

**Example 8: Database Failure Handling**
Verify that when database operations fail, the system returns 500 error with descriptive message
**Validates: Requirements 9.3**

**Example 9: Public Content Endpoint**
Verify that GET /api/content returns 200 status and only published content without requiring authentication
**Validates: Requirements 11.1, 11.2**

**Example 10: Empty Content State**
Verify that when no published content exists, the home page displays a friendly "no content" message
**Validates: Requirements 11.9**

### Edge Cases

**Edge Case 1: Missing Upload Directory**
When the public/uploads/ directory doesn't exist, the system should create it automatically before saving files
**Validates: Requirements 3.3**


## Error Handling

### Error Categories

**1. Authentication Errors (401)**
- Missing authorization header
- Invalid JWT token format
- Expired JWT token
- User not found in database

Response format:
```json
{
  "error": "Access token required" | "Invalid token" | "Token expired" | "User not found"
}
```

**2. Authorization Errors (403)**
- Valid user but not admin role

Response format:
```json
{
  "error": "Admin access required"
}
```

**3. Validation Errors (400)**
- Missing required fields (title, type)
- Invalid field values
- Invalid JSON in tags field
- Invalid useMux value

Response format:
```json
{
  "error": "Validation failed",
  "details": {
    "field": "error message"
  }
}
```

**4. Not Found Errors (404)**
- Content ID doesn't exist
- Endpoint doesn't exist

Response format:
```json
{
  "error": "Content not found" | "Endpoint not found"
}
```

**5. Server Errors (500)**
- File upload failure
- Database operation failure
- Mux API failure
- Filesystem errors

Response format:
```json
{
  "error": "Descriptive error message",
  "code": "ERROR_CODE"
}
```

### Error Handling Strategy

**Middleware Level:**
- Authentication errors caught by `authenticateToken` middleware
- Authorization errors caught by `requireAdmin` middleware
- Multer errors caught by error handling middleware

**Route Level:**
- Validation errors checked before processing
- Business logic errors wrapped in try-catch
- Database errors logged and returned as 500

**Production Mode:**
- Stack traces removed from responses
- Internal error details sanitized
- Generic error messages for security

**Logging:**
- All errors logged to console with full details
- Error context includes: timestamp, user ID, request path, error stack
- Webhook errors logged with event type and payload

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests for comprehensive coverage:

**Unit Tests** focus on:
- Specific examples (Mux upload flow, admin panel access)
- Edge cases (missing upload directory)
- Error conditions (auth failures, validation errors)
- Integration points (webhook processing, database operations)

**Property-Based Tests** focus on:
- Universal properties across all inputs (file storage, validation)
- Comprehensive input coverage through randomization
- Invariants that must hold (ordering, filtering, serialization)

### Property-Based Testing Configuration

**Library:** Use `fast-check` for JavaScript/Node.js property-based testing

**Configuration:**
- Minimum 100 iterations per property test
- Each test tagged with: `Feature: admin-content-upload, Property {number}: {property_text}`
- Seed randomization for reproducibility
- Shrinking enabled for minimal failing examples

**Test Organization:**
```javascript
// Example property test structure
describe('Property 1: File Storage Location Consistency', () => {
  it('should store files in public/uploads/ and make them accessible via HTTP', 
    // Feature: admin-content-upload, Property 1: File Storage Location Consistency
    async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            title: fc.string({ minLength: 1 }),
            type: fc.constantFrom('video', 'image', 'post'),
            files: fc.array(fc.file(), { minLength: 1 })
          }),
          async (uploadData) => {
            // Test implementation
          }
        ),
        { numRuns: 100 }
      );
    }
  );
});
```

### Test Coverage Requirements

**Endpoints:**
- POST /api/admin/content/upload (both useMux=true and useMux=false)
- GET /api/admin/content (with various filters and pagination)
- GET /api/admin/content/:id
- PUT /api/admin/content/:id
- DELETE /api/admin/content/:id
- POST /api/webhooks/mux (existing, enhanced)

**Middleware:**
- Multer file upload processing
- Authentication token validation
- Admin role verification

**Database Operations:**
- Content creation, retrieval, update, deletion
- Upload record creation and updates
- JSON serialization/deserialization

**Integration:**
- Mux API interaction
- Webhook processing
- File system operations

### Unit Test Examples

```javascript
describe('Admin Content Upload', () => {
  describe('POST /api/admin/content/upload', () => {
    it('should create Mux upload URL when useMux=true', async () => {
      // Example 2: Mux Upload URL Creation
    });
    
    it('should save files locally when useMux=false', async () => {
      // Property 1: File Storage Location Consistency
    });
    
    it('should return 401 without auth token', async () => {
      // Example 3: Authentication Errors
    });
    
    it('should return 403 for non-admin users', async () => {
      // Example 4: Authorization Errors
    });
    
    it('should return 400 for missing required fields', async () => {
      // Property 4: Request Validation
    });
  });
  
  describe('GET /api/admin/content', () => {
    it('should filter by type correctly', async () => {
      // Property 8: Content Listing with Filters
    });
    
    it('should paginate results correctly', async () => {
      // Property 9: Content Listing Pagination
    });
    
    it('should order by created_at descending', async () => {
      // Property 10: Content Ordering
    });
  });
  
  describe('Webhook Processing', () => {
    it('should update content on successful upload', async () => {
      // Property 17: Webhook Content Update on Success
    });
    
    it('should update content on failed upload', async () => {
      // Property 18: Webhook Content Update on Error
    });
  });
});
```

## Implementation Notes

### Dependencies

**New Dependencies Required:**
```json
{
  "multer": "^1.4.5-lts.1",
  "fast-check": "^3.15.0" // dev dependency for property testing
}
```

### File Structure

```
project/
├── server.js                    # Add new routes
├── src/
│   ├── upload-middleware.js     # New: Multer configuration
│   ├── database.js              # Existing: Use existing functions
│   └── auth.js                  # Existing: Use existing middleware
├── public/
│   ├── admin.html               # Move from temp location
│   └── uploads/                 # New: Created automatically
└── tests/
    └── admin-content-upload.test.js  # New: Test suite
```

### Security Considerations

1. **File Upload Security:**
   - Validate file types and sizes
   - Sanitize filenames to prevent path traversal
   - Limit upload size to prevent DoS
   - Store files outside web root if possible

2. **Authentication:**
   - All endpoints require valid JWT token
   - Token expiration enforced
   - Admin role required for all operations

3. **Input Validation:**
   - Sanitize all user inputs
   - Validate JSON fields before parsing
   - Prevent SQL injection (using parameterized queries)

4. **Error Messages:**
   - Don't expose internal paths or stack traces in production
   - Generic error messages for security-sensitive operations
   - Detailed logging for debugging

### Performance Considerations

1. **File Uploads:**
   - Stream large files to disk
   - Use Mux direct upload for videos to avoid server load
   - Implement upload progress tracking

2. **Database Queries:**
   - Index content table on status, type, created_at
   - Limit pagination to reasonable values
   - Cache frequently accessed content

3. **Webhook Processing:**
   - Process webhooks asynchronously
   - Implement retry logic for failed updates
   - Queue webhook events if needed

### Deployment Checklist

- [ ] Install multer dependency
- [ ] Move admin.html to public directory
- [ ] Create public/uploads directory with write permissions
- [ ] Configure Mux credentials in environment variables
- [ ] Set JWT_SECRET in production
- [ ] Configure CORS for admin panel
- [ ] Set up webhook endpoint in Mux dashboard
- [ ] Test file upload limits
- [ ] Verify authentication on all endpoints
- [ ] Run property-based tests with 100+ iterations
- [ ] Test webhook integration end-to-end


### 5. Public Content API

**File:** `server.js` (new public route)

**Purpose:** Provide public access to published content for display on the home page.

**Endpoint:**

```javascript
GET /api/content
  Authentication: Not required (public endpoint)
  
  Query Parameters:
    - type: string (optional) - filter by content type
    - limit: number (optional, default: 20) - pagination limit
    - offset: number (optional, default: 0) - pagination offset
  
  Response:
    {
      success: boolean,
      content: Content[],  // Only status='published'
      pagination: {
        limit: number,
        offset: number,
        total: number
      }
    }
  
  Notes:
    - Only returns content with status='published'
    - Excludes draft and archived content
    - No authentication required
    - Rate limiting recommended for production
```

### 6. Home Page Content Integration

**File:** `public/index.html` and new `public/js/content-loader.js`

**Purpose:** Replace mock content with real content from the API.

**Implementation:**

```javascript
// content-loader.js
class ContentLoader {
  constructor() {
    this.apiUrl = '/api/content';
    this.contentCache = [];
  }
  
  async loadContent(type = null, limit = 20) {
    const params = new URLSearchParams({ limit });
    if (type) params.append('type', type);
    
    const response = await fetch(`${this.apiUrl}?${params}`);
    const data = await response.json();
    
    if (data.success) {
      this.contentCache = data.content;
      return data.content;
    }
    return [];
  }
  
  renderContentCard(content) {
    const card = document.createElement('div');
    card.className = 'content-card';
    
    // Determine media source
    let mediaHtml = '';
    if (content.playback_id) {
      // Mux video
      mediaHtml = `
        <div class="content-media">
          <img src="https://image.mux.com/${content.playback_id}/thumbnail.jpg" 
               alt="${content.title}" />
        </div>
      `;
    } else if (content.files && content.files.length > 0) {
      // Local file
      const firstFile = JSON.parse(content.files)[0];
      mediaHtml = `
        <div class="content-media">
          <img src="/${firstFile}" alt="${content.title}" />
        </div>
      `;
    } else {
      // Placeholder
      mediaHtml = `
        <div class="content-placeholder">
          No media available
        </div>
      `;
    }
    
    card.innerHTML = `
      ${mediaHtml}
      <div class="content-title">${content.title}</div>
      <div class="content-creator">${content.description || ''}</div>
    `;
    
    return card;
  }
  
  async populateHomePage() {
    const content = await this.loadContent();
    const container = document.querySelector('.content-grid');
    
    if (!container) return;
    
    // Clear existing content
    container.innerHTML = '';
    
    if (content.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No content available yet. Check back soon!</p>
        </div>
      `;
      return;
    }
    
    // Render content cards
    content.forEach(item => {
      const card = this.renderContentCard(item);
      container.appendChild(card);
    });
  }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  const loader = new ContentLoader();
  loader.populateHomePage();
});
```

**HTML Changes:**

```html
<!-- In public/index.html, update the home page section -->
<div id="home-page" class="page-container active">
  <div class="content-section">
    <h2 class="section-title">Featured Content</h2>
    <div class="content-grid" id="featured-content">
      <!-- Content will be loaded dynamically -->
    </div>
  </div>
</div>

<!-- Add script -->
<script src="/js/content-loader.js"></script>
```

