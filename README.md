# Michael Redkin

Web design and development. This is the site itself.

The first screen is a night picture of fuchsia in the rain. It has depth, so near flowers move more than far ones when the pointer moves. Below it are two concept projects, before and after.

Plain HTML, CSS and JavaScript. No framework, no build step, no tracking.

| File | What it does |
| --- | --- |
| `config.js` | Prices and email. Edit this one first |
| `index.html`, `style.css`, `app.js` | The page |
| `rain.js` | Depth and rain on the first screen (WebGL, in a worker). `images/night.webp` shows if it can't run |
| `examples/` | The two new sites: electrician and guesthouse |
| `calendar.js`, `firebase-config.js` | Live availability |
| `admin.html`, `admin.js` | The availability editor |
| `database.rules.json` | Rules to paste into Firebase |
| `_headers` | Security headers for Cloudflare or Netlify |

Run it locally: `python -m http.server` in this folder, then open http://localhost:8000

The pictures are 3D renders made for this site in Blender, not photos.
Fonts: Alegreya Sans, Archivo and EB Garamond, SIL Open Font License. The licences sit next to the fonts.
