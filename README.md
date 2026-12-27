# Mathi Live

Booking site for Ranjith (@ranjith_mathi71), event host and singer. Plain HTML/CSS plus one three.js scene.

- `npm run dev` serves it at http://localhost:4179
- `npm run build` writes `site/app.js`; deploy the `site` folder (`vercel.json` is set up for Vercel)
- `site/config.js` holds the Instagram handle, WhatsApp number and prices. No rebuild needed.
- `src/scene.js` 3D scene, camera stops and sky words in `KEYS` · `src/drones.js` light show that spells words · `src/crowd.js` audience · `src/moon.js` moon phase · `src/voice.js` playable notes
