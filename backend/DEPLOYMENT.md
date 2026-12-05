# Deploy NPUAverse on Render Free

Deploy the GitHub `main` branch as one Node web service. Express serves the Vite
build, the service worker, and `/api` from the same origin. The Blueprint creates
only a free web service, with no paid Render database or disk.

## Supabase Free

1. Create a fresh Supabase Free project. In the dashboard, disable the Data API
   for the app tables. NPUAverse uses PostgreSQL directly from the backend.
2. Run the repository's `database/schema.sql` once in the Supabase SQL Editor.
   For a fresh install, leave the existing local Docker database and uploads
   in place. They are separate from the hosted project.
3. Add your approved administrator address using the SQL Editor:

   ```sql
   INSERT INTO admin_email_allowlist (email)
   VALUES ('your-admin@polytechnic.am')
   ON CONFLICT DO NOTHING;
   ```

4. In Storage, create a **private** bucket named `npuaverse-uploads` with a file
   limit of at least 25 MB. Keep it private and let the Node API handle access.
5. In **Connect**, copy the **Session pooler** URI and fill in its database
   password. Use this as `DATABASE_URL`. Download the database CA certificate
   from **Database Settings → SSL Configuration** and paste its PEM contents as
   `DATABASE_SSL_CA`. The backend verifies the certificate and hostname.
6. Copy the project URL and create a server-side secret key under **Settings →
   API Keys**. Put them in `SUPABASE_URL` and `SUPABASE_STORAGE_SECRET`. The
   publishable/anon key cannot perform the server's storage operations.

## Gmail API sender

1. In Google Cloud, create a project and enable **Gmail API**. Configure the
   Google Auth Platform audience. For a personal Gmail account use an External
   audience. While testing, add the sender account as a test user.
2. Create an OAuth client of type **Web application**. Add
   `https://developers.google.com/oauthplayground` as an authorized redirect URI.
3. Open the [Google OAuth Playground](https://developers.google.com/oauthplayground/).
   In its gear menu, enable **Use your own OAuth credentials** and enter the
   client ID and secret. Use offline access. Authorize the single scope
   `https://www.googleapis.com/auth/gmail.send` with the dedicated sender
   account. Exchange the authorization code and copy the **refresh token**.
4. In Render, set `GMAIL_USER` to the authorized sender, and set
   `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, and `GMAIL_REFRESH_TOKEN`.
   The Gmail App Password is used only by the local SMTP provider.
5. For ongoing delivery, complete Google's production publishing requirements
   and obtain a new refresh token outside External Testing. Google's External
   Testing refresh token for this scope expires after seven days. OAuth
   verification requirements depend on the Google project and audience.

## Render

1. Open **New → Blueprint**, connect the NPUAverse GitHub repository, and select
   `main`. Use the included `render.yaml` and review the Free plan.
2. Fill the database, storage, and Gmail variables above in Render. The Blueprint
   generates the hosted `REGISTRATION_CODE_SECRET` at creation.
3. For browser push, copy a stable VAPID key pair and subject into the prompted
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` fields. You can
   generate a pair locally with `npm run push:keys` and read the values from the
   private `.env` file. `VAPID_SUBJECT` is a valid contact such as
   `mailto:you@example.com`.
4. Deploy, open the HTTPS URL, and check `/api/health`. Test account OTPs, admin
   sign-in, access to resources, and chat attachments with two test users.
   Redeploy and confirm uploaded files remain accessible. Enable browser push at
   the hosted URL and test with the receiving tab closed.

If you already created a Web Service, configure it directly instead of creating
a second service. Use the repository root, `main`, Node 22, build command
`npm ci --include=dev && npm run build`, start command `node backend/src/server.js`,
and health check path `/api/health`. Copy the Blueprint variables to the
service's Environment page, including a random `REGISTRATION_CODE_SECRET` of
at least 32 characters.

Keep all real credentials out of Git and frontend code. The Render service can
sleep between requests, so background push retries wait for the service to wake.
Supabase Free also has storage, bandwidth, and inactivity limits.
