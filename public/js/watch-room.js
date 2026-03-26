/**
 * Watchroom Client
 * Watch content and chat with Alfred about what you're watching
 */

class WatchroomClient {
    constructor() {
        this.videoElement    = null;
        this.chatMessages    = null;
        this.textInput       = null;
        this.sendBtn         = null;
        this.currentContent  = null;
        this.chatHistory     = [];
        this.videoIndex      = 0;
        this._initialized    = false;

        this.videos = [
            {
                id: 1,
                title: 'Big Buck Bunny',
                url: 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                description: 'A large and lovable rabbit deals with three tiny bullies.'
            },
            {
                id: 2,
                title: 'Elephants Dream',
                url: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                description: 'The story of two strange characters exploring a fantastical world.'
            },
            {
                id: 3,
                title: 'For Bigger Blazes',
                url: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
                description: 'HBO GO promotional video showcasing 4K resolution.'
            }
        ];
    }

    init() {
        // Scope all queries to the watch room page so we never grab
        // elements from other pages that happen to share a class name
        const page = document.getElementById('watch-room-page');
        if (!page) {
            console.warn('[Watchroom] #watch-room-page not found');
            return;
        }

        this.videoElement = page.querySelector('#main-video');
        this.chatMessages = page.querySelector('#watch-chat-messages');
        this.textInput    = page.querySelector('#watch-chat-input');
        this.sendBtn      = page.querySelector('#watch-chat-send');

        if (!this.videoElement) {
            console.warn('[Watchroom] #main-video not found');
            return;
        }

        if (!this.chatMessages || !this.textInput) {
            console.warn('[Watchroom] Chat elements not found — injecting panel');
            this._injectChatPanel(page);
            // Re-query after injection
            this.chatMessages = page.querySelector('#watch-chat-messages');
            this.textInput    = page.querySelector('#watch-chat-input');
            this.sendBtn      = page.querySelector('#watch-chat-send');
        }

        this._setupVideoPlayer();
        this._setupChat();
        this._initialized = true;

        console.log('✅ [Watchroom] Initialized');
    }

    // ── Video ──────────────────────────────────────────────────────────────────

    _setupVideoPlayer() {
        // Only load sample video if no content was set by the content loader
        if (!this.videoElement.src || this.videoElement.src === window.location.href) {
            this.currentContent = this.videos[0];
            this._loadVideo(this.currentContent);
        } else {
            // Content already loaded via sessionStorage flow — just track it
            this.currentContent = { 
                title: document.getElementById('watchroom-title')?.textContent || 'Now Playing',
                description: '',
            };
        }
    }

    _loadVideo(content) {
        if (!this.videoElement) return;
        this.currentContent  = content;
        this.videoElement.src = content.url;
        this.videoElement.load();

        const title = document.getElementById('watchroom-title');
        if (title) title.textContent = content.title;
    }

    nextVideo() {
        this.videoIndex = (this.videoIndex + 1) % this.videos.length;
        this._loadVideo(this.videos[this.videoIndex]);
        this.addSystemMessage(`Now playing: ${this.videos[this.videoIndex].title}`);
    }

    // ── Chat setup ─────────────────────────────────────────────────────────────

    _setupChat() {
        if (this.sendBtn) {
            // Remove any stale listeners before adding a fresh one
            const newBtn = this.sendBtn.cloneNode(true);
            this.sendBtn.replaceWith(newBtn);
            this.sendBtn = newBtn;
            this.sendBtn.addEventListener('click', () => this.sendMessage());
        }

        if (this.textInput) {
            const newInput = this.textInput.cloneNode(true);
            this.textInput.replaceWith(newInput);
            this.textInput = newInput;
            this.textInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            });
        }

        // Welcome message
        this.addAlfredMessage(
            "I'm Alfred. Ask me anything about what you're watching — themes, context, or just what's happening on screen."
        );
    }

    // ── Inject chat panel if HTML is missing ───────────────────────────────────

    _injectChatPanel(page) {
        // Find the best anchor point — after the viewer status line if it exists
        const anchor = page.querySelector('.viewer-status') || page.querySelector('.cinema-stage') || page;

        const panel = document.createElement('div');
        panel.id = 'watch-room-chat-panel';
        panel.style.cssText = [
            'width:100%;max-width:1100px;margin:16px auto 0;',
            'background:rgba(10,10,10,0.85);',
            'border:1px solid rgba(0,255,204,0.2);border-radius:8px;overflow:hidden;',
            'font-family:"VT323",monospace;',
        ].join('');

        panel.innerHTML = `
            <div id="watch-chat-messages" style="
                height:200px;overflow-y:auto;
                padding:12px 16px;
                display:flex;flex-direction:column;gap:8px;
            "></div>
            <div style="
                display:flex;gap:10px;padding:10px 12px;
                border-top:1px solid rgba(0,255,204,0.15);
            ">
                <input
                    id="watch-chat-input"
                    type="text"
                    placeholder="Ask Alfred about what you're watching…"
                    style="
                        flex:1;background:rgba(255,255,255,0.05);
                        border:1px solid rgba(0,255,204,0.25);border-radius:6px;
                        padding:8px 12px;color:#e0e0e0;
                        font-family:'VT323',monospace;font-size:1rem;outline:none;
                    "
                />
                <button
                    id="watch-chat-send"
                    style="
                        background:#00ffcc;color:#000;border:none;
                        border-radius:6px;padding:8px 18px;
                        font-family:'VT323',monospace;font-size:1rem;cursor:pointer;
                        transition:box-shadow 0.2s;
                    "
                    onmouseover="this.style.boxShadow='0 0 12px rgba(0,255,204,0.5)'"
                    onmouseout="this.style.boxShadow='none'"
                >Send</button>
            </div>
        `;

        // Insert after anchor if possible, otherwise append to page
        if (anchor && anchor !== page && anchor.parentNode) {
            anchor.parentNode.insertBefore(panel, anchor.nextSibling);
        } else {
            page.appendChild(panel);
        }
    }

    // ── Messaging ──────────────────────────────────────────────────────────────

    async sendMessage() {
        if (!this.textInput || !this.textInput.value.trim()) return;

        const message = this.textInput.value.trim();
        this.textInput.value = '';

        this.addUserMessage(message);
        this._showTyping();

        try {
            const response = await this._callAlfred(message);
            this._hideTyping();

            if (response && response.response) {
                this.addAlfredMessage(response.response);
            } else {
                this.addAlfredMessage('Something went wrong — please try again.');
            }
        } catch (err) {
            console.error('[Watchroom] Alfred error:', err);
            this._hideTyping();
            this.addAlfredMessage('Could not reach Alfred right now — please try again.');
        }
    }

    async _callAlfred(message) {
        const context = this._getVideoContext();

        // Try the watchroom-specific endpoint first; fall back to the shared one
        const endpoints = ['/api/watchroom/alfred', '/api/alfred/chat'];

        for (const endpoint of endpoints) {
            try {
                const res = await fetch(endpoint, {
                    method  : 'POST',
                    headers : { 'Content-Type': 'application/json' },
                    body    : JSON.stringify({
                        message,
                        conversationHistory : this.chatHistory,
                        context,
                    }),
                });

                if (!res.ok) {
                    console.warn(`[Watchroom] ${endpoint} returned ${res.status}, trying next…`);
                    continue;
                }

                const data = await res.json();

                // Update local history regardless of which endpoint answered
                this.chatHistory.push({ role: 'user',      content: message });
                this.chatHistory.push({ role: 'assistant', content: data.response || '' });

                return data;
            } catch (err) {
                console.warn(`[Watchroom] ${endpoint} failed:`, err.message);
            }
        }

        throw new Error('All Alfred endpoints failed');
    }

    _getVideoContext() {
        if (!this.videoElement || !this.currentContent) return '';
        return [
            `Current video: ${this.currentContent.title}`,
            `Description: ${this.currentContent.description}`,
            `Playback position: ${Math.floor(this.videoElement.currentTime || 0)}s`,
            `Duration: ${Math.floor(this.videoElement.duration || 0)}s`,
        ].join('\n');
    }

    // ── Message renderers ──────────────────────────────────────────────────────

    addUserMessage(message) {
        this._appendBubble({
            avatar   : '👤',
            sender   : 'You',
            text     : this._escapeHtml(message),
            cssClass : 'user',
        });
    }

    addAlfredMessage(message) {
        this._appendBubble({
            avatar   : '🤖',
            sender   : 'Alfred',
            text     : this._formatMessage(message),
            cssClass : 'alfred',
        });
    }

    addSystemMessage(message) {
        if (!this.chatMessages) return;
        const el = document.createElement('div');
        el.style.cssText = 'text-align:center;color:rgba(0,255,204,0.5);font-size:0.85rem;padding:4px 0;';
        el.textContent = message;
        this.chatMessages.appendChild(el);
        this._scrollToBottom();
    }

    _appendBubble({ avatar, sender, text, cssClass }) {
        if (!this.chatMessages) return;

        const el = document.createElement('div');
        el.className = `watch-chat-bubble ${cssClass}`;
        el.style.cssText = [
            'display:flex;gap:10px;align-items:flex-start;',
            cssClass === 'user' ? 'flex-direction:row-reverse;' : '',
        ].join('');

        el.innerHTML = `
            <span style="font-size:1.2rem;flex-shrink:0">${avatar}</span>
            <div style="
                background:${cssClass === 'alfred' ? 'rgba(0,255,204,0.08)' : 'rgba(255,255,255,0.05)'};
                border:1px solid ${cssClass === 'alfred' ? 'rgba(0,255,204,0.2)' : 'rgba(255,255,255,0.1)'};
                border-radius:8px;padding:8px 12px;max-width:80%;
            ">
                <div style="
                    color:${cssClass === 'alfred' ? '#00ffcc' : '#e0e0e0'};
                    font-size:0.8rem;margin-bottom:4px;font-weight:bold;
                ">${sender}</div>
                <div style="color:#e0e0e0;font-size:0.95rem;line-height:1.4;">${text}</div>
            </div>
        `;

        this.chatMessages.appendChild(el);
        this._scrollToBottom();
    }

    _showTyping() {
        if (!this.chatMessages) return;
        const el = document.createElement('div');
        el.id = 'watch-alfred-typing';
        el.style.cssText = 'display:flex;gap:10px;align-items:flex-start;';
        el.innerHTML = `
            <span style="font-size:1.2rem">🤖</span>
            <div style="
                background:rgba(0,255,204,0.08);
                border:1px solid rgba(0,255,204,0.2);
                border-radius:8px;padding:10px 14px;
            ">
                <span style="color:#00ffcc;letter-spacing:3px;">···</span>
            </div>
        `;
        this.chatMessages.appendChild(el);
        this._scrollToBottom();
    }

    _hideTyping() {
        const el = document.getElementById('watch-alfred-typing');
        if (el) el.remove();
    }

    _scrollToBottom() {
        if (this.chatMessages) {
            this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
        }
    }

    _formatMessage(message) {
        return this._escapeHtml(message)
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
    }

    _escapeHtml(text) {
        const d = document.createElement('div');
        d.textContent = text;
        return d.innerHTML;
    }
}

// ── Bootstrap ──────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const client = new WatchroomClient();

    // Observe the watch room page becoming active
    const watchPage = document.getElementById('watch-room-page');
    if (watchPage) {
        const observer = new MutationObserver(() => {
            if (watchPage.classList.contains('active') && !client._initialized) {
                setTimeout(() => client.init(), 50);
            }
        });
        observer.observe(watchPage, { attributes: true, attributeFilter: ['class'] });
    }

    // Also init immediately if we're already on the watch room
    if (
        window.location.hash === '#watch-room' ||
        watchPage?.classList.contains('active')
    ) {
        setTimeout(() => client.init(), 100);
    }

    // Expose globally
    window.watchroomClient = client;
    window.initWatchroom   = () => client.init();
    window.WatchroomClient = WatchroomClient;
});