# Hatch & Snatch — 3D Multiplayer Egg Game (Render + CrazyGames)

A complete, original 3D multiplayer game built with **Three.js** and a **zero-dependency Node.js authoritative WebSocket backend** serving both **Render** and **CrazyGames** from one shared world and room system.

## Flat file layout\nAll project files are stored directly in the ZIP root (no nested folders) for easy upload from tablets. The server, browser asset URLs, syntax checker, multiplayer test, and CrazyGames builder have been updated to use this flat layout.\n\n## Features
- **100 Unique Egg Designs** across 7 rarities (`Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`, `Mythical`, `Secret`) with procedural canvas patterns, shapes, crowns, orbiting shards, auras, progressive cracks, and hatching animations.
- **108 Original Creatures** across 8 body archetypes (`quadruped`, `avian`, `serpent`, `sprite`, `golem`, `aqua`, `draconic`, `celestial`) with passive income generation (`$/s`), animations, and a Creature Index.
- **8 Physical Player Bases** in one shared 3D world with central Egg Shop, Upgrade Shop, Leaderboard Monument, Fountain Plaza, ring & radial stone roads, instanced trees, floating islands, and a live World Minimap.
- **Real Authoritative Egg Stealing** — Server validates gate locks, shields, distance, speed clamping, atomic egg ownership (zero duplication), thief slowdown (0.68x), immediate owner alerts, catching & returning stolen eggs, and steal delivery bonuses.
- **Base Defense & Upgrades** — Lock/unlock gates, temporary Energy Shield dome, Base Expansion (4 → 8 slots), Reinforced Gate, Aegis Shield Core, Snare Alarm System, Turbo Incubator, Golden Habitat, plus custom base names & 6 color themes.
- **Cross-Platform Multiplayer** — Public rooms (up to 8 players) + Private rooms with 6-character codes. Render players and CrazyGames players share the **exact same rooms and worlds**.
- **Desktop + Android Tablet/Mobile Controls** — WASD + mouse drag + Space/E/L/M on desktop; independent left joystick, independent right camera touch zone, and responsive action buttons on mobile/tablet landscape.
- **Persistent Accounts & Saves** — Atomic JSON disk storage (`DATABASE_PATH`, ready for Render Persistent Disk) + optional PostgreSQL schema (`schema.sql`).
- **Procedural Web Audio SFX** — Synthesized chimes, hatch fanfares, theft alarm siren, catch thud, gate clack, and shield hum (zero external audio file 404s).

## Project Structure
- `catalog.js` — Single source of truth for 32 eggs, 56 creatures, upgrades, themes, and world geometry.
- `server.js` — HTTP + WebSocket production server with CORS for Render and CrazyGames.
- `ws-server.js` — Zero-dependency RFC 6455 WebSocket server with rate limiting & heartbeat.
- `game-server.js` — Authoritative room manager, movement/anti-cheat, economy, stealing, defense, hatching.
- `database.js` — Persistent atomic JSON database & global leaderboard.
- root-level frontend files (`index.html`, `app.js`, `models.js`, etc.) — 3D Three.js frontend, UI, audio, mobile controls, CrazyGames SDK v3 bridge.
- `crazygames-build/` — Standalone HTML5 build ready to zip & upload to CrazyGames.
- `schema.sql` — Optional PostgreSQL schema for horizontal scaling.
- `check-syntax.js` — Syntax & catalog validator.
- `build-crazygames.js` — Builds `crazygames-build/` pointed at your Render HTTPS/WSS URL.
- `test-multiplayer.js` — Live end-to-end automated WebSocket multiplayer test suite.
- `render.yaml` — Ready-to-use Render Blueprint with Persistent Disk and health check.

## Deploy on Render (Shared Backend + Web Frontend)
1. Push this repository to GitHub/GitLab.
2. In Render Dashboard, click **New → Blueprint** and select this repo (it reads `render.yaml`).
3. Set `PUBLIC_SERVER_URL` to your deployed Render URL (e.g. `https://hatch-and-snatch.onrender.com`).
4. Wait for deploy to complete. Verify health at `https://<your-app>.onrender.com/api/health`.
5. Open `https://<your-app>.onrender.com` to play immediately!

## Build & Upload for CrazyGames
1. Build the CrazyGames HTML5 bundle pointing to your live Render backend:
   ```bash
   PUBLIC_SERVER_URL=https://<your-app>.onrender.com npm run build:crazygames
   ```
2. Zip the **contents** of `crazygames-build/` (with `index.html` at the zip root) — or use the included `crazygames-build.zip` after updating `config.js` with your real Render URL.
3. Upload to the CrazyGames Developer Portal as an HTML5 game.
4. Both Render and CrazyGames players will automatically connect to the same `wss://<your-app>.onrender.com/ws` rooms!

## Local Development & Verification
```bash
npm run test:syntax
npm run test:multiplayer
npm start
```
Then open `http://localhost:10000` in two browser windows.
