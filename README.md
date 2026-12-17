# Lamma — Social App (Node.js + TypeScript API · React + Vite)

```
social-app/
├── backend/    Express 5 · MongoDB · Socket.IO · GraphQL (your original project, fixed & extended)
└── frontend/   React 19 · Vite · TypeScript · Framer Motion
```

## Run it

```bash
# 1) backend (http://localhost:3000)
cd backend && npm install && npm run start:dev

# 2) frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

* Frontend reads the API address from `frontend/.env` → `VITE_API_URL=http://localhost:3000`.
* Backend CORS allows `CLIENT_ORIGIN` from `backend/.env` (default `http://localhost:5173`).
* No Redis, or Redis unreachable? The API keeps working: it falls back to an in-memory cache (OTP codes are lost on restart) and reconnects to Redis by itself when it is back. Leave `REDIS_URL` empty to skip Redis entirely.
* No SMTP? Set `MAIL_MODE=console` and the OTP code is printed in the backend terminal.
* No S3? Leave `S3_BUCKET_NAME` empty and images are saved in `backend/uploads`.

Production: `npm run build` in both folders, host `frontend/dist` as static files.

## Features (all wired end-to-end)

Auth (signup + OTP, login, refresh token, forgot/reset password) · Feed, Explore, Saved · Posts with up to 6 photos, public/friends-only,
edit/delete · 6 reactions on posts and comments · Nested comments + replies, photo comments, @mentions · Share posts ·
Friend requests (send/accept/decline/cancel/remove), close friends, relationship · People search + suggestions with mutual friends ·
Stories (24h auto-expire, views, text or photo) · Real-time chat: private + group chats, typing, online presence, seen receipts,
photo messages, clear/delete conversation, group admin tools · Live notifications (toast + browser notification) · Profile with
avatar/cover, bio, settings, password change · Block users, who-reacted list, dark mode, **Arabic / English with full RTL** (toggle available on the login screen and in the header). Look and feel follows Facebook/Instagram (blue #1877F2, light-gray canvas, Instagram story rings).

## Backend: what was fixed (security first)

| Problem | Fix |
|---|---|
| Project didn't compile (`./co` import, missing `jsonwebtoken` dependency) | fixed |
| **Anyone could reset any password without OTP** (`null != undefined` is false) | OTP is now mandatory, max 5 attempts, deleted after use |
| **Signup accepted `role` in the body** → self-made admins | validation now strips unknown fields |
| `GET /user` returned the password hash | removed; GraphQL `UserType` no longer exposes `password` |
| GraphQL mutations used `payload.id` (token has `sub`) → random user ids, no real auth on queries | fixed, all resolvers need a token |
| Socket `join_room` let anyone listen to any user/group | delivery now goes to per-user rooms, membership is checked |
| `/send-notification` was public | requires login; Firebase is optional now (server no longer crashes without the JSON) |
| Refresh token used the access secret and no refresh endpoint existed | separate secret + `POST /auth/refresh-token` |
| Upload extension came from the file name (stored XSS) | extension from validated MIME type, 5MB limit, `nosniff` |
| `addReaction` did nothing when switching reaction type | updates the reaction |
| Chat returned the *oldest* 100 messages; `clearChatForMe` wrote a field that didn't exist and had no membership check | latest 100, `deleteFor` used, membership check |
| Group chat could never be created | endpoints added |
| Comments: `...params` mass assignment, wrong delete permission, counters never updated, replies could cross posts | fixed |
| Two messages sent at once created two duplicate chats (race) | unique `pairKey` per private chat |
| `api/index.js` imported a file that doesn't exist; Docker user couldn't create `uploads/` | fixed |

New backend endpoints: `GET /post`, `GET|PATCH|DELETE /post/:id`, `POST /post/:id/share|save`, `PATCH /comment/:id`,
`GET /request`, `PATCH /request/friend/:id`, `GET /user/search|suggestions|:id`, `PATCH /user`, `/user/password`, `/user/cover`,
`GET /chat`, `POST /chat/group`, group member endpoints, `PATCH /chat/read/:id`, `POST /chat/:id/image`, `/notification`, `/story`, `POST|DELETE /user/block/:id`, `GET /user/blocked`, `GET /post/:id/reactions`.
Original routes keep working.

## Notes / things to do on your side

* **Rotate the secrets** in `backend/.env` and the Firebase service-account JSON (they were inside the zip you shared).
  `ACCESS_TOKEN_SECRET` should be a long random string. Set `ENCRYPTION_KEY` in production (changing it breaks existing phone numbers).
* Closed-tab push uses FCM (`PATCH /user/fcm-token` is ready), but needs your Firebase *web* config + service worker, which I don't have.
  Open-tab notifications already work through Socket.IO.
* The UI is English; user content uses `dir="auto"` so Arabic posts and messages render right-to-left.
* Not implemented (not in your backend): Google login, video/reels.
