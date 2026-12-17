# JJ Journeys website (React)

React + Vite version of the JJ Journeys website. The original plain-HTML site in
`../jj-journeys` is unchanged.

## Run on your computer

Needs Node.js 20 or newer.

```
npm install
npm run dev
```

Open http://localhost:5530. The admin page is http://localhost:5530/admin.

## Build for your web host

```
npm run build
```

Upload **everything inside the `dist` folder** to your web host.

The site uses normal page addresses such as `/vehicles/prius`, so the host must send
every unknown address to `index.html`:

- Apache / cPanel hosting: the included `.htaccess` does this.
- Netlify / Cloudflare Pages: the included `_redirects` file does this.
- Other hosts: set "single page app" or "fallback to index.html" in its settings.

If the site lives in a subfolder (for example `example.com/jj/`), set `base: "/jj/"`
in `vite.config.js` before building.

## Where the content is

All content lives in `public/data/` (on the web host: `data/`). Each file starts with a
`_help` line explaining what it is for.

| File | What it holds |
|---|---|
| `site.json` | Business details: name, phone, WhatsApp, Facebook, Instagram, location, map |
| `destinations.json` | Places (description, attractions, experience, map position), destination groups, trip map pickup points |
| `tours.json` | Tour packages (description, duration, itinerary). Photos: edit on the admin page |
| `reviews.json` | Real customer reviews (name, country, stars, text, photo). Edit on the admin page |
| `vehicles.json` | Vehicles. Edit on the admin page |
| `photos.json` | Website photos, gallery, slideshow. Edit on the admin page |
| `pages/home.json` | Home page text |
| `pages/about.json` | About Us page text |
| `pages/vehicles.json` | Vehicles page text |
| `pages/tours.json` | Tour Packages page text |
| `pages/reviews.json` | Reviews page text |
| `pages/destinations.json` | Destinations page text |
| `pages/contact.json` | Contact page text |
| `pages/credits.json` | Photo Credits page text |
| `pages/common.json` | Shared text: booking steps, "Why choose us" features, footer |

Each page file has `seo` (browser tab title and Google description), `hero` (top banner) and one
block per section (`eyebrow` small heading, `title`, `text` or `paragraphs`, `checklist`, `items`, `cta`).

- Text can use `*italic*` and `**bold**`.
- `image` / `img` is a photo key from `photos.json` (for example `"kandy"`).
- `icon` is one of: `arrow`, `menu`, `close`, `phone`, `snow`, `gear`, `fuel`, `seat`, `camera`, `info`, `tag`, `pin`, `clock`, `users`, `bag`, `check`, `car`, `shield`, `wallet`, `route`, `calendar`, `smile`, `heart`, `mountain`, `paw`, `wave`, `temple`, `compass`, `zoom`, `up`, `left`, `star`, `plane`, `globe`, `headset`, `sliders`, `chat`.
- Changes show after saving and refreshing the browser. On the web host, upload just the changed
  file. No rebuild is needed.
- Keep the quotes and commas: if the site says it could not load, paste the file into jsonlint.com
  to find the mistake.

Notes:

- No prices are shown anywhere: every price button opens WhatsApp.
- Vehicle specifications are blank until you enter them. Blank values show as "Ask us".
- Reviews: `{"name": "...", "country": "...", "text": "...", "rating": 5, "vehicle": "kdh-high-roof", "route": "Airport → Kandy → Ella"}`.
  `vehicle` (the vehicle's id from `vehicles.json`) and `route` are optional. Reviews with a
  `vehicle` also appear on the trip map when a visitor picks that vehicle.

## Trip map (Home and Destinations pages)

Visitors pick a vehicle and a pickup point, tap places on the Sri Lanka map, and the vehicle
drives the route. Each stop gets a card with its photo and an approximate driving time, and
the whole trip can be sent on WhatsApp.

- Places come from `destinations.json`; each needs `lat` and `lng` (its position).
- Pickup points are `tripStarts` in `destinations.json`.
- Distances and times are rough estimates (straight line × a road factor, slower in the
  hill country) and the page says so. Adjust them in `src/components/TripMap.jsx` (`ROAD`, `SPEED`).
- The map outline is from Natural Earth (public domain).

## Using the admin page (/admin)

The admin page has four tabs:

- **Vehicles**: add, edit and remove vehicles, their photos, specifications and availability.
- **Website Photos**: the home slideshow and gallery, page banners and destination photos.
  Under **Tour packages**, add, remove and reorder each package's photos: the first is the
  card photo, the rest show in the package details gallery (saved to `tours.json`).
- **Photo Library**: every picture on the website in one place. Upload pictures here once, then
  use them anywhere with the **Choose from Photo Library** / **Choose** buttons in the other tabs.
  Each photo has a name (for example `trincomalee`): copy it into an `"img"` or `"image"` field
  in a page file to use it there. A photo that is in use can't be deleted, and a name used in the
  page files can't be renamed in the admin.
- **Reviews**: add customer reviews with the customer's photo, name, country, star rating and
  review text (plus optional travel month, tour and vehicle). They show on the Reviews page and
  the home page in the order of the list.

1. Changes are kept as a draft in your browser. **Preview Website** shows them.
2. **Publish Changes** gives you the changed files:
   - *Save into the website folder* (Chrome / Edge): choose the project's `public`
     folder, or the built `dist` folder.
   - *Download an update file (ZIP)*: it contains `data/*.json` and any new photos in
     `images/`. Unzip it into `public` (to keep the project up to date) and upload the
     same files to the web host.

The admin page has no password. Anyone who opens it can only change the draft in their
own browser; nothing reaches the website until the files are uploaded.
