# 🍲 Open Kitchen

Self-hosted recipe box for your home server. Write and edit recipes, find what you
can cook from what is already in the fridge, follow a recipe step by step with
built-in timers, and move recipes in and out one file at a time.

Runs as a single Docker container on any machine — including **ZimaOS / CasaOS**,
where it can be installed straight from `docker-compose.yml`.

*Česky: [README.cs.md](README.cs.md)*

---

![Recipes](docs/screenshot-recipes.png)

## What it does

| | |
|---|---|
| **Write recipes** | Ingredients with amounts, units, groups and optional flags; steps with timers; photos, tags, ratings, notes, source links. |
| **Cook them** | A full-screen cooking mode: one step at a time, big type, countdown timers with a chime, an ingredient checklist, and the screen kept awake. |
| **Search by ingredients** | Type what you have. Recipes are ranked by how much of them you can already cook, with the missing pieces listed. Salt, pepper, water and oil are assumed. |
| **Download / upload one at a time** | Every recipe exports as a [schema.org/Recipe](https://schema.org/Recipe) JSON file. Upload one back, or paste a recipe URL and let it read the structured data. |
| **Bilingual** | Czech and English UI, picked from your browser and switchable in the header. |
| **Yours** | SQLite file in one volume, no account, no cloud, no telemetry. MIT licensed. |

## Quick start

```bash
git clone https://github.com/jirkacepelka/openkitchen.git
cd openkitchen
docker compose up -d --build
```

Open <http://localhost:8080>. Three sample recipes are seeded on first run
(`OK_SEED=0` starts empty).

### ZimaOS / CasaOS

1. In ZimaOS open **Apps → Install a customized app → Import**.
2. Paste the contents of [`docker-compose.yml`](docker-compose.yml) (it carries the
   `x-casaos` metadata: icon, port, category and description).
3. Install, then open Open Kitchen from the dashboard.

The app stores everything in `/data`. Point that at a folder on your ZimaOS drive
if you want the recipes next to your other data:

```yaml
volumes:
  - /DATA/AppData/open-kitchen:/data
```

### Plain Docker

```bash
docker build -t open-kitchen .
docker run -d --name open-kitchen -p 8080:8080 \
  -v open-kitchen-data:/data \
  -e PUID=1000 -e PGID=1000 \
  open-kitchen
```

The published image `ghcr.io/jirkacepelka/openkitchen` appears once a `v*` tag is
pushed and the release workflow has run; until then build locally as above
(`docker compose up -d --build` does the same).

## Configuration

All settings are environment variables; every one has a working default.

| Variable | Default | Meaning |
|---|---|---|
| `OK_PORT` | `8080` | HTTP port inside the container. |
| `OK_HOST` | `0.0.0.0` | Bind address. |
| `OK_DATA_DIR` | `/data` | Database and uploaded photos. |
| `OK_SEED` | `1` | `0` skips the three sample recipes on an empty database. |
| `OK_ALLOW_URL_IMPORT` | `1` | `0` disables importing recipes from external URLs. |
| `OK_MAX_IMAGE_BYTES` | `8388608` | Upload limit for a recipe photo. |
| `OK_MAX_IMPORT_BYTES` | `2097152` | Upload limit for a recipe file. |
| `PUID` / `PGID` | `1000` | Owner of files on the data volume; the app drops root at startup. |

**There is no login.** Open Kitchen is built for a home network. If you publish it
to the internet, put it behind a reverse proxy that handles authentication.

## Recipe format

Export is plain [schema.org/Recipe](https://schema.org/Recipe) JSON-LD, so files
can also be read by Mealie, Tandoor, Paprika and most recipe sites. Everything
schema.org has no field for — step timers, ingredient groups, optional flags —
travels in an `x-openKitchen` extension that other apps ignore.

Import accepts:

- an Open Kitchen export,
- any schema.org Recipe JSON (including `@graph` wrappers),
- a saved `.html` page containing JSON-LD or microdata,
- a recipe URL, fetched and parsed server-side.

Requests to private network ranges are refused, so the import endpoint cannot be
used to probe the LAN the server sits on.

## HTTP API

Everything the UI does is a small JSON API you can script against.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/recipes?q=&tag=&sort=&favorite=&limit=&offset=` | List / search recipes. |
| `POST` | `/api/recipes` | Create. |
| `GET` `PUT` `DELETE` | `/api/recipes/:id` | Read, replace, delete. |
| `POST` | `/api/recipes/:id/cooked` | Bump the cooked counter. |
| `GET` | `/api/recipes/:id/download` | Download one recipe as JSON-LD. |
| `POST` | `/api/import/file` | Upload one recipe file (`save=true` to store it). |
| `POST` | `/api/import/url` | Import one recipe from a URL. |
| `POST` | `/api/search/pantry` | Rank recipes by what you have. |
| `POST` | `/api/parse/ingredients` | Split pasted lines into structured ingredients. |
| `POST` | `/api/images` | Upload a photo. |
| `GET` | `/api/tags`, `/api/ingredients`, `/api/stats`, `/api/health` | Metadata. |

Example — what can I cook tonight?

```bash
curl -s localhost:8080/api/search/pantry \
  -H 'content-type: application/json' \
  -d '{"ingredients":["vejce","mléko","mouka"],"maxMissing":2}'
```

## Development

```bash
npm install
npm run dev        # API on :8080, Vite dev server on :5173
npm test           # parser and format unit tests
npm run typecheck
npm run build
```

- `server/` — Express + better-sqlite3 API (TypeScript, ESM).
- `web/` — React + Vite single-page app, one hand-written stylesheet, no UI framework.
- Data lives in `data/` locally and `/data` in the container.

Ingredient matching is diacritics- and inflection-tolerant, so `cesnek` finds
`česneku` and `mrkve` finds `mrkev` — see `server/src/lib/text.ts` and its tests.

## License

MIT — see [LICENSE](LICENSE).
