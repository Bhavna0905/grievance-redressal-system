
# Contractor Grievance Redressal System

A role-based grievance management platform for contractors, project officers and administrators, featuring SLA tracking, automatic escalation and grievance resolution.

## Tech Stack

- **Frontend:** React.js, Vite, CSS
- **Backend:** Node.js, Express.js
- **Database:** MongoDB, Mongoose
- **Authentication:** JWT, bcryptjs
- **Deployment:** Vercel, Render, MongoDB Atlas

## Architecture

```text
       CONTRACTOR / OFFICER / ADMIN
                    |
                    v
          +-------------------+
          |  React + Vite     |
          |     Frontend      |
          +-------------------+
                    |
                 REST API
                    |
                    v
          +-------------------+
          |  Node.js +        |
          |  Express Backend  |
          +-------------------+
                    |
       +------------+------------+
       |            |            |
       v            v            v
  +---------+  +----------+  +----------+
  | Auth &  |  | Grievance|  | SLA &    |
  | Roles   |  | Management| | Escalation|
  +---------+  +----------+  +----------+
       |            |            |
       +------------+------------+
                    |
                    v
          +-------------------+
          |   MongoDB Atlas   |
          +-------------------+
```

## Key Features

- Role-based access: Contractor, L1, L2, L3 and Admin.
- Grievance submission, tracking and resolution.
- Package- and category-based officer routing.
- SLA calculation using working hours.
- Automatic escalation: L1 → L2 → L3 → Breached.
- SLA pause/resume during contractor responses.
- Private internal notes and attachments.
- Duplicate grievance detection.
- In-app notifications and audit logs.
- Admin dashboard with grievance analytics.
- Holiday and routing management.
- Contractor resolution acceptance and reopening.

## Data Model

| Model | Purpose |
|---|---|
| User | User details, roles and officer levels |
| Grievance | Grievance details, status, SLA and history |
| Routing | Package/category-based officer assignment |
| Holiday | Configured non-working days |
| Notification | In-app notifications |
| AuditLog | Activity and change history |
| TestClock | Development time simulation |

## Grievance Lifecycle

```text
             +-----------+
             | Submitted |
             +-----+-----+
                   |
                   v
          +----------------+
          | Acknowledged   |
          +-------+--------+
                  |
                  v
          +----------------+
     +--->| Under Review   |<---+
     |    +-------+--------+    |
     |            |             |
     |            v             |
     |    +----------------+    |
     +----| Awaiting       |----+
          | Contractor     |
          +----------------+
                  |
                  v
          +----------------+
          |   Resolved     |
          +-------+--------+
                  |
             +----+----+
             |         |
             v         v
         +--------+ +----------+
         | Closed | | Reopened |
         +--------+ +----------+

SLA ESCALATION:
L1  --->  L2  --->  L3  --->  Breached
```

## SLA Assumptions

- Working hours: 09:30 AM – 06:00 PM IST.
- One working day = 8.5 working hours.
- Sundays, 2nd/4th Saturdays and configured holidays are excluded.
- SLA pauses during Awaiting Contractor status.
- Expired SLA triggers automatic escalation.
- Resolved grievances auto-close after 10 working days without a response.
- Contractors can reopen grievances within 10 working days of resolution.
- Routing changes apply only to newly submitted grievances.

## Setup & Installation

### 1. Clone Repository

```bash
git clone https://github.com/Bhavna0905/grievance-redressal-system.git
cd grievance-redressal-system
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret
NODE_ENV=development
```

Start backend:

```bash
npm run dev
```

Backend runs at `http://localhost:5000`.

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start frontend:

```bash
npm run dev
```

Frontend runs at `http://localhost:5173`.

### 4. Run Tests

```bash
cd backend
npm test
```

## Assumptions & Design Decisions

- Public registration creates contractor accounts only.
- Officer and admin accounts are managed administratively.
- Contractors can access only their own company's grievances.
- Internal notes and attachments are restricted to officers and admins.
- Routing changes affect only new grievances; existing grievances retain their routing snapshot.
- Duplicate detection checks the same contractor, package and category within 30 days.
- Email delivery is not required; notification records are maintained in-app.
- TestClock is intended for development and testing.

## Live Deployment

- **Frontend:** https://grievance-redressal-system-alpha.vercel.app/
- **Backend:** https://grievance-backend-cddd.onrender.com
- **Database:** MongoDB Atlas
