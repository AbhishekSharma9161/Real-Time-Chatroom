# Real-Time Chatroom with AI Utilities — System Architecture

## 1. High-Level Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │              React + TypeScript (Vite)              │   │
│   │                                                     │   │
│   │  JoinScreen  │  ChatRoom  │  SummaryPanel  │Search  │   │
│   └──────────────┬──────────────────────┬───────────────┘   │
│                  │  Socket.io Client    │  HTTP (fetch)      │
└──────────────────┼──────────────────────┼───────────────────┘
                   │  ws / wss            │  HTTPS
┌──────────────────┼──────────────────────┼───────────────────┐
│                  │    Node.js + Express + Socket.io          │
│                  │                      │                    │
│   ┌──────────────▼──────────┐  ┌────────▼─────────────────┐ │
│   │    Socket.io Server     │  │    REST API Handlers     │ │
│   │  - join / leave         │  │  POST /api/ai/summary    │ │
│   │  - message broadcast    │  │  POST /api/ai/search     │ │
│   │  - history emit         │  └────────┬─────────────────┘ │
│   │  - user count sync      │           │                    │
│   └──────────┬──────────────┘           │                    │
│              │                          │                    │
│   ┌──────────▼──────────────────────────▼─────────────────┐ │
│   │                   Service Layer                        │ │
│   │   MessageService  │  UserService  │  AIService        │ │
│   └──────────┬─────────────────────────────────┬──────────┘ │
│              │                                 │            │
│   ┌──────────▼──────────┐           ┌──────────▼──────────┐ │
│   │   Prisma ORM        │           │  Vercel AI SDK      │ │
│   └──────────┬──────────┘           └──────────┬──────────┘ │
│              │                                 │            │
└──────────────┼─────────────────────────────────┼────────────┘
               │                                 │
      ┌────────▼────────┐               ┌────────▼────────┐
      │   PostgreSQL    │               │   OpenAI API    │
      └─────────────────┘               └─────────────────┘
```

---

## 2. Monorepo Structure

```
/
├── client/                    # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── JoinScreen.tsx
│   │   │   ├── ChatRoom.tsx
│   │   │   ├── MessageList.tsx
│   │   │   ├── MessageItem.tsx
│   │   │   ├── MessageInput.tsx
│   │   │   ├── UserCount.tsx
│   │   │   ├── SummaryPanel.tsx
│   │   │   └── SearchPanel.tsx
│   │   ├── hooks/
│   │   │   ├── useSocket.ts
│   │   │   ├── useChatHistory.ts
│   │   │   ├── useAISummary.ts
│   │   │   └── useSearch.ts
│   │   ├── lib/
│   │   │   ├── socket.ts          # Socket.io client singleton
│   │   │   └── api.ts             # fetch wrappers for REST endpoints
│   │   ├── types/
│   │   │   └── index.ts           # Shared type definitions (client copy)
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── tailwind.config.ts
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── .env.example
│   └── package.json
│
├── server/                    # Node.js + Express backend
│   ├── src/
│   │   ├── routes/
│   │   │   └── ai.ts              # Express router: /api/ai/*
│   │   ├── services/
│   │   │   ├── messageService.ts
│   │   │   ├── userService.ts
│   │   │   └── aiService.ts
│   │   ├── socket/
│   │   │   ├── index.ts           # Socket.io setup & event registration
│   │   │   └── handlers.ts        # Individual socket event handlers
│   │   ├── lib/
│   │   │   ├── prisma.ts          # Prisma client singleton
│   │   │   └── openai.ts          # Vercel AI SDK / OpenAI client setup
│   │   ├── types/
│   │   │   └── index.ts           # Shared type definitions (server copy)
│   │   ├── middleware/
│   │   │   ├── errorHandler.ts
│   │   │   └── sanitize.ts
│   │   └── index.ts               # App entry point
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── tsconfig.json
│   ├── .env.example
│   └── package.json
│
├── package.json               # Root: workspaces + concurrently scripts
└── README.md
```

---

## 3. Database Schema

### 3.1 Prisma Schema (`server/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Message {
  id        String   @id @default(uuid())
  nickname  String   @db.VarChar(32)
  text      String   @db.VarChar(2000)
  type      MessageType @default(USER)
  createdAt DateTime @default(now())

  @@index([createdAt])
}

enum MessageType {
  USER    // Regular chat message
  SYSTEM  // Join/leave notifications
}
```

### 3.2 Design Notes

- `id` uses UUID v4 to allow safe client-side deduplication.
- `createdAt` is indexed for fast ORDER BY queries when loading history.
- `type` distinguishes user messages from system events; AI summaries are never stored.
- No foreign key to a users table — nicknames are ephemeral.

---

## 4. Backend Architecture

### 4.1 Entry Point (`server/src/index.ts`)

Responsibilities:
1. Load environment variables (`dotenv`).
2. Create Express app and attach middleware (CORS, JSON parser, sanitize).
3. Create HTTP server from Express app.
4. Attach Socket.io to the HTTP server.
5. Register REST routes under `/api`.
6. Start listening on `PORT` (default 4000).
7. On startup, verify database connectivity (`prisma.$connect()`).

### 4.2 Socket.io Layer (`server/src/socket/`)

**`index.ts`** — Initialises the `Server` instance with CORS config and registers a `connection` listener.

**`handlers.ts`** — Contains handler functions, each accepting `(io, socket, userMap)`:

| Handler | Event listened | Behaviour |
|---------|---------------|-----------|
| `handleJoin` | `chat:join` | Validate nickname; add to userMap; emit `chat:history`; broadcast `chat:system`; broadcast `chat:user_count` |
| `handleMessage` | `chat:message` | Validate text; save to DB; broadcast `chat:message` to all |
| `handleDisconnect` | `disconnect` | Remove from userMap; broadcast `chat:system`; broadcast `chat:user_count` |

**Active user map** — A plain `Map<socketId, nickname>` held in memory on the server process. This is sufficient for a single-server deployment.

### 4.3 Service Layer

#### `MessageService`

```typescript
getHistory(limit: number): Promise<Message[]>
// SELECT last `limit` rows ORDER BY createdAt ASC

saveMessage(nickname: string, text: string, type: MessageType): Promise<Message>
// INSERT and return full record

getMessagesForAI(limit: number): Promise<Pick<Message, 'nickname' | 'text' | 'createdAt'>[]>
// Fetches last `limit` messages for AI context (lean projection)

searchMessages(query: string, limit?: number): Promise<Message[]>
// Fetches last N messages to pass as context to LLM search
```

#### `UserService`

```typescript
isNicknameTaken(nickname: string, userMap: Map<string, string>): boolean
sanitizeNickname(raw: string): string
```

#### `AIService`

```typescript
streamSummary(messages: MessageContext[]): ReadableStream
// Calls OpenAI via Vercel AI SDK streamText(); returns a stream

searchMessages(query: string, messages: MessageContext[]): Promise<SearchResult[]>
// Calls OpenAI via generateObject() with structured output schema
```

### 4.4 REST API Layer (`server/src/routes/ai.ts`)

Two endpoints mounted at `/api/ai`:

**`POST /api/ai/summary`**
- Fetches last 20–30 messages from DB.
- Calls `AIService.streamSummary()`.
- Pipes the Vercel AI SDK `ReadableStream` directly to the HTTP response with `Content-Type: text/event-stream`.
- The client consumes the stream via the Fetch API.

**`POST /api/ai/search`**
- Accepts `{ query: string }` in request body.
- Fetches up to 200 recent messages from DB as context.
- Calls `AIService.searchMessages()`.
- Returns `{ results: SearchResult[] }` as JSON.

### 4.5 Error Handling

- A global Express error handler middleware catches all thrown errors and returns structured JSON responses.
- Socket handlers use try/catch; on error they emit `chat:error` to the originating socket only.
- AI errors are caught in the service layer; the route handler or socket handler emits the appropriate error to the client.
- Unhandled rejections at process level are logged but do not crash the server (using `process.on('unhandledRejection', ...)`).

---

## 5. Frontend Architecture

### 5.1 Application State

State is managed with React's built-in `useState` / `useReducer` and custom hooks. No global state library is required given the app's scope.

| State | Location | Description |
|-------|----------|-------------|
| `nickname` | `App.tsx` | Null until joined; drives JoinScreen vs ChatRoom render |
| `messages` | `useChatHistory` | Array of `Message` objects; appended on new events |
| `userCount` | `useSocket` | Updated on `chat:user_count` events |
| `connectionStatus` | `useSocket` | `connected \| reconnecting \| disconnected` |
| `summaryText` | `useAISummary` | Streamed summary string |
| `summaryLoading` | `useAISummary` | Boolean |
| `searchResults` | `useSearch` | Array of `SearchResult` |
| `searchLoading` | `useSearch` | Boolean |

### 5.2 Socket Client (`client/src/lib/socket.ts`)

- Exports a **singleton** Socket.io client instance.
- Created with `io(SERVER_URL, { autoConnect: false })`.
- `autoConnect: false` — connection is initiated explicitly after the user provides a valid nickname, preventing premature socket connection.
- Reconnection options: `reconnection: true`, `reconnectionAttempts: 10`, `reconnectionDelay: 1000`, `reconnectionDelayMax: 10000`.

### 5.3 Custom Hooks

#### `useSocket(nickname)`
- Connects the socket when `nickname` is provided.
- Registers listeners for `chat:message`, `chat:system`, `chat:user_count`, `connect`, `disconnect`, `reconnect`.
- Returns `{ connectionStatus, userCount, emit }`.
- Cleans up all listeners on unmount via the returned cleanup function in `useEffect`.

#### `useChatHistory(socket)`
- Listens for `chat:history` (initial batch) and `chat:message` (individual new messages).
- Maintains the `messages` array in state.
- Exposes `messages` and an `addMessage` helper.

#### `useAISummary()`
- Exposes `{ summaryText, isLoading, error, fetchSummary, clearSummary }`.
- `fetchSummary()` calls `POST /api/ai/summary` and reads the `ReadableStream` response using a `while` loop over `reader.read()`, appending chunks to `summaryText`.
- Stores an `AbortController` ref; calls `abort()` on unmount to cancel in-flight requests.

#### `useSearch()`
- Exposes `{ results, isLoading, error, search, clearResults }`.
- `search(query)` calls `POST /api/ai/search` and sets `results`.

### 5.4 Component Hierarchy

```
App
├── JoinScreen          (shown when nickname is null)
└── ChatRoom            (shown when nickname is set)
    ├── ChatHeader
    │   └── UserCount
    ├── MessageList
    │   └── MessageItem (×N)
    ├── MessageInput
    ├── SummaryPanel    (collapsible panel / modal)
    └── SearchPanel     (collapsible panel / modal)
```

### 5.5 Auto-Scroll Behaviour

`MessageList` uses a `useEffect` that watches `messages.length`. It calls `scrollIntoView({ behavior: 'smooth' })` on the last message ref, **unless** a `userScrolledUp` flag is set. This flag is set by an `onScroll` handler when the user scrolls more than a threshold (e.g., 100 px) from the bottom, and cleared when they scroll back to the bottom.

---

## 6. AI Integration Details

### 6.1 Vercel AI SDK Usage

The Vercel AI SDK is used server-side only. Two SDK functions are used:

| SDK Function | Use Case |
|-------------|----------|
| `streamText()` | Summary — streams tokens back via HTTP SSE |
| `generateObject()` | Search — returns a structured JSON array of results |

### 6.2 Summary Prompt Design

```
System: You are a helpful assistant that summarises chat conversations.
        Be concise. Use bullet points. Focus on the main topics discussed.

User:   Here are the most recent messages from the chat:
        <formatted message list>
        Please provide a concise summary of the main topics and key points.
```

Messages are formatted as:
```
[HH:MM] <nickname>: <text>
```

### 6.3 Search Prompt Design

```
System: You are a search assistant. Given a list of chat messages and a
        search query, identify the messages most relevant to the query.
        Return results ranked by relevance.

User:   Search query: "<query>"

        Messages (as JSON array):
        <serialised message array>

        Return the IDs of the most relevant messages (up to 10), ranked
        by relevance, with a brief explanation for each match.
```

The `generateObject()` call uses a Zod schema for structured output:

```typescript
z.object({
  results: z.array(z.object({
    id: z.string(),
    relevanceScore: z.number().min(0).max(1),
    explanation: z.string(),
  }))
})
```

After getting the IDs back, the server joins them with the full message records from the DB query to return complete message data to the client.

### 6.4 Stream Abort on Disconnect

In `POST /api/ai/summary`, the Express handler listens for `req.on('close', ...)`. When the client disconnects, it calls `abortController.abort()` which is passed as the `abortSignal` option to `streamText()`.

---

## 7. Data Flow Diagrams

### 7.1 User Join Flow

```
Client                        Server                       Database
  │                              │                              │
  │──── socket.emit(chat:join) ──►│                              │
  │     { nickname }             │                              │
  │                              │── validate nickname ─────────│
  │                              │── save system message ──────►│
  │                              │◄─ message record ────────────│
  │                              │── getHistory(50) ───────────►│
  │                              │◄─ messages[] ────────────────│
  │◄─── chat:error (if dup) ─────│                              │
  │◄─── chat:history ────────────│                              │
  │◄─── chat:system (broadcast) ─│ (to ALL clients)             │
  │◄─── chat:user_count ─────────│ (to ALL clients)             │
```

### 7.2 Message Send Flow

```
Client                        Server                       Database
  │                              │                              │
  │──── chat:message ───────────►│                              │
  │     { text }                 │── validate ─────────────────►│
  │                              │── saveMessage() ────────────►│
  │                              │◄─ message record ────────────│
  │◄─── chat:message (broadcast)─│ (to ALL clients)             │
```

### 7.3 AI Summary Flow

```
Client                        Server                      OpenAI
  │                              │                              │
  │──── POST /api/ai/summary ───►│                              │
  │                              │── getMessagesForAI(25) ─────►│ (DB)
  │                              │◄─ messages[] ────────────────│
  │                              │── streamText(prompt) ───────►│
  │                              │◄─ token stream ──────────────│
  │◄─── SSE chunk ───────────────│                              │
  │◄─── SSE chunk ───────────────│                              │
  │◄─── SSE [DONE] ──────────────│                              │
```

### 7.4 Search Flow

```
Client                        Server                      OpenAI
  │                              │                              │
  │──── POST /api/ai/search ────►│                              │
  │     { query }                │── getMessagesForSearch() ───►│ (DB)
  │                              │◄─ messages[] ────────────────│
  │                              │── generateObject(prompt) ───►│
  │                              │◄─ { results: [{id,...}] } ───│
  │                              │── enrich with DB records ────│
  │◄─── { results: Message[] } ──│                              │
```

---

## 8. Environment Variables

### Server (`.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string |
| `OPENAI_API_KEY` | ✅ | — | OpenAI secret key |
| `PORT` | ❌ | `4000` | HTTP server port |
| `CLIENT_ORIGIN` | ❌ | `http://localhost:5173` | Allowed CORS origin |
| `AI_MODEL` | ❌ | `gpt-4o-mini` | OpenAI model name |
| `HISTORY_LIMIT` | ❌ | `50` | Messages loaded on join |
| `SUMMARY_MESSAGE_COUNT` | ❌ | `25` | Messages sent to summary AI |
| `SEARCH_MESSAGE_COUNT` | ❌ | `200` | Messages sent as search context |

### Client (`.env`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `VITE_SERVER_URL` | ❌ | `http://localhost:4000` | Backend base URL |

---

## 9. Key Technical Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| State management | React hooks only | App state is simple; Redux/Zustand would add unnecessary complexity |
| AI transport for summary | HTTP SSE (not Socket.io) | Vercel AI SDK's `pipeDataStreamToResponse` integrates cleanly with Express HTTP responses; avoids large binary payloads over WebSocket |
| AI search response format | REST JSON (not streaming) | Search returns a bounded result set; streaming offers no UX benefit here |
| User identity | In-memory Map | Nicknames are session-scoped; persisting them would add complexity with no benefit |
| Message persistence | PostgreSQL | Reliable, queryable; overkill alternatives (Redis, SQLite) ruled out |
| ORM | Prisma | Type-safe queries, migration support, good DX with TypeScript |
| Monorepo tooling | npm workspaces | Lightweight; no need for Turborepo/Nx at this scale |
