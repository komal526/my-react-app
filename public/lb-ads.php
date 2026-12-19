<?php
/* v274 — Meta Ad Launcher: run Facebook / Instagram ads for a landing page or straight into WhatsApp (click-to-WhatsApp).
   Each account connects its OWN Meta ad account (a token with ads_management, kept encrypted on the server — never sent back).
   Ads are created PAUSED by default, so nothing spends money until you switch them on (here or in Meta Ads Manager). */
if (!isset($ME)) exit;
function ads_file() { global $DATA, $KID; return $DATA . '/ads-' . $KID . '.json'; }
function ads_cfg() { return jread(ads_file(), array()); }
function ads_g() { return rtrim(getenv('LB_GRAPH_URL') ?: 'https://graph.facebook.com/v21.0', '/'); }
function ads_tok() { global $DATA; $c = ads_cfg(); if (empty($c['enc'])) fail('Connect your Meta ad account first (step "Connect").'); return ai_dec($c['enc'], $DATA); }
function ads_api($method, $path, $params = array(), $tok = null) {
  $tok = $tok === null ? ads_tok() : $tok; $url = ads_g() . '/' . ltrim($path, '/');
  $ch = curl_init(); $params['access_token'] = $tok;
  if ($method === 'GET') curl_setopt($ch, CURLOPT_URL, $url . (strpos($url, '?') === false ? '?' : '&') . http_build_query($params));
  else { curl_setopt($ch, CURLOPT_URL, $url); curl_setopt($ch, CURLOPT_POST, true); foreach ($params as $k => $v) if (is_array($v)) $params[$k] = json_encode($v); curl_setopt($ch, CURLOPT_POSTFIELDS, $params); }
  curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 40, CURLOPT_CONNECTTIMEOUT => 10));
  $b = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $ce = curl_error($ch); curl_close($ch);
  if ($b === false) return array(null, 'Could not reach Meta: ' . $ce);
  $j = json_decode($b, true);
  if ($code >= 400 || isset($j['error'])) { $e = isset($j['error']) ? $j['error'] : array(); $m = isset($e['error_user_msg']) && $e['error_user_msg'] !== '' ? $e['error_user_msg'] : (isset($e['message']) ? $e['message'] : 'HTTP ' . $code);
    if (isset($e['code']) && (int)$e['code'] === 190) $m = 'Your Meta token expired or was removed — connect again. (' . $m . ')';
    return array(null, $m); }
  return array($j, '');
}
function ads_act($c) { $a = preg_replace('/\D/', '', isset($c['act']) ? (string)$c['act'] : ''); if ($a === '') fail('Pick your ad account first.'); return 'act_' . $a; }

/* ---- connect: token + ad account + Facebook page (+ Instagram, pixel) ---- */
if ($act === 'ads_get') {
  $c = ads_cfg(); unset($c['enc']);
  out(array('ok' => true, 'cfg' => $c + array('connected' => !empty(ads_cfg()['enc']))));
}
if ($act === 'ads_connect') {
  $c = ads_cfg(); $tok = trim((string)(isset($d['token']) ? $d['token'] : ''));
  if ($tok === '' && !empty($c['enc'])) $tok = ai_dec($c['enc'], $DATA);
  if ($tok === '') fail('Paste your Meta access token (with ads_management permission).');
  list($me, $e) = ads_api('GET', 'me', array('fields' => 'id,name'), $tok); if ($e !== '') fail($e);
  list($acts, $e) = ads_api('GET', 'me/adaccounts', array('fields' => 'account_id,name,currency,account_status,amount_spent,balance', 'limit' => 50), $tok); if ($e !== '') fail($e);
  list($pages, $e2) = ads_api('GET', 'me/accounts', array('fields' => 'id,name,instagram_business_account{id,username}', 'limit' => 50), $tok);
  $c['enc'] = ai_enc($tok, $DATA); $c['tail'] = substr($tok, -4); $c['who'] = isset($me['name']) ? $me['name'] : ''; $c['at'] = time();
  foreach (array('act', 'page', 'ig', 'pixel') as $k) if (isset($d[$k])) $c[$k] = preg_replace('/[^0-9A-Za-z_]/', '', (string)$d[$k]);
  jwrite(ads_file(), $c); @chmod(ads_file(), 0600);
  $A = array(); foreach (isset($acts['data']) ? $acts['data'] : array() as $a) $A[] = array('id' => $a['account_id'], 'name' => $a['name'], 'cur' => isset($a['currency']) ? $a['currency'] : '', 'st' => isset($a['account_status']) ? (int)$a['account_status'] : 0);
  $P = array(); foreach (isset($pages['data']) ? $pages['data'] : array() as $pg) $P[] = array('id' => $pg['id'], 'name' => $pg['name'], 'ig' => isset($pg['instagram_business_account']['id']) ? $pg['instagram_business_account']['id'] : '', 'igu' => isset($pg['instagram_business_account']['username']) ? $pg['instagram_business_account']['username'] : '');
  $o = $c; unset($o['enc']);
  out(array('ok' => true, 'cfg' => $o + array('connected' => true), 'accounts' => $A, 'pages' => $P, 'pageErr' => $e2));
}
if ($act === 'ads_disconnect') { @unlink(ads_file()); out(array('ok' => true)); }

/* ---- audience helpers ---- */
if ($act === 'ads_interests') {
  $q = trim((string)(isset($d['q']) ? $d['q'] : '')); if (mb_strlen($q) < 2) out(array('ok' => true, 'list' => array()));
  list($j, $e) = ads_api('GET', 'search', array('type' => 'adinterest', 'q' => $q, 'limit' => 12, 'locale' => 'en_US')); if ($e !== '') fail($e);
  $l = array(); foreach (isset($j['data']) ? $j['data'] : array() as $x) $l[] = array('id' => $x['id'], 'name' => $x['name'], 'size' => isset($x['audience_size_upper_bound']) ? (int)$x['audience_size_upper_bound'] : 0, 'path' => isset($x['path']) ? implode(' › ', (array)$x['path']) : '');
  out(array('ok' => true, 'list' => $l));
}
if ($act === 'ads_cities') {
  $q = trim((string)(isset($d['q']) ? $d['q'] : '')); if (mb_strlen($q) < 2) out(array('ok' => true, 'list' => array()));
  list($j, $e) = ads_api('GET', 'search', array('type' => 'adgeolocation', 'location_types' => array('city', 'region'), 'q' => $q, 'country_code' => 'IN', 'limit' => 10)); if ($e !== '') fail($e);
  $l = array(); foreach (isset($j['data']) ? $j['data'] : array() as $x) $l[] = array('key' => $x['key'], 'name' => $x['name'] . (isset($x['region']) && $x['type'] === 'city' ? ', ' . $x['region'] : ''), 'type' => $x['type']);
  out(array('ok' => true, 'list' => $l));
}
function ads_targeting($t) {
  $o = array('age_min' => max(18, min(65, (int)(isset($t['amin']) ? $t['amin'] : 25))), 'age_max' => max(18, min(65, (int)(isset($t['amax']) ? $t['amax'] : 45))));
  $g = isset($t['gender']) ? (string)$t['gender'] : 'all'; if ($g === 'men') $o['genders'] = array(1); elseif ($g === 'women') $o['genders'] = array(2);
  $geo = array(); $cities = array(); $regions = array();
  foreach (isset($t['places']) && is_array($t['places']) ? $t['places'] : array() as $p) { if (empty($p['key'])) continue; if ($p['type'] === 'region') $regions[] = array('key' => (string)$p['key']); else $cities[] = array('key' => (string)$p['key'], 'radius' => 25, 'distance_unit' => 'kilometer'); }
  if ($cities) $geo['cities'] = array_slice($cities, 0, 25); if ($regions) $geo['regions'] = array_slice($regions, 0, 25);
  if (!$cities && !$regions) $geo['countries'] = array('IN');
  $o['geo_locations'] = $geo;
  $int = array(); foreach (isset($t['interests']) && is_array($t['interests']) ? $t['interests'] : array() as $x) if (!empty($x['id'])) $int[] = array('id' => (string)$x['id'], 'name' => (string)(isset($x['name']) ? $x['name'] : ''));
  if ($int) $o['flexible_spec'] = array(array('interests' => array_slice($int, 0, 25)));
  $o['targeting_automation'] = array('advantage_audience' => empty($int) ? 1 : 0);
  return $o;
}
if ($act === 'ads_estimate') {
  $c = ads_cfg(); $t = ads_targeting(isset($d['t']) ? $d['t'] : array());
  list($j, $e) = ads_api('GET', ads_act($c) . '/reachestimate', array('targeting_spec' => $t)); if ($e !== '') fail($e);
  $x = isset($j['data']) ? $j['data'] : array(); out(array('ok' => true, 'lo' => isset($x['users_lower_bound']) ? (int)$x['users_lower_bound'] : 0, 'hi' => isset($x['users_upper_bound']) ? (int)$x['users_upper_bound'] : 0));
}

/* ---- launch: campaign → ad set → picture → creative → ad (all PAUSED unless you say "start now") ---- */
if ($act === 'ads_launch') {
  @set_time_limit(120); $c = ads_cfg(); $A = ads_act($c); $x = isset($d['ad']) && is_array($d['ad']) ? $d['ad'] : array();
  $dest = isset($x['dest']) && $x['dest'] === 'whatsapp' ? 'whatsapp' : 'web';
  $page = preg_replace('/\D/', '', isset($c['page']) ? (string)$c['page'] : ''); if ($page === '') fail('Pick your Facebook page in "Connect".');
  $url = trim((string)(isset($x['url']) ? $x['url'] : '')); if ($dest === 'web' && !preg_match('#^https://\S+$#', $url)) fail('Pick a published landing page (it needs an https:// link).');
  $text = trim((string)(isset($x['text']) ? $x['text'] : '')); $head = trim((string)(isset($x['head']) ? $x['head'] : '')); $desc = trim((string)(isset($x['desc']) ? $x['desc'] : ''));
  if ($text === '' || $head === '') fail('Write the ad text and the headline.');
  $img = trim((string)(isset($x['img']) ? $x['img'] : '')); if (!preg_match('#^https?://\S+$#', $img)) fail('Add a picture for the ad.');
  $budget = (int)round((float)(isset($x['budget']) ? $x['budget'] : 500) * 100); if ($budget < 10000) fail('The daily budget must be at least ₹100.');
  $name = mb_substr(trim((string)(isset($x['name']) ? $x['name'] : '')) ?: ('Crecapo · ' . date('j M H:i')), 0, 80); $start = !empty($x['start']) ? 'ACTIVE' : 'PAUSED';
  $cta = preg_replace('/[^A-Z_]/', '', strtoupper((string)(isset($x['cta']) ? $x['cta'] : ($dest === 'whatsapp' ? 'WHATSAPP_MESSAGE' : 'LEARN_MORE'))));
  $done = array();
  /* 1. campaign */
  list($cp, $e) = ads_api('POST', $A . '/campaigns', array('name' => $name, 'objective' => $dest === 'whatsapp' ? 'OUTCOME_ENGAGEMENT' : 'OUTCOME_TRAFFIC', 'status' => $start, 'special_ad_categories' => array(), 'is_adset_budget_sharing_enabled' => 'false'));
  if ($e !== '') fail('Campaign: ' . $e); $done['campaign'] = $cp['id'];
  /* 2. ad set */
  $as = array('name' => $name . ' · audience', 'campaign_id' => $cp['id'], 'daily_budget' => $budget, 'billing_event' => 'IMPRESSIONS', 'bid_strategy' => 'LOWEST_COST_WITHOUT_CAP', 'status' => $start, 'targeting' => ads_targeting(isset($x['t']) ? $x['t'] : array()));
  if ($dest === 'whatsapp') { $as['optimization_goal'] = 'CONVERSATIONS'; $as['destination_type'] = 'WHATSAPP'; $as['promoted_object'] = array('page_id' => $page); }
  else { $as['optimization_goal'] = 'LANDING_PAGE_VIEWS'; $as['destination_type'] = 'WEBSITE'; }
  if (!empty($x['from']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $x['from'])) $as['start_time'] = $x['from'] . 'T00:00:00+0530';
  if (!empty($x['to']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $x['to'])) $as['end_time'] = $x['to'] . 'T23:59:00+0530';
  list($set, $e) = ads_api('POST', $A . '/adsets', $as); if ($e !== '') fail('Audience / budget: ' . $e . ' (the campaign was made as a draft in Ads Manager — you can delete it there).'); $done['adset'] = $set['id'];
  /* 3. picture → Meta */
  $bytes = ''; if (preg_match('#/sites/_u/#', $img) && isset($SITES)) { $loc = $SITES . '/_u/' . preg_replace('#^.*/sites/_u/#', '', parse_url($img, PHP_URL_PATH)); if (is_file($loc)) $bytes = (string)@file_get_contents($loc); }
  if ($bytes === '') { $ch = curl_init($img); curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 25)); $bytes = (string)curl_exec($ch); curl_close($ch); }
  if (strlen($bytes) < 500) fail('Could not read the ad picture — upload it again.');
  list($im, $e) = ads_api('POST', $A . '/adimages', array('bytes' => base64_encode($bytes))); if ($e !== '') fail('Picture: ' . $e);
  $hash = ''; foreach (isset($im['images']) ? $im['images'] : array() as $iv) { $hash = $iv['hash']; break; } if ($hash === '') fail('Meta did not accept the picture.');
  /* 4. creative */
  $link = array('message' => $text, 'name' => $head, 'image_hash' => $hash);
  if ($desc !== '') $link['description'] = $desc;
  if ($dest === 'whatsapp') { $link['link'] = 'https://api.whatsapp.com/send'; $link['call_to_action'] = array('type' => 'WHATSAPP_MESSAGE', 'value' => array('app_destination' => 'WHATSAPP')); }
  else { $link['link'] = $url; $link['call_to_action'] = array('type' => $cta ?: 'LEARN_MORE', 'value' => array('link' => $url)); }
  $spec = array('page_id' => $page, 'link_data' => $link); if (!empty($c['ig'])) $spec['instagram_user_id'] = (string)$c['ig'];
  list($cr, $e) = ads_api('POST', $A . '/adcreatives', array('name' => $name . ' · creative', 'object_story_spec' => $spec)); if ($e !== '') fail('Ad design: ' . $e);
  /* 5. ad */
  $ad = array('name' => $name, 'adset_id' => $set['id'], 'creative' => array('creative_id' => $cr['id']), 'status' => $start);
  if ($dest === 'web' && !empty($c['pixel'])) $ad['tracking_specs'] = array(array('action.type' => array('offsite_conversion'), 'fb_pixel' => array((string)$c['pixel'])));
  list($a2, $e) = ads_api('POST', $A . '/ads', $ad); if ($e !== '') fail('Ad: ' . $e);
  $rec = array('id' => $a2['id'], 'campaign' => $cp['id'], 'adset' => $set['id'], 'name' => $name, 'dest' => $dest, 'url' => $url, 'budget' => $budget / 100, 'img' => $img, 'head' => $head, 'st' => $start, 't' => time());
  $all = jread(ads_file(), array()); if (!isset($all['ads'])) $all['ads'] = array(); array_unshift($all['ads'], $rec); $all['ads'] = array_slice($all['ads'], 0, 200); jwrite(ads_file(), $all); @chmod(ads_file(), 0600);
  out(array('ok' => true, 'ad' => $rec));
}

/* ---- my ads: status + results (spend, reach, clicks, leads / chats) ---- */
if ($act === 'ads_list') {
  $c = ads_cfg(); $ads = isset($c['ads']) ? $c['ads'] : array(); $out = array();
  if (!empty($c['enc']) && $ads) {
    $ids = array_slice(array_column($ads, 'campaign'), 0, 50);
    list($j, $e) = ads_api('GET', '', array('ids' => implode(',', $ids), 'fields' => 'status,effective_status,insights.date_preset(maximum){spend,impressions,reach,clicks,ctr,cpc,actions}'));
    foreach ($ads as $a) { $r = isset($j[$a['campaign']]) ? $j[$a['campaign']] : array(); $in = isset($r['insights']['data'][0]) ? $r['insights']['data'][0] : array(); $res = 0;
      foreach (isset($in['actions']) ? $in['actions'] : array() as $ac) if (in_array($ac['action_type'], array('lead', 'onsite_conversion.messaging_conversation_started_7d', 'offsite_conversion.fb_pixel_lead', 'landing_page_view'), true)) $res = max($res, (int)$ac['value']);
      $out[] = $a + array('status' => isset($r['effective_status']) ? $r['effective_status'] : ($e !== '' ? '?' : 'DELETED'), 'spend' => isset($in['spend']) ? (float)$in['spend'] : 0, 'reach' => isset($in['reach']) ? (int)$in['reach'] : 0, 'clicks' => isset($in['clicks']) ? (int)$in['clicks'] : 0, 'ctr' => isset($in['ctr']) ? round((float)$in['ctr'], 2) : 0, 'res' => $res); }
    if ($e !== '') out(array('ok' => true, 'ads' => $out ?: $ads, 'warn' => $e));
  }
  out(array('ok' => true, 'ads' => $out ?: $ads));
}
if ($act === 'ads_status') {
  $id = preg_replace('/\D/', '', (string)(isset($d['campaign']) ? $d['campaign'] : '')); $st = !empty($d['on']) ? 'ACTIVE' : 'PAUSED'; if ($id === '') fail('Which campaign?');
  $c = ads_cfg(); $rec = null; foreach (isset($c['ads']) ? $c['ads'] : array() as $a) if ($a['campaign'] === $id) $rec = $a; if (!$rec) fail('Not one of your ads.');
  foreach (array($rec['campaign'], $rec['adset'], $rec['id']) as $oid) { list(, $e) = ads_api('POST', $oid, array('status' => $st)); if ($e !== '') fail($e); }
  out(array('ok' => true));
}
fail('Unknown ads action');
