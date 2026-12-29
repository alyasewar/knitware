# Knitware

Draw a motif, or read one from a photo, and hold it as knitted fabric.

![A moth drawn on a grid beside the same moth knitted in four yarns](docs/moth.jpg)

**[Open it](https://alyasewar.github.io/knitware/)**, or run it yourself with `npm install && npm run dev`.

- **Draw** with up to four yarns, or start from a ready-made motif. **Mirror** draws both halves at once.
- **Read a photo** of knitting, a printed chart or any picture. Drag a box over the part you want.
- **Choose colours** from Sanzo Wada's 348 combinations, shown on your own motif.
- **Pull** the fabric. It folds, then slowly opens. Drag beside it to turn it over.
- **Change the yarn** from smooth to fluffy, repeat the motif, and save a picture.

![The fabric pulled into folds](docs/pulled.jpg)

## Photo to pattern

![A picture of knitted fabric being read back into a motif](docs/photo.jpg)

For knitting, it finds the size of one stitch from the V shapes, follows the rows even when the fabric bends or leans, and takes one colour per stitch. If the motif repeats, it reads one repeat and uses every copy to correct mistakes. Charts are read square by square, with colours or printed marks.

It works best on plain colourwork in up to four yarns. Tartans, and yarns of nearly the same colour, may need a correction by hand. It does not read cables or lace.

## Colours

![The moth in one of Sanzo Wada's combinations](docs/colours.jpg)

The numbers match the book *A Dictionary of Color Combinations*. Click a palette again to move its colours around, or show only palettes that go with a yarn you already have. See the [colour notes](docs/colour.md) and [chart notes](docs/knitting.md).

## How it works

Every stitch is a real loop of yarn that hangs from the ones below it, so the motif stretches and bends where knitting would. The loops are drawn with WebGL 2 as spun strands with their own plies and fibres, on a sheet that moves like soft cloth. No photos or textures are used.

Your motifs and photos stay in your browser. `npm test` checks the types, drawing, saving, photo reading, and that every built-in motif can be knitted.

## Credits

- Building fabric from stitches comes from [stitch meshes](https://doi.org/10.1145/2185520.2185533) (Yuksel et al., 2012).
- Colour data from [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) by Matt DesLauriers and Dain M. Blodorn Kim (MIT).
