# Full Functionality Requirements: index.html backup ↔ Backend

This document maps what the **index.html backup** (main app) expects from the server and what is **missing or mismatched** for full functionality.

---

## 1. API Endpoints

### ✅ Already implemented and compatible

| Frontend (backup) uses | Server | Notes |
|------------------------|--------|--------|
| `GET /api/health` | ✅ | |
| `GET /api/greeting` | ✅ | |
| `POST /api/alfred/chat` | ✅ | See **Alfred chat body** below for body shape. |
| `POST /api/transcribe` | ✅ | Uses `authenticateToken`; backup may need token from `/api/admin/auth/login` (demo). |
| `POST /api/tts` | ✅ | Same auth. |
| `GET /api/rooms` | ✅ | Server has a **bug**: passes `(type, limit, offset)` but `database.getRooms(options)` expects one object. |
| `GET /api/rooms/:roomId/messages` | ✅ | |
| `POST /api/admin/auth/login` | ✅ | For demo token (transcribe/TTS, etc.). |

### ❌ Missing or mismatched

| Frontend (backup) uses | Server | Action required |
|------------------------|--------|------------------|
| **`POST /api/upload-audio`** | ❌ Not present | Backup uploads base64 audio then passes `audioUrl` to `/api/transcribe`. Add endpoint that accepts `audioBase64`, stores or processes it, returns `{ audioUrl }` (or keep base64 flow and have transcribe accept `audioData`). |
| **`POST /api/vibe-recommendations`** | ❌ Different | Server has **`GET /api/vibes/recommendations`** (static list). Backup calls **`POST /api/vibe-recommendations`** with body `{ vibe }` and expects `{ recommendations }` (text). Add `POST /api/vibe-recommendations` that uses Alfred/RAG to return vibe-based movie recommendations. |
| **Alfred chat body** | Partial | Backup sometimes sends **`history`** only (e.g. `{ history: interviewHistory }` or `{ history, context }`) with no top-level `message`. Server expects **`message`** and **`conversationHistory`**. Normalize: accept either `message` + `conversationHistory` **or** `history`; if `history` only, set `message` = last user message and `conversationHistory` = history minus last. |

---

## 2. Alfred Chat Request Body

- **Server (today):** `{ message, conversationHistory = [] }`  
- **Backup sends:**
  - Interview: `{ history: interviewHistory }` or `{ history, context: 'interview' }`
  - Vibe/monitor: `{ history: [ system, user ] }` (no `message`)

**Required:** In `server.js` (or RAG layer), support **both** shapes:

- If `message` is present: use `message` and `conversationHistory` (or `history` as alias for `conversationHistory`).
- If only `history` is present: set `message` = last `role: 'user'` content, `conversationHistory` = all but that last message.

Then pass `(message, conversationHistory)` to `rag.query(message, conversationHistory)`.

---

## 3. Rooms API and Database

- **Backup expects:** `rooms[].id`, `rooms[].name`, `rooms[].type`, `rooms[].participant_count` (optional; backup uses `room.participant_count || 0`).
- **Database:** Returns room rows (no `participant_count`). `getRooms(options)` expects **one object** `{ type, isActive, limit, offset }`.
- **Server bug:** Calls `databaseModule.getRooms(type || 'all', parseInt(limit), parseInt(offset))` (three arguments). That breaks the current `getRooms` API.

**Required:**

1. **Server:** Call `getRooms` with one object, e.g.  
   `getRooms({ type: (type && type !== 'all') ? type : undefined, limit: parseInt(limit) || 20, offset: parseInt(offset) || 0 })`.
2. **Rooms response:** Either:
   - Add `participant_count` in DB (e.g. subquery/count on `room_participants`) and include in room list, or
   - Leave as-is; backup already handles missing `participant_count` with `|| 0`.

---

## 4. Socket.IO (default namespace)

Backup uses **default `io()`** for:

- **Room chat:** `join-room`, `leave-room`, `room-message` → server emits `new-message`, `user-joined`, `user-left`.  
  **Status:** ✅ Handled in `server.js` and in `communication.js` (if handlers are merged/used).
- **Holographic chat:** `send-holographic-message`, `register-holographic-user`; listens for `holographic-message`, `user-joined-holographic`, `user-left-holographic`.  
  **Status:** `communication.js` already has `send-holographic-message` and `register-holographic-user` and emits `holographic-message` and `user-joined-holographic`.  
  **Gap:** On disconnect, server emits `user-left` with `{ userId, username }`. Backup listens for **`user-left-holographic`**. So when a holographic user disconnects, also emit **`user-left-holographic`** with `{ username: socket.holographicUsername, userId: socket.holographicUserId }`.

**Required:** In `communication.js` (or server), on socket `disconnect`, if the socket had registered as holographic user, broadcast **`user-left-holographic`** with that user’s info.

---

## 5. Socket.IO: Voice / WebRTC namespace

Backup uses a **separate namespace** for voice signaling:

- **`io('/voice-signaling')`**  
  Events: `join-room`, `leave-room`, `offer`, `answer`, `ice-candidate`, `speaking-start`, `speaking-stop`; expects `room-participants`, `user-joined`, `user-left`, `offer`, `answer`, `ice-candidate`, `speaking-start`, `speaking-stop`.

**Status:** Server only has the **default** Socket.IO server. There is **no** `/voice-signaling` namespace and no WebRTC signaling handlers.

**Required for voice in Vibe Room:**

- Create a Socket.IO namespace, e.g. `io.of('/voice-signaling')`.
- Implement signaling: `join-room`, `leave-room`, `offer`, `answer`, `ice-candidate`, and optionally `speaking-start` / `speaking-stop`.
- Persist room membership per namespace and broadcast `user-joined` / `user-left` and `room-participants` as the backup expects.

(This is a larger feature; the rest of the app can work without it if voice is deferred.)

---

## 6. Static assets and scripts (backup)

Backup references:

- `/dist/output.css` (Tailwind)
- `js/alfred.js`
- `/js/config.js`
- Fonts (Google Fonts) – external, no change needed

**Required:** Ensure these exist under `public/` (e.g. `public/dist/output.css`, `public/js/alfred.js`, `public/js/config.js`) or adjust paths so the backup loads the same app shell and styles. If you serve the backup as the main entry, ensure `app.get('/')` (or your main route) serves the backup file and that these assets are available.

---

## 7. Auth for transcribe / TTS

Backup gets a token via `POST /api/admin/auth/login` (e.g. demo/demo) and sends `Authorization: Bearer <token>` to `/api/transcribe` and `/api/tts`.  
**Status:** ✅ Server has admin login and both endpoints use `authenticateToken`. For unauthenticated users, either:

- Keep demo login and have backup call it when needed (e.g. before first transcribe), or  
- Add an optional “guest” or anonymous token path for transcribe/TTS if you don’t want to require login.

---

## 8. Summary checklist (backend)

| # | Item | Priority |
|---|------|----------|
| 1 | Add **POST /api/upload-audio** (or make transcribe accept base64 `audioData` and drop upload step) | High |
| 2 | Add **POST /api/vibe-recommendations** (body `{ vibe }`, return `{ recommendations }` using Alfred/RAG) | High |
| 3 | Alfred chat: accept **`history`**-only body and derive `message` + `conversationHistory` | High |
| 4 | Fix **getRooms** call: pass one object `{ type, limit, offset }`; optionally add `participant_count` to room list | Medium |
| 5 | On socket disconnect, emit **user-left-holographic** for registered holographic users | Medium |
| 6 | Add **Socket.IO namespace** `/voice-signaling` and WebRTC signaling handlers (if voice in Vibe Room is required) | Lower (feature) |
| 7 | Ensure **static assets** for backup (`/dist/output.css`, `js/alfred.js`, `/js/config.js`) exist or paths updated | High |

---

## 9. Frontend (backup) quick fixes

- **Vibe recommendations:** Either keep calling `POST /api/vibe-recommendations` after backend is added, or temporarily call `GET /api/vibes/recommendations` and map response to the format the UI expects (e.g. a single `recommendations` string).
- **Interview voice:** If you add `/api/upload-audio`, keep current flow; otherwise change backup to send `audioData` (base64) in `POST /api/transcribe` and remove the upload step.
- **Alfred history:** Once server accepts `history`, no backup change needed for interview/vibe flows.

Once the items above are implemented (and the backup is served as the main app with correct assets), the app should reach full functionality relative to the current server and backup design.
