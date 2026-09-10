# 🎂 Card Maker

A greeting-card studio for kids. Draw, add stickers, words, photos and AI-generated
pictures, then print one page, fold it in half, and you have a real card.

**Live app:** https://vdegesys.github.io/card-maker/

---

## Making a card

| | |
|---|---|
| 🖐️ **Move** | Select anything on the card — drag it, spin it (↻), copy it (＋) or delete it (✕). The corner handle (⤢) resizes and keeps the shape exactly; the edge handles (↔ ↕) stretch just the width or just the height. Double-tap words to edit them. |
| 🖍️ **Draw** | Marker, crayon, rainbow, glitter and dotty brushes, five thicknesses, 23 colours. |
| 🧽 **Erase** | Rubs out drawing and paint fills only — stickers and photos are safe. |
| 🪣 **Fill** | Paint-bucket fill: tap a spot and it floods with colour up to the lines around it. |
| ⭐ **Stickers** | ~180 emoji stickers in six categories, plus fillable shapes (heart, star, speech bubble, banner…). |
| 🔤 **Words** | Eight playful fonts with outlines, plus one-tap phrases and AI message ideas. |
| 📷 **Photos** | Import from the device, then mask into a circle, heart or star with a coloured edge. |
| ✨ **Magic** | Type anything → Gemini draws it. Stickers get their white background cut out automatically. |
| 🎨 **Paper** | 21 backgrounds: solids, gradients and patterns. |
| 🖼️ **Frame** | 14 border styles in any colour. |

**↔️ Wide / ↕️ Tall** in the top bar turns the card between portrait and landscape at any
time (also under 🎨 Paper → Card shape). Everything already on the card is moved
proportionally onto the new shape, so nothing falls off the edge, and turning back
restores the original layout.

Everything autosaves. **My Cards** keeps past cards so she can come back to them.

## Printing

Press **🖨️ Print**. The app renders one 300 DPI page:

```
┌──────────────────┬──────────────────┐
│   back of card   ┊   FRONT COVER    │   ← print this page
└──────────────────┴──────────────────┘
         fold on the dotted line
```

Fold in half with the printing facing **out**. The inside is left blank so she can
write the message by hand. A wide (landscape) card prints on a portrait sheet instead:
the front cover on the bottom half and the back on the top half, printed upside down so
it reads correctly once folded. US Letter and A4 are both supported, and a small white
safety margin keeps the design clear of the printer's unprintable edge.

**What to print** also offers *Front only* and *Back only*: one side of the card,
scaled up to fill a whole portrait page. Handy for a poster, a picture to hang up, or
a bigger card made from two sheets.

## Magic Pictures — one-time setup

The published site contains **no API key**. Magic Pictures switch on per-device:

1. Open the app once with a setup link:
   `https://vdegesys.github.io/card-maker/#setup=<base64url-of-your-key>`
2. The key is decoded, saved to that browser's `localStorage`, and immediately
   stripped from the address bar.
3. Or tap **⚙️ Grown-Ups** and paste the key in directly.

To make a setup link for a key:

```bash
python3 -c "import base64,sys;print(base64.urlsafe_b64encode(sys.argv[1].encode()).decode().rstrip('='))" 'YOUR_API_KEY'
```

The key only ever travels from the browser to `generativelanguage.googleapis.com`
(sent as an `x-goog-api-key` header, never in a URL). **⚙️ Grown-Ups → Reset**
removes it from the device.

Image models have no free tier — if the project has no billing enabled, the app
shows a friendly "run out of turns" message and everything else keeps working.
Message ideas run on a free-tier text model.

## How it works

No build step, no dependencies — open `index.html` and it runs.

| File | Role |
|---|---|
| `js/data.js` | Palettes, sticker library, fonts, paper and frame definitions |
| `js/model.js` | Card state, image assets, undo/redo, IndexedDB persistence |
| `js/render.js` | Draws a panel to any 2D context at any scale |
| `js/editor.js` | Canvas sizing, pointer input, brushes, vector eraser, transform handles |
| `js/fill.js` | Paint-bucket flood fill, stored as a cropped transparent raster |
| `js/ai.js` | Gemini image + text calls, key handling, white-background cutout |
| `js/app.js` | Tool panels, modals, printing, storage wiring |

A card panel is 550 × 850 "card units" (100 per inch → 5.5in × 8.5in), or 850 × 550 for
a landscape card — `CM.dims()` returns the current card's size. Every element
is stored as data, never as pixels, so the same scene renders at screen resolution in
the editor and at 300 DPI for print. Drawing strokes are polylines; the eraser splits
them rather than painting over them, which keeps erasing resolution-independent and
lets stickers and photos stay untouched underneath.

The one exception is a paint fill. A fill is computed once, by rendering the panel
offscreen at 200 DPI and flood-filling from the tapped point, and the result is kept
as a cropped transparent PNG (an image asset) that sits in the element list like any
sticker. The eraser punches holes in that raster; each eraser gesture works on a fresh
copy of the pixels so undo and redo still see the original.

Run locally:

```bash
python3 -m http.server 4173
```
