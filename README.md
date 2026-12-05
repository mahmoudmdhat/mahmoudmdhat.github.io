# Mahmoud Medhat — Portfolio

Personal portfolio site for **Mahmoud Medhat**, Flutter Developer.
Plain HTML/CSS/JS, hosted free on **GitHub Pages**.

## Structure
```
index.html                 # the page
Mahmoud_Medhat_CV.pdf      # "Download CV" button
assets/
  css/style.css            # all styles (dark-blue theme)
  js/main.js               # drop-in reveal + gravity skills box
  js/matter.min.js         # Matter.js physics (MIT)
  img/                     # photo, app icons, screenshots (.webp/.png)
.nojekyll                  # tells GitHub Pages to serve files as-is
```

## Common edits
- **Text / apps / links:** `index.html`
- **Colours:** top of `assets/css/style.css` (`--bg`, `--accent` …)
- **New screenshot:** add to `assets/img/` (≈480px wide .webp) and reference it in `index.html`
- **New CV:** replace `Mahmoud_Medhat_CV.pdf` (keep the same name)

## Deploy
Push to `main` → Settings → Pages → Source: `main` / root.
Custom domain (after is-a.dev approval): Settings → Pages → Custom domain → `mahmoudmedhat.is-a.dev` → Enforce HTTPS.
