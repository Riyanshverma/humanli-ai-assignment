# Deploy the helpdesk

Deploy PostgreSQL to Neon, the Express API to Render, and the React frontend to Vercel. You can point the local app at Neon before deploying the API and frontend.

## 1. Create the Neon database

1. In the Neon Console, create a project and select PostgreSQL **19**. The default database is fine.
2. Select **Connect**. Confirm the branch, database, and role. Disable **Connection pooling** and copy the direct PostgreSQL URL into `DATABASE_URL` in `server/.env`. Keep the SSL and channel binding parameters. Express pools its own database connections.
3. Set a random `JWT_SECRET` and run `(cd server && npm ci && npm run migrate && npm run seed)` from the repository root. Migration applies pending schema versions. Seeding creates [three demo accounts](../README.md#run-locally) and four tickets with comments, activity, and notifications.

[Neon Console guide](https://neon.com/docs/get-started/signing-up) · [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

To test locally before deploying, set `PORT=3000` and `CLIENT_URL=http://localhost:5173` in `server/.env`, then run `npm run dev` in both `server/` and `client/` in separate terminals. Set `VITE_API_URL=http://localhost:3000/api/v1` in `client/.env`. Open <http://localhost:5173>.

Sign in with a seeded user and create sample tickets through the app. The demo admin credentials grant access to all tickets, so keep this assignment database limited to sample data.

## 2. Deploy Express on Render

Push the source to GitHub, then create a **Web Service** using the Node runtime and connect that repository.

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Build Command | `npm ci` |
| Start Command | `npm start` |
| Health Check Path | `/api/v1/health` |

| Render environment variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `26.13.1` |
| `DATABASE_URL` | Neon direct connection URL |
| `JWT_SECRET` | A random value for the deployed API |
| `CLIENT_URL` | Vercel origin, for example `https://your-helpdesk.vercel.app`. Set it after you know the URL. |
| `PORT` | Leave unset in the dashboard so the app uses Render's supplied port. |

Run migrations and seed the demo accounts from your machine as described above. Render Free does not provide shell access and can take about a minute to wake after idling. Check `https://<service>.onrender.com/api/v1/health` after deploy. It should return HTTP `200` when PostgreSQL is reachable. A database probe failure returns HTTP `503`. Production startup rejects missing or sample JWT secrets and missing or sample database credentials.

[Render Express guide](https://render.com/docs/deploy-node-express-app) · [Render web services](https://render.com/docs/web-services) · [Render Node versions](https://render.com/docs/node-version) · [Render Free limitations](https://render.com/docs/free)

## 3. Deploy React on Vercel

1. Import the same repository. Set **Root Directory** to `client`, use the **Vite** preset, and choose Node.js **26.x**.
2. Set `VITE_API_URL=https://<service>.onrender.com/api/v1` in the Vercel project environment. Deploy the app. The existing `client/vercel.json` serves the SPA entry point for deep links.
3. Copy the Vercel origin into Render's `CLIENT_URL` and apply the change. If you need both a custom domain and the default Vercel domain, use a comma-separated list of origins.

[Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## 4. Check the live app

- Register and log in as a user. Create a ticket and reload its detail page.
- Log in as the seeded admin in a private window. Find the ticket, change its status, and comment.
- Return to the user session and check status, comments, activity history, and the notification bell.
- Add the working Vercel URL to the README.
