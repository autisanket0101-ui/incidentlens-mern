# IncidentLens

IncidentLens helps a small operations team answer three questions during an outage. Which service is affected? Who is investigating? What fixed the problem? The dashboard calculates service health from incidents stored in MongoDB.

![IncidentLens dashboard showing service health, active incidents and seven days of activity](overview.png)

## Features and walkthrough

1. On a fresh local launch, **Overview** shows four sample incidents. Three are active, one is critical and the resolved incident took 45 minutes.
2. Choose **Simulate incident** for Database. The service changes from Healthy to Down. You can also press **N** to report an incident manually.
3. Select the Database service card, open the new incident and add an investigation update. Use **Edit details** to assign an owner. The status should remain Investigating.
4. Choose **Resolve incident** and enter a root cause. Database returns to Healthy if no other active reports remain. Reload and filter by **Resolved** to see the saved timeline.
5. Select a bar in the seven-day chart and choose **View incidents**. Combine the date with search, severity, service or status filters. **Clear filters** resets the register.

## Quick start

Use Node.js 22.12 or newer, npm and Git. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```sh
git clone https://github.com/autisanket0101-ui/incidentlens-mern.git
cd incidentlens-mern
npm run install:all
npm run dev:local
```

Open [IncidentLens](http://127.0.0.1:5173). The first launch downloads MongoDB 7.0.24. The local launcher starts MongoDB, Express on port 5000 and Vite on port 5173. It loads four examples only when the database is empty. Data persists in the ignored `server/.mongodb-local` directory. Stop with Ctrl+C.

Check [API health](http://127.0.0.1:5000/api/health) for `"database":"connected"`. If the default ports are busy, choose alternatives in PowerShell and open [port 5573](http://127.0.0.1:5573).

```powershell
$env:INCIDENTLENS_API_PORT = '5500'
$env:INCIDENTLENS_WEB_PORT = '5573'
npm.cmd run dev:local
```

### Using an existing database

After installing dependencies, copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your local or Atlas connection string. Keep this file private. Start the database and run `npm run dev`. Use **Load sample data** in an empty workspace or run `npm run seed --prefix server`.

To serve the compiled app through Express, run `npm run build` followed by `npm start` with the database configured. Open [localhost:5000](http://localhost:5000/).

## Architecture

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| UI | React 19, Vite, [main.jsx](client/src/main.jsx) | Forms, filters, service cards, timelines and charts |
| HTTP client | [api.js](client/src/api.js) | Send JSON to relative API paths and surface error messages |
| API | Node.js, Express 5, [app.js](server/src/app.js) | Validate requests, enforce lifecycle rules and calculate dashboard metrics |
| Storage | MongoDB, Mongoose, [model.js](server/src/model.js) | Store each incident with its timestamps and timeline |
| Local setup | [dev-local.js](scripts/dev-local.js), [seed-data.js](server/src/seed-data.js) | Check ports, launch services and seed an empty database |

### Incident lifecycle

Adding a note appends the event and changes the status to Investigating in one MongoDB update. Resolution requires a nonempty cause. The update matches only an active record and writes the cause, timestamp, status and timeline entry together. If two requests try to resolve the same incident, only the first matching write succeeds.

A service is **Down** when any active incident is critical, **Degraded** when only noncritical incidents remain and **Healthy** when no incidents remain active. The chart counts reports by UTC creation date. Average resolution time includes only resolved incidents.

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/health` | Connection status |
| GET | `/api/summary` | Counts, service health, active severity totals and daily activity |
| GET | `/api/incidents` | Up to 500 newest matches with optional status, severity and service filters |
| POST | `/api/incidents` | Create a report with its first timeline entry |
| GET | `/api/incidents/:id` | Read an incident and its timeline |
| PATCH | `/api/incidents/:id` | Edit an active incident |
| POST | `/api/incidents/:id/notes` | Add a message and begin investigation |
| POST | `/api/incidents/:id/resolve` | Record the root cause and close the incident |
| POST | `/api/demo/seed` | Load four samples into an empty database |

For example, send this JSON to `POST /api/incidents`.

```json
{"title":"Search results delayed","service":"Search API","severity":"High","owner":"Alex"}
```

A successful create returns HTTP 201 with the ID, timeline and default Reported status. Invalid input returns 400. A missing record or a write to a closed incident returns 404. Seeding a populated database returns 409. Bodies larger than 16 KB return 413.

## Verification

Run `npm test` for the [seven integration tests](server/test/incidents.test.js) against an isolated MongoDB instance. Run `npm run build` to compile the frontend. With the development servers stopped, run `node scripts/dev-local.js --verify` to check the API and database through Vite and then exit.

| Check | Expected result |
| --- | --- |
| Create and read back | Trimmed title, defaults and reporting history persist |
| Validation | Bad IDs, filters, service names, malformed JSON and direct resolution attempts fail |
| Incident lifecycle | A note starts investigation and a root cause closes the incident |
| Competing resolutions | One request succeeds, the other returns 404 and only one resolution is recorded |
| Two incidents on a service | Resolving the critical incident leaves the service Degraded until the other incident closes |
| Seed protection | An existing report is preserved and a second seed leaves all four samples unchanged |

The original seed test implicitly relied on a report left by the lifecycle test. Running it alone exposed a 201 response where it expected 409. Each test now starts with an empty temporary collection and creates its own inputs.

## Code0 experience

The Frigga Code0 extension was installed and signed in. Its first review request stopped because the selected chat provider was disconnected. The tests above were run independently.

## Limitations

Monitoring is simulated. The application has no authentication, role controls or live monitoring feed. Use it locally with demonstration data. The register filters up to 500 records in the browser, while the summary reads the full collection. A larger deployment would need server-side pagination, aggregation and access controls.
