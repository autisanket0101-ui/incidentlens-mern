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
AI Development Experience: Using Code0

I used the Code0 VS Code extension (Code-Zero agent, OpenRouter free auto model, "asks first" mode) as a code reviewer and test-planning assistant for IncidentLens. I ran four focused review sessions, each with a short excerpt of my MERN code and "no tools, edits or commands," so Code0 only advised and I made every change myself. Screenshots are in /docs.

1. Verifying incident creation (POST /api/incidents)
Asked: Which read-back check proves that normalization and persistence work after React sends the form to Express and Mongoose saves it?
Code0's answer: After the POST, fetch the incident by _id and check that title is trimmed, severity defaults to Medium, status defaults to Reported, and timeline has the initial entry.
Verified myself: [Sent a title with extra spaces, then did a separate GET by _id and checked the stored document in MongoDB, rather than trusting the 201 response body.]
Outcome: [Added a Supertest case for the read-back.]
2. Concurrent resolution (POST /resolve)
Asked: Which checks prove data integrity when two users resolve the same incident at once?
Code0's answer: The {status: {$ne: 'Resolved'}} condition in findOneAndUpdate lets only one resolver win per _id, and the $push keeps the audit entry.
Verified myself: Code0 was imprecise on one point. It credited runValidators with enforcing a non-blank rootCause and said that case returns 404. In my code the blank check is route-level validation (a 400), the 404 comes only from "no matching document," and runValidators just runs schema validators on the update. The real guarantee is that a single-document findOneAndUpdate is atomic. [Confirm against your code.] [Tested with Promise.all firing two resolve requests: exactly one 200, one 404, and one resolve entry in the timeline.]
Outcome: [Added a concurrency test.]
3. Dashboard status logic and accessibility
Asked: What multiple-incident test and keyboard accessibility check should I add for the dashboard (Down if any active incident is Critical, Degraded for other active incidents, Healthy otherwise)?
Code0's answer: Create three incidents (one Critical, two Degraded) on distinct services and assert Down / Degraded / Healthy, including Healthy once none remain. It also suggested tabbing to each ServiceCard button and checking focus and aria-label.
Verified myself: Because ServiceCard is a native <button> that already contains badge text, name and count, its accessible name comes from that content. Adding aria-label is unnecessary and would override the visible text, so I asserted on the button's accessible name instead. [Confirm what you did.] [Also tabbed through the cards manually in the browser.]
Outcome: [Added the multi-incident dashboard test and keyboard check.]
4. Test isolation bug (409 on /api/demo/seed)
Asked: Why did my Supertest suite break when test 1 created a report and test 3 expected the seed route to return 409?
Code0's answer: The tests share one collection, so state leaks between them. Seed's Incident.exists({}) check behaves according to what earlier tests left behind. Clear the collection in beforeEach (or use separate test databases) and add tests that seed, assert four records exist, and confirm a later POST succeeds.
Verified myself: [Reproduced the failure, added Incident.deleteMany({}) in beforeEach.] Once the collection is cleared before every test, the 409 test must create its own data first (seed once, then seed again), or it will never see a 409. [Rewrote test 3 that way and re-ran the suite in different orders.]
Outcome: [The suite passes regardless of test order, and I added tests that seeded data is preserved.]
Reflection

Code0 was most useful for finding test gaps and diagnosing the isolation bug. It was less reliable on details like which mechanism returns which status code, so I checked each suggestion against my code and tests before applying it.

Notes:

Code0 only reviewed excerpts and made no edits, so don't claim it wrote code for you.
Delete any bracket you can't honestly fill. They can ask about any of it in the follow-up.
Your Review 1 excerpt uses Incident.create({...req.body, ...}). They may ask about mass assignment, since a client could send status or rootCause directly. Be ready to explain how you handle it, or whitelist the fields (title, service, severity, owner).

## Limitations

Monitoring is simulated. The application has no authentication, role controls or live monitoring feed. Use it locally with demonstration data. The register filters up to 500 records in the browser, while the summary reads the full collection. A larger deployment would need server-side pagination, aggregation and access controls.
