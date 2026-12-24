# Nahyre-princess

A small fairy-tale web page for Nahyre: a gold crown, her name, and an animated
bouquet of a tulip, a rose and a hibiscus, tied with a pink ribbon. Tap the
bouquet to make it sparkle.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: crown, name, and the canvas that holds the bouquet |
| `style.css` | Colors, fonts, the gold arch frame, twinkling background stars |
| `flowers.js` | All the drawing: tulip, rose, hibiscus, leaves, paper, ribbon, animation, sparkles |

There is nothing to install or build. Everything is plain HTML, CSS and JavaScript.

## Run it

Open `index.html` in any modern browser.

## Put it online with GitHub Pages

1. Open the repository **Settings**, then **Pages**.
2. Under "Build and deployment", choose **Deploy from a branch**.
3. Pick the `main` branch and the `/ (root)` folder, then **Save**.
4. After about a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

## Change things

- **The name:** edit the `<h1>` in `index.html` (and the `<title>`).
- **Colors:** the variables at the top of `style.css` (`--plum`, `--gold`, `--pink`) and the page gradient on `body`.
- **Flower size and position:** the `heads` list in the `bouquet` function in `flowers.js`.
- **Less motion:** the page already stops its animation for visitors who have "reduce motion" turned on.
