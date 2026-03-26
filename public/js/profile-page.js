/**
 * Profile Page
 * Displays user's psychographic profile from interview
 */

class ProfilePage {
    constructor() {
        this.profile = null;
        this.userId = null;
        this.token = null;
    }

    async initialize() {
        this.token = localStorage.getItem('authToken');
        this.userId = localStorage.getItem('userId');

        if (!this.token || !this.userId) {
            this.showError('Please login to view your profile');
            return;
        }

        await this.loadProfile();
    }

    async loadProfile() {
        try {
            const response = await fetch(`/api/profile/${this.userId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (!response.ok) {
                throw new Error('Failed to load profile');
            }

            const data = await response.json();
            
            if (data.success && data.profile) {
                this.profile = data.profile;
                this.renderProfile();
            } else {
                this.showIncompleteProfile();
            }
        } catch (error) {
            console.error('Error loading profile:', error);
            this.showError('Failed to load profile. Please try again.');
        }
    }

    renderProfile() {
        const container = document.getElementById('profile-view');
        if (!container) return;

        const username = localStorage.getItem('username') || 'User';

        container.innerHTML = `
            <div class="profile-header">VIBE PROFILE</div>
            <h2 class="profile-title">${username}</h2>
            
            ${this.profile.taste_signature ? `
                <div class="profile-signature">
                    <div class="profile-section-title">Taste Signature</div>
                    <p class="profile-signature-text">${this.profile.taste_signature}</p>
                </div>
            ` : ''}
            
            <div class="profile-sections">
                ${this.renderContentPreferences()}
                ${this.renderMoodPreferences()}
                ${this.renderVisualStyle()}
                ${this.renderCulturalInterests()}
                ${this.renderViewingHabits()}
                ${this.renderDeeperInsights()}
            </div>
            
            <div class="profile-actions">
                <button class="profile-btn" onclick="openMyVibeChat()">
                    💬 Chat
                </button>
                <button class="profile-btn" onclick="openMyVibeWatch()">
                    🎬 Watch
                </button>
                <button class="profile-btn" onclick="openInviteFriendsModal()">
                    👥 Invite Friends
                </button>
                <label class="profile-btn upload-btn">
                    📸 Upload to Moodboard
                    <input type="file" accept="image/*,video/*" onchange="uploadToMoodboard(event)" multiple style="display: none;">
                </label>
                <button class="profile-btn secondary" onclick="showPage('interview')">
                    ✏️ Retake Interview
                </button>
                <button class="profile-btn secondary" onclick="showPage('vibes')">
                    🔍 Find Matches
                </button>
            </div>
        `;
    }

    renderContentPreferences() {
        if (!this.profile.content_types || this.profile.content_types.length === 0) return '';
        
        return `
            <div class="profile-section">
                <div class="profile-section-title">Content Preferences</div>
                <div class="profile-tags">
                    ${this.profile.content_types.map(type => 
                        `<span class="profile-tag">${type}</span>`
                    ).join('')}
                </div>
                ${this.profile.genres && this.profile.genres.length > 0 ? `
                    <div class="profile-subsection">
                        <strong>Genres:</strong> ${this.profile.genres.join(', ')}
                    </div>
                ` : ''}
            </div>
        `;
    }

    renderMoodPreferences() {
        if (!this.profile.moods || this.profile.moods.length === 0) return '';
        
        return `
            <div class="profile-section">
                <div class="profile-section-title">Mood Preferences</div>
                <div class="profile-tags">
                    ${this.profile.moods.map(mood => 
                        `<span class="profile-tag mood-tag">${mood}</span>`
                    ).join('')}
                </div>
            </div>
        `;
    }

    renderVisualStyle() {
        if (!this.profile.visual_style || this.profile.visual_style.length === 0) return '';
        
        return `
            <div class="profile-section">
                <div class="profile-section-title">Visual Aesthetics</div>
                <div class="profile-tags">
                    ${this.profile.visual_style.map(style => 
                        `<span class="profile-tag visual-tag">${style}</span>`
                    ).join('')}
                </div>
            </div>
        `;
    }

    renderCulturalInterests() {
        if (!this.profile.cultural_interests || this.profile.cultural_interests.length === 0) return '';
        
        return `
            <div class="profile-section">
                <div class="profile-section-title">Cultural Interests</div>
                <div class="profile-tags">
                    ${this.profile.cultural_interests.map(interest => 
                        `<span class="profile-tag cultural-tag">${interest}</span>`
                    ).join('')}
                </div>
            </div>
        `;
    }

    renderViewingHabits() {
        const habits = [];
        
        if (this.profile.discovery_style) {
            habits.push(`<strong>Discovery:</strong> ${this.profile.discovery_style}`);
        }
        
        if (this.profile.viewing_preference) {
            habits.push(`<strong>Viewing:</strong> ${this.profile.viewing_preference}`);
        }
        
        if (habits.length === 0) return '';
        
        return `
            <div class="profile-section">
                <div class="profile-section-title">Viewing Habits</div>
                <div class="profile-text">
                    ${habits.join('<br>')}
                </div>
            </div>
        `;
    }

    renderDeeperInsights() {
        const insights = [];
        
        if (this.profile.inspiration) {
            insights.push({
                title: 'What Changed Your Perspective',
                content: this.profile.inspiration
            });
        }
        
        if (this.profile.taste_change) {
            insights.push({
                title: 'Taste Evolution',
                content: this.profile.taste_change
            });
        }
        
        if (this.profile.polarizing_love) {
            insights.push({
                title: 'Polarizing Love',
                content: this.profile.polarizing_love
            });
        }
        
        if (this.profile.obsessions) {
            insights.push({
                title: 'Current Obsessions',
                content: this.profile.obsessions
            });
        }
        
        if (this.profile.mood_chase) {
            insights.push({
                title: 'The Vibe You Chase',
                content: this.profile.mood_chase
            });
        }
        
        if (insights.length === 0) return '';
        
        return `
            <div class="profile-section deeper-insights">
                <div class="profile-section-title">Deeper Insights</div>
                ${insights.map(insight => `
                    <div class="insight-item">
                        <div class="insight-title">${insight.title}</div>
                        <div class="insight-content">${insight.content}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    showIncompleteProfile() {
        const container = document.getElementById('profile-view');
        if (!container) return;

        const username = localStorage.getItem('username') || 'User';

        container.innerHTML = `
            <div class="profile-header">VIBE PROFILE</div>
            <h2 class="profile-title">${username}</h2>
            
            <div class="profile-incomplete">
                <div class="incomplete-icon">📝</div>
                <h3>Profile Incomplete</h3>
                <p>Complete the interview to build your psychographic profile and find your vibe matches!</p>
                <button class="profile-btn primary" onclick="showPage('interview')">
                    Start Interview
                </button>
            </div>
        `;
    }

    showError(message) {
        const container = document.getElementById('profile-view');
        if (!container) return;

        container.innerHTML = `
            <div class="profile-error">
                <div class="error-icon">⚠️</div>
                <p>${message}</p>
                <button class="profile-btn" onclick="showPage('home')">
                    Go Home
                </button>
            </div>
        `;
    }
}

// Initialize profile page when it's shown
let profilePage = null;

function initProfilePage() {
    if (!profilePage) {
        profilePage = new ProfilePage();
    }
    profilePage.initialize();
}

// Auto-initialize when page loads if we're on the profile page
document.addEventListener('DOMContentLoaded', () => {
    const hash = window.location.hash.substring(1);
    if (hash === 'my-vibe' || hash === 'profile') {
        initProfilePage();
    }
});

// Listen for page changes
window.addEventListener('hashchange', () => {
    const hash = window.location.hash.substring(1);
    if (hash === 'my-vibe' || hash === 'profile') {
        initProfilePage();
    }
});
