# Genuary 27

Daily creative coding sketches for Genuary 2027.

## Run locally

```sh
npm ci
npm run dev
```

## Deploy to GitHub Pages

The site builds to `dist/` with the `/genuary27/` base path. The GitHub Actions workflow deploys it whenever changes are pushed to `main`.

1. In the repository, open **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push to `main` or run **Deploy to GitHub Pages** from the Actions tab.

The site will be available at <https://sethkrantzler.github.io/genuary27/>. The build also creates a Pages fallback so direct links such as `/genuary27/2` work when refreshed.
