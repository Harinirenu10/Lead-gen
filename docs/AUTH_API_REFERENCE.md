# Authentication & User Management API Reference

Deliverable for the JWT Authentication / User Management sprint. Documents the `roles`/`users` schema and all 6 endpoints implemented in [src/routes/auth.js](src/routes/auth.js) and [src/routes/users.js](src/routes/users.js). Every request/response shown below was captured from a live run against MySQL, not hand-written.

Base URL: `http://localhost:<PORT>` (default `5000`). All bodies/responses are JSON.

---

## 1. Database

### 1.1 `roles`
| Column | Type | Notes |
|---|---|---|
| `id` | INT AUTO_INCREMENT PK | |
| `role_name` | VARCHAR(50) NOT NULL UNIQUE | `Admin`, `Relationship Manager` |
| `description` | VARCHAR(255) | |
| `created_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP | |
| `updated_at` | TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | |

### 1.2 `users`
| Column | Type | Notes |
|---|---|---|
| `id` | INT AUTO_INCREMENT PK | |
| `first_name` | VARCHAR(100) NOT NULL | |
| `last_name` | VARCHAR(100) NOT NULL | |
| `email` | VARCHAR(255) NOT NULL UNIQUE | Immutable after creation (see §4) |
| `phone` | VARCHAR(20) | |
| `password_hash` | VARCHAR(255) NOT NULL | bcrypt hash only, never plaintext, never returned by any endpoint |
| `role_id` | INT | FK → `roles.id`, `ON DELETE SET NULL` |
| `status` | VARCHAR(20) NOT NULL DEFAULT `'Active'` | `CHECK (status IN ('Active', 'Inactive'))` |
| `profile_image` | TEXT | URL or image reference |
| `last_login` | TIMESTAMP NULL | Set on every successful login |
| `created_at` / `updated_at` | TIMESTAMP | |

Full DDL: [src/db/schema.sql](src/db/schema.sql). Applied automatically on every server boot via `src/db/init.js` (`CREATE TABLE IF NOT EXISTS`, idempotent). An install created by an earlier version of this schema (`roles.name` column, lowercase `active`/`inactive`/`suspended` status) is upgraded in place automatically by `migrateLegacyAuthSchema()` in the same file — no manual `ALTER TABLE` is required.

### 1.3 Seed data
- Roles: `Admin`, `Relationship Manager`.
- One default user: `admin@sbi.com` / `Admin@123` (bcrypt-hashed, role `Admin`, status `Active`). Seeded only if the `roles` table is empty — safe to re-run.

---

## 2. Authentication APIs (`/api/auth`)

### `POST /api/auth/login`
**Auth required:** No.
**Body:**
```json
{ "email": "admin@sbi.com", "password": "Admin@123" }
```
**Validation:** both fields required; `email` must match a standard email pattern.

**200 OK** (live example):
```json
{
  "message": "Login successful.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1, "first_name": "System", "last_name": "Administrator",
    "email": "admin@sbi.com", "phone": null, "status": "Active",
    "profile_image": null, "last_login": "2026-07-16T17:12:24.000Z",
    "created_at": "2026-07-16T14:26:07.000Z", "updated_at": "2026-07-16T17:12:24.000Z",
    "role": { "id": 1, "role_name": "Admin", "description": "Full system access and user management" }
  },
  "role": { "id": 1, "role_name": "Admin", "description": "Full system access and user management" }
}
```
`password_hash` is never included. `last_login` is updated as part of a successful login.

**400 Bad Request** — missing field(s) or invalid email format:
```json
{ "error": "Bad Request", "message": "Missing required field(s): password." }
```
**401 Unauthorized** — wrong password or unknown email (identical message for both, to avoid leaking which emails are registered):
```json
{ "error": "Unauthorized", "message": "Invalid email or password." }
```
**403 Forbidden** — credentials correct but `status = 'Inactive'`:
```json
{ "error": "Forbidden", "message": "This account is not active. Contact an administrator." }
```

---

### `POST /api/auth/logout`
**Auth required:** Yes (`Authorization: Bearer <token>`), role `Admin` or `Relationship Manager`.

**200 OK:**
```json
{ "message": "Logout successful." }
```
This is a stateless-JWT logout: the schema has no session/token-blacklist table, so the server acknowledges the request (proving the caller held a valid token) and the client is responsible for discarding the token. No server-side revocation occurs.

**401 Unauthorized** — missing/invalid/expired token (see §3 for the exact shapes).

---

### `GET /api/auth/me`
**Auth required:** Yes, role `Admin` or `Relationship Manager`.

**200 OK:**
```json
{
  "user": { "id": 1, "first_name": "System", "...": "...", "role": { "id": 1, "role_name": "Admin", "description": "..." } },
  "role": { "id": 1, "role_name": "Admin", "description": "..." }
}
```
Same shape as the `user`/`role` fields returned by login, re-fetched fresh from the database (reflects the latest `last_login`, `status`, profile fields, etc.).

---

## 3. User APIs (`/api/users`)

All three routes require `Authorization: Bearer <token>` and role `Admin` or `Relationship Manager`.

### `GET /api/users/profile`
**200 OK:**
```json
{ "user": { "id": 3, "first_name": "Test", "last_name": "RelManager", "email": "rm.test@sbi.com", "phone": null, "status": "Active", "profile_image": null, "last_login": "...", "role": { "id": 3, "role_name": "Relationship Manager", "description": "..." } } }
```

### `PUT /api/users/profile`
**Editable fields:** `first_name`, `last_name`, `phone`, `profile_image`. `email` is rejected if present and different from the current value.

**Body:**
```json
{ "first_name": "Updated", "last_name": "Manager", "phone": "9876543210", "profile_image": "https://example.com/a.png" }
```
**200 OK:**
```json
{ "message": "Profile updated successfully.", "user": { "id": 3, "first_name": "Updated", "last_name": "Manager", "email": "rm.test@sbi.com", "phone": "9876543210", "...": "..." } }
```
**400 Bad Request** — missing `first_name`/`last_name`, or an `email` field that differs from the account's current email (live-tested):
```json
{ "error": "Bad Request", "message": "Email cannot be changed." }
```

### `PUT /api/users/change-password`
**Body:**
```json
{ "currentPassword": "RmTest@123", "newPassword": "NewPass@456" }
```
**Validation:** `newPassword` must be ≥ 8 characters with at least one letter and one number.

**200 OK:**
```json
{ "message": "Password changed successfully." }
```
**400 Bad Request** — wrong current password:
```json
{ "error": "Bad Request", "message": "Current password is incorrect." }
```
**400 Bad Request** — weak new password:
```json
{ "error": "Bad Request", "message": "New password must be at least 8 characters and include at least one letter and one number." }
```
Verified live: after a successful change, the old password is rejected on the next login attempt and the new one succeeds.

---

## 4. Security notes

- **Password storage:** bcrypt, 10 salt rounds, via `src/services/userService.js` / `src/db/seed.js`. Verified directly against the database — every `password_hash` value is a `$2b$10$...` bcrypt digest, never plaintext.
- **JWT:** signed with `JWT_SECRET` from `.env` (never hardcoded), default expiry `JWT_EXPIRES_IN=1d`. Payload: `{ id, email, role, roleId, iat, exp }`.
- **`authenticateToken` middleware** ([src/middleware/auth.js](src/middleware/auth.js)): requires `Authorization: Bearer <token>`; returns `401` for a missing header, an invalid signature, or an expired token (distinct message for expiry).
- **`authorizeRoles(...roles)` middleware**: returns `403` if the authenticated user's role isn't in the allowed list. Verified live with a validly-signed token carrying a role (`"Nobody"`) not in the allow-list — correctly rejected.
- **Email immutability:** enforced in `src/services/userService.js#updateProfile` — any `email` in the request body that differs from the stored value throws a `400`.
- **No password hash ever leaves the server:** confirmed by grepping the raw response body of `/login`, `/me`, and `/users/profile` for the substring `password` — none found in any of the three.

---

## 5. Error response shape

All errors from this API (auth and pre-existing routes alike) share one shape, produced by the existing global error handler in `src/server.js` combined with the new `src/utils/ApiError.js`:
```json
{ "error": "<Bad Request | Unauthorized | Forbidden | Not Found>", "message": "<human-readable reason>" }
```

| Status | Meaning |
|---|---|
| 400 | Validation failure (missing/invalid field, business rule violation e.g. email change, wrong current password) |
| 401 | Missing/invalid/expired token, or invalid login credentials |
| 403 | Authenticated but role not permitted, or account not `Active` |
| 404 | Referenced user not found |
| 500 | Unexpected server/database error |
