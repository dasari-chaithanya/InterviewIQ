# Deployment Guide

## Prerequisites
- Docker & Docker Compose
- AWS Account (S3 Access)
- OpenAI API Key
- For the coding section, the `docker` command available to the API process

## Production Deployment (Docker Compose)
1. Clone the repository to your production server.
2. Copy `.env.example` to `.env` and fill in your production secrets.
3. Run `docker-compose up -d --build`.
4. Ensure a Reverse Proxy (e.g., Nginx, Caddy) is configured to route traffic to `:8000` (API) and `:3000` (Frontend) with SSL certificates.

## Vercel Deployment (Frontend Only)
1. Connect your GitHub repository to Vercel.
2. Set the root directory to `apps/web`.
3. Add the `NEXT_PUBLIC_API_URL` environment variable pointing to your deployed backend.
4. Deploy.
