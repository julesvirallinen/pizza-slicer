# Deploy to Vercel

## Option 1: Web UI (Recommended)

1. Go to [vercel.com](https://vercel.com)
2. Sign in with your GitHub/GitLab/Bitbucket account
3. Click "Add New..." → "Project"
4. Import your repository (or drag and drop the pizza-slicer folder)
5. Click "Deploy"

No configuration needed - Vercel will automatically serve the static files.

## Option 2: CLI

If you have the Vercel CLI working:

```bash
cd pizza-slicer
vercel --prod
```

## Project Files

The project consists of:
- `index.html` - Main page
- `style.css` - Styles
- `game.js` - Game logic
- `README.md` - Documentation

All files are static HTML/CSS/JS, so deployment is instant.

