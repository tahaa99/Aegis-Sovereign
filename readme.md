# Orbital Sentinel 3D

A dark-mode 3D space debris and orbital collision risk visualizer built with React, TypeScript, Tailwind CSS, and Three.js.

## Features

- **3D Orbital Viewport**: Procedural Earth with Fresnel atmosphere glow, orbital sector shells, composite satellites, instanced debris clusters, and conjunction risk markers with converging trajectory arcs and uncertainty cones.
- **Interactive Camera & Selection**: Smooth mouse/touch orbit and zoom, raycast click/hover inspection, and damped camera fly-to focus for conjunction alerts, objects, and orbital bands.
- **Search & Conjunction Feed**: Filter by object name, NORAD/COSPAR ID, orbital sector, or risk level (`High Risk`, `Watch`, `Uncertain`), with a live Event Inspector panel.
- **Built-in Dataset**: 32 cataloged satellites and debris objects alongside 9 conjunction events across LEO, SSO, MEO, and GEO (including stale-tracking uncertainty cases).

## Development

```bash
npm install
npm run dev
```
