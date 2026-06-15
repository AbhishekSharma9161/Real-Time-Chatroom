# Real-Time Chatroom with AI Utilities — Requirements

## 1. Overview

A single-room, real-time web chat application where users join with a nickname and exchange messages instantly. The application augments the chat experience with two AI-powered utilities: an on-demand summary of recent conversation and a natural-language search over the full chat history. No authentication is required.

---

## 2. Functional Requirements

### 2.1 Nickname-Based Join

| ID | Requirement |
|----|-------------|
| F-01 | The application shall present a join screen before the chat is visible. |
| F-02 | The join screen shall require the user to enter a nickname (1–32 characters, printable UTF-8, no leading/trailing whitespace). |
| F-03 | The system shall reject duplicate nicknames that are currently connected. A clear error message shall be shown to the user. |
| F-04 | On successful join, the server shall broadcast a system message: `"<nickname> has joined the room"`. |
| F-05 | On disconnect (intentional or network loss), the server shall broadcast a system message: `"<nickname> has left the room"`. |
| F-06 | Nickname validation shall be performed on both client and server. Server-side validation is authoritative. |

### 2.2 Real-Time Messaging

| ID | Requirement |
|----|-------------|
| F-07 | Any connected user shall be able to send a text message (1–2000 characters). |
| F-08 | The server shall broadcast each message to **all** connected clients including the sender. |
| F-09 | Each message stored and displayed shall include: author nickname, message text, UTC timestamp, and a unique message ID. |
| F-10 | The client shall display messages in chronological order, newest at the bottom. |
| F-11 | The chat view shall auto-scroll to the latest message unless the user has manually scrolled up. |
| F-12 | The UI shall display a live count of currently connected users. |
| F-13 | Empty messages and messages exceeding 2000 characters shall be rejected by the server with an error event returned only to the sender. |

### 2.3 Chat History on Join

| ID | Requirement |
|----|-------------|
| F-14 | When a user joins, the server shall emit the last **50 messages** from the database to that user only. |
| F-15 | History messages shall be visually distinguished (e.g., muted style) from messages received during the live session if desired, but the data format shall be identical. |
| F-16 | The history load shall not block the user from seeing the join screen or delay the socket handshake. |

### 2.4 AI Summary

| ID | Requirement |
|----|-------------|
| F-17 | A "Summarize" button shall be available in the chat UI. |
| F-18 | On click, the client requests a summary of the **last 20–30 messages** currently stored in the database. |
| F-19 | The summary shall be generated using the OpenAI API via the Vercel AI SDK with **streaming**. |
| F-20 | The streaming response shall be displayed incrementally in the UI (tokens appear as they arrive). |
| F-21 | While a summary is streaming, the button shall be disabled and show a loading indicator. |
| F-22 | Summary generation shall be **non-blocking**: other users' real-time messaging must not be affected. |
| F-23 | If the AI call fails (API error, timeout, rate limit), a user-friendly error message shall be shown. The error shall not crash the server or disconnect any clients. |
| F-24 | The summary shall be displayed in a dedicated panel/modal, not injected into the chat message stream. |

### 2.5 Natural Language Search

| ID | Requirement |
|----|-------------|
| F-25 | A search input shall be available in the chat UI. |
| F-26 | The user shall be able to type a natural-language query (e.g., "messages about the project deadline"). |
| F-27 | The server shall pass the query and recent chat history to the OpenAI API to find semantically relevant messages. |
| F-28 | Search results shall be a ranked list of matching messages (up to 10), each showing author, timestamp, and highlighted text. |
| F-29 | Search shall operate over the **full chat history** stored in the database (not only the last 50 loaded on join). |
| F-30 | Search results shall be returned as a single response (non-streaming). |
| F-31 | While a search is in progress, a loading indicator shall be shown and the search input disabled. |
| F-32 | If the AI call fails, a user-friendly error message shall be shown. |

### 2.6 Socket Lifecycle & Cleanup

| ID | Requirement |
|----|-------------|
| F-33 | On client disconnect, the server shall remove the nickname from the active users map. |
| F-34 | The server shall broadcast the updated user count to all remaining clients after any join or leave event. |
| F-35 | If a socket disconnects mid-stream during an AI summary, the server shall abort the OpenAI stream. |
| F-36 | The client shall attempt automatic reconnection on unexpected disconnect, with exponential backoff. |
| F-37 | During reconnection, the UI shall display a "Reconnecting…" status indicator. |
| F-38 | On successful reconnection, the client shall re-join with the same nickname and reload history. |

---

## 3. Non-Functional Requirements

### 3.1 Performance

| ID | Requirement |
|----|-------------|
| NF-01 | Chat message round-trip latency (send → display) shall be ≤ 200 ms under normal network conditions. |
| NF-02 | History retrieval for the last 50 messages shall complete in ≤ 500 ms. |
| NF-03 | The server shall support at least 50 concurrent WebSocket connections without degradation. |
| NF-04 | AI summary and search are best-effort and may take several seconds; they must not block the event loop. |

### 3.2 Reliability

| ID | Requirement |
|----|-------------|
| NF-05 | All chat messages shall be persisted to PostgreSQL before being broadcast. |
| NF-06 | The server shall handle unhandled promise rejections from AI calls gracefully (log + emit error to requester). |
| NF-07 | The application shall start cleanly and report a meaningful error if the database or required environment variables are unavailable. |

### 3.3 Security (Baseline)

| ID | Requirement |
|----|-------------|
| NF-08 | All user-provided text (nicknames, messages, search queries) shall be sanitised before storage and display to prevent XSS. |
| NF-09 | The OpenAI API key shall never be sent to the client. It shall be read from a server-side environment variable only. |
| NF-10 | CORS shall be configured to allow only the expected client origin in production. |
| NF-11 | Message and nickname length limits shall be enforced server-side regardless of client-side validation. |

### 3.4 Usability

| ID | Requirement |
|----|-------------|
| NF-12 | The UI shall be responsive and usable on screens ≥ 375 px wide. |
| NF-13 | Keyboard navigation shall work for core flows: join, send message, trigger summary, search. |
| NF-14 | Loading states for all async operations (history load, AI summary, search) shall be clearly communicated. |

### 3.5 Developer Experience

| ID | Requirement |
|----|-------------|
| NF-15 | The project shall be a monorepo with `client/` and `server/` directories, each independently runnable. |
| NF-16 | A single root-level command (`npm run dev` or similar) shall start both client and server concurrently. |
| NF-17 | Environment configuration shall use `.env` files, with a `.env.example` provided for each package. |
| NF-18 | TypeScript strict mode shall be enabled in both packages. |

---

## 4. Constraints & Assumptions

- Single chatroom only (no multi-room support in scope).
- No user accounts, passwords, or persistent identity across sessions.
- The OpenAI model used for summary and search is configurable via environment variable (default: `gpt-4o-mini`).
- AI search uses LLM reasoning over retrieved messages, not vector embeddings (keeping infrastructure simple).
- PostgreSQL is the only supported database engine.
- The application is designed for deployment on a single server (no horizontal scaling / Redis pub-sub in scope).

---

## 5. Out of Scope

- User authentication / authorization
- Private/direct messages
- File or image sharing
- Message editing or deletion
- Multiple chat rooms
- Push notifications
- Mobile native apps
- Message reactions / threads
- Vector similarity search (embeddings)
- Admin moderation tools
