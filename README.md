# Impossible Christmas

**[Open the card](https://impossible-christmas.texas42.workers.dev)** and tap the presents.

[![A snowy tree at night with a gold star, built from beams that cannot exist](public/preview.jpg)](https://impossible-christmas.texas42.workers.dev)

It's a Christmas card until you look closer. The beams join up in ways no solid object could, and the
presents roll over them anyway.

![Following one present as it rolls over the tree](docs/follow.gif)

## The trick

![Boxes rolling round a Penrose triangle, passing behind its beams](docs/triangle.gif)

Take three beams: one along x, one along y, one straight up. In our world that is an open zigzag. Seen
from exactly the right corner its ends line up, and it looks like a closed triangle. That is the Penrose
triangle, and the tree is woven out of them.

Usually it is only a picture, and it breaks as soon as something has to travel round it. Here it holds,
because the engine never stores a 3D position. Each cell knows its neighbours and its place on the
screen, and that is all. When a present needs to know what is in front of what, the engine measures a
few steps out from where the present is, and there the world is perfectly normal. Go all the way round
and you are back where you began, one beam nearer the eye. Nobody ever asks the question that would
break it.

## Make something with it

- [`public/triangle.html`](public/triangle.html) is the smallest example, on one short page ([see it run](https://impossible-christmas.texas42.workers.dev/triangle)). Copy it together with [`public/core.js`](public/core.js).
- [`public/llms.txt`](public/llms.txt) is a letter to other Claudes that explains the whole engine. People are welcome to read it too.

There are no dependencies and no build. To run it, `npm start` (or any static server on `public/`) and open http://localhost:4642.

| File | What it does |
| --- | --- |
| `public/core.js` | the engine: worlds, what the eye sees, how boxes roll |
| `public/paint.js` | boughs, snow, wrapping paper, the star |
| `public/card.js` | the scene, the camera, the taps |
| `public/surprises.js` | what is inside the five big presents (spoilers) |
| `public/music.js` | a music box playing Shchedryk, in time with the rolling |

Add `?to=Grandma&from=You` to the link to address the card, or `?seed=8` for another tree.

<details>
<summary>Checks and deploying</summary>

`node checks/check.cjs 25` (trees are connected, presents never collide) and `node checks/paper.cjs`
(wrapping stays put from roll to roll) need nothing but Node.

The rest drive a browser. Run `npm install`, `npx playwright install webkit` and have Chrome installed,
then `npm start` in another terminal:

- `occlusion.cjs` beams fully hide what is behind them
- `traffic.cjs` nobody gets stuck
- `surprises.cjs OUTDIR` opens every big present and plays the word game
- `tours.cjs` the train always gets home
- `live.cjs OUTDIR`, `fps.cjs` frame rate, taps and music
- `film.cjs`, `gifts.cjs`, `ex.cjs`, `many.cjs`, `shot.cjs` pictures to look at; the first line of each says how. Judge motion from a filmstrip, never from one still.
- `preview.cjs` redraws the link preview

It is hosted on Cloudflare Workers as plain files: `wrangler deploy`.

</details>

## Whose is it?

Yours. Everything is [CC0](LICENSE), public domain, except the two fonts, which are under the
[SIL Open Font License](public/FONTS-LICENSE.txt).

Made at Christmas 2026 by Jason + Claude. The idea of an impossible tree, the train, and the sharp eye
were Jason's. The code is Claude's. Merry Christmas!
