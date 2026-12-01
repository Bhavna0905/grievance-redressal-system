# Contractor Grievance Redressal System

A full-stack MERN application designed to manage contractor grievances, track SLA deadlines, and automatically escalate unresolved grievances through multiple officer levels.

## Tech Stack

**Frontend**
- React.js (Vite)
- JavaScript
- Tailwind CSS

**Backend**
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication
- bcrypt.js
- Multer

## Features

### 1. Authentication & Role-Based Access
- Secure user registration and login.
- JWT-based authentication.
- Role-based access for Contractors, Officers (L1, L2, L3), and Admin.
- Password hashing using bcrypt.

### 2. Contractor Grievance Management
- Submit grievances with package, category, subject, description, claim amount, and related reference.
- Upload grievance attachments.
- Track grievance status.
- View only grievances belonging to the contractor's account.
- Link similar previously submitted grievances.

### 3. Officer Management
- Officers can acknowledge and manage assigned grievances.
- Update grievance status.
- Request additional information from contractors.
- Add private internal notes and attachments.
- Record resolution remarks.

### 4. SLA Management
- Variant B: Working-hours-based SLA.
- Working hours: 09:30 AM – 06:00 PM (IST).
- Sundays, 2nd and 4th Saturdays, and configured holidays are excluded.
- SLA deadlines are calculated according to grievance level.
- SLA clock pauses while a grievance is awaiting contractor information.
- Original and updated deadlines are maintained.

### 5. Automatic Escalation
- Automatic escalation from L1 to L2 and L2 to L3 when SLA deadlines are breached.
- Grievances are marked as Breached after the L3 deadline.
- Routing snapshots preserve the assigned officers for existing grievances.
- Scheduled escalation checks run automatically.
- Atomic database updates help prevent duplicate escalations.

### 6. Admin Routing Management
- Configure officers for each package and grievance category.
- Assign L1, L2, and L3 officers.
- Update routing configurations for future grievances.

### 7. Private Notes & Attachments
- Internal notes are accessible only to authorized officers and admins.
- Internal attachments are protected through authenticated routes.
- Contractor APIs exclude internal notes and internal attachments.

### 8. Notifications
- In-app and email notification outbox records.
- Notifications for grievance submission, status changes, reopening, and escalation.
- Notification history and read status.

*Actual email delivery is not configured; email notifications are stored in the outbox.*

### 9. Admin Dashboard
- Open grievances grouped by level and category.
- Grievance ageing buckets.
- Officer-wise breach rate.
- Average resolution time.

### 10. Test Clock
- Development-only simulated server clock.
- Admin can change simulated time to test SLA deadlines and automatic escalation.
- Supports testing without waiting for actual deadlines.

## Grievance Workflow

`Submitted → Acknowledged → Under Review → Resolved`

Additional transitions:
- Under Review → Awaiting Contractor
- Awaiting Contractor → Under Review
- Resolved → Closed
- Resolved → Reopened
- L3 SLA breach → Breached

## Project Structure

```text
grievance-redressal/
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── uploads/
│   ├── scripts/
│   ├── .env
│   └── server.js
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
└── README.md
```

## Getting Started

### Prerequisites
- Node.js and npm
- MongoDB Atlas account or local MongoDB instance
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Bhavna0905/grievance-redressal-system.git
cd grievance-redressal
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
NODE_ENV=development
```

Start the backend:

```bash
npm run dev
```

Backend runs on:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on:

`http://localhost:5173`

## API Overview

| Module | Base Route |
|---|---|
| Authentication | `/api/auth` |
| Grievances | `/api/grievances` |
| Notifications | `/api/notifications` |
| Admin Dashboard | `/api/admin/dashboard` |
| Routing Management | `/api/admin/routings` |
| Test Clock | `/api/admin/test-clock` |

Protected endpoints require a valid JWT token. Admin and officer permissions are enforced through role-based middleware.

## Testing

The application supports development-time testing of:
- Working-hours SLA calculations.
- Holiday and non-working-day exclusions.
- SLA pause and resume.
- Automatic escalation using the Test Clock.
- Role-based access and private grievance information.

## Current Project Status

Core application modules implemented:
- Authentication and authorization.
- Contractor and officer grievance workflows.
- SLA calculation and automatic escalation.
- Admin routing and analytics.
- Private notes and attachments.
- Notification outbox.
- Development Test Clock.

Final work includes comprehensive automated test coverage, audit-trail verification, and end-to-end validation.

## Author

**Bhavna Meemroth**

GitHub: [Bhavna0905](https://github.com/Bhavna0905)