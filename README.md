# IncidentLens

A MERN operations console for reporting and investigating software incidents. Service health is calculated from stored incidents, with simulated monitoring for demonstration.

## Features

- Overview with active and critical counts, healthy service count and average resolution time
- Interactive seven-day activity chart and severity breakdown
- Service health cards that open a filtered incident register
- Search and filter incidents by service, severity and status
- Report incidents, assign owners, change severity and status, add timeline updates and record resolutions
- Simulate a critical outage and load sample incidents into an empty workspace
- Responsive layout, input validation and API error handling

## Architecture

React renders the console and calls the Express API through a small request helper. Node.js runs the API. Mongoose validates and stores incident documents and their embedded timelines in MongoDB. The summary endpoint calculates metrics from stored records.

## Setup

For the easiest local demonstration, install Node.js 20.19+ or 22.12+, then run

```powershell
npm run install:all
npm run dev:local
```

Open http://127.0.0.1:5173. This starts a local MongoDB process, loads four sample incidents into an empty database and starts the API and client. The first run downloads a MongoDB binary and needs internet access. Data persists in the ignored `server/.mongodb-local` directory. Stop the process with Ctrl+C.

If the default ports are busy, stop the other app or choose different ports in PowerShell before starting

```powershell
$env:INCIDENTLENS_API_PORT = '5500'
$env:INCIDENTLENS_WEB_PORT = '5573'
npm.cmd run dev:local
```

Then open http://127.0.0.1:5573.

### Using your own MongoDB

1. Install Node.js 20.19+ or 22.12+ and MongoDB, or obtain a MongoDB Atlas connection string.
2. Open a terminal in the project folder and run `npm run install:all`.
3. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your connection string.
4. Start MongoDB, then run `npm run dev`.
5. Open http://127.0.0.1:5173. Select **Load sample data** to populate the dashboard.

You can also run `npm run seed --prefix server` from the project root after configuring MongoDB. The command loads the sample dataset into an empty workspace and leaves existing incidents unchanged. Connection strings belong in the ignored `server/.env` file.

For production, run `npm run build` and `npm start`, then open http://localhost:5000.

## Demonstration

![IncidentLens operations overview showing incident metrics, activity and service health](overview.png)

Load sample data, select a service card, open an incident and add an investigation update. Resolve it with a root cause and return to Overview to see the updated health and counts. Use **Simulate incident** to create a critical outage for a selected service.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | /api/health | API and database connection status |
| GET | /api/summary | Dashboard metrics and service health |
| GET | /api/incidents | List incidents with optional status, severity and service filters |
| POST | /api/incidents | Report an incident |
| GET / PATCH | /api/incidents/:id | Read or update an active incident |
| POST | /api/incidents/:id/notes | Add an investigation update |
| POST | /api/incidents/:id/resolve | Resolve with a root cause |
| POST | /api/demo/seed | Load samples into an empty workspace |

## Tests

Run `npm test` for integration tests against an isolated MongoDB instance. The first run may download a MongoDB binary. Run `npm run build` to check the React production build.

## Code0 experience

Code0 was installed in VS Code during preparation. Frigga sign-in was unavailable, so no Code0-assisted activity has been verified. Before submitting, use Code0 for these four tasks and record the suggestions, your independent checks and the outcomes.

1. Trace incident creation from React through Express to MongoDB.
2. Review validation and resolution rules.
3. Review dashboard accessibility and service health calculations.
4. Suggest edge cases for the integration tests.

## Limitations

Monitoring is simulated from incident records. The app has no authentication, real telemetry or multi-user permissions. It is intended for local demonstration. The register displays up to 500 records and summary calculations currently read all records. Add pagination, aggregation and access controls before production deployment.
