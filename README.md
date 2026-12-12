# Birthday Gift — Chapter 01 (Revised)

This standalone prototype contains only the opening chapter.

## Interaction
- Drag the glowing blue star along the dotted path to the target between the hands.
- On contact, the hands flare and the scene opens into the supplied birthday poster.
- On touch devices, drag the star with your finger or use "OR TAP TO CONNECT".
- Use "Replay the moment" to return to the opening.

## Files
- `index.html` — page structure
- `styles.css` — layout, poster styling and transitions
- `script.js` — drag interaction and reveal sequence
- `assets/hands-before.webp` — opening two-hands artwork
- `assets/birthday-poster.webp` — cropped artwork supplied by the user

No build tools are needed. Google Fonts are optional; system fallbacks are included.

## Motion layer v2 (`motion.css`, `motion.js`)
Added on top of the original files; the artwork images are untouched.
- Intro gate: star counter 000 → 019, title reveal, ENTER button; the intro closes onto the blue star.
- Entrance: the frame opens from a horizontal line of light, labels decode, headline lines slide up, the star pops in.
- Desktop: the hands scene uses a wide 16:9 frame; after the poster opens, the frame closes in to the 3:4 poster.
- Drag tension: the scene leans in and the edges darken as the star nears the light; impact adds a chromatic kick and shock rings that leave the frame.
- Custom cursor with magnetic buttons (mouse only); REPLAY moves to the footer next to a new NEXT → 02 button.
- NEXT: the poster dissolves into pixels, a warp star field carries the blue star forward, and it blooms into the Chapter 02 title card.
- Respects prefers-reduced-motion.

## Chapter 02 — The World We Shared (`chapter-02/`)

A separate page that chapter 01's NEXT button warps into (the white-blue bloom carries over).

- `ch02-config.js` — the only file to edit for content: cities (longitude / latitude), names, dates, notes and photos. Photos go in `chapter-02/photos/`.
- `ch02-layout.js` — position, size, entrance time, idle motion and tap animation (`tap`: rain, twinkle, phase, comet, swing, wave, shuffle, flip, decode, album) of every sticker, for the desktop (1600×900) and phone (390×844) canvases.
- Cities: Nanjing, Shanghai, Hong Kong and Shaoxing. Stars are offset from each city's true spot (a gold dot joined by a thread) so neighbouring cities stay tappable.
- `ch02.js` — one clock drives every layer: twinkling sky, the embroidered nebula and the stardust flowing along it, a WebGL globe (graded NASA Blue Marble texture via three-globe's example images), the satellite swarm and engraved orbits, each sticker and each ransom letter / scrabble tile, the city pins, the hover polaroid, the page-flipping album and lightbox.
- Scroll: the world zooms, stickers drift away at their own depth, a giant outline title slides behind the globe, then the camera dives through the earth into a warm bloom that introduces chapter 03.
- `?capture` in the URL stops the real-time loop and exposes `window.__ch02.advance(seconds)` for frame-by-frame recording.
- `assets/` are generated: textures, stickers, letters, tiles, nebula and paper.

## Frame + transition (shared by chapters 01 and 02)

- `assets/frame/` — gold-rimmed collage clouds, metallic gold stars and white feathers (generated).
- `frame.css` / `frame.js` (chapter 01) — gilt double border with corner stars and plates, a frame of clouds that builds piece by piece, gold stars that twinkle when tapped, a gilt mount that follows the artwork, drifting feathers.
- Exit (NEXT → 02): the clouds part, the angel wing sheds its feathers, the feathers gather into a shooting star (`shared/comet.js`, drawn after a hand-illustrated comet), it sweeps across the sky and blooms into warm light. Chapter 02 opens on that same light, which folds back into the star; the star lands on the earth and the world grows out of the impact.
- Chapter 02 carries the same gilt border, two gold-rimmed clouds on the free diagonal and two gold stars.

## Chapter 01 artwork as an arched window

- Both artworks sit in an arched window (`frame.js` builds the mask and the gilt arch outline from the stage size): edges dissolve into the night, the foot of the window sinks into a soft cloud bank (`assets/frame/gcloud-bank.webp`) that sits between the artwork and the buttons.
- The tall frame takes the poster's own proportions (no grey bands); on phones the hands artwork fills the window, centred on the meeting point of the two fingertips.
