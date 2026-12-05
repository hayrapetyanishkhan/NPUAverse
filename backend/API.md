# Implemented API

The backend runs at `http://127.0.0.1:3001`. The frontend development server proxies `/api` to it. All endpoints except the health check and registration, login, and password-reset endpoints require an authenticated session cookie.

The HTTP methods and paths are declared in [`src/api/router.js`](src/api/router.js) using Express `Router`. Request handling remains in `src/routes/`, and parameterized PostgreSQL queries live in `src/sql/`.

## Account

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/api/health` | Check PostgreSQL availability and schema readiness. |
| POST | `/api/auth/register/start` | Send a registration code to a `@polytechnic.am` address. |
| POST | `/api/auth/register/verify` | Verify the registration code. |
| POST | `/api/auth/register/complete` | Create the account and session. |
| POST | `/api/auth/login` | Sign in with a password. Admin accounts also require an approved address in PostgreSQL. |
| POST | `/api/auth/admin-code/start` | Send a sign-in OTP to an active, verified admin on the allowlist. |
| POST | `/api/auth/admin-code/verify` | Verify and consume an admin sign-in code. |
| GET | `/api/auth/me` | Load the current account and its roles. |
| POST | `/api/auth/logout` | Revoke the current session. |
| POST | `/api/auth/password-reset/start` | Send a password-reset code. |
| POST | `/api/auth/password-reset/verify` | Verify the password-reset code. |
| POST | `/api/auth/password-reset/complete` | Set the new password and revoke earlier sessions. |

## Profile and settings

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET, PATCH | `/api/me/profile` | Read or update the signed-in user's name and bio; group and department are read from admin assignments. |
| GET, PUT | `/api/me/settings` | Read or save notification, privacy, language, and admin preferences. Supported in-app notification categories are enforced when notifications are created. |
| POST | `/api/me/presence` | Refresh the current session's online heartbeat while the app is visible. |
| POST | `/api/me/password` | Verify the current password, set a new one, and revoke other sessions. |
| GET | `/api/me/sessions` | List actual active sessions and identify the current one. |
| DELETE | `/api/me/sessions/:id`, `/api/me/sessions/others` | Revoke a specific other session or all other sessions. |
| GET, POST, DELETE | `/api/me/blocked-users`, `/api/me/blocked-users/:id` | List, block, or unblock users; blocks prevent direct contact and post/profile visibility. |
| DELETE | `/api/me/account` | Confirm with the current password, remove personal account data, revoke sessions, and preserve published content under Deleted User. |

## Posts and notifications

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET, POST | `/api/posts` | List visible posts or publish a text, media, quiz, or announcement post. |
| GET, DELETE | `/api/posts/:id` | Load a visible post or delete one's own post. |
| GET | `/api/posts/media/:fileId` | Load an attachment when the requester can view its post. |
| POST | `/api/posts/:id/attempts` | Submit one quiz attempt; return its score, saved answers, and answer feedback. Quiz posts include a participant count; correct options are visible only to the author or a user who already submitted. |
| GET | `/api/academic-groups` | List groups taught by the signed-in lecturer. |
| GET | `/api/notifications` | List the current user's notifications and unread count. |
| POST | `/api/notifications/read-all` | Mark all of the current user's notifications as read. |
| POST | `/api/notifications/:id/read` | Mark a notification as read. |

## Post interactions

| Method | Endpoint | Behavior |
| --- | --- | --- |
| POST, DELETE | `/api/posts/:id/like` | Like or unlike a post. |
| GET | `/api/posts/saved` | List the current user's saved posts. |
| POST, DELETE | `/api/posts/:id/save` | Save or unsave a post. |
| GET, POST | `/api/posts/:id/comments` | Load paginated comments or add a comment or reply. |
| GET | `/api/comments/:id/replies` | Load paginated replies. |
| DELETE | `/api/comments/:id` | Soft-delete an owned comment or a comment on an owned post; replies remain visible under a deleted parent. |
| POST, DELETE | `/api/comments/:id/like` | Like or unlike a comment or reply. |
| POST | `/api/posts/:id/report` | Report a visible post. |
| POST | `/api/comments/:id/report` | Report a visible comment or reply once while the report is pending. |
| GET | `/api/admin/reports` | List post and comment reports for an administrator. |
| PATCH | `/api/admin/reports/:id` | Dismiss a report or remove its reported post or comment. |

## Connections and chats

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/api/people/recommendations` | Recommend actual student and lecturer accounts with connection state. |
| GET | `/api/connections/overview` | List accepted connections, incoming requests, and the accepted connection count. |
| GET | `/api/connections/profile/:id` | Load a profile and its connection state and count. |
| GET | `/api/connections/profile/:id/activity` | Load visible posts the profile owner liked or commented on, ordered by that person's latest interaction. |
| POST | `/api/connections/requests` | Send one connection request per user pair. |
| DELETE | `/api/connections/requests/:id` | Cancel the current user's pending request and remove its notification. |
| POST | `/api/connections/:id/accept` | Accept an incoming request. |
| DELETE | `/api/connections/users/:id` | Remove the mutual accepted connection with a user. |
| GET | `/api/share/contacts` | List accepted connections and existing direct-chat contacts. |
| POST | `/api/posts/:id/share` | Share a visible post into a private chat. |
| GET | `/api/chats` | Load existing conversations, message status, unread counts, and saved preferences. |
| POST | `/api/chats/receipts` | Acknowledge delivered messages and mark messages in an open conversation as seen. |
| PATCH | `/api/chats/:id/preferences` | Save per-user pin, archive, and mute preferences. |
| GET | `/api/chats/presence` | Show online status for private-chat contacts who allow it. Presence expires after 90 seconds without a visible-session heartbeat. |
| GET | `/api/chats/search` | Search connected users, frequent contacts, group members, and existing groups. |
| POST | `/api/chats/private` | Open or reuse an eligible private chat. |
| POST | `/api/chats/groups` | Create a named group with 1–49 eligible contacts or shared group members. |
| POST | `/api/chats/:id/members` | Let the manual group's creator add an eligible member. |
| DELETE | `/api/chats/:id/members/:userId` | Let the manual group's creator remove a member; past messages remain stored. |
| POST | `/api/chats/:id/messages` | Send a text message to a chat participant. |
| PUT, DELETE | `/api/chats/:id/messages/:messageId/reaction` | Add, change, or remove the current user's reaction to a visible message. |
| DELETE, POST | `/api/chats/:id`, `/api/chats/:id/restore` | Delete a conversation from the current user's view or reopen it; reopening shows only messages sent after that user's last deletion. |

Subject group chats are created automatically for each lecturer, subject, and academic group teaching assignment. Their membership follows active students in the assigned academic group and the lecturer; manual membership changes are disabled for those chats.

## Lecturer resources

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/api/lecturer/assignments` | List subjects and groups taught by the current lecturer. |
| PUT | `/api/lecturer/assignments/:id/code` | Update a code for the lecturer's own assignment. |
| GET | `/api/lecturer/viewers` | List viewers for the lecturer's assignments. |
| POST | `/api/lecturer/viewers` | Add a student viewer to an owned assignment. |
| DELETE | `/api/lecturer/viewers/:id` | Remove a viewer from an owned assignment. |
| GET | `/api/lecturer/students` | Search students to add as viewers. |
| GET | `/api/lecturer/resource-requests` | List requests for the lecturer's own assignments. |
| PATCH | `/api/lecturer/resource-requests/:id` | Approve or reject an owned pending request. Approval grants access. |
| GET | `/api/student/resource-assignments` | List real assignments with access and request status; matching academic group membership grants access automatically, and codes are never returned. |
| POST | `/api/student/resource-assignments/:id/code` | Verify a code on the server and grant access. |
| POST | `/api/student/resource-assignments/:id/requests` | Create one pending access request. |
| DELETE | `/api/student/resource-requests/:id` | Cancel one's own pending request. |
| GET | `/api/resources` | List resources available to the signed-in student or lecturer. Multi-role accounts can use `?view=student` or `?view=lecturer`. |
| POST | `/api/resources` | Create a resource with URLs and files for an owned subject and groups. |
| PATCH, DELETE | `/api/resources/:id` | Edit an owned resource's details, groups, URLs, and files, or soft-delete it. |
| GET | `/api/resources/files/:fileId` | Download an attached file when access is granted. |

## Administration

All routes in this section require an authenticated account with the `admin` role.

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | `/api/admin/users` | List real accounts, roles, status, and academic assignments. |
| GET | `/api/admin/security-settings` | Read the platform email verification policy and idle session timeout. |
| PATCH | `/api/admin/security-settings` | Set `requireEmailVerification`, `sessionTimeoutMinutes` (5–1440), or both. |
| PATCH | `/api/admin/users/:id/student-group` | Assign or clear a student's group with `{ "groupId": number \| null }`. |
| PATCH | `/api/admin/users/:id/lecturer-department` | Assign or clear a lecturer's department with `{ "departmentId": number \| null }`. |
| PATCH | `/api/admin/users/:id/account` | Archive or graduate a student, suspend or activate an account, or verify an account. |
| GET | `/api/admin/academic-data` | List departments, groups, subjects, and teaching assignments. |
| POST, DELETE | `/api/admin/departments`, `/api/admin/departments/:id` | Create or remove an unused department. |
| POST, DELETE | `/api/admin/subjects`, `/api/admin/subjects/:id` | Create or remove an unused subject. |
| POST, DELETE | `/api/admin/groups`, `/api/admin/groups/:id` | Create or remove an unused group; creation requires a department. |
| POST, DELETE | `/api/admin/teaching-assignments`, `/api/admin/teaching-assignments/:id` | Assign a lecturer to a group and subject, or remove an unused assignment. |

The account and post integration scripts exercise the main flows against the local PostgreSQL database and remove their test records afterward. Run `npm run test:auth` and `npm run test:posts` to repeat them.

Database calls in the API routes use `box.run('area/query-name', values, client?)`. Named, parameterized SQL lives under `backend/src/sql/`; `client` keeps a query inside an existing transaction. This follows the named-query pattern used in GG without sharing GG's business data or database schema.

Academic role records are created automatically. Administrators manage group membership, lecturer departments, teaching assignments, and reported posts through the backend. University identifiers still require an administrative data source. User settings are persisted. Browser push requires VAPID credentials and permission on each device. Gmail delivers account OTPs. The current chat API supports persisted private text messages and shared posts; the existing demonstration calls and other chat behavior are not a complete real-time messaging service.

For existing databases, run `npm run db:upgrade` to add platform security settings. The defaults require email verification and expire sessions after 30 minutes of inactivity. Admin registration and password reset always require an email code.

## Admin email allowlist and browser push

Use an authorized PostgreSQL console to add or remove approved lowercase university addresses in `admin_email_allowlist`. Removing an address also blocks its existing admin sessions. An allowlisted address must still have a verified administrator account and authenticate with a password or an emailed sign-in code.

For an existing database, run `npm run db:upgrade`. Run `npm run push:keys` once on a local installation to save its VAPID keys. For hosting, set stable VAPID keys in the backend environment and serve the website over HTTPS. Users enable browser push in Notification Settings and approve the browser prompt.
