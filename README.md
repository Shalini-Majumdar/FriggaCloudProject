# CartMates v2

**Shared shopping carts that stay correct when several people edit them at once.**

CartMates lets friends, flatmates and families build one cart together: everyone can add items, a second member approves them, and only approved items are bought.
It also allows users to own multiple carts and ensures simultaneous edits, live updates and safe checkout. It runs locally; see [Setup and installation](#setup-and-installation).

## Features

| Feature | What it does |
|---|---|
| Shared carts | Create a cart, share it with friends found by name or email; owner-only rename/delete/member management |
| Approval flow | New items start *pending*; a member other than the one who added it approves them |
| Conflict-safe edits | Atomic updates + a cart version check; a stale screen gets a clear "someone changed this cart" message |
| Live sync and presence | Changes appear instantly for every member; see who else is viewing the cart |
| Safe checkout | One checkout per cart at a time (the lock expires if abandoned); stock is reserved in a transaction, so two buyers can't both get the last unit |
| Simulated payment | A payment page with success/failure; failure restores stock and unlocks the cart |
| Orders and activity | Receipts with prices at purchase time and a per-member breakdown; a timeline of who did what |
| Product catalogue | Search (partial words), category and price filters, sorting, stable pagination |

## What's new in v2

| Problem in v1 | v2 |
|---|---|
| Quantity updates read a row and wrote it back, so simultaneous clicks were lost | Atomic `$inc` with conditional filters |
| Two adds of the same product created duplicate rows | Unique index on `{ cartId, productId }` + upsert |
| Members only saw changes after refreshing | Socket.IO rooms with presence |
| Checkout could run twice; no stock tracking | Checkout lock, stock transaction, idempotency key |
| No tests | Unit, API, socket and concurrency tests |

## Tech stack

**Frontend:** React (Vite), React Router, axios, socket.io-client, CSS Modules
**Backend:** Node.js, Express 5, Mongoose, Socket.IO, Zod, JWT, bcryptjs, helmet
**Database:** MongoDB Atlas (replica set, needed for transactions)
**Testing:** Vitest, Supertest, mongodb-memory-server, React Testing Library

## Architecture

```mermaid
flowchart LR
  B[React client] -- REST + JWT --> API[Express API]
  B <-- Socket.IO --> API
  API --> DB[(MongoDB Atlas)]
```

- **Server layers (`server/src`):** `routes` map URLs only → `controllers` handle HTTP → `services` hold all business logic → `models` define schemas and indexes. `validators` (Zod) check every input, `middleware` handles auth/validation/errors, and one error handler returns every response as `{ success, data }` or `{ success: false, error: { code, message } }`.
- **Concurrency:** every cart change sends the version the user last saw. In one transaction the server updates the cart only if that version still matches, applies the item change atomically and writes the activity entry; otherwise it returns `409 CART_VERSION_CONFLICT`. Money is stored as integer paise, never floats.
- **Real-time:** services call a small notifier *after* the transaction commits; the Socket.IO layer broadcasts to that cart's room. Sockets authenticate with the same JWT; only members can join.
- Design decisions and trade-offs are recorded in [`docs/adr`](docs/adr).

## Setup and installation

**You need**
- Node.js 22.12 or newer (22.x), or 24.x
- A free MongoDB Atlas cluster. In Atlas, create a database user and add your IP address under Network Access. A standalone local MongoDB won't work, because the app uses transactions, which need a replica set.

**1. Clone and install**
```bash
git clone https://github.com/Shalini-Majumdar/FriggaCloudProject.git
cd FriggaCloudProject
npm install --prefix server
npm install --prefix client
```

**2. Create `server/.env`**
```
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/cartmates
JWT_SECRET=<random string, at least 32 characters>
CLIENT_ORIGIN=http://localhost:5173
```
Generate a JWT secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
The client needs no `.env` file.

**3. Add the sample products**
```bash
npm run seed --prefix server
```
Run this once. Running it again resets the sample products' prices and stock.

## Running the application

**4. Start the app.** Use two terminals, both in the project folder:
```bash
npm run dev --prefix server
```
```bash
npm run dev --prefix client
```
Open http://localhost:5173 and register.

**5. Try a shared cart**
1. Register a second user in a private window.
2. As the first user, go to My carts > New Cart, tick "Share this cart with friends", and search for the second user by name.
3. Add a product to that cart. The second user can approve it, and both screens update live.

Payment is simulated, so no real money or card is involved.

**Common problems**
- **"Invalid environment configuration"**: a value in `server/.env` is missing, or `JWT_SECRET` is shorter than 32 characters.
- **"Failed to connect to MongoDB"**: check the username and password, and that your current IP is allowed in Atlas.
- **The site opens but shows "Something went wrong"**: check that the server terminal is running on port 4000.
- **"Too many requests"**: 20 login or register attempts are allowed every 15 minutes. Restart the server to reset this.

## Testing

```bash
npm test --prefix server
npm test --prefix client
```
Server tests use a temporary database, not Atlas. The first run downloads MongoDB (about 900 MB).
Highlights: 50 parallel quantity updates add exactly 50; parallel adds of one product create one row; requests with a stale version get 409; two simultaneous checkouts → one succeeds, one gets 409; two carts racing for the last unit → stock ends at 0, never negative; a repeated payment creates one order.

## Screenshots

| Sign up | Create and share a cart |
|---|---|
| ![Create account](docs/screenshots/register.png) | ![Configure cart](docs/screenshots/create-cart.png) |
| Register with a name, email and password; passwords are stored only as bcrypt hashes. | Name the cart, add a description, and find friends by name or email to share it with. |
| **Add to a cart from the shop** | **Shared cart, live** |
| ![Add to cart](docs/screenshots/add-to-cart.png) | ![Shared cart](docs/screenshots/shared-cart.png) |
| Pick which of your carts gets the item and how many; prices shown in ₹. | Members and who's viewing right now; new items wait as *pending* until another member approves them. |

## AI development with Code0

I built this with **Code0 (CodeZero)**, using **Claude Code as its agent** in **Planned mode**: Code0 indexed the repo, turned each phase into a plan, and only edited code after I reviewed and approved it.
A `CLAUDE.md` file holds my architecture and concurrency rules; Code0 read it before every session and flagged where my own specs contradicted them. I read every diff, ran the tests myself and tested each feature by hand in two browsers before committing.

### Tasks where I used Code0

| # | Task | How Code0 helped | What I changed or verified myself |
|---|---|---|---|
| 1 | Server foundation | Planned config validation, error envelope, app/server split; flagged that `src/` and `helmet` weren't in my rules | Rejected exiting inside `env.js` and the app reading config directly (tests would need a `.env`); verified the server refuses to start with a missing secret |
| 2 | Data model | Laid out the CartItem-collection vs embedded-array trade-off | Corrected its reasoning (writes already serialize on `Cart.version`); chose a separate collection for the DB-enforced unique index; asked for index builds before the duplicate test to avoid flakiness |
| 3 | Debugging the seed script | Confirmed the root cause I suspected | `npm run seed` exited silently on Windows: the script-entry check built a `file://` URL by hand. Fixed with `pathToFileURL`; verified products in Atlas |
| 4 | Auth and cart APIs | Flagged that my endpoints lacked `expectedVersion` despite my rules | Chose strict version checks; fixed `req.query` being read-only in Express 5, a login timing leak, an uncast ObjectId in an aggregation, and a delete-during-checkout race |
| 5 | Frontend bug fix | Traced why register returned 404 | Requests went to the frontend origin without `/api`; fixed the API base URL and replaced the generic error with the server's message; verified in DevTools |

## Known limitations

- Live sync assumes a single server instance (Socket.IO would need a Redis adapter to scale out).
- Payment is simulated; there is no real payment gateway.
- The JWT is stored in localStorage (simpler, but more exposed to XSS than an httpOnly cookie).
- The rate limiter is in-memory and resets when the server restarts.

## Future improvements

- Deploy online (API as a web service, client as a static site, production Atlas database).
- AI shopping assistant proposing items members accept or reject (`Proposal`/`Message` models exist).
- Owner/editor/viewer roles, invite links, voting on pending items, and UPI "pay your share" links.
