# Implementation Plan: Admin Content Upload

## Overview

This implementation plan breaks down the admin content upload feature into discrete, incremental tasks. The approach follows a bottom-up strategy: first establishing the infrastructure (file upload middleware, database integration), then building the API endpoints, and finally integrating with the frontend. Each task builds on previous work and includes testing to validate functionality early.

## Tasks

- [x] 1. Set up file upload infrastructure
  - [x] 1.1 Install multer dependency
    - Run `npm install multer`
    - _Requirements: 3.1_
  
  - [x] 1.2 Create upload middleware module (src/upload-middleware.js)
    - Configure multer with disk storage in public/uploads/
    - Implement filename generation with timestamp prefix
    - Implement ensureUploadDir() function to create directory if missing
    - Export configured multer instance
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  
  - [ ]* 1.3 Write property test for filename generation
    - **Property 2: Filename Timestamp Preservation**
    - **Validates: Requirements 3.4, 10.2, 10.3**
  
  - [ ]* 1.4 Write edge case test for missing upload directory
    - **Edge Case 1: Missing Upload Directory**
    - **Validates: Requirements 3.3**

- [x] 2. Move admin panel to public directory
  - [x] 2.1 Locate admin.html file in temp location
    - Search for admin.html in workspace
    - _Requirements: 1.1_
  
  - [x] 2.2 Move admin.html to public/admin.html
    - Copy file to public directory
    - Verify file is accessible at /admin.html
    - _Requirements: 1.1, 1.2_
  
  - [ ]* 2.3 Write example test for admin panel accessibility
    - **Example 1: Admin Panel Accessibility**
    - **Validates: Requirements 1.1, 1.2**

- [x] 3. Implement content upload endpoint
  - [x] 3.1 Add POST /api/admin/content/upload route to server.js
    - Apply authenticateToken and requireAdmin middleware
    - Apply multer middleware for file uploads
    - Implement request validation for required fields (title, type)
    - Handle useMux=true case: create Mux upload URL
    - Handle useMux=false case: save files and create content record
    - Return appropriate responses
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10_
  
  - [ ]* 3.2 Write property test for multipart data acceptance
    - **Property 7: Multipart Data Acceptance**
    - **Validates: Requirements 2.2, 2.3**
  
  - [ ]* 3.3 Write property test for request validation
    - **Property 4: Request Validation**
    - **Validates: Requirements 2.10, 9.5**
  
  - [ ]* 3.4 Write property test for content record creation
    - **Property 6: Content Record Creation**
    - **Validates: Requirements 2.6, 2.7**
  
  - [ ]* 3.5 Write example test for Mux upload URL creation
    - **Example 2: Mux Upload URL Creation**
    - **Validates: Requirements 2.4**
  
  - [ ]* 3.6 Write example tests for authentication and authorization errors
    - **Example 3: Authentication Errors**
    - **Example 4: Authorization Errors**
    - **Validates: Requirements 2.8, 2.9, 7.3, 7.4, 7.5, 7.6**

- [ ] 4. Checkpoint - Verify upload endpoint works
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement content listing and management endpoints
  - [x] 5.1 Add GET /api/admin/content route to server.js
    - Apply authenticateToken and requireAdmin middleware
    - Implement filtering by type and status
    - Implement pagination with limit and offset
    - Return content ordered by created_at descending
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_
  
  - [x] 5.2 Add GET /api/admin/content/:id route to server.js
    - Apply authenticateToken and requireAdmin middleware
    - Retrieve content by ID
    - Return 404 if not found
    - _Requirements: 5.1, 5.2, 5.3_
  
  - [x] 5.3 Add PUT /api/admin/content/:id route to server.js
    - Apply authenticateToken and requireAdmin middleware
    - Update content fields
    - Update updated_at timestamp
    - Return updated content
    - _Requirements: 5.4, 5.5, 5.6_
  
  - [x] 5.4 Add DELETE /api/admin/content/:id route to server.js
    - Apply authenticateToken and requireAdmin middleware
    - Delete content record
    - Delete associated local files if they exist
    - Return success message
    - _Requirements: 5.7, 5.8, 5.9_
  
  - [ ]* 5.5 Write property tests for content listing
    - **Property 8: Content Listing with Filters**
    - **Property 9: Content Listing Pagination**
    - **Property 10: Content Ordering**
    - **Validates: Requirements 4.3, 4.4, 4.5, 4.6**
  
  - [ ]* 5.6 Write property tests for content management
    - **Property 11: Content Retrieval by ID**
    - **Property 12: Content Update**
    - **Property 13: Content Deletion**
    - **Property 14: File Cleanup on Deletion**
    - **Validates: Requirements 5.2, 5.5, 5.6, 5.8, 5.9**

- [x] 6. Enhance Mux webhook handler
  - [x] 6.1 Update POST /api/webhooks/mux route in server.js
    - Add handling for video.upload.asset_created event
    - Find Content_Record with matching upload_id
    - Update Content_Record with playback_id, mux_asset_id, status='published'
    - Add handling for video.asset.errored event
    - Update Content_Record with status='failed' and error_message
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  
  - [ ]* 6.2 Write property tests for webhook processing
    - **Property 15: Webhook Data Extraction**
    - **Property 16: Webhook Content Matching**
    - **Property 17: Webhook Content Update on Success**
    - **Property 18: Webhook Content Update on Error**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

- [ ] 7. Checkpoint - Verify all admin endpoints work
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Implement public content API
  - [x] 8.1 Add GET /api/content route to server.js
    - No authentication required (public endpoint)
    - Filter to only return status='published' content
    - Implement filtering by type
    - Implement pagination with limit and offset
    - Return content ordered by created_at descending
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_
  
  - [ ]* 8.2 Write property tests for public content API
    - **Property 22: Public Content Filtering**
    - **Property 23: Public Content Type Filtering**
    - **Property 24: Public Content Pagination**
    - **Validates: Requirements 11.3, 11.4, 11.5**
  
  - [ ]* 8.3 Write example test for public content endpoint
    - **Example 9: Public Content Endpoint**
    - **Validates: Requirements 11.1, 11.2**

- [x] 9. Create content loader JavaScript module
  - [x] 9.1 Create public/js/content-loader.js
    - Implement ContentLoader class
    - Implement loadContent() method to fetch from /api/content
    - Implement renderContentCard() method to create content cards
    - Handle Mux videos with playback_id
    - Handle local files with file paths
    - Handle empty state with friendly message
    - Implement populateHomePage() method
    - _Requirements: 11.6, 11.7, 11.8, 11.9_
  
  - [ ]* 9.2 Write unit tests for content loader
    - Test loadContent() fetches correctly
    - Test renderContentCard() creates proper HTML
    - Test empty state handling
    - **Validates: Requirements 11.6, 11.7, 11.8, 11.9**

- [x] 10. Integrate content loader with home page
  - [x] 10.1 Update public/index.html
    - Add script tag for content-loader.js
    - Update home page section to use content-grid container
    - Remove mock content placeholders
    - _Requirements: 11.10_
  
  - [ ]* 10.2 Write example test for empty content state
    - **Example 10: Empty Content State**
    - **Validates: Requirements 11.9**

- [x] 11. Add comprehensive error handling
  - [x] 11.1 Add error handling middleware to server.js
    - Catch multer errors
    - Sanitize error messages in production
    - Log all errors with context
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.6_
  
  - [ ]* 11.2 Write property tests for error handling
    - **Property 5: File Upload Error Handling**
    - **Property 20: Production Error Sanitization**
    - **Validates: Requirements 3.6, 9.1, 9.6**
  
  - [ ]* 11.3 Write example tests for error scenarios
    - **Example 7: Mux API Failure Handling**
    - **Example 8: Database Failure Handling**
    - **Validates: Requirements 9.2, 9.3**

- [ ] 12. Add property-based testing infrastructure
  - [ ] 12.1 Install fast-check dependency
    - Run `npm install --save-dev fast-check`
  
  - [ ] 12.2 Create tests/admin-content-upload.test.js
    - Set up test structure with describe blocks
    - Configure fast-check with 100 iterations minimum
    - Add test tags for traceability
    - _Testing Strategy_

- [ ] 13. Final checkpoint - End-to-end verification
  - Ensure all tests pass, ask the user if questions arise.
  - Verify admin can upload content
  - Verify home page displays uploaded content
  - Verify Mux integration works end-to-end

## Notes

- Tasks marked with `*` are optional testing tasks and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties with 100+ iterations
- Unit tests validate specific examples and edge cases
- The implementation follows a bottom-up approach: infrastructure → API → frontend
