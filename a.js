// fb_login_test_vn.js
// Usage: 
// 1) npm i axios uuid querystring https-proxy-agent
// 2) set PROXIES env optionally (comma-separated), e.g. PROXIES="http://user:pass@1.2.3.4:8080,https://5.6.7.8:3128"
// 3) node fb_login_test_vn.js
//
// WARNING: uses real credentials from your request. Use carefully.

const axios = require('axios');
const crypto = require('crypto');
const qs = require('querystring');
const { v4: uuidv4 } = require('uuid');
const { HttpsProxyAgent } = require('https-proxy-agent');

const EMAIL = "khanhshado14@gmail.com";
const PASSWORD = "nakanomiku2011#tk";
const SECRET = "62f8ce9f74b12f84c123cc23437a4a32";
const ENDPOINT = "https://b-graph.facebook.com/auth/login";

// Locales and country codes to test (you can add more)
const LOCALES = ['vi_VN', 'en_US'];
const COUNTRY_CODES = ['VN', 'US'];

// User-Agents to try (FB App style)
const FB_UAS = [
  "Dalvik/2.1.0 (Linux; U; Android 10; Pixel 3 XL Build/QP1A.190711.020) [FBAN/FB4A;FBAV/300.0.0.45.119;FBBV/123456789;FBPN/com.facebook.katana;FBLC/vi_VN;FBBK/1;FBCR/]",
  "Dalvik/2.1.0 (Linux; U; Android 11; SM-G981B Build/RP1A.200720.012) [FBAN/Orca-Android;FBAV/295.0.0.45.119;FBBV/987654321;FBLC/vi_VN;FBCR/]",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 16_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBiOS;FBAV/400.0.0.45.89;FBDV/iPhone14,2;FBLC/vi_VN;FBCR/]"
];

// read proxies from env PROXIES (comma separated) or use single null entry
const proxiesEnv = process.env.PROXIES || '';
const PROXIES = (proxiesEnv.trim() === '') ? [null] : proxiesEnv.split(',').map(s => s.trim()).filter(Boolean);

function randomMachineId(len = 24) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = chars.charAt(Math.floor(Math.random() * 26));
  for (let i = 1; i < len; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

function concatSortedKeyValue(obj) {
  return Object.keys(obj).sort().map(k => `${k}=${obj[k]}`).join('');
}

function computeSig(obj, secret) {
  const concat = concatSortedKeyValue(obj);
  return crypto.createHash('md5').update(concat + secret, 'utf8').digest('hex');
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

async function tryLogin({ locale, countryCode, ua, proxy }) {
  const adid = uuidv4();
  const device_id = uuidv4();
  const family_device_id = uuidv4();
  const machine_id = randomMachineId(24);

  const form = {
    adid,
    email: EMAIL,
    password: PASSWORD,
    format: 'json',
    device_id,
    cpl: 'true',
    family_device_id,
    locale,
    client_country_code: countryCode,
    credentials_type: 'device_based_login_password',
    generate_session_cookies: '1',
    generate_analytics_claim: '1',
    generate_machine_id: '1',
    currently_logged_in_userid: '0',
    irisSeqID: 1,
    try_num: "1",
    enroll_misauth: "false",
    meta_inf_fbmeta: "NO_FILE",
    source: 'login',
    machine_id,
    fb_api_req_friendly_name: 'authenticate',
    fb_api_caller_class: 'com.facebook.account.login.protocol.Fb4aAuthHandler',
    api_key: '882a8490361da98702bf97a021ddc14d',
    access_token: '350685531728|62f8ce9f74b12f84c123cc23437a4a32'
  };

  // compute sig exactly like original
  form.sig = computeSig(form, SECRET);
  const body = qs.stringify(form);

  const headers = {
    'content-type': 'application/x-www-form-urlencoded',
    'x-fb-friendly-name': form.fb_api_req_friendly_name,
    'x-fb-http-engine': 'Liger',
    'user-agent': ua,
    // set Accept-Language according to locale preference
    'accept-language': locale === 'vi_VN' ? 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7' : 'en-US,en;q=0.9'
  };

  const axiosCfg = {
    url: ENDPOINT,
    method: 'POST',
    headers,
    data: body,
    timeout: 25000,
    validateStatus: () => true
  };

  if (proxy) {
    axiosCfg.httpsAgent = new HttpsProxyAgent(proxy);
  }

  try {
    const res = await axios.request(axiosCfg);
    const out = {
      locale,
      countryCode,
      ua,
      proxy,
      status: res.status,
      headers: {
        date: res.headers?.date,
        'x-fb-debug': res.headers?.['x-fb-debug'],
        'x-fb-trace-id': res.headers?.['x-fb-trace-id'],
        'content-type': res.headers?.['content-type']
      },
      data: res.data
    };
    return out;
  } catch (err) {
    return { locale, countryCode, ua, proxy, error: err.message };
  }
}

(async () => {
  console.log('=== fb_login_test_vn START ===');
  console.log('Attempt combinations (locale x country x ua x proxy). Proxies:', PROXIES.length === 1 && !PROXIES[0] ? 'none' : PROXIES);

  // build combinations
  const combos = [];
  for (const locale of LOCALES) {
    for (const cc of COUNTRY_CODES) {
      for (const ua of FB_UAS) {
        for (const proxy of PROXIES) {
          combos.push({ locale, countryCode: cc, ua, proxy });
        }
      }
    }
  }

  // limit number of tries to avoid spamming; adjust as desired
  const MAX_TRIES = Math.min(combos.length, 8);
  console.log(`Total combos: ${combos.length}, will try first ${MAX_TRIES} combos (to avoid spamming).`);

  for (let i = 0; i < MAX_TRIES; i++) {
    const combo = combos[i];
    console.log(`\n[try ${i+1}/${MAX_TRIES}] locale=${combo.locale} country=${combo.countryCode} proxy=${combo.proxy || 'none'}`);
    const res = await tryLogin(combo);
    console.log('=> result status:', res.status || 'error');
    if (res.error) {
      console.error(' network error:', res.error);
      continue;
    }
    console.log(' headers snippet:', res.headers);
    console.log(' response data:', typeof res.data === 'object' ? JSON.stringify(res.data, null, 2) : res.data);

    // quick checks
    if (res.data && res.data.access_token) {
      console.log('✅ GOT access_token! Session cookies count:', Array.isArray(res.data.session_cookies) ? res.data.session_cookies.length : 0);
      break; // stop once success
    }

    if (res.data && res.data.error) {
      const err = res.data.error;
      if (err.code === 368) {
        console.warn('⛔ Facebook returned 368 (temporary block) — try different proxy/IP or wait.');
      } else if (err.error_data && err.error_data.uid) {
        console.warn('🔐 2FA required. error_data present:', err.error_data);
      } else {
        console.warn('❗ Other FB error:', err);
      }
    }

    // small delay before next trial
    await new Promise(r => setTimeout(r, 1200 + Math.floor(Math.random() * 1200)));
  }

  console.log('\n=== DONE ===');
})();
