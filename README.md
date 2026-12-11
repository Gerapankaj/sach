# Sach

A food label scanner for Indian packaged food. Scan a barcode, snap the back of the pack, or type the label in, and get:

- a health score out of 100 (nutrition 60, additives 30, ingredients 10)
- red warning labels for high sugar, salt, saturated fat and trans fat
- checks of front-of-pack claims such as "multigrain", "high protein" and "no added sugar"
- notes for parents, people with diabetes, gym-goers and BP or heart patients
- better picks from the same aisle

## Run it

Needs Node 20 or later.

```bash
npm install
npm run dev        # web on http://localhost:5173, API on :5174
```

The database is created and seeded with 19 sample products on first start, in `server/data/sach.db`.

```bash
npm test           # scoring engine and API tests
npm run typecheck
npm start          # production: builds the site, serves site and API on PORT (default 5174)
```

To read label photos, put an Anthropic API key in `.env` (see `.env.example`). Without one, everything else works and label reading says it isn't set up.

## How it fits together

```
shared/   scoring engine in TypeScript, used by both sides: score, red labels, claim checks, persona notes, INS additive table
server/   Express API, SQLite database (better-sqlite3), Open Food Facts client, Claude label reader
web/      React + Vite + React Router front end
prototype/ the first single-file version
```

**Data.** Sach keeps its own SQLite database. A barcode it doesn't know is looked up in [Open Food Facts](https://openfoodfacts.org) and saved, so the next scan is local. Search shows Sach's results beside Indian results from Open Food Facts' search service; opening one imports it. Products nobody has can be added by hand or from a label photo, which Claude reads into the form for the person to check before saving. Open Food Facts data is under the Open Database License.

**API.**

| Method | Path | What it does |
|---|---|---|
| GET | `/api/products?q=&category=&sort=score\|popular\|recent\|name` | List and search |
| GET | `/api/products/:id` | One product, with its analysis |
| POST, PUT | `/api/products`, `/api/products/:id` | Add or edit (validated) |
| GET | `/api/products/:id/alternatives` | Better picks in the same aisle |
| GET | `/api/barcode/:code` | Local database, then Open Food Facts |
| GET | `/api/external/search?q=` | Indian products on Open Food Facts |
| POST | `/api/label/read` | Up to three photos → draft product (rate limited) |
| GET | `/api/categories` | Aisles with counts and average score |

**Scoring.** Nutrition is adapted from the Nutri-Score algorithm. Warning-label cut-offs use the UK "high" levels until FSSAI notifies the final front-of-pack format. "High protein" follows FSSAI's rule of 20% of calories from protein. A high-risk additive caps the score at 49.

## Notes

- The live barcode scanner needs the camera, so it works on `localhost` or over HTTPS. A photo of the barcode works anywhere.
- The sample shelf holds typical Indian pack profiles made up for the demo, not real brands.
- Not medical advice.
