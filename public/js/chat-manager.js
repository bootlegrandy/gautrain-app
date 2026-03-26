/**
 * GOODTV Chat Manager
 * 
 * Aligned with communication.js socket events:
 * - Uses chat:message (persisted via ChatService) for room chats
 * - Uses vibe-message for vibe rooms  
 * - Registers user via register-user so socket.userId is set
 * - Fetches message history on room join
 * - Holographic and Alfred surfaces unchanged
 */

(function () {
  'use strict';

  // ─── Identity ───────────────────────────────────────────────────────────────

  const USERNAME = localStorage.getItem('username') || 'Viewer_' + Math.random().toString(36).slice(2, 7);
  const USER_ID  = localStorage.getItem('userId')   || 'anon_'   + Math.random().toString(36).slice(2, 9);

  localStorage.setItem('username', USERNAME);
  localStorage.setItem('userId',   USER_ID);

  // ─── Socket ─────────────────────────────────────────────────────────────────

  let socket     = null;
  let socketReady = false;

  function initSocket() {
    if (socket) return;

    try {
      socket = io();
      window.socket = socket;
    } catch (e) {
      console.warn('[ChatManager] Socket.IO not available:', e.message);
      showStatusBar('Chat unavailable — no server connection', 'error');
      return;
    }

    socket.on('connect', () => {
      socketReady = true;
      clearStatusBar();
      console.log('[ChatManager] Connected:', socket.id);

      // Register with the server so socket.userId is set.
      // Required for chat:message handler to accept messages.
      socket.emit('register-user', { userId: USER_ID, username: USERNAME });
    });

    socket.on('disconnect', (reason) => {
      socketReady = false;
      showStatusBar('Reconnecting…', 'warn');
      console.warn('[ChatManager] Disconnected:', reason);
    });

    socket.on('connect_error', (err) => {
      socketReady = false;
      showStatusBar('Chat connection failed', 'error');
      console.error('[ChatManager] Connection error:', err.message);
    });

    // ── Inbound: Vibe room ───────────────────────────────────────────────────
    socket.on('vibe-message', (data) => {
      if (data.userId === USER_ID || data.username === USERNAME) return;
      appendMessage('vibe-room-messages', {
        sender: data.username || 'Anonymous',
        text  : data.message,
        isSelf: false,
      });
    });

    socket.on('user-joined', (data) => {
      appendSystem('vibe-room-messages', `${data.username || 'Someone'} joined`);
    });

    socket.on('user-left', (data) => {
      appendSystem('vibe-room-messages', `${data.username || 'Someone'} left`);
    });

    // ── Inbound: Watch room ──────────────────────────────────────────────────
    socket.on('new-message', (data) => {
      if (data.roomId !== 'watch-room') return;
      if (data.userId === USER_ID) return;
      appendMessage('watch-chat-messages', {
        sender: data.username || 'Anonymous',
        text  : data.message || data.content,
        isSelf: false,
      });
    });

    socket.on('user-joined-room', (data) => {
      if (data.roomId !== 'watch-room') return;
      appendSystem('watch-chat-messages', `${data.username || 'A viewer'} joined`);
    });

    // ── Inbound: Holographic ─────────────────────────────────────────────────
    socket.on('holographic-message', (data) => {
      if (data.userId === USER_ID) return;
      appendMessage('holographic-messages', {
        sender: data.username || 'Anonymous',
        text  : data.message,
        isSelf: false,
      });
    });

    // ── Inbound: chat:alfred-response (from ChatService via RAG) ────────────
    socket.on('chat:alfred-response', (data) => {
      const containerId = _roomIdToContainer(data.roomId);
      if (!containerId) return;
      appendMessage(containerId, {
        sender  : 'Alfred',
        text    : data.content,
        isSelf  : false,
        isAlfred: true,
      });
    });

    // ── Inbound: typing indicators ───────────────────────────────────────────
    socket.on('chat:typing', (data) => {
      if (data.userId === USER_ID) return;
      const containerId = _roomIdToContainer(data.roomId);
      if (!containerId) return;
      _handleRemoteTyping(containerId, data.username, data.isTyping);
    });
  }

  function _roomIdToContainer(roomId) {
    if (!roomId) return null;
    if (roomId === 'watch-room') return 'watch-chat-messages';
    if (roomId === 'main-vibe')  return 'vibe-room-messages';
    return null;
  }

  // ─── Alfred API ─────────────────────────────────────────────────────────────

  const alfredHistories = {
    interview : [],
    home      : [],
    watch     : [],
    vibe      : [],
    'my-vibe' : [],
  };

  async function callAlfred(message, history = [], context = 'general') {
    const res = await fetch('/api/alfred/chat', {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({ message, conversationHistory: history, context }),
    });
    if (!res.ok) throw new Error(`Alfred API ${res.status}`);
    const data = await res.json();
    return data.response || '';
  }

  async function alfredReply(userText, surface, messagesId) {
    const history = alfredHistories[surface] || [];
    history.push({ role: 'user', content: userText });
    const removeTyping = showTypingIndicator(messagesId, 'Alfred');
    try {
      const reply = await callAlfred(userText, history, surface);
      removeTyping();
      history.push({ role: 'assistant', content: reply });
      alfredHistories[surface] = history;
      appendMessage(messagesId, { sender: 'Alfred', text: reply, isSelf: false, isAlfred: true });
    } catch (err) {
      removeTyping();
      appendMessage(messagesId, {
        sender  : 'Alfred',
        text    : 'Connection issue — please try again.',
        isSelf  : false,
        isAlfred: true,
      });
      console.error('[ChatManager] Alfred error:', err);
    }
  }

  // ─── History loader ──────────────────────────────────────────────────────────

  async function loadHistory(roomId, containerId) {
    try {
      const res = await fetch(`/api/communication/rooms/${roomId}/messages?limit=50`);
      if (!res.ok) return;
      const data = await res.json();
      const msgs = data.messages || [];
      if (msgs.length === 0) return;

      const container = document.getElementById(containerId);
      if (container) {
        const divider = document.createElement('div');
        divider.style.cssText = 'text-align:center;color:rgba(0,255,204,0.3);font-family:"VT323",monospace;font-size:0.8rem;padding:6px 0;';
        divider.textContent = '— earlier messages —';
        container.insertBefore(divider, container.firstChild);
      }

      // Prepend oldest first
      [...msgs].reverse().forEach((msg) => {
        prependMessage(containerId, {
          sender  : msg.username || 'Anonymous',
          text    : msg.content  || msg.message,
          isSelf  : msg.userId === USER_ID || msg.username === USERNAME,
          isAlfred: msg.type === 'alfred',
        });
      });
    } catch (err) {
      console.warn('[ChatManager] History load failed:', err.message);
    }
  }

  // ─── Surface: Vibe Room ──────────────────────────────────────────────────────

  function joinVibeRoom(roomId) {
    roomId = roomId || 'main-vibe';
    if (!socket) initSocket();
    if (!socketReady) { socket.once('connect', () => joinVibeRoom(roomId)); return; }
    socket.emit('join-vibe-room', { username: USERNAME, userId: USER_ID, room: roomId });
    loadHistory(roomId, 'vibe-room-messages');
  }

  window.sendVibeRoomMessage = function () {
    const text = _val('vibe-room-input');
    if (!text) return;
    appendMessage('vibe-room-messages', { sender: USERNAME, text, isSelf: true });
    _clear('vibe-room-input');
    _emitTyping('main-vibe', false);
    if (socketReady) {
      socket.emit('vibe-message', { room: 'main-vibe', username: USERNAME, userId: USER_ID, message: text });
    }
    if (/alfred|\?/i.test(text)) alfredReply(text, 'vibe', 'vibe-room-messages');
  };

  // ─── Surface: Watch Room ─────────────────────────────────────────────────────

  function joinWatchRoom() {
    if (!socket) initSocket();
    if (!socketReady) { socket.once('connect', joinWatchRoom); return; }
    socket.emit('join-room', 'watch-room');
    loadHistory('watch-room', 'watch-chat-messages');
  }

  window.sendWatchMessage = function () {
    const text = _val('watch-chat-input');
    if (!text) return;
    appendMessage('watch-chat-messages', { sender: 'You', text, isSelf: true });
    _clear('watch-chat-input');
    _emitTyping('watch-room', false);
    if (socketReady) {
      socket.emit('room-message', { roomId: 'watch-room', userId: USER_ID, username: USERNAME, message: text, type: 'text' });
    }
    if (/alfred|\?|what|why|how/i.test(text)) alfredReply(text, 'watch', 'watch-chat-messages');
  };

  // ─── Surface: My Vibe ────────────────────────────────────────────────────────

  // ─── Surface: Alfred sidebar ─────────────────────────────────────────────────

  window.sendAlfredMessage = async function (message, context) {
    const surface  = context || (window.location.hash.slice(1) || 'home');
    const userText = message || _val('alfred-input');
    if (!userText) return;

    const div = document.getElementById('alfred-messages');
    if (div) {
      const el = document.createElement('div');
      el.className = 'p-2 rounded-lg text-sm bg-cyan-500/20 text-cyan-400 ml-8';
      el.innerHTML = `<strong>You:</strong> ${_esc(userText)}`;
      div.appendChild(el);
      div.scrollTop = div.scrollHeight;
    }

    if (!message) _clear('alfred-input');

    const history = alfredHistories[surface] || [];
    history.push({ role: 'user', content: userText });

    const typingEl = document.createElement('div');
    typingEl.className = 'p-2 rounded-lg text-sm bg-gray-800/50 text-cyan-300 mr-8';
    typingEl.innerHTML = '<strong>Alfred:</strong> ···';
    if (div) { div.appendChild(typingEl); div.scrollTop = div.scrollHeight; }

    try {
      const reply = await callAlfred(userText, history, surface);
      typingEl.remove();
      history.push({ role: 'assistant', content: reply });
      alfredHistories[surface] = history;
      if (div) {
        const el = document.createElement('div');
        el.className = 'p-2 rounded-lg text-sm bg-gray-800/50 text-cyan-300 mr-8';
        el.innerHTML = `<strong>Alfred:</strong> ${_esc(reply)}`;
        div.appendChild(el);
        div.scrollTop = div.scrollHeight;
      }
    } catch (err) {
      typingEl.remove();
      console.error('[ChatManager] Alfred sidebar error:', err);
    }
  };

  // ─── Surface: Holographic ────────────────────────────────────────────────────

  window.sendHolographicMessage = function (prefilled) {
    const text = prefilled || _val('holographic-input');
    if (!text) return;
    window.addHolographicMessage && window.addHolographicMessage(text, 'user');
    _clear('holographic-input');
    if (socketReady) {
      socket.emit('send-holographic-message', { username: USERNAME, userId: USER_ID, message: text });
    }
    alfredReply(text, 'vibe', 'holographic-messages');
  };

  // ─── Surface: Interview ──────────────────────────────────────────────────────

  window.sendInterviewMessage = async function () {
    const text = _val('interview-input') || _val('text-input');
    if (!text) return;

    const addLine = window.addToTranscript || function (msg) {
      const t = document.getElementById('interview-transcript');
      if (!t) return;
      const d = document.createElement('div');
      d.className = 'line interview-message user';
      d.textContent = msg;
      t.appendChild(d);
      t.scrollTop = t.scrollHeight;
    };

    addLine('You: ' + text);
    _clear('interview-input');
    _clear('text-input');

    const history = alfredHistories.interview;
    history.push({ role: 'user', content: text });
    try {
      const reply = await callAlfred(text, history, 'interview');
      history.push({ role: 'assistant', content: reply });
      addLine('Alfred: ' + reply);
    } catch (err) {
      addLine('Alfred: Connection issue — please try again.');
    }
  };

  // ─── Typing emit ─────────────────────────────────────────────────────────────

  const _typingTimers = {};

  function _emitTyping(roomId, isTyping) {
    if (!socketReady) return;
    socket.emit('chat:typing', { roomId, isTyping });
  }

  function _handleRemoteTyping(containerId, username, isTyping) {
    const id = `typing-${containerId}-${username}`;
    const existing = document.getElementById(id);
    if (!isTyping) { if (existing) existing.remove(); return; }
    if (existing) return;
    const container = document.getElementById(containerId);
    if (!container) return;
    const el = document.createElement('div');
    el.id = id;
    el.style.cssText = 'color:rgba(0,255,204,0.5);font-family:"VT323",monospace;font-size:0.85rem;padding:2px 4px;';
    el.textContent = `${username} is typing…`;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    clearTimeout(_typingTimers[id]);
    _typingTimers[id] = setTimeout(() => { if (el.parentNode) el.remove(); }, 4000);
  }

  function _bindTypingEmit(inputId, roomId) {
    const el = document.getElementById(inputId);
    if (!el || el.__typingBound) return;
    let timer;
    el.addEventListener('input', () => {
      _emitTyping(roomId, true);
      clearTimeout(timer);
      timer = setTimeout(() => _emitTyping(roomId, false), 2000);
    });
    el.__typingBound = true;
  }

  // ─── DOM helpers ─────────────────────────────────────────────────────────────

  function appendMessage(containerId, opts) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.appendChild(_bubble(opts));
    container.scrollTop = container.scrollHeight;
  }

  function prependMessage(containerId, opts) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.insertBefore(_bubble(opts), container.firstChild || null);
  }

  function _bubble({ sender, text, isSelf, isAlfred }) {
    const time   = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const avatar = isAlfred ? '🤖' : isSelf ? '😎' : '👤';
    const el     = document.createElement('div');
    el.className = 'chat-message ' + (isSelf ? 'self' : isAlfred ? 'alfred' : 'other');
    el.innerHTML = `
      <div class="message-avatar">${avatar}</div>
      <div class="message-content">
        <div class="message-header">
          <span class="message-sender">${_esc(sender)}</span>
          <span class="message-time">${time}</span>
        </div>
        <div class="message-text">${_esc(text)}</div>
      </div>`;
    return el;
  }

  function appendSystem(containerId, text) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const el = document.createElement('div');
    el.style.cssText = 'text-align:center;color:rgba(0,255,204,0.4);font-family:"VT323",monospace;font-size:0.85rem;padding:3px 0;';
    el.textContent = text;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
  }

  function showTypingIndicator(containerId, senderName) {
    const container = document.getElementById(containerId);
    if (!container) return () => {};
    const el = document.createElement('div');
    el.className = 'chat-message alfred';
    el.innerHTML = `
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <div class="message-header"><span class="message-sender">${_esc(senderName)}</span></div>
        <div class="message-text" style="letter-spacing:3px">···</div>
      </div>`;
    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
    return () => el.remove();
  }

  function showStatusBar(msg, level) {
    let bar = document.getElementById('chat-status-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'chat-status-bar';
      bar.style.cssText = 'position:fixed;bottom:0;left:0;width:100%;padding:8px 16px;font-family:"VT323",monospace;font-size:1rem;z-index:9999;text-align:center;transition:opacity 0.3s;';
      document.body.appendChild(bar);
    }
    bar.textContent = msg;
    bar.style.background = level === 'error' ? 'rgba(220,38,38,0.9)' : 'rgba(202,138,4,0.9)';
    bar.style.color = '#fff';
    bar.style.opacity = '1';
  }

  function clearStatusBar() {
    const bar = document.getElementById('chat-status-bar');
    if (bar) bar.style.opacity = '0';
  }

  function _val(id)   { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function _clear(id) { const el = document.getElementById(id); if (el) el.value = ''; }
  function _esc(str)  { const d = document.createElement('div'); d.textContent = str; return d.innerHTML; }

  // ─── Enter key bindings ───────────────────────────────────────────────────────

  function _bindEnter(inputId, handler) {
    const el = document.getElementById(inputId);
    if (!el || el.__chatBound) return;
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handler(); }
    });
    el.__chatBound = true;
  }

  // ─── Page change ─────────────────────────────────────────────────────────────

  function onPageChange(pageId) {
    switch (pageId) {
      case 'vibe-room':
        joinVibeRoom();
        _bindEnter('vibe-room-input', window.sendVibeRoomMessage);
        _bindTypingEmit('vibe-room-input', 'main-vibe');
        break;
      case 'watch-room':
        joinWatchRoom();
        _bindEnter('watch-chat-input', window.sendWatchMessage);
        _bindTypingEmit('watch-chat-input', 'watch-room');
        break;
      case 'my-vibe':
        _bindEnter('my-vibe-input', window.sendMyVibeMessage);
        break;
      case 'interview':
        _bindEnter('interview-input', window.sendInterviewMessage);
        _bindEnter('text-input',      window.sendInterviewMessage);
        break;
    }
    _bindEnter('alfred-input',      () => window.sendAlfredMessage());
    _bindEnter('holographic-input', () => window.sendHolographicMessage());
  }

  // ─── Bootstrap ───────────────────────────────────────────────────────────────

  function init() {
    initSocket();

    const _showPage = window.showPage;
    window.showPage = function (pageId) {
      _showPage && _showPage(pageId);
      onPageChange(pageId);
    };

    onPageChange(window.location.hash.slice(1) || 'home');
    console.log('[ChatManager] Ready. User:', USERNAME, '/', USER_ID);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();