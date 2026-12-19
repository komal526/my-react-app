<?php
/* v275 — Calendar connections.
   1) Your bookings → Google / Outlook / Apple Calendar: a private feed link (?ics=TOKEN) those apps subscribe to.
   2) Google Calendar → your booking pages: paste Google's "Secret address in iCal format"; busy times there are
      hidden on your booking page, and your Google events show in the Calendar month view.
   The Google link is a secret, so it is saved encrypted on the server and never sent back to the browser. */
if (!function_exists('jread')) exit;

function cal_file($DATA) { return $DATA . '/calsync.json'; }

/* fetch + parse an iCal link (cached 10 min) → [[startMs, endMs, title], ...] within -1 day … +90 days */
function cal_fetch_ics($DATA, $url) {
  $cdir = $DATA . '/cache'; if (!is_dir($cdir)) @mkdir($cdir, 0770, true);
  $cf = $cdir . '/ics-' . substr(hash('sha256', $url), 0, 24) . '.json';
  if (is_file($cf) && filemtime($cf) > time() - 600) { $c = json_decode((string)@file_get_contents($cf), true); if (is_array($c)) return $c; }
  $body = ''; $code = 0;
  if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 15, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_USERAGENT => 'Crecapo-Calendar/1', CURLOPT_PROTOCOLS => CURLPROTO_HTTPS));
    $body = (string)curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  }
  if ($code !== 200 || strpos($body, 'BEGIN:VCALENDAR') === false) return null;
  $ev = cal_parse_ics($body);
  @file_put_contents($cf, json_encode($ev), LOCK_EX);
  return $ev;
}
function cal_dt($v, $params, $deftz) {
  $tz = $deftz; if (preg_match('/TZID=([^;:]+)/', $params, $m)) { try { $tz = new DateTimeZone(trim($m[1], '"')); } catch (Exception $e) {} }
  $v = trim($v);
  try {
    if (preg_match('/^\d{8}$/', $v)) return array(new DateTime(substr($v, 0, 4) . '-' . substr($v, 4, 2) . '-' . substr($v, 6, 2) . ' 00:00:00', $tz), true);
    if (substr($v, -1) === 'Z') return array(new DateTime(substr($v, 0, 15), new DateTimeZone('UTC')), false);
    return array(new DateTime(substr($v, 0, 15), $tz), false);
  } catch (Exception $e) { return array(null, false); }
}
function cal_parse_ics($txt) {
  $txt = preg_replace("/\r?\n[ \t]/", '', str_replace("\r\n", "\n", $txt));
  $deftz = new DateTimeZone('Asia/Kolkata');
  if (preg_match('/^X-WR-TIMEZONE:(.+)$/m', $txt, $m)) { try { $deftz = new DateTimeZone(trim($m[1])); } catch (Exception $e) {} }
  $from = time() - 86400; $to = time() + 90 * 86400; $out = array();
  if (!preg_match_all('/BEGIN:VEVENT\n(.*?)END:VEVENT/s', $txt, $all)) return $out;
  foreach ($all[1] as $blk) {
    $p = array();
    foreach (explode("\n", $blk) as $ln) { if (!preg_match('/^([A-Z-]+)((?:;[^:]*)?):(.*)$/', $ln, $m)) continue; if (!isset($p[$m[1]])) $p[$m[1]] = array($m[2], $m[3]); }
    if (!isset($p['DTSTART'])) continue;
    if (isset($p['TRANSP']) && trim($p['TRANSP'][1]) === 'TRANSPARENT') continue;   /* "free" in Google = doesn't block */
    if (isset($p['STATUS']) && trim($p['STATUS'][1]) === 'CANCELLED') continue;
    list($s, $allDay) = cal_dt($p['DTSTART'][1], $p['DTSTART'][0], $deftz); if (!$s) continue;
    if (isset($p['DTEND'])) { list($e) = cal_dt($p['DTEND'][1], $p['DTEND'][0], $deftz); }
    else { $e = clone $s; $e->modify($allDay ? '+1 day' : '+1 hour'); }
    if (!$e) continue;
    $len = $e->getTimestamp() - $s->getTimestamp(); if ($len <= 0 || $len > 14 * 86400) continue;
    $title = isset($p['SUMMARY']) ? mb_substr(str_replace(array('\\,', '\\;', '\\n'), array(',', ';', ' '), $p['SUMMARY'][1]), 0, 80) : 'Busy';
    /* simple repeats: DAILY / WEEKLY (with BYDAY) / MONTHLY, with COUNT / UNTIL / INTERVAL */
    $starts = array($s->getTimestamp());
    if (isset($p['RRULE'])) {
      $r = array(); foreach (explode(';', $p['RRULE'][1]) as $kv) { $x = explode('=', $kv, 2); if (count($x) === 2) $r[$x[0]] = $x[1]; }
      $fq = isset($r['FREQ']) ? $r['FREQ'] : ''; $iv = max(1, isset($r['INTERVAL']) ? (int)$r['INTERVAL'] : 1);
      $cnt = isset($r['COUNT']) ? (int)$r['COUNT'] : 0; $until = $to;
      if (isset($r['UNTIL'])) { list($u) = cal_dt($r['UNTIL'], '', new DateTimeZone('UTC')); if ($u) $until = min($to, $u->getTimestamp() + 86399); }
      $by = isset($r['BYDAY']) ? array_map(function ($d) { return array_search(substr($d, -2), array('SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA')); }, explode(',', $r['BYDAY'])) : null;
      if (in_array($fq, array('DAILY', 'WEEKLY', 'MONTHLY'), true)) {
        $starts = array(); $c = clone $s; $n = 0; $guard = 0;
        $step = $fq === 'MONTHLY' ? '+' . $iv . ' month' : '+1 day';
        $w0 = (int)floor(($s->getTimestamp() - 3 * 86400) / (7 * 86400));
        while ($c->getTimestamp() <= $until && $guard++ < 3000) {
          $ok = true;
          if ($fq === 'DAILY') $ok = ((int)round(($c->getTimestamp() - $s->getTimestamp()) / 86400)) % $iv === 0;
          if ($fq === 'WEEKLY') { $wd = (int)$c->format('w'); $ok = ($by ? in_array($wd, $by, true) : $wd === (int)$s->format('w')) && ((int)floor(($c->getTimestamp() - 3 * 86400) / (7 * 86400)) - $w0) % $iv === 0; }
          if ($ok) { $n++; if ($cnt && $n > $cnt) break; $starts[] = $c->getTimestamp(); }
          $c->modify($step);
        }
        if (preg_match_all('/^EXDATE([^:]*):(.+)$/m', $blk, $ex)) foreach ($ex[2] as $i => $vals) foreach (explode(',', $vals) as $v) { list($xd) = cal_dt($v, $ex[1][$i], $deftz); if ($xd) $starts = array_values(array_diff($starts, array($xd->getTimestamp()))); }
      }
    }
    foreach ($starts as $st) if ($st + $len >= $from && $st <= $to) $out[] = array($st * 1000, ($st + $len) * 1000, $title, $allDay ? 1 : 0);
    if (count($out) > 3000) break;
  }
  usort($out, function ($a, $b) { return $a[0] - $b[0]; });
  return $out;
}
/* busy ranges for one booking calendar (public: only start/end, never titles) */
function cal_busy_for($DATA, $fid) {
  $all = jread(cal_file($DATA), array()); if (empty($all['link'][$fid])) return array();
  $uid = $all['link'][$fid]; if (empty($all['g'][$uid]['u'])) return array();
  $url = ai_dec($all['g'][$uid]['u'], $DATA); if (!$url) return array();
  $ev = cal_fetch_ics($DATA, $url); if (!is_array($ev)) return array();
  $o = array(); foreach ($ev as $e) $o[] = array($e[0], $e[1]); return $o;
}

/* public feed: ?ics=TOKEN → your bookings as an .ics calendar */
function cal_ics_public($DATA, $tok) {
  $tok = preg_replace('/[^a-f0-9]/', '', $tok);
  $all = jread(cal_file($DATA), array());
  if (strlen($tok) < 32 || empty($all['feed'][$tok])) { http_response_code(404); echo 'Not found'; exit; }
  $f = $all['feed'][$tok]; $fids = array_flip(isset($f['fids']) ? $f['fids'] : array()); $slugs = array_flip(isset($f['slugs']) ? $f['slugs'] : array());
  $names = isset($f['names']) ? $f['names'] : array();
  $tz = new DateTimeZone(isset($f['tz']) && $f['tz'] ? $f['tz'] : 'Asia/Kolkata');
  $esc = function ($s) { return str_replace(array('\\', "\n", ',', ';'), array('\\\\', '\\n', '\\,', '\\;'), (string)$s); };
  $L = array('BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Crecapo//Bookings//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' . $esc(isset($f['title']) ? $f['title'] : 'My bookings'), 'REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M');
  $min = date('Y-m-d', time() - 60 * 86400);
  foreach (array_slice(jread($DATA . '/leads.json', array()), -20000) as $l) {
    $fid = isset($l['formId']) ? $l['formId'] : ''; $site = isset($l['site']) ? $l['site'] : '';
    if (!isset($fids[$fid]) && !(isset($slugs[$site]) && preg_match('/^Booking:/', isset($l['form']) ? $l['form'] : ''))) continue;
    $dd = isset($l['data']) && is_array($l['data']) ? $l['data'] : array();
    if (empty($dd['date']) || empty($dd['time']) || $dd['date'] < $min) continue;
    if (isset($l['status']) && in_array($l['status'], array('cancelled', 'lost'), true)) continue;
    try { $s = new DateTime($dd['date'] . ' ' . $dd['time'], $tz); } catch (Exception $e) { continue; }
    $mins = isset($dd['duration']) ? max(5, (int)$dd['duration']) : 30; $e = clone $s; $e->modify('+' . $mins . ' minutes');
    $who = ''; foreach ($dd as $k => $v) if (preg_match('/name/i', $k) && is_scalar($v)) { $who = (string)$v; break; }
    $ph = ''; foreach ($dd as $k => $v) if (preg_match('/phone|mobile|whats/i', $k) && is_scalar($v)) { $ph = (string)$v; break; }
    $desc = array(); foreach ($dd as $k => $v) if (is_scalar($v) && !in_array($k, array('date', 'time', 'duration'), true) && $v !== '') $desc[] = $k . ': ' . $v;
    $cal = isset($names[$fid]) ? $names[$fid] : preg_replace('/^Booking:\s*/', '', isset($l['form']) ? $l['form'] : 'Meeting');
    $L[] = 'BEGIN:VEVENT';
    $L[] = 'UID:' . preg_replace('/[^A-Za-z0-9_-]/', '', isset($l['lid']) ? $l['lid'] : md5(json_encode($l))) . '@crecapo';
    $L[] = 'DTSTAMP:' . gmdate('Ymd\THis\Z', (int)(isset($l['ts']) ? $l['ts'] / 1000 : time()));
    $L[] = 'DTSTART:' . $s->setTimezone(new DateTimeZone('UTC'))->format('Ymd\THis\Z');
    $L[] = 'DTEND:' . $e->setTimezone(new DateTimeZone('UTC'))->format('Ymd\THis\Z');
    $L[] = 'SUMMARY:' . $esc(($cal ? $cal : 'Meeting') . ($who !== '' ? ' — ' . $who : ''));
    $L[] = 'DESCRIPTION:' . $esc(implode("\n", $desc));
    if ($ph !== '') $L[] = 'URL:https://wa.me/' . preg_replace('/\D/', '', $ph);
    $L[] = 'END:VEVENT';
  }
  $L[] = 'END:VCALENDAR';
  while (ob_get_level()) ob_end_clean();
  header('Content-Type: text/calendar; charset=utf-8'); header('Cache-Control: no-cache, max-age=0'); header('Content-Disposition: inline; filename="bookings.ics"');
  $o = ''; foreach ($L as $ln) { while (strlen($ln) > 74) { $cut = 74; while ($cut > 1 && (ord($ln[$cut]) & 0xC0) === 0x80) $cut--; $o .= substr($ln, 0, $cut) . "\r\n"; $ln = ' ' . substr($ln, $cut); } $o .= $ln . "\r\n"; }
  echo $o; exit;
}

/* ---------- logged-in actions ---------- */
if (!isset($ME) || !is_array($ME)) return;
$cuid = (string)$ME['uid'];

/* status: feed link + whether Google is connected (never the Google link itself) */
if ($act === 'cal_status' || $act === 'cal_feed') {
  $fids = array(); $names = array();
  if (isset($d['cals']) && is_array($d['cals'])) foreach (array_slice($d['cals'], 0, 200) as $c) {
    $id = clean_str(isset($c['id']) ? $c['id'] : '', 40); if ($id === '') continue; $fids[] = $id; $names[$id] = clean_str(isset($c['name']) ? $c['name'] : '', 80);
  }
  $tz = clean_str(isset($d['tz']) ? $d['tz'] : '', 60); try { new DateTimeZone($tz); } catch (Exception $e) { $tz = 'Asia/Kolkata'; }
  $slugs = array_keys(lb_my_slugs($ME, $DATA, $SITES));
  $res = jmutate(cal_file($DATA), array(), function (&$all) use ($cuid, $fids, $names, $slugs, $tz, $act, $ME) {
    if (!isset($all['feed'])) $all['feed'] = array(); if (!isset($all['tok'])) $all['tok'] = array(); if (!isset($all['link'])) $all['link'] = array();
    $tok = isset($all['tok'][$cuid]) ? $all['tok'][$cuid] : '';
    if ($tok === '' || ($act === 'cal_feed' && !empty($GLOBALS['d']['reset']))) { if ($tok !== '') unset($all['feed'][$tok]); $tok = bin2hex(random_bytes(20)); $all['tok'][$cuid] = $tok; }
    $old = isset($all['feed'][$tok]) ? $all['feed'][$tok] : array();
    $all['feed'][$tok] = array('uid' => $cuid, 'fids' => $fids ? $fids : (isset($old['fids']) ? $old['fids'] : array()), 'names' => $names ? $names : (isset($old['names']) ? $old['names'] : array()), 'slugs' => $slugs, 'tz' => $tz, 'title' => 'Bookings — ' . (isset($ME['name']) && $ME['name'] ? $ME['name'] : 'Crecapo'));
    $g = isset($all['g'][$cuid]) ? $all['g'][$cuid] : null;
    if ($g) foreach ($fids as $f) if (!isset($all['link'][$f]) || $all['link'][$f] === $cuid) { if (empty($g['off'][$f])) $all['link'][$f] = $cuid; }
    return array('tok' => $tok, 'g' => $g ? array('on' => true, 'name' => isset($g['name']) ? $g['name'] : 'Google Calendar', 'ts' => isset($g['ts']) ? $g['ts'] : 0, 'err' => isset($g['err']) ? $g['err'] : '') : array('on' => false));
  });
  out(array('ok' => true, 'feed' => $BASE . '/lb-server.php?ics=' . $res['tok'], 'g' => $res['g']));
}
/* connect Google: save the secret iCal address (encrypted), check it works */
if ($act === 'cal_google') {
  $url = trim((string)(isset($d['url']) ? $d['url'] : ''));
  if ($url === '') {   /* disconnect */
    jmutate(cal_file($DATA), array(), function (&$all) use ($cuid) { unset($all['g'][$cuid]); if (isset($all['link'])) foreach ($all['link'] as $f => $u) if ($u === $cuid) unset($all['link'][$f]); });
    out(array('ok' => true));
  }
  $url = preg_replace('/^webcal:/i', 'https:', $url);
  if (!preg_match('#^https://[^\s/]+/#', $url) || !preg_match('#\.ics(\?|$)|/ical/|calendar#i', $url)) fail('Paste the “Secret address in iCal format” — it starts with https://calendar.google.com/calendar/ical/ and ends with .ics');
  $ev = cal_fetch_ics($DATA, $url);
  if (!is_array($ev)) fail('Could not read that calendar. In Google Calendar → Settings → your calendar → “Integrate calendar”, copy the SECRET address in iCal format (not the public one).');
  $name = clean_str(isset($d['name']) ? $d['name'] : 'Google Calendar', 60);
  $enc = ai_enc($url, $DATA);
  jmutate(cal_file($DATA), array(), function (&$all) use ($cuid, $enc, $name) { if (!isset($all['g'])) $all['g'] = array(); $all['g'][$cuid] = array('u' => $enc, 'name' => $name, 'ts' => time(), 'off' => array()); });
  out(array('ok' => true, 'n' => count($ev)));
}
/* which booking calendars should hide your Google busy times (default: all) */
if ($act === 'cal_block') {
  $fid = clean_str(isset($d['fid']) ? $d['fid'] : '', 40); $on = !empty($d['on']); if ($fid === '') fail('Missing calendar');
  jmutate(cal_file($DATA), array(), function (&$all) use ($cuid, $fid, $on) {
    if (empty($all['g'][$cuid])) return;
    if ($on) { unset($all['g'][$cuid]['off'][$fid]); if (!isset($all['link'][$fid]) || $all['link'][$fid] === $cuid) $all['link'][$fid] = $cuid; }
    else { $all['g'][$cuid]['off'][$fid] = 1; if (isset($all['link'][$fid]) && $all['link'][$fid] === $cuid) unset($all['link'][$fid]); }
  });
  out(array('ok' => true));
}
/* your Google events for the month view (titles only go to you) */
if ($act === 'cal_gevents') {
  $all = jread(cal_file($DATA), array());
  if (empty($all['g'][$cuid]['u'])) out(array('ok' => true, 'ev' => array()));
  $url = ai_dec($all['g'][$cuid]['u'], $DATA); $ev = $url ? cal_fetch_ics($DATA, $url) : null;
  if (!is_array($ev)) out(array('ok' => true, 'ev' => array(), 'err' => 'Google Calendar did not answer — the link may have been reset. Connect it again.'));
  $off = isset($all['g'][$cuid]['off']) ? array_keys($all['g'][$cuid]['off']) : array();
  out(array('ok' => true, 'ev' => array_slice($ev, 0, 1500), 'off' => $off));
}
fail('Unknown calendar action');
