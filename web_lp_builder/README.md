# Crecapo / LaunchBuilder (v183)

## 1. Start on your PC
```
npm install
npm run dev
```
Open the link it shows (http://localhost:5173).
Your `.env` file (Supabase URL + anon key) must be in this folder. It is NOT in the zip on purpose — copy it from your old folder.

## 2. Send to GitHub
```
git add -A
git commit -m "update"
git push
```

## 3. Make it live (VPS)
In the Hostinger VPS terminal:
```
lb-deploy
```
Then open https://crecapo.tech and press Ctrl+Shift+R.

## Folders
- `src/` — the app (React)
- `public/` — server files (lb-server.php …), templates, academy images, capture worker
- `desktop/` — the Crecapo Windows app (WhatsApp inside). Build: `cd desktop` → `npm install` → `npm run dist`
- `vps/` — one-time server setup scripts
