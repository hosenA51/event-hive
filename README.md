# EventHive — Event Booking Management API

EventHive is a RESTful backend API for managing events and ticket bookings. It allows users to register as attendees or organizers, authenticate securely, create and manage events, book event tickets, view their bookings, and cancel bookings.

## Live API

- **Production URL:** https://event-hive-liart-five.vercel.app/
- **API Base URL:** `https://event-hive-liart-five.vercel.app/api/v1`

## Technologies Used

- Node.js
- Express.js 5
- TypeScript
- PostgreSQL
- Native PostgreSQL `pg` Pool
- JSON Web Token (JWT)
- bcrypt
- tsup
- Vercel
- NeonDB

## Features

- User signup and login
- Role-based access control (Attendee and Organizer)
- Secure password hashing
- JWT-based authentication
- Create, retrieve, update, and delete events
- Search events by title or description
- Book event tickets
- View authenticated user's bookings
- Cancel bookings
- Automatic available-seat management
- Centralized error handling
- Parameterized SQL queries

## Project Structure

The project follows a feature-based layered architecture.

```text
event-hive/
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── config/
│   ├── middleware/
│   ├── modules/
│   │   ├── auth/
│   │   ├── event/
│   │   └── booking/
│   └── utils/
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── vercel.json
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone <https://github.com/hosenA51/event-hive>
```

### 2. Navigate to the project directory

```bash
cd event-hive
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a local `.env` file by copying the provided `.env.example` file.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux:**

```bash
cp .env.example .env
```

Open `.env` and replace the placeholder values with your actual configuration:

```env
PORT=5000
DATABASE_URL=your_database_connection_string
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
```

Do not commit your actual `.env` file or expose secret values.

### 5. Run the development server

```bash
npm run dev
```

### 6. Build the project

```bash
npm run build
```

### 7. Start the production server locally

```bash
npm start
```

## Environment Variables

| Variable | Description |
|---|---|
| `PORT` | Port number for the server |
| `DATABASE_URL` | PostgreSQL database connection string |
| `JWT_SECRET` | Secret key used to sign JWT tokens |
| `JWT_EXPIRES_IN` | JWT expiration time, for example `7d` |

## API Documentation

All API endpoints use the following base URL:

```text
https://event-hive-liart-five.vercel.app/api/v1
```

### Authentication

#### 1. Signup

**POST** `/auth/signup`

Register a new user.

**Authentication:** Not required.

Request body:

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "123456",
  "role": "attendee"
}
```

The `role` field is optional. If omitted, the default role is `attendee`.

Available roles:

- `attendee`
- `organizer`

**Success status:** `201 Created`

#### 2. Login

**POST** `/auth/login`

Authenticate an existing user.

**Authentication:** Not required.

Request body:

```json
{
  "email": "john@example.com",
  "password": "123456"
}
```

**Success status:** `200 OK`

A successful login returns an authentication token and user information. Use the returned token to access protected endpoints.

------------------------------------------------------------------------

### Events

#### 3. Create Event

**POST** `/events`

Create a new event.

**Authentication:** Required  
**Authorization:** Organizer only

Request headers:

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

Request body:

```json
{
  "title": "Web Development Conference",
  "description": "A conference for web developers",
  "category": "Technology",
  "date": "2027-01-15T10:00:00",
  "location": "Sylhet",
  "total_seats": 100,
  "price": 500
}
```

The `organizer_id` is obtained from the authenticated user's JWT token. The API initializes `available_seats` using `total_seats`.

**Success status:** `201 Created`

Example response:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "Web Development Conference",
    "description": "A conference for web developers",
    "category": "Technology",
    "date": "2027-01-15T10:00:00.000Z",
    "location": "Sylhet",
    "total_seats": 100,
    "available_seats": 100,
    "price": "500",
    "organizer_id": 2,
    "created_at": "2026-12-01T10:00:00.000Z",
    "updated_at": "2026-12-01T10:00:00.000Z"
  }
}
```

#### 4. Get All Events

**GET** `/events`

Retrieve all events.

**Authentication:** Not required.

Optional search query:

```text
GET /events?search=typescript
```

The search checks event titles and descriptions using a case-insensitive partial match. Results are ordered by creation date, newest first. If no events match, the API returns an empty array.

**Success status:** `200 OK`

#### 5. Get Single Event

**GET** `/events/:id`

Retrieve a single event, including organizer information.

**Authentication:** Not required.

Example:

```text
GET /events/1
```

**Success status:** `200 OK`

Example response:

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "Web Development Conference",
    "description": "A conference for web developers",
    "category": "Technology",
    "date": "2027-01-15T10:00:00.000Z",
    "location": "Sylhet",
    "total_seats": 100,
    "available_seats": 100,
    "price": "500",
    "organizer_id": 2,
    "created_at": "2026-12-01T10:00:00.000Z",
    "updated_at": "2026-12-01T10:00:00.000Z",
    "organizer": {
      "id": 2,
      "name": "Jane Organizer",
      "email": "jane@example.com"
    }
  }
}
```

#### 6. Update Event

**PATCH** `/events/:id`

Update an existing event.

**Authentication:** Required  
**Authorization:** Only the organizer who owns the event can update it.

Only the fields included in the request body are updated.

Example request body:

```json
{
  "title": "Updated Web Development Conference",
  "total_seats": 120
}
```

If `total_seats` is updated, the new total cannot be lower than the number of tickets already booked with confirmed status. Available seats are recalculated accordingly.

**Success status:** `200 OK`

#### 7. Delete Event

**DELETE** `/events/:id`

Delete an event.

**Authentication:** Required  
**Authorization:** Only the organizer who owns the event can delete it.

An event with confirmed bookings cannot be deleted. Cancelled bookings may be deleted along with the event according to the database relationship.

**Success status:** `200 OK`

Example response:

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

------------------------------------------------------------------------

### Bookings

#### 8. Book Event Tickets

**POST** `/bookings`

Book tickets for an event.

**Authentication:** Required  
**Authorization:** Attendee and Organizer

Request headers:

```http
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

Request body:

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

Both `event_id` and `tickets_booked` must be positive integers.

The API automatically:

- Calculates the total price (`event price × tickets booked`).
- Decreases the event's available seats.
- Creates the booking with `confirmed` status.

A user cannot book their own event, book a past event, or book more tickets than the available seats.

**Success status:** `201 Created`

Example response:

```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 3,
    "tickets_booked": 2,
    "total_price": "1000",
    "status": "confirmed",
    "created_at": "2026-12-01T10:00:00.000Z",
    "updated_at": "2026-12-01T10:00:00.000Z"
  }
}
```

#### 9. Get User Bookings

**GET** `/bookings`

Retrieve bookings belonging to the authenticated user.

**Authentication:** Required.

The API returns only the authenticated user's bookings, ordered by creation date, newest first. Each booking includes its associated event's ID, title, date, and location. If the user has no bookings, the API returns an empty array.

**Success status:** `200 OK`

Example response:

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "Web Development Conference",
        "date": "2027-01-15T10:00:00.000Z",
        "location": "Sylhet"
      },
      "tickets_booked": 2,
      "total_price": "1000",
      "status": "confirmed",
      "created_at": "2026-12-01T10:00:00.000Z"
    }
  ]
}
```

#### 10. Cancel Booking

**PATCH** `/bookings/:id/cancel`

Cancel an existing booking.

**Authentication:** Required.

Only the owner of the booking can cancel it. No request body is required.

Example:

```text
PATCH /bookings/1/cancel
```

When a booking is successfully cancelled:

- The booking status changes to `cancelled`.
- The booked tickets are returned to the event's available seats.

A booking cannot be cancelled more than once or after its event has started.

**Success status:** `200 OK`

Example response:

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 3,
    "tickets_booked": 2,
    "total_price": "1000",
    "status": "cancelled",
    "created_at": "2026-12-01T10:00:00.000Z",
    "updated_at": "2026-12-01T11:00:00.000Z"
  }
}
```

------------------------------------------------------------------------

## Authentication and Authorization

EventHive uses JSON Web Token (JWT) for authentication and role-based access control (RBAC).

### Authentication Header

Protected endpoints require an authentication token in the request headers:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

The API also accepts a token without the `Bearer` prefix.

The authentication middleware verifies the token and attaches the authenticated user's ID and role to the request. Missing, invalid, or expired tokens are rejected.

### User Roles

The application supports two roles:

- `attendee`
- `organizer`

### Role-Based Access Control

| Operation | Access |
|---|---|
| Signup | Public |
| Login | Public |
| View all events | Public |
| View a single event | Public |
| Create an event | Organizer |
| Update an event | Organizer who owns the event |
| Delete an event | Organizer who owns the event |
| Book event tickets | Authenticated attendee or organizer |
| View bookings | Authenticated user; own bookings only |
| Cancel a booking | Authenticated user; own booking only |

## Error Handling

The API uses centralized error handling and consistent JSON error responses.

### Standard Error Response

```json
{
  "success": false,
  "message": "Event not found"
}
```

Unexpected server errors return a generic message and do not expose internal error details.

### HTTP Status Codes

| Status Code | Description |
|---|---|
| `400 Bad Request` | Invalid input or business rule violation |
| `401 Unauthorized` | Missing, invalid, or expired authentication token |
| `403 Forbidden` | User does not have permission to perform the operation |
| `404 Not Found` | Requested resource does not exist |
| `409 Conflict` | Operation conflicts with the current resource state |
| `500 Internal Server Error` | Unexpected server-side error |

## Technical Interview Video

The technical interview video submission for this project is available in the following Google Drive folder.

**Interview Video Folder:**  
[Watch Technical Interview Videos](https://drive.google.com/drive/folders/1j2df_DO2dz1VjxmX2vDDZ5ytcMMtk6EC?usp=sharing)

The videos cover the following topics:

1. JWT Authentication
2. SQL Injection and Parameterized Queries

## Deployment

The backend application is deployed on Vercel.

- **Live URL:** https://event-hive-liart-five.vercel.app/
- **Database:** PostgreSQL (NeonDB)

------------------------------------------------------------------------
