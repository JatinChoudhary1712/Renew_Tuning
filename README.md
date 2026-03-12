# Renew Global Chatbot (Angular + Tailwind)

This is the Renew Global assistant frontend built with Angular standalone components, Tailwind CSS, and a lightweight API-ready service layer.

## What the app includes
- Landing page (`/`)
- Sign-in page (`/signin`) with real backend auth and persisted local session
- Register page (`/register`) for email + full name onboarding
- Password creation / verify-email flow (`/verify-email` and `/auth/create-password`)
- Chat workspace (`/chat`) with backend conversation history, sidebar grouping, and streaming replies
- Dashboard code still exists in the repo, but the route is disabled for now

## Stack
- Angular 19 (standalone components)
- Tailwind CSS + PostCSS
- Signals for local state and shared prototype app state
- `HttpClient` for active backend integration
- `HttpClient` for active backend integration
- `lucide-angular` for shared icon rendering
- `marked` for assistant markdown rendering

## Quick start

1. Install dependencies
```bash
npm install
```

2. Run locally
```bash
npm run start
```
Open `http://localhost:4200`.

3. Type-check
```bash
npx tsc -p tsconfig.app.json --noEmit
```

4. Production build
```bash
npm run build
```

## Deploy to Vercel

This app can be deployed to Vercel as a static Angular build.

Recommended Vercel settings:
- Install command: `npm install`
- Build command: `npm run build`
- Output directory: `dist/renew-chatbot-angular/browser`

Routing support:
- `vercel.json` is included so Angular client-side routes like `/chat`, `/signin`, `/register`, and `/verify-email` rewrite to `index.html`.
- Current clean alias: `https://renew-chatbot-angular.vercel.app`

## Tailwind setup
Tailwind is configured through:
- `tailwind.config.js`
- `.postcssrc.json`
- `src/styles.css` (`@tailwind base/components/utilities`)

Tailwind content scan paths:
- `./src/**/*.{html,ts}`

## Project structure
```text
src/
  app/
    app.config.ts
    app.routes.ts
    app.component.*

    pages/
      landing.component.ts
      sign-in.component.ts
      register.component.ts
      verify-email.component.ts
      dashboard.component.ts
      chat/
        chat.component.ts
        chat.component.html
        chat.component.scss   # placeholder only, styling is in template classes

    layout/                  # placeholders for future shared layout extraction
    shared/
      app-state.service.ts   # shared user/account state + persisted local session/token
      auth.guard.ts          # protects signed-in-only routes
      guest.guard.ts         # keeps signed-in users out of /signin
      api/
        api-config.ts        # placeholder base URL + endpoint map
        auth-api.service.ts  # typed auth requests
        chat-api.service.ts  # chat CRUD + stream abstraction
        users-api.service.ts # user management requests
        types.ts             # shared API DTOs

  styles.css                # Tailwind entry + base layer
  main.ts
```

## Styling convention (important)
- Use Tailwind utility classes directly in templates.
- Do not add new component CSS unless absolutely necessary.
- Keep `src/styles.css` for global Tailwind layers and tiny global resets only.

## Chat page notes
Main behavior lives in `src/app/pages/chat/chat.component.ts`.

UI is intentionally styled to match Renew’s screenshot direction:
- dark green sidebar
- light gray chat canvas
- compact bottom composer
- top info bar
- grouped chat history (`Today`, `Yesterday`, older dates)
- sidebar loading skeletons on initial load
- desktop sidebar resize handle
- lightweight toast feedback for local chat actions

Chat access rules now come from the shared app state service:
- backend-authenticated users are marked approved locally until admin metadata is wired
- monthly usage increments on each user send
- clicking the `Renew Global` brand in the chat sidebar routes back to landing without logging out
- sign out clears the persisted session and routes back to landing

Chat backend flow now live:
- sidebar history loads from `GET /api/v1/aiConversation/allConversations`
- clicking a previous chat loads detail from `GET /api/v1/aiConversation?aiConversationId=...`
- empty-chat send creates a conversation first with `POST /api/v1/aiConversation`
- sends stream requests to `POST /api/v1/ai/start-streaming`
- updates the full chat back with `PUT /api/v1/aiConversation` after the streamed reply completes
- delete calls `DELETE /api/v1/aiConversation` for backend-backed chats
- stream parsing expects newline-delimited JSON objects and concatenates each `content` token

## Auth and routing behavior
- Successful sign-in routes to landing (`/`) and stores the current user in `localStorage`
- Successful sign-in also stores the backend JWT token in `localStorage`
- Landing `Chat now` routes to `/chat` if a user is signed in, otherwise `/signin`
- `/chat` is protected by `authGuard`
- `/signin`, `/register`, `/verify-email`, and `/auth/create-password` are protected by `guestGuard` and redirect logged-in users back to `/`
- Logging out clears the persisted session and routes back to landing

## Current limitations
- Dashboard route is currently disabled
- User/account session state persists in `localStorage`
- approval, monthly limit, and usage still come from local shared state, not backend user metadata
- message mapping from `getConversationById` is still defensive until we have a real non-empty `data.chats` sample
- stream parsing currently assumes NDJSON with one JSON object per line and a `content` field

## Dashboard note
- `src/app/pages/dashboard.component.ts` is still in the repo, but the route and dropdown entry are intentionally disabled for now.

## Typical edits

### Update chat behavior
- `src/app/pages/chat/chat.component.ts`
- `src/app/shared/api/chat-api.service.ts` for dummy stream formatting or future backend stream parsing

### Update chat look
- `src/app/pages/chat/chat.component.html` (Tailwind classes)

### Update auth/session flow
- `src/app/shared/app-state.service.ts`
- `src/app/shared/auth.guard.ts`
- `src/app/shared/guest.guard.ts`
- `src/app/pages/sign-in.component.ts` 

### Add a new route
1. Add standalone page component in `src/app/pages/`
2. Register route in `src/app/app.routes.ts`

## Contributor note
Keep comments practical and short: explain intent and decisions, not obvious syntax.
