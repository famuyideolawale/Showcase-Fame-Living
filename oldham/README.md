# Greaves Street, Oldham — project site

A ten-bedroom HMO at 5 Greaves Street, Oldham OL1 1QN, by Fame Living: ten en-suite rooms over three floors, three shared kitchens, a living and dining room and a shared bathroom.

| File | What it is |
|---|---|
| `page.html` | Page source. Edit this, then rebuild `index.html` with the wrap script. |
| `index.html` | The built page served at `/oldham/`. |
| `model.js` | Geometry traced from William McCall's proposed plans and elevations (06/24/66 sheet 2, Rev A, Feb 2025): walls, openings, rooms, fittings, kitchens, dormers (`window.OH_MODEL`). Kitchen 2 on the first floor (right-hand wall of the living room) is added at Fame Living's direction. |
| `viewer3d.js` | The 3D building, floor and walk-through viewer (`window.OH3D`). Built by joining `tools/viewer-src/*.js` in order: head, prisms, build, fixfurn, tail, rest. |
| `availability.json` | List let rooms, e.g. `{"let":[3,7]}`. The site updates when this file is published. |
| `plans/` | Crops of the architect's drawing: each floor, the elevations, and each room (`room-1.jpg` … `room-10.jpg`). Made by `tools/model/crops.py`. |
| `img/` | 3D renders of the front and the back. |
| `investor-pack.pdf` | Built from `tools/pack/pack.html` with `node tools/pack/mk.js`. |

The building is offered whole. Set the asking price in `CONFIG.price` at the top of the page script (`null` shows "Price on request"). Estimated room rents are in `RENT`.
Sales email, phone, WhatsApp, booking link, form endpoint, licence notes, team and timeline are in `CONFIG` too.
