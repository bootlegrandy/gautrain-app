/**
 * Content Loader Module
 * Fetches and displays content from the API with Mux video support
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
                         alt="${this.escapeHtml(content.title)}" />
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
                        <img src="/${firstFile}" alt="${this.escapeHtml(content.title)}" />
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
                <h3 class="content-title">${this.escapeHtml(content.title)}</h3>
                ${content.description ? `<p class="content-description">${this.escapeHtml(content.description)}</p>` : ''}
                <div class="content-meta">
                    <span class="content-type">${this.escapeHtml(content.type)}</span>
                    ${content.tags && content.tags.length > 0 ? `
                        <div class="content-tags">
                            ${content.tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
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
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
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
                    <h2>${this.escapeHtml(title)}</h2>
                    <button class="close-button" aria-label="Close">&times;</button>
                </div>
                <div class="video-container">
                    <video id="mux-player" controls></video>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Close button
        modal.querySelector('.close-button').addEventListener('click', () => {
            this.closeVideoModal(modal);
        });

        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeVideoModal(modal);
            }
        });

        // Close on Escape key
        const escapeHandler = (e) => {
            if (e.key === 'Escape') {
                this.closeVideoModal(modal);
                document.removeEventListener('keydown', escapeHandler);
            }
        };
        document.addEventListener('keydown', escapeHandler);

        // Initialize HLS player
        const video = modal.querySelector('#mux-player');
        const videoSrc = `https://stream.mux.com/${playbackId}.m3u8`;

        if (typeof Hls !== 'undefined' && Hls.isSupported()) {
            const hls = new Hls();
            hls.loadSource(videoSrc);
            hls.attachMedia(video);
            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                video.play().catch(err => console.error('Autoplay failed:', err));
            });
            
            // Store HLS instance for cleanup
            modal._hlsInstance = hls;
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS support (Safari)
            video.src = videoSrc;
            video.addEventListener('loadedmetadata', () => {
                video.play().catch(err => console.error('Autoplay failed:', err));
            });
        } else {
            console.error('HLS not supported in this browser');
            video.innerHTML = '<p style="color: white; padding: 20px;">Video playback not supported in this browser.</p>';
        }
    }

    /**
     * Close video modal and cleanup
     * @param {HTMLElement} modal - Modal element
     */
    closeVideoModal(modal) {
        // Cleanup HLS instance
        if (modal._hlsInstance) {
            modal._hlsInstance.destroy();
        }
        modal.remove();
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
