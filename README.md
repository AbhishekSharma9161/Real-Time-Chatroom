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

---

## AI Assistance Disclosure

This project was built with the assistance of **Kiro** (an AI-powered development environment). The following documents how AI was used and the prompts that drove the implementation.

---

### How AI Was Used

| Area | AI Involvement |
|------|---------------|
| Project scaffolding | Full monorepo structure, `package.json` configs, `tsconfig.json`, Tailwind/Vite setup generated by AI |
| Backend architecture | Express server, Socket.io event handlers, Prisma schema, service layer all generated by AI |
| Frontend components | All React components (`JoinScreen`, `ChatRoom`, `MessageList`, `MessageItem`, `MessageInput`, `SummaryPanel`, `SearchPanel`) generated by AI |
| Custom hooks | `useSocket`, `useChatHistory`, `useAISummary`, `useSearch` written by AI |
| AI integration | `aiService.ts` prompts, Vercel AI SDK streaming setup, Zod schema for structured search output written by AI |
| Deployment config | Render build/start commands, Supabase Prisma connection setup, CORS configuration assisted by AI |
| Debugging | Socket join flow bugs, CORS blocking issues, Prisma `MessageType` CI build errors diagnosed and fixed by AI |
| Documentation | This README written by AI |

The developer provided requirements, reviewed the output, made architectural decisions, supplied credentials, and guided iterative fixes through conversation.

---

### AI Prompts Used

Below are the key prompts given to the AI during development:

---

**1. Initial project scaffold**

> "Create requirement and build artifacts and then start building whole application. Build a real-time chat application where multiple users can join a shared room, chat with each other, and use AI-powered tools to interact with previous chat history. Tech Stack: React, Node.js, TypeScript, Socket.io. AI Integration: Vercel AI SDK or any equivalent LLM provider."

**What was generated:** Full monorepo structure, all backend files (Express server, Socket.io handlers, Prisma schema, AI service with streaming summary and structured search), all frontend files (React components, custom hooks, Tailwind styling), `.env.example` files, and this README.

---

**2. Database setup**

> "I want to deploy on Supabase"

**What was generated:** Updated `prisma/schema.prisma` with `directUrl` for migration support, `.env` template with Supabase pooler URLs (transaction mode port 6543 + direct mode port 5432), explanation of how Prisma + Supabase pgbouncer works.

---

**3. Fixing OpenAI API key crash on startup**

> "OPENAI_API_KEY environment variable is not set — server crashing at import time"

**What was generated:** Refactored `openai.ts` to use a lazy factory function (`getOpenAIProvider()`) instead of validating the key at module load time, added `validateEnv()` call in `main()` after dotenv loads.

---

**4. Fixing messages not sending + AI summary failing**

> "After typing hey msg message is not sent in chat box and also no AI summary is working why"

**What was generated:** Identified that `ChatRoom` rendered before server confirmed join (so `isConnected` was false). Fixed by using `chat:history` event as join confirmation signal. Added `onJoinSuccess` callback to `useSocket`. Fixed AI summary error being swallowed silently.

---

**5. Fixing "Joining..." spinner stuck forever**

> "It's showing joining... only, not able to enter chat. Why earlier I was able to enter"

**What was generated:** Added 8-second join timeout in `useSocket` with a user-friendly error message. Added `isJoiningRef` to track join state so disconnect events only surface errors when actively joining. Fixed `socket.ts` `SERVER_URL` logic — in dev, `window.location.origin` returned `:5173` (Vite) instead of `:4000` (server). Fixed to use `localhost:4000` explicitly in dev mode.

---

**6. Fixing Render deployment — CORS blocking Vercel**

> "[CORS] Blocked origin: https://real-time-chatroom-client.vercel.app"

**What was generated:** Updated Socket.io CORS to support comma-separated origins via `CLIENT_ORIGIN` env var, dynamic origin callback instead of static string. Instructions to set `CLIENT_ORIGIN` on Render and `VITE_SERVER_URL` on Vercel.

---

**7. Fixing Render build — `MessageType` not exported**

> "src/services/messageService.ts error TS2305: Module '@prisma/client' has no exported member 'MessageType'"

**What was generated:** Removed `MessageType` import from `@prisma/client` across `messageService.ts` and `handlers.ts`, replaced with local `'USER' | 'SYSTEM'` string literal type. Added `prisma generate` to the `build` script and `postinstall` hook so Prisma client is generated before TypeScript compilation on CI.

---

**8. Fixing Render start — `Cannot find module '/opt/render/project/src/index.js'`**

> "Exited with status 1 — Cannot find module index.js"

**What was generated:** Updated root `package.json` start script from `npm run start --workspace=server` to `node server/dist/index.js` to correctly reference the compiled TypeScript output path.

---

**9. Nickname persistence**

> "Every time I need to write a new nickname? Change that thing"

**What was generated:** Updated `JoinScreen.tsx` to read/write the nickname from `localStorage` so it pre-fills on page revisit.

---

**10. Duplicate nickname on rejoin fix**

> "Abhishek is already taken" error when refreshing with same nickname

**What was generated:** Updated `handlers.ts` duplicate check to exclude the current socket ID — allowing the same socket to re-join with the same nickname (handles page refresh/reconnect).
