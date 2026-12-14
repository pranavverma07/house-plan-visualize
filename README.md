# House plan visualize

An interactive 3D model of a 3BHK apartment, built from its 2D floor plan with [Three.js](https://threejs.org/).
Everything ships as one self-contained `index.html` that opens in any browser and works offline.

**Live demo:** https://pranavverma07.github.io/house-plan-visualize/

![3D overview](docs/overview.png)

## Views

| 3D | Plan | Walk |
| --- | --- | --- |
| Furnished cutaway you can orbit and zoom | Top-down view with walls cut at about 1.15 m | First-person walkthrough at eye height |

![Walkthrough](docs/walkthrough.png)

## Features

- Walls, doors, windows, balcony slider and PHE shafts placed from the drawing (about 22.2 px per foot)
- 11 rooms with sizes and areas, about 1,214 sq ft carpet area in total
- Furniture following the plan's layout, plus curtains, AC units, fans, plants and wall art
- Time-of-day sun (north up, sun rising in the east) and interior lights at night
- Measure tool (feet and metres), adjustable wall height, room hover and click-to-focus
- Mini-map and collisions in walk mode, on-screen joystick on phones

## Controls

- **3D:** drag to orbit, right-drag to pan, scroll to zoom, click a room to focus, double-click to walk in from there
- **Walk:** W A S D or arrow keys to move, Shift to run, drag to look, click the floor to walk there, Esc to leave
- **Keys:** `1` 3D, `2` plan, `3` walk, `M` measure, `F` furniture, `L` labels

## Build

```bash
npm install
npm run build   # bundles src/ into index.html
```

- `src/plan.js` holds the plan geometry: walls, openings and rooms in drawing pixels
- `src/furniture.js` builds the furniture from primitives
- `src/textures.js` generates the tile, wood, granite and fabric textures procedurally
- `src/main.js` sets up the scene, lighting, views and UI; `src/template.html` is the page shell

## Assumptions

Ceiling height 11 ft (3.35 m), door height 2.1 m and window sills at 0.9 m, since the plan doesn't give heights. Furniture sizes are indicative.

The source floor plan is in [`docs/floor-plan.jpg`](docs/floor-plan.jpg).
