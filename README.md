# LabFix – Smart Laboratory Equipment Issue Tracker

**Report. Track. Resolve.**

LabFix centralizes equipment issue reporting for college laboratories. Students report faults and track their requests, lab staff record repairs, and administrators manage equipment and monitor issue trends.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, Axios, React Router, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |

## Architecture overview

The React frontend runs with Vite and uses Axios to call the Node.js and Express REST API. The API validates requests and uses Mongoose to read and write application data in MongoDB Atlas.

After sign-in, the frontend sends the JWT with authenticated API requests. Express middleware verifies the token, loads the user's current role, and enforces access to protected operations. Issue routes also restrict Students to their own reports.

## User roles

| Role | Capabilities |
| --- | --- |
| Student | Register and sign in, browse equipment, submit reports, and track the status and timeline of their own reports in **My issues** and equipment history. |
| Lab Staff | Open **Reported issues** to review all reports, advance their status, and add repair notes. Review issue and repair history by equipment. |
| Admin | Add and edit equipment, review equipment history, update issue statuses and repair notes, and view analytics on the Admin dashboard. |

## Core features

- Role-based access protects frontend routes and API operations. Public registration creates Student accounts.
- Equipment search and filtering are available to signed-in users. Equipment creation and updates require an Admin account.
- Students submit issue reports with an equipment item, category, description, and priority. Duplicate active reports for the same equipment and normalized category are prevented.
- Issues advance from **Pending → In Progress → Resolved**. Repair notes and a chronological timeline record issue activity.
- Issue updates use a revision check to detect conflicting edits. Equipment history groups reports by equipment while respecting each user's access.
- The issue list supports status filtering and pagination. Data views provide loading, empty, error, and retry states.
- Admin analytics show equipment and issue totals, status counts, up to five equipment items ranked by issue count, and recent reports.

## Project structure

```text
frigga_project/
├── client/
│   └── src/            React pages, components, authentication context, and API client
├── server/
│   ├── config/         MongoDB connection
│   ├── controllers/    Request handling and application logic
│   ├── middleware/     Authentication and role checks
│   ├── models/         Mongoose schemas
│   └── routes/         Express API routes
├── screenshots/        Application screenshots
└── README.md
```

## API endpoints

Send an `Authorization: Bearer <token>` header for authenticated requests. Students can read only their own issue reports, including in equipment history. Staff and Admins can read all reports.

| Area | Method and endpoint | Access |
| --- | --- | --- |
| Authentication | `POST /api/auth/register` | Public, Student registration |
| Authentication | `POST /api/auth/login` | Public |
| Authentication | `GET /api/auth/me` | Any signed-in user |
| Authentication | `GET /api/auth/admin-check` | Admin |
| Equipment | `GET /api/equipment` | Any signed-in user |
| Equipment | `GET /api/equipment/:id` | Any signed-in user |
| Equipment | `POST /api/equipment` | Admin |
| Equipment | `PUT /api/equipment/:id` | Admin |
| Issues | `GET /api/issues` | Student (own reports), Staff, Admin |
| Issues | `GET /api/issues/:id` | Student (own report), Staff, Admin |
| Issues | `POST /api/issues` | Student |
| Issues | `PATCH /api/issues/:id` | Staff, Admin |
| Analytics | `GET /api/analytics` | Admin |
| Health | `GET /api/health` | Public |

## Local setup

**Prerequisites** — Node.js 20.19 or later in the 20.x series, or Node.js 22.12 or later (Vite requires `^20.19.0 || >=22.12.0`), plus npm, Git, and a MongoDB Atlas account with a cluster and database user.

For local setup, grant the Atlas database user in `MONGO_URI` the `readWrite` role scoped to the `labfix` database. This supports account seeding, equipment creation, application reads and writes, and Mongoose collection and index initialization. A custom role must grant all equivalent privileges required by those operations, including `listIndexes` on `labfix.issues`. [Atlas database user roles](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)

Install MongoDB Shell (`mongosh`) to run the index setup and verification commands.

### 1. Clone the repository

```bash
git clone https://github.com/Rishapthij/frigga_project.git frigga_project
cd frigga_project
```

### 2. Configure and start the backend

From the repository root, install the backend dependencies.

```bash
cd server
npm install
```

Create `server/.env` locally and replace the placeholders with your own values. Git ignores local environment files.

```dotenv
MONGO_URI=<your_mongodb_atlas_connection_string>
JWT_SECRET=<your_strong_secret>
PORT=5000
```

The backend connects to the `labfix` database. In Atlas, add your current IP address to the project's IP access list so the local server can connect.

Start the backend from `server/`.

```bash
node server.js
```

Check [the local health endpoint](http://localhost:5000/api/health) after the server starts.

### 3. Start and build the frontend

Open a second terminal at the repository root.

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite. The default API base URL is `http://localhost:5000/api`. If your backend uses a different address or port, set `VITE_API_BASE_URL` in `client/.env.local` to the full API base URL, including `/api`, then restart Vite.

To produce a frontend build, run this from `client/`.

```bash
npm run build
```

### 4. First-run accounts and equipment

1. To create the initial Admin, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your local `server/.env` alongside `MONGO_URI`. Use a valid email and a password of at least 8 characters and at most 72 UTF-8 bytes. From `server/`, run:

   ```bash
   node seedAdmin.js
   ```

   The script skips creation if an Admin account already exists.
2. Sign in as Admin, open **Equipment**, and use **Add Equipment** to create at least one item. A Student needs an existing item to report an issue. Verify the [required database index](#required-database-index) before submitting a report.
3. To create a Staff account, keep `MONGO_URI` configured in `server/.env` and run the following from `server/` in an interactive terminal:

   ```bash
   node seedStaff.js
   ```

   The script prompts for a name, an unused email, and a password entered twice with hidden input. Use a nonblank password of at least 8 characters and at most 72 UTF-8 bytes.

## Required database index

The Issue model sets `autoIndex: false`. Before enabling issue reporting, verify that the `issues` collection in the `labfix` database has the following index.

The database account that creates the index needs `createIndex` permission on `labfix.issues`. If that account also verifies the index with `db.issues.getIndexes()`, it additionally needs `listIndexes` on the same collection. A separate application account also needs `listIndexes` because the backend checks the index before accepting new reports. The documented `readWrite` role scoped to `labfix` provides the required access for the normal local setup.

| Setting | Value |
| --- | --- |
| Keys | `{ equipment: 1, categoryKey: 1 }` |
| Name | `unique_active_issue_per_equipment_category` |
| Unique | `true` |
| Partial filter | `{ status: { $in: ["Pending", "In Progress"] } }` |

In Atlas, open your cluster and choose **Connect → Shell**. Copy the supplied `mongosh` command into your terminal and authenticate with the database account authorized to create the index. After connecting, select the application database. [Atlas Shell connection guide](https://www.mongodb.com/docs/atlas/mongo-shell-connection/)

```text
use labfix
```

If the index already exists, verify its definition with `db.issues.getIndexes()` and skip the creation command.

For an existing database where the index is absent, inspect active issues and backfill missing or incorrect `categoryKey` values before creating the index. Use the same normalization as the application for each issue's category. Trim leading and trailing whitespace, collapse internal whitespace to a single space, and convert to lowercase. Auditing only identifies affected records. Backfilling is a separate update. Resolve duplicate active equipment/category pairs before building the index.

Run the following command only for a fresh database or when the index is absent.

```javascript
db.issues.createIndex(
  { equipment: 1, categoryKey: 1 },
  {
    name: "unique_active_issue_per_equipment_category",
    unique: true,
    partialFilterExpression: {
      status: { $in: ["Pending", "In Progress"] }
    }
  }
)
```

The partial filter enforces uniqueness for active reports and allows a new report after an earlier one is resolved. The backend checks that the index is usable and returns HTTP `503` when it is unavailable for a new issue. The schema also declares indexes for reporter and equipment history queries. Check Atlas separately for their installation status.

## Testing and validation

### Manual checks

I ran LabFix locally with MongoDB Atlas and performed these manual checks:

- I checked the Atlas connection and the backend health endpoint.
- I signed in as Admin, Lab Staff, and Student.
- I submitted a Student issue report and verified that it was saved in Atlas.
- I checked Staff status updates, saved repair notes, and the issue timeline.
- I verified that an active duplicate was rejected and a new report was accepted after the earlier issue was resolved.
- I compared the Admin dashboard's analytics with the issue records in Atlas.

The backend's `npm test` script is a placeholder. There is currently no configured automated backend test suite.

### Manual verification checklist

Use a development Atlas cluster and verify the required index. Register a Student account and use the first-run steps above to provision the Admin and Staff accounts.

Choose a fresh equipment/category pair for each complete run so a Pending report left by a previous run cannot block the first submission. A category that differs only in case or whitespace is the same category after normalization. Within a run, reuse the same equipment and category for the duplicate and re-reporting checks.

| Check | Steps | Expected result |
| --- | --- | --- |
| Report and verify persistence | As Student, report an issue for the fresh equipment/category pair and record the ticket ID. Refresh **My issues** and look up that ticket ID in `labfix.issues` in Atlas. | The same ticket appears in the app and Atlas with the selected equipment, category, and **Pending** status. |
| Reject an active duplicate | As the same Student, submit another report for the same equipment and category while the first is Pending. | The API returns HTTP `409` with `ACTIVE_ISSUE_EXISTS`. The app shows the duplicate message and Atlas contains no second report for that attempt. |
| Update a repair | As Staff, open the first ticket, move it to **In Progress**, add a repair note, then move it to **Resolved**. | The issue details show the saved note and final status. The timeline includes the creation, both status changes, and the note in chronological order. |
| Report again after resolution | As Student, submit a new report for the same equipment and category after the first ticket is Resolved. | A new **Pending** ticket with a different ID appears. The earlier ticket remains **Resolved**. |
| Compare Admin analytics with Atlas | As Admin, open the dashboard and compare its totals, status counts, equipment ranking, and recent reports with `labfix.equipment` and `labfix.issues` in Atlas. | Totals and status counts match the stored records. The ranking shows up to five existing equipment items ordered by issue count, and recent reports match the five newest tickets or all tickets if there are fewer. |

## AI Development Experience

I designed, developed, integrated, debugged, and tested LabFix as a student developer for the Frigga Cloud Labs MERN Stack Developer Internship assessment. I used the Code0 VS Code extension for independent, read-only reviews at multiple stages. Code0 helped me identify potential bugs, check edge cases, review API handling, and evaluate implementation quality. I examined the findings, applied the necessary corrections, and independently checked the results described below.

### 1. Authentication and role-based access control

- **Code0 review** — Code0 reviewed the authentication and backend validation code, including Student registration, JWT sign-in, and server-side checks for protected operations.
- **My verification** — I successfully signed in locally as a Student, Lab Staff member, and Admin.
- **Outcome** — Public registration assigns the Student role. The backend verifies the JWT and checks the authenticated user's current role before granting access to protected operations.

### 2. Backend validation, API handling, and error management

- **Code0 review** — Code0 flagged the need for explicit role checks on issue read routes, handling of missing revision and timeline fields in older records, and a limit on deep pagination.
- **My verification** — I checked the backend health endpoint and verified that a valid Student report was saved in Atlas.
- **Outcome** — Issue read routes explicitly allow Student, Lab Staff, and Admin. Issue updates handle missing or null revision and timeline fields in older records. Pagination rejects offsets above 10,000.

### 3. Duplicate active issue prevention and MongoDB index enforcement

- **Code0 review** — Code0 reviewed the Issue model and report-creation workflow, including how older issue records are handled.
- **My verification** — I checked that an active duplicate was rejected and that a new report was accepted after the earlier one was resolved. The [independent Atlas verification](#independent-mongodb-atlas-verification) below records the separate index and data checks.
- **Outcome** — The backend checks that the unique partial index is usable before saving a new report. The index enforces uniqueness for each equipment and normalized category pair while an issue is Pending or In Progress.

### 4. Issue status, repair notes, timeline, and equipment history

- **Code0 review** — Code0 flagged repair updates whose outcome was uncertain and stale detail responses when an equipment-history disclosure was collapsed and reopened.
- **My verification** — I checked Staff status updates, saved repair notes, and the issue timeline. The role-specific screenshots show the rendered equipment history views.
- **Outcome** — Repairs follow Pending → In Progress → Resolved, with status changes and notes recorded in the timeline. An uncertain save preserves the local draft and checks the latest issue with a GET request. Reopening equipment history fetches fresh details and ignores responses from canceled requests.

### 5. Admin analytics and frontend data handling

- **Code0 review** — Code0 flagged blank recent-issue status labels and response validation that treated an explicit null `otherIssues` value as an omitted field.
- **My verification** — I compared the Admin dashboard's analytics with the issue records in Atlas.
- **Outcome** — Blank statuses display **Unknown**. The dashboard derives `otherIssues` only when the API omits it. If supplied, the count must equal total issues minus the Pending, In Progress, and Resolved counts.

### Independent MongoDB Atlas Verification

After the Code0 review, a separate verification connected directly to the `labfix-cluster` Atlas cluster using MongoDB Shell 2.5.10 and confirmed that the `labfix` database exists.

- The index definition on the `issues` collection was checked. The index was named `unique_active_issue_per_equipment_category`, with keys `{ equipment: 1, categoryKey: 1 }`, `unique: true`, and partial filter `{ status: { $in: ["Pending", "In Progress"] } }`.
- A read-only count query returned **0** active issues with a missing, null, or empty `categoryKey`.
- A read-only aggregation found **0** duplicate active `(equipment, categoryKey)` pairs using the stored values.

The shell session used read-only operations throughout and left database records and indexes unchanged. The results describe the database state at the time of verification. Checking every nonempty `categoryKey` against its normalized category and concurrent-request stress testing were outside the scope of these checks.

## Screenshots

### Student

| Report an issue | My issues |
| --- | --- |
| ![Student issue report form](screenshots/report_issue_student_dashboard.png) | ![Student issue list with status filters](screenshots/my_issues_student_dashboard.png) |

[Student dashboard](screenshots/02-student_login.png) · [Equipment listing](screenshots/_student_dashboard.png) · [Equipment history](screenshots/student_equipment_history.png) · [Read-only issue details](screenshots/student_issue_detail.png)

### Lab Staff

| Reported issues | Issue details and repair controls |
| --- | --- |
| ![Lab Staff view of reported issues](screenshots/labstaff_reported_issues.png) | ![Lab Staff issue details, timeline, and repair form](screenshots/labstaff_issue_details.png) |

[Lab Staff dashboard](screenshots/lab_staff_login.png) · [Equipment listing](screenshots/lab_staff_equipment_searching.png) · [Equipment history](screenshots/labstaff_equipment_history.png)

### Admin

| Dashboard and analytics | Equipment management |
| --- | --- |
| ![Admin analytics with issue counts, equipment rankings, and recent reports](screenshots/admin_dashboard.png) | ![Admin equipment listing with add and edit controls](screenshots/admin_lab_equipment.png) |

[Edit equipment](screenshots/admin_edit_lab_equipment.png) · [Equipment history](screenshots/admin_equipment_history.png) · [Reported issues](screenshots/admin_reported_issues.png) · [Issue details and repair controls](screenshots/Issue%20Details%20with%20Admin%20repair%20controls.png)

### Common

| Sign in | Student registration |
| --- | --- |
| ![Shared LabFix sign-in page](screenshots/01-login.png) | ![Public Student registration form](screenshots/student_registration.png) |

## Known Limitations

- **Automated testing** — The backend's `npm test` script is a placeholder, and an automated backend test suite is not configured. Validation has used the [documented manual checks](#testing-and-validation).
- **Deployment** — LabFix has been run locally with MongoDB Atlas. Public deployment is outside the current project setup.
- **Concurrency testing** — The [unique partial index](#required-database-index) enforces one active issue per equipment and normalized category pair. Simultaneous submissions have not been stress-tested.

## Project status

LabFix has been run locally with MongoDB Atlas. A public deployment is outside the current project setup.
