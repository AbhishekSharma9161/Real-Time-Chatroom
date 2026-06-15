# ProdiOS Chat — Real-Time Chatroom with AI Utilities

A full-stack real-time chat application where multiple users can join a shared room, exchange messages, and use AI-powered tools to summarise and search conversation history.

![Chat UI](https://img.shields.io/badge/React-18-61DAFB?logo=react) ![Node](https://img.shields.io/badge/Node.js-TypeScript-339933?logo=node.js) ![Socket.io](https://img.shields.io/badge/Socket.io-4-black?logo=socket.io) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-3ECF8E?logo=supabase)

---

## Features

- **Nickname-based join** — no accounts or passwords required
- **Real-time messaging** — instant broadcast to all connected users via Socket.io
- **Persistent chat history** — messages stored in PostgreSQL (Supabase); new joiners see the last 50 messages
- **AI Summary** — streaming GPT-powered summary of the last 25 messages
- **Natural language search** — ask "Who mentioned coffee?" and get ranked, relevant results
- **Responsive UI** — works on mobile and desktop
- **Graceful reconnection** — automatic reconnect with exponential backoff

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS |
| Realtime | Socket.io (client + server) |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL via Supabase |
| ORM | Prisma |
| AI | OpenAI GPT-4o-mini via Vercel AI SDK |

---

## Project Structure

```
/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # JoinScreen, ChatRoom, MessageList, SummaryPanel, SearchPanel…
│   │   ├── hooks/           # useSocket, useChatHistory, useAISummary, useSearch
│   │   ├── lib/             # socket.ts (singleton), api.ts (fetch helpers)
│   │   └── types/           # Shared TypeScript types
│   └── package.json
│
├── server/                  # Node.js + Express backend
│   ├── src/
│   │   ├── socket/          # Socket.io setup and event handlers
│   │   ├── routes/          # POST /api/ai/summary, POST /api/ai/search
│   │   ├── services/        # messageService, aiService
│   │   ├── middleware/      # errorHandler
│   │   └── lib/             # prisma.ts, openai.ts
│   ├── prisma/
│   │   └── schema.prisma    # Message model + MessageType enum
│   └── package.json
│
├── package.json             # Root workspace + concurrently dev script
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)
- An [OpenAI API key](https://platform.openai.com/api-keys) with available credits

### 1. Clone and install

```bash
git clone https://github.com/your-username/realtime-chatroom.git
cd realtime-chatroom
npm install
```

### 2. Configure the server

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and fill in:

```env
# Supabase — Settings → Database → Connection string
DATABASE_URL="postgresql://postgres.YOUR_REF:PASSWORD@aws-X-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.YOUR_REF:PASSWORD@aws-X-REGION.pooler.supabase.com:5432/postgres"

# OpenAI
OPENAI_API_KEY="sk-..."
```

### 3. Run the database migration

```bash
cd server
npx prisma migrate dev --name init
cd ..
```

This creates the `Message` table in your Supabase database.

### 4. Start the dev server

```bash
npm run dev
```

- Frontend: [http://localhost:5173](http://localhost:5173)
- Backend: [http://localhost:4000](http://localhost:4000)

---

## Environment Variables

### `server/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | Supabase transaction-mode pooler URL (port 6543) |
| `DIRECT_URL` | ✅ | Supabase direct URL for migrations (port 5432) |
| `OPENAI_API_KEY` | ✅ | OpenAI secret key |
| `PORT` | ❌ | Server port (default: `4000`) |
| `CLIENT_ORIGIN` | ❌ | Allowed CORS origin (default: `http://localhost:5173`) |
| `AI_MODEL` | ❌ | OpenAI model (default: `gpt-4o-mini`) |
| `HISTORY_LIMIT` | ❌ | Messages loaded on join (default: `50`) |
| `SUMMARY_MESSAGE_COUNT` | ❌ | Messages sent to summary AI (default: `25`) |
| `SEARCH_MESSAGE_COUNT` | ❌ | Messages used as search context (default: `200`) |

### `client/.env` (optional)

| Variable | Description |
|----------|-------------|
| `VITE_SERVER_URL` | Backend URL — only needed if not using the Vite proxy (default: proxied to `localhost:4000`) |

---

## Architecture

```
Browser (React)
    │  Socket.io (ws)          │  HTTP fetch
    ▼                          ▼
Node.js + Express + Socket.io
    │                          │
    ▼                          ▼
Prisma ORM               Vercel AI SDK
    │                          │
    ▼                          ▼
PostgreSQL (Supabase)     OpenAI API
```

---

## Socket Connection Management & Cleanup

The Socket.io client is created as a **singleton** (`client/src/lib/socket.ts`) with `autoConnect: false` — the connection is only initiated after the user submits a valid nickname. This prevents premature connections on page load.

All socket event listeners are registered inside `useEffect` hooks and explicitly removed in the cleanup function via `socket.off(...)`. This prevents duplicate event handlers on React StrictMode double-invocations and during hot-module replacement in development.

The server maintains an in-memory `Map<socketId, nickname>` for active users. On disconnect, the entry is removed, a system message is broadcast, and the user count is updated to all remaining clients.

Reconnection is handled automatically by Socket.io with exponential backoff (up to 10 attempts, max 10s delay). On reconnect, the client re-emits `chat:join` and receives a fresh history payload.

---

## State Management

React's built-in `useState` and custom hooks are used throughout — no external state library is needed at this scale.

| State | Hook / Location | Description |
|-------|----------------|-------------|
| `nickname` / `hasJoined` | `App.tsx` | Controls JoinScreen vs ChatRoom render |
| `messages` | `useChatHistory` | Appended on `chat:message` and `chat:system` events |
| `connectionStatus` | `useSocket` | `connecting / connected / reconnecting / disconnected` |
| `userCount` | `useSocket` | Updated on every `chat:user_count` event |
| `summaryText` | `useAISummary` | Accumulated from the streaming response chunks |
| `results` | `useSearch` | Array of `SearchResult` from the AI search endpoint |

---

## AI Prompt Design

### Summary (`POST /api/ai/summary`)

Uses `streamText()` from the Vercel AI SDK. The last 25 user messages are formatted as `[HH:MM] nickname: text` and passed to the model.

```
System: You are a helpful assistant that summarises chat conversations.
        Be concise. Use bullet points. Focus on the main topics discussed.

User:   Here are the most recent messages from the chat:
        [14:32] alice: Has anyone reviewed the PR yet?
        [14:33] bob: Just left some comments…
        …
        Please provide a concise summary of the main topics and key points.
```

The response streams back token-by-token via plain HTTP chunked transfer. The client reads the `ReadableStream` and appends chunks to state progressively.

### Search (`POST /api/ai/search`)

Uses `generateObject()` with a Zod schema for structured output. Up to 200 recent messages are serialised as JSON and passed alongside the user's natural language query.

```
System: You are a search assistant. Identify messages most relevant to the query.
        Return results ranked by relevance. Only include genuinely relevant messages.

User:   Search query: "Who mentioned coffee?"
        Messages: [ { id, nickname, text, time }, … ]
        Return IDs with relevance scores (0.0–1.0) and explanations.
```

The LLM returns structured JSON `{ results: [{ id, relevanceScore, explanation }] }`. The server enriches these with full message data from the in-memory context and returns them ranked by score.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both client and server concurrently |
| `npm run build` | Build both packages for production |
| `npm run dev --workspace=server` | Server only |
| `npm run dev --workspace=client` | Client only |
| `npx prisma migrate dev` | Run DB migrations (from `server/`) |
| `npx prisma studio` | Open Prisma GUI for the database (from `server/`) |
