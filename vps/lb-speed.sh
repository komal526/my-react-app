#!/bin/bash
# LaunchBuilder v259 — lb-speed.sh  (ONE time on the VPS, as root; safe to run again)
#   bash /opt/launchbuilder/vps/lb-speed.sh
# Makes the app load faster and keeps WhatsApp sending on time:
#   1. gzip for JS/CSS/JSON (files travel ~5x smaller)
#   2. /assets/ cached by the browser for a year (file names change on every update), index.html never cached
#      → after lb-deploy nobody gets "Failed to fetch dynamically imported module"
#   3. PHP: OPcache on, more PHP workers (so many people + WhatsApp polling don't wait in a queue), mbstring installed
#   4. WhatsApp timer (cron, every minute): campaigns, follow-ups, test-lab messages and Meta sync for EVERY account
# Every config file is backed up in /root/lb-speed-backup/ first; if a test fails, the old file is put back.
set -u
WEB=${WEB:-/var/www/crecapo.tech}
BK=/root/lb-speed-backup; mkdir -p "$BK"
ok() { echo "✓ $*"; }; note() { echo "• $*"; }

[ -f "$WEB/lb-server.php" ] || { echo "✕ $WEB/lb-server.php not found. Run lb-deploy first (or set WEB=/path)."; exit 1; }
PV=$(php -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;' 2>/dev/null)
[ -n "$PV" ] || { echo "✕ PHP not found."; exit 1; }
echo "== LaunchBuilder speed setup (PHP $PV) =="

# ---------- 1. gzip ----------
if nginx -T 2>/dev/null | grep -qE '^\s*gzip_types'; then note "gzip already set up in nginx — left as it is"
else
  cat > /etc/nginx/conf.d/lb-speed.conf <<'NGX'
# LaunchBuilder — smaller files over the network
gzip on;
gzip_comp_level 5;
gzip_min_length 1024;
gzip_vary on;
gzip_proxied any;
gzip_types text/css application/javascript text/javascript application/json image/svg+xml text/plain application/xml;
NGX
  if nginx -t 2>/dev/null; then ok "gzip on"; else rm -f /etc/nginx/conf.d/lb-speed.conf; note "gzip skipped (nginx already has a gzip line) — nothing changed"; fi
fi

# ---------- 2. browser caching for the builder site ----------
BUILDER=$(grep -m1 -oP 'server_name\s+\K[^ ;]+' /etc/nginx/sites-enabled/crecapo.tech 2>/dev/null || echo crecapo.tech)
BCONF=$(grep -ls "server_name[^;]*$BUILDER" /etc/nginx/sites-enabled/* 2>/dev/null | grep -v lb-domains | head -1 || true)
if [ -n "$BCONF" ]; then
  REAL=$(readlink -f "$BCONF")
  if grep -q "lb-assets-cache" "$REAL"; then note "browser caching already on"
  else
    B1="$BK/$(basename "$REAL").$(date +%s)"; cp "$REAL" "$B1"
    sed -i "\#^\s*root\s\+$WEB\s*;#a\    location ^~ /assets/ { expires 1y; add_header Cache-Control \"public, max-age=31536000, immutable\"; try_files \$uri =404; }  # lb-assets-cache\n    location = /index.html { add_header Cache-Control \"no-cache, must-revalidate\"; }  # lb-assets-cache" "$REAL"
    if grep -q "lb-assets-cache" "$REAL" && nginx -t 2>/dev/null; then ok "browser caching on ($BUILDER)"
    else cp "$B1" "$REAL"; note "caching skipped (your $BUILDER config has an unusual layout — nothing changed)"; fi
  fi
else note "builder nginx config not found — caching skipped"; fi
nginx -t 2>/dev/null && systemctl reload nginx

# ---------- 3. PHP ----------
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq "php$PV-mbstring" "php$PV-curl" >/dev/null 2>&1 && ok "PHP mbstring + curl installed" || note "could not install php$PV-mbstring (the app works without it)"
OPC="/etc/php/$PV/fpm/conf.d/99-lb-opcache.ini"
if [ ! -f "$OPC" ]; then
  printf 'opcache.enable=1\nopcache.memory_consumption=128\nopcache.max_accelerated_files=10000\nopcache.validate_timestamps=1\nopcache.revalidate_freq=2\n' > "$OPC"; ok "OPcache on"
fi
POOL="/etc/php/$PV/fpm/pool.d/www.conf"
if [ -f "$POOL" ]; then
  MEM=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo); CH=$(( MEM / 70 )); [ $CH -lt 10 ] && CH=10; [ $CH -gt 60 ] && CH=60
  B2="$BK/www.conf.$(date +%s)"; cp "$POOL" "$B2"
  sed -i -E "s/^\s*;?\s*pm\s*=.*/pm = dynamic/; s/^\s*;?\s*pm\.max_children\s*=.*/pm.max_children = $CH/; s/^\s*;?\s*pm\.start_servers\s*=.*/pm.start_servers = 4/; s/^\s*;?\s*pm\.min_spare_servers\s*=.*/pm.min_spare_servers = 2/; s/^\s*;?\s*pm\.max_spare_servers\s*=.*/pm.max_spare_servers = 8/; s/^\s*;?\s*pm\.max_requests\s*=.*/pm.max_requests = 500/" "$POOL"
  grep -q '^pm.max_requests' "$POOL" || echo "pm.max_requests = 500" >> "$POOL"
  if "php-fpm$PV" -t >/dev/null 2>&1; then systemctl restart "php$PV-fpm" && ok "PHP workers: up to $CH at once (server has ${MEM} MB)"
  else cp "$B2" "$POOL"; systemctl restart "php$PV-fpm"; note "PHP worker change skipped — nothing changed"; fi
fi

# ---------- 4. WhatsApp timer ----------
TICK=$(php -r '$j=@json_decode(@file_get_contents($argv[1]),true); echo is_array($j)&&!empty($j["tick"])?$j["tick"]:"";' "$WEB/lb-data/wab/cfg.json")
if [ -n "$TICK" ]; then
  echo "* * * * * www-data curl -s --max-time 55 \"https://$BUILDER/lb-server.php?wa=tick&t=$TICK\" >/dev/null 2>&1" > /etc/cron.d/lb-whatsapp
  chmod 644 /etc/cron.d/lb-whatsapp; ok "WhatsApp timer runs every minute (all accounts)"
else note "WhatsApp timer: open WhatsApp → Dashboard once as the main admin, then run this script again"; fi

echo "== done =="
