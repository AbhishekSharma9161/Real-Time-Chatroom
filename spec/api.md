# Real-Time Chatroom with AI Utilities — API Reference

## 1. Overview

The server exposes two communication interfaces:

1. **Socket.io WebSocket interface** — real-time bidirectional events for chat.
2. **REST HTTP interface** — request/response endpoints for AI-powered features.

Base URL (development): `http://localhost:4000`  
WebSocket URL (development): `ws://localhost:4000`

---

## 2. Shared Types

These TypeScript types are used in both the socket and REST interfaces. They should be defined in a shared `types/index.ts` within each package (or extracted to a shared package if desired).

```typescript
// A persisted chat message
interface Message {
  id: string;            // UUID v4
  nickname: string;      // Author's nickname (1–32 chars)
  text: string;          // Message body (1–2000 chars)
  type: 'USER' | 'SYSTEM';
  createdAt: string;     // ISO 8601 UTC timestamp
}

// Payload emitted with chat:join
interface JoinPayload {
  nickname: string;
}

// Payload emitted with chat:message (client → server)
interface SendMessagePayload {
  text: string;
}

// Payload emitted with chat:user_count
interface UserCountPayload {
  count: number;
}

// Error emitted back to the originating socket
interface ChatError {
  code: ErrorCode;
  message: string;
}

type ErrorCode =
  | 'NICKNAME_TAKEN'
  | 'NICKNAME_INVALID'
  | 'MESSAGE_EMPTY'
  | 'MESSAGE_TOO_LONG'
  | 'NOT_JOINED'
  | 'SERVER_ERROR';

// AI search result item
interface SearchResult {
  message: Message;
  relevanceScore: number;   // 0.0–1.0
  explanation: string;      // Why this message matched
}
```

---

## 3. Socket.io Events

### Connection

The Socket.io client should connect to the server root namespace (`/`).

```typescript
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000', {
  autoConnect: false,        // Connect only after nickname entry
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 10000,
});
```

---

### 3.1 Client → Server Events

#### `chat:join`

Emitted once after the socket connects, to register the user's nickname.

**Payload:**
```typescript
interface JoinPayload {
  nickname: string;  // 1–32 printable characters, trimmed
}
```

**Example:**
```typescript
socket.emit('chat:join', { nickname: 'alice' });
```

**Server behaviour:**
1. Trim and validate `nickname`.
2. Check for duplicate in the active user map.
3. On failure: emit `chat:error` to this socket only; do **not** register the user.
4. On success:
   - Add `socketId → nickname` to the user map.
   - Load the last `HISTORY_LIMIT` messages from the database.
   - Emit `chat:history` to this socket only.
   - Save and broadcast a `SYSTEM` message: `"<nickname> has joined the room"`.
   - Broadcast `chat:user_count` to all connected clients.

**Error responses (via `chat:error`):**

| Code | Condition |
|------|-----------|
| `NICKNAME_TAKEN` | Nickname already in use by another connected socket |
| `NICKNAME_INVALID` | Empty, too long (>32 chars), or contains invalid characters |

---

#### `chat:message`

Emitted by the client to send a new chat message.

**Payload:**
```typescript
interface SendMessagePayload {
  text: string;  // 1–2000 characters
}
```

**Prerequisite:** The socket must have successfully joined (`chat:join` must have been acknowledged). If not joined, the server emits `chat:error` with code `NOT_JOINED`.

**Example:**
```typescript
socket.emit('chat:message', { text: 'Hello everyone!' });
```

**Server behaviour:**
1. Validate the socket is in the user map.
2. Validate `text` (not empty, ≤ 2000 chars).
3. Save the message to the database.
4. Broadcast the persisted `Message` object to **all** connected clients via `chat:message`.

**Error responses (via `chat:error`):**

| Code | Condition |
|------|-----------|
| `NOT_JOINED` | Socket has not completed `chat:join` |
| `MESSAGE_EMPTY` | `text` is empty or whitespace only |
| `MESSAGE_TOO_LONG` | `text` exceeds 2000 characters |

---

### 3.2 Server → Client Events

#### `chat:history`

Emitted **only to the joining socket** immediately after a successful `chat:join`.

**Payload:**
```typescript
interface HistoryPayload {
  messages: Message[];  // Last N messages, ordered oldest → newest
}
```

**Example listener:**
```typescript
socket.on('chat:history', ({ messages }) => {
  // Populate initial message list
});
```

---

#### `chat:message`

Broadcast to **all** connected clients when a new user message is saved.

**Payload:** `Message` (full object)

```typescript
socket.on('chat:message', (message: Message) => {
  // Append to message list
});
```

---

#### `chat:system`

Broadcast to **all** connected clients when a user joins or leaves.

**Payload:** `Message` (with `type: 'SYSTEM'`)

```typescript
socket.on('chat:system', (message: Message) => {
  // Display system notification in chat
});
```

**System message text formats:**
- Join: `"<nickname> has joined the room"`
- Leave: `"<nickname> has left the room"`

---

#### `chat:user_count`

Broadcast to **all** connected clients whenever the count of connected, joined users changes.

**Payload:**
```typescript
interface UserCountPayload {
  count: number;
}
```

```typescript
socket.on('chat:user_count', ({ count }) => {
  // Update "N online" indicator
});
```

---

#### `chat:error`

Emitted to the **originating socket only** when a socket event fails validation or encounters a server error.

**Payload:**
```typescript
interface ChatError {
  code: ErrorCode;
  message: string;  // Human-readable description
}
```

**Example:**
```typescript
socket.on('chat:error', ({ code, message }) => {
  // Display error to user (e.g., "Nickname already taken")
});
```

---

### 3.3 Socket Lifecycle Summary

```
CLIENT CONNECTS
     │
     ├─► emit chat:join { nickname }
     │        │
     │        ├─ [valid]   ──► receive chat:history
     │        │                receive chat:system (join broadcast)
     │        │                receive chat:user_count (all clients)
     │        │
     │        └─ [invalid] ──► receive chat:error
     │
     ├─► emit chat:message { text }
     │        │
     │        ├─ [valid]   ──► all clients receive chat:message
     │        └─ [invalid] ──► receive chat:error
     │
CLIENT DISCONNECTS
     │
     └─► server broadcasts chat:system (leave)
         server broadcasts chat:user_count
```

---

## 4. REST API

All REST endpoints are prefixed with `/api`.  
`Content-Type: application/json` is required for request bodies.  
Errors follow a standard format (see section 4.3).

---

### 4.1 `POST /api/ai/summary`

Generates a streaming AI summary of the most recent chat messages.

**Request**

```http
POST /api/ai/summary HTTP/1.1
Content-Type: application/json
```

No request body is required. The server determines the message window from `SUMMARY_MESSAGE_COUNT` (default: 25).

**Response — success**

```http
HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

The response body is a **Server-Sent Events (SSE)** stream in Vercel AI SDK data stream format. Each chunk is a text/delta token.

**Client-side consumption:**

```typescript
async function fetchSummary(signal: AbortSignal): Promise<void> {
  const response = await fetch('/api/ai/summary', {
    method: 'POST',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Summary failed: ${response.status}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    // Parse Vercel AI SDK data stream format and append to summaryText
    appendToSummary(chunk);
  }
}
```

**Stream format (Vercel AI SDK data stream protocol):**

Each line is a prefixed string. Text delta lines have the prefix `0:`:

```
0:"Here are"
0:" the main"
0:" topics discussed:"
0:"\n- Topic 1"
...
d:{"finishReason":"stop","usage":{"promptTokens":150,"completionTokens":80}}
```

The client should strip the `0:` prefix and JSON-parse the value to get the text token.

**Response — client disconnects mid-stream**

The server detects `req.on('close')` and aborts the OpenAI stream. No error is returned.

**Response — AI error**

```http
HTTP/1.1 502 Bad Gateway
Content-Type: application/json

{
  "error": {
    "code": "AI_ERROR",
    "message": "The AI service is temporarily unavailable. Please try again."
  }
}
```

**Response — no messages available**

```http
HTTP/1.1 200 OK
Content-Type: text/event-stream

0:"There are no messages to summarise yet."
d:{"finishReason":"stop"}
```

---

### 4.2 `POST /api/ai/search`

Performs a natural-language search over chat history using an LLM.

**Request**

```http
POST /api/ai/search HTTP/1.1
Content-Type: application/json

{
  "query": "messages about the project deadline"
}
```

**Request body schema:**

```typescript
interface SearchRequest {
  query: string;  // 1–500 characters, required
}
```

**Validation errors:**

| Condition | Status | Code |
|-----------|--------|------|
| `query` missing or empty | 400 | `QUERY_REQUIRED` |
| `query` exceeds 500 chars | 400 | `QUERY_TOO_LONG` |

**Response — success**

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "results": [
    {
      "message": {
        "id": "3f7e1a2b-...",
        "nickname": "bob",
        "text": "We need to finish the API docs by Friday.",
        "type": "USER",
        "createdAt": "2024-11-15T14:32:00.000Z"
      },
      "relevanceScore": 0.95,
      "explanation": "Directly mentions a project deadline (Friday)."
    },
    {
      "message": {
        "id": "8c4d9f3a-...",
        "nickname": "carol",
        "text": "Can we push the deadline to next week?",
        "type": "USER",
        "createdAt": "2024-11-15T14:35:00.000Z"
      },
      "relevanceScore": 0.87,
      "explanation": "Asks about moving the deadline."
    }
  ]
}
```

**Response body schema:**

```typescript
interface SearchResponse {
  results: SearchResult[];  // 0–10 items, ordered by relevanceScore desc
}

interface SearchResult {
  message: Message;
  relevanceScore: number;    // 0.0–1.0
  explanation: string;       // LLM-generated reason for match
}
```

**Response — no relevant results found**

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "results": []
}
```

**Response — AI error**

```http
HTTP/1.1 502 Bad Gateway
Content-Type: application/json

{
  "error": {
    "code": "AI_ERROR",
    "message": "The AI service is temporarily unavailable. Please try again."
  }
}
```

---

### 4.3 Error Response Format

All REST error responses use the following structure:

```typescript
interface ErrorResponse {
  error: {
    code: string;        // Machine-readable error code
    message: string;     // Human-readable description
    details?: unknown;   // Optional structured details (e.g., validation errors)
  };
}
```

**Standard HTTP status codes used:**

| Status | Meaning |
|--------|---------|
| 200 | Success |
| 400 | Client error — invalid request body |
| 404 | Resource not found |
| 429 | Rate limited by OpenAI |
| 500 | Unexpected server error |
| 502 | Bad Gateway — AI provider error |

**Standard error codes:**

| Code | Status | Description |
|------|--------|-------------|
| `QUERY_REQUIRED` | 400 | Search query is missing or empty |
| `QUERY_TOO_LONG` | 400 | Search query exceeds 500 characters |
| `AI_ERROR` | 502 | OpenAI API returned an error |
| `AI_RATE_LIMITED` | 429 | OpenAI rate limit hit |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

## 5. CORS Configuration

In development, the server allows the Vite dev server origin:

```
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
```

In production, `CLIENT_ORIGIN` environment variable overrides the allowed origin.

Socket.io CORS is configured identically via the `cors` option in the `Server` constructor.

---

## 6. Rate Limiting (Recommended)

To protect the AI endpoints from abuse, consider adding express-rate-limit in production:

```
POST /api/ai/summary  — 5 requests per minute per IP
POST /api/ai/search   — 10 requests per minute per IP
```

This is not required for the initial implementation but is noted as a recommended hardening step.

---

## 7. Event Sequence Examples

### 7.1 Complete User Session

```
[socket connects]

CLIENT ──► chat:join { nickname: "alice" }
SERVER ──► chat:history { messages: [...last 50...] }   (to alice only)
SERVER ──► chat:system { text: "alice has joined..." }  (to all)
SERVER ──► chat:user_count { count: 3 }                 (to all)

CLIENT ──► chat:message { text: "Hey everyone!" }
SERVER ──► chat:message { id, nickname, text, ... }     (to all)

CLIENT ──► POST /api/ai/summary
SERVER ──► 200 SSE stream of summary tokens

CLIENT ──► POST /api/ai/search { query: "..." }
SERVER ──► 200 JSON { results: [...] }

[socket disconnects]
SERVER ──► chat:system { text: "alice has left..." }    (to all)
SERVER ──► chat:user_count { count: 2 }                 (to all)
```

### 7.2 Duplicate Nickname Rejection

```
CLIENT ──► chat:join { nickname: "bob" }
SERVER ──► chat:error { code: "NICKNAME_TAKEN", message: "..." }  (to this socket only)

[client prompts user to choose a different nickname]

CLIENT ──► chat:join { nickname: "bob_2" }
SERVER ──► chat:history { ... }
SERVER ──► chat:system { text: "bob_2 has joined..." }
SERVER ──► chat:user_count { count: N }
```

### 7.3 Reconnection Flow

```
[network drops]
CLIENT connection status → "reconnecting"
[Socket.io auto-reconnects with exponential backoff]

[socket reconnects]
CLIENT ──► chat:join { nickname: "alice" }   (re-sent by client on reconnect)
SERVER ──► chat:history { messages: [...] }  (fresh history load)
SERVER ──► chat:system { text: "alice has joined..." }
```

---

## 8. Implementation Notes

### 8.1 Message ID Deduplication

Because the client receives `chat:history` on join and `chat:message` events in real-time, there is a potential for duplicate messages if a message was saved just as the user joined. The client should deduplicate by `message.id` when merging history with live events.

### 8.2 Streaming Response Parsing

The Vercel AI SDK data stream format requires the client to handle multiple line types. A minimal parser:

```typescript
function parseDataStreamChunk(raw: string): string {
  const lines = raw.split('\n').filter(Boolean);
  let text = '';
  for (const line of lines) {
    if (line.startsWith('0:')) {
      try {
        text += JSON.parse(line.slice(2));
      } catch {
        // skip malformed line
      }
    }
    // Ignore 'd:' (finish) and other prefixes
  }
  return text;
}
```

### 8.3 Socket Event Naming Conventions

All application events are namespaced with `chat:` to distinguish them from Socket.io built-in events (`connect`, `disconnect`, `error`).

### 8.4 Timestamps

All timestamps are stored and transmitted as UTC ISO 8601 strings. The client is responsible for converting to local time for display.

```typescript
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
```
