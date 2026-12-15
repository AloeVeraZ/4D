# 4D

[Open the simulation](https://aloeveraz.github.io/4D/)

Watch a hypersphere pass through 3D space or a sphere cross a 2D plane. The upper view shows the moving object, and the lower view shows its cross-section in cyan. Each pass covers 4,096 sections and reverses at the end.

- Choose **4D** or **3D** to switch views.
- Drag to orbit. In 4D mode both panels move together. The flat XY view stays fixed in 3D mode.
- Shift-drag, right-drag, or use two fingers to pan.
- Select **Pause** or **Play** to control the animation.

## Run locally

Serve the repository root with a static HTTP server, for example `python3 -m http.server 8000`, then open [localhost](http://localhost:8000/). The simulation uses browser-native JavaScript modules and Canvas. No build step is required.

GitHub Pages publishes the root of the `main` branch. The bundled Martian Mono font is distributed under the [SIL Open Font License](fonts/OFL.txt).
