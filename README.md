# Knitware

Draw a motif, or read one from a photo, and hold it as knitted fabric.

![A moth drawn on a grid beside the same moth knitted in four yarns](docs/moth.jpg)

**[Open it](https://alyasewar.github.io/knitware/)**, or run it yourself with `npm install && npm run dev`.

- **Draw** with up to four yarns, or start from a ready-made motif. **Mirror** draws both halves at once.
- **Knit a photo** of knitting, a printed chart or any picture. Drag a box over the part you want.
- **Choose colours** from Sanzo Wada's 348 combinations. The ones that suit your motif come first, seven at a time.
- **Pull** the fabric. It folds, then slowly opens. Drag beside it to turn it over.
- **Change the yarn** from smooth to fluffy, repeat the motif, and save a picture.

![The fabric pulled into folds](docs/pulled.jpg)

## Photo to pattern

![A picture of knitted fabric being read back into a motif](docs/photo.jpg)

For knitting, it finds the size of one stitch from the V shapes, follows the rows even when the fabric bends or leans, and takes one colour per stitch. If the motif repeats, it reads one repeat and uses every copy to correct mistakes. Charts are read square by square, with colours or printed marks.

It works best on plain colourwork in up to four yarns. Tartans, and yarns of nearly the same colour, may need a correction by hand. It does not read cables or lace.

## Colours

![The moth in one of Sanzo Wada's combinations](docs/colours.jpg)

The numbers match the book *A Dictionary of Color Combinations*. Every palette is tried on your motif in every order, so touching yarns stay apart and strong colours stay small. Click one again to swap its yarns, or ask for palettes that go with a yarn you already have. See the [colour notes](docs/colour.md) and [chart notes](docs/knitting.md).

## How it was made

Knitware builds on research in computer graphics, image analysis and colour science. **[Read the methods](docs/methods.md)** for the equations, the tests and all 17 references.

| Part | Technique | From |
| --- | --- | --- |
| Fabric structure | Stitch meshes | [Yuksel et al. 2012](https://doi.org/10.1145/2185520.2185533) |
| Folding and pulling | Position based dynamics | [Müller et al. 2007](https://doi.org/10.1016/j.jvcir.2007.01.005) |
| Yarn, plies and fuzz | Fibre detail computed for each pixel, in WebGL 2 | [Wu & Yuksel 2017](https://doi.org/10.1145/3023368.3023372), [Huang et al. 2025](https://doi.org/10.1145/3731184) |
| Finding stitches in a photo | Autocorrelation of texture and gradient direction | this project |
| Finding the yarns | k-means in CIELAB, started from far-apart colours | [Lloyd 1982](https://doi.org/10.1109/TIT.1982.1056489), [Gonzalez 1985](https://doi.org/10.1016/0304-3975(85)90224-5) |
| Ranking palettes | A fitted model of colour harmony, with lightness contrast | [Ou & Luo 2006](https://doi.org/10.1002/col.20208) |
| Showing varied palettes | Maximal marginal relevance | [Carbonell & Goldstein 1998](https://doi.org/10.1145/290941.291025) |

**What the tests found.** Reading back its own rendered fabric, it got 99.95% of 7,574 stitches right on seven of eight motifs. The eighth was mistaken for a repeat, and real photos are harder. The harmony model could not tell Wada's pairings from random ones, so contrast does most of the ranking.

Your motifs and photos stay in your browser. `npm test` checks the types, drawing, saving, photo reading and palettes, and that every built-in motif can be knitted.

## Credits

Colour data from [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) by Matt DesLauriers and Dain M. Blodorn Kim (MIT). The palettes are Sanzo Wada's.
