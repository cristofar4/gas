# PetroNova Oil & Gas: an oil & gas website

A one-page website for an energy company, built from the PetroNova mockup and taken further: real photography, an orbital navigation bar with a live 3D Earth at its centre, WebGL scene transitions and scroll-driven storytelling.

Plain HTML, CSS and JavaScript. No build step.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

To publish it, push to GitHub Pages, Netlify or any static host. Every path is relative, so the folder works as-is.

## What's inside

| Section | What it does |
| --- | --- |
| Preloader | The logo ignites inside a progress ring that tracks the fonts and hero photo actually loading. The page is then revealed through an expanding iris with a flame-coloured edge. |
| Orbit nav | A curved glass orbit with a real, rotating WebGL Earth at its centre, ringed by a comet. The menu items ride the rim of the orbit, and a glowing bubble slides along the curve to the hovered or current section. The header stays fixed at the top; on scroll the orbit tucks in under a curved glass canopy. On tablets and phones it becomes a fixed glass bar with a reading-progress line and a label that rolls to the section you're in. |
| Portal menu | "Student/Partner Portal" dropdown with student, partner, supplier and investor entries. |
| Hero | Three full-screen photos that change with a WebGL "ember burn": the next scene burns through the current one along a glowing edge. It also has a slow Ken Burns zoom, mouse parallax and rising embers. The headline letters flip up in 3D, and "Beyond" carries a moving flame sheen. Scene tabs show autoplay progress. |
| Stats capsule | A glass capsule with a light beam running around its border. It holds two pages of odometer counters (every digit is a reel that spins and settles) with arrow controls. |
| Marquee | Outlined service names whose speed and skew react to how fast you scroll. |
| About | Skyline reveal: the photo rises out of the ground as a refinery silhouette, thin stacks first, led by a molten rim. The intro paragraph lights up word by word as you scroll. Floating portrait, rotating values badge and an odometer counter. |
| Services | Four neon glass cards with 3D tilt, a cursor spotlight and a photo that fades in on hover. On phones the cards stick and stack as you scroll, each one sinking back into the deck as the next slides over it, and a light scan crosses each card as it arrives. |
| Value chain | Pinned horizontal scroll through six stages, from Discover to Transition. A pipeline fills with flowing light and its nodes light up as you go. On phones it becomes a swipeable rail. |
| Projects | A skewed 3D card deck. Use drag or swipe, the arrow keys or the buttons, or let it autoplay with a progress bar. |
| Global presence | A real Earth (NASA day, night lights, clouds, ocean glint and atmosphere) that you can drag. Pick a region and the globe turns to it. Arcs and pulsing markers are drawn live over the globe. |
| Innovation | A holographic globe floating over a rotating platform, with wind turbines. Technology tabs scramble the headline figure and swap the floating chips. |
| Net Zero roadmap | Progress rings and a timeline that fills as you scroll. |
| Careers | An accordion photo gallery. |
| Insights | Article cards whose photos rise in with the skyline reveal. |
| Connect | Form with floating labels, topic chips and validation. |
| Footer | Newsletter, and a giant wordmark that fills with flame as you arrive. |

It also has a custom cursor with context labels, magnetic buttons, a soft flare that spreads from wherever a button is pressed, a back-to-top progress ring and a cinematic showreel ("Watch Video"). Smooth scrolling uses Lenis. Under `prefers-reduced-motion`, smooth scrolling, pinning and the WebGL transitions turn off. The layout works down to 360 px wide.

## Make it yours

- **Company name and copy**: "PetroNova" is a demonstration brand. Edit `index.html`.
- **Data**: projects (`PJ`), regions and sites (`REG`), technologies (`TECH`) and showreel slides (`REEL`) are arrays in `assets/js/nova.js`. All figures are illustrative.
- **Colours and fonts**: CSS variables at the top of `assets/css/nova.css`.
- **Forms**: both validate but don't send anything. They say so when submitted. Connect them to your email service, CRM or form backend in the `FORMS` block of `nova.js`.

## Files

```
index.html               PetroNova
assets/css/nova.css
assets/js/nova.js        interactions and motion
assets/js/nova-gl.js     WebGL: hero scene transitions, real and holographic globes
assets/vendor/           GSAP 3.13 (with ScrollTrigger and SplitText), Lenis 1.1
assets/img/nova/         photography
assets/img/earth/        Earth textures (full size, plus small versions for the nav globe)

petrava.html             concept 1: "Petrava", the borehole site
assets/css/style.css, assets/js/main.js, assets/js/land.js, assets/img/*.webp
```

## Credits

- Photography: [Unsplash](https://unsplash.com), free under the Unsplash License.
- Earth textures: NASA Blue Marble and Black Marble imagery, via the `three-globe` example images.
- Motion: [GSAP](https://gsap.com) (free under the GSAP Standard License) and [Lenis](https://github.com/darkroomengineering/lenis) (MIT).
- Fonts: Archivo and Plus Jakarta Sans (Google Fonts).

PetroNova and Petrava are fictional companies. Their figures, projects, articles and listings are illustrative.
