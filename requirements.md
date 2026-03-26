# Requirements Document

## Introduction

This document specifies the requirements for implementing admin content upload functionality in the GOODTV application. The feature enables administrators to upload and manage content through a dedicated admin panel, supporting both direct file uploads and Mux video uploads with progress tracking. The system integrates with existing authentication, database, and Mux infrastructure while adding new endpoints and middleware for file handling.

## Glossary

- **Admin_Panel**: The web interface (admin.html) used by administrators to upload and manage content
- **Content_Record**: A database entry in the content table containing metadata about uploaded content
- **Upload_Record**: A database entry in the uploads table tracking upload status and details
- **Mux_Upload**: A video upload processed through Mux's direct upload service
- **Direct_Upload**: A file upload saved directly to the server's local filesystem
- **Multer**: Node.js middleware for handling multipart/form-data file uploads
- **Admin_User**: An authenticated user with admin role privileges
- **Playback_ID**: Mux-generated identifier for streaming video content
- **Asset_ID**: Mux-generated identifier for a video asset
- **Upload_URL**: Mux-generated URL for direct client-side video uploads

## Requirements

### Requirement 1: Admin Panel File Location

**User Story:** As a system administrator, I want the admin panel to be accessible from the public directory, so that it can be served as a static file by the web server.

#### Acceptance Criteria

1. THE System SHALL serve admin.html from the public/admin.html path
2. WHEN a user navigates to /admin.html, THE System SHALL return the admin panel interface
3. THE Admin_Panel SHALL be accessible without requiring special routing configuration

### Requirement 2: Content Upload Endpoint

**User Story:** As an administrator, I want to upload content with metadata through an API endpoint, so that I can add new content to the platform.

#### Acceptance Criteria

1. THE System SHALL provide a POST /api/admin/content/upload endpoint
2. WHEN an Admin_User submits a request, THE System SHALL accept multipart/form-data with file attachments
3. THE System SHALL accept the following fields: title (required), type (required), description (optional), tags (optional), status (optional), useMux (boolean)
4. WHEN useMux is true, THE System SHALL create a Mux_Upload_URL and return it without processing files
5. WHEN useMux is false, THE System SHALL save uploaded files to public/uploads/ directory
6. WHEN files are saved locally, THE System SHALL create a Content_Record with file paths
7. THE System SHALL return the created Content_Record with upload details
8. WHEN authentication fails, THE System SHALL return a 401 error
9. WHEN the user is not an admin, THE System SHALL return a 403 error
10. WHEN required fields are missing, THE System SHALL return a 400 error with validation details

### Requirement 3: File Upload Middleware

**User Story:** As a developer, I want file upload middleware configured, so that the system can handle multipart form data efficiently.

#### Acceptance Criteria

1. THE System SHALL use Multer middleware for file upload handling
2. THE System SHALL store uploaded files in the public/uploads/ directory
3. WHEN the uploads directory does not exist, THE System SHALL create it automatically
4. THE System SHALL preserve original filenames with timestamp prefixes to prevent collisions
5. THE System SHALL accept multiple file uploads in a single request
6. WHEN file upload fails, THE System SHALL return appropriate error messages

### Requirement 4: Content Listing Endpoint

**User Story:** As an administrator, I want to retrieve a list of all content, so that I can review and manage uploaded content.

#### Acceptance Criteria

1. THE System SHALL provide a GET /api/admin/content endpoint
2. WHEN an Admin_User requests content, THE System SHALL return all Content_Records
3. THE System SHALL support pagination with limit and offset query parameters
4. THE System SHALL support filtering by type query parameter
5. THE System SHALL support filtering by status query parameter
6. THE System SHALL return Content_Records ordered by creation date (newest first)
7. WHEN authentication fails, THE System SHALL return a 401 error
8. WHEN the user is not an admin, THE System SHALL return a 403 error

### Requirement 5: Individual Content Management Endpoints

**User Story:** As an administrator, I want to retrieve, update, and delete individual content items, so that I can manage content lifecycle.

#### Acceptance Criteria

1. THE System SHALL provide a GET /api/admin/content/:id endpoint
2. WHEN an Admin_User requests content by ID, THE System SHALL return the Content_Record
3. WHEN the content ID does not exist, THE System SHALL return a 404 error
4. THE System SHALL provide a PUT /api/admin/content/:id endpoint
5. WHEN an Admin_User updates content, THE System SHALL accept title, description, tags, status, and type fields
6. WHEN content is updated, THE System SHALL update the updated_at timestamp
7. THE System SHALL provide a DELETE /api/admin/content/:id endpoint
8. WHEN an Admin_User deletes content, THE System SHALL remove the Content_Record from the database
9. WHEN deleting content with local files, THE System SHALL remove associated files from the filesystem
10. WHEN authentication fails on any endpoint, THE System SHALL return a 401 error
11. WHEN the user is not an admin on any endpoint, THE System SHALL return a 403 error

### Requirement 6: Mux Webhook Integration

**User Story:** As a system administrator, I want Mux upload completion to automatically update content records, so that video content becomes available without manual intervention.

#### Acceptance Criteria

1. WHEN a Mux webhook receives a video.upload.asset_created event, THE System SHALL extract the upload_id and playback_id
2. WHEN a Mux upload completes, THE System SHALL find the Content_Record with matching upload_id
3. WHEN a matching Content_Record exists, THE System SHALL update it with the playback_id and mux_asset_id
4. WHEN a matching Content_Record exists, THE System SHALL set the status to 'published'
5. WHEN a Mux webhook receives a video.asset.errored event, THE System SHALL update the Content_Record status to 'failed'
6. WHEN a Mux upload fails, THE System SHALL store the error_message in the Content_Record
7. WHEN no matching Content_Record exists, THE System SHALL log a warning and continue processing

### Requirement 7: Authentication and Authorization

**User Story:** As a security administrator, I want all admin endpoints protected by authentication and authorization, so that only authorized administrators can manage content.

#### Acceptance Criteria

1. THE System SHALL apply authenticateToken middleware to all /api/admin/content/* endpoints
2. THE System SHALL apply requireAdmin middleware to all /api/admin/content/* endpoints
3. WHEN a request lacks an authorization header, THE System SHALL return a 401 error
4. WHEN a request has an invalid token, THE System SHALL return a 401 error
5. WHEN a request has an expired token, THE System SHALL return a 401 error with message "Token expired"
6. WHEN an authenticated user is not an admin, THE System SHALL return a 403 error

### Requirement 8: Database Integration

**User Story:** As a developer, I want to use existing database functions for content management, so that the implementation is consistent with the existing codebase.

#### Acceptance Criteria

1. THE System SHALL use createContent() function from database.js to create Content_Records
2. THE System SHALL use getContent() function to retrieve individual Content_Records
3. THE System SHALL use getContents() function to retrieve multiple Content_Records
4. THE System SHALL use createUpload() function to create Upload_Records for Mux uploads
5. THE System SHALL use updateUpload() function to update Upload_Records when Mux webhooks fire
6. WHEN creating content, THE System SHALL store tags as JSON array string
7. WHEN creating content, THE System SHALL store files as JSON array string
8. WHEN retrieving content, THE System SHALL parse tags and files from JSON strings

### Requirement 9: Error Handling

**User Story:** As a developer, I want comprehensive error handling for upload operations, so that failures are logged and reported clearly.

#### Acceptance Criteria

1. WHEN a file upload fails, THE System SHALL return a 500 error with descriptive message
2. WHEN Mux URL creation fails, THE System SHALL return a 500 error with descriptive message
3. WHEN database operations fail, THE System SHALL return a 500 error with descriptive message
4. WHEN an error occurs, THE System SHALL log the error details to the console
5. WHEN validation fails, THE System SHALL return a 400 error with specific validation messages
6. THE System SHALL not expose internal error details in production responses

### Requirement 10: File Storage Management

**User Story:** As a system administrator, I want uploaded files organized in a dedicated directory, so that content is easy to locate and manage.

#### Acceptance Criteria

1. THE System SHALL store all uploaded files in public/uploads/ directory
2. WHEN a file is uploaded, THE System SHALL prefix the filename with a timestamp
3. THE System SHALL preserve the original file extension
4. THE System SHALL make uploaded files accessible via HTTP at /uploads/{filename}
5. WHEN storing file paths in the database, THE System SHALL use relative paths from the public directory
6. THE System SHALL support multiple file uploads for a single Content_Record


### Requirement 11: Home Page Content Integration

**User Story:** As a user, I want to see real uploaded content on the home page, so that I can discover actual content instead of mock placeholders.

#### Acceptance Criteria

1. THE System SHALL provide a public GET /api/content endpoint (no authentication required)
2. WHEN a user visits the home page, THE System SHALL fetch published content from /api/content
3. THE System SHALL return only content with status 'published'
4. THE System SHALL support filtering by type query parameter (e.g., ?type=video)
5. THE System SHALL support pagination with limit and offset query parameters
6. THE Home_Page SHALL display content cards with title, description, and thumbnail/poster
7. WHEN content has a playback_id (Mux video), THE Home_Page SHALL display a video player
8. WHEN content has local files, THE Home_Page SHALL display the first file as thumbnail
9. WHEN no published content exists, THE Home_Page SHALL display a friendly message
10. THE Home_Page SHALL replace all mock content placeholders with real content from the API
