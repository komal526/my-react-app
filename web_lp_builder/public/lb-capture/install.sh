#!/bin/bash
# Crecapo browser capture (v157) — one-time setup on the VPS:   sudo bash /var/www/crecapo.tech/lb-capture/install.sh
# Installs a real Chromium browser (Playwright) that AI Studio uses to study websites before copying them.
# Safe to run again (it just updates). Nothing in your projects or settings is touched.
set -e
[ "$(id -u)" = 0 ] || { echo "Run it with sudo:  sudo bash $0"; exit 1; }
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB=${WEB:-$(dirname "$HERE")}
DATA="$WEB/lb-data"; OPT=/opt/lb-capture
[ -f "$WEB/lb-server.php" ] || { echo "✕ $WEB/lb-server.php not found. Run lb-deploy first."; exit 1; }
echo "• Web folder: $WEB"

# 1. memory: a browser needs ~1 GB — add a 2 GB swap file on small servers so nothing crashes
RAM=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
if [ "$RAM" -lt 2000 ] && ! swapon --show | grep -q .; then
  echo "• Only ${RAM} MB memory — adding a 2 GB swap file"; fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile; mkswap /swapfile >/dev/null; swapon /swapfile; grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Node.js 18+
NV=$(node -v 2>/dev/null | sed 's/v\([0-9]*\).*/\1/' || echo 0)
if [ "${NV:-0}" -lt 18 ]; then echo "• Installing Node.js"; apt-get update -qq; apt-get install -y -qq nodejs npm; fi
echo "✓ Node $(node -v)"

# 3. Playwright + Chromium (in /opt/lb-capture, used only by this service)
mkdir -p "$OPT/home"
cd "$OPT"; [ -f package.json ] || echo '{"name":"lb-capture","private":true}' > package.json
npm install --no-audit --no-fund --silent playwright@1.63.0
PLAYWRIGHT_BROWSERS_PATH="$OPT/browsers" npx --yes playwright@1.63.0 install --with-deps chromium
chown -R www-data:www-data "$OPT/home"; chmod -R a+rX "$OPT"
echo "✓ Chromium installed"

# 4. job folders (only the server and the worker can read them)
mkdir -p "$DATA/cap/queue"; chown -R www-data:www-data "$DATA/cap"; chmod 750 "$DATA/cap"

# 5. background service — runs as www-data, can only write to lb-data/cap, limited memory/CPU, restarts by itself
cat > /etc/systemd/system/lb-capture.service <<UNIT
[Unit]
Description=Crecapo website capture worker (Playwright)
After=network-online.target
[Service]
User=www-data
Group=www-data
Environment=LB_DATA=$DATA
Environment=NODE_PATH=$OPT/node_modules
Environment=PLAYWRIGHT_BROWSERS_PATH=$OPT/browsers
Environment=HOME=$OPT/home
WorkingDirectory=$OPT
ExecStart=$(command -v node) $WEB/lb-capture/capture.cjs
Restart=always
RestartSec=3
MemoryMax=1600M
CPUQuota=150%
TasksMax=400
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=false
ReadWritePaths=$DATA/cap $OPT/home
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now lb-capture >/dev/null 2>&1 || true
systemctl restart lb-capture
sleep 6
if [ -f "$DATA/cap/worker.alive" ] && [ $(( $(date +%s%3N) - $(cat "$DATA/cap/worker.alive") )) -lt 20000 ]; then
  echo "✓ Browser capture is running. In AI Studio, paste a website link — you'll see the 8 steps."
else
  echo "✕ The worker didn't start. Send the output of:  sudo journalctl -u lb-capture -n 40 --no-pager"; exit 1
fi
