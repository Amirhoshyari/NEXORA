
# NEXORA Backend

Backend API for the NEXORA application.

## Technologies

- Node.js
- Express.js
- SQLite
- JWT Authentication
- bcryptjs

## Requirements

- Node.js
- npm

## Installation

Open a terminal inside the backend folder and run:

```bash
npm install
```

## Environment Configuration

Create a `.env` file in the backend folder:

```env
PORT=3000
JWT_SECRET=your_secret_key
```

Use a secure random secret for JWT_SECRET.

## Start Server

```bash
npm start
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | / | Server status |
| GET | /api/status | API status |
| POST | /api/register | Register user |
| POST | /api/login | Login user |

## Database

NEXORA uses SQLite to store user information.

Database file:

`database/nexora.sqlite`

## Security

- Passwords are hashed using bcryptjs.
- Authentication uses JWT.
- Environment secrets must not be uploaded to GitHub.
