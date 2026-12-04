# Petrava Petroleum: an oil & gas website

A one-page website for a petroleum company, built around one idea: **the page is a borehole.**
Scrolling drills the well. A depth gauge counts the metres, the menu is a geological core sample, and the page gets darker the deeper you go, down to the reservoir at the footer.

Plain HTML, CSS and JavaScript. No build step and no frameworks.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

To publish it, push to GitHub Pages, Netlify or any static host. Everything is relative, so the folder works as-is.

## What's inside

| Section | What it does |
| --- | --- |
| Preloader | “Spudding in”: a drill pipe fills while the hero photo and fonts load, then lifts away on a wave. |
| Hero | Full-bleed offshore rig photo. A WebGL shader makes the picture ripple like an oil sheen under the cursor. The headline uses curly Fraunces italics, with a hand-drawn underline. |
| Depth gauge nav | Fixed drill-depth meter (0 to 4,850 m) with a spinning bit. Each tick is a section you can jump to. On phones it becomes a progress bar. |
| Gooey nav | The link highlight moves between links like a blob of liquid (SVG goo filter). |
| Core-sample menu | Full-screen index where each link is a rock layer, drawn with standard geologic map patterns. Hovering a layer opens it and shows a photo. |
| Origin | The manifesto lights up word by word as you scroll. |
| The descent | A pinned, scroll-driven geological cross-section: the well drills through soil, sandstone, shale and cap rock, then turns horizontal in the oil leg. Includes live depth readouts. |
| Operations | Expanding photo panels for upstream, midstream, downstream and new energy, plus an animated pipeline. |
| Inside a barrel | Interactive drum showing what one 42-gallon barrel of crude becomes (U.S. EIA 2023 data), with a gallons/litres toggle. |
| Footprint | Draggable 3D dotted globe with operating regions, animated shipping routes and a detail card. |
| Performance | SVG pressure-gauge dials that sweep to each KPI. |
| Transition | Then/next photo comparison slider, plus target progress bars. |
| Heritage | Horizontal timeline of “core sample” cards (native scroll-snap, with buttons and arrow keys). |
| Careers | Photo mosaic, plus a job list with filters. |
| Field notes | Article list; a preview image follows the cursor. |
| Contact | Form with floating labels and validation. |
| Footer | Giant wordmark that fills with crude oil and an iridescent sheen. |

It also has a custom cursor with an oil-sheen trail, magnetic buttons, scroll reveals and counters. Motion turns off under `prefers-reduced-motion`. The layout works down to 360 px wide.

## Make it yours

- **Company name**: “Petrava” is a placeholder brand. Search and replace it in `index.html` and `assets/js/main.js`.
- **Figures, sites, jobs, milestones**: all illustrative. Edit the data arrays at the top of `assets/js/main.js` (`SITES`, `DIALS`, `MILESTONES`, `JOBS`) and the copy in `index.html`.
- **Colours and fonts**: CSS variables at the top of `assets/css/style.css`.
- **Contact form**: it validates but doesn't send anything yet. Connect it to your email service, CRM or a form backend in the `CONTACT FORM` block of `main.js`.

## Files

```
index.html
assets/css/style.css
assets/js/main.js     interactions
assets/js/land.js     globe land dots (generated from Natural Earth 1:50m via world-atlas)
assets/img/*.webp     photography
```

## Credits

- Photography: [Unsplash](https://unsplash.com), free under the Unsplash License.
- Barrel yields: U.S. Energy Information Administration, *Refining crude oil: inputs and outputs* (2023 averages).
- Land outlines: Natural Earth, via the `world-atlas` package.
- Fonts: Fraunces, Geist and Geist Mono (Google Fonts).

Petrava is a fictional company. Its assets, figures, targets and listings are illustrative.
