<div align="center">

# Siora

### A modern commerce platform with a customer storefront and a powerful admin dashboard.

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind_CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

</div>

---

Siora is a full-stack commerce application built as a monorepo. It includes a React storefront, an administration dashboard, and a FastAPI backend, with Docker Compose configuration for running the complete stack.

## Features

- Product catalog, collections, search, filtering, and product variants
- Customer registration, sign-in, email verification, and password recovery
- Shopping cart, favorites, coupons, checkout, and order tracking
- Customer address book and configurable delivery charges for Bangladesh
- Admin tools for products, orders, customers, homepage content, and store settings
- Real-time administrator notifications for orders and inventory changes
- PostgreSQL persistence with versioned Alembic migrations
- Redis and Celery support for background email tasks and notification fan-out
- Dockerized development and production deployment configurations

## Technology

| Area | Stack |
| --- | --- |
| Storefront and dashboard | React 19, TypeScript, Vite, Tailwind CSS |
| API | Python 3.12, FastAPI, Pydantic, SQLAlchemy |
| Database and migrations | PostgreSQL 16, Alembic |
| Background jobs and messaging | Celery, Redis |
| Deployment | Docker, Docker Compose, Nginx |

## Repository layout

```text
Backend/       FastAPI application, migrations, and Python dependencies
Frondend/      React storefront and admin dashboard
compose.yaml   Local full-stack Docker Compose configuration
compose.prod.yaml  Production deployment configuration
Dockerfile     Backend container image
```

The frontend directory is currently named `Frondend` in the repository.

## Run locally with Docker Compose

### Requirements

- Docker Engine with the Compose plugin
- A copy of `.env.docker.example` saved as `.env.docker`

### Start the application

1. Copy `.env.docker.example` to `.env.docker`.
2. Set secure values for `POSTGRES_PASSWORD` and `JWT_SECRET_KEY` in `.env.docker`.
3. Start the stack:

   ```bash
   docker compose up --build
   ```

4. Open the storefront at [http://localhost:8080](http://localhost:8080). The API is available through the same origin at `/api`, and its interactive documentation is at [http://localhost:8080/docs](http://localhost:8080/docs).

The Compose stack starts PostgreSQL, Redis, a one-shot database migration service, the API, a Celery worker, and the Nginx-served frontend. To stop the containers, run `docker compose down`. Add `-v` only when you intend to delete the local database volume.

## Run services without Docker

### Backend

1. Create and activate a Python 3.12 virtual environment in `Backend/`.
2. Install dependencies and configure the backend environment:

   ```bash
   cd Backend
   pip install -r requirements.txt
   cp .env.example .env
   ```

3. Set `DATABASE_URL` and `JWT_SECRET_KEY` in `Backend/.env`. Start PostgreSQL and Redis if you enable the corresponding services, then apply migrations and run the API:

   ```bash
   alembic upgrade head
   uvicorn app.main:app --reload
   ```

The API listens on [http://localhost:8000](http://localhost:8000); interactive documentation is available at [http://localhost:8000/docs](http://localhost:8000/docs).

### Frontend

In a separate terminal:

```bash
cd Frondend
npm ci
npm run dev
```

Vite prints the local development URL when the server starts. Configure `VITE_API_BASE_URL` if the API is not available at the URL expected by the frontend configuration.

## Useful commands

| Location | Command | Purpose |
| --- | --- | --- |
| `Frondend/` | `npm run build` | Type-check and create the production frontend bundle |
| `Frondend/` | `npm run lint` | Run ESLint |
| `Frondend/` | `npm test` | Run frontend utility tests |
| `Backend/` | `alembic upgrade head` | Apply database migrations |
| `Backend/` | `celery -A app.core.celery_app.celery_app worker --loglevel=info` | Run the background worker |

## Configuration

Backend settings are documented by the example file at [`Backend/.env.example`](Backend/.env.example). The Docker Compose setup reads deployment values from `.env.docker`, based on [`.env.docker.example`](.env.docker.example). Keep real credentials and environment files out of version control; the repository ignore rules exclude them.

## API reference

When the backend is running, FastAPI serves Swagger UI at `/docs` and the OpenAPI schema at `/openapi.json`. The root `API_LIST.md` also provides an endpoint overview.
