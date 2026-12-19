# Add auth: Zod validators, auth.service.js (register/login/verifyAccessToken), requireAuth middleware, generic validate middleware, lightweight in-memory rate limiter (no new dependency), POST /api/auth/register, POST /api/auth/login, GET /api/auth/me routes, and Supertest+mongodb-memory-server tests, following CLAUDE.md's strict layering

Plan: `6b26dc731b66acaa64cef0ac`
Repositories: shalini-majumdar/friggacloudproject

## Tasks

- [x] Add auth validators
- [x] Add generic validate middleware
- [x] Add Vitest setup file and config
- [ ] Add JWT utility
- [ ] Add auth.service.js
- [ ] Add requireAuth middleware
- [ ] Add configurable in-memory rate limiter
- [ ] Add auth controller, routes, and createApp(rateLimit) option
- [ ] Add auth route tests
- [ ] Add rate limiter test

---

Written by code0 when the plan was approved. The plan itself lives outside this
repository — see `~/.code0/plans/` — because a plan can span repositories and is
not a source file. This note is the thread back to it.
