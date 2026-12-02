# NEXORA – API Documentation

## 1. Overview

NEXORA Backend API provides services for authentication, task management, notes, reminders and AI assistant integration.

## 2. Base URL

http://localhost:3000/api

## 3. Authentication

Authentication uses JSON Web Tokens (JWT).

### Register
- Method: POST
- Endpoint: /register
- Required fields:
  - email
  - password

### Login
- Method: POST
- Endpoint: /login
- Required fields:
  - email
  - password

## 4. Protected Routes

Protected endpoints require:

Authorization: Bearer TOKEN

## 5. Main API Modules

- Authentication
- Tasks
- Notes
- Calendar
- Reminders
- AI Assistant

## 6. Database

Database Engine: SQLite

Database File: backend/database/nexora.sqlite

## 7. Error Handling

The API returns JSON responses containing appropriate status codes and error messages.

## 8. Security

- Password hashing with bcryptjs
- JWT authentication
- Environment variables for secrets
- Protected API endpoints

## 9. Development

Backend runs on port 3000.