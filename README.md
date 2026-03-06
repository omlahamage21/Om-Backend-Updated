# GymPoint Backend

Node.js + Express (JavaScript) API for GymPoint. Runs separately from the frontend.

## Stack

- **Express** – web server
- **MongoDB** – database (official `mongodb` driver)
- **JWT** – auth tokens
- **bcryptjs** – password hashing
- **Joi** – request validation
- **Helmet** – security headers
- **express-rate-limit** – rate limiting
- **express-mongo-sanitize** – NoSQL injection prevention
- **morgan** – HTTP request logging
- **CORS** – configurable origins

## Setup

1. Install and run **MongoDB** locally or use [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).

2. In the backend folder:

```bash
cd backend
npm install
cp .env.example .env
# Edit .env: set SECRET_KEY and MONGODB_URI
npm run seed    # optional: create seed users (see below)
npm run dev
```

Server runs at `http://localhost:8000` by default.

## Seed users

Run `npm run seed` to create a demo gym and four users. All use the same password (set in `.env` as `SEED_PASSWORD`, default `GymPoint@123`):

| Email               | Role          |
|---------------------|---------------|
| master@gympoint.com | master_admin  |
| admin@gympoint.com  | gym_admin     |
| trainer@gympoint.com| trainer       |
| member@gympoint.com | member        |

The script creates one gym (**FitZone Gym**) and links gym_admin, trainer, and member to it. It skips if seed data already exists.

## Security

- **Helmet** – sets secure HTTP headers (X-Content-Type-Options, X-Frame-Options, etc.).
- **Rate limiting** – 100 requests per 15 minutes per IP (configurable via `RATE_LIMIT_MAX`).
- **Mongo sanitization** – strips `$` and `.` from user input to reduce NoSQL injection risk.
- **Joi validation** – all relevant request bodies and params are validated and sanitized.
- **JWT** – stateless auth; use a strong `SECRET_KEY` in production.
- **Error handler** – does not expose stack traces in production.

## Environment

| Variable                   | Description                                      |
|----------------------------|--------------------------------------------------|
| `PORT`                     | Server port (default 8000)                       |
| `NODE_ENV`                 | `development` or `production`                   |
| `SECRET_KEY`               | JWT signing secret (required in production)      |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime (default 60)                  |
| `BACKEND_CORS_ORIGINS`     | Comma-separated origins (e.g. http://localhost:5173) |
| `MONGODB_URI`              | MongoDB connection string                        |
| `MONGODB_DB_NAME`          | Database name (default `gympoint`)               |
| `RATE_LIMIT_MAX`           | Max requests per window (default 100)             |
| `SEED_PASSWORD`            | Password for seed users (default `GymPoint@123`) |

## API (match frontend)

- `POST /login` – body: `{ email, password }` → `{ token, user }`
- `POST /register` – body: `{ name, email, password, role?, gym_name? }` → user
- `GET /profile` – Bearer token → user
- `POST /gym/create` – (master_admin) create gym
- `GET /gym/dashboard` – dashboard stats
- `POST /members/add`, `GET /members/list`, `PUT /members/update/:id`, `DELETE /members/delete/:id`
- `POST /membership/create`, `GET /membership/list`
- `POST /payment/add`, `GET /payment/history`
- `POST /inquiry/add`, `GET /inquiry/list`
- `POST /ai/generate-plan`, `GET /ai/member-plan/:member_id`

Roles: `master_admin`, `gym_admin`, `trainer`, `member`.

All document IDs in responses are **strings** (MongoDB ObjectId hex). Use these same IDs in URLs and request bodies.

- **GET /** – API info, version, database status, and endpoint list.
- **GET /health** – Returns `ok` when DB is connected, `503` when disconnected.

---

## Deployment (Coolify / VPS with Docker)

The backend is container-ready for Coolify or any VPS.

### Build and run with Docker

```bash
cd backend
docker build -t gympoint-api .
docker run -p 8000:8000 \
  -e MONGODB_URI="your-mongodb-uri" \
  -e SECRET_KEY="your-secret" \
  -e BACKEND_CORS_ORIGINS="https://your-frontend.com" \
  gympoint-api
```

### Coolify

1. Create a new **Application** and connect your repo (or upload the `backend` folder).
2. Set **Build type** to **Dockerfile** (use the Dockerfile in `backend/`).
3. Add **Environment variables** in Coolify: `MONGODB_URI`, `SECRET_KEY`, `BACKEND_CORS_ORIGINS`, and optionally `MONGODB_DB_NAME`, `RATE_LIMIT_MAX`, `ACCESS_TOKEN_EXPIRE_MINUTES`.
4. Set **Port** to `8000` and expose it (or use a reverse proxy in Coolify).
5. Deploy. The container runs as non-root and listens on `0.0.0.0:8000`.

Alternatively use **Docker Compose** in Coolify and point to `docker-compose.yml`; ensure the same env vars are set in the Compose project.

### Docker Compose (optional)

```bash
cd backend
# Set env vars in .env or export them
docker compose up -d
```

Requires `package-lock.json` in the repo for `npm ci` in the Dockerfile. If missing, run `npm install` locally once to generate it.
# gympoint-backend
