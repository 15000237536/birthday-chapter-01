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
