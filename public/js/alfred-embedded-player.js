/**
 * Alfred Embedded Player
 * 
 * Manages YouTube iframe player with synchronized playback across room members.
 * Integrates with existing My Vibe watch interface.
 */

class EmbeddedPlayer {
    constructor(containerId, socketConnection) {
        this.containerId = containerId;
        this.socket = socketConnection;
        this.player = null;
        this.currentVideoId = null;
        this.isHost = false;
        this.isReady = false;
        
        // Load YouTube iframe API if not already loaded
        this.loadYouTubeAPI();
    }
    
    loadYouTubeAPI() {
        if (window.YT && window.YT.Player) {
            this.isReady = true;
            return;
        }
        
        // Load YouTube iframe API
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        const firstScriptTag = document.getElementsByTagName('script')[0];
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
        
        // Set up callback
        window.onYouTubeIframeAPIReady = () => {
            this.isReady = true;
            console.log('YouTube iframe API ready');
        };
    }
    
    async waitForAPI() {
        if (this.isReady) return;
        
        return new Promise((resolve) => {
            const checkReady = setInterval(() => {
                if (this.isReady) {
                    clearInterval(checkReady);
                    resolve();
                }
            }, 100);
        });
    }
    
    async loadVideo(videoId, startTime = 0) {
        await this.waitForAPI();
        
        this.currentVideoId = videoId;
        this.isHost = true;
        
        const container = document.getElementById(this.containerId);
        if (!container) {
            console.error('Player container not found:', this.containerId);
            return;
        }
        
        // Destroy existing player if any
        if (this.player) {
            this.player.destroy();
        }
        
        // Create new player
        this.player = new YT.Player(this.containerId, {
            height: '100%',
            width: '100%',
            videoId: videoId,
            playerVars: {
                autoplay: 1,
                controls: 1,
                rel: 0, // Minimize related videos
                modestbranding: 1, // Minimize YouTube branding
                fs: 0, // No fullscreen (we handle it ourselves)
                start: startTime
            },
            events: {
                onReady: (event) => {
                    console.log('Player ready');
                    event.target.playVideo();
                },
                onStateChange: (event) => {
                    this.onPlayerStateChange(event);
                }
            }
        });
    }
    
    onPlayerStateChange(event) {
        if (!this.isHost) return;
        
        const state = event.data;
        const currentTime = this.player.getCurrentTime();
        
        // YT.PlayerState constants
        if (state === YT.PlayerState.PLAYING) {
            this.socket.emit('play-video', {
                roomId: this.getRoomId(),
                videoId: this.currentVideoId,
                timestamp: currentTime
            });
        } else if (state === YT.PlayerState.PAUSED) {
            this.socket.emit('pause-video', {
                roomId: this.getRoomId(),
                timestamp: currentTime
            });
        }
    }
    
    play() {
        if (this.player && this.player.playVideo) {
            this.player.playVideo();
        }
    }
    
    pause() {
        if (this.player && this.player.pauseVideo) {
            this.player.pauseVideo();
        }
    }
    
    seekTo(timestamp) {
        if (this.player && this.player.seekTo) {
            this.player.seekTo(timestamp, true);
        }
    }
    
    syncPlayback(event) {
        // Temporarily disable host mode to prevent re-emitting
        const wasHost = this.isHost;
        this.isHost = false;
        
        switch (event.type) {
            case 'play':
                if (this.currentVideoId !== event.videoId) {
                    this.loadVideo(event.videoId, event.timestamp);
                } else {
                    this.seekTo(event.timestamp);
                    this.play();
                }
                break;
                
            case 'pause':
                this.seekTo(event.timestamp);
                this.pause();
                break;
                
            case 'seek':
                this.seekTo(event.timestamp);
                break;
        }
        
        // Restore host mode after a delay
        setTimeout(() => {
            this.isHost = wasHost;
        }, 1000);
    }
    
    destroy() {
        if (this.player) {
            this.player.destroy();
            this.player = null;
        }
        this.currentVideoId = null;
        this.isHost = false;
    }
    
    getRoomId() {
        // This should be set by the parent component
        return this.roomId || 'default';
    }
    
    setRoomId(roomId) {
        this.roomId = roomId;
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = EmbeddedPlayer;
}
