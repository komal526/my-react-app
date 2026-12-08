<?php
// LaunchBuilder server v20 — accounts (each login sees only its own sites, leads and domains), admin panel, Google Sheets by link + email by password (lb-connect.php),
// white-label workspaces and free subdomains (name.crecapo.tech, 5 per account). Needs lb-accounts.php next to it.
// • Publishes your pages to a public link:  https://your-site/sites/<name>/
// • Collects form submissions from live sites into your CRM
// • Routes your own domains to a published site
// Put this file in the same folder as the builder (public_html). It creates /sites and /lb-data automatically.
/* v161: some servers don't have PHP's "mbstring" module — these stand-ins keep everything working without it (Hindi / emoji safe) */
if (!function_exists('mb_strlen')) { function mb_strlen($s, $e = null) { $n = preg_match_all('/./us', (string)$s); return $n === false ? strlen((string)$s) : $n; } }
if (!function_exists('mb_substr')) { function mb_substr($s, $start, $len = null, $e = null) { $s = (string)$s; if (!preg_match_all('/./us', $s, $m)) return $len === null ? substr($s, $start) : substr($s, $start, $len); return implode('', $len === null ? array_slice($m[0], $start) : array_slice($m[0], $start, $len)); } }

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
/* v17: the answer is ALWAYS clean JSON — PHP warnings never mix into it (they go to lb-data/php-errors.log),
   and a crash comes back as a readable error instead of an empty page */
@ini_set('display_errors', '0'); ob_start();
set_error_handler(function ($no, $msg, $file, $line) { if (!(error_reporting() & $no)) return false; /* @-silenced */ @file_put_contents(__DIR__ . '/lb-data/php-errors.log', date('c') . " [$no] $msg (" . basename($file) . ":$line)\n", FILE_APPEND); return true; });
register_shutdown_function(function () {
  $e = error_get_last();
  if ($e && in_array($e['type'], array(E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR), true)) {
    while (ob_get_level()) ob_end_clean();
    if (!headers_sent()) { http_response_code(200); header('Content-Type: application/json; charset=utf-8'); }
    @file_put_contents(__DIR__ . '/lb-data/php-errors.log', date('c') . ' FATAL ' . $e['message'] . ' (' . basename($e['file']) . ':' . $e['line'] . ")\n", FILE_APPEND);
    echo json_encode(array('ok' => false, 'error' => 'Server error: ' . $e['message'] . ' (' . basename($e['file']) . ' line ' . $e['line'] . ')'));
  }
});
if (!file_exists(__DIR__ . '/lb-accounts.php')) { echo json_encode(array('ok' => false, 'error' => 'lb-accounts.php is missing next to lb-server.php — push all files to GitHub and run lb-deploy again.')); exit; }
require_once __DIR__ . '/lb-accounts.php';
if (!file_exists(__DIR__ . '/lb-connect.php')) { echo json_encode(array('ok' => false, 'error' => 'lb-connect.php is missing next to lb-server.php — push all files to GitHub and run lb-deploy again.')); exit; }
require_once __DIR__ . '/lb-connect.php';

$ROOT  = __DIR__;
$DATA  = $ROOT . '/lb-data';
$SITES = $ROOT . '/sites';
@ini_set('memory_limit', '512M');
if (!is_dir($DATA))  @mkdir($DATA, 0755, true);
if (!is_dir($SITES)) @mkdir($SITES, 0755, true);
if (!file_exists($DATA . '/.htaccess')) @file_put_contents($DATA . '/.htaccess', "Require all denied\nDeny from all\n");
if (!file_exists($DATA . '/index.html')) @file_put_contents($DATA . '/index.html', '');

function out($a)  { while (ob_get_level()) ob_end_clean(); $j = json_encode($a, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0) | JSON_PARTIAL_OUTPUT_ON_ERROR); echo $j === false ? '{"ok":false,"error":"Could not encode the answer"}' : $j; exit; }
function fail($m) { out(array('ok' => false, 'error' => $m)); }
function jread($f, $def) { if (!file_exists($f)) return $def; $j = json_decode((string)@file_get_contents($f), true); return is_array($j) ? $j : $def; }
function jwrite($f, $v) {
  /* v114: write a temp file, then swap it in — a reader never sees a half-written (empty) file, so data can't be wiped */
  $j = json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0));
  if ($j === false) return false;
  $tmp = $f . '.tmp' . bin2hex(random_bytes(4));
  if (@file_put_contents($tmp, $j) === false) { @unlink($tmp); return false; }
  @chmod($tmp, file_exists($f) ? (fileperms($f) & 0777) : 0644);
  if (!@rename($tmp, $f)) { @unlink($tmp); return false; }
  return true;
}
/* read → change → save while holding a lock, so two requests at the same time can't overwrite each other */
function jmutate($f, $def, $fn) {
  $lk = @fopen($f . '.lock', 'c'); if ($lk) flock($lk, LOCK_EX);
  $v = jread($f, $def); $r = $fn($v); jwrite($f, $v);
  if ($lk) { flock($lk, LOCK_UN); fclose($lk); }
  return $r;
}
function rrmdir($d) {
  if (!is_dir($d)) return;
  foreach (scandir($d) as $x) { if ($x === '.' || $x === '..') continue; $p = $d . '/' . $x; if (is_dir($p)) rrmdir($p); else @unlink($p); }
  @rmdir($d);
}
/* Hostinger serves sites through a CDN / load balancer, so the address PHP sees is NOT the
   website's DNS address and changes between requests. Never guess it — the user copies it from hPanel. */
/* VPS mode: no hPanel — customers only add a DNS record */
function vps_info() {
  /* LaunchBuilder runs on its own VPS: customers only add DNS records. The setup script saves the public IP in lb-data/vps.json. */
  $v = @json_decode((string)@file_get_contents(__DIR__ . '/lb-data/vps.json'), true); if (!is_array($v)) $v = array();
  $ip = !empty($v['ip']) ? $v['ip'] : '';
  if ($ip === '') { $a = isset($_SERVER['SERVER_ADDR']) ? $_SERVER['SERVER_ADDR'] : ''; if (filter_var($a, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) $ip = $a; }
  if ($ip === '') { $h = preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''); $g = $h ? @gethostbyname($h) : ''; if ($g && $g !== $h) $ip = $g; }
  return array('vps' => true, 'ip' => $ip, 'builder' => !empty($v['domain']) ? $v['domain'] : preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''), 'ssl' => !empty($v['ssl']));
}
function server_ips() { $v = vps_info(); return array('ip' => $v['ip'], 'ip6' => ''); }
/* ---------- "Add website" mode: each domain is its own Hostinger website; we copy the published site into its folder ---------- */
function domain_folder($domain) {
  $base = dirname(dirname(__DIR__));            // /home/uXXXX/domains
  foreach (array($base . '/' . $domain . '/public_html', $base . '/www.' . $domain . '/public_html') as $c) if (@is_dir($c)) return $c;
  return '';
}
function copy_dir($src, $dst) {
  if (!is_dir($dst)) @mkdir($dst, 0755, true);
  foreach (scandir($src) as $x) { if ($x === '.' || $x === '..') continue; $a = $src . '/' . $x; $b = $dst . '/' . $x; if (is_dir($a)) copy_dir($a, $b); else @copy($a, $b); }
}
function deploy_to($domain, $target, $SITES) {
  $parts = explode('/', $target, 2); $slug = $parts[0]; $pg = isset($parts[1]) ? $parts[1] : '';
  $src = $SITES . '/' . $slug;
  if (!is_dir($src)) return 'Publish this website first, then connect the domain.';
  $dst = domain_folder($domain);
  if ($dst === '') return 'nofolder';
  if (@realpath($dst) === @realpath(__DIR__)) return 'This domain opens the builder itself. Use another domain for your website.';
  if (!file_exists($dst . '/lb-site.txt') && (file_exists($dst . '/wp-config.php') || file_exists($dst . '/index.php'))) return 'That Hostinger website already has another site in it (WordPress or PHP). Delete those files in File Manager first, or use an empty website.';
  if (!is_writable($dst)) return 'Hostinger did not allow writing to this domain\'s folder. In File Manager set its public_html permission to 755.';
  if (file_exists($dst . '/default.php')) @rename($dst . '/default.php', $dst . '/default.php.bak');
  copy_dir($src, $dst);
  if ($pg !== '' && file_exists($src . '/' . $pg)) @copy($src . '/' . $pg, $dst . '/index.html');
  @file_put_contents($dst . '/lb-site.txt', $target);
  return '';
}
function lb_get($url) {
  if (function_exists('curl_init')) {
    $c = curl_init($url);
    curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    $body = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
    return array($code, $body === false ? '' : (string)$body, $err);
  }
  $ctx = stream_context_create(array('http' => array('timeout' => 10, 'ignore_errors' => true), 'ssl' => array('verify_peer' => false, 'verify_peer_name' => false)));
  $body = @file_get_contents($url, false, $ctx); $code = 0;
  if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $code = (int)$m[1];
  return array($code, $body === false ? '' : (string)$body, '');
}
/* ---------- routing rules (.htaccess) for custom domains + automatic subdomains ---------- */
function write_rules($ROOT, $SITES, $prefix, $map, $sub) {
  $host = isset($_SERVER['HTTP_HOST']) ? preg_replace('/:\d+$/', '', strtolower($_SERVER['HTTP_HOST'])) : '';
  $block = "# BEGIN LaunchBuilder domains\n<IfModule mod_rewrite.c>\nRewriteEngine On\n";
  foreach ($map as $dm => $sl) {
    $parts = explode('/', $sl, 2); $site = $parts[0]; $pg = isset($parts[1]) ? $parts[1] : '';
    $hc = 'RewriteCond %{HTTP_HOST} ^(www\.)?' . preg_quote($dm, '/') . "$ [NC]\n";
    if ($pg !== '') $block .= $hc . 'RewriteRule ^$ ' . $prefix . '/sites/' . $site . '/' . $pg . " [L]\n";
    $block .= $hc . 'RewriteCond %{REQUEST_URI} !^' . $prefix . "/sites/\n";
    $block .= 'RewriteRule ^(.*)$ ' . $prefix . '/sites/' . $site . "/$1 [L]\n";
  }
  if ($sub !== '') {   /* anything.SUB  →  sites/anything/  (wildcard pointing at public_html) */
    $block .= 'RewriteCond %{REQUEST_URI} !^' . $prefix . "/sites/\n";
    $block .= "RewriteCond %{HTTP_HOST} !^(www|app|admin|builder|mail|webmail|cpanel|ftp)\\. [NC]\n";
    if ($host !== '') $block .= 'RewriteCond %{HTTP_HOST} !^' . preg_quote($host, '/') . "$ [NC]\n";
    $block .= 'RewriteCond %{HTTP_HOST} ^([a-z0-9-]+)\.' . preg_quote($sub, '/') . "$ [NC]\n";
    $block .= 'RewriteRule ^(.*)$ ' . $prefix . "/sites/%1/$1 [L]\n";
  }
  $block .= "</IfModule>\n# END LaunchBuilder domains\n";
  $ht = $ROOT . '/.htaccess';
  $old = file_exists($ht) ? (string)file_get_contents($ht) : '';
  $old = preg_replace('/# BEGIN LaunchBuilder domains.*?# END LaunchBuilder domains\n?/s', '', $old);
  if (@file_put_contents($ht, $block . $old) === false) return 'Could not update .htaccess — check permissions.';
  /* same idea when the wildcard subdomain's folder is public_html/sites */
  $sht = $SITES . '/.htaccess';
  $sold = file_exists($sht) ? (string)file_get_contents($sht) : '';
  $sold = preg_replace('/# BEGIN LaunchBuilder subdomains.*?# END LaunchBuilder subdomains\n?/s', '', $sold);
  $sblock = $sub === '' ? '' : "# BEGIN LaunchBuilder subdomains\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{ENV:REDIRECT_STATUS} ^$\nRewriteCond %{HTTP_HOST} ^([a-z0-9-]+)\." . preg_quote($sub, '/') . "$ [NC]\nRewriteRule ^(.*)$ %1/$1 [L]\n</IfModule>\n# END LaunchBuilder subdomains\n";
  @file_put_contents($sht, $sblock . $sold);
  return '';
}
function clean_str($v, $max) { $v = is_scalar($v) ? (string)$v : ''; return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max); }

$https  = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
$prefix = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
$BASE   = ($https ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . $prefix;

$raw = file_get_contents('php://input');
$d = json_decode($raw ? $raw : '{}', true);
if (!is_array($d)) $d = array();
$act = isset($d['action']) ? $d['action'] : (isset($_GET['action']) ? $_GET['action'] : 'info');
$cfg = jread($DATA . '/config.json', array());
/* Lead API for outside apps (GET ?api=…, key-authenticated) */
if (isset($_GET['api'])) { if (!file_exists(__DIR__ . '/lb-api.php')) { http_response_code(503); echo '{"ok":false,"error":"lb-api.php is missing"}'; exit; } require __DIR__ . '/lb-api.php'; }

/* ---------------- public actions (used by your live websites) ---------------- */
/* v169: fonts saved from a cloned website — served with CORS so pages on any domain (and the sandboxed /sites/) can use them */
if ($act === 'font') {
  $f = isset($_GET['f']) ? (string)$_GET['f'] : '';
  if (!preg_match('#^([a-f0-9]{16})/c/([a-f0-9]{24})\.(woff2|woff|ttf|otf)$#', $f, $m) || !is_file($SITES . '/_u/' . $f)) { http_response_code(404); exit; }
  while (ob_get_level()) ob_end_clean();
  $mt = array('woff2' => 'font/woff2', 'woff' => 'font/woff', 'ttf' => 'font/ttf', 'otf' => 'font/otf');
  header('Content-Type: ' . $mt[$m[3]]); header('Cache-Control: public, max-age=31536000, immutable'); header('Access-Control-Allow-Origin: *');
  header('Content-Length: ' . filesize($SITES . '/_u/' . $f)); readfile($SITES . '/_u/' . $f); exit;
}
/* v193: SITE TEMPLATES — imported by the super admin, shown to every account in Templates (anyone can read, only the admin can add) */
function gtpl_dir($DATA) { $d = $DATA . '/gtpl'; if (!is_dir($d)) @mkdir($d, 0755, true); return $d; }
function gtpl_key($k) { $k = (string)$k; return preg_match('/^g-[a-z0-9-]{3,70}$/', $k) ? $k : ''; }
if ($act === 'gtpl_list') { header('Cache-Control: no-cache'); out(array('ok' => true, 'list' => jread(gtpl_dir($DATA) . '/index.json', array()), 'hidden' => jread(gtpl_dir($DATA) . '/hidden.json', array()))); }
if ($act === 'gtpl_file') {
  $k = gtpl_key(isset($_GET['k']) ? $_GET['k'] : ''); $p = isset($_GET['p']) ? (string)$_GET['p'] : 'html'; $dir = gtpl_dir($DATA);
  if ($k === '') { http_response_code(404); exit; }
  while (ob_get_level()) ob_end_clean();
  if ($p === 'html') { $f = $dir . '/' . $k . '.html'; if (!is_file($f)) { http_response_code(404); exit; } header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: public, max-age=300'); readfile($f); exit; }
  $f = $dir . '/' . $k . '.img'; if (!is_file($f)) { http_response_code(404); exit; }
  $m = jread($dir . '/' . $k . '.meta.json', array('mime' => 'image/jpeg'));
  header('Content-Type: ' . (preg_match('#^image/(jpeg|png|webp)$#', $m['mime']) ? $m['mime'] : 'image/jpeg')); header('Cache-Control: public, max-age=300'); readfile($f); exit;
}
/* v199: roughly where the caller is (state) — used by "Test this form" so test entries also show a place */
if ($act === 'geo_me') { $g = lb_geo($DATA, isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : ''); out(array('ok' => true, 'geo' => $g)); }
if ($act === 'info') out(array('ok' => true, 'app' => 'launchbuilder', 'version' => 20, 'accounts' => (bool)lb_saas(), 'http' => extension_loaded('curl') ? 'curl' : 'php', 'configured' => !empty($cfg['key']), 'sitesDomain' => isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '') + vps_info());

/* ---------- Google Sheets + email alerts (one Apps Script web app per account) ---------- */
function lb_hook_file($DATA, $uid) { $d = $DATA . '/hooks'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'u:' . $uid), 0, 24) . '.json'; }
function lb_lead_owner($lead, $DATA) {
  $own = jread($DATA . '/owners.json', array()); $fo = jread($DATA . '/formowners.json', array()); $u = '';
  if (!empty($lead['site'])) $u = isset($own[$lead['site']]) ? $own[$lead['site']] : 'owner';   /* a site made before accounts → the admin */
  if ($u === '' && !empty($lead['formId']) && isset($fo[$lead['formId']])) $u = $fo[$lead['formId']];
  return $u === 'owner' ? 'admin' : $u;
}
function lb_hook_post($url, $payload, $follow) {
  $c = curl_init($url);
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $follow ? 25 : 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_FOLLOWLOCATION => $follow, CURLOPT_MAXREDIRS => 4,
    CURLOPT_HTTPHEADER => array('Content-Type: application/json'), CURLOPT_POSTFIELDS => json_encode($payload)));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
  return array($code, (string)$b, $err);
}
function lb_hook_payload($lead, $h) {
  return array('lead' => $lead, 'options' => array('notify' => !empty($h['notify']) ? $h['email'] : '', 'autoreply' => !empty($h['autoreply']), 'subject' => isset($h['subject']) ? $h['subject'] : '', 'reply' => isset($h['reply']) ? $h['reply'] : '', 'from' => isset($h['from']) ? $h['from'] : ''));
}
/* sheet connected with a link → new-lead alert + thank-you email go out from the user's connected mailbox */
function lb_hook_mails($DATA, $u, $h, $lead, $sheetUrl) {
  $m = jread(mail_file($DATA, $u), array()); if (empty($m['enc'])) return array(false, (!empty($h['notify']) || !empty($h['autoreply'])) ? 'connect your email (Integrations → Email automation) to get email alerts' : '');
  $name = mail_lead_get($lead, '/^(name|full.?name|your.?name)$/i'); if ($name === '') $name = mail_lead_get($lead, '/name/i');
  $em = mail_lead_get($lead, '/e-?mail/i'); $sent = false; $err = '';
  $pg = isset($lead['page']) && $lead['page'] !== '' ? $lead['page'] : (isset($lead['url']) ? $lead['url'] : '');
  if (!empty($h['notify']) && !empty($h['email'])) {
    $err = mail_send_as($DATA, $u, $h['email'], 'New lead: ' . ($name !== '' ? $name : ($em !== '' ? $em : 'someone')) . ' — ' . (isset($lead['form']) ? $lead['form'] : 'Form'),
      '<h2 style="margin:0 0 10px">New lead 🎉</h2>' . mail_lead_table($lead) . '<p style="color:#5d6785">' . mail_esc(isset($lead['form']) ? $lead['form'] : '') . ' · ' . mail_esc($pg) . '</p>' . ($sheetUrl ? '<p><a href="' . mail_esc($sheetUrl) . '">Open the sheet</a></p>' : ''), $em);
    $sent = $err === '';
  }
  if (!empty($h['autoreply']) && filter_var($em, FILTER_VALIDATE_EMAIL)) {
    $body = str_replace('{{name}}', mail_esc($name !== '' ? $name : 'there'), nl2br(mail_esc(!empty($h['reply']) ? $h['reply'] : 'Hi {{name}}, thank you — we received your details and will contact you soon.')));
    $e2 = mail_send_as($DATA, $u, $em, !empty($h['subject']) ? $h['subject'] : 'Thank you!', $body, isset($h['email']) ? $h['email'] : ''); if ($err === '') $err = $e2;
  }
  return array($sent, $err);
}
/* ==================== v124 — AI agent call: an AI voice agent phones every new lead (Vapi · Retell · Bland · any webhook) ==================== */
function call_file($DATA, $uid) { $d = $DATA . '/call'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'c:' . $uid), 0, 32) . '.json'; }
function call_phone($lead, $cc) {
  $data = isset($lead['data']) && is_array($lead['data']) ? $lead['data'] : array(); $ph = '';
  foreach ($data as $k => $v) if (is_string($v) && preg_match('/phone|mobile|whats|tel|contact|number/i', $k) && preg_match('/\d{6,}/', preg_replace('/\D/', '', $v))) { $ph = $v; break; }
  if ($ph === '') return '';
  $plus = strpos(trim($ph), '+') === 0; $dg = ltrim(preg_replace('/\D/', '', $ph), '0');
  if (!$plus && strlen($dg) === 10) $dg = ($cc !== '' ? $cc : '91') . $dg;
  return strlen($dg) >= 8 && strlen($dg) <= 15 ? '+' . $dg : '';
}
function call_vars($lead) {
  $data = isset($lead['data']) && is_array($lead['data']) ? $lead['data'] : array(); $v = array(); $name = '';
  foreach ($data as $k => $x) { if (!is_scalar($x)) continue; $key = strtolower(preg_replace('/[^A-Za-z0-9]+/', '_', $k)); $v[$key] = mb_substr((string)$x, 0, 300);
    if ($name === '' && preg_match('/^(full_?)?name$|first_?name/i', $key)) $name = (string)$x; }
  $v['name'] = $name !== '' ? $name : (isset($v['name']) ? $v['name'] : ''); $v['form'] = isset($lead['form']) ? (string)$lead['form'] : ''; $v['page'] = isset($lead['page']) ? (string)$lead['page'] : '';
  return $v;
}
function call_http($url, $hdr, $body) {
  $ch = curl_init($url); curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_HTTPHEADER => array_merge(array('Content-Type: application/json', 'Accept: application/json'), $hdr), CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch); return array($code, (string)$b, $err);
}
/* place one call — returns array(ok, message) */
function call_place($DATA, $c, $to, $lead) {
  $key = !empty($c['enc']) ? ai_dec($c['enc'], $DATA) : ''; $vars = call_vars($lead); $p = isset($c['provider']) ? $c['provider'] : 'vapi'; $agent = isset($c['agent']) ? trim($c['agent']) : ''; $from = isset($c['from']) ? trim($c['from']) : '';
  if ($p !== 'webhook' && $key === '') return array(false, 'API key missing');
  $str = array(); foreach ($vars as $k => $x) $str[$k] = (string)$x;
  if ($p === 'vapi') {
    if ($agent === '' || $from === '') return array(false, 'Assistant ID and Phone number ID are needed');
    list($code, $b, $err) = call_http('https://api.vapi.ai/call', array('Authorization: Bearer ' . $key), array('assistantId' => $agent, 'phoneNumberId' => $from, 'customer' => array('number' => $to, 'name' => mb_substr($vars['name'], 0, 40)), 'assistantOverrides' => array('variableValues' => $str), 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : '')));
  } elseif ($p === 'retell') {
    if ($from === '') return array(false, 'Your Retell phone number (from) is needed');
    $body = array('from_number' => $from, 'to_number' => $to, 'retell_llm_dynamic_variables' => $str, 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : '')); if ($agent !== '') $body['override_agent_id'] = $agent;
    list($code, $b, $err) = call_http('https://api.retellai.com/v2/create-phone-call', array('Authorization: Bearer ' . $key), $body);
  } elseif ($p === 'bland') {
    $body = array('phone_number' => $to, 'request_data' => $vars, 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : ''));
    if ($agent !== '') $body['pathway_id'] = $agent; else $body['task'] = !empty($c['task']) ? $c['task'] : 'You are a friendly assistant calling ' . ($vars['name'] ?: 'a new lead') . ' who just filled the form "' . $vars['form'] . '". Thank them, confirm their interest and answer questions briefly.';
    if ($from !== '') $body['from'] = $from;
    list($code, $b, $err) = call_http('https://api.bland.ai/v1/calls', array('authorization: Bearer ' . $key), $body);
  } else {
    $url = isset($c['url']) ? trim($c['url']) : ''; if (!preg_match(getenv('LB_WA_HTTP') ? '#^https?://#i' : '#^https://#i', $url)) return array(false, 'Webhook URL (https) is needed');
    list($code, $b, $err) = call_http($url, $key !== '' ? array('Authorization: Bearer ' . $key) : array(), array('event' => 'ai_call.request', 'to' => $to, 'name' => $vars['name'], 'variables' => $vars, 'lead' => $lead));
  }
  if ($code >= 200 && $code < 300) return array(true, 'Call started' . ($p === 'webhook' ? ' (sent to your webhook)' : ''));
  $j = json_decode($b, true); $m = is_array($j) ? (isset($j['message']) ? (is_array($j['message']) ? implode('; ', $j['message']) : $j['message']) : (isset($j['error']) ? (is_array($j['error']) ? json_encode($j['error']) : $j['error']) : '')) : '';
  return array(false, ($code ? 'HTTP ' . $code : 'No answer') . ($m !== '' ? ' — ' . mb_substr($m, 0, 200) : ($err !== '' ? ' — ' . $err : '')) . ($code === 401 || $code === 403 ? ' (check the API key)' : ''));
}
/* a new lead (or a lead that just paid) → call it once */
function lb_ai_call($DATA, $lead) {
  $u = lb_lead_owner($lead, $DATA); if ($u === '') return; $f = call_file($DATA, $u); $c = jread($f, array());
  if (empty($c['auto']) || empty($c['provider'])) return;
  $lid = isset($lead['lid']) ? $lead['lid'] : ''; if ($lid !== '' && in_array($lid, isset($c['done']) ? $c['done'] : array(), true)) return;
  if (!empty($c['forms']) && is_array($c['forms']) && !in_array(isset($lead['formId']) ? $lead['formId'] : '', $c['forms'], true)) return;
  $to = call_phone($lead, isset($c['cc']) ? $c['cc'] : '91');
  list($ok, $msg) = $to === '' ? array(false, 'No phone number in this lead') : call_place($DATA, $c, $to, $lead);
  jmutate($f, array(), function (&$x) use ($lid, $to, $ok, $msg, $lead) {
    $x['done'] = array_slice(array_merge(isset($x['done']) ? $x['done'] : array(), array($lid)), -500);
    $x['log'] = array_slice(array_merge(isset($x['log']) ? $x['log'] : array(), array(array('t' => time(), 'to' => $to === '' ? '' : substr($to, 0, -4) . '••••', 'name' => mb_substr((string)(call_vars($lead)['name']), 0, 40), 'ok' => $ok, 'msg' => $msg))), -20);
  });
}
function lb_forward_lead($lead, $DATA) {
  $u = lb_lead_owner($lead, $DATA); if ($u === '') return;
  $hf = lb_hook_file($DATA, $u); $h = jread($hf, array());
  $fid = isset($lead['formId']) ? (string)$lead['formId'] : ''; $ownSheet = $fid !== '' && !empty($h['maps'][$fid]['sid']);   /* this form has its own sheet (set in the form's settings) */
  if (!empty($h['sid']) || $ownSheet) {
    list($url, $e) = gs_append($DATA, $h, $lead); list($ok, $e2) = lb_hook_mails($DATA, $u, $h, $lead, $url);
    $h = jread($hf, $h); $h['last'] = array('t' => time(), 'code' => $e === '' ? 200 : 0, 'err' => $e !== '' ? $e : $e2); jwrite($hf, $h); return;
  }
  if (empty($h['url'])) return;
  /* same URL as the WhatsApp webhook (which is already sent signed) → don't send an unsigned copy */
  $w0 = jread(wa_file($DATA, $u), array()); if (!empty($w0['url']) && rtrim(trim($w0['url']), '/') === rtrim(trim($h['url']), '/')) return;
  list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, $h), false);
  $h['last'] = array('t' => time(), 'code' => $code, 'err' => $err); jwrite($hf, $h);
}

/* v159: approximate location of a visitor (country, state, city) from their IP — via GeoJS (free, no key). Only the place is kept, never the IP. */
function lb_geo($DATA, $ip) {
  if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
    $xf = isset($_SERVER['HTTP_X_FORWARDED_FOR']) ? trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]) : '';
    if ($xf === '' || !filter_var($xf, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null; $ip = $xf;
  }
  $cf = $DATA . '/geo-cache.json'; $k = substr(hash('sha256', 'geo:' . $ip), 0, 20); $c = jread($cf, array());
  if (isset($c[$k]) && $c[$k]['t'] > time() - 30 * 86400) return $c[$k]['g'];
  $ch = curl_init('https://get.geojs.io/v1/ip/geo/' . rawurlencode($ip) . '.json');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_USERAGENT => 'Crecapo'));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  $j = $code === 200 ? json_decode((string)$b, true) : null; if (!is_array($j) || empty($j['country_code'])) return null;
  $g = array('country' => clean_str(isset($j['country']) ? $j['country'] : '', 60), 'cc' => strtoupper(clean_str($j['country_code'], 3)), 'region' => clean_str(isset($j['region']) ? $j['region'] : '', 80), 'city' => clean_str(isset($j['city']) ? $j['city'] : '', 80),
    'lat' => isset($j['latitude']) ? round((float)$j['latitude'], 2) : null, 'lon' => isset($j['longitude']) ? round((float)$j['longitude'], 2) : null, 'src' => 'ip');
  jmutate($cf, array(), function (&$c) use ($k, $g) { $c[$k] = array('t' => time(), 'g' => $g); if (count($c) > 8000) $c = array_slice($c, -6000, null, true); });
  return $g;
}
if ($act === 'lead') {
  // simple flood protection: max 30 submissions per minute per visitor
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
  $rate = jread($DATA . '/rate.json', array()); $now = time(); $k = md5($ip);
  foreach ($rate as $rk => $rv) if ($rv['t'] < $now - 60) unset($rate[$rk]);
  if (isset($rate[$k]) && $rate[$k]['n'] >= 30) fail('Too many submissions, try again in a minute.');
  $rate[$k] = array('t' => isset($rate[$k]) ? $rate[$k]['t'] : $now, 'n' => isset($rate[$k]) ? $rate[$k]['n'] + 1 : 1);
  jwrite($DATA . '/rate.json', $rate);

  $l = isset($d['lead']) && is_array($d['lead']) ? $d['lead'] : null;
  if (!$l) fail('No lead');
  $data = array();
  if (isset($l['data']) && is_array($l['data'])) foreach (array_slice($l['data'], 0, 40, true) as $fk => $fv) $data[clean_str($fk, 60)] = clean_str($fv, 4000);
  $lead = array(
    'lid' => preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($l['lid']) ? $l['lid'] : uniqid('L'), 40)),
    'form' => clean_str(isset($l['form']) ? $l['form'] : 'Form', 120), 'formId' => clean_str(isset($l['formId']) ? $l['formId'] : '', 40),
    'site' => preg_replace('/[^a-z0-9-]/', '', clean_str(isset($l['site']) ? $l['site'] : '', 64)),
    'page' => clean_str(isset($l['page']) ? $l['page'] : '', 120), 'url' => clean_str(isset($l['url']) ? $l['url'] : '', 400),
    'data' => $data, 'ts' => round(microtime(true) * 1000), 'source' => 'live-site',
  );
  if (isset($l['payment']) && is_array($l['payment'])) $lead['payment'] = array('status' => 'pending', 'amount' => (float)(isset($l['payment']['amount']) ? $l['payment']['amount'] : 0), 'mode' => clean_str(isset($l['payment']['mode']) ? $l['payment']['mode'] : '', 20));
  jmutate($DATA . '/leads.json', array(), function (&$all) use ($lead) { $all[] = $lead; if (count($all) > 20000) $all = array_slice($all, -20000); });
  /* answer the visitor first, then (v159) add roughly where they are — state / city from their internet address — to the saved lead */
  header('Content-Type: application/json'); echo json_encode(array('ok' => true));
  if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
  /* v199: the visitor allowed their phone's location (GPS) → that exact place is used; otherwise the internet address (approximate) */
  $lg = isset($l['geo']) && is_array($l['geo']) ? $l['geo'] : array(); $geo = null;
  if (isset($lg['src']) && $lg['src'] === 'gps' && (!empty($lg['region']) || !empty($lg['city']) || isset($lg['lat'])))
    $geo = array('country' => clean_str(isset($lg['country']) ? $lg['country'] : '', 60), 'cc' => '', 'region' => clean_str(isset($lg['region']) ? $lg['region'] : '', 80), 'city' => clean_str(isset($lg['city']) ? $lg['city'] : '', 80),
      'lat' => isset($lg['lat']) && is_numeric($lg['lat']) ? round((float)$lg['lat'], 4) : null, 'lon' => isset($lg['lon']) && is_numeric($lg['lon']) ? round((float)$lg['lon'], 4) : null, 'src' => 'gps');
  if (!$geo) $geo = lb_geo($DATA, $ip);
  if (!$geo && isset($l['geo']) && is_array($l['geo']) && !empty($l['geo']['city'])) $geo = array('country' => clean_str(isset($l['geo']['country']) ? $l['geo']['country'] : '', 60), 'cc' => '', 'region' => clean_str(isset($l['geo']['region']) ? $l['geo']['region'] : '', 80), 'city' => clean_str($l['geo']['city'], 80), 'lat' => null, 'lon' => null, 'src' => 'browser');
  if ($geo) { $lead['geo'] = $geo; $lid0 = $lead['lid']; jmutate($DATA . '/leads.json', array(), function (&$all) use ($lid0, $geo) { for ($i = count($all) - 1; $i >= 0 && $i >= count($all) - 200; $i--) if (isset($all[$i]['lid']) && $all[$i]['lid'] === $lid0) { $all[$i]['geo'] = $geo; break; } }); }
  if (empty($lead['payment'])) lb_ai_call($DATA, $lead);   /* v124: the AI agent calls the lead (paid forms: after payment) */
  lb_forward_lead($lead, $DATA);
  exit;
}

/* v114: a form's share link works in any browser — the page is kept on the server (public read, shown in a sandbox) */
function form_file($DATA, $fid) { $d = $DATA . '/forms'; if (!is_dir($d)) @mkdir($d, 0755, true); return $d . '/' . $fid . '.json'; }
/* ---------------- v162: COURSES for learners (public — anyone with the course link) ----------------
   A learner gives their name (+ email or phone), watches the YouTube lessons, the page reports how much of each video was really
   watched, and finishing every lesson gives a certificate with their name. Files: lb-data/courses/<id>.json, lb-data/learn/<id>.json */
function crs_id($v) { $v = (string)$v; return preg_match('/^[\w-]{3,40}$/', $v) ? $v : ''; }
function crs_file($DATA, $cid) { return $DATA . '/courses/' . $cid . '.json'; }
function lrn_file($DATA, $cid) { $d = $DATA . '/learn'; if (!is_dir($d)) @mkdir($d, 0770, true); return $d . '/' . $cid . '.json'; }
function crs_public($c) { unset($c['owner']); return $c; }
function lrn_public($r) { return array('name' => $r['name'], 'lessons' => isset($r['lessons']) ? $r['lessons'] : (object)array(), 'done' => isset($r['done']) ? $r['done'] : 0, 'cert' => isset($r['cert']) ? $r['cert'] : '', 't' => $r['t']); }
if ($act === 'learn_course') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $c = $cid ? jread(crs_file($DATA, $cid), null) : null;
  if (!$c) fail('NOT_FOUND');
  out(array('ok' => true, 'course' => crs_public($c)));
}
if ($act === 'learn_join') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $c = $cid ? jread(crs_file($DATA, $cid), null) : null; if (!$c) fail('This course is not available.');
  $name = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); $contact = trim(clean_str(isset($d['contact']) ? $d['contact'] : '', 120));
  if (mb_strlen($name) < 2) fail('Please type your name.');
  if (!preg_match('/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i', $contact) && strlen(preg_replace('/\D/', '', $contact)) < 8) fail('Please type your email or phone number.');
  /* flood protection: 20 new learners per hour from one visitor */
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0'; $rk = 'lj' . md5($ip); $rate = jread($DATA . '/rate.json', array()); $now = time();
  if (isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 && $rate[$rk]['n'] >= 20) fail('Too many sign-ups from this device — try again later.');
  $rate[$rk] = array('t' => isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 ? $rate[$rk]['t'] : $now, 'n' => isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 ? $rate[$rk]['n'] + 1 : 1); jwrite($DATA . '/rate.json', $rate);
  $key = strtolower(preg_match('/@/', $contact) ? $contact : preg_replace('/\D/', '', $contact)); $tok = ''; $rec = null; $isNew = false;
  jmutate(lrn_file($DATA, $cid), array(), function (&$all) use ($key, $name, $contact, &$tok, &$rec, &$isNew) {
    foreach ($all as $t => $r) if (isset($r['key']) && $r['key'] === $key) { $tok = $t; $all[$t]['name'] = $name; $all[$t]['last'] = time(); $rec = $all[$t]; return; }   /* same person again → continue where they left off */
    if (count($all) >= 50000) return;
    $tok = bin2hex(random_bytes(12)); $all[$tok] = array('name' => $name, 'contact' => $contact, 'key' => $key, 't' => time(), 'last' => time(), 'lessons' => array()); $rec = $all[$tok]; $isNew = true;
  });
  if (!$tok) fail('This course is full.');
  if ($isNew) {   /* the learner also lands in the owner's Leads CRM */
    $lead = array('lid' => 'C' . substr($tok, 0, 14), 'form' => 'Course: ' . mb_substr($c['title'], 0, 100), 'formId' => 'crs-' . $cid, 'site' => '', 'page' => 'course', 'url' => '',
      'data' => array('name' => $name, (strpos($contact, '@') !== false ? 'email' : 'phone') => $contact), 'ts' => round(microtime(true) * 1000), 'source' => 'course');
    jmutate($DATA . '/leads.json', array(), function (&$all) use ($lead) { $all[] = $lead; if (count($all) > 20000) $all = array_slice($all, -20000); });
  }
  out(array('ok' => true, 'token' => $tok, 'me' => lrn_public($rec)));
}
if ($act === 'learn_me') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $tok = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['token']) ? $d['token'] : ''));
  $all = $cid ? jread(lrn_file($DATA, $cid), array()) : array(); if (!$tok || !isset($all[$tok])) fail('NOT_FOUND');
  out(array('ok' => true, 'me' => lrn_public($all[$tok])));
}
if ($act === 'learn_prog') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $tok = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['token']) ? $d['token'] : ''));
  $lid = preg_replace('/[^\w-]/', '', (string)(isset($d['lid']) ? $d['lid'] : '')); $c = $cid ? jread(crs_file($DATA, $cid), null) : null;
  if (!$c || !$tok || !$lid) fail('Bad request');
  $ids = array(); foreach ($c['sections'] as $sec) foreach ($sec['lessons'] as $ls) $ids[$ls['id']] = 1; if (!isset($ids[$lid])) fail('Bad lesson');
  $pct = max(0, min(100, (int)(isset($d['pct']) ? $d['pct'] : 0))); $rate = max(0.25, min(4, (float)(isset($d['rate']) ? $d['rate'] : 1))); $secs = max(0, min(36000, (int)(isset($d['secs']) ? $d['secs'] : 0))); $dur = max(0, min(36000, (int)(isset($d['dur']) ? $d['dur'] : 0)));
  $need = isset($c['need']) ? (int)$c['need'] : 90; $res = null;
  jmutate(lrn_file($DATA, $cid), array(), function (&$all) use ($tok, $lid, $pct, $secs, $dur, $rate, $need, $ids, &$res) {
    if (!isset($all[$tok])) return; $r = &$all[$tok]; $o = isset($r['lessons'][$lid]) ? $r['lessons'][$lid] : array('pct' => 0, 'secs' => 0, 'dur' => 0, 'done' => 0);
    $o['pct'] = max($o['pct'], $pct); $o['secs'] = max($o['secs'], $secs); if ($dur) $o['dur'] = $dur; $o['t'] = time(); $o['rate'] = max(isset($o['rate']) ? $o['rate'] : 1, $rate);
    if (!$o['done'] && $o['pct'] >= $need) $o['done'] = time();
    $r['lessons'][$lid] = $o; $r['last'] = time();
    if (empty($r['done'])) { $all_done = true; foreach ($ids as $k => $_) if (empty($r['lessons'][$k]['done'])) { $all_done = false; break; } if ($all_done) { $r['done'] = time(); $r['cert'] = bin2hex(random_bytes(6)); } }
    $res = lrn_public($r);
  });
  if (!$res) fail('NOT_FOUND');
  out(array('ok' => true, 'me' => $res));
}
/* anyone can check a certificate with its link */
if ($act === 'cert_get') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $cert = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['cert']) ? $d['cert'] : ''));
  $c = $cid ? jread(crs_file($DATA, $cid), null) : null; if (!$c || !$cert) fail('NOT_FOUND');
  foreach (jread(lrn_file($DATA, $cid), array()) as $r) if (!empty($r['cert']) && $r['cert'] === $cert) out(array('ok' => true, 'name' => $r['name'], 'course' => $c['title'], 'date' => $r['done'], 'by' => isset($c['by']) ? $c['by'] : ''));
  fail('NOT_FOUND');
}
if ($act === 'form_get') {
  $fid = isset($d['fid']) ? (string)$d['fid'] : ''; if (!preg_match('/^[\w-]{3,40}$/', $fid)) fail('Bad form');
  $f = jread(form_file($DATA, $fid), array()); if (empty($f['html'])) fail('NOT_FOUND');
  out(array('ok' => true, 'html' => $f['html'], 'name' => isset($f['name']) ? $f['name'] : 'Form'));
}
/* booked times for a calendar event, so the same slot can't be booked twice */
if ($act === 'busy') {
  $fid = clean_str(isset($d['formId']) ? $d['formId'] : '', 40);
  $busy = array();
  if ($fid !== '') foreach (jread($DATA . '/leads.json', array()) as $l) {
    if (isset($l['formId']) && $l['formId'] === $fid && isset($l['data']['date']) && isset($l['data']['time']) && (!isset($l['status']) || $l['status'] !== 'cancelled')) $busy[] = $l['data']['date'] . ' ' . $l['data']['time'];
  }
  out(array('ok' => true, 'busy' => array_values(array_unique($busy))));
}

if ($act === 'leadpay') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40));
  $p = isset($d['payment']) && is_array($d['payment']) ? $d['payment'] : array();
  $st = in_array(isset($p['status']) ? $p['status'] : '', array('paid', 'claimed', 'pending'), true) ? $p['status'] : 'pending';
  jmutate($DATA . '/leads.json', array(), function (&$all) use ($lid, $st, $p) {
    foreach ($all as $i => $l) if ($l['lid'] === $lid && $lid !== '') {
      $all[$i]['payment'] = array_merge(isset($l['payment']) ? $l['payment'] : array(), array('status' => $st, 'id' => clean_str(isset($p['id']) ? $p['id'] : '', 80), 'ref' => clean_str(isset($p['ref']) ? $p['ref'] : '', 80), 'ts' => round(microtime(true) * 1000)));
    }
  });
  if ($st === 'paid') { foreach (jread($DATA . '/leads.json', array()) as $l) if ($l['lid'] === $lid && $lid !== '') { if (function_exists('fastcgi_finish_request')) { header('Content-Type: application/json'); echo json_encode(array('ok' => true)); fastcgi_finish_request(); lb_ai_call($DATA, $l); exit; } lb_ai_call($DATA, $l); break; } }
  out(array('ok' => true));
}

/* email automation through the owner's connected mailbox (email + password).
   Only two kinds of email, once per lead: the thank-you to the email typed IN that lead, and the alert to the owner's own address. */
/* sign up without the confirmation email: the account is created ready to use (needs the Supabase secret key on the server).
   Without the secret key the app falls back to Supabase's normal sign-up. Max 5 new accounts per hour from one internet address. */
if ($act === 'signup') {
  $S = lb_saas(); if (!$S || empty($S['service_key'])) out(array('ok' => false, 'fallback' => true));
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : ''); $nm = clean_str(isset($d['name']) ? $d['name'] : '', 80);
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email.'); if (strlen($pw) < 6) fail('Password must be at least 6 characters.');
  $rf = $DATA . '/signup-ip.json'; $rl = jread($rf, array()); $ip = substr(hash('sha256', lb_ip() . '|su'), 0, 20); $now = time();
  foreach ($rl as $k => $ts) { $rl[$k] = array_values(array_filter((array)$ts, function ($t) use ($now) { return $t > $now - 3600; })); if (!$rl[$k]) unset($rl[$k]); }
  if (isset($rl[$ip]) && count($rl[$ip]) >= 5) fail('Too many new accounts from this internet connection. Please try again in an hour.');
  $rl[$ip][] = $now; jwrite($rf, $rl);
  $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm !== '' ? $nm : explode('@', $em)[0])))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code === 0) out(array('ok' => false, 'fallback' => true));
  if ($code >= 300 || empty($j['id'])) { $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : (isset($j['error_description']) ? $j['error_description'] : 'HTTP ' . $code)); fail(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists — log in instead (or use “Forgot password?”).' : 'Could not create the account: ' . $m); }
  out(array('ok' => true));
}

/* ================= v134: public "become a partner" link (crecapo.tech/partner) =================
   Anyone with the link can start their own white-label workspace (their brand + their domain) — no login needed.
   The admin can switch the link off, or make new workspaces wait for approval (lb-data/partner.json). */
function partner_cfg($DATA) { return array_merge(array('on' => true, 'public' => false, 'approve' => false, 'max_users' => '', 'site_limit' => '', 'dom_limit' => '', 'sub_limit' => 5), jread($DATA . '/partner.json', array())); }
function sb_admin_headers($S) { $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk; return $h; }
/* v135: every link is a one-time invite (crecapo.tech/partner/?i=CODE) — it works for ONE workspace, then it's used up */
function invite_state($inv) {
  if (!$inv) return 'missing';
  if (!empty($inv['used'])) return 'used';
  if (!empty($inv['expires']) && $inv['expires'] < time()) return 'expired';
  return 'ok';
}
function invite_code($d) { $c = isset($d['code']) ? (string)$d['code'] : ''; return preg_match('/^[a-f0-9]{24}$/', $c) ? $c : ''; }
if ($act === 'partner_info') {
  $S = lb_saas(); $code = invite_code($d); $all = jread($DATA . '/invites.json', array()); $inv = $code !== '' && isset($all[$code]) ? $all[$code] : null;
  $st = lb_tenant_for_host($DATA, lb_host()) !== '' ? 'missing' : invite_state($inv);
  /* v150: the open "request" link (no code) — only when the admin switched it on; every request waits for approval */
  $req = false; if ($code === '' && $st === 'missing' && lb_tenant_for_host($DATA, lb_host()) === '') { $P0 = partner_cfg($DATA); if (!empty($P0['public'])) { $st = 'ok'; $req = true; } }
  if ($st === 'ok' && empty($S['service_key'])) $st = 'setup';
  out(array('ok' => true, 'state' => $st, 'request' => $req, 'email' => $st === 'ok' && !empty($inv['email']) ? $inv['email'] : '', 'for' => $st === 'ok' && !empty($inv['note']) ? $inv['note'] : '', 'main' => lb_main_domain($DATA), 'ip' => vps_info()['ip']));
}
if ($act === 'partner_signup') {
  $P = partner_cfg($DATA); $S = lb_saas(); $icode = invite_code($d);
  if (lb_tenant_for_host($DATA, lb_host()) !== '') fail('This link can only be used on the main address.');
  if (empty($S['service_key'])) fail('Sign-ups are not ready yet on this server. Please contact us.');
  $IVF = $DATA . '/invites.json'; $ILK = lb_lock($IVF); $invs = jread($IVF, array()); $inv = $icode !== '' && isset($invs[$icode]) ? $invs[$icode] : null; $ist = invite_state($inv);
  $REQ = $icode === '' && !empty($P['public']); if ($REQ) { $ist = 'ok'; $P['approve'] = true; $inv = array(); }   /* open request: always waits for the admin */
  if ($ist !== 'ok') { lb_unlock($ILK); fail($ist === 'used' ? 'This invite link has already been used. Ask for a new link.' : ($ist === 'expired' ? 'This invite link has expired. Ask for a new link.' : 'This invite link is not valid. Please use the exact link you were sent.')); }
  if (!empty($d['website'])) { lb_unlock($ILK); fail('Please try again.'); }                          /* honeypot: real people never fill this hidden box */
  if (isset($d['t0']) && (float)$d['t0'] > 0 && time() * 1000 - (float)$d['t0'] < 3000) { lb_unlock($ILK); fail('Please check the form and try again.'); }
  /* max 3 new workspaces a day from one internet address */
  $rf = $DATA . '/partner-ip.json'; $now = time(); $ipk = substr(hash('sha256', lb_ip() . '|pt'), 0, 20);
  $rl = jread($rf, array()); foreach ($rl as $k => $ts) { $rl[$k] = array_values(array_filter((array)$ts, function ($t) use ($now) { return $t > $now - 86400; })); if (!$rl[$k]) unset($rl[$k]); }
  if (isset($rl[$ipk]) && count($rl[$ipk]) >= 5) { lb_unlock($ILK); fail('Too many sign-ups from this internet connection today. Please try again tomorrow.'); }
  $PF = function ($m) use (&$ILK) { lb_unlock($ILK); fail($m); };
  $brand = trim(clean_str(isset($d['brand']) ? $d['brand'] : '', 60)); $nm = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); if ($nm === '') $nm = $brand;
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : '');
  $dom = function ($v) { $v = strtolower(preg_replace('#^https?://|/.*$#', '', trim((string)$v))); return preg_replace('/^(\*\.|www\.)/', '', $v); };
  $app = $dom(isset($d['app_domain']) ? $d['app_domain'] : ''); $sites = $dom(isset($d['sites_domain']) ? $d['sites_domain'] : '');
  if ($brand === '') $PF('Type your brand name.');
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) $PF('Type a valid email.');
  if (strlen($pw) < 8) $PF('Password: at least 8 characters.');
  if (lb_is_admin_email($em)) $PF('Use a different email.');
  if (!lb_valid_domain($app)) $PF('Builder address: type a domain like app.yourbrand.com');
  if ($sites !== '' && !lb_valid_domain($sites)) $PF('Websites domain: type a domain like yourbrand.com');
  $mn = lb_main_domain($DATA);
  foreach (array($app, $sites) as $v) if ($v !== '' && $mn !== '' && ($v === $mn || substr($v, -strlen('.' . $mn)) === '.' . $mn)) $PF('Use your own domain (like app.yourbrand.com), not ' . $mn . '.');
  $dm0 = jread($DATA . '/domains.json', array()); if (isset($dm0[$app])) $PF($app . ' already shows a website. Use a new address, like app.' . $app);
  if (!empty($inv['email']) && strtolower($inv['email']) !== $em) $PF('This invite is for ' . $inv['email'] . ' — please use that email.');
  $logo = trim((string)(isset($d['logo']) ? $d['logo'] : '')); $okL = $logo === '' || (strlen($logo) <= 600 && preg_match('#^https://[^\s"<>]+$#', $logo));
  if (!$okL && preg_match('#^data:image/(png|jpeg|webp|gif);base64,#', $logo, $mm)) { $raw = base64_decode(substr($logo, strlen($mm[0])), true); $okL = $raw !== false && strlen($raw) > 20 && strlen($raw) <= 400000 && @getimagesizefromstring($raw) !== false; }
  if (!$okL) $PF('Logo: that picture could not be used — try another image, or leave it empty.');
  $LK = lb_lock($DATA . '/tenants.json'); $tn = lb_tenants($DATA);
  foreach ($tn as $ot) {
    foreach (array($app, $sites) as $v) if ($v !== '' && ((isset($ot['app_domain']) && $ot['app_domain'] === $v) || (isset($ot['sites_domain']) && $ot['sites_domain'] === $v))) { lb_unlock($LK); $PF($v . ' is already used by another workspace.'); }
    if (isset($ot['owner_email']) && $ot['owner_email'] === $em) { lb_unlock($LK); $PF('This email already has a workspace. Log in at https://' . $ot['app_domain']); }
  }
  $id = trim(preg_replace('/[^a-z0-9-]+/', '-', strtolower($brand)), '-') ?: 'ws'; $b0 = $id; $i = 2; while (isset($tn[$id])) $id = $b0 . '-' . $i++;
  $col = isset($d['color']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)$d['color']) ? (string)$d['color'] : '#f5b301'; $col2 = isset($d['color2']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)$d['color2']) ? (string)$d['color2'] : '#ffd35c';
  $t = array('name' => $brand, 'product' => $brand, 'app_domain' => $app, 'sites_domain' => $sites, 'owner_email' => $em, 'owner_name' => $nm,
    'support_email' => filter_var(isset($d['support_email']) ? $d['support_email'] : '', FILTER_VALIDATE_EMAIL) ? strtolower($d['support_email']) : $em,
    'whatsapp' => preg_replace('/[^0-9+]/', '', clean_str(isset($d['whatsapp']) ? $d['whatsapp'] : '', 20)), 'color' => $col, 'color2' => $col2, 'logo' => $logo, 'invite' => $icode,
    'max_users' => $P['max_users'], 'site_limit' => $P['site_limit'], 'dom_limit' => $P['dom_limit'], 'sub_limit' => $P['sub_limit'],
    'active' => empty($P['approve']), 'pending' => !empty($P['approve']), 'by' => ($REQ ? 'request link' : 'public link'), 'created' => $now, 'updated' => $now);
  /* the owner's login — created ready to use (no confirmation email) */
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => sb_admin_headers($S), CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm)))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code >= 300 || empty($j['id'])) { lb_unlock($LK); $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : 'HTTP ' . $code); $PF(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists. Use another email, or contact us.' : 'Could not create your login: ' . $m); }
  $tn[$id] = $t; lb_w($DATA . '/tenants.json', $tn); lb_unlock($LK);
  $LK = lb_lock($DATA . '/users.json'); $users = jread($DATA . '/users.json', array());
  $users[$j['id']] = array('email' => $em, 'name' => $nm, 'tenant' => $id, 'created' => $now, 'first_seen' => 0, 'seen' => 0, 'disabled' => false, 'by' => 'public link');
  lb_w($DATA . '/users.json', $users); lb_unlock($LK);
  $rl[$ipk][] = $now; jwrite($rf, $rl);
  if (!$REQ) { $invs[$icode]['used'] = $now; $invs[$icode]['tenant'] = $id; $invs[$icode]['brand'] = $brand; $invs[$icode]['used_email'] = $em; jwrite($IVF, $invs); } lb_unlock($ILK);
  out(array('ok' => true, 'id' => $id, 'app_domain' => $app, 'sites_domain' => $sites, 'ip' => vps_info()['ip'], 'pending' => !empty($P['approve'])));
}
/* the new partner checks their own DNS (only for a workspace that exists) */
if ($act === 'partner_check') {
  $app = strtolower(trim(isset($d['app_domain']) ? (string)$d['app_domain'] : '')); $t = null;
  foreach (lb_tenants($DATA) as $x) if (isset($x['app_domain']) && $x['app_domain'] === $app) $t = $x;
  if (!$t) fail('Workspace not found.');
  $ip = vps_info()['ip']; $res = function ($h) { $a = @gethostbynamel($h); return $a ? array_values(array_unique($a)) : array(); };
  $a = $res($app); $probe = !empty($t['sites_domain']) ? 'lbcheck' . mt_rand(1000, 9999) . '.' . $t['sites_domain'] : ''; $w = $probe ? $res($probe) : array();
  out(array('ok' => true, 'ip' => $ip, 'app' => $a, 'app_ok' => in_array($ip, $a, true), 'wild' => $w, 'wild_ok' => $probe !== '' && in_array($ip, $w, true),
    'app_https' => @file_exists('/etc/nginx/lb-ssl/' . $app . '.conf'), 'pending' => !empty($t['pending'])));
}

/* v108 — WhatsApp webhook WITH a secret key (e.g. apiautomation.live answers 401 without it).
   The key is stored encrypted on the server and added as a header here; it never goes into published pages. */
function wa_file($DATA, $uid) { $d = $DATA . '/wa'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'w:' . $uid), 0, 24) . '.json'; }
function wa_post($url, $hdr, $key, $payload, $eventId = '') {
  $h = array('Content-Type: application/json', 'Accept: application/json');
  $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);   /* sign exactly the bytes we send */
  if ($key !== '') {
    if ($hdr === 'hmac') {   /* signed request (HMAC-SHA256), e.g. apiautomation.live: v1 = hmac(secret, t + "." + body) */
      $t = time(); $h[] = 'X-SDC-Signature: t=' . $t . ',v1=' . hash_hmac('sha256', $t . '.' . $body, $key);
      $h[] = 'X-Webhook-Id: ' . ($eventId !== '' ? $eventId : 'lb-' . bin2hex(random_bytes(8)));
    } elseif ($hdr === 'bearer') $h[] = 'Authorization: Bearer ' . $key;
    elseif (preg_match('/^[A-Za-z0-9-]{2,40}$/', $hdr)) $h[] = $hdr . ': ' . $key;
  }
  $c = curl_init($url); curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => $body));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
  return array($code, (string)$b, $b === false ? ($err ?: 'no answer') : '');
}
function wa_why($code, $body, $err) {
  if ($err !== '') return 'Could not reach the webhook: ' . $err;
  if ($code === 401 || $code === 403) return 'The webhook said "Unauthorized" (' . $code . ') — the secret or the "Send the key as" choice is wrong. For apiautomation.live choose "Signed request (HMAC-SHA256)" and paste the whsec_… secret.';
  if ($code === 422) return 'The webhook refused the data format (422) — check "Expected format / JSON Schema" on that webhook, or leave it empty.' . ($body !== '' ? ' ' . substr(strip_tags($body), 0, 160) : '');
  if ($code === 404) return 'The webhook URL was not found (404) — copy it again from your WhatsApp tool.';
  return 'The webhook answered HTTP ' . $code . ($body !== '' ? ': ' . substr(strip_tags($body), 0, 160) : '');
}
/* a live page asks the server to send its WhatsApp (only for a real lead saved in the last 3 hours, once per lead) */
if ($act === 'wasend') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40)); if ($lid === '') fail('No lead');
  $lead = null; for ($i = 0; $i < 5 && !$lead; $i++) { if ($i) usleep(800000); foreach (array_reverse(array_slice(jread($DATA . '/leads.json', array()), -1500)) as $l) if (isset($l['lid']) && $l['lid'] === $lid) { $lead = $l; break; } }
  if (!$lead) fail('Lead not found'); if ($lead['ts'] < (time() - 3 * 3600) * 1000) fail('Too late for this lead');
  $sf = $DATA . '/wa-sent.json'; $sent = jread($sf, array()); $now = time(); foreach ($sent as $k => $t) if ($t < $now - 86400) unset($sent[$k]);
  if (isset($sent[$lid])) out(array('ok' => true, 'dup' => true)); $sent[$lid] = $now; jwrite($sf, $sent);
  $u = lb_lead_owner($lead, $DATA); if ($u === '') fail('No owner');
  $w = jread(wa_file($DATA, $u), array()); if (empty($w['url'])) fail('WhatsApp webhook is not saved on the server');
  $to = preg_replace('/\D/', '', (string)(isset($d['to']) ? $d['to'] : '')); $to = ltrim($to, '0'); if (strlen($to) === 10) $to = '91' . $to;   /* 08219025081 → 918219025081 */ $msg = clean_str(isset($d['message']) ? $d['message'] : '', 2000);
  $p = array('event' => 'whatsapp.send', 'to' => $to, 'message' => $msg, 'name' => clean_str(isset($d['name']) ? $d['name'] : '', 120), 'lead' => array('form' => isset($lead['form']) ? $lead['form'] : '', 'data' => isset($lead['data']) ? $lead['data'] : array(), 'page' => isset($lead['page']) ? $lead['page'] : ''));
  list($code, $b, $err) = wa_post($w['url'], $w['hdr'], ai_dec($w['enc'], $DATA), $p, 'lead-' . $lid);   /* same lead = same id → the CRM ignores resends */
  out($code >= 200 && $code < 300 ? array('ok' => true) : array('ok' => false, 'error' => wa_why($code, $b, $err)));
}

if ($act === 'leadmail') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40)); $kind = isset($d['kind']) && $d['kind'] === 'owner' ? 'owner' : 'auto';
  if ($lid === '') fail('No lead');
  $lead = null;
  for ($i = 0; $i < 5 && !$lead; $i++) { if ($i) usleep(800000); foreach (array_reverse(array_slice(jread($DATA . '/leads.json', array()), -1500)) as $l) if (isset($l['lid']) && $l['lid'] === $lid) { $lead = $l; break; } }
  if (!$lead) fail('Lead not found');
  if ($lead['ts'] < (time() - 3 * 3600) * 1000) fail('Too late for this lead');
  $sf = $DATA . '/mail-sent.json'; $sent = jread($sf, array()); $now = time();
  foreach ($sent as $sk => $st) if ($st < $now - 86400) unset($sent[$sk]);
  if (isset($sent[$lid . ':' . $kind])) out(array('ok' => true, 'dup' => true));
  $u = lb_lead_owner($lead, $DATA); if ($u === '') fail('No owner');
  $m = jread(mail_file($DATA, $u), array()); if (empty($m['enc'])) fail('Email is not connected');
  $lem = mail_lead_get($lead, '/e-?mail/i');
  $to = $kind === 'owner' ? (!empty($m['owner']) ? $m['owner'] : $m['user']) : $lem;
  if (!filter_var($to, FILTER_VALIDATE_EMAIL)) fail('No email address in this lead');
  $sent[$lid . ':' . $kind] = $now; jwrite($sf, $sent);
  $html = preg_replace('#<(script|iframe|object|embed|form)\b.*?</\1>#is', '', clean_str(isset($d['html']) ? $d['html'] : '', 20000));
  $subj = clean_str(isset($d['subject']) ? $d['subject'] : '', 200); if (trim($subj) === '') $subj = $kind === 'owner' ? 'New lead' : 'Thank you!';
  $e = mail_send_as($DATA, $u, $to, $subj, $html, $kind === 'owner' ? $lem : (!empty($m['owner']) ? $m['owner'] : $m['user']));
  out($e === '' ? array('ok' => true) : array('ok' => false, 'error' => $e));
}

/* Smart Insights — page views, CTA clicks and form starts from your live sites.
   One small line per event, appended to a file per day (fast, no big rewrites). */
if ($act === 'track') {
  $t = isset($d['t']) ? (string)$d['t'] : '';
  if (!in_array($t, array('view', 'cta', 'fstart'), true)) out(array('ok' => false));
  $dir = $DATA . '/ev'; if (!is_dir($dir)) @mkdir($dir, 0755, true);
  $f = $dir . '/' . gmdate('Y-m-d') . '.ndjson';
  if (file_exists($f) && filesize($f) > 60 * 1024 * 1024) out(array('ok' => true, 'skipped' => true));
  $dev = isset($d['dev']) && in_array($d['dev'], array('mobile', 'tablet', 'desktop'), true) ? $d['dev'] : 'desktop';
  $e = array('ts' => round(microtime(true) * 1000), 't' => $t,
    'site' => preg_replace('/[^a-z0-9-]/', '', clean_str(isset($d['site']) ? $d['site'] : '', 64)),
    'page' => clean_str(isset($d['page']) ? $d['page'] : '', 120), 'sid' => preg_replace('/[^a-z0-9]/', '', clean_str(isset($d['sid']) ? $d['sid'] : '', 16)),
    'label' => clean_str(isset($d['label']) ? $d['label'] : '', 60), 'dev' => $dev, 'ref' => clean_str(isset($d['ref']) ? $d['ref'] : '', 200));
  @file_put_contents($f, json_encode($e, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
  if (mt_rand(1, 500) === 1) foreach (glob($dir . '/*.ndjson') as $old) if (filemtime($old) < time() - 120 * 86400) @unlink($old);
  out(array('ok' => true));
}

/* ---------------- owner actions (need your secret key) ---------------- */
$key = isset($d['key']) ? (string)$d['key'] : '';

if ($act === 'setup') {
  if (!empty($cfg['key'])) fail('This server is already connected to a builder. Paste its existing key, or delete lb-data/config.json in File Manager to reset.');
  if (strlen($key) < 16) fail('Key too short');
  if (!jwrite($DATA . '/config.json', array('key' => $key, 'created' => time())) || !file_exists($DATA . '/config.json')) fail('Could not save settings — in File Manager give the folder lb-data permission 755 (or create it), then try again.');
  out(array('ok' => true, 'base' => $BASE) + server_ips());
}
/* ---------------- who is calling? ----------------
   Every account signs in with its own login (tok = Supabase login token, checked with Supabase).
   The old server key still works for the owner (websites made before accounts existed). */
$LEGACY = !empty($cfg['key']) && $key !== '' && hash_equals((string)$cfg['key'], $key);
$HOSTT = lb_tenant_for_host($DATA, lb_host());
$TU = lb_token_user(isset($d['tok']) ? (string)$d['tok'] : '', $DATA);
$ME = null;
if ($TU) { $DEL0 = jread($DATA . '/deleted.json', array()); if (isset($DEL0[$TU['id']])) fail('ACCOUNT_DELETED: This account has been deleted. Please contact support.'); $ME = lb_register($TU, $DATA, $HOSTT); if (isset($ME['error'])) fail($ME['error']); }
elseif ($LEGACY) { $s0 = lb_saas(); $ME = array('uid' => 'owner', 'email' => isset($s0['admins'][0]) ? strtolower($s0['admins'][0]) : '', 'name' => 'Owner', 'role' => 'admin', 'tenant' => '', 'disabled' => false, 'sub_limit' => null); }
if (!$ME) {
  if ($TU === false) fail('LOGIN_EXPIRED: Your login expired. Log out and log in again.');
  $sentTok = isset($d['tok']) && strlen((string)$d['tok']) >= 10;
  /* a logged-in account that the server can't recognise yet → say exactly why */
  if ($sentTok && !lb_saas()) fail('SETUP: Accounts are not switched on on this server yet. Admin: on the VPS run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  then reload.');
  if ($sentTok && !empty($GLOBALS['LB_SB_DOWN'])) fail('The server could not reach Supabase to check your login. Try again in a minute (admin: check the VPS internet / supabase_url in /etc/launchbuilder/saas.json).');
  if (empty($cfg['key'])) fail('Server not set up yet — click Connect in Integrations.');
  fail('Wrong key for this server.');
}
if ($ME['disabled']) fail('ACCOUNT_PAUSED: Your account is paused. Please contact support.');
if ($ME['tenant'] !== '' && $ME['role'] !== 'admin') { $t0 = lb_tenants($DATA); if (isset($t0[$ME['tenant']]) && isset($t0[$ME['tenant']]['active']) && !$t0[$ME['tenant']]['active']) fail('ACCOUNT_PAUSED: This workspace is paused. Please contact support.'); }
/* private files (AI key, voice notes) per account; the owner keeps the files made with the old key */
$KID = $LEGACY ? substr(hash('sha256', $key), 0, 16) : substr(hash('sha256', 'uid:' . $ME['uid']), 0, 16);
$IS_ADMIN = $ME['role'] === 'admin';
/* v150: feature access — an account limited by its admin can't do what it wasn't given */
function lb_access_keys() { return array('projects', 'templates', 'leads', 'finder', 'followups', 'forms', 'calendar', 'lms', 'domains', 'integrations', 'analytics', 'pixels', 'settings', 'publish', 'customdomain'); }
if (isset($ME['access']) && is_array($ME['access'])) {
  $NEED = array('publish' => 'publish', 'subclaim' => 'publish', 'deploy' => 'publish', 'lf_search' => 'finder', 'lf_setup' => 'finder');
  if (isset($NEED[$act]) && !in_array($NEED[$act], $ME['access'], true)) fail('NO_ACCESS: Your account can\'t do this — ask your admin to give you access.');
  if ($act === 'domain' && empty($d['remove']) && !in_array('customdomain', $ME['access'], true)) fail('NO_ACCESS: Connecting your own domain isn\'t switched on for your account — ask your admin.');
}

/* v114: WhatsApp key — only for a logged-in account (these ran before the login check, so the key was saved under no account) */
if ($IS_ADMIN && !file_exists(wa_file($DATA, $ME['uid'])) && file_exists(wa_file($DATA, ''))) { $w0 = jread(wa_file($DATA, ''), array()); if (!empty($w0['enc'])) { jwrite(wa_file($DATA, $ME['uid']), $w0); jwrite(wa_file($DATA, 'admin'), $w0); @chmod(wa_file($DATA, $ME['uid']), 0600); } @unlink(wa_file($DATA, '')); }
if ($act === 'wa_get') { $w = jread(wa_file($DATA, $ME['uid']), array()); out(array('ok' => true, 'wa' => $w ? array('url' => $w['url'], 'hdr' => $w['hdr'], 'tail' => $w['tail']) : null)); }
if ($act === 'wa_save') {
  $f = wa_file($DATA, $ME['uid']); $old = jread($f, array());
  if (!empty($d['remove'])) { @unlink($f); out(array('ok' => true, 'wa' => null)); }
  $url = trim((string)(isset($d['url']) ? $d['url'] : '')); if (!preg_match(getenv('LB_WA_HTTP') ? '#^https?://\S{8,500}$#' : '#^https://\S{8,500}$#', $url)) fail('Paste the webhook URL (it starts with https://).');
  $hdr = isset($d['hdr']) ? (string)$d['hdr'] : 'bearer'; if ($hdr !== 'bearer' && !preg_match('/^[A-Za-z0-9-]{2,40}$/', $hdr)) fail('Header name can only use letters, numbers and -');
  $key = trim((string)(isset($d['wkey']) ? $d['wkey'] : '')); if ($key === '' && !empty($old['enc']) && $old['url'] === $url) $key = ai_dec($old['enc'], $DATA);
  if ($key === '') fail('Paste the secret key / API key of the webhook.');
  $w = array('url' => $url, 'hdr' => $hdr, 'enc' => ai_enc($key, $DATA), 'tail' => substr($key, -4), 'saved' => time());
  jwrite($f, $w); @chmod($f, 0600); if ($IS_ADMIN) { jwrite(wa_file($DATA, 'admin'), $w); @chmod(wa_file($DATA, 'admin'), 0600); }
  out(array('ok' => true, 'wa' => array('url' => $url, 'hdr' => $hdr, 'tail' => $w['tail'])));
}
if ($act === 'wa_test') {
  $w = jread(wa_file($DATA, $ME['uid']), array()); if (empty($w['url'])) fail('Save the webhook URL and secret first.');
  $p = isset($d['payload']) && is_array($d['payload']) ? $d['payload'] : array(); $p['test'] = true;
  list($code, $b, $err) = wa_post($w['url'], $w['hdr'], ai_dec($w['enc'], $DATA), $p);
  if ($code >= 200 && $code < 300) out(array('ok' => true, 'code' => $code)); fail(wa_why($code, $b, $err));
}
/* Lead API keys (Integrations → Lead API). Only a hash is stored; the key is shown once. */
if ($act === 'apikeys') {
  $kf = $DATA . '/api-keys.json'; $keys = jread($kf, array());
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);   /* so leads of these forms belong to this account */
  if (!empty($d['create'])) {
    $mineN = 0; foreach ($keys as $k) if ($k['uid'] === $ME['uid']) $mineN++; if ($mineN >= 10) fail('You can have up to 10 keys — delete one first.');
    $tok = 'lbk_' . bin2hex(random_bytes(20)); $kh = hash('sha256', $tok);
    $keys[$kh] = array('uid' => $ME['uid'], 'email' => $ME['email'], 'admin' => $IS_ADMIN, 'name' => clean_str(isset($d['name']) && trim($d['name']) !== '' ? $d['name'] : 'CRM', 60), 'tail' => substr($tok, -4), 'created' => time(), 'last' => 0,
      'cc' => isset($d['cc']) && preg_match('/^\d{1,4}$/', (string)$d['cc']) ? (string)$d['cc'] : '91');
    jwrite($kf, $keys); @chmod($kf, 0600); $GLOBALS['LB_NEWKEY'] = $tok;
  }
  if (!empty($d['del'])) { $id = (string)$d['del']; foreach ($keys as $kh => $k) if (substr($kh, 0, 12) === $id && $k['uid'] === $ME['uid']) unset($keys[$kh]); jwrite($kf, $keys); }
  $list = array(); foreach ($keys as $kh => $k) if ($k['uid'] === $ME['uid']) $list[] = array('id' => substr($kh, 0, 12), 'name' => $k['name'], 'tail' => $k['tail'], 'created' => $k['created'], 'last' => $k['last'], 'cc' => isset($k['cc']) ? $k['cc'] : '91');
  out(array('ok' => true, 'keys' => $list, 'endpoint' => $BASE . '/lb-server.php', 'new' => isset($GLOBALS['LB_NEWKEY']) ? $GLOBALS['LB_NEWKEY'] : null));
}

if ($act === 'ping') out(array('ok' => true, 'base' => $BASE, 'php' => PHP_VERSION, 'uid' => $ME['uid']) + server_ips());

$ALLOWED = array('html', 'htm', 'xml', 'txt', 'css', 'js', 'json', 'mp4', 'webm', 'mov', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'ico', 'woff', 'woff2', 'pdf');
function valid_slug($s) { return is_string($s) && preg_match('/^[a-z0-9][a-z0-9-]{1,60}$/', $s); }

if ($act === 'publish') {
  $slug = isset($d['slug']) ? $d['slug'] : '';
  if (!valid_slug($slug)) fail('Use only lowercase letters, numbers and dashes for the link name.');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('TAKEN: The link name "' . $slug . '" is already used by another account. Change the link name and publish again.');
  $own0 = lb_owners($DATA); $lim = lb_limit($ME, $DATA, 'site_limit');
  if ($lim > 0 && !isset($own0[$slug]) && lb_count_owned($ME, $DATA, 'site') >= $lim) fail('LIMIT: Your plan allows ' . $lim . ' live website' . ($lim > 1 ? 's' : '') . '. Unpublish one or ask for a bigger plan.');
  $files = isset($d['files']) && is_array($d['files']) ? $d['files'] : array();
  if (!$files) fail('No files');
  $tmp = $SITES . '/.tmp-' . $slug . '-' . uniqid();
  @mkdir($tmp, 0755, true);
  foreach ($files as $f) {
    $name = isset($f['name']) ? (string)$f['name'] : '';
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!preg_match('#^[A-Za-z0-9][A-Za-z0-9._/-]*$#', $name) || strpos($name, '..') !== false || !in_array($ext, $ALLOWED, true)) { rrmdir($tmp); fail('Blocked file name: ' . $name); }
    $bin = base64_decode(isset($f['b64']) ? $f['b64'] : '', true);
    if ($bin === false) { rrmdir($tmp); fail('Bad file data: ' . $name); }
    $dest = $tmp . '/' . $name;
    if (!is_dir(dirname($dest))) @mkdir(dirname($dest), 0755, true);
    if (@file_put_contents($dest, $bin) === false) { rrmdir($tmp); fail('Could not write ' . $name . ' — check folder permissions.'); }
  }
  /* every extra page also gets its own folder (p/<page>/) so a subdomain can point at one page */
  foreach (glob($tmp . '/*.html') as $hf) {
    $bn = basename($hf, '.html');
    if ($bn === 'index' || $bn === '404') continue;
    $html = (string)file_get_contents($hf);
    $html = preg_replace('/<head([^>]*)>/i', '<head$1><base href="../../">', $html, 1);
    @mkdir($tmp . '/p/' . $bn, 0755, true);
    @file_put_contents($tmp . '/p/' . $bn . '/index.html', $html);
  }
  @file_put_contents($tmp . '/lb-site.txt', $slug);
  $target = $SITES . '/' . $slug;
  rrmdir($target);
  if (!@rename($tmp, $target)) { rrmdir($tmp); fail('Could not save the site folder.'); }
  lb_claim_site($slug, $ME, $DATA);
  $deploys = jread($DATA . '/deploys.json', array()); $updated = array();
  foreach ($deploys as $dm => $tg) { $p0 = explode('/', $tg, 2); if ($p0[0] === $slug && deploy_to($dm, $tg, $SITES) === '') $updated[] = $dm; }
  out(array('ok' => true, 'slug' => $slug, 'url' => $BASE . '/sites/' . $slug . '/', 'folder' => 'public_html' . $prefix . '/sites/' . $slug, 'domains' => $updated));
}

if ($act === 'unpublish') {
  $slug = isset($d['slug']) ? $d['slug'] : '';
  if (!valid_slug($slug)) fail('Bad name');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  rrmdir($SITES . '/' . $slug);   /* the name stays reserved for this account, so nobody else can take its domains */
  out(array('ok' => true));
}

if ($act === 'sites') {
  $list = array();
  $mine = lb_my_slugs($ME, $DATA, $SITES);
  foreach (scandir($SITES) as $x) if ($x[0] !== '.' && is_dir($SITES . '/' . $x) && isset($mine[$x])) $list[] = array('slug' => $x, 'url' => $BASE . '/sites/' . $x . '/', 'updated' => filemtime($SITES . '/' . $x) * 1000);
  out(array('ok' => true, 'sites' => $list));
}

if ($act === 'leads') {
  $since = isset($d['since']) ? (float)$d['since'] : 0;
  $all = jread($DATA . '/leads.json', array());
  $mine = lb_my_slugs($ME, $DATA, $SITES); $fids = array();
  if (isset($d['forms']) && is_array($d['forms'])) foreach (array_slice($d['forms'], 0, 2000) as $fi) if (is_string($fi) && $fi !== '') $fids[$fi] = 1;
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
  $all = array_filter($all, function ($l) use ($mine, $fids, $IS_ADMIN) { $s = isset($l['site']) ? $l['site'] : ''; return ($s !== '' && isset($mine[$s])) || (isset($l['formId']) && isset($fids[$l['formId']])) || ($s === '' && $IS_ADMIN && !$fids); });
  $res = array(); foreach ($all as $l) if ($l['ts'] > $since || (isset($l['payment']['ts']) && $l['payment']['ts'] > $since)) $res[] = $l;
  out(array('ok' => true, 'leads' => $res, 'now' => round(microtime(true) * 1000)));
}

if ($act === 'deletelead') {
  $lids = isset($d['lids']) && is_array($d['lids']) ? $d['lids'] : array();
  $all = jread($DATA . '/leads.json', array());
  $mine = lb_my_slugs($ME, $DATA, $SITES);
  $all = array_values(array_filter($all, function ($l) use ($lids, $mine, $IS_ADMIN) { $s = isset($l['site']) ? $l['site'] : ''; $ok = isset($mine[$s]) || ($s === '' && $IS_ADMIN) || $s === ''; return !($ok && in_array($l['lid'], $lids, true)); }));
  jwrite($DATA . '/leads.json', $all);
  out(array('ok' => true));
}

/* Smart Insights — events since a time (the builder merges them into Analytics) */
if ($act === 'events') {
  $since = isset($d['since']) ? (float)$d['since'] : 0; $res = array(); $mine = lb_my_slugs($ME, $DATA, $SITES);
  $from = max($since / 1000, time() - 90 * 86400);
  for ($day = strtotime(gmdate('Y-m-d', (int)$from)); $day <= time() && count($res) < 30000; $day += 86400) {
    $f = $DATA . '/ev/' . gmdate('Y-m-d', $day) . '.ndjson'; if (!file_exists($f)) continue;
    $fh = @fopen($f, 'r'); if (!$fh) continue;
    while (($line = fgets($fh)) !== false && count($res) < 30000) { $e = json_decode($line, true); if (is_array($e) && $e['ts'] > $since && (isset($mine[isset($e['site']) ? $e['site'] : '']) || ($IS_ADMIN && empty($e['site'])))) $res[] = $e; }
    fclose($fh);
  }
  out(array('ok' => true, 'events' => $res, 'now' => round(microtime(true) * 1000)));
}

/* ---------------- AI Consultant ----------------
   Your own API key (BYOK) is saved here ENCRYPTED and never sent back to the browser.
   Without your own key, the platform key in /etc/launchbuilder/ai.json is used (with a daily limit). */
function ai_secret($DATA) {
  $f = $DATA . '/secret.key';
  if (!file_exists($f)) { @file_put_contents($f, base64_encode(random_bytes(32))); @chmod($f, 0600); }
  return base64_decode((string)@file_get_contents($f));
}
function ai_enc($plain, $DATA) { $iv = random_bytes(12); $tag = ''; $c = openssl_encrypt($plain, 'aes-256-gcm', ai_secret($DATA), OPENSSL_RAW_DATA, $iv, $tag); return base64_encode($iv . $tag . $c); }
function ai_dec($blob, $DATA) { $b = base64_decode((string)$blob); if (strlen($b) < 29) return ''; $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', ai_secret($DATA), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16)); return $p === false ? '' : $p; }
function ai_models() { return array('claude' => 'claude-sonnet-5-5', 'openai' => 'gpt-4o', 'gemini' => 'gemini-flash-latest', 'deepseek' => 'deepseek-chat'); }
function ai_post_raw($url, $headers, $body) {
  $ch = curl_init($url);
  curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 170, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_HTTPHEADER => array_merge(array('Content-Type: application/json'), $headers), CURLOPT_POSTFIELDS => json_encode($body)));
  $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
  if ($r === false) return array(0, array(), 'Could not reach the AI service: ' . $err);
  $j = json_decode($r, true); if (!is_array($j)) $j = array();
  return array($code, $j, $code >= 400 ? (isset($j['error']['message']) ? $j['error']['message'] : ('HTTP ' . $code)) : '');
}
/* "busy" answers (high demand, rate limit, overloaded) → wait a moment and retry, then try the next model in the list */
function ai_busy($code, $msg) { return in_array($code, array(0, 429, 500, 502, 503, 504, 529), true) || preg_match('/high demand|overloaded|unavailable|try again later|resource.?exhausted|rate.?limit/i', $msg); }
/* the model was switched off by the AI company ("no longer available to new users", "not found", "deprecated") */
function ai_retired($code, $msg) { return preg_match('/no longer available|deprecated|not found|does not exist|not supported|unknown model|invalid model|no such model|update your code/i', $msg) || $code === 404; }
/* Gemini: the newest "flash" models this key can use (asked from Google, remembered for a day) */
function ai_gemini_models($key) {
  global $DATA; $cf = $DATA . '/ai-gemini-models.json'; $c = jread($cf, array());
  if (!empty($c['t']) && $c['t'] > time() - 86400 && !empty($c['m'])) return $c['m'];
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => array('x-goog-api-key: ' . $key)));
  $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
  $ids = array(); if (isset($j['models'])) foreach ($j['models'] as $m) if (in_array('generateContent', isset($m['supportedGenerationMethods']) ? $m['supportedGenerationMethods'] : array(), true)) $ids[] = preg_replace('#^models/#', '', $m['name']);
  $ver = function ($x) { return preg_match('/gemini-(\d+(?:\.\d+)?)/', $x, $mm) ? (float)$mm[1] : 0; };
  $fl = array_values(array_filter($ids, function ($x) { return preg_match('/^gemini-\d+(\.\d+)?-flash$/', $x); })); usort($fl, function ($a, $b) use ($ver) { return $ver($b) < $ver($a) ? -1 : 1; });
  $lt = array_values(array_filter($ids, function ($x) { return preg_match('/^gemini-(flash|flash-lite)-latest$/', $x); }));
  $out = array_merge($fl, $lt); if ($out) jwrite($cf, array('t' => time(), 'm' => $out));
  return $out ? $out : array('gemini-flash-latest', 'gemini-flash-lite-latest');
}
function ai_post_models($models, $build, $more = null) {
  $last = ''; $queue = array_values(array_unique(array_filter($models))); $tried = array(); $moreUsed = false;
  while ($queue) {
    $m = array_shift($queue); if (isset($tried[$m])) continue; $tried[$m] = 1;
    for ($try = 0; $try < 2; $try++) {
      list($url, $headers, $body) = $build($m);
      list($code, $j, $err) = ai_post_raw($url, $headers, $body);
      if ($err === '') return $j;
      $last = $err;
      if (ai_retired($code, $err)) {   /* switched off → the model they suggest, then the newest ones */
        if (preg_match_all('#models/([a-z0-9][\w.-]*[a-z0-9])#i', $err, $mm)) { $s = end($mm[1]); if ($s && $s !== $m) array_unshift($queue, $s); }
        if ($more && !$moreUsed) { $moreUsed = true; $queue = array_merge($queue, $more()); }
        break;
      }
      if (!ai_busy($code, $err)) fail('AI service error: ' . $err);
      if ($try === 0) { usleep(1500000); continue; }
      if ($more && !$moreUsed) { $moreUsed = true; $queue = array_merge($queue, $more()); }
    }
  }
  if (ai_busy(0, $last)) fail('The AI is very busy right now. Please try again in a minute.');
  fail('AI service error: ' . $last);
}
function ai_post($url, $headers, $body) { list($code, $j, $err) = ai_post_raw($url, $headers, $body); if ($err !== '') fail('AI service error: ' . $err); return $j; }
function ai_run($prov, $key, $model, $system, $msgs, $max, $files = array()) {
  if ($prov === 'claude') {
    if ($files && $msgs) { $li = count($msgs) - 1; $c = array(); foreach ($files as $f) $c[] = $f['kind'] === 'pdf' ? array('type' => 'document', 'source' => array('type' => 'base64', 'media_type' => 'application/pdf', 'data' => $f['b64'])) : array('type' => 'image', 'source' => array('type' => 'base64', 'media_type' => $f['mime'], 'data' => $f['b64'])); $c[] = array('type' => 'text', 'text' => $msgs[$li]['content']); $msgs[$li]['content'] = $c; }
    $j = ai_post_models(array($model), function ($m) use ($key, $max, $system, $msgs) { return array('https://api.anthropic.com/v1/messages', array('x-api-key: ' . $key, 'anthropic-version: 2023-06-01'), array('model' => $m, 'max_tokens' => min($max, 12000), 'system' => $system, 'messages' => $msgs)); });
    $t = ''; if (isset($j['content'])) foreach ($j['content'] as $c) if (isset($c['type']) && $c['type'] === 'text') $t .= $c['text']; return $t;
  }
  if ($prov === 'gemini') {
    $cs = array(); foreach ($msgs as $m) $cs[] = array('role' => $m['role'] === 'assistant' ? 'model' : 'user', 'parts' => array(array('text' => $m['content'])));
    if ($files && $cs) { $li = count($cs) - 1; foreach ($files as $f) array_unshift($cs[$li]['parts'], array('inline_data' => array('mime_type' => $f['mime'], 'data' => $f['b64']))); }
    $j = ai_post_models(array($model), function ($m) use ($key, $max, $system, $cs) { return array('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($m) . ':generateContent', array('x-goog-api-key: ' . $key), array('systemInstruction' => array('parts' => array(array('text' => $system))), 'contents' => $cs, 'generationConfig' => array('maxOutputTokens' => $max))); }, function () use ($key) { return ai_gemini_models($key); });
    $t = ''; if (isset($j['candidates'][0]['content']['parts'])) foreach ($j['candidates'][0]['content']['parts'] as $p) $t .= isset($p['text']) ? $p['text'] : ''; return $t;
  }
  $url = $prov === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
  if ($files && $msgs && $prov === 'openai') { $li = count($msgs) - 1; $c = array(array('type' => 'text', 'text' => $msgs[$li]['content'])); foreach ($files as $f) $c[] = $f['kind'] === 'pdf' ? array('type' => 'file', 'file' => array('filename' => 'document.pdf', 'file_data' => 'data:application/pdf;base64,' . $f['b64'])) : array('type' => 'image_url', 'image_url' => array('url' => 'data:' . $f['mime'] . ';base64,' . $f['b64'])); $msgs[$li]['content'] = $c; }
  if ($files && $prov === 'deepseek') fail('DeepSeek can\'t read pictures or PDFs — use Gemini, ChatGPT or Claude for this.');
  $j = ai_post_models($prov === 'openai' ? array($model, 'gpt-4o-mini') : array($model), function ($m) use ($url, $key, $max, $system, $msgs) { return array($url, array('Authorization: Bearer ' . $key), array('model' => $m, 'max_tokens' => min($max, 8000), 'messages' => array_merge(array(array('role' => 'system', 'content' => $system)), $msgs))); });
  return isset($j['choices'][0]['message']['content']) ? $j['choices'][0]['message']['content'] : '';
}
$AIF = $DATA . '/ai-' . $KID . '.json';
function ai_platform() { $p = @json_decode((string)@file_get_contents('/etc/launchbuilder/ai.json'), true); return is_array($p) && !empty($p['key']) && !empty($p['provider']) ? $p : null; }

if ($act === 'aistatus') {
  $mine = jread($AIF, array()); $pl = ai_platform();
  out(array('ok' => true, 'own' => !empty($mine['enc']) ? array('provider' => $mine['provider'], 'model' => $mine['model'], 'last4' => $mine['last4']) : null, 'platform' => $pl ? array('provider' => $pl['provider'], 'limit' => isset($pl['daily_limit']) ? (int)$pl['daily_limit'] : 40) : null));
}
if ($act === 'aikey') {
  if (!empty($d['remove'])) { @unlink($AIF); out(array('ok' => true, 'own' => null)); }
  $prov = isset($d['provider']) ? (string)$d['provider'] : ''; $mods = ai_models();
  if (!isset($mods[$prov])) fail('Choose an AI provider.');
  $k = trim(isset($d['apikey']) ? (string)$d['apikey'] : ''); if (strlen($k) < 20 || strlen($k) > 300) fail('That API key looks wrong — paste the full key.');
  $model = preg_replace('/[^A-Za-z0-9._:-]/', '', clean_str(isset($d['model']) ? $d['model'] : '', 80)); if ($model === '') $model = $mods[$prov];
  if (!empty($d['test'])) { $txt = ai_run($prov, $k, $model, 'Reply with the single word OK.', array(array('role' => 'user', 'content' => 'Test')), 20); if (trim($txt) === '') fail('The key was accepted but the AI returned nothing. Check the model name.'); }
  jwrite($AIF, array('provider' => $prov, 'model' => $model, 'enc' => ai_enc($k, $DATA), 'last4' => substr($k, -4), 'saved' => time()));
  @chmod($AIF, 0600);
  out(array('ok' => true, 'own' => array('provider' => $prov, 'model' => $model, 'last4' => substr($k, -4))));
}
if ($act === 'ai') {
  @set_time_limit(180);
  $system = clean_str(isset($d['system']) ? $d['system'] : '', 20000);
  $max = max(200, min(24000, (int)(isset($d['max']) ? $d['max'] : 1500)));   /* v154: up to 24k for long copies (Gemini); others keep their own limit below */
  $msgs = array(); if (isset($d['messages']) && is_array($d['messages'])) foreach (array_slice($d['messages'], -16) as $m) {
    if (!is_array($m) || !isset($m['content'])) continue;
    $msgs[] = array('role' => (isset($m['role']) && $m['role'] === 'assistant') ? 'assistant' : 'user', 'content' => clean_str($m['content'], 60000));
  }
  if (!$msgs) fail('Ask a question first.');
  /* pictures / PDFs the user attached in AI Studio (max 6 files, 15 MB in total) */
  $files = array(); $tot = 0;
  if (isset($d['files']) && is_array($d['files'])) foreach (array_slice($d['files'], 0, 6) as $f) {
    if (!is_array($f) || empty($f['b64']) || !preg_match('#^(image/(png|jpeg|webp|gif)|application/pdf)$#', isset($f['mime']) ? $f['mime'] : '')) continue;
    $b = preg_replace('/[^A-Za-z0-9+\/=]/', '', (string)$f['b64']); $tot += strlen($b); if ($tot > 20000000) fail('The attached files are too big together — keep them under 15 MB.');
    $files[] = array('kind' => $f['mime'] === 'application/pdf' ? 'pdf' : 'image', 'mime' => $f['mime'], 'b64' => $b);
  }
  $mine = jread($AIF, array());
  if (!empty($mine['enc'])) { $k = ai_dec($mine['enc'], $DATA); if ($k === '') fail('Your saved AI key could not be read — save it again.'); $txt = ai_run($mine['provider'], $k, $mine['model'], $system, $msgs, $max, $files); $src = 'own'; }
  else {
    $pl = ai_platform(); if (!$pl) fail('NO_AI_KEY');
    $lim = isset($pl['daily_limit']) ? (int)$pl['daily_limit'] : 40; $uf = $DATA . '/ai-usage.json'; $use = jread($uf, array()); $uk = $KID . '-' . gmdate('Y-m-d');
    foreach ($use as $uk2 => $n) if (substr($uk2, -10) !== gmdate('Y-m-d')) unset($use[$uk2]);
    if ((isset($use[$uk]) ? $use[$uk] : 0) >= $lim) fail('Daily AI limit reached (' . $lim . ' questions). Add your own API key in AI Consultant → Settings to keep going.');
    $use[$uk] = (isset($use[$uk]) ? $use[$uk] : 0) + 1; jwrite($uf, $use);
    $mods = ai_models(); $txt = ai_run($pl['provider'], $pl['key'], !empty($pl['model']) ? $pl['model'] : $mods[$pl['provider']], $system, $msgs, $max, $files); $src = 'platform';
  }
  if (trim($txt) === '') fail('The AI returned an empty answer. Try again.');
  out(array('ok' => true, 'text' => $txt, 'source' => $src));
}

/* ---------------- Lead Finder: find local businesses on Google (Places API) ----------------
   The Google key is saved on this server only (encrypted). Every account gets a monthly number of searches. */
function lf_url() { return getenv('LB_PLACES_URL') ?: 'https://places.googleapis.com/v1/places:searchText'; }   /* the env var is only for testing */
function lf_cfg() { global $DATA; return jread($DATA . '/places.json', array()); }
function lf_month() { return gmdate('Y-m'); }
function lf_used($kid) { global $DATA; $u = jread($DATA . '/places-usage.json', array()); return (isset($u[$kid]) && $u[$kid]['m'] === lf_month()) ? (int)$u[$kid]['n'] : 0; }
function lf_limit() { global $IS_ADMIN; $c = lf_cfg(); if ($IS_ADMIN) return 0; return isset($c['limit']) ? (int)$c['limit'] : 100; }
/* v103 — every account connects its OWN Google key (saved encrypted, per account).
   The admin's server key is only used by the admin — and by everyone else only if the admin switches on "share". */
function lf_kfile() { global $DATA, $KID; $d = $DATA . '/places-keys'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . $KID . '.json'; }
function lf_mine() { return jread(lf_kfile(), array()); }
function lf_shared() { $c = lf_cfg(); return !empty($c['enc']) && !empty($c['share']); }   /* v104: the server key is used only when the admin shares it — otherwise everyone (admin too) connects a key first */
function lf_test_key($k) {
  if (!preg_match('/^[A-Za-z0-9_\-]{20,80}$/', $k)) fail('That does not look like a Google API key (it starts with AIza…).');
  list($code, $j, $err) = ai_post_raw(lf_url(), array('X-Goog-Api-Key: ' . $k, 'X-Goog-FieldMask: places.id'), array('textQuery' => 'cafe in Delhi', 'pageSize' => 1));
  if ($code !== 200) fail('Google did not accept the key: ' . ($err ?: (isset($j['error']['message']) ? $j['error']['message'] : 'HTTP ' . $code)) . ' — make sure "Places API (New)" is enabled for this key and billing is on.');
}
if ($act === 'lf_status') {
  $c = lf_cfg(); $m = lf_mine(); $own = !empty($m['enc']); $sh = lf_shared();
  $lim = $own || $IS_ADMIN ? 0 : lf_limit(); $used = lf_used($KID);
  out(array('ok' => true, 'ready' => $own || $sh, 'own' => $own ? array('tail' => $m['tail'], 'saved' => $m['saved']) : null, 'using' => $own ? 'own' : ($sh ? 'shared' : ''),
    'limit' => $lim, 'used' => $used, 'left' => $lim ? max(0, $lim - $used) : -1, 'admin' => $IS_ADMIN, 'perUser' => isset($c['limit']) ? (int)$c['limit'] : 100,
    'server' => $IS_ADMIN ? array('on' => !empty($c['enc']), 'tail' => isset($c['tail']) ? $c['tail'] : '', 'share' => !empty($c['share'])) : null));
}
if ($act === 'lf_key') {   /* any account: connect / remove its own key */
  if (!empty($d['remove'])) { @unlink(lf_kfile()); out(array('ok' => true)); }
  $k = trim(isset($d['gkey']) ? (string)$d['gkey'] : ''); lf_test_key($k);
  jwrite(lf_kfile(), array('enc' => ai_enc($k, $DATA), 'tail' => substr($k, -4), 'saved' => time())); @chmod(lf_kfile(), 0600);
  out(array('ok' => true, 'tail' => substr($k, -4)));
}
if ($act === 'lf_setup') {
  if (!$IS_ADMIN) fail('Only the admin can set the Google key.');
  $c = lf_cfg(); $k = trim(isset($d['gkey']) ? (string)$d['gkey'] : '');
  if ($k !== '') { lf_test_key($k); $c['enc'] = ai_enc($k, $DATA); $c['tail'] = substr($k, -4); }
  if (isset($d['limit'])) $c['limit'] = max(0, (int)$d['limit']);
  if (isset($d['share'])) $c['share'] = !empty($d['share']);
  if (!empty($d['remove'])) unset($c['enc'], $c['tail']);
  jwrite($DATA . '/places.json', $c); out(array('ok' => true, 'ready' => !empty($c['enc']), 'tail' => isset($c['tail']) ? $c['tail'] : ''));
}
if ($act === 'lf_search') {
  @set_time_limit(90);
  $c = lf_cfg(); $m = lf_mine(); $own = !empty($m['enc']);
  if (!$own && !lf_shared()) fail('NO_PLACES_KEY');
  $city = clean_str(trim(isset($d['city']) ? $d['city'] : ''), 80); $q = clean_str(trim(isset($d['q']) ? $d['q'] : ''), 120);
  if ($city === '' || $q === '') fail('Type a city and a business type.');
  $n = max(20, min(60, (int)(isset($d['n']) ? $d['n'] : 20)));
  $lim = $own ? 0 : lf_limit(); $used = lf_used($KID); if ($lim && $used >= $lim) fail('You have used all ' . $lim . ' free searches for this month — connect your own Google key for unlimited searches.');
  $key = ai_dec($own ? $m['enc'] : $c['enc'], $DATA);
  $mask = 'places.id,places.displayName,places.formattedAddress,places.addressComponents,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.primaryTypeDisplayName,places.googleMapsUri,places.businessStatus,nextPageToken';
  $out = array(); $tok = '';
  for ($page = 0; $page < $n / 20; $page++) {
    $body = array('textQuery' => $q . ' in ' . $city, 'pageSize' => 20, 'languageCode' => 'en', 'regionCode' => 'IN');
    if ($tok !== '') $body['pageToken'] = $tok;
    list($code, $j, $err) = ai_post_raw(lf_url(), array('X-Goog-Api-Key: ' . $key, 'X-Goog-FieldMask: ' . $mask), $body);
    if ($code !== 200) { if ($out) break; fail('Google search failed: ' . ($err ?: 'HTTP ' . $code)); }
    foreach ((isset($j['places']) ? $j['places'] : array()) as $p) {
      $loc = ''; foreach ((isset($p['addressComponents']) ? $p['addressComponents'] : array()) as $ac) if (in_array('locality', isset($ac['types']) ? $ac['types'] : array(), true)) { $loc = isset($ac['longText']) ? $ac['longText'] : ''; break; }
      $out[] = array('id' => $p['id'], 'name' => isset($p['displayName']['text']) ? $p['displayName']['text'] : '', 'address' => isset($p['formattedAddress']) ? $p['formattedAddress'] : '',
        'city' => $loc, 'phone' => isset($p['nationalPhoneNumber']) ? $p['nationalPhoneNumber'] : '', 'intl' => isset($p['internationalPhoneNumber']) ? $p['internationalPhoneNumber'] : '',
        'website' => isset($p['websiteUri']) ? $p['websiteUri'] : '', 'rating' => isset($p['rating']) ? $p['rating'] : 0, 'reviews' => isset($p['userRatingCount']) ? (int)$p['userRatingCount'] : 0,
        'category' => isset($p['primaryTypeDisplayName']['text']) ? $p['primaryTypeDisplayName']['text'] : '', 'maps' => isset($p['googleMapsUri']) ? $p['googleMapsUri'] : '',
        'open' => !isset($p['businessStatus']) || $p['businessStatus'] === 'OPERATIONAL');
    }
    $tok = isset($j['nextPageToken']) ? $j['nextPageToken'] : ''; if ($tok === '') break;
    usleep(400000);
  }
  $u = jread($DATA . '/places-usage.json', array()); $u[$KID] = array('m' => lf_month(), 'n' => $used + 1); jwrite($DATA . '/places-usage.json', $u);
  out(array('ok' => true, 'results' => $out, 'left' => $lim ? max(0, $lim - $used - 1) : -1, 'limit' => $lim));
}

/* ---------------- natural (human-sounding) AI voice for voice chat — Gemini speech ---------------- */
function ai_tts_models($key) {
  global $DATA; $cf = $DATA . '/ai-tts-models.json'; $c = jread($cf, array());
  if (!empty($c['ids']) && isset($c['ts']) && $c['ts'] > time() - 86400) return $c['ids'];
  $ids = array();
  list($code, $b) = array(0, '');
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => array('x-goog-api-key: ' . $key)));
  $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
  if (isset($j['models'])) foreach ($j['models'] as $m) { $id = preg_replace('#^models/#', '', isset($m['name']) ? $m['name'] : ''); if (strpos($id, 'tts') !== false) $ids[] = $id; }
  usort($ids, function ($a, $b) { $fa = strpos($a, 'flash') !== false ? 0 : 1; $fb = strpos($b, 'flash') !== false ? 0 : 1; return $fa !== $fb ? $fa - $fb : strcmp($b, $a); });
  if (!$ids) $ids = array('gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts');
  jwrite($cf, array('ids' => $ids, 'ts' => time())); return $ids;
}
if ($act === 'tts') {
  @set_time_limit(60);
  $text = clean_str(isset($d['text']) ? $d['text'] : '', 1800); if (trim($text) === '') fail('Nothing to say.');
  $voice = preg_replace('/[^A-Za-z]/', '', isset($d['voice']) ? (string)$d['voice'] : 'Kore') ?: 'Kore';
  $style = clean_str(isset($d['style']) ? $d['style'] : '', 200);
  $mine = jread($AIF, array()); $key = '';
  if (!empty($mine['enc']) && $mine['provider'] === 'gemini') $key = ai_dec($mine['enc'], $DATA);
  if ($key === '') { $pl = ai_platform(); if ($pl && $pl['provider'] === 'gemini') $key = $pl['key']; }
  if ($key === '') fail('NO_TTS');
  $body = array('contents' => array(array('parts' => array(array('text' => ($style !== '' ? $style . ': ' : '') . $text)))),
    'generationConfig' => array('responseModalities' => array('AUDIO'), 'speechConfig' => array('voiceConfig' => array('prebuiltVoiceConfig' => array('voiceName' => $voice)))));
  $last = '';
  foreach (array_slice(ai_tts_models($key), 0, 3) as $m) {
    list($code, $j, $err) = ai_post_raw('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($m) . ':generateContent', array('x-goog-api-key: ' . $key), $body);
    if (isset($j['candidates'][0]['content']['parts'])) foreach ($j['candidates'][0]['content']['parts'] as $pt) if (isset($pt['inlineData']['data'])) {
      $mt = isset($pt['inlineData']['mimeType']) ? $pt['inlineData']['mimeType'] : 'audio/L16;rate=24000';
      out(array('ok' => true, 'b64' => $pt['inlineData']['data'], 'mime' => $mt, 'model' => $m));
    }
    $last = $err !== '' ? $err : (isset($j['error']['message']) ? $j['error']['message'] : 'no audio');
    if ($code === 429) break;
  }
  fail('Voice: ' . $last);
}

/* ---------------- voice notes on leads (recorded in the pipeline) ---------------- */
$VDIR = $DATA . '/voice/' . $KID;
if ($act === 'voice') {
  $b = base64_decode(isset($d['data']) ? (string)$d['data'] : '', true);
  if ($b === false || strlen($b) < 200) fail('Empty recording.');
  if (strlen($b) > 8 * 1024 * 1024) fail('Recording is too long (max about 5 minutes).');
  if (!is_dir($VDIR)) @mkdir($VDIR, 0755, true);
  $id = 'v' . bin2hex(random_bytes(8));
  $type = preg_match('#^audio/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;.*)?$#', isset($d['type']) ? (string)$d['type'] : '') ? preg_replace('/;.*/', '', $d['type']) : 'audio/webm';
  if (!@file_put_contents($VDIR . '/' . $id . '.bin', $b)) fail('Could not save the recording — check folder permissions of lb-data.');
  @file_put_contents($VDIR . '/' . $id . '.type', $type);
  out(array('ok' => true, 'id' => $id));
}
if ($act === 'voiceget' || $act === 'voicedel') {
  $id = preg_replace('/[^a-z0-9]/', '', isset($d['id']) ? (string)$d['id'] : '');
  $f = $VDIR . '/' . $id . '.bin';
  if ($id === '' || !file_exists($f)) fail('Recording not found.');
  if ($act === 'voicedel') { @unlink($f); @unlink($VDIR . '/' . $id . '.type'); out(array('ok' => true)); }
  out(array('ok' => true, 'type' => (string)@file_get_contents($VDIR . '/' . $id . '.type') ?: 'audio/webm', 'data' => base64_encode((string)file_get_contents($f))));
}

/* VPS check, step by step: does the domain point here, is it connected, does it open the site, is https on? */
if ($act === 'vcheck') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $bare = preg_replace('/^www\./', '', $domain); $v = vps_info();
  $ips = @gethostbynamel($domain); $ips = $ips ? array_values(array_unique($ips)) : array();
  $wips = @gethostbynamel('www.' . $bare); $wips = $wips ? array_values(array_unique($wips)) : array();
  /* AAAA (IPv6) records that point somewhere else break https and show the old host to some visitors */
  $v6 = array(); foreach ((array)@dns_get_record($domain, DNS_AAAA) as $rr) if (!empty($rr['ipv6'])) $v6[] = $rr['ipv6'];
  $vj = jread($DATA . '/vps.json', array()); $my6 = isset($vj['ip6']) ? $vj['ip6'] : '';
  $bad6 = array(); foreach ($v6 as $x) if ($my6 === '' || inet_pton($x) !== @inet_pton($my6)) $bad6[] = $x;
  $map = jread($DATA . '/domains.json', array()); $target = isset($map[$bare]) ? $map[$bare] : '';
  $slug = $target !== '' ? explode('/', $target)[0] : '';
  $opens = 0; $ours = false; $https = 0; $herr = '';
  if (function_exists('curl_init') && $ips) {
    /* follow the http → https redirect that is added once the certificate exists */
    $c = curl_init('http://' . $domain . '/lb-server.php?action=info'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    $b = curl_exec($c); curl_close($c); $j = json_decode((string)$b, true); $ours = is_array($j) && isset($j['app']) && $j['app'] === 'launchbuilder';
    $c = curl_init('http://' . $domain . '/'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    curl_exec($c); $opens = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
    $c = curl_init('https://' . $domain . '/'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_NOBODY => true, CURLOPT_TIMEOUT => 8, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    curl_exec($c); $https = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $herr = curl_error($c); curl_close($c);
  }
  out(array('ok' => true, 'domain' => $domain, 'server_ip' => $v['ip'], 'dns' => $ips, 'www_dns' => $wips,
    'points_here' => $v['ip'] !== '' && in_array($v['ip'], $ips, true), 'connected' => $target !== '', 'published' => $slug !== '' && is_dir($SITES . '/' . $slug),
    'ours' => $ours, 'opens' => $opens, 'https' => $https, 'https_err' => substr($herr, 0, 140), 'aaaa' => $v6, 'bad_aaaa' => $bad6, 'mine' => $target === '' || lb_dom_mine($bare, $ME, $DATA)));
}

/* full step-by-step check of one domain — tells the user exactly which step is missing */
if ($act === 'diag') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $base = dirname(dirname(__DIR__)); $sites = array();
  $list = @scandir($base);
  if (is_array($list)) foreach ($list as $x) if ($x[0] !== '.' && @is_dir($base . '/' . $x . '/public_html')) $sites[] = $x;
  $folder = domain_folder($domain);
  $files = array(); if ($folder !== '') { $fl = @scandir($folder); if (is_array($fl)) foreach ($fl as $x) if ($x[0] !== '.') $files[] = $x; }
  $ips = @gethostbynamel($domain); $mine = @gethostbynamel(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST']));
  list($c1, $b1, $e1) = lb_get('http://' . $domain . '/lb-site.txt');
  list($c2, $b2, $e2) = lb_get('http://' . $domain . '/');
  list($c3, $b3, $e3) = lb_get('https://' . $domain . '/');
  $deploys = jread($DATA . '/deploys.json', array());
  out(array('ok' => true, 'version' => 8, 'domain' => $domain,
    'dns' => $ips ? $ips : array(), 'builder_ips' => $mine ? $mine : array(),
    'can_list' => is_array($list), 'websites' => array_slice($sites, 0, 30),
    'folder' => $folder !== '', 'writable' => $folder !== '' && is_writable($folder), 'files' => array_slice($files, 0, 12),
    'copied' => $folder !== '' && file_exists($folder . '/lb-site.txt'), 'linked' => isset($deploys[$domain]) ? $deploys[$domain] : '',
    'http_marker' => $c1, 'marker_ok' => $c1 === 200 && strlen(trim($b1)) > 0 && strlen($b1) < 200,
    'http_home' => $c2, 'https_home' => $c3, 'https_err' => $e3 ? substr($e3, 0, 120) : ''));
}

/* put a published site into the domain's own Hostinger website folder */
if ($act === 'deploy') {
  if (vps_info()) out(array('ok' => true, 'deployed' => false, 'reason' => 'nofolder'));   /* VPS: nginx serves domains directly */
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $slug = isset($d['slug']) ? $d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain) || !valid_slug($slug)) fail('Invalid domain');
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  $deploys = jread($DATA . '/deploys.json', array());
  foreach ($deploys as $dm => $tg) if ($tg === $target && $dm !== $domain) unset($deploys[$dm]);
  $err = deploy_to($domain, $target, $SITES);
  if ($err === 'nofolder') out(array('ok' => true, 'deployed' => false, 'reason' => 'nofolder'));
  if ($err !== '') fail($err);
  $deploys[$domain] = $target; jwrite($DATA . '/deploys.json', $deploys);
  out(array('ok' => true, 'deployed' => true));
}

/* check from the server itself whether a domain really reaches THIS hosting folder */
if ($act === 'probe') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $res = array('ok' => true, 'domain' => $domain, 'code' => 0, 'ours' => false, 'page' => 0);
  $get = function ($url) {
    if (function_exists('curl_init')) {
      $c = curl_init($url);
      curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
      $body = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
      return array($code, $body === false ? '' : (string)$body);
    }
    $ctx = stream_context_create(array('http' => array('timeout' => 10, 'ignore_errors' => true, 'header' => "User-Agent: LaunchBuilder-check\r\n"), 'ssl' => array('verify_peer' => false, 'verify_peer_name' => false)));
    $body = @file_get_contents($url, false, $ctx); $code = 0;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $code = (int)$m[1];
    return array($code, $body === false ? '' : (string)$body);
  };
  list($c1, $b1) = $get('http://' . $domain . '/lb-server.php?action=info');  // $get follows redirects
  $res['code'] = $c1;
  $j = json_decode($b1, true);
  $res['ours'] = is_array($j) && isset($j['app']) && $j['app'] === 'launchbuilder';
  if ($res['ours']) { list($c2, $b2) = $get('http://' . $domain . '/'); $res['page'] = $c2; }
  $res['folder'] = domain_folder($domain) !== '';
  if (!$res['ours']) { list($c3, $b3) = $get('http://' . $domain . '/lb-site.txt'); $res['site'] = $c3 === 200 && trim($b3) !== '' && strlen($b3) < 200; if ($res['site']) $res['code'] = 200; }
  out($res);
}

/* connect your own domain (DNS A record → this VPS) to one of YOUR published websites — any number of sites, each with its own domain */
if ($act === 'domain') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $slug = isset($d['slug']) ? $d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  if (!valid_slug($slug)) fail('Publish the site first');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  /* this website (or page) had another custom domain → replace it (free subdomains stay) */
  foreach ($map as $dm => $sl) if ($sl === $target && (!isset($dw[$dm]['kind']) || $dw[$dm]['kind'] !== 'sub') && lb_is_me(isset($dw[$dm]['uid']) ? $dw[$dm]['uid'] : '', $ME)) { unset($map[$dm]); unset($dw[$dm]); }
  /* disconnect a named domain (works even if it was connected to another page of the site) */
  $rm = preg_replace('/^www\./', '', strtolower(trim(isset($d['remove']) ? (string)$d['remove'] : '')));
  if ($rm !== '' && isset($map[$rm])) {
    if (!lb_is_me(isset($dw[$rm]['uid']) ? $dw[$rm]['uid'] : '', $ME)) fail('This domain belongs to another account.');
    unset($map[$rm]); unset($dw[$rm]);
  }
  if ($domain !== '') {
    $bare = preg_replace('/^www\./', '', $domain);
    if (!lb_valid_domain($bare)) fail('Invalid domain');
    $pl = lb_platform_host($bare, $DATA);
    if ($pl === 'app') fail('That is the builder\'s own address — use another domain for your website.');
    if ($pl === 'sub') fail('Addresses ending in this platform\'s domain are free subdomains — create it under "Free subdomains" on the Domains page.');
    if (isset($map[$bare]) && !lb_is_me(isset($dw[$bare]['uid']) ? $dw[$bare]['uid'] : '', $ME)) fail('This domain is already connected by another account. If it is yours, contact support.');
    $dl = lb_limit($ME, $DATA, 'dom_limit');
    $dn = 0; foreach ($dw as $o0) if ($o0['uid'] === $ME['uid'] && $o0['kind'] === 'custom') $dn++;
    if ($dl > 0 && !isset($map[$bare]) && $dn >= $dl) fail('LIMIT: Your plan allows ' . $dl . ' own domain' . ($dl > 1 ? 's' : '') . '. Disconnect one or ask for a bigger plan.');
    $map[$bare] = $target; $dw[$bare] = array('uid' => $ME['uid'], 'kind' => 'custom', 'ts' => time());
  }
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '');
  $mineMap = array(); foreach ($map as $dm => $sl) if (lb_is_me(isset($dw[$dm]['uid']) ? $dw[$dm]['uid'] : '', $ME)) $mineMap[$dm] = $sl;
  out(array('ok' => true, 'domains' => $mineMap));
}

/* old "automatic subdomains for every site" switch — admin only (accounts use Free subdomains instead) */
if ($act === 'sitesdomain') {
  if (!$IS_ADMIN) fail('Only the admin can change this.');
  $sub = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $sub = preg_replace('/^(\*\.|www\.)/', '', $sub);
  if ($sub !== '' && !lb_valid_domain($sub)) fail('Type a domain like mysites.in or sites.mybrand.com');
  $cfg['sites_domain'] = $sub;
  if (!jwrite($DATA . '/config.json', $cfg)) fail('Could not save settings (lb-data folder permissions).');
  out(array('ok' => true, 'sitesDomain' => $sub));
}

/* ================= my account ================= */
function lb_my_subs($ME, $DATA) {
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA); $res = array();
  foreach ($dw as $h => $o) if (isset($o['kind']) && $o['kind'] === 'sub' && isset($map[$h]) && lb_is_me($o['uid'], $ME))
    $res[] = array('host' => $h, 'target' => $map[$h], 'ts' => isset($o['ts']) ? $o['ts'] : 0, 'https' => @file_exists('/etc/nginx/lb-ssl/' . $h . '.conf'));
  usort($res, function ($a, $b) { return $a['ts'] - $b['ts']; });
  return $res;
}
if ($act === 'me') {
  $ts = lb_tenants($DATA);
  out(array('ok' => true, 'uid' => $ME['uid'], 'email' => $ME['email'], 'name' => $ME['name'], 'role' => $ME['role'], 'accounts' => (bool)lb_saas(), 'legacy' => !$TU,
    'tenant' => $ME['tenant'] !== '' && isset($ts[$ME['tenant']]) ? lb_tenant_public($ME['tenant'], $ts[$ME['tenant']]) : null,
    'subBase' => lb_sub_base($ME, $DATA), 'subLimit' => lb_sub_limit($ME, $DATA), 'subsUsed' => count(lb_my_subs($ME, $DATA)), 'siteLimit' => lb_limit($ME, $DATA, 'site_limit'), 'sitesUsed' => lb_count_owned($ME, $DATA, 'site'), 'domLimit' => lb_limit($ME, $DATA, 'dom_limit'), 'domsUsed' => lb_count_owned($ME, $DATA, 'custom'), 'canCreate' => !empty(lb_saas()['service_key']), 'ip' => vps_info()['ip'], 'access' => isset($ME['access']) ? $ME['access'] : null));
}

/* ---------- free subdomains: name.crecapo.tech (or name.<white-label domain>) — 5 per account ---------- */
if ($act === 'subs') out(array('ok' => true, 'subs' => lb_my_subs($ME, $DATA), 'base' => lb_sub_base($ME, $DATA), 'limit' => lb_sub_limit($ME, $DATA)));
if ($act === 'subclaim') {
  $name = strtolower(trim(isset($d['name']) ? (string)$d['name'] : ''));
  $slug = isset($d['slug']) ? (string)$d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  if (!preg_match('/^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/', $name)) fail('Use 1–40 lowercase letters, numbers or dashes (not at the start or end).');
  if (lb_reserved($name)) fail('"' . $name . '" is reserved — choose another name.');
  $base = lb_sub_base($ME, $DATA); if ($base === '') fail('Free subdomains are not set up for this workspace yet.');
  if (!valid_slug($slug) || !is_dir($SITES . '/' . $slug)) fail('Publish this website first.');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  $host = $name . '.' . $base;
  foreach (lb_tenants($DATA) as $t) if (!empty($t['app_domain']) && strtolower($t['app_domain']) === $host) fail('"' . $name . '" is taken — choose another name.');
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (isset($map[$host])) {
    if (!(isset($dw[$host]['kind']) && $dw[$host]['kind'] === 'sub' && lb_is_me($dw[$host]['uid'], $ME))) fail('"' . $host . '" is taken — choose another name.');
  } else {
    $lim = lb_sub_limit($ME, $DATA); $used = count(lb_my_subs($ME, $DATA));
    if ($used >= $lim) fail('LIMIT: You can have up to ' . $lim . ' free subdomains. Remove one to add another.');
    $dw[$host] = array('uid' => $ME['uid'], 'kind' => 'sub', 'ts' => time());
  }
  $map[$host] = $target;
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  out(array('ok' => true, 'host' => $host, 'url' => 'https://' . $host . '/', 'subs' => lb_my_subs($ME, $DATA)));
}
if ($act === 'subdel') {
  $host = strtolower(trim(isset($d['host']) ? (string)$d['host'] : ''));
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (!isset($dw[$host]) || $dw[$host]['kind'] !== 'sub' || !lb_is_me($dw[$host]['uid'], $ME)) fail('Subdomain not found.');
  unset($map[$host]); unset($dw[$host]);
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  out(array('ok' => true, 'subs' => lb_my_subs($ME, $DATA)));
}

/* ---------- Google Sheets + email alerts: save / test ---------- */
function lb_remember_forms($ME, $DATA, $ids) {
  if (!$ids) return; $uid = $ME['uid'];
  jmutate($DATA . '/formowners.json', array(), function (&$fo) use ($ids, $uid) { foreach (array_slice($ids, 0, 2000) as $fid) if (is_string($fid) && preg_match('/^[\w-]{3,40}$/', $fid) && !isset($fo[$fid])) $fo[$fid] = $uid; });
}
if ($act === 'gtpl_save') {
  if (!$IS_ADMIN) fail('Only the super admin can add templates.');
  $dir = gtpl_dir($DATA); $list = jread($dir . '/index.json', array());
  $name = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); if ($name === '') fail('Give the template a name.');
  $type = (isset($d['type']) && $d['type'] === 'website') ? 'website' : 'landing';
  $k = gtpl_key(isset($d['tkey']) ? $d['tkey'] : ''); $at = -1;
  if ($k !== '') { foreach ($list as $i => $t) if ($t['key'] === $k) $at = $i; if ($at < 0) fail('That template no longer exists.'); }
  else { $sl = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-'); $k = 'g-' . substr($sl !== '' ? $sl : 'template', 0, 50) . '-' . bin2hex(random_bytes(2)); }
  $html = isset($d['html']) ? (string)$d['html'] : '';
  if ($html !== '') { if (strlen($html) > 12000000) fail('The page is too big (over 12 MB) — move big pictures out of the page first.'); file_put_contents($dir . '/' . $k . '.html', $html); }
  elseif ($at < 0) fail('Add the page (HTML) of the template.');
  $hasImg = $at >= 0 && !empty($list[$at]['thumb']);
  if (!empty($d['imgClear'])) { @unlink($dir . '/' . $k . '.img'); $hasImg = false; }
  if (!empty($d['img']) && preg_match('#^data:(image/(?:jpeg|png|webp));base64,(.+)$#s', (string)$d['img'], $m)) {
    $bin = base64_decode($m[2]); if ($bin === false || strlen($bin) > 9000000) fail('The preview picture is too big (max 9 MB).');
    file_put_contents($dir . '/' . $k . '.img', $bin); jwrite($dir . '/' . $k . '.meta.json', array('mime' => $m[1])); $hasImg = true;
  }
  $v = time(); $q = 'lb-server.php?action=gtpl_file&k=' . $k;
  $t = array('key' => $k, 'site' => true, 'name' => $name, 'type' => $type, 'cat' => trim(clean_str(isset($d['cat']) ? $d['cat'] : '', 60)) ?: 'More templates',
    'note' => clean_str(isset($d['note']) ? $d['note'] : '', 200), 'accent' => preg_match('/^#[0-9a-fA-F]{6}$/', isset($d['accent']) ? (string)$d['accent'] : '') ? $d['accent'] : '#6366f1',
    'prompt' => clean_str(isset($d['prompt']) ? $d['prompt'] : ($at >= 0 && isset($list[$at]['prompt']) ? $list[$at]['prompt'] : ''), 8000), 'file' => $q . '&p=html&v=' . $v, 'v' => $v, 't' => $at >= 0 && isset($list[$at]['t']) ? $list[$at]['t'] : $v);
  if ($hasImg) $t['thumb'] = $q . '&v=' . $v . '&p=/thumbs/';   /* the gallery reads "/long/" for the scrolling picture — both give the same picture */
  if ($at >= 0) $list[$at] = $t; else array_unshift($list, $t);
  jwrite($dir . '/index.json', array_values($list));
  out(array('ok' => true, 'template' => $t, 'list' => $list));
}
/* v194: the super admin can also remove (hide) built-in templates for every account — and bring them back */
if ($act === 'gtpl_hide') {
  if (!$IS_ADMIN) fail('Only the super admin can remove templates.');
  $f = gtpl_dir($DATA) . '/hidden.json'; $h = jread($f, array()); $k = clean_str(isset($d['tkey']) ? $d['tkey'] : '', 80);
  if (!empty($d['all'])) $h = array(); elseif (preg_match('/^f-[a-z0-9-]{2,70}$/', $k)) { if (!empty($d['show'])) $h = array_values(array_diff($h, array($k))); elseif (!in_array($k, $h, true)) $h[] = $k; } else fail('Bad template');
  jwrite($f, array_values($h)); out(array('ok' => true, 'hidden' => $h, 'list' => jread(gtpl_dir($DATA) . '/index.json', array())));
}
if ($act === 'gtpl_del') {
  if (!$IS_ADMIN) fail('Only the super admin can remove templates.');
  $dir = gtpl_dir($DATA); $k = gtpl_key(isset($d['tkey']) ? $d['tkey'] : ''); if ($k === '') fail('Bad template');
  $list = array_values(array_filter(jread($dir . '/index.json', array()), function ($t) use ($k) { return $t['key'] !== $k; }));
  jwrite($dir . '/index.json', $list); foreach (array('.html', '.img', '.meta.json') as $x) @unlink($dir . '/' . $k . $x);
  out(array('ok' => true, 'list' => $list));
}
if ($act === 'form_pub') {
  $fid = isset($d['fid']) ? (string)$d['fid'] : ''; if (!preg_match('/^[\w-]{3,40}$/', $fid)) fail('Bad form');
  $fo = jread($DATA . '/formowners.json', array()); if (isset($fo[$fid]) && $fo[$fid] !== $ME['uid'] && !($IS_ADMIN && $fo[$fid] === 'admin')) fail('This form belongs to another account.');
  $html = isset($d['html']) ? (string)$d['html'] : ''; if ($html === '' || strlen($html) > 600000) fail('Form page is empty or too big');
  lb_remember_forms($ME, $DATA, array($fid));
  $lab = array(); if (isset($d['labels']) && is_array($d['labels'])) foreach (array_slice($d['labels'], 0, 80, true) as $lk => $lv) $lab[clean_str($lk, 60)] = clean_str($lv, 120);
  $def = isset($d['def']) && is_string($d['def']) && strlen($d['def']) < 400000 ? json_decode($d['def'], true) : null;
  jwrite(form_file($DATA, $fid), array('def' => is_array($def) ? $def : null, 'labels' => $lab, 'html' => $html, 'name' => clean_str(isset($d['name']) ? $d['name'] : 'Form', 120), 'uid' => $ME['uid'], 't' => time()));
  out(array('ok' => true));
}
/* v118 — second copy of each account's builder data on this server, so every device shows the same (even if Supabase has a problem) */
function kv_dir($DATA, $uid) { $d = $DATA . '/kv/' . substr(hash('sha256', 'kv:' . $uid), 0, 24); if (!is_dir($d)) @mkdir($d, 0700, true); return $d; }
function kv_ok($k) { return is_string($k) && preg_match('/^lb_[a-z]+(_[a-z]+)*_$/', $k); }
/* v118 — a picture inside a page is saved as a file on this server (sites/_u/…) instead of inside the page text,
   so projects stay small and browsers don't run out of storage */
if ($act === 'img_put') {
  $u = isset($d['data']) ? (string)$d['data'] : '';
  if (!preg_match('#^data:image/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$#', $u, $m)) fail('Only PNG, JPG, WEBP or GIF pictures');
  $bin = base64_decode($m[2], true); if ($bin === false || strlen($bin) > 12000000) fail('Picture is too big (max 12 MB)');
  if (function_exists('getimagesizefromstring') && @getimagesizefromstring($bin) === false) fail('This is not a picture');
  $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $dir = $SITES . '/_u/' . $sub; if (!is_dir($dir)) @mkdir($dir, 0755, true);
  $name = substr(sha1($bin), 0, 24) . '.' . ($m[1] === 'jpeg' ? 'jpg' : $m[1]);
  if (!file_exists($dir . '/' . $name) && @file_put_contents($dir . '/' . $name, $bin) === false) fail('Could not save the picture on the server');
  out(array('ok' => true, 'url' => $BASE . '/sites/_u/' . $sub . '/' . $name));
}
/* v122 — read a reference website the user pasted in AI Studio (its HTML + CSS go to the AI as a design / content reference) */
function ref_public_url($u) {
  $p = @parse_url($u); if (!$p || !in_array(strtolower(isset($p['scheme']) ? $p['scheme'] : ''), array('http', 'https'), true) || empty($p['host'])) return false;
  $ips = @gethostbynamel($p['host']); if (!$ips) return false;
  foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;   // no private / internal addresses
  return $ips[0];
}
function ref_get($u, $max) {
  $ip = ref_public_url($u); if (!$ip) return array(0, '');
  $p = parse_url($u); $port = isset($p['port']) ? $p['port'] : (strtolower($p['scheme']) === 'https' ? 443 : 80);
  $ch = curl_init($u); $buf = '';
  curl_setopt_array($ch, array(CURLOPT_RESOLVE => array($p['host'] . ':' . $port . ':' . $ip), CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_USERAGENT => 'Mozilla/5.0 (LaunchBuilder reference reader)',
    CURLOPT_SSL_VERIFYPEER => true, CURLOPT_HTTPHEADER => array('Accept: text/html,text/css,*/*'),
    CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$buf, $max) { $buf .= $d; return strlen($buf) > $max ? 0 : strlen($d); }));
  curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $loc = curl_getinfo($ch, CURLINFO_REDIRECT_URL); curl_close($ch);
  return array($code, $buf, $loc);
}
/* v154: make every link / picture / font address in the reference absolute, so a copied page shows the real images */
function ref_absu($x, $base) {
  $x = trim(html_entity_decode($x, ENT_QUOTES)); if ($x === '' || preg_match('#^(data:|mailto:|tel:|javascript:|\#)#i', $x)) return $x;
  if (preg_match('#^https?://#i', $x)) return $x; if (strpos($x, '//') === 0) return 'https:' . $x;
  $b = parse_url($base); if (!$b || empty($b['host'])) return $x; $root = $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : '');
  if ($x[0] === '/') return $root . $x; $dir = isset($b['path']) ? preg_replace('#/[^/]*$#', '/', $b['path']) : '/'; return $root . ($dir ?: '/') . $x;
}
function ref_abs_html($h, $base) {
  /* lazy-loaded pictures: the real address is in data-src → it becomes src (the placeholder src is dropped) */
  $h = preg_replace_callback('#<(img|source|iframe)\b[^>]*\sdata-(?:lazy-)?src(set)?=[^>]*>#i', function ($m) { $t = $m[0];
    if (preg_match('#\sdata-(?:lazy-)?src=#i', $t)) $t = preg_replace(array('#\ssrc=("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '#\sdata-(?:lazy-)?src=#i'), array('', ' src='), $t);
    if (preg_match('#\sdata-(?:lazy-)?srcset=#i', $t)) $t = preg_replace(array('#\ssrcset=("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '#\sdata-(?:lazy-)?srcset=#i'), array('', ' srcset='), $t);
    return $t; }, $h);
  $h = preg_replace_callback('#\s(src|href|poster|action)=(["\'])(.*?)\2#is', function ($m) use ($base) { return ' ' . $m[1] . '=' . $m[2] . htmlspecialchars(ref_absu($m[3], $base), ENT_QUOTES) . $m[2]; }, $h);
  $h = preg_replace_callback('#\s(srcset|data-srcset)=(["\'])(.*?)\2#is', function ($m) use ($base) { $parts = array_map(function ($p) use ($base) { $p = trim($p); $sp = strpos($p, ' '); return $sp === false ? ref_absu($p, $base) : ref_absu(substr($p, 0, $sp), $base) . substr($p, $sp); }, explode(',', $m[3])); return ' srcset=' . $m[2] . htmlspecialchars(implode(', ', $parts), ENT_QUOTES) . $m[2]; }, $h);
  return ref_abs_css($h, $base);
}
function ref_abs_css($c, $base) { return preg_replace_callback('#url\(\s*(["\']?)([^"\')]+)\1\s*\)#i', function ($m) use ($base) { return 'url("' . ref_absu($m[2], $base) . '")'; }, $c); }
/* v154: keep only the CSS rules this page really uses (big sites ship whole frameworks) */
function ref_prune($css, $used, $depth = 0) {
  $out = ''; $n = strlen($css); $i = 0;
  while ($i < $n) {
    $o = strpos($css, '{', $i); if ($o === false) break;
    $pre = trim(substr($css, $i, $o - $i)); $d = 1; $j = $o + 1;
    while ($j < $n && $d > 0) { $ch = $css[$j]; if ($ch === '{') $d++; elseif ($ch === '}') $d--; $j++; }
    $blk = substr($css, $o + 1, $j - $o - 2); $i = $j;
    if (($k = strrpos($pre, ';')) !== false && $pre[0] === '@' && stripos($pre, '@media') === false) $pre = trim(substr($pre, $k + 1));  // stray @import; etc.
    if ($pre === '') continue;
    if ($pre[0] === '@') {
      if (preg_match('#^@(media|supports|layer|container|document)#i', $pre)) { if ($depth < 3) { $in = ref_prune($blk, $used, $depth + 1); if ($in !== '') $out .= $pre . '{' . $in . '}'; } }
      elseif (preg_match('#^@(-webkit-)?keyframes|^@font-face|^@property#i', $pre)) $out .= $pre . '{' . $blk . '}';
      continue;
    }
    $keep = array();
    foreach (explode(',', $pre) as $sel) {
      $sel = trim($sel); if ($sel === '') continue; $ok = true;
      if (preg_match_all('#[.\#](-?[_a-zA-Z][\w-]*)#', preg_replace('#\((.*?)\)#', '', $sel), $mm)) foreach ($mm[1] as $nm) if (!isset($used[$nm])) { $ok = false; break; }
      if ($ok) $keep[] = $sel;
    }
    if ($keep) $out .= implode(',', $keep) . '{' . trim($blk) . '}';
  }
  return $out;
}
/* v157: BROWSER CAPTURE — a real Chromium (lb-capture worker, see lb-capture/install.sh) studies a website before it is copied.
   PHP only creates jobs and reads results; the worker does the slow browser work in the background. Each account has its own folder. */
function cap_root($DATA) { return $DATA . '/cap'; }
function cap_udir($DATA, $uid) { return cap_root($DATA) . '/' . substr(hash('sha256', 'cap:' . $uid), 0, 24); }
function cap_on($DATA) { $f = cap_root($DATA) . '/worker.alive'; return is_file($f) && (round(microtime(true) * 1000) - (float)@file_get_contents($f)) < 30000; }
function cap_job($DATA, $uid, $d) { $j = isset($d['job']) ? (string)$d['job'] : ''; if (!preg_match('/^[a-f0-9]{16}$/', $j)) fail('Bad job'); $dir = cap_udir($DATA, $uid) . '/' . $j; if (!is_dir($dir)) fail('That capture has expired — start again.'); return $dir; }
function cap_queue($DATA, $job) { $q = cap_root($DATA) . '/queue'; if (!is_dir($q)) @mkdir($q, 0770, true); $f = $q . '/' . sprintf('%013d', round(microtime(true) * 1000)) . '-' . bin2hex(random_bytes(3)) . '.json'; file_put_contents($f . '.tmp', json_encode($job)); rename($f . '.tmp', $f); }
if ($act === 'cap_on') out(array('ok' => true, 'on' => cap_on($DATA)));
if ($act === 'cap_start') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not installed on this server yet (admin: sudo bash ' . __DIR__ . '/lb-capture/install.sh).');
  $u = trim(isset($d['url']) ? (string)$d['url'] : ''); if (!preg_match('#^https?://#i', $u)) $u = 'https://' . $u;
  if (strlen($u) > 2000 || (getenv('LB_CAP_ALLOW_LOCAL') !== '1' && !ref_public_url($u))) fail('That address can\'t be opened — only public websites (no local or private addresses).');
  $ud = cap_udir($DATA, $ME['uid']); if (!is_dir($ud)) @mkdir($ud, 0770, true);
  /* fair use: one capture at a time, 40 a day per account */
  $mine = glob($ud . '/*', GLOB_ONLYDIR) ?: array(); $day = 0; $busy = 0;
  foreach ($mine as $jd) { if (filemtime($jd) > time() - 86400) $day++; $st = jread($jd . '/status.json', array()); if (filemtime($jd) > time() - 180 && empty($st['done'])) $busy++; }
  if ($busy) fail('A capture is already running — wait for it to finish.');
  if ($day >= 40) fail('You reached today\'s limit of 40 website captures. Try again tomorrow.');
  $id = bin2hex(random_bytes(8)); $dir = $ud . '/' . $id; @mkdir($dir, 0770, true);
  jwrite($dir . '/job.json', array('url' => $u, 't' => time(), 'uid' => $ME['uid']));
  jwrite($dir . '/status.json', array('stage' => 0, 'label' => 'Waiting for the browser', 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'capture', 'url' => $u, 'dir' => $dir));
  out(array('ok' => true, 'job' => $id));
}
if ($act === 'cap_status') {
  $dir = cap_job($DATA, $ME['uid'], $d); $st = jread($dir . '/status.json', array('stage' => 0));
  $q = glob(cap_root($DATA) . '/queue/*.json') ?: array(); $st['waiting'] = count($q);
  if (empty($st['done']) && isset($st['t']) && round(microtime(true) * 1000) - $st['t'] > 150000) $st = array('stage' => -1, 'done' => true, 'error' => 'The browser stopped answering — try again.');
  out(array('ok' => true) + $st);
}
if ($act === 'cap_result') {
  $dir = cap_job($DATA, $ME['uid'], $d);
  if (isset($d['what']) && $d['what'] === 'compare') { $c = jread($dir . '/compare.json', null); if (!$c) fail('No comparison yet.'); out(array('ok' => true, 'compare' => $c)); }
  $r = jread($dir . '/result.json', null); if (!$r) { $st = jread($dir . '/status.json', array()); fail(!empty($st['error']) ? $st['error'] : 'The capture is not finished yet.'); }
  $r['designMd'] = (string)@file_get_contents($dir . '/design.md');
  if (!empty($d['full'])) { $r['html'] = (string)@file_get_contents($dir . '/rendered.html'); $r['css'] = (string)@file_get_contents($dir . '/styles.css'); }
  out($r + array('ok' => true));
}
if ($act === 'cap_shot') {
  $dir = cap_job($DATA, $ME['uid'], $d); $n = isset($d['name']) ? (string)$d['name'] : '';
  if (!preg_match('/^(copy-)?(desktop|desktop-top|tablet|mobile)\.jpg$/', $n) || !is_file($dir . '/' . $n)) fail('No such screenshot.');
  out(array('ok' => true, 'data' => 'data:image/jpeg;base64,' . base64_encode((string)file_get_contents($dir . '/' . $n))));
}
if ($act === 'cap_compare') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $dir = cap_job($DATA, $ME['uid'], $d); $h = isset($d['html']) ? (string)$d['html'] : ''; if ($h === '' || strlen($h) > 6000000) fail('Nothing to compare.');
  file_put_contents($dir . '/copy.html', $h); @unlink($dir . '/compare.json');
  jwrite($dir . '/status.json', array('stage' => 6, 'label' => 'Comparing screenshots', 'cmp' => true, 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'compare', 'dir' => $dir, 'file' => 'copy.html', 'out' => 'compare.json'));
  out(array('ok' => true));
}
/* v169: copy more pages of the same site in the real browser */
if ($act === 'cap_pages') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $dir = cap_job($DATA, $ME['uid'], $d); $job = jread($dir . '/job.json', array()); $host = strtolower((string)@parse_url(isset($job['url']) ? $job['url'] : '', PHP_URL_HOST));
  $urls = array();
  foreach (array_slice((array)(isset($d['urls']) ? $d['urls'] : array()), 0, 10) as $u) { $u = trim((string)$u); $h = strtolower((string)@parse_url($u, PHP_URL_HOST));
    if (!preg_match('#^https?://#i', $u) || strlen($u) > 2000 || preg_replace('/^www\./', '', $h) !== preg_replace('/^www\./', '', $host)) continue;
    if (getenv('LB_CAP_ALLOW_LOCAL') !== '1' && !ref_public_url($u)) continue; $urls[] = $u; }
  if (!$urls) fail('No pages to copy.');
  @unlink($dir . '/pages.json');
  jwrite($dir . '/status.json', array('stage' => 1, 'label' => 'Copying pages', 'pages' => true, 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'pages', 'dir' => $dir, 'urls' => $urls));
  out(array('ok' => true, 'count' => count($urls)));
}
if ($act === 'cap_page') {
  $dir = cap_job($DATA, $ME['uid'], $d); $list = jread($dir . '/pages.json', null); if (!$list) fail('The pages are not copied yet.');
  if (!isset($d['n'])) out(array('ok' => true, 'pages' => $list));
  $n = (int)$d['n']; if (!isset($list[$n]) || !empty($list[$n]['error'])) fail('That page could not be copied.');
  $f = $dir . '/pages/p' . $n;
  out(array('ok' => true, 'page' => $list[$n], 'html' => (string)@file_get_contents($f . '.html'), 'css' => (string)@file_get_contents($f . '.css')));
}
/* v169: keep the fonts and pictures of a cloned site on YOUR server — the copy then never depends on the original site */
if ($act === 'cap_keep') {
  $dir = cap_job($DATA, $ME['uid'], $d); $map = jread($dir . '/assets.json', array()); $out = array(); $n = 0;
  $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $to = $SITES . '/_u/' . $sub . '/c'; if ($map && !is_dir($to)) @mkdir($to, 0755, true);
  foreach ($map as $url => $a) {
    if ($n >= 400) break; $file = isset($a['file']) ? (string)$a['file'] : '';
    if (!preg_match('/^([a-f0-9]{24})\.(woff2|woff|ttf|otf|jpg|png|webp|gif|svg|avif|ico)$/', $file, $m) || !is_file($dir . '/assets/' . $file)) continue;
    if ($m[2] === 'svg') { $svg = (string)@file_get_contents($dir . '/assets/' . $file); if (preg_match('/<script|\bon[a-z]+\s*=|javascript:|<foreignObject/i', $svg)) continue; }
    if (!is_file($to . '/' . $file)) @copy($dir . '/assets/' . $file, $to . '/' . $file);
    $font = in_array($m[2], array('woff2', 'woff', 'ttf', 'otf'), true);
    $out[$url] = $font ? $BASE . '/lb-server.php?action=font&f=' . $sub . '/c/' . $file : $BASE . '/sites/_u/' . $sub . '/c/' . $file; $n++;
  }
  out(array('ok' => true, 'map' => (object)$out, 'count' => $n));
}
/* v165: "clone this screenshot" — the user's screenshot becomes the original for the visual check (copy vs screenshot) */
if ($act === 'cap_ref') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $img = isset($d['img']) ? (string)$d['img'] : '';
  if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', $img, $m)) fail('Send the screenshot as a JPEG.');
  $bin = base64_decode($m[1], true); if ($bin === false || strlen($bin) < 200 || strlen($bin) > 12000000) fail('That screenshot is too big.');
  $sz = @getimagesizefromstring($bin); if (!$sz || $sz[2] !== IMAGETYPE_JPEG || $sz[0] > 1600 || $sz[1] > 20000) fail('That screenshot can\'t be used.');
  $ud = cap_udir($DATA, $ME['uid']); if (!is_dir($ud)) @mkdir($ud, 0770, true);
  $id = bin2hex(random_bytes(8)); $dir = $ud . '/' . $id; @mkdir($dir, 0770, true);
  file_put_contents($dir . '/desktop.jpg', $bin);
  jwrite($dir . '/job.json', array('url' => 'screenshot', 't' => time(), 'uid' => $ME['uid'], 'shot' => 1));
  jwrite($dir . '/status.json', array('stage' => 7, 'label' => 'Ready', 'done' => true, 't' => round(microtime(true) * 1000)));
  out(array('ok' => true, 'job' => $id));
}
if ($act === 'ref_fetch') {
  $u = trim(isset($d['url']) ? (string)$d['url'] : ''); if (!preg_match('#^https?://#i', $u)) $u = 'https://' . $u;
  $html = ''; $code = 0;
  for ($hop = 0; $hop < 4; $hop++) { list($code, $html, $loc) = ref_get($u, 2500000); if ($code >= 300 && $code < 400 && $loc) { $u = ref_absu($loc, $u); continue; } break; }
  if ($code < 200 || $code >= 300 || $html === '') fail('Could not open ' . $u . ($code ? ' (HTTP ' . $code . ')' : '') . '. Check the link, or add a screenshot of the page instead.');
  $big = !empty($d['clone']); $raw = !empty($d['raw']);   /* raw = the exact copy: the whole page + all the CSS it uses */
  /* the CSS of the page: inline <style> + the linked stylesheets (addresses made absolute) */
  $css = ''; $fonts = array();
  if (preg_match_all('#<style[^>]*>(.*?)</style>#is', $html, $m)) $css .= ref_abs_css(implode("\n", $m[1]), $u);
  if (preg_match_all('#<link[^>]+>#i', $html, $m)) foreach ($m[0] as $lt) {
    if (!preg_match('#rel=["\']?(stylesheet|preload)#i', $lt) || !preg_match('#href=["\']([^"\']+)#i', $lt, $h)) continue; $href = ref_absu($h[1], $u);
    if (preg_match('#fonts\.googleapis|use\.typekit|fonts\.bunny#', $href)) { $fonts[] = $href; continue; }
    if (preg_match('#rel=["\']?preload#i', $lt) && !preg_match('#as=["\']?style#i', $lt)) continue;
    if (count($fonts) + substr_count($css, '/* sheet */') >= ($raw ? 14 : ($big ? 8 : 4))) continue;
    list($c2, $t2) = ref_get($href, $raw ? 2500000 : 900000); if ($c2 >= 200 && $c2 < 300) $css .= "\n/* sheet */\n" . ref_abs_css($t2, $href);
    if (strlen($css) > ($raw ? 4000000 : ($big ? 400000 : 120000))) break;
  }
  /* which classes / ids the page uses */
  $used = array(); if (preg_match_all('#\s(?:class|id)=["\']([^"\']*)["\']#i', $html, $cm)) foreach ($cm[1] as $cl) foreach (preg_split('#\s+#', trim($cl)) as $c1) if ($c1 !== '') $used[$c1] = 1;
  /* trim the CSS: comments, base64 fonts/images, extra spaces */
  $css = preg_replace(array('#/\*(?! sheet).*?\*/#s', '#url\("data:[^)]{200,}\)#i', '#\s+#'), array('', 'url("data:…")', ' '), $css);
  $css = preg_replace('#\s*([{};,>])\s*#', '$1', ref_prune(str_replace('/* sheet */', '', $css), $used));
  /* page structure + text, without scripts / tracking / huge inline data; small icons (svg) are kept */
  $body = preg_replace(array('#<script\b.*?</script>#is', '#<noscript\b.*?</noscript>#is', '#<style\b.*?</style>#is', '#<!--.*?-->#s', '#<(link|meta)\b[^>]*>#i', '#data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+#i', '#\s(on\w+)=("[^"]*"|\'[^\']*\')#i'), array('', '', '', '', '', 'data:…', ''), $html);
  $body = preg_replace_callback('#<svg\b.*?</svg>#is', function ($m) use ($big) { return strlen($m[0]) <= ($raw ? 40000 : ($big ? 2500 : 0)) ? preg_replace('#\s{2,}#', ' ', $m[0]) : '<svg/>'; }, $body);
  $body = preg_replace('#\s{2,}#', ' ', ref_abs_html($body, $u));
  if (preg_match('#<body[^>]*>(.*)</body>#is', $body, $bm)) $body = preg_replace('#^.*?<body#is', '<body', $body);
  $title = preg_match('#<title[^>]*>(.*?)</title>#is', $html, $t) ? trim(html_entity_decode(strip_tags($t[1]))) : '';
  $text = trim(preg_replace('#\s+#', ' ', strip_tags($body)));
  /* the site's own pages (from its menu), so a whole website can be copied */
  $links = array(); $host = parse_url($u, PHP_URL_HOST);
  if (preg_match_all('#<a\b[^>]*href=["\']([^"\'\#]+)["\'][^>]*>(.*?)</a>#is', $body, $am, PREG_SET_ORDER)) foreach ($am as $a) {
    $lu = $a[1]; $lt = trim(preg_replace('#\s+#', ' ', strip_tags($a[2]))); if ($lt === '' || mb_strlen($lt) > 40) continue;
    if (parse_url($lu, PHP_URL_HOST) !== $host || preg_match('#\.(pdf|jpe?g|png|webp|zip)$|/(wp-admin|login|cart|checkout|account)#i', $lu)) continue;
    $key = rtrim(preg_replace('#[?\#].*$#', '', $lu), '/'); if ($key === rtrim(preg_replace('#[?\#].*$#', '', $u), '/') || isset($links[$key])) continue; $links[$key] = $lt; if (count($links) >= 12) break;
  }
  $pl = array(); foreach ($links as $k => $v) $pl[] = array('url' => $k, 'text' => $v);
  out(array('ok' => true, 'url' => $u, 'title' => mb_substr($title, 0, 200), 'html' => mb_substr($body, 0, $raw ? 1500000 : ($big ? 90000 : 45000)), 'css' => mb_substr($css, 0, $raw ? 900000 : ($big ? 70000 : 30000)), 'bodyAttr' => preg_match('#<body([^>]*)>#i', $body, $ba) ? trim($ba[1]) : '',
    'fonts' => array_slice(array_values(array_unique($fonts)), 0, 6), 'pages' => $pl, 'thin' => mb_strlen($text) < 250, 'htmlFull' => mb_strlen($body) <= ($raw ? 1500000 : ($big ? 90000 : 45000))));
}
/* v151: safety copies — before a list gets SHORTER (something removed), or at most every 3 hours, the old copy is kept (last 40 per item) */
function kv_count($v) { $j = json_decode($v, true); return is_array($j) && array_keys($j) === range(0, count($j) - 1) ? count($j) : -1; }
function kv_backup($dir, $k, $new) {
  if (!preg_match('/^lb_(pages|drafts|forms|leads|cal|mytpl|lms|pipes|integrations)_$/', $k)) return;
  $f = $dir . '/' . $k . '.txt'; if (!is_file($f)) return; $old = (string)@file_get_contents($f); if ($old === '' || $old === $new) return;
  $hd = $dir . '/hist'; if (!is_dir($hd)) @mkdir($hd, 0700, true);
  $prev = glob($hd . '/' . $k . '-*.txt') ?: array(); sort($prev); $last = $prev ? (int)substr(basename(end($prev), '.txt'), strlen($k) + 1) : 0;
  $no = kv_count($old); $nn = kv_count($new);
  if (!(($no > 0 && $nn >= 0 && $nn < $no) || time() - $last > 10800)) return;
  @file_put_contents($hd . '/' . $k . '-' . time() . '.txt', $old);
  $prev = glob($hd . '/' . $k . '-*.txt') ?: array(); sort($prev); while (count($prev) > 40) @unlink(array_shift($prev));
}
if ($act === 'kv_hist') {
  $k = isset($d['hkey']) ? (string)$d['hkey'] : ''; if (!kv_ok($k)) fail('Bad key'); $hd = kv_dir($DATA, $ME['uid']) . '/hist'; $out = array();
  $files = glob($hd . '/' . $k . '-*.txt') ?: array(); rsort($files);
  foreach (array_slice($files, 0, 40) as $f) { $t = (int)substr(basename($f, '.txt'), strlen($k) + 1); $v = (string)@file_get_contents($f);
    if (!empty($d['t'])) { if ((int)$d['t'] === $t) out(array('ok' => true, 'value' => $v)); continue; }
    $j = json_decode($v, true); $names = array(); if (is_array($j)) foreach (array_slice($j, 0, 30) as $it) if (is_array($it)) $names[] = isset($it['name']) ? (string)$it['name'] : (isset($it['id']) ? (string)$it['id'] : '');
    $out[] = array('t' => $t, 'n' => is_array($j) ? count($j) : 0, 'names' => $names); }
  if (!empty($d['t'])) fail('That copy is gone.');
  out(array('ok' => true, 'copies' => $out));
}
/* v151: this account's forms that have a live link on the server (to bring a lost form back) */
if ($act === 'form_mine') {
  $fo = jread($DATA . '/formowners.json', array()); $out = array();
  foreach (glob($DATA . '/forms/*.json') ?: array() as $f) { $fid = basename($f, '.json'); $j = jread($f, array());
    if ((isset($j['uid']) ? $j['uid'] : (isset($fo[$fid]) ? $fo[$fid] : '')) !== $ME['uid']) continue;
    $out[] = array('id' => $fid, 'name' => isset($j['name']) ? $j['name'] : 'Form', 't' => isset($j['t']) ? $j['t'] : 0, 'html' => isset($j['html']) ? $j['html'] : '', 'def' => isset($j['def']) ? $j['def'] : null); }
  out(array('ok' => true, 'forms' => $out));
}
if ($act === 'kv_put') {
  $dir = kv_dir($DATA, $ME['uid']); $res = array(); $now = round(microtime(true) * 1000);
  foreach (array_slice(isset($d['items']) && is_array($d['items']) ? $d['items'] : array(), 0, 30) as $it) {
    $k = isset($it['key']) ? $it['key'] : ''; if (!kv_ok($k)) continue;
    if (!array_key_exists('value', $it) || $it['value'] === null) { @unlink($dir . '/' . $k . '.txt'); $res[$k] = 0; continue; }
    $v = (string)$it['value']; if (strlen($v) > 40000000) continue;
    kv_backup($dir, $k, $v);
    $tmp = $dir . '/' . $k . '.tmp' . bin2hex(random_bytes(3)); if (@file_put_contents($tmp, $v) === false) continue; @rename($tmp, $dir . '/' . $k . '.txt'); @touch($dir . '/' . $k . '.txt');
    $res[$k] = $now;
  }
  if ($res) jmutate($dir . '/_t.json', array(), function (&$t) use ($res) { foreach ($res as $k => $v) { if ($v) $t[$k] = $v; else unset($t[$k]); } });
  out(array('ok' => true, 'saved' => $res));
}
if ($act === 'kv_get') {
  $dir = kv_dir($DATA, $ME['uid']); $want = isset($d['keys']) && is_array($d['keys']) ? $d['keys'] : null; $rows = array(); clearstatcache(); $ts = jread($dir . '/_t.json', array());
  foreach (glob($dir . '/*.txt') as $f) { $k = basename($f, '.txt'); if (!kv_ok($k) || ($want !== null && !in_array($k, $want, true))) continue;
    $row = array('key' => $k, 't' => isset($ts[$k]) ? $ts[$k] : filemtime($f) * 1000); if (empty($d['list'])) $row['value'] = (string)file_get_contents($f); $rows[] = $row; }
  out(array('ok' => true, 'rows' => $rows));
}
if ($act === 'call_get') {
  $c = jread(call_file($DATA, $ME['uid']), array()); $k = !empty($c['enc']) ? ai_dec($c['enc'], $DATA) : '';
  out(array('ok' => true, 'provider' => isset($c['provider']) ? $c['provider'] : '', 'agent' => isset($c['agent']) ? $c['agent'] : '', 'from' => isset($c['from']) ? $c['from'] : '', 'url' => isset($c['url']) ? $c['url'] : '', 'task' => isset($c['task']) ? $c['task'] : '',
    'cc' => isset($c['cc']) ? $c['cc'] : '91', 'auto' => !empty($c['auto']), 'has' => $k !== '', 'tail' => $k !== '' ? substr($k, -4) : '', 'log' => array_reverse(isset($c['log']) ? $c['log'] : array())));
}
if ($act === 'call_save' || $act === 'call_off') {
  $f = call_file($DATA, $ME['uid']); $c = jread($f, array());
  if ($act === 'call_off') { $c = array('log' => isset($c['log']) ? $c['log'] : array(), 'done' => isset($c['done']) ? $c['done'] : array()); }
  else {
    $p = isset($d['provider']) && in_array($d['provider'], array('vapi', 'retell', 'bland', 'webhook'), true) ? $d['provider'] : 'vapi';
    $c['provider'] = $p; foreach (array('agent' => 120, 'from' => 120, 'url' => 400, 'task' => 2000) as $k => $n) $c[$k] = clean_str(isset($d[$k]) ? $d[$k] : '', $n);
    $c['cc'] = preg_replace('/\D/', '', isset($d['cc']) ? (string)$d['cc'] : '91') ?: '91'; $c['auto'] = !empty($d['auto']);
    $ck = isset($d['ckey']) ? trim((string)$d['ckey']) : ''; if ($ck !== '') $c['enc'] = ai_enc($ck, $DATA);
    if ($p !== 'webhook' && empty($c['enc'])) fail('Paste the API key of your ' . ucfirst($p) . ' account.');
  }
  jwrite($f, $c); @chmod($f, 0600); if ($IS_ADMIN) { jwrite(call_file($DATA, 'admin'), $c); jwrite(call_file($DATA, 'owner'), $c); }
  out(array('ok' => true));
}
if ($act === 'call_test') {
  $c = jread(call_file($DATA, $ME['uid']), array()); if (empty($c['provider'])) fail('Save the settings first.');
  $to = call_phone(array('data' => array('phone' => isset($d['to']) ? (string)$d['to'] : '')), isset($c['cc']) ? $c['cc'] : '91'); if ($to === '') fail('Type the phone number to call (with country code, or 10 digits).');
  list($ok, $msg) = call_place($DATA, $c, $to, array('lid' => 'test-' . time(), 'form' => 'Test call', 'page' => 'Integrations', 'data' => array('name' => !empty($ME['name']) ? $ME['name'] : 'there', 'phone' => $to)));
  if (!$ok) fail($msg); out(array('ok' => true, 'msg' => $msg . ' to ' . $to));
}
if ($act === 'gs_status') { $c = gs_cfg($DATA); $hk = jread(lb_hook_file($DATA, $ME['uid']), array()); $nS = (isset($hk['maps']) && is_array($hk['maps']) ? count($hk['maps']) : 0) + (!empty($hk['link']) || !empty($hk['url']) ? 1 : 0);
  out(array('ok' => true, 'ready' => !empty($c['enc']), 'robot' => isset($c['robot']) ? $c['robot'] : '', 'admin' => $IS_ADMIN, 'sheets' => $nS)); }
if ($act === 'gs_setup') {
  if (!$IS_ADMIN) fail('Only the admin can add the Google robot.');
  if (!empty($d['remove'])) { @unlink(gs_file($DATA)); out(array('ok' => true, 'ready' => false)); }
  $raw = trim(isset($d['json']) ? (string)$d['json'] : ''); $k = json_decode($raw, true);
  if (!is_array($k) || empty($k['client_email']) || empty($k['private_key'])) fail('Paste the whole JSON key file (it has "type": "service_account", "client_email" and "private_key").');
  list($tok, $e) = gs_token($DATA, json_encode(array('client_email' => $k['client_email'], 'private_key' => $k['private_key']))); if ($e !== '') fail($e);
  jwrite(gs_file($DATA), array('enc' => ai_enc(json_encode(array('client_email' => $k['client_email'], 'private_key' => $k['private_key'])), $DATA), 'robot' => (string)$k['client_email'], 'project' => isset($k['project_id']) ? (string)$k['project_id'] : '', 'saved' => time())); @chmod(gs_file($DATA), 0600);
  out(array('ok' => true, 'ready' => true, 'robot' => (string)$k['client_email']));
}
if ($act === 'gs_check') {
  $r = gs_check($DATA, isset($d['link']) ? $d['link'] : '', isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
  unset($r['token']); out(array('ok' => true) + $r);
}
/* email with email + password */
if ($act === 'mail_get') { $m = jread(mail_file($DATA, $ME['uid']), array()); out(array('ok' => true, 'mail' => !empty($m['enc']) ? mail_public($m) : null)); }
if ($act === 'mail_off') { @unlink(mail_file($DATA, $ME['uid'])); if ($IS_ADMIN) @unlink(mail_file($DATA, 'admin')); out(array('ok' => true, 'mail' => null)); }
if ($act === 'mail_save') {
  $f = mail_file($DATA, $ME['uid']); $old = jread($f, array()); $P = mail_presets();
  $prov = isset($d['provider']) && (isset($P[$d['provider']]) || $d['provider'] === 'custom') ? $d['provider'] : 'gmail';
  $user = strtolower(mail_clean(isset($d['user']) ? $d['user'] : '')); if (!filter_var($user, FILTER_VALIDATE_EMAIL)) fail('Type your full email address.');
  $pass = str_replace(' ', '', (string)(isset($d['pass']) ? $d['pass'] : '')); if ($prov !== 'gmail' && $prov !== 'yahoo') $pass = (string)(isset($d['pass']) ? $d['pass'] : '');
  if ($pass === '' && !empty($old['enc']) && $old['user'] === $user) $pass = ai_dec($old['enc'], $DATA);
  if ($pass === '') fail($prov === 'gmail' ? 'Paste your Gmail App password (16 letters).' : 'Type the password of this email.');
  if ($prov === 'custom') {
    $host = strtolower(preg_replace('/[^a-z0-9.-]/i', '', isset($d['host']) ? $d['host'] : '')); $port = (int)(isset($d['port']) ? $d['port'] : 465);
    $sec = isset($d['sec']) && in_array($d['sec'], array('ssl', 'tls', 'none'), true) ? $d['sec'] : 'ssl';
    if ($host === '' || strpos($host, '.') === false) fail('Type the SMTP server (for example smtp.yourdomain.com).');
    if ($port < 1 || $port > 65535) fail('Type the port (usually 465 or 587).');
  } else list($host, $port, $sec) = $P[$prov];
  $owner = strtolower(mail_clean(isset($d['owner']) ? $d['owner'] : '')); if ($owner === '') $owner = $user; if (!filter_var($owner, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for new-lead alerts.');
  $m = array('provider' => $prov, 'host' => $host, 'port' => $port, 'sec' => $sec, 'user' => $user, 'from' => clean_str(mail_clean(isset($d['from']) ? $d['from'] : ''), 80), 'owner' => $owner);
  $e = smtp_send($m, $pass, $owner, '✓ Your email is connected', '<h2 style="margin:0 0 8px">It works! 🎉</h2><p>Thank-you emails and new-lead alerts will now be sent from <b>' . mail_esc($user) . '</b>.</p>');
  if ($e !== '') fail($e);
  $m['enc'] = ai_enc($pass, $DATA); $m['saved'] = time(); $m['last'] = array('t' => time(), 'err' => '');
  jwrite($f, $m); @chmod($f, 0600);
  if ($IS_ADMIN) { jwrite(mail_file($DATA, 'admin'), $m); @chmod(mail_file($DATA, 'admin'), 0600); }   /* websites made before accounts send as the admin */
  out(array('ok' => true, 'mail' => mail_public($m)));
}

/* v103 — "Save to Google Sheet": send many rows (Lead Finder results, leads) to the account's connected sheet */
if ($act === 'gs_rows') {
  @set_time_limit(180);
  $h = jread(lb_hook_file($DATA, $ME['uid']), array());
  $rows = isset($d['rows']) && is_array($d['rows']) ? array_slice($d['rows'], 0, 2000) : array(); if (!$rows) fail('Nothing to save.');
  $clean = array(); foreach ($rows as $r) { if (!is_array($r)) continue; $o = array(); foreach ($r as $k => $v) { $k = clean_str((string)$k, 60); if ($k !== '') $o[$k] = clean_str(is_scalar($v) ? (string)$v : '', 2000); } if ($o) $clean[] = $o; }
  $tab = clean_str(isset($d['tab']) ? $d['tab'] : 'Leads', 90);
  if (!empty($h['sid'])) { list($url, $e) = gs_put_rows($DATA, $h['sid'], $tab, $clean); if ($e !== '') fail($e); out(array('ok' => true, 'n' => count($clean), 'sheet' => $url, 'tab' => $tab)); }
  if (!empty($h['url'])) {   /* connected with Apps Script: each row goes in as one entry */
    if (count($clean) > 150) fail('With the Apps Script connection you can send up to 150 rows at a time. Select fewer rows — or connect the sheet with its link (Integrations → Google Sheets → Sheet link) for big lists.');
    $n = 0; foreach ($clean as $r) { $lead = array('lid' => 'S' . bin2hex(random_bytes(5)), 'ts' => (int)(microtime(true) * 1000), 'form' => $tab, 'page' => '', 'url' => '', 'site' => '', 'data' => $r);
      list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, array('notify' => false, 'autoreply' => false) + $h), true); if ($err !== '' || $code >= 400) { if (!$n) fail('Could not reach your Apps Script: ' . ($err !== '' ? $err : 'HTTP ' . $code)); break; } $n++; }
    out(array('ok' => true, 'n' => $n, 'sheet' => '', 'tab' => 'Leads'));
  }
  fail('NO_SHEET');
}

/* v109 — one form → its own Google Sheet, set from the form's Settings (link + tab + optional grid id) */
if ($act === 'gs_form') {
  $fid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)(isset($d['form']) ? $d['form'] : '')); if ($fid === '') fail('No form');
  $hf = lb_hook_file($DATA, $ME['uid']); $h = jread($hf, array()); if (!isset($h['maps']) || !is_array($h['maps'])) $h['maps'] = array();
  $cur = isset($h['maps'][$fid]) ? $h['maps'][$fid] : null;
  $pub = function ($m) { return $m ? array('link' => isset($m['link']) ? $m['link'] : '', 'tab' => isset($m['tab']) ? $m['tab'] : '', 'title' => isset($m['title']) ? $m['title'] : '', 'gid' => isset($m['tabId']) ? $m['tabId'] : null) : null; };
  if (!empty($d['get'])) { $c = gs_cfg($DATA); out(array('ok' => true, 'sheet' => $cur && !empty($cur['sid']) ? $pub($cur) : null, 'ready' => !empty($c['enc']), 'robot' => isset($c['robot']) ? $c['robot'] : '')); }
  if (!empty($d['remove'])) { if ($cur) { unset($h['maps'][$fid]['sid'], $h['maps'][$fid]['link'], $h['maps'][$fid]['tabId'], $h['maps'][$fid]['title']); if (empty($h['maps'][$fid]['cols'])) unset($h['maps'][$fid]); } jwrite($hf, $h); @chmod($hf, 0600); if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h); out(array('ok' => true, 'sheet' => null)); }
  $r = gs_check($DATA, isset($d['link']) ? $d['link'] : '', isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
  $one = is_array($cur) ? $cur : array();
  $one['name'] = clean_str(isset($d['name']) ? $d['name'] : (isset($one['name']) ? $one['name'] : 'Form'), 80);
  $one += array(); $one['link'] = clean_str($d['link'], 400); $one['sid'] = $r['id']; $one['tab'] = $r['tab']; $one['tabId'] = $r['tabId']; $one['title'] = clean_str($r['title'], 120);
  if (isset($d['cols']) && is_array($d['cols']) && empty($one['cols'])) { $cols = array(); foreach (array_slice($d['cols'], 0, 60, true) as $k => $c) { $k = clean_str((string)$k, 60); $c = clean_str((string)$c, 60); if ($k !== '' && trim($c) !== '') $cols[$k] = $c; } if ($cols) $one['cols'] = $cols; }
  $h['maps'][$fid] = $one; if (empty($h['mode'])) $h['mode'] = 'link'; jwrite($hf, $h); @chmod($hf, 0600);
  if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);   /* websites made before accounts belong to the admin */
  lb_remember_forms($ME, $DATA, array($fid));
  /* a test row so they can see it worked */
  $td = array(); foreach ((isset($one['cols']) ? $one['cols'] : array('name' => 'Name')) as $k => $c) $td[$k] = preg_match('/mail/i', $k . $c) ? 'test@example.com' : (preg_match('/phone|mobile|whats|tel/i', $k . $c) ? '9876543210' : 'Test ' . $c);
  list($url, $e) = gs_append($DATA, $h, array('lid' => 'TEST' . time(), 'form' => $one['name'], 'formId' => $fid, 'ts' => (int)(microtime(true) * 1000), 'page' => 'Test', 'url' => '', 'site' => '', 'data' => $td));
  if ($e !== '') fail($e);
  out(array('ok' => true, 'sheet' => $pub($one), 'url' => $url));
}

if ($act === 'hooks') {
  $hf = lb_hook_file($DATA, $ME['uid']); $h = jread($hf, array());
  if (!empty($d['get'])) out(array('ok' => true, 'hooks' => $h ? $h : null));
  if (isset($d['link']) && trim((string)$d['link']) !== '') {   /* connect with the sheet's link (Google robot) */
    $r = gs_check($DATA, $d['link'], isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
    $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : $ME['email'])); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for the alerts.');
    $h = array('mode' => 'link', 'sid' => $r['id'], 'link' => clean_str($d['link'], 400), 'tab' => $r['tab'], 'tabId' => $r['tabId'], 'title' => clean_str($r['title'], 120), 'email' => $em, 'notify' => !empty($d['notify']), 'autoreply' => !empty($d['autoreply']),
      'subject' => clean_str(isset($d['subject']) ? $d['subject'] : '', 150), 'reply' => clean_str(isset($d['reply']) ? $d['reply'] : '', 3000), 'from' => clean_str(isset($d['from']) ? $d['from'] : '', 80), 'saved' => time());
    /* form field → column maps: { formId: { name, cols: { fieldKey: "Column" } } } */
    $h['maps'] = array();
    if (isset($d['maps']) && is_array($d['maps'])) foreach (array_slice($d['maps'], 0, 100, true) as $fid => $m) {
      $fid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)$fid); if ($fid === '' || !is_array($m) || !isset($m['cols']) || !is_array($m['cols'])) continue;
      $cols = array(); foreach (array_slice($m['cols'], 0, 60, true) as $k => $c) { $k = clean_str((string)$k, 60); $c = clean_str((string)$c, 60); if ($k !== '' && trim($c) !== '') $cols[$k] = $c; }
      if (!$cols) continue;
      $one = array('name' => clean_str(isset($m['name']) ? $m['name'] : '', 80), 'cols' => $cols);
      $ft = trim(clean_str(isset($m['tab']) ? $m['tab'] : '', 90));
      if (!empty($m['link']) && trim((string)$m['link']) !== '') {   /* this form has its own Google Sheet */
        $fr = gs_check($DATA, $m['link'], $ft, isset($m['gid']) ? $m['gid'] : null);
        if (isset($fr['error'])) fail('Form “' . $one['name'] . '”: ' . $fr['error']);
        $one += array('link' => clean_str($m['link'], 400), 'sid' => $fr['id'], 'tab' => $fr['tab'], 'tabId' => $fr['tabId'], 'title' => clean_str($fr['title'], 120));
      } elseif ($ft !== '') $one['tab'] = $ft;   /* own tab inside the main sheet */
      $h['maps'][$fid] = $one;
    }
    jwrite($hf, $h); @chmod($hf, 0600);
    if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);
    if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
    out(array('ok' => true, 'hooks' => $h));
  }
  $url = trim(isset($d['url']) ? (string)$d['url'] : '');
  if ($url !== '' && preg_match('#script\.google\.com/.*/edit#', $url)) fail('That is the editor link. Use Deploy → New deployment → Web app, and copy the "Web app URL" (it ends with /exec).');
  if ($url !== '' && (strlen($url) > 500 || !preg_match('#^https://[^\s"<>]+$#', $url))) fail('Paste the Web app URL from Apps Script (it starts with https://script.google.com/macros/s/… and ends with /exec).');
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : $ME['email'])); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for the alerts.');
  if ($url === '') { @unlink($hf); if ($IS_ADMIN) @unlink(lb_hook_file($DATA, 'admin')); out(array('ok' => true, 'hooks' => null)); }
  $h = array('url' => $url, 'email' => $em, 'notify' => !empty($d['notify']), 'autoreply' => !empty($d['autoreply']), 'subject' => clean_str(isset($d['subject']) ? $d['subject'] : '', 150), 'reply' => clean_str(isset($d['reply']) ? $d['reply'] : '', 3000), 'from' => clean_str(isset($d['from']) ? $d['from'] : '', 80), 'saved' => time());
  jwrite($hf, $h); @chmod($hf, 0600);
  if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);   /* websites made before accounts send their leads here too */
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
  out(array('ok' => true, 'hooks' => $h));
}
if ($act === 'hooktest') {
  $h = jread(lb_hook_file($DATA, $ME['uid']), array()); if (empty($h['url']) && empty($h['sid'])) fail('Connect your sheet first.');
  $tf = isset($d['form']) ? (string)$d['form'] : ''; if ($tf === '' && !empty($h['maps'])) { $ks = array_keys($h['maps']); $tf = $ks[0]; }
  $lead = array('lid' => 'TEST' . time(), 'form' => $tf !== '' && isset($h['maps'][$tf]) ? $h['maps'][$tf]['name'] : 'Test form', 'formId' => $tf, 'site' => '', 'page' => 'Test from ' . (isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'builder'), 'url' => '', 'ts' => round(microtime(true) * 1000),
    'data' => array('Name' => 'Test Lead', 'Email' => $h['email'] ? $h['email'] : 'test@example.com', 'Phone' => '9876543210', 'Message' => 'This is a test — your sheet and email alerts work'));
  if ($tf !== '' && isset($h['maps'][$tf])) { $td = array(); foreach ($h['maps'][$tf]['cols'] as $k => $c) $td[$k] = preg_match('/mail/i', $k . $c) ? ($h['email'] ? $h['email'] : 'test@example.com') : (preg_match('/phone|mobile|whats|tel/i', $k . $c) ? '9876543210' : 'Test ' . $c); $lead['data'] = $td; }
  if (!empty($h['sid'])) {
    list($url, $e) = gs_append($DATA, $h, $lead); if ($e !== '') fail($e);
    list($mailed, $e2) = lb_hook_mails($DATA, $ME['uid'], $h, $lead, $url);
    out(array('ok' => true, 'sheet' => $url, 'mailed' => $mailed, 'mailNote' => $e2));
  }
  list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, $h), true);
  if ($err !== '') fail('Could not reach the Web app: ' . $err);
  $j = json_decode($b, true);
  if (is_array($j) && !empty($j['ok'])) out(array('ok' => true, 'sheet' => isset($j['sheet']) ? $j['sheet'] : '', 'mailed' => !empty($j['mailed'])));
  if (stripos($b, 'accounts.google.com') !== false || stripos($b, 'ServiceLogin') !== false || $code === 401 || $code === 403) fail('Google asked to sign in — in Apps Script open Deploy → Manage deployments → edit → "Who has access: Anyone", then Deploy again.');
  if (is_array($j) && !empty($j['error'])) fail('The script answered: ' . $j['error']);
  if ($code >= 200 && $code < 400 && !preg_match('#script\.google#', $h['url'])) out(array('ok' => true, 'sheet' => '', 'mailed' => false, 'webhook' => true));
  fail('The Web app answered something unexpected (HTTP ' . $code . '). Paste the whole script again, then Deploy → New deployment → Web app.');
}

/* ================= admin panel =================
   admin  = email listed in /etc/launchbuilder/saas.json → sees everything
   owner  = the owner email of a white-label workspace   → sees only that workspace's accounts */
/* v162: the course owner publishes a course (learners get its link) and sees who is learning */
if ($act === 'course_pub') {
  $c = isset($d['course']) && is_array($d['course']) ? $d['course'] : null; $cid = $c ? crs_id(isset($c['id']) ? $c['id'] : '') : ''; if (!$cid) fail('Bad course');
  $f = crs_file($DATA, $cid); $old = jread($f, null); if ($old && $old['owner'] !== $ME['uid']) fail('This course belongs to another account.');
  $secs = array(); $n = 0;
  foreach (array_slice((array)(isset($c['sections']) ? $c['sections'] : array()), 0, 60) as $sec) {
    $ls = array();
    foreach (array_slice((array)(isset($sec['lessons']) ? $sec['lessons'] : array()), 0, 300) as $l) {
      $vid = preg_replace('/[^\w-]/', '', (string)(isset($l['vid']) ? $l['vid'] : '')); $list = preg_replace('/[^\w-]/', '', (string)(isset($l['list']) ? $l['list'] : '')); if (!$vid && !$list) continue;
      $ls[] = array('id' => preg_replace('/[^\w-]/', '', (string)$l['id']), 'title' => clean_str(isset($l['title']) ? $l['title'] : 'Lesson', 200), 'vid' => substr($vid, 0, 11), 'list' => substr($list, 0, 64), 'type' => (isset($l['type']) && $l['type'] === 'playlist') ? 'playlist' : 'video', 'mins' => (int)(isset($l['mins']) ? $l['mins'] : 0), 'notes' => clean_str(isset($l['notes']) ? $l['notes'] : '', 2000));
      if (++$n > 1500) break 2;
    }
    $secs[] = array('id' => preg_replace('/[^\w-]/', '', (string)(isset($sec['id']) ? $sec['id'] : 's')), 'title' => clean_str(isset($sec['title']) ? $sec['title'] : '', 160), 'lessons' => $ls);
  }
  $res = array(); foreach (array_slice((array)(isset($c['resources']) ? $c['resources'] : array()), 0, 40) as $r) { $u = clean_str(isset($r['url']) ? $r['url'] : '', 600); if (preg_match('#^https?://#i', $u)) $res[] = array('title' => clean_str(isset($r['title']) ? $r['title'] : '', 160), 'url' => $u); }
  $pubc = array('id' => $cid, 'owner' => $ME['uid'], 'by' => clean_str(isset($c['instructor']) && $c['instructor'] !== '' ? $c['instructor'] : ($ME['name'] ?: ''), 80), 'title' => clean_str(isset($c['title']) ? $c['title'] : 'Course', 160), 'desc' => clean_str(isset($c['desc']) ? $c['desc'] : '', 6000),
    'thumb' => preg_match('#^https://#i', (string)(isset($c['thumb']) ? $c['thumb'] : '')) ? clean_str($c['thumb'], 600) : '', 'level' => clean_str(isset($c['level']) ? $c['level'] : '', 40), 'language' => clean_str(isset($c['language']) ? $c['language'] : '', 40),
    'sections' => $secs, 'resources' => $res, 'cert' => !empty($c['cert']['on']), 'need' => max(50, min(100, (int)(isset($c['need']) ? $c['need'] : 90))), 'color' => preg_match('/^#[0-9a-f]{6}$/i', (string)(isset($c['color']) ? $c['color'] : '')) ? $c['color'] : '', 't' => time());
  if (!is_dir($DATA . '/courses')) @mkdir($DATA . '/courses', 0770, true);
  jwrite($f, $pubc);
  out(array('ok' => true, 'lessons' => $n));
}
if ($act === 'course_unpub') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $f = $cid ? crs_file($DATA, $cid) : ''; $old = $f ? jread($f, null) : null;
  if ($old && $old['owner'] === $ME['uid']) @unlink($f);
  out(array('ok' => true));
}
/* v164: turn a place typed in a form ("Hamirpur, HP", "Phagwara") into a real point on the map + its state.
   Uses OpenStreetMap's free Nominatim search (no API key). Their rule: max 1 lookup a second, so we cache every answer
   and look up at most 6 new places per call. */
function geo_lookup($q, $cc) {
  $u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&accept-language=en&q=' . rawurlencode($q) . ($cc ? '&countrycodes=' . $cc : '');
  $ch = curl_init($u);
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_USERAGENT => 'Crecapo-LaunchBuilder/1.0 (https://crecapo.tech)', CURLOPT_HTTPHEADER => array('Accept: application/json')));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  if ($code !== 200) return false; $j = json_decode((string)$b, true); if (!is_array($j)) return false; if (!count($j)) return null;
  $r = $j[0]; $a = isset($r['address']) ? $r['address'] : array();
  $city = ''; foreach (array('city', 'town', 'village', 'suburb', 'county', 'state_district') as $f) if (!empty($a[$f])) { $city = $a[$f]; break; }
  return array('lat' => round((float)$r['lat'], 3), 'lon' => round((float)$r['lon'], 3), 'state' => clean_str(isset($a['state']) ? $a['state'] : '', 80), 'city' => clean_str($city, 80), 'country' => clean_str(isset($a['country']) ? $a['country'] : '', 60));
}
if ($act === 'geo_places') {
  $cf = $DATA . '/geo-places.json'; $cache = jread($cf, array()); $out = array(); $new = 0; $more = false; $err = false; $fresh = array();
  foreach (array_slice((array)(isset($d['places']) ? $d['places'] : array()), 0, 80) as $q0) {
    $q = trim(preg_replace('/\s+/', ' ', clean_str((string)$q0, 120))); if (mb_strlen($q) < 3) { $out[$q] = null; continue; }
    $k = strtolower($q);
    if (isset($cache[$k]) && $cache[$k]['t'] > time() - ($cache[$k]['g'] ? 120 : 7) * 86400) { $out[$q] = $cache[$k]['g']; continue; }
    if ($new >= 6) { $more = true; continue; }
    if ($new) sleep(1); $new++;
    $g = geo_lookup($q, 'in'); if ($g === null) { sleep(1); $g = geo_lookup($q, ''); }
    if ($g === false) { $err = true; break; }
    $out[$q] = $g; $fresh[$k] = array('t' => time(), 'g' => $g);
  }
  if ($fresh) jmutate($cf, array(), function (&$c) use ($fresh) { foreach ($fresh as $k => $v) $c[$k] = $v; if (count($c) > 20000) $c = array_slice($c, -15000, null, true); });
  out(array('ok' => true, 'places' => (object)$out, 'more' => $more && !$err, 'err' => $err));
}
if ($act === 'course_learners') {
  $out = array();
  foreach (array_slice((array)(isset($d['cids']) ? $d['cids'] : array()), 0, 200) as $cid0) {
    $cid = crs_id($cid0); if (!$cid) continue; $c = jread(crs_file($DATA, $cid), null); if (!$c || $c['owner'] !== $ME['uid']) continue;
    $list = array(); foreach (jread(lrn_file($DATA, $cid), array()) as $r) $list[] = array('name' => $r['name'], 'contact' => $r['contact'], 't' => $r['t'], 'last' => $r['last'], 'lessons' => $r['lessons'] ?: (object)array(), 'done' => isset($r['done']) ? $r['done'] : 0, 'cert' => isset($r['cert']) ? $r['cert'] : '');
    $out[$cid] = $list;
  }
  out(array('ok' => true, 'learners' => (object)$out));
}
/* v158: designs shared with ME by an admin — only my own shares, never anyone else's */
if ($act === 'share_list') {
  $all = jread($DATA . '/shares.json', array()); $list = array(); $sd = $DATA . '/shares';
  foreach ($all as $r) {
    if ($r['to'] !== $ME['uid'] || !empty($r['used'])) continue;
    $snap = jread($sd . '/' . $r['snap'] . '.json', null); if (!$snap) continue;
    $first = isset($snap['pages'][0]['html']) ? $snap['pages'][0]['html'] : '';
    $list[] = array('id' => $r['id'], 'name' => $r['name'], 'type' => $r['type'], 'pages' => $r['pages'], 'from' => $r['fromName'], 't' => $r['t'], 'preview' => strlen($first) < 600000 ? $first : '');
  }
  usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
  out(array('ok' => true, 'shares' => $list));
}
if ($act === 'share_use') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $mine = null; $uid = $ME['uid'];
  $all = jread($DATA . '/shares.json', array()); if (isset($all[$id]) && $all[$id]['to'] === $uid) $mine = $all[$id];
  if (!$mine || !empty($mine['used'])) fail('This design is no longer shared with you.');
  $snap = jread($DATA . '/shares/' . $mine['snap'] . '.json', null); if (!$snap) fail('This design is no longer available — ask your admin to share it again.');
  out(array('ok' => true, 'name' => $snap['name'], 'type' => $snap['type'], 'pages' => $snap['pages']));
}
/* the copy now exists in my account → the share counts as used (the admin can no longer take it back) */
if ($act === 'share_done') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $uid = $ME['uid'];
  jmutate($DATA . '/shares.json', array(), function (&$all) use ($id, $uid) { if (isset($all[$id]) && $all[$id]['to'] === $uid && empty($all[$id]['used'])) $all[$id]['used'] = time(); });
  $a2 = jread($DATA . '/shares.json', array()); $live = array(); foreach ($a2 as $r) if (empty($r['used'])) $live[$r['snap']] = 1;
  foreach (glob($DATA . '/shares/*.json') ?: array() as $f) { if (!isset($live[basename($f, '.json')]) && filemtime($f) < time() - 60) @unlink($f); }
  out(array('ok' => true));
}
if (strpos($act, 'adm_') === 0) {
  if ($ME['role'] !== 'admin' && $ME['role'] !== 'owner') fail('Admins only.');
  $OWN_T = $ME['role'] === 'owner' ? $ME['tenant'] : null;   /* null = all workspaces */
}
function lb_counts($DATA) {
  $c = array(); $own = lb_owners($DATA); $dw = lb_downers($DATA);
  foreach ($own as $sl => $o) { if (!isset($c[$o])) $c[$o] = array('sites' => 0, 'subs' => 0, 'domains' => 0); $c[$o]['sites']++; }
  foreach ($dw as $h => $o) { $u = $o['uid']; if (!isset($c[$u])) $c[$u] = array('sites' => 0, 'subs' => 0, 'domains' => 0); $c[$u][$o['kind'] === 'sub' ? 'subs' : 'domains']++; }
  return $c;
}
/* every connected domain + free subdomain, with its account — the admin can disconnect any of them */
if ($act === 'adm_domains') {
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA); $users = jread($DATA . '/users.json', array()); $res = array();
  foreach ($map as $h => $t) {
    $uid = isset($dw[$h]['uid']) ? $dw[$h]['uid'] : 'owner'; $u = isset($users[$uid]) ? $users[$uid] : array();
    if ($OWN_T !== null && (!isset($u['tenant']) || $u['tenant'] !== $OWN_T)) continue;
    $res[] = array('host' => $h, 'target' => $t, 'kind' => isset($dw[$h]['kind']) ? $dw[$h]['kind'] : 'custom', 'uid' => $uid,
      'email' => $uid === 'owner' || $uid === '' ? 'admin (old site)' : (isset($u['email']) ? $u['email'] : $uid), 'ts' => isset($dw[$h]['ts']) ? $dw[$h]['ts'] : 0,
      'https' => @file_exists('/etc/nginx/lb-ssl/' . $h . '.conf'));
  }
  usort($res, function ($a, $b) { return $b['ts'] - $a['ts']; });
  out(array('ok' => true, 'domains' => $res));
}
if ($act === 'adm_domain_del') {
  $h = preg_replace('/^www\./', '', strtolower(trim(isset($d['host']) ? (string)$d['host'] : '')));
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (!isset($map[$h])) fail('Already disconnected.');
  if ($OWN_T !== null) { $users = jread($DATA . '/users.json', array()); $uid = isset($dw[$h]['uid']) ? $dw[$h]['uid'] : ''; if (!isset($users[$uid]['tenant']) || $users[$uid]['tenant'] !== $OWN_T) fail('Not one of your clients\' domains.'); }
  unset($map[$h]); unset($dw[$h]);
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '');
  out(array('ok' => true));
}
if ($act === 'adm_users') {
  $users = jread($DATA . '/users.json', array()); $c = lb_counts($DATA); $S = lb_saas();
  /* with the service key, also list accounts that signed up but never opened the builder since */
  $sbErr = '';
  if ($OWN_T === null && !empty($S['service_key'])) {
    $sk = $S['service_key']; $h = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
    /* v199: Supabase's account list is kept for 2 minutes — the Admin page and "Share with users" open much faster */
    $sbc = $DATA . '/sb-users-cache.json';
    if (empty($d['fresh']) && is_file($sbc) && filemtime($sbc) > time() - 120) { $code = 200; $b = (string)@file_get_contents($sbc); }
    else { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users?page=1&per_page=1000', $h, 12); if ($code === 200) { @file_put_contents($sbc . '.tmp', $b); @chmod($sbc . '.tmp', 0600); @rename($sbc . '.tmp', $sbc); } }
    $j = json_decode($b, true);
    if ($code === 200 && isset($j['users'])) foreach ($j['users'] as $su) {
      $id = $su['id']; $em = strtolower(isset($su['email']) ? $su['email'] : '');
      if (!isset($users[$id])) $users[$id] = array('email' => $em, 'name' => isset($su['user_metadata']['name']) ? $su['user_metadata']['name'] : '', 'tenant' => '', 'created' => strtotime($su['created_at']), 'never' => true);
      if (!empty($su['last_sign_in_at'])) $users[$id]['last_login'] = strtotime($su['last_sign_in_at']);
      $users[$id]['confirmed'] = !empty($su['email_confirmed_at']) || !empty($su['confirmed_at']);
    } else $sbErr = 'Supabase admin list failed (HTTP ' . $code . ') — check service_key in saas.json.';
  }
  $list = array(); $tn = lb_tenants($DATA); $now = time(); $act7 = 0;
  foreach ($users as $id => $u) {
    $t = isset($u['tenant']) ? $u['tenant'] : '';
    if ($OWN_T !== null && $t !== $OWN_T) continue;
    $k = isset($c[$id]) ? $c[$id] : array('sites' => 0, 'subs' => 0, 'domains' => 0);
    $ls = isset($u['last_seen']) ? (int)$u['last_seen'] : 0; if ($ls > $now - 7 * 86400) $act7++;
    $list[] = array('uid' => $id, 'email' => isset($u['email']) ? $u['email'] : '', 'name' => isset($u['name']) ? $u['name'] : '', 'tenant' => $t, 'access' => isset($u['access']) && is_array($u['access']) ? $u['access'] : null, 'tenantName' => $t !== '' && isset($tn[$t]) ? $tn[$t]['name'] : '',
      'created' => isset($u['created']) ? (int)$u['created'] : 0, 'last_login' => isset($u['last_login']) ? (int)$u['last_login'] : 0, 'last_seen' => $ls, 'seen' => isset($u['seen']) ? (int)$u['seen'] : 0,
      'ip' => $OWN_T === null && isset($u['ip']) ? $u['ip'] : '', 'dev' => isset($u['dev']) ? $u['dev'] : '', 'disabled' => !empty($u['disabled']), 'never' => !empty($u['never']) || !empty($u['pre']), 'confirmed' => isset($u['confirmed']) ? $u['confirmed'] : null,
      'sub_limit' => isset($u['sub_limit']) ? $u['sub_limit'] : null, 'site_limit' => isset($u['site_limit']) ? $u['site_limit'] : null, 'dom_limit' => isset($u['dom_limit']) ? $u['dom_limit'] : null, 'admin' => lb_is_admin_email(isset($u['email']) ? $u['email'] : ''),
      'wsOwner' => $t !== '' && isset($tn[$t]['owner_email']) && $tn[$t]['owner_email'] === (isset($u['email']) ? $u['email'] : '')) + $k;
  }
  usort($list, function ($a, $b) { return max($b['last_seen'], $b['last_login']) - max($a['last_seen'], $a['last_login']); });
  $tot = array('users' => count($list), 'active7' => $act7, 'sites' => array_sum(array_column($list, 'sites')), 'subs' => array_sum(array_column($list, 'subs')), 'domains' => array_sum(array_column($list, 'domains')), 'tenants' => $OWN_T === null ? count($tn) : 1);
  /* v143: every client workspace — also the ones with no accounts yet, so they show in the list too */
  $wsl = array(); if ($OWN_T === null) foreach ($tn as $tid => $tt) $wsl[] = array('id' => $tid, 'name' => isset($tt['name']) ? $tt['name'] : $tid, 'app_domain' => isset($tt['app_domain']) ? $tt['app_domain'] : '', 'owner_email' => isset($tt['owner_email']) ? $tt['owner_email'] : '', 'active' => !isset($tt['active']) || $tt['active'] !== false, 'pending' => !empty($tt['pending']));
  out(array('ok' => true, 'users' => $list, 'totals' => $tot, 'warn' => $sbErr, 'serviceKey' => !empty($S['service_key']), 'role' => $ME['role'], 'main' => lb_main_domain($DATA), 'workspaces' => $wsl));
}
if ($act === 'adm_user') {
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; $f = $DATA . '/users.json'; $LK = lb_lock($f); $users = jread($f, array());
  if (!isset($users[$id])) {
    /* v114: an account that signed up but hasn't opened the builder yet → keep its limits ready for its first login */
    $S = lb_saas(); if ($OWN_T !== null || empty($S['service_key']) || !preg_match('/^[0-9A-Za-z-]{3,64}$/', $id)) { lb_unlock($LK); fail('This account hasn\'t opened the builder yet — it can be changed after its first login.'); }
    $sk = $S['service_key']; $h = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
    list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, $h, 12); $su = json_decode($b, true);
    if ($code !== 200 || empty($su['id'])) { lb_unlock($LK); fail('Could not find this account in Supabase (HTTP ' . $code . ').'); }
    $users[$id] = array('email' => strtolower(isset($su['email']) ? $su['email'] : ''), 'name' => isset($su['user_metadata']['name']) ? $su['user_metadata']['name'] : (isset($su['user_metadata']['full_name']) ? $su['user_metadata']['full_name'] : ''), 'tenant' => '', 'created' => strtotime($su['created_at']), 'seen' => 0, 'disabled' => false, 'pre' => true, 'never' => true);
  }
  if ($OWN_T !== null && (isset($users[$id]['tenant']) ? $users[$id]['tenant'] : '') !== $OWN_T) { lb_unlock($LK); fail('Not your workspace.'); }
  if (lb_is_admin_email(isset($users[$id]['email']) ? $users[$id]['email'] : '')) { lb_unlock($LK); fail('Admin accounts can\'t be changed here.'); }
  if (isset($d['disabled'])) $users[$id]['disabled'] = (bool)$d['disabled'];
  if (array_key_exists('access', $d)) { if ($d['access'] === null) unset($users[$id]['access']); elseif (is_array($d['access'])) $users[$id]['access'] = array_values(array_intersect(lb_access_keys(), array_map('strval', $d['access']))); }
  foreach (array('sub_limit', 'site_limit', 'dom_limit') as $lk) if (array_key_exists($lk, $d)) { $v = $d[$lk]; if ($v === null || $v === '') unset($users[$id][$lk]); else $users[$id][$lk] = max(0, min(1000, (int)$v)); }
  if (isset($d['tenant']) && $OWN_T === null) { $tn = lb_tenants($DATA); $tv = (string)$d['tenant']; if ($tv !== '' && !isset($tn[$tv])) { lb_unlock($LK); fail('Unknown workspace'); } $users[$id]['tenant'] = $tv; if (!empty($users[$id]['pre'])) $users[$id]['tenant_fixed'] = true; }
  lb_w($f, $users); lb_unlock($LK);
  out(array('ok' => true));
}
/* v133: delete an account for good — its login, its saved data, and (by choice) its websites + domains */
/* v158: DESIGN SHARING — the admin gives finished designs to customer accounts. Each share is a frozen copy (snapshot) of the pages only:
   no leads, forms data, integrations, keys, domains or tracking. "Use design" makes an independent project in the customer's own account;
   the admin's original is never touched. Unused shares can be taken back. */
function sh_file($DATA) { return $DATA . '/shares.json'; }
function sh_dir($DATA) { $d = $DATA . '/shares'; if (!is_dir($d)) @mkdir($d, 0770, true); return $d; }
function sh_pages($pages) {
  $out = array();
  foreach ((array)$pages as $p) {
    if (!is_array($p) || !isset($p['html']) || trim((string)$p['html']) === '') continue;
    $f = preg_replace('/[^\w.-]/', '-', (string)(isset($p['file']) ? $p['file'] : 'index.html')); if (!preg_match('/\.html?$/i', $f)) $f .= '.html';
    $out[] = array('name' => mb_substr(trim((string)(isset($p['name']) ? $p['name'] : 'Page')) ?: 'Page', 0, 80), 'file' => $f, 'html' => (string)$p['html']);
    if (count($out) >= 25) break;
  }
  return $out;
}
function sh_gc($DATA, $all) {   /* a snapshot nobody can still use is deleted */
  $live = array(); foreach ($all as $r) if (empty($r['used'])) $live[$r['snap']] = 1;
  foreach (glob(sh_dir($DATA) . '/*.json') ?: array() as $f) { $sid = basename($f, '.json'); if (!isset($live[$sid]) && filemtime($f) < time() - 60) @unlink($f); }
}
if ($act === 'adm_share_give') {
  $users = jread($DATA . '/users.json', array()); $to = array();
  foreach ((array)(isset($d['users']) ? $d['users'] : array()) as $u) {
    $u = (string)$u; if (!isset($users[$u]) || $u === $ME['uid']) continue;
    if ($OWN_T !== null && (isset($users[$u]['tenant']) ? $users[$u]['tenant'] : '') !== $OWN_T) continue;   /* a workspace owner only reaches their own clients */
    $to[$u] = isset($users[$u]['email']) ? $users[$u]['email'] : '';
  }
  if (!$to) fail('Choose at least one customer account.');
  $projs = array(); $total = 0;
  foreach ((array)(isset($d['projects']) ? $d['projects'] : array()) as $p) {
    $pages = sh_pages(isset($p['pages']) ? $p['pages'] : array()); if (!$pages) continue;
    foreach ($pages as $pg) $total += strlen($pg['html']);
    $projs[] = array('name' => mb_substr(trim((string)(isset($p['name']) ? $p['name'] : '')) ?: 'Design', 0, 120), 'type' => (isset($p['type']) && $p['type'] === 'website') ? 'website' : 'landing', 'pages' => $pages, 'src' => mb_substr((string)(isset($p['id']) ? $p['id'] : ''), 0, 60));
  }
  if (!$projs) fail('Choose at least one design.');
  if (count($projs) > 20) fail('Share up to 20 designs at a time.');
  if ($total > 20000000) fail('These designs are too big to share at once (over 20 MB) — share fewer at a time.');
  $sd = sh_dir($DATA); $now = time(); $snaps = array();
  foreach ($projs as $p) { $sid = bin2hex(random_bytes(8)); jwrite($sd . '/' . $sid . '.json', $p); $snaps[] = array($sid, $p); }
  $made = 0; $ME2 = $ME; $T2 = $OWN_T;
  jmutate(sh_file($DATA), array(), function (&$all) use ($to, $snaps, $ME2, $T2, $now, &$made) {
    foreach ($snaps as $sn) foreach ($to as $u => $em) {
      $id = bin2hex(random_bytes(6));
      $all[$id] = array('id' => $id, 'snap' => $sn[0], 'to' => $u, 'toEmail' => $em, 'from' => $ME2['uid'], 'fromName' => $ME2['name'] ?: $ME2['email'], 'tenant' => $T2, 'name' => $sn[1]['name'], 'type' => $sn[1]['type'], 'pages' => count($sn[1]['pages']), 'src' => $sn[1]['src'], 't' => $now, 'used' => 0);
      $made++;
    }
  });
  out(array('ok' => true, 'made' => $made));
}
if ($act === 'adm_share_list') {
  $all = jread(sh_file($DATA), array()); $list = array();
  foreach ($all as $r) { if ($OWN_T !== null && (isset($r['tenant']) ? $r['tenant'] : null) !== $OWN_T) continue; $list[] = $r; }
  usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
  out(array('ok' => true, 'shares' => array_slice($list, 0, 500)));
}
if ($act === 'adm_share_revoke') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $err = ''; $T2 = $OWN_T;
  $all = jmutate(sh_file($DATA), array(), function (&$all) use ($id, $T2, &$err) {
    if (!isset($all[$id])) { $err = 'That share is already gone.'; return; }
    if ($T2 !== null && (isset($all[$id]['tenant']) ? $all[$id]['tenant'] : null) !== $T2) { $err = 'Not yours.'; return; }
    if (!empty($all[$id]['used'])) { $err = 'The customer already used this design — it is their own project now, so it can\'t be taken back.'; return; }
    unset($all[$id]);
  });
  if ($err) fail($err);
  sh_gc($DATA, jread(sh_file($DATA), array()));
  out(array('ok' => true));
}
if ($act === 'adm_user_del') { @unlink($DATA . '/sb-users-cache.json');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; $wipe = !empty($d['sites']);
  if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  if ($id === $ME['uid']) fail('You can\'t delete your own account here.');
  $f = $DATA . '/users.json'; $users = jread($f, array()); $u = isset($users[$id]) ? $users[$id] : null;
  $S = lb_saas(); $sk = !empty($S['service_key']) ? $S['service_key'] : ''; $sh = array();
  if ($sk !== '') { $sh = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $sh[] = 'Authorization: Bearer ' . $sk; }
  if (!$u && $sk !== '' && $OWN_T === null) {   /* signed up but never opened the builder */
    list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, $sh, 12); $su = json_decode($b, true);
    if ($code === 200 && !empty($su['id'])) $u = array('email' => strtolower(isset($su['email']) ? $su['email'] : ''), 'tenant' => '');
  }
  if (!$u) fail('Account not found — refresh the list.');
  if ($OWN_T !== null && (isset($u['tenant']) ? $u['tenant'] : '') !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email(isset($u['email']) ? $u['email'] : '')) fail('Admin accounts can\'t be deleted.');
  /* 1) block it at once (also covers the 10-minute login cache) */
  jmutate($DATA . '/deleted.json', array(), function (&$x) use ($id) { $x[$id] = time(); });
  /* 2) websites + domains: delete them, or hand them to the admin who deleted the account */
  $own = lb_owners($DATA); $dw = lb_downers($DATA); $map = jread($DATA . '/domains.json', array()); $ns = 0; $nd = 0;
  foreach ($own as $sl => $o) if ($o === $id) { if ($wipe) { if (valid_slug($sl)) rrmdir($SITES . '/' . $sl); unset($own[$sl]); } else $own[$sl] = $ME['uid']; $ns++; }
  foreach ($dw as $h => $o) if (isset($o['uid']) && $o['uid'] === $id) { if ($wipe) { unset($dw[$h]); unset($map[$h]); } else $dw[$h]['uid'] = $ME['uid']; $nd++; }
  lb_w($DATA . '/owners.json', $own); jwrite($DATA . '/downers.json', $dw);
  if ($wipe && $nd) { jwrite($DATA . '/domains.json', $map); if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : ''); }
  /* 3) saved data on this server */
  rrmdir(kv_dir($DATA, $id));
  /* 4) the login + cloud data in Supabase (needs the secret key) */
  $sb = 'skipped';
  if ($sk !== '') {
    $base = rtrim($S['supabase_url'], '/');
    $c = curl_init($base . '/rest/v1/lb_user_data?user_id=eq.' . rawurlencode($id)); curl_setopt_array($c, array(CURLOPT_CUSTOMREQUEST => 'DELETE', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $sh)); curl_exec($c); curl_close($c);
    $c = curl_init($base . '/auth/v1/admin/users/' . rawurlencode($id)); curl_setopt_array($c, array(CURLOPT_CUSTOMREQUEST => 'DELETE', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $sh));
    curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
    $sb = ($code >= 200 && $code < 300) || $code === 404 ? 'deleted' : 'failed';
  }
  $LK = lb_lock($f); $users = jread($f, array()); unset($users[$id]); lb_w($f, $users); lb_unlock($LK);
  out(array('ok' => true, 'sites' => $ns, 'domains' => $nd, 'wiped' => $wipe, 'login' => $sb));
}
/* v199: set a NEW password for an account. Existing passwords can't be shown (Supabase keeps only a scrambled hash).
   Super admin: any non-admin account · workspace owner: accounts in their own workspace. Every change is logged. */
if ($act === 'adm_set_pw') {
  $S = lb_saas(); if (empty($S['service_key'])) fail('Setting a password needs the Supabase secret key — run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  on the VPS and paste it when asked.');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  $pw = isset($d['pw']) ? (string)$d['pw'] : ''; if (strlen($pw) < 8 || strlen($pw) > 72) fail('Use 8 to 72 characters.');
  $users = jread($DATA . '/users.json', array()); $u = isset($users[$id]) ? $users[$id] : null;
  if (!$u && $OWN_T === null) { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, sb_admin_headers($S), 12); $su = json_decode($b, true); if ($code === 200 && !empty($su['email'])) $u = array('email' => strtolower($su['email']), 'tenant' => ''); }
  if (!$u || empty($u['email'])) fail('Account not found — refresh the list.');
  $tid = isset($u['tenant']) ? $u['tenant'] : '';
  if ($OWN_T !== null && $tid !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email($u['email'])) fail('Admin passwords can only be changed by that admin (Forgot password?).');
  if ($id === $ME['uid']) fail('Change your own password in Settings.');
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . rawurlencode($id));
  curl_setopt_array($c, array(CURLOPT_CUSTOMREQUEST => 'PUT', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => sb_admin_headers($S), CURLOPT_POSTFIELDS => json_encode(array('password' => $pw))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code >= 300) fail('Supabase did not accept the new password: ' . (isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : 'HTTP ' . $code)));
  @file_put_contents($DATA . '/set-pw.log', date('c') . "\t" . $ME['email'] . "\t" . $u['email'] . "\t" . lb_ip() . "\n", FILE_APPEND | LOCK_EX);
  out(array('ok' => true));
}
/* v134: admin "Login" — open any account in a new tab to see exactly what they see (a one-time Supabase login link) */
if ($act === 'adm_login_as') {
  $S = lb_saas(); if (empty($S['service_key'])) fail('“Login as” needs the Supabase secret key — run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  on the VPS and paste it when asked.');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  if ($id === $ME['uid']) fail('That is you.');
  $users = jread($DATA . '/users.json', array()); $u = isset($users[$id]) ? $users[$id] : null;
  if (!$u && $OWN_T === null) { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, sb_admin_headers($S), 12); $su = json_decode($b, true); if ($code === 200 && !empty($su['email'])) $u = array('email' => strtolower($su['email']), 'tenant' => ''); }
  if (!$u || empty($u['email'])) fail('Account not found — refresh the list.');
  $tid = isset($u['tenant']) ? $u['tenant'] : '';
  if ($OWN_T !== null && $tid !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email($u['email'])) fail('Admin accounts can\'t be opened this way.');
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/generate_link');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => sb_admin_headers($S), CURLOPT_POSTFIELDS => json_encode(array('type' => 'magiclink', 'email' => $u['email']))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  $hash = isset($j['hashed_token']) ? $j['hashed_token'] : (isset($j['properties']['hashed_token']) ? $j['properties']['hashed_token'] : '');
  if ($code >= 300 || !is_string($hash) || $hash === '') fail('Supabase could not make a login link (HTTP ' . $code . ').');
  $tn = lb_tenants($DATA); $host = $tid !== '' && !empty($tn[$tid]['app_domain']) ? $tn[$tid]['app_domain'] : '';
  @file_put_contents($DATA . '/login-as.log', date('c') . "\t" . $ME['email'] . "\t" . $u['email'] . "\t" . lb_ip() . "\n", FILE_APPEND | LOCK_EX);
  out(array('ok' => true, 'token' => $hash, 'host' => $host, 'email' => $u['email']));
}
/* v134: the public partner link settings */
if ($act === 'adm_partner') {
  if ($OWN_T !== null) fail('Admins only.');
  $P = partner_cfg($DATA);
  if (!empty($d['save']) && isset($d['set']) && is_array($d['set'])) {
    foreach (array('on', 'approve', 'public') as $k) if (isset($d['set'][$k])) $P[$k] = (bool)$d['set'][$k];
    foreach (array('max_users', 'site_limit', 'dom_limit', 'sub_limit') as $k) if (array_key_exists($k, $d['set'])) { $v = $d['set'][$k]; $P[$k] = $v === '' || $v === null ? '' : max(0, min(100000, (int)$v)); }
    jwrite($DATA . '/partner.json', $P);
  }
  out(array('ok' => true, 'partner' => $P, 'serviceKey' => !empty(lb_saas()['service_key'])));
}
/* v135: one-time invite links */
if ($act === 'adm_invites' || $act === 'adm_invite_new' || $act === 'adm_invite_del') {
  if ($OWN_T !== null) fail('Admins only.');
  $IVF = $DATA . '/invites.json'; $LK = lb_lock($IVF); $all = jread($IVF, array()); $made = '';
  if ($act === 'adm_invite_new') {
    $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) { lb_unlock($LK); fail('That email doesn\'t look right — or leave it empty.'); }
    $days = max(1, min(90, (int)(isset($d['days']) ? $d['days'] : 7)));
    $made = bin2hex(random_bytes(12));
    $all[$made] = array('note' => trim(clean_str(isset($d['note']) ? $d['note'] : '', 80)), 'email' => $em, 'created' => time(), 'expires' => time() + $days * 86400, 'by' => $ME['email']);
    jwrite($IVF, $all);
  }
  if ($act === 'adm_invite_del') { $c = invite_code($d); if ($c !== '' && isset($all[$c])) { unset($all[$c]); jwrite($IVF, $all); } }
  lb_unlock($LK);
  $list = array(); foreach ($all as $c => $v) $list[] = array('code' => $c, 'state' => invite_state($v)) + $v;
  usort($list, function ($a, $b) { return $b['created'] - $a['created']; });
  out(array('ok' => true, 'invites' => $list, 'made' => $made, 'serviceKey' => !empty(lb_saas()['service_key'])));
}
/* create a login for a client (email + password) — needs the Supabase secret key in saas.json */
if ($act === 'adm_create_user') { @unlink($DATA . '/sb-users-cache.json');
  $S = lb_saas(); if (empty($S['service_key'])) fail('To create logins here, add the Supabase secret key: on the VPS run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  again and paste it when asked. (Or ask the client to sign up themselves on the builder address.)');
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : ''); $nm = clean_str(isset($d['name']) ? $d['name'] : '', 80);
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email.'); if (strlen($pw) < 8) fail('Password: at least 8 characters.');
  $tid = $OWN_T !== null ? $OWN_T : (string)(isset($d['tenant']) ? $d['tenant'] : ''); $tn = lb_tenants($DATA);
  if ($tid !== '' && !isset($tn[$tid])) fail('Unknown workspace.');
  $users = jread($DATA . '/users.json', array());
  if ($tid !== '' && !empty($tn[$tid]['max_users'])) { $c = 0; foreach ($users as $u) if (isset($u['tenant']) && $u['tenant'] === $tid) $c++; if ($c >= (int)$tn[$tid]['max_users']) fail('This workspace has reached its account limit (' . $tn[$tid]['max_users'] . ').'); }
  $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm)))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code >= 300 || empty($j['id'])) { $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : (isset($j['error_description']) ? $j['error_description'] : 'HTTP ' . $code)); fail(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists.' : 'Supabase: ' . $m); }
  $r = array('email' => $em, 'name' => $nm, 'tenant' => $tid, 'created' => time(), 'first_seen' => 0, 'seen' => 0, 'disabled' => false, 'by' => $ME['email']);
  foreach (array('sub_limit', 'site_limit', 'dom_limit') as $lk) if (isset($d[$lk]) && $d[$lk] !== '' && $d[$lk] !== null) $r[$lk] = max(0, min(1000, (int)$d[$lk]));
  $LK = lb_lock($DATA . '/users.json'); $users = jread($DATA . '/users.json', array()); $users[$j['id']] = $r; lb_w($DATA . '/users.json', $users); lb_unlock($LK);
  $where = $tid !== '' && !empty($tn[$tid]['app_domain']) ? $tn[$tid]['app_domain'] : lb_main_domain($DATA);
  out(array('ok' => true, 'uid' => $j['id'], 'login' => 'https://' . $where));
}
if ($act === 'adm_tenants') {
  $tn = lb_tenants($DATA); $users = jread($DATA . '/users.json', array()); $res = array();
  foreach ($tn as $id => $t) {
    if ($OWN_T !== null && $id !== $OWN_T) continue;
    $n = 0; foreach ($users as $u) if (isset($u['tenant']) && $u['tenant'] === $id) $n++;
    $res[] = array_merge(array('id' => $id, 'users' => $n, 'https' => !empty($t['app_domain']) && @file_exists('/etc/nginx/lb-ssl/' . $t['app_domain'] . '.conf')), $t);
  }
  out(array('ok' => true, 'tenants' => $res, 'ip' => vps_info()['ip'], 'main' => lb_main_domain($DATA)));
}
if ($act === 'adm_tenant_save') {
  $tn = lb_tenants($DATA); $in = isset($d['tenant']) && is_array($d['tenant']) ? $d['tenant'] : array();
  $id = isset($in['id']) ? preg_replace('/[^a-z0-9-]/', '', strtolower((string)$in['id'])) : '';
  $isNew = $id === '' || !isset($tn[$id]);
  if ($OWN_T !== null && ($isNew || $id !== $OWN_T)) fail('Only the admin can add workspaces.');
  $cur = $isNew ? array('created' => time(), 'active' => true) : $tn[$id];
  $str = function ($k, $max) use ($in, &$cur) { if (isset($in[$k])) $cur[$k] = trim(clean_str($in[$k], $max)); };
  $str('product', 60); $str('support_email', 120); $str('whatsapp', 20);
  if (isset($in['logo'])) {
    /* logo = an https:// link, or an uploaded picture (the builder shrinks it to a small PNG first) */
    $lg = trim((string)$in['logo']); $okL = $lg === '' || (strlen($lg) <= 600 && preg_match('#^https://[^\s"<>]+$#', $lg));
    if (!$okL && preg_match('#^data:image/(png|jpeg|webp|gif);base64,#', $lg, $mm)) { $raw = base64_decode(substr($lg, strlen($mm[0])), true); $okL = $raw !== false && strlen($raw) > 20 && strlen($raw) <= 400000 && @getimagesizefromstring($raw) !== false; }
    if (!$okL) fail('Logo: that picture could not be used — try another image, or paste an https:// image link.');
    $cur['logo'] = $lg;
  }
  foreach (array('color', 'color2') as $ck) if (isset($in[$ck])) { $cv = trim((string)$in[$ck]); if ($cv !== '' && !preg_match('/^#[0-9a-fA-F]{6}$/', $cv)) fail('Colors must look like #f5b301'); $cur[$ck] = $cv; }
  if ($OWN_T === null) {   /* admin-only fields */
    $str('name', 80); if (empty($cur['name'])) fail('Give the workspace a name.');
    foreach (array('app_domain', 'sites_domain') as $dk) if (isset($in[$dk])) {
      $v = strtolower(preg_replace('#^https?://|/.*$#', '', trim((string)$in[$dk]))); $v = preg_replace('/^(\*\.|www\.)/', '', $v);
      if ($v !== '' && !lb_valid_domain($v)) fail(($dk === 'app_domain' ? 'Builder address' : 'Subdomain domain') . ': type a domain like app.abc.com');
      $mn = lb_main_domain($DATA);
      if ($v !== '' && $mn !== '' && ($v === $mn || substr($v, -strlen('.' . $mn)) === '.' . $mn)) fail(($dk === 'app_domain' ? 'Builder address' : 'Subdomain domain') . ': use the client\'s own domain (like app.theirbrand.com), not ' . $mn . '.');
      foreach ($tn as $oid => $ot) if ($oid !== $id && $v !== '' && ((isset($ot['app_domain']) && $ot['app_domain'] === $v) || (isset($ot['sites_domain']) && $ot['sites_domain'] === $v))) fail($v . ' is already used by workspace "' . $ot['name'] . '".');
      $cur[$dk] = $v;
    }
    if (empty($cur['app_domain'])) fail('Builder address is needed (for example app.abc.com).');
    /* the builder address must be a free address: not one that already shows a website */
    $dm0 = jread($DATA . '/domains.json', array());
    if (isset($dm0[$cur['app_domain']])) fail($cur['app_domain'] . ' already shows a website. Use a new address for the builder, like app.' . $cur['app_domain'] . ' (add an A record "app" → your server IP).');
    if (isset($in['owner_email'])) $cur['owner_email'] = strtolower(trim(clean_str($in['owner_email'], 120)));
    if (!empty($cur['owner_email']) && lb_is_admin_email($cur['owner_email'])) fail('That is your admin email. Use the client\'s own email — they create their account with it on their address.');
    foreach (array('max_users', 'sub_limit', 'site_limit', 'dom_limit') as $nk) if (array_key_exists($nk, $in)) $cur[$nk] = $in[$nk] === '' || $in[$nk] === null ? '' : max(0, min(100000, (int)$in[$nk]));
    if (isset($in['active'])) { $cur['active'] = (bool)$in['active']; if ($cur['active']) unset($cur['pending']); }
    if (isset($in['note'])) $cur['note'] = clean_str($in['note'], 500);
    if ($isNew) { $id = preg_replace('/[^a-z0-9-]+/', '-', strtolower($cur['name'])); $id = trim($id, '-') ?: 'ws'; $b0 = $id; $i = 2; while (isset($tn[$id])) $id = $b0 . '-' . $i++; }
  }
  $cur['updated'] = time(); $tn[$id] = $cur; lb_w($DATA . '/tenants.json', $tn);
  out(array('ok' => true, 'id' => $id, 'tenant' => $cur));
}
if ($act === 'adm_tenant_del') {
  if ($OWN_T !== null) fail('Admins only.');
  $tn = lb_tenants($DATA); $id = isset($d['id']) ? (string)$d['id'] : '';
  if (!isset($tn[$id])) fail('Workspace not found.');
  foreach (jread($DATA . '/users.json', array()) as $u) if (isset($u['tenant']) && $u['tenant'] === $id) fail('This workspace still has accounts. Pause it instead (switch "Active" off).');
  unset($tn[$id]); lb_w($DATA . '/tenants.json', $tn); out(array('ok' => true));
}
/* DNS check for a white-label workspace: builder address + wildcard for its subdomains */
if ($act === 'adm_tenant_check') {
  $tn = lb_tenants($DATA); $id = isset($d['id']) ? (string)$d['id'] : '';
  if (!isset($tn[$id]) || ($OWN_T !== null && $id !== $OWN_T)) fail('Workspace not found.');
  $t = $tn[$id]; $ip = vps_info()['ip'];
  $res = function ($h) { $a = @gethostbynamel($h); return $a ? array_values(array_unique($a)) : array(); };
  $app = !empty($t['app_domain']) ? $res($t['app_domain']) : array();
  $probe = !empty($t['sites_domain']) ? 'lbcheck' . mt_rand(1000, 9999) . '.' . $t['sites_domain'] : '';
  $wild = $probe ? $res($probe) : array();
  $opens = 0; if ($app && in_array($ip, $app, true)) { list($opens) = lb_get('http://' . $t['app_domain'] . '/lb-server.php?action=info'); }
  out(array('ok' => true, 'ip' => $ip, 'app' => $app, 'app_ok' => in_array($ip, $app, true), 'app_opens' => $opens,
    'app_https' => !empty($t['app_domain']) && @file_exists('/etc/nginx/lb-ssl/' . $t['app_domain'] . '.conf'), 'wild' => $wild, 'wild_ok' => $probe !== '' && in_array($ip, $wild, true)));
}

fail('Unknown action');
<?php
// LaunchBuilder server v20 — accounts (each login sees only its own sites, leads and domains), admin panel, Google Sheets by link + email by password (lb-connect.php),
// white-label workspaces and free subdomains (name.crecapo.tech, 5 per account). Needs lb-accounts.php next to it.
// • Publishes your pages to a public link:  https://your-site/sites/<name>/
// • Collects form submissions from live sites into your CRM
// • Routes your own domains to a published site
// Put this file in the same folder as the builder (public_html). It creates /sites and /lb-data automatically.
/* v161: some servers don't have PHP's "mbstring" module — these stand-ins keep everything working without it (Hindi / emoji safe) */
if (!function_exists('mb_strlen')) { function mb_strlen($s, $e = null) { $n = preg_match_all('/./us', (string)$s); return $n === false ? strlen((string)$s) : $n; } }
if (!function_exists('mb_substr')) { function mb_substr($s, $start, $len = null, $e = null) { $s = (string)$s; if (!preg_match_all('/./us', $s, $m)) return $len === null ? substr($s, $start) : substr($s, $start, $len); return implode('', $len === null ? array_slice($m[0], $start) : array_slice($m[0], $start, $len)); } }

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;
/* v17: the answer is ALWAYS clean JSON — PHP warnings never mix into it (they go to lb-data/php-errors.log),
   and a crash comes back as a readable error instead of an empty page */
@ini_set('display_errors', '0'); ob_start();
set_error_handler(function ($no, $msg, $file, $line) { if (!(error_reporting() & $no)) return false; /* @-silenced */ @file_put_contents(__DIR__ . '/lb-data/php-errors.log', date('c') . " [$no] $msg (" . basename($file) . ":$line)\n", FILE_APPEND); return true; });
register_shutdown_function(function () {
  $e = error_get_last();
  if ($e && in_array($e['type'], array(E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR), true)) {
    while (ob_get_level()) ob_end_clean();
    if (!headers_sent()) { http_response_code(200); header('Content-Type: application/json; charset=utf-8'); }
    @file_put_contents(__DIR__ . '/lb-data/php-errors.log', date('c') . ' FATAL ' . $e['message'] . ' (' . basename($e['file']) . ':' . $e['line'] . ")\n", FILE_APPEND);
    echo json_encode(array('ok' => false, 'error' => 'Server error: ' . $e['message'] . ' (' . basename($e['file']) . ' line ' . $e['line'] . ')'));
  }
});
if (!file_exists(__DIR__ . '/lb-accounts.php')) { echo json_encode(array('ok' => false, 'error' => 'lb-accounts.php is missing next to lb-server.php — push all files to GitHub and run lb-deploy again.')); exit; }
require_once __DIR__ . '/lb-accounts.php';
if (!file_exists(__DIR__ . '/lb-connect.php')) { echo json_encode(array('ok' => false, 'error' => 'lb-connect.php is missing next to lb-server.php — push all files to GitHub and run lb-deploy again.')); exit; }
require_once __DIR__ . '/lb-connect.php';

$ROOT  = __DIR__;
$DATA  = $ROOT . '/lb-data';
$SITES = $ROOT . '/sites';
@ini_set('memory_limit', '512M');
if (!is_dir($DATA))  @mkdir($DATA, 0755, true);
if (!is_dir($SITES)) @mkdir($SITES, 0755, true);
if (!file_exists($DATA . '/.htaccess')) @file_put_contents($DATA . '/.htaccess', "Require all denied\nDeny from all\n");
if (!file_exists($DATA . '/index.html')) @file_put_contents($DATA . '/index.html', '');

function out($a)  { while (ob_get_level()) ob_end_clean(); $j = json_encode($a, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0) | JSON_PARTIAL_OUTPUT_ON_ERROR); echo $j === false ? '{"ok":false,"error":"Could not encode the answer"}' : $j; exit; }
function fail($m) { out(array('ok' => false, 'error' => $m)); }
function jread($f, $def) { if (!file_exists($f)) return $def; $j = json_decode((string)@file_get_contents($f), true); return is_array($j) ? $j : $def; }
function jwrite($f, $v) {
  /* v114: write a temp file, then swap it in — a reader never sees a half-written (empty) file, so data can't be wiped */
  $j = json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | (defined('JSON_INVALID_UTF8_SUBSTITUTE') ? JSON_INVALID_UTF8_SUBSTITUTE : 0));
  if ($j === false) return false;
  $tmp = $f . '.tmp' . bin2hex(random_bytes(4));
  if (@file_put_contents($tmp, $j) === false) { @unlink($tmp); return false; }
  @chmod($tmp, file_exists($f) ? (fileperms($f) & 0777) : 0644);
  if (!@rename($tmp, $f)) { @unlink($tmp); return false; }
  return true;
}
/* read → change → save while holding a lock, so two requests at the same time can't overwrite each other */
function jmutate($f, $def, $fn) {
  $lk = @fopen($f . '.lock', 'c'); if ($lk) flock($lk, LOCK_EX);
  $v = jread($f, $def); $r = $fn($v); jwrite($f, $v);
  if ($lk) { flock($lk, LOCK_UN); fclose($lk); }
  return $r;
}
function rrmdir($d) {
  if (!is_dir($d)) return;
  foreach (scandir($d) as $x) { if ($x === '.' || $x === '..') continue; $p = $d . '/' . $x; if (is_dir($p)) rrmdir($p); else @unlink($p); }
  @rmdir($d);
}
/* Hostinger serves sites through a CDN / load balancer, so the address PHP sees is NOT the
   website's DNS address and changes between requests. Never guess it — the user copies it from hPanel. */
/* VPS mode: no hPanel — customers only add a DNS record */
function vps_info() {
  /* LaunchBuilder runs on its own VPS: customers only add DNS records. The setup script saves the public IP in lb-data/vps.json. */
  $v = @json_decode((string)@file_get_contents(__DIR__ . '/lb-data/vps.json'), true); if (!is_array($v)) $v = array();
  $ip = !empty($v['ip']) ? $v['ip'] : '';
  if ($ip === '') { $a = isset($_SERVER['SERVER_ADDR']) ? $_SERVER['SERVER_ADDR'] : ''; if (filter_var($a, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) $ip = $a; }
  if ($ip === '') { $h = preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''); $g = $h ? @gethostbyname($h) : ''; if ($g && $g !== $h) $ip = $g; }
  return array('vps' => true, 'ip' => $ip, 'builder' => !empty($v['domain']) ? $v['domain'] : preg_replace('/:\d+$/', '', isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''), 'ssl' => !empty($v['ssl']));
}
function server_ips() { $v = vps_info(); return array('ip' => $v['ip'], 'ip6' => ''); }
/* ---------- "Add website" mode: each domain is its own Hostinger website; we copy the published site into its folder ---------- */
function domain_folder($domain) {
  $base = dirname(dirname(__DIR__));            // /home/uXXXX/domains
  foreach (array($base . '/' . $domain . '/public_html', $base . '/www.' . $domain . '/public_html') as $c) if (@is_dir($c)) return $c;
  return '';
}
function copy_dir($src, $dst) {
  if (!is_dir($dst)) @mkdir($dst, 0755, true);
  foreach (scandir($src) as $x) { if ($x === '.' || $x === '..') continue; $a = $src . '/' . $x; $b = $dst . '/' . $x; if (is_dir($a)) copy_dir($a, $b); else @copy($a, $b); }
}
function deploy_to($domain, $target, $SITES) {
  $parts = explode('/', $target, 2); $slug = $parts[0]; $pg = isset($parts[1]) ? $parts[1] : '';
  $src = $SITES . '/' . $slug;
  if (!is_dir($src)) return 'Publish this website first, then connect the domain.';
  $dst = domain_folder($domain);
  if ($dst === '') return 'nofolder';
  if (@realpath($dst) === @realpath(__DIR__)) return 'This domain opens the builder itself. Use another domain for your website.';
  if (!file_exists($dst . '/lb-site.txt') && (file_exists($dst . '/wp-config.php') || file_exists($dst . '/index.php'))) return 'That Hostinger website already has another site in it (WordPress or PHP). Delete those files in File Manager first, or use an empty website.';
  if (!is_writable($dst)) return 'Hostinger did not allow writing to this domain\'s folder. In File Manager set its public_html permission to 755.';
  if (file_exists($dst . '/default.php')) @rename($dst . '/default.php', $dst . '/default.php.bak');
  copy_dir($src, $dst);
  if ($pg !== '' && file_exists($src . '/' . $pg)) @copy($src . '/' . $pg, $dst . '/index.html');
  @file_put_contents($dst . '/lb-site.txt', $target);
  return '';
}
function lb_get($url) {
  if (function_exists('curl_init')) {
    $c = curl_init($url);
    curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    $body = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
    return array($code, $body === false ? '' : (string)$body, $err);
  }
  $ctx = stream_context_create(array('http' => array('timeout' => 10, 'ignore_errors' => true), 'ssl' => array('verify_peer' => false, 'verify_peer_name' => false)));
  $body = @file_get_contents($url, false, $ctx); $code = 0;
  if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $code = (int)$m[1];
  return array($code, $body === false ? '' : (string)$body, '');
}
/* ---------- routing rules (.htaccess) for custom domains + automatic subdomains ---------- */
function write_rules($ROOT, $SITES, $prefix, $map, $sub) {
  $host = isset($_SERVER['HTTP_HOST']) ? preg_replace('/:\d+$/', '', strtolower($_SERVER['HTTP_HOST'])) : '';
  $block = "# BEGIN LaunchBuilder domains\n<IfModule mod_rewrite.c>\nRewriteEngine On\n";
  foreach ($map as $dm => $sl) {
    $parts = explode('/', $sl, 2); $site = $parts[0]; $pg = isset($parts[1]) ? $parts[1] : '';
    $hc = 'RewriteCond %{HTTP_HOST} ^(www\.)?' . preg_quote($dm, '/') . "$ [NC]\n";
    if ($pg !== '') $block .= $hc . 'RewriteRule ^$ ' . $prefix . '/sites/' . $site . '/' . $pg . " [L]\n";
    $block .= $hc . 'RewriteCond %{REQUEST_URI} !^' . $prefix . "/sites/\n";
    $block .= 'RewriteRule ^(.*)$ ' . $prefix . '/sites/' . $site . "/$1 [L]\n";
  }
  if ($sub !== '') {   /* anything.SUB  →  sites/anything/  (wildcard pointing at public_html) */
    $block .= 'RewriteCond %{REQUEST_URI} !^' . $prefix . "/sites/\n";
    $block .= "RewriteCond %{HTTP_HOST} !^(www|app|admin|builder|mail|webmail|cpanel|ftp)\\. [NC]\n";
    if ($host !== '') $block .= 'RewriteCond %{HTTP_HOST} !^' . preg_quote($host, '/') . "$ [NC]\n";
    $block .= 'RewriteCond %{HTTP_HOST} ^([a-z0-9-]+)\.' . preg_quote($sub, '/') . "$ [NC]\n";
    $block .= 'RewriteRule ^(.*)$ ' . $prefix . "/sites/%1/$1 [L]\n";
  }
  $block .= "</IfModule>\n# END LaunchBuilder domains\n";
  $ht = $ROOT . '/.htaccess';
  $old = file_exists($ht) ? (string)file_get_contents($ht) : '';
  $old = preg_replace('/# BEGIN LaunchBuilder domains.*?# END LaunchBuilder domains\n?/s', '', $old);
  if (@file_put_contents($ht, $block . $old) === false) return 'Could not update .htaccess — check permissions.';
  /* same idea when the wildcard subdomain's folder is public_html/sites */
  $sht = $SITES . '/.htaccess';
  $sold = file_exists($sht) ? (string)file_get_contents($sht) : '';
  $sold = preg_replace('/# BEGIN LaunchBuilder subdomains.*?# END LaunchBuilder subdomains\n?/s', '', $sold);
  $sblock = $sub === '' ? '' : "# BEGIN LaunchBuilder subdomains\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{ENV:REDIRECT_STATUS} ^$\nRewriteCond %{HTTP_HOST} ^([a-z0-9-]+)\." . preg_quote($sub, '/') . "$ [NC]\nRewriteRule ^(.*)$ %1/$1 [L]\n</IfModule>\n# END LaunchBuilder subdomains\n";
  @file_put_contents($sht, $sblock . $sold);
  return '';
}
function clean_str($v, $max) { $v = is_scalar($v) ? (string)$v : ''; return function_exists('mb_substr') ? mb_substr($v, 0, $max) : substr($v, 0, $max); }

$https  = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
$prefix = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
$BASE   = ($https ? 'https' : 'http') . '://' . $_SERVER['HTTP_HOST'] . $prefix;

$raw = file_get_contents('php://input');
$d = json_decode($raw ? $raw : '{}', true);
if (!is_array($d)) $d = array();
$act = isset($d['action']) ? $d['action'] : (isset($_GET['action']) ? $_GET['action'] : 'info');
$cfg = jread($DATA . '/config.json', array());
/* Lead API for outside apps (GET ?api=…, key-authenticated) */
if (isset($_GET['api'])) { if (!file_exists(__DIR__ . '/lb-api.php')) { http_response_code(503); echo '{"ok":false,"error":"lb-api.php is missing"}'; exit; } require __DIR__ . '/lb-api.php'; }

/* ---------------- public actions (used by your live websites) ---------------- */
/* v169: fonts saved from a cloned website — served with CORS so pages on any domain (and the sandboxed /sites/) can use them */
if ($act === 'font') {
  $f = isset($_GET['f']) ? (string)$_GET['f'] : '';
  if (!preg_match('#^([a-f0-9]{16})/c/([a-f0-9]{24})\.(woff2|woff|ttf|otf)$#', $f, $m) || !is_file($SITES . '/_u/' . $f)) { http_response_code(404); exit; }
  while (ob_get_level()) ob_end_clean();
  $mt = array('woff2' => 'font/woff2', 'woff' => 'font/woff', 'ttf' => 'font/ttf', 'otf' => 'font/otf');
  header('Content-Type: ' . $mt[$m[3]]); header('Cache-Control: public, max-age=31536000, immutable'); header('Access-Control-Allow-Origin: *');
  header('Content-Length: ' . filesize($SITES . '/_u/' . $f)); readfile($SITES . '/_u/' . $f); exit;
}
/* v193: SITE TEMPLATES — imported by the super admin, shown to every account in Templates (anyone can read, only the admin can add) */
function gtpl_dir($DATA) { $d = $DATA . '/gtpl'; if (!is_dir($d)) @mkdir($d, 0755, true); return $d; }
function gtpl_key($k) { $k = (string)$k; return preg_match('/^g-[a-z0-9-]{3,70}$/', $k) ? $k : ''; }
if ($act === 'gtpl_list') { header('Cache-Control: no-cache'); out(array('ok' => true, 'list' => jread(gtpl_dir($DATA) . '/index.json', array()), 'hidden' => jread(gtpl_dir($DATA) . '/hidden.json', array()))); }
if ($act === 'gtpl_file') {
  $k = gtpl_key(isset($_GET['k']) ? $_GET['k'] : ''); $p = isset($_GET['p']) ? (string)$_GET['p'] : 'html'; $dir = gtpl_dir($DATA);
  if ($k === '') { http_response_code(404); exit; }
  while (ob_get_level()) ob_end_clean();
  if ($p === 'html') { $f = $dir . '/' . $k . '.html'; if (!is_file($f)) { http_response_code(404); exit; } header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: public, max-age=300'); readfile($f); exit; }
  $f = $dir . '/' . $k . '.img'; if (!is_file($f)) { http_response_code(404); exit; }
  $m = jread($dir . '/' . $k . '.meta.json', array('mime' => 'image/jpeg'));
  header('Content-Type: ' . (preg_match('#^image/(jpeg|png|webp)$#', $m['mime']) ? $m['mime'] : 'image/jpeg')); header('Cache-Control: public, max-age=300'); readfile($f); exit;
}
/* v199: roughly where the caller is (state) — used by "Test this form" so test entries also show a place */
if ($act === 'geo_me') { $g = lb_geo($DATA, isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : ''); out(array('ok' => true, 'geo' => $g)); }
if ($act === 'info') out(array('ok' => true, 'app' => 'launchbuilder', 'version' => 20, 'accounts' => (bool)lb_saas(), 'http' => extension_loaded('curl') ? 'curl' : 'php', 'configured' => !empty($cfg['key']), 'sitesDomain' => isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '') + vps_info());

/* ---------- Google Sheets + email alerts (one Apps Script web app per account) ---------- */
function lb_hook_file($DATA, $uid) { $d = $DATA . '/hooks'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'u:' . $uid), 0, 24) . '.json'; }
function lb_lead_owner($lead, $DATA) {
  $own = jread($DATA . '/owners.json', array()); $fo = jread($DATA . '/formowners.json', array()); $u = '';
  if (!empty($lead['site'])) $u = isset($own[$lead['site']]) ? $own[$lead['site']] : 'owner';   /* a site made before accounts → the admin */
  if ($u === '' && !empty($lead['formId']) && isset($fo[$lead['formId']])) $u = $fo[$lead['formId']];
  return $u === 'owner' ? 'admin' : $u;
}
function lb_hook_post($url, $payload, $follow) {
  $c = curl_init($url);
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $follow ? 25 : 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_FOLLOWLOCATION => $follow, CURLOPT_MAXREDIRS => 4,
    CURLOPT_HTTPHEADER => array('Content-Type: application/json'), CURLOPT_POSTFIELDS => json_encode($payload)));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
  return array($code, (string)$b, $err);
}
function lb_hook_payload($lead, $h) {
  return array('lead' => $lead, 'options' => array('notify' => !empty($h['notify']) ? $h['email'] : '', 'autoreply' => !empty($h['autoreply']), 'subject' => isset($h['subject']) ? $h['subject'] : '', 'reply' => isset($h['reply']) ? $h['reply'] : '', 'from' => isset($h['from']) ? $h['from'] : ''));
}
/* sheet connected with a link → new-lead alert + thank-you email go out from the user's connected mailbox */
function lb_hook_mails($DATA, $u, $h, $lead, $sheetUrl) {
  $m = jread(mail_file($DATA, $u), array()); if (empty($m['enc'])) return array(false, (!empty($h['notify']) || !empty($h['autoreply'])) ? 'connect your email (Integrations → Email automation) to get email alerts' : '');
  $name = mail_lead_get($lead, '/^(name|full.?name|your.?name)$/i'); if ($name === '') $name = mail_lead_get($lead, '/name/i');
  $em = mail_lead_get($lead, '/e-?mail/i'); $sent = false; $err = '';
  $pg = isset($lead['page']) && $lead['page'] !== '' ? $lead['page'] : (isset($lead['url']) ? $lead['url'] : '');
  if (!empty($h['notify']) && !empty($h['email'])) {
    $err = mail_send_as($DATA, $u, $h['email'], 'New lead: ' . ($name !== '' ? $name : ($em !== '' ? $em : 'someone')) . ' — ' . (isset($lead['form']) ? $lead['form'] : 'Form'),
      '<h2 style="margin:0 0 10px">New lead 🎉</h2>' . mail_lead_table($lead) . '<p style="color:#5d6785">' . mail_esc(isset($lead['form']) ? $lead['form'] : '') . ' · ' . mail_esc($pg) . '</p>' . ($sheetUrl ? '<p><a href="' . mail_esc($sheetUrl) . '">Open the sheet</a></p>' : ''), $em);
    $sent = $err === '';
  }
  if (!empty($h['autoreply']) && filter_var($em, FILTER_VALIDATE_EMAIL)) {
    $body = str_replace('{{name}}', mail_esc($name !== '' ? $name : 'there'), nl2br(mail_esc(!empty($h['reply']) ? $h['reply'] : 'Hi {{name}}, thank you — we received your details and will contact you soon.')));
    $e2 = mail_send_as($DATA, $u, $em, !empty($h['subject']) ? $h['subject'] : 'Thank you!', $body, isset($h['email']) ? $h['email'] : ''); if ($err === '') $err = $e2;
  }
  return array($sent, $err);
}
/* ==================== v124 — AI agent call: an AI voice agent phones every new lead (Vapi · Retell · Bland · any webhook) ==================== */
function call_file($DATA, $uid) { $d = $DATA . '/call'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'c:' . $uid), 0, 32) . '.json'; }
function call_phone($lead, $cc) {
  $data = isset($lead['data']) && is_array($lead['data']) ? $lead['data'] : array(); $ph = '';
  foreach ($data as $k => $v) if (is_string($v) && preg_match('/phone|mobile|whats|tel|contact|number/i', $k) && preg_match('/\d{6,}/', preg_replace('/\D/', '', $v))) { $ph = $v; break; }
  if ($ph === '') return '';
  $plus = strpos(trim($ph), '+') === 0; $dg = ltrim(preg_replace('/\D/', '', $ph), '0');
  if (!$plus && strlen($dg) === 10) $dg = ($cc !== '' ? $cc : '91') . $dg;
  return strlen($dg) >= 8 && strlen($dg) <= 15 ? '+' . $dg : '';
}
function call_vars($lead) {
  $data = isset($lead['data']) && is_array($lead['data']) ? $lead['data'] : array(); $v = array(); $name = '';
  foreach ($data as $k => $x) { if (!is_scalar($x)) continue; $key = strtolower(preg_replace('/[^A-Za-z0-9]+/', '_', $k)); $v[$key] = mb_substr((string)$x, 0, 300);
    if ($name === '' && preg_match('/^(full_?)?name$|first_?name/i', $key)) $name = (string)$x; }
  $v['name'] = $name !== '' ? $name : (isset($v['name']) ? $v['name'] : ''); $v['form'] = isset($lead['form']) ? (string)$lead['form'] : ''; $v['page'] = isset($lead['page']) ? (string)$lead['page'] : '';
  return $v;
}
function call_http($url, $hdr, $body) {
  $ch = curl_init($url); curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_HTTPHEADER => array_merge(array('Content-Type: application/json', 'Accept: application/json'), $hdr), CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch); return array($code, (string)$b, $err);
}
/* place one call — returns array(ok, message) */
function call_place($DATA, $c, $to, $lead) {
  $key = !empty($c['enc']) ? ai_dec($c['enc'], $DATA) : ''; $vars = call_vars($lead); $p = isset($c['provider']) ? $c['provider'] : 'vapi'; $agent = isset($c['agent']) ? trim($c['agent']) : ''; $from = isset($c['from']) ? trim($c['from']) : '';
  if ($p !== 'webhook' && $key === '') return array(false, 'API key missing');
  $str = array(); foreach ($vars as $k => $x) $str[$k] = (string)$x;
  if ($p === 'vapi') {
    if ($agent === '' || $from === '') return array(false, 'Assistant ID and Phone number ID are needed');
    list($code, $b, $err) = call_http('https://api.vapi.ai/call', array('Authorization: Bearer ' . $key), array('assistantId' => $agent, 'phoneNumberId' => $from, 'customer' => array('number' => $to, 'name' => mb_substr($vars['name'], 0, 40)), 'assistantOverrides' => array('variableValues' => $str), 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : '')));
  } elseif ($p === 'retell') {
    if ($from === '') return array(false, 'Your Retell phone number (from) is needed');
    $body = array('from_number' => $from, 'to_number' => $to, 'retell_llm_dynamic_variables' => $str, 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : '')); if ($agent !== '') $body['override_agent_id'] = $agent;
    list($code, $b, $err) = call_http('https://api.retellai.com/v2/create-phone-call', array('Authorization: Bearer ' . $key), $body);
  } elseif ($p === 'bland') {
    $body = array('phone_number' => $to, 'request_data' => $vars, 'metadata' => array('lead_id' => isset($lead['lid']) ? $lead['lid'] : ''));
    if ($agent !== '') $body['pathway_id'] = $agent; else $body['task'] = !empty($c['task']) ? $c['task'] : 'You are a friendly assistant calling ' . ($vars['name'] ?: 'a new lead') . ' who just filled the form "' . $vars['form'] . '". Thank them, confirm their interest and answer questions briefly.';
    if ($from !== '') $body['from'] = $from;
    list($code, $b, $err) = call_http('https://api.bland.ai/v1/calls', array('authorization: Bearer ' . $key), $body);
  } else {
    $url = isset($c['url']) ? trim($c['url']) : ''; if (!preg_match(getenv('LB_WA_HTTP') ? '#^https?://#i' : '#^https://#i', $url)) return array(false, 'Webhook URL (https) is needed');
    list($code, $b, $err) = call_http($url, $key !== '' ? array('Authorization: Bearer ' . $key) : array(), array('event' => 'ai_call.request', 'to' => $to, 'name' => $vars['name'], 'variables' => $vars, 'lead' => $lead));
  }
  if ($code >= 200 && $code < 300) return array(true, 'Call started' . ($p === 'webhook' ? ' (sent to your webhook)' : ''));
  $j = json_decode($b, true); $m = is_array($j) ? (isset($j['message']) ? (is_array($j['message']) ? implode('; ', $j['message']) : $j['message']) : (isset($j['error']) ? (is_array($j['error']) ? json_encode($j['error']) : $j['error']) : '')) : '';
  return array(false, ($code ? 'HTTP ' . $code : 'No answer') . ($m !== '' ? ' — ' . mb_substr($m, 0, 200) : ($err !== '' ? ' — ' . $err : '')) . ($code === 401 || $code === 403 ? ' (check the API key)' : ''));
}
/* a new lead (or a lead that just paid) → call it once */
function lb_ai_call($DATA, $lead) {
  $u = lb_lead_owner($lead, $DATA); if ($u === '') return; $f = call_file($DATA, $u); $c = jread($f, array());
  if (empty($c['auto']) || empty($c['provider'])) return;
  $lid = isset($lead['lid']) ? $lead['lid'] : ''; if ($lid !== '' && in_array($lid, isset($c['done']) ? $c['done'] : array(), true)) return;
  if (!empty($c['forms']) && is_array($c['forms']) && !in_array(isset($lead['formId']) ? $lead['formId'] : '', $c['forms'], true)) return;
  $to = call_phone($lead, isset($c['cc']) ? $c['cc'] : '91');
  list($ok, $msg) = $to === '' ? array(false, 'No phone number in this lead') : call_place($DATA, $c, $to, $lead);
  jmutate($f, array(), function (&$x) use ($lid, $to, $ok, $msg, $lead) {
    $x['done'] = array_slice(array_merge(isset($x['done']) ? $x['done'] : array(), array($lid)), -500);
    $x['log'] = array_slice(array_merge(isset($x['log']) ? $x['log'] : array(), array(array('t' => time(), 'to' => $to === '' ? '' : substr($to, 0, -4) . '••••', 'name' => mb_substr((string)(call_vars($lead)['name']), 0, 40), 'ok' => $ok, 'msg' => $msg))), -20);
  });
}
function lb_forward_lead($lead, $DATA) {
  $u = lb_lead_owner($lead, $DATA); if ($u === '') return;
  $hf = lb_hook_file($DATA, $u); $h = jread($hf, array());
  $fid = isset($lead['formId']) ? (string)$lead['formId'] : ''; $ownSheet = $fid !== '' && !empty($h['maps'][$fid]['sid']);   /* this form has its own sheet (set in the form's settings) */
  if (!empty($h['sid']) || $ownSheet) {
    list($url, $e) = gs_append($DATA, $h, $lead); list($ok, $e2) = lb_hook_mails($DATA, $u, $h, $lead, $url);
    $h = jread($hf, $h); $h['last'] = array('t' => time(), 'code' => $e === '' ? 200 : 0, 'err' => $e !== '' ? $e : $e2); jwrite($hf, $h); return;
  }
  if (empty($h['url'])) return;
  /* same URL as the WhatsApp webhook (which is already sent signed) → don't send an unsigned copy */
  $w0 = jread(wa_file($DATA, $u), array()); if (!empty($w0['url']) && rtrim(trim($w0['url']), '/') === rtrim(trim($h['url']), '/')) return;
  list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, $h), false);
  $h['last'] = array('t' => time(), 'code' => $code, 'err' => $err); jwrite($hf, $h);
}

/* v159: approximate location of a visitor (country, state, city) from their IP — via GeoJS (free, no key). Only the place is kept, never the IP. */
function lb_geo($DATA, $ip) {
  if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
    $xf = isset($_SERVER['HTTP_X_FORWARDED_FOR']) ? trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]) : '';
    if ($xf === '' || !filter_var($xf, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null; $ip = $xf;
  }
  $cf = $DATA . '/geo-cache.json'; $k = substr(hash('sha256', 'geo:' . $ip), 0, 20); $c = jread($cf, array());
  if (isset($c[$k]) && $c[$k]['t'] > time() - 30 * 86400) return $c[$k]['g'];
  $ch = curl_init('https://get.geojs.io/v1/ip/geo/' . rawurlencode($ip) . '.json');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 4, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_USERAGENT => 'Crecapo'));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  $j = $code === 200 ? json_decode((string)$b, true) : null; if (!is_array($j) || empty($j['country_code'])) return null;
  $g = array('country' => clean_str(isset($j['country']) ? $j['country'] : '', 60), 'cc' => strtoupper(clean_str($j['country_code'], 3)), 'region' => clean_str(isset($j['region']) ? $j['region'] : '', 80), 'city' => clean_str(isset($j['city']) ? $j['city'] : '', 80),
    'lat' => isset($j['latitude']) ? round((float)$j['latitude'], 2) : null, 'lon' => isset($j['longitude']) ? round((float)$j['longitude'], 2) : null, 'src' => 'ip');
  jmutate($cf, array(), function (&$c) use ($k, $g) { $c[$k] = array('t' => time(), 'g' => $g); if (count($c) > 8000) $c = array_slice($c, -6000, null, true); });
  return $g;
}
if ($act === 'lead') {
  // simple flood protection: max 30 submissions per minute per visitor
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0';
  $rate = jread($DATA . '/rate.json', array()); $now = time(); $k = md5($ip);
  foreach ($rate as $rk => $rv) if ($rv['t'] < $now - 60) unset($rate[$rk]);
  if (isset($rate[$k]) && $rate[$k]['n'] >= 30) fail('Too many submissions, try again in a minute.');
  $rate[$k] = array('t' => isset($rate[$k]) ? $rate[$k]['t'] : $now, 'n' => isset($rate[$k]) ? $rate[$k]['n'] + 1 : 1);
  jwrite($DATA . '/rate.json', $rate);

  $l = isset($d['lead']) && is_array($d['lead']) ? $d['lead'] : null;
  if (!$l) fail('No lead');
  $data = array();
  if (isset($l['data']) && is_array($l['data'])) foreach (array_slice($l['data'], 0, 40, true) as $fk => $fv) $data[clean_str($fk, 60)] = clean_str($fv, 4000);
  $lead = array(
    'lid' => preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($l['lid']) ? $l['lid'] : uniqid('L'), 40)),
    'form' => clean_str(isset($l['form']) ? $l['form'] : 'Form', 120), 'formId' => clean_str(isset($l['formId']) ? $l['formId'] : '', 40),
    'site' => preg_replace('/[^a-z0-9-]/', '', clean_str(isset($l['site']) ? $l['site'] : '', 64)),
    'page' => clean_str(isset($l['page']) ? $l['page'] : '', 120), 'url' => clean_str(isset($l['url']) ? $l['url'] : '', 400),
    'data' => $data, 'ts' => round(microtime(true) * 1000), 'source' => 'live-site',
  );
  if (isset($l['payment']) && is_array($l['payment'])) $lead['payment'] = array('status' => 'pending', 'amount' => (float)(isset($l['payment']['amount']) ? $l['payment']['amount'] : 0), 'mode' => clean_str(isset($l['payment']['mode']) ? $l['payment']['mode'] : '', 20));
  jmutate($DATA . '/leads.json', array(), function (&$all) use ($lead) { $all[] = $lead; if (count($all) > 20000) $all = array_slice($all, -20000); });
  /* answer the visitor first, then (v159) add roughly where they are — state / city from their internet address — to the saved lead */
  header('Content-Type: application/json'); echo json_encode(array('ok' => true));
  if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
  /* v199: the visitor allowed their phone's location (GPS) → that exact place is used; otherwise the internet address (approximate) */
  $lg = isset($l['geo']) && is_array($l['geo']) ? $l['geo'] : array(); $geo = null;
  if (isset($lg['src']) && $lg['src'] === 'gps' && (!empty($lg['region']) || !empty($lg['city']) || isset($lg['lat'])))
    $geo = array('country' => clean_str(isset($lg['country']) ? $lg['country'] : '', 60), 'cc' => '', 'region' => clean_str(isset($lg['region']) ? $lg['region'] : '', 80), 'city' => clean_str(isset($lg['city']) ? $lg['city'] : '', 80),
      'lat' => isset($lg['lat']) && is_numeric($lg['lat']) ? round((float)$lg['lat'], 4) : null, 'lon' => isset($lg['lon']) && is_numeric($lg['lon']) ? round((float)$lg['lon'], 4) : null, 'src' => 'gps');
  if (!$geo) $geo = lb_geo($DATA, $ip);
  if (!$geo && isset($l['geo']) && is_array($l['geo']) && !empty($l['geo']['city'])) $geo = array('country' => clean_str(isset($l['geo']['country']) ? $l['geo']['country'] : '', 60), 'cc' => '', 'region' => clean_str(isset($l['geo']['region']) ? $l['geo']['region'] : '', 80), 'city' => clean_str($l['geo']['city'], 80), 'lat' => null, 'lon' => null, 'src' => 'browser');
  if ($geo) { $lead['geo'] = $geo; $lid0 = $lead['lid']; jmutate($DATA . '/leads.json', array(), function (&$all) use ($lid0, $geo) { for ($i = count($all) - 1; $i >= 0 && $i >= count($all) - 200; $i--) if (isset($all[$i]['lid']) && $all[$i]['lid'] === $lid0) { $all[$i]['geo'] = $geo; break; } }); }
  if (empty($lead['payment'])) lb_ai_call($DATA, $lead);   /* v124: the AI agent calls the lead (paid forms: after payment) */
  lb_forward_lead($lead, $DATA);
  exit;
}

/* v114: a form's share link works in any browser — the page is kept on the server (public read, shown in a sandbox) */
function form_file($DATA, $fid) { $d = $DATA . '/forms'; if (!is_dir($d)) @mkdir($d, 0755, true); return $d . '/' . $fid . '.json'; }
/* ---------------- v162: COURSES for learners (public — anyone with the course link) ----------------
   A learner gives their name (+ email or phone), watches the YouTube lessons, the page reports how much of each video was really
   watched, and finishing every lesson gives a certificate with their name. Files: lb-data/courses/<id>.json, lb-data/learn/<id>.json */
function crs_id($v) { $v = (string)$v; return preg_match('/^[\w-]{3,40}$/', $v) ? $v : ''; }
function crs_file($DATA, $cid) { return $DATA . '/courses/' . $cid . '.json'; }
function lrn_file($DATA, $cid) { $d = $DATA . '/learn'; if (!is_dir($d)) @mkdir($d, 0770, true); return $d . '/' . $cid . '.json'; }
function crs_public($c) { unset($c['owner']); return $c; }
function lrn_public($r) { return array('name' => $r['name'], 'lessons' => isset($r['lessons']) ? $r['lessons'] : (object)array(), 'done' => isset($r['done']) ? $r['done'] : 0, 'cert' => isset($r['cert']) ? $r['cert'] : '', 't' => $r['t']); }
if ($act === 'learn_course') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $c = $cid ? jread(crs_file($DATA, $cid), null) : null;
  if (!$c) fail('NOT_FOUND');
  out(array('ok' => true, 'course' => crs_public($c)));
}
if ($act === 'learn_join') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $c = $cid ? jread(crs_file($DATA, $cid), null) : null; if (!$c) fail('This course is not available.');
  $name = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); $contact = trim(clean_str(isset($d['contact']) ? $d['contact'] : '', 120));
  if (mb_strlen($name) < 2) fail('Please type your name.');
  if (!preg_match('/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i', $contact) && strlen(preg_replace('/\D/', '', $contact)) < 8) fail('Please type your email or phone number.');
  /* flood protection: 20 new learners per hour from one visitor */
  $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0'; $rk = 'lj' . md5($ip); $rate = jread($DATA . '/rate.json', array()); $now = time();
  if (isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 && $rate[$rk]['n'] >= 20) fail('Too many sign-ups from this device — try again later.');
  $rate[$rk] = array('t' => isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 ? $rate[$rk]['t'] : $now, 'n' => isset($rate[$rk]) && $rate[$rk]['t'] > $now - 3600 ? $rate[$rk]['n'] + 1 : 1); jwrite($DATA . '/rate.json', $rate);
  $key = strtolower(preg_match('/@/', $contact) ? $contact : preg_replace('/\D/', '', $contact)); $tok = ''; $rec = null; $isNew = false;
  jmutate(lrn_file($DATA, $cid), array(), function (&$all) use ($key, $name, $contact, &$tok, &$rec, &$isNew) {
    foreach ($all as $t => $r) if (isset($r['key']) && $r['key'] === $key) { $tok = $t; $all[$t]['name'] = $name; $all[$t]['last'] = time(); $rec = $all[$t]; return; }   /* same person again → continue where they left off */
    if (count($all) >= 50000) return;
    $tok = bin2hex(random_bytes(12)); $all[$tok] = array('name' => $name, 'contact' => $contact, 'key' => $key, 't' => time(), 'last' => time(), 'lessons' => array()); $rec = $all[$tok]; $isNew = true;
  });
  if (!$tok) fail('This course is full.');
  if ($isNew) {   /* the learner also lands in the owner's Leads CRM */
    $lead = array('lid' => 'C' . substr($tok, 0, 14), 'form' => 'Course: ' . mb_substr($c['title'], 0, 100), 'formId' => 'crs-' . $cid, 'site' => '', 'page' => 'course', 'url' => '',
      'data' => array('name' => $name, (strpos($contact, '@') !== false ? 'email' : 'phone') => $contact), 'ts' => round(microtime(true) * 1000), 'source' => 'course');
    jmutate($DATA . '/leads.json', array(), function (&$all) use ($lead) { $all[] = $lead; if (count($all) > 20000) $all = array_slice($all, -20000); });
  }
  out(array('ok' => true, 'token' => $tok, 'me' => lrn_public($rec)));
}
if ($act === 'learn_me') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $tok = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['token']) ? $d['token'] : ''));
  $all = $cid ? jread(lrn_file($DATA, $cid), array()) : array(); if (!$tok || !isset($all[$tok])) fail('NOT_FOUND');
  out(array('ok' => true, 'me' => lrn_public($all[$tok])));
}
if ($act === 'learn_prog') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $tok = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['token']) ? $d['token'] : ''));
  $lid = preg_replace('/[^\w-]/', '', (string)(isset($d['lid']) ? $d['lid'] : '')); $c = $cid ? jread(crs_file($DATA, $cid), null) : null;
  if (!$c || !$tok || !$lid) fail('Bad request');
  $ids = array(); foreach ($c['sections'] as $sec) foreach ($sec['lessons'] as $ls) $ids[$ls['id']] = 1; if (!isset($ids[$lid])) fail('Bad lesson');
  $pct = max(0, min(100, (int)(isset($d['pct']) ? $d['pct'] : 0))); $rate = max(0.25, min(4, (float)(isset($d['rate']) ? $d['rate'] : 1))); $secs = max(0, min(36000, (int)(isset($d['secs']) ? $d['secs'] : 0))); $dur = max(0, min(36000, (int)(isset($d['dur']) ? $d['dur'] : 0)));
  $need = isset($c['need']) ? (int)$c['need'] : 90; $res = null;
  jmutate(lrn_file($DATA, $cid), array(), function (&$all) use ($tok, $lid, $pct, $secs, $dur, $rate, $need, $ids, &$res) {
    if (!isset($all[$tok])) return; $r = &$all[$tok]; $o = isset($r['lessons'][$lid]) ? $r['lessons'][$lid] : array('pct' => 0, 'secs' => 0, 'dur' => 0, 'done' => 0);
    $o['pct'] = max($o['pct'], $pct); $o['secs'] = max($o['secs'], $secs); if ($dur) $o['dur'] = $dur; $o['t'] = time(); $o['rate'] = max(isset($o['rate']) ? $o['rate'] : 1, $rate);
    if (!$o['done'] && $o['pct'] >= $need) $o['done'] = time();
    $r['lessons'][$lid] = $o; $r['last'] = time();
    if (empty($r['done'])) { $all_done = true; foreach ($ids as $k => $_) if (empty($r['lessons'][$k]['done'])) { $all_done = false; break; } if ($all_done) { $r['done'] = time(); $r['cert'] = bin2hex(random_bytes(6)); } }
    $res = lrn_public($r);
  });
  if (!$res) fail('NOT_FOUND');
  out(array('ok' => true, 'me' => $res));
}
/* anyone can check a certificate with its link */
if ($act === 'cert_get') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $cert = preg_replace('/[^a-f0-9]/', '', (string)(isset($d['cert']) ? $d['cert'] : ''));
  $c = $cid ? jread(crs_file($DATA, $cid), null) : null; if (!$c || !$cert) fail('NOT_FOUND');
  foreach (jread(lrn_file($DATA, $cid), array()) as $r) if (!empty($r['cert']) && $r['cert'] === $cert) out(array('ok' => true, 'name' => $r['name'], 'course' => $c['title'], 'date' => $r['done'], 'by' => isset($c['by']) ? $c['by'] : ''));
  fail('NOT_FOUND');
}
if ($act === 'form_get') {
  $fid = isset($d['fid']) ? (string)$d['fid'] : ''; if (!preg_match('/^[\w-]{3,40}$/', $fid)) fail('Bad form');
  $f = jread(form_file($DATA, $fid), array()); if (empty($f['html'])) fail('NOT_FOUND');
  out(array('ok' => true, 'html' => $f['html'], 'name' => isset($f['name']) ? $f['name'] : 'Form'));
}
/* booked times for a calendar event, so the same slot can't be booked twice */
if ($act === 'busy') {
  $fid = clean_str(isset($d['formId']) ? $d['formId'] : '', 40);
  $busy = array();
  if ($fid !== '') foreach (jread($DATA . '/leads.json', array()) as $l) {
    if (isset($l['formId']) && $l['formId'] === $fid && isset($l['data']['date']) && isset($l['data']['time']) && (!isset($l['status']) || $l['status'] !== 'cancelled')) $busy[] = $l['data']['date'] . ' ' . $l['data']['time'];
  }
  out(array('ok' => true, 'busy' => array_values(array_unique($busy))));
}

if ($act === 'leadpay') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40));
  $p = isset($d['payment']) && is_array($d['payment']) ? $d['payment'] : array();
  $st = in_array(isset($p['status']) ? $p['status'] : '', array('paid', 'claimed', 'pending'), true) ? $p['status'] : 'pending';
  jmutate($DATA . '/leads.json', array(), function (&$all) use ($lid, $st, $p) {
    foreach ($all as $i => $l) if ($l['lid'] === $lid && $lid !== '') {
      $all[$i]['payment'] = array_merge(isset($l['payment']) ? $l['payment'] : array(), array('status' => $st, 'id' => clean_str(isset($p['id']) ? $p['id'] : '', 80), 'ref' => clean_str(isset($p['ref']) ? $p['ref'] : '', 80), 'ts' => round(microtime(true) * 1000)));
    }
  });
  if ($st === 'paid') { foreach (jread($DATA . '/leads.json', array()) as $l) if ($l['lid'] === $lid && $lid !== '') { if (function_exists('fastcgi_finish_request')) { header('Content-Type: application/json'); echo json_encode(array('ok' => true)); fastcgi_finish_request(); lb_ai_call($DATA, $l); exit; } lb_ai_call($DATA, $l); break; } }
  out(array('ok' => true));
}

/* email automation through the owner's connected mailbox (email + password).
   Only two kinds of email, once per lead: the thank-you to the email typed IN that lead, and the alert to the owner's own address. */
/* sign up without the confirmation email: the account is created ready to use (needs the Supabase secret key on the server).
   Without the secret key the app falls back to Supabase's normal sign-up. Max 5 new accounts per hour from one internet address. */
if ($act === 'signup') {
  $S = lb_saas(); if (!$S || empty($S['service_key'])) out(array('ok' => false, 'fallback' => true));
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : ''); $nm = clean_str(isset($d['name']) ? $d['name'] : '', 80);
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email.'); if (strlen($pw) < 6) fail('Password must be at least 6 characters.');
  $rf = $DATA . '/signup-ip.json'; $rl = jread($rf, array()); $ip = substr(hash('sha256', lb_ip() . '|su'), 0, 20); $now = time();
  foreach ($rl as $k => $ts) { $rl[$k] = array_values(array_filter((array)$ts, function ($t) use ($now) { return $t > $now - 3600; })); if (!$rl[$k]) unset($rl[$k]); }
  if (isset($rl[$ip]) && count($rl[$ip]) >= 5) fail('Too many new accounts from this internet connection. Please try again in an hour.');
  $rl[$ip][] = $now; jwrite($rf, $rl);
  $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm !== '' ? $nm : explode('@', $em)[0])))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code === 0) out(array('ok' => false, 'fallback' => true));
  if ($code >= 300 || empty($j['id'])) { $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : (isset($j['error_description']) ? $j['error_description'] : 'HTTP ' . $code)); fail(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists — log in instead (or use “Forgot password?”).' : 'Could not create the account: ' . $m); }
  out(array('ok' => true));
}

/* ================= v134: public "become a partner" link (crecapo.tech/partner) =================
   Anyone with the link can start their own white-label workspace (their brand + their domain) — no login needed.
   The admin can switch the link off, or make new workspaces wait for approval (lb-data/partner.json). */
function partner_cfg($DATA) { return array_merge(array('on' => true, 'public' => false, 'approve' => false, 'max_users' => '', 'site_limit' => '', 'dom_limit' => '', 'sub_limit' => 5), jread($DATA . '/partner.json', array())); }
function sb_admin_headers($S) { $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk; return $h; }
/* v135: every link is a one-time invite (crecapo.tech/partner/?i=CODE) — it works for ONE workspace, then it's used up */
function invite_state($inv) {
  if (!$inv) return 'missing';
  if (!empty($inv['used'])) return 'used';
  if (!empty($inv['expires']) && $inv['expires'] < time()) return 'expired';
  return 'ok';
}
function invite_code($d) { $c = isset($d['code']) ? (string)$d['code'] : ''; return preg_match('/^[a-f0-9]{24}$/', $c) ? $c : ''; }
if ($act === 'partner_info') {
  $S = lb_saas(); $code = invite_code($d); $all = jread($DATA . '/invites.json', array()); $inv = $code !== '' && isset($all[$code]) ? $all[$code] : null;
  $st = lb_tenant_for_host($DATA, lb_host()) !== '' ? 'missing' : invite_state($inv);
  /* v150: the open "request" link (no code) — only when the admin switched it on; every request waits for approval */
  $req = false; if ($code === '' && $st === 'missing' && lb_tenant_for_host($DATA, lb_host()) === '') { $P0 = partner_cfg($DATA); if (!empty($P0['public'])) { $st = 'ok'; $req = true; } }
  if ($st === 'ok' && empty($S['service_key'])) $st = 'setup';
  out(array('ok' => true, 'state' => $st, 'request' => $req, 'email' => $st === 'ok' && !empty($inv['email']) ? $inv['email'] : '', 'for' => $st === 'ok' && !empty($inv['note']) ? $inv['note'] : '', 'main' => lb_main_domain($DATA), 'ip' => vps_info()['ip']));
}
if ($act === 'partner_signup') {
  $P = partner_cfg($DATA); $S = lb_saas(); $icode = invite_code($d);
  if (lb_tenant_for_host($DATA, lb_host()) !== '') fail('This link can only be used on the main address.');
  if (empty($S['service_key'])) fail('Sign-ups are not ready yet on this server. Please contact us.');
  $IVF = $DATA . '/invites.json'; $ILK = lb_lock($IVF); $invs = jread($IVF, array()); $inv = $icode !== '' && isset($invs[$icode]) ? $invs[$icode] : null; $ist = invite_state($inv);
  $REQ = $icode === '' && !empty($P['public']); if ($REQ) { $ist = 'ok'; $P['approve'] = true; $inv = array(); }   /* open request: always waits for the admin */
  if ($ist !== 'ok') { lb_unlock($ILK); fail($ist === 'used' ? 'This invite link has already been used. Ask for a new link.' : ($ist === 'expired' ? 'This invite link has expired. Ask for a new link.' : 'This invite link is not valid. Please use the exact link you were sent.')); }
  if (!empty($d['website'])) { lb_unlock($ILK); fail('Please try again.'); }                          /* honeypot: real people never fill this hidden box */
  if (isset($d['t0']) && (float)$d['t0'] > 0 && time() * 1000 - (float)$d['t0'] < 3000) { lb_unlock($ILK); fail('Please check the form and try again.'); }
  /* max 3 new workspaces a day from one internet address */
  $rf = $DATA . '/partner-ip.json'; $now = time(); $ipk = substr(hash('sha256', lb_ip() . '|pt'), 0, 20);
  $rl = jread($rf, array()); foreach ($rl as $k => $ts) { $rl[$k] = array_values(array_filter((array)$ts, function ($t) use ($now) { return $t > $now - 86400; })); if (!$rl[$k]) unset($rl[$k]); }
  if (isset($rl[$ipk]) && count($rl[$ipk]) >= 5) { lb_unlock($ILK); fail('Too many sign-ups from this internet connection today. Please try again tomorrow.'); }
  $PF = function ($m) use (&$ILK) { lb_unlock($ILK); fail($m); };
  $brand = trim(clean_str(isset($d['brand']) ? $d['brand'] : '', 60)); $nm = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); if ($nm === '') $nm = $brand;
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : '');
  $dom = function ($v) { $v = strtolower(preg_replace('#^https?://|/.*$#', '', trim((string)$v))); return preg_replace('/^(\*\.|www\.)/', '', $v); };
  $app = $dom(isset($d['app_domain']) ? $d['app_domain'] : ''); $sites = $dom(isset($d['sites_domain']) ? $d['sites_domain'] : '');
  if ($brand === '') $PF('Type your brand name.');
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) $PF('Type a valid email.');
  if (strlen($pw) < 8) $PF('Password: at least 8 characters.');
  if (lb_is_admin_email($em)) $PF('Use a different email.');
  if (!lb_valid_domain($app)) $PF('Builder address: type a domain like app.yourbrand.com');
  if ($sites !== '' && !lb_valid_domain($sites)) $PF('Websites domain: type a domain like yourbrand.com');
  $mn = lb_main_domain($DATA);
  foreach (array($app, $sites) as $v) if ($v !== '' && $mn !== '' && ($v === $mn || substr($v, -strlen('.' . $mn)) === '.' . $mn)) $PF('Use your own domain (like app.yourbrand.com), not ' . $mn . '.');
  $dm0 = jread($DATA . '/domains.json', array()); if (isset($dm0[$app])) $PF($app . ' already shows a website. Use a new address, like app.' . $app);
  if (!empty($inv['email']) && strtolower($inv['email']) !== $em) $PF('This invite is for ' . $inv['email'] . ' — please use that email.');
  $logo = trim((string)(isset($d['logo']) ? $d['logo'] : '')); $okL = $logo === '' || (strlen($logo) <= 600 && preg_match('#^https://[^\s"<>]+$#', $logo));
  if (!$okL && preg_match('#^data:image/(png|jpeg|webp|gif);base64,#', $logo, $mm)) { $raw = base64_decode(substr($logo, strlen($mm[0])), true); $okL = $raw !== false && strlen($raw) > 20 && strlen($raw) <= 400000 && @getimagesizefromstring($raw) !== false; }
  if (!$okL) $PF('Logo: that picture could not be used — try another image, or leave it empty.');
  $LK = lb_lock($DATA . '/tenants.json'); $tn = lb_tenants($DATA);
  foreach ($tn as $ot) {
    foreach (array($app, $sites) as $v) if ($v !== '' && ((isset($ot['app_domain']) && $ot['app_domain'] === $v) || (isset($ot['sites_domain']) && $ot['sites_domain'] === $v))) { lb_unlock($LK); $PF($v . ' is already used by another workspace.'); }
    if (isset($ot['owner_email']) && $ot['owner_email'] === $em) { lb_unlock($LK); $PF('This email already has a workspace. Log in at https://' . $ot['app_domain']); }
  }
  $id = trim(preg_replace('/[^a-z0-9-]+/', '-', strtolower($brand)), '-') ?: 'ws'; $b0 = $id; $i = 2; while (isset($tn[$id])) $id = $b0 . '-' . $i++;
  $col = isset($d['color']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)$d['color']) ? (string)$d['color'] : '#f5b301'; $col2 = isset($d['color2']) && preg_match('/^#[0-9a-fA-F]{6}$/', (string)$d['color2']) ? (string)$d['color2'] : '#ffd35c';
  $t = array('name' => $brand, 'product' => $brand, 'app_domain' => $app, 'sites_domain' => $sites, 'owner_email' => $em, 'owner_name' => $nm,
    'support_email' => filter_var(isset($d['support_email']) ? $d['support_email'] : '', FILTER_VALIDATE_EMAIL) ? strtolower($d['support_email']) : $em,
    'whatsapp' => preg_replace('/[^0-9+]/', '', clean_str(isset($d['whatsapp']) ? $d['whatsapp'] : '', 20)), 'color' => $col, 'color2' => $col2, 'logo' => $logo, 'invite' => $icode,
    'max_users' => $P['max_users'], 'site_limit' => $P['site_limit'], 'dom_limit' => $P['dom_limit'], 'sub_limit' => $P['sub_limit'],
    'active' => empty($P['approve']), 'pending' => !empty($P['approve']), 'by' => ($REQ ? 'request link' : 'public link'), 'created' => $now, 'updated' => $now);
  /* the owner's login — created ready to use (no confirmation email) */
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => sb_admin_headers($S), CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm)))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code >= 300 || empty($j['id'])) { lb_unlock($LK); $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : 'HTTP ' . $code); $PF(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists. Use another email, or contact us.' : 'Could not create your login: ' . $m); }
  $tn[$id] = $t; lb_w($DATA . '/tenants.json', $tn); lb_unlock($LK);
  $LK = lb_lock($DATA . '/users.json'); $users = jread($DATA . '/users.json', array());
  $users[$j['id']] = array('email' => $em, 'name' => $nm, 'tenant' => $id, 'created' => $now, 'first_seen' => 0, 'seen' => 0, 'disabled' => false, 'by' => 'public link');
  lb_w($DATA . '/users.json', $users); lb_unlock($LK);
  $rl[$ipk][] = $now; jwrite($rf, $rl);
  if (!$REQ) { $invs[$icode]['used'] = $now; $invs[$icode]['tenant'] = $id; $invs[$icode]['brand'] = $brand; $invs[$icode]['used_email'] = $em; jwrite($IVF, $invs); } lb_unlock($ILK);
  out(array('ok' => true, 'id' => $id, 'app_domain' => $app, 'sites_domain' => $sites, 'ip' => vps_info()['ip'], 'pending' => !empty($P['approve'])));
}
/* the new partner checks their own DNS (only for a workspace that exists) */
if ($act === 'partner_check') {
  $app = strtolower(trim(isset($d['app_domain']) ? (string)$d['app_domain'] : '')); $t = null;
  foreach (lb_tenants($DATA) as $x) if (isset($x['app_domain']) && $x['app_domain'] === $app) $t = $x;
  if (!$t) fail('Workspace not found.');
  $ip = vps_info()['ip']; $res = function ($h) { $a = @gethostbynamel($h); return $a ? array_values(array_unique($a)) : array(); };
  $a = $res($app); $probe = !empty($t['sites_domain']) ? 'lbcheck' . mt_rand(1000, 9999) . '.' . $t['sites_domain'] : ''; $w = $probe ? $res($probe) : array();
  out(array('ok' => true, 'ip' => $ip, 'app' => $a, 'app_ok' => in_array($ip, $a, true), 'wild' => $w, 'wild_ok' => $probe !== '' && in_array($ip, $w, true),
    'app_https' => @file_exists('/etc/nginx/lb-ssl/' . $app . '.conf'), 'pending' => !empty($t['pending'])));
}

/* v108 — WhatsApp webhook WITH a secret key (e.g. apiautomation.live answers 401 without it).
   The key is stored encrypted on the server and added as a header here; it never goes into published pages. */
function wa_file($DATA, $uid) { $d = $DATA . '/wa'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . substr(hash('sha256', 'w:' . $uid), 0, 24) . '.json'; }
function wa_post($url, $hdr, $key, $payload, $eventId = '') {
  $h = array('Content-Type: application/json', 'Accept: application/json');
  $body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);   /* sign exactly the bytes we send */
  if ($key !== '') {
    if ($hdr === 'hmac') {   /* signed request (HMAC-SHA256), e.g. apiautomation.live: v1 = hmac(secret, t + "." + body) */
      $t = time(); $h[] = 'X-SDC-Signature: t=' . $t . ',v1=' . hash_hmac('sha256', $t . '.' . $body, $key);
      $h[] = 'X-Webhook-Id: ' . ($eventId !== '' ? $eventId : 'lb-' . bin2hex(random_bytes(8)));
    } elseif ($hdr === 'bearer') $h[] = 'Authorization: Bearer ' . $key;
    elseif (preg_match('/^[A-Za-z0-9-]{2,40}$/', $hdr)) $h[] = $hdr . ': ' . $key;
  }
  $c = curl_init($url); curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => $body));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $err = curl_error($c); curl_close($c);
  return array($code, (string)$b, $b === false ? ($err ?: 'no answer') : '');
}
function wa_why($code, $body, $err) {
  if ($err !== '') return 'Could not reach the webhook: ' . $err;
  if ($code === 401 || $code === 403) return 'The webhook said "Unauthorized" (' . $code . ') — the secret or the "Send the key as" choice is wrong. For apiautomation.live choose "Signed request (HMAC-SHA256)" and paste the whsec_… secret.';
  if ($code === 422) return 'The webhook refused the data format (422) — check "Expected format / JSON Schema" on that webhook, or leave it empty.' . ($body !== '' ? ' ' . substr(strip_tags($body), 0, 160) : '');
  if ($code === 404) return 'The webhook URL was not found (404) — copy it again from your WhatsApp tool.';
  return 'The webhook answered HTTP ' . $code . ($body !== '' ? ': ' . substr(strip_tags($body), 0, 160) : '');
}
/* a live page asks the server to send its WhatsApp (only for a real lead saved in the last 3 hours, once per lead) */
if ($act === 'wasend') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40)); if ($lid === '') fail('No lead');
  $lead = null; for ($i = 0; $i < 5 && !$lead; $i++) { if ($i) usleep(800000); foreach (array_reverse(array_slice(jread($DATA . '/leads.json', array()), -1500)) as $l) if (isset($l['lid']) && $l['lid'] === $lid) { $lead = $l; break; } }
  if (!$lead) fail('Lead not found'); if ($lead['ts'] < (time() - 3 * 3600) * 1000) fail('Too late for this lead');
  $sf = $DATA . '/wa-sent.json'; $sent = jread($sf, array()); $now = time(); foreach ($sent as $k => $t) if ($t < $now - 86400) unset($sent[$k]);
  if (isset($sent[$lid])) out(array('ok' => true, 'dup' => true)); $sent[$lid] = $now; jwrite($sf, $sent);
  $u = lb_lead_owner($lead, $DATA); if ($u === '') fail('No owner');
  $w = jread(wa_file($DATA, $u), array()); if (empty($w['url'])) fail('WhatsApp webhook is not saved on the server');
  $to = preg_replace('/\D/', '', (string)(isset($d['to']) ? $d['to'] : '')); $to = ltrim($to, '0'); if (strlen($to) === 10) $to = '91' . $to;   /* 08219025081 → 918219025081 */ $msg = clean_str(isset($d['message']) ? $d['message'] : '', 2000);
  $p = array('event' => 'whatsapp.send', 'to' => $to, 'message' => $msg, 'name' => clean_str(isset($d['name']) ? $d['name'] : '', 120), 'lead' => array('form' => isset($lead['form']) ? $lead['form'] : '', 'data' => isset($lead['data']) ? $lead['data'] : array(), 'page' => isset($lead['page']) ? $lead['page'] : ''));
  list($code, $b, $err) = wa_post($w['url'], $w['hdr'], ai_dec($w['enc'], $DATA), $p, 'lead-' . $lid);   /* same lead = same id → the CRM ignores resends */
  out($code >= 200 && $code < 300 ? array('ok' => true) : array('ok' => false, 'error' => wa_why($code, $b, $err)));
}

if ($act === 'leadmail') {
  $lid = preg_replace('/[^A-Za-z0-9]/', '', clean_str(isset($d['lid']) ? $d['lid'] : '', 40)); $kind = isset($d['kind']) && $d['kind'] === 'owner' ? 'owner' : 'auto';
  if ($lid === '') fail('No lead');
  $lead = null;
  for ($i = 0; $i < 5 && !$lead; $i++) { if ($i) usleep(800000); foreach (array_reverse(array_slice(jread($DATA . '/leads.json', array()), -1500)) as $l) if (isset($l['lid']) && $l['lid'] === $lid) { $lead = $l; break; } }
  if (!$lead) fail('Lead not found');
  if ($lead['ts'] < (time() - 3 * 3600) * 1000) fail('Too late for this lead');
  $sf = $DATA . '/mail-sent.json'; $sent = jread($sf, array()); $now = time();
  foreach ($sent as $sk => $st) if ($st < $now - 86400) unset($sent[$sk]);
  if (isset($sent[$lid . ':' . $kind])) out(array('ok' => true, 'dup' => true));
  $u = lb_lead_owner($lead, $DATA); if ($u === '') fail('No owner');
  $m = jread(mail_file($DATA, $u), array()); if (empty($m['enc'])) fail('Email is not connected');
  $lem = mail_lead_get($lead, '/e-?mail/i');
  $to = $kind === 'owner' ? (!empty($m['owner']) ? $m['owner'] : $m['user']) : $lem;
  if (!filter_var($to, FILTER_VALIDATE_EMAIL)) fail('No email address in this lead');
  $sent[$lid . ':' . $kind] = $now; jwrite($sf, $sent);
  $html = preg_replace('#<(script|iframe|object|embed|form)\b.*?</\1>#is', '', clean_str(isset($d['html']) ? $d['html'] : '', 20000));
  $subj = clean_str(isset($d['subject']) ? $d['subject'] : '', 200); if (trim($subj) === '') $subj = $kind === 'owner' ? 'New lead' : 'Thank you!';
  $e = mail_send_as($DATA, $u, $to, $subj, $html, $kind === 'owner' ? $lem : (!empty($m['owner']) ? $m['owner'] : $m['user']));
  out($e === '' ? array('ok' => true) : array('ok' => false, 'error' => $e));
}

/* Smart Insights — page views, CTA clicks and form starts from your live sites.
   One small line per event, appended to a file per day (fast, no big rewrites). */
if ($act === 'track') {
  $t = isset($d['t']) ? (string)$d['t'] : '';
  if (!in_array($t, array('view', 'cta', 'fstart'), true)) out(array('ok' => false));
  $dir = $DATA . '/ev'; if (!is_dir($dir)) @mkdir($dir, 0755, true);
  $f = $dir . '/' . gmdate('Y-m-d') . '.ndjson';
  if (file_exists($f) && filesize($f) > 60 * 1024 * 1024) out(array('ok' => true, 'skipped' => true));
  $dev = isset($d['dev']) && in_array($d['dev'], array('mobile', 'tablet', 'desktop'), true) ? $d['dev'] : 'desktop';
  $e = array('ts' => round(microtime(true) * 1000), 't' => $t,
    'site' => preg_replace('/[^a-z0-9-]/', '', clean_str(isset($d['site']) ? $d['site'] : '', 64)),
    'page' => clean_str(isset($d['page']) ? $d['page'] : '', 120), 'sid' => preg_replace('/[^a-z0-9]/', '', clean_str(isset($d['sid']) ? $d['sid'] : '', 16)),
    'label' => clean_str(isset($d['label']) ? $d['label'] : '', 60), 'dev' => $dev, 'ref' => clean_str(isset($d['ref']) ? $d['ref'] : '', 200));
  @file_put_contents($f, json_encode($e, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
  if (mt_rand(1, 500) === 1) foreach (glob($dir . '/*.ndjson') as $old) if (filemtime($old) < time() - 120 * 86400) @unlink($old);
  out(array('ok' => true));
}

/* ---------------- owner actions (need your secret key) ---------------- */
$key = isset($d['key']) ? (string)$d['key'] : '';

if ($act === 'setup') {
  if (!empty($cfg['key'])) fail('This server is already connected to a builder. Paste its existing key, or delete lb-data/config.json in File Manager to reset.');
  if (strlen($key) < 16) fail('Key too short');
  if (!jwrite($DATA . '/config.json', array('key' => $key, 'created' => time())) || !file_exists($DATA . '/config.json')) fail('Could not save settings — in File Manager give the folder lb-data permission 755 (or create it), then try again.');
  out(array('ok' => true, 'base' => $BASE) + server_ips());
}
/* ---------------- who is calling? ----------------
   Every account signs in with its own login (tok = Supabase login token, checked with Supabase).
   The old server key still works for the owner (websites made before accounts existed). */
$LEGACY = !empty($cfg['key']) && $key !== '' && hash_equals((string)$cfg['key'], $key);
$HOSTT = lb_tenant_for_host($DATA, lb_host());
$TU = lb_token_user(isset($d['tok']) ? (string)$d['tok'] : '', $DATA);
$ME = null;
if ($TU) { $DEL0 = jread($DATA . '/deleted.json', array()); if (isset($DEL0[$TU['id']])) fail('ACCOUNT_DELETED: This account has been deleted. Please contact support.'); $ME = lb_register($TU, $DATA, $HOSTT); if (isset($ME['error'])) fail($ME['error']); }
elseif ($LEGACY) { $s0 = lb_saas(); $ME = array('uid' => 'owner', 'email' => isset($s0['admins'][0]) ? strtolower($s0['admins'][0]) : '', 'name' => 'Owner', 'role' => 'admin', 'tenant' => '', 'disabled' => false, 'sub_limit' => null); }
if (!$ME) {
  if ($TU === false) fail('LOGIN_EXPIRED: Your login expired. Log out and log in again.');
  $sentTok = isset($d['tok']) && strlen((string)$d['tok']) >= 10;
  /* a logged-in account that the server can't recognise yet → say exactly why */
  if ($sentTok && !lb_saas()) fail('SETUP: Accounts are not switched on on this server yet. Admin: on the VPS run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  then reload.');
  if ($sentTok && !empty($GLOBALS['LB_SB_DOWN'])) fail('The server could not reach Supabase to check your login. Try again in a minute (admin: check the VPS internet / supabase_url in /etc/launchbuilder/saas.json).');
  if (empty($cfg['key'])) fail('Server not set up yet — click Connect in Integrations.');
  fail('Wrong key for this server.');
}
if ($ME['disabled']) fail('ACCOUNT_PAUSED: Your account is paused. Please contact support.');
if ($ME['tenant'] !== '' && $ME['role'] !== 'admin') { $t0 = lb_tenants($DATA); if (isset($t0[$ME['tenant']]) && isset($t0[$ME['tenant']]['active']) && !$t0[$ME['tenant']]['active']) fail('ACCOUNT_PAUSED: This workspace is paused. Please contact support.'); }
/* private files (AI key, voice notes) per account; the owner keeps the files made with the old key */
$KID = $LEGACY ? substr(hash('sha256', $key), 0, 16) : substr(hash('sha256', 'uid:' . $ME['uid']), 0, 16);
$IS_ADMIN = $ME['role'] === 'admin';
/* v150: feature access — an account limited by its admin can't do what it wasn't given */
function lb_access_keys() { return array('projects', 'templates', 'leads', 'finder', 'followups', 'forms', 'calendar', 'lms', 'domains', 'integrations', 'analytics', 'pixels', 'settings', 'publish', 'customdomain'); }
if (isset($ME['access']) && is_array($ME['access'])) {
  $NEED = array('publish' => 'publish', 'subclaim' => 'publish', 'deploy' => 'publish', 'lf_search' => 'finder', 'lf_setup' => 'finder');
  if (isset($NEED[$act]) && !in_array($NEED[$act], $ME['access'], true)) fail('NO_ACCESS: Your account can\'t do this — ask your admin to give you access.');
  if ($act === 'domain' && empty($d['remove']) && !in_array('customdomain', $ME['access'], true)) fail('NO_ACCESS: Connecting your own domain isn\'t switched on for your account — ask your admin.');
}

/* v114: WhatsApp key — only for a logged-in account (these ran before the login check, so the key was saved under no account) */
if ($IS_ADMIN && !file_exists(wa_file($DATA, $ME['uid'])) && file_exists(wa_file($DATA, ''))) { $w0 = jread(wa_file($DATA, ''), array()); if (!empty($w0['enc'])) { jwrite(wa_file($DATA, $ME['uid']), $w0); jwrite(wa_file($DATA, 'admin'), $w0); @chmod(wa_file($DATA, $ME['uid']), 0600); } @unlink(wa_file($DATA, '')); }
if ($act === 'wa_get') { $w = jread(wa_file($DATA, $ME['uid']), array()); out(array('ok' => true, 'wa' => $w ? array('url' => $w['url'], 'hdr' => $w['hdr'], 'tail' => $w['tail']) : null)); }
if ($act === 'wa_save') {
  $f = wa_file($DATA, $ME['uid']); $old = jread($f, array());
  if (!empty($d['remove'])) { @unlink($f); out(array('ok' => true, 'wa' => null)); }
  $url = trim((string)(isset($d['url']) ? $d['url'] : '')); if (!preg_match(getenv('LB_WA_HTTP') ? '#^https?://\S{8,500}$#' : '#^https://\S{8,500}$#', $url)) fail('Paste the webhook URL (it starts with https://).');
  $hdr = isset($d['hdr']) ? (string)$d['hdr'] : 'bearer'; if ($hdr !== 'bearer' && !preg_match('/^[A-Za-z0-9-]{2,40}$/', $hdr)) fail('Header name can only use letters, numbers and -');
  $key = trim((string)(isset($d['wkey']) ? $d['wkey'] : '')); if ($key === '' && !empty($old['enc']) && $old['url'] === $url) $key = ai_dec($old['enc'], $DATA);
  if ($key === '') fail('Paste the secret key / API key of the webhook.');
  $w = array('url' => $url, 'hdr' => $hdr, 'enc' => ai_enc($key, $DATA), 'tail' => substr($key, -4), 'saved' => time());
  jwrite($f, $w); @chmod($f, 0600); if ($IS_ADMIN) { jwrite(wa_file($DATA, 'admin'), $w); @chmod(wa_file($DATA, 'admin'), 0600); }
  out(array('ok' => true, 'wa' => array('url' => $url, 'hdr' => $hdr, 'tail' => $w['tail'])));
}
if ($act === 'wa_test') {
  $w = jread(wa_file($DATA, $ME['uid']), array()); if (empty($w['url'])) fail('Save the webhook URL and secret first.');
  $p = isset($d['payload']) && is_array($d['payload']) ? $d['payload'] : array(); $p['test'] = true;
  list($code, $b, $err) = wa_post($w['url'], $w['hdr'], ai_dec($w['enc'], $DATA), $p);
  if ($code >= 200 && $code < 300) out(array('ok' => true, 'code' => $code)); fail(wa_why($code, $b, $err));
}
/* Lead API keys (Integrations → Lead API). Only a hash is stored; the key is shown once. */
if ($act === 'apikeys') {
  $kf = $DATA . '/api-keys.json'; $keys = jread($kf, array());
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);   /* so leads of these forms belong to this account */
  if (!empty($d['create'])) {
    $mineN = 0; foreach ($keys as $k) if ($k['uid'] === $ME['uid']) $mineN++; if ($mineN >= 10) fail('You can have up to 10 keys — delete one first.');
    $tok = 'lbk_' . bin2hex(random_bytes(20)); $kh = hash('sha256', $tok);
    $keys[$kh] = array('uid' => $ME['uid'], 'email' => $ME['email'], 'admin' => $IS_ADMIN, 'name' => clean_str(isset($d['name']) && trim($d['name']) !== '' ? $d['name'] : 'CRM', 60), 'tail' => substr($tok, -4), 'created' => time(), 'last' => 0,
      'cc' => isset($d['cc']) && preg_match('/^\d{1,4}$/', (string)$d['cc']) ? (string)$d['cc'] : '91');
    jwrite($kf, $keys); @chmod($kf, 0600); $GLOBALS['LB_NEWKEY'] = $tok;
  }
  if (!empty($d['del'])) { $id = (string)$d['del']; foreach ($keys as $kh => $k) if (substr($kh, 0, 12) === $id && $k['uid'] === $ME['uid']) unset($keys[$kh]); jwrite($kf, $keys); }
  $list = array(); foreach ($keys as $kh => $k) if ($k['uid'] === $ME['uid']) $list[] = array('id' => substr($kh, 0, 12), 'name' => $k['name'], 'tail' => $k['tail'], 'created' => $k['created'], 'last' => $k['last'], 'cc' => isset($k['cc']) ? $k['cc'] : '91');
  out(array('ok' => true, 'keys' => $list, 'endpoint' => $BASE . '/lb-server.php', 'new' => isset($GLOBALS['LB_NEWKEY']) ? $GLOBALS['LB_NEWKEY'] : null));
}

if ($act === 'ping') out(array('ok' => true, 'base' => $BASE, 'php' => PHP_VERSION, 'uid' => $ME['uid']) + server_ips());

$ALLOWED = array('html', 'htm', 'xml', 'txt', 'css', 'js', 'json', 'mp4', 'webm', 'mov', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'ico', 'woff', 'woff2', 'pdf');
function valid_slug($s) { return is_string($s) && preg_match('/^[a-z0-9][a-z0-9-]{1,60}$/', $s); }

if ($act === 'publish') {
  $slug = isset($d['slug']) ? $d['slug'] : '';
  if (!valid_slug($slug)) fail('Use only lowercase letters, numbers and dashes for the link name.');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('TAKEN: The link name "' . $slug . '" is already used by another account. Change the link name and publish again.');
  $own0 = lb_owners($DATA); $lim = lb_limit($ME, $DATA, 'site_limit');
  if ($lim > 0 && !isset($own0[$slug]) && lb_count_owned($ME, $DATA, 'site') >= $lim) fail('LIMIT: Your plan allows ' . $lim . ' live website' . ($lim > 1 ? 's' : '') . '. Unpublish one or ask for a bigger plan.');
  $files = isset($d['files']) && is_array($d['files']) ? $d['files'] : array();
  if (!$files) fail('No files');
  $tmp = $SITES . '/.tmp-' . $slug . '-' . uniqid();
  @mkdir($tmp, 0755, true);
  foreach ($files as $f) {
    $name = isset($f['name']) ? (string)$f['name'] : '';
    $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
    if (!preg_match('#^[A-Za-z0-9][A-Za-z0-9._/-]*$#', $name) || strpos($name, '..') !== false || !in_array($ext, $ALLOWED, true)) { rrmdir($tmp); fail('Blocked file name: ' . $name); }
    $bin = base64_decode(isset($f['b64']) ? $f['b64'] : '', true);
    if ($bin === false) { rrmdir($tmp); fail('Bad file data: ' . $name); }
    $dest = $tmp . '/' . $name;
    if (!is_dir(dirname($dest))) @mkdir(dirname($dest), 0755, true);
    if (@file_put_contents($dest, $bin) === false) { rrmdir($tmp); fail('Could not write ' . $name . ' — check folder permissions.'); }
  }
  /* every extra page also gets its own folder (p/<page>/) so a subdomain can point at one page */
  foreach (glob($tmp . '/*.html') as $hf) {
    $bn = basename($hf, '.html');
    if ($bn === 'index' || $bn === '404') continue;
    $html = (string)file_get_contents($hf);
    $html = preg_replace('/<head([^>]*)>/i', '<head$1><base href="../../">', $html, 1);
    @mkdir($tmp . '/p/' . $bn, 0755, true);
    @file_put_contents($tmp . '/p/' . $bn . '/index.html', $html);
  }
  @file_put_contents($tmp . '/lb-site.txt', $slug);
  $target = $SITES . '/' . $slug;
  rrmdir($target);
  if (!@rename($tmp, $target)) { rrmdir($tmp); fail('Could not save the site folder.'); }
  lb_claim_site($slug, $ME, $DATA);
  $deploys = jread($DATA . '/deploys.json', array()); $updated = array();
  foreach ($deploys as $dm => $tg) { $p0 = explode('/', $tg, 2); if ($p0[0] === $slug && deploy_to($dm, $tg, $SITES) === '') $updated[] = $dm; }
  out(array('ok' => true, 'slug' => $slug, 'url' => $BASE . '/sites/' . $slug . '/', 'folder' => 'public_html' . $prefix . '/sites/' . $slug, 'domains' => $updated));
}

if ($act === 'unpublish') {
  $slug = isset($d['slug']) ? $d['slug'] : '';
  if (!valid_slug($slug)) fail('Bad name');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  rrmdir($SITES . '/' . $slug);   /* the name stays reserved for this account, so nobody else can take its domains */
  out(array('ok' => true));
}

if ($act === 'sites') {
  $list = array();
  $mine = lb_my_slugs($ME, $DATA, $SITES);
  foreach (scandir($SITES) as $x) if ($x[0] !== '.' && is_dir($SITES . '/' . $x) && isset($mine[$x])) $list[] = array('slug' => $x, 'url' => $BASE . '/sites/' . $x . '/', 'updated' => filemtime($SITES . '/' . $x) * 1000);
  out(array('ok' => true, 'sites' => $list));
}

if ($act === 'leads') {
  $since = isset($d['since']) ? (float)$d['since'] : 0;
  $all = jread($DATA . '/leads.json', array());
  $mine = lb_my_slugs($ME, $DATA, $SITES); $fids = array();
  if (isset($d['forms']) && is_array($d['forms'])) foreach (array_slice($d['forms'], 0, 2000) as $fi) if (is_string($fi) && $fi !== '') $fids[$fi] = 1;
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
  $all = array_filter($all, function ($l) use ($mine, $fids, $IS_ADMIN) { $s = isset($l['site']) ? $l['site'] : ''; return ($s !== '' && isset($mine[$s])) || (isset($l['formId']) && isset($fids[$l['formId']])) || ($s === '' && $IS_ADMIN && !$fids); });
  $res = array(); foreach ($all as $l) if ($l['ts'] > $since || (isset($l['payment']['ts']) && $l['payment']['ts'] > $since)) $res[] = $l;
  out(array('ok' => true, 'leads' => $res, 'now' => round(microtime(true) * 1000)));
}

if ($act === 'deletelead') {
  $lids = isset($d['lids']) && is_array($d['lids']) ? $d['lids'] : array();
  $all = jread($DATA . '/leads.json', array());
  $mine = lb_my_slugs($ME, $DATA, $SITES);
  $all = array_values(array_filter($all, function ($l) use ($lids, $mine, $IS_ADMIN) { $s = isset($l['site']) ? $l['site'] : ''; $ok = isset($mine[$s]) || ($s === '' && $IS_ADMIN) || $s === ''; return !($ok && in_array($l['lid'], $lids, true)); }));
  jwrite($DATA . '/leads.json', $all);
  out(array('ok' => true));
}

/* Smart Insights — events since a time (the builder merges them into Analytics) */
if ($act === 'events') {
  $since = isset($d['since']) ? (float)$d['since'] : 0; $res = array(); $mine = lb_my_slugs($ME, $DATA, $SITES);
  $from = max($since / 1000, time() - 90 * 86400);
  for ($day = strtotime(gmdate('Y-m-d', (int)$from)); $day <= time() && count($res) < 30000; $day += 86400) {
    $f = $DATA . '/ev/' . gmdate('Y-m-d', $day) . '.ndjson'; if (!file_exists($f)) continue;
    $fh = @fopen($f, 'r'); if (!$fh) continue;
    while (($line = fgets($fh)) !== false && count($res) < 30000) { $e = json_decode($line, true); if (is_array($e) && $e['ts'] > $since && (isset($mine[isset($e['site']) ? $e['site'] : '']) || ($IS_ADMIN && empty($e['site'])))) $res[] = $e; }
    fclose($fh);
  }
  out(array('ok' => true, 'events' => $res, 'now' => round(microtime(true) * 1000)));
}

/* ---------------- AI Consultant ----------------
   Your own API key (BYOK) is saved here ENCRYPTED and never sent back to the browser.
   Without your own key, the platform key in /etc/launchbuilder/ai.json is used (with a daily limit). */
function ai_secret($DATA) {
  $f = $DATA . '/secret.key';
  if (!file_exists($f)) { @file_put_contents($f, base64_encode(random_bytes(32))); @chmod($f, 0600); }
  return base64_decode((string)@file_get_contents($f));
}
function ai_enc($plain, $DATA) { $iv = random_bytes(12); $tag = ''; $c = openssl_encrypt($plain, 'aes-256-gcm', ai_secret($DATA), OPENSSL_RAW_DATA, $iv, $tag); return base64_encode($iv . $tag . $c); }
function ai_dec($blob, $DATA) { $b = base64_decode((string)$blob); if (strlen($b) < 29) return ''; $p = openssl_decrypt(substr($b, 28), 'aes-256-gcm', ai_secret($DATA), OPENSSL_RAW_DATA, substr($b, 0, 12), substr($b, 12, 16)); return $p === false ? '' : $p; }
function ai_models() { return array('claude' => 'claude-sonnet-5-5', 'openai' => 'gpt-4o', 'gemini' => 'gemini-flash-latest', 'deepseek' => 'deepseek-chat'); }
function ai_post_raw($url, $headers, $body) {
  $ch = curl_init($url);
  curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 170, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_HTTPHEADER => array_merge(array('Content-Type: application/json'), $headers), CURLOPT_POSTFIELDS => json_encode($body)));
  $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); curl_close($ch);
  if ($r === false) return array(0, array(), 'Could not reach the AI service: ' . $err);
  $j = json_decode($r, true); if (!is_array($j)) $j = array();
  return array($code, $j, $code >= 400 ? (isset($j['error']['message']) ? $j['error']['message'] : ('HTTP ' . $code)) : '');
}
/* "busy" answers (high demand, rate limit, overloaded) → wait a moment and retry, then try the next model in the list */
function ai_busy($code, $msg) { return in_array($code, array(0, 429, 500, 502, 503, 504, 529), true) || preg_match('/high demand|overloaded|unavailable|try again later|resource.?exhausted|rate.?limit/i', $msg); }
/* the model was switched off by the AI company ("no longer available to new users", "not found", "deprecated") */
function ai_retired($code, $msg) { return preg_match('/no longer available|deprecated|not found|does not exist|not supported|unknown model|invalid model|no such model|update your code/i', $msg) || $code === 404; }
/* Gemini: the newest "flash" models this key can use (asked from Google, remembered for a day) */
function ai_gemini_models($key) {
  global $DATA; $cf = $DATA . '/ai-gemini-models.json'; $c = jread($cf, array());
  if (!empty($c['t']) && $c['t'] > time() - 86400 && !empty($c['m'])) return $c['m'];
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => array('x-goog-api-key: ' . $key)));
  $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
  $ids = array(); if (isset($j['models'])) foreach ($j['models'] as $m) if (in_array('generateContent', isset($m['supportedGenerationMethods']) ? $m['supportedGenerationMethods'] : array(), true)) $ids[] = preg_replace('#^models/#', '', $m['name']);
  $ver = function ($x) { return preg_match('/gemini-(\d+(?:\.\d+)?)/', $x, $mm) ? (float)$mm[1] : 0; };
  $fl = array_values(array_filter($ids, function ($x) { return preg_match('/^gemini-\d+(\.\d+)?-flash$/', $x); })); usort($fl, function ($a, $b) use ($ver) { return $ver($b) < $ver($a) ? -1 : 1; });
  $lt = array_values(array_filter($ids, function ($x) { return preg_match('/^gemini-(flash|flash-lite)-latest$/', $x); }));
  $out = array_merge($fl, $lt); if ($out) jwrite($cf, array('t' => time(), 'm' => $out));
  return $out ? $out : array('gemini-flash-latest', 'gemini-flash-lite-latest');
}
function ai_post_models($models, $build, $more = null) {
  $last = ''; $queue = array_values(array_unique(array_filter($models))); $tried = array(); $moreUsed = false;
  while ($queue) {
    $m = array_shift($queue); if (isset($tried[$m])) continue; $tried[$m] = 1;
    for ($try = 0; $try < 2; $try++) {
      list($url, $headers, $body) = $build($m);
      list($code, $j, $err) = ai_post_raw($url, $headers, $body);
      if ($err === '') return $j;
      $last = $err;
      if (ai_retired($code, $err)) {   /* switched off → the model they suggest, then the newest ones */
        if (preg_match_all('#models/([a-z0-9][\w.-]*[a-z0-9])#i', $err, $mm)) { $s = end($mm[1]); if ($s && $s !== $m) array_unshift($queue, $s); }
        if ($more && !$moreUsed) { $moreUsed = true; $queue = array_merge($queue, $more()); }
        break;
      }
      if (!ai_busy($code, $err)) fail('AI service error: ' . $err);
      if ($try === 0) { usleep(1500000); continue; }
      if ($more && !$moreUsed) { $moreUsed = true; $queue = array_merge($queue, $more()); }
    }
  }
  if (ai_busy(0, $last)) fail('The AI is very busy right now. Please try again in a minute.');
  fail('AI service error: ' . $last);
}
function ai_post($url, $headers, $body) { list($code, $j, $err) = ai_post_raw($url, $headers, $body); if ($err !== '') fail('AI service error: ' . $err); return $j; }
function ai_run($prov, $key, $model, $system, $msgs, $max, $files = array()) {
  if ($prov === 'claude') {
    if ($files && $msgs) { $li = count($msgs) - 1; $c = array(); foreach ($files as $f) $c[] = $f['kind'] === 'pdf' ? array('type' => 'document', 'source' => array('type' => 'base64', 'media_type' => 'application/pdf', 'data' => $f['b64'])) : array('type' => 'image', 'source' => array('type' => 'base64', 'media_type' => $f['mime'], 'data' => $f['b64'])); $c[] = array('type' => 'text', 'text' => $msgs[$li]['content']); $msgs[$li]['content'] = $c; }
    $j = ai_post_models(array($model), function ($m) use ($key, $max, $system, $msgs) { return array('https://api.anthropic.com/v1/messages', array('x-api-key: ' . $key, 'anthropic-version: 2023-06-01'), array('model' => $m, 'max_tokens' => min($max, 12000), 'system' => $system, 'messages' => $msgs)); });
    $t = ''; if (isset($j['content'])) foreach ($j['content'] as $c) if (isset($c['type']) && $c['type'] === 'text') $t .= $c['text']; return $t;
  }
  if ($prov === 'gemini') {
    $cs = array(); foreach ($msgs as $m) $cs[] = array('role' => $m['role'] === 'assistant' ? 'model' : 'user', 'parts' => array(array('text' => $m['content'])));
    if ($files && $cs) { $li = count($cs) - 1; foreach ($files as $f) array_unshift($cs[$li]['parts'], array('inline_data' => array('mime_type' => $f['mime'], 'data' => $f['b64']))); }
    $j = ai_post_models(array($model), function ($m) use ($key, $max, $system, $cs) { return array('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($m) . ':generateContent', array('x-goog-api-key: ' . $key), array('systemInstruction' => array('parts' => array(array('text' => $system))), 'contents' => $cs, 'generationConfig' => array('maxOutputTokens' => $max))); }, function () use ($key) { return ai_gemini_models($key); });
    $t = ''; if (isset($j['candidates'][0]['content']['parts'])) foreach ($j['candidates'][0]['content']['parts'] as $p) $t .= isset($p['text']) ? $p['text'] : ''; return $t;
  }
  $url = $prov === 'deepseek' ? 'https://api.deepseek.com/chat/completions' : 'https://api.openai.com/v1/chat/completions';
  if ($files && $msgs && $prov === 'openai') { $li = count($msgs) - 1; $c = array(array('type' => 'text', 'text' => $msgs[$li]['content'])); foreach ($files as $f) $c[] = $f['kind'] === 'pdf' ? array('type' => 'file', 'file' => array('filename' => 'document.pdf', 'file_data' => 'data:application/pdf;base64,' . $f['b64'])) : array('type' => 'image_url', 'image_url' => array('url' => 'data:' . $f['mime'] . ';base64,' . $f['b64'])); $msgs[$li]['content'] = $c; }
  if ($files && $prov === 'deepseek') fail('DeepSeek can\'t read pictures or PDFs — use Gemini, ChatGPT or Claude for this.');
  $j = ai_post_models($prov === 'openai' ? array($model, 'gpt-4o-mini') : array($model), function ($m) use ($url, $key, $max, $system, $msgs) { return array($url, array('Authorization: Bearer ' . $key), array('model' => $m, 'max_tokens' => min($max, 8000), 'messages' => array_merge(array(array('role' => 'system', 'content' => $system)), $msgs))); });
  return isset($j['choices'][0]['message']['content']) ? $j['choices'][0]['message']['content'] : '';
}
$AIF = $DATA . '/ai-' . $KID . '.json';
function ai_platform() { $p = @json_decode((string)@file_get_contents('/etc/launchbuilder/ai.json'), true); return is_array($p) && !empty($p['key']) && !empty($p['provider']) ? $p : null; }

if ($act === 'aistatus') {
  $mine = jread($AIF, array()); $pl = ai_platform();
  out(array('ok' => true, 'own' => !empty($mine['enc']) ? array('provider' => $mine['provider'], 'model' => $mine['model'], 'last4' => $mine['last4']) : null, 'platform' => $pl ? array('provider' => $pl['provider'], 'limit' => isset($pl['daily_limit']) ? (int)$pl['daily_limit'] : 40) : null));
}
if ($act === 'aikey') {
  if (!empty($d['remove'])) { @unlink($AIF); out(array('ok' => true, 'own' => null)); }
  $prov = isset($d['provider']) ? (string)$d['provider'] : ''; $mods = ai_models();
  if (!isset($mods[$prov])) fail('Choose an AI provider.');
  $k = trim(isset($d['apikey']) ? (string)$d['apikey'] : ''); if (strlen($k) < 20 || strlen($k) > 300) fail('That API key looks wrong — paste the full key.');
  $model = preg_replace('/[^A-Za-z0-9._:-]/', '', clean_str(isset($d['model']) ? $d['model'] : '', 80)); if ($model === '') $model = $mods[$prov];
  if (!empty($d['test'])) { $txt = ai_run($prov, $k, $model, 'Reply with the single word OK.', array(array('role' => 'user', 'content' => 'Test')), 20); if (trim($txt) === '') fail('The key was accepted but the AI returned nothing. Check the model name.'); }
  jwrite($AIF, array('provider' => $prov, 'model' => $model, 'enc' => ai_enc($k, $DATA), 'last4' => substr($k, -4), 'saved' => time()));
  @chmod($AIF, 0600);
  out(array('ok' => true, 'own' => array('provider' => $prov, 'model' => $model, 'last4' => substr($k, -4))));
}
if ($act === 'ai') {
  @set_time_limit(180);
  $system = clean_str(isset($d['system']) ? $d['system'] : '', 20000);
  $max = max(200, min(24000, (int)(isset($d['max']) ? $d['max'] : 1500)));   /* v154: up to 24k for long copies (Gemini); others keep their own limit below */
  $msgs = array(); if (isset($d['messages']) && is_array($d['messages'])) foreach (array_slice($d['messages'], -16) as $m) {
    if (!is_array($m) || !isset($m['content'])) continue;
    $msgs[] = array('role' => (isset($m['role']) && $m['role'] === 'assistant') ? 'assistant' : 'user', 'content' => clean_str($m['content'], 60000));
  }
  if (!$msgs) fail('Ask a question first.');
  /* pictures / PDFs the user attached in AI Studio (max 6 files, 15 MB in total) */
  $files = array(); $tot = 0;
  if (isset($d['files']) && is_array($d['files'])) foreach (array_slice($d['files'], 0, 6) as $f) {
    if (!is_array($f) || empty($f['b64']) || !preg_match('#^(image/(png|jpeg|webp|gif)|application/pdf)$#', isset($f['mime']) ? $f['mime'] : '')) continue;
    $b = preg_replace('/[^A-Za-z0-9+\/=]/', '', (string)$f['b64']); $tot += strlen($b); if ($tot > 20000000) fail('The attached files are too big together — keep them under 15 MB.');
    $files[] = array('kind' => $f['mime'] === 'application/pdf' ? 'pdf' : 'image', 'mime' => $f['mime'], 'b64' => $b);
  }
  $mine = jread($AIF, array());
  if (!empty($mine['enc'])) { $k = ai_dec($mine['enc'], $DATA); if ($k === '') fail('Your saved AI key could not be read — save it again.'); $txt = ai_run($mine['provider'], $k, $mine['model'], $system, $msgs, $max, $files); $src = 'own'; }
  else {
    $pl = ai_platform(); if (!$pl) fail('NO_AI_KEY');
    $lim = isset($pl['daily_limit']) ? (int)$pl['daily_limit'] : 40; $uf = $DATA . '/ai-usage.json'; $use = jread($uf, array()); $uk = $KID . '-' . gmdate('Y-m-d');
    foreach ($use as $uk2 => $n) if (substr($uk2, -10) !== gmdate('Y-m-d')) unset($use[$uk2]);
    if ((isset($use[$uk]) ? $use[$uk] : 0) >= $lim) fail('Daily AI limit reached (' . $lim . ' questions). Add your own API key in AI Consultant → Settings to keep going.');
    $use[$uk] = (isset($use[$uk]) ? $use[$uk] : 0) + 1; jwrite($uf, $use);
    $mods = ai_models(); $txt = ai_run($pl['provider'], $pl['key'], !empty($pl['model']) ? $pl['model'] : $mods[$pl['provider']], $system, $msgs, $max, $files); $src = 'platform';
  }
  if (trim($txt) === '') fail('The AI returned an empty answer. Try again.');
  out(array('ok' => true, 'text' => $txt, 'source' => $src));
}

/* ---------------- Lead Finder: find local businesses on Google (Places API) ----------------
   The Google key is saved on this server only (encrypted). Every account gets a monthly number of searches. */
function lf_url() { return getenv('LB_PLACES_URL') ?: 'https://places.googleapis.com/v1/places:searchText'; }   /* the env var is only for testing */
function lf_cfg() { global $DATA; return jread($DATA . '/places.json', array()); }
function lf_month() { return gmdate('Y-m'); }
function lf_used($kid) { global $DATA; $u = jread($DATA . '/places-usage.json', array()); return (isset($u[$kid]) && $u[$kid]['m'] === lf_month()) ? (int)$u[$kid]['n'] : 0; }
function lf_limit() { global $IS_ADMIN; $c = lf_cfg(); if ($IS_ADMIN) return 0; return isset($c['limit']) ? (int)$c['limit'] : 100; }
/* v103 — every account connects its OWN Google key (saved encrypted, per account).
   The admin's server key is only used by the admin — and by everyone else only if the admin switches on "share". */
function lf_kfile() { global $DATA, $KID; $d = $DATA . '/places-keys'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d . '/' . $KID . '.json'; }
function lf_mine() { return jread(lf_kfile(), array()); }
function lf_shared() { $c = lf_cfg(); return !empty($c['enc']) && !empty($c['share']); }   /* v104: the server key is used only when the admin shares it — otherwise everyone (admin too) connects a key first */
function lf_test_key($k) {
  if (!preg_match('/^[A-Za-z0-9_\-]{20,80}$/', $k)) fail('That does not look like a Google API key (it starts with AIza…).');
  list($code, $j, $err) = ai_post_raw(lf_url(), array('X-Goog-Api-Key: ' . $k, 'X-Goog-FieldMask: places.id'), array('textQuery' => 'cafe in Delhi', 'pageSize' => 1));
  if ($code !== 200) fail('Google did not accept the key: ' . ($err ?: (isset($j['error']['message']) ? $j['error']['message'] : 'HTTP ' . $code)) . ' — make sure "Places API (New)" is enabled for this key and billing is on.');
}
if ($act === 'lf_status') {
  $c = lf_cfg(); $m = lf_mine(); $own = !empty($m['enc']); $sh = lf_shared();
  $lim = $own || $IS_ADMIN ? 0 : lf_limit(); $used = lf_used($KID);
  out(array('ok' => true, 'ready' => $own || $sh, 'own' => $own ? array('tail' => $m['tail'], 'saved' => $m['saved']) : null, 'using' => $own ? 'own' : ($sh ? 'shared' : ''),
    'limit' => $lim, 'used' => $used, 'left' => $lim ? max(0, $lim - $used) : -1, 'admin' => $IS_ADMIN, 'perUser' => isset($c['limit']) ? (int)$c['limit'] : 100,
    'server' => $IS_ADMIN ? array('on' => !empty($c['enc']), 'tail' => isset($c['tail']) ? $c['tail'] : '', 'share' => !empty($c['share'])) : null));
}
if ($act === 'lf_key') {   /* any account: connect / remove its own key */
  if (!empty($d['remove'])) { @unlink(lf_kfile()); out(array('ok' => true)); }
  $k = trim(isset($d['gkey']) ? (string)$d['gkey'] : ''); lf_test_key($k);
  jwrite(lf_kfile(), array('enc' => ai_enc($k, $DATA), 'tail' => substr($k, -4), 'saved' => time())); @chmod(lf_kfile(), 0600);
  out(array('ok' => true, 'tail' => substr($k, -4)));
}
if ($act === 'lf_setup') {
  if (!$IS_ADMIN) fail('Only the admin can set the Google key.');
  $c = lf_cfg(); $k = trim(isset($d['gkey']) ? (string)$d['gkey'] : '');
  if ($k !== '') { lf_test_key($k); $c['enc'] = ai_enc($k, $DATA); $c['tail'] = substr($k, -4); }
  if (isset($d['limit'])) $c['limit'] = max(0, (int)$d['limit']);
  if (isset($d['share'])) $c['share'] = !empty($d['share']);
  if (!empty($d['remove'])) unset($c['enc'], $c['tail']);
  jwrite($DATA . '/places.json', $c); out(array('ok' => true, 'ready' => !empty($c['enc']), 'tail' => isset($c['tail']) ? $c['tail'] : ''));
}
if ($act === 'lf_search') {
  @set_time_limit(90);
  $c = lf_cfg(); $m = lf_mine(); $own = !empty($m['enc']);
  if (!$own && !lf_shared()) fail('NO_PLACES_KEY');
  $city = clean_str(trim(isset($d['city']) ? $d['city'] : ''), 80); $q = clean_str(trim(isset($d['q']) ? $d['q'] : ''), 120);
  if ($city === '' || $q === '') fail('Type a city and a business type.');
  $n = max(20, min(60, (int)(isset($d['n']) ? $d['n'] : 20)));
  $lim = $own ? 0 : lf_limit(); $used = lf_used($KID); if ($lim && $used >= $lim) fail('You have used all ' . $lim . ' free searches for this month — connect your own Google key for unlimited searches.');
  $key = ai_dec($own ? $m['enc'] : $c['enc'], $DATA);
  $mask = 'places.id,places.displayName,places.formattedAddress,places.addressComponents,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.primaryTypeDisplayName,places.googleMapsUri,places.businessStatus,nextPageToken';
  $out = array(); $tok = '';
  for ($page = 0; $page < $n / 20; $page++) {
    $body = array('textQuery' => $q . ' in ' . $city, 'pageSize' => 20, 'languageCode' => 'en', 'regionCode' => 'IN');
    if ($tok !== '') $body['pageToken'] = $tok;
    list($code, $j, $err) = ai_post_raw(lf_url(), array('X-Goog-Api-Key: ' . $key, 'X-Goog-FieldMask: ' . $mask), $body);
    if ($code !== 200) { if ($out) break; fail('Google search failed: ' . ($err ?: 'HTTP ' . $code)); }
    foreach ((isset($j['places']) ? $j['places'] : array()) as $p) {
      $loc = ''; foreach ((isset($p['addressComponents']) ? $p['addressComponents'] : array()) as $ac) if (in_array('locality', isset($ac['types']) ? $ac['types'] : array(), true)) { $loc = isset($ac['longText']) ? $ac['longText'] : ''; break; }
      $out[] = array('id' => $p['id'], 'name' => isset($p['displayName']['text']) ? $p['displayName']['text'] : '', 'address' => isset($p['formattedAddress']) ? $p['formattedAddress'] : '',
        'city' => $loc, 'phone' => isset($p['nationalPhoneNumber']) ? $p['nationalPhoneNumber'] : '', 'intl' => isset($p['internationalPhoneNumber']) ? $p['internationalPhoneNumber'] : '',
        'website' => isset($p['websiteUri']) ? $p['websiteUri'] : '', 'rating' => isset($p['rating']) ? $p['rating'] : 0, 'reviews' => isset($p['userRatingCount']) ? (int)$p['userRatingCount'] : 0,
        'category' => isset($p['primaryTypeDisplayName']['text']) ? $p['primaryTypeDisplayName']['text'] : '', 'maps' => isset($p['googleMapsUri']) ? $p['googleMapsUri'] : '',
        'open' => !isset($p['businessStatus']) || $p['businessStatus'] === 'OPERATIONAL');
    }
    $tok = isset($j['nextPageToken']) ? $j['nextPageToken'] : ''; if ($tok === '') break;
    usleep(400000);
  }
  $u = jread($DATA . '/places-usage.json', array()); $u[$KID] = array('m' => lf_month(), 'n' => $used + 1); jwrite($DATA . '/places-usage.json', $u);
  out(array('ok' => true, 'results' => $out, 'left' => $lim ? max(0, $lim - $used - 1) : -1, 'limit' => $lim));
}

/* ---------------- natural (human-sounding) AI voice for voice chat — Gemini speech ---------------- */
function ai_tts_models($key) {
  global $DATA; $cf = $DATA . '/ai-tts-models.json'; $c = jread($cf, array());
  if (!empty($c['ids']) && isset($c['ts']) && $c['ts'] > time() - 86400) return $c['ids'];
  $ids = array();
  list($code, $b) = array(0, '');
  $ch = curl_init('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_HTTPHEADER => array('x-goog-api-key: ' . $key)));
  $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
  if (isset($j['models'])) foreach ($j['models'] as $m) { $id = preg_replace('#^models/#', '', isset($m['name']) ? $m['name'] : ''); if (strpos($id, 'tts') !== false) $ids[] = $id; }
  usort($ids, function ($a, $b) { $fa = strpos($a, 'flash') !== false ? 0 : 1; $fb = strpos($b, 'flash') !== false ? 0 : 1; return $fa !== $fb ? $fa - $fb : strcmp($b, $a); });
  if (!$ids) $ids = array('gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts');
  jwrite($cf, array('ids' => $ids, 'ts' => time())); return $ids;
}
if ($act === 'tts') {
  @set_time_limit(60);
  $text = clean_str(isset($d['text']) ? $d['text'] : '', 1800); if (trim($text) === '') fail('Nothing to say.');
  $voice = preg_replace('/[^A-Za-z]/', '', isset($d['voice']) ? (string)$d['voice'] : 'Kore') ?: 'Kore';
  $style = clean_str(isset($d['style']) ? $d['style'] : '', 200);
  $mine = jread($AIF, array()); $key = '';
  if (!empty($mine['enc']) && $mine['provider'] === 'gemini') $key = ai_dec($mine['enc'], $DATA);
  if ($key === '') { $pl = ai_platform(); if ($pl && $pl['provider'] === 'gemini') $key = $pl['key']; }
  if ($key === '') fail('NO_TTS');
  $body = array('contents' => array(array('parts' => array(array('text' => ($style !== '' ? $style . ': ' : '') . $text)))),
    'generationConfig' => array('responseModalities' => array('AUDIO'), 'speechConfig' => array('voiceConfig' => array('prebuiltVoiceConfig' => array('voiceName' => $voice)))));
  $last = '';
  foreach (array_slice(ai_tts_models($key), 0, 3) as $m) {
    list($code, $j, $err) = ai_post_raw('https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($m) . ':generateContent', array('x-goog-api-key: ' . $key), $body);
    if (isset($j['candidates'][0]['content']['parts'])) foreach ($j['candidates'][0]['content']['parts'] as $pt) if (isset($pt['inlineData']['data'])) {
      $mt = isset($pt['inlineData']['mimeType']) ? $pt['inlineData']['mimeType'] : 'audio/L16;rate=24000';
      out(array('ok' => true, 'b64' => $pt['inlineData']['data'], 'mime' => $mt, 'model' => $m));
    }
    $last = $err !== '' ? $err : (isset($j['error']['message']) ? $j['error']['message'] : 'no audio');
    if ($code === 429) break;
  }
  fail('Voice: ' . $last);
}

/* ---------------- voice notes on leads (recorded in the pipeline) ---------------- */
$VDIR = $DATA . '/voice/' . $KID;
if ($act === 'voice') {
  $b = base64_decode(isset($d['data']) ? (string)$d['data'] : '', true);
  if ($b === false || strlen($b) < 200) fail('Empty recording.');
  if (strlen($b) > 8 * 1024 * 1024) fail('Recording is too long (max about 5 minutes).');
  if (!is_dir($VDIR)) @mkdir($VDIR, 0755, true);
  $id = 'v' . bin2hex(random_bytes(8));
  $type = preg_match('#^audio/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;.*)?$#', isset($d['type']) ? (string)$d['type'] : '') ? preg_replace('/;.*/', '', $d['type']) : 'audio/webm';
  if (!@file_put_contents($VDIR . '/' . $id . '.bin', $b)) fail('Could not save the recording — check folder permissions of lb-data.');
  @file_put_contents($VDIR . '/' . $id . '.type', $type);
  out(array('ok' => true, 'id' => $id));
}
if ($act === 'voiceget' || $act === 'voicedel') {
  $id = preg_replace('/[^a-z0-9]/', '', isset($d['id']) ? (string)$d['id'] : '');
  $f = $VDIR . '/' . $id . '.bin';
  if ($id === '' || !file_exists($f)) fail('Recording not found.');
  if ($act === 'voicedel') { @unlink($f); @unlink($VDIR . '/' . $id . '.type'); out(array('ok' => true)); }
  out(array('ok' => true, 'type' => (string)@file_get_contents($VDIR . '/' . $id . '.type') ?: 'audio/webm', 'data' => base64_encode((string)file_get_contents($f))));
}

/* VPS check, step by step: does the domain point here, is it connected, does it open the site, is https on? */
if ($act === 'vcheck') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $bare = preg_replace('/^www\./', '', $domain); $v = vps_info();
  $ips = @gethostbynamel($domain); $ips = $ips ? array_values(array_unique($ips)) : array();
  $wips = @gethostbynamel('www.' . $bare); $wips = $wips ? array_values(array_unique($wips)) : array();
  /* AAAA (IPv6) records that point somewhere else break https and show the old host to some visitors */
  $v6 = array(); foreach ((array)@dns_get_record($domain, DNS_AAAA) as $rr) if (!empty($rr['ipv6'])) $v6[] = $rr['ipv6'];
  $vj = jread($DATA . '/vps.json', array()); $my6 = isset($vj['ip6']) ? $vj['ip6'] : '';
  $bad6 = array(); foreach ($v6 as $x) if ($my6 === '' || inet_pton($x) !== @inet_pton($my6)) $bad6[] = $x;
  $map = jread($DATA . '/domains.json', array()); $target = isset($map[$bare]) ? $map[$bare] : '';
  $slug = $target !== '' ? explode('/', $target)[0] : '';
  $opens = 0; $ours = false; $https = 0; $herr = '';
  if (function_exists('curl_init') && $ips) {
    /* follow the http → https redirect that is added once the certificate exists */
    $c = curl_init('http://' . $domain . '/lb-server.php?action=info'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    $b = curl_exec($c); curl_close($c); $j = json_decode((string)$b, true); $ours = is_array($j) && isset($j['app']) && $j['app'] === 'launchbuilder';
    $c = curl_init('http://' . $domain . '/'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    curl_exec($c); $opens = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
    $c = curl_init('https://' . $domain . '/'); curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_NOBODY => true, CURLOPT_TIMEOUT => 8, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
    curl_exec($c); $https = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); $herr = curl_error($c); curl_close($c);
  }
  out(array('ok' => true, 'domain' => $domain, 'server_ip' => $v['ip'], 'dns' => $ips, 'www_dns' => $wips,
    'points_here' => $v['ip'] !== '' && in_array($v['ip'], $ips, true), 'connected' => $target !== '', 'published' => $slug !== '' && is_dir($SITES . '/' . $slug),
    'ours' => $ours, 'opens' => $opens, 'https' => $https, 'https_err' => substr($herr, 0, 140), 'aaaa' => $v6, 'bad_aaaa' => $bad6, 'mine' => $target === '' || lb_dom_mine($bare, $ME, $DATA)));
}

/* full step-by-step check of one domain — tells the user exactly which step is missing */
if ($act === 'diag') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $base = dirname(dirname(__DIR__)); $sites = array();
  $list = @scandir($base);
  if (is_array($list)) foreach ($list as $x) if ($x[0] !== '.' && @is_dir($base . '/' . $x . '/public_html')) $sites[] = $x;
  $folder = domain_folder($domain);
  $files = array(); if ($folder !== '') { $fl = @scandir($folder); if (is_array($fl)) foreach ($fl as $x) if ($x[0] !== '.') $files[] = $x; }
  $ips = @gethostbynamel($domain); $mine = @gethostbynamel(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST']));
  list($c1, $b1, $e1) = lb_get('http://' . $domain . '/lb-site.txt');
  list($c2, $b2, $e2) = lb_get('http://' . $domain . '/');
  list($c3, $b3, $e3) = lb_get('https://' . $domain . '/');
  $deploys = jread($DATA . '/deploys.json', array());
  out(array('ok' => true, 'version' => 8, 'domain' => $domain,
    'dns' => $ips ? $ips : array(), 'builder_ips' => $mine ? $mine : array(),
    'can_list' => is_array($list), 'websites' => array_slice($sites, 0, 30),
    'folder' => $folder !== '', 'writable' => $folder !== '' && is_writable($folder), 'files' => array_slice($files, 0, 12),
    'copied' => $folder !== '' && file_exists($folder . '/lb-site.txt'), 'linked' => isset($deploys[$domain]) ? $deploys[$domain] : '',
    'http_marker' => $c1, 'marker_ok' => $c1 === 200 && strlen(trim($b1)) > 0 && strlen($b1) < 200,
    'http_home' => $c2, 'https_home' => $c3, 'https_err' => $e3 ? substr($e3, 0, 120) : ''));
}

/* put a published site into the domain's own Hostinger website folder */
if ($act === 'deploy') {
  if (vps_info()) out(array('ok' => true, 'deployed' => false, 'reason' => 'nofolder'));   /* VPS: nginx serves domains directly */
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $slug = isset($d['slug']) ? $d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain) || !valid_slug($slug)) fail('Invalid domain');
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  $deploys = jread($DATA . '/deploys.json', array());
  foreach ($deploys as $dm => $tg) if ($tg === $target && $dm !== $domain) unset($deploys[$dm]);
  $err = deploy_to($domain, $target, $SITES);
  if ($err === 'nofolder') out(array('ok' => true, 'deployed' => false, 'reason' => 'nofolder'));
  if ($err !== '') fail($err);
  $deploys[$domain] = $target; jwrite($DATA . '/deploys.json', $deploys);
  out(array('ok' => true, 'deployed' => true));
}

/* check from the server itself whether a domain really reaches THIS hosting folder */
if ($act === 'probe') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  if (!preg_match('/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/', $domain)) fail('Invalid domain');
  $res = array('ok' => true, 'domain' => $domain, 'code' => 0, 'ours' => false, 'page' => 0);
  $get = function ($url) {
    if (function_exists('curl_init')) {
      $c = curl_init($url);
      curl_setopt_array($c, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0, CURLOPT_USERAGENT => 'LaunchBuilder-check'));
      $body = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
      return array($code, $body === false ? '' : (string)$body);
    }
    $ctx = stream_context_create(array('http' => array('timeout' => 10, 'ignore_errors' => true, 'header' => "User-Agent: LaunchBuilder-check\r\n"), 'ssl' => array('verify_peer' => false, 'verify_peer_name' => false)));
    $body = @file_get_contents($url, false, $ctx); $code = 0;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $code = (int)$m[1];
    return array($code, $body === false ? '' : (string)$body);
  };
  list($c1, $b1) = $get('http://' . $domain . '/lb-server.php?action=info');  // $get follows redirects
  $res['code'] = $c1;
  $j = json_decode($b1, true);
  $res['ours'] = is_array($j) && isset($j['app']) && $j['app'] === 'launchbuilder';
  if ($res['ours']) { list($c2, $b2) = $get('http://' . $domain . '/'); $res['page'] = $c2; }
  $res['folder'] = domain_folder($domain) !== '';
  if (!$res['ours']) { list($c3, $b3) = $get('http://' . $domain . '/lb-site.txt'); $res['site'] = $c3 === 200 && trim($b3) !== '' && strlen($b3) < 200; if ($res['site']) $res['code'] = 200; }
  out($res);
}

/* connect your own domain (DNS A record → this VPS) to one of YOUR published websites — any number of sites, each with its own domain */
if ($act === 'domain') {
  $domain = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $slug = isset($d['slug']) ? $d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  if (!valid_slug($slug)) fail('Publish the site first');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  /* this website (or page) had another custom domain → replace it (free subdomains stay) */
  foreach ($map as $dm => $sl) if ($sl === $target && (!isset($dw[$dm]['kind']) || $dw[$dm]['kind'] !== 'sub') && lb_is_me(isset($dw[$dm]['uid']) ? $dw[$dm]['uid'] : '', $ME)) { unset($map[$dm]); unset($dw[$dm]); }
  /* disconnect a named domain (works even if it was connected to another page of the site) */
  $rm = preg_replace('/^www\./', '', strtolower(trim(isset($d['remove']) ? (string)$d['remove'] : '')));
  if ($rm !== '' && isset($map[$rm])) {
    if (!lb_is_me(isset($dw[$rm]['uid']) ? $dw[$rm]['uid'] : '', $ME)) fail('This domain belongs to another account.');
    unset($map[$rm]); unset($dw[$rm]);
  }
  if ($domain !== '') {
    $bare = preg_replace('/^www\./', '', $domain);
    if (!lb_valid_domain($bare)) fail('Invalid domain');
    $pl = lb_platform_host($bare, $DATA);
    if ($pl === 'app') fail('That is the builder\'s own address — use another domain for your website.');
    if ($pl === 'sub') fail('Addresses ending in this platform\'s domain are free subdomains — create it under "Free subdomains" on the Domains page.');
    if (isset($map[$bare]) && !lb_is_me(isset($dw[$bare]['uid']) ? $dw[$bare]['uid'] : '', $ME)) fail('This domain is already connected by another account. If it is yours, contact support.');
    $dl = lb_limit($ME, $DATA, 'dom_limit');
    $dn = 0; foreach ($dw as $o0) if ($o0['uid'] === $ME['uid'] && $o0['kind'] === 'custom') $dn++;
    if ($dl > 0 && !isset($map[$bare]) && $dn >= $dl) fail('LIMIT: Your plan allows ' . $dl . ' own domain' . ($dl > 1 ? 's' : '') . '. Disconnect one or ask for a bigger plan.');
    $map[$bare] = $target; $dw[$bare] = array('uid' => $ME['uid'], 'kind' => 'custom', 'ts' => time());
  }
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '');
  $mineMap = array(); foreach ($map as $dm => $sl) if (lb_is_me(isset($dw[$dm]['uid']) ? $dw[$dm]['uid'] : '', $ME)) $mineMap[$dm] = $sl;
  out(array('ok' => true, 'domains' => $mineMap));
}

/* old "automatic subdomains for every site" switch — admin only (accounts use Free subdomains instead) */
if ($act === 'sitesdomain') {
  if (!$IS_ADMIN) fail('Only the admin can change this.');
  $sub = strtolower(trim(isset($d['domain']) ? (string)$d['domain'] : ''));
  $sub = preg_replace('/^(\*\.|www\.)/', '', $sub);
  if ($sub !== '' && !lb_valid_domain($sub)) fail('Type a domain like mysites.in or sites.mybrand.com');
  $cfg['sites_domain'] = $sub;
  if (!jwrite($DATA . '/config.json', $cfg)) fail('Could not save settings (lb-data folder permissions).');
  out(array('ok' => true, 'sitesDomain' => $sub));
}

/* ================= my account ================= */
function lb_my_subs($ME, $DATA) {
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA); $res = array();
  foreach ($dw as $h => $o) if (isset($o['kind']) && $o['kind'] === 'sub' && isset($map[$h]) && lb_is_me($o['uid'], $ME))
    $res[] = array('host' => $h, 'target' => $map[$h], 'ts' => isset($o['ts']) ? $o['ts'] : 0, 'https' => @file_exists('/etc/nginx/lb-ssl/' . $h . '.conf'));
  usort($res, function ($a, $b) { return $a['ts'] - $b['ts']; });
  return $res;
}
if ($act === 'me') {
  $ts = lb_tenants($DATA);
  out(array('ok' => true, 'uid' => $ME['uid'], 'email' => $ME['email'], 'name' => $ME['name'], 'role' => $ME['role'], 'accounts' => (bool)lb_saas(), 'legacy' => !$TU,
    'tenant' => $ME['tenant'] !== '' && isset($ts[$ME['tenant']]) ? lb_tenant_public($ME['tenant'], $ts[$ME['tenant']]) : null,
    'subBase' => lb_sub_base($ME, $DATA), 'subLimit' => lb_sub_limit($ME, $DATA), 'subsUsed' => count(lb_my_subs($ME, $DATA)), 'siteLimit' => lb_limit($ME, $DATA, 'site_limit'), 'sitesUsed' => lb_count_owned($ME, $DATA, 'site'), 'domLimit' => lb_limit($ME, $DATA, 'dom_limit'), 'domsUsed' => lb_count_owned($ME, $DATA, 'custom'), 'canCreate' => !empty(lb_saas()['service_key']), 'ip' => vps_info()['ip'], 'access' => isset($ME['access']) ? $ME['access'] : null));
}

/* ---------- free subdomains: name.crecapo.tech (or name.<white-label domain>) — 5 per account ---------- */
if ($act === 'subs') out(array('ok' => true, 'subs' => lb_my_subs($ME, $DATA), 'base' => lb_sub_base($ME, $DATA), 'limit' => lb_sub_limit($ME, $DATA)));
if ($act === 'subclaim') {
  $name = strtolower(trim(isset($d['name']) ? (string)$d['name'] : ''));
  $slug = isset($d['slug']) ? (string)$d['slug'] : '';
  $page = isset($d['page']) ? preg_replace('/[^A-Za-z0-9._-]/', '', (string)$d['page']) : '';
  if (!preg_match('/^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/', $name)) fail('Use 1–40 lowercase letters, numbers or dashes (not at the start or end).');
  if (lb_reserved($name)) fail('"' . $name . '" is reserved — choose another name.');
  $base = lb_sub_base($ME, $DATA); if ($base === '') fail('Free subdomains are not set up for this workspace yet.');
  if (!valid_slug($slug) || !is_dir($SITES . '/' . $slug)) fail('Publish this website first.');
  if (!lb_site_mine($slug, $ME, $DATA, $SITES)) fail('This website belongs to another account.');
  $host = $name . '.' . $base;
  foreach (lb_tenants($DATA) as $t) if (!empty($t['app_domain']) && strtolower($t['app_domain']) === $host) fail('"' . $name . '" is taken — choose another name.');
  $target = $page !== '' && $page !== 'index.html' ? $slug . '/' . $page : $slug;
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (isset($map[$host])) {
    if (!(isset($dw[$host]['kind']) && $dw[$host]['kind'] === 'sub' && lb_is_me($dw[$host]['uid'], $ME))) fail('"' . $host . '" is taken — choose another name.');
  } else {
    $lim = lb_sub_limit($ME, $DATA); $used = count(lb_my_subs($ME, $DATA));
    if ($used >= $lim) fail('LIMIT: You can have up to ' . $lim . ' free subdomains. Remove one to add another.');
    $dw[$host] = array('uid' => $ME['uid'], 'kind' => 'sub', 'ts' => time());
  }
  $map[$host] = $target;
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  out(array('ok' => true, 'host' => $host, 'url' => 'https://' . $host . '/', 'subs' => lb_my_subs($ME, $DATA)));
}
if ($act === 'subdel') {
  $host = strtolower(trim(isset($d['host']) ? (string)$d['host'] : ''));
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (!isset($dw[$host]) || $dw[$host]['kind'] !== 'sub' || !lb_is_me($dw[$host]['uid'], $ME)) fail('Subdomain not found.');
  unset($map[$host]); unset($dw[$host]);
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  out(array('ok' => true, 'subs' => lb_my_subs($ME, $DATA)));
}

/* ---------- Google Sheets + email alerts: save / test ---------- */
function lb_remember_forms($ME, $DATA, $ids) {
  if (!$ids) return; $uid = $ME['uid'];
  jmutate($DATA . '/formowners.json', array(), function (&$fo) use ($ids, $uid) { foreach (array_slice($ids, 0, 2000) as $fid) if (is_string($fid) && preg_match('/^[\w-]{3,40}$/', $fid) && !isset($fo[$fid])) $fo[$fid] = $uid; });
}
if ($act === 'gtpl_save') {
  if (!$IS_ADMIN) fail('Only the super admin can add templates.');
  $dir = gtpl_dir($DATA); $list = jread($dir . '/index.json', array());
  $name = trim(clean_str(isset($d['name']) ? $d['name'] : '', 80)); if ($name === '') fail('Give the template a name.');
  $type = (isset($d['type']) && $d['type'] === 'website') ? 'website' : 'landing';
  $k = gtpl_key(isset($d['tkey']) ? $d['tkey'] : ''); $at = -1;
  if ($k !== '') { foreach ($list as $i => $t) if ($t['key'] === $k) $at = $i; if ($at < 0) fail('That template no longer exists.'); }
  else { $sl = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-'); $k = 'g-' . substr($sl !== '' ? $sl : 'template', 0, 50) . '-' . bin2hex(random_bytes(2)); }
  $html = isset($d['html']) ? (string)$d['html'] : '';
  if ($html !== '') { if (strlen($html) > 12000000) fail('The page is too big (over 12 MB) — move big pictures out of the page first.'); file_put_contents($dir . '/' . $k . '.html', $html); }
  elseif ($at < 0) fail('Add the page (HTML) of the template.');
  $hasImg = $at >= 0 && !empty($list[$at]['thumb']);
  if (!empty($d['imgClear'])) { @unlink($dir . '/' . $k . '.img'); $hasImg = false; }
  if (!empty($d['img']) && preg_match('#^data:(image/(?:jpeg|png|webp));base64,(.+)$#s', (string)$d['img'], $m)) {
    $bin = base64_decode($m[2]); if ($bin === false || strlen($bin) > 9000000) fail('The preview picture is too big (max 9 MB).');
    file_put_contents($dir . '/' . $k . '.img', $bin); jwrite($dir . '/' . $k . '.meta.json', array('mime' => $m[1])); $hasImg = true;
  }
  $v = time(); $q = 'lb-server.php?action=gtpl_file&k=' . $k;
  $t = array('key' => $k, 'site' => true, 'name' => $name, 'type' => $type, 'cat' => trim(clean_str(isset($d['cat']) ? $d['cat'] : '', 60)) ?: 'More templates',
    'note' => clean_str(isset($d['note']) ? $d['note'] : '', 200), 'accent' => preg_match('/^#[0-9a-fA-F]{6}$/', isset($d['accent']) ? (string)$d['accent'] : '') ? $d['accent'] : '#6366f1',
    'prompt' => clean_str(isset($d['prompt']) ? $d['prompt'] : ($at >= 0 && isset($list[$at]['prompt']) ? $list[$at]['prompt'] : ''), 8000), 'file' => $q . '&p=html&v=' . $v, 'v' => $v, 't' => $at >= 0 && isset($list[$at]['t']) ? $list[$at]['t'] : $v);
  if ($hasImg) $t['thumb'] = $q . '&v=' . $v . '&p=/thumbs/';   /* the gallery reads "/long/" for the scrolling picture — both give the same picture */
  if ($at >= 0) $list[$at] = $t; else array_unshift($list, $t);
  jwrite($dir . '/index.json', array_values($list));
  out(array('ok' => true, 'template' => $t, 'list' => $list));
}
/* v194: the super admin can also remove (hide) built-in templates for every account — and bring them back */
if ($act === 'gtpl_hide') {
  if (!$IS_ADMIN) fail('Only the super admin can remove templates.');
  $f = gtpl_dir($DATA) . '/hidden.json'; $h = jread($f, array()); $k = clean_str(isset($d['tkey']) ? $d['tkey'] : '', 80);
  if (!empty($d['all'])) $h = array(); elseif (preg_match('/^f-[a-z0-9-]{2,70}$/', $k)) { if (!empty($d['show'])) $h = array_values(array_diff($h, array($k))); elseif (!in_array($k, $h, true)) $h[] = $k; } else fail('Bad template');
  jwrite($f, array_values($h)); out(array('ok' => true, 'hidden' => $h, 'list' => jread(gtpl_dir($DATA) . '/index.json', array())));
}
if ($act === 'gtpl_del') {
  if (!$IS_ADMIN) fail('Only the super admin can remove templates.');
  $dir = gtpl_dir($DATA); $k = gtpl_key(isset($d['tkey']) ? $d['tkey'] : ''); if ($k === '') fail('Bad template');
  $list = array_values(array_filter(jread($dir . '/index.json', array()), function ($t) use ($k) { return $t['key'] !== $k; }));
  jwrite($dir . '/index.json', $list); foreach (array('.html', '.img', '.meta.json') as $x) @unlink($dir . '/' . $k . $x);
  out(array('ok' => true, 'list' => $list));
}
if ($act === 'form_pub') {
  $fid = isset($d['fid']) ? (string)$d['fid'] : ''; if (!preg_match('/^[\w-]{3,40}$/', $fid)) fail('Bad form');
  $fo = jread($DATA . '/formowners.json', array()); if (isset($fo[$fid]) && $fo[$fid] !== $ME['uid'] && !($IS_ADMIN && $fo[$fid] === 'admin')) fail('This form belongs to another account.');
  $html = isset($d['html']) ? (string)$d['html'] : ''; if ($html === '' || strlen($html) > 600000) fail('Form page is empty or too big');
  lb_remember_forms($ME, $DATA, array($fid));
  $lab = array(); if (isset($d['labels']) && is_array($d['labels'])) foreach (array_slice($d['labels'], 0, 80, true) as $lk => $lv) $lab[clean_str($lk, 60)] = clean_str($lv, 120);
  $def = isset($d['def']) && is_string($d['def']) && strlen($d['def']) < 400000 ? json_decode($d['def'], true) : null;
  jwrite(form_file($DATA, $fid), array('def' => is_array($def) ? $def : null, 'labels' => $lab, 'html' => $html, 'name' => clean_str(isset($d['name']) ? $d['name'] : 'Form', 120), 'uid' => $ME['uid'], 't' => time()));
  out(array('ok' => true));
}
/* v118 — second copy of each account's builder data on this server, so every device shows the same (even if Supabase has a problem) */
function kv_dir($DATA, $uid) { $d = $DATA . '/kv/' . substr(hash('sha256', 'kv:' . $uid), 0, 24); if (!is_dir($d)) @mkdir($d, 0700, true); return $d; }
function kv_ok($k) { return is_string($k) && preg_match('/^lb_[a-z]+(_[a-z]+)*_$/', $k); }
/* v118 — a picture inside a page is saved as a file on this server (sites/_u/…) instead of inside the page text,
   so projects stay small and browsers don't run out of storage */
if ($act === 'img_put') {
  $u = isset($d['data']) ? (string)$d['data'] : '';
  if (!preg_match('#^data:image/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$#', $u, $m)) fail('Only PNG, JPG, WEBP or GIF pictures');
  $bin = base64_decode($m[2], true); if ($bin === false || strlen($bin) > 12000000) fail('Picture is too big (max 12 MB)');
  if (function_exists('getimagesizefromstring') && @getimagesizefromstring($bin) === false) fail('This is not a picture');
  $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $dir = $SITES . '/_u/' . $sub; if (!is_dir($dir)) @mkdir($dir, 0755, true);
  $name = substr(sha1($bin), 0, 24) . '.' . ($m[1] === 'jpeg' ? 'jpg' : $m[1]);
  if (!file_exists($dir . '/' . $name) && @file_put_contents($dir . '/' . $name, $bin) === false) fail('Could not save the picture on the server');
  out(array('ok' => true, 'url' => $BASE . '/sites/_u/' . $sub . '/' . $name));
}
/* v122 — read a reference website the user pasted in AI Studio (its HTML + CSS go to the AI as a design / content reference) */
function ref_public_url($u) {
  $p = @parse_url($u); if (!$p || !in_array(strtolower(isset($p['scheme']) ? $p['scheme'] : ''), array('http', 'https'), true) || empty($p['host'])) return false;
  $ips = @gethostbynamel($p['host']); if (!$ips) return false;
  foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return false;   // no private / internal addresses
  return $ips[0];
}
function ref_get($u, $max) {
  $ip = ref_public_url($u); if (!$ip) return array(0, '');
  $p = parse_url($u); $port = isset($p['port']) ? $p['port'] : (strtolower($p['scheme']) === 'https' ? 443 : 80);
  $ch = curl_init($u); $buf = '';
  curl_setopt_array($ch, array(CURLOPT_RESOLVE => array($p['host'] . ':' . $port . ':' . $ip), CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_USERAGENT => 'Mozilla/5.0 (LaunchBuilder reference reader)',
    CURLOPT_SSL_VERIFYPEER => true, CURLOPT_HTTPHEADER => array('Accept: text/html,text/css,*/*'),
    CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$buf, $max) { $buf .= $d; return strlen($buf) > $max ? 0 : strlen($d); }));
  curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); $loc = curl_getinfo($ch, CURLINFO_REDIRECT_URL); curl_close($ch);
  return array($code, $buf, $loc);
}
/* v154: make every link / picture / font address in the reference absolute, so a copied page shows the real images */
function ref_absu($x, $base) {
  $x = trim(html_entity_decode($x, ENT_QUOTES)); if ($x === '' || preg_match('#^(data:|mailto:|tel:|javascript:|\#)#i', $x)) return $x;
  if (preg_match('#^https?://#i', $x)) return $x; if (strpos($x, '//') === 0) return 'https:' . $x;
  $b = parse_url($base); if (!$b || empty($b['host'])) return $x; $root = $b['scheme'] . '://' . $b['host'] . (isset($b['port']) ? ':' . $b['port'] : '');
  if ($x[0] === '/') return $root . $x; $dir = isset($b['path']) ? preg_replace('#/[^/]*$#', '/', $b['path']) : '/'; return $root . ($dir ?: '/') . $x;
}
function ref_abs_html($h, $base) {
  /* lazy-loaded pictures: the real address is in data-src → it becomes src (the placeholder src is dropped) */
  $h = preg_replace_callback('#<(img|source|iframe)\b[^>]*\sdata-(?:lazy-)?src(set)?=[^>]*>#i', function ($m) { $t = $m[0];
    if (preg_match('#\sdata-(?:lazy-)?src=#i', $t)) $t = preg_replace(array('#\ssrc=("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '#\sdata-(?:lazy-)?src=#i'), array('', ' src='), $t);
    if (preg_match('#\sdata-(?:lazy-)?srcset=#i', $t)) $t = preg_replace(array('#\ssrcset=("[^"]*"|\'[^\']*\'|[^\s>]+)#i', '#\sdata-(?:lazy-)?srcset=#i'), array('', ' srcset='), $t);
    return $t; }, $h);
  $h = preg_replace_callback('#\s(src|href|poster|action)=(["\'])(.*?)\2#is', function ($m) use ($base) { return ' ' . $m[1] . '=' . $m[2] . htmlspecialchars(ref_absu($m[3], $base), ENT_QUOTES) . $m[2]; }, $h);
  $h = preg_replace_callback('#\s(srcset|data-srcset)=(["\'])(.*?)\2#is', function ($m) use ($base) { $parts = array_map(function ($p) use ($base) { $p = trim($p); $sp = strpos($p, ' '); return $sp === false ? ref_absu($p, $base) : ref_absu(substr($p, 0, $sp), $base) . substr($p, $sp); }, explode(',', $m[3])); return ' srcset=' . $m[2] . htmlspecialchars(implode(', ', $parts), ENT_QUOTES) . $m[2]; }, $h);
  return ref_abs_css($h, $base);
}
function ref_abs_css($c, $base) { return preg_replace_callback('#url\(\s*(["\']?)([^"\')]+)\1\s*\)#i', function ($m) use ($base) { return 'url("' . ref_absu($m[2], $base) . '")'; }, $c); }
/* v154: keep only the CSS rules this page really uses (big sites ship whole frameworks) */
function ref_prune($css, $used, $depth = 0) {
  $out = ''; $n = strlen($css); $i = 0;
  while ($i < $n) {
    $o = strpos($css, '{', $i); if ($o === false) break;
    $pre = trim(substr($css, $i, $o - $i)); $d = 1; $j = $o + 1;
    while ($j < $n && $d > 0) { $ch = $css[$j]; if ($ch === '{') $d++; elseif ($ch === '}') $d--; $j++; }
    $blk = substr($css, $o + 1, $j - $o - 2); $i = $j;
    if (($k = strrpos($pre, ';')) !== false && $pre[0] === '@' && stripos($pre, '@media') === false) $pre = trim(substr($pre, $k + 1));  // stray @import; etc.
    if ($pre === '') continue;
    if ($pre[0] === '@') {
      if (preg_match('#^@(media|supports|layer|container|document)#i', $pre)) { if ($depth < 3) { $in = ref_prune($blk, $used, $depth + 1); if ($in !== '') $out .= $pre . '{' . $in . '}'; } }
      elseif (preg_match('#^@(-webkit-)?keyframes|^@font-face|^@property#i', $pre)) $out .= $pre . '{' . $blk . '}';
      continue;
    }
    $keep = array();
    foreach (explode(',', $pre) as $sel) {
      $sel = trim($sel); if ($sel === '') continue; $ok = true;
      if (preg_match_all('#[.\#](-?[_a-zA-Z][\w-]*)#', preg_replace('#\((.*?)\)#', '', $sel), $mm)) foreach ($mm[1] as $nm) if (!isset($used[$nm])) { $ok = false; break; }
      if ($ok) $keep[] = $sel;
    }
    if ($keep) $out .= implode(',', $keep) . '{' . trim($blk) . '}';
  }
  return $out;
}
/* v157: BROWSER CAPTURE — a real Chromium (lb-capture worker, see lb-capture/install.sh) studies a website before it is copied.
   PHP only creates jobs and reads results; the worker does the slow browser work in the background. Each account has its own folder. */
function cap_root($DATA) { return $DATA . '/cap'; }
function cap_udir($DATA, $uid) { return cap_root($DATA) . '/' . substr(hash('sha256', 'cap:' . $uid), 0, 24); }
function cap_on($DATA) { $f = cap_root($DATA) . '/worker.alive'; return is_file($f) && (round(microtime(true) * 1000) - (float)@file_get_contents($f)) < 30000; }
function cap_job($DATA, $uid, $d) { $j = isset($d['job']) ? (string)$d['job'] : ''; if (!preg_match('/^[a-f0-9]{16}$/', $j)) fail('Bad job'); $dir = cap_udir($DATA, $uid) . '/' . $j; if (!is_dir($dir)) fail('That capture has expired — start again.'); return $dir; }
function cap_queue($DATA, $job) { $q = cap_root($DATA) . '/queue'; if (!is_dir($q)) @mkdir($q, 0770, true); $f = $q . '/' . sprintf('%013d', round(microtime(true) * 1000)) . '-' . bin2hex(random_bytes(3)) . '.json'; file_put_contents($f . '.tmp', json_encode($job)); rename($f . '.tmp', $f); }
if ($act === 'cap_on') out(array('ok' => true, 'on' => cap_on($DATA)));
if ($act === 'cap_start') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not installed on this server yet (admin: sudo bash ' . __DIR__ . '/lb-capture/install.sh).');
  $u = trim(isset($d['url']) ? (string)$d['url'] : ''); if (!preg_match('#^https?://#i', $u)) $u = 'https://' . $u;
  if (strlen($u) > 2000 || (getenv('LB_CAP_ALLOW_LOCAL') !== '1' && !ref_public_url($u))) fail('That address can\'t be opened — only public websites (no local or private addresses).');
  $ud = cap_udir($DATA, $ME['uid']); if (!is_dir($ud)) @mkdir($ud, 0770, true);
  /* fair use: one capture at a time, 40 a day per account */
  $mine = glob($ud . '/*', GLOB_ONLYDIR) ?: array(); $day = 0; $busy = 0;
  foreach ($mine as $jd) { if (filemtime($jd) > time() - 86400) $day++; $st = jread($jd . '/status.json', array()); if (filemtime($jd) > time() - 180 && empty($st['done'])) $busy++; }
  if ($busy) fail('A capture is already running — wait for it to finish.');
  if ($day >= 40) fail('You reached today\'s limit of 40 website captures. Try again tomorrow.');
  $id = bin2hex(random_bytes(8)); $dir = $ud . '/' . $id; @mkdir($dir, 0770, true);
  jwrite($dir . '/job.json', array('url' => $u, 't' => time(), 'uid' => $ME['uid']));
  jwrite($dir . '/status.json', array('stage' => 0, 'label' => 'Waiting for the browser', 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'capture', 'url' => $u, 'dir' => $dir));
  out(array('ok' => true, 'job' => $id));
}
if ($act === 'cap_status') {
  $dir = cap_job($DATA, $ME['uid'], $d); $st = jread($dir . '/status.json', array('stage' => 0));
  $q = glob(cap_root($DATA) . '/queue/*.json') ?: array(); $st['waiting'] = count($q);
  if (empty($st['done']) && isset($st['t']) && round(microtime(true) * 1000) - $st['t'] > 150000) $st = array('stage' => -1, 'done' => true, 'error' => 'The browser stopped answering — try again.');
  out(array('ok' => true) + $st);
}
if ($act === 'cap_result') {
  $dir = cap_job($DATA, $ME['uid'], $d);
  if (isset($d['what']) && $d['what'] === 'compare') { $c = jread($dir . '/compare.json', null); if (!$c) fail('No comparison yet.'); out(array('ok' => true, 'compare' => $c)); }
  $r = jread($dir . '/result.json', null); if (!$r) { $st = jread($dir . '/status.json', array()); fail(!empty($st['error']) ? $st['error'] : 'The capture is not finished yet.'); }
  $r['designMd'] = (string)@file_get_contents($dir . '/design.md');
  if (!empty($d['full'])) { $r['html'] = (string)@file_get_contents($dir . '/rendered.html'); $r['css'] = (string)@file_get_contents($dir . '/styles.css'); }
  out($r + array('ok' => true));
}
if ($act === 'cap_shot') {
  $dir = cap_job($DATA, $ME['uid'], $d); $n = isset($d['name']) ? (string)$d['name'] : '';
  if (!preg_match('/^(copy-)?(desktop|desktop-top|tablet|mobile)\.jpg$/', $n) || !is_file($dir . '/' . $n)) fail('No such screenshot.');
  out(array('ok' => true, 'data' => 'data:image/jpeg;base64,' . base64_encode((string)file_get_contents($dir . '/' . $n))));
}
if ($act === 'cap_compare') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $dir = cap_job($DATA, $ME['uid'], $d); $h = isset($d['html']) ? (string)$d['html'] : ''; if ($h === '' || strlen($h) > 6000000) fail('Nothing to compare.');
  file_put_contents($dir . '/copy.html', $h); @unlink($dir . '/compare.json');
  jwrite($dir . '/status.json', array('stage' => 6, 'label' => 'Comparing screenshots', 'cmp' => true, 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'compare', 'dir' => $dir, 'file' => 'copy.html', 'out' => 'compare.json'));
  out(array('ok' => true));
}
/* v169: copy more pages of the same site in the real browser */
if ($act === 'cap_pages') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $dir = cap_job($DATA, $ME['uid'], $d); $job = jread($dir . '/job.json', array()); $host = strtolower((string)@parse_url(isset($job['url']) ? $job['url'] : '', PHP_URL_HOST));
  $urls = array();
  foreach (array_slice((array)(isset($d['urls']) ? $d['urls'] : array()), 0, 10) as $u) { $u = trim((string)$u); $h = strtolower((string)@parse_url($u, PHP_URL_HOST));
    if (!preg_match('#^https?://#i', $u) || strlen($u) > 2000 || preg_replace('/^www\./', '', $h) !== preg_replace('/^www\./', '', $host)) continue;
    if (getenv('LB_CAP_ALLOW_LOCAL') !== '1' && !ref_public_url($u)) continue; $urls[] = $u; }
  if (!$urls) fail('No pages to copy.');
  @unlink($dir . '/pages.json');
  jwrite($dir . '/status.json', array('stage' => 1, 'label' => 'Copying pages', 'pages' => true, 't' => round(microtime(true) * 1000)));
  cap_queue($DATA, array('type' => 'pages', 'dir' => $dir, 'urls' => $urls));
  out(array('ok' => true, 'count' => count($urls)));
}
if ($act === 'cap_page') {
  $dir = cap_job($DATA, $ME['uid'], $d); $list = jread($dir . '/pages.json', null); if (!$list) fail('The pages are not copied yet.');
  if (!isset($d['n'])) out(array('ok' => true, 'pages' => $list));
  $n = (int)$d['n']; if (!isset($list[$n]) || !empty($list[$n]['error'])) fail('That page could not be copied.');
  $f = $dir . '/pages/p' . $n;
  out(array('ok' => true, 'page' => $list[$n], 'html' => (string)@file_get_contents($f . '.html'), 'css' => (string)@file_get_contents($f . '.css')));
}
/* v169: keep the fonts and pictures of a cloned site on YOUR server — the copy then never depends on the original site */
if ($act === 'cap_keep') {
  $dir = cap_job($DATA, $ME['uid'], $d); $map = jread($dir . '/assets.json', array()); $out = array(); $n = 0;
  $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $to = $SITES . '/_u/' . $sub . '/c'; if ($map && !is_dir($to)) @mkdir($to, 0755, true);
  foreach ($map as $url => $a) {
    if ($n >= 400) break; $file = isset($a['file']) ? (string)$a['file'] : '';
    if (!preg_match('/^([a-f0-9]{24})\.(woff2|woff|ttf|otf|jpg|png|webp|gif|svg|avif|ico)$/', $file, $m) || !is_file($dir . '/assets/' . $file)) continue;
    if ($m[2] === 'svg') { $svg = (string)@file_get_contents($dir . '/assets/' . $file); if (preg_match('/<script|\bon[a-z]+\s*=|javascript:|<foreignObject/i', $svg)) continue; }
    if (!is_file($to . '/' . $file)) @copy($dir . '/assets/' . $file, $to . '/' . $file);
    $font = in_array($m[2], array('woff2', 'woff', 'ttf', 'otf'), true);
    $out[$url] = $font ? $BASE . '/lb-server.php?action=font&f=' . $sub . '/c/' . $file : $BASE . '/sites/_u/' . $sub . '/c/' . $file; $n++;
  }
  out(array('ok' => true, 'map' => (object)$out, 'count' => $n));
}
/* v165: "clone this screenshot" — the user's screenshot becomes the original for the visual check (copy vs screenshot) */
if ($act === 'cap_ref') {
  if (!cap_on($DATA)) fail('CAPTURE_OFF: Browser capture is not running.');
  $img = isset($d['img']) ? (string)$d['img'] : '';
  if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', $img, $m)) fail('Send the screenshot as a JPEG.');
  $bin = base64_decode($m[1], true); if ($bin === false || strlen($bin) < 200 || strlen($bin) > 12000000) fail('That screenshot is too big.');
  $sz = @getimagesizefromstring($bin); if (!$sz || $sz[2] !== IMAGETYPE_JPEG || $sz[0] > 1600 || $sz[1] > 20000) fail('That screenshot can\'t be used.');
  $ud = cap_udir($DATA, $ME['uid']); if (!is_dir($ud)) @mkdir($ud, 0770, true);
  $id = bin2hex(random_bytes(8)); $dir = $ud . '/' . $id; @mkdir($dir, 0770, true);
  file_put_contents($dir . '/desktop.jpg', $bin);
  jwrite($dir . '/job.json', array('url' => 'screenshot', 't' => time(), 'uid' => $ME['uid'], 'shot' => 1));
  jwrite($dir . '/status.json', array('stage' => 7, 'label' => 'Ready', 'done' => true, 't' => round(microtime(true) * 1000)));
  out(array('ok' => true, 'job' => $id));
}
if ($act === 'ref_fetch') {
  $u = trim(isset($d['url']) ? (string)$d['url'] : ''); if (!preg_match('#^https?://#i', $u)) $u = 'https://' . $u;
  $html = ''; $code = 0;
  for ($hop = 0; $hop < 4; $hop++) { list($code, $html, $loc) = ref_get($u, 2500000); if ($code >= 300 && $code < 400 && $loc) { $u = ref_absu($loc, $u); continue; } break; }
  if ($code < 200 || $code >= 300 || $html === '') fail('Could not open ' . $u . ($code ? ' (HTTP ' . $code . ')' : '') . '. Check the link, or add a screenshot of the page instead.');
  $big = !empty($d['clone']); $raw = !empty($d['raw']);   /* raw = the exact copy: the whole page + all the CSS it uses */
  /* the CSS of the page: inline <style> + the linked stylesheets (addresses made absolute) */
  $css = ''; $fonts = array();
  if (preg_match_all('#<style[^>]*>(.*?)</style>#is', $html, $m)) $css .= ref_abs_css(implode("\n", $m[1]), $u);
  if (preg_match_all('#<link[^>]+>#i', $html, $m)) foreach ($m[0] as $lt) {
    if (!preg_match('#rel=["\']?(stylesheet|preload)#i', $lt) || !preg_match('#href=["\']([^"\']+)#i', $lt, $h)) continue; $href = ref_absu($h[1], $u);
    if (preg_match('#fonts\.googleapis|use\.typekit|fonts\.bunny#', $href)) { $fonts[] = $href; continue; }
    if (preg_match('#rel=["\']?preload#i', $lt) && !preg_match('#as=["\']?style#i', $lt)) continue;
    if (count($fonts) + substr_count($css, '/* sheet */') >= ($raw ? 14 : ($big ? 8 : 4))) continue;
    list($c2, $t2) = ref_get($href, $raw ? 2500000 : 900000); if ($c2 >= 200 && $c2 < 300) $css .= "\n/* sheet */\n" . ref_abs_css($t2, $href);
    if (strlen($css) > ($raw ? 4000000 : ($big ? 400000 : 120000))) break;
  }
  /* which classes / ids the page uses */
  $used = array(); if (preg_match_all('#\s(?:class|id)=["\']([^"\']*)["\']#i', $html, $cm)) foreach ($cm[1] as $cl) foreach (preg_split('#\s+#', trim($cl)) as $c1) if ($c1 !== '') $used[$c1] = 1;
  /* trim the CSS: comments, base64 fonts/images, extra spaces */
  $css = preg_replace(array('#/\*(?! sheet).*?\*/#s', '#url\("data:[^)]{200,}\)#i', '#\s+#'), array('', 'url("data:…")', ' '), $css);
  $css = preg_replace('#\s*([{};,>])\s*#', '$1', ref_prune(str_replace('/* sheet */', '', $css), $used));
  /* page structure + text, without scripts / tracking / huge inline data; small icons (svg) are kept */
  $body = preg_replace(array('#<script\b.*?</script>#is', '#<noscript\b.*?</noscript>#is', '#<style\b.*?</style>#is', '#<!--.*?-->#s', '#<(link|meta)\b[^>]*>#i', '#data:[a-z/+.-]+;base64,[A-Za-z0-9+/=]+#i', '#\s(on\w+)=("[^"]*"|\'[^\']*\')#i'), array('', '', '', '', '', 'data:…', ''), $html);
  $body = preg_replace_callback('#<svg\b.*?</svg>#is', function ($m) use ($big) { return strlen($m[0]) <= ($raw ? 40000 : ($big ? 2500 : 0)) ? preg_replace('#\s{2,}#', ' ', $m[0]) : '<svg/>'; }, $body);
  $body = preg_replace('#\s{2,}#', ' ', ref_abs_html($body, $u));
  if (preg_match('#<body[^>]*>(.*)</body>#is', $body, $bm)) $body = preg_replace('#^.*?<body#is', '<body', $body);
  $title = preg_match('#<title[^>]*>(.*?)</title>#is', $html, $t) ? trim(html_entity_decode(strip_tags($t[1]))) : '';
  $text = trim(preg_replace('#\s+#', ' ', strip_tags($body)));
  /* the site's own pages (from its menu), so a whole website can be copied */
  $links = array(); $host = parse_url($u, PHP_URL_HOST);
  if (preg_match_all('#<a\b[^>]*href=["\']([^"\'\#]+)["\'][^>]*>(.*?)</a>#is', $body, $am, PREG_SET_ORDER)) foreach ($am as $a) {
    $lu = $a[1]; $lt = trim(preg_replace('#\s+#', ' ', strip_tags($a[2]))); if ($lt === '' || mb_strlen($lt) > 40) continue;
    if (parse_url($lu, PHP_URL_HOST) !== $host || preg_match('#\.(pdf|jpe?g|png|webp|zip)$|/(wp-admin|login|cart|checkout|account)#i', $lu)) continue;
    $key = rtrim(preg_replace('#[?\#].*$#', '', $lu), '/'); if ($key === rtrim(preg_replace('#[?\#].*$#', '', $u), '/') || isset($links[$key])) continue; $links[$key] = $lt; if (count($links) >= 12) break;
  }
  $pl = array(); foreach ($links as $k => $v) $pl[] = array('url' => $k, 'text' => $v);
  out(array('ok' => true, 'url' => $u, 'title' => mb_substr($title, 0, 200), 'html' => mb_substr($body, 0, $raw ? 1500000 : ($big ? 90000 : 45000)), 'css' => mb_substr($css, 0, $raw ? 900000 : ($big ? 70000 : 30000)), 'bodyAttr' => preg_match('#<body([^>]*)>#i', $body, $ba) ? trim($ba[1]) : '',
    'fonts' => array_slice(array_values(array_unique($fonts)), 0, 6), 'pages' => $pl, 'thin' => mb_strlen($text) < 250, 'htmlFull' => mb_strlen($body) <= ($raw ? 1500000 : ($big ? 90000 : 45000))));
}
/* v151: safety copies — before a list gets SHORTER (something removed), or at most every 3 hours, the old copy is kept (last 40 per item) */
function kv_count($v) { $j = json_decode($v, true); return is_array($j) && array_keys($j) === range(0, count($j) - 1) ? count($j) : -1; }
function kv_backup($dir, $k, $new) {
  if (!preg_match('/^lb_(pages|drafts|forms|leads|cal|mytpl|lms|pipes|integrations)_$/', $k)) return;
  $f = $dir . '/' . $k . '.txt'; if (!is_file($f)) return; $old = (string)@file_get_contents($f); if ($old === '' || $old === $new) return;
  $hd = $dir . '/hist'; if (!is_dir($hd)) @mkdir($hd, 0700, true);
  $prev = glob($hd . '/' . $k . '-*.txt') ?: array(); sort($prev); $last = $prev ? (int)substr(basename(end($prev), '.txt'), strlen($k) + 1) : 0;
  $no = kv_count($old); $nn = kv_count($new);
  if (!(($no > 0 && $nn >= 0 && $nn < $no) || time() - $last > 10800)) return;
  @file_put_contents($hd . '/' . $k . '-' . time() . '.txt', $old);
  $prev = glob($hd . '/' . $k . '-*.txt') ?: array(); sort($prev); while (count($prev) > 40) @unlink(array_shift($prev));
}
if ($act === 'kv_hist') {
  $k = isset($d['hkey']) ? (string)$d['hkey'] : ''; if (!kv_ok($k)) fail('Bad key'); $hd = kv_dir($DATA, $ME['uid']) . '/hist'; $out = array();
  $files = glob($hd . '/' . $k . '-*.txt') ?: array(); rsort($files);
  foreach (array_slice($files, 0, 40) as $f) { $t = (int)substr(basename($f, '.txt'), strlen($k) + 1); $v = (string)@file_get_contents($f);
    if (!empty($d['t'])) { if ((int)$d['t'] === $t) out(array('ok' => true, 'value' => $v)); continue; }
    $j = json_decode($v, true); $names = array(); if (is_array($j)) foreach (array_slice($j, 0, 30) as $it) if (is_array($it)) $names[] = isset($it['name']) ? (string)$it['name'] : (isset($it['id']) ? (string)$it['id'] : '');
    $out[] = array('t' => $t, 'n' => is_array($j) ? count($j) : 0, 'names' => $names); }
  if (!empty($d['t'])) fail('That copy is gone.');
  out(array('ok' => true, 'copies' => $out));
}
/* v151: this account's forms that have a live link on the server (to bring a lost form back) */
if ($act === 'form_mine') {
  $fo = jread($DATA . '/formowners.json', array()); $out = array();
  foreach (glob($DATA . '/forms/*.json') ?: array() as $f) { $fid = basename($f, '.json'); $j = jread($f, array());
    if ((isset($j['uid']) ? $j['uid'] : (isset($fo[$fid]) ? $fo[$fid] : '')) !== $ME['uid']) continue;
    $out[] = array('id' => $fid, 'name' => isset($j['name']) ? $j['name'] : 'Form', 't' => isset($j['t']) ? $j['t'] : 0, 'html' => isset($j['html']) ? $j['html'] : '', 'def' => isset($j['def']) ? $j['def'] : null); }
  out(array('ok' => true, 'forms' => $out));
}
if ($act === 'kv_put') {
  $dir = kv_dir($DATA, $ME['uid']); $res = array(); $now = round(microtime(true) * 1000);
  foreach (array_slice(isset($d['items']) && is_array($d['items']) ? $d['items'] : array(), 0, 30) as $it) {
    $k = isset($it['key']) ? $it['key'] : ''; if (!kv_ok($k)) continue;
    if (!array_key_exists('value', $it) || $it['value'] === null) { @unlink($dir . '/' . $k . '.txt'); $res[$k] = 0; continue; }
    $v = (string)$it['value']; if (strlen($v) > 40000000) continue;
    kv_backup($dir, $k, $v);
    $tmp = $dir . '/' . $k . '.tmp' . bin2hex(random_bytes(3)); if (@file_put_contents($tmp, $v) === false) continue; @rename($tmp, $dir . '/' . $k . '.txt'); @touch($dir . '/' . $k . '.txt');
    $res[$k] = $now;
  }
  if ($res) jmutate($dir . '/_t.json', array(), function (&$t) use ($res) { foreach ($res as $k => $v) { if ($v) $t[$k] = $v; else unset($t[$k]); } });
  out(array('ok' => true, 'saved' => $res));
}
if ($act === 'kv_get') {
  $dir = kv_dir($DATA, $ME['uid']); $want = isset($d['keys']) && is_array($d['keys']) ? $d['keys'] : null; $rows = array(); clearstatcache(); $ts = jread($dir . '/_t.json', array());
  foreach (glob($dir . '/*.txt') as $f) { $k = basename($f, '.txt'); if (!kv_ok($k) || ($want !== null && !in_array($k, $want, true))) continue;
    $row = array('key' => $k, 't' => isset($ts[$k]) ? $ts[$k] : filemtime($f) * 1000); if (empty($d['list'])) $row['value'] = (string)file_get_contents($f); $rows[] = $row; }
  out(array('ok' => true, 'rows' => $rows));
}
if ($act === 'call_get') {
  $c = jread(call_file($DATA, $ME['uid']), array()); $k = !empty($c['enc']) ? ai_dec($c['enc'], $DATA) : '';
  out(array('ok' => true, 'provider' => isset($c['provider']) ? $c['provider'] : '', 'agent' => isset($c['agent']) ? $c['agent'] : '', 'from' => isset($c['from']) ? $c['from'] : '', 'url' => isset($c['url']) ? $c['url'] : '', 'task' => isset($c['task']) ? $c['task'] : '',
    'cc' => isset($c['cc']) ? $c['cc'] : '91', 'auto' => !empty($c['auto']), 'has' => $k !== '', 'tail' => $k !== '' ? substr($k, -4) : '', 'log' => array_reverse(isset($c['log']) ? $c['log'] : array())));
}
if ($act === 'call_save' || $act === 'call_off') {
  $f = call_file($DATA, $ME['uid']); $c = jread($f, array());
  if ($act === 'call_off') { $c = array('log' => isset($c['log']) ? $c['log'] : array(), 'done' => isset($c['done']) ? $c['done'] : array()); }
  else {
    $p = isset($d['provider']) && in_array($d['provider'], array('vapi', 'retell', 'bland', 'webhook'), true) ? $d['provider'] : 'vapi';
    $c['provider'] = $p; foreach (array('agent' => 120, 'from' => 120, 'url' => 400, 'task' => 2000) as $k => $n) $c[$k] = clean_str(isset($d[$k]) ? $d[$k] : '', $n);
    $c['cc'] = preg_replace('/\D/', '', isset($d['cc']) ? (string)$d['cc'] : '91') ?: '91'; $c['auto'] = !empty($d['auto']);
    $ck = isset($d['ckey']) ? trim((string)$d['ckey']) : ''; if ($ck !== '') $c['enc'] = ai_enc($ck, $DATA);
    if ($p !== 'webhook' && empty($c['enc'])) fail('Paste the API key of your ' . ucfirst($p) . ' account.');
  }
  jwrite($f, $c); @chmod($f, 0600); if ($IS_ADMIN) { jwrite(call_file($DATA, 'admin'), $c); jwrite(call_file($DATA, 'owner'), $c); }
  out(array('ok' => true));
}
if ($act === 'call_test') {
  $c = jread(call_file($DATA, $ME['uid']), array()); if (empty($c['provider'])) fail('Save the settings first.');
  $to = call_phone(array('data' => array('phone' => isset($d['to']) ? (string)$d['to'] : '')), isset($c['cc']) ? $c['cc'] : '91'); if ($to === '') fail('Type the phone number to call (with country code, or 10 digits).');
  list($ok, $msg) = call_place($DATA, $c, $to, array('lid' => 'test-' . time(), 'form' => 'Test call', 'page' => 'Integrations', 'data' => array('name' => !empty($ME['name']) ? $ME['name'] : 'there', 'phone' => $to)));
  if (!$ok) fail($msg); out(array('ok' => true, 'msg' => $msg . ' to ' . $to));
}
if ($act === 'gs_status') { $c = gs_cfg($DATA); $hk = jread(lb_hook_file($DATA, $ME['uid']), array()); $nS = (isset($hk['maps']) && is_array($hk['maps']) ? count($hk['maps']) : 0) + (!empty($hk['link']) || !empty($hk['url']) ? 1 : 0);
  out(array('ok' => true, 'ready' => !empty($c['enc']), 'robot' => isset($c['robot']) ? $c['robot'] : '', 'admin' => $IS_ADMIN, 'sheets' => $nS)); }
if ($act === 'gs_setup') {
  if (!$IS_ADMIN) fail('Only the admin can add the Google robot.');
  if (!empty($d['remove'])) { @unlink(gs_file($DATA)); out(array('ok' => true, 'ready' => false)); }
  $raw = trim(isset($d['json']) ? (string)$d['json'] : ''); $k = json_decode($raw, true);
  if (!is_array($k) || empty($k['client_email']) || empty($k['private_key'])) fail('Paste the whole JSON key file (it has "type": "service_account", "client_email" and "private_key").');
  list($tok, $e) = gs_token($DATA, json_encode(array('client_email' => $k['client_email'], 'private_key' => $k['private_key']))); if ($e !== '') fail($e);
  jwrite(gs_file($DATA), array('enc' => ai_enc(json_encode(array('client_email' => $k['client_email'], 'private_key' => $k['private_key'])), $DATA), 'robot' => (string)$k['client_email'], 'project' => isset($k['project_id']) ? (string)$k['project_id'] : '', 'saved' => time())); @chmod(gs_file($DATA), 0600);
  out(array('ok' => true, 'ready' => true, 'robot' => (string)$k['client_email']));
}
if ($act === 'gs_check') {
  $r = gs_check($DATA, isset($d['link']) ? $d['link'] : '', isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
  unset($r['token']); out(array('ok' => true) + $r);
}
/* email with email + password */
if ($act === 'mail_get') { $m = jread(mail_file($DATA, $ME['uid']), array()); out(array('ok' => true, 'mail' => !empty($m['enc']) ? mail_public($m) : null)); }
if ($act === 'mail_off') { @unlink(mail_file($DATA, $ME['uid'])); if ($IS_ADMIN) @unlink(mail_file($DATA, 'admin')); out(array('ok' => true, 'mail' => null)); }
if ($act === 'mail_save') {
  $f = mail_file($DATA, $ME['uid']); $old = jread($f, array()); $P = mail_presets();
  $prov = isset($d['provider']) && (isset($P[$d['provider']]) || $d['provider'] === 'custom') ? $d['provider'] : 'gmail';
  $user = strtolower(mail_clean(isset($d['user']) ? $d['user'] : '')); if (!filter_var($user, FILTER_VALIDATE_EMAIL)) fail('Type your full email address.');
  $pass = str_replace(' ', '', (string)(isset($d['pass']) ? $d['pass'] : '')); if ($prov !== 'gmail' && $prov !== 'yahoo') $pass = (string)(isset($d['pass']) ? $d['pass'] : '');
  if ($pass === '' && !empty($old['enc']) && $old['user'] === $user) $pass = ai_dec($old['enc'], $DATA);
  if ($pass === '') fail($prov === 'gmail' ? 'Paste your Gmail App password (16 letters).' : 'Type the password of this email.');
  if ($prov === 'custom') {
    $host = strtolower(preg_replace('/[^a-z0-9.-]/i', '', isset($d['host']) ? $d['host'] : '')); $port = (int)(isset($d['port']) ? $d['port'] : 465);
    $sec = isset($d['sec']) && in_array($d['sec'], array('ssl', 'tls', 'none'), true) ? $d['sec'] : 'ssl';
    if ($host === '' || strpos($host, '.') === false) fail('Type the SMTP server (for example smtp.yourdomain.com).');
    if ($port < 1 || $port > 65535) fail('Type the port (usually 465 or 587).');
  } else list($host, $port, $sec) = $P[$prov];
  $owner = strtolower(mail_clean(isset($d['owner']) ? $d['owner'] : '')); if ($owner === '') $owner = $user; if (!filter_var($owner, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for new-lead alerts.');
  $m = array('provider' => $prov, 'host' => $host, 'port' => $port, 'sec' => $sec, 'user' => $user, 'from' => clean_str(mail_clean(isset($d['from']) ? $d['from'] : ''), 80), 'owner' => $owner);
  $e = smtp_send($m, $pass, $owner, '✓ Your email is connected', '<h2 style="margin:0 0 8px">It works! 🎉</h2><p>Thank-you emails and new-lead alerts will now be sent from <b>' . mail_esc($user) . '</b>.</p>');
  if ($e !== '') fail($e);
  $m['enc'] = ai_enc($pass, $DATA); $m['saved'] = time(); $m['last'] = array('t' => time(), 'err' => '');
  jwrite($f, $m); @chmod($f, 0600);
  if ($IS_ADMIN) { jwrite(mail_file($DATA, 'admin'), $m); @chmod(mail_file($DATA, 'admin'), 0600); }   /* websites made before accounts send as the admin */
  out(array('ok' => true, 'mail' => mail_public($m)));
}

/* v103 — "Save to Google Sheet": send many rows (Lead Finder results, leads) to the account's connected sheet */
if ($act === 'gs_rows') {
  @set_time_limit(180);
  $h = jread(lb_hook_file($DATA, $ME['uid']), array());
  $rows = isset($d['rows']) && is_array($d['rows']) ? array_slice($d['rows'], 0, 2000) : array(); if (!$rows) fail('Nothing to save.');
  $clean = array(); foreach ($rows as $r) { if (!is_array($r)) continue; $o = array(); foreach ($r as $k => $v) { $k = clean_str((string)$k, 60); if ($k !== '') $o[$k] = clean_str(is_scalar($v) ? (string)$v : '', 2000); } if ($o) $clean[] = $o; }
  $tab = clean_str(isset($d['tab']) ? $d['tab'] : 'Leads', 90);
  if (!empty($h['sid'])) { list($url, $e) = gs_put_rows($DATA, $h['sid'], $tab, $clean); if ($e !== '') fail($e); out(array('ok' => true, 'n' => count($clean), 'sheet' => $url, 'tab' => $tab)); }
  if (!empty($h['url'])) {   /* connected with Apps Script: each row goes in as one entry */
    if (count($clean) > 150) fail('With the Apps Script connection you can send up to 150 rows at a time. Select fewer rows — or connect the sheet with its link (Integrations → Google Sheets → Sheet link) for big lists.');
    $n = 0; foreach ($clean as $r) { $lead = array('lid' => 'S' . bin2hex(random_bytes(5)), 'ts' => (int)(microtime(true) * 1000), 'form' => $tab, 'page' => '', 'url' => '', 'site' => '', 'data' => $r);
      list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, array('notify' => false, 'autoreply' => false) + $h), true); if ($err !== '' || $code >= 400) { if (!$n) fail('Could not reach your Apps Script: ' . ($err !== '' ? $err : 'HTTP ' . $code)); break; } $n++; }
    out(array('ok' => true, 'n' => $n, 'sheet' => '', 'tab' => 'Leads'));
  }
  fail('NO_SHEET');
}

/* v109 — one form → its own Google Sheet, set from the form's Settings (link + tab + optional grid id) */
if ($act === 'gs_form') {
  $fid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)(isset($d['form']) ? $d['form'] : '')); if ($fid === '') fail('No form');
  $hf = lb_hook_file($DATA, $ME['uid']); $h = jread($hf, array()); if (!isset($h['maps']) || !is_array($h['maps'])) $h['maps'] = array();
  $cur = isset($h['maps'][$fid]) ? $h['maps'][$fid] : null;
  $pub = function ($m) { return $m ? array('link' => isset($m['link']) ? $m['link'] : '', 'tab' => isset($m['tab']) ? $m['tab'] : '', 'title' => isset($m['title']) ? $m['title'] : '', 'gid' => isset($m['tabId']) ? $m['tabId'] : null) : null; };
  if (!empty($d['get'])) { $c = gs_cfg($DATA); out(array('ok' => true, 'sheet' => $cur && !empty($cur['sid']) ? $pub($cur) : null, 'ready' => !empty($c['enc']), 'robot' => isset($c['robot']) ? $c['robot'] : '')); }
  if (!empty($d['remove'])) { if ($cur) { unset($h['maps'][$fid]['sid'], $h['maps'][$fid]['link'], $h['maps'][$fid]['tabId'], $h['maps'][$fid]['title']); if (empty($h['maps'][$fid]['cols'])) unset($h['maps'][$fid]); } jwrite($hf, $h); @chmod($hf, 0600); if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h); out(array('ok' => true, 'sheet' => null)); }
  $r = gs_check($DATA, isset($d['link']) ? $d['link'] : '', isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
  $one = is_array($cur) ? $cur : array();
  $one['name'] = clean_str(isset($d['name']) ? $d['name'] : (isset($one['name']) ? $one['name'] : 'Form'), 80);
  $one += array(); $one['link'] = clean_str($d['link'], 400); $one['sid'] = $r['id']; $one['tab'] = $r['tab']; $one['tabId'] = $r['tabId']; $one['title'] = clean_str($r['title'], 120);
  if (isset($d['cols']) && is_array($d['cols']) && empty($one['cols'])) { $cols = array(); foreach (array_slice($d['cols'], 0, 60, true) as $k => $c) { $k = clean_str((string)$k, 60); $c = clean_str((string)$c, 60); if ($k !== '' && trim($c) !== '') $cols[$k] = $c; } if ($cols) $one['cols'] = $cols; }
  $h['maps'][$fid] = $one; if (empty($h['mode'])) $h['mode'] = 'link'; jwrite($hf, $h); @chmod($hf, 0600);
  if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);   /* websites made before accounts belong to the admin */
  lb_remember_forms($ME, $DATA, array($fid));
  /* a test row so they can see it worked */
  $td = array(); foreach ((isset($one['cols']) ? $one['cols'] : array('name' => 'Name')) as $k => $c) $td[$k] = preg_match('/mail/i', $k . $c) ? 'test@example.com' : (preg_match('/phone|mobile|whats|tel/i', $k . $c) ? '9876543210' : 'Test ' . $c);
  list($url, $e) = gs_append($DATA, $h, array('lid' => 'TEST' . time(), 'form' => $one['name'], 'formId' => $fid, 'ts' => (int)(microtime(true) * 1000), 'page' => 'Test', 'url' => '', 'site' => '', 'data' => $td));
  if ($e !== '') fail($e);
  out(array('ok' => true, 'sheet' => $pub($one), 'url' => $url));
}

if ($act === 'hooks') {
  $hf = lb_hook_file($DATA, $ME['uid']); $h = jread($hf, array());
  if (!empty($d['get'])) out(array('ok' => true, 'hooks' => $h ? $h : null));
  if (isset($d['link']) && trim((string)$d['link']) !== '') {   /* connect with the sheet's link (Google robot) */
    $r = gs_check($DATA, $d['link'], isset($d['tab']) ? $d['tab'] : '', isset($d['gid']) ? $d['gid'] : null); if (isset($r['error'])) fail($r['error']);
    $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : $ME['email'])); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for the alerts.');
    $h = array('mode' => 'link', 'sid' => $r['id'], 'link' => clean_str($d['link'], 400), 'tab' => $r['tab'], 'tabId' => $r['tabId'], 'title' => clean_str($r['title'], 120), 'email' => $em, 'notify' => !empty($d['notify']), 'autoreply' => !empty($d['autoreply']),
      'subject' => clean_str(isset($d['subject']) ? $d['subject'] : '', 150), 'reply' => clean_str(isset($d['reply']) ? $d['reply'] : '', 3000), 'from' => clean_str(isset($d['from']) ? $d['from'] : '', 80), 'saved' => time());
    /* form field → column maps: { formId: { name, cols: { fieldKey: "Column" } } } */
    $h['maps'] = array();
    if (isset($d['maps']) && is_array($d['maps'])) foreach (array_slice($d['maps'], 0, 100, true) as $fid => $m) {
      $fid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)$fid); if ($fid === '' || !is_array($m) || !isset($m['cols']) || !is_array($m['cols'])) continue;
      $cols = array(); foreach (array_slice($m['cols'], 0, 60, true) as $k => $c) { $k = clean_str((string)$k, 60); $c = clean_str((string)$c, 60); if ($k !== '' && trim($c) !== '') $cols[$k] = $c; }
      if (!$cols) continue;
      $one = array('name' => clean_str(isset($m['name']) ? $m['name'] : '', 80), 'cols' => $cols);
      $ft = trim(clean_str(isset($m['tab']) ? $m['tab'] : '', 90));
      if (!empty($m['link']) && trim((string)$m['link']) !== '') {   /* this form has its own Google Sheet */
        $fr = gs_check($DATA, $m['link'], $ft, isset($m['gid']) ? $m['gid'] : null);
        if (isset($fr['error'])) fail('Form “' . $one['name'] . '”: ' . $fr['error']);
        $one += array('link' => clean_str($m['link'], 400), 'sid' => $fr['id'], 'tab' => $fr['tab'], 'tabId' => $fr['tabId'], 'title' => clean_str($fr['title'], 120));
      } elseif ($ft !== '') $one['tab'] = $ft;   /* own tab inside the main sheet */
      $h['maps'][$fid] = $one;
    }
    jwrite($hf, $h); @chmod($hf, 0600);
    if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);
    if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
    out(array('ok' => true, 'hooks' => $h));
  }
  $url = trim(isset($d['url']) ? (string)$d['url'] : '');
  if ($url !== '' && preg_match('#script\.google\.com/.*/edit#', $url)) fail('That is the editor link. Use Deploy → New deployment → Web app, and copy the "Web app URL" (it ends with /exec).');
  if ($url !== '' && (strlen($url) > 500 || !preg_match('#^https://[^\s"<>]+$#', $url))) fail('Paste the Web app URL from Apps Script (it starts with https://script.google.com/macros/s/… and ends with /exec).');
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : $ME['email'])); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email for the alerts.');
  if ($url === '') { @unlink($hf); if ($IS_ADMIN) @unlink(lb_hook_file($DATA, 'admin')); out(array('ok' => true, 'hooks' => null)); }
  $h = array('url' => $url, 'email' => $em, 'notify' => !empty($d['notify']), 'autoreply' => !empty($d['autoreply']), 'subject' => clean_str(isset($d['subject']) ? $d['subject'] : '', 150), 'reply' => clean_str(isset($d['reply']) ? $d['reply'] : '', 3000), 'from' => clean_str(isset($d['from']) ? $d['from'] : '', 80), 'saved' => time());
  jwrite($hf, $h); @chmod($hf, 0600);
  if ($IS_ADMIN) jwrite(lb_hook_file($DATA, 'admin'), $h);   /* websites made before accounts send their leads here too */
  if (isset($d['forms']) && is_array($d['forms'])) lb_remember_forms($ME, $DATA, $d['forms']);
  out(array('ok' => true, 'hooks' => $h));
}
if ($act === 'hooktest') {
  $h = jread(lb_hook_file($DATA, $ME['uid']), array()); if (empty($h['url']) && empty($h['sid'])) fail('Connect your sheet first.');
  $tf = isset($d['form']) ? (string)$d['form'] : ''; if ($tf === '' && !empty($h['maps'])) { $ks = array_keys($h['maps']); $tf = $ks[0]; }
  $lead = array('lid' => 'TEST' . time(), 'form' => $tf !== '' && isset($h['maps'][$tf]) ? $h['maps'][$tf]['name'] : 'Test form', 'formId' => $tf, 'site' => '', 'page' => 'Test from ' . (isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : 'builder'), 'url' => '', 'ts' => round(microtime(true) * 1000),
    'data' => array('Name' => 'Test Lead', 'Email' => $h['email'] ? $h['email'] : 'test@example.com', 'Phone' => '9876543210', 'Message' => 'This is a test — your sheet and email alerts work'));
  if ($tf !== '' && isset($h['maps'][$tf])) { $td = array(); foreach ($h['maps'][$tf]['cols'] as $k => $c) $td[$k] = preg_match('/mail/i', $k . $c) ? ($h['email'] ? $h['email'] : 'test@example.com') : (preg_match('/phone|mobile|whats|tel/i', $k . $c) ? '9876543210' : 'Test ' . $c); $lead['data'] = $td; }
  if (!empty($h['sid'])) {
    list($url, $e) = gs_append($DATA, $h, $lead); if ($e !== '') fail($e);
    list($mailed, $e2) = lb_hook_mails($DATA, $ME['uid'], $h, $lead, $url);
    out(array('ok' => true, 'sheet' => $url, 'mailed' => $mailed, 'mailNote' => $e2));
  }
  list($code, $b, $err) = lb_hook_post($h['url'], lb_hook_payload($lead, $h), true);
  if ($err !== '') fail('Could not reach the Web app: ' . $err);
  $j = json_decode($b, true);
  if (is_array($j) && !empty($j['ok'])) out(array('ok' => true, 'sheet' => isset($j['sheet']) ? $j['sheet'] : '', 'mailed' => !empty($j['mailed'])));
  if (stripos($b, 'accounts.google.com') !== false || stripos($b, 'ServiceLogin') !== false || $code === 401 || $code === 403) fail('Google asked to sign in — in Apps Script open Deploy → Manage deployments → edit → "Who has access: Anyone", then Deploy again.');
  if (is_array($j) && !empty($j['error'])) fail('The script answered: ' . $j['error']);
  if ($code >= 200 && $code < 400 && !preg_match('#script\.google#', $h['url'])) out(array('ok' => true, 'sheet' => '', 'mailed' => false, 'webhook' => true));
  fail('The Web app answered something unexpected (HTTP ' . $code . '). Paste the whole script again, then Deploy → New deployment → Web app.');
}

/* ================= admin panel =================
   admin  = email listed in /etc/launchbuilder/saas.json → sees everything
   owner  = the owner email of a white-label workspace   → sees only that workspace's accounts */
/* v162: the course owner publishes a course (learners get its link) and sees who is learning */
if ($act === 'course_pub') {
  $c = isset($d['course']) && is_array($d['course']) ? $d['course'] : null; $cid = $c ? crs_id(isset($c['id']) ? $c['id'] : '') : ''; if (!$cid) fail('Bad course');
  $f = crs_file($DATA, $cid); $old = jread($f, null); if ($old && $old['owner'] !== $ME['uid']) fail('This course belongs to another account.');
  $secs = array(); $n = 0;
  foreach (array_slice((array)(isset($c['sections']) ? $c['sections'] : array()), 0, 60) as $sec) {
    $ls = array();
    foreach (array_slice((array)(isset($sec['lessons']) ? $sec['lessons'] : array()), 0, 300) as $l) {
      $vid = preg_replace('/[^\w-]/', '', (string)(isset($l['vid']) ? $l['vid'] : '')); $list = preg_replace('/[^\w-]/', '', (string)(isset($l['list']) ? $l['list'] : '')); if (!$vid && !$list) continue;
      $ls[] = array('id' => preg_replace('/[^\w-]/', '', (string)$l['id']), 'title' => clean_str(isset($l['title']) ? $l['title'] : 'Lesson', 200), 'vid' => substr($vid, 0, 11), 'list' => substr($list, 0, 64), 'type' => (isset($l['type']) && $l['type'] === 'playlist') ? 'playlist' : 'video', 'mins' => (int)(isset($l['mins']) ? $l['mins'] : 0), 'notes' => clean_str(isset($l['notes']) ? $l['notes'] : '', 2000));
      if (++$n > 1500) break 2;
    }
    $secs[] = array('id' => preg_replace('/[^\w-]/', '', (string)(isset($sec['id']) ? $sec['id'] : 's')), 'title' => clean_str(isset($sec['title']) ? $sec['title'] : '', 160), 'lessons' => $ls);
  }
  $res = array(); foreach (array_slice((array)(isset($c['resources']) ? $c['resources'] : array()), 0, 40) as $r) { $u = clean_str(isset($r['url']) ? $r['url'] : '', 600); if (preg_match('#^https?://#i', $u)) $res[] = array('title' => clean_str(isset($r['title']) ? $r['title'] : '', 160), 'url' => $u); }
  $pubc = array('id' => $cid, 'owner' => $ME['uid'], 'by' => clean_str(isset($c['instructor']) && $c['instructor'] !== '' ? $c['instructor'] : ($ME['name'] ?: ''), 80), 'title' => clean_str(isset($c['title']) ? $c['title'] : 'Course', 160), 'desc' => clean_str(isset($c['desc']) ? $c['desc'] : '', 6000),
    'thumb' => preg_match('#^https://#i', (string)(isset($c['thumb']) ? $c['thumb'] : '')) ? clean_str($c['thumb'], 600) : '', 'level' => clean_str(isset($c['level']) ? $c['level'] : '', 40), 'language' => clean_str(isset($c['language']) ? $c['language'] : '', 40),
    'sections' => $secs, 'resources' => $res, 'cert' => !empty($c['cert']['on']), 'need' => max(50, min(100, (int)(isset($c['need']) ? $c['need'] : 90))), 'color' => preg_match('/^#[0-9a-f]{6}$/i', (string)(isset($c['color']) ? $c['color'] : '')) ? $c['color'] : '', 't' => time());
  if (!is_dir($DATA . '/courses')) @mkdir($DATA . '/courses', 0770, true);
  jwrite($f, $pubc);
  out(array('ok' => true, 'lessons' => $n));
}
if ($act === 'course_unpub') {
  $cid = crs_id(isset($d['cid']) ? $d['cid'] : ''); $f = $cid ? crs_file($DATA, $cid) : ''; $old = $f ? jread($f, null) : null;
  if ($old && $old['owner'] === $ME['uid']) @unlink($f);
  out(array('ok' => true));
}
/* v164: turn a place typed in a form ("Hamirpur, HP", "Phagwara") into a real point on the map + its state.
   Uses OpenStreetMap's free Nominatim search (no API key). Their rule: max 1 lookup a second, so we cache every answer
   and look up at most 6 new places per call. */
function geo_lookup($q, $cc) {
  $u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&accept-language=en&q=' . rawurlencode($q) . ($cc ? '&countrycodes=' . $cc : '');
  $ch = curl_init($u);
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_USERAGENT => 'Crecapo-LaunchBuilder/1.0 (https://crecapo.tech)', CURLOPT_HTTPHEADER => array('Accept: application/json')));
  $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  if ($code !== 200) return false; $j = json_decode((string)$b, true); if (!is_array($j)) return false; if (!count($j)) return null;
  $r = $j[0]; $a = isset($r['address']) ? $r['address'] : array();
  $city = ''; foreach (array('city', 'town', 'village', 'suburb', 'county', 'state_district') as $f) if (!empty($a[$f])) { $city = $a[$f]; break; }
  return array('lat' => round((float)$r['lat'], 3), 'lon' => round((float)$r['lon'], 3), 'state' => clean_str(isset($a['state']) ? $a['state'] : '', 80), 'city' => clean_str($city, 80), 'country' => clean_str(isset($a['country']) ? $a['country'] : '', 60));
}
if ($act === 'geo_places') {
  $cf = $DATA . '/geo-places.json'; $cache = jread($cf, array()); $out = array(); $new = 0; $more = false; $err = false; $fresh = array();
  foreach (array_slice((array)(isset($d['places']) ? $d['places'] : array()), 0, 80) as $q0) {
    $q = trim(preg_replace('/\s+/', ' ', clean_str((string)$q0, 120))); if (mb_strlen($q) < 3) { $out[$q] = null; continue; }
    $k = strtolower($q);
    if (isset($cache[$k]) && $cache[$k]['t'] > time() - ($cache[$k]['g'] ? 120 : 7) * 86400) { $out[$q] = $cache[$k]['g']; continue; }
    if ($new >= 6) { $more = true; continue; }
    if ($new) sleep(1); $new++;
    $g = geo_lookup($q, 'in'); if ($g === null) { sleep(1); $g = geo_lookup($q, ''); }
    if ($g === false) { $err = true; break; }
    $out[$q] = $g; $fresh[$k] = array('t' => time(), 'g' => $g);
  }
  if ($fresh) jmutate($cf, array(), function (&$c) use ($fresh) { foreach ($fresh as $k => $v) $c[$k] = $v; if (count($c) > 20000) $c = array_slice($c, -15000, null, true); });
  out(array('ok' => true, 'places' => (object)$out, 'more' => $more && !$err, 'err' => $err));
}
if ($act === 'course_learners') {
  $out = array();
  foreach (array_slice((array)(isset($d['cids']) ? $d['cids'] : array()), 0, 200) as $cid0) {
    $cid = crs_id($cid0); if (!$cid) continue; $c = jread(crs_file($DATA, $cid), null); if (!$c || $c['owner'] !== $ME['uid']) continue;
    $list = array(); foreach (jread(lrn_file($DATA, $cid), array()) as $r) $list[] = array('name' => $r['name'], 'contact' => $r['contact'], 't' => $r['t'], 'last' => $r['last'], 'lessons' => $r['lessons'] ?: (object)array(), 'done' => isset($r['done']) ? $r['done'] : 0, 'cert' => isset($r['cert']) ? $r['cert'] : '');
    $out[$cid] = $list;
  }
  out(array('ok' => true, 'learners' => (object)$out));
}
/* v158: designs shared with ME by an admin — only my own shares, never anyone else's */
if ($act === 'share_list') {
  $all = jread($DATA . '/shares.json', array()); $list = array(); $sd = $DATA . '/shares';
  foreach ($all as $r) {
    if ($r['to'] !== $ME['uid'] || !empty($r['used'])) continue;
    $snap = jread($sd . '/' . $r['snap'] . '.json', null); if (!$snap) continue;
    $first = isset($snap['pages'][0]['html']) ? $snap['pages'][0]['html'] : '';
    $list[] = array('id' => $r['id'], 'name' => $r['name'], 'type' => $r['type'], 'pages' => $r['pages'], 'from' => $r['fromName'], 't' => $r['t'], 'preview' => strlen($first) < 600000 ? $first : '');
  }
  usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
  out(array('ok' => true, 'shares' => $list));
}
if ($act === 'share_use') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $mine = null; $uid = $ME['uid'];
  $all = jread($DATA . '/shares.json', array()); if (isset($all[$id]) && $all[$id]['to'] === $uid) $mine = $all[$id];
  if (!$mine || !empty($mine['used'])) fail('This design is no longer shared with you.');
  $snap = jread($DATA . '/shares/' . $mine['snap'] . '.json', null); if (!$snap) fail('This design is no longer available — ask your admin to share it again.');
  out(array('ok' => true, 'name' => $snap['name'], 'type' => $snap['type'], 'pages' => $snap['pages']));
}
/* the copy now exists in my account → the share counts as used (the admin can no longer take it back) */
if ($act === 'share_done') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $uid = $ME['uid'];
  jmutate($DATA . '/shares.json', array(), function (&$all) use ($id, $uid) { if (isset($all[$id]) && $all[$id]['to'] === $uid && empty($all[$id]['used'])) $all[$id]['used'] = time(); });
  $a2 = jread($DATA . '/shares.json', array()); $live = array(); foreach ($a2 as $r) if (empty($r['used'])) $live[$r['snap']] = 1;
  foreach (glob($DATA . '/shares/*.json') ?: array() as $f) { if (!isset($live[basename($f, '.json')]) && filemtime($f) < time() - 60) @unlink($f); }
  out(array('ok' => true));
}
if (strpos($act, 'adm_') === 0) {
  if ($ME['role'] !== 'admin' && $ME['role'] !== 'owner') fail('Admins only.');
  $OWN_T = $ME['role'] === 'owner' ? $ME['tenant'] : null;   /* null = all workspaces */
}
function lb_counts($DATA) {
  $c = array(); $own = lb_owners($DATA); $dw = lb_downers($DATA);
  foreach ($own as $sl => $o) { if (!isset($c[$o])) $c[$o] = array('sites' => 0, 'subs' => 0, 'domains' => 0); $c[$o]['sites']++; }
  foreach ($dw as $h => $o) { $u = $o['uid']; if (!isset($c[$u])) $c[$u] = array('sites' => 0, 'subs' => 0, 'domains' => 0); $c[$u][$o['kind'] === 'sub' ? 'subs' : 'domains']++; }
  return $c;
}
/* every connected domain + free subdomain, with its account — the admin can disconnect any of them */
if ($act === 'adm_domains') {
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA); $users = jread($DATA . '/users.json', array()); $res = array();
  foreach ($map as $h => $t) {
    $uid = isset($dw[$h]['uid']) ? $dw[$h]['uid'] : 'owner'; $u = isset($users[$uid]) ? $users[$uid] : array();
    if ($OWN_T !== null && (!isset($u['tenant']) || $u['tenant'] !== $OWN_T)) continue;
    $res[] = array('host' => $h, 'target' => $t, 'kind' => isset($dw[$h]['kind']) ? $dw[$h]['kind'] : 'custom', 'uid' => $uid,
      'email' => $uid === 'owner' || $uid === '' ? 'admin (old site)' : (isset($u['email']) ? $u['email'] : $uid), 'ts' => isset($dw[$h]['ts']) ? $dw[$h]['ts'] : 0,
      'https' => @file_exists('/etc/nginx/lb-ssl/' . $h . '.conf'));
  }
  usort($res, function ($a, $b) { return $b['ts'] - $a['ts']; });
  out(array('ok' => true, 'domains' => $res));
}
if ($act === 'adm_domain_del') {
  $h = preg_replace('/^www\./', '', strtolower(trim(isset($d['host']) ? (string)$d['host'] : '')));
  $map = jread($DATA . '/domains.json', array()); $dw = lb_downers($DATA);
  if (!isset($map[$h])) fail('Already disconnected.');
  if ($OWN_T !== null) { $users = jread($DATA . '/users.json', array()); $uid = isset($dw[$h]['uid']) ? $dw[$h]['uid'] : ''; if (!isset($users[$uid]['tenant']) || $users[$uid]['tenant'] !== $OWN_T) fail('Not one of your clients\' domains.'); }
  unset($map[$h]); unset($dw[$h]);
  jwrite($DATA . '/domains.json', $map); jwrite($DATA . '/downers.json', $dw);
  if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : '');
  out(array('ok' => true));
}
if ($act === 'adm_users') {
  $users = jread($DATA . '/users.json', array()); $c = lb_counts($DATA); $S = lb_saas();
  /* with the service key, also list accounts that signed up but never opened the builder since */
  $sbErr = '';
  if ($OWN_T === null && !empty($S['service_key'])) {
    $sk = $S['service_key']; $h = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
    /* v199: Supabase's account list is kept for 2 minutes — the Admin page and "Share with users" open much faster */
    $sbc = $DATA . '/sb-users-cache.json';
    if (empty($d['fresh']) && is_file($sbc) && filemtime($sbc) > time() - 120) { $code = 200; $b = (string)@file_get_contents($sbc); }
    else { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users?page=1&per_page=1000', $h, 12); if ($code === 200) { @file_put_contents($sbc . '.tmp', $b); @chmod($sbc . '.tmp', 0600); @rename($sbc . '.tmp', $sbc); } }
    $j = json_decode($b, true);
    if ($code === 200 && isset($j['users'])) foreach ($j['users'] as $su) {
      $id = $su['id']; $em = strtolower(isset($su['email']) ? $su['email'] : '');
      if (!isset($users[$id])) $users[$id] = array('email' => $em, 'name' => isset($su['user_metadata']['name']) ? $su['user_metadata']['name'] : '', 'tenant' => '', 'created' => strtotime($su['created_at']), 'never' => true);
      if (!empty($su['last_sign_in_at'])) $users[$id]['last_login'] = strtotime($su['last_sign_in_at']);
      $users[$id]['confirmed'] = !empty($su['email_confirmed_at']) || !empty($su['confirmed_at']);
    } else $sbErr = $code === 0 ? 'Supabase could not be reached: ' . lb_http_why() . '. Showing the accounts your server already knows.' : 'Supabase admin list failed (HTTP ' . $code . ') — check service_key in saas.json.';
  }
  $list = array(); $tn = lb_tenants($DATA); $now = time(); $act7 = 0;
  foreach ($users as $id => $u) {
    $t = isset($u['tenant']) ? $u['tenant'] : '';
    if ($OWN_T !== null && $t !== $OWN_T) continue;
    $k = isset($c[$id]) ? $c[$id] : array('sites' => 0, 'subs' => 0, 'domains' => 0);
    $ls = isset($u['last_seen']) ? (int)$u['last_seen'] : 0; if ($ls > $now - 7 * 86400) $act7++;
    $list[] = array('uid' => $id, 'email' => isset($u['email']) ? $u['email'] : '', 'name' => isset($u['name']) ? $u['name'] : '', 'tenant' => $t, 'access' => isset($u['access']) && is_array($u['access']) ? $u['access'] : null, 'tenantName' => $t !== '' && isset($tn[$t]) ? $tn[$t]['name'] : '',
      'created' => isset($u['created']) ? (int)$u['created'] : 0, 'last_login' => isset($u['last_login']) ? (int)$u['last_login'] : 0, 'last_seen' => $ls, 'seen' => isset($u['seen']) ? (int)$u['seen'] : 0,
      'ip' => $OWN_T === null && isset($u['ip']) ? $u['ip'] : '', 'dev' => isset($u['dev']) ? $u['dev'] : '', 'disabled' => !empty($u['disabled']), 'never' => !empty($u['never']) || !empty($u['pre']), 'confirmed' => isset($u['confirmed']) ? $u['confirmed'] : null,
      'sub_limit' => isset($u['sub_limit']) ? $u['sub_limit'] : null, 'site_limit' => isset($u['site_limit']) ? $u['site_limit'] : null, 'dom_limit' => isset($u['dom_limit']) ? $u['dom_limit'] : null, 'admin' => lb_is_admin_email(isset($u['email']) ? $u['email'] : ''),
      'wsOwner' => $t !== '' && isset($tn[$t]['owner_email']) && $tn[$t]['owner_email'] === (isset($u['email']) ? $u['email'] : '')) + $k;
  }
  usort($list, function ($a, $b) { return max($b['last_seen'], $b['last_login']) - max($a['last_seen'], $a['last_login']); });
  $tot = array('users' => count($list), 'active7' => $act7, 'sites' => array_sum(array_column($list, 'sites')), 'subs' => array_sum(array_column($list, 'subs')), 'domains' => array_sum(array_column($list, 'domains')), 'tenants' => $OWN_T === null ? count($tn) : 1);
  /* v143: every client workspace — also the ones with no accounts yet, so they show in the list too */
  $wsl = array(); if ($OWN_T === null) foreach ($tn as $tid => $tt) $wsl[] = array('id' => $tid, 'name' => isset($tt['name']) ? $tt['name'] : $tid, 'app_domain' => isset($tt['app_domain']) ? $tt['app_domain'] : '', 'owner_email' => isset($tt['owner_email']) ? $tt['owner_email'] : '', 'active' => !isset($tt['active']) || $tt['active'] !== false, 'pending' => !empty($tt['pending']));
  out(array('ok' => true, 'users' => $list, 'totals' => $tot, 'warn' => $sbErr, 'serviceKey' => !empty($S['service_key']), 'role' => $ME['role'], 'main' => lb_main_domain($DATA), 'workspaces' => $wsl));
}
if ($act === 'adm_user') {
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; $f = $DATA . '/users.json'; $LK = lb_lock($f); $users = jread($f, array());
  if (!isset($users[$id])) {
    /* v114: an account that signed up but hasn't opened the builder yet → keep its limits ready for its first login */
    $S = lb_saas(); if ($OWN_T !== null || empty($S['service_key']) || !preg_match('/^[0-9A-Za-z-]{3,64}$/', $id)) { lb_unlock($LK); fail('This account hasn\'t opened the builder yet — it can be changed after its first login.'); }
    $sk = $S['service_key']; $h = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
    list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, $h, 12); $su = json_decode($b, true);
    if ($code !== 200 || empty($su['id'])) { lb_unlock($LK); fail('Could not find this account in Supabase (HTTP ' . $code . ').'); }
    $users[$id] = array('email' => strtolower(isset($su['email']) ? $su['email'] : ''), 'name' => isset($su['user_metadata']['name']) ? $su['user_metadata']['name'] : (isset($su['user_metadata']['full_name']) ? $su['user_metadata']['full_name'] : ''), 'tenant' => '', 'created' => strtotime($su['created_at']), 'seen' => 0, 'disabled' => false, 'pre' => true, 'never' => true);
  }
  if ($OWN_T !== null && (isset($users[$id]['tenant']) ? $users[$id]['tenant'] : '') !== $OWN_T) { lb_unlock($LK); fail('Not your workspace.'); }
  if (lb_is_admin_email(isset($users[$id]['email']) ? $users[$id]['email'] : '')) { lb_unlock($LK); fail('Admin accounts can\'t be changed here.'); }
  if (isset($d['disabled'])) $users[$id]['disabled'] = (bool)$d['disabled'];
  if (array_key_exists('access', $d)) { if ($d['access'] === null) unset($users[$id]['access']); elseif (is_array($d['access'])) $users[$id]['access'] = array_values(array_intersect(lb_access_keys(), array_map('strval', $d['access']))); }
  foreach (array('sub_limit', 'site_limit', 'dom_limit') as $lk) if (array_key_exists($lk, $d)) { $v = $d[$lk]; if ($v === null || $v === '') unset($users[$id][$lk]); else $users[$id][$lk] = max(0, min(1000, (int)$v)); }
  if (isset($d['tenant']) && $OWN_T === null) { $tn = lb_tenants($DATA); $tv = (string)$d['tenant']; if ($tv !== '' && !isset($tn[$tv])) { lb_unlock($LK); fail('Unknown workspace'); } $users[$id]['tenant'] = $tv; if (!empty($users[$id]['pre'])) $users[$id]['tenant_fixed'] = true; }
  lb_w($f, $users); lb_unlock($LK);
  out(array('ok' => true));
}
/* v133: delete an account for good — its login, its saved data, and (by choice) its websites + domains */
/* v158: DESIGN SHARING — the admin gives finished designs to customer accounts. Each share is a frozen copy (snapshot) of the pages only:
   no leads, forms data, integrations, keys, domains or tracking. "Use design" makes an independent project in the customer's own account;
   the admin's original is never touched. Unused shares can be taken back. */
function sh_file($DATA) { return $DATA . '/shares.json'; }
function sh_dir($DATA) { $d = $DATA . '/shares'; if (!is_dir($d)) @mkdir($d, 0770, true); return $d; }
function sh_pages($pages) {
  $out = array();
  foreach ((array)$pages as $p) {
    if (!is_array($p) || !isset($p['html']) || trim((string)$p['html']) === '') continue;
    $f = preg_replace('/[^\w.-]/', '-', (string)(isset($p['file']) ? $p['file'] : 'index.html')); if (!preg_match('/\.html?$/i', $f)) $f .= '.html';
    $out[] = array('name' => mb_substr(trim((string)(isset($p['name']) ? $p['name'] : 'Page')) ?: 'Page', 0, 80), 'file' => $f, 'html' => (string)$p['html']);
    if (count($out) >= 25) break;
  }
  return $out;
}
function sh_gc($DATA, $all) {   /* a snapshot nobody can still use is deleted */
  $live = array(); foreach ($all as $r) if (empty($r['used'])) $live[$r['snap']] = 1;
  foreach (glob(sh_dir($DATA) . '/*.json') ?: array() as $f) { $sid = basename($f, '.json'); if (!isset($live[$sid]) && filemtime($f) < time() - 60) @unlink($f); }
}
if ($act === 'adm_share_give') {
  $users = jread($DATA . '/users.json', array()); $to = array();
  foreach ((array)(isset($d['users']) ? $d['users'] : array()) as $u) {
    $u = (string)$u; if (!isset($users[$u]) || $u === $ME['uid']) continue;
    if ($OWN_T !== null && (isset($users[$u]['tenant']) ? $users[$u]['tenant'] : '') !== $OWN_T) continue;   /* a workspace owner only reaches their own clients */
    $to[$u] = isset($users[$u]['email']) ? $users[$u]['email'] : '';
  }
  if (!$to) fail('Choose at least one customer account.');
  $projs = array(); $total = 0;
  foreach ((array)(isset($d['projects']) ? $d['projects'] : array()) as $p) {
    $pages = sh_pages(isset($p['pages']) ? $p['pages'] : array()); if (!$pages) continue;
    foreach ($pages as $pg) $total += strlen($pg['html']);
    $projs[] = array('name' => mb_substr(trim((string)(isset($p['name']) ? $p['name'] : '')) ?: 'Design', 0, 120), 'type' => (isset($p['type']) && $p['type'] === 'website') ? 'website' : 'landing', 'pages' => $pages, 'src' => mb_substr((string)(isset($p['id']) ? $p['id'] : ''), 0, 60));
  }
  if (!$projs) fail('Choose at least one design.');
  if (count($projs) > 20) fail('Share up to 20 designs at a time.');
  if ($total > 20000000) fail('These designs are too big to share at once (over 20 MB) — share fewer at a time.');
  $sd = sh_dir($DATA); $now = time(); $snaps = array();
  foreach ($projs as $p) { $sid = bin2hex(random_bytes(8)); jwrite($sd . '/' . $sid . '.json', $p); $snaps[] = array($sid, $p); }
  $made = 0; $ME2 = $ME; $T2 = $OWN_T;
  jmutate(sh_file($DATA), array(), function (&$all) use ($to, $snaps, $ME2, $T2, $now, &$made) {
    foreach ($snaps as $sn) foreach ($to as $u => $em) {
      $id = bin2hex(random_bytes(6));
      $all[$id] = array('id' => $id, 'snap' => $sn[0], 'to' => $u, 'toEmail' => $em, 'from' => $ME2['uid'], 'fromName' => $ME2['name'] ?: $ME2['email'], 'tenant' => $T2, 'name' => $sn[1]['name'], 'type' => $sn[1]['type'], 'pages' => count($sn[1]['pages']), 'src' => $sn[1]['src'], 't' => $now, 'used' => 0);
      $made++;
    }
  });
  out(array('ok' => true, 'made' => $made));
}
if ($act === 'adm_share_list') {
  $all = jread(sh_file($DATA), array()); $list = array();
  foreach ($all as $r) { if ($OWN_T !== null && (isset($r['tenant']) ? $r['tenant'] : null) !== $OWN_T) continue; $list[] = $r; }
  usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
  out(array('ok' => true, 'shares' => array_slice($list, 0, 500)));
}
if ($act === 'adm_share_revoke') {
  $id = isset($d['id']) ? (string)$d['id'] : ''; $err = ''; $T2 = $OWN_T;
  $all = jmutate(sh_file($DATA), array(), function (&$all) use ($id, $T2, &$err) {
    if (!isset($all[$id])) { $err = 'That share is already gone.'; return; }
    if ($T2 !== null && (isset($all[$id]['tenant']) ? $all[$id]['tenant'] : null) !== $T2) { $err = 'Not yours.'; return; }
    if (!empty($all[$id]['used'])) { $err = 'The customer already used this design — it is their own project now, so it can\'t be taken back.'; return; }
    unset($all[$id]);
  });
  if ($err) fail($err);
  sh_gc($DATA, jread(sh_file($DATA), array()));
  out(array('ok' => true));
}
if ($act === 'adm_user_del') { @unlink($DATA . '/sb-users-cache.json');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; $wipe = !empty($d['sites']);
  if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  if ($id === $ME['uid']) fail('You can\'t delete your own account here.');
  $f = $DATA . '/users.json'; $users = jread($f, array()); $u = isset($users[$id]) ? $users[$id] : null;
  $S = lb_saas(); $sk = !empty($S['service_key']) ? $S['service_key'] : ''; $sh = array();
  if ($sk !== '') { $sh = array('apikey: ' . $sk); if (strpos($sk, 'sb_') !== 0) $sh[] = 'Authorization: Bearer ' . $sk; }
  if (!$u && $sk !== '' && $OWN_T === null) {   /* signed up but never opened the builder */
    list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, $sh, 12); $su = json_decode($b, true);
    if ($code === 200 && !empty($su['id'])) $u = array('email' => strtolower(isset($su['email']) ? $su['email'] : ''), 'tenant' => '');
  }
  if (!$u) fail('Account not found — refresh the list.');
  if ($OWN_T !== null && (isset($u['tenant']) ? $u['tenant'] : '') !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email(isset($u['email']) ? $u['email'] : '')) fail('Admin accounts can\'t be deleted.');
  /* 1) block it at once (also covers the 10-minute login cache) */
  jmutate($DATA . '/deleted.json', array(), function (&$x) use ($id) { $x[$id] = time(); });
  /* 2) websites + domains: delete them, or hand them to the admin who deleted the account */
  $own = lb_owners($DATA); $dw = lb_downers($DATA); $map = jread($DATA . '/domains.json', array()); $ns = 0; $nd = 0;
  foreach ($own as $sl => $o) if ($o === $id) { if ($wipe) { if (valid_slug($sl)) rrmdir($SITES . '/' . $sl); unset($own[$sl]); } else $own[$sl] = $ME['uid']; $ns++; }
  foreach ($dw as $h => $o) if (isset($o['uid']) && $o['uid'] === $id) { if ($wipe) { unset($dw[$h]); unset($map[$h]); } else $dw[$h]['uid'] = $ME['uid']; $nd++; }
  lb_w($DATA . '/owners.json', $own); jwrite($DATA . '/downers.json', $dw);
  if ($wipe && $nd) { jwrite($DATA . '/domains.json', $map); if (!vps_info()) write_rules($ROOT, $SITES, $prefix, $map, isset($cfg['sites_domain']) ? $cfg['sites_domain'] : ''); }
  /* 3) saved data on this server */
  rrmdir(kv_dir($DATA, $id));
  /* 4) the login + cloud data in Supabase (needs the secret key) */
  $sb = 'skipped';
  if ($sk !== '') {
    $base = rtrim($S['supabase_url'], '/');
    $c = curl_init($base . '/rest/v1/lb_user_data?user_id=eq.' . rawurlencode($id)); curl_setopt_array($c, array(CURLOPT_CUSTOMREQUEST => 'DELETE', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $sh)); curl_exec($c); curl_close($c);
    $c = curl_init($base . '/auth/v1/admin/users/' . rawurlencode($id)); curl_setopt_array($c, array(CURLOPT_CUSTOMREQUEST => 'DELETE', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $sh));
    curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
    $sb = ($code >= 200 && $code < 300) || $code === 404 ? 'deleted' : 'failed';
  }
  $LK = lb_lock($f); $users = jread($f, array()); unset($users[$id]); lb_w($f, $users); lb_unlock($LK);
  out(array('ok' => true, 'sites' => $ns, 'domains' => $nd, 'wiped' => $wipe, 'login' => $sb));
}
/* v199: set a NEW password for an account. Existing passwords can't be shown (Supabase keeps only a scrambled hash).
   Super admin: any non-admin account · workspace owner: accounts in their own workspace. Every change is logged. */
if ($act === 'adm_set_pw') {
  $S = lb_saas(); if (empty($S['service_key'])) fail('Setting a password needs the Supabase secret key — run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  on the VPS and paste it when asked.');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  $pw = isset($d['pw']) ? (string)$d['pw'] : ''; if (strlen($pw) < 8 || strlen($pw) > 72) fail('Use 8 to 72 characters.');
  $users = jread($DATA . '/users.json', array()); $u = isset($users[$id]) ? $users[$id] : null;
  if (!$u && $OWN_T === null) { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, sb_admin_headers($S), 12); $su = json_decode($b, true); if ($code === 200 && !empty($su['email'])) $u = array('email' => strtolower($su['email']), 'tenant' => ''); }
  if (!$u || empty($u['email'])) fail('Account not found — refresh the list.');
  $tid = isset($u['tenant']) ? $u['tenant'] : '';
  if ($OWN_T !== null && $tid !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email($u['email'])) fail('Admin passwords can only be changed by that admin (Forgot password?).');
  if ($id === $ME['uid']) fail('Change your own password in Settings.');
  list($code, $b) = lb_http_send(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . rawurlencode($id), sb_admin_headers($S), json_encode(array('password' => $pw)), 'PUT'); $j = json_decode((string)$b, true);
  if ($code === 0) fail('Supabase could not be reached: ' . lb_http_why() . '.');
  if ($code >= 300) fail('Supabase did not accept the new password: ' . (isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : 'HTTP ' . $code)));
  @file_put_contents($DATA . '/set-pw.log', date('c') . "\t" . $ME['email'] . "\t" . $u['email'] . "\t" . lb_ip() . "\n", FILE_APPEND | LOCK_EX);
  out(array('ok' => true));
}
/* v134: admin "Login" — open any account in a new tab to see exactly what they see (a one-time Supabase login link) */
if ($act === 'adm_login_as') {
  $S = lb_saas(); if (empty($S['service_key'])) fail('“Login as” needs the Supabase secret key — run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  on the VPS and paste it when asked.');
  $id = isset($d['uid']) ? (string)$d['uid'] : ''; if (!preg_match('/^[0-9A-Za-z_-]{3,64}$/', $id)) fail('Bad account.');
  if ($id === $ME['uid']) fail('That is you.');
  $users = jread($DATA . '/users.json', array()); $u = isset($users[$id]) ? $users[$id] : null;
  if (!$u && $OWN_T === null) { list($code, $b) = lb_http(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users/' . $id, sb_admin_headers($S), 12); $su = json_decode($b, true); if ($code === 200 && !empty($su['email'])) $u = array('email' => strtolower($su['email']), 'tenant' => ''); }
  if (!$u || empty($u['email'])) fail('Account not found — refresh the list.');
  $tid = isset($u['tenant']) ? $u['tenant'] : '';
  if ($OWN_T !== null && $tid !== $OWN_T) fail('Not your workspace.');
  if (lb_is_admin_email($u['email'])) fail('Admin accounts can\'t be opened this way.');
  list($code, $b) = lb_http_send(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/generate_link', sb_admin_headers($S), json_encode(array('type' => 'magiclink', 'email' => $u['email']))); $j = json_decode((string)$b, true);
  if ($code === 0) fail('Supabase could not be reached: ' . lb_http_why() . '.');
  $hash = isset($j['hashed_token']) ? $j['hashed_token'] : (isset($j['properties']['hashed_token']) ? $j['properties']['hashed_token'] : '');
  if ($code >= 300 || !is_string($hash) || $hash === '') fail('Supabase could not make a login link (HTTP ' . $code . ').');
  $tn = lb_tenants($DATA); $host = $tid !== '' && !empty($tn[$tid]['app_domain']) ? $tn[$tid]['app_domain'] : '';
  @file_put_contents($DATA . '/login-as.log', date('c') . "\t" . $ME['email'] . "\t" . $u['email'] . "\t" . lb_ip() . "\n", FILE_APPEND | LOCK_EX);
  out(array('ok' => true, 'token' => $hash, 'host' => $host, 'email' => $u['email']));
}
/* v134: the public partner link settings */
if ($act === 'adm_partner') {
  if ($OWN_T !== null) fail('Admins only.');
  $P = partner_cfg($DATA);
  if (!empty($d['save']) && isset($d['set']) && is_array($d['set'])) {
    foreach (array('on', 'approve', 'public') as $k) if (isset($d['set'][$k])) $P[$k] = (bool)$d['set'][$k];
    foreach (array('max_users', 'site_limit', 'dom_limit', 'sub_limit') as $k) if (array_key_exists($k, $d['set'])) { $v = $d['set'][$k]; $P[$k] = $v === '' || $v === null ? '' : max(0, min(100000, (int)$v)); }
    jwrite($DATA . '/partner.json', $P);
  }
  out(array('ok' => true, 'partner' => $P, 'serviceKey' => !empty(lb_saas()['service_key'])));
}
/* v135: one-time invite links */
if ($act === 'adm_invites' || $act === 'adm_invite_new' || $act === 'adm_invite_del') {
  if ($OWN_T !== null) fail('Admins only.');
  $IVF = $DATA . '/invites.json'; $LK = lb_lock($IVF); $all = jread($IVF, array()); $made = '';
  if ($act === 'adm_invite_new') {
    $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) { lb_unlock($LK); fail('That email doesn\'t look right — or leave it empty.'); }
    $days = max(1, min(90, (int)(isset($d['days']) ? $d['days'] : 7)));
    $made = bin2hex(random_bytes(12));
    $all[$made] = array('note' => trim(clean_str(isset($d['note']) ? $d['note'] : '', 80)), 'email' => $em, 'created' => time(), 'expires' => time() + $days * 86400, 'by' => $ME['email']);
    jwrite($IVF, $all);
  }
  if ($act === 'adm_invite_del') { $c = invite_code($d); if ($c !== '' && isset($all[$c])) { unset($all[$c]); jwrite($IVF, $all); } }
  lb_unlock($LK);
  $list = array(); foreach ($all as $c => $v) $list[] = array('code' => $c, 'state' => invite_state($v)) + $v;
  usort($list, function ($a, $b) { return $b['created'] - $a['created']; });
  out(array('ok' => true, 'invites' => $list, 'made' => $made, 'serviceKey' => !empty(lb_saas()['service_key'])));
}
/* create a login for a client (email + password) — needs the Supabase secret key in saas.json */
if ($act === 'adm_create_user') { @unlink($DATA . '/sb-users-cache.json');
  $S = lb_saas(); if (empty($S['service_key'])) fail('To create logins here, add the Supabase secret key: on the VPS run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  again and paste it when asked. (Or ask the client to sign up themselves on the builder address.)');
  $em = strtolower(trim(isset($d['email']) ? (string)$d['email'] : '')); $pw = (string)(isset($d['password']) ? $d['password'] : ''); $nm = clean_str(isset($d['name']) ? $d['name'] : '', 80);
  if (!filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email.'); if (strlen($pw) < 8) fail('Password: at least 8 characters.');
  $tid = $OWN_T !== null ? $OWN_T : (string)(isset($d['tenant']) ? $d['tenant'] : ''); $tn = lb_tenants($DATA);
  if ($tid !== '' && !isset($tn[$tid])) fail('Unknown workspace.');
  $users = jread($DATA . '/users.json', array());
  if ($tid !== '' && !empty($tn[$tid]['max_users'])) { $c = 0; foreach ($users as $u) if (isset($u['tenant']) && $u['tenant'] === $tid) $c++; if ($c >= (int)$tn[$tid]['max_users']) fail('This workspace has reached its account limit (' . $tn[$tid]['max_users'] . ').'); }
  $sk = $S['service_key']; $h = array('apikey: ' . $sk, 'Content-Type: application/json'); if (strpos($sk, 'sb_') !== 0) $h[] = 'Authorization: Bearer ' . $sk;
  $c = curl_init(rtrim($S['supabase_url'], '/') . '/auth/v1/admin/users');
  curl_setopt_array($c, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_HTTPHEADER => $h, CURLOPT_POSTFIELDS => json_encode(array('email' => $em, 'password' => $pw, 'email_confirm' => true, 'user_metadata' => array('name' => $nm)))));
  $b = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c); $j = json_decode((string)$b, true);
  if ($code >= 300 || empty($j['id'])) { $m = isset($j['msg']) ? $j['msg'] : (isset($j['message']) ? $j['message'] : (isset($j['error_description']) ? $j['error_description'] : 'HTTP ' . $code)); fail(preg_match('/already|exists|registered/i', $m) ? 'An account with this email already exists.' : 'Supabase: ' . $m); }
  $r = array('email' => $em, 'name' => $nm, 'tenant' => $tid, 'created' => time(), 'first_seen' => 0, 'seen' => 0, 'disabled' => false, 'by' => $ME['email']);
  foreach (array('sub_limit', 'site_limit', 'dom_limit') as $lk) if (isset($d[$lk]) && $d[$lk] !== '' && $d[$lk] !== null) $r[$lk] = max(0, min(1000, (int)$d[$lk]));
  $LK = lb_lock($DATA . '/users.json'); $users = jread($DATA . '/users.json', array()); $users[$j['id']] = $r; lb_w($DATA . '/users.json', $users); lb_unlock($LK);
  $where = $tid !== '' && !empty($tn[$tid]['app_domain']) ? $tn[$tid]['app_domain'] : lb_main_domain($DATA);
  out(array('ok' => true, 'uid' => $j['id'], 'login' => 'https://' . $where));
}
if ($act === 'adm_tenants') {
  $tn = lb_tenants($DATA); $users = jread($DATA . '/users.json', array()); $res = array();
  foreach ($tn as $id => $t) {
    if ($OWN_T !== null && $id !== $OWN_T) continue;
    $n = 0; foreach ($users as $u) if (isset($u['tenant']) && $u['tenant'] === $id) $n++;
    $res[] = array_merge(array('id' => $id, 'users' => $n, 'https' => !empty($t['app_domain']) && @file_exists('/etc/nginx/lb-ssl/' . $t['app_domain'] . '.conf')), $t);
  }
  out(array('ok' => true, 'tenants' => $res, 'ip' => vps_info()['ip'], 'main' => lb_main_domain($DATA)));
}
if ($act === 'adm_tenant_save') {
  $tn = lb_tenants($DATA); $in = isset($d['tenant']) && is_array($d['tenant']) ? $d['tenant'] : array();
  $id = isset($in['id']) ? preg_replace('/[^a-z0-9-]/', '', strtolower((string)$in['id'])) : '';
  $isNew = $id === '' || !isset($tn[$id]);
  if ($OWN_T !== null && ($isNew || $id !== $OWN_T)) fail('Only the admin can add workspaces.');
  $cur = $isNew ? array('created' => time(), 'active' => true) : $tn[$id];
  $str = function ($k, $max) use ($in, &$cur) { if (isset($in[$k])) $cur[$k] = trim(clean_str($in[$k], $max)); };
  $str('product', 60); $str('support_email', 120); $str('whatsapp', 20);
  if (isset($in['logo'])) {
    /* logo = an https:// link, or an uploaded picture (the builder shrinks it to a small PNG first) */
    $lg = trim((string)$in['logo']); $okL = $lg === '' || (strlen($lg) <= 600 && preg_match('#^https://[^\s"<>]+$#', $lg));
    if (!$okL && preg_match('#^data:image/(png|jpeg|webp|gif);base64,#', $lg, $mm)) { $raw = base64_decode(substr($lg, strlen($mm[0])), true); $okL = $raw !== false && strlen($raw) > 20 && strlen($raw) <= 400000 && @getimagesizefromstring($raw) !== false; }
    if (!$okL) fail('Logo: that picture could not be used — try another image, or paste an https:// image link.');
    $cur['logo'] = $lg;
  }
  foreach (array('color', 'color2') as $ck) if (isset($in[$ck])) { $cv = trim((string)$in[$ck]); if ($cv !== '' && !preg_match('/^#[0-9a-fA-F]{6}$/', $cv)) fail('Colors must look like #f5b301'); $cur[$ck] = $cv; }
  if ($OWN_T === null) {   /* admin-only fields */
    $str('name', 80); if (empty($cur['name'])) fail('Give the workspace a name.');
    foreach (array('app_domain', 'sites_domain') as $dk) if (isset($in[$dk])) {
      $v = strtolower(preg_replace('#^https?://|/.*$#', '', trim((string)$in[$dk]))); $v = preg_replace('/^(\*\.|www\.)/', '', $v);
      if ($v !== '' && !lb_valid_domain($v)) fail(($dk === 'app_domain' ? 'Builder address' : 'Subdomain domain') . ': type a domain like app.abc.com');
      $mn = lb_main_domain($DATA);
      if ($v !== '' && $mn !== '' && ($v === $mn || substr($v, -strlen('.' . $mn)) === '.' . $mn)) fail(($dk === 'app_domain' ? 'Builder address' : 'Subdomain domain') . ': use the client\'s own domain (like app.theirbrand.com), not ' . $mn . '.');
      foreach ($tn as $oid => $ot) if ($oid !== $id && $v !== '' && ((isset($ot['app_domain']) && $ot['app_domain'] === $v) || (isset($ot['sites_domain']) && $ot['sites_domain'] === $v))) fail($v . ' is already used by workspace "' . $ot['name'] . '".');
      $cur[$dk] = $v;
    }
    if (empty($cur['app_domain'])) fail('Builder address is needed (for example app.abc.com).');
    /* the builder address must be a free address: not one that already shows a website */
    $dm0 = jread($DATA . '/domains.json', array());
    if (isset($dm0[$cur['app_domain']])) fail($cur['app_domain'] . ' already shows a website. Use a new address for the builder, like app.' . $cur['app_domain'] . ' (add an A record "app" → your server IP).');
    if (isset($in['owner_email'])) $cur['owner_email'] = strtolower(trim(clean_str($in['owner_email'], 120)));
    if (!empty($cur['owner_email']) && lb_is_admin_email($cur['owner_email'])) fail('That is your admin email. Use the client\'s own email — they create their account with it on their address.');
    foreach (array('max_users', 'sub_limit', 'site_limit', 'dom_limit') as $nk) if (array_key_exists($nk, $in)) $cur[$nk] = $in[$nk] === '' || $in[$nk] === null ? '' : max(0, min(100000, (int)$in[$nk]));
    if (isset($in['active'])) { $cur['active'] = (bool)$in['active']; if ($cur['active']) unset($cur['pending']); }
    if (isset($in['note'])) $cur['note'] = clean_str($in['note'], 500);
    if ($isNew) { $id = preg_replace('/[^a-z0-9-]+/', '-', strtolower($cur['name'])); $id = trim($id, '-') ?: 'ws'; $b0 = $id; $i = 2; while (isset($tn[$id])) $id = $b0 . '-' . $i++; }
  }
  $cur['updated'] = time(); $tn[$id] = $cur; lb_w($DATA . '/tenants.json', $tn);
  out(array('ok' => true, 'id' => $id, 'tenant' => $cur));
}
if ($act === 'adm_tenant_del') {
  if ($OWN_T !== null) fail('Admins only.');
  $tn = lb_tenants($DATA); $id = isset($d['id']) ? (string)$d['id'] : '';
  if (!isset($tn[$id])) fail('Workspace not found.');
  foreach (jread($DATA . '/users.json', array()) as $u) if (isset($u['tenant']) && $u['tenant'] === $id) fail('This workspace still has accounts. Pause it instead (switch "Active" off).');
  unset($tn[$id]); lb_w($DATA . '/tenants.json', $tn); out(array('ok' => true));
}
/* DNS check for a white-label workspace: builder address + wildcard for its subdomains */
if ($act === 'adm_tenant_check') {
  $tn = lb_tenants($DATA); $id = isset($d['id']) ? (string)$d['id'] : '';
  if (!isset($tn[$id]) || ($OWN_T !== null && $id !== $OWN_T)) fail('Workspace not found.');
  $t = $tn[$id]; $ip = vps_info()['ip'];
  $res = function ($h) { $a = @gethostbynamel($h); return $a ? array_values(array_unique($a)) : array(); };
  $app = !empty($t['app_domain']) ? $res($t['app_domain']) : array();
  $probe = !empty($t['sites_domain']) ? 'lbcheck' . mt_rand(1000, 9999) . '.' . $t['sites_domain'] : '';
  $wild = $probe ? $res($probe) : array();
  $opens = 0; if ($app && in_array($ip, $app, true)) { list($opens) = lb_get('http://' . $t['app_domain'] . '/lb-server.php?action=info'); }
  out(array('ok' => true, 'ip' => $ip, 'app' => $app, 'app_ok' => in_array($ip, $app, true), 'app_opens' => $opens,
    'app_https' => !empty($t['app_domain']) && @file_exists('/etc/nginx/lb-ssl/' . $t['app_domain'] . '.conf'), 'wild' => $wild, 'wild_ok' => $probe !== '' && in_array($ip, $wild, true)));
}

fail('Unknown action');
