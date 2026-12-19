<?php
/* v227 — WhatsApp chat flows (the visual Flow builder in WhatsApp → Flows).
   A flow = a start (trigger) + nodes joined by lines. When a customer writes, a published flow whose trigger matches
   runs: it sends messages / buttons / lists, asks questions and waits for the answer, checks conditions, waits (delay),
   tags the chat, saves the lead, tells the team, or hands the chat to a person or to the AI Chat Buddy.
   Saved in lb-data/wab/flows.json. The place a customer is in a flow is saved on their chat (conv['fl']).
   Loaded by lb-wa.php. */
if (!defined('LB_WA')) { http_response_code(404); exit; }

function wbf_file() { return wb_dir() . '/flows.json'; }
function wbf_all() { return jread(wbf_file(), array()); }
function wbf_get($id) { foreach (wbf_all() as $f) if ($f['id'] === $id) return $f; return null; }
const WBF_TYPES = array('start', 'text', 'media', 'buttons', 'list', 'cta', 'template', 'ask', 'condition', 'delay', 'tag', 'field', 'lead', 'notify', 'human', 'ai', 'api', 'goto', 'end');

/* clean a flow coming from the browser (never trust sizes or types) */
function wbf_clean($f) {
  $s = function ($v, $n = 1000) { return mb_substr(trim((string)$v), 0, $n); };
  $id = preg_match('/^f[a-z0-9]{6,20}$/', isset($f['id']) ? (string)$f['id'] : '') ? $f['id'] : 'f' . bin2hex(random_bytes(5));
  $nodes = array(); $ids = array();
  foreach (array_slice(isset($f['nodes']) && is_array($f['nodes']) ? $f['nodes'] : array(), 0, 120) as $n) {
    if (!is_array($n) || !in_array(isset($n['type']) ? $n['type'] : '', WBF_TYPES, true)) continue;
    $nid = preg_match('/^[a-z0-9_-]{1,24}$/i', isset($n['id']) ? (string)$n['id'] : '') ? $n['id'] : 'n' . bin2hex(random_bytes(3));
    $d = isset($n['data']) && is_array($n['data']) ? $n['data'] : array();
    $clean = array();
    foreach ($d as $k => $v) {
      if (!preg_match('/^[a-z0-9_]{1,20}$/i', (string)$k)) continue;
      if (is_array($v)) { $arr = array(); foreach (array_slice($v, 0, 12) as $x) $arr[] = is_array($x) ? array_map(function ($y) use ($s) { return is_scalar($y) ? $s($y, 300) : ''; }, array_slice($x, 0, 6, true)) : $s($x, 300); $clean[$k] = $arr; }
      elseif (is_bool($v)) $clean[$k] = $v; elseif (is_numeric($v) && !is_string($v)) $clean[$k] = $v + 0; else $clean[$k] = $s($v, 4000);
    }
    $nodes[] = array('id' => $nid, 'type' => $n['type'], 'x' => (int)(isset($n['x']) ? $n['x'] : 0), 'y' => (int)(isset($n['y']) ? $n['y'] : 0), 'data' => $clean);
    $ids[$nid] = 1;
  }
  $edges = array();
  foreach (array_slice(isset($f['edges']) && is_array($f['edges']) ? $f['edges'] : array(), 0, 300) as $e) {
    $a = isset($e['f']) ? (string)$e['f'] : ''; $b = isset($e['t']) ? (string)$e['t'] : ''; $h = preg_replace('/[^a-z0-9_]/i', '', isset($e['h']) ? (string)$e['h'] : 'out');
    if (isset($ids[$a]) && isset($ids[$b]) && $a !== $b) $edges[] = array('f' => $a, 'h' => $h ?: 'out', 't' => $b);
  }
  return array('id' => $id, 'name' => $s(isset($f['name']) ? $f['name'] : 'Untitled flow', 80) ?: 'Untitled flow', 'on' => !empty($f['on']), 'nodes' => $nodes, 'edges' => $edges);
}

/* ---------- running ---------- */
function wbf_node($f, $id) { foreach ($f['nodes'] as $n) if ($n['id'] === $id) return $n; return null; }
function wbf_next($f, $id, $h = 'out') { foreach ($f['edges'] as $e) if ($e['f'] === $id && $e['h'] === $h) return $e['t']; return null; }
function wbf_start($f) { foreach ($f['nodes'] as $n) if ($n['type'] === 'start') return $n; return null; }
/* {{name}} {{first_name}} {{phone}} and any answer saved by an "Ask" step */
function wbf_fill($t, $vars, $cv) {
  $first = trim($cv['n']) !== '' ? preg_split('/\s+/', trim($cv['n']))[0] : '';
  $all = array_merge(array('name' => $cv['n'] !== '' ? $cv['n'] : 'there', 'first_name' => $first !== '' ? $first : 'there', 'phone' => '+' . $cv['p']), $vars);
  return preg_replace_callback('/\{\{\s*([a-z0-9_]+)\s*\}\}/i', function ($m) use ($all) { $k = strtolower($m[1]); return isset($all[$k]) ? (string)$all[$k] : ''; }, (string)$t);
}
/* does this message start a flow? keyword > first message of a new chat > any message */
function wbf_match($txt, $cv) {
  $t = mb_strtolower(trim($txt)); $best = null; $rank = 0;
  foreach (wbf_all() as $f) {
    if (empty($f['on'])) continue; $st = wbf_start($f); if (!$st) continue; $d = $st['data'];
    $k = isset($d['trig']) ? $d['trig'] : 'keyword'; $r = 0;
    if ($k === 'keyword') {
      foreach (preg_split('/\s*,\s*/', mb_strtolower(isset($d['kw']) ? (string)$d['kw'] : '')) as $w) { if ($w === '') continue;
        if ((isset($d['match']) ? $d['match'] : 'contains') === 'exact' ? $t === $w : ($t === $w || preg_match('/(^|\W)' . preg_quote($w, '/') . '(\W|$)/u', $t))) { $r = 3; break; } }
    } elseif ($k === 'first') { if ($cv['cnt'] <= 1) $r = 2; }
    elseif ($k === 'any') $r = 1;
    if ($r > $rank) { $rank = $r; $best = $f; }
  }
  return $best;
}
/* an incoming customer message: continue a waiting flow, or start one. true = a flow answered (so the AI stays quiet) */
function wbf_in($p, $txt, $bid) {
  $cvs = wb_convs(); if (!isset($cvs[$p])) return false; $cv = $cvs[$p];
  if ($cv['opt'] === 'out') return false;
  $fl = isset($cv['fl']) ? $cv['fl'] : null;
  if ($fl && in_array($fl['w'], array('ask', 'btn', 'list'), true) && $fl['t'] > time() - 86400) {
    $f = wbf_get($fl['f']); $n = $f ? wbf_node($f, $fl['n']) : null;
    if ($n) {
      $vars = isset($fl['v']) && is_array($fl['v']) ? $fl['v'] : array(); $h = 'out';
      if ($fl['w'] === 'ask') {
        $kind = isset($n['data']['kind']) ? $n['data']['kind'] : 'text'; $ok = true; $v = trim($txt);
        if ($kind === 'email') $ok = (bool)filter_var($v, FILTER_VALIDATE_EMAIL);
        elseif ($kind === 'phone') $ok = strlen(preg_replace('/\D/', '', $v)) >= 7;
        elseif ($kind === 'number') $ok = is_numeric(str_replace(',', '', $v));
        if (!$ok) {
          $tries = (int)(isset($fl['tr']) ? $fl['tr'] : 0) + 1;
          if ($tries < 3) { wbf_send($p, 'text', array('text' => wbf_fill(isset($n['data']['err']) && $n['data']['err'] !== '' ? $n['data']['err'] : 'Hmm, that doesn\'t look right — please try again.', $vars, $cv)), $f); wb_conv($p, function (&$x) use ($tries) { if (!empty($x['fl'])) $x['fl']['tr'] = $tries; }); return true; }
          $h = 'out';
        }
        $key = preg_replace('/[^a-z0-9_]/', '', strtolower(isset($n['data']['var']) ? $n['data']['var'] : 'answer')) ?: 'answer';
        $vars[$key] = mb_substr($v, 0, 500);
      } else {
        $opts = $fl['w'] === 'btn' ? (isset($n['data']['btns']) ? $n['data']['btns'] : array()) : (isset($n['data']['rows']) ? $n['data']['rows'] : array());
        $hit = -1;
        foreach ($opts as $i => $o) { $title = is_array($o) ? (isset($o['t']) ? $o['t'] : '') : $o; if ($bid === $n['id'] . '_' . $i || mb_strtolower(trim($title)) === mb_strtolower(trim($txt))) { $hit = $i; break; } }
        if ($hit < 0) {   /* typed something else: send the choices again once, then take the "other" path */
          $tries = (int)(isset($fl['tr']) ? $fl['tr'] : 0) + 1;
          if ($tries < 2 && !wbf_next($f, $n['id'], 'other')) { wb_conv($p, function (&$x) use ($tries) { if (!empty($x['fl'])) $x['fl']['tr'] = $tries; }); wbf_exec($p, $f, $n['id'], $vars, true); return true; }
          $h = 'other';
        } else { $h = ($fl['w'] === 'btn' ? 'b' : 'r') . $hit; if (!empty($n['data']['var'])) { $title = is_array($opts[$hit]) ? $opts[$hit]['t'] : $opts[$hit]; $vars[preg_replace('/[^a-z0-9_]/', '', strtolower($n['data']['var']))] = $title; } }
      }
      $next = wbf_next($f, $n['id'], $h);
      wb_conv($p, function (&$x) { unset($x['fl']); });
      if ($next) wbf_exec($p, $f, $next, $vars); else wbf_done($p, $f, 'end');
      return true;
    }
  }
  if (!empty($cv['hand'])) return false;   /* a person is handling this chat */
  $f = wbf_match($txt, $cv); if (!$f) return false;
  $st = wbf_start($f); $next = wbf_next($f, $st['id']);
  wbf_stat($f['id'], 'runs');
  if (!$next) return true;
  wbf_exec($p, $f, $next, array('message' => mb_substr($txt, 0, 500)));
  return true;
}
function wbf_send($p, $kind, $data, $f) { list(, $err) = wb_deliver($p, $kind, $data, 'flow'); if ($err !== '' && $err !== null) { wb_err_log('flow', '“' . (isset($f['name']) ? $f['name'] : 'Flow') . '”: WhatsApp did not send a step — ' . $err); } return $err; }
function wbf_stat($id, $k) { jmutate(wb_dir() . '/flowstats.json', array(), function (&$a) use ($id, $k) { if (!isset($a[$id])) $a[$id] = array(); $a[$id][$k] = (isset($a[$id][$k]) ? $a[$id][$k] : 0) + 1; $a[$id]['last'] = time(); }); }
function wbf_done($p, $f, $why) { wb_conv($p, function (&$x) { unset($x['fl']); }); if ($why === 'end') wbf_stat($f['id'], 'done'); }
/* run nodes from $id until the flow waits (question, buttons, delay) or ends. $resend = send the waiting node again */
function wbf_exec($p, $f, $id, $vars, $resend = false) {
  for ($step = 0; $id && $step < 40; $step++) {
    $n = wbf_node($f, $id); if (!$n) break; $d = $n['data'];
    $cvs = wb_convs(); $cv = isset($cvs[$p]) ? $cvs[$p] : wb_conv_new($p);
    $t = function ($k, $def = '') use ($d, $vars, $cv) { return wbf_fill(isset($d[$k]) ? $d[$k] : $def, $vars, $cv); };
    $wait = ''; $h = 'out';
    switch ($n['type']) {
      case 'text': if (trim($t('text')) !== '') wbf_send($p, 'text', array('text' => mb_substr($t('text'), 0, 4096)), $f); break;   /* v236: an empty step is skipped, the flow goes on */
      case 'media':
        $mt = in_array(isset($d['mt']) ? $d['mt'] : 'image', array('image', 'video', 'document', 'audio'), true) ? $d['mt'] : 'image';
        if (!preg_match('#^https://#i', isset($d['url']) ? (string)$d['url'] : '')) { if (trim($t('cap')) !== '') wbf_send($p, 'text', array('text' => mb_substr($t('cap'), 0, 4096)), $f); break; }   /* v236: no picture yet → send just the caption, don't stop */
        $o = array('link' => isset($d['url']) ? $d['url'] : ''); if ($mt !== 'audio' && $t('cap') !== '') $o['caption'] = $t('cap'); if ($mt === 'document') $o['filename'] = basename(parse_url($o['link'], PHP_URL_PATH) ?: 'file');
        wbf_send($p, 'ia', array('payload' => array('type' => $mt, $mt => $o), 'tx' => '📎 ' . ucfirst($mt) . ($t('cap') !== '' ? ': ' . $t('cap') : '') . "\n" . $o['link']), $f); break;
      case 'buttons': case 'list':
        $isB = $n['type'] === 'buttons'; $body = mb_substr($t('text'), 0, 1024) ?: 'Please choose:';
        if ($isB) { $btn = array(); foreach (array_slice(isset($d['btns']) ? $d['btns'] : array(), 0, 3) as $i => $b) { $tt = mb_substr(is_array($b) ? $b['t'] : $b, 0, 20); if ($tt !== '') $btn[] = array('type' => 'reply', 'reply' => array('id' => $n['id'] . '_' . $i, 'title' => $tt)); }
          $ia = array('type' => 'button', 'body' => array('text' => $body), 'action' => array('buttons' => $btn)); $labels = array_map(function ($b) { return $b['reply']['title']; }, $btn); }
        else { $rows = array(); foreach (array_slice(isset($d['rows']) ? $d['rows'] : array(), 0, 10) as $i => $r) { $tt = mb_substr(is_array($r) ? $r['t'] : $r, 0, 24); if ($tt === '') continue; $row = array('id' => $n['id'] . '_' . $i, 'title' => $tt); if (is_array($r) && !empty($r['d'])) $row['description'] = mb_substr($r['d'], 0, 72); $rows[] = $row; }
          $ia = array('type' => 'list', 'body' => array('text' => $body), 'action' => array('button' => mb_substr($t('btn', 'Choose'), 0, 20) ?: 'Choose', 'sections' => array(array('title' => 'Options', 'rows' => $rows)))); $labels = array_map(function ($r) { return $r['title']; }, $rows); }
        if ($t('foot') !== '') $ia['footer'] = array('text' => mb_substr($t('foot'), 0, 60));
        wbf_send($p, 'ia', array('payload' => array('type' => 'interactive', 'interactive' => $ia), 'tx' => $body, 'btns' => $labels), $f);
        $wait = $isB ? 'btn' : 'list'; break;
      case 'cta':
        $ia = array('type' => 'cta_url', 'body' => array('text' => mb_substr($t('text'), 0, 1024) ?: ' '), 'action' => array('name' => 'cta_url', 'parameters' => array('display_text' => mb_substr($t('label', 'Open'), 0, 20), 'url' => isset($d['url']) ? $d['url'] : '')));
        $plain = trim($t('text') . "\n" . (isset($d['url']) ? $d['url'] : ''));
        if (!preg_match('#^https?://[^\s.]+\.[^\s]+$#i', isset($d['url']) ? trim($d['url']) : '')) { if ($t('text') !== '') wbf_send($p, 'text', array('text' => mb_substr($t('text'), 0, 4096)), $f); break; }   /* v237: no proper link yet → just the message */
        $er = wbf_send($p, 'ia', array('payload' => array('type' => 'interactive', 'interactive' => $ia), 'tx' => $t('text') . "\n🔗 " . $t('label', 'Open') . ': ' . (isset($d['url']) ? $d['url'] : '')), $f);
        if ($er !== '' && $er !== null) wbf_send($p, 'text', array('text' => mb_substr($plain, 0, 4096)), $f);   /* WhatsApp refused the button → send the link as normal text */
        break;
      case 'template':
        $body = array(); foreach (isset($d['vars']) && is_array($d['vars']) ? $d['vars'] : array() as $v) $body[] = wbf_fill(is_array($v) ? (isset($v['v']) ? $v['v'] : '') : $v, $vars, $cv);
        wbf_send($p, 'template', array('name' => isset($d['name']) ? $d['name'] : '', 'lang' => isset($d['lang']) ? $d['lang'] : 'en', 'body' => $body), $f); break;
      case 'ask': wbf_send($p, 'text', array('text' => mb_substr($t('text'), 0, 4096) ?: 'Please reply:'), $f); $wait = 'ask'; break;
      case 'condition':
        $k = strtolower(isset($d['var']) ? $d['var'] : 'message'); $all = array_merge(array('name' => $cv['n'], 'phone' => $cv['p'], 'tags' => implode(',', isset($cv['tags']) ? $cv['tags'] : array())), $vars);
        $val = mb_strtolower(trim((string)(isset($all[$k]) ? $all[$k] : ''))); $cmp = mb_strtolower(trim($t('val'))); $op = isset($d['op']) ? $d['op'] : 'contains';
        $yes = $op === 'equals' ? $val === $cmp : ($op === 'empty' ? $val === '' : ($op === 'filled' ? $val !== '' : ($op === 'gt' ? (float)$val > (float)$cmp : ($op === 'lt' ? (float)$val < (float)$cmp : ($cmp !== '' && mb_strpos($val, $cmp) !== false)))));
        $h = $yes ? 'yes' : 'no'; break;
      case 'delay':
        $mins = max(1, min(60 * 24 * 30, (int)(isset($d['mins']) ? $d['mins'] : 5)));
        $nx = wbf_next($f, $n['id']); if (!$nx) { $id = null; break 2; }
        wb_conv($p, function (&$x) use ($f, $nx, $vars, $mins) { $x['fl'] = array('f' => $f['id'], 'n' => $nx, 'v' => $vars, 'w' => 'delay', 'at' => time() + $mins * 60, 't' => time()); });
        return;
      case 'tag':
        $add = array_filter(array_map('trim', explode(',', $t('add')))); $rm = array_filter(array_map('trim', explode(',', $t('rm'))));
        wb_conv($p, function (&$x) use ($add, $rm) { $tg = isset($x['tags']) ? $x['tags'] : array(); $tg = array_values(array_unique(array_merge(array_diff($tg, $rm), array_map(function ($v) { return mb_substr($v, 0, 30); }, $add)))); $x['tags'] = array_slice($tg, 0, 20); }); break;
      case 'field': $k = preg_replace('/[^a-z0-9_]/', '', strtolower(isset($d['key']) ? $d['key'] : '')); if ($k !== '') $vars[$k] = $t('val'); break;
      case 'lead':
        $lead = array('name' => mb_substr($t('name', '{{name}}'), 0, 80), 'email' => mb_substr($t('email'), 0, 120), 'need' => mb_substr($t('need'), 0, 300), 't' => time());
        wb_conv($p, function (&$x) use ($lead) { $x['lead'] = array_merge(isset($x['lead']) && is_array($x['lead']) ? $x['lead'] : array(), array_filter($lead)); if ($lead['name'] !== '' && $lead['name'] !== 'there' && ($x['n'] === '' || !empty($x['nAuto']))) { $x['n'] = $lead['name']; $x['nAuto'] = false; } });
        $c2 = wb_convs(); if (isset($c2[$p])) wb_alert('lead', $c2[$p], trim($lead['need'] . ' ' . $lead['email'])); break;
      case 'notify': $c2 = wb_convs(); if (isset($c2[$p])) wb_alert(!empty($d['force']) ? 'test' : 'hand', $c2[$p], $t('text', 'A flow needs you'), true); break;
      case 'human': if ($t('text') !== '') wbf_send($p, 'text', array('text' => $t('text')), $f);
        wb_conv($p, function (&$x) { $x['ai'] = false; $x['hand'] = true; $x['handWhy'] = 'Sent to the team by a flow'; }); $c2 = wb_convs(); if (isset($c2[$p])) wb_alert('hand', $c2[$p], 'Flow: ' . $f['name']); $id = null; break 2;
      case 'ai': wb_conv($p, function (&$x) { $x['ai'] = true; $x['hand'] = false; }); wbf_done($p, $f, 'end');
        if (!empty($vars['message'])) wb_ai_maybe($p, $vars['message']); return;
      case 'api':
        $url = isset($d['url']) ? trim($d['url']) : '';
        if (preg_match('#^https://#i', $url)) {
          $body = json_encode(array('phone' => '+' . $p, 'name' => $cv['n'], 'vars' => $vars, 'flow' => $f['name']));
          $ch = curl_init($url); curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => array('Content-Type: application/json'), CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS));
          $res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
          $h = $code >= 200 && $code < 300 ? 'out' : 'fail'; if (!wbf_next($f, $n['id'], $h)) $h = 'out';
          $k = preg_replace('/[^a-z0-9_]/', '', strtolower(isset($d['save']) ? $d['save'] : '')); if ($k !== '' && is_string($res)) $vars[$k] = mb_substr($res, 0, 500);
        } break;
      case 'goto': $g = wbf_get(isset($d['flow']) ? $d['flow'] : ''); if ($g && $g['id'] !== $f['id']) { $st = wbf_start($g); $f = $g; $id = $st ? wbf_next($g, $st['id']) : null; continue 2; } break;
      case 'end': $id = null; break 2;
    }
    if ($wait !== '') { wb_conv($p, function (&$x) use ($f, $n, $vars, $wait, $resend) { $x['fl'] = array('f' => $f['id'], 'n' => $n['id'], 'v' => $vars, 'w' => $wait, 't' => time(), 'tr' => $resend ? 1 : 0); }); return; }
    $id = wbf_next($f, $n['id'], $h);
    if (!$id && $h !== 'out') $id = null;
    usleep(150000);   /* keep the messages in order on the phone */
  }
  wbf_done($p, $f, 'end');
}
/* cron / webhook: continue the flows whose "Delay" is over */
function wbf_tick($end) {
  $n = 0;
  foreach (wb_convs() as $p => $cv) {
    if (microtime(true) > $end || $n >= 20) break;
    if (empty($cv['fl']) || $cv['fl']['w'] !== 'delay' || $cv['fl']['at'] > time() || $cv['opt'] === 'out') continue;
    $fl = $cv['fl']; $ok = wb_conv($p, function (&$x) use ($fl) { if (empty($x['fl']) || $x['fl']['w'] !== 'delay' || $x['fl']['at'] !== $fl['at']) return false; unset($x['fl']); return true; });
    if ($ok !== true) continue;
    $f = wbf_get($fl['f']); if ($f && !empty($f['on'])) { wbf_exec($p, $f, $fl['n'], isset($fl['v']) ? $fl['v'] : array()); $n++; }
  }
  return $n;
}

/* ---------- browser actions ---------- */
function wbf_private($act, $d) {
  if ($act === 'wb_flows') {
    $st = jread(wb_dir() . '/flowstats.json', array()); $live = array();
    foreach (wb_convs() as $cv) if (!empty($cv['fl'])) $live[$cv['fl']['f']] = (isset($live[$cv['fl']['f']]) ? $live[$cv['fl']['f']] : 0) + 1;
    $out = array(); foreach (wbf_all() as $f) { $f['stats'] = isset($st[$f['id']]) ? $st[$f['id']] : array(); $f['live'] = isset($live[$f['id']]) ? $live[$f['id']] : 0; $out[] = $f; }
    out(array('ok' => true, 'flows' => $out));
  }
  /* v271: the AI makes a whole flow from a few words (typed or spoken) — returned as a draft to check in the builder */
  if ($act === 'wb_flow_ai') {
    $ask = mb_substr(trim((string)(isset($d['prompt']) ? $d['prompt'] : '')), 0, 2000); if (mb_strlen($ask) < 8) fail('Tell the AI what the flow should do — e.g. "When someone says hi, show 3 buttons: price, demo, talk to us…"');
    $c = wb_cfg(); $ai = isset($c['ai']) ? $c['ai'] + wb_ai_defaults() : wb_ai_defaults();
    $sys = 'You design WhatsApp chat flows (chatbots) for ' . ($ai['biz'] !== '' ? $ai['biz'] : 'a business') . '. About the business: ' . mb_substr((string)$ai['about'], 0, 1200) . "\n"
      . "Reply with ONLY JSON, no markdown: {\"name\":\"short flow name\",\"nodes\":[...],\"edges\":[...]}\n"
      . "Node = {\"id\":\"short id\",\"type\":TYPE,\"data\":{...}}. Edge = {\"f\":fromId,\"h\":exit,\"t\":toId}.\n"
      . "TYPES and data:\n"
      . "start {trig:'keyword'|'first'|'any', kw:'hi, hello'} — exactly ONE start. exit 'out'.\n"
      . "text {text} exit 'out'. Use {{first_name}} for the customer's first name and {{var}} for saved answers.\n"
      . "buttons {text, btns:[{t:'max 20 chars'}] (1-3), var:'save_choice_as'} exits 'b0','b1','b2' (one per button) and 'other'.\n"
      . "list {text, btn:'View options', rows:[{t:'max 24 chars', d:'short description'}] (2-10), var} exits 'r0','r1',… and 'other'.\n"
      . "cta {text, label:'max 20 chars', url:'https://…'} exit 'out'.\n"
      . "ask {text:'question', var:'snake_case_name', kind:'text'|'email'|'phone'|'number', err:'message when the answer is wrong'} exit 'out'.\n"
      . "lead {name:'{{your_name}}', email:'{{email}}', need:'{{need}}'} saves the lead. exit 'out'.\n"
      . "notify {text:'alert for the team'} exit 'out'. tag {add:'hot, demo'} exit 'out'. delay {mins:5} exit 'out'.\n"
      . "human {text:'Connecting you with our team 🙏'} (ends). ai {} (the AI Chat Buddy takes over, ends). end {} (ends).\n"
      . "Rules: follow the user's request exactly; friendly short messages in the user's language (Hindi/Hinglish/English as asked); every path ends in end, human or ai; connect every button/list row; ask for name before using {{your_name}}; save leads when contact details are collected; 3-14 nodes; use real links from the business info or the request, else 'https://'.";
    /* v272: the approved templates it may use (a template also works after 24 h) */
    if (!empty($d['tpl'])) { $tl = array(); foreach (jread(wb_dir() . '/tpls.json', array()) as $tp) { if (strtoupper(isset($tp['status']) ? $tp['status'] : '') !== 'APPROVED') continue; $bt = ''; $nv = 0; foreach (isset($tp['components']) ? $tp['components'] : array() as $cmp) if (strtoupper($cmp['type']) === 'BODY') { $bt = isset($cmp['text']) ? $cmp['text'] : ''; if (preg_match_all('/\{\{(\d+)\}\}/', $bt, $mm)) $nv = max(array_map('intval', $mm[1])); }
        $tl[] = $tp['name'] . ' | ' . $tp['lang'] . ' | ' . $nv . ' blanks | "' . mb_substr(preg_replace('/\s+/', ' ', $bt), 0, 160) . '"'; if (count($tl) >= 25) break; }
      if ($tl) $sys .= "\ntemplate {name, lang, vars:[{v:'{{first_name}}'}, …one per blank]} exit 'out' — an approved WhatsApp template; use one when it fits the request (e.g. a welcome or offer). Approved templates (name | lang | blanks | text):\n" . implode("\n", $tl); }
    try { $o = (string)wb_ai_text($sys, "Make this flow:\n" . $ask, 3500); } catch (Throwable $e) { fail(wb_ai_why($e->getMessage())); }
    if (trim($o) === '') fail('No AI key yet — add one in AI Chat Buddy → AI key.');
    $j = json_decode(preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($o)), true);
    if (!is_array($j) && preg_match('/\{[\s\S]*\}/', $o, $m)) $j = json_decode($m[0], true);
    if (!is_array($j) || empty($j['nodes'])) fail('The AI answer was not a flow — try again, or say it in more detail.');
    foreach ($j['nodes'] as &$n) { if (!is_array($n)) continue; $n['id'] = preg_replace('/[^a-z0-9_-]/i', '', (string)(isset($n['id']) ? $n['id'] : '')) ?: 'n' . bin2hex(random_bytes(3)); if (isset($n['data']['btns'])) foreach ($n['data']['btns'] as &$b) if (!is_array($b)) $b = array('t' => (string)$b); unset($b); if (isset($n['data']['rows'])) foreach ($n['data']['rows'] as &$r) if (!is_array($r)) $r = array('t' => (string)$r, 'd' => ''); unset($r); } unset($n);
    $f = wbf_clean(array('name' => isset($j['name']) ? $j['name'] : 'AI flow', 'nodes' => $j['nodes'], 'edges' => isset($j['edges']) ? $j['edges'] : array(), 'on' => false));
    $starts = array_values(array_filter($f['nodes'], function ($n) { return $n['type'] === 'start'; }));
    if (!$starts) { array_unshift($f['nodes'], array('id' => 's', 'type' => 'start', 'x' => 0, 'y' => 0, 'data' => array('trig' => 'keyword', 'kw' => 'hi, hello', 'match' => 'contains'))); if (count($f['nodes']) > 1) $f['edges'][] = array('f' => 's', 'h' => 'out', 't' => $f['nodes'][1]['id']); }
    elseif (count($starts) > 1) { $keep = $starts[0]['id']; $f['nodes'] = array_values(array_filter($f['nodes'], function ($n) use ($keep) { return $n['type'] !== 'start' || $n['id'] === $keep; })); }
    /* lay the steps out left → right by depth, so the canvas is readable */
    $st = null; foreach ($f['nodes'] as $n) if ($n['type'] === 'start') $st = $n['id'];
    $depth = array($st => 0); $q = array($st);
    while ($q) { $a = array_shift($q); foreach ($f['edges'] as $e) if ($e['f'] === $a && !isset($depth[$e['t']])) { $depth[$e['t']] = $depth[$a] + 1; $q[] = $e['t']; } }
    $row = array(); foreach ($f['nodes'] as &$n) { $dd = isset($depth[$n['id']]) ? $depth[$n['id']] : (max($depth) + 1); $r = isset($row[$dd]) ? $row[$dd] : 0; $row[$dd] = $r + 1; $n['x'] = 40 + $dd * 360; $n['y'] = 80 + $r * 230; if ($n['type'] === 'start' && !isset($n['data']['match'])) $n['data']['match'] = 'contains'; } unset($n);
    out(array('ok' => true, 'flow' => $f));
  }
  if ($act === 'wb_flow_save') {
    $f = wbf_clean(isset($d['flow']) && is_array($d['flow']) ? $d['flow'] : array());
    $cnt = 0; foreach ($f['nodes'] as $n) if ($n['type'] === 'start') $cnt++;
    if ($cnt !== 1) fail('A flow needs exactly one Start step.');
    $f['u'] = time();
    $all = jmutate(wbf_file(), array(), function (&$a) use ($f) { $hit = false; foreach ($a as $i => $x) if ($x['id'] === $f['id']) { $f['c'] = isset($x['c']) ? $x['c'] : time(); $a[$i] = $f; $hit = true; } if (!$hit) { if (count($a) >= 100) return false; $f['c'] = time(); $a[] = $f; } return $f; });
    if ($all === false) fail('You can keep up to 100 flows — delete an old one first.');
    out(array('ok' => true, 'flow' => $all));
  }
  if ($act === 'wb_flow_del') {
    $id = isset($d['id']) ? (string)$d['id'] : '';
    jmutate(wbf_file(), array(), function (&$a) use ($id) { $a = array_values(array_filter($a, function ($x) use ($id) { return $x['id'] !== $id; })); });
    jmutate(wb_dir() . '/convs.json', array(), function (&$all) use ($id) { foreach ($all as &$cv) if (!empty($cv['fl']) && $cv['fl']['f'] === $id) unset($cv['fl']); });
    out(array('ok' => true));
  }
  if ($act === 'wb_flow_on') {
    $id = isset($d['id']) ? (string)$d['id'] : ''; $on = !empty($d['on']);
    jmutate(wbf_file(), array(), function (&$a) use ($id, $on) { foreach ($a as &$x) if ($x['id'] === $id) { $x['on'] = $on; $x['u'] = time(); } });
    out(array('ok' => true));
  }
}
