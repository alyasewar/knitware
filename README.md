# Knitware

Draw a motif and hold it as knitted fabric.

![A moth drawn on a grid beside the same moth knitted in four yarns](docs/moth.jpg)

**[Open it](https://alyasewar.github.io/knitware/)**, or run it yourself with `npm install && npm run dev`.

- **Draw** on the left with up to four yarns, or start from a ready-made motif. Turn on **Mirror** to draw both halves at once.
- **Pull** the fabric on the right. It folds, then slowly opens. Drag beside it to turn it over and see the back.
- **Change the yarn** from smooth to fluffy, repeat the motif, and save a picture.

![The fabric pulled into folds](docs/pulled.jpg)

## How it works

Every stitch is a real loop of yarn that hangs from the ones below it, so the motif stretches and bends where knitting would. The loops are drawn with WebGL 2 as spun strands with their own plies and fibres, on a sheet that moves like soft cloth. No photos or textures are used.

The idea of building fabric from stitches comes from [stitch meshes](https://doi.org/10.1145/2185520.2185533) (Yuksel et al., 2012).

Your motif stays in your browser. `npm test` checks the types, drawing, saving, and that every built-in motif can be knitted.
