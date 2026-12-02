# Crecapo desktop app (Windows)

Your Crecapo dashboard in its own app window, plus a **built-in WhatsApp window**:
click any WhatsApp button in Crecapo → that lead's chat opens in the app's WhatsApp window.
Scan the QR code once — you stay logged in (also after restarting the computer).

## First time (5 minutes)
1. Install **Node.js LTS** from https://nodejs.org (just click Next → Next).
2. Open this `desktop` folder in VS Code → Terminal → New Terminal, then run:
   ```
   npm install
   npm start
   ```
3. Crecapo opens. Log in → Leads → click **Open WhatsApp** on a lead.
4. Scan the QR code with your phone: WhatsApp → ⋮ → **Linked devices** → Link a device.

## Make the installer (.exe) to install like a normal app
```
npm run dist
```
The installer is in `desktop/dist/` (e.g. `Crecapo Setup 1.0.0.exe`). Double-click it to install.
Windows may say "Windows protected your PC" (the app isn't signed yet) → **More info → Run anyway**.

## Good to know
- Closing the WhatsApp window only hides it — you stay logged in. Menu **WhatsApp → Open WhatsApp** (Ctrl+Shift+W) brings it back.
- Menu **WhatsApp → Log out of WhatsApp on this computer** to link a different number.
- Each Crecapo account has its own WhatsApp login on this computer. Nothing about WhatsApp is sent to the server.
- You type and send every message yourself — no auto-sending (keeps your number safe from bans).
- If WhatsApp says "update your browser": run `npm install electron@latest`, then `npm start` / `npm run dist` again.
- Numbers without a country code are treated as Indian (+91).
