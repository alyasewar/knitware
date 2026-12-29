# From motif to fabric and back

*How Knitware models, draws, moves and reads knitted fabric, and how it chooses colours.*

## Abstract

Knitware turns a grid of coloured stitches into yarn-level fabric that can be pulled and folded in a web browser, and turns a photograph of knitting back into a grid. It combines published methods from computer graphics, image analysis and colour science: stitch meshes for structure, position based dynamics for motion, ply and fibre shading for the yarn, autocorrelation for finding stitches in a photo, clustering in CIELAB for finding yarns, and a fitted model of colour harmony for ranking palettes. On fabric it had rendered itself, the photo reader recovered 99.95% of 7,574 stitches from seven of eight motifs; the eighth was read as a repeat. In a test against Sanzo Wada's 348 combinations, the harmony model did no better than chance at telling his pairings from random ones, so lightness contrast carries most of the ranking.

## 1. The problem

A knitted motif is not a picture printed on cloth. Each square of the chart is a loop of yarn held by the loop below it, so a motif is a little wider and shorter than it looks on paper, its edges are made of V shapes, and it bends where the loops bend. Showing this well needs four things: geometry, motion, shading, and colours that survive the texture. Reading a photo needs the reverse.

```mermaid
flowchart LR
  P[Photo] --> G[Find the stitch size] --> L[Fit a bending grid] --> C[Group colours into yarns] --> M[Motif]
  D[Drawing] --> M
  W[Wada's palettes] --> R[Rank for this motif] --> M
  M --> S[Stitch mesh] --> Y[Yarn curves] --> F[Fibre shading] --> O[Fabric]
  X[Cloth simulation] --> F
```

## 2. Fabric from stitches

**Structure.** The chart is treated as a *stitch mesh* [1]: one cell for each stitch, joined to the stitches beside it and below it. Kaldor and others [2] simulated every yarn in contact with every other, which is accurate but far too slow for a page that answers while you draw. A stitch mesh keeps the topology and leaves contact out.

**Rest size.** Hwang and others [3] measured how a stitch changes size with its four neighbours, so that ribs pull in and garter stitch is short. The model here uses their measured sizes for patterns with purl stitches. Knitware's own motifs are plain knit throughout, so they do not exercise that part.

**Yarn path.** Every stitch is a curve through space. One loop was relaxed offline, by letting the yarn swell until it pushed itself apart. That shape is mirrored for the second half of the loop and moved with the mesh, with small seeded differences so that no two stitches are identical.

## 3. Motion

The fabric hangs on a net of up to about 1,500 points, simulated with *position based dynamics* [4]. Each frame is one step:

1. Every point keeps 90% of its velocity (Verlet integration) and is drawn gently towards its rest place.
2. Ten passes move pairs of points towards their rest distance. For points $a$ and $b$ with rest length $r$ and stiffness $k$:

$$\Delta \mathbf{x}_a = -\Delta \mathbf{x}_b = \frac{k}{2}\,\frac{\lVert \mathbf{x}_b-\mathbf{x}_a\rVert - r}{\lVert \mathbf{x}_b-\mathbf{x}_a\rVert}\,(\mathbf{x}_b-\mathbf{x}_a)$$

3. The result is damped, so folds open slowly.

Stiffness is 0.8 along rows and columns, 0.22 on the diagonals and 0.12 between every second point. Weak diagonals let the cloth shear, as knitting does, and the last kind keeps folds round. The yarn curves ride on this net, so thousands of loops move for the price of a small grid.

In this method stiffness depends on the number of passes. XPBD [5] removes that dependence. It was not needed here because the number of passes is fixed.

## 4. Drawing yarn

The renderer follows the idea of Wu and Yuksel [6], and later Huang and others [7]: keep the geometry coarse and compute plies and fibres when a pixel is shaded.

| Pass | What it does |
| --- | --- |
| 1. Yarn | Each strand is one flat ribbon. The shader works out which ply is on top at each pixel, its direction and height, and the fibres wound round it. Dye varies slightly from fibre to fibre. |
| 2. Light | Ambient shadow from 18 samples of the height map, a cast shadow from 12 steps towards the light, and *wrap* lighting that lets light pass round the thread, because wool scatters it. |
| 3. Fuzz | Loose hairs as thin curved strips. Hairs narrower than a pixel are drawn one pixel wide and fainter, which avoids flicker. |

No photographs or scanned textures are used. Zhao and others [8] fit yarn models to CT scans; here the values were set by eye.

**What about signed distance fields?** A yarn can also be described by its distance function and drawn by sphere tracing [9], as has been done for woven fabric. Knitware does not do this. With thousands of loops, ribbons plus a height map need far fewer steps for each pixel, and the height map already gives shadows.

## 5. Reading a photo

Two published systems recover knitting from images. Trunz and others [10] detect stitches and infer the pattern grid; Kaspar and others [11] train a neural network to output machine instructions. Knitware asks a narrower question, *which yarn is each knit stitch*, and answers it without training data.

1. **Texture.** The image is normalised by its local mean and variance. A second image holds the direction of the gradient, taken from the off-diagonal term of the structure tensor. The two legs of a V lean opposite ways, so it changes sign inside each stitch.
2. **Stitch size.** Knitting repeats at the size of a stitch whatever its colours do, so both images are compared with shifted copies of themselves (autocorrelation). A true stitch width scores high at whole steps and low at half steps, where a left leg would land on a right leg. Longer shifts then refine the size.
3. **Grid.** All stitches are averaged into one template, and each patch of 4 × 4 stitches is moved to fit it best. Neighbouring patches are smoothed together, so the grid can follow fabric that bends or leans.
4. **Light.** Nearby stitches of almost the same colour are assumed to be the same yarn. A quadratic surface is fitted to their differences in log brightness, by least squares that gives outliers little weight, and then removed.
5. **Yarns.** Stitch colours are grouped in CIELAB with Lloyd's k-means [12], started from points far apart in the manner of Gonzalez [13] so that a rare colour gets its own group. A group counts as a yarn only if it is not merely a mix of two others along their border.
6. **Repeats.** If the grid matches a shifted copy of itself, one repeat is kept and every copy votes on each stitch. The match must exceed chance: with observed agreement $p_o$ and expected agreement $p_e$, Scott's $\pi = (p_o-p_e)/(1-p_e)$ [14] has to be above 0.65.

## 6. Choosing colours

Palettes come from Sanzo Wada's 348 combinations (1933–34), described in the [colour notes](colour.md). A good palette can still ruin a motif if its colours land on the wrong yarns, so each palette is tried in every order, up to 24 for four yarns, and scored for the motif at hand:

$$\text{score} = \underbrace{\sum_{i<j} w_{ij}\,H(c_i,c_j)}_{\text{harmony}} + \underbrace{\sum_{i<j} w_{ij}\min\!\left(1,\tfrac{|\Delta L^*_{ij}|}{30}\right) + 0.8\,m}_{\text{legibility}} + \underbrace{0.35\,\tau}_{\text{light stays light}} - \underbrace{0.02\max(0,\bar C - 24)}_{\text{calm}}$$

- $w_{ij}$ is the share of the motif's borders that lies between yarns $i$ and $j$. Colours that never touch need not match.
- $H$ is Ou and Luo's harmony model for two colours [15], fitted to people's judgements of 1,431 pairs.
- $m$ is the weakest contrast among yarns that touch. If it is too low, two yarns melt together and the palette goes to the back.
- $\tau$ compares the order from dark to light before and after, so a ghost stays pale.
- $\bar C$ is the average chroma weighted by area, after the old idea that strong colours belong in small areas [16].

The weights were chosen by hand. The best seven would often be near copies of each other, so they are picked one at a time by *maximal marginal relevance* [17]: each is good, and unlike those already shown.

## 7. Results

**Reading back its own fabric.** Each of the eight motifs was knitted, saved as a JPEG at quality 85, cropped to the fabric and read with no help. Stitches were compared after lining up the two grids.

| Yarn | Motifs with the right grid | Stitches compared | Correct |
| --- | --- | --- | --- |
| Normal (0.35) | 7 of 8 | 7,574 | 99.95% |
| Very fluffy (0.9) | 7 of 8 | 7,736 | 89.87% |

*Rats*, which is two facing animals, was taken for a repeat and halved both times. The app's *One repeat* switch turns that off. In the fluffy test most errors came from *Hornet*, where two of its four yarns were merged. The ghost's pink cheeks, a handful of stitches, were lost in both. These are clean renders, which are much easier than real photographs, so the numbers are an upper limit.

**Does the harmony model agree with Wada?** His pairs were compared with 40,000 pairs re-drawn from the same colours at the same frequencies, so only the *pairing* is tested. AUC is the chance that one of his pairs scores higher than a random one; 0.5 is a coin toss.

| Combinations | Pairs | AUC | 95% bootstrap interval |
| --- | --- | --- | --- |
| Two colours | 120 | 0.476 | 0.428 to 0.524 |
| All sizes | 1,128 | 0.495 | 0.479 to 0.513 |

It does not. The model describes average preference in one experiment, and Wada's book is a designer's selection that often sets out to surprise. The model is kept as a mild guide within his palettes, not as a judge of them. The second interval treats pairs from one combination as independent, so it is somewhat too narrow.

**Does ranking help?** The first seven palettes for each motif, 56 in all, were compared with the first seven of the same size in the book, dressed from dark to light as an earlier version did.

| | Book order | Ranked |
| --- | --- | --- |
| Palettes where touching yarns differ by less than 12 in lightness | 32 of 56 | 3 of 56 |
| Average smallest difference in lightness | 14.2 | 25.3 |
| Average chroma of the whole piece | 39.8 | 22.0 |

This shows that the ranking does what it was built to do. Whether people like the results more has not been tested.

The colour results can be reproduced with `node tools/colours.ts`.

## 8. Limits

- Yarn does not collide with yarn, so extreme folds can pass through each other.
- Only plain knit colourwork is read. Cables, lace and purl patterns are not.
- Very fluffy yarn, or yarns of nearly equal colour, may be merged.
- The light and the fibre values were judged by eye, not measured from real yarn.

## References

1. C. Yuksel, J. M. Kaldor, D. L. James, S. Marschner. Stitch meshes for modeling knitted clothing with yarn-level detail. *ACM Transactions on Graphics* 31(4), 2012. [doi](https://doi.org/10.1145/2185520.2185533)
2. J. M. Kaldor, D. L. James, S. Marschner. Simulating knitted cloth at the yarn level. *ACM Transactions on Graphics* 27(3), 2008. [doi](https://doi.org/10.1145/1360612.1360664)
3. Y. Hwang, J. H. Lin, J. Hsu, B. Mastripolito, J. McCann, C. Yuksel. Neighbor-aware data-driven relaxation of stitch mesh models for knits. *SIGGRAPH Asia Conference Papers*, 2025. [doi](https://doi.org/10.1145/3757377.3763890)
4. M. Müller, B. Heidelberger, M. Hennix, J. Ratcliff. Position based dynamics. *Journal of Visual Communication and Image Representation* 18(2), 2007. [doi](https://doi.org/10.1016/j.jvcir.2007.01.005)
5. M. Macklin, M. Müller, N. Chentanez. XPBD: position-based simulation of compliant constrained dynamics. *Motion in Games*, 2016. [doi](https://doi.org/10.1145/2994258.2994272)
6. K. Wu, C. Yuksel. Real-time fiber-level cloth rendering. *Interactive 3D Graphics and Games*, 2017. [doi](https://doi.org/10.1145/3023368.3023372)
7. T. Huang, H. Shi, M. Wang, Y. Qiu, Y. Yang, K. Wu. Real-time knit deformation and rendering. *ACM Transactions on Graphics* 44(4), 2025. [doi](https://doi.org/10.1145/3731184)
8. S. Zhao, F. Luan, K. Bala. Fitting procedural yarn models for realistic cloth rendering. *ACM Transactions on Graphics* 35(4), 2016. [doi](https://doi.org/10.1145/2897824.2925932)
9. J. C. Hart. Sphere tracing: a geometric method for the antialiased ray tracing of implicit surfaces. *The Visual Computer* 12, 1996. [doi](https://doi.org/10.1007/s003710050084)
10. E. Trunz, S. Merzbach, J. Klein, T. Schulze, M. Weinmann, R. Klein. Inverse procedural modeling of knitwear. *CVPR*, 2019. [doi](https://doi.org/10.1109/CVPR.2019.00883)
11. A. Kaspar and others. Neural inverse knitting: from images to manufacturing instructions. *ICML*, 2019. [paper](https://proceedings.mlr.press/v97/kaspar19a.html)
12. S. Lloyd. Least squares quantization in PCM. *IEEE Transactions on Information Theory* 28(2), 1982. [doi](https://doi.org/10.1109/TIT.1982.1056489)
13. T. F. Gonzalez. Clustering to minimize the maximum intercluster distance. *Theoretical Computer Science* 38, 1985. [doi](https://doi.org/10.1016/0304-3975(85)90224-5)
14. W. A. Scott. Reliability of content analysis: the case of nominal scale coding. *Public Opinion Quarterly* 19(3), 1955. [doi](https://doi.org/10.1086/266577)
15. L.-C. Ou, M. R. Luo. A colour harmony model for two-colour combinations. *Color Research & Application* 31(3), 2006. [doi](https://doi.org/10.1002/col.20208)
16. P. Moon, D. E. Spencer. Area in color harmony. *Journal of the Optical Society of America* 34(2), 1944. [doi](https://doi.org/10.1364/JOSA.34.000093)
17. J. Carbonell, J. Goldstein. The use of MMR, diversity-based reranking for reordering documents and producing summaries. *SIGIR*, 1998. [doi](https://doi.org/10.1145/290941.291025)
