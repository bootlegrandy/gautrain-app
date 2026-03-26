# Mux Integration Completion Plan

## Current Status

Based on the admin-content-upload spec analysis:

### ✅ Completed (Backend)
- Multer file upload middleware
- Admin panel moved to public directory
- Content upload endpoint (POST /api/admin/content/upload)
- Content management endpoints (GET, PUT, DELETE)
- Mux webhook handler
- Public content API (GET /api/content)
- Error handling

### ❌ Missing (Frontend)
- Content loader JavaScript module
- Home page integration with real content
- HLS.js video player for Mux playback
- Admin upload UI improvements
- Testing and verification

---

## What We Need to Complete

### Phase 1: Frontend Content Display (2-3 hours)

**Task 1: Create Content Loader Module**
- File: `public/js/content-loader.js`
- Fetch content from `/api/content`
- Render content cards with Mux videos
- Handle empty states

**Task 2: Add HLS.js for Video Playback**
- Add HLS.js CDN to index.html
- Create video player component
- Handle Mux playback IDs

**Task 3: Integrate with Home Page**
- Update `public/index.html`
- Replace mock content with real content
- Add content grid styling

### Phase 2: Admin Upload UI (2-3 hours)

**Task 4: Enhance Admin Panel**
- File: `admin-public/index.html`
- Add Mux upload option toggle
- Add upload progress indicator
- Add file preview

**Task 5: Create Admin Upload Handler**
- File: `admin-public/js/admin-upload.js`
- Handle direct file uploads
- Handle Mux video uploads
- Show upload status

### Phase 3: Testing & Verification (1-2 hours)

**Task 6: Manual Testing**
- Test admin upload (direct files)
- Test admin upload (Mux videos)
- Test home page content display
- Test video playback

**Task 7: Fix Any Issues**
- Debug and fix bugs
- Improve error messages
- Add loading states

---

## Detailed Implementation

### Task 1: Content Loader Module

**File:** `public/js/content-loader.js`

```javascript
/**
 * Content Loader Module
 * Fetches and displays content from the API
 */

class ContentLoader {
    constructor() {
        this.apiUrl = '/api/content';
        this.contentCache = [];
    }

    /**
     * Load content from API
     * @param {string} type - Content type filter (optional)
     * @param {number} limit - Number of items to load
     * @returns {Promise<Array>} Content items
     */
    async loadContent(type = null, limit = 20) {
        try {
            const params = new URLSearchParams({ limit });
            if (type) params.append('type', type);

            const response = await fetch(`${this.apiUrl}?${params}`);
            const data = await response.json();

            if (data.success) {
                this.contentCache = data.content;
                return data.content;
            }
            return [];
        } catch (error) {
            console.error('Failed to load content:', error);
            return [];
        }
    }

    /**
     * Render a content card
     * @param {Object} content - Content item
     * @returns {HTMLElement} Content card element
     */
    renderContentCard(content) {
        const card = document.createElement('div');
        card.className = 'content-card';
        card.dataset.contentId = content.id;

        // Determine media source
        let mediaHtml = '';
        if (content.playback_id) {
            // Mux video - show thumbnail and play button
            mediaHtml = `
                <div class="content-media video-thumbnail" data-playback-id="${content.playback_id}">
                    <img src="https://image.mux.com/${content.playback_id}/thumbnail.jpg?width=400&height=225&fit_mode=smartcrop" 
                         alt="${content.title}" />
                    <div class="play-button">▶</div>
                </div>
            `;
        } else if (content.files && content.files.length > 0) {
            // Local file
            const firstFile = content.files[0];
            const fileExt = firstFile.split('.').pop().toLowerCase();
            
            if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileExt)) {
                mediaHtml = `
                    <div class="content-media">
                        <img src="/${firstFile}" alt="${content.title}" />
                    </div>
                `;
            } else if (['mp4', 'webm', 'ogg'].includes(fileExt)) {
                mediaHtml = `
                    <div class="content-media">
                        <video src="/${firstFile}" controls></video>
                    </div>
                `;
            }
        } else {
            // Placeholder
            mediaHtml = `
                <div class="content-placeholder">
                    <span>📹</span>
                    <p>No media</p>
                </div>
            `;
        }

        card.innerHTML = `
            ${mediaHtml}
            <div class="content-info">
                <h3 class="content-title">${content.title}</h3>
                ${content.description ? `<p class="content-description">${content.description}</p>` : ''}
                <div class="content-meta">
                    <span class="content-type">${content.type}</span>
                    ${content.tags && content.tags.length > 0 ? `
                        <div class="content-tags">
                            ${content.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;

        // Add click handler for Mux videos
        if (content.playback_id) {
            const thumbnail = card.querySelector('.video-thumbnail');
            thumbnail.addEventListener('click', () => {
                this.playMuxVideo(content.playback_id, content.title);
            });
        }

        return card;
    }

    /**
     * Play Mux video in modal
     * @param {string} playbackId - Mux playback ID
     * @param {string} title - Video title
     */
    playMuxVideo(playbackId, title) {
        // Create modal
        const modal = document.createElement('div');
        modal.className = 'video-modal';
        modal.innerHTML = `
            <div class="video-modal-content">
                <div class="video-modal-header">
                    <h2>${title}</h2>
                    <button class="close-button">&times;</button>
                </div>
                <div class="video-container">
                    <video id="mux-player" controls></video>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Close button
        modal.querySelector('.close-button').addEventListener('click', () => {
            modal.remove();
        });

        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

        // Initialize HLS player
        const video = modal.querySelector('#mux-player');
        const videoSrc = `https://stream.mux.com/${playbackId}.m3u8`;

        if (Hls.isSupported()) {
            const hls = new Hls();
            hls.loadSource(videoSrc);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                video.play();
            });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS support (Safari)
            video.src = videoSrc;
            video.addEventListener('loadedmetadata', () => {
                video.play();
            });
        }
    }

    /**
     * Populate home page with content
     * @param {string} containerId - Container element ID
     */
    async populateHomePage(containerId = 'content-grid') {
        const container = document.getElementById(containerId);
        if (!container) {
            console.error(`Container #${containerId} not found`);
            return;
        }

        // Show loading state
        container.innerHTML = '<div class="loading">Loading content...</div>';

        // Load content
        const content = await this.loadContent();

        // Clear loading state
        container.innerHTML = '';

        if (content.length === 0) {
            // Show empty state
            container.innerHTML = `
                <div class="empty-state">
                    <h2>No content yet</h2>
                    <p>Check back soon for new content!</p>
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

// Export for use in other modules
window.ContentLoader = ContentLoader;
```

### Task 2: Add HLS.js and Styling

**Update:** `public/index.html`

Add to `<head>`:
```html
<!-- HLS.js for Mux video playback -->
<script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>

<!-- Content Loader -->
<script src="/js/content-loader.js"></script>

<style>
/* Content Grid */
#content-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 20px;
    padding: 20px;
}

/* Content Card */
.content-card {
    background: rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
}

.content-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
}

.content-media {
    position: relative;
    width: 100%;
    padding-top: 56.25%; /* 16:9 aspect ratio */
    background: #000;
    overflow: hidden;
}

.content-media img,
.content-media video {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.video-thumbnail {
    cursor: pointer;
}

.play-button {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 60px;
    height: 60px;
    background: rgba(255, 255, 255, 0.9);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    color: #000;
    transition: transform 0.2s;
}

.video-thumbnail:hover .play-button {
    transform: translate(-50%, -50%) scale(1.1);
}

.content-placeholder {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.05);
    color: rgba(255, 255, 255, 0.5);
}

.content-placeholder span {
    font-size: 48px;
    margin-bottom: 10px;
}

.content-info {
    padding: 15px;
}

.content-title {
    font-size: 18px;
    font-weight: 600;
    margin: 0 0 8px 0;
    color: #fff;
}

.content-description {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.7);
    margin: 0 0 12px 0;
    line-height: 1.4;
}

.content-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.content-type {
    font-size: 12px;
    padding: 4px 8px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    text-transform: uppercase;
}

.content-tags {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tag {
    font-size: 11px;
    padding: 3px 8px;
    background: rgba(255, 255, 255, 0.05);
    border-radius: 12px;
    color: rgba(255, 255, 255, 0.8);
}

/* Video Modal */
.video-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
}

.video-modal-content {
    width: 90%;
    max-width: 1200px;
    background: #000;
    border-radius: 12px;
    overflow: hidden;
}

.video-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px;
    background: rgba(255, 255, 255, 0.05);
}

.video-modal-header h2 {
    margin: 0;
    font-size: 20px;
}

.close-button {
    background: none;
    border: none;
    color: #fff;
    font-size: 32px;
    cursor: pointer;
    padding: 0;
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.close-button:hover {
    background: rgba(255, 255, 255, 0.1);
    border-radius: 50%;
}

.video-container {
    position: relative;
    padding-top: 56.25%; /* 16:9 */
    background: #000;
}

.video-container video {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
}

/* Loading and Empty States */
.loading,
.empty-state {
    grid-column: 1 / -1;
    text-align: center;
    padding: 60px 20px;
    color: rgba(255, 255, 255, 0.6);
}

.empty-state h2 {
    font-size: 24px;
    margin-bottom: 10px;
}

.empty-state p {
    font-size: 16px;
}
</style>
```

Add to page initialization:
```html
<script>
// Initialize content loader when page loads
document.addEventListener('DOMContentLoaded', async () => {
    const contentLoader = new ContentLoader();
    await contentLoader.populateHomePage('content-grid');
});
</script>
```

### Task 3: Update Home Page HTML

Find the content section in `public/index.html` and replace with:

```html
<div id="content-grid"></div>
```

---

## Testing Checklist

### Manual Testing

**Admin Upload (Direct Files):**
1. [ ] Navigate to http://localhost:3002
2. [ ] Login as admin
3. [ ] Upload an image file
4. [ ] Verify file appears in `public/uploads/`
5. [ ] Verify content record created in database
6. [ ] Check http://localhost:3001/api/content shows the content

**Admin Upload (Mux Video):**
1. [ ] Navigate to http://localhost:3002
2. [ ] Login as admin
3. [ ] Select "Use Mux" option
4. [ ] Upload a video file
5. [ ] Wait for Mux processing
6. [ ] Verify webhook updates content with playback_id
7. [ ] Check http://localhost:3001/api/content shows the video

**Home Page Display:**
1. [ ] Navigate to http://localhost:3001
2. [ ] Verify content grid shows uploaded content
3. [ ] Verify images display correctly
4. [ ] Verify Mux videos show thumbnails
5. [ ] Click on Mux video thumbnail
6. [ ] Verify video plays in modal
7. [ ] Verify HLS streaming works

**Error Cases:**
1. [ ] Test with no content (empty state)
2. [ ] Test with network error
3. [ ] Test with invalid playback ID
4. [ ] Test with missing files

---

## Timeline

**Total Estimated Time:** 5-8 hours

- Phase 1 (Frontend Display): 2-3 hours
- Phase 2 (Admin UI): 2-3 hours
- Phase 3 (Testing): 1-2 hours

---

## Next Steps After Completion

Once Mux integration is complete, we can:

1. **Add R2 for User Uploads** (Week 2)
   - Set up Cloudflare R2 bucket
   - Add R2 upload endpoints
   - Migrate moodboard uploads to R2

2. **Add Hygraph for Content Management** (Week 3)
   - Set up Hygraph project
   - Create content models
   - Migrate admin content to Hygraph

3. **Optimize and Polish** (Week 4)
   - Add upload progress indicators
   - Add video thumbnails
   - Add image optimization
   - Monitor costs

---

## Questions?

- Do you want to start with Phase 1 (Frontend Display)?
- Should we enhance the admin panel first?
- Any specific features you want prioritized?

Let me know and I'll start implementing!
