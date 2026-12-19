<?php
/* v210 — WhatsApp Business for the Crecapo team (official Meta WhatsApp Cloud API).
   Customer → Meta → webhook (lb-server.php?wa=hook) → this file → lb-data/wab → Inbox
   Inbox / AI agent / campaigns → this file → Cloud API → Meta → customer.
   The Meta access token, the app secret and the AI key are saved ENCRYPTED on this server only; the browser never gets them.
   Data lives on the VPS (like projects), so it doesn't use the Supabase quota. Loaded by lb-server.php only. */
if (!defined('LB_WA')) { http_response_code(404); exit; }
require_once __DIR__ . '/lb-wa-flow.php';   /* v227: chat flows */

/* v228: every white-label workspace has its own WhatsApp (own number, inbox, flows…) in lb-data/wab-t/<workspace>/.
   They all use the super admin's one Meta app (App ID / secret / webhook) — Meta tells us which number a message is for. */
$GLOBALS['WB_T'] = '';
function wb_t($t = null) { if ($t !== null) $GLOBALS['WB_T'] = preg_replace('/[^a-z0-9-]/', '', strtolower((string)$t)); return $GLOBALS['WB_T']; }
function wb_dir() {
  global $DATA; $d = wb_t() !== '' ? $DATA . '/wab-t/' . wb_t() : $DATA . '/wab';
  if (!is_dir($d . '/m')) { @mkdir($d . '/m', 0700, true); @mkdir($d . '/camp', 0700, true); @mkdir($d . '/media', 0700, true); @mkdir($d . '/wid', 0700, true); }
  return $d;
}
function wb_cfg() {
  global $DATA; $c = jread(wb_dir() . '/cfg.json', array());
  if (wb_t() !== '') { $m = jread($DATA . '/wab/cfg.json', array()); foreach (array('app_id', 'config_id', 'app_secret', 'app_name', 'fb_direct') as $k) { if (isset($m[$k])) $c[$k] = $m[$k]; else unset($c[$k]); } }
  return $c;
}
/* which workspace a number / WhatsApp account belongs to (filled when a number is connected) */
function wb_map_set($pid, $waba) { global $DATA; $t = wb_t(); jmutate($DATA . '/wab-map.json', array(), function (&$a) use ($pid, $waba, $t) { if ($pid !== '') $a['p:' . $pid] = $t; if ($waba !== '') $a['w:' . $waba] = $t; }); }
function wb_tenant_dirs() { global $DATA; $o = array(); foreach (glob($DATA . '/wab-t/*/cfg.json') ?: array() as $f) $o[] = basename(dirname($f)); return $o; }
function wb_cfg_mut($fn) { global $DATA; $f = wb_dir() . '/cfg.json'; $r = jmutate($f, array(), $fn); @chmod($f, 0600);
  if (is_array($r) && wb_t() !== '') { $m = jread($DATA . '/wab/cfg.json', array()); foreach (array('app_id', 'config_id', 'app_secret', 'app_name') as $k) { if (isset($m[$k])) $r[$k] = $m[$k]; else unset($r[$k]); } }   /* v228 */
  return $r; }
function wb_graph() { return rtrim(getenv('LB_GRAPH_URL') ?: 'https://graph.facebook.com/v21.0', '/'); }
function wb_tok($c = null) { global $DATA; if ($c === null) $c = wb_cfg(); return empty($c['tok']) ? '' : ai_dec($c['tok'], $DATA); }
function wb_ms() { return (int)round(microtime(true) * 1000); }
function wb_id() { return bin2hex(random_bytes(6)); }
function wb_phone($v, $cc = '91') {
  $p = preg_replace('/\D/', '', (string)$v); $p = ltrim($p, '0');
  if (strlen($p) === 10) $p = $cc . $p;
  return (strlen($p) >= 8 && strlen($p) <= 15) ? $p : '';
}

/* ---------- Meta Graph API ---------- */
function wb_meta_err($j, $code) {
  $e = isset($j['error']) && is_array($j['error']) ? $j['error'] : array();
  $m = isset($e['error_user_msg']) ? $e['error_user_msg'] : (isset($e['error_data']['details']) ? $e['error_data']['details'] : (isset($e['message']) ? $e['message'] : 'HTTP ' . $code));
  $c = isset($e['code']) ? (int)$e['code'] : 0;
  $hint = array(
    190 => 'The Meta access token expired or is wrong — paste a new permanent token in Connect.',
    10 => 'The token does not have permission for this — give the System User "whatsapp_business_messaging" and "whatsapp_business_management".',
    200 => 'The token does not have permission for this — give the System User "whatsapp_business_messaging" and "whatsapp_business_management".',
    131047 => 'More than 24 hours since this customer last wrote — send an approved template instead.',
    131026 => 'This number can\'t receive the message (not on WhatsApp, old app, or hasn\'t accepted the new terms).',
    131051 => 'WhatsApp does not support this message type.',
    132001 => 'This template does not exist in this language, or it is not approved yet.',
    132000 => 'The number of template variables does not match the template.',
    132012 => 'A template variable is in the wrong format.',
    131056 => 'Too many messages to this number too quickly — wait a little.',
    130429 => 'Meta rate limit reached — try again in a minute.',
    131031 => 'The WhatsApp account is locked or restricted by Meta.',
    131048 => 'Spam limit — too many people blocked or reported these messages. Slow down and improve the template.',
    131049 => 'Meta did not deliver this marketing message (per-person marketing limit). Try again on another day.',
    131050 => 'This customer stopped marketing messages from you.',
    133010 => 'This phone number is not registered on the Cloud API yet.',
    368 => 'Meta has temporarily blocked this account for policy reasons.',
    80007 => 'Meta rate limit for this WhatsApp account — try again later.',
  );
  $t = isset($hint[$c]) ? $hint[$c] : '';
  return $t !== '' ? $t . ' (Meta: ' . $m . ')' : 'Meta: ' . $m . ($c ? ' (#' . $c . ')' : '');
}
/* v253: Meta moved the daily limit to a new field (messaging_limit_tier is old) — read the new one, fall back to the old one */
function wb_limit($pid, $old = '', $tok = null) {
  $g = preg_replace('#/v\d+\.\d+$#', '/v23.0', wb_graph());
  list(, $j, $err) = wb_api('GET', $g . '/' . $pid . '?fields=whatsapp_business_manager_messaging_limit', null, $tok);
  return ($err === '' && !empty($j['whatsapp_business_manager_messaging_limit'])) ? (string)$j['whatsapp_business_manager_messaging_limit'] : (string)$old;
}
function wb_api($method, $path, $body = null, $tok = null, $raw = false) {
  if ($tok === null) $tok = wb_tok();
  if ($tok === '') return array(0, array(), 'WhatsApp is not connected yet — open WhatsApp → Connect.');
  $url = preg_match('#^https?://#', $path) ? $path : wb_graph() . '/' . ltrim($path, '/');
  $h = array('Authorization: Bearer ' . $tok);
  $o = array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_CUSTOMREQUEST => $method);
  if ($body !== null) {
    if (is_array($body) && isset($body['__multipart'])) { unset($body['__multipart']); $o[CURLOPT_POSTFIELDS] = $body; }
    else { $h[] = 'Content-Type: application/json'; $o[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
  }
  $o[CURLOPT_HTTPHEADER] = $h;
  $ch = curl_init($url); curl_setopt_array($ch, $o);
  $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $err = curl_error($ch); $ct = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE); curl_close($ch);
  if ($r === false) return array(0, array(), 'Could not reach Meta: ' . ($err ?: 'no answer'));
  if ($raw && $code < 400) return array($code, array('bytes' => $r, 'mime' => $ct), '');
  $j = json_decode((string)$r, true); if (!is_array($j)) $j = array();
  if ($code >= 400 || isset($j['error'])) return array($code, $j, wb_meta_err($j, $code));
  return array($code, $j, '');
}

/* ---------- storage ---------- */
function wb_mfile($p) { return wb_dir() . '/m/' . substr(hash('sha256', 'p:' . $p), 0, 24) . '.json'; }
function wb_msgs($p) { return jread(wb_mfile($p), array()); }
function wb_add_msg($p, $m) { jmutate(wb_mfile($p), array(), function (&$v) use ($m) { $n = count($v); $v[] = $m; if ($n && $v[$n - 1]['ts'] > $m['ts']) usort($v, function ($a, $b) { return $a['ts'] - $b['ts']; }); if (count($v) > 4000) $v = array_slice($v, -4000); }); }
function wb_conv_new($p) { static $names = null; if ($names === null) $names = jread(wb_dir() . '/contacts.json', array()); return array('p' => $p, 'n' => isset($names[$p]) ? $names[$p] : '', 't' => 0, 'last' => '', 'dir' => '', 'un' => 0, 'ai' => null, 'human' => false, 'hand' => false, 'opt' => '', 'lastIn' => 0, 'cnt' => 0, 'aiN' => 0, 'u' => 0, 'c0' => wb_ms()); }
function wb_conv($p, $fn) {
  return jmutate(wb_dir() . '/convs.json', array(), function (&$all) use ($p, $fn) {
    $c = isset($all[$p]) ? $all[$p] : wb_conv_new($p);
    $r = $fn($c); $c['u'] = wb_ms(); $all[$p] = $c; return $r === null ? $c : $r;
  });
}
function wb_convs() { return jread(wb_dir() . '/convs.json', array()); }
/* wamid → [phone, campaign id, recipient index, time] — split into 16 small files so a big campaign stays fast */
function wb_wfile($w) { return wb_dir() . '/wid/' . substr(md5($w), 0, 1) . '.json'; }
function wb_wid_get($w) { $a = jread(wb_wfile($w), array()); return isset($a[$w]) ? $a[$w] : null; }
function wb_wid_put($w, $v) { wb_wid_many(array($w => $v)); }
function wb_wid_many($all) {
  $by = array(); foreach ($all as $w => $v) $by[wb_wfile($w)][$w] = $v;
  foreach ($by as $f => $set) jmutate($f, array(), function (&$a) use ($set) { foreach ($set as $w => $v) $a[$w] = $v; if (count($a) > 6000) { uasort($a, function ($x, $y) { return $x[3] - $y[3]; }); $a = array_slice($a, -5000, null, true); } });
}
function wb_stat($k, $n = 1) { jmutate(wb_dir() . '/stats.json', array(), function (&$s) use ($k, $n) { $d = gmdate('Y-m-d'); if (!isset($s[$d])) $s[$d] = array(); $s[$d][$k] = (isset($s[$d][$k]) ? $s[$d][$k] : 0) + $n; if (count($s) > 120) $s = array_slice($s, -100, null, true); }); }
function wb_preview($m) {
  $t = isset($m['tx']) ? $m['tx'] : '';
  if ($t === '' && isset($m['ty'])) { $ic = array('image' => '📷 Photo', 'video' => '🎥 Video', 'audio' => '🎤 Voice', 'document' => '📄 Document', 'sticker' => '🙂 Sticker', 'location' => '📍 Location', 'contacts' => '👤 Contact', 'template' => '📋 Template'); $t = isset($ic[$m['ty']]) ? $ic[$m['ty']] : $m['ty']; }
  return mb_substr(preg_replace('/\s+/', ' ', $t), 0, 90);
}
/* a message status only moves forward: sent → delivered → read (failed can come any time) */
function wb_rank($s) { $r = array('pending' => 0, 'q' => 0, 'sent' => 1, 'delivered' => 2, 'read' => 3, 'failed' => 4); return isset($r[$s]) ? $r[$s] : 0; }

/* ---------- who may use it: the super admin + the team emails the admin added ---------- */
function wb_is_team($ME, $IS_ADMIN) {
  /* v238: everyone may use WhatsApp — unless their admin switched WhatsApp off in "What can they use?" */
  return !(isset($ME['access']) && is_array($ME['access']) && !in_array('whatsapp', $ME['access'], true));
}
/* v238: which WhatsApp an account uses — a workspace account: its workspace's; the main admins + the team emails added in Team access: the main one;
   anyone else on the main site: their OWN WhatsApp (own number, inbox, flows), so nobody sees another person's chats */
function wb_space($ME, $IS_SUPER) {
  $t = isset($ME['tenant']) ? (string)$ME['tenant'] : '';
  /* v257: inside a white-label workspace only the workspace OWNER (and the team they add) use the workspace number.
     Every other client account gets its own WhatsApp — own number, inbox, templates, campaigns. */
  if ($t !== '') {
    global $DATA; $em = strtolower(isset($ME['email']) ? (string)$ME['email'] : '');
    $tn = function_exists('lb_tenants') ? lb_tenants($DATA) : array(); $oe = strtolower(isset($tn[$t]['owner_email']) ? (string)$tn[$t]['owner_email'] : '');
    if ($em !== '' && $em === $oe) return $t;
    $tc = jread($DATA . '/wab-t/' . preg_replace('/[^a-z0-9-]/', '', strtolower($t)) . '/cfg.json', array());
    if ($em !== '' && isset($tc['team']) && is_array($tc['team']) && in_array($em, $tc['team'], true)) return $t;
    if ($em !== '' && isset($tc['by']) && $tc['by'] === $em) return $t;   /* the person who connected the workspace number keeps it */
    return $t . '-u-' . substr(preg_replace('/[^a-z0-9]/', '', strtolower((string)$ME['uid'])), 0, 30);
  }
  if ($IS_SUPER) return '';
  global $DATA; $m = jread($DATA . '/wab/cfg.json', array()); $em = strtolower(isset($ME['email']) ? (string)$ME['email'] : '');
  if ($em !== '' && isset($m['team']) && is_array($m['team']) && in_array($em, $m['team'], true)) return '';
  return 'u-' . substr(preg_replace('/[^a-z0-9]/', '', strtolower((string)$ME['uid'])), 0, 40);
}

/* ---------- sending ---------- */
function wb_send_raw($c, $p, $payload) {
  $payload = array_merge(array('messaging_product' => 'whatsapp', 'recipient_type' => 'individual', 'to' => $p), $payload);
  list($code, $j, $err) = wb_api('POST', $c['phone_id'] . '/messages', $payload, wb_tok($c));
  $w = isset($j['messages'][0]['id']) ? $j['messages'][0]['id'] : '';
  if ($err === '' && $w === '') $err = 'Meta did not return a message id.';
  return array($w, $err);
}
/* builds the template payload: body {{1}} {{2}} …, a header (text variable or picture/video/PDF link), a URL-button variable */
/* v264: the header picture / video / PDF is uploaded to Meta once and sent by its media id
   (Meta no longer has to download it from our site — that download was the usual reason for "media upload error" #131053) */
function wb_media_id($url, $type) {
  global $SITES, $BASE; $f = wb_dir() . '/media-ids.json'; $c = wb_cfg(); $k = sha1((isset($c['phone_id']) ? $c['phone_id'] : '') . '|' . $url);
  $all = jread($f, array()); if (isset($all[$k]) && time() - (int)$all[$k]['t'] < 25 * 86400) return $all[$k]['id'];
  $bin = ''; $loc = '';
  if (isset($SITES) && preg_match('#/sites/(_u/[a-f0-9]{16}/[a-f0-9]{24}\.[a-z0-9]{2,4})$#', $url, $m) && is_file($SITES . '/' . $m[1])) $loc = $SITES . '/' . $m[1];
  if ($loc === '') { if (!function_exists('curl_init')) return ''; $ch = curl_init($url); curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 25, CURLOPT_USERAGENT => 'Mozilla/5.0')); $bin = (string)curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch); if ($code >= 400 || $bin === '' || strlen($bin) > 16 * 1048576) return '';
    $loc = tempnam(sys_get_temp_dir(), 'wbm'); @file_put_contents($loc, $bin); }
  $mime = function_exists('mime_content_type') ? (string)@mime_content_type($loc) : ''; if ($mime === '' || $mime === 'application/octet-stream') $mime = $type === 'image' ? 'image/jpeg' : ($type === 'video' ? 'video/mp4' : 'application/pdf');
  if ($mime === 'image/webp' && function_exists('imagecreatefromwebp')) { $im = @imagecreatefromwebp($loc); if ($im) { $j = tempnam(sys_get_temp_dir(), 'wbj'); imagejpeg($im, $j, 90); imagedestroy($im); $loc = $j; $mime = 'image/jpeg'; } }
  if (!class_exists('CURLFile') || empty($c['phone_id'])) return '';
  list(, $j, $err) = wb_api('POST', $c['phone_id'] . '/media', array('__multipart' => 1, 'messaging_product' => 'whatsapp', 'type' => $mime, 'file' => new CURLFile($loc, $mime, 'header' . ($mime === 'application/pdf' ? '.pdf' : ($mime === 'video/mp4' ? '.mp4' : ($mime === 'image/png' ? '.png' : '.jpg'))))));
  if (strpos($loc, sys_get_temp_dir()) === 0) @unlink($loc); if (isset($j0) && $j0 !== $loc) @unlink($j0);
  if ($err !== '' || empty($j['id'])) return '';
  $all[$k] = array('id' => (string)$j['id'], 't' => time()); if (count($all) > 400) $all = array_slice($all, -300, null, true); @file_put_contents($f, json_encode($all));
  return (string)$j['id'];
}
/* the picture saved with the template (used when a send has none of its own) */
function wb_tpl_hdr($name, $lang) {
  foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $name && $t['lang'] === $lang) foreach ($t['components'] as $cmp) if (strtoupper($cmp['type']) === 'HEADER' && isset($cmp['format']) && in_array(strtoupper($cmp['format']), array('IMAGE', 'VIDEO', 'DOCUMENT'), true)) {
    $tm = jread(wb_dir() . '/tpl-media.json', array()); $v = isset($tm[$name . '|' . $lang]) ? (string)$tm[$name . '|' . $lang] : '';
    if ($v === '' && isset($cmp['example']['header_handle'][0]) && preg_match('#^https://#', (string)$cmp['example']['header_handle'][0])) $v = (string)$cmp['example']['header_handle'][0];   /* made in Meta: its sample picture */
    return array('type' => strtolower($cmp['format']), 'v' => $v); }
  return null;
}
/* a website button with {{1}} in its link needs a value — use the sample saved with the template when none was given */
function wb_tpl_btn_ex($name, $lang, $want = 'v') {
  foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $name && $t['lang'] === $lang) foreach ($t['components'] as $cmp) if (strtoupper($cmp['type']) === 'BUTTONS' && !empty($cmp['buttons'])) foreach (array_values($cmp['buttons']) as $bi => $b) {
    if (strtoupper(isset($b['type']) ? $b['type'] : '') !== 'URL' || strpos(isset($b['url']) ? $b['url'] : '', '{{') === false) continue;
    if ($want === 'i') return (string)$bi;   /* Meta wants the button's own position (a quick reply before it counts) */
    $ex = isset($b['example'][0]) ? (string)$b['example'][0] : ''; $pre = substr($b['url'], 0, strpos($b['url'], '{{'));
    $v = $ex !== '' && strpos($ex, $pre) === 0 ? substr($ex, strlen($pre)) : $ex; return $v !== '' ? $v : '-';
  }
  return $want === 'i' ? '' : '';
}
function wb_tpl_payload($name, $lang, $body, $hdr = null, $btn = null) {
  $cs = array();
  if (!is_array($hdr) || empty($hdr['type']) || (in_array($hdr['type'], array('image', 'video', 'document'), true) && empty($hdr['v']))) { $th = wb_tpl_hdr($name, $lang); if ($th && $th['v'] !== '') $hdr = $th; }
  if (is_array($hdr) && in_array(isset($hdr['type']) ? $hdr['type'] : '', array('image', 'video', 'document'), true) && !empty($hdr['v']) && empty($hdr['id']) && !getenv('LB_WA_HTTP')) { $mid = wb_media_id((string)$hdr['v'], $hdr['type']); if ($mid !== '') $hdr['id'] = $mid; }
  if (is_array($hdr) && !empty($hdr['type'])) {
    if ($hdr['type'] === 'text' && isset($hdr['v']) && $hdr['v'] !== '') $cs[] = array('type' => 'header', 'parameters' => array(array('type' => 'text', 'text' => (string)$hdr['v'])));
    elseif (in_array($hdr['type'], array('image', 'video', 'document'), true) && !empty($hdr['v'])) $cs[] = array('type' => 'header', 'parameters' => array(array('type' => $hdr['type'], $hdr['type'] => !empty($hdr['id']) ? array('id' => (string)$hdr['id']) + ($hdr['type'] === 'document' ? array('filename' => 'file.pdf') : array()) : array('link' => (string)$hdr['v']))));
  }
  if ($body) { $ps = array(); foreach ($body as $v) $ps[] = array('type' => 'text', 'text' => (string)$v === '' ? '-' : (string)$v); $cs[] = array('type' => 'body', 'parameters' => $ps); }
  $bix = wb_tpl_btn_ex($name, $lang, 'i');
  $known = false; foreach (jread(wb_dir() . '/tpls.json', array()) as $t0) if ($t0['name'] === $name && $t0['lang'] === $lang) $known = true;
  if ($bix === '') { if ($known) $btn = null; else $bix = '0'; } elseif (!is_string($btn) || $btn === '') $btn = wb_tpl_btn_ex($name, $lang);   /* no {{1}} link button → nothing to fill (an extra one makes Meta refuse the message) */
  if (is_string($btn) && $btn !== '') $cs[] = array('type' => 'button', 'sub_type' => 'url', 'index' => $bix, 'parameters' => array(array('type' => 'text', 'text' => $btn)));
  $t = array('name' => $name, 'language' => array('code' => $lang));
  if ($cs) $t['components'] = $cs;
  return array('type' => 'template', 'template' => $t);
}
function wb_tpl_text($name, $lang, $vars) {
  foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $name && $t['lang'] === $lang) {
    $s = ''; foreach ($t['components'] as $cmp) if (strtoupper($cmp['type']) === 'BODY' && isset($cmp['text'])) $s = $cmp['text'];
    return preg_replace_callback('/\{\{(\d+)\}\}/', function ($m) use ($vars) { $i = (int)$m[1] - 1; return isset($vars[$i]) ? $vars[$i] : $m[0]; }, $s);
  }
  return '';
}
/* one place that sends any message, saves it in the chat and remembers its id for delivery/read ticks */
function wb_deliver($p, $kind, $data, $by, $camp = null) {
  $c = wb_cfg(); if (empty($c['phone_id'])) return array('', 'WhatsApp is not connected yet — open WhatsApp → Connect.', null);
  $m = wb_send_one($c, $p, $kind, $data, $by);
  if ($m['st'] === 'sent') { wb_wid_put($m['w'], array($p, $camp ? $camp[0] : '', $camp ? $camp[1] : -1, time())); wb_stat('out'); }
  wb_add_msg($p, $m);
  wb_conv($p, function (&$cv) use ($m) { wb_conv_out($cv, $m, null); });
  return array(isset($m['w']) ? $m['w'] : '', $m['st'] === 'failed' ? $m['er'] : '', $m);
}
function wb_conv_out(&$cv, $m, $camp) {
  $cv['t'] = $m['ts']; $cv['last'] = wb_preview($m); $cv['dir'] = 'out'; $cv['cnt']++;
  $cv['lw'] = isset($m['w']) ? (string)$m['w'] : ''; $cv['lst'] = isset($m['st']) ? $m['st'] : 'sent';   /* v269: ticks of the last message in the chat list */
  if ($m['by'] !== 'ai' && $m['by'] !== 'campaign' && $m['by'] !== 'system') $cv['aiN'] = 0;
  if ($camp) { $cv['lc'] = array($camp[0], $camp[1], time(), isset($m['w']) ? $m['w'] : ''); unset($cv['lcR']); if ($cv['n'] === '' && !empty($camp[2])) $cv['n'] = $camp[2]; }
}
function wb_send_one($c, $p, $kind, $data, $by) {
  $m = array('id' => wb_id(), 'd' => 'out', 'ts' => wb_ms(), 'by' => $by, 'st' => 'pending');
  if ($kind === 'text') { $payload = array('type' => 'text', 'text' => array('body' => $data['text'], 'preview_url' => true)); $m['ty'] = 'text'; $m['tx'] = $data['text']; }
  elseif ($kind === 'media') { $t = $data['type']; $o = array('id' => $data['mid']); if ($data['cap'] !== '' && $t !== 'audio') $o['caption'] = $data['cap']; if ($t === 'document') $o['filename'] = $data['name']; $payload = array('type' => $t, $t => $o); $m['ty'] = $t; $m['tx'] = $data['cap']; $m['md'] = array('id' => $data['mid'], 'mime' => $data['mime'], 'name' => $data['name'], 'local' => $data['local']); }
  elseif ($kind === 'ia') { $payload = $data['payload']; $m['ty'] = 'text'; $m['tx'] = $data['tx']; if (!empty($data['btns'])) $m['btns'] = $data['btns']; }   /* v227: buttons, lists, link buttons, media by link (flows) */
  else { $payload = wb_tpl_payload($data['name'], $data['lang'], $data['body'], isset($data['hdr']) ? $data['hdr'] : null, isset($data['btn']) ? $data['btn'] : null); $m['ty'] = 'template'; $m['tpl'] = $data['name']; if (empty($data['hdr']['v'])) { $th0 = wb_tpl_hdr($data['name'], $data['lang']); if ($th0 && $th0['v'] !== '') $data['hdr'] = $th0; } if (isset($data['hdr']['v']) && in_array(isset($data['hdr']['type']) ? $data['hdr']['type'] : '', array('image', 'video', 'document'), true)) { $m['hu'] = (string)$data['hdr']['v']; $m['hty'] = $data['hdr']['type']; } $m['tx'] = wb_tpl_text($data['name'], $data['lang'], $data['body']); }
  list($w, $err) = wb_send_raw($c, $p, $payload);
  if ($err === '') { $m['st'] = 'sent'; $m['w'] = $w; } else { $m['st'] = 'failed'; $m['er'] = $err; }
  return $m;
}
function wb_upload_media($c, $bytes, $mime, $name) {
  $tmp = tempnam(sys_get_temp_dir(), 'wbm'); file_put_contents($tmp, $bytes);
  list($code, $j, $err) = wb_api('POST', $c['phone_id'] . '/media', array('__multipart' => 1, 'messaging_product' => 'whatsapp', 'type' => $mime, 'file' => new CURLFile($tmp, $mime, $name)), wb_tok($c));
  @unlink($tmp);
  return array(isset($j['id']) ? $j['id'] : '', $err !== '' ? $err : (isset($j['id']) ? '' : 'Meta did not accept the file.'));
}

/* ---------- AI agent ---------- */
function wb_ai_defaults() {
  return array('on' => false, 'name' => 'Sunny', 'biz' => 'Crecapo', 'about' => '', 'prompt' => "You are {{agent_name}}, the friendly sales & support executive of {{business_name}}.\nWelcome customers, understand what they need, explain our products simply, collect their name and requirement, and offer a demo or a call with the team.\nNever say you are an AI or a bot.",
    'tone' => 'Friendly', 'lang' => 'Same as the customer', 'memory' => 20, 'h_ask' => true, 'h_complain' => true, 'h_after' => 0, 'h_msg' => 'Sure — I\'m connecting you with our team. Someone will reply here shortly 🙏', 'provider' => '', 'model' => '', 'last4' => '', 'new_on' => true, 'links' => '[]', 'faqs' => '[]', 'collect' => true, 'demo' => '', 'score' => true);
}
function wb_ai_cfg($c = null) { if ($c === null) $c = wb_cfg(); return array_merge(wb_ai_defaults(), isset($c['ai']) && is_array($c['ai']) ? $c['ai'] : array()); }
function wb_ai_system($ai, $cname) {
  $p = str_replace(array('{{agent_name}}', '{{business_name}}', '{{customer_name}}'), array($ai['name'], $ai['biz'], $cname !== '' ? $cname : 'the customer'), $ai['prompt']);
  $lang = $ai['lang'] === 'Same as the customer' ? 'Reply in the same language the customer writes in (Hindi, Hinglish or English).' : 'Reply in ' . $ai['lang'] . '.';
  $fq = ''; $fl = json_decode(isset($ai['faqs']) ? (string)$ai['faqs'] : '[]', true); if (is_array($fl)) foreach ($fl as $x) if (!empty($x['q']) && !empty($x['a'])) $fq .= "Q: " . trim($x['q']) . "\nA: " . trim($x['a']) . "\n";
  $goal = "\n\nRULES: Ask at most ONE question per reply. Don't push a demo in the very first reply — first understand what they need (2-3 messages).";
  if (!empty($ai['demo'])) $goal .= " When they are interested, share this booking / demo link: " . $ai['demo'];
  /* v269: more links the AI may send when they fit (booking calendar, a form to fill, payment, brochure…) */
  $lk = json_decode(isset($ai['links']) ? (string)$ai['links'] : '[]', true); $ll = array();
  if (is_array($lk)) foreach (array_slice($lk, 0, 8) as $x) if (!empty($x['u']) && preg_match('#^https?://#', $x['u'])) $ll[] = '- ' . (isset($x['l']) && $x['l'] !== '' ? $x['l'] : 'Link') . ': ' . $x['u'] . (!empty($x['w']) ? ' (send when: ' . $x['w'] . ')' : '');
  if ($ll) $goal .= "\nLINKS you can send — only the right one, only when it fits the moment (e.g. they want to book → booking link; they need to give details → the form link; they're ready to pay → payment link). Never invent other links:\n" . implode("\n", $ll);
  $goal .= "\nACT LIKE A REAL TEAM MEMBER: handle the whole conversation yourself — answer, discuss details, suggest the next step and send the right link. Hand over to a person only when the rules above say so.";
  if (!empty($ai['collect'])) $goal .= "\nCOLLECT DETAILS: naturally, one at a time, learn the customer's name, what they need, and their email. As soon as you know at least their name and need, add ONE extra line at the very end of that reply, exactly: [[LEAD]]{\"name\":\"…\",\"email\":\"…\",\"need\":\"…\"} (empty string if unknown). Never mention this line, never show JSON otherwise.";
  if (!isset($ai['score']) || $ai['score']) $goal .= "\nLEAD SCORE: at the very end of EVERY reply add one more hidden line, exactly: [[SCORE]]N — a reason in 3-8 words, where N is a number from 1 to 10 for how likely they are to buy. Judge the WHOLE chat, mostly the customer's own words: 9-10 = ready now (asked for payment / booking / to join, gave a date); 7-8 = strong interest (asked price, demo or details AND has a clear need); 5-6 = interested, still asking questions; 3-4 = only a greeting or one vague question; 1-2 = not interested, said no / too costly, wrong number, spam. Score lower if they stopped replying to our last messages. Never mention this line.";
  return $p . ($ai['about'] !== '' ? "\n\nABOUT THE BUSINESS (use only these facts; never invent prices, offers or promises):\n" . $ai['about'] : '') . ($fq !== '' ? "\n\nFAQs (answer from these when they match):\n" . $fq : '') . $goal
    . "\n\nSTYLE: " . $ai['tone'] . ' tone. ' . $lang . " This is WhatsApp: keep replies short (1-4 short lines), warm and clear, no markdown headings or tables, at most one emoji."
    . "\nWRITE LIKE A REAL PERSON FROM THE TEAM typing on WhatsApp: natural, friendly and professional. Mirror the customer's language and style (Hindi, Hinglish or English) and their length. Use their name now and then, not in every message. No robotic phrases (\"I understand your concern\", \"As an AI\", \"I hope this helps\", \"Certainly!\"), no long lists, no over-apologising, no repeating what they said. Answer the actual question first, then one helpful next step. If someone sincerely asks whether they are talking to a bot, be honest that you are the business's assistant and offer a team member."
    . "\nIf you don't know something, say a team member will confirm it. The customer's name is " . ($cname !== '' ? $cname . ' — this is their CURRENT name. If earlier messages in the chat used another name for them, that name is old or wrong: from now on call them ' . $cname . ' only.' : 'not known yet.')
    . "\nIf the customer tells you their name (or asks to be called something), use that name from then on.";
}
/* v236: which company a key belongs to, from how it starts (so a Gemini key works even if the provider wasn't picked) */
/* v238: a key that is clearly not an AI company's key (e.g. the Crecapo API key lbk_…) → a clear message instead of a confusing error later */
function wb_key_bad($k) {
  $k = trim((string)$k);
  if (stripos($k, 'lbk_') === 0) return 'This is a Crecapo API key (lbk_…), not an AI key. Get a free Gemini key at aistudio.google.com → “Get API key” — it starts with AIza.';
  if (!preg_match('/^(AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{20,})$/', $k)) return 'That doesn\'t look like an AI key. A Gemini key starts with AIza…, an OpenAI or DeepSeek key with sk-…, a Claude key with sk-ant-…';
  return '';
}
function wb_has_ai($c) { global $DATA; return (!empty($c['ai_key']) && wb_key_bad(ai_dec($c['ai_key'], $DATA)) === '') || ai_platform() || lb_ai_shared(wb_t()) || getenv('LB_WA_AI_URL'); }
function wb_key_prov($k) { $k = trim((string)$k); if (strpos($k, 'AIza') === 0) return 'gemini'; if (strpos($k, 'sk-ant-') === 0) return 'claude'; if (strpos($k, 'sk-') === 0 && strlen($k) < 45) return 'deepseek'; return 'openai'; }
function wb_ai_reply($c, $ai, $history, $cname, $max = 600) {
  global $DATA;
  $sys = wb_ai_system($ai, $cname);
  $msgs = array(); foreach ($history as $h) { $h[1] = trim((string)mb_convert_encoding((string)$h[1], 'UTF-8', 'UTF-8')); if ($h[1] === '') continue; $r = $h[0] === 'in' ? 'user' : 'assistant'; if ($msgs && $msgs[count($msgs) - 1]['role'] === $r) $msgs[count($msgs) - 1]['content'] .= "\n" . $h[1]; else $msgs[] = array('role' => $r, 'content' => $h[1]); }
  while ($msgs && $msgs[0]['role'] !== 'user') array_shift($msgs);
  if (!$msgs) return '';
  /* v248: the chat ends with OUR message (e.g. "AI reply" pressed after we wrote) → ask for the next message, so every AI accepts it */
  if ($msgs[count($msgs) - 1]['role'] === 'assistant') $msgs[] = array('role' => 'user', 'content' => '[Note from our team, not the customer: write our next WhatsApp message to this customer, following up on the chat above.]');
  if (getenv('LB_WA_AI_URL')) {   /* testing only: an OpenAI-style mock */
    $ch = curl_init(getenv('LB_WA_AI_URL')); curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => array('Content-Type: application/json'), CURLOPT_POSTFIELDS => json_encode(array('messages' => array_merge(array(array('role' => 'system', 'content' => $sys)), $msgs)))));
    $j = json_decode((string)curl_exec($ch), true); curl_close($ch); if (!isset($j['choices'][0]['message']['content'])) throw new Exception('Could not reach the AI service: test AI is down'); return trim($j['choices'][0]['message']['content']);
  }
  $mods = ai_models();
  $own = !empty($c['ai_key']) ? ai_dec($c['ai_key'], $DATA) : '';
  if ($own !== '' && wb_key_bad($own) === '') { $k = $own; $prov = $ai['provider'] ?: wb_key_prov($k); if (!isset($mods[$prov])) $prov = wb_key_prov($k); $model = $ai['model'] !== '' && $ai['provider'] === $prov ? $ai['model'] : $mods[$prov]; }
  else { $pl = lb_ai_shared(wb_t()); if (!$pl) $pl = ai_platform(); if (!$pl) return ''; $k = $pl['key']; $prov = $pl['provider']; $model = !empty($pl['model']) ? $pl['model'] : $mods[$prov]; }   /* v231: the owner's / admin's connected AI (e.g. Gemini) */
  if ($k === '' || !isset($mods[$prov])) return '';
  /* v244: WhatsApp replies must be quick → Gemini Flash answers without "thinking" first (falls back if the model doesn't allow it) */
  /* v248: if the quick mode is refused (some Gemini models answer "invalid argument" to it), ask again the normal way — the person never sees that error */
  $r = null;
  if ($prov === 'gemini') {
    $soft0 = !empty($GLOBALS['LB_SOFT']); $GLOBALS['LB_SOFT'] = true; $GLOBALS['LB_FAST'] = true;
    try { $r = ai_run($prov, $k, $model, $sys, $msgs, $max); } catch (Exception $e) { $r = null; }
    $GLOBALS['LB_SOFT'] = $soft0; $GLOBALS['LB_FAST'] = false;
  }
  if ($r === null) $r = ai_run($prov, $k, $model, $sys, $msgs, $max);
  return trim((string)$r);
}
/* v214: the AI adds a hidden [[LEAD]]{…} line when it has learned the customer's details → saved on the chat, removed from the message */
function wb_ai_lead(&$reply) {
  if (!preg_match('/\[\[LEAD\]\]\s*(\{.*?\})/s', $reply, $m)) return null;
  $reply = trim(preg_replace('/\[\[LEAD\]\].*$/s', '', $reply));
  $j = json_decode($m[1], true); if (!is_array($j)) return null;
  $o = array(); foreach (array('name', 'email', 'need') as $k) $o[$k] = isset($j[$k]) ? mb_substr(trim((string)$j[$k]), 0, 200) : '';
  if ($o['email'] !== '' && !filter_var($o['email'], FILTER_VALIDATE_EMAIL)) $o['email'] = '';
  return ($o['name'] !== '' || $o['need'] !== '') ? $o : null;
}
function wb_handoff_kind($text) {
  $t = mb_strtolower($text);
  if (preg_match('/\b(human|agent|person|executive|representative|real person|call me|talk to (someone|team)|manager|staff)\b|इंसान|किसी से बात|कॉल करो|call karo|baat karni|baat karao/u', $t)) return 'ask';
  if (preg_match('/\b(complain|complaint|refund|fraud|scam|worst|cheated|not working|angry|disappointed|bad service|useless)\b|शिकायत|धोखा|पैसे वापस|bekar|bakwas/u', $t)) return 'complain';
  return '';
}
/* v219: the AI adds a hidden [[SCORE]]hot|reason line → the chat is marked Hot / Warm / Cold */
function wb_ai_score(&$reply) {
  if (!preg_match('/\[\[SCORE\]\]\s*(10|[1-9]|hot|warm|cold)\b(?:\s*\/\s*10)?\s*[|:\-—]*\s*(?:(?:hot|warm|cold)\b\s*[|:\-—]*\s*)?([^\n\[]*)/i', $reply, $m)) return null;
  $reply = trim(preg_replace('/\s*\[\[SCORE\]\][^\n]*/i', '', $reply));
  $v = strtolower($m[1]); $n = ctype_digit($v) ? (int)$v : array('hot' => 9, 'warm' => 5, 'cold' => 2)[$v];
  return array(wb_n2t($n), mb_substr(trim($m[2]), 0, 120), $n);
}
/* v244: lead score 1-10 → 1-3 cold, 4-7 warm, 8-10 hot */
function wb_n2t($n) { $n = (int)$n; return $n >= 8 ? 'hot' : ($n >= 4 ? 'warm' : 'cold'); }
/* the score from activity (used until the AI or your team scores the chat) — the same rule runs in the browser */
/* v248: what a customer's message means for buying — 'buy' (price, demo, booking, payment …), 'no' (not interested, too costly …) or '' */
function wb_intent($t) {
  $t = mb_strtolower((string)$t); if (trim($t) === '') return '';
  if (preg_match('/not interested|no thanks|no thank you|don\'?t (message|text|call|send)|stop sending|too (costly|expensive)|very expensive|already (bought|purchased|have one|done)|nahi chahiye|nahin chahiye|nhi chahiye|mat bhejo|interest nahi|mehnga|नहीं चाहिए|मत भेजो|महंगा|रुचि नहीं/u', $t)) return 'no';
  if (preg_match('/\b(price|pricing|prices|cost|costs|rate|rates|fee|fees|charges?|demo|buy|purchase|book|booking|order|register|registration|enrol+|enroll|join|payment|pay|upi|invoice|quotation|quote|discount|offer|package|how much|interested|details|brochure|call me|send link|seats?)\b|kitna|kitne|kitni|kab se|chahiye|lena hai|lena h|le lunga|le lungi|batao|bataiye|bhejo|कितना|कितने|कितनी|कीमत|दाम|फीस|चाहिए|बुक|खरीद|लेना है|जानकारी|डिटेल/u', $t)) return 'buy';
  return '';
}
/* the score from what the customer did (used until the AI or your team scores the chat) — the same rule runs in the browser (waKit.js)
   1 to start · +3 wrote today / +2 this week / +1 this fortnight · +1 wrote 2+ times, +1 wrote 5+ times ·
   +3 asked about price / demo / booking in the last 7 days · +1 shared name or need, +1 shared email · +1 asked for a person ·
   −3 said "not interested / too costly" (newer than any buying question) · result kept between 1 and 10 */
function wb_score_rule($c, $now = null) {
  if ($now === null) $now = wb_ms(); $D = 864e5;
  if ($c['opt'] === 'out') return array(1, 'Opted out (sent STOP)');
  if (!empty($c['done'])) return array(10, 'Converted — marked Done');
  if (!$c['lastIn']) return array(1, 'Never wrote to you');
  $n = 1; $why = array(); $age = $now - $c['lastIn'];
  if ($age < $D) { $n += 3; $why[] = 'wrote today'; } elseif ($age < 3 * $D) { $n += 2; $why[] = 'wrote this week'; } elseif ($age < 14 * $D) $n += 1; else $why[] = 'quiet for ' . floor($age / $D) . ' days';
  $inN = isset($c['inN']) ? (int)$c['inN'] : (int)ceil(((int)$c['cnt']) / 2);
  if ($inN >= 2) $n++; if ($inN >= 5) { $n++; $why[] = 'many messages'; }
  $intT = isset($c['intT']) ? (int)$c['intT'] : 0; $negT = isset($c['negT']) ? (int)$c['negT'] : 0;
  if (!$intT && (isset($c['dir']) ? $c['dir'] : '') === 'in' && wb_intent((string)$c['last']) === 'buy') $intT = (int)$c['lastIn'];   /* older chats */
  if (!$negT && (isset($c['dir']) ? $c['dir'] : '') === 'in' && wb_intent((string)$c['last']) === 'no') $negT = (int)$c['lastIn'];
  if ($negT && $negT >= $intT && $now - $negT < 14 * $D) { $n -= 3; $why[] = 'said not interested'; }
  elseif ($intT && $now - $intT < 7 * $D) { $n += 3; $why[] = 'asked about price / buying'; }
  if (!empty($c['lead']['name']) || !empty($c['lead']['need'])) { $n++; $why[] = 'shared details'; }
  if (!empty($c['lead']['email'])) $n++;
  if (!empty($c['hand'])) { $n++; $why[] = 'asked for a person'; }
  $n = max(1, min(10, $n));
  return array($n, $why ? ucfirst(implode(', ', $why)) : 'From activity');
}
/* the score shown everywhere: AI / team score of the last 14 days, else the activity rule */
function wb_score_of($c, $now = null) {
  if ($now === null) $now = wb_ms();
  if ($c['opt'] === 'out') return array(1, 'Opted out (sent STOP)', 'rule');
  if (!empty($c['tempT']) && $c['tempT'] * 1000 > $now - 14 * 864e5 && (!empty($c['sc']) || !empty($c['temp']))) return array(!empty($c['sc']) ? (int)$c['sc'] : array('hot' => 9, 'warm' => 5, 'cold' => 2)[$c['temp']], isset($c['tempWhy']) ? (string)$c['tempWhy'] : '', isset($c['tempBy']) ? $c['tempBy'] : 'ai');
  $r = wb_score_rule($c, $now); return array($r[0], $r[1], 'rule');
}
/* saves a score on the chat; returns true when the chat just became hot */
function wb_set_temp($p, $temp, $why, $by, $n = 0) {
  if (!in_array($temp, array('hot', 'warm', 'cold'), true)) return false;
  $n = $n ? max(1, min(10, (int)$n)) : array('hot' => 9, 'warm' => 5, 'cold' => 2)[$temp];
  $was = ''; wb_conv($p, function (&$x) use ($temp, $why, $by, &$was, $n) { $was = isset($x['temp']) ? $x['temp'] : ''; $x['sc'] = $n; $x['temp'] = $temp; $x['tempWhy'] = $why; $x['tempBy'] = $by; $x['tempT'] = time(); });
  if ($temp === 'hot' && $was !== 'hot') { $cv = wb_convs(); if (isset($cv[$p])) wb_alert('hot', $cv[$p], $why); return true; }
  return false;
}
/* the same rule the dashboard uses when no score was given yet */
function wb_temp_rule($c, $now = null) {
  if ($now === null) $now = wb_ms(); $D = 864e5; $age = $c['lastIn'] ? $now - $c['lastIn'] : INF;
  if ($c['opt'] === 'out' || !$c['lastIn']) return 'cold';
  if (!empty($c['lead']) && $age < 7 * $D) return 'hot';
  $intent = '/price|pricing|cost|rate|fee|demo|buy|book|interested|join|register|enrol|enroll|payment|pay|kitna|kab|chahiye|details|call me|link|plan|offer|discount/i';
  if ($age < 2 * $D && ($c['cnt'] >= 4 || preg_match($intent, (string)$c['last']) || !empty($c['hand']))) return 'hot';
  return $age < 7 * $D ? 'warm' : 'cold';
}
/* "Score with AI" button: reads the chat and decides hot / warm / cold */
/* v250: an AI problem in plain words (no file names / stack traces) */
function wb_ai_why($m) {
  $m = (string)$m; $m = preg_replace('/\s*(Stack trace|#0 ).*$/s', '', $m);
  if (preg_match('/undefined function|Uncaught|syntax error|\.php/i', $m)) return 'The server needs the latest Crecapo update — deploy it and try again.';
  if (preg_match('/401|403|invalid.{0,20}key|API key not valid|incorrect api key|permission/i', $m)) return 'The AI key was refused — paste a fresh key in AI Chat Buddy → AI key.';
  if (preg_match('/429|quota|rate.?limit|exhausted|billing|insufficient/i', $m)) return 'The AI key has used up its free limit for now — wait a few minutes or add billing to that AI account.';
  if (preg_match('/timed? ?out|could not reach|resolve host|connection/i', $m)) return 'The AI service did not answer in time — try again in a minute.';
  return mb_substr(trim($m), 0, 160);
}
/* v250: score ONE chat with AI. It reads the whole recent chat (up to 40 messages) plus simple facts
   (how many times the customer wrote, how long ago, how many of our messages are still unanswered) and follows one fixed scale. */
function wb_score_chat($c, $p, $cv) {
  $all = wb_msgs($p); $hist = array(); $inN = 0; $unans = 0; $lastIn = 0;
  foreach ($all as $m) { if ($m['d'] === 'in') { $inN++; $unans = 0; $lastIn = isset($m['ts']) ? $m['ts'] : $lastIn; } else $unans++; }
  foreach (array_slice($all, -40) as $m) { $t = isset($m['tx']) ? trim($m['tx']) : ''; if ($t === '' && isset($m['ty']) && $m['ty'] !== 'text') $t = '[' . $m['ty'] . ']'; if ($t !== '') $hist[] = array($m['d'], $t); }
  if (!$hist || !$inN) return array('', '');
  $ago = $lastIn ? max(0, (int)floor((wb_ms() - $lastIn) / 3600e3)) : 999;
  $facts = 'Facts: the customer wrote ' . $inN . ' message(s); their last message was ' . ($ago < 1 ? 'less than an hour' : $ago . ' hour(s)') . ' ago; ' . $unans . ' of our messages after it are still unanswered.' . (!empty($cv['lead']['need']) ? ' Need they shared: ' . $cv['lead']['need'] . '.' : '');
  $ai = wb_ai_cfg($c);
  $ai['prompt'] = "You are an experienced sales manager for {{business_name}}. Read the whole WhatsApp chat between our team (assistant) and one customer (user) and judge how likely this customer is to buy soon.";
  $ai['about'] = ''; $ai['faqs'] = '[]'; $ai['collect'] = false; $ai['demo'] = ''; $ai['score'] = false;
  $hist[] = array('in', "[Instruction from the manager, not the customer] " . $facts . "\nScore 1-10 on this scale, judging mostly the CUSTOMER's own words:\n9-10 ready to buy: asked to pay / book / join, gave a date, said yes.\n7-8 strong interest: asked price, demo or details AND has a clear need.\n5-6 interested: asking questions or comparing, no clear need yet.\n3-4 low: only a greeting or one vague question.\n1-2 not a lead: said no / too costly / not interested, wrong number, spam.\nThen lower it by 1 if 2 or more of our messages are unanswered, and by 1 more if they have been quiet for over 7 days (never below 1).\nReply with ONE line only, exactly: [[SCORE]]N — a reason in 4-9 words.");
  $r = wb_ai_reply($c, $ai, $hist, isset($cv['n']) ? $cv['n'] : '', 600); $sc = wb_ai_score($r);   /* v270: more room — "thinking" models used up 220 */
  if ($sc) return $sc;
  /* v271: the AI forgot the [[SCORE]] line → read a "7/10" from its answer, else ask once more in a strict short format */
  if (preg_match('/\b(10|[1-9])\s*\/\s*10\b/', (string)$r, $m)) return array(wb_n2t((int)$m[1]), mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags((string)$r))), 0, 120), (int)$m[1]);
  $txt = ''; foreach (array_slice($hist, 0, -1) as $h) $txt .= ($h[0] === 'in' ? 'Customer: ' : 'Business: ') . mb_substr($h[1], 0, 300) . "\n";
  $o = wb_ai_text('You are a sales manager. Reply with ONE line only, exactly: SCORE: <1-10> | <reason, max 12 words>', $facts . "\nScale: 9-10 ready to buy, 7-8 strong interest, 5-6 interested, 3-4 low, 1-2 not interested.\n\nChat:\n" . mb_substr($txt, -6000), 400);
  if (preg_match('/SCORE\s*[:=]?\s*(10|[1-9])\s*(?:\/\s*10)?\s*[|:\-—]*\s*([^\n]*)/i', (string)$o, $m) || preg_match('/\b(10|[1-9])\b\s*[|:\-—]*\s*([^\n]*)/', (string)$o, $m)) return array(wb_n2t((int)$m[1]), mb_substr(trim($m[2]), 0, 120), (int)$m[1]);
  return array('', '');
}

/* ---------- v219: alerts on your own WhatsApp (new lead, hot lead, needs a person, new chat) ---------- */
function wb_alert_cfg($c = null) { if ($c === null) $c = wb_cfg(); return array_merge(array('on' => false, 'to' => '', 'new' => false, 'lead' => true, 'hot' => true, 'hand' => true, 'tpl' => '', 'lang' => 'en'), isset($c['alert']) && is_array($c['alert']) ? $c['alert'] : array()); }
function wb_alert($kind, $cv, $detail = '', $force = false) {
  $c = wb_cfg(); $al = wb_alert_cfg($c);
  if (!$force && (empty($al['on']) || empty($al[$kind]))) return '';
  if (empty($c['phone_id']) || empty($c['tok'])) return 'WhatsApp is not connected.';
  $title = array('new' => '💬 New WhatsApp chat', 'lead' => '📋 New lead from WhatsApp', 'hot' => '🔥 Hot lead on WhatsApp', 'hand' => '🙋 A customer needs a person', 'test' => '✅ Test alert from Crecapo')[$kind];
  $who = trim(($cv['n'] !== '' ? $cv['n'] . ' · ' : '') . '+' . $cv['p']);
  if ($detail === '' && !empty($cv['lead']['need'])) $detail = $cv['lead']['need'];
  if ($detail === '') $detail = (string)$cv['last'];
  $detail = mb_substr(preg_replace('/\s+/', ' ', $detail), 0, 300);
  $convs = wb_convs(); $errs = array();
  if ($al['tpl'] === '') foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === 'crecapo_alert' && $t['status'] === 'APPROVED') { $al['tpl'] = 'crecapo_alert'; $al['lang'] = $t['lang']; }   /* v253: the alert template is used by itself once Meta approves it */
  foreach (array_slice(array_filter(array_map('trim', explode(',', (string)$al['to']))), 0, 5) as $raw) {
    $to = wb_phone($raw, isset($c['cc']) ? $c['cc'] : '91'); if ($to === '' || $to === $cv['p'] && $kind !== 'test') continue;
    $open = isset($convs[$to]) && $convs[$to]['lastIn'] > 0 && wb_ms() - $convs[$to]['lastIn'] < 23.5 * 3600 * 1000;
    if ($open) $payload = array('type' => 'text', 'text' => array('body' => $title . "\n" . $who . "\n" . $detail . "\n\nOpen Crecapo → WhatsApp → Inbox to reply.", 'preview_url' => false));
    elseif ($al['tpl'] !== '') $payload = wb_tpl_payload($al['tpl'], $al['lang'] ?: 'en', array($title, $who, $detail));
    else { $errs[] = '+' . $to . ': message your business number once from this phone (opens a 24h window), or choose an alert template.'; continue; }
    list(, $err) = wb_send_raw($c, $to, $payload); if ($err !== '') $errs[] = '+' . $to . ': ' . $err;
  }
  $e = implode(' ', $errs);
  wb_cfg_mut(function (&$x) use ($kind, $e) { $x['alert_last'] = array(time(), $kind, $e); });
  return $e;
}

/* ---------- v219: follow-ups — template messages N days after the customer's last message (stops when they reply) ---------- */
function wb_drip_cfg($c = null) { if ($c === null) $c = wb_cfg(); return array_merge(array('on' => false, 'who' => 'all', 'steps' => array()), isset($c['drip']) && is_array($c['drip']) ? $c['drip'] : array()); }
/* sends the follow-ups that are due; returns how many went out */
/* v242: a PLAN for one chat — "they come back in 10 days" → approved templates go out on the days in between (e.g. day 3, 6, 9).
   WhatsApp only allows approved templates outside the 24-hour window, so each step is a template. */
function wb_tpl_vars($name, $lang) {
  foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $name && $t['lang'] === $lang) {
    $n = 0; $hdr = '';
    foreach ($t['components'] as $cmp) { $ty = strtoupper($cmp['type']); if ($ty === 'BODY' && isset($cmp['text']) && preg_match_all('/\{\{(\d+)\}\}/', $cmp['text'], $mm)) $n = max(array_map('intval', $mm[1])); if ($ty === 'HEADER') $hdr = strtoupper(isset($cmp['format']) ? $cmp['format'] : 'TEXT'); }
    return array('ok' => strtoupper(isset($t['status']) ? $t['status'] : '') === 'APPROVED', 'vars' => $n, 'media' => in_array($hdr, array('IMAGE', 'VIDEO', 'DOCUMENT'), true));
  }
  return null;
}
function wb_plan_tick($end) {
  $c = wb_cfg(); if (empty($c['phone_id'])) return 0; $now = wb_ms(); $sent = 0;
  foreach (wb_convs() as $p => $cv) {
    if (microtime(true) > $end || $sent >= 40) break;
    if (empty($cv['plan']) || !empty($cv['plan']['x']) || $cv['opt'] === 'out') continue;
    foreach ($cv['plan']['steps'] as $i => $st) {
      if (!empty($st['s']) || $st['at'] > $now) continue;
      $ok = wb_conv($p, function (&$x) use ($i) { if (empty($x['plan']) || !empty($x['plan']['x']) || !empty($x['plan']['steps'][$i]['s'])) return false; $x['plan']['steps'][$i]['s'] = 'sending'; return true; });
      if ($ok !== true) continue;
      $first = trim(preg_replace('/\s.*/', '', (string)$cv['n'])); if ($first === '') $first = 'there';
      $body = array(); for ($k = 0; $k < (int)(isset($st['v']) ? $st['v'] : 0); $k++) $body[] = $k === 0 ? $first : '-';
      list($w, $err) = wb_deliver($p, 'template', array('name' => $st['tpl'], 'lang' => $st['lang'] ?: 'en', 'body' => $body), 'follow-up');
      wb_conv($p, function (&$x) use ($i, $err) { if (empty($x['plan']['steps'][$i])) return; $x['plan']['steps'][$i]['s'] = $err === '' ? 'sent' : 'failed'; $x['plan']['steps'][$i]['t'] = time(); if ($err !== '') $x['plan']['steps'][$i]['er'] = mb_substr($err, 0, 160);
        $left = 0; foreach ($x['plan']['steps'] as $q) if (empty($q['s'])) $left++; if (!$left) $x['plan']['x'] = 'done'; });
      if ($err === '') { $sent++; wb_stat('fu'); }
      usleep(40000); break;
    }
  }
  return $sent;
}
function wb_drip_tick($end) {
  $c = wb_cfg(); $dp = wb_drip_cfg($c); if (empty($dp['on']) || !$dp['steps'] || empty($c['phone_id'])) return 0;
  $now = wb_ms(); $sent = 0; $D = 864e5;
  foreach (wb_convs() as $p => $cv) {
    if (microtime(true) > $end || $sent >= 40) break;
    if (empty($cv['fu']) || !empty($cv['fu']['x']) || $cv['opt'] === 'out' || !empty($cv['done'])) continue;
    $i = (int)$cv['fu']['i']; if (!isset($dp['steps'][$i])) continue;
    $st = $dp['steps'][$i]; if ($now < $cv['fu']['a'] + (float)$st['d'] * $D) continue;
    if ($dp['who'] === 'leads' && empty($cv['lead']) && (isset($cv['temp']) ? $cv['temp'] : wb_temp_rule($cv, $now)) === 'cold') { wb_conv($p, function (&$x) { $x['fu']['x'] = 'not a lead'; }); continue; }
    /* claim the step first, so two runs can never send it twice */
    $ok = wb_conv($p, function (&$x) use ($i) { if (empty($x['fu']) || (int)$x['fu']['i'] !== $i || !empty($x['fu']['x'])) return false; $x['fu']['i'] = $i + 1; return true; });
    if ($ok !== true) continue;
    $body = array(); foreach (isset($st['vars']) && is_array($st['vars']) ? $st['vars'] : array() as $vs) $body[] = wb_var($vs, array('n' => $cv['n'], 'p' => $p, 'v' => array()));
    list($w, $err) = wb_deliver($p, 'template', array('name' => $st['tpl'], 'lang' => $st['lang'] ?: 'en', 'body' => $body), 'follow-up');
    wb_conv($p, function (&$x) use ($i, $err, $dp) { $x['fu']['last'] = time(); $x['fu']['n'] = (isset($x['fu']['n']) ? (int)$x['fu']['n'] : 0) + ($err === '' ? 1 : 0); if ($err !== '') $x['fu']['er'] = mb_substr($err, 0, 200); else unset($x['fu']['er']); if ($x['fu']['i'] >= count($dp['steps'])) $x['fu']['x'] = 'done'; });
    if ($err === '') { $sent++; wb_stat('fu'); }
    usleep(40000);
  }
  return $sent;
}

/* runs after an incoming customer text: hand over to a person when needed, otherwise the AI replies */
function wb_ai_maybe($p, $text) {
  $GLOBALS['LB_SOFT'] = true;
  try { wb_ai_maybe_run($p, $text); wb_cfg_mut(function (&$x) { if (!empty($x['ai_err'])) unset($x['ai_err']); }); }
  catch (Throwable $e) { $m = $e->getMessage() . ($e instanceof Exception ? '' : ' (' . basename($e->getFile()) . ' line ' . $e->getLine() . ')'); wb_cfg_mut(function (&$x) use ($m) { $x['ai_err'] = array('m' => mb_substr($m, 0, 300), 't' => time()); }); }
  $GLOBALS['LB_SOFT'] = false;
}
/* v236: a chat switched ON by hand gets AI replies even when the inbox-wide switch is off */
function wb_ai_maybe_run($p, $text) {
  $c = wb_cfg(); $ai = wb_ai_cfg($c);
  $cv = wb_convs(); $cv = isset($cv[$p]) ? $cv[$p] : null;
  if (!$cv || $cv['ai'] === false || !empty($cv['human']) || $cv['opt'] === 'out') return;
  if (empty($ai['on']) && empty($cv['aiHand'])) return;
  if (!wb_has_ai($c)) throw new Exception('No AI key found. Add your Gemini / OpenAI / Claude key in AI Chat Buddy → AI key, or in Integrations → AI.');
  $k = wb_handoff_kind($text);
  $over = (int)$ai['h_after'] > 0 && (int)$cv['aiN'] >= (int)$ai['h_after'];
  if (($k === 'ask' && $ai['h_ask']) || ($k === 'complain' && $ai['h_complain']) || $over) {
    wb_conv($p, function (&$x) use ($k, $over) { $x['ai'] = false; $x['hand'] = true; $x['handWhy'] = $over ? 'AI reply limit reached' : ($k === 'ask' ? 'Customer asked for a person' : 'Customer complained'); });
    $cv2 = wb_convs(); if (isset($cv2[$p])) wb_alert('hand', $cv2[$p], $cv2[$p]['handWhy'] . ': ' . $text);
    if (trim($ai['h_msg']) !== '') wb_deliver($p, 'text', array('text' => $ai['h_msg']), 'ai');
    return;
  }
  /* v249: the customer sees "typing…" (and blue ticks) while the AI writes; the Inbox shows it too */
  $mid = isset($GLOBALS['LB_WA_MID']) ? (string)$GLOBALS['LB_WA_MID'] : '';
  if ($mid !== '' && !empty($c['phone_id'])) wb_api('POST', $c['phone_id'] . '/messages', array('messaging_product' => 'whatsapp', 'status' => 'read', 'message_id' => $mid, 'typing_indicator' => array('type' => 'text')));
  wb_conv($p, function (&$x) { $x['aiT'] = wb_ms(); });
  try { wb_ai_answer($p, $c, $ai, $cv); } finally { wb_conv($p, function (&$x) { unset($x['aiT']); }); }
}
function wb_ai_answer($p, $c, $ai, $cv) {
  $hist = array(); foreach (array_slice(wb_msgs($p), -max(5, min(40, (int)$ai['memory']))) as $m) { $t = isset($m['tx']) ? trim($m['tx']) : ''; if ($t === '' && isset($m['ty']) && $m['ty'] !== 'text') $t = '[' . $m['ty'] . ']'; if ($t !== '' && (!isset($m['st']) || $m['st'] !== 'failed')) $hist[] = array($m['d'], $t); }
  $reply = wb_ai_reply($c, $ai, $hist, $cv['n']);
  $sc = wb_ai_score($reply);
  $lead = wb_ai_lead($reply); if (!$sc) $sc = wb_ai_score($reply);
  $firstLead = $lead && empty($cv['lead']);
  if ($lead) wb_conv($p, function (&$x) use ($lead) { $old = isset($x['lead']) && is_array($x['lead']) ? $x['lead'] : array(); foreach ($lead as $k => $v) if ($v !== '') $old[$k] = $v; $old['t'] = time(); $x['lead'] = $old; if ($lead['name'] !== '' && ($x['n'] === '' || !empty($x['nAuto']))) { $x['n'] = $lead['name']; $x['nAuto'] = false; } });
  if ($firstLead) { $cv2 = wb_convs(); if (isset($cv2[$p])) wb_alert('lead', $cv2[$p], trim($lead['need'] . ($lead['email'] !== '' ? ' · ' . $lead['email'] : ''))); }
  if ($sc && !(isset($cv['tempBy']) && $cv['tempBy'] === 'team' && isset($cv['tempT']) && $cv['tempT'] > time() - 86400)) wb_set_temp($p, $sc[0], $sc[1], 'ai', isset($sc[2]) ? $sc[2] : 0);
  if ($reply === '') return;
  wb_deliver($p, 'text', array('text' => mb_substr($reply, 0, 4000)), 'ai');
  wb_conv($p, function (&$x) { $x['aiN'] = (int)$x['aiN'] + 1; $x['aiAny'] = 1; }); wb_stat('ai');
}

/* ---------- incoming webhook events ---------- */
/* one WhatsApp message (webhook / history / echo) → the inbox format */
function wb_parse($v, $dir) {
  $w = isset($v['id']) ? (string)$v['id'] : ''; $ty = isset($v['type']) ? $v['type'] : 'text'; $m = array('id' => wb_id(), 'w' => $w, 'd' => $dir, 'ts' => isset($v['timestamp']) ? (int)$v['timestamp'] * 1000 : wb_ms(), 'ty' => $ty, 'tx' => '');
  if ($ty === 'text') $m['tx'] = $v['text']['body'];
  elseif (in_array($ty, array('image', 'video', 'audio', 'document', 'sticker'), true)) { $o = $v[$ty]; $m['tx'] = isset($o['caption']) ? $o['caption'] : ''; $m['md'] = array('id' => $o['id'], 'mime' => isset($o['mime_type']) ? $o['mime_type'] : '', 'name' => isset($o['filename']) ? $o['filename'] : ''); }
  elseif ($ty === 'button') { $m['tx'] = $v['button']['text']; $m['ty'] = 'text'; }
  elseif ($ty === 'interactive') { $i = $v['interactive']; $m['tx'] = isset($i['button_reply']['title']) ? $i['button_reply']['title'] : (isset($i['list_reply']['title']) ? $i['list_reply']['title'] : ''); $m['ty'] = 'text'; $m['bid'] = isset($i['button_reply']['id']) ? $i['button_reply']['id'] : (isset($i['list_reply']['id']) ? $i['list_reply']['id'] : ''); }
  elseif ($ty === 'location') { $l = $v['location']; $m['tx'] = trim((isset($l['name']) ? $l['name'] . ' ' : '') . (isset($l['address']) ? $l['address'] : '')); $m['geo'] = array($l['latitude'], $l['longitude']); }
  elseif ($ty === 'contacts') { $k = $v['contacts'][0]; $m['tx'] = (isset($k['name']['formatted_name']) ? $k['name']['formatted_name'] : 'Contact') . (isset($k['phones'][0]['phone']) ? ' · ' . $k['phones'][0]['phone'] : ''); }
  elseif ($ty === 'reaction') { $m['tx'] = isset($v['reaction']['emoji']) ? $v['reaction']['emoji'] : ''; }
  else { $m['tx'] = '(This message type is not supported in the inbox yet — open WhatsApp on the phone to see it.)'; $m['ty'] = 'text'; }
  if (isset($v['context']['id'])) $m['re'] = $v['context']['id'];
  if (isset($v['referral']['headline'])) $m['ref'] = mb_substr($v['referral']['headline'], 0, 120);
  return $m;
}
/* v212 (WhatsApp Business app + Crecapo together): old chats from the phone (history) and messages typed on the phone (echoes) */
function wb_import($p, $v, $dir, $by) {
  $w = isset($v['id']) ? (string)$v['id'] : ''; if ($p === '' || $w === '' || wb_wid_get($w)) return false;
  wb_wid_put($w, array($p, '', -1, time()));
  $m = wb_parse($v, $dir); if ($dir === 'out') { $m['by'] = $by; $m['st'] = 'sent'; if (isset($v['history_context']['status'])) { $hs = strtolower($v['history_context']['status']); if (in_array($hs, array('delivered', 'read', 'sent'), true)) $m['st'] = $hs; } }
  wb_add_msg($p, $m);
  wb_conv($p, function (&$cv) use ($m, $dir) { if ($m['ts'] >= $cv['t']) { $cv['t'] = $m['ts']; $cv['last'] = wb_preview($m); $cv['dir'] = $dir; } $cv['cnt']++; if ($dir === 'in' && $m['ts'] > $cv['lastIn']) $cv['lastIn'] = $m['ts']; if ($cv['ai'] === null) $cv['ai'] = false;
    if ($dir === 'in') { $cv['inN'] = (isset($cv['inN']) ? (int)$cv['inN'] : 0) + 1; $sig = wb_intent(isset($m['tx']) ? $m['tx'] : ''); if ($sig === 'buy' && $m['ts'] > (isset($cv['intT']) ? $cv['intT'] : 0)) $cv['intT'] = $m['ts']; elseif ($sig === 'no' && $m['ts'] > (isset($cv['negT']) ? $cv['negT'] : 0)) $cv['negT'] = $m['ts']; } });
  return true;
}
function wb_in_msg($v, $names) {
  $c = wb_cfg(); $p = wb_phone(isset($v['from']) ? $v['from'] : '', ''); $w = isset($v['id']) ? (string)$v['id'] : '';
  if ($p === '' || $w === '') return null;
  if (wb_wid_get($w)) return null;   /* Meta sent the same event again */
  wb_wid_put($w, array($p, '', -1, time()));
  $m = wb_parse($v, 'in');
  wb_add_msg($p, $m); wb_stat('in');
  $txt = trim($m['tx']); $up = strtoupper($txt);
  $optOut = in_array($up, array('STOP', 'UNSUBSCRIBE', 'STOP ALL', 'OPT OUT', 'OPTOUT', 'CANCEL'), true);
  $optIn = in_array($up, array('START', 'SUBSCRIBE', 'OPT IN', 'OPTIN', 'YES'), true);
  $name = isset($names[$v['from']]) ? $names[$v['from']] : '';
  $lc = wb_conv($p, function (&$cv) use ($m, $name, $optOut, $optIn, $c) {
    if ($cv['cnt'] === 0 && $cv['ai'] === null) { $ai = wb_ai_cfg($c); $cv['ai'] = !empty($ai['new_on']); }
    if ($name !== '' && ($cv['n'] === '' || !empty($cv['nAuto']))) { $cv['n'] = $name; $cv['nAuto'] = true; }
    $isNew = $cv['cnt'] === 0;
    /* v267: "my name is Komal" / "mera naam Komal hai" / "call me Komal" → the chat name changes, so the AI uses it at once */
    $tx0 = isset($m['tx']) ? trim((string)$m['tx']) : '';
    if ($tx0 !== '' && strlen($tx0) < 160 && preg_match('/(?:my name is|i am called|call me|mera naam|mera nam|meraa naam|मेरा नाम)\s*[:\-]?\s*([A-Za-z\x{0900}-\x{097F}][A-Za-z\x{0900}-\x{097F}.\']{1,20}(?:\s+[A-Za-z\x{0900}-\x{097F}][A-Za-z\x{0900}-\x{097F}.\']{1,20})?)/iu', $tx0, $nm0)) {
      $nn = trim(preg_replace('/\s+(hai|he|h|hu|hoon|है|हूँ|and|aur|please|pls|ji)$/iu', '', $nm0[1]));
      if ($nn !== '' && !preg_match('/^(not|no|nahi|is|the|a|tomorrow|later|back|now|at|on|after|kal|abhi|asap|in|today|tonight|when|soon|me|you|sir|madam|this|that)\b/i', $nn)) { $cv['n'] = mb_substr(mb_convert_case($nn, MB_CASE_TITLE, 'UTF-8'), 0, 60); $cv['nAuto'] = false; }
    }
    $cv['t'] = $m['ts']; $cv['lastIn'] = wb_ms(); $cv['last'] = wb_preview($m); $cv['dir'] = 'in'; $cv['un']++; $cv['cnt']++;
    if (empty($cv['no'])) { $no = lb_lead_no(wb_t() === '' ? 'root' : wb_t(), array('p:' . substr($cv['p'], -10))); if ($no) $cv['no'] = $no; }   /* v265: Lead #001 — the same number forever for this person in this account */
    /* v248: remember what the CUSTOMER said (not us) — used by the lead score */
    $cv['inN'] = (isset($cv['inN']) ? (int)$cv['inN'] : 0) + 1; $sig = wb_intent(isset($m['tx']) ? $m['tx'] : ''); if ($sig === 'buy') $cv['intT'] = wb_ms(); elseif ($sig === 'no') $cv['negT'] = wb_ms();
    /* v219 follow-ups: the days count again from this message (a reply stops the reminders until they go quiet again) */
    $dp = wb_drip_cfg($c); if (!empty($dp['on']) && $dp['who'] !== 'manual' && (empty($cv['fu']) || $cv['fu']['x'] !== 'stopped')) $cv['fu'] = array('a' => wb_ms(), 'i' => 0, 'x' => '', 'n' => isset($cv['fu']['n']) ? (int)$cv['fu']['n'] : 0);
    elseif (!empty($cv['fu']) && $cv['fu']['x'] !== 'stopped') { $cv['fu']['a'] = wb_ms(); $cv['fu']['i'] = 0; $cv['fu']['x'] = ''; }
    if (!empty($cv['plan']) && empty($cv['plan']['x']) && !empty($cv['plan']['stop'])) $cv['plan']['x'] = 'replied';   /* v242: "stop if they reply" */
    $cv['isNew'] = $isNew;
    if ($optOut) $cv['opt'] = 'out'; elseif ($optIn) $cv['opt'] = 'in';
    $lc = isset($cv['lc']) ? $cv['lc'] : null; if ($lc && $lc[2] > time() - 7 * 86400 && empty($cv['lcR'])) { $cv['lcR'] = 1; return $lc; } return false;
  });
  if ($lc && $lc[0] !== '') wb_camp_ev($lc[0], $lc[1], isset($lc[3]) ? $lc[3] : '', 'rep');
  $cvx = wb_convs(); if (isset($cvx[$p]) && !empty($cvx[$p]['isNew'])) { wb_conv($p, function (&$x) { unset($x['isNew']); }); wb_alert('new', $cvx[$p], $txt); }
  if ($optOut) { wb_deliver($p, 'text', array('text' => 'You won\'t get any more messages from us. Reply START anytime to subscribe again.'), 'system'); return null; }
  return ($m['ty'] === 'text' && $txt !== '') ? array($p, $txt, isset($m['bid']) ? $m['bid'] : '') : null;
}
function wb_in_status($s) {
  $w = isset($s['id']) ? (string)$s['id'] : ''; $st = isset($s['status']) ? $s['status'] : ''; if ($w === '' || !in_array($st, array('sent', 'delivered', 'read', 'failed'), true)) return;
  $map = wb_wid_get($w); if (!$map) return;
  $er = ''; if ($st === 'failed' && isset($s['errors'][0])) $er = wb_meta_err(array('error' => array('code' => $s['errors'][0]['code'], 'message' => isset($s['errors'][0]['error_data']['details']) ? $s['errors'][0]['error_data']['details'] : (isset($s['errors'][0]['title']) ? $s['errors'][0]['title'] : 'failed'))), 400);
  $p = $map[0]; $changed = false;
  jmutate(wb_mfile($p), array(), function (&$v) use ($w, $st, $er, &$changed) {
    for ($i = count($v) - 1, $n = 0; $i >= 0 && $n < 600; $i--, $n++) if (isset($v[$i]['w']) && $v[$i]['w'] === $w) { if (wb_rank($st) > wb_rank($v[$i]['st'])) { $v[$i]['st'] = $st; if ($er !== '') $v[$i]['er'] = $er; $changed = true; } break; }
  });
  if ($changed && ($st === 'delivered' || $st === 'read')) wb_stat($st);
  if ($changed) wb_conv($p, function (&$cv) use ($w, $st) { if (isset($cv['lw']) && $cv['lw'] === $w && wb_rank($st) > wb_rank(isset($cv['lst']) ? $cv['lst'] : '')) $cv['lst'] = $st; });
  if ($map[1] !== '' && $map[2] >= 0) wb_camp_ev($map[1], $map[2], $w, $st, $er);
}
function wb_in_tpl($v) {
  $id = isset($v['message_template_id']) ? (string)$v['message_template_id'] : ''; $ev = isset($v['event']) ? strtoupper($v['event']) : '';
  jmutate(wb_dir() . '/tpls.json', array(), function (&$ts) use ($id, $v, $ev) {
    foreach ($ts as &$t) if ($t['id'] === $id || ($t['name'] === (isset($v['message_template_name']) ? $v['message_template_name'] : '') && $t['lang'] === (isset($v['message_template_language']) ? $v['message_template_language'] : ''))) {
      if ($ev !== '') $t['status'] = $ev === 'PENDING_DELETION' ? 'DELETED' : $ev; $t['reason'] = isset($v['reason']) && $v['reason'] !== 'NONE' ? $v['reason'] : ''; $t['u'] = time();
    }
  });
}
function wb_public($what, $raw) {
  global $DATA;
  while (ob_get_level()) ob_end_clean();
  $c = wb_cfg();
  if ($what === 'tick') {   /* cron: every minute → scheduled & running campaigns go out even when nobody has Crecapo open */
    header('Content-Type: application/json');
    if (empty($c['tick']) || !hash_equals((string)$c['tick'], isset($_GET['t']) ? (string)$_GET['t'] : '')) { http_response_code(403); echo '{"ok":false}'; exit; }
    @set_time_limit(70); $t0 = microtime(true); $n = wb_tick(20);
    $dirs = wb_tenant_dirs(); shuffle($dirs);   /* v259: every account gets its turn, the whole run stays under a minute */
    foreach ($dirs as $tt) { if (microtime(true) - $t0 > 50) break; wb_t($tt); $tc = wb_cfg(); if (!empty($tc['tok'])) $n += wb_tick(min(10, max(1, (int)(52 - (microtime(true) - $t0))))); } wb_t('');   /* v228: the workspaces' campaigns, follow-ups and flow delays too */
    echo json_encode(array('ok' => true, 'sent' => $n)); exit;
  }
  /* v241: Connect with Facebook for EVERY domain. Facebook's login script only works on domains listed in the Meta app
     ("JSSDK Unknown Host domain" on workspace / custom domains). So the login always runs on the main domain (crecapo.tech),
     in a small window, and the number is saved into the account that opened it (its own workspace). */
  if ($what === 'fbjs') {
    header('Content-Type: text/html; charset=utf-8'); header('Cache-Control: no-store');
    $st = isset($_GET['s']) ? preg_replace('/[^a-f0-9]/', '', (string)$_GET['s']) : ''; $all = jread($DATA . '/wab-fbstate.json', array());
    $rec = $st !== '' && isset($all[$st]) && $all[$st]['exp'] >= time() ? $all[$st] : null; $e = function ($x) { return htmlspecialchars((string)$x, ENT_QUOTES); };
    $app = isset($c['app_id']) ? (string)$c['app_id'] : ''; $cfgid = isset($c['config_id']) ? (string)$c['config_id'] : '';
    $scan = $rec && !empty($rec['scan']);
    $ex = $scan ? '{setup:{},featureType:"whatsapp_business_app_onboarding",sessionInfoVersion:"3"}' : '{setup:{},sessionInfoVersion:"3"}';
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect WhatsApp</title><style>'
      . 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(600px 400px at 0 0,#d9f7e6,transparent),radial-gradient(500px 400px at 100% 100%,#dcecfb,transparent),#f3f8f5;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#10211b}'
      . '.c{background:#fff;border-radius:22px;padding:30px 30px 24px;width:min(400px,92vw);box-shadow:0 24px 60px -28px rgba(16,40,30,.45);text-align:center}.ic{width:58px;height:58px;border-radius:18px;background:#25d366;display:grid;place-items:center;margin:0 auto 14px;color:#fff;font-size:28px;box-shadow:0 12px 24px -10px rgba(37,211,102,.8)}'
      . 'h1{font-size:20px;margin:0 0 6px}p{color:#5b6b64;font-size:14px;line-height:1.5;margin:0 0 18px}button{width:100%;border:0;border-radius:14px;padding:14px;font:700 15px system-ui,sans-serif;background:#1877f2;color:#fff;cursor:pointer;box-shadow:0 10px 22px -12px rgba(24,119,242,.9)}button:disabled{opacity:.55;cursor:wait}'
      . '.m{margin-top:14px;font-size:13.5px;font-weight:600;line-height:1.45}.ok{color:#15803d}.bad{color:#b42318}small{display:block;margin-top:16px;color:#94a3a0;font-size:11.5px}</style></head><body><div class="c"><div class="ic">✆</div>';
    if (!$rec || $app === '' || $cfgid === '') { echo '<h1>Link expired</h1><p>' . ($rec ? 'The Meta app is not set up yet.' : 'Go back to WhatsApp → Connect and click Connect with Facebook again.') . '</p></div></body></html>'; exit; }
    echo '<h1>Connect your WhatsApp number</h1><p>' . ($scan ? 'Log in, choose your business, then scan the QR with WhatsApp Business on your phone.' : 'Log in, choose your business, then add your number and type the SMS code.') . '</p>'
      . '<button id="go" disabled>Loading Facebook…</button><div class="m" id="m"></div><small>Secure login by Meta · the number is saved to your Crecapo workspace</small></div>'
      . '<script>var S=' . json_encode($st) . ',SI={};'
      . 'window.addEventListener("message",function(ev){if(!/facebook\.com$/.test(new URL(ev.origin).hostname))return;try{var d=typeof ev.data==="string"?JSON.parse(ev.data):ev.data;if(d&&d.type==="WA_EMBEDDED_SIGNUP"&&d.data){SI=d.data;}}catch(x){}});'
      . 'function msg(t,c){var m=document.getElementById("m");m.className="m "+(c||"");m.textContent=t;}'
      . 'function tell(o){try{if(window.opener)window.opener.postMessage({lbWa:"fb",ok:o.ok,t:o.t},"*")}catch(x){}}'
      . 'function done(code){msg("Connecting your number…");var go=function(){fetch("lb-server.php?wa=fbdone",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({s:S,code:code,waba_id:SI.waba_id||"",phone_id:SI.phone_number_id||""})}).then(function(r){return r.json()}).then(function(j){if(j.ok){msg("✓ Connected: "+(j.vname||"your number")+" · "+(j.display||"")+". You can close this window.","ok");tell({ok:1,t:j.display});setTimeout(function(){window.close()},2200);}else{msg(j.error||"Could not connect.","bad");tell({ok:0,t:j.error});document.getElementById("go").disabled=false;}}).catch(function(){msg("The server did not answer — try again.","bad");document.getElementById("go").disabled=false;});};setTimeout(go,1200);}'
      . 'window.fbAsyncInit=function(){FB.init({appId:' . json_encode($app) . ',cookie:true,xfbml:false,version:"v21.0"});var b=document.getElementById("go");b.disabled=false;b.textContent="Continue with Facebook";'
      . 'b.onclick=function(){b.disabled=true;msg("Facebook is open — finish the steps there.");FB.login(function(r){var c=r&&r.authResponse&&r.authResponse.code;if(c)done(c);else{b.disabled=false;msg("The Facebook window was closed before finishing. Click again.","bad");}},{config_id:' . json_encode($cfgid) . ',response_type:"code",override_default_response_type:true,extras:' . $ex . '});};};'
      . '</script><script async defer crossorigin="anonymous" src="https://connect.facebook.net/en_US/sdk.js" onerror="msg(\'Facebook could not load — turn off ad / tracking blockers and reload.\',\'bad\')"></script></body></html>';
    exit;
  }
  if ($what === 'fbdone') {
    header('Content-Type: application/json'); $j = json_decode($raw, true); if (!is_array($j)) $j = array();
    $st = isset($j['s']) ? preg_replace('/[^a-f0-9]/', '', (string)$j['s']) : ''; $rec = null;
    jmutate($DATA . '/wab-fbstate.json', array(), function (&$a) use ($st, &$rec) { if ($st !== '' && isset($a[$st]) && $a[$st]['exp'] >= time()) { $rec = $a[$st]; unset($a[$st]); } });
    if (!$rec) { echo json_encode(array('ok' => false, 'error' => 'This connect window has expired. Go back to WhatsApp → Connect and try again.')); exit; }
    wb_t($rec['t']);
    try { $r = wb_embed_do(isset($j['code']) ? $j['code'] : '', isset($j['waba_id']) ? $j['waba_id'] : '', isset($j['phone_id']) ? $j['phone_id'] : ''); echo json_encode($r); }
    catch (Exception $e) { echo json_encode(array('ok' => false, 'error' => $e->getMessage())); }
    exit;
  }
  if ($what === 'fb') {   /* v232: Facebook sends the new tab back here */
    header('Content-Type: text/html; charset=utf-8'); $st = isset($_GET['state']) ? preg_replace('/[^a-f0-9]/', '', (string)$_GET['state']) : ''; $code = isset($_GET['code']) ? (string)$_GET['code'] : '';
    $rec = null; jmutate($DATA . '/wab-fbstate.json', array(), function (&$a) use ($st, &$rec) { if ($st !== '' && isset($a[$st]) && $a[$st]['exp'] >= time()) $rec = $a[$st]; unset($a[$st]); });
    $ok = false; $msg = '';
    if (!$rec) $msg = 'This connect link has expired. Go back to WhatsApp → Connect and click Connect with Facebook again.';
    elseif ($code === '') $msg = isset($_GET['error_description']) ? 'Facebook said: ' . (string)$_GET['error_description'] : 'Facebook did not finish the connection. Close this tab and try again.';
    else { wb_t($rec['t']); try { $r = wb_embed_do($code, '', '', wb_fb_redirect()); $ok = true; $msg = 'Connected ' . htmlspecialchars($r['vname'] . ' · ' . $r['display']); } catch (Exception $e) { $msg = $e->getMessage(); } }
    $e = function ($x) { return htmlspecialchars($x, ENT_QUOTES); };
    echo '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>WhatsApp</title><body style="font-family:system-ui,sans-serif;background:#f3faf6;display:grid;place-items:center;min-height:100vh;margin:0"><div style="background:#fff;padding:32px 36px;border-radius:18px;box-shadow:0 20px 50px -25px rgba(0,0,0,.35);max-width:440px;text-align:center"><div style="font-size:44px">' . ($ok ? '✅' : '⚠️') . '</div><h2 style="margin:8px 0">' . ($ok ? 'WhatsApp is connected' : 'Not connected yet') . '</h2><p style="color:#4b5563;line-height:1.5">' . ($ok ? $msg . '<br>You can close this tab — the WhatsApp page updates by itself.' : $e($msg)) . '</p><button onclick="window.close()" style="margin-top:10px;border:0;background:#0b8a5f;color:#fff;border-radius:10px;padding:10px 18px;font-weight:700;cursor:pointer">Close this tab</button></div>'
      . '<script>try{localStorage.setItem("lb_wa_fb_done",String(Date.now()))}catch(e){}try{if(window.opener)window.opener.postMessage({lbWa:"fb",ok:' . ($ok ? 1 : 0) . ',t:' . json_encode($ok ? '' : $msg) . '},"*")}catch(e){}' . ($ok ? 'setTimeout(function(){window.close()},2500)' : '') . '</script></body>';
    exit;
  }
  if ($what !== 'hook') { http_response_code(404); exit; }
  if ($_SERVER['REQUEST_METHOD'] === 'GET') {   /* Meta checks the webhook: hub.mode / hub.verify_token / hub.challenge (PHP turns the dots into _) */
    $mode = isset($_GET['hub_mode']) ? $_GET['hub_mode'] : ''; $tk = isset($_GET['hub_verify_token']) ? (string)$_GET['hub_verify_token'] : '';
    $okv = !empty($c['verify']) && hash_equals((string)$c['verify'], $tk);
    if (!$okv && $tk !== '') foreach (wb_tenant_dirs() as $tt) { $tc = jread($DATA . '/wab-t/' . $tt . '/cfg.json', array()); if (!empty($tc['verify']) && hash_equals((string)$tc['verify'], $tk)) $okv = true; }
    if ($mode === 'subscribe' && $okv) { header('Content-Type: text/plain'); echo isset($_GET['hub_challenge']) ? preg_replace('/[^A-Za-z0-9_-]/', '', (string)$_GET['hub_challenge']) : ''; wb_cfg_mut(function (&$x) { $x['verified_at'] = time(); }); exit; }
    http_response_code(403); header('Content-Type: text/plain'); echo 'Verify token does not match'; exit;
  }
  /* every POST must be signed by Meta with your App Secret (X-Hub-Signature-256) */
  $secret = !empty($c['app_secret']) ? ai_dec($c['app_secret'], $DATA) : '';
  $sig = isset($_SERVER['HTTP_X_HUB_SIGNATURE_256']) ? (string)$_SERVER['HTTP_X_HUB_SIGNATURE_256'] : '';
  if ($secret === '' || !hash_equals('sha256=' . hash_hmac('sha256', $raw, $secret), $sig)) {
    @file_put_contents(wb_dir() . '/hook-bad.log', date('c') . ' bad signature from ' . (isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '?') . "\n", FILE_APPEND);
    http_response_code(401); header('Content-Type: text/plain'); echo $secret === '' ? 'App secret not saved in Crecapo' : 'Bad signature'; exit;
  }
  /* answer Meta at once (it retries slow webhooks), then do the work */
  http_response_code(200); header('Content-Type: text/plain'); echo 'EVENT_RECEIVED';
  if (function_exists('fastcgi_finish_request')) fastcgi_finish_request(); else { @ob_flush(); @flush(); }
  ignore_user_abort(true); @set_time_limit(120);
  $j = json_decode($raw, true); if (!is_array($j) || !isset($j['entry'])) exit;
  /* v228: send each part to the workspace whose number it is */
  $map = jread($DATA . '/wab-map.json', array()); $groups = array();
  foreach ($j['entry'] as $e) { $t = ''; $pid = ''; foreach (isset($e['changes']) ? $e['changes'] : array() as $ch) if (isset($ch['value']['metadata']['phone_number_id'])) $pid = (string)$ch['value']['metadata']['phone_number_id'];
    if ($pid !== '' && isset($map['p:' . $pid])) $t = $map['p:' . $pid]; elseif (isset($e['id']) && isset($map['w:' . $e['id']])) $t = $map['w:' . $e['id']];
    $groups[$t][] = $e; }
  foreach ($groups as $t => $ents) { wb_t($t); wb_hook_run($ents); }
  exit;
}
/* v237: the last problem while answering a customer automatically (shown on the Flows page) */
function wb_err_log($kind, $m) { wb_cfg_mut(function (&$x) use ($kind, $m) { $x[$kind . '_err'] = array('m' => mb_substr((string)$m, 0, 300), 't' => time()); }); }
function wb_hook_run($entries) {
  $c = wb_cfg();
  jwrite(wb_dir() . '/hook-last.json', array('t' => time()));
  $ask = array();
  foreach ($entries as $e) foreach (isset($e['changes']) ? $e['changes'] : array() as $ch) {
    $v = isset($ch['value']) ? $ch['value'] : array(); $f = isset($ch['field']) ? $ch['field'] : '';
    if ($f === 'messages') {
      if (!empty($c['phone_id']) && isset($v['metadata']['phone_number_id']) && (string)$v['metadata']['phone_number_id'] !== (string)$c['phone_id']) continue;   /* another number on the same app */
      $names = array(); foreach (isset($v['contacts']) ? $v['contacts'] : array() as $k) if (isset($k['wa_id'])) $names[$k['wa_id']] = isset($k['profile']['name']) ? $k['profile']['name'] : '';
      foreach (isset($v['messages']) ? $v['messages'] : array() as $m) { $r = wb_in_msg($m, $names); if ($r) $ask[$r[0]] = array($r[1], $r[2], isset($m['id']) ? (string)$m['id'] : ''); }
      foreach (isset($v['statuses']) ? $v['statuses'] : array() as $s) wb_in_status($s);
    } elseif ($f === 'smb_message_echoes') {   /* you replied from the WhatsApp Business app on the phone */
      foreach (isset($v['message_echoes']) ? $v['message_echoes'] : array() as $m) wb_import(wb_phone(isset($m['to']) ? $m['to'] : '', ''), $m, 'out', 'phone');
    } elseif ($f === 'history') {   /* up to 6 months of old chats, sent once after connecting with the QR scan */
      $biz = preg_replace('/\D/', '', isset($c['display']) ? $c['display'] : '');
      foreach (isset($v['history']) ? $v['history'] : array() as $h) foreach (isset($h['threads']) ? $h['threads'] : array() as $th) { $cp = wb_phone(isset($th['id']) ? $th['id'] : '', ''); foreach (isset($th['messages']) ? $th['messages'] : array() as $m) { $fr = preg_replace('/\D/', '', isset($m['from']) ? $m['from'] : ''); wb_import($cp, $m, ($biz !== '' && $fr === $biz) || ($fr !== '' && $fr !== $cp) ? 'out' : 'in', 'phone'); } }
    } elseif ($f === 'smb_app_state_sync') {   /* contact names saved on the phone */
      $names = array(); foreach (isset($v['state_sync']) ? $v['state_sync'] : array() as $x) if (isset($x['contact']['phone_number'])) { $pp = wb_phone($x['contact']['phone_number'], ''); $nm = isset($x['contact']['full_name']) ? $x['contact']['full_name'] : (isset($x['contact']['first_name']) ? $x['contact']['first_name'] : ''); if ($pp !== '' && $nm !== '' && (!isset($x['action']) || $x['action'] !== 'remove')) $names[$pp] = mb_substr($nm, 0, 60); }
      if ($names) { jmutate(wb_dir() . '/contacts.json', array(), function (&$a) use ($names) { foreach ($names as $k2 => $v2) $a[$k2] = $v2; });
        jmutate(wb_dir() . '/convs.json', array(), function (&$all) use ($names) { $now = wb_ms(); foreach ($names as $k2 => $v2) if (isset($all[$k2]) && ($all[$k2]['n'] === '' || !empty($all[$k2]['nAuto']))) { $all[$k2]['n'] = $v2; $all[$k2]['nAuto'] = false; $all[$k2]['u'] = $now; } }); }
    } elseif ($f === 'message_template_status_update') wb_in_tpl($v);
    elseif ($f === 'phone_number_quality_update') wb_cfg_mut(function (&$x) use ($v) { if (isset($v['current_limit'])) $x['limit'] = $v['current_limit']; if (isset($v['event'])) $x['quality_event'] = $v['event']; $x['synced_at'] = 0; });   /* v258: Meta changed the rating → read it fresh on the next look */
  }
  /* v227: a chat flow answers first, otherwise the AI Chat Buddy. v237: an error in one never stops the other — it is saved and shown in the app
     v244: the customer is answered FIRST — campaigns / follow-ups (wb_tick) run after the reply, so the reply is not delayed */
  foreach ($ask as $p => $t) {
    $done = false;
    try { $GLOBALS['LB_SOFT'] = true; $done = wbf_in($p, $t[0], $t[1]); }
    catch (Throwable $e) { wb_err_log('flow', $e->getMessage() . ' (' . basename($e->getFile()) . ' line ' . $e->getLine() . ')'); }
    $GLOBALS['LB_SOFT'] = false;
    if (!$done) { $GLOBALS['LB_WA_MID'] = isset($t[2]) ? $t[2] : ''; wb_ai_maybe($p, $t[0]); $GLOBALS['LB_WA_MID'] = ''; }
  }
  wb_tick(6);
}

/* ---------- campaigns ---------- */
/* v246: does this link really give a picture / video / PDF? (Meta refuses web pages: "Unsupported mime type text/html") */
function wb_media_bad($url, $type) {
  $nm = array('image' => 'picture', 'video' => 'video', 'document' => 'PDF');
  if (!preg_match('#^https://#i', $url)) return 'The header ' . $nm[$type] . ' needs a https:// link — or press Upload.';
  if (!function_exists('curl_init')) return '';
  $ch = curl_init($url); curl_setopt_array($ch, array(CURLOPT_NOBODY => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; Crecapo)'));
  curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $ct = strtolower((string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE)); curl_close($ch);
  if ($code === 0) return '';                                   /* can't check from here — let Meta decide */
  if ($code === 405 || $code === 403) return '';                /* some hosts refuse HEAD */
  if ($code >= 400) return 'The header ' . $nm[$type] . ' link does not open (error ' . $code . '). Press Upload to add the file instead.';
  $want = array('image' => '#^image/(jpeg|png)#', 'video' => '#^video/(mp4|3gpp)#', 'document' => '#^application/pdf#');
  if ($ct !== '' && !preg_match($want[$type], $ct)) return strpos($ct, 'text/html') === 0 ? 'The header link opens a web page, not a ' . $nm[$type] . ' — WhatsApp would refuse every message. Press Upload to add the ' . $nm[$type] . ', or paste a direct link (ending .jpg / .png' . ($type === 'video' ? ' / .mp4' : ($type === 'document' ? ' / .pdf' : '')) . ').' : 'WhatsApp needs a ' . ($type === 'image' ? 'JPG or PNG picture' : ($type === 'video' ? 'MP4 video' : 'PDF')) . ' here — this link gives “' . $ct . '”. Press Upload instead.';
  return '';
}
function wb_camp_file($id) { return wb_dir() . '/camp/' . preg_replace('/[^a-f0-9]/', '', $id) . '.json'; }
/* delivery ticks & replies of a campaign are appended to a small log (fast even for 20,000 people) and added up when the campaign is read */
function wb_camp_ev($id, $i, $w, $st, $er = '') { $f = wb_camp_file($id); if (!file_exists($f)) return; @file_put_contents(preg_replace('/\.json$/', '.st', $f), (int)$i . "\t" . preg_replace('/\s/', '', (string)$w) . "\t" . $st . "\t" . preg_replace('/[\t\r\n]+/', ' ', mb_substr($er, 0, 300)) . "\n", FILE_APPEND | LOCK_EX); }
function wb_camp_load($id) {
  $f = wb_camp_file($id); $cp = jread($f, array()); if (!$cp) return null;
  $lf = preg_replace('/\.json$/', '.st', $f);
  if (file_exists($lf)) foreach (explode("\n", (string)file_get_contents($lf)) as $ln) {
    $x = explode("\t", $ln); if (count($x) < 3) continue; $i = (int)$x[0]; if (!isset($cp['r'][$i])) continue; $r = &$cp['r'][$i];
    if ($x[2] === 'rep') { if ($x[1] === '' || !isset($r['w']) || $r['w'] === $x[1]) $r['rep'] = 1; unset($r); continue; }
    if (isset($r['w']) && $r['w'] === $x[1] && wb_rank($x[2]) > wb_rank($r['s'])) { $r['s'] = $x[2]; if (isset($x[3]) && $x[3] !== '') $r['er'] = $x[3]; }
    unset($r);
  }
  wb_camp_count($cp); return $cp;
}
function wb_camp_count(&$cp) {
  $k = array('total' => count($cp['r']), 'q' => 0, 'sent' => 0, 'delivered' => 0, 'read' => 0, 'failed' => 0, 'skip' => 0, 'replies' => 0);
  foreach ($cp['r'] as $r) { $s = $r['s']; if ($s === 'q') $k['q']++; elseif ($s === 'skip') $k['skip']++; elseif ($s === 'failed') $k['failed']++; else { $k['sent']++; if ($s === 'delivered' || $s === 'read') $k['delivered']++; if ($s === 'read') $k['read']++; } if (!empty($r['rep'])) $k['replies']++; }
  $cp['k'] = $k;
}
function wb_camp_mut($id, $fn) { $f = wb_camp_file($id); if (!file_exists($f)) return null; return jmutate($f, array(), function (&$cp) use ($fn) { $r = $fn($cp); return $r === null ? $cp : $r; }); }
function wb_camp_log(&$cp, $t) { $cp['log'][] = array(time(), $t); if (count($cp['log']) > 200) $cp['log'] = array_slice($cp['log'], -200); }
function wb_var($src, $r) {
  $s = isset($src['src']) ? $src['src'] : 'text'; $fb = isset($src['fb']) ? (string)$src['fb'] : '';
  if ($s === 'name') { $n = trim(isset($r['n']) ? $r['n'] : ''); $n = $n !== '' ? preg_split('/\s+/', $n)[0] : ''; return $n !== '' ? $n : ($fb !== '' ? $fb : 'there'); }
  if ($s === 'fullname') { $n = trim(isset($r['n']) ? $r['n'] : ''); return $n !== '' ? $n : ($fb !== '' ? $fb : 'there'); }
  if ($s === 'phone') return '+' . $r['p'];
  if ($s === 'col') { $k = isset($src['v']) ? $src['v'] : ''; $v = isset($r['v'][$k]) ? trim((string)$r['v'][$k]) : ''; return $v !== '' ? $v : ($fb !== '' ? $fb : '-'); }
  return isset($src['v']) ? (string)$src['v'] : '';
}
/* sends the next people of running campaigns in small batches; stops after $secs seconds. Only one runs at a time. */
/* ================= v243: WhatsApp Follow-up Studio =================
   Plans live in fu-plans.json. Each plan has its own runs file (who is in it, which steps went out).
   A plan is either a "seq" (day 1, day 3, day 7… counted from when the lead joins) or a "cal" (fixed dates:
   once / daily / weekly / monthly). The cron (wb_tick) sends what is due. Nothing is ever sent twice: every
   step is claimed in the runs file before it goes out. */
function wb_fu_file() { return wb_dir() . '/fu-plans.json'; }
function wb_fu_plans() { return jread(wb_fu_file(), array()); }
function wb_fu_rfile($id) { return wb_dir() . '/fu-runs/' . preg_replace('/[^a-z0-9]/', '', $id) . '.json'; }
function wb_fu_runs($id) { return jread(wb_fu_rfile($id), array()); }
function wb_fu_runmut($id, $fn) { $f = wb_fu_rfile($id); if (!is_dir(dirname($f))) @mkdir(dirname($f), 0775, true); return jmutate($f, array(), $fn); }
function wb_fu_log($e) {
  $e['id'] = isset($e['id']) ? $e['id'] : substr(bin2hex(random_bytes(6)), 0, 10); $e['t'] = time();
  jmutate(wb_dir() . '/fu-log.json', array(), function (&$a) use ($e) { $a[] = $e; if (count($a) > 3000) $a = array_slice($a, -2500); });
  return $e['id'];
}
function wb_fu_tz($pl) { try { return new DateTimeZone(isset($pl['tz']) && $pl['tz'] !== '' ? $pl['tz'] : 'Asia/Kolkata'); } catch (Exception $e) { return new DateTimeZone('Asia/Kolkata'); } }
/* the moment (ms) of "date + send time" in the plan's time zone */
function wb_fu_at($pl, $ymd) {
  $hm = preg_match('/^(\d{1,2}):(\d{2})$/', isset($pl['at']) ? $pl['at'] : '', $m) ? sprintf('%02d:%02d', min(23, (int)$m[1]), min(59, (int)$m[2])) : '10:00';
  try { $d = new DateTime($ymd . ' ' . $hm . ':00', wb_fu_tz($pl)); return $d->getTimestamp() * 1000; } catch (Exception $e) { return 0; }
}
function wb_fu_ymd($pl, $ms) { $d = new DateTime('@' . (int)floor($ms / 1000)); $d->setTimezone(wb_fu_tz($pl)); return $d->format('Y-m-d'); }
function wb_fu_addd($ymd, $n) { $d = new DateTime($ymd . ' 12:00:00', new DateTimeZone('UTC')); if ($n) $d->modify(($n > 0 ? '+' : '') . (int)$n . ' day'); return $d->format('Y-m-d'); }
function wb_fu_temp($cv, $now) { $s = wb_score_of($cv, $now); return wb_n2t($s[0]); }
function wb_fu_temp_old($cv, $now) { return !empty($cv['temp']) && $cv['opt'] !== 'out' && isset($cv['tempT']) && $cv['tempT'] * 1000 > $now - 14 * 864e5 ? $cv['temp'] : wb_temp_rule($cv, $now); }
/* is this chat in the plan's audience? */
function wb_fu_who($pl, $p, $cv, $now) {
  $w = isset($pl['who']) ? $pl['who'] : 'new';
  if ($w === 'pick') return in_array((string)$p, isset($pl['picks']) ? $pl['picks'] : array(), true);
  if ($w === 'new') return isset($cv['c0']) && $cv['c0'] >= (isset($pl['act']) ? $pl['act'] : 0);
  if ($w === 'hot' || $w === 'warm' || $w === 'cold') return wb_fu_temp($cv, $now) === $w;
  if ($w === 'form') return (float)(isset($cv['fT']) ? $cv['fT'] : 0) >= (float)(isset($pl['act']) ? $pl['act'] : 0) && !empty($cv['fT']);   /* v263: people who filled a form (from the moment the plan is on) */
  if ($w === 'leads') return !empty($cv['lead']) || !empty($cv['leadSaved']) || in_array(wb_fu_temp($cv, $now), array('hot', 'warm'), true);
  return true;   /* all */
}
/* why we must stop for this person (empty = keep going) */
function wb_fu_stopwhy($pl, $run, $cv) {
  if (!$cv) return 'Chat deleted';
  if ($cv['opt'] === 'out') return 'Opted out (sent STOP)';
  if (!empty($pl['stopConv']) && !empty($cv['done'])) return 'Converted';
  if (!empty($pl['stopReply']) && !empty($run['s1']) && (int)$cv['lastIn'] > (int)$run['s1'] + 1500) return 'Replied';
  return '';
}
function wb_fu_fill($s, $cv, $p) {
  $n = trim((string)(isset($cv['n']) ? $cv['n'] : '')); $first = trim(preg_replace('/\s.*/u', '', $n));
  return strtr((string)$s, array('{{name}}' => $first !== '' ? $first : 'there', '{{first_name}}' => $first !== '' ? $first : 'there', '{{full_name}}' => $n !== '' ? $n : 'there', '{{phone}}' => '+' . $p));
}
/* v270: an AI-written follow-up — reads the last messages of this chat + the business info, follows the plan's instruction */
function wb_fu_aitext($st, $p, $cv) {
  $c = wb_cfg(); $ai = isset($c['ai']) ? $c['ai'] + wb_ai_defaults() : wb_ai_defaults(); $lines = array();
  foreach (array_slice(wb_msgs($p), -20) as $m) { $t = trim(preg_replace('/\s+/', ' ', (string)(isset($m['tx']) ? $m['tx'] : ''))); if ($t !== '') $lines[] = ($m['d'] === 'in' ? 'Customer: ' : 'Business: ') . mb_substr($t, 0, 400); }
  $nm = trim((string)(isset($cv['n']) ? $cv['n'] : ''));
  $sys = 'You write ONE short WhatsApp follow-up message for ' . ($ai['biz'] !== '' ? $ai['biz'] : 'the business') . ', as ' . ($ai['name'] !== '' ? $ai['name'] : 'the team') . '. About the business: ' . mb_substr((string)$ai['about'], 0, 1500)
    . "\nRules: personal and specific to THIS chat (what they asked about, their need), 1-4 short lines, natural like a real person, same language the customer used (Hindi / Hinglish / English), at most 1-2 emojis, no greeting like 'Dear customer', never invent prices or facts that are not in the business info. Reply with ONLY the message text.";
  $usr = 'Goal of this message: ' . (trim((string)$st['text']) !== '' ? mb_substr((string)$st['text'], 0, 600) : 'follow up on what they asked about, answer anything left open, and invite them to the next step (book a call / fill the form / buy)') . "\nCustomer name: " . ($nm !== '' ? $nm : 'unknown') . (!empty($ai['demo']) ? "\nBooking link you may add if it fits: " . $ai['demo'] : '') . "\n\nThe chat so far:\n" . ($lines ? implode("\n", $lines) : '(no messages yet)');
  try { $o = trim(wb_ai_text($sys, $usr, 500)); } catch (Throwable $e) { return ''; }
  return mb_substr(trim(preg_replace('/^["“]|["”]$/u', '', $o)), 0, 1500);
}
/* send one step to one chat. Returns [status, why, wamid, sentAs]. status: sent | skipped | failed | retry */
function wb_fu_by() { return !empty($GLOBALS['WB_FU_TEST']) ? 'fu-test' : 'follow-up'; }   /* v272: test messages are marked "Test" in the Inbox */
function wb_fu_send($pl, $st, $p, $cv) {
  $now = wb_ms(); $open = $cv && (int)$cv['lastIn'] > $now - (24 * 3600 - 300) * 1000;
  $useTpl = null;
  if (in_array($st['type'], array('media', 'btns'), true)) {   /* v265: free messages inside the 24-hour window — a picture / PDF or reply buttons */
    if ($open) {
      $tx = trim(wb_fu_fill(isset($st['text']) ? $st['text'] : '', $cv, $p));
      if ($st['type'] === 'media') {
        $mt = isset($st['mt']) && $st['mt'] === 'document' ? 'document' : 'image'; $u = isset($st['url']) ? (string)$st['url'] : '';
        if (!preg_match('#^https?://#i', $u)) { if ($tx === '') return array('skipped', 'No file and no text', '', 'text'); list($w, $err) = wb_deliver($p, 'text', array('text' => mb_substr($tx, 0, 4000)), wb_fu_by()); return $err === '' ? array('sent', '', $w, 'text') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'text'); }
        $o = array('link' => $u); if ($tx !== '') $o['caption'] = mb_substr($tx, 0, 1024); if ($mt === 'document') $o['filename'] = (isset($st['fname']) && $st['fname'] !== '' ? $st['fname'] : 'file') . '.pdf';
        list($w, $err) = wb_deliver($p, 'ia', array('payload' => array('type' => $mt, $mt => $o), 'tx' => ($mt === 'image' ? '🖼 ' : '📄 ') . ($tx !== '' ? $tx : ($mt === 'image' ? 'Picture' : 'PDF')) . "\n" . $u), wb_fu_by());
        return $err === '' ? array('sent', '', $w, 'media') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'media');
      }
      $btn = array(); foreach (array_slice(isset($st['btns']) ? $st['btns'] : array(), 0, 3) as $i => $b) { $b = mb_substr(trim((string)$b), 0, 20); if ($b !== '') $btn[] = array('type' => 'reply', 'reply' => array('id' => 'fu_' . $st['id'] . '_' . $i, 'title' => $b)); }
      if (!$btn || $tx === '') { if ($tx === '') return array('skipped', 'The message is empty', '', 'text'); list($w, $err) = wb_deliver($p, 'text', array('text' => mb_substr($tx, 0, 4000)), wb_fu_by()); return $err === '' ? array('sent', '', $w, 'text') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'text'); }
      $ia = array('type' => 'button', 'body' => array('text' => mb_substr($tx, 0, 1024)), 'action' => array('buttons' => $btn));
      if (!empty($st['url']) && preg_match('#^https?://#i', $st['url'])) $ia['header'] = array('type' => 'image', 'image' => array('link' => $st['url']));
      list($w, $err) = wb_deliver($p, 'ia', array('payload' => array('type' => 'interactive', 'interactive' => $ia), 'tx' => $tx, 'btns' => array_map(function ($b) { return $b['reply']['title']; }, $btn)), wb_fu_by());
      return $err === '' ? array('sent', '', $w, 'btns') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'btns');
    }
    if (empty($st['fb']['tpl'])) return array('skipped', 'Their 24-hour window had closed — no backup template, so this message was skipped', '', 'text');
    $useTpl = array('tpl' => $st['fb']['tpl'], 'lang' => $st['fb']['lang'], 'vars' => array('{{name}}'));
  } elseif ($st['type'] === 'ai') {   /* v270: the AI writes this message for THIS person from their chat */
    if ($open) {
      $tx = wb_fu_aitext($st, $p, $cv); if ($tx === '') $tx = trim(wb_fu_fill(isset($st['alt']) ? $st['alt'] : '', $cv, $p));
      if ($tx === '') return array('retry', 'The AI could not write the message right now', '', 'text');
      list($w, $err) = wb_deliver($p, 'text', array('text' => mb_substr($tx, 0, 4000)), wb_fu_by());
      return $err === '' ? array('sent', '', $w, 'ai') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'ai');
    }
    if (empty($st['fb']['tpl'])) return array('skipped', 'Their 24-hour window had closed — AI messages need the window open. Add a backup template.', '', 'text');
    $useTpl = array('tpl' => $st['fb']['tpl'], 'lang' => $st['fb']['lang'], 'vars' => array('{{name}}'));
  } elseif ($st['type'] === 'text') {
    if ($open) {
      $tx = trim(wb_fu_fill($st['text'], $cv, $p)); if ($tx === '') return array('skipped', 'The message is empty', '', 'text');
      list($w, $err) = wb_deliver($p, 'text', array('text' => mb_substr($tx, 0, 4000)), wb_fu_by());
      return $err === '' ? array('sent', '', $w, 'text') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'text');
    }
    if (empty($st['fb']['tpl'])) return array('skipped', 'Outside the 24-hour window — WhatsApp only allows an approved template here. Add a backup template to this day.', '', 'text');
    $useTpl = array('tpl' => $st['fb']['tpl'], 'lang' => $st['fb']['lang'], 'vars' => array('{{name}}'));
  } else $useTpl = array('tpl' => $st['tpl'], 'lang' => $st['lang'], 'vars' => isset($st['vars']) ? $st['vars'] : array());
  $info = wb_tpl_vars($useTpl['tpl'], $useTpl['lang'] ?: 'en');
  if (!$info) return array('skipped', 'Template “' . $useTpl['tpl'] . '” was not found — sync Templates', '', 'tpl');
  if (!$info['ok']) return array('skipped', 'Template “' . $useTpl['tpl'] . '” is not approved by Meta yet', '', 'tpl');
  if ($info['media']) { $th = wb_tpl_hdr($useTpl['tpl'], $useTpl['lang'] ?: 'en'); if (!$th || $th['v'] === '') return array('skipped', 'Template “' . $useTpl['tpl'] . '” has a picture/video header but no file saved with it — open Templates → Edit, upload the picture once and save', '', 'tpl'); }   /* v264: its saved picture is used */
  $body = array(); for ($k = 0; $k < $info['vars']; $k++) { $v = trim(wb_fu_fill(isset($useTpl['vars'][$k]) && $useTpl['vars'][$k] !== '' ? $useTpl['vars'][$k] : ($k === 0 ? '{{name}}' : '-'), $cv, $p)); $body[] = $v !== '' ? $v : '-'; }
  list($w, $err) = wb_deliver($p, 'template', array('name' => $useTpl['tpl'], 'lang' => $useTpl['lang'] ?: 'en', 'body' => $body), wb_fu_by());
  return $err === '' ? array('sent', '', $w, 'tpl') : array(wb_fu_temperr($err) ? 'retry' : 'failed', $err, '', 'tpl');
}
function wb_fu_temperr($e) { return (bool)preg_match('/timed? ?out|temporar|try again|rate limit|too many|131000|131016|130429|HTTP 5\d\d|couldn.t reach|connection/i', (string)$e); }
/* v265: [key, step, dueMs] for an "Inside 24h" plan — counted from the customer's latest message */
function wb_fu_windue($pl, $cv, $run = null) {
  $li = max($cv ? (int)$cv['lastIn'] : 0, $run && isset($run['a']) ? (int)$run['a'] : 0); $o = array();   /* v267: added by hand / from a form → counted from when they joined */
  /* v269: messages at a clock time (6:00 PM…) — each goes at the next such time after the one before it, counted from their last message */
  $t = $li;
  foreach ($pl['steps'] as $st) {
    if (!empty($st['at'])) { $ymd = wb_fu_ymd($pl, $t + 60000); $due = wb_fu_at(array('at' => $st['at']) + $pl, $ymd); if ($due <= $t) $due = wb_fu_at(array('at' => $st['at']) + $pl, wb_fu_addd($ymd, 1)); $t = $due; $o[] = array($st['id'], $st, $due); continue; }
    $o[] = array($st['id'], $st, $li + (int)$st['d'] * 60000); }
  if (!empty($pl['steps'][0]['at'])) return $o;
  usort($o, function ($x, $y) { return $x[2] - $y[2]; }); return $o;
}
/* v265: don't talk over a live chat — a person from the team took over, a chat flow waits for an answer, or a message went either way in the last 2 minutes */
function wb_fu_busy($cv, $now) {
  if (!$cv) return false;
  if (!empty($cv['human']) || !empty($cv['hand'])) return true;
  if (!empty($cv['fl']) && in_array(isset($cv['fl']['w']) ? $cv['fl']['w'] : '', array('ask', 'btn', 'list'), true) && (int)$cv['fl']['t'] > time() - 1800) return true;
  if (!empty($cv['aiT']) && $cv['aiT'] > $now - 60000) return true;
  return (int)$cv['t'] > $now - 120000;
}
/* the list of [key, step, dueMs] for one person in a "seq" plan */
function wb_fu_seqdue($pl, $run) {
  $o = array(); $a = (int)$run['a']; $d0 = wb_fu_ymd($pl, $a);
  foreach ($pl['steps'] as $st) { $day = max(1, (int)$st['d']); $due = wb_fu_at(!empty($st['at']) ? array('at' => $st['at']) + $pl : $pl, wb_fu_addd($d0, $day - 1)); if ($due < $a) $due = $a; $o[] = array($st["id"], $st, $due); }   /* v269: each message can have its own time */
  usort($o, function ($x, $y) { return $x[2] - $y[2]; }); return $o;
}
/* which step a "cal" plan sends on this date (null = none) */
function wb_fu_calstep($pl, $ymd) {
  $r = isset($pl['rep']) ? $pl['rep'] : 'monthly'; $ts = strtotime($ymd . ' 12:00:00 UTC');
  if ($r === 'daily') { $n = count($pl['steps']); if (!$n) return null; $i = (int)round(($ts - strtotime($pl['start'] . ' 12:00:00 UTC')) / 86400); return $i >= 0 ? $pl['steps'][$i % $n] : null; }
  foreach ($pl['steps'] as $st) {
    if ($r === 'once' && (string)$st['d'] === $ymd) return $st;
    if ($r === 'weekly' && (int)$st['d'] === (int)gmdate('w', $ts)) return $st;
    if ($r === 'monthly') { $last = (int)gmdate('t', $ts); $want = min((int)$st['d'], $last); if ($want === (int)gmdate('j', $ts)) return $st; }
  }
  return null;
}
function wb_fu_cap($id, $cap, $add = 0) {
  return jmutate(wb_dir() . '/fu-cap.json', array(), function (&$a) use ($id, $cap, $add) { $d = gmdate('Y-m-d'); foreach ($a as $k => $v) if ($v[0] !== $d) unset($a[$k]); $n = isset($a[$id]) ? $a[$id][1] : 0; if ($add) { $a[$id] = array($d, $n + $add); return $n + $add; } return $n; });
}
/* claim → send → record, for one person + one step. Returns the status. */
function wb_fu_do($pl, $key, $st, $p, $cv, $day, $force = false) {
  $id = $pl['id']; $now = wb_ms();
  $ok = wb_fu_runmut($id, function (&$R) use ($p, $key, $now, $force) {
    if (!isset($R[$p])) $R[$p] = array('a' => $now, 'done' => array(), 'x' => '');
    $cur = isset($R[$p]['done'][$key]) ? $R[$p]['done'][$key] : null;
    if ($cur && !$force && !($cur[0] === 'retry' && (isset($cur[5]) ? $cur[5] : 0) <= $now)) return false;
    if ($cur && $cur[0] === 'sending') return false;
    $R[$p]['done'][$key] = array('sending', time(), '', '', $cur ? (int)$cur[4] : 0, 0); return true;
  });
  if ($ok !== true) return '';
  list($s, $why, $w, $as) = wb_fu_send($pl, $st, $p, $cv);
  $tries = 0;
  wb_fu_runmut($id, function (&$R) use ($p, $key, $s, $why, $w, &$tries, $now) {
    $tries = (int)$R[$p]['done'][$key][4] + ($s === 'retry' ? 1 : 0);
    if ($s === 'retry' && $tries >= 3) $s = 'failed';
    $R[$p]['done'][$key] = array($s, time(), $w, mb_substr($why, 0, 220), $tries, $s === 'retry' ? $now + $tries * 600000 : 0);
    if ($s === 'sent' && empty($R[$p]['s1'])) $R[$p]['s1'] = $now;
  });
  if ($s === 'retry' && $tries >= 3) $s = 'failed';
  wb_fu_log(array('plan' => $id, 'pn' => $pl['name'], 'p' => $p, 'n' => $cv ? $cv['n'] : '', 'k' => $key, 'day' => $day, 'as' => $as, 'st' => $s, 'why' => mb_substr($why, 0, 220), 'w' => $w, 'try' => $tries));
  if ($s === 'sent') { wb_stat('fu'); if (!empty($pl['cap'])) wb_fu_cap($id, $pl['cap'], 1); }
  return $s;
}
function wb_fu_tick($end) {
  $c = wb_cfg(); if (empty($c['phone_id'])) return 0;
  $plans = wb_fu_plans(); if (!$plans) return 0;
  $now = wb_ms(); $sent = 0; $convs = null;
  foreach ($plans as $pl) {
    if ($pl['st'] !== 'active' || !$pl['steps'] || microtime(true) > $end || $sent >= 40) continue;
    $today = wb_fu_ymd($pl, $now);
    if ($pl['start'] !== '' && $today < $pl['start']) continue;
    $ended = $pl['end'] !== '' && $today > $pl['end'];
    if ($ended) { jmutate(wb_fu_file(), array(), function (&$a) use ($pl) { if (isset($a[$pl['id']]) && $a[$pl['id']]['st'] === 'active') { $a[$pl['id']]['st'] = 'ended'; $a[$pl['id']]['upd'] = wb_ms(); } }); continue; }
    if ($convs === null) $convs = wb_convs();
    $runs = wb_fu_runs($pl['id']);
    $capLeft = !empty($pl['cap']) ? max(0, (int)$pl['cap'] - wb_fu_cap($pl['id'], $pl['cap'])) : 1e9;
    if ($pl['kind'] === 'win') {
      /* v265 "Inside 24h": every message is timed from the customer's LAST message to us.
         They write again → the 24-hour window and every message not sent yet move with it. A message is never sent twice. */
      $add = array(); foreach ($convs as $p => $cv) { if (isset($runs[$p]) || $cv['opt'] === 'out') continue; $li = (int)$cv['lastIn'];
        if ($pl['who'] === 'pick' ? in_array((string)$p, $pl['picks'], true) : ($pl['who'] === 'form' ? wb_fu_who($pl, $p, $cv, $now) : ($li > 0 && $li >= (float)$pl['act'] && ($pl['who'] === 'new' || $pl['who'] === 'all' || wb_fu_who($pl, $p, $cv, $now))))) $add[] = (string)$p; }
      if ($add) { $runs = wb_fu_runmut($pl['id'], function (&$R) use ($add, $now) { foreach ($add as $p) if (!isset($R[$p])) $R[$p] = array('a' => $now, 'done' => array(), 'x' => ''); return $R; }); }
      foreach ($runs as $p => $run) {
        if (microtime(true) > $end || $sent >= 40 || $capLeft <= 0) break;
        if (!empty($run['x'])) continue;
        $cv = isset($convs[$p]) ? $convs[$p] : null; $why = wb_fu_stopwhy($pl, $run, $cv);
        if ($why !== '') { wb_fu_runmut($pl['id'], function (&$R) use ($p, $why) { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = $why; $R[$p]['xt'] = time(); } }); wb_fu_log(array('plan' => $pl['id'], 'pn' => $pl['name'], 'p' => (string)$p, 'n' => $cv ? $cv['n'] : '', 'st' => 'stopped', 'why' => $why)); continue; }
        if (wb_fu_busy($cv, $now)) continue;   /* a person is chatting / a flow waits for their answer → try again on the next run */
        $left = 0;
        foreach (wb_fu_windue($pl, $cv, $run) as $q) {
          list($key, $st, $due) = $q; $cur = isset($run['done'][$key]) ? $run['done'][$key] : null;
          if ($cur && $cur[0] === 'retry' && $cur[5] > $now) { $left++; break; }
          if ($cur && $cur[0] !== 'retry') continue;
          $left++; if ($due > $now) break;
          $r = wb_fu_do($pl, $key, $st, (string)$p, $cv, 0);
          if ($r === 'sent') { $sent++; $capLeft--; usleep(40000); }
          break;
        }
        if (!$left) wb_fu_runmut($pl['id'], function (&$R) use ($p) { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = 'Finished'; $R[$p]['xt'] = time(); } });
      }
    } elseif ($pl['kind'] === 'seq') {
      /* 1) let new people in */
      $add = array(); foreach ($convs as $p => $cv) if (!isset($runs[$p]) && $cv['opt'] !== 'out' && wb_fu_who($pl, $p, $cv, $now) && !(!empty($pl['stopConv']) && !empty($cv['done']))) $add[] = (string)$p;
      if ($add) { $runs = wb_fu_runmut($pl['id'], function (&$R) use ($add, $now) { foreach ($add as $p) if (!isset($R[$p])) $R[$p] = array('a' => $now, 'done' => array(), 'x' => ''); return $R; }); }
      /* 2) send what is due — one step per person per run, in order */
      foreach ($runs as $p => $run) {
        if (microtime(true) > $end || $sent >= 40 || $capLeft <= 0) break;
        if (!empty($run['x'])) continue;
        $cv = isset($convs[$p]) ? $convs[$p] : null; $why = wb_fu_stopwhy($pl, $run, $cv);
        if ($why !== '') { wb_fu_runmut($pl['id'], function (&$R) use ($p, $why) { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = $why; $R[$p]['xt'] = time(); } }); wb_fu_log(array('plan' => $pl['id'], 'pn' => $pl['name'], 'p' => (string)$p, 'n' => $cv ? $cv['n'] : '', 'st' => 'stopped', 'why' => $why)); continue; }
        $left = 0;
        foreach (wb_fu_seqdue($pl, $run) as $q) {
          list($key, $st, $due) = $q; $cur = isset($run['done'][$key]) ? $run['done'][$key] : null;
          if ($cur && $cur[0] === 'retry' && $cur[5] > $now) { $left++; break; }   /* waiting to try again */
          if ($cur && $cur[0] !== 'retry') continue;
          $left++; if ($due > $now) break;
          $r = wb_fu_do($pl, $key, $st, (string)$p, $cv, (int)$st['d']);
          if ($r === 'sent') { $sent++; $capLeft--; usleep(40000); }
          break;
        }
        if (!$left) wb_fu_runmut($pl['id'], function (&$R) use ($p) { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = 'Finished'; $R[$p]['xt'] = time(); } });
      }
    } else {
      /* calendar: today's step goes to everyone in the audience once the send time has passed */
      $st = wb_fu_calstep($pl, $today); if (!$st || $now < wb_fu_at(!empty($st['at']) ? array('at' => $st['at']) + $pl : $pl, $today)) continue;
      $key = $today . '|' . $st['id'];
      foreach ($convs as $p => $cv) {
        if (microtime(true) > $end || $sent >= 40 || $capLeft <= 0) break;
        $p = (string)$p; $run = isset($runs[$p]) ? $runs[$p] : null;
        if ($run && !empty($run['x'])) continue;
        if (!$run && !wb_fu_who($pl, $p, $cv, $now)) continue;
        if ($run && isset($run['done'][$key]) && !($run['done'][$key][0] === 'retry' && $run['done'][$key][5] <= $now)) continue;
        $why = wb_fu_stopwhy($pl, $run ? $run : array(), $cv);
        if ($why !== '') { if ($run) { wb_fu_runmut($pl['id'], function (&$R) use ($p, $why) { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = $why; $R[$p]['xt'] = time(); } }); wb_fu_log(array('plan' => $pl['id'], 'pn' => $pl['name'], 'p' => $p, 'n' => $cv['n'], 'st' => 'stopped', 'why' => $why)); } continue; }
        $r = wb_fu_do($pl, $key, $st, $p, $cv, $today);
        if ($r === 'sent') { $sent++; $capLeft--; usleep(40000); }
      }
      if ($pl['rep'] === 'once') { $more = false; foreach ($pl['steps'] as $s2) if ((string)$s2['d'] > $today) $more = true; if (!$more && $sent < 40 && microtime(true) < $end) jmutate(wb_fu_file(), array(), function (&$a) use ($pl) { if (isset($a[$pl['id']]) && $a[$pl['id']]['st'] === 'active') { $a[$pl['id']]['st'] = 'ended'; $a[$pl['id']]['upd'] = wb_ms(); } }); }
    }
  }
  return $sent;
}
/* clean a plan coming from the browser */
function wb_fu_clean($d, $old) {
  $kind = isset($d['kind']) && in_array($d['kind'], array('cal', 'win'), true) ? $d['kind'] : 'seq';
  $rep = isset($d['rep']) && in_array($d['rep'], array('once', 'daily', 'weekly', 'monthly'), true) ? $d['rep'] : 'monthly';
  $who = isset($d['who']) && in_array($d['who'], array('all', 'new', 'hot', 'warm', 'cold', 'leads', 'pick'), true) ? $d['who'] : 'new';
  $ymd = function ($v) { $v = (string)$v; return preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : ''; };
  $pl = array(
    'id' => $old ? $old['id'] : 'f' . substr(bin2hex(random_bytes(6)), 0, 10),
    'name' => mb_substr(trim((string)(isset($d['name']) ? $d['name'] : '')), 0, 80),
    'kind' => $kind, 'rep' => $rep, 'who' => $who,
    'picks' => array_values(array_unique(array_filter(array_map(function ($x) { return preg_replace('/\D/', '', (string)$x); }, array_slice(isset($d['picks']) && is_array($d['picks']) ? $d['picks'] : array(), 0, 5000))))),
    'start' => $ymd(isset($d['start']) ? $d['start'] : ''), 'end' => $ymd(isset($d['end']) ? $d['end'] : ''),
    'at' => preg_match('/^\d{1,2}:\d{2}$/', isset($d['at']) ? (string)$d['at'] : '') ? (string)$d['at'] : '10:00',
    'tz' => in_array(isset($d['tz']) ? $d['tz'] : '', timezone_identifiers_list(), true) ? $d['tz'] : 'Asia/Kolkata',
    'stopReply' => !empty($d['stopReply']), 'stopConv' => !empty($d['stopConv']),
    'cap' => max(0, min(100000, (int)(isset($d['cap']) ? $d['cap'] : 0))),
    'st' => $old ? $old['st'] : 'draft', 'made' => $old ? $old['made'] : wb_ms(), 'upd' => wb_ms(), 'act' => $old && isset($old['act']) ? $old['act'] : 0,
    'steps' => array(),
  );
  if ($pl['name'] === '') fail('Give the plan a name.');
  if ($pl['start'] === '') $pl['start'] = gmdate('Y-m-d');
  if ($pl['end'] !== '' && $pl['end'] < $pl['start']) fail('The end date is before the start date.');
  if ($who === 'pick' && !$pl['picks']) fail('Pick at least one chat for this plan.');
  foreach (array_slice(isset($d['steps']) && is_array($d['steps']) ? $d['steps'] : array(), 0, 40) as $s) {
    if (!is_array($s)) continue;
    $type = isset($s['type']) && in_array($s['type'], array('text', 'media', 'btns', 'ai'), true) ? $s['type'] : 'tpl';
    if ($kind === 'win' && $type === 'tpl') $type = 'text';   /* inside the window: free messages (the template is the backup) */
    if ($kind !== 'win' && $type !== 'tpl' && $type !== 'ai') $type = 'text';
    $tn = preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($s['tpl']) ? $s['tpl'] : ''))); $lg = preg_replace('/[^A-Za-z_]/', '', (string)(isset($s['lang']) ? $s['lang'] : 'en')) ?: 'en';
    $fb = isset($s['fb']) && is_array($s['fb']) ? array('tpl' => preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($s['fb']['tpl']) ? $s['fb']['tpl'] : ''))), 'lang' => preg_replace('/[^A-Za-z_]/', '', (string)(isset($s['fb']['lang']) ? $s['fb']['lang'] : 'en')) ?: 'en') : array('tpl' => '', 'lang' => 'en');
    if ($kind === 'win') { $dd = (int)(isset($s['d']) ? $s['d'] : 0); if ($dd < 1 || $dd > 1430) fail('Each message must go between 1 minute and 23 h 50 min after their last message.'); }
    elseif ($kind === 'seq') { $dd = (int)(isset($s['d']) ? $s['d'] : 0); if ($dd < 1 || $dd > 366) fail('Each day must be between Day 1 and Day 366.'); }
    elseif ($rep === 'once') { $dd = $ymd(isset($s['d']) ? $s['d'] : ''); if ($dd === '') fail('Each message needs a date.'); }
    elseif ($rep === 'weekly') { $dd = max(0, min(6, (int)(isset($s['d']) ? $s['d'] : 1))); }
    elseif ($rep === 'monthly') { $dd = max(1, min(31, (int)(isset($s['d']) ? $s['d'] : 1))); }
    else $dd = 0;
    $tx = mb_substr((string)(isset($s['text']) ? $s['text'] : ''), 0, 4000);
    if ($type === 'tpl' && $tn === '') fail('Day ' . $dd . ': pick a template (or switch to a custom message).');
    $wl = $kind === 'win' ? 'Message after ' . ($dd >= 60 ? round($dd / 60, 1) . ' h' : $dd . ' min') : 'Day ' . $dd;
    if ($type === 'text' && trim($tx) === '') fail($wl . ': write the message.');
    if ($type === 'ai' && trim($tx) === '') $tx = '';   /* v271: the goal is optional — the AI follows up on their chat */
    $url = trim((string)(isset($s['url']) ? $s['url'] : '')); if ($url !== '' && !preg_match('#^https?://[^\s"<>]+$#i', $url)) fail($wl . ': the file link must start with https://');
    if ($type === 'media' && $url === '') fail($wl . ': upload the picture / PDF (or paste its link).');
    $bt = array(); foreach (array_slice(isset($s['btns']) && is_array($s['btns']) ? $s['btns'] : array(), 0, 3) as $b) { $b = mb_substr(trim((string)$b), 0, 20); if ($b !== '') $bt[] = $b; }
    if ($type === 'btns' && (!$bt || trim($tx) === '')) fail($wl . ': write the message and at least one button.');
    $vars = array(); foreach (array_slice(isset($s['vars']) && is_array($s['vars']) ? $s['vars'] : array(), 0, 10) as $v) $vars[] = mb_substr((string)$v, 0, 300);
    $sid = isset($s['id']) && preg_match('/^[a-z0-9]{4,16}$/', (string)$s['id']) ? (string)$s['id'] : substr(bin2hex(random_bytes(5)), 0, 8);
    $pl['steps'][] = array('id' => $sid, 'd' => $dd, 'title' => mb_substr(trim((string)(isset($s['title']) ? $s['title'] : '')), 0, 60), 'type' => $type, 'tpl' => $tn, 'lang' => $lg, 'vars' => $vars, 'text' => $tx, 'fb' => $fb)
      + (preg_match('/^\d{1,2}:\d{2}$/', isset($s['at']) ? (string)$s['at'] : '') && ($kind !== 'cal' || $rep === 'once') ? array('at' => (string)$s['at']) : array())
      + ($kind === 'win' ? array('mt' => isset($s['mt']) && $s['mt'] === 'document' ? 'document' : 'image', 'url' => $url, 'fname' => mb_substr(preg_replace('/[^\p{L}\p{N} _.-]/u', '', (string)(isset($s['fname']) ? $s['fname'] : '')), 0, 60), 'btns' => $bt) : array());
  }
  if (!$pl['steps']) fail('Add at least one message to the schedule.');
  $ids = array(); foreach ($pl['steps'] as &$s) { while (isset($ids[$s['id']])) $s['id'] = substr(bin2hex(random_bytes(5)), 0, 8); $ids[$s['id']] = 1; } unset($s);
  if ($kind === 'win' && empty($pl['steps'][0]['at'])) usort($pl['steps'], function ($a, $b) { return (int)$a['d'] - (int)$b['d']; });
  elseif ($kind === 'seq' || $rep === 'monthly' || $rep === 'weekly' || $rep === 'once') usort($pl['steps'], function ($a, $b) { return strcmp(str_pad((string)$a['d'], 10, '0', STR_PAD_LEFT), str_pad((string)$b['d'], 10, '0', STR_PAD_LEFT)); });
  return $pl;
}
/* numbers for the plan cards and the Reports tab */
function wb_fu_sum($pl, $runs) {
  $o = array('in' => 0, 'live' => 0, 'fin' => 0, 'stop' => 0, 'sent' => 0, 'fail' => 0, 'skip' => 0, 'wait' => 0, 'next' => 0, 'why' => array(), 'by' => array());
  foreach ($runs as $p => $r) {
    $o['in']++; if (!empty($r['x'])) { if ($r['x'] === 'Finished') $o['fin']++; else { $o['stop']++; $o['why'][$r['x']] = (isset($o['why'][$r['x']]) ? $o['why'][$r['x']] : 0) + 1; } } else $o['live']++;
    foreach ($r['done'] as $k => $v) { $sk = (string)substr(strrchr('|' . $k, '|'), 1); if (!isset($o['by'][$sk])) $o['by'][$sk] = array(0, 0, 0); $o['by'][$sk][$v[0] === 'sent' ? 0 : ($v[0] === 'failed' ? 2 : 1)] += in_array($v[0], array('sent', 'failed', 'skipped'), true) ? 1 : 0;
      if ($v[0] === 'sent') $o['sent']++; elseif ($v[0] === 'failed') $o['fail']++; elseif ($v[0] === 'skipped') $o['skip']++; elseif ($v[0] === 'retry') $o['wait']++; }
    if ($pl['kind'] === 'win' && empty($r['x']) && $pl['st'] === 'active') { $cvs0 = isset($cvs0) ? $cvs0 : wb_convs(); if (isset($cvs0[$p])) foreach (wb_fu_windue($pl, $cvs0[$p], $r) as $q) if (!isset($r['done'][$q[0]])) { if (!$o['next'] || $q[2] < $o['next']) $o['next'] = $q[2]; break; } }
    if ($pl['kind'] === 'seq' && empty($r['x']) && $pl['st'] === 'active') foreach (wb_fu_seqdue($pl, $r) as $q) if (!isset($r['done'][$q[0]])) { if (!$o['next'] || $q[2] < $o['next']) $o['next'] = $q[2]; break; }
  }
  if ($pl['kind'] === 'cal' && $pl['st'] === 'active') { $t = wb_fu_ymd($pl, wb_ms()); for ($i = 0; $i < 400; $i++) { $d = wb_fu_addd($t, $i); if ($pl['end'] !== '' && $d > $pl['end']) break; if ($d < $pl['start']) continue; if ($cs = wb_fu_calstep($pl, $d)) { $at = wb_fu_at(!empty($cs['at']) ? array('at' => $cs['at']) + $pl : $pl, $d); if ($at > wb_ms()) { $o['next'] = $at; break; } } } }
  return $o;
}
/* v244: the fast test runs (Follow-up Studio → Test plan → Real test) */
/* v271: what really went out (the last message we sent this person), for the test log */
function wb_fu_senttx($p, $r, $st, $cv) {
  if ($r[0] === 'sent') { $ms = wb_msgs($p); for ($k = count($ms) - 1; $k >= 0 && $k >= count($ms) - 5; $k--) if ($ms[$k]['d'] === 'out') { $t = isset($ms[$k]['tx']) ? (string)$ms[$k]['tx'] : ''; if ($t !== '') return $t; break; } }
  if ($st['type'] === 'tpl') return 'Template: ' . $st['tpl'];
  if ($st['type'] === 'ai') return '✨ AI message';
  return wb_fu_fill((string)$st['text'], $cv, $p);
}
function wb_fu_test_tick($end) {
  $f = wb_dir() . '/fu-tests.json'; if (!file_exists($f)) return 0;
  $sent = 0;
  foreach (jread($f, array()) as $t) {
    if ($t['st'] !== 'run' || microtime(true) > $end) continue;
    $now = wb_ms(); $i = (int)$t['i'];
    if ($i >= count($t['steps'])) { jmutate($f, array(), function (&$a) use ($t) { foreach ($a as &$x) if ($x['id'] === $t['id']) $x['st'] = 'done'; unset($x); }); continue; }
    if ($now < $t['a'] + $i * $t['every'] * 60000) continue;
    /* claim this step first, so two ticks never send it twice */
    $mine = jmutate($f, array(), function (&$a) use ($t, $i) { foreach ($a as &$x) if ($x['id'] === $t['id']) { if ((int)$x['i'] !== $i || $x['st'] !== 'run') return false; $x['i'] = $i + 1; return true; } return false; });
    if ($mine !== true) continue;
    $st = $t['steps'][$i]; $convs = wb_convs(); $cv = isset($convs[$t['p']]) ? $convs[$t['p']] : wb_conv_new($t['p']);
    $pl = array('id' => 'test', 'name' => $t['name']);
    if ($cv['opt'] === 'out') { $r = array('skipped', 'This number sent STOP', '', ''); } else { $GLOBALS['WB_FU_TEST'] = 1; $r = wb_fu_send($pl, $st, $t['p'], $cv); $GLOBALS['WB_FU_TEST'] = 0; }
    if ($r[0] === 'retry') $r[0] = 'failed';
    $row = array('i' => $i, 'd' => $st['d'], 'title' => $st['title'], 't' => time(), 'st' => $r[0], 'why' => mb_substr($r[1], 0, 220), 'as' => $r[3], 'tx' => mb_substr(wb_fu_senttx($t['p'], $r, $st, $cv), 0, 400));
    jmutate($f, array(), function (&$a) use ($t, $row, $i) { foreach ($a as &$x) if ($x['id'] === $t['id']) { $x['log'][] = $row; if ($i + 1 >= count($x['steps'])) $x['st'] = 'done'; } unset($x); });
    if ($r[0] === 'sent') $sent++;
  }
  return $sent;
}
/* v252: campaigns, follow-ups and test runs keep going even if the server's every-minute job (cron) is missing —
   whenever someone has Crecapo open, at most once every 45 s, the due messages are sent AFTER the page got its answer */
function wb_tick_later() {
  static $done = false; if ($done) return; $done = true;
  $f = wb_dir() . '/tick.at'; if (file_exists($f) && time() - (int)@filemtime($f) < 45) return;
  if (!function_exists('fastcgi_finish_request')) return;   /* v257: never make the page wait — without PHP-FPM the cron / the open page does the sending */
  /* v259: keep the server free for pages — at most ONE background send every 20 s for the whole server, max 4 s each */
  global $DATA; $g = $DATA . '/wab-tick.at'; if (file_exists($g) && time() - (int)@filemtime($g) < 20) return;
  @touch($g); @touch($f); $t = wb_t();
  register_shutdown_function(function () use ($t) { @fastcgi_finish_request(); ignore_user_abort(true); @set_time_limit(15); wb_t($t); $c = wb_cfg(); if (!empty($c['tok'])) { try { wb_tick(4); } catch (Throwable $e) { /* the next call tries again */ } } });
}
/* v258: read number, name, quality and daily limit from Meta into THIS account's WhatsApp (each account syncs its own number) */
/* Meta's health_status → can_send + the first few problems in plain words */
function wb_health_pick($h) {
  $o = array('can' => isset($h['can_send_message']) ? (string)$h['can_send_message'] : '', 'errs' => array());
  foreach (isset($h['entities']) && is_array($h['entities']) ? $h['entities'] : array() as $en) foreach (array('errors', 'additional_info') as $k) foreach (isset($en[$k]) && is_array($en[$k]) ? $en[$k] : array() as $er) {
    $t = is_array($er) ? trim((isset($er['error_description']) ? $er['error_description'] : '') . (isset($er['possible_solution']) && $er['possible_solution'] !== '' ? ' — ' . $er['possible_solution'] : '')) : (string)$er;
    if ($k !== 'errors' || preg_match('/\bSIP\b|calling|call(s)? (are|is) not/i', $t)) continue;   /* v275: only real problems — not the WhatsApp calling (SIP) notes */
    if ($t !== '' && count($o['errs']) < 6) $o['errs'][] = array('w' => isset($en['entity_type']) ? (string)$en['entity_type'] : '', 't' => mb_substr($t, 0, 300), 'k' => $k === 'errors' ? 'err' : 'info'); }
  return $o;
}
function wb_sync_meta($c) {
  if (empty($c['phone_id']) || empty($c['tok'])) return array($c, 'WhatsApp is not connected.');
  list(, $j, $err) = wb_api('GET', $c['phone_id'] . '?fields=display_phone_number,verified_name,quality_rating,messaging_limit_tier,throughput');
  /* v252: Meta access was removed / changed (new key, password change, app removed) → the app asks you to connect again */
  if ($err !== '') { if (preg_match('/\(#?190\)|OAuth|expired|invalidated|Invalid OAuth|session has been|not authorized/i', $err)) wb_cfg_mut(function (&$x) { $x['tok_bad'] = time(); }); else wb_cfg_mut(function (&$x) { $x['synced_at'] = time() - 300; }); return array($c, $err); }
  $j['messaging_limit_tier'] = wb_limit($c['phone_id'], isset($j['messaging_limit_tier']) ? $j['messaging_limit_tier'] : '');
  /* v270: account health from Meta — can it send? payment method? business verified? number name approved? */
  $hl = array('t' => time());
  list(, $ph, $e1) = wb_api('GET', $c['phone_id'] . '?fields=status,name_status,code_verification_status,platform_type,health_status');
  if ($e1 === '' && is_array($ph)) { foreach (array('status', 'name_status', 'code_verification_status', 'platform_type') as $f) if (isset($ph[$f])) $hl['ph_' . $f] = (string)$ph[$f]; if (isset($ph['health_status'])) $hl['ph_health'] = wb_health_pick($ph['health_status']); }
  /* v275: each group of fields asked on its own — one field Meta refuses (e.g. billing) no longer hides the rest */
  if (empty($c['waba_id'])) $hl['nowaba'] = 1; else {
    $W = $c['waba_id'];
    foreach (array('name,currency,account_review_status,health_status,owner_business_info', 'business_verification_status', 'primary_funding_id') as $fl) {
      list(, $wa, $e2) = wb_api('GET', $W . '?fields=' . $fl); if ($e2 !== '' || !is_array($wa)) { if ($fl === 'primary_funding_id') $hl['pay'] = 'unknown'; continue; }
      if (isset($wa['name'])) $hl['waba_name'] = (string)$wa['name']; if (isset($wa['currency'])) $hl['currency'] = (string)$wa['currency'];
      if (isset($wa['account_review_status'])) $hl['review'] = (string)$wa['account_review_status'];
      if (isset($wa['business_verification_status'])) $hl['verify'] = (string)$wa['business_verification_status'];
      if (isset($wa['owner_business_info']['id'])) { $hl['biz_id'] = (string)$wa['owner_business_info']['id']; $hl['biz_name'] = isset($wa['owner_business_info']['name']) ? (string)$wa['owner_business_info']['name'] : ''; }
      if (isset($wa['health_status'])) $hl['health'] = wb_health_pick($wa['health_status']);
      if ($fl === 'primary_funding_id') {
        $hl['pay'] = !empty($wa['primary_funding_id']) ? 'added' : 'missing';
        if (!empty($wa['primary_funding_id'])) { list(, $fs, $e3) = wb_api('GET', $wa['primary_funding_id'] . '?fields=display_string,type');
          if ($e3 === '' && is_array($fs)) { $hl['pay_how'] = isset($fs['display_string']) ? (string)$fs['display_string'] : ''; $ty = isset($fs['type']) ? (int)$fs['type'] : 0; $hs = $hl['pay_how']; $hl['pay_type'] = preg_match('/upi/i', $hs) ? 'UPI' : ($ty === 1 || preg_match('/visa|master|rupay|amex|card|\*\d{4}/i', $hs) ? 'Card' : ($ty === 2 || $ty === 3 ? 'Prepaid balance' : '')); } }
      }
    }
  }
  $j['_health'] = $hl;
  $c = wb_cfg_mut(function (&$x) use ($j) { unset($x['tok_bad']); foreach (array('display' => 'display_phone_number', 'vname' => 'verified_name', 'quality' => 'quality_rating', 'limit' => 'messaging_limit_tier') as $a => $b) if (isset($j[$b])) $x[$a] = $j[$b]; $x['health'] = $j['_health']; $x['synced_at'] = time(); return $x; });
  return array($c, '');
}
/* ================= v269: daily AI report of the WhatsApp business ================= */
/* any short AI job with the account's own key (or the shared / platform key) */
function wb_ai_text($sys, $user, $max = 1800) {
  global $DATA; $c = wb_cfg(); $ai = isset($c['ai']) ? $c['ai'] + wb_ai_defaults() : wb_ai_defaults(); $mods = ai_models();
  $own = !empty($c['ai_key']) ? ai_dec($c['ai_key'], $DATA) : '';
  if ($own !== '' && wb_key_bad($own) === '') { $k = $own; $prov = $ai['provider'] ?: wb_key_prov($k); if (!isset($mods[$prov])) $prov = wb_key_prov($k); $model = $ai['model'] !== '' && $ai['provider'] === $prov ? $ai['model'] : $mods[$prov]; }
  else { $pl = lb_ai_shared(wb_t()); if (!$pl) $pl = ai_platform(); if (!$pl) return ''; $k = $pl['key']; $prov = $pl['provider']; $model = !empty($pl['model']) ? $pl['model'] : $mods[$prov]; }
  if ($k === '' || !isset($mods[$prov])) return '';
  $soft0 = !empty($GLOBALS['LB_SOFT']); $GLOBALS['LB_SOFT'] = true;   /* errors come back as exceptions — the report still saves its numbers */
  try { $r = (string)ai_run($prov, $k, $model, $sys, array(array('role' => 'user', 'content' => $user)), $max); } finally { $GLOBALS['LB_SOFT'] = $soft0; }
  return $r;
}
function wb_rep_dir() { $d = wb_dir() . '/reports'; if (!is_dir($d)) @mkdir($d, 0755, true); return $d; }
/* build one report: numbers for the period + an AI summary of every active chat (what they want, what was said, the next step) */
function wb_report_make($since, $until, $label) {
  $convs = wb_convs(); $now = wb_ms(); $act = array(); $st = array('chats' => 0, 'new' => 0, 'leads' => 0, 'in' => 0, 'out' => 0, 'ai' => 0, 'hot' => 0, 'warm' => 0, 'cold' => 0, 'hand' => 0, 'fu' => 0);
  foreach ($convs as $p => $cv) {
    if ((int)$cv['t'] < $since || (int)$cv['t'] > $until + 60000) continue;
    $st['chats']++; if ((int)(isset($cv['c0']) ? $cv['c0'] : 0) >= $since) $st['new']++; if (!empty($cv['lead'])) $st['leads']++; if (!empty($cv['hand'])) $st['hand']++;
    $sc = wb_score_of($cv, $now); $tp = wb_n2t($sc[0]); if (isset($st[$tp])) $st[$tp]++;
    $act[(string)$p] = array($cv, $sc);
  }
  uasort($act, function ($a, $b) { return $b[1][0] - $a[1][0] ?: (int)$b[0]['t'] - (int)$a[0]['t']; });
  $act = array_slice($act, 0, 30, true); $txt = ''; $rows = array();
  foreach ($act as $p => $x) { list($cv, $sc) = $x; $ms = wb_msgs($p); $lines = array();
    foreach ($ms as $m) { if ((int)$m['ts'] < $since || (int)$m['ts'] > $until + 60000) continue; if ($m['d'] === 'in') $st['in']++; else { $st['out']++; if (isset($m['by']) && $m['by'] === 'ai') $st['ai']++; if (isset($m['by']) && ($m['by'] === 'follow-up' || $m['by'] === 'ai-followup')) $st['fu']++; } }
    foreach (array_slice($ms, -14) as $m) { $t = trim(preg_replace('/\s+/', ' ', (string)(isset($m['tx']) ? $m['tx'] : (isset($m['cap']) ? $m['cap'] : '')))); if ($t === '') $t = '[' . (isset($m['ty']) ? $m['ty'] : 'media') . ']'; $lines[] = ($m['d'] === 'in' ? 'Customer: ' : 'Us: ') . mb_substr($t, 0, 220); }
    $nm = $cv['n'] !== '' ? $cv['n'] : '+' . $p; $no = !empty($cv['no']) ? '#' . str_pad((string)$cv['no'], 3, '0', STR_PAD_LEFT) : '';
    $lastIn = ''; foreach (array_reverse($ms) as $m) if ($m['d'] === 'in' && !empty($m['tx'])) { $lastIn = mb_substr(trim($m['tx']), 0, 160); break; }
    $rows[$p] = array('p' => (string)$p, 'n' => $nm, 'no' => $no, 'score' => $sc[0], 'temp' => wb_n2t($sc[0]), 'last' => (int)$cv['t'], 'email' => isset($cv['em']) ? $cv['em'] : '',
      'status' => !empty($cv['hand']) ? 'Needs reply' : ($cv['dir'] === 'in' ? 'Needs reply' : (wb_n2t($sc[0]) === 'hot' ? 'Interested' : 'New')), 'need' => '', 'talk' => $lastIn !== '' ? 'Last message: “' . $lastIn . '”' : '', 'next' => $cv['dir'] === 'in' ? 'Reply to them' : '');
    $txt .= "\n### " . $p . ' | ' . $nm . ' ' . $no . ' | score ' . $sc[0] . "/10\n" . mb_substr(implode("\n", $lines), 0, 1500) . "\n";
  }
  $ai = array('summary' => '', 'tips' => array()); $aiErr = '';
  if ($rows) { try {
    $out = wb_ai_text("You are a sharp sales manager reading a business's WhatsApp chats. Reply ONLY with JSON, no markdown.",
      "Period: " . $label . ". For EVERY chat below (id = the phone after ###) give: status (one of: New, Interested, Booking, Won, Lost, Needs reply), need (what they want, max 12 words), talk (what was discussed, max 25 words), next (the best next step for the team, max 15 words). Then a short overall summary (3-4 sentences, plain English) and up to 4 tips to get more sales.\nJSON shape: {\"summary\":\"…\",\"tips\":[\"…\"],\"leads\":[{\"p\":\"phone\",\"status\":\"…\",\"need\":\"…\",\"talk\":\"…\",\"next\":\"…\"}]}\n\nCHATS:" . mb_substr($txt, 0, 30000), 3500);
    $j = json_decode(preg_replace('/^```(?:json)?|```$/m', '', trim($out)), true);
    if (!is_array($j) && preg_match('/\{[\s\S]*\}/', $out, $mm)) $j = json_decode($mm[0], true);
    if (is_array($j)) { $ai['summary'] = isset($j['summary']) ? mb_substr((string)$j['summary'], 0, 1500) : ''; $ai['tips'] = array_slice(array_map('strval', isset($j['tips']) && is_array($j['tips']) ? $j['tips'] : array()), 0, 6);
      foreach (isset($j['leads']) && is_array($j['leads']) ? $j['leads'] : array() as $l) { $k = preg_replace('/\D/', '', (string)(isset($l['p']) ? $l['p'] : '')); if (isset($rows[$k])) foreach (array('status', 'need', 'talk', 'next') as $f) $rows[$k][$f] = mb_substr((string)(isset($l[$f]) ? $l[$f] : ''), 0, 240); } }
    elseif ($out === '') $aiErr = 'No AI key — add one in AI Chat Buddy to get the written summary.';
  } catch (Throwable $e) { $aiErr = 'AI summary failed: ' . mb_substr($e->getMessage(), 0, 160); } }
  $meets = wb_report_meets($since, $until, $rows);
  foreach ($meets as $mt) if ($mt['p'] !== '' && isset($rows[$mt['p']]) && $rows[$mt['p']]['status'] !== 'Won') { $rows[$mt['p']]['status'] = 'Booking'; $rows[$mt['p']]['meet'] = $mt['when']; }
  $st['meets'] = count($meets);
  return array('t' => time(), 'label' => $label, 'from' => $since, 'to' => $until, 'stats' => $st, 'ai' => $ai, 'aiErr' => $aiErr, 'rows' => array_values($rows), 'meets' => $meets);
}
/* v270: meetings booked on this account's calendars (booked in this period, or coming up in the next 14 days) */
function wb_report_meets($since, $until, $rows) {
  global $DATA; if (!function_exists('lb_lead_owner') || !function_exists('lb_lead_key')) return array();
  $me = wb_t() === '' ? 'root' : wb_t(); $today = gmdate('Y-m-d', time() + 19800); $soon = gmdate('Y-m-d', time() + 19800 + 14 * 86400); $out = array(); $keys = array();
  $byTail = array(); foreach ($rows as $p => $r) $byTail[substr((string)$p, -10)] = (string)$p;
  foreach (array_reverse(array_slice(jread($DATA . '/leads.json', array()), -4000)) as $l) {
    if (!preg_match('/^Booking:\s*(.*)$/u', isset($l['form']) ? (string)$l['form'] : '', $fm)) continue;
    $dd = isset($l['data']) && is_array($l['data']) ? $l['data'] : array(); $date = isset($dd['date']) ? (string)$dd['date'] : ''; $ts = (int)(isset($l['ts']) ? $l['ts'] : 0);
    $booked = $ts >= $since && $ts <= $until + 60000; $up = $date !== '' && $date >= $today && $date <= $soon; if (!$booked && !$up) continue;
    $ok = false; $ow = lb_lead_owner($l, $DATA); if (!isset($keys[$ow])) $keys[$ow] = lb_lead_key($ow); if ($keys[$ow] !== $me && !($me === 'root' && ($ow === 'admin' || $ow === ''))) continue;
    $nm = ''; $ph = ''; $em = '';
    foreach ($dd as $k => $v) { $v = trim((string)$v); if ($v === '') continue; if ($nm === '' && preg_match('/name|नाम/iu', $k)) $nm = $v; elseif ($ph === '' && preg_match('/phone|mobile|whats|number|contact/i', $k)) $ph = preg_replace('/\D/', '', $v); elseif ($em === '' && preg_match('/e-?mail/i', $k)) $em = $v; }
    $p = $ph !== '' && isset($byTail[substr($ph, -10)]) ? $byTail[substr($ph, -10)] : '';
    $when = $date !== '' ? date('D j M', strtotime($date . ' 12:00:00')) . (isset($dd['time']) && $dd['time'] !== '' ? ' · ' . $dd['time'] : '') : '';
    $out[] = array('n' => $nm !== '' ? $nm : ($ph !== '' ? '+' . $ph : $em), 'ph' => $ph, 'em' => $em, 'ev' => mb_substr(trim($fm[1]), 0, 80), 'date' => $date, 'time' => isset($dd['time']) ? (string)$dd['time'] : '', 'when' => $when, 'dur' => isset($dd['duration']) ? (string)$dd['duration'] : '', 'booked' => $ts, 'p' => $p, 'no' => isset($l['no']) ? (int)$l['no'] : 0,
      'st' => isset($l['status']) ? (string)$l['status'] : '');
    if (count($out) >= 60) break;
  }
  usort($out, function ($a, $b) { return strcmp($a['date'] . $a['time'], $b['date'] . $b['time']); });
  return $out;
}
/* once a day at the chosen time: make yesterday→now's report, keep it, email / WhatsApp the owner */
/* v274: a message to YOUR own numbers (report summary, appointment reminders): free text when that phone wrote to the business number in the last 24 h, else the alert template */
function wb_owner_msg($nums, $title, $who, $detail) {
  $c = wb_cfg(); $al = wb_alert_cfg($c); $convs = wb_convs(); $errs = array(); $ok = 0;
  if ($al['tpl'] === '') foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === 'crecapo_alert' && $t['status'] === 'APPROVED') { $al['tpl'] = 'crecapo_alert'; $al['lang'] = $t['lang']; }
  foreach (array_slice(array_unique(array_filter(array_map(function ($x) use ($c) { return wb_phone(trim($x), isset($c['cc']) ? $c['cc'] : '91'); }, explode(',', (string)$nums)))), 0, 3) as $to) {
    $open = isset($convs[$to]) && $convs[$to]['lastIn'] > 0 && wb_ms() - $convs[$to]['lastIn'] < 23.5 * 3600 * 1000;
    if ($open) $payload = array('type' => 'text', 'text' => array('body' => $title . "\n" . ($who !== '' ? $who . "\n" : '') . $detail, 'preview_url' => false));
    elseif ($al['tpl'] !== '') $payload = wb_tpl_payload($al['tpl'], $al['lang'] ?: 'en', array($title, $who !== '' ? $who : '—', mb_substr(preg_replace('/\s+/', ' ', $detail), 0, 900)));
    else { $errs[] = '+' . $to . ': send "Hi" from this phone to your business number once a day (or pick an alert template in AI Chat Buddy → Alerts).'; continue; }
    list(, $err) = wb_send_raw($c, $to, $payload); if ($err !== '') $errs[] = '+' . $to . ': ' . $err; else $ok++;
  }
  return array($ok, implode(' ', $errs));
}
/* v274: "⏰ Appointment at 2 PM with Ritu" to your numbers, some minutes before each booking */
function wb_meet_remind() {
  $c = wb_cfg(); $r = isset($c['rep']) ? $c['rep'] : array(); $mins = isset($r['rem']) ? (int)$r['rem'] : 60; $nums = isset($r['nums']) ? (string)$r['nums'] : '';
  if ($mins <= 0 || trim($nums) === '') return;
  $f = wb_dir() . '/meet-rem.json'; $done = jread($f, array()); $now = time(); $tz = new DateTimeZone('Asia/Kolkata'); $new = false;
  foreach (wb_report_meets(wb_ms() - 864e5, wb_ms(), array()) as $m) {
    if ($m['date'] === '' || $m['time'] === '') continue; $k = md5($m['date'] . $m['time'] . $m['ph'] . $m['em'] . $m['ev']); if (isset($done[$k])) continue;
    try { $at = (new DateTime($m['date'] . ' ' . $m['time'], $tz))->getTimestamp(); } catch (Throwable $e) { continue; }
    if ($at - $now > $mins * 60 || $at < $now - 300) continue;
    $done[$k] = $now; $new = true;
    wb_owner_msg($nums, '⏰ Appointment at ' . (new DateTime('@' . $at))->setTimezone($tz)->format('g:i A') . ' (in ' . max(1, (int)round(($at - $now) / 60)) . ' min)', trim($m['n'] . ($m['ph'] !== '' ? ' · +' . $m['ph'] : '')), $m['ev'] . ($m['dur'] !== '' ? ' · ' . $m['dur'] : '') . ($m['em'] !== '' ? "\n" . $m['em'] : ''));
  }
  if ($new) { foreach ($done as $k => $t) if ($t < $now - 30 * 86400) unset($done[$k]); jwrite($f, $done); }
}
/* v274: AI follow-up autopilot — inside the 24 h the AI follows up by itself (it reads each chat); after 24 h only the template you picked can go (WhatsApp rule) */
function wb_afu_vars($af, $cv) { $nv = isset($af['nv']) ? max(0, min(5, (int)$af['nv'])) : 1; $first = trim((string)$cv['n']) !== '' ? explode(' ', trim((string)$cv['n']))[0] : 'there'; $o = array(); for ($i = 0; $i < $nv; $i++) $o[] = $i === 0 ? $first : '-'; return $o; }
function wb_ai_autofu($end) {
  $c = wb_cfg(); $ai = isset($c['ai']) ? $c['ai'] + wb_ai_defaults() : wb_ai_defaults(); $af = isset($ai['afu']) && is_array($ai['afu']) ? $ai['afu'] : array();
  if (empty($af['on']) || empty($c['tok'])) return;
  $gaps = array_slice(array_values(array_filter(array_map('floatval', explode(',', (string)(isset($af['gaps']) ? $af['gaps'] : '1,4,20'))), function ($g) { return $g > 0 && $g < 23.5; })), 0, 4); sort($gaps);
  $goals = array('a gentle, helpful check-in about exactly what they asked; answer anything left open', 'share one useful point or answer a likely doubt, then invite the next step (book a call / fill the form / buy)', 'a short, friendly last nudge before the chat closes — ask if they want to go ahead', 'a final short reminder');
  $now = wb_ms(); $n = 0;
  foreach (wb_convs() as $p => $cv) {
    if (microtime(true) > $end || $n >= 6) break;
    $li = (int)$cv['lastIn']; if ($li <= 0 || $cv['opt'] === 'out' || !empty($cv['human']) || !empty($cv['hand']) || $cv['ai'] === false || $cv['dir'] !== 'out') continue;
    if ($now - $li > 7 * 864e5) continue;
    $st = isset($cv['afu']) && is_array($cv['afu']) && (int)$cv['afu']['in'] === $li ? $cv['afu'] : array('in' => $li, 'n' => 0, 'tpl' => 0);
    $open = $now - $li < 23.5 * 3600000;
    if ($open) {
      $k = (int)$st['n']; if ($k >= count($gaps) || $now - $li < $gaps[$k] * 3600000) continue;
      if ($now - (int)$cv['t'] < 30 * 60000) continue;   /* never two of ours within 30 min */
      $tx = wb_fu_aitext(array('text' => (!empty($af['goal']) ? $af['goal'] . ' — ' : '') . $goals[min($k, 3)]), $p, $cv); if ($tx === '') continue;
      list(, $err) = wb_deliver($p, 'text', array('text' => $tx), 'ai-followup'); $n++;
      $st['n'] = $k + 1; wb_conv($p, function (&$x) use ($st) { $x['afu'] = $st; });
    } elseif (!empty($af['tpl']) && empty($st['tpl']) && $now - $li < 72 * 3600000) {
      $GLOBALS['WB_FU_TEST'] = 0; list(, $err) = wb_deliver($p, 'template', array('name' => $af['tpl'], 'lang' => !empty($af['lang']) ? $af['lang'] : 'en', 'body' => wb_afu_vars($af, $cv)), 'ai-followup'); $n++;
      $st['tpl'] = time(); wb_conv($p, function (&$x) use ($st) { $x['afu'] = $st; });
    }
  }
}
function wb_report_auto() {
  $c = wb_cfg(); $r = isset($c['rep']) ? $c['rep'] : array(); if (empty($r['on'])) return;
  $tz = new DateTimeZone(!empty($r['tz']) ? $r['tz'] : 'Asia/Kolkata'); $d = new DateTime('now', $tz); $ymd = $d->format('Y-m-d');
  $at = preg_match('/^(\d{1,2}):(\d{2})$/', isset($r['at']) ? $r['at'] : '', $m) ? (int)$m[1] * 60 + (int)$m[2] : 20 * 60;
  if ((int)$d->format('G') * 60 + (int)$d->format('i') < $at || (isset($r['last']) && $r['last'] === $ymd)) return;
  $claim = jmutate(wb_dir() . '/cfg.json', array(), function (&$x) use ($ymd) { if (isset($x['rep']['last']) && $x['rep']['last'] === $ymd) return false; $x['rep']['last'] = $ymd; return true; }); if (!$claim) return;
  $now = wb_ms(); $rep = wb_report_make($now - 864e5, $now, 'Last 24 hours · ' . $d->format('j M Y')); $rep['day'] = $ymd; $rep['span'] = '24h';
  jwrite(wb_rep_dir() . '/' . $ymd . '.json', $rep);
  global $DATA;
  if (!empty($r['email']) && !empty($r['uid']) && function_exists('mail_send_as')) { $e = mail_send_as($DATA, $r['uid'], $r['email'], 'WhatsApp daily report — ' . $d->format('j M Y'), wb_report_html($rep)); if ($e) jmutate(wb_dir() . '/cfg.json', array(), function (&$x) use ($e) { $x['rep']['err'] = $e; }); }
  if (empty($r['nums']) && !empty($c['alert']['to'])) $r['nums'] = (string)$c['alert']['to'];   /* v275: no report numbers → the alert numbers */
  if (!empty($r['nums'])) { $s0 = $rep['stats']; $mt = ''; foreach (array_slice(isset($rep['meets']) ? $rep['meets'] : array(), 0, 6) as $m) $mt .= "\n📅 " . $m['when'] . ' — ' . $m['n'];
    $top = ''; foreach (array_slice($rep['rows'], 0, 5) as $x) $top .= "\n• " . $x['n'] . ' (' . $x['temp'] . ' ' . $x['score'] . '/10): ' . ($x['next'] !== '' ? $x['next'] : $x['status']);
    list($okN, $e2) = wb_owner_msg($r['nums'], '📊 WhatsApp report — ' . $d->format('j M'), $s0['chats'] . ' chats · ' . $s0['new'] . ' new · 🔥 ' . $s0['hot'] . ' hot · ' . $s0['leads'] . ' leads · 📅 ' . (isset($s0['meets']) ? $s0['meets'] : 0) . ' meetings', mb_substr($rep['ai']['summary'], 0, 500) . $top . $mt . "\n\nFull report: Crecapo → WhatsApp → Lead scores");
    jmutate(wb_dir() . '/cfg.json', array(), function (&$x) use ($e2, $okN) { $x['rep']['werr'] = mb_substr($e2, 0, 300); $x['rep']['wsent'] = $okN ? time() : (isset($x['rep']['wsent']) ? $x['rep']['wsent'] : 0); }); }
  $al = isset($c['alert']) ? $c['alert'] : array(); if (false && !empty($r['wa']) && !empty($al['to'])) { $to = wb_phone((string)$al['to'], '91'); $s0 = $rep['stats'];
    if ($to !== '') wb_deliver($to, 'text', array('text' => "📊 Daily WhatsApp report — " . $d->format('j M') . "\n" . $s0['chats'] . ' chats · ' . $s0['new'] . ' new · 🔥 ' . $s0['hot'] . ' hot · ' . $s0['leads'] . " leads\n" . mb_substr($rep['ai']['summary'], 0, 600) . "\n\nFull report: Crecapo → WhatsApp → Lead scores → Reports"), 'system'); }
}
function wb_report_html($r) {
  $e = function ($x) { return htmlspecialchars((string)$x, ENT_QUOTES, 'UTF-8'); }; $s = $r['stats'];
  $h = '<div style="font-family:Arial,sans-serif;max-width:720px;margin:auto;color:#16142b"><h2 style="margin:0 0 4px">📊 WhatsApp report</h2><p style="color:#667085;margin:0 0 16px">' . $e($r['label']) . '</p>';
  $h .= '<table style="width:100%;border-collapse:collapse;margin-bottom:16px"><tr>';
  foreach (array(array('Chats', $s['chats']), array('New', $s['new']), array('Leads', $s['leads']), array('🔥 Hot', $s['hot']), array('Warm', $s['warm']), array('AI replies', $s['ai'])) as $k) $h .= '<td style="text-align:center;background:#f3faf6;border:4px solid #fff;padding:10px;border-radius:10px"><b style="font-size:20px">' . $e($k[1]) . '</b><br><small>' . $e($k[0]) . '</small></td>';
  $h .= '</tr></table>';
  if ($r['ai']['summary'] !== '') $h .= '<p style="background:#f8fafc;border-radius:12px;padding:12px 14px;line-height:1.55">' . nl2br($e($r['ai']['summary'])) . '</p>';
  $h .= '<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="background:#0f3d2e;color:#fff"><th align="left" style="padding:8px">Lead</th><th align="left">Status</th><th align="left">What they want / what was said</th><th align="left">Next step</th></tr>';
  foreach ($r['rows'] as $x) $h .= '<tr style="border-bottom:1px solid #eee"><td style="padding:8px;vertical-align:top"><b>' . $e($x['n']) . '</b> ' . $e($x['no']) . '<br><small>+' . $e($x['p']) . ' · ' . $e($x['temp']) . ' ' . $e($x['score']) . '/10</small></td><td style="vertical-align:top">' . $e($x['status']) . '</td><td style="vertical-align:top">' . $e($x['need']) . ($x['talk'] !== '' ? '<br><small style="color:#667085">' . $e($x['talk']) . '</small>' : '') . '</td><td style="vertical-align:top">' . $e($x['next']) . '</td></tr>';
  $h .= '</table>';
  if (!empty($r['meets'])) { $h .= '<h3 style="margin:18px 0 6px">📅 Meetings</h3><table style="width:100%;border-collapse:collapse;font-size:13px">';
    foreach ($r['meets'] as $m) $h .= '<tr style="border-bottom:1px solid #eee"><td style="padding:7px 8px"><b>' . $e($m['when']) . '</b></td><td>' . $e($m['n']) . ($m['ph'] !== '' ? ' · +' . $e($m['ph']) : '') . '</td><td>' . $e($m['ev']) . ($m['dur'] !== '' ? ' · ' . $e($m['dur']) : '') . '</td></tr>';
    $h .= '</table>'; }
  if (!empty($r['ai']['tips'])) { $h .= '<h3>Tips</h3><ul>'; foreach ($r['ai']['tips'] as $t) $h .= '<li>' . $e($t) . '</li>'; $h .= '</ul>'; }
  return $h . '</div>';
}
function wb_tick($secs) {
  $lk = @fopen(wb_dir() . '/tick.lock', 'c'); if (!$lk || !flock($lk, LOCK_EX | LOCK_NB)) return 0;
  $end = microtime(true) + $secs; $sent = 0; $now = time(); $c = wb_cfg();
  if (!empty($c['rep']['on']) && $secs >= 10) { try { wb_report_auto(); } catch (Throwable $e) { /* next minute */ } }
  if (!empty($c['rep']['nums'])) { try { wb_meet_remind(); } catch (Throwable $e) { /* next minute */ } }
  if (!empty($c['ai']['afu']['on']) && $secs >= 4) { try { wb_ai_autofu(microtime(true) + min(20, $secs)); } catch (Throwable $e) { /* next minute */ } }
  if (!empty($c['tok']) && !empty($c['phone_id']) && empty($c['tok_bad']) && $now - (int)(isset($c['synced_at']) ? $c['synced_at'] : 0) > 1800) { try { list($c) = wb_sync_meta($c); } catch (Throwable $e) { /* next time */ } }   /* v258: quality & limit stay synced by themselves */
  foreach (jread(wb_dir() . '/camps.json', array()) as $meta) {
    if (microtime(true) > $end) break;
    if (!in_array($meta['st'], array('running', 'scheduled'), true)) continue;
    $id = $meta['id'];
    while (microtime(true) < $end) {
      $cp = jread(wb_camp_file($id), array()); if (!$cp) break;
      if ($cp['st'] === 'scheduled') { if ($cp['at'] > $now) break; wb_camp_mut($id, function (&$x) { if ($x['st'] === 'scheduled') { $x['st'] = 'running'; wb_camp_log($x, 'Started sending'); } }); wb_camp_meta($id, 'running'); continue; }
      if ($cp['st'] !== 'running') break;
      if (empty($c['phone_id']) || empty($c['tok'])) { wb_camp_mut($id, function (&$x) { $x['st'] = 'paused'; wb_camp_log($x, 'Paused: WhatsApp is not connected'); }); wb_camp_meta($id, 'paused'); break; }
      $todo = array(); foreach ($cp['r'] as $i => $r) { if ($r['s'] === 'q') { $todo[] = $i; if (count($todo) >= 25) break; } }
      if (!$todo) { wb_camp_mut($id, function (&$x) { if ($x['st'] === 'running') { $x['st'] = 'done'; $x['done'] = time(); wb_camp_log($x, 'Finished sending'); } }); wb_camp_meta($id, 'done'); break; }
      $convs = wb_convs(); $res = array(); $wids = array(); $cps = array(); $nOk = 0; $stop = '';
      foreach ($todo as $i) {
        if (microtime(true) > $end) break;
        $r = $cp['r'][$i];
        if (isset($convs[$r['p']]) && $convs[$r['p']]['opt'] === 'out') { $res[$i] = array('skip', '', 'Opted out (sent STOP)'); continue; }
        $body = array(); foreach ($cp['vars'] as $vs) $body[] = wb_var($vs, $r);
        $hdr = !empty($cp['hdr']['type']) ? array('type' => $cp['hdr']['type'], 'v' => $cp['hdr']['type'] === 'text' ? wb_var($cp['hdr'], $r) : (isset($cp['hdr']['v']) ? $cp['hdr']['v'] : '')) : null;
        $btn = !empty($cp['btn']) ? wb_var($cp['btn'], $r) : null;
        $m = wb_send_one($c, $r['p'], 'template', array('name' => $cp['tpl'], 'lang' => $cp['lang'], 'body' => $body, 'hdr' => $hdr, 'btn' => $btn), 'campaign');
        $m['camp'] = $cp['name'];
        wb_add_msg($r['p'], $m);
        $ok = $m['st'] === 'sent'; $res[$i] = array($ok ? 'sent' : 'failed', $ok ? $m['w'] : '', $ok ? '' : $m['er']);
        if ($ok) { $wids[$m['w']] = array($r['p'], $id, $i, time()); $nOk++; }
        $cps[$r['p']] = array($m, array($id, $i, isset($r['n']) ? $r['n'] : ''));
        $sent++;
        if (!$ok && preg_match('/token expired|not connected|locked or restricted|blocked this account|permission/i', $m['er'])) { $stop = $m['er']; break; }
        usleep(40000);
      }
      if ($wids) wb_wid_many($wids);
      if ($nOk) wb_stat('out', $nOk);
      if ($cps) jmutate(wb_dir() . '/convs.json', array(), function (&$all) use ($cps) { $now = wb_ms(); foreach ($cps as $p => $x) { $cv = isset($all[$p]) ? $all[$p] : wb_conv_new($p); wb_conv_out($cv, $x[0], $x[1]); $cv['u'] = $now; $all[$p] = $cv; } });
      wb_camp_mut($id, function (&$x) use ($res, $stop) { foreach ($res as $i => $v) { $x['r'][$i]['s'] = $v[0]; $x['r'][$i]['w'] = $v[1]; $x['r'][$i]['t'] = time(); if ($v[2] !== '') $x['r'][$i]['er'] = $v[2]; else unset($x['r'][$i]['er']); } if ($stop !== '' && $x['st'] === 'running') { $x['st'] = 'paused'; wb_camp_log($x, 'Paused: ' . $stop); } });
      if ($stop !== '') { wb_camp_meta($id, 'paused'); break; }
    }
  }
  if (microtime(true) < $end) $sent += wb_drip_tick($end);
  if (microtime(true) < $end) $sent += wb_plan_tick($end);   /* v242 */
  if (microtime(true) < $end) $sent += wb_fu_tick($end);   /* v243: Follow-up Studio */
  if (microtime(true) < $end) $sent += wb_fu_test_tick($end);   /* v244: fast test runs */
  if (microtime(true) < $end) $sent += wbf_tick($end);   /* v227: flows waiting on a Delay */
  flock($lk, LOCK_UN); fclose($lk);
  return $sent;
}
function wb_camp_meta($id, $st) { jmutate(wb_dir() . '/camps.json', array(), function (&$l) use ($id, $st) { foreach ($l as &$m) if ($m['id'] === $id) $m['st'] = $st; }); }
function wb_camp_public($cp, $full) {
  $o = $cp; unset($o['r']); if (!$full) unset($o['log']);
  $o['er'] = ''; foreach (array_reverse($cp['r']) as $r) if ($r['s'] === 'failed' && !empty($r['er'])) { $o['er'] = mb_substr((string)$r['er'], 0, 400); break; }   /* v246: the latest failure reason, shown on the card */
  if ($full) { $o['r'] = array(); foreach ($cp['r'] as $r) $o['r'][] = array('p' => $r['p'], 'n' => isset($r['n']) ? $r['n'] : '', 's' => $r['s'], 'er' => isset($r['er']) ? $r['er'] : '', 'rep' => !empty($r['rep']), 't' => isset($r['t']) ? $r['t'] : 0); }
  return $o;
}

/* ---------- templates ---------- */
function wb_tpl_norm($t) {
  $o = array('id' => (string)$t['id'], 'name' => $t['name'], 'lang' => $t['language'], 'cat' => isset($t['category']) ? $t['category'] : '', 'status' => isset($t['status']) ? $t['status'] : '', 'reason' => isset($t['rejected_reason']) && $t['rejected_reason'] !== 'NONE' ? $t['rejected_reason'] : '', 'components' => isset($t['components']) ? $t['components'] : array(), 'quality' => isset($t['quality_score']['score']) ? $t['quality_score']['score'] : '', 'u' => time());
  return $o;
}
function wb_tpl_build($t, $c) {
  global $DATA;
  $cat = strtoupper(isset($t['cat']) ? $t['cat'] : 'MARKETING'); if (!in_array($cat, array('MARKETING', 'UTILITY', 'AUTHENTICATION'), true)) fail('Choose a category.');
  if ($cat === 'AUTHENTICATION') return array($cat, array(array('type' => 'BODY', 'add_security_recommendation' => true), array('type' => 'FOOTER', 'code_expiration_minutes' => max(1, min(90, (int)(isset($t['expiry']) ? $t['expiry'] : 10)))), array('type' => 'BUTTONS', 'buttons' => array(array('type' => 'OTP', 'otp_type' => 'COPY_CODE', 'text' => 'Copy code')))));
  $cs = array(); $h = isset($t['header']) && is_array($t['header']) ? $t['header'] : array('type' => 'none');
  if ($h['type'] === 'text' && trim($h['text']) !== '') { $x = array('type' => 'HEADER', 'format' => 'TEXT', 'text' => mb_substr(trim($h['text']), 0, 60)); if (strpos($x['text'], '{{1}}') !== false) $x['example'] = array('header_text' => array(trim(isset($h['ex']) && $h['ex'] !== '' ? $h['ex'] : 'Komal'))); $cs[] = $x; }
  elseif (in_array($h['type'], array('image', 'video', 'document'), true)) {
    $hd = isset($h['handle']) ? (string)$h['handle'] : '';
    if ($hd === '' && !empty($h['b64'])) {   /* sample file → Meta's resumable upload → a handle Meta keeps with the template */
      if (empty($c['app_id'])) fail('To add a picture / video / PDF header, add your Meta App ID in WhatsApp → Connect first.');
      $bytes = base64_decode(preg_replace('/[^A-Za-z0-9+\/=]/', '', $h['b64'])); $mime = isset($h['mime']) ? $h['mime'] : 'image/jpeg';
      if (strlen($bytes) > 15000000) fail('The sample file is too big (max 15 MB).');
      list(, $j, $err) = wb_api('POST', $c['app_id'] . '/uploads?file_length=' . strlen($bytes) . '&file_type=' . rawurlencode($mime), array(), wb_tok($c)); if ($err !== '') fail('Sample upload: ' . $err);
      $ch = curl_init(wb_graph() . '/' . $j['id']); curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60, CURLOPT_HTTPHEADER => array('Authorization: OAuth ' . wb_tok($c), 'file_offset: 0', 'Content-Type: application/octet-stream'), CURLOPT_POSTFIELDS => $bytes));
      $u = json_decode((string)curl_exec($ch), true); curl_close($ch); $hd = isset($u['h']) ? $u['h'] : ''; if ($hd === '') fail('Meta did not accept the sample file.');
    }
    if ($hd === '') fail('Add a sample picture / video / PDF for the header.');
    $cs[] = array('type' => 'HEADER', 'format' => strtoupper($h['type']), 'example' => array('header_handle' => array($hd)));
  }
  $body = trim(isset($t['body']) ? $t['body'] : ''); if ($body === '') fail('Write the message text.'); if (mb_strlen($body) > 1024) fail('The message text can be at most 1024 characters.');
  preg_match_all('/\{\{(\d+)\}\}/', $body, $mm); $nv = $mm[1] ? max(array_map('intval', $mm[1])) : 0;
  for ($i = 1; $i <= $nv; $i++) if (strpos($body, '{{' . $i . '}}') === false) fail('Variables must go in order: {{1}}, {{2}}, {{3}}… ({{' . $i . '}} is missing).');
  $b = array('type' => 'BODY', 'text' => $body);
  if ($nv) { $ex = array(); for ($i = 0; $i < $nv; $i++) $ex[] = isset($t['ex'][$i]) && trim($t['ex'][$i]) !== '' ? trim($t['ex'][$i]) : ($i === 0 ? 'Komal' : 'sample ' . ($i + 1)); $b['example'] = array('body_text' => array($ex)); }
  $cs[] = $b;
  if (isset($t['footer']) && trim($t['footer']) !== '') $cs[] = array('type' => 'FOOTER', 'text' => mb_substr(trim($t['footer']), 0, 60));
  $bs = array();
  foreach (isset($t['buttons']) && is_array($t['buttons']) ? array_slice($t['buttons'], 0, 10) : array() as $x) {
    $tx = mb_substr(trim(isset($x['text']) ? $x['text'] : ''), 0, 25); if ($tx === '') continue;
    if ($x['type'] === 'URL') { $u = trim($x['url']); if (!preg_match('#^https?://#', $u)) fail('Button "' . $tx . '": the link must start with https://'); $o = array('type' => 'URL', 'text' => $tx, 'url' => $u); if (strpos($u, '{{1}}') !== false) $o['example'] = array(str_replace('{{1}}', isset($x['ex']) && $x['ex'] !== '' ? $x['ex'] : 'demo', $u)); $bs[] = $o; }
    elseif ($x['type'] === 'PHONE_NUMBER') { $ph = wb_phone($x['phone'], isset($c['cc']) ? $c['cc'] : '91'); if ($ph === '') fail('Button "' . $tx . '": add a phone number.'); $bs[] = array('type' => 'PHONE_NUMBER', 'text' => $tx, 'phone_number' => '+' . $ph); }
    else $bs[] = array('type' => 'QUICK_REPLY', 'text' => $tx);
  }
  if ($bs) $cs[] = array('type' => 'BUTTONS', 'buttons' => $bs);
  return array($cat, $cs);
}

/* v232: the Embedded Signup code → token → number (used by the pop-up and by the new-tab way) */
function wb_efail($m) { throw new Exception($m); }
/* the one address Facebook sends the new tab back to (add it once in Meta → Facebook Login for Business → Settings → Valid OAuth Redirect URIs) */
function wb_fb_redirect() { global $DATA; $mn = function_exists('lb_main_domain') ? lb_main_domain($DATA) : ''; return ($mn !== '' && !preg_match('/^(localhost|127\.)/', $mn) ? 'https://' . $mn : $GLOBALS['BASE']) . '/lb-server.php?wa=fb'; }
function wb_fb_host() { global $DATA; $mn = function_exists('lb_main_domain') ? lb_main_domain($DATA) : ''; return $mn !== '' && !preg_match('/^(localhost|127\.)/', $mn) ? 'https://' . $mn : $GLOBALS['BASE']; }
function wb_embed_do($code, $waba, $pid, $redir = '') {
  global $DATA, $BASE; $c = wb_cfg();
  if (empty($c['verify'])) $c = wb_cfg_mut(function (&$x) { if (empty($x['verify'])) $x['verify'] = 'crecapo-' . bin2hex(random_bytes(10)); return $x; });
    if (empty($c['app_id']) || empty($c['app_secret'])) wb_efail('Set up the Meta app first (step 1).');
    $code = trim((string)$code); if (strlen($code) < 10) wb_efail('Meta did not send the login code — try again.');
    $sec = ai_dec($c['app_secret'], $DATA); $appTok = $c['app_id'] . '|' . $sec;
    list(, $j, $err) = wb_api('GET', 'oauth/access_token?client_id=' . rawurlencode($c['app_id']) . '&client_secret=' . rawurlencode($sec) . '&code=' . rawurlencode($code) . ($redir !== '' ? '&redirect_uri=' . rawurlencode($redir) : ''), null, $appTok);
    if ($err !== '' || empty($j['access_token'])) wb_efail('Meta did not give a token for this login: ' . ($err ?: 'no token') . ' — try connecting again.');
    $tok = $j['access_token'];
    $waba = preg_replace('/\D/', '', (string)$waba); $pid = preg_replace('/\D/', '', (string)$pid);
    if ($waba === '') {   /* the pop-up didn't tell us the account → ask Meta which WhatsApp account this login was given */
      list(, $dj) = wb_api('GET', 'debug_token?input_token=' . rawurlencode($tok), null, $appTok);
      foreach (isset($dj['data']['granular_scopes']) ? $dj['data']['granular_scopes'] : array() as $gs) if ($gs['scope'] === 'whatsapp_business_management' && !empty($gs['target_ids'])) $waba = (string)$gs['target_ids'][0];
      if ($waba === '') wb_efail('No WhatsApp Business Account was shared in the pop-up. Connect again and pick your business + number.');
    }
    list(, $pj, $err) = wb_api('GET', $waba . '/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,platform_type,is_on_biz_app,last_onboarded_time,code_verification_status', null, $tok);
    if ($err !== '') wb_efail('Could not read the phone numbers: ' . $err);
    $nums = isset($pj['data']) ? $pj['data'] : array(); $ph = null;
    foreach ($nums as $n) if ($pid !== '' && (string)$n['id'] === $pid) $ph = $n;
    if (!$ph && $nums) { usort($nums, function ($a, $b) { return strcmp(isset($b['last_onboarded_time']) ? $b['last_onboarded_time'] : '', isset($a['last_onboarded_time']) ? $a['last_onboarded_time'] : ''); }); $ph = $nums[0]; }
    if (!$ph) wb_efail('This WhatsApp account has no phone number yet. Connect again and add your number in the pop-up.');
    $pid = (string)$ph['id']; $coex = !empty($ph['is_on_biz_app']); $notes = array();
    $ph['messaging_limit_tier'] = wb_limit($pid, isset($ph['messaging_limit_tier']) ? $ph['messaging_limit_tier'] : '', $tok);
    $pin = isset($c['pin']) ? ai_dec($c['pin'], $DATA) : ''; if ($pin === '') $pin = (string)random_int(100000, 999999);
    if (!$coex && (!isset($ph['platform_type']) || $ph['platform_type'] !== 'CLOUD_API')) {   /* a new number must be registered once on the Cloud API (6-digit two-step PIN) */
      list(, , $rerr) = wb_api('POST', $pid . '/register', array('messaging_product' => 'whatsapp', 'pin' => $pin), $tok);
      if ($rerr !== '') $notes[] = 'Register: ' . $rerr;
    }
    $hook = $BASE . '/lb-server.php?wa=hook';
    list(, , $serr) = wb_api('POST', $waba . '/subscribed_apps', array('override_callback_uri' => $hook, 'verify_token' => $c['verify']), $tok);
    if ($serr !== '') { list(, , $serr) = wb_api('POST', $waba . '/subscribed_apps', array(), $tok); if ($serr === '') $notes[] = 'Messages come to the app webhook (set the Callback URL in Meta once).'; }
    if ($coex) { wb_api('POST', $pid . '/smb_app_data', array('messaging_product' => 'whatsapp', 'sync_type' => 'smb_app_state_sync'), $tok); wb_api('POST', $pid . '/smb_app_data', array('messaging_product' => 'whatsapp', 'sync_type' => 'history'), $tok); }
    $c = wb_cfg_mut(function (&$x) use ($pid, $waba, $tok, $ph, $serr, $coex, $pin, $DATA) {
      if (!empty($GLOBALS['ME']['email'])) $x['by'] = strtolower((string)$GLOBALS['ME']['email']);   /* v257: who connected this number */
      $x['phone_id'] = $pid; $x['waba_id'] = $waba; $x['tok'] = ai_enc($tok, $DATA); $x['tok_tail'] = substr($tok, -4); $x['pin'] = ai_enc($pin, $DATA);
      $x['display'] = isset($ph['display_phone_number']) ? $ph['display_phone_number'] : ''; $x['vname'] = isset($ph['verified_name']) ? $ph['verified_name'] : '';
      $x['quality'] = isset($ph['quality_rating']) ? $ph['quality_rating'] : ''; $x['limit'] = isset($ph['messaging_limit_tier']) ? $ph['messaging_limit_tier'] : '';
      $x['sub_ok'] = $serr === ''; $x['mode'] = $coex ? 'coex' : 'cloud'; $x['connected_at'] = time(); return $x;
    });
    wb_map_set($pid, $waba);
    return array('ok' => true, 'display' => $c['display'], 'vname' => $c['vname'], 'coex' => $coex, 'sub_ok' => $c['sub_ok'], 'notes' => $notes);
}

/* v263: a form submission → the form owner's OWN WhatsApp Business:
   the person is added to the inbox as a lead (so Follow-up plans for "Leads" / "New chats" pick them up)
   and, if the form chose one, an approved template is sent at once. Template + variables come from the form saved on the server,
   never from the visitor's browser. */
/* v265: the WhatsApp space (= the account) a user id belongs to — null when the user is unknown */
function wb_space_of($owner) {
  global $DATA;
  if ($owner === 'admin') return '';
  $u = jread($DATA . '/users.json', array()); $r = isset($u[$owner]) ? $u[$owner] : null; if (!$r) return null;
  $em = strtolower(isset($r['email']) ? (string)$r['email'] : ''); $tn = isset($r['tenant']) ? (string)$r['tenant'] : '';
  $adm = $tn === '' && function_exists('lb_is_admin_email') && lb_is_admin_email($em);   /* same rule as the login: the super admin uses the main WhatsApp */
  return wb_space(array('uid' => $owner, 'email' => $em, 'role' => $adm ? 'admin' : 'user', 'tenant' => $tn), $adm);
}
function wb_form_lead($owner, $lead, $wz) {
  $sp = wb_space_of($owner); if ($sp === null) return;
  wb_t($sp); $c = wb_cfg(); if (empty($c['phone_id']) || empty($c['tok'])) return;
  $d = isset($lead['data']) && is_array($lead['data']) ? $lead['data'] : array(); $ph = ''; $nm = '';
  foreach ($d as $k => $v) { if ($ph === '' && preg_match('/phone|mobile|whats|number|contact|tel/i', $k) && strlen(preg_replace('/\D/', '', (string)$v)) >= 8) $ph = (string)$v; if ($nm === '' && preg_match('/name|नाम/iu', $k) && !preg_match('/business|company/i', $k)) $nm = trim((string)$v); }
  if ($ph === '') foreach ($d as $v) if (is_string($v) && preg_match('/^\+?[\d\s()-]{8,18}$/', trim($v))) { $ph = $v; break; }
  $p = wb_phone($ph, isset($c['cc']) ? $c['cc'] : '91'); if ($p === '' || strlen($p) < 10) return;
  $form = isset($lead['form']) ? (string)$lead['form'] : 'Form';
  wb_conv($p, function (&$cv) use ($nm, $form, $lead) { if (empty($cv['no']) && !empty($lead['no'])) $cv['no'] = (int)$lead['no']; if ($cv['n'] === '' && $nm !== '') $cv['n'] = mb_substr($nm, 0, 60); $cv['lead'] = 1; $cv['src'] = 'form'; $cv['form'] = mb_substr($form, 0, 80); $cv['lid'] = isset($lead['lid']) ? $lead['lid'] : ''; $cv['fT'] = wb_ms(); if (empty($cv['c0'])) $cv['c0'] = wb_ms(); if (empty($cv['t'])) $cv['t'] = wb_ms(); });
  if (empty($wz['tpl'])) return;
  $name = (string)$wz['tpl']; $lang = isset($wz['lang']) ? (string)$wz['lang'] : 'en'; $ok = false; $nv = 0; $hdr = null;
  foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $name && $t['lang'] === $lang) { $ok = $t['status'] === 'APPROVED';
    foreach ($t['components'] as $cmp) { if (strtoupper($cmp['type']) === 'BODY' && isset($cmp['text']) && preg_match_all('/\{\{(\d+)\}\}/', $cmp['text'], $mm)) $nv = max(array_map('intval', $mm[1]));
      if (strtoupper($cmp['type']) === 'HEADER' && isset($cmp['format']) && strtoupper($cmp['format']) !== 'TEXT') { $tm = jread(wb_dir() . '/tpl-media.json', array()); $hv = !empty($wz['hdr']) ? (string)$wz['hdr'] : (isset($tm[$name . '|' . $lang]) ? (string)$tm[$name . '|' . $lang] : ''); if ($hv !== '') $hdr = array('type' => strtolower($cmp['format']), 'v' => $hv); } } }
  if (!$ok) { wb_conv($p, function (&$cv) use ($name) { $cv['note'] = 'Form message not sent: template "' . $name . '" is not approved yet.'; }); return; }
  $first = trim(preg_replace('/\s.*/u', '', $nm)); $vars = array(); $map = isset($wz['vars']) && is_array($wz['vars']) ? $wz['vars'] : array();
  for ($i = 0; $i < $nv; $i++) { $k = isset($map[$i]) ? (string)$map[$i] : ($i === 0 ? '{{name}}' : ''); $v = '';
    if ($k === '{{name}}') $v = $first !== '' ? $first : 'there'; elseif ($k === '{{form}}') $v = $form; elseif ($k !== '' && isset($d[$k])) $v = (string)$d[$k]; elseif ($k !== '' && strpos($k, '{{') === false) $v = $k;
    $vars[] = $v !== '' ? mb_substr($v, 0, 200) : '-'; }
  wb_deliver($p, 'template', array('name' => $name, 'lang' => $lang, 'body' => $vars, 'hdr' => $hdr), 'system');
}

/* ---------- logged-in actions (wb_*) ---------- */
function wb_private($act, $d, $ME, $IS_SUPER) {
  global $DATA, $BASE;
  /* v228: a workspace account uses its workspace's own WhatsApp; the workspace owner manages it there */
  wb_t(wb_space($ME, $IS_SUPER));
  wb_tick_later();
  $OWN = strpos(wb_t(), 'u-') === 0 || strpos(wb_t(), '-u-') !== false;   /* v238: this person's own WhatsApp (v257: also a client inside a workspace) */
  $IS_ADMIN = wb_t() === '' ? $IS_SUPER : ($OWN || $IS_SUPER || (isset($ME['role']) && $ME['role'] === 'owner'));
  if (!wb_is_team($ME, $IS_ADMIN)) {
    if ($act === 'wb_me') out(array('ok' => true, 'team' => false, 'tenant' => wb_t() !== '', 'noaccess' => true));
    fail('NO_ACCESS: WhatsApp Business is only for the team your admin added.');
  }
  @set_time_limit(120);
  $c = wb_cfg(); $cc = isset($c['cc']) ? $c['cc'] : '91';
  $who = trim(isset($ME['name']) && $ME['name'] !== '' ? $ME['name'] : (isset($ME['email']) ? $ME['email'] : 'Team'));
  $hook = $BASE . '/lb-server.php?wa=hook';
  if (strpos($act, 'wb_flow') === 0) wbf_private($act, $d);   /* v227: chat flows */

  if ($act === 'wb_me') {
    if (empty($c['verify']) || empty($c['tick'])) $c = wb_cfg_mut(function (&$x) { if (empty($x['verify'])) $x['verify'] = 'crecapo-' . bin2hex(random_bytes(10)); if (empty($x['tick'])) $x['tick'] = bin2hex(random_bytes(16)); return $x; });
    /* v239: a saved "key" that is not an AI key (e.g. lbk_…) never works — drop it, so the key from Integrations → AI is used */
    if ($IS_ADMIN && !empty($c['ai_key']) && wb_key_bad(ai_dec($c['ai_key'], $DATA)) !== '') $c = wb_cfg_mut(function (&$x) { unset($x['ai_key']); if (isset($x['ai'])) $x['ai']['last4'] = ''; if (isset($x['ai_err']) && stripos($x['ai_err']['m'], 'key') !== false) unset($x['ai_err']); });
    $shp = ai_platform(); if (!$shp) $shp = lb_ai_shared(wb_t());
    $ai = wb_ai_cfg($c); $hl = jread(wb_dir() . '/hook-last.json', array());
    $o = array('ok' => true, 'team' => true, 'admin' => $IS_ADMIN, 'tenant' => wb_t() !== '' && !$OWN, 'own' => $OWN, 'me' => $who,
      'connected' => !empty($c['tok']) && !empty($c['phone_id']), 'phone_id' => isset($c['phone_id']) ? $c['phone_id'] : '', 'waba_id' => isset($c['waba_id']) ? $c['waba_id'] : '', 'app_id' => isset($c['app_id']) ? $c['app_id'] : '', 'config_id' => isset($c['config_id']) ? $c['config_id'] : '', 'mode' => isset($c['mode']) ? $c['mode'] : '',
      'tpl_count' => count(jread(wb_dir() . '/tpls.json', array())), 'conv_count' => count(wb_convs()), 'unread' => count(array_filter(wb_convs(), function ($x) { return $x['un'] > 0; })),
      'tok_bad' => !empty($c['tok_bad']), 'display' => isset($c['display']) ? $c['display'] : '', 'vname' => isset($c['vname']) ? $c['vname'] : '', 'health' => isset($c['health']) ? $c['health'] : null, 'waba_id' => isset($c['waba_id']) ? (string)$c['waba_id'] : '', 'quality' => isset($c['quality']) ? $c['quality'] : '', 'limit' => isset($c['limit']) ? $c['limit'] : '',
      'tok_tail' => isset($c['tok_tail']) ? $c['tok_tail'] : '', 'has_secret' => !empty($c['app_secret']), 'sub_ok' => !empty($c['sub_ok']), 'cc' => $cc,
      'hook' => $hook, 'verify' => $c['verify'], 'verified_at' => isset($c['verified_at']) ? $c['verified_at'] : 0, 'last_hook' => isset($hl['t']) ? $hl['t'] : 0,
      'ai' => $ai, 'ai_key' => !empty($c['ai_key']) && wb_key_bad(ai_dec($c['ai_key'], $DATA)) === '', 'ai_key_bad' => !empty($c['ai_key']) && wb_key_bad(ai_dec($c['ai_key'], $DATA)) !== '', 'ai_err' => isset($c['ai_err']) ? $c['ai_err'] : null, 'flow_err' => isset($c['flow_err']) ? $c['flow_err'] : null, 'ai_platform' => (bool)$shp, 'ai_shared_prov' => $shp && isset($shp['provider']) ? $shp['provider'] : '', 'drip' => wb_drip_cfg($c), 'alert' => wb_alert_cfg($c), 'alert_last' => isset($c['alert_last']) ? $c['alert_last'] : null);
    $o['fb_host'] = wb_fb_host();   /* v241: where the Facebook login runs (the domain listed in the Meta app) */
    $o['fb_direct'] = !empty($c['fb_direct']);   /* v242: the redirect link is added in Meta → Facebook opens straight away on every domain */
    if ($IS_ADMIN) { $o['team_list'] = isset($c['team']) ? $c['team'] : array(); if (wb_t() === '') { $o['cron'] = $BASE . '/lb-server.php?wa=tick&t=' . $c['tick']; $o['fb_redirect'] = wb_fb_redirect(); } }
    out($o);
  }
  /* v212: the Meta app (one time, super admin): App ID + Embedded Signup Configuration ID + App Secret */
  if ($act === 'wb_app') {
    if (!$IS_SUPER || wb_t() !== '') fail('Only the super admin can set up the Meta app.');
    $aid = preg_replace('/\D/', '', (string)(isset($d['app_id']) ? $d['app_id'] : '')); $cid = preg_replace('/\D/', '', (string)(isset($d['config_id']) ? $d['config_id'] : ''));
    $sec = trim((string)(isset($d['app_secret']) ? $d['app_secret'] : ''));
    if (strlen($aid) < 8) fail('Paste the App ID (Meta → your app → App settings → Basic, at the top).');
    if (strlen($cid) < 8) fail('Paste the Configuration ID (Meta → your app → Facebook Login for Business → Configurations → WhatsApp Embedded Signup).');
    if ($sec !== '' && !preg_match('/^[a-f0-9]{32}$/', $sec)) fail('The App Secret is a 32-letter code from App settings → Basic.');
    if ($sec === '' && empty($c['app_secret'])) fail('Paste the App Secret (App settings → Basic → Show).');
    $secPlain = $sec !== '' ? $sec : ai_dec($c['app_secret'], $DATA);
    list(, $j, $err) = wb_api('GET', $aid . '?fields=id,name', null, $aid . '|' . $secPlain);   /* app token = id|secret — proves both are right */
    if ($err !== '') fail('Meta did not accept this App ID + App Secret: ' . $err);
    wb_cfg_mut(function (&$x) use ($aid, $cid, $sec, $DATA, $j) { $x['app_id'] = $aid; $x['config_id'] = $cid; if ($sec !== '') $x['app_secret'] = ai_enc($sec, $DATA); $x['app_name'] = isset($j['name']) ? $j['name'] : ''; });
    out(array('ok' => true, 'app_name' => isset($j['name']) ? $j['name'] : ''));
  }
  /* v212: Embedded Signup — the Facebook pop-up (with the QR scan for the WhatsApp Business app) gives a one-time code; the server turns it into a token */
  if ($act === 'wb_embed') {
    if (!$IS_ADMIN) fail('Only the admin can connect the WhatsApp number.');
    try { out(wb_embed_do(isset($d['code']) ? $d['code'] : '', isset($d['waba_id']) ? $d['waba_id'] : '', isset($d['phone_id']) ? $d['phone_id'] : '')); } catch (Exception $e) { fail($e->getMessage()); }
  }
  /* v242: the super admin says the redirect link is added in Meta → every account's Connect opens Facebook in one step */
  if ($act === 'wb_fb_direct') {
    if (!$IS_SUPER || wb_t() !== '') fail('Only the super admin can change this.');
    $on = !empty($d['on']); wb_cfg_mut(function (&$x) use ($on) { $x['fb_direct'] = $on; }); out(array('ok' => true, 'on' => $on));
  }
  /* v242: plan messages for one chat until a date */
  if ($act === 'wb_plan') {
    $p = preg_replace('/\D/', '', isset($d['p']) ? (string)$d['p'] : ''); if ($p === '') fail('Pick a chat.');
    if (!empty($d['cancel'])) { $cv = wb_conv($p, function (&$x) { if (!empty($x['plan']) && empty($x['plan']['x'])) $x['plan']['x'] = 'cancelled'; }); out(array('ok' => true, 'conv' => $cv)); }
    $days = (int)(isset($d['days']) ? $d['days'] : 0); if ($days < 2 || $days > 90) fail('Choose 2 to 90 days.');
    $steps = array(); $now = wb_ms();
    foreach (array_slice(isset($d['steps']) && is_array($d['steps']) ? $d['steps'] : array(), 0, 6) as $s2) {
      $tn = preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($s2['tpl']) ? $s2['tpl'] : ''))); $lg = preg_replace('/[^A-Za-z_]/', '', (string)(isset($s2['lang']) ? $s2['lang'] : 'en')) ?: 'en';
      $dd = (float)(isset($s2['d']) ? $s2['d'] : 0); if ($tn === '' || $dd <= 0 || $dd > $days) fail('Each message needs a template and a day inside the plan.');
      $info = wb_tpl_vars($tn, $lg); if (!$info) fail('Template “' . $tn . '” was not found — refresh Templates.'); if (!$info['ok']) fail('Template “' . $tn . '” is not approved by Meta yet.'); if (($info['media'] && !(($th1 = wb_tpl_hdr($tn, $lg)) && $th1['v'] !== '')) || $info['vars'] > 1) fail('Template “' . $tn . '” needs extra details (picture / more variables) — pick a simpler one.');
      $steps[] = array('d' => round($dd, 2), 'at' => $now + (int)round($dd * 864e5), 'tpl' => $tn, 'lang' => $lg, 'v' => $info['vars']);
    }
    if (!$steps) fail('Pick at least one approved template.');
    usort($steps, function ($a, $b) { return $a['at'] - $b['at']; });
    $plan = array('made' => $now, 'until' => $now + $days * 864e5, 'days' => $days, 'stop' => !empty($d['stop']), 'note' => mb_substr(trim((string)(isset($d['note']) ? $d['note'] : '')), 0, 120), 'steps' => $steps, 'x' => '');
    $cv = wb_conv($p, function (&$x) use ($plan) { $x['plan'] = $plan; });
    out(array('ok' => true, 'conv' => $cv));
  }
  /* v232: "Connect with Facebook" in a new tab — the tab comes back to lb-server.php?wa=fb with the code (no pop-up that can get lost) */
  if ($act === 'wb_fb_link') {
    if (!$IS_ADMIN) fail('Only the admin can connect the WhatsApp number.');
    if (empty($c['app_id']) || empty($c['config_id']) || empty($c['app_secret'])) fail('The Meta app is not set up yet.');
    $st = bin2hex(random_bytes(16)); $t = wb_t(); $scan = !empty($d['scan']);
    jmutate($DATA . '/wab-fbstate.json', array(), function (&$a) use ($st, $t, $scan) { foreach ($a as $k => $x) if ($x['exp'] < time()) unset($a[$k]); $a[$st] = array('t' => $t, 'scan' => $scan ? 1 : 0, 'exp' => time() + 1800); });
    if (!empty($d['js'])) out(array('ok' => true, 'url' => wb_fb_host() . '/lb-server.php?wa=fbjs&s=' . $st));   /* v241 */
    $ex = $scan ? array('setup' => new stdClass(), 'featureType' => 'whatsapp_business_app_onboarding', 'sessionInfoVersion' => '3') : array('setup' => new stdClass(), 'sessionInfoVersion' => '3');
    $url = 'https://www.facebook.com/v21.0/dialog/oauth?' . http_build_query(array('client_id' => $c['app_id'], 'config_id' => $c['config_id'], 'response_type' => 'code', 'override_default_response_type' => 'true', 'redirect_uri' => wb_fb_redirect(), 'state' => $st, 'extras' => json_encode($ex)));
    out(array('ok' => true, 'url' => $url, 'redirect' => wb_fb_redirect()));
  }
  /* v212: quick test — Meta's ready-made "hello_world" template to your own phone */
  if ($act === 'wb_test') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); if ($p === '') fail('Enter your WhatsApp number.');
    $own = false; foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === 'hello_world' && $t['status'] === 'APPROVED') $own = $t['lang'];
    list($w, $err) = wb_deliver($p, 'template', array('name' => 'hello_world', 'lang' => $own ? $own : 'en_US', 'body' => array()), $who);
    if ($err !== '') fail($err);
    out(array('ok' => true));
  }
  if ($act === 'wb_connect') {
    if (!$IS_ADMIN) fail('Only the admin can connect or change the WhatsApp number.');
    if (wb_t() !== '' && empty($d['remove'])) fail('Use the green "Connect with Facebook" button — manual connection is only for the main account.');
    if (!empty($d['remove'])) { wb_cfg_mut(function (&$x) { unset($x['tok'], $x['tok_tail'], $x['sub_ok']); }); out(array('ok' => true)); }
    $pid = preg_replace('/\D/', '', (string)(isset($d['phone_id']) ? $d['phone_id'] : '')); $wid = preg_replace('/\D/', '', (string)(isset($d['waba_id']) ? $d['waba_id'] : '')); $aid = preg_replace('/\D/', '', (string)(isset($d['app_id']) ? $d['app_id'] : ''));
    if (strlen($pid) < 8) fail('Paste the Phone number ID (a long number from Meta → WhatsApp → API Setup).');
    if (strlen($wid) < 8) fail('Paste the WhatsApp Business Account ID.');
    $tok = trim((string)(isset($d['token']) ? $d['token'] : '')); if ($tok === '') $tok = wb_tok($c); if (strlen($tok) < 30) fail('Paste the permanent access token (System User token).');
    $sec = trim((string)(isset($d['app_secret']) ? $d['app_secret'] : ''));
    if ($sec !== '' && !preg_match('/^[a-f0-9]{32}$/', $sec)) fail('The App Secret is a 32-letter code from Meta → App settings → Basic.');
    if ($sec === '' && empty($c['app_secret'])) fail('Paste the App Secret (Meta → App settings → Basic) — it proves messages really come from Meta.');
    list(, $j, $err) = wb_api('GET', $pid . '?fields=display_phone_number,verified_name,quality_rating,messaging_limit_tier,name_status', null, $tok);
    if ($err !== '') fail('Meta did not accept these details: ' . $err);
    $j['messaging_limit_tier'] = wb_limit($pid, isset($j['messaging_limit_tier']) ? $j['messaging_limit_tier'] : '', $tok);
    list(, , $serr) = wb_api('POST', $wid . '/subscribed_apps', array(), $tok);   /* without this Meta never sends incoming messages */
    $c = wb_cfg_mut(function (&$x) use ($pid, $wid, $aid, $tok, $sec, $j, $serr, $DATA, $d) {
      if (!empty($GLOBALS['ME']['email'])) $x['by'] = strtolower((string)$GLOBALS['ME']['email']);   /* v257: who connected this number */
      $x['phone_id'] = $pid; $x['waba_id'] = $wid; $x['app_id'] = $aid; $x['tok'] = ai_enc($tok, $DATA); $x['tok_tail'] = substr($tok, -4);
      if ($sec !== '') $x['app_secret'] = ai_enc($sec, $DATA);
      $x['display'] = isset($j['display_phone_number']) ? $j['display_phone_number'] : ''; $x['vname'] = isset($j['verified_name']) ? $j['verified_name'] : '';
      $x['quality'] = isset($j['quality_rating']) ? $j['quality_rating'] : ''; $x['limit'] = isset($j['messaging_limit_tier']) ? $j['messaging_limit_tier'] : '';
      $x['sub_ok'] = $serr === ''; $x['connected_at'] = time();
      if (isset($d['cc']) && preg_match('/^\d{1,4}$/', (string)$d['cc'])) $x['cc'] = (string)$d['cc'];
      return $x;
    });
    wb_map_set($pid, $wid);
    out(array('ok' => true, 'display' => $c['display'], 'vname' => $c['vname'], 'sub_ok' => $c['sub_ok'], 'sub_err' => $serr));
  }
  /* v251: read name, quality and daily limit from Meta (the dashboard calls this; at most once every 10 minutes unless forced) */
  if ($act === 'wb_refresh') {
    if (empty($c['phone_id'])) fail('WhatsApp is not connected.');
    if (empty($d['force']) && !empty($c['synced_at']) && time() - (int)$c['synced_at'] < 600) out(array('ok' => true, 'cached' => true, 'quality' => isset($c['quality']) ? $c['quality'] : '', 'limit' => isset($c['limit']) ? $c['limit'] : '', 'synced_at' => (int)$c['synced_at']));
    list($c, $err) = wb_sync_meta($c); if ($err !== '') fail($err);
    out(array('ok' => true, 'quality' => isset($c['quality']) ? $c['quality'] : '', 'limit' => isset($c['limit']) ? $c['limit'] : '', 'display' => isset($c['display']) ? $c['display'] : '', 'vname' => isset($c['vname']) ? $c['vname'] : '', 'synced_at' => time()));
  }
  /* v251: change the number — every number in this WhatsApp Business account, and switching to one of them */
  if ($act === 'wb_phones') {
    if (empty($c['waba_id'])) fail('WhatsApp is not connected.');
    list(, $j, $err) = wb_api('GET', $c['waba_id'] . '/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,platform_type,status'); if ($err !== '') fail($err);
    $o = array(); foreach (isset($j['data']) ? $j['data'] : array() as $n) $o[] = array('id' => (string)$n['id'], 'num' => isset($n['display_phone_number']) ? $n['display_phone_number'] : '', 'name' => isset($n['verified_name']) ? $n['verified_name'] : '', 'q' => isset($n['quality_rating']) ? $n['quality_rating'] : '', 'cloud' => isset($n['platform_type']) && $n['platform_type'] === 'CLOUD_API', 'on' => (string)$n['id'] === (string)$c['phone_id']);
    out(array('ok' => true, 'phones' => $o));
  }
  if ($act === 'wb_phone_pick') {
    if (!$IS_ADMIN) fail('Only the admin can change the number.');
    $id = preg_replace('/\D/', '', (string)(isset($d['id']) ? $d['id'] : '')); if ($id === '' || empty($c['waba_id'])) fail('Pick a number.');
    list(, $j, $err) = wb_api('GET', $c['waba_id'] . '/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,messaging_limit_tier,platform_type'); if ($err !== '') fail($err);
    $ph = null; foreach (isset($j['data']) ? $j['data'] : array() as $n) if ((string)$n['id'] === $id) $ph = $n; if (!$ph) fail('That number is not in your WhatsApp account.');
    if (!isset($ph['platform_type']) || $ph['platform_type'] !== 'CLOUD_API') { $pin = isset($c['pin']) ? ai_dec($c['pin'], $DATA) : ''; if ($pin === '') $pin = (string)random_int(100000, 999999); list(, , $rerr) = wb_api('POST', $id . '/register', array('messaging_product' => 'whatsapp', 'pin' => $pin)); if ($rerr !== '') fail('Meta did not switch the number on: ' . $rerr); }
    $ph['messaging_limit_tier'] = wb_limit($id, isset($ph['messaging_limit_tier']) ? $ph['messaging_limit_tier'] : '');
    $c = wb_cfg_mut(function (&$x) use ($ph, $id) { $x['phone_id'] = $id; $x['display'] = isset($ph['display_phone_number']) ? $ph['display_phone_number'] : ''; $x['vname'] = isset($ph['verified_name']) ? $ph['verified_name'] : ''; $x['quality'] = isset($ph['quality_rating']) ? $ph['quality_rating'] : ''; $x['limit'] = isset($ph['messaging_limit_tier']) ? $ph['messaging_limit_tier'] : ''; $x['synced_at'] = time(); return $x; });
    wb_map_set($id, $c['waba_id']);
    out(array('ok' => true, 'display' => $c['display']));
  }
  /* v251: the customer sees "typing…" while someone on your team types a reply (Meta shows it for up to 25 s or until we send) */
  /* v271: "Write with AI" in the follow-up editor — writes (or improves) one message for the plan */
  /* v272: learn from the chats — your team's own answers become suggested questions & answers for the AI Chat Buddy */
  if ($act === 'wb_ai_learn') {
    $skip = array('ai', 'flow', 'follow-up', 'fu-test', 'ai-followup', 'campaign', 'system'); $txt = ''; $n = 0;
    $convs = wb_convs(); uasort($convs, function ($a, $b) { return (int)$b['t'] - (int)$a['t']; });
    foreach ($convs as $p => $cv) { if ($n >= 30 || mb_strlen($txt) > 14000) break; $ms = array_slice(wb_msgs($p), -30); $team = false;
      foreach ($ms as $m) if ($m['d'] === 'out' && !in_array(isset($m['by']) ? (string)$m['by'] : '', $skip, true) && !empty($m['tx'])) { $team = true; break; }
      if (!$team) continue; $n++; $txt .= "\n--- chat " . $n . "\n";
      foreach ($ms as $m) { $t = trim(preg_replace('/\s+/', ' ', (string)(isset($m['tx']) ? $m['tx'] : ''))); if ($t === '') continue; $by = isset($m['by']) ? (string)$m['by'] : ''; if ($m['d'] === 'out' && in_array($by, $skip, true)) continue; $txt .= ($m['d'] === 'in' ? 'Customer: ' : 'Team: ') . mb_substr($t, 0, 300) . "\n"; } }
    if ($n === 0) out(array('ok' => true, 'faqs' => array()));
    $have = array(); foreach (isset($d['have']) && is_array($d['have']) ? array_slice($d['have'], 0, 60) : array() as $q) $have[] = '- ' . mb_substr((string)$q, 0, 120);
    $sys = "You read WhatsApp chats between a business's TEAM and customers and write FAQ entries for the business's AI assistant. Reply with ONLY JSON: {\"faqs\":[{\"q\":\"question a customer would ask\",\"a\":\"the business's answer, based ONLY on what the team actually said\"}]}. Rules: max 8 entries; only general facts about the business (prices, timings, services, process, offers, links) — never personal details of a customer; skip anything the team did not clearly answer; short answers (1-3 sentences) in the language the team used; no duplicates of the existing questions.";
    try { $o = (string)wb_ai_text($sys, ($have ? "Existing questions:\n" . implode("\n", $have) . "\n\n" : '') . "Chats:" . $txt, 2500); } catch (Throwable $e) { fail(wb_ai_why($e->getMessage())); }
    if (trim($o) === '') fail('No AI key yet — add one at the top (AI key).');
    $j = json_decode(preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($o)), true); if (!is_array($j) && preg_match('/\{[\s\S]*\}/', $o, $m)) $j = json_decode($m[0], true);
    $l = array(); foreach (isset($j['faqs']) && is_array($j['faqs']) ? $j['faqs'] : array() as $f) { $q = mb_substr(trim((string)(isset($f['q']) ? $f['q'] : '')), 0, 200); $a = mb_substr(trim((string)(isset($f['a']) ? $f['a'] : '')), 0, 600); if ($q !== '' && $a !== '') $l[] = array('q' => $q, 'a' => $a); if (count($l) >= 8) break; }
    out(array('ok' => true, 'faqs' => $l));
  }
  if ($act === 'wb_fu_draft') {
    $ai = isset($c['ai']) ? $c['ai'] + wb_ai_defaults() : wb_ai_defaults(); $tx = mb_substr(trim((string)(isset($d['text']) ? $d['text'] : '')), 0, 2000); $ti = mb_substr(trim((string)(isset($d['title']) ? $d['title'] : '')), 0, 80);
    $sys = 'You write WhatsApp follow-up messages for ' . ($ai['biz'] !== '' ? $ai['biz'] : 'a business') . '. About the business: ' . mb_substr((string)$ai['about'], 0, 1500)
      . "\nRules: 2-4 short lines, warm and natural like a real person, start with Hi {{name}} (keep {{name}} exactly), one clear next step, 1-2 emojis at most, no fake facts or prices that are not in the business info. Reply with ONLY the message.";
    $usr = ($tx !== '' ? "Improve this message (keep its meaning and language):\n" . $tx : 'Write a follow-up message' . ($ti !== '' ? ' called "' . $ti . '"' : '') . '.') . (isset($d['kind']) && $d['kind'] === 'win' ? "\nIt goes within 24 hours of their last message." : '');
    try { $o = trim(wb_ai_text($sys, $usr, 500)); } catch (Throwable $e) { fail(wb_ai_why($e->getMessage())); }
    if ($o === '') fail('No AI key yet — add one in AI Chat Buddy → AI key.');
    out(array('ok' => true, 'text' => mb_substr(trim(preg_replace('/^["“]|["”]$/u', '', $o)), 0, 2000)));
  }
  if ($act === 'wb_typing') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', ''); $mid = '';
    foreach (array_reverse(array_slice(wb_msgs($p), -30)) as $m) if ($m['d'] === 'in' && !empty($m['w'])) { $mid = $m['w']; if (isset($m['ts']) && wb_ms() - $m['ts'] > 23.5 * 3600e3) $mid = ''; break; }
    if ($mid !== '' && !empty($c['phone_id'])) wb_api('POST', $c['phone_id'] . '/messages', array('messaging_product' => 'whatsapp', 'status' => 'read', 'message_id' => $mid, 'typing_indicator' => array('type' => 'text')));
    out(array('ok' => true, 'sent' => $mid !== ''));
  }
  if ($act === 'wb_cc') { if (!$IS_ADMIN) fail('Only the admin can change this.'); $v = preg_replace('/\D/', '', (string)(isset($d['cc']) ? $d['cc'] : '')); if ($v === '' || strlen($v) > 4) fail('Country code: 1 to 4 digits, e.g. 91'); wb_cfg_mut(function (&$x) use ($v) { $x['cc'] = $v; }); out(array('ok' => true)); }
  if ($act === 'wb_team') {
    if (!$IS_ADMIN) fail('Only the admin can change who uses WhatsApp.');
    $l = array(); foreach (isset($d['emails']) && is_array($d['emails']) ? $d['emails'] : array() as $e) { $e = strtolower(trim((string)$e)); if (filter_var($e, FILTER_VALIDATE_EMAIL)) $l[] = $e; }
    wb_cfg_mut(function (&$x) use ($l) { $x['team'] = array_values(array_unique($l)); }); out(array('ok' => true, 'team_list' => array_values(array_unique($l))));
  }

  /* ----- inbox ----- */
  if ($act === 'wb_poll') {
    $since = (int)(isset($d['since']) ? $d['since'] : 0); $open = wb_phone(isset($d['open']) ? $d['open'] : '', '');
    $all = wb_convs(); $out = array(); $now = wb_ms();
    /* v265: chats from before lead numbers get theirs once (oldest chat first) */
    if ($since === 0) { $fix = array(); foreach ($all as $p => $cv) if ($cv['dir'] === 'out' && empty($cv['lst']) && count($fix) < 150) { $ms = wb_msgs($p); $lm = end($ms); if ($lm && $lm['d'] === 'out') $fix[(string)$p] = array(isset($lm['w']) ? $lm['w'] : '', isset($lm['st']) ? $lm['st'] : 'sent'); }
      if ($fix) $all = jmutate(wb_dir() . '/convs.json', array(), function (&$a) use ($fix) { foreach ($fix as $p => $x) if (isset($a[$p]) && empty($a[$p]['lst'])) { $a[$p]['lw'] = $x[0]; $a[$p]['lst'] = $x[1]; } return $a; }); }
    if ($since === 0) { $miss = array(); foreach ($all as $p => $cv) if (empty($cv['no']) && ((int)$cv['lastIn'] > 0 || !empty($cv['lead']))) $miss[$p] = isset($cv['c0']) && $cv['c0'] ? (float)$cv['c0'] : (float)$cv['t'];
      if ($miss) { asort($miss); $key = wb_t() === '' ? 'root' : wb_t(); $nos = array(); foreach (array_slice(array_keys($miss), 0, 3000) as $p) $nos[(string)$p] = lb_lead_no($key, array('p:' . substr((string)$p, -10)));
        $all = jmutate(wb_dir() . '/convs.json', array(), function (&$a) use ($nos) { foreach ($nos as $p => $no) if ($no && isset($a[$p]) && empty($a[$p]['no'])) $a[$p]['no'] = $no; return $a; }); } }
    foreach ($all as $p => $cv) if ($cv['u'] > $since) $out[] = $cv;
    usort($out, function ($a, $b) { return $b['t'] - $a['t']; }); if ($since === 0) $out = array_slice($out, 0, 3000);
    $r = array('ok' => true, 'now' => $now, 'convs' => $out);
    if ($open !== '') { clearstatcache(); $mf = wb_mfile($open); if ($since === 0 || !empty($d['full']) || (file_exists($mf) && filemtime($mf) * 1000 >= $since - 2000)) $r['msgs'] = array_slice(wb_msgs($open), -500); }
    if (!empty($d['stats'])) { $s = jread(wb_dir() . '/stats.json', array()); $r['stats'] = $s; $r['total'] = count($all); }
    $hasRun = false; foreach (jread(wb_dir() . '/camps.json', array()) as $m) if (in_array($m['st'], array('running', 'scheduled'), true)) $hasRun = true;
    $r['running'] = $hasRun;
    out($r);
  }
  /* v213: numbers for the WhatsApp dashboard (rings, hot / warm / cold chats) */
  if ($act === 'wb_dash') {
    $all = array_filter(wb_convs(), function ($c) { return (int)$c['cnt'] > 0; }); $now = wb_ms(); $D = 864e5; $st = jread(wb_dir() . '/stats.json', array());   /* v232: a number you only added (no message yet) is not a conversation */
    $sum = function ($from, $to, $keys) use ($st) { $n = 0; for ($i = $from; $i < $to; $i++) { $d = gmdate('Y-m-d', time() - $i * 86400); foreach ($keys as $k) $n += isset($st[$d][$k]) ? $st[$d][$k] : 0; } return $n; };
    $tr = function ($a, $b) { return $b > 0 ? round(($a - $b) * 100 / $b, 1) : ($a > 0 ? 100 : 0); };
    $o = array('total' => count($all), 'answered' => 0, 'active' => 0, 'active7' => 0, 'activeP' => 0, 'ai' => 0, 'new7' => 0, 'newP' => 0, 'unread' => 0, 'hot' => 0, 'warm' => 0, 'cold' => 0);
    $intent = '/price|pricing|cost|rate|fee|demo|buy|book|interested|join|register|enrol|enroll|payment|pay|kitna|kab|chahiye|details|call me|link|plan|offer|discount/i';
    foreach ($all as $c) {
      $age = $c['lastIn'] ? $now - $c['lastIn'] : INF; $born = isset($c['c0']) ? $c['c0'] : $c['t'];
      if ($c['dir'] === 'out') $o['answered']++;
      if ($age < 30 * $D) $o['active']++; if ($age < 7 * $D) $o['active7']++; elseif ($age < 14 * $D) $o['activeP']++;
      if (!empty($c['aiAny']) || (int)$c['aiN'] > 0) $o['ai']++;
      if ($now - $born < 7 * $D) $o['new7']++; elseif ($now - $born < 14 * $D) $o['newP']++;
      if ($c['un'] > 0) $o['unread']++;
      $sco = wb_score_of($c, $now); $tp = wb_n2t($sco[0]); $o[$tp]++;   /* v244: the 1-10 score */
    }
    $o['msgs'] = $sum(0, 30, array('in', 'out')); $o['msgsT'] = $tr($sum(0, 7, array('in', 'out')), $sum(7, 14, array('in', 'out')));
    $o['out30'] = $sum(0, 30, array('out')); $o['read30'] = $sum(0, 30, array('read'));
    $o['convT'] = $tr($o['new7'], $o['newP']); $o['activeT'] = $tr($o['active7'], $o['activeP']); $o['aiT'] = $tr($sum(0, 7, array('ai')), $sum(7, 14, array('ai')));
    $hl = jread(wb_dir() . '/hook-last.json', array()); $o['synced'] = isset($hl['t']) ? (int)$hl['t'] : 0;
    $cf = wb_cfg(); $o['synced'] = max($o['synced'], isset($cf['connected_at']) ? (int)$cf['connected_at'] : 0);
    out(array('ok' => true, 'd' => $o));
  }
  if ($act === 'wb_tick') { out(array('ok' => true, 'sent' => wb_tick(8))); }
  /* v236: a file for a flow step (picture, video, PDF, audio) is kept on this server with a public https link WhatsApp can fetch */
  if ($act === 'wb_file_put') {
    global $SITES;
    $u = isset($d['data']) ? (string)$d['data'] : ''; $okT = array('image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'video/mp4' => 'mp4', 'video/3gpp' => '3gp', 'application/pdf' => 'pdf', 'audio/mpeg' => 'mp3', 'audio/ogg' => 'ogg', 'audio/mp4' => 'm4a', 'audio/aac' => 'aac');
    if (!preg_match('#^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=]+)$#i', $u, $m) || !isset($okT[strtolower($m[1])])) fail('Use a JPG or PNG picture, an MP4 video, a PDF or an MP3 / OGG audio file.');
    $bin = base64_decode($m[2], true); if ($bin === false || $bin === '') fail('Could not read the file.');
    $max = strpos($m[1], 'image/') === 0 ? 5 : 16; if (strlen($bin) > $max * 1048576) fail('WhatsApp allows up to ' . $max . ' MB for this kind of file.');
    if (strpos($m[1], 'image/') === 0 && function_exists('getimagesizefromstring') && @getimagesizefromstring($bin) === false) fail('This is not a picture.');
    $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $dir = $SITES . '/_u/' . $sub; if (!is_dir($dir)) @mkdir($dir, 0755, true);
    if (strtolower($m[1]) === 'image/webp' && function_exists('imagecreatefromstring')) { $im = @imagecreatefromstring($bin); if ($im) { ob_start(); imagejpeg($im, null, 90); $bin = (string)ob_get_clean(); imagedestroy($im); $m[1] = 'image/jpeg'; } }   /* v264: WhatsApp takes JPG / PNG only */
    $name = substr(sha1($bin), 0, 24) . '.' . $okT[strtolower($m[1])];
    if (!file_exists($dir . '/' . $name) && @file_put_contents($dir . '/' . $name, $bin) === false) fail('Could not save the file on the server.');
    out(array('ok' => true, 'url' => $BASE . '/sites/_u/' . $sub . '/' . $name));
  }
  /* v232: delete a chat completely (its messages too) — it stops counting everywhere */
  if ($act === 'wb_conv_del') {
    $p = preg_replace('/\D/', '', (string)(isset($d['p']) ? $d['p'] : '')); if ($p === '') fail('Choose a chat.');
    jmutate(wb_dir() . '/convs.json', array(), function (&$all) use ($p) { unset($all[$p]); });
    @unlink(wb_mfile($p));
    out(array('ok' => true));
  }
  if ($act === 'wb_read') {
    $p = wb_phone($d['p'], ''); $lastIn = '';
    foreach (array_reverse(array_slice(wb_msgs($p), -50)) as $m) if ($m['d'] === 'in' && !empty($m['w'])) { $lastIn = $m['w']; break; }
    wb_conv($p, function (&$cv) { $cv['un'] = 0; });
    if ($lastIn !== '' && !empty($c['phone_id'])) wb_api('POST', $c['phone_id'] . '/messages', array('messaging_product' => 'whatsapp', 'status' => 'read', 'message_id' => $lastIn));   /* blue ticks for the customer */
    out(array('ok' => true));
  }
  if ($act === 'wb_conv') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); if ($p === '') fail('Enter a valid WhatsApp number with country code.');
    $set = isset($d['set']) && is_array($d['set']) ? $d['set'] : array();
    $cv = wb_conv($p, function (&$cv) use ($set, $who) {
      if (array_key_exists('ai', $set)) { $cv['ai'] = (bool)$set['ai']; $cv['aiHand'] = $set['ai'] ? 1 : 0; if ($set['ai']) { $cv['human'] = false; $cv['hand'] = false; $cv['aiN'] = 0; } }
      if (!empty($set['take'])) { $cv['human'] = true; $cv['ai'] = false; $cv['hand'] = false; $cv['agent'] = $who; }
      if (array_key_exists('release', $set)) { $cv['human'] = false; $cv['agent'] = ''; }
      if (isset($set['n'])) { $cv['n'] = mb_substr(trim((string)$set['n']), 0, 60); $cv['nAuto'] = false; }
      if (isset($set['opt']) && in_array($set['opt'], array('in', 'out', ''), true)) $cv['opt'] = $set['opt'];
      if (isset($set['note'])) $cv['note'] = mb_substr((string)$set['note'], 0, 2000);
      if (isset($set['star'])) $cv['star'] = (bool)$set['star'];
      if (isset($set['done'])) $cv['done'] = (bool)$set['done'];
      if (!empty($set['leadSaved'])) $cv['leadSaved'] = time();
      if (isset($set['sc'])) { $n = max(1, min(10, (int)$set['sc'])); $set['temp'] = wb_n2t($n); $cv['sc'] = $n; } elseif (isset($set['temp'])) $cv['sc'] = $set['temp'] === '' ? 0 : array('hot' => 9, 'warm' => 5, 'cold' => 2)[$set['temp']];
      if (isset($set['temp']) && in_array($set['temp'], array('hot', 'warm', 'cold', ''), true)) { $cv['temp'] = $set['temp']; $cv['tempWhy'] = $set['temp'] === '' ? '' : 'Set by ' . $who; $cv['tempBy'] = 'team'; $cv['tempT'] = time(); }
      if (isset($set['fu'])) { if ($set['fu'] === 'start') $cv['fu'] = array('a' => wb_ms(), 'i' => 0, 'x' => '', 'n' => isset($cv['fu']['n']) ? (int)$cv['fu']['n'] : 0); elseif ($set['fu'] === 'stop' && !empty($cv['fu'])) $cv['fu']['x'] = 'stopped'; }
    });
    out(array('ok' => true, 'conv' => $cv));
  }
  if ($act === 'wb_send') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); if ($p === '') fail('Enter a valid WhatsApp number with country code.');
    $all = wb_convs(); $cv = isset($all[$p]) ? $all[$p] : wb_conv_new($p);
    $open = $cv['lastIn'] > 0 && (wb_ms() - $cv['lastIn']) < 24 * 3600 * 1000;
    if (!empty($d['tpl'])) {
      if ($cv['opt'] === 'out') fail('This customer opted out (sent STOP). Don\'t message them unless they write to you again.');
      $t = $d['tpl']; $ok = false; foreach (jread(wb_dir() . '/tpls.json', array()) as $x) if ($x['name'] === $t['name'] && $x['lang'] === $t['lang'] && $x['status'] === 'APPROVED') $ok = true;
      if (!$ok) fail('Only templates approved by Meta can be sent.');
      $body = array(); foreach (isset($t['body']) && is_array($t['body']) ? $t['body'] : array() as $v) $body[] = mb_substr((string)$v, 0, 1000);
      list($w, $err, $m) = wb_deliver($p, 'template', array('name' => $t['name'], 'lang' => $t['lang'], 'body' => $body, 'hdr' => isset($t['hdr']) ? $t['hdr'] : null, 'btn' => isset($t['btn']) ? (string)$t['btn'] : null), $who);
    } else {
      if (!$open) fail('WINDOW: More than 24 hours since this customer last wrote (or they never wrote). WhatsApp only allows an approved template now — click "Use template".');
      if (!empty($d['media'])) {
        $md = $d['media']; $mime = (string)$md['mime']; $name = preg_replace('/[^\w. -]/u', '', (string)$md['name']) ?: 'file';
        $bytes = base64_decode(preg_replace('/[^A-Za-z0-9+\/=]/', '', (string)$md['b64'])); if ($bytes === '' || strlen($bytes) > 16000000) fail('The file must be under 16 MB.');
        $mime = strtolower(preg_replace('/;.*$/', '', $mime));
        /* v270: a voice note recorded in the browser (webm) → WhatsApp voice format (ogg/opus) */
        if ($mime === 'audio/webm' || $mime === 'video/webm') {
          $ff = trim((string)@shell_exec('command -v ffmpeg 2>/dev/null'));
          if ($ff === '') fail('Voice notes need ffmpeg on the server once: sudo apt install -y ffmpeg');
          $i = tempnam(sys_get_temp_dir(), 'vin'); $o = $i . '.ogg'; file_put_contents($i, $bytes);
          @shell_exec(escapeshellarg($ff) . ' -y -loglevel error -i ' . escapeshellarg($i) . ' -vn -c:a libopus -b:a 32k -ar 48000 -ac 1 ' . escapeshellarg($o) . ' 2>&1');
          $nb = is_file($o) ? (string)file_get_contents($o) : ''; @unlink($i); @unlink($o);
          if ($nb === '') fail('Could not convert the voice note. Try again.');
          $bytes = $nb; $mime = 'audio/ogg'; $name = 'voice.ogg';
        }
        $type = preg_match('#^image/(jpeg|png)$#', $mime) ? 'image' : (preg_match('#^video/(mp4|3gpp)$#', $mime) ? 'video' : (preg_match('#^audio/#', $mime) ? 'audio' : 'document'));
        if ($type === 'audio') $d['text'] = '';   /* WhatsApp: no caption on voice notes */
        list($mid, $err) = wb_upload_media($c, $bytes, $mime, $name); if ($err !== '') fail($err);
        $local = wb_id(); file_put_contents(wb_dir() . '/media/' . $local . '.bin', $bytes); file_put_contents(wb_dir() . '/media/' . $local . '.mime', $mime);
        list($w, $err, $m) = wb_deliver($p, 'media', array('type' => $type, 'mid' => $mid, 'cap' => mb_substr(trim((string)(isset($d['text']) ? $d['text'] : '')), 0, 1000), 'mime' => $mime, 'name' => $name, 'local' => $local), $who);
      } else {
        $text = trim((string)(isset($d['text']) ? $d['text'] : '')); if ($text === '') fail('Type a message.');
        list($w, $err, $m) = wb_deliver($p, 'text', array('text' => mb_substr($text, 0, 4096)), $who);
      }
    }
    if ($err !== '') fail($err);
    out(array('ok' => true, 'msg' => $m));
  }
  if ($act === 'wb_media') {
    $id = (string)(isset($d['id']) ? $d['id'] : ''); $local = (string)(isset($d['local']) ? $d['local'] : '');
    if ($local !== '' && preg_match('/^[a-f0-9]{12}$/', $local) && file_exists(wb_dir() . '/media/' . $local . '.bin')) out(array('ok' => true, 'mime' => (string)@file_get_contents(wb_dir() . '/media/' . $local . '.mime'), 'b64' => base64_encode(file_get_contents(wb_dir() . '/media/' . $local . '.bin'))));
    if (!preg_match('/^\d{5,30}$/', $id)) fail('Bad media');
    $cf = wb_dir() . '/media/m' . $id; if (file_exists($cf . '.bin')) out(array('ok' => true, 'mime' => (string)@file_get_contents($cf . '.mime'), 'b64' => base64_encode(file_get_contents($cf . '.bin'))));
    list(, $j, $err) = wb_api('GET', $id); if ($err !== '') fail('This file is no longer on Meta (they keep files about 30 days). ' . $err);
    list(, $b, $err) = wb_api('GET', $j['url'], null, null, true); if ($err !== '') fail($err);
    file_put_contents($cf . '.bin', $b['bytes']); file_put_contents($cf . '.mime', isset($j['mime_type']) ? $j['mime_type'] : $b['mime']);
    out(array('ok' => true, 'mime' => isset($j['mime_type']) ? $j['mime_type'] : $b['mime'], 'b64' => base64_encode($b['bytes'])));
  }

  /* ----- templates ----- */
  if ($act === 'wb_tpls') {
    if (!empty($d['sync'])) {
      if (empty($c['waba_id'])) fail('Connect WhatsApp first.');
      $list = array(); $url = $c['waba_id'] . '/message_templates?fields=id,name,language,status,category,components,rejected_reason,quality_score&limit=200';
      for ($i = 0; $i < 15 && $url; $i++) { list(, $j, $err) = wb_api('GET', $url); if ($err !== '') fail($err); foreach (isset($j['data']) ? $j['data'] : array() as $t) $list[] = wb_tpl_norm($t); $url = isset($j['paging']['next']) ? $j['paging']['next'] : ''; }
      jmutate(wb_dir() . '/tpls.json', array(), function (&$ts) use ($list) { $drafts = array_values(array_filter($ts, function ($t) { return !empty($t['local']); })); $ts = array_merge($drafts, $list); });
    }
    /* v247: templates with a picture / video / PDF header carry the sample's https link (hurl) — campaigns use it by default */
    $tl = jread(wb_dir() . '/tpls.json', array()); $tm = jread(wb_dir() . '/tpl-media.json', array());
    foreach ($tl as $i => $t) { $k = (isset($t['name']) ? $t['name'] : '') . '|' . (isset($t['lang']) ? $t['lang'] : ''); if (isset($tm[$k])) $tl[$i]['hurl'] = $tm[$k]; elseif (empty($t['local']) && !empty($t['components'])) foreach ($t['components'] as $cmp) if (strtoupper($cmp['type']) === 'HEADER' && isset($cmp['example']['header_handle'][0]) && preg_match('#^https://#', (string)$cmp['example']['header_handle'][0])) $tl[$i]['hurl'] = (string)$cmp['example']['header_handle'][0]; }
    out(array('ok' => true, 'tpls' => $tl));
  }
  if ($act === 'wb_tpl_save') {
    $t = isset($d['tpl']) && is_array($d['tpl']) ? $d['tpl'] : array();
    $name = strtolower(trim((string)(isset($t['name']) ? $t['name'] : ''))); $name = preg_replace('/[^a-z0-9_]/', '_', $name);
    if (!preg_match('/^[a-z0-9_]{1,512}$/', $name) || trim($name, '_') === '') fail('Template name: only small letters, numbers and _ (e.g. webinar_reminder).');
    $lang = preg_replace('/[^A-Za-z_]/', '', (string)(isset($t['lang']) ? $t['lang'] : 'en')) ?: 'en';
    list($cat, $cs) = wb_tpl_build($t, $c);
    /* v247: keep a public copy of the header sample on this server, so campaigns can send it without asking for a link */
    if (!empty($t['header']['b64']) && in_array(isset($t['header']['type']) ? $t['header']['type'] : '', array('image', 'video', 'document'), true)) {
      global $SITES; $bin = base64_decode(preg_replace('#^data:[^,]*,#', '', (string)$t['header']['b64']), true);
      $ext = array('image/jpeg' => 'jpg', 'image/png' => 'png', 'video/mp4' => 'mp4', 'application/pdf' => 'pdf'); $mi = strtolower(isset($t['header']['mime']) ? (string)$t['header']['mime'] : '');
      if ($bin !== false && $bin !== '' && isset($ext[$mi]) && strlen($bin) <= 16 * 1048576 && !empty($SITES)) {
        $sub = substr(hash('sha256', 'img:' . $ME['uid']), 0, 16); $dir = $SITES . '/_u/' . $sub; if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $fn = substr(sha1($bin), 0, 24) . '.' . $ext[$mi];
        if (file_exists($dir . '/' . $fn) || @file_put_contents($dir . '/' . $fn, $bin) !== false) { $hu = $BASE . '/sites/_u/' . $sub . '/' . $fn; jmutate(wb_dir() . '/tpl-media.json', array(), function (&$m) use ($name, $lang, $hu) { $m[$name . '|' . $lang] = $hu; }); }
      }
    }
    $editId = isset($t['id']) ? (string)$t['id'] : ''; $isMeta = $editId !== '' && preg_match('/^\d+$/', $editId);
    $src = $t; if (isset($src['header']['b64'])) unset($src['header']['b64'], $src['header']['fname']);
    $draft = array('id' => $isMeta ? $editId : ($editId !== '' ? $editId : 'local-' . wb_id()), 'name' => $name, 'lang' => $lang, 'cat' => $cat, 'status' => 'DRAFT', 'reason' => '', 'components' => $cs, 'local' => true, 'u' => time(), 'src' => $src);
    if (empty($d['submit'])) {
      if ($isMeta) fail('A template already sent to Meta can only be changed by submitting it again.');
      jmutate(wb_dir() . '/tpls.json', array(), function (&$ts) use ($draft) { foreach ($ts as $i => $x) if ($x['id'] === $draft['id']) { $ts[$i] = $draft; return; } array_unshift($ts, $draft); });
      out(array('ok' => true, 'tpl' => $draft));
    }
    if (empty($c['waba_id'])) fail('Connect WhatsApp first.');
    if ($isMeta) { list(, $j, $err) = wb_api('POST', $editId, array('category' => $cat, 'components' => $cs)); $newId = $editId; }
    else { list(, $j, $err) = wb_api('POST', $c['waba_id'] . '/message_templates', array('name' => $name, 'language' => $lang, 'category' => $cat, 'components' => $cs)); $newId = isset($j['id']) ? (string)$j['id'] : ''; }
    if ($err !== '') fail($err);
    $saved = array('id' => $newId, 'name' => $name, 'lang' => $lang, 'cat' => isset($j['category']) ? $j['category'] : $cat, 'status' => isset($j['status']) ? $j['status'] : 'PENDING', 'reason' => '', 'components' => $cs, 'u' => time());
    jmutate(wb_dir() . '/tpls.json', array(), function (&$ts) use ($saved, $editId) { $ts = array_values(array_filter($ts, function ($x) use ($saved, $editId) { return $x['id'] !== $editId && $x['id'] !== $saved['id']; })); array_unshift($ts, $saved); });
    out(array('ok' => true, 'tpl' => $saved));
  }
  if ($act === 'wb_tpl_del') {
    $id = (string)(isset($d['id']) ? $d['id'] : ''); $ts = jread(wb_dir() . '/tpls.json', array()); $t = null; foreach ($ts as $x) if ($x['id'] === $id) $t = $x; if (!$t) fail('Template not found.');
    if (empty($t['local'])) { list(, , $err) = wb_api('DELETE', $c['waba_id'] . '/message_templates?name=' . rawurlencode($t['name']) . '&hsm_id=' . rawurlencode($t['id'])); if ($err !== '') fail($err); }
    jmutate(wb_dir() . '/tpls.json', array(), function (&$ts) use ($id) { $ts = array_values(array_filter($ts, function ($x) use ($id) { return $x['id'] !== $id; })); });
    out(array('ok' => true));
  }

  /* ----- campaigns ----- */
  if ($act === 'wb_camps') {
    $o = array(); foreach (jread(wb_dir() . '/camps.json', array()) as $m) { $cp = wb_camp_load($m['id']); if ($cp) $o[] = wb_camp_public($cp, false); }
    out(array('ok' => true, 'camps' => $o));
  }
  if ($act === 'wb_camp') { $cp = wb_camp_load((string)$d['id']); if (!$cp) fail('Campaign not found.'); out(array('ok' => true, 'camp' => wb_camp_public($cp, true))); }
  if ($act === 'wb_camp_save') {
    $x = isset($d['camp']) && is_array($d['camp']) ? $d['camp'] : array(); $go = isset($d['go']) ? (string)$d['go'] : 'draft';
    $name = mb_substr(trim((string)(isset($x['name']) ? $x['name'] : '')), 0, 80); if ($name === '') fail('Give the campaign a name.');
    $tpl = (string)(isset($x['tpl']) ? $x['tpl'] : ''); $lang = (string)(isset($x['lang']) ? $x['lang'] : ''); $tp = null;
    foreach (jread(wb_dir() . '/tpls.json', array()) as $t) if ($t['name'] === $tpl && $t['lang'] === $lang) $tp = $t;
    if ($go !== 'draft') { if (!$tp) fail('Choose a template.'); if ($tp['status'] !== 'APPROVED') fail('Only templates approved by Meta can be used in a campaign. "' . $tpl . '" is ' . strtolower($tp['status']) . '.'); if (empty($x['consent'])) fail('Tick the box to confirm these people agreed to get WhatsApp messages from you (opt-in). WhatsApp requires it.'); }
    $convs = wb_convs(); $rs = array(); $seen = array();
    foreach (isset($x['recips']) && is_array($x['recips']) ? array_slice($x['recips'], 0, 20000) : array() as $r) {
      $p = wb_phone(isset($r['p']) ? $r['p'] : '', $cc); if ($p === '' || isset($seen[$p])) continue; $seen[$p] = 1;
      $v = array(); if (isset($r['v']) && is_array($r['v'])) foreach (array_slice($r['v'], 0, 30, true) as $k => $vv) $v[mb_substr((string)$k, 0, 40)] = mb_substr((string)$vv, 0, 300);
      $o = array('p' => $p, 'n' => mb_substr(trim((string)(isset($r['n']) ? $r['n'] : '')), 0, 60), 'v' => $v, 's' => 'q');
      if (isset($convs[$p]) && $convs[$p]['opt'] === 'out') { $o['s'] = 'skip'; $o['er'] = 'Opted out (sent STOP)'; }
      $rs[] = $o;
    }
    if ($go !== 'draft' && !$rs) fail('Add at least one contact with a WhatsApp number.');
    $vars = array(); foreach (isset($x['vars']) && is_array($x['vars']) ? array_slice($x['vars'], 0, 20) : array() as $v) $vars[] = array('src' => (string)$v['src'], 'v' => mb_substr((string)(isset($v['v']) ? $v['v'] : ''), 0, 500), 'fb' => mb_substr((string)(isset($v['fb']) ? $v['fb'] : ''), 0, 60));
    $at = (int)(isset($x['at']) ? $x['at'] : 0); if ($go === 'schedule' && $at < time() + 60) fail('Pick a time at least 1 minute from now.');
    /* v246: a picture / video / PDF header must be a real file link — a web page link makes Meta fail every message (#131053) */
    if ($go !== 'draft' && isset($x['hdr']['type']) && in_array($x['hdr']['type'], array('image', 'video', 'document'), true)) { $why = wb_media_bad((string)(isset($x['hdr']['v']) ? $x['hdr']['v'] : ''), $x['hdr']['type']); if ($why !== '') fail($why); }
    $id = isset($x['id']) && preg_match('/^[a-f0-9]{12}$/', (string)$x['id']) ? (string)$x['id'] : wb_id();
    $f = wb_camp_file($id); $old = jread($f, array());
    if ($old && !in_array($old['st'], array('draft', 'scheduled'), true)) fail('This campaign already started — duplicate it to send again.');
    $cp = array('id' => $id, 'name' => $name, 'tpl' => $tpl, 'lang' => $lang, 'cat' => $tp ? $tp['cat'] : '', 'vars' => $vars, 'hdr' => isset($x['hdr']) && is_array($x['hdr']) ? array('type' => (string)$x['hdr']['type'], 'src' => isset($x['hdr']['src']) ? (string)$x['hdr']['src'] : 'text', 'v' => mb_substr((string)(isset($x['hdr']['v']) ? $x['hdr']['v'] : ''), 0, 1000), 'fb' => '') : null,
      'btn' => isset($x['btn']) && is_array($x['btn']) && !empty($x['btn']['src']) ? array('src' => (string)$x['btn']['src'], 'v' => mb_substr((string)(isset($x['btn']['v']) ? $x['btn']['v'] : ''), 0, 300), 'fb' => '') : null,
      'r' => $rs, 'st' => $go === 'now' ? 'running' : ($go === 'schedule' ? 'scheduled' : 'draft'), 'at' => $go === 'now' ? time() : $at, 'created' => $old ? $old['created'] : time(), 'by' => $who, 'log' => $old ? $old['log'] : array(), 'consent' => !empty($x['consent']));
    wb_camp_log($cp, $go === 'now' ? 'Started by ' . $who . ' (' . count($rs) . ' contacts)' : ($go === 'schedule' ? 'Scheduled by ' . $who . ' for ' . gmdate('Y-m-d H:i', $at) . ' UTC' : 'Saved as draft by ' . $who));
    jwrite($f, $cp); @unlink(preg_replace('/\.json$/', '.st', $f));
    jmutate(wb_dir() . '/camps.json', array(), function (&$l) use ($cp) { $l = array_values(array_filter($l, function ($m) use ($cp) { return $m['id'] !== $cp['id']; })); array_unshift($l, array('id' => $cp['id'], 'st' => $cp['st'])); });
    if ($go === 'now') wb_tick(8);
    out(array('ok' => true, 'camp' => wb_camp_public(wb_camp_load($id), false)));
  }
  /* v247: give a campaign a new header picture / video / PDF (after error #131053) — checked first, then Retry sends again */
  if ($act === 'wb_camp_hdr') {
    $id = (string)(isset($d['id']) ? $d['id'] : ''); $v = trim((string)(isset($d['v']) ? $d['v'] : '')); $cp = wb_camp_load($id); if (!$cp) fail('Campaign not found.');
    $ty = isset($cp['hdr']['type']) ? $cp['hdr']['type'] : ''; if (!in_array($ty, array('image', 'video', 'document'), true)) fail('This campaign has no picture, video or PDF header.');
    $why = wb_media_bad($v, $ty); if ($why !== '') fail($why);
    wb_camp_mut($id, function (&$x) use ($v, $who) { $x['hdr']['v'] = $v; wb_camp_log($x, 'Header file changed by ' . $who); return $x; });
    out(array('ok' => true, 'camp' => wb_camp_public(wb_camp_load($id), false)));
  }
  if ($act === 'wb_camp_act') {
    $id = (string)$d['id']; $do = (string)$d['do']; $cp = wb_camp_load($id); if (!$cp) fail('Campaign not found.'); $failedNow = array(); foreach ($cp['r'] as $i => $r) if ($r['s'] === 'failed') $failedNow[$i] = isset($r['er']) ? $r['er'] : '';
    /* v246: any campaign can be deleted from the list. A running / scheduled one is stopped first. Messages already sent stay in the chats;
       the campaign file is moved to camp/_deleted (kept on the server, not shown) */
    if ($do === 'delete') { if (in_array($cp['st'], array('running', 'scheduled', 'paused'), true)) wb_camp_mut($id, function (&$x) use ($who) { $x['st'] = 'cancelled'; wb_camp_log($x, 'Stopped and deleted by ' . $who); return $x; });
      $src = wb_camp_file($id); $bin = dirname($src) . '/_deleted'; if (!is_dir($bin)) @mkdir($bin, 0775, true); if (file_exists($src) && !@rename($src, $bin . '/' . basename($src))) @unlink($src); jmutate(wb_dir() . '/camps.json', array(), function (&$l) use ($id) { $l = array_values(array_filter($l, function ($m) use ($id) { return $m['id'] !== $id; })); }); out(array('ok' => true)); }
    $new = array('pause' => 'paused', 'resume' => 'running', 'cancel' => 'cancelled', 'retry' => 'running'); if (!isset($new[$do])) fail('Unknown action');
    $cp = wb_camp_mut($id, function (&$x) use ($do, $new, $who, $failedNow) {
      if ($do === 'pause' && !in_array($x['st'], array('running', 'scheduled'), true)) return $x;
      if ($do === 'resume' && $x['st'] !== 'paused') return $x;
      if ($do === 'cancel' && in_array($x['st'], array('done', 'cancelled'), true)) return $x;
      if ($do === 'retry') { $n = 0; foreach ($failedNow as $i => $er) if (!preg_match('/opted|stopped marketing|can\'t receive/i', $er)) { $x['r'][$i]['s'] = 'q'; $x['r'][$i]['w'] = ''; unset($x['r'][$i]['er']); $n++; } if (!$n) return $x; wb_camp_log($x, 'Retry of ' . $n . ' failed by ' . $who); }
      if ($do === 'resume' && $x['at'] > time()) $x['st'] = 'scheduled'; else $x['st'] = $new[$do];
      if ($do !== 'retry') wb_camp_log($x, ucfirst($do === 'cancel' ? 'cancelled' : $do . 'd') . ' by ' . $who);
      return $x;
    });
    wb_camp_meta($id, $cp['st']);
    if ($cp['st'] === 'running') wb_tick(6);
    out(array('ok' => true, 'camp' => wb_camp_public(wb_camp_load($id), false)));
  }

  /* ----- v219: follow-ups, phone alerts, lead score ----- */
  if ($act === 'wb_auto_save') {
    $out = array();
    if (isset($d['drip']) && is_array($d['drip'])) {
      $x = $d['drip']; $steps = array();
      foreach (array_slice(isset($x['steps']) && is_array($x['steps']) ? $x['steps'] : array(), 0, 8) as $s2) {
        $tn = preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($s2['tpl']) ? $s2['tpl'] : ''))); $dd = round((float)(isset($s2['d']) ? $s2['d'] : 0), 2);
        if ($tn === '' || $dd <= 0 || $dd > 365) continue;
        $vars = array(); foreach (array_slice(isset($s2['vars']) && is_array($s2['vars']) ? $s2['vars'] : array(), 0, 10) as $v) $vars[] = array('src' => in_array(isset($v['src']) ? $v['src'] : '', array('name', 'fullname', 'phone', 'text'), true) ? $v['src'] : 'text', 'v' => mb_substr((string)(isset($v['v']) ? $v['v'] : ''), 0, 300), 'fb' => mb_substr((string)(isset($v['fb']) ? $v['fb'] : ''), 0, 60));
        $steps[] = array('d' => $dd, 'tpl' => $tn, 'lang' => preg_replace('/[^A-Za-z_]/', '', (string)(isset($s2['lang']) ? $s2['lang'] : 'en')) ?: 'en', 'vars' => $vars);
      }
      usort($steps, function ($a, $b) { return $a['d'] < $b['d'] ? -1 : ($a['d'] > $b['d'] ? 1 : 0); });
      $out['drip'] = array('on' => !empty($x['on']), 'who' => in_array(isset($x['who']) ? $x['who'] : '', array('all', 'leads', 'manual'), true) ? $x['who'] : 'all', 'steps' => $steps);
      /* switching on: chats from the last 30 days start counting from their customer's last message */
      if ($out['drip']['on'] && $out['drip']['who'] !== 'manual' && $steps) jmutate(wb_dir() . '/convs.json', array(), function (&$all) { $now = wb_ms(); foreach ($all as &$cv) if (empty($cv['fu']) && $cv['lastIn'] > $now - 30 * 864e5) { $cv['fu'] = array('a' => $cv['lastIn'], 'i' => 0, 'x' => '', 'n' => 0); $cv['u'] = $now; } });
    }
    if (isset($d['alert']) && is_array($d['alert'])) {
      $x = $d['alert']; $to = array(); foreach (explode(',', (string)(isset($x['to']) ? $x['to'] : '')) as $raw) { $ph = wb_phone($raw, $cc); if ($ph !== '') $to[] = $ph; }
      $out['alert'] = array('on' => !empty($x['on']), 'to' => implode(', ', array_slice(array_unique($to), 0, 5)), 'tpl' => preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($x['tpl']) ? $x['tpl'] : ''))), 'lang' => preg_replace('/[^A-Za-z_]/', '', (string)(isset($x['lang']) ? $x['lang'] : 'en')) ?: 'en');
      foreach (array('new', 'lead', 'hot', 'hand') as $k2) $out['alert'][$k2] = !empty($x[$k2]);
      if ($out['alert']['on'] && !$to) fail('Add the WhatsApp number that should get the alerts.');
    }
    wb_cfg_mut(function (&$cf) use ($out) { foreach ($out as $k2 => $v) $cf[$k2] = $v; });
    out(array('ok' => true) + $out);
  }
  if ($act === 'wb_alert_test') {
    $al = wb_alert_cfg($c); if (trim($al['to']) === '') fail('Save the alert number first.');
    $e = wb_alert('test', array('p' => '919999999999', 'n' => 'Test customer', 'last' => 'Hi, I want the price list', 'lead' => array()), 'This is how lead alerts will look on your phone.', true);
    if ($e !== '') fail($e); out(array('ok' => true));
  }
  if ($act === 'wb_score') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); $all = wb_convs(); if (!isset($all[$p])) fail('Chat not found.');
    $sc = array('', '');
    if (!wb_has_ai($c)) fail('No AI key yet — add one in AI Chat Buddy → AI key. Until then the score comes from the chat activity.');
    $GLOBALS['LB_SOFT'] = true; $why = ''; try { $sc = wb_score_chat($c, $p, $all[$p]); } catch (Throwable $e) { $why = wb_ai_why($e->getMessage()); } $GLOBALS['LB_SOFT'] = false;
    if ($why !== '') fail($why);
    if ($sc[0] === '') fail(empty($all[$p]['lastIn']) ? 'This customer has not written anything yet, so there is nothing for the AI to read. The score from activity stays.' : 'The AI did not send back a score — try again in a minute.');
    wb_set_temp($p, $sc[0], $sc[1], 'ai', isset($sc[2]) ? $sc[2] : 0); $all = wb_convs();
    out(array('ok' => true, 'conv' => $all[$p]));
  }

  /* ----- AI agent ----- */
  /* v269: reports */
  if ($act === 'wb_reports') {
    $c = wb_cfg(); $list = array(); foreach (glob(wb_rep_dir() . '/*.json') ?: array() as $f) { $r = jread($f, array()); $list[] = array('id' => basename($f, '.json'), 'day' => isset($r['day']) ? $r['day'] : substr(basename($f, '.json'), 0, 10), 'span' => isset($r['span']) ? $r['span'] : (strpos(isset($r['label']) ? $r['label'] : '', '7 days') !== false ? '7d' : '24h'), 'label' => isset($r['label']) ? $r['label'] : '', 't' => isset($r['t']) ? $r['t'] : 0, 'chats' => isset($r['stats']['chats']) ? $r['stats']['chats'] : 0, 'hot' => isset($r['stats']['hot']) ? $r['stats']['hot'] : 0); }
    usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
    out(array('ok' => true, 'list' => array_slice($list, 0, 60), 'cfg' => isset($c['rep']) ? $c['rep'] : array('on' => false, 'at' => '20:00', 'email' => $ME['email'], 'wa' => false)));
  }
  if ($act === 'wb_report_get') { $id = preg_replace('/[^0-9A-Za-z_-]/', '', (string)(isset($d['id']) ? $d['id'] : '')); $r = jread(wb_rep_dir() . '/' . $id . '.json', array()); if (!$r) fail('Report not found.'); out(array('ok' => true, 'report' => $r, 'html' => wb_report_html($r))); }
  if ($act === 'wb_report_make') {
    @set_time_limit(120); $hrs = max(1, min(8760, (int)(isset($d['hours']) ? $d['hours'] : 24))); $now = wb_ms();
    $tz = new DateTimeZone('Asia/Kolkata'); $day = isset($d['day']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)$d['day']) ? (string)$d['day'] : '';
    $today = (new DateTime('now', $tz))->format('Y-m-d');
    if ($day !== '' && $day < $today) {   /* v272: a report for a date you pick — that whole day (or the 7 days up to it) */
      $end = new DateTime($day . ' 23:59:59', $tz); $until = $end->getTimestamp() * 1000 + 999; $nd = max(1, (int)round($hrs / 24)); $since = $until + 1 - $nd * 864e5;
      $r = wb_report_make($since, $until, ($nd > 1 ? ($nd >= 365 ? '1 year' : $nd . ' days') . ' to ' : '') . $end->format('j M Y'));
    } else { $day = $today; $lab = $hrs === 24 ? 'Last 24 hours' : ($hrs === 168 ? 'Last 7 days' : ($hrs === 720 ? 'Last 30 days' : ($hrs >= 8760 ? 'Last 1 year' : 'Last ' . $hrs . ' hours')));
      $r = wb_report_make($now - $hrs * 3600000, $now, $lab . ' · ' . (new DateTime('now', $tz))->format('j M Y, g:i A')); }
    $r['day'] = $day; $r['span'] = $hrs >= 8760 ? '1y' : ($hrs >= 720 ? '30d' : ($hrs >= 168 ? '7d' : '24h'));
    $id = $day . '-' . $r['span'] . '-' . date('His'); jwrite(wb_rep_dir() . '/' . $id . '.json', $r);
    $fs = glob(wb_rep_dir() . '/*.json') ?: array(); if (count($fs) > 90) { sort($fs); foreach (array_slice($fs, 0, count($fs) - 90) as $f) @unlink($f); }
    out(array('ok' => true, 'id' => $id, 'report' => $r, 'html' => wb_report_html($r)));
  }
  /* v275: "Send a test now" — proves the report can reach your numbers before the real time */
  if ($act === 'wb_report_test') {
    $nums = (string)(isset($d['nums']) ? $d['nums'] : ''); if (trim($nums) === '') fail('Add a WhatsApp number first.');
    list($ok, $e) = wb_owner_msg($nums, '✅ Test from Crecapo', 'Daily WhatsApp report', 'Your daily report and appointment reminders will come to this number.');
    if (!$ok) fail($e !== '' ? $e : 'Nothing was sent.'); out(array('ok' => true, 'sent' => $ok, 'warn' => $e));
  }
  if ($act === 'wb_report_cfg') {
    $r = isset($d['rep']) && is_array($d['rep']) ? $d['rep'] : array(); $em = strtolower(trim((string)(isset($r['email']) ? $r['email'] : '')));
    if ($em !== '' && !filter_var($em, FILTER_VALIDATE_EMAIL)) fail('Type a valid email.');
    $nums = array(); foreach (explode(',', (string)(isset($r['nums']) ? $r['nums'] : '')) as $raw) { $ph = wb_phone(trim($raw), '91'); if ($ph !== '') $nums[] = $ph; } $nums = array_slice(array_unique($nums), 0, 3);
    if (!empty($r['wa']) && !$nums) fail('Add at least one WhatsApp number for the report.');
    $o = array('on' => !empty($r['on']), 'at' => preg_match('/^\d{1,2}:\d{2}$/', isset($r['at']) ? (string)$r['at'] : '') ? (string)$r['at'] : '20:00', 'email' => $em, 'wa' => !empty($r['wa']), 'nums' => implode(', ', $nums), 'rem' => max(0, min(1440, (int)(isset($r['rem']) ? $r['rem'] : 60))), 'uid' => $ME['uid'], 'tz' => 'Asia/Kolkata');
    jmutate(wb_dir() . '/cfg.json', array(), function (&$x) use ($o) { $last = isset($x['rep']['last']) ? $x['rep']['last'] : ''; if (!isset($x['rep']['at']) || $x['rep']['at'] !== $o['at']) { $nd = new DateTime('now', new DateTimeZone('Asia/Kolkata')); list($hh, $mm) = array_map('intval', explode(':', $o['at'])); $last = (int)$nd->format('G') * 60 + (int)$nd->format('i') >= $hh * 60 + $mm ? $nd->format('Y-m-d') : ''; } /* v275: a new time → today's report still goes at it */ $x['rep'] = $o + array('last' => $last, 'wsent' => isset($x['rep']['wsent']) ? $x['rep']['wsent'] : 0); });
    out(array('ok' => true, 'cfg' => $o));
  }
  if ($act === 'wb_ai_save') {
    $a = isset($d['ai']) && is_array($d['ai']) ? $d['ai'] : array(); $def = wb_ai_defaults(); $o = array();
    foreach ($def as $k => $v) { if (!array_key_exists($k, $a)) { $o[$k] = isset($c['ai'][$k]) ? $c['ai'][$k] : $v; continue; } $o[$k] = is_bool($v) ? (bool)$a[$k] : (is_int($v) ? (int)$a[$k] : mb_substr((string)$a[$k], 0, $k === 'prompt' || $k === 'about' || $k === 'faqs' ? 12000 : ($k === 'links' ? 3000 : 400))); }
    $o['memory'] = max(5, min(40, $o['memory'])); $o['h_after'] = max(0, min(50, $o['h_after']));
    /* v274: AI follow-up autopilot settings */
    if (isset($a['afu']) && is_array($a['afu'])) { $x = $a['afu']; $g = array(); foreach (explode(',', (string)(isset($x['gaps']) ? $x['gaps'] : '1,4,20')) as $v) { $v = (float)$v; if ($v > 0 && $v < 23.5) $g[] = $v; }
      $o['afu'] = array('on' => !empty($x['on']), 'gaps' => implode(',', array_slice($g ?: array(1, 4, 20), 0, 4)), 'goal' => mb_substr(trim((string)(isset($x['goal']) ? $x['goal'] : '')), 0, 200), 'tpl' => preg_replace('/[^a-z0-9_]/', '', strtolower((string)(isset($x['tpl']) ? $x['tpl'] : ''))), 'lang' => preg_replace('/[^A-Za-z_]/', '', (string)(isset($x['lang']) ? $x['lang'] : 'en')), 'nv' => max(0, min(5, (int)(isset($x['nv']) ? $x['nv'] : 1)))); }
    elseif (isset($c['ai']['afu'])) $o['afu'] = $c['ai']['afu'];
    if (!in_array($o['provider'], array('', 'openai', 'claude', 'gemini', 'deepseek'), true)) $o['provider'] = '';
    /* v249: the AI key comes as "aikey" — "key" is the account key every request carries (it used to overwrite the pasted AI key) */
    $key = trim((string)(isset($d['aikey']) ? $d['aikey'] : ''));
    if ($key === '' && isset($d['key']) && stripos((string)$d['key'], 'lbk_') !== 0) $key = trim((string)$d['key']);
    if ($key !== '') {   /* v238: check the key before saving it */
      $bad = wb_key_bad($key); if ($bad !== '') fail($bad);
      $o['provider'] = wb_key_prov($key); $o['model'] = '';
      if (!getenv('LB_WA_AI_URL')) { $mods = ai_models(); $txt = '';
        /* v253: only a WRONG key is refused. A busy AI or an account with no credit → the key is still saved, with a clear note */
        $GLOBALS['LB_SOFT'] = true; try { $txt = ai_run($o['provider'], $key, $mods[$o['provider']], 'Reply with the single word OK.', array(array('role' => 'user', 'content' => 'Test')), 20); } catch (Throwable $e) { $txt = 'x'; $em = preg_replace('/^AI service error:\s*/', '', $e->getMessage());
          if (preg_match('/\b401\b|\b403\b|invalid.{0,20}key|incorrect api key|API key not valid|invalid x-api-key|authentication|unauthori[sz]ed/i', $em)) { $GLOBALS['LB_SOFT'] = false; fail('That key was refused by the AI company — copy it again (the whole key) and paste it here.'); }
          $warn = preg_match('/no credit/i', $em) ? $em : 'Saved. The AI company is busy right now, so the first replies may take a minute.'; }
        $GLOBALS['LB_SOFT'] = false; }
    }
    wb_cfg_mut(function (&$x) use (&$o, $key, $d, $DATA) {
      if ($key !== '') { $x['ai_key'] = ai_enc($key, $DATA); $o['last4'] = substr($key, -4); }
      if (!empty($d['nokey'])) { unset($x['ai_key']); $o['last4'] = ''; }
      elseif (isset($x['ai']['last4']) && $key === '') $o['last4'] = $x['ai']['last4'];
      $x['ai'] = $o;
    });
    if ($key !== '' || !empty($d['nokey'])) wb_cfg_mut(function (&$x) { unset($x['ai_err']); });
    out(array('ok' => true, 'ai' => $o, 'warn' => isset($warn) ? $warn : ''));
  }
  if ($act === 'wb_ai_test') {
    $ai = array_merge(wb_ai_cfg($c), isset($d['ai']) && is_array($d['ai']) ? $d['ai'] : array());
    $h = array(); foreach (isset($d['msgs']) && is_array($d['msgs']) ? array_slice($d['msgs'], -30) : array() as $m) $h[] = array($m['d'] === 'in' ? 'in' : 'out', mb_substr((string)$m['tx'], 0, 2000));
    $last = $h ? $h[count($h) - 1][1] : ''; $k = wb_handoff_kind($last);
    if (($k === 'ask' && $ai['h_ask']) || ($k === 'complain' && $ai['h_complain'])) out(array('ok' => true, 'reply' => $ai['h_msg'], 'handoff' => $k === 'ask' ? 'Customer asked for a person' : 'Customer complained'));
    if (!wb_has_ai($c)) fail('No AI key yet — paste your Gemini key in AI Chat Buddy → step 1 (get it free at aistudio.google.com → Get API key).');
    $r = wb_ai_reply($c, $ai, $h, isset($d['cname']) ? (string)$d['cname'] : '');
    $sc = wb_ai_score($r); $lead = wb_ai_lead($r); if (!$sc) $sc = wb_ai_score($r);
    if ($r === '' && !$lead) fail('The AI returned nothing — check the API key and model.');
    out(array('ok' => true, 'reply' => $r, 'lead' => $lead, 'score' => $sc ? array('t' => $sc[0], 'why' => $sc[1]) : null));
  }
  /* ---------- v243: WhatsApp Follow-up Studio ---------- */
  if ($act === 'wb_fu') {
    $plans = wb_fu_plans(); $o = array(); $mem = array();
    foreach ($plans as $pl) { $runs = wb_fu_runs($pl['id']); $pl['sum'] = wb_fu_sum($pl, $runs); $o[] = $pl;
      foreach ($runs as $p => $r) { $last = ''; foreach ($r['done'] as $v) if ($v[0] === 'sent' && (!$last || $v[1] > $last)) $last = $v[1]; $mem[$p][] = array($pl['id'], empty($r['x']) ? '' : $r['x'], $last ? $last : 0); } }
    usort($o, function ($a, $b) { return $b['upd'] - $a['upd']; });
    $log = array_reverse(array_slice(jread(wb_dir() . '/fu-log.json', array()), -400));
    out(array('ok' => true, 'plans' => $o, 'log' => $log, 'mem' => $mem, 'now' => wb_ms(), 'tz' => 'Asia/Kolkata'));
  }
  if ($act === 'wb_fu_save') {
    $in = isset($d['plan']) && is_array($d['plan']) ? $d['plan'] : array(); $id = isset($in['id']) ? (string)$in['id'] : '';
    $all = wb_fu_plans(); $old = $id !== '' && isset($all[$id]) ? $all[$id] : null;
    if ($id !== '' && !$old) fail('This plan was deleted — reload the page.');
    if (!$old && count($all) >= 60) fail('You can keep up to 60 plans — delete an old one first.');
    $pl = wb_fu_clean($in, $old); $pl['by'] = $old && isset($old['by']) ? $old['by'] : $who;
    jmutate(wb_fu_file(), array(), function (&$a) use ($pl) { $a[$pl['id']] = $pl; });
    $pl['sum'] = wb_fu_sum($pl, wb_fu_runs($pl['id']));
    out(array('ok' => true, 'plan' => $pl));
  }
  /* v267: put people into a plan by hand (chats or typed numbers) — they start right away */
  if ($act === 'wb_fu_add') {
    $id = (string)(isset($d['id']) ? $d['id'] : ''); $pls = wb_fu_plans(); if (!isset($pls[$id])) fail('Plan not found.');
    $ps = array(); foreach (array_slice(isset($d['ps']) && is_array($d['ps']) ? $d['ps'] : array(), 0, 5000) as $x) { $x = wb_phone((string)$x, $cc); if ($x !== '' && strlen($x) >= 10) $ps[$x] = 1; }
    if (!$ps) fail('Pick at least one person (or type a number with country code).');
    $convs = wb_convs(); $now = wb_ms(); $skip = 0;
    foreach (array_keys($ps) as $x) { if (isset($convs[$x]) && $convs[$x]['opt'] === 'out') { unset($ps[$x]); $skip++; continue; } if (!isset($convs[$x])) wb_conv((string)$x, function (&$cv) { $cv['src'] = 'plan'; }); }
    $n = 0; wb_fu_runmut($id, function (&$R) use ($ps, $now, &$n) { foreach (array_keys($ps) as $x) { $x = (string)$x; if (!isset($R[$x]) || !empty($R[$x]['x'])) { $R[$x] = array('a' => $now, 'done' => array(), 'x' => '', 'by' => 'hand'); $n++; } } });
    if ($pls[$id]['st'] === 'active') wb_tick(6);
    $pl = wb_fu_plans(); $pl = $pl[$id]; $pl['sum'] = wb_fu_sum($pl, wb_fu_runs($id));
    out(array('ok' => true, 'added' => $n, 'skipped' => $skip, 'plan' => $pl));
  }
  if ($act === 'wb_fu_state') {
    $id = (string)(isset($d['id']) ? $d['id'] : ''); $do = (string)(isset($d['do']) ? $d['do'] : '');
    $to = array('activate' => 'active', 'resume' => 'active', 'pause' => 'paused', 'stop' => 'stopped'); if (!isset($to[$do])) fail('Unknown action');
    if ($to[$do] === 'active' && empty($c['phone_id'])) fail('Connect WhatsApp first (WhatsApp → Connect), then turn the plan on.');
    $pl = jmutate(wb_fu_file(), array(), function (&$a) use ($id, $to, $do) {
      if (!isset($a[$id])) return null; $a[$id]['st'] = $to[$do]; $a[$id]['upd'] = wb_ms();
      if ($to[$do] === 'active' && empty($a[$id]['act'])) $a[$id]['act'] = wb_ms();
      if ($to[$do] === 'active' && $a[$id]['end'] !== '' && $a[$id]['end'] < wb_fu_ymd($a[$id], wb_ms())) return 'ended';
      return $a[$id];
    });
    if ($pl === null) fail('Plan not found.'); if ($pl === 'ended') fail('The end date of this plan has passed — edit the dates first.');
    if ($to[$do] === 'active') wb_tick(6);
    $pl = wb_fu_plans(); $pl = $pl[$id]; $pl['sum'] = wb_fu_sum($pl, wb_fu_runs($id));
    out(array('ok' => true, 'plan' => $pl));
  }
  if ($act === 'wb_fu_dup') {
    $all = wb_fu_plans(); $id = (string)(isset($d['id']) ? $d['id'] : ''); if (!isset($all[$id])) fail('Plan not found.');
    $n = $all[$id]; $n['id'] = 'f' . substr(bin2hex(random_bytes(6)), 0, 10); $n['name'] = mb_substr($n['name'] . ' (copy)', 0, 80); $n['st'] = 'draft'; $n['act'] = 0; $n['made'] = $n['upd'] = wb_ms(); $n['by'] = $who;
    jmutate(wb_fu_file(), array(), function (&$a) use ($n) { $a[$n['id']] = $n; });
    $n['sum'] = wb_fu_sum($n, array()); out(array('ok' => true, 'plan' => $n));
  }
  if ($act === 'wb_fu_del') {
    $id = (string)(isset($d['id']) ? $d['id'] : '');
    jmutate(wb_fu_file(), array(), function (&$a) use ($id) { unset($a[$id]); });   /* its history (sent messages, log) stays */
    out(array('ok' => true));
  }
  /* add / remove / restart people by hand */
  if ($act === 'wb_fu_people') {
    $all = wb_fu_plans(); $id = (string)(isset($d['id']) ? $d['id'] : ''); if (!isset($all[$id])) fail('Plan not found.');
    $do = (string)(isset($d['do']) ? $d['do'] : 'add'); $ps = array(); $nm0 = isset($d['names']) && is_array($d['names']) ? $d['names'] : array(); $d['names'] = array();
    foreach (array_slice(isset($d['ps']) && is_array($d['ps']) ? $d['ps'] : array(), 0, 5000) as $x) { $raw = (string)$x; $x = wb_phone($raw, $cc); if ($x !== '') { $ps[] = $x; if (isset($nm0[$raw])) $d['names'][$x] = $nm0[$raw]; } }
    if (!$ps) fail('Pick at least one chat.'); $now = wb_ms(); $n = 0; $skip = 0;
    /* v244: a number from Leads / Follow-ups that never chatted gets a chat card (with its name) so the plan can follow it */
    $names = isset($d['names']) && is_array($d['names']) ? $d['names'] : array(); $convs = wb_convs();
    if ($do !== 'remove') foreach ($ps as $p) if (!isset($convs[$p])) wb_conv($p, function (&$x) use ($names, $p) { $nm = isset($names[$p]) ? mb_substr(trim((string)$names[$p]), 0, 60) : ''; if ($nm !== '' && $x['n'] === '') $x['n'] = $nm; });
    $convs = wb_convs();
    wb_fu_runmut($id, function (&$R) use ($ps, $do, $now, $convs, &$n, &$skip) {
      foreach ($ps as $p) {
        if ($do === 'remove') { if (isset($R[$p]) && empty($R[$p]['x'])) { $R[$p]['x'] = 'Removed'; $R[$p]['xt'] = time(); $n++; } continue; }
        if (isset($convs[$p]) && $convs[$p]['opt'] === 'out') { $skip++; continue; }
        if ($do === 'restart' || !isset($R[$p]) || !empty($R[$p]['x'])) { $R[$p] = array('a' => $now, 'done' => array(), 'x' => ''); $n++; }
      }
    });
    out(array('ok' => true, 'n' => $n, 'skip' => $skip));
  }
  /* send one day of the schedule to one number right now (nothing is recorded in the plan) */
  if ($act === 'wb_fu_test') {
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); if ($p === '') fail('Enter a WhatsApp number with country code.');
    $in = isset($d['plan']) && is_array($d['plan']) ? $d['plan'] : array(); if (!isset($in['name']) || trim((string)$in['name']) === '') $in['name'] = 'Test';
    $pl = wb_fu_clean($in, null); $i = (int)(isset($d['i']) ? $d['i'] : 0); $sid = isset($in['steps'][$i]['id']) ? (string)$in['steps'][$i]['id'] : '';
    $st = null; foreach ($pl['steps'] as $s) if ($s['id'] === $sid) $st = $s; if (!$st) $st = $pl['steps'][0];
    $convs = wb_convs(); $cv = isset($convs[$p]) ? $convs[$p] : wb_conv_new($p);
    if ($cv['opt'] === 'out') fail('This number opted out (sent STOP).');
    $GLOBALS['WB_FU_TEST'] = 1; list($s, $why) = wb_fu_send($pl, $st, $p, $cv); $GLOBALS['WB_FU_TEST'] = 0;
    if ($s !== 'sent') fail(($s === 'skipped' ? 'Not sent: ' : 'WhatsApp said: ') . $why);
    out(array('ok' => true));
  }
  if ($act === 'wb_fu_retry') {
    $lid = (string)(isset($d['log']) ? $d['log'] : ''); $e = null; foreach (jread(wb_dir() . '/fu-log.json', array()) as $x) if ($x['id'] === $lid) $e = $x;
    if (!$e || empty($e['k'])) fail('This message can\'t be retried.');
    $all = wb_fu_plans(); if (!isset($all[$e['plan']])) fail('The plan was deleted.'); $pl = $all[$e['plan']];
    $sid = strpos($e['k'], '|') !== false ? substr($e['k'], strpos($e['k'], '|') + 1) : $e['k']; $st = null; foreach ($pl['steps'] as $s) if ($s['id'] === $sid) $st = $s;
    if (!$st) fail('That day was removed from the plan.');
    $convs = wb_convs(); $cv = isset($convs[$e['p']]) ? $convs[$e['p']] : null; if (!$cv) fail('The chat was deleted.');
    if ($cv['opt'] === 'out') fail('This customer opted out (sent STOP).');
    $r = wb_fu_do($pl, $e['k'], $st, $e['p'], $cv, $e['day'], true);
    if ($r === '') fail('It is being sent right now.');
    $last = jread(wb_dir() . '/fu-log.json', array()); $l = end($last);
    if ($r !== 'sent') fail(($r === 'skipped' ? 'Not sent: ' : 'Still failing: ') . ($l ? $l['why'] : ''));
    out(array('ok' => true));
  }
  /* ---------- v244: "Test plan" — a dry run: who would get it, on which day, as text / template / skipped. Nothing is sent. ---------- */
  if ($act === 'wb_fu_sim') {
    $in = isset($d['plan']) && is_array($d['plan']) ? $d['plan'] : array(); if (!isset($in['name']) || trim((string)$in['name']) === '') $in['name'] = 'Test';
    $pl = wb_fu_clean($in, null); $now = wb_ms(); $convs = wb_convs(); $warn = array(); $good = array();
    if (empty($c['phone_id'])) $warn[] = 'WhatsApp is not connected — the plan can be built, but nothing can go out until you connect.';
    /* audience right now */
    $act0 = isset($in['act']) && (int)$in['act'] > 0 ? (int)$in['act'] : $now; $tmp = $pl; $tmp['act'] = $act0; $list = array();
    foreach ($convs as $p => $cv) if ($cv['opt'] !== 'out' && wb_fu_who($tmp, (string)$p, $cv, $now)) $list[] = $cv;
    usort($list, function ($a, $b) { return $b['t'] - $a['t']; });
    $optout = 0; foreach ($convs as $cv) if ($cv['opt'] === 'out') $optout++;
    $aud = array('n' => count($list), 'out' => $optout, 'who' => $pl['who'], 'list' => array());
    foreach (array_slice($list, 0, 8) as $cv) { $sco = wb_score_of($cv, $now); $aud['list'][] = array('p' => $cv['p'], 'n' => $cv['n'], 'sc' => $sco[0], 'open' => $cv['lastIn'] > $now - 864e5); }
    /* v248: "new chats" plans start empty on purpose — no warning for that (people join when they write to you) */
    if (!$list && $pl['who'] !== 'new') $warn[] = 'No chat matches “' . $pl['who'] . '” right now — nobody would get it today.';
    elseif (!$list) $good[] = 'Everyone who messages you from now on joins this plan by themselves.';
    else $good[] = count($list) . ' ' . (count($list) === 1 ? 'person matches' : 'people match') . ' the audience right now' . ($optout ? ' (' . $optout . ' who sent STOP are left out)' : '') . '.';
    /* v249: a message that is only a name (e.g. "{{name}} {{name}}") is sent like that — say so before it goes out */
    foreach ($pl['steps'] as $stx) { $raw = isset($stx['tx']) ? (string)$stx['tx'] : (isset($stx['text']) ? (string)$stx['text'] : ''); if ($stx['type'] === 'tpl' || trim($raw) === '') continue;
      if (strlen(trim(preg_replace('/\{\{[^}]*\}\}|\s+/', ' ', $raw))) < 6) $warn[] = 'Day ' . $stx['d'] . ' message is almost empty (“' . mb_substr(trim($raw), 0, 40) . '”) — customers would get just that. Edit the plan and write a full line, e.g. “Hi {{name}}, just checking in — any questions?”'; }
    /* what each message becomes for one person */
    /* v245: the message text for the phone preview */
    $tbody = function ($name, $lang, $cv) { foreach (jread(wb_dir() . '/tpls.json', array()) as $x) if ($x['name'] === $name && ($x['lang'] === $lang || $lang === '')) { foreach (isset($x['components']) ? $x['components'] : array() as $cp) if (strtoupper(isset($cp['type']) ? $cp['type'] : '') === 'BODY') { $first = trim(preg_replace('/\s.*/u', '', (string)$cv['n'])); return preg_replace('/\{\{1\}\}/', $first !== '' ? $first : 'there', (string)(isset($cp['text']) ? $cp['text'] : '')); } } return ''; };
    $txOf = function ($st, $m, $cv, $p) use ($tbody) { if ($m === 'text' || ($m === 'skip' && $st['type'] !== 'tpl')) return wb_fu_fill($st['text'], $cv, $p) . (!empty($st['btns']) ? "\n[ " . implode(' ] [ ', $st['btns']) . ' ]' : ''); if ($m === 'backup') return $tbody($st['fb']['tpl'], $st['fb']['lang'], $cv); return $st['type'] === 'tpl' ? $tbody($st['tpl'], $st['lang'], $cv) : ''; };
    $mode = function ($st, $cv, $due) use ($now) {
      $open = $cv && (int)$cv['lastIn'] > $due - 864e5;
      if ($st['type'] !== 'tpl') {
        if ($open) return array('text', $st['type'] === 'media' ? 'Goes as your ' . (isset($st['mt']) && $st['mt'] === 'document' ? 'PDF' : 'picture') . ' — their 24-hour window is open' : ($st['type'] === 'btns' ? 'Goes with your buttons — their 24-hour window is open' : 'Goes as your text — their 24-hour window is still open'));
        if (empty($st['fb']['tpl'])) return array('skip', 'Skipped — their 24-hour window will be closed and there is no backup template');
        $i = wb_tpl_vars($st['fb']['tpl'], $st['fb']['lang'] ?: 'en');
        if (!$i) return array('skip', 'Backup template “' . $st['fb']['tpl'] . '” not found');
        if (!$i['ok']) return array('skip', 'Backup template “' . $st['fb']['tpl'] . '” is not approved yet — skipped until Meta approves it');
        return array('backup', 'Window closed → sends backup template “' . $st['fb']['tpl'] . '”');
      }
      $i = wb_tpl_vars($st['tpl'], $st['lang'] ?: 'en');
      if (!$i) return array('skip', 'Template “' . $st['tpl'] . '” not found — sync Templates');
      if (!$i['ok']) return array('skip', 'Template “' . $st['tpl'] . '” is waiting for Meta approval — skipped until approved');
      if ($i['media']) { $th = wb_tpl_hdr($st['tpl'], $st['lang'] ?: 'en'); if (!$th || $th['v'] === '') return array('skip', 'Template has a picture header but no saved picture — upload it in Templates → Edit'); }
      return array('tpl', 'Sends approved template “' . $st['tpl'] . '”');
    };
    $people = array();
    $sample = $list ? array_slice($list, 0, 3) : array(array_merge(wb_conv_new('919999999999'), array('n' => 'Example lead', 'lastIn' => $now, 'cnt' => 1)));
    foreach ($sample as $cv) {
      $rows = array(); $cvx = $cv; if ($pl['who'] === 'new' || !$cvx['lastIn']) $cvx['lastIn'] = $now;   /* a new chat joins right after writing to you */
      if ($pl['kind'] === 'win') {
        foreach (wb_fu_windue($pl, $cvx) as $q) { list($key, $st, $due) = $q; if ($due < $now) $due = $now; $m = $mode($st, $cvx, $due);
          $mm = (int)$st['d']; $rows[] = array('day' => !empty($st['at']) ? '⏰ ' . $st['at'] : ($mm >= 60 ? '+' . round($mm / 60, 1) . ' h' : '+' . $mm . ' min'), 'title' => $st['title'], 'at' => $due, 'mode' => $m[0], 'why' => $m[1], 'tx' => mb_substr($txOf($st, $m[0], $cvx, $cvx['p']), 0, 600), 'kind' => $st['type'], 'tpl' => $m[0] === 'backup' ? $st['fb']['tpl'] : $st['tpl']); }
      } elseif ($pl['kind'] === 'seq') {
        $sd = new DateTime($pl['start'] . ' 00:00:00', wb_fu_tz($pl)); $start = max($now, $sd->getTimestamp() * 1000);
        foreach (wb_fu_seqdue($pl, array('a' => $start)) as $q) { list($key, $st, $due) = $q; $m = $mode($st, $cvx, $due);
          if ($pl['end'] !== '' && wb_fu_ymd($pl, $due) > $pl['end']) $m = array('skip', 'After the end date (' . $pl['end'] . ') — not sent');
          $rows[] = array('day' => 'Day ' . $st['d'], 'title' => $st['title'], 'at' => $due, 'mode' => $m[0], 'why' => $m[1], 'tx' => mb_substr($txOf($st, $m[0], $cvx, $cvx['p']), 0, 600), 'kind' => $st['type'], 'tpl' => $m[0] === 'backup' ? $st['fb']['tpl'] : $st['tpl']); }
      } else {
        $t = max(wb_fu_ymd($pl, $now), $pl['start']); $k = 0;
        for ($i = 0; $i < 400 && $k < 8; $i++) { $dd = wb_fu_addd($t, $i); if ($pl['end'] !== '' && $dd > $pl['end']) break; $st = wb_fu_calstep($pl, $dd); if (!$st) continue; $due = wb_fu_at(!empty($st['at']) ? array('at' => $st['at']) + $pl : $pl, $dd); if ($due < $now) continue;
          $m = $mode($st, $cvx, $due); $rows[] = array('day' => $dd, 'title' => $st['title'], 'at' => $due, 'mode' => $m[0], 'why' => $m[1], 'tx' => mb_substr($txOf($st, $m[0], $cvx, $cvx['p']), 0, 600), 'kind' => $st['type'], 'tpl' => $m[0] === 'backup' ? $st['fb']['tpl'] : $st['tpl']); $k++; }
        if (!$rows) $warn[] = 'No send date found between the start and end date.';
      }
      $people[] = array('p' => $cv['p'], 'n' => $cv['n'] !== '' ? $cv['n'] : '+' . $cv['p'], 'sample' => !$list, 'rows' => $rows);
    }
    $sk = 0; $tx = 0; foreach ($people[0]['rows'] as $r) { if ($r['mode'] === 'skip') $sk++; if ($r['mode'] === 'text' || $r['mode'] === 'tpl' || $r['mode'] === 'backup') $tx++; }
    if ($sk) $warn[] = $sk . ' of ' . count($people[0]['rows']) . ' messages would be skipped for ' . $people[0]['n'] . ' — see the red rows.';
    if ($tx) $good[] = $tx . ' of ' . count($people[0]['rows']) . ' messages would go out for ' . $people[0]['n'] . '.';
    if ($pl['stopReply']) $good[] = 'Stops for anyone who replies after the first message.';
    $ok = 0; foreach (jread(wb_dir() . '/tpls.json', array()) as $x) if ($x['status'] === 'APPROVED') $ok++;
    if (!$ok) $warn[] = 'You have no approved templates yet — after 24 hours only templates can reach people.';
    out(array('ok' => true, 'aud' => $aud, 'people' => $people, 'warn' => $warn, 'good' => $good, 'now' => $now));
  }
  /* ---------- v244: real fast test — every day of the plan goes to YOUR test number, one every N minutes (runs on the server) ---------- */
  if ($act === 'wb_fu_trun') {
    if (empty($c['phone_id'])) fail('Connect WhatsApp first.');
    $p = wb_phone(isset($d['p']) ? $d['p'] : '', $cc); if ($p === '') fail('Enter your test WhatsApp number with country code.');
    $in = isset($d['plan']) && is_array($d['plan']) ? $d['plan'] : array(); if (!isset($in['name']) || trim((string)$in['name']) === '') $in['name'] = 'Test';
    $pl = wb_fu_clean($in, null); $every = isset($d['every']) && (int)$d['every'] === 0 ? 0 : max(1, min(1440, (int)(isset($d['every']) ? $d['every'] : 60)));
    $convs = wb_convs(); if (isset($convs[$p]) && $convs[$p]['opt'] === 'out') fail('This number sent STOP — send “START” or any message from it first.');
    $t = array('id' => 't' . substr(bin2hex(random_bytes(5)), 0, 8), 'name' => $pl['name'], 'p' => $p, 'every' => $every, 'a' => wb_ms(), 'i' => 0, 'st' => 'run', 'steps' => $pl['steps'], 'log' => array(), 'by' => $who);
    jmutate(wb_dir() . '/fu-tests.json', array(), function (&$a) use ($t) { foreach ($a as &$x) if ($x['st'] === 'run' && $x['p'] === $t['p']) $x['st'] = 'stopped'; unset($x); $a[] = $t; if (count($a) > 20) $a = array_slice($a, -20); });
    if ($every === 0) { @set_time_limit(120); $stop = microtime(true) + 90; for ($k = 0; $k < count($pl['steps']) && microtime(true) < $stop; $k++) { if ($k) usleep(1500000); wb_fu_test_tick(microtime(true) + 25); } }   /* v271: send them all now, one after another */
    else wb_fu_test_tick(microtime(true) + 8);
    $convs = wb_convs(); $ts = array_reverse(jread(wb_dir() . '/fu-tests.json', array())); foreach ($ts as &$x) { $x['open'] = isset($convs[$x['p']]) && $convs[$x['p']]['lastIn'] > wb_ms() - 864e5; } unset($x);
    out(array('ok' => true, 'tests' => $ts));
  }
  if ($act === 'wb_fu_tests') {
    if (!empty($d['stop'])) jmutate(wb_dir() . '/fu-tests.json', array(), function (&$a) use ($d) { foreach ($a as &$x) if ($x['id'] === $d['stop'] && $x['st'] === 'run') $x['st'] = 'stopped'; unset($x); });
    wb_fu_test_tick(microtime(true) + 5);
    $convs = wb_convs(); $ts = array_reverse(jread(wb_dir() . '/fu-tests.json', array()));
    foreach ($ts as &$x) { $x['open'] = isset($convs[$x['p']]) && $convs[$x['p']]['lastIn'] > wb_ms() - 864e5; } unset($x);
    out(array('ok' => true, 'tests' => $ts, 'now' => wb_ms()));
  }
  /* ---------- v244: score every recent chat with AI (1-10) ---------- */
  if ($act === 'wb_score_all') {
    if (!wb_has_ai($c)) fail('No AI key found — add it in AI Chat Buddy (step 1). Scores from activity are shown meanwhile.');
    $end = microtime(true) + 40; $all = wb_convs(); $n = 0; $left = 0;
    uasort($all, function ($a, $b) { return $b['t'] - $a['t']; });
    foreach ($all as $p => $cv) {
      if ((int)$cv['cnt'] < 1 || $cv['opt'] === 'out' || (isset($cv['tempBy']) && $cv['tempBy'] !== 'rule' && !empty($cv['sc']) && $cv['tempT'] > time() - 12 * 3600)) continue;
      if (microtime(true) > $end || $n >= 30) { $left++; continue; }
      /* v250: one chat failing never stops the rest, and never shows a raw server error — we keep the first reason in plain words */
      $GLOBALS['LB_SOFT'] = true; try { $sc = wb_score_chat($c, (string)$p, $cv); } catch (Throwable $e) { $sc = array('', ''); if (!isset($why)) $why = wb_ai_why($e->getMessage()); } $GLOBALS['LB_SOFT'] = false;
      if ($sc[0] !== '') { wb_set_temp((string)$p, $sc[0], $sc[1], 'ai', isset($sc[2]) ? $sc[2] : 0); $n++; }
    }
    out(array('ok' => true, 'n' => $n, 'left' => $left, 'why' => $n === 0 && isset($why) ? $why : '', 'convs' => array_values(wb_convs())));
  }
  fail('Unknown WhatsApp action');
}
