/**
 * Alfred Context Engine
 * 
 * Frontend components for Alfred YouTube curator:
 * - MessageBuffer: Maintains conversation context
 * - ContextEngine: Triggers recommendation checks
 * - RecommendationRenderer: Displays recommendations in chat
 */

class MessageBuffer {
    constructor(maxSize = 20) {
        this.messages = [];
        this.maxSize = maxSize;
    }
    
    addMessage(message) {
        // Validate message structure
        if (!message || !message.content || !message.username) {
            console.warn('Invalid message format:', message);
            return;
        }
        
        this.messages.push(message);
        
        // Remove oldest message if buffer exceeds max size
        if (this.messages.length > this.maxSize) {
            this.messages.shift();
        }
    }
    
    getMessages() {
        return this.messages;
    }
    
    clear() {
        this.messages = [];
    }
    
    size() {
        return this.messages.length;
    }
}

class ContextEngine {
    constructor(roomId, messageBuffer) {
        this.roomId = roomId;
        this.messageBuffer = messageBuffer;
        this.lastRecommendationTime = 0;
        this.checkInterval = 90000; // 90 seconds
        this.cooldownPeriod = 300000; // 5 minutes
        this.minMessages = 5;
        this.intervalId = null;
    }
    
    start() {
        console.log('Alfred context engine started');
        this.intervalId = setInterval(() => {
            this.checkForRecommendations();
        }, this.checkInterval);
    }
    
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
            console.log('Alfred context engine stopped');
        }
    }
    
    shouldTrigger() {
        // Check message count
        if (this.messageBuffer.size() < this.minMessages) {
            return false;
        }
        
        // Check cooldown
        const elapsed = Date.now() - this.lastRecommendationTime;
        return elapsed >= this.cooldownPeriod;
    }
    
    async checkForRecommendations() {
        if (!this.shouldTrigger()) {
            return null;
        }
        
        console.log('Checking for Alfred recommendations...');
        
        try {
            const recommendations = await this.fetchRecommendations();
            
            if (recommendations && recommendations.recommendations.length > 0) {
                this.lastRecommendationTime = Date.now();
                return recommendations;
            }
            
            return null;
        } catch (error) {
            console.error('Failed to fetch recommendations:', error);
            return null;
        }
    }
    
    async fetchRecommendations() {
        const messages = this.messageBuffer.getMessages();
        
        const response = await fetch('/api/alfred/youtube-recommend', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                roomId: this.roomId,
                messages: messages
            })
        });
        
        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }
        
        const data = await response.json();
        
        // Return null if no recommendations (cooldown or no signals)
        if (!data.recommendations || data.recommendations.length === 0) {
            return null;
        }
        
        return data;
    }
}

class RecommendationRenderer {
    constructor(chatContainer) {
        this.chatContainer = chatContainer;
    }
    
    renderRecommendations(recommendations, contextMessage) {
        // Create Alfred's message container
        const messageDiv = document.createElement('div');
        messageDiv.className = 'alfred-recommendation-message';
        messageDiv.style.cssText = `
            margin: 20px 0;
            padding: 15px;
            background: rgba(0, 255, 255, 0.05);
            border-left: 3px solid #00ffff;
            border-radius: 8px;
        `;
        
        // Add Alfred's context message
        const contextDiv = document.createElement('div');
        contextDiv.className = 'alfred-context';
        contextDiv.style.cssText = `
            color: #00ffff;
            font-weight: 500;
            margin-bottom: 15px;
            font-size: 14px;
        `;
        contextDiv.innerHTML = `<strong>🎬 Alfred:</strong> ${contextMessage}`;
        messageDiv.appendChild(contextDiv);
        
        // Create recommendations container
        const recsContainer = document.createElement('div');
        recsContainer.className = 'recommendations-container';
        recsContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;
        
        // Add each recommendation card
        recommendations.forEach(rec => {
            const card = this.createRecommendationCard(rec);
            recsContainer.appendChild(card);
        });
        
        messageDiv.appendChild(recsContainer);
        
        // Append to chat container
        this.chatContainer.appendChild(messageDiv);
        
        // Scroll to bottom
        this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
    }
    
    createRecommendationCard(recommendation) {
        const card = document.createElement('div');
        card.className = 'recommendation-card';
        card.style.cssText = `
            display: flex;
            gap: 12px;
            padding: 10px;
            background: rgba(255, 255, 255, 0.03);
            border-radius: 6px;
            cursor: pointer;
            transition: all 0.2s;
        `;
        
        // Hover effect
        card.addEventListener('mouseenter', () => {
            card.style.background = 'rgba(0, 255, 255, 0.1)';
        });
        card.addEventListener('mouseleave', () => {
            card.style.background = 'rgba(255, 255, 255, 0.03)';
        });
        
        // Thumbnail
        const thumbnail = document.createElement('img');
        thumbnail.src = recommendation.thumbnailUrl;
        thumbnail.alt = recommendation.title;
        thumbnail.style.cssText = `
            width: 120px;
            height: 68px;
            object-fit: cover;
            border-radius: 4px;
            flex-shrink: 0;
        `;
        
        // Info container
        const info = document.createElement('div');
        info.style.cssText = `
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: center;
            min-width: 0;
        `;
        
        // Title
        const title = document.createElement('div');
        title.textContent = recommendation.title;
        title.style.cssText = `
            color: #fff;
            font-size: 13px;
            font-weight: 500;
            margin-bottom: 4px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        `;
        
        // Channel
        const channel = document.createElement('div');
        channel.textContent = recommendation.channelName;
        channel.style.cssText = `
            color: #888;
            font-size: 12px;
        `;
        
        info.appendChild(title);
        info.appendChild(channel);
        
        // Play button
        const playBtn = document.createElement('button');
        playBtn.innerHTML = '▶';
        playBtn.style.cssText = `
            width: 40px;
            height: 40px;
            border-radius: 50%;
            background: #00ffff;
            color: #000;
            border: none;
            font-size: 16px;
            cursor: pointer;
            flex-shrink: 0;
            transition: all 0.2s;
        `;
        
        playBtn.addEventListener('mouseenter', () => {
            playBtn.style.background = '#00cccc';
            playBtn.style.transform = 'scale(1.1)';
        });
        playBtn.addEventListener('mouseleave', () => {
            playBtn.style.background = '#00ffff';
            playBtn.style.transform = 'scale(1)';
        });
        
        // Click handler for entire card
        card.addEventListener('click', () => {
            this.onPlayVideo(recommendation.videoId);
        });
        
        card.appendChild(thumbnail);
        card.appendChild(info);
        card.appendChild(playBtn);
        
        return card;
    }
    
    onPlayVideo(videoId) {
        // This will be overridden by the parent component
        console.log('Play video:', videoId);
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MessageBuffer, ContextEngine, RecommendationRenderer };
}
