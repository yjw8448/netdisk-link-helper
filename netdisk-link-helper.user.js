// ==UserScript==
// @name         网盘链接与解压密码助手
// @namespace    https://github.com/yjw8448/netdisk-link-helper
// @homepage      https://github.com/yjw8448/netdisk-link-helper
// @license       AGPL-3.0-or-later
// @version      3.2.7
// @description  全网提取网盘链接与二维码地址并自动配提取码；按资源站点自动记录/复用解压密码；划词识别、打开即带码、网盘页自动填写并提交；百度网盘会员身份/视频加速。整合网盘智能识别助手、网盘自动填写访问码、百度网盘会员青春版、链接直跳助手（中转页直达）。
// @author       Open Source Contributors
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  const TAG = '[ndx]';
  const SCRIPT_VERSION = '3.2.7';
  const MAX_FINDINGS = 300;

  // 网盘站点自身不运行，避免在自己的分享页重复弹面板
  const SKIP_HOST_RES = [
    /^(?:www\.)?(?:pan|yun|eyun)\.baidu\.com$/,
    /^(?:www\.)?(?:aliyundrive|alipan)\.com$/, /^alywp\.net$/,
    /^pan\.quark\.cn$/, /^pan\.xunlei\.com$/,
    /^(?:h5\.)?cloud\.189\.cn$/,
    /^(?:www\.)?(?:123pan\.com|123pan\.cn|123684\.com|123865\.com|123912\.com|123592\.com)$/,
    /^drive\.uc\.cn$/, /^(?:caiyun|yun)\.139\.com$/,
    /(?:^|\.)(?:lanzou[a-z]?|lanzn)\.com$/,
    /^(?:www\.)?115(?:cdn)?\.com$/, /^share\.weiyun\.com$/,
    /^mypikpak\.com$/, /(?:^|\.)cowtransfer\.com$/, /(?:^|\.)wenshushu\.cn$/,
    /(?:^|\.)jianguoyun\.com$/, /^drive\.google\.com$/, /^1drv\.ms$/,
    /^onedrive\.live\.com$/, /^(?:www\.)?dropbox\.com$/, /^mega\.(?:nz|co\.nz)$/,
    /^pan\.wo\.cn$/, /(?:^|\.)yunpan\.(?:360\.cn|com)$/,
    /(?:^|\.)ctfile\.com$/, /^vdisk\.weibo\.com$/,
    /(?:^|\.)feimaoyun\.com$/, /(?:^|\.)terabox\.com$/,
    /^(?:www\.)?mediafire\.com$/
  ];
  if (document.contentType && !/html/i.test(document.contentType)) return;
  const HOST = location.hostname;
  const IS_BAIDU_PAN = /^(?:pan|yun|eyun)\.baidu\.com$/i.test(HOST);

  // 各网盘分享链接规则（匹配规范化后的完整 URL）
  const PROVIDERS = [
    { key: 'baidu', name: '百度网盘', re: /^(?:https?:\/\/)?(?:www\.)?(?:pan|yun|eyun)\.baidu\.com\/(?:s\/[\w~-]+|share\/[^\s#]+|doc\/s\/[\w~-]+|enterprise\/s\/[\w~-]+)/i },
    { key: 'aliyun', name: '阿里云盘', re: /^(?:https?:\/\/)?(?:(?:www\.)?(?:aliyundrive|alipan)\.com\/s\/[A-Za-z0-9]+|alywp\.net\/[A-Za-z0-9]+)/i },
    { key: 'quark', name: '夸克网盘', re: /^(?:https?:\/\/)?pan\.quark\.cn\/s\/[A-Za-z0-9-]+/i },
    { key: 'xunlei', name: '迅雷云盘', re: /^(?:https?:\/\/)?pan\.xunlei\.com\/s\/[\w-]{4,}/i },
    { key: 'tianyi', name: '天翼云盘', re: /^(?:https?:\/\/)?cloud\.189\.cn\/(?:t\/[A-Za-z0-9]+|web\/share\?code=[A-Za-z0-9]+)/i },
    { key: '123pan', name: '123云盘', re: /^(?:https?:\/\/)?(?:www\.)?(?:123pan\.com|123pan\.cn|123684\.com|123865\.com|123912\.com|123592\.com)\/s\/[\w-]{4,}/i },
    { key: 'uc', name: 'UC网盘', re: /^(?:https?:\/\/)?drive\.uc\.cn\/s\/[A-Za-z0-9]+/i },
    { key: 'caiyun', name: '移动云盘', re: /^(?:https?:\/\/)?(?:caiyun|yun)\.139\.com\/(?:shareweb\/#\/[mw]\/i\/|m\/i|w\/i\/|web\/|front\/#\/detail|personal\/share)[^\s"'<>]*/i },
    { key: 'lanzou', name: '蓝奏云', re: /^(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)?(?:lanzou[a-z]?|lanzn)\.com\/[A-Za-z0-9_-]+(?:\/[\w-]+)?/i },
    { key: '115', name: '115网盘', re: /^(?:https?:\/\/)?(?:www\.)?115(?:cdn)?\.com\/s\/[A-Za-z0-9]+/i },
    { key: 'weiyun', name: '腾讯微云', re: /^(?:https?:\/\/)?share\.weiyun\.com\/[A-Za-z0-9]+/i },
    { key: 'cowtransfer', name: '奶牛快传', re: /^(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)?cowtransfer\.com\/s\/[A-Za-z0-9]+/i },
    { key: 'wenshushu', name: '文叔叔', re: /^(?:https?:\/\/)?(?:www\.)?(?:wenshushu|ws28)\.cn\/(?:k|box|f)\/[A-Za-z0-9]+/i },
    { key: 'jianguoyun', name: '坚果云', re: /^(?:https?:\/\/)?(?:www\.)?jianguoyun\.com\/p\/[\w-]+/i },
    { key: 'wo', name: '联通云盘', re: /^(?:https?:\/\/)?(?:pan\.wo\.cn|panservice\.mail\.wo\.cn)\/s\/[\w_]+/i },
    { key: '360', name: '360云盘', re: /^(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)?(?:yunpan\.360\.cn|yunpan\.com)(?:\/lk)?\/surl_\w{4,}/i },
    { key: 'ctfile', name: '城通网盘', re: /^(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)?(?:ctfile|545c|u062|ghpym)\.com\/\w+\/[A-Za-z0-9-]+/i },
    { key: 'vdisk', name: '新浪微盘', re: /^(?:https?:\/\/)?vdisk\.weibo\.com\/(?:lc|s)\/\w+/i },
    { key: 'feimaoyun', name: '飞猫盘', re: /^(?:https?:\/\/)?(?:www\.)?feimaoyun\.com\/s\/[0-9A-Za-z]+/i },
    { key: 'pikpak', name: 'PikPak', re: /^(?:https?:\/\/)?mypikpak\.com\/s\/[A-Za-z0-9]+/i },
    { key: 'terabox', name: 'Terabox', re: /^(?:https?:\/\/)?(?:www\.)?(?:terabox|1024tera|4funbox)\.com\/(?:s|sharing)\/[A-Za-z0-9_-]+/i },
    { key: 'mega', name: 'Mega', re: /^(?:https?:\/\/)?mega\.(?:nz|co\.nz)\/(?:#F?!|file\/|folder\/)[\w!-]+/i },
    { key: 'gdrive', name: 'Google Drive', re: /^(?:https?:\/\/)?drive\.google\.com\/(?:file\/d\/|drive\/(?:u\/\d+\/)?folders\/|open\?id=)[\w-]+/i },
    { key: 'onedrive', name: 'OneDrive', re: /^(?:https?:\/\/)?(?:1drv\.ms\/[A-Za-z0-9!_-]+|onedrive\.live\.com\/[^\s"'<>]+)/i },
    { key: 'dropbox', name: 'Dropbox', re: /^(?:https?:\/\/)?(?:www\.)?dropbox\.com\/(?:s|scl)\/[A-Za-z0-9_-]+/i },
    { key: 'mediafire', name: 'MediaFire', re: /^(?:https?:\/\/)?(?:www\.)?mediafire\.com\/(?:file|folder)\/[A-Za-z0-9_-]+/i }
  ];

  // 网盘分享页自动填码配置：host 匹配页面域名，input/button 为提取码输入框与提交按钮选择器
  const HOST_PROVIDERS = [
    { key: 'baidu', name: '百度网盘', host: /(?:pan|e?yun)\.baidu\.com$/i, input: ['#accessCode', '.share-access-code', '#wpdoc-share-page > .u-dialog__wrapper .u-input__inner'], button: ['#submitBtn', '.share-access .g-button', '#wpdoc-share-page > .u-dialog__wrapper .u-btn--primary'] },
    { key: 'aliyun', name: '阿里云盘', host: /^(?:www\.)?(?:aliyundrive|alipan)\.com$|^alywp\.net$/i, input: ['form input[name="pwd"]', 'form .ant-input', 'form input[type="text"]'], button: ['form .button--fep7l', 'form button[type="submit"]'] },
    { key: 'weiyun', name: '腾讯微云', host: /^share\.weiyun\.com$/i, input: ['.mod-card-s input[type=password]', 'input.pw-input', '#inputPassword'], button: ['.mod-card-s .btn-main', '.pw-btn-wrap button.btn', '#submit_pwd'] },
    { key: 'lanzou', name: '蓝奏云', host: /^(?:[a-z0-9-]+\.)?(?:lanzou[a-z]?|lanzn)\.com$/i, input: ['#pwd'], button: ['.passwddiv-btn', '#sub'] },
    { key: 'tianyi', name: '天翼云盘', host: /^(?:h5\.)?cloud\.189\.cn$/i, input: ['.access-code-item #code_txt', 'input.access-code-input'], button: ['.access-code-item .visit', '.btn.btn-primary', '.button'] },
    { key: 'caiyun', name: '移动云盘', host: /^(?:caiyun|yun)\.139\.com$/i, input: ['.token-form input[type=text]', '.input-txt'], button: ['.token-form .btn-token', '.btn.btn-l.btn-main'] },
    { key: 'xunlei', name: '迅雷云盘', host: /^pan\.xunlei\.com$/i, input: ['.pass-input-wrap .td-input__inner'], button: ['.pass-input-wrap .td-button', '#__nuxt .td-button'] },
    { key: '123pan', name: '123云盘', host: /^(?:www\.)?(?:123pan\.(?:com|cn)|123684\.com|123865\.com|123912\.com|123592\.com)$/i, input: ['.ca-fot input', '.appinput .appinput', '.ant-input:not(.ant-input-borderless)'], button: ['.ca-fot button', '.appinput button', '.ant-input~button'] },
    { key: 'quark', name: '夸克网盘', host: /^pan\.quark\.cn$/i, input: ['.ant-input'], button: ['.ant-btn-primary'] },
    { key: 'uc', name: 'UC网盘', host: /^drive\.uc\.cn$/i, input: ["input[class*='ShareReceivePC--input']", '.input-wrap input'], button: ["button[class*='ShareReceivePC--submit-btn']", '.input-wrap button'] },
    { key: '115', name: '115网盘', host: /^(?:www\.)?115\.com$/i, input: ['.form-decode input', '.form-item input[placeholder="请输入访问码"]'], button: ['.form-decode .submit a', '.form-decode>.submit>a[btn="confirm"]'] },
    { key: 'cowtransfer', name: '奶牛快传', host: /(?:^|\.)cowtransfer\.com$/i, input: ['.receive-code-input input'], button: ['.open-button'] },
    { key: 'ctfile', name: '城通网盘', host: /(?:^|\.)(?:ctfile|545c|u062|ghpym)\.com$/i, input: ['#passcode'], button: ['.card-body button', '[onclick="verify_passcode()"]'] },
    { key: 'jianguoyun', name: '坚果云', host: /^(?:www\.)?jianguoyun\.com$/i, input: ['input[type=password]', '#access-pwd'], button: ['.ok-button', '.confirm-button', '.action-button.ok-button'] },
    { key: 'wenshushu', name: '文叔叔', host: /^(?:www\.)?(?:wenshushu|ws28)\.cn$/i, input: ['.pwd-inp .ivu-input'], button: ['.pwd-inp .ivu-btn'] },
    { key: 'wo', name: '联通云盘', host: /^(?:pan\.wo\.cn|panservice\.mail\.wo\.cn)$/i, input: ['input.el-input__inner', '.van-field__control'], button: ['.s-button', '.share-code button'] },
    { key: '360', name: '360云盘', host: /(?:^|\.)(?:yunpan\.360\.cn|yunpan\.com)$/i, input: ['.pwd-input'], button: ['.submit-btn'] },
    { key: 'vdisk', name: '新浪微盘', host: /^vdisk\.weibo\.com$/i, input: ['#keypass', '#access_code'], button: ['.search_btn_wrap a', '#linkcommon_btn'] },
    { key: 'mega', name: 'Mega', host: /^mega\.(?:nz|co\.nz)$/i, input: ['.dlkey-dialog input'], button: ['.dlkey-dialog .fm-dialog-new-folder-button'] }
  ];

  // 通用 URL 候选（可无协议头；路径仅 ASCII，遇中文自动截断）
  const CANDIDATE_RE = /(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?::\d{2,5})?(?:\/[A-Za-z0-9\-._~%!$&()*+,;=:@\/?#]*)?/g;
  const UNWRAP_KEYS = ['url', 'u', 'to', 'target', 'link', 'href', 'redirect', 'redirect_url', 'goto', 'jump', 'data'];
  const QR_PARAM_KEYS = ['data', 'url', 'chl', 'text', 'content', 'qrcode', 'qrdata', 'link', 'target', 'value', 'q', 'msg'];
  const CARRIER_ATTRS = ['data-link', 'data-url', 'data-href', 'data-share-url', 'data-shareurl', 'data-clipboard-text', 'data-clipboard', 'data-copy', 'data-copy-text', 'data-download-url', 'data-feedback-url', 'onclick', 'value'];
  const CARRIER_SELECTOR = '[data-link],[data-url],[data-href],[data-share-url],[data-shareurl],[data-clipboard-text],[data-clipboard],[data-copy],[data-copy-text],[data-download-url],[data-feedback-url],[onclick],input,textarea';

  function decodeEntities(s) {
    return String(s).replace(/&amp;/gi, '&').replace(/&#0*38;?/g, '&').replace(/&#x0*26;?/gi, '&');
  }

  function normalizeUrl(raw) {
    let s = decodeEntities(String(raw || '').trim());
    if (!s) return '';
    s = s.replace(/^[<("'“‘]+/, '');
    s = s.replace(/[.,;:!?'"”’》」』】）]+$/g, '');
    if (s.startsWith('//')) s = 'https:' + s;
    else if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    // 链接被从外层 query 解码出来时，后面会粘上外层的 &typeName=... 等参数（没有 ? 引导）
    const qIdx = s.indexOf('?');
    const ampIdx = s.indexOf('&');
    if (ampIdx >= 0 && (qIdx < 0 || ampIdx < qIdx)) s = s.slice(0, ampIdx);
    while (s.endsWith(')') && (s.match(/\(/g) || []).length < (s.match(/\)/g) || []).length) s = s.slice(0, -1);
    return s;
  }

  function classify(url) {
    for (let i = 0; i < PROVIDERS.length; i++) {
      if (PROVIDERS[i].re.test(url)) return PROVIDERS[i];
    }
    return null;
  }

  function pwdFromUrl(url) {
    const m = String(url).match(/[?&](?:pwd|password|passcode|p)=([A-Za-z0-9]{3,8})/i);
    return m ? m[1] : null;
  }

  /* ------------------------------ 通用工具 / 存储 / 打开 ------------------------------ */

  function detectHostProvider(hostname) {
    for (let i = 0; i < HOST_PROVIDERS.length; i++) {
      if (HOST_PROVIDERS[i].host.test(hostname)) return HOST_PROVIDERS[i];
    }
    return null;
  }

  function gmGet(key, def) {
    try { if (typeof GM_getValue === 'function') return GM_getValue(key, def); } catch (e) {}
    return def;
  }

  function gmSet(key, val) {
    try {
      if (typeof GM_setValue === 'function') {
        const r = GM_setValue(key, val);
        if (r && typeof r.catch === 'function') r.catch(function () {});
      }
    } catch (e) {}
  }

  // 把网盘链接归一成分享页 key：去掉 pwd/p 等提取码参数和 hash
  function shareKey(url) {
    try {
      const u = new URL(url, location.href);
      ['pwd', 'p', 'password', 'passcode'].forEach(function (k) { u.searchParams.delete(k); });
      u.hash = '';
      return u.origin + u.pathname + (u.search || '');
    } catch (e) {
      return String(url || '').replace(/[?#].*$/, '');
    }
  }

  // 打开网盘时把提取码融进链接：?pwd=code#code（已有 hash 的只加 query）
  function buildOpenUrl(url, code) {
    if (!code) return url;
    if (/[?&](?:pwd|p|password|passcode)=/i.test(url)) return url;
    const c = encodeURIComponent(code);
    const sep = url.indexOf('?') >= 0 ? '&' : '?';
    if (url.indexOf('#') >= 0) return url + sep + 'pwd=' + c;
    return url + sep + 'pwd=' + c + '#' + c;
  }

  function openUrl(u, active) {
    const act = active === undefined ? !!getSetting('activeOpen') : !!active;
    try {
      if (typeof GM_openInTab === 'function') {
        GM_openInTab(u, { active: act });
        return;
      }
    } catch (e) {}
    window.open(u, '_blank');
  }

  const MEM_KEY = 'ndx_code_history_v1';
  let memCache = null;

  function getMem() {
    if (memCache) return memCache;
    const v = gmGet(MEM_KEY, null);
    memCache = (v && typeof v === 'object') ? v : {};
    return memCache;
  }

  function rememberCode(url, code) {
    if (!url || !code) return;
    const k = shareKey(url);
    if (!k) return;
    const m = getMem();
    if (m[k] === code) return;
    m[k] = code;
    const keys = Object.keys(m);
    if (keys.length > 300) delete m[keys[0]];
    gmSet(MEM_KEY, m);
  }

  function lookupCode(url) {
    return getMem()[shareKey(url)] || null;
  }

  /* ------------------------------ 解压密码：按资源站点记录 ------------------------------ */

  const UNZIP_KEY = 'ndx_unzip_pass_v1';
  let unzipCache = null;

  function getUnzipStore() {
    if (unzipCache) return unzipCache;
    const v = gmGet(UNZIP_KEY, null);
    unzipCache = (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    return unzipCache;
  }

  function saveUnzipStore() { gmSet(UNZIP_KEY, unzipCache); }

  function siteKey() {
    return String((typeof HOST !== 'undefined' && HOST) || location.hostname || '').toLowerCase();
  }

  function unzipRecords(site) {
    const s = site || siteKey();
    const list = getUnzipStore()[s];
    return Array.isArray(list) ? list : [];
  }

  function parseUnzipPass(text) {
    const s = String(text || '');
    const res = [UNZIP_CODE_CN_RE, UNZIP_CODE_EN_RE];
    for (let i = 0; i < res.length; i++) {
      res[i].lastIndex = 0;
      const m = res[i].exec(s);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function rememberUnzip(text, url) {
    if (!getSetting('unzipRecord')) return '';
    const pass = parseUnzipPass(text);
    const site = siteKey();
    if (!pass || !site) return '';
    const store = getUnzipStore();
    const list = Array.isArray(store[site]) ? store[site] : [];
    const page = String(url || location.href || '');
    const hit = list.find(function (x) { return x && x.pass === pass; });
    if (hit) { hit.time = Date.now(); hit.url = page; }
    else list.unshift({ pass: pass, url: page, time: Date.now() });
    store[site] = list.slice(0, 12);
    // 全局上限 200 条，淘汰最旧记录
    let total = 0;
    Object.keys(store).forEach(function (k) { total += store[k].length; });
    if (total > 200) {
      const all = [];
      Object.keys(store).forEach(function (k) { store[k].forEach(function (x) { all.push({ k: k, x: x }); }); });
      all.sort(function (a, b) { return (b.x.time || 0) - (a.x.time || 0); });
      const keep = new Set(all.slice(0, 200).map(function (o) { return o.k + '\u0000' + o.x.pass; }));
      const trimmed = {};
      Object.keys(store).forEach(function (k) {
        const kept = store[k].filter(function (x) { return keep.has(k + '\u0000' + x.pass); });
        if (kept.length) trimmed[k] = kept;
      });
      unzipCache = trimmed;
    }
    saveUnzipStore();
    try { updateUnzipChip(); } catch (e) {}
    return pass;
  }

  function currentUnzipPass() {
    const list = unzipRecords();
    if (!list.length) return '';
    let path = '';
    try { path = new URL(location.href).pathname; } catch (e) {}
    const close = list.find(function (x) {
      try { return new URL(x.url || '', location.href).pathname === path; } catch (e) { return false; }
    });
    return (close || list[0]).pass || '';
  }

  function deleteUnzipRecord(site, pass) {
    const store = getUnzipStore();
    if (!Array.isArray(store[site])) return;
    store[site] = store[site].filter(function (x) { return x.pass !== pass; });
    if (!store[site].length) delete store[site];
    saveUnzipStore();
    try { updateUnzipChip(); } catch (e) {}
  }

  function clearUnzipRecords() {
    unzipCache = {};
    saveUnzipStore();
    try { updateUnzipChip(); } catch (e) {}
    try { showToast('解压密码记录已清空'); } catch (e) {}
  }

  function resolveCandidate(raw, depth) {
    depth = depth || 0;
    const url = normalizeUrl(raw);
    if (!url) return null;
    const p = classify(url);
    if (p) return { url: url, provider: p };
    if (depth >= 2) return null;

    // 跳转外链：?url=https://pan.baidu.com/...
    try {
      const u = new URL(url);
      for (let i = 0; i < UNWRAP_KEYS.length; i++) {
        const v = u.searchParams.get(UNWRAP_KEYS[i]);
        if (!v) continue;
        const inner = findLinksInText(v, depth + 1);
        if (inner.length) return inner[0];
      }
    } catch (e) {}

    // 整个候选被百分号编码过
    if (/%3a%2f%2f/i.test(url)) {
      try {
        const dec = decodeURIComponent(url);
        if (dec !== url) {
          const inner = findLinksInText(dec, depth + 1);
          if (inner.length) return inner[0];
        }
      } catch (e) {}
    }

    // 候选里嵌着第二个 http(s)://
    const first = raw.search(/https?:\/\//i);
    if (first >= 0) {
      const rest = raw.slice(first + 4).search(/https?:\/\//i);
      if (rest >= 0) {
        const inner = findLinksInText(raw.slice(first + 4 + rest), depth + 1);
        if (inner.length) return inner[0];
      }
    }
    return null;
  }

  // 还原常见的中文/点号混淆网盘域名，例如 盘.度.com / pan.度.com / 盘度.com -> pan.baidu.com
  const OBFUSCATED_HOST_RE = /(?:盘|pan)\s*(?:[.。点點]\s*)?度\s*[.。点點]\s*(?:com|cn)/gi;

  function fixObfuscatedText(s) {
    return String(s || '').replace(OBFUSCATED_HOST_RE, 'pan.baidu.com');
  }

  // 归一化中文「点」混淆：
  //   · 连续 2 个及以上「点/點」（中间可夹空白）= 插入式分隔符，删除后拼接（pa点点n -> pan）
  //   · 单个「点/點」= 点号（pan 点 baidu 点 com -> pan.baidu.com）
  // 返回 { text, map }，map[i] 为归一化后第 i 个字符在原文中的下标，供非等长文本链接映射使用。
  function normalizeDots(s) {
    const src = String(s || '');
    let out = '';
    const map = [];
    function trimTail() {
      while (out.length && /\s/.test(out[out.length - 1])) { out = out.slice(0, -1); map.pop(); }
    }
    let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (ch === '点' || ch === '點') {
        let count = 0, j = i, end = i;
        while (j < src.length) {
          if (src[j] === '点' || src[j] === '點') { count++; end = j + 1; j++; continue; }
          if (/\s/.test(src[j])) {
            let k = j;
            while (k < src.length && /\s/.test(src[k])) k++;
            if (k < src.length && (src[k] === '点' || src[k] === '點')) { j = k; continue; }
          }
          break;
        }
        trimTail();
        if (count >= 2) {
          i = end;
          while (i < src.length && /\s/.test(src[i])) i++;
          continue;
        }
        out += '.'; map.push(i);
        i = end;
        while (i < src.length && /\s/.test(src[i])) i++;
        continue;
      }
      if (ch === '.' || ch === '。') {
        trimTail();
        out += '.'; map.push(i);
        i++;
        while (i < src.length && /\s/.test(src[i])) i++;
        continue;
      }
      out += ch; map.push(i); i++;
    }
    return { text: out, map: map };
  }

  // 省略域名的百度网盘分享路径：/s/1XXXXXXXXXXXXXXXXXXXXXX?pwd=xxxx
  // 只认百度特征 ID（以 1 开头、18~32 位），避免把站内普通 /s/xxx 误判为网盘链接
  const BARE_SHARE_RE = /(^|[\s"'<>（(,，:：])\/(s|share)\/(1[A-Za-z0-9_~-]{17,31})(?:(\?[A-Za-z0-9_=&%.-]*)|(#[A-Za-z0-9]+))?/gi;

  function bareShareMatches(text) {
    const out = [];
    const re = new RegExp(BARE_SHARE_RE.source, 'gi');
    let m;
    while ((m = re.exec(text))) {
      const start = m.index + m[1].length;
      let url = 'https://pan.baidu.com/' + m[2] + '/' + m[3];
      const q = m[4] || '';
      const pm = q.match(/[?&](?:pwd|p|password|passcode)=([A-Za-z0-9]{3,8})/i);
      if (pm) url += '?pwd=' + pm[1];
      else if (m[5]) url += '#' + m[5].slice(1);
      out.push({ start: start, end: m.index + m[0].length, url: url });
    }
    return out;
  }

  function findLinksInText(text, depth) {
    depth = depth || 0;
    const out = [];
    if (!text || depth > 2) return out;
    const str = fixObfuscatedText(normalizeDots(text).text);
    const seen = new Set();
    const re = new RegExp(CANDIDATE_RE.source, 'g');
    let m;
    while ((m = re.exec(str))) {
      const res = resolveCandidate(m[0], depth);
      if (res && !seen.has(res.url)) {
        seen.add(res.url);
        out.push(res);
      }
    }
    const bare = bareShareMatches(str);
    for (let i = 0; i < bare.length; i++) {
      const res = resolveCandidate(bare[i].url, 0);
      if (res && !seen.has(res.url)) {
        seen.add(res.url);
        out.push(res);
      }
    }
    if (!out.length) {
      // 外层跳转/中转链接：?url=https%3A%2F%2Fpan...&typeName=... 只取 url 参数，避免把外层参数粘进来
      const qm = str.match(/[?&](?:url|u|to|target|link|href)=([^&#\s]+)/i);
      if (qm) {
        let v = qm[1];
        if (/%3a%2f%2f/i.test(v)) {
          try { v = decodeURIComponent(v); } catch (e) {}
        }
        const inner = findLinksInText(v, depth + 1);
        if (inner.length) return inner;
      }
    }
    if (!out.length && /%3a%2f%2f/i.test(str)) {
      try {
        const dec = decodeURIComponent(str);
        if (dec !== str) return findLinksInText(dec, depth + 1);
      } catch (e) {}
    }
    return out;
  }

  function firstNetdisk(text) {
    const l = findLinksInText(text, 0);
    return l.length ? l[0] : null;
  }

  function isQrLikeSrc(src) {
    if (!src) return false;
    return /(?:qr|qrcode|qr-code)/i.test(src) || /[?&]chl=/i.test(src);
  }

  function extractFromQrSrc(src) {
    if (!src || /^data:/i.test(src)) return null;
    let u;
    try { u = new URL(decodeEntities(src), location.href); } catch (e) { return null; }
    for (let ki = 0; ki < QR_PARAM_KEYS.length; ki++) {
      let v = u.searchParams.get(QR_PARAM_KEYS[ki]);
      if (!v) continue;
      for (let i = 0; i < 2 && v; i++) {
        const r = firstNetdisk(v);
        if (r) return r;
        let d;
        try { d = decodeURIComponent(v); } catch (e) { break; }
        if (d === v) break;
        v = d;
      }
    }
    return null;
  }

  /* ------------------------------ 提取码识别 ------------------------------ */

  const CN_CODE_RE = /(?:提取码|提取密码|访问码|访问密码|分享码|密码|口令)\s*[:：=]?\s*([A-Za-z0-9]{4,8})(?![A-Za-z0-9])/gi;
  const EN_CODE_RE = /\b(?:pwd|passcode|password)\s*[:=]\s*([A-Za-z0-9]{4,8})\b/gi;
  // 解压密码 / 压缩包密码：与网盘提取码分开记录，允许符号
  // 密码允许中文（如“解压密码：缘分ACG”），也允许符号；2~32 字符
  const UNZIP_CODE_CN_RE = /(?:解压密码|解压码|压缩密码|压缩包密码|解压提取码|解压口令)\s*[:：=]?\s*([A-Za-z0-9\u4e00-\u9fff!@#$%^&*_\-.,]{2,32})/gi;
  const UNZIP_CODE_EN_RE = /(?:unzip|archive|zip|rar)(?:\s*(?:password|code|pwd))?\s*[:：=]\s*([A-Za-z0-9\u4e00-\u9fff!@#$%^&*_\-.,]{2,32})/gi;

  function findCodeInText(text, url) {
    const fromUrl = pwdFromUrl(url);
    if (fromUrl) return fromUrl;
    if (!text) return null;
    const codes = [];
    const res = [CN_CODE_RE, EN_CODE_RE];
    for (let ri = 0; ri < res.length; ri++) {
      const re = res[ri];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        // “解压密码: abc” 里的 “密码: abc” 不能当网盘提取码
        const before = text.slice(Math.max(0, m.index - 3), m.index);
        if (/(?:解压|压缩|unzip|archive|zip|rar)/i.test(before + m[0])) continue;
        codes.push({ code: m[1], start: m.index, end: m.index + m[0].length });
      }
    }
    if (!codes.length) return null;
    const bare = url.replace(/^https?:\/\//i, '');
    const barePath = url.replace(/^https?:\/\/[^/]+/i, '');
    const idxFull = text.indexOf(url);
    const idxBare = text.indexOf(bare);
    const idxPath = text.indexOf(barePath);
    let idx = -1, linkLen = 0;
    if (idxFull >= 0) { idx = idxFull; linkLen = url.length; }
    if (idxBare > idx) { idx = idxBare; linkLen = bare.length; }
    if (idxPath > idx) { idx = idxPath; linkLen = barePath.length; }
    if (idx < 0) return codes.length === 1 ? codes[0].code : null;
    const linkStart = idx;
    const linkEnd = idx + linkLen;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      const dist = c.end <= linkStart ? linkStart - c.end : (c.start >= linkEnd ? c.start - linkEnd : 0);
      if (dist < bestDist) { bestDist = dist; best = c.code; }
    }
    return bestDist <= 80 ? best : null;
  }

  function contextHasOtherLink(container, url) {
    if (!container || !container.querySelectorAll) return false;
    const nodes = container.querySelectorAll('a[href],[data-url],[data-link],[data-download-url],[data-feedback-url]');
    const attrNames = ['href', 'data-url', 'data-link', 'data-download-url', 'data-feedback-url'];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < attrNames.length; j++) {
        const v = nodes[i].getAttribute(attrNames[j]);
        if (!v) continue;
        const ls = findLinksInText(v, 0);
        for (let k = 0; k < ls.length; k++) if (ls[k].url !== url) return true;
      }
    }
    return false;
  }

  function hasCodeLike(text) {
    if (!text) return false;
    CN_CODE_RE.lastIndex = 0;
    EN_CODE_RE.lastIndex = 0;
    return CN_CODE_RE.test(text) || EN_CODE_RE.test(text);
  }

  function getContext(el, url) {
    if (!el) return '';
    let cur = el;
    for (let i = 0; i < 4; i++) {
      const p = cur.parentElement;
      if (!p || p === document.body || p === document.documentElement) break;
      const len = (p.textContent || '').length;
      if (len > 800) break;
      if (contextHasOtherLink(p, url)) break;
      cur = p;
      if (hasCodeLike(p.textContent || '')) break;
    }
    const t = cur.textContent || '';
    return t.length > 1200 ? t.slice(0, 1200) : t;
  }

  /* ------------------------------ 结果数据 ------------------------------ */

  const findings = new Map();       // url -> item
  const inlineBoxes = new Map();    // url -> Set<linkbox element>
  let lastText = new WeakMap();   // TextNode -> 上次扫描内容

  function addFinding(url, provider, sourceEl, opts) {
    if (!url || !provider) return null;
    let item = findings.get(url);
    let changed = false;
    if (!item) {
      if (findings.size >= MAX_FINDINGS) return null;
      item = {
        url: url,
        key: provider.key,
        name: provider.name,
        code: pwdFromUrl(url),
        el: sourceEl || null,
        isQr: !!(opts && opts.qr)
      };
      findings.set(url, item);
      changed = true;
    } else if (!item.el && sourceEl) {
      item.el = sourceEl;
    }
    if (!item.code && sourceEl) {
      const c = findCodeInText(getContext(sourceEl, url), url);
      if (c) { item.code = c; changed = true; }
    }
    if (item.code && changed) rememberCode(item.url, item.code);
    if (changed) scheduleRender();
    return item;
  }

  function itemCopyText(item) {
    if (item.code && !pwdFromUrl(item.url)) return item.url + ' 提取码：' + item.code;
    return item.url;
  }

  function openItem(item) {
    if (item.code) rememberCode(item.url, item.code);
    openUrl(buildOpenUrl(item.url, item.code));
  }

  function fallbackCopy(text) {
    if (!document.body) return false;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok;
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    }
    return fallbackCopy(text);
  }

  /* ------------------------------ 样式（Shadow DOM 隔离） ------------------------------ */

  const CSS = `
  :host { all: initial; }
  .ndx-root { position: fixed; right: 16px; bottom: 16px; z-index: 2147483646; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ndx-panel { width: min(370px, calc(100vw - 32px)); max-height: min(62vh, 540px); display: flex; flex-direction: column; background: rgba(20, 20, 24, .95); color: #f3e9d2; border: 1px solid rgba(196, 157, 86, .55); border-radius: 14px; box-shadow: 0 12px 36px rgba(0, 0, 0, .45); overflow: hidden; backdrop-filter: blur(10px); }
  .ndx-panel[hidden] { display: none; }
  .ndx-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid rgba(196, 157, 86, .25); background: linear-gradient(180deg, rgba(243, 214, 155, .12), rgba(243, 214, 155, 0)); cursor: move; user-select: none; }
  .ndx-title { flex: 1 1 auto; font-size: 13px; font-weight: 700; color: #f3d69b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ndx-btn { appearance: none; -webkit-appearance: none; border: 1px solid rgba(196, 157, 86, .55); background: rgba(196, 157, 86, .12); color: #f3d69b; font-size: 12px; padding: 4px 9px; border-radius: 7px; cursor: pointer; line-height: 1.2; font-family: inherit; white-space: nowrap; }
  .ndx-btn:hover { background: linear-gradient(135deg, #f3d69b, #c49d56); color: #1a1a1a; border-color: transparent; }
  .ndx-btn:active { transform: translateY(1px); }
  .ndx-list { overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
  .ndx-item { background: rgba(255, 255, 255, .045); border: 1px solid rgba(196, 157, 86, .22); border-radius: 10px; padding: 8px 9px; display: flex; flex-direction: column; gap: 6px; }
  .ndx-meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ndx-badge { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: linear-gradient(135deg, #f3d69b, #c49d56); color: #1a1a1a; white-space: nowrap; }
  .ndx-code { font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: rgba(243, 214, 155, .14); color: #f3d69b; border: 1px dashed rgba(243, 214, 155, .5); white-space: nowrap; }
  .ndx-actions { margin-left: auto; display: flex; gap: 6px; }
  .ndx-url { font-size: 12px; line-height: 1.45; color: #e8dcc4; word-break: break-all; user-select: text; cursor: text; }
  .ndx-pill { display: flex; align-items: center; gap: 7px; padding: 8px 14px; border-radius: 999px; background: linear-gradient(135deg, #f3d69b, #c49d56); color: #1a1a1a; font-size: 13px; font-weight: 700; cursor: grab; box-shadow: 0 6px 20px rgba(196, 157, 86, .4); user-select: none; border: 1px solid #dfb774; }
  .ndx-pill:hover { filter: brightness(1.06); }
  .ndx-pill:active { cursor: grabbing; }
  .ndx-count { background: rgba(20, 20, 20, .85); color: #f3d69b; font-size: 11px; min-width: 18px; text-align: center; padding: 1px 5px; border-radius: 999px; }
  .ndx-toast { position: fixed; left: 50%; top: 36%; transform: translate(-50%, -50%); background: rgba(20, 20, 20, .94); color: #f3d69b; font-size: 14px; font-weight: 600; padding: 11px 26px; border-radius: 10px; border: 1px solid #c49d56; box-shadow: 0 4px 24px rgba(196, 157, 86, .5); pointer-events: none; opacity: 0; z-index: 2147483647; white-space: nowrap; max-width: 86vw; overflow: hidden; text-overflow: ellipsis; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ndx-toast.show { animation: ndxFade 1.8s ease forwards; }
  @keyframes ndxFade { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.92); } 12% { opacity: 1; transform: translate(-50%, -50%) scale(1); } 72% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -50%) scale(.97); } }
  .ndx-linkbox { display: block; max-width: 380px; margin: 0 auto; word-break: break-all; background: linear-gradient(135deg, #f3d69b, #c49d56); color: #141414; padding: 9px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; border: 1px solid #dfb774; box-shadow: 0 4px 15px rgba(196, 157, 86, .2); text-align: center; cursor: pointer; user-select: none; line-height: 1.45; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; transition: transform .2s, box-shadow .2s; }
  .ndx-linkbox:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(196, 157, 86, .35); }
  .ndx-pill[hidden], .ndx-sel[hidden], .ndx-mask[hidden] { display: none !important; }
  .ndx-sel { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647; display: flex; align-items: center; gap: 10px; padding: 9px 14px; border-radius: 12px; background: rgba(20, 20, 24, .96); border: 1px solid rgba(196, 157, 86, .65); color: #f3e9d2; font-size: 13px; line-height: 1.4; box-shadow: 0 8px 28px rgba(0, 0, 0, .45); max-width: 92vw; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ndx-sel-name, .ndx-sel-pwd, .ndx-sel-cd { color: #f3d69b; font-weight: 700; }
  .ndx-sel-text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ndx-mask { position: fixed; inset: 0; background: rgba(0, 0, 0, .45); z-index: 2147483647; display: flex; align-items: center; justify-content: center; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .ndx-modal { width: min(520px, 92vw); background: #16161a; color: #f3e9d2; border: 1px solid rgba(196, 157, 86, .55); border-radius: 14px; padding: 16px; box-shadow: 0 16px 48px rgba(0, 0, 0, .55); display: flex; flex-direction: column; gap: 10px; font-size: 13px; }
  .ndx-modal-title { font-size: 14px; font-weight: 700; color: #f3d69b; }
  .ndx-modal textarea { width: 100%; height: 120px; box-sizing: border-box; background: rgba(255, 255, 255, .06); color: #f3e9d2; border: 1px solid rgba(196, 157, 86, .35); border-radius: 8px; padding: 8px; font-size: 13px; line-height: 1.5; resize: vertical; outline: none; font-family: inherit; }
  .ndx-modal textarea:focus { border-color: rgba(196, 157, 86, .8); }
  .ndx-modal-tip { font-size: 12px; color: #b9ad94; line-height: 1.5; }
  .ndx-modal-msg { font-size: 12px; color: #f3d69b; min-height: 16px; }
  .ndx-modal-row { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
  .ndx-set-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 2px; cursor: pointer; user-select: none; color: #f3e9d2; font-size: 13px; }
  .ndx-set-row input[type=checkbox] { width: 16px; height: 16px; accent-color: #c49d56; cursor: pointer; margin: 0; }
  .ndx-set-input { width: 130px; box-sizing: border-box; background: rgba(255, 255, 255, .06); color: #f3e9d2; border: 1px solid rgba(196, 157, 86, .35); border-radius: 7px; padding: 5px 8px; font-size: 13px; outline: none; font-family: inherit; text-align: center; cursor: text; }
  .ndx-set-input:focus { border-color: rgba(196, 157, 86, .8); }
  .ndx-set-row input[type=range] { width: 130px; accent-color: #c49d56; cursor: pointer; }
  .ndx-op-wrap { display: inline-flex; align-items: center; gap: 8px; }
  .ndx-op-val { font-variant-numeric: tabular-nums; color: #f3d69b; min-width: 38px; text-align: right; }
  .ndx-unzip { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; max-width: min(370px, calc(100vw - 32px)); padding: 6px 10px; border-radius: 999px; background: rgba(20, 20, 24, .95); border: 1px solid rgba(196, 157, 86, .55); color: #f3e9d2; font-size: 12px; box-shadow: 0 6px 18px rgba(0, 0, 0, .35); user-select: none; }
  .ndx-unzip[hidden] { display: none !important; }
  .ndx-unzip-pass { color: #f3d69b; font-weight: 700; cursor: pointer; word-break: break-all; user-select: text; }
  .ndx-unzip .ndx-btn { font-size: 11px; padding: 2px 7px; }
  .ndx-modal-scroll { max-height: min(70vh, 600px); overflow-y: auto; padding-right: 3px; display: flex; flex-direction: column; gap: 4px; }
  .ndx-group-title { font-size: 12px; font-weight: 700; color: #f3d69b; margin: 8px 0 2px; padding-bottom: 3px; border-bottom: 1px solid rgba(196, 157, 86, .25); }
  .ndx-unzip-list { max-height: 42vh; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
  .ndx-unzip-site { font-size: 12px; font-weight: 700; color: #f3d69b; margin-top: 6px; word-break: break-all; }
  .ndx-unzip-row { display: flex; align-items: center; gap: 7px; font-size: 12px; padding: 3px 0; flex-wrap: wrap; }
  .ndx-unzip-row .ndx-pass { font-weight: 700; color: #f3d69b; user-select: text; }
  .ndx-unzip-row .ndx-time { color: #b9ad94; font-size: 11px; }
  .ndx-about { font-size: 12px; line-height: 1.7; color: #e8dcc4; }
  .ndx-about h4 { margin: 10px 0 3px; color: #f3d69b; font-size: 12px; }
  .ndx-about ul { margin: 0; padding-left: 18px; }
  .ndx-about .ndx-dim { color: #b9ad94; }
  `;

  let sharedSheet = null;
  function applySheet(shadow) {
    try {
      if (!sharedSheet) {
        sharedSheet = new CSSStyleSheet();
        sharedSheet.replaceSync(CSS);
      }
      shadow.adoptedStyleSheets = [sharedSheet];
      return;
    } catch (e) {}
    const st = document.createElement('style');
    st.textContent = CSS;
    shadow.appendChild(st);
  }

  /* ------------------------------ 悬浮面板 ------------------------------ */

  let ui = null;
  let userToggled = false;
  let renderTimer = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // document-start 时 body / html 可能都还没有，延后挂载
  function mountHost(host) {
    const parent = document.body || document.documentElement;
    if (parent) { parent.appendChild(host); return true; }
    document.addEventListener('DOMContentLoaded', function () { mountHost(host); }, { once: true });
    return false;
  }

  function ensureUi() {
    if (ui) return ui;
    const host = document.createElement('div');
    host.id = '__ndx_panel_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);

    const root = el('div', 'ndx-root');
    const panel = el('div', 'ndx-panel');
    panel.hidden = true;

    const head = el('div', 'ndx-head');
    const title = el('span', 'ndx-title', '☁️ 网盘链接 0 个');
    const copyAll = el('button', 'ndx-btn', '复制全部');
    copyAll.type = 'button';
    copyAll.setAttribute('data-act', 'copy-all');
    const collapse = el('button', 'ndx-btn', '收起');
    collapse.type = 'button';
    collapse.setAttribute('data-act', 'toggle');
    head.appendChild(title);
    head.appendChild(copyAll);
    head.appendChild(collapse);

    const list = el('div', 'ndx-list');
    const pill = el('div', 'ndx-pill');
    pill.setAttribute('role', 'button');
    pill.setAttribute('title', '展开/收起网盘链接面板');
    pill.hidden = true;
    const count = el('span', 'ndx-count', '0');
    pill.appendChild(el('span', null, '☁️ 网盘链接'));
    pill.appendChild(count);

    const unzipBar = el('div', 'ndx-unzip');
    unzipBar.hidden = true;

    panel.appendChild(head);
    panel.appendChild(list);
    root.appendChild(panel);
    root.appendChild(unzipBar);
    root.appendChild(pill);
    const toast = el('div', 'ndx-toast');
    shadow.appendChild(root);
    shadow.appendChild(toast);

    shadow.addEventListener('click', function (e) {
      const t = e.target;
      const btn = t && t.closest ? t.closest('[data-act]') : null;
      if (btn) {
        const act = btn.getAttribute('data-act');
        if (act === 'toggle') { togglePanel(); return; }
        if (act === 'copy-all') { copyAllItems(); return; }
        if (act === 'unzip-copy') { copyUnzipPass(); return; }
        if (act === 'unzip-fill') { fillUnzipInput(currentUnzipPass()); return; }
        if (act === 'unzip-manage') { openUnzipModal(); return; }
        const item = findings.get(btn.getAttribute('data-url'));
        if (!item) return;
        if (act === 'copy') copyItem(item);
        else if (act === 'open') openItem(item);
        return;
      }
      if (t && t.closest && t.closest('.ndx-pill')) togglePanel();
    });

    mountHost(host);
    ui = { host: host, shadow: shadow, root: root, panel: panel, list: list, title: title, copyAll: copyAll, pill: pill, count: count, toast: toast, unzipBar: unzipBar };
    applyUiAppearance(root);
    initPanelDrag(root, [head, pill]);
    updateUnzipChip();
    return ui;
  }

  /* ------------------------------ 解压密码：面板条 / 填入 / 管理 ------------------------------ */

  function updateUnzipChip() {
    if (!ui) return;
    const pass = currentUnzipPass();
    if (!pass || !getSetting('unzipRecord')) { ui.unzipBar.hidden = true; return; }
    ui.unzipBar.replaceChildren();
    ui.unzipBar.appendChild(el('span', null, '🔑 本站解压密码'));
    const p = el('span', 'ndx-unzip-pass', pass);
    p.setAttribute('data-act', 'unzip-copy');
    p.title = '点击复制';
    ui.unzipBar.appendChild(p);
    [['复制', 'unzip-copy'], ['填入', 'unzip-fill'], ['管理', 'unzip-manage']].forEach(function (pair) {
      const b = el('button', 'ndx-btn', pair[0]);
      b.type = 'button';
      b.setAttribute('data-act', pair[1]);
      ui.unzipBar.appendChild(b);
    });
    ui.unzipBar.hidden = false;
  }

  async function copyUnzipPass() {
    const pass = currentUnzipPass();
    if (!pass) return;
    const ok = await copyText(pass);
    showToast(ok ? '已复制解压密码：' + pass : '复制失败，请手动复制');
  }

  function fillUnzipInput(pass, strict) {
    if (!pass) { showToast('暂无本站解压密码记录'); return false; }
    const all = [];
    try { all.push.apply(all, Array.prototype.slice.call(document.querySelectorAll('input, textarea'))); } catch (e) {}
    const scored = [];
    for (let i = 0; i < all.length; i++) {
      const node = all[i];
      const hint = [
        node.getAttribute && node.getAttribute('placeholder') || '',
        node.getAttribute && node.getAttribute('aria-label') || '',
        node.name || '', node.id || '',
        node.closest && node.closest('label') ? node.closest('label').textContent || '' : ''
      ].join(' ');
      let sc = 0;
      if (/解压|压缩|unzip|archive|rar|zip|文件密码|提取密码/i.test(hint)) sc += 10;
      if (node.type === 'password') sc += 2;
      if (isVisibleEl(node)) sc += 1;
      else sc -= 100;
      if (sc > 0) scored.push({ el: node, sc: sc });
    }
    scored.sort(function (a, b) { return b.sc - a.sc; });
    const target = scored.length && (!strict || scored[0].sc >= 11) ? scored[0].el : null;
    if (!target) { if (!strict) showToast('未找到可填入的密码输入框'); return false; }
    setNativeValue(target, pass);
    if (!strict) showToast('已填入解压密码：' + pass);
    return true;
  }

  function initUnzipAutofill() {
    if (!getSetting('unzipRecord') || !getSetting('unzipAutofill')) return;
    let tries = 0;
    const timer = setInterval(function () {
      tries++;
      const pass = currentUnzipPass();
      // strict=true：只在明确标注“解压/压缩/unzip”的输入框填入，不碰登录密码
      if (pass && fillUnzipInput(pass, true)) { clearInterval(timer); return; }
      if (tries >= 12) clearInterval(timer);
    }, 700);
  }

  let unzipUi = null;
  function ensureUnzipUi() {
    if (unzipUi) return unzipUi;
    const host = document.createElement('div');
    host.id = '__ndx_unzip_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);
    const mask = el('div', 'ndx-mask');
    mask.hidden = true;
    const modal = el('div', 'ndx-modal');
    modal.appendChild(el('div', 'ndx-modal-title', '本站 / 全站解压密码记录'));
    const list = el('div', 'ndx-unzip-list');
    modal.appendChild(list);
    const tip = el('div', 'ndx-modal-tip', '按资源站点记录，网页上出现“解压密码 / 压缩密码 / unzip password”时自动保存。点击密码可复制。');
    modal.appendChild(tip);
    const row = el('div', 'ndx-modal-row');
    const btnClear = el('button', 'ndx-btn', '清空全部');
    btnClear.type = 'button';
    const btnClose = el('button', 'ndx-btn', '关闭');
    btnClose.type = 'button';
    row.appendChild(btnClear);
    row.appendChild(btnClose);
    modal.appendChild(row);
    mask.appendChild(modal);
    shadow.appendChild(mask);
    shadow.addEventListener('click', function (e) {
      const t = e.target;
      if (t === mask || t === btnClose) { mask.hidden = true; return; }
      if (t === btnClear) {
        if (window.confirm('确定清空全部解压密码记录？')) clearUnzipRecords();
        renderUnzipUi();
        return;
      }
      const actEl = t && t.closest ? t.closest('[data-uact]') : null;
      if (!actEl) return;
      const site = actEl.getAttribute('data-site') || '';
      const pass = actEl.getAttribute('data-pass') || '';
      const uact = actEl.getAttribute('data-uact');
      if (uact === 'copy') {
        copyText(pass).then(function () { showToast('已复制：' + pass); });
      } else if (uact === 'del') {
        deleteUnzipRecord(site, pass);
        renderUnzipUi();
      }
    });
    mountHost(host);
    unzipUi = { host: host, shadow: shadow, mask: mask, list: list };
    return unzipUi;
  }

  function renderUnzipUi() {
    const u = ensureUnzipUi();
    u.list.replaceChildren();
    const store = getUnzipStore();
    const sites = Object.keys(store).sort();
    if (!sites.length) {
      u.list.appendChild(el('div', 'ndx-modal-tip', '暂无记录。浏览资源站时看到“解压密码：xxx”会自动记录。'));
      return;
    }
    sites.forEach(function (site) {
      u.list.appendChild(el('div', 'ndx-unzip-site', site));
      const recs = store[site] || [];
      recs.forEach(function (rec) {
        const line = el('div', 'ndx-unzip-row');
        const pass = el('span', 'ndx-pass', rec.pass);
        pass.setAttribute('data-uact', 'copy');
        pass.setAttribute('data-site', site);
        pass.setAttribute('data-pass', rec.pass);
        pass.title = '点击复制';
        line.appendChild(pass);
        const when = rec.time ? new Date(rec.time).toLocaleString('zh-CN') : '';
        line.appendChild(el('span', 'ndx-time', when));
        const cp = el('button', 'ndx-btn', '复制');
        cp.type = 'button';
        cp.setAttribute('data-uact', 'copy');
        cp.setAttribute('data-site', site);
        cp.setAttribute('data-pass', rec.pass);
        const del = el('button', 'ndx-btn', '删除');
        del.type = 'button';
        del.setAttribute('data-uact', 'del');
        del.setAttribute('data-site', site);
        del.setAttribute('data-pass', rec.pass);
        line.appendChild(cp);
        line.appendChild(del);
        u.list.appendChild(line);
      });
    });
  }

  function openUnzipModal() {
    const u = ensureUnzipUi();
    renderUnzipUi();
    u.mask.hidden = false;
  }

  const PANEL_POS_KEY = 'ndx_panel_pos';
  function applyUiAppearance(root) {
    if (!root) return;
    const op = Number(getSetting('panelOpacity'));
    root.style.opacity = (op >= 20 && op <= 100 ? op : 100) / 100;
    const pos = gmGet(PANEL_POS_KEY, null);
    if (pos && Number.isFinite(pos.right) && Number.isFinite(pos.bottom)) {
      root.style.right = Math.max(0, Math.min(pos.right, window.innerWidth - 40)) + 'px';
      root.style.bottom = Math.max(0, Math.min(pos.bottom, window.innerHeight - 40)) + 'px';
    }
  }
  function resetPanelPosition() {
    gmSet(PANEL_POS_KEY, null);
    const u = ensureUi();
    u.root.style.right = '';
    u.root.style.bottom = '';
    try { showToast('面板位置已复位'); } catch (e) {}
  }
  function initPanelDrag(root, handles) {
    let dragging = false, moved = false, sx = 0, sy = 0, sr = 0, sb = 0, nr = 0, nb = 0;
    function down(e) {
      if (e.button != null && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      dragging = true; moved = false;
      sx = e.clientX; sy = e.clientY;
      const cs = getComputedStyle(root);
      sr = parseFloat(cs.right) || 0;
      sb = parseFloat(cs.bottom) || 0;
      nr = sr; nb = sb;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    }
    function move(e) {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
      nr = Math.max(0, Math.min(sr - dx, window.innerWidth - 40));
      nb = Math.max(0, Math.min(sb - dy, window.innerHeight - 40));
      root.style.right = nr + 'px';
      root.style.bottom = nb + 'px';
    }
    function up(e) {
      if (!dragging) return;
      dragging = false;
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (err) {}
      if (moved) gmSet(PANEL_POS_KEY, { right: nr, bottom: nb });
    }
    handles.forEach(function (h) {
      if (!h) return;
      h.addEventListener('pointerdown', down);
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up);
      h.addEventListener('pointercancel', up);
    });
  }

  function togglePanel() {
    if (!ui) return;
    userToggled = true;
    ui.panel.hidden = !ui.panel.hidden;
  }

  function showToast(msg) {
    const u = ensureUi();
    u.toast.textContent = msg;
    u.toast.classList.remove('show');
    void u.toast.offsetWidth;
    u.toast.classList.add('show');
  }

  async function copyItem(item) {
    const ok = await copyText(itemCopyText(item));
    if (!ok) { showToast('复制失败，请手动复制'); return; }
    showToast(item.code && !pwdFromUrl(item.url) ? '已复制：链接 + 提取码' : '已复制链接');
  }

  async function copyAllItems() {
    const items = Array.from(findings.values());
    if (!items.length) return;
    const ok = await copyText(items.map(itemCopyText).join('\n'));
    showToast(ok ? '已复制 ' + items.length + ' 条链接' : '复制失败，请手动复制');
  }

  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(function () { renderTimer = null; renderUi(); }, 50);
  }

  function buildItem(it) {
    const wrap = el('div', 'ndx-item');
    const meta = el('div', 'ndx-meta');
    meta.appendChild(el('span', 'ndx-badge', it.name));
    if (it.code) meta.appendChild(el('span', 'ndx-code', '提取码 ' + it.code));
    const actions = el('div', 'ndx-actions');
    const cp = el('button', 'ndx-btn', '复制');
    cp.type = 'button';
    cp.setAttribute('data-act', 'copy');
    cp.setAttribute('data-url', it.url);
    const op = el('button', 'ndx-btn', '打开');
    op.type = 'button';
    op.setAttribute('data-act', 'open');
    op.setAttribute('data-url', it.url);
    actions.appendChild(cp);
    actions.appendChild(op);
    meta.appendChild(actions);
    const urlLine = el('div', 'ndx-url', it.url);
    urlLine.title = it.url;
    wrap.appendChild(meta);
    wrap.appendChild(urlLine);
    return wrap;
  }

  function refreshBox(box, item) {
    if (!box || !item) return;
    const maxLen = 48;
    const display = item.url.length > maxLen ? item.url.slice(0, maxLen) + '…' : item.url;
    box.textContent = '📋 ' + display + (item.code ? '  🔑 ' + item.code : '');
    box.title = '单击复制，双击打开\n' + item.url + (item.code ? '\n提取码: ' + item.code : '');
  }

  function renderUi() {
    const u = ensureUi();
    updateUnzipChip();
    const items = Array.from(findings.values());
    if (!items.length) {
      u.list.replaceChildren();
      u.count.textContent = '0';
      u.pill.hidden = true;
      u.panel.hidden = true;
      return;
    }
    u.pill.hidden = false;
    if (!userToggled) u.panel.hidden = !getSetting('panelDefaultOpen');
    u.count.textContent = String(items.length);
    u.title.textContent = '☁️ 网盘链接 ' + items.length + ' 个';
    u.copyAll.style.display = items.length >= 2 ? '' : 'none';

    u.list.replaceChildren();
    for (let i = items.length - 1; i >= 0; i--) u.list.appendChild(buildItem(items[i]));

    const sets = Array.from(inlineBoxes.entries());
    for (let i = 0; i < sets.length; i++) {
      const url = sets[i][0];
      const set = sets[i][1];
      const it = findings.get(url);
      const arr = Array.from(set);
      for (let j = 0; j < arr.length; j++) {
        if (!arr[j].isConnected) { set.delete(arr[j]); continue; }
        refreshBox(arr[j], it);
      }
      if (!set.size) inlineBoxes.delete(url);
    }
  }

  /* ------------------------------ 二维码旁的链接框 ------------------------------ */

  function bindSingleDblClick(node, onSingle, onDouble) {
    let timer = null;
    node.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (timer) return;
      timer = setTimeout(function () { timer = null; onSingle(); }, 260);
    });
    node.addEventListener('dblclick', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (timer) { clearTimeout(timer); timer = null; }
      onDouble();
    });
  }

  function pickQrInsertAfter(el) {
    let cur = (el.closest && el.closest('a')) || el;
    for (let i = 0; i < 4; i++) {
      const p = cur.parentElement;
      if (!p || p === document.body || p === document.documentElement) break;
      const cls = typeof p.className === 'string' ? p.className : '';
      const idCls = (p.id || '') + ' ' + cls;
      const textLen = (p.textContent || '').replace(/\s/g, '').length;
      const kids = p.children ? p.children.length : 0;
      const looksQrBox = /(?:qr|qrcode|二维码)/i.test(idCls) || (textLen === 0 && kids <= 3);
      if (!looksQrBox) break;
      cur = p;
      if (p.id === 'qrcode-img' || /bdp-qrcode/.test(idCls)) break;
    }
    const bdp = cur.closest ? cur.closest('.bdp-qrcode-box') : null;
    return bdp || cur;
  }

  function addInlineQrBox(img, item) {
    if (!img || !item || !img.parentElement) return;
    let host = img.__ndxBox;
    if (host && host.isConnected) {
      if (img.__ndxBoxUrl === item.url) {
        const sh = host.shadowRoot;
        const b = sh && sh.querySelector('.ndx-linkbox');
        if (b) refreshBox(b, item);
        return;
      }
      const oldSet = inlineBoxes.get(img.__ndxBoxUrl);
      if (oldSet) {
        const ob = host.shadowRoot && host.shadowRoot.querySelector('.ndx-linkbox');
        if (ob) oldSet.delete(ob);
      }
      host.remove();
    }
    host = document.createElement('div');
    host.setAttribute('data-ndx', '1');
    host.style.cssText = 'display:block;margin:8px 0;line-height:normal;min-width:160px;max-width:100%;box-sizing:border-box;';
    const sh = host.attachShadow({ mode: 'open' });
    applySheet(sh);
    const box = el('div', 'ndx-linkbox');
    refreshBox(box, item);
    bindSingleDblClick(box, function () { copyItem(item); }, function () { openItem(item); });
    sh.appendChild(box);

    const afterEl = pickQrInsertAfter(img);
    if (!afterEl || !afterEl.parentElement) return;
    afterEl.parentElement.insertBefore(host, afterEl.nextSibling);

    img.__ndxBox = host;
    img.__ndxBoxUrl = item.url;
    if (!inlineBoxes.has(item.url)) inlineBoxes.set(item.url, new Set());
    inlineBoxes.get(item.url).add(box);
  }

  /* ------------------------------ 页面扫描 ------------------------------ */

  function scanAnchor(a) {
    const href = a.getAttribute('href');
    if (!href || href.length < 8) return;
    const links = findLinksInText(href, 0);
    for (let i = 0; i < links.length; i++) addFinding(links[i].url, links[i].provider, a);
  }

  function scanCarrier(node) {
    if (!node || node.nodeType !== 1) return;
    const vals = [];
    for (let i = 0; i < CARRIER_ATTRS.length; i++) {
      const v = node.getAttribute(CARRIER_ATTRS[i]);
      if (v) vals.push(v);
    }
    if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') {
      const v = node.value;
      if (v && vals.indexOf(v) < 0) vals.push(v);
    }
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (!v || v.length < 8) continue;
      const links = findLinksInText(v, 0);
      for (let j = 0; j < links.length; j++) {
        let srcEl = node;
        let qrImg = null;
        const id = node.id || '';
        if (node.tagName === 'INPUT' && id.indexOf('wpkqcg_') === 0 && /_content$/.test(id)) {
          const img = document.getElementById(id.replace(/_content$/, ''));
          if (img && img.tagName === 'IMG') { srcEl = img; qrImg = img; }
        }
        const item = addFinding(links[j].url, links[j].provider, srcEl);
        if (qrImg && item) addInlineQrBox(qrImg, item);
      }
    }
  }

  function scanQrImg(img) {
    if (!img || img.nodeType !== 1) return;
    const src = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('data-lazy-src') || '';
    if (!src || !isQrLikeSrc(src)) return;
    const res = extractFromQrSrc(src);
    if (!res) return;
    const item = addFinding(res.url, res.provider, img, { qr: true });
    if (item) addInlineQrBox(img, item);
  }

  // 把页面上的纯文本网盘链接变成可点击链接（用 map 映射回原文位置，支持「点点」被删除的非等长情况）
  function findLinkSpans(text) {
    const norm = normalizeDots(text);
    const str = fixObfuscatedText(norm.text);
    if (str.length !== norm.text.length) return [];
    const out = [];
    const re = new RegExp(CANDIDATE_RE.source, 'g');
    let m;
    while ((m = re.exec(str))) {
      const res = resolveCandidate(m[0], 0);
      if (!res) continue;
      const start = norm.map[m.index];
      const lastMap = norm.map[m.index + m[0].length - 1];
      if (start == null || lastMap == null) continue;
      out.push({ start: start, end: lastMap + 1, url: res.url });
    }
    const bare = bareShareMatches(str);
    for (let i = 0; i < bare.length; i++) {
      const b = bare[i];
      const start = norm.map[b.start];
      const lastMap = norm.map[b.end - 1];
      if (start == null || lastMap == null) continue;
      const res = resolveCandidate(b.url, 0);
      if (res) out.push({ start: start, end: lastMap + 1, url: res.url });
    }
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  }

  function linkifyTextNode(tn, text) {
    const spans = findLinkSpans(text);
    if (!spans.length) return;
    const parent = tn.parentNode;
    if (!parent || !parent.replaceChild) return;
    const frag = document.createDocumentFragment();
    let pos = 0;
    for (let i = 0; i < spans.length; i++) {
      const s = spans[i];
      if (s.start < pos) continue;
      if (s.start > pos) frag.appendChild(document.createTextNode(text.slice(pos, s.start)));
      const a = document.createElement('a');
      a.setAttribute('data-ndx', 'linkify');
      a.setAttribute('data-url', s.url);
      a.className = 'ndx-textlink';
      a.textContent = text.slice(s.start, s.end);
      a.title = '点击打开（自动带提取码）';
      a.style.cssText = 'color:#0b62c4;text-decoration:underline;cursor:pointer;';
      frag.appendChild(a);
      pos = s.end;
    }
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    parent.replaceChild(frag, tn);
  }

  function unlinkifyAll() {
    const arr = [];
    function collect(root) {
      if (!root || !root.querySelectorAll) return;
      const found = root.querySelectorAll('a[data-ndx="linkify"]');
      for (let i = 0; i < found.length; i++) arr.push(found[i]);
      const all = root.querySelectorAll('*');
      for (let i = 0; i < all.length; i++) if (all[i].shadowRoot) collect(all[i].shadowRoot);
    }
    collect(document);
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      if (!a.parentNode) continue;
      a.parentNode.replaceChild(document.createTextNode(a.textContent || ''), a);
    }
  }

  const SKIP_TEXT_PARENT = /^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/;

  function scanTextNode(tn) {
    if (!tn || tn.nodeType !== 3) return;
    const parent = tn.parentElement;
    if (!parent || SKIP_TEXT_PARENT.test(parent.tagName)) return;
    if (parent.closest && parent.closest('a[href], [data-ndx]')) return;
    const text = tn.nodeValue;
    if (!text || text.length < 4) return;
    if (getSetting('unzipRecord')) rememberUnzip(text, location.href);
    if (text.length < 10 || (text.indexOf('.') < 0 && text.indexOf('点') < 0 && text.indexOf('點') < 0 && !/\/s\/1[A-Za-z0-9_-]{6,}/.test(text))) return;
    if (lastText.get(tn) === text) return;
    lastText.set(tn, text);
    const links = findLinksInText(text, 0);
    for (let i = 0; i < links.length; i++) addFinding(links[i].url, links[i].provider, parent);
    if (getSetting('textLinkify')) linkifyTextNode(tn, text);
  }

  function scanElement(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 11)) return;
    if (root.getAttribute && root.getAttribute('data-ndx')) return;
    if (root.closest && root.closest('[data-ndx]')) return;

    if (root.matches) {
      if (root.matches('a[href]')) scanAnchor(root);
      if (root.matches(CARRIER_SELECTOR)) scanCarrier(root);
      if (root.tagName === 'IMG') {
        scanQrImg(root);
        if (isQrHint(root)) maybeDecodeQr(root);
      }
      if (root.tagName === 'CANVAS') maybeDecodeQr(root);
    }
    if (root.querySelectorAll) {
      root.querySelectorAll('a[href]').forEach(scanAnchor);
      root.querySelectorAll(CARRIER_SELECTOR).forEach(scanCarrier);
      root.querySelectorAll('img').forEach(function (img) {
        scanQrImg(img);
        if (isQrHint(img)) maybeDecodeQr(img);
      });
      root.querySelectorAll('canvas').forEach(maybeDecodeQr);
    }

    const texts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) texts.push(n);
    for (let i = 0; i < texts.length; i++) scanTextNode(texts[i]);
    // 穿透 Web Component / Shadow DOM：B站评论区 <bili-comments> 等内容都在 shadowRoot 里
    scanShadowRoots(root);
  }

  const shadowSeen = new WeakSet();
  function scanShadowRoots(root) {
    if (!root || !root.querySelectorAll) return;
    let hosts;
    try { hosts = root.querySelectorAll('*'); } catch (e) { return; }
    for (let i = 0; i < hosts.length; i++) {
      const h = hosts[i];
      if (!h.shadowRoot || shadowSeen.has(h.shadowRoot)) continue;
      shadowSeen.add(h.shadowRoot);
      observeShadow(h.shadowRoot);
      scanElement(h.shadowRoot);
    }
  }

  function scanDocument() {
    const root = document.body || document.documentElement;
    if (!root) return;
    scanElement(root);
  }

  /* ------------------------------ 动态监听 ------------------------------ */

  const pending = new Set();
  let flushTimer = null;
  let started = false;

  function flushPending() {
    flushTimer = null;
    const nodes = Array.from(pending);
    pending.clear();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.nodeType === 1) {
        if (!n.isConnected) continue;
        if (n.getAttribute && n.getAttribute('data-ndx')) continue;
        if (n.closest && n.closest('[data-ndx]')) continue;
        scanElement(n);
      } else if (n.nodeType === 3) {
        scanTextNode(n);
      }
    }
    pruneStaleFindings();
  }

  function enqueue(node) {
    if (!node) return;
    pending.add(node);
    if (flushTimer) return;
    flushTimer = setTimeout(flushPending, 350);
  }

  const OBS_ATTRS = ['href', 'src', 'value', 'onclick', 'data-src', 'data-original', 'data-lazy-src', 'data-link', 'data-url', 'data-href', 'data-share-url', 'data-shareurl', 'data-download-url', 'data-download-code', 'data-feedback-url', 'data-clipboard-text', 'data-clipboard', 'data-copy', 'data-copy-text'];

  function handleMutations(mutations) {
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      if (m.type === 'childList') {
        for (let j = 0; j < m.addedNodes.length; j++) {
          const n = m.addedNodes[j];
          if (n.nodeType === 1 || n.nodeType === 3) enqueue(n);
          // 新增元素可能自带 shadowRoot（Web Component），需穿透扫描
          if (n.nodeType === 1 && n.shadowRoot) scanShadowRoots(n.parentNode || document);
        }
        if (m.removedNodes && m.removedNodes.length) pruneStaleFindings();
      } else if (m.type === 'characterData') {
        enqueue(m.target);
      } else if (m.type === 'attributes') {
        const t = m.target;
        if (!t || t.nodeType !== 1) continue;
        if (t.getAttribute && t.getAttribute('data-ndx')) continue;
        if (m.attributeName === 'src' || m.attributeName === 'data-src' || m.attributeName === 'data-original') {
          if (t.tagName === 'IMG') enqueue(t);
        } else {
          enqueue(t);
        }
      }
    }
  }

  function observeShadow(shadow) {
    if (!shadow || shadow.__ndxObserved) return;
    shadow.__ndxObserved = true;
    try {
      const mo = new MutationObserver(handleMutations);
      mo.observe(shadow, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: OBS_ATTRS });
    } catch (e) {}
  }

  function startObserver() {
    if (started || !document.documentElement) return;
    started = true;
    const mo = new MutationObserver(handleMutations);
    mo.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: OBS_ATTRS
    });
  }

  /* ------------------------------ 网盘分享页：自动填写提取码 ------------------------------ */

  function readLocationPwd() {
    let p = '';
    try {
      const sp = new URLSearchParams(location.search);
      p = sp.get('pwd') || sp.get('p') || sp.get('password') || sp.get('passcode') || '';
    } catch (e) {}
    p = String(p || '').replace(/\u200B/g, '');
    if (!/^(?:wss:[A-Za-z0-9]+|[A-Za-z0-9]{3,8})$/i.test(p)) p = '';
    if (!p) {
      try {
        const h = decodeURIComponent(String(location.hash || '').replace(/^#/, ''));
        if (/^(?:wss:[A-Za-z0-9]+|[A-Za-z0-9]{3,8})$/.test(h)) p = h;
      } catch (e) {}
    }
    return p;
  }

  function queryFirst(selectors) {
    if (!selectors) return null;
    for (let i = 0; i < selectors.length; i++) {
      try {
        const n = document.querySelector(selectors[i]);
        if (n) return n;
      } catch (e) {}
    }
    return null;
  }

  function isVisibleEl(el) {
    if (!el) return false;
    try {
      if (el.disabled) return false;
      const rects = el.getClientRects();
      return rects && rects.length > 0;
    } catch (e) {
      return true;
    }
  }

  function setNativeValue(el, value) {
    let last = el.value;
    try {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
      if (desc && desc.set) desc.set.call(el, value);
      else el.value = value;
    } catch (e) {
      el.value = value;
    }
    try {
      const tracker = el._valueTracker;
      if (tracker) tracker.setValue(last);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } catch (e) {}
  }

  function initAutofill(provider, earlyPwd) {
    if (!provider || !provider.input || !provider.input.length) return;
    const pwd = earlyPwd || lookupCode(location.href) || '';
    if (!pwd) return;
    rememberCode(location.href, pwd);
    let tries = 0;
    const timer = setInterval(function () {
      tries++;
      const input = queryFirst(provider.input);
      if (input && isVisibleEl(input)) {
        clearInterval(timer);
        try {
          if (input.value === pwd) {
            // 页面已经填过，直接等提交
          } else {
            setNativeValue(input, pwd);
          }
        } catch (e) {}
        try { showToast('已自动填写提取码：' + pwd); } catch (e) {}
        if (getSetting('autoSubmit') && provider.button && provider.button.length) {
          setTimeout(function () {
            const btn = queryFirst(provider.button);
            if (btn && !btn.disabled) {
              try { btn.click(); } catch (e) {}
            }
          }, 800);
        }
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 500);
  }
  /* ------------------------------ 网盘智能识别助手：划词识别 / 快捷键识别 ------------------------------ */

  const SNIPPET_CODE_RE = /(?:[?&#](?:pwd|p|password|passcode|key)=?|#)\s*([A-Za-z0-9]{3,8})(?![A-Za-z0-9])/i;

  function normalizeSnippetText(text) {
    let t = String(text || '').replace(/\u200B/g, '');
    try { t = decodeURIComponent(t); } catch (e) {}
    t = fixObfuscatedText(normalizeDots(t).text).replace(/lanzous/g, 'lanzouw');
    return t;
  }

  function extractSnippetCode(text, url) {
    const c = findCodeInText(text, url);
    if (c) return c;
    const m = String(text || '').match(SNIPPET_CODE_RE);
    return m ? m[1] : '';
  }

  function parseSnippet(rawText) {
    const norm = normalizeSnippetText(rawText);
    const ls = findLinksInText(norm, 0);
    if (!ls.length) return null;
    const link = ls[0];
    const pwd = extractSnippetCode(rawText, link.url) || extractSnippetCode(norm, link.url) || '';
    return { link: link, pwd: pwd };
  }

  let selUi = null;
  let selTimer = null;
  let selAutoTimer = null;
  let selState = null;
  let lastSelText = '';

  function ensureSelUi() {
    if (selUi) return selUi;
    const host = document.createElement('div');
    host.id = '__ndx_sel_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);
    const bar = el('div', 'ndx-sel');
    bar.hidden = true;
    const text = el('span', 'ndx-sel-text');
    const cd = el('span', 'ndx-sel-cd');
    cd.hidden = true;
    const btnOpen = el('button', 'ndx-btn', '打开');
    btnOpen.type = 'button';
    const btnClose = el('button', 'ndx-btn', '关闭');
    btnClose.type = 'button';
    bar.appendChild(text);
    bar.appendChild(cd);
    bar.appendChild(btnOpen);
    bar.appendChild(btnClose);
    shadow.appendChild(bar);
    shadow.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('.ndx-btn') : null;
      if (!btn) return;
      if (btn === btnOpen) confirmSel();
      else if (btn === btnClose) hideSel();
    });
    mountHost(host);
    selUi = { host: host, shadow: shadow, bar: bar, text: text, cd: cd };
    return selUi;
  }

  function hideSel() {
    if (selTimer) { clearTimeout(selTimer); selTimer = null; }
    if (selAutoTimer) { clearInterval(selAutoTimer); selAutoTimer = null; }
    selState = null;
    if (selUi) { selUi.bar.hidden = true; selUi.cd.hidden = true; }
  }

  function confirmSel() {
    const s = selState;
    hideSel();
    if (!s) return;
    if (s.pwd) rememberCode(s.url, s.pwd);
    openUrl(buildOpenUrl(s.url, s.pwd));
  }

  function showSel(link, pwd) {
    const u = ensureSelUi();
    bumpSuccessTimes();
    selState = { url: link.url, pwd: pwd || '' };
    u.text.replaceChildren();
    u.text.appendChild(document.createTextNode('发现 '));
    u.text.appendChild(el('span', 'ndx-sel-name', (link.provider && link.provider.name) || '网盘'));
    u.text.appendChild(document.createTextNode(' 链接'));
    if (pwd) {
      u.text.appendChild(document.createTextNode('  🔑 提取码 '));
      u.text.appendChild(el('span', 'ndx-sel-pwd', pwd));
    }
    if (selAutoTimer) { clearInterval(selAutoTimer); selAutoTimer = null; }
    u.cd.hidden = true;
    if (getSetting('timerOpen')) {
      let left = Math.max(1, Math.round((Number(getSetting('timer')) || 5000) / 1000));
      u.cd.hidden = false;
      u.cd.textContent = left + 's 后自动打开';
      selAutoTimer = setInterval(function () {
        left -= 1;
        if (left <= 0) {
          if (selAutoTimer) { clearInterval(selAutoTimer); selAutoTimer = null; }
          confirmSel();
        } else if (selUi) {
          selUi.cd.textContent = left + 's 后自动打开';
        }
      }, 1000);
    }
    u.bar.hidden = false;
    if (selTimer) clearTimeout(selTimer);
    selTimer = setTimeout(hideSel, 12000);
  }

  function selectionAnchor(sel) {
    try {
      if (!sel.rangeCount) return null;
      let node = sel.getRangeAt(0).commonAncestorContainer;
      if (node.nodeType === 3) node = node.parentElement;
      if (node && node.closest) {
        const a = node.closest('a[href]');
        if (a) return a;
      }
      if (node && node.querySelector) return node.querySelector('a[href]');
    } catch (e) {}
    return null;
  }

  function onSelMouseUp(e) {
    if (e.button !== 0) return;
    const path = e.composedPath ? e.composedPath() : [];
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n && n.nodeType === 1 && n.hasAttribute && n.hasAttribute('data-ndx')) return;
    }
    setTimeout(function () {
      let sel;
      try { sel = window.getSelection(); } catch (err) { return; }
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const raw = String(sel).slice(0, 4000);
      if (!raw || raw === lastSelText) return;
      lastSelText = raw;
      rememberUnzip(raw, location.href);
      let found = parseSnippet(raw);
      if (!found) {
        const a = selectionAnchor(sel);
        if (a) {
          const ls = findLinksInText(a.getAttribute('href') || '', 0);
          if (ls.length) {
            found = {
              link: ls[0],
              pwd: extractSnippetCode(raw, ls[0].url) || extractSnippetCode(normalizeSnippetText(raw), ls[0].url) || ''
            };
          }
        }
      }
      if (found) showSel(found.link, found.pwd);
    }, 10);
  }

  let modUi = null;

  function ensureModal() {
    if (modUi) return modUi;
    const host = document.createElement('div');
    host.id = '__ndx_modal_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);
    const mask = el('div', 'ndx-mask');
    mask.hidden = true;
    const modal = el('div', 'ndx-modal');
    modal.appendChild(el('div', 'ndx-modal-title', '识别文字中的网盘链接'));
    modal.appendChild(el('div', 'ndx-modal-tip', '在下方粘贴（Ctrl+V）包含网盘链接和提取码的文字，自动识别并打开。快捷键 F1 可随时呼出。'));
    const ta = document.createElement('textarea');
    ta.placeholder = '例：链接：https://pan.quark.cn/s/xxxx 提取码：abcd';
    modal.appendChild(ta);
    const msg = el('div', 'ndx-modal-msg', '');
    modal.appendChild(msg);
    const row = el('div', 'ndx-modal-row');
    const btnClip = el('button', 'ndx-btn', '读取剪贴板');
    btnClip.type = 'button';
    const btnOk = el('button', 'ndx-btn', '识别并打开');
    btnOk.type = 'button';
    const btnCancel = el('button', 'ndx-btn', '关闭');
    btnCancel.type = 'button';
    row.appendChild(btnClip);
    row.appendChild(btnOk);
    row.appendChild(btnCancel);
    modal.appendChild(row);
    mask.appendChild(modal);
    shadow.appendChild(mask);

    shadow.addEventListener('click', function (e) {
      if (e.target === mask) { closeIdentifyModal(); return; }
      if (e.target === btnCancel) { closeIdentifyModal(); return; }
      if (e.target === btnClip) {
        msg.textContent = '正在读取剪贴板…';
        try {
          navigator.clipboard.readText().then(function (t) {
            ta.value = t || '';
            msg.textContent = t ? '已读取剪贴板，点击「识别并打开」' : '剪贴板为空';
          }, function () {
            msg.textContent = '读取剪贴板失败，请点输入框后 Ctrl+V 粘贴';
            ta.focus();
          });
        } catch (err) {
          msg.textContent = '读取剪贴板失败，请点输入框后 Ctrl+V 粘贴';
          ta.focus();
        }
        return;
      }
      if (e.target === btnOk) {
        const raw = ta.value || '';
        rememberUnzip(raw, location.href);
        const found = parseSnippet(raw);
        if (!found) { msg.textContent = '未识别到网盘链接'; return; }
        closeIdentifyModal();
        bumpSuccessTimes();
        if (found.pwd) rememberCode(found.link.url, found.pwd);
        openUrl(buildOpenUrl(found.link.url, found.pwd));
      }
    });

    mountHost(host);
    modUi = { host: host, shadow: shadow, mask: mask, ta: ta, msg: msg };
    return modUi;
  }

  function openIdentifyModal() {
    const u = ensureModal();
    u.mask.hidden = false;
    u.msg.textContent = '';
    setTimeout(function () { try { u.ta.focus(); } catch (e) {} }, 20);
  }

  function closeIdentifyModal() {
    if (modUi) modUi.mask.hidden = true;
  }

  function onIdentifyKeydown(e) {
    if (setUi && !setUi.mask.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSettingsModal(); }
      return;
    }
    if (hotkeyMatches(e, getSetting('hotkey'))) {
      e.preventDefault();
      e.stopPropagation();
      if (!modUi || modUi.mask.hidden) openIdentifyModal();
      return;
    }
    if (modUi && !modUi.mask.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeIdentifyModal(); }
      return;
    }
    if (selState && getSetting('selectionIdentify')) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); confirmSel(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hideSel(); }
    }
  }

  function initSelectionIdentify() {
    document.addEventListener('mouseup', function (e) {
      if (getSetting('selectionIdentify')) onSelMouseUp(e);
    }, true);
    document.addEventListener('keydown', onIdentifyKeydown, true);
    settingsLoad();
    try {
      if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('👀 已识别：' + getSetting('successTimes') + '次', resetSuccessTimes);
        GM_registerMenuCommand('🚀 已直跳：' + getJumpStat() + '次（点击清零）', resetJumpStat);
        GM_registerMenuCommand('📋 识别剪切板中文字（快捷键 ' + getSetting('hotkey') + '）', openIdentifyModal);
        GM_registerMenuCommand('⚙️ 设置', openSettingsModal);
      }
    } catch (e) {}
  }

  /* ------------------------------ 点击网盘链接自动带码 ------------------------------ */

  function initClickEnrich() {
    document.addEventListener('click', function (e) {
      if (!getSetting('clickEnrich')) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const path = e.composedPath ? e.composedPath() : [];
      for (let i = 0; i < path.length; i++) {
        const n = path[i];
        if (n && n.nodeType === 1 && n.hasAttribute && n.hasAttribute('data-ndx')) return;
      }
      let a = null;
      if (path.length) {
        for (let i = 0; i < path.length; i++) {
          const n = path[i];
          if (n && n.nodeType === 1 && n.matches && n.matches('a[href]')) { a = n; break; }
        }
      } else {
        a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      }
      if (!a || a.hasAttribute('download')) return;
      const href = a.getAttribute('href') || '';
      if (!href || /^javascript:/i.test(href)) return;
      const ls = findLinksInText(href, 0);
      if (!ls.length) return;
      const target = ls[0].url;
      const item = findings.get(target);
      const code = (item && item.code) || pwdFromUrl(target) || '';
      // 混淆域名 / 裸域名 href（如 pan点baidu点com/s/xxx）浏览器会当相对路径跳错，必须接管
      const obfuscatedHref = !/^https?:\/\//i.test(href.trim());
      if (/[?&](?:pwd|p|password|passcode)=/i.test(target) && !obfuscatedHref) return;
      if (!code && !obfuscatedHref) return;
      e.preventDefault();
      e.stopPropagation();
      if (code) rememberCode(target, code);
      openUrl(buildOpenUrl(target, code));
    }, true);
  }

  function initTextLinkClick() {
    document.addEventListener('click', function (e) {
      if (!getSetting('textLinkify')) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const path = e.composedPath ? e.composedPath() : [];
      let a = null;
      if (path.length) {
        for (let i = 0; i < path.length; i++) {
          const n = path[i];
          if (n && n.nodeType === 1 && n.getAttribute && n.getAttribute('data-ndx') === 'linkify') { a = n; break; }
        }
      } else {
        a = e.target && e.target.closest ? e.target.closest('a[data-ndx="linkify"]') : null;
      }
      if (!a) return;
      const url = a.getAttribute('data-url');
      if (!url) return;
      e.preventDefault();
      e.stopPropagation();
      const item = findings.get(url);
      const code = (item && item.code) || pwdFromUrl(url);
      if (code) rememberCode(url, code);
      openUrl(buildOpenUrl(url, code));
    }, true);
  }
  /* ------------------------------ 百度网盘会员青春版（身份 / 视频加速） ------------------------------ */

  const BAIDU_VIP = {
    vip: 1,
    svip: 1,
    previous: 0,
    name: '百湿不得其解',
    photo: 'https://bkimg.cdn.bcebos.com/pic/cdbf6c81800a19d8bc3e5cfd95ab958ba61ea9d3e8b3',
    level: 10,
    point: 152000,
    vip_id: "000001 - What's your problem?",
    endtime: 253402185600,
    adToken: null
  };

  function initBaiduVip() {
    const user = BAIDU_VIP;
    if (!user.vip) return;
    const W = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
    try {
      const sh = new CSSStyleSheet();
      sh.replaceSync('dt.level-1{background:#fd6d65 !important}dt.level-2{background:#f3a723 !important}dt.level-1 i.desc-arrow{border-bottom:10px solid #dd6966 !important}dt.level-2 i.desc-arrow{border-bottom:10px solid #d29633 !important}');
      const addSheet = function () {
        try { document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sh]); } catch (e) {}
      };
      if (document.documentElement) addSheet();
      else document.addEventListener('DOMContentLoaded', addSheet, { once: true });
    } catch (e) {}
    baiduHookXhr(user, W);
    baiduHookGlobals(user, W);
  }

  function baiduPatchAsyncJson(xhr, transform) {
    let handled = false;
    xhr.addEventListener('readystatechange', function () {
      if (xhr.readyState !== 4 || handled) return;
      handled = true;
      let res;
      try { res = JSON.parse(xhr.responseText); } catch (e) { return; }
      if (!res || typeof res !== 'object') return;
      try { transform(res); } catch (e) { return; }
      try {
        const text = JSON.stringify(res);
        try { Object.defineProperty(xhr, 'responseText', { writable: true, configurable: true }); } catch (e) {}
        try { Object.defineProperty(xhr, 'response', { writable: true, configurable: true }); } catch (e) {}
        xhr.responseText = text;
        if (xhr.responseType === '' || xhr.responseType === 'text') xhr.response = text;
      } catch (e) {}
    });
  }

  function baiduHookXhr(user, W) {
    try {
      const proto = W.XMLHttpRequest.prototype;
      const originOpen = proto.open;
      proto.open = function (method, url) {
        let abs = '';
        try { abs = new URL(url, W.location.origin).toString(); } catch (e) { abs = String(url || ''); }

        if (abs.indexOf('/api/loginStatus') >= 0) {
          baiduPatchAsyncJson(this, function (res) {
            if (!res.login_info) return;
            if (user.vip === 1 && user.previous === 0) {
              res.login_info.vip_type = (user.svip === 1 ? '2' : '1') + '1';
              res.login_info.vip_identity = (user.svip === 1 ? '2' : '1') + '1';
              res.login_info.vip_level = user.level;
              res.login_info.vip_point = user.point;
            }
            if (user.photo) res.login_info.photo_url = user.photo;
            if (user.name) res.login_info.username = user.name;
          });
        } else if (abs.indexOf('/user/info') >= 0) {
          if (user.previous === 0) {
            baiduPatchAsyncJson(this, function (res) {
              if (!res.user_info) return;
              res.user_info.is_vip = user.vip;
              res.user_info.is_svip = user.svip;
              res.user_info.is_plus_buy = user.vip;
              if (user.name) res.user_info.username = user.name;
              if (user.photo) res.user_info.photo = user.photo;
              if (user.vip_id) res.user_info.vipsid = user.vip_id;
              if (user.endtime) res.user_info.phone = String(user.endtime);
            });
          }
        } else if (abs.indexOf('/membership/user') >= 0 && abs.indexOf('method=rights') < 0) {
          baiduPatchAsyncJson(this, function (res) {
            if (user.vip === 1 && user.previous === 0) {
              res.current_product = { cluster: 'vip', detail_cluster: user.svip === 1 ? 'svip' : 'vip', product_type: user.svip === 1 ? 'vip2_1m_auto' : 'vip_1m_auto', product_id: '12187135090581539740' };
              res.current_product_v2 = res.current_product;
            }
            res.level_info = Object.assign({}, res.level_info, {
              current_value: user.point, current_level: user.level, history_value: user.point, history_level: user.level,
              v10_id: user.vip_id || '', last_manual_collection_time: 0
            });
            const left = ((user.endtime || 2147483648) * 1000 - Date.now()) / 1000;
            const rem = user.svip === 1 && user.previous === 0 ? { svip: { leftseconds: left, nextState: 'normal' } } : { vip: { leftseconds: left, nextState: 'normal' } };
            res.reminder = Object.assign({}, res.reminder, rem);
            if (user.previous === 0) {
              res.product_infos = [{
                product_id: '12187135090581539740', buy_time: '946656000', start_time: 946656000, end_time: user.endtime || 2147483648,
                cluster: 'vip', detail_cluster: user.svip === 1 ? 'svip' : 'vip', product_name: user.svip === 1 ? 'svip2_nd' : 'vip1_nd',
                cur_svip_type: 'year', function_num: 8, status: 0, buy_description: '超级SVIP套餐(永久)', product_description: '自打百度一诞生我就买了！'
              }].concat(res.product_infos || []);
            }
            res.previous_product = { cluster: 'vip', detail_cluster: user.svip === 1 ? 'svip' : 'vip', product_type: user.svip === 1 ? 'vip2_1m_auto' : 'vip_1m_auto', expired_time: 946656000 };
            res.previous_product_v2 = res.previous_product;
          });
        } else if (abs.indexOf('/api/streaming') >= 0 && abs.indexOf('M3U8_SUBTITLE_SRT') < 0) {
          const pureURL = abs.replace(/vip=2/, 'vip=0').replace(/_1080&/, '_720&');
          if (user.adToken) {
            const withToken = pureURL + '&adToken=' + encodeURIComponent(user.adToken);
            user.adToken = null;
            return originOpen.call(this, method, withToken, false);
          }
          const self = this;
          self.addEventListener('readystatechange', function () {
            if (self.readyState !== 4 || !self.responseText || self.responseText[0] !== '{') return;
            let res;
            try { res = JSON.parse(self.responseText); } catch (e) { return; }
            const adToken = res.adToken;
            try {
              const req = new W.XMLHttpRequest();
              originOpen.call(req, method, pureURL, false);
              req.send();
              const m3uText = req.responseText || '';
              try { Object.defineProperty(self, 'status', { writable: true, configurable: true }); self.status = req.status; } catch (e) {}
              let out;
              if (m3uText.indexOf('#EXTM3U') === 0) out = m3uText;
              else {
                try { out = JSON.parse(m3uText); } catch (e) { out = res; }
                if (out && typeof out === 'object') { out.errno = 133; out.ltime = 100; out.adTime = 100; }
              }
              try { Object.defineProperty(self, 'responseText', { writable: true, configurable: true }); } catch (e) {}
              self.responseText = typeof out === 'string' ? out : JSON.stringify(out);
              if (adToken) user.adToken = adToken;
            } catch (e) {}
          });
        } else if (abs.indexOf('/msg/streaming') >= 0 || abs.indexOf('/share/streaming') >= 0) {
          baiduPatchAsyncJson(this, function (res) {
            res.ltime = 0.00001;
            res.adTime = 0.00001;
          });
        }
        return originOpen.apply(this, arguments);
      };
    } catch (e) {}
  }
  function baiduFixArgs(user, args) {
    const key = String(args[0] || '');
    if (key.indexOf('is_vip') >= 0) args[1] = user.vip === 1 && user.previous === 0 ? 1 : 0;
    else if (key.indexOf('is_svip') >= 0) args[1] = user.svip === 1 && user.previous === 0 ? 1 : 0;
    else if (key === 'vip_level' && user.level) args[1] = user.level;
    else if (key === 'v10_id' && user.vip_id) args[1] = user.vip_id;
    else if (key === 'username' && user.name) args[1] = user.name;
    else if (key === 'photo' && user.photo) args[1] = user.photo;
  }

  function baiduFixObject(user, obj) {
    if (!obj || typeof obj !== 'object') return;
    if ('is_vip' in obj) obj.is_vip = user.vip === 1 && user.previous === 0 ? 1 : 0;
    if ('is_svip' in obj) obj.is_svip = user.svip === 1 && user.previous === 0 ? 1 : 0;
    if ('vip_level' in obj && user.level) obj.vip_level = user.level;
    if ('v10_id' in obj && user.vip_id) obj.v10_id = user.vip_id;
    if ('photo' in obj && user.photo) obj.photo = user.photo;
    if ('username' in obj && user.name) obj.username = user.name;
  }

  function baiduWrapSetData(target, user) {
    if (!target || typeof target.setData !== 'function') return;
    const originalSet = target.setData;
    target.setData = function () {
      const args = Array.prototype.slice.call(arguments);
      if (args[0] && typeof args[0] === 'object') baiduFixObject(user, args[0]);
      else if (args.length > 1) baiduFixArgs(user, args);
      return originalSet.apply(this, args);
    };
  }

  function baiduHookLocals(user, W) {
    const timer = setInterval(function () {
      if (!W.locals) return;
      clearInterval(timer);
      try {
        const L = W.locals;
        const originalSet = L.set;
        if (typeof originalSet === 'function') {
          L.set = function () {
            const args = Array.prototype.slice.call(arguments);
            if (args.length > 1 && (typeof args[1] === 'number' || typeof args[1] === 'string')) {
              try { baiduFixArgs(user, args); } catch (e) {}
            }
            return originalSet.apply(this, args);
          };
        }
        if (user.level) L.vip_level = user.level;
        L.is_vip = user.vip === 1 && user.previous === 0 ? 1 : 0;
        L.is_svip = user.svip === 1 && user.previous === 0 ? 1 : 0;
        if (user.vip === 1 && user.previous === 0) L.show_vip_ad = 0;
        if (user.photo) L.photo = user.photo;
        if (user.name) L.username = user.name;
        if (/\/s\/.*\?fid=/.test(location.href)) L.self = 1;
        if (L.userInfo) {
          if (user.level) L.userInfo.vip_level = user.level;
          if (user.vip === 1 && user.previous === 0) L.userInfo.vip_identity = (user.svip === 1 ? '2' : '1') + '1';
          if (user.photo) L.userInfo.photo_url = user.photo;
          if (user.name) L.userInfo.username = user.name;
        }
        if (typeof L.mset === 'function' && user.vip === 1 && user.previous === 0) {
          L.mset({ is_vip: 1, is_svip: user.svip === 1 ? 1 : 0, vip_level: user.level || '', show_vip_ad: 0 });
        }
      } catch (e) {}
    }, 1);
  }

  function baiduHookYunData(user, W) {
    const timer = setInterval(function () {
      if (!W.yunData) return;
      clearInterval(timer);
      try {
        const Y = W.yunData;
        baiduWrapSetData(Y, user);
        if (user.name) { Y.username = user.name; Y.MYNAME = user.name; }
        if (user.photo) { Y.MYAVATAR = user.photo; Y.photo = user.photo; }
        if (user.level) Y.vip_level = user.level;
        Y.ISVIP = user.vip === 1 && user.previous === 0 ? 1 : 0;
        Y.ISSVIP = user.svip === 1 ? 1 : 0;
        if (user.vip) Y.ISYEARVIP = 1;
        Y.is_vip = Y.ISVIP;
        Y.is_svip = user.svip === 1 ? 1 : 0;
        Y.is_vip_v2 = Y.ISVIP;
        Y.is_svip_v2_new = Y.ISSVIP;
        if (user.vip) Y.show_vip_ad = 0;
      } catch (e) {}
    }, 1);
  }

  function baiduHookRequire(user, W) {
    const timer = setInterval(function () {
      if (!W.require || typeof W.require.async !== 'function') return;
      clearInterval(timer);
      try {
        W.require.async('pan-center:widget/data/yunData', function (mod) {
          try { baiduWrapSetData(mod, user); } catch (e) {}
        });
      } catch (e) {}
    }, 1);
  }

  function baiduHookGlobals(user, W) {
    baiduHookLocals(user, W);
    baiduHookYunData(user, W);
    baiduHookRequire(user, W);
  }
  /* ------------------------------ 设置 / 菜单 / 识别次数 ------------------------------ */

  const SETTING_DEFS = {
    panelDefaultOpen: ['ndx_setting_panel_default_open', false],
    panelOpacity: ['ndx_setting_panel_opacity', 100],
    textLinkify: ['ndx_setting_text_linkify', true],
    autoSubmit: ['ndx_setting_auto_submit', true],
    activeOpen: ['ndx_setting_active_open', true],
    timerOpen: ['ndx_setting_timer_open', false],
    timer: ['ndx_setting_timer', 5000],
    hotkey: ['ndx_setting_hotkey', 'F1'],
    successTimes: ['ndx_setting_success_times', 0],
    jumpHub: ['ndx_setting_jump_hub', true],
    jumpNewTab: ['ndx_setting_jump_newtab', true],
    jumpAutoJump: ['ndx_setting_jump_autojump', true],
    jumpGuard: ['ndx_setting_jump_guard', true],
    unzipRecord: ['ndx_setting_unzip_record', true],
    unzipAutofill: ['ndx_setting_unzip_autofill', true],
    selectionIdentify: ['ndx_setting_selection', true],
    clickEnrich: ['ndx_setting_click_enrich', true],
    qrDecode: ['ndx_setting_qr_decode', true],
    baiduVip: ['ndx_setting_baidu_vip', true],
    quarkClose: ['ndx_setting_quark_close', true]
  };
  let settingCache = null;
  let setUi = null;

  function settingsLoad() {
    if (settingCache) return settingCache;
    const c = {};
    Object.keys(SETTING_DEFS).forEach(function (k) {
      const def = SETTING_DEFS[k];
      const v = gmGet(def[0], def[1]);
      if (typeof def[1] === 'boolean') c[k] = v !== false && v !== 'false' && v !== 0 && v !== '0';
      else if (typeof def[1] === 'number') c[k] = Number(v) > 0 ? Number(v) : def[1];
      else c[k] = (v === undefined || v === null || v === '') ? def[1] : String(v);
    });
    settingCache = c;
    return c;
  }

  function getSetting(name) {
    return settingsLoad()[name];
  }

  function setSetting(name, value) {
    settingsLoad()[name] = value;
    gmSet(SETTING_DEFS[name][0], value);
  }

  function hotkeyMatches(e, hk) {
    const parts = String(hk || '').split('+').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    if (!parts.length) return false;
    const key = parts[parts.length - 1];
    const needCtrl = parts.indexOf('ctrl') >= 0 || parts.indexOf('control') >= 0;
    const needAlt = parts.indexOf('alt') >= 0;
    const needShift = parts.indexOf('shift') >= 0;
    const needMeta = parts.indexOf('meta') >= 0 || parts.indexOf('cmd') >= 0;
    if (!!e.ctrlKey !== needCtrl || !!e.altKey !== needAlt || !!e.shiftKey !== needShift || !!e.metaKey !== needMeta) return false;
    const k = String(e.key || '').toLowerCase();
    if (key === 'space') return k === ' ' || k === 'spacebar';
    if (key === 'esc') return k === 'escape';
    if (key === 'return') return k === 'enter';
    return k === key;
  }

  function bumpSuccessTimes() {
    const c = settingsLoad();
    c.successTimes = (Number(c.successTimes) || 0) + 1;
    gmSet(SETTING_DEFS.successTimes[0], c.successTimes);
  }

  const JUMP_STAT_KEY = 'ndx_jump_stat';
  function getJumpStat() {
    const v = gmGet(JUMP_STAT_KEY, 0);
    return Number(v) > 0 ? Number(v) : 0;
  }
  function bumpJumpStat() {
    const n = getJumpStat() + 1;
    gmSet(JUMP_STAT_KEY, n);
  }
  function resetJumpStat() {
    gmSet(JUMP_STAT_KEY, 0);
    try { showToast('直跳次数已清零（刷新页面后菜单更新）'); } catch (e) {}
  }

  function resetSuccessTimes() {
    let ok = false;
    try { ok = window.confirm('确定要将识别次数清零吗？'); } catch (e) {}
    if (!ok) return;
    setSetting('successTimes', 0);
    try { showToast('识别次数已清零（刷新页面后菜单更新）'); } catch (e) {}
  }

  function ensureSettingsUi() {
    if (setUi) return setUi;
    const host = document.createElement('div');
    host.id = '__ndx_settings_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);

    const mask = el('div', 'ndx-mask');
    mask.hidden = true;
    const modal = el('div', 'ndx-modal');
    modal.appendChild(el('div', 'ndx-modal-title', '识别助手配置'));
    const body = el('div', 'ndx-modal-scroll');
    modal.appendChild(body);

    const cb = {};
    function addGroup(title) { body.appendChild(el('div', 'ndx-group-title', title)); }
    function addRow(labelText, control) {
      const row = el('label', 'ndx-set-row');
      row.appendChild(el('span', null, labelText));
      row.appendChild(control);
      body.appendChild(row);
    }
    function addToggle(key, labelText) {
      const n = document.createElement('input');
      n.type = 'checkbox';
      cb[key] = n;
      addRow(labelText, n);
      return n;
    }

    addGroup('网盘链接与提取码');
    addToggle('panelDefaultOpen', '网盘链接面板默认展开');
    addToggle('textLinkify', '文本网盘链接转为可点击');
    const opacityRow = el('label', 'ndx-set-row');
    opacityRow.appendChild(el('span', null, '面板透明度'));
    const opWrap = el('span', 'ndx-op-wrap');
    const opInput = document.createElement('input');
    opInput.type = 'range';
    opInput.min = '20';
    opInput.max = '100';
    opInput.step = '5';
    const opVal = el('span', 'ndx-op-val', '100%');
    opWrap.appendChild(opInput);
    opWrap.appendChild(opVal);
    opacityRow.appendChild(opWrap);
    body.appendChild(opacityRow);
    opInput.addEventListener('input', function () { opVal.textContent = opInput.value + '%'; });
    const posRow = el('div', 'ndx-set-row');
    posRow.appendChild(el('span', null, '面板位置（拖动标题栏或悬浮条）'));
    const btnResetPos = el('button', 'ndx-btn', '复位');
    btnResetPos.type = 'button';
    posRow.appendChild(btnResetPos);
    body.appendChild(posRow);
    addToggle('autoSubmit', '填写密码后自动提交');
    addToggle('activeOpen', '前台打开网盘标签页');
    addToggle('timerOpen', '倒计时结束自动打开');
    addToggle('selectionIdentify', '划词识别链接');
    addToggle('clickEnrich', '点击网盘链接自动带码');
    addToggle('qrDecode', '识别页面二维码');

    const timerRow = el('label', 'ndx-set-row');
    timerRow.appendChild(el('span', null, '倒计时秒数'));
    const timerInput = document.createElement('input');
    timerInput.type = 'number';
    timerInput.min = '1';
    timerInput.max = '60';
    timerInput.className = 'ndx-set-input';
    timerRow.appendChild(timerInput);
    body.appendChild(timerRow);

    const keyRow = el('label', 'ndx-set-row');
    keyRow.appendChild(el('span', null, '识别快捷键'));
    const keyInput = document.createElement('input');
    keyInput.type = 'text';
    keyInput.className = 'ndx-set-input';
    keyInput.placeholder = '如 F1、Alt+Q';
    keyInput.spellcheck = false;
    keyRow.appendChild(keyInput);
    body.appendChild(keyRow);

    addGroup('解压密码（按资源站点）');
    addToggle('unzipRecord', '自动记录解压密码');
    addToggle('unzipAutofill', '同站点自动填入（仅标注解压的输入框）');
    const unzipRow = el('div', 'ndx-set-row');
    unzipRow.appendChild(el('span', null, '查看 / 管理各站点记录'));
    const btnManage = el('button', 'ndx-btn', '管理');
    btnManage.type = 'button';
    unzipRow.appendChild(btnManage);
    body.appendChild(unzipRow);

    addGroup('链接直跳（跳过中转页）');
    addToggle('jumpHub', '启用链接直跳');
    addToggle('jumpNewTab', '直达链接在新标签页打开');
    addToggle('jumpAutoJump', '落在中转页自动跳走');
    addToggle('jumpGuard', '压掉站点点击拦截');

    addGroup('网盘增强');
    addToggle('baiduVip', '百度网盘会员青春版');
    addToggle('quarkClose', '夸克登录弹窗自动关闭');

    addGroup('数据统计');
    const statRow = el('div', 'ndx-set-row');
    const statBtns = el('div', 'ndx-modal-row');
    const btnResetSel = el('button', 'ndx-btn', '识别次数清零');
    btnResetSel.type = 'button';
    const btnResetJump = el('button', 'ndx-btn', '直跳次数清零');
    btnResetJump.type = 'button';
    const btnClearUnzip = el('button', 'ndx-btn', '清空解压密码');
    btnClearUnzip.type = 'button';
    statBtns.appendChild(btnResetSel);
    statBtns.appendChild(btnResetJump);
    statBtns.appendChild(btnClearUnzip);
    statRow.appendChild(statBtns);
    body.appendChild(statRow);

    const msg = el('div', 'ndx-modal-msg', '开关保存后立即生效，部分页面需刷新');
    modal.appendChild(msg);
    const btns = el('div', 'ndx-modal-row');
    const btnAbout = el('button', 'ndx-btn', '关于');
    btnAbout.type = 'button';
    const btnSave = el('button', 'ndx-btn', '保存');
    btnSave.type = 'button';
    const btnClose = el('button', 'ndx-btn', '关闭');
    btnClose.type = 'button';
    btns.appendChild(btnAbout);
    btns.appendChild(btnSave);
    btns.appendChild(btnClose);
    modal.appendChild(btns);

    mask.appendChild(modal);
    shadow.appendChild(mask);

    shadow.addEventListener('click', function (e) {
      if (e.target === mask || e.target === btnClose) { mask.hidden = true; return; }
      if (e.target === btnAbout) { mask.hidden = true; openAboutModal(); return; }
      if (e.target === btnManage) { openUnzipModal(); return; }
      if (e.target === btnResetPos) { resetPanelPosition(); return; }
      if (e.target === btnResetSel) { resetSuccessTimes(); return; }
      if (e.target === btnResetJump) { resetJumpStat(); return; }
      if (e.target === btnClearUnzip) {
        if (window.confirm('确定清空全部解压密码记录？')) clearUnzipRecords();
        return;
      }
      if (e.target === btnSave) {
        const oldPanelDefault = !!getSetting('panelDefaultOpen');
        const oldLinkify = !!getSetting('textLinkify');
        let hk = String(keyInput.value || '').trim();
        if (!hk) hk = 'F1';
        let sec = Number(timerInput.value);
        if (!(sec >= 1 && sec <= 60)) sec = 5;
        Object.keys(cb).forEach(function (k) { setSetting(k, cb[k].checked); });
        setSetting('hotkey', hk);
        setSetting('timer', sec * 1000);
        setSetting('panelOpacity', Number(opInput.value));
        applyUiAppearance(ui && ui.root);
        if (!!getSetting('panelDefaultOpen') !== oldPanelDefault) {
          userToggled = false;
          scheduleRender();
        }
        if (!!getSetting('textLinkify') !== oldLinkify) {
          if (getSetting('textLinkify')) {
            lastText = new WeakMap();
            try { scanDocument(); } catch (err) {}
          } else {
            unlinkifyAll();
          }
        }
        mask.hidden = true;
        try { showToast('设置已保存'); } catch (err) {}
      }
    });

    mountHost(host);
    setUi = { host: host, shadow: shadow, mask: mask, cb: cb, keyInput: keyInput, timerInput: timerInput, opInput: opInput, opVal: opVal };
    return setUi;
  }

  function openSettingsModal() {
    const u = ensureSettingsUi();
    const c = settingsLoad();
    Object.keys(u.cb).forEach(function (k) { u.cb[k].checked = !!c[k]; });
    u.keyInput.value = c.hotkey;
    u.timerInput.value = Math.round((Number(c.timer) || 5000) / 1000);
    u.opInput.value = Math.round(Number(c.panelOpacity) || 100);
    u.opVal.textContent = u.opInput.value + '%';
    u.mask.hidden = false;
  }

  function closeSettingsModal() {
    if (setUi) setUi.mask.hidden = true;
  }

  /* ------------------------------ 关于 ------------------------------ */

  let aboutUi = null;
  function ensureAboutUi() {
    if (aboutUi) return aboutUi;
    const host = document.createElement('div');
    host.id = '__ndx_about_host';
    host.setAttribute('data-ndx', '1');
    const shadow = host.attachShadow({ mode: 'open' });
    applySheet(shadow);
    const mask = el('div', 'ndx-mask');
    mask.hidden = true;
    const modal = el('div', 'ndx-modal');
    const content = el('div', 'ndx-about');
    content.innerHTML = [
      '<div>版本 <b>' + SCRIPT_VERSION + '</b> · Open Source Contributors · 适用于所有网页</div>',
      '<h4>🔗 网盘链接提取</h4><ul>',
      '<li>扫描正文 / 链接 / data-* / 剪贴板属性中的网盘链接，识别 20+ 家网盘</li>',
      '<li>混淆域名还原：<code>盘.度.com</code>、<code>pan 点 baidu 点 com</code>、<code>pa点点n.baid点点u.com</code></li>',
      '<li>省略域名的百度分享路径：<code>/s/1XXXX...?pwd=xxxx</code>（自动补全 pan.baidu.com）</li>',
      '<li>二维码离线解码（canvas / img，含反色），二维码旁生成可复制链接框</li>',
      '<li>SPA 内部跳转自动重扫；划词识别、F1 识别框、剪贴板读取</li>',
      '<li>面板可拖拽（标题栏 / 悬浮条），透明度可调，位置与透明度自动保存</li>',
      '<li>页面纯文本网盘链接转为可点击链接，点击自动带提取码</li></ul>',
      '<h4>🔑 提取码 & 解压密码</h4><ul>',
      '<li>提取码就近配对，打开链接自动拼 <code>?pwd=码#码</code></li>',
      '<li>网盘分享页自动填写并提交（20 家 host 规则），记忆回填</li>',
      '<li>按资源站点自动记录「解压密码 / 压缩密码 / unzip password」，可复制、填入、管理</li></ul>',
      '<h4>🚀 链接直跳（整合 jump-hub v1.3.11）</h4><ul>',
      '<li>56 条站点规则，中转页直达；URL 多层剥壳（query/hash/base64/hex）</li>',
      '<li>点击直达、<code>window.open</code> 接管、落地中转页自动跳</li>',
      '<li>网盘链接不接管，交给主脚本带码逻辑，避免重复开标签</li></ul>',
      '<h4>🛠️ 其他</h4><ul>',
      '<li>百度网盘会员青春版（身份 / 视频加速）</li>',
      '<li>夸克分享页首次登录弹窗自动关闭，不干扰手动登录</li></ul>',
      '<div class="ndx-dim">来源：网盘智能识别助手 / 网盘自动填写访问码 / 百度网盘会员青春版 / 链接直跳助手（EFate, MIT）；二维码解码使用 jsQR v1.4.0（Apache-2.0）。</div>',
      '<div class="ndx-dim">入口：ScriptCat 菜单 ⚙️ 设置 · 右下角悬浮面板 · 快捷键 F1</div>'
    ].join('');
    modal.appendChild(el('div', 'ndx-modal-title', '关于 · 网盘链接与解压密码助手'));
    const scroll = el('div', 'ndx-modal-scroll');
    scroll.appendChild(content);
    modal.appendChild(scroll);
    const row = el('div', 'ndx-modal-row');
    const btnClose = el('button', 'ndx-btn', '关闭');
    btnClose.type = 'button';
    row.appendChild(btnClose);
    modal.appendChild(row);
    mask.appendChild(modal);
    shadow.appendChild(mask);
    shadow.addEventListener('click', function (e) {
      if (e.target === mask || e.target === btnClose) mask.hidden = true;
    });
    mountHost(host);
    aboutUi = { host: host, shadow: shadow, mask: mask };
    return aboutUi;
  }

  function openAboutModal() {
    const u = ensureAboutUi();
    u.mask.hidden = false;
  }
  /* ===== jsQR v1.4.0 (Apache-2.0, https://github.com/cozmo/jsQR) 内嵌用于离线二维码解码 ===== */
  const jsQR = (function () {
    var module = { exports: {} };
    var exports = module.exports;
/**
 * Minified by jsDelivr using Terser v5.39.0.
 * Original file: /npm/jsqr@1.4.0/dist/jsQR.js
 *
 * Do NOT use SRI with dynamically generated files! More information: https://www.jsdelivr.com/using-sri-with-dynamic-files
 */
!function(o,e){"object"==typeof exports&&"object"==typeof module?module.exports=e():"function"==typeof define&&define.amd?define([],e):"object"==typeof exports?exports.jsQR=e():o.jsQR=e()}("undefined"!=typeof self?self:this,(function(){return function(o){var e={};function r(t){if(e[t])return e[t].exports;var c=e[t]={i:t,l:!1,exports:{}};return o[t].call(c.exports,c,c.exports,r),c.l=!0,c.exports}return r.m=o,r.c=e,r.d=function(o,e,t){r.o(o,e)||Object.defineProperty(o,e,{configurable:!1,enumerable:!0,get:t})},r.n=function(o){var e=o&&o.__esModule?function(){return o.default}:function(){return o};return r.d(e,"a",e),e},r.o=function(o,e){return Object.prototype.hasOwnProperty.call(o,e)},r.p="",r(r.s=3)}([function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o,e){this.width=e,this.height=o.length/e,this.data=o}return o.createEmpty=function(e,r){return new o(new Uint8ClampedArray(e*r),e)},o.prototype.get=function(o,e){return!(o<0||o>=this.width||e<0||e>=this.height)&&!!this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r?1:0},o.prototype.setRegion=function(o,e,r,t,c){for(var s=e;s<e+t;s++)for(var a=o;a<o+r;a++)this.set(a,s,!!c)},o}();e.BitMatrix=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(2);e.addOrSubtractGF=function(o,e){return o^e};var c=function(){function o(o,e,r){this.primitive=o,this.size=e,this.generatorBase=r,this.expTable=new Array(this.size),this.logTable=new Array(this.size);for(var c=1,s=0;s<this.size;s++)this.expTable[s]=c,(c*=2)>=this.size&&(c=(c^this.primitive)&this.size-1);for(s=0;s<this.size-1;s++)this.logTable[this.expTable[s]]=s;this.zero=new t.default(this,Uint8ClampedArray.from([0])),this.one=new t.default(this,Uint8ClampedArray.from([1]))}return o.prototype.multiply=function(o,e){return 0===o||0===e?0:this.expTable[(this.logTable[o]+this.logTable[e])%(this.size-1)]},o.prototype.inverse=function(o){if(0===o)throw new Error("Can't invert 0");return this.expTable[this.size-this.logTable[o]-1]},o.prototype.buildMonomial=function(o,e){if(o<0)throw new Error("Invalid monomial degree less than 0");if(0===e)return this.zero;var r=new Uint8ClampedArray(o+1);return r[0]=e,new t.default(this,r)},o.prototype.log=function(o){if(0===o)throw new Error("Can't take log(0)");return this.logTable[o]},o.prototype.exp=function(o){return this.expTable[o]},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=function(){function o(o,e){if(0===e.length)throw new Error("No coefficients.");this.field=o;var r=e.length;if(r>1&&0===e[0]){for(var t=1;t<r&&0===e[t];)t++;if(t===r)this.coefficients=o.zero.coefficients;else{this.coefficients=new Uint8ClampedArray(r-t);for(var c=0;c<this.coefficients.length;c++)this.coefficients[c]=e[t+c]}}else this.coefficients=e}return o.prototype.degree=function(){return this.coefficients.length-1},o.prototype.isZero=function(){return 0===this.coefficients[0]},o.prototype.getCoefficient=function(o){return this.coefficients[this.coefficients.length-1-o]},o.prototype.addOrSubtract=function(e){var r;if(this.isZero())return e;if(e.isZero())return this;var c=this.coefficients,s=e.coefficients;c.length>s.length&&(c=(r=[s,c])[0],s=r[1]);for(var a=new Uint8ClampedArray(s.length),n=s.length-c.length,d=0;d<n;d++)a[d]=s[d];for(d=n;d<s.length;d++)a[d]=t.addOrSubtractGF(c[d-n],s[d]);return new o(this.field,a)},o.prototype.multiply=function(e){if(0===e)return this.field.zero;if(1===e)return this;for(var r=this.coefficients.length,t=new Uint8ClampedArray(r),c=0;c<r;c++)t[c]=this.field.multiply(this.coefficients[c],e);return new o(this.field,t)},o.prototype.multiplyPoly=function(e){if(this.isZero()||e.isZero())return this.field.zero;for(var r=this.coefficients,c=r.length,s=e.coefficients,a=s.length,n=new Uint8ClampedArray(c+a-1),d=0;d<c;d++)for(var l=r[d],i=0;i<a;i++)n[d+i]=t.addOrSubtractGF(n[d+i],this.field.multiply(l,s[i]));return new o(this.field,n)},o.prototype.multiplyByMonomial=function(e,r){if(e<0)throw new Error("Invalid degree less than 0");if(0===r)return this.field.zero;for(var t=this.coefficients.length,c=new Uint8ClampedArray(t+e),s=0;s<t;s++)c[s]=this.field.multiply(this.coefficients[s],r);return new o(this.field,c)},o.prototype.evaluateAt=function(o){var e=0;if(0===o)return this.getCoefficient(0);var r=this.coefficients.length;if(1===o)return this.coefficients.forEach((function(o){e=t.addOrSubtractGF(e,o)})),e;e=this.coefficients[0];for(var c=1;c<r;c++)e=t.addOrSubtractGF(this.field.multiply(o,e),this.coefficients[c]);return e},o}();e.default=c},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(4),c=r(5),s=r(11),a=r(12);function n(o){var e=a.locate(o);if(!e)return null;for(var r=0,t=e;r<t.length;r++){var n=t[r],d=s.extract(o,n),l=c.decode(d.matrix);if(l)return{binaryData:l.bytes,data:l.text,chunks:l.chunks,version:l.version,location:{topRightCorner:d.mappingFunction(n.dimension,0),topLeftCorner:d.mappingFunction(0,0),bottomRightCorner:d.mappingFunction(n.dimension,n.dimension),bottomLeftCorner:d.mappingFunction(0,n.dimension),topRightFinderPattern:n.topRight,topLeftFinderPattern:n.topLeft,bottomLeftFinderPattern:n.bottomLeft,bottomRightAlignmentPattern:n.alignmentPattern}}}return null}var d={inversionAttempts:"attemptBoth"};function l(o,e,r,c){void 0===c&&(c={});var s=d;Object.keys(s||{}).forEach((function(o){s[o]=c[o]||s[o]}));var a="attemptBoth"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,l="onlyInvert"===s.inversionAttempts||"invertFirst"===s.inversionAttempts,i=t.binarize(o,e,r,a),B=i.binarized,k=i.inverted,u=n(l?k:B);return u||"attemptBoth"!==s.inversionAttempts&&"invertFirst"!==s.inversionAttempts||(u=n(l?B:k)),u}l.default=l,e.default=l},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r){return o<e?e:o>r?r:o}var s=function(){function o(o,e){this.width=o,this.data=new Uint8ClampedArray(o*e)}return o.prototype.get=function(o,e){return this.data[e*this.width+o]},o.prototype.set=function(o,e,r){this.data[e*this.width+o]=r},o}();e.binarize=function(o,e,r,a){if(o.length!==e*r*4)throw new Error("Malformed data passed to binarizer.");for(var n=new s(e,r),d=0;d<e;d++)for(var l=0;l<r;l++){var i=o[4*(l*e+d)+0],B=o[4*(l*e+d)+1],k=o[4*(l*e+d)+2];n.set(d,l,.2126*i+.7152*B+.0722*k)}for(var u=Math.ceil(e/8),C=Math.ceil(r/8),m=new s(u,C),f=0;f<C;f++)for(var w=0;w<u;w++){var P=0,v=1/0,h=0;for(l=0;l<8;l++)for(d=0;d<8;d++){var y=n.get(8*w+d,8*f+l);P+=y,v=Math.min(v,y),h=Math.max(h,y)}var p=P/Math.pow(8,2);if(h-v<=24&&(p=v/2,f>0&&w>0)){var b=(m.get(w,f-1)+2*m.get(w-1,f)+m.get(w-1,f-1))/4;v<b&&(p=b)}m.set(w,f,p)}var g=t.BitMatrix.createEmpty(e,r),x=null;for(a&&(x=t.BitMatrix.createEmpty(e,r)),f=0;f<C;f++)for(w=0;w<u;w++){for(var M=c(w,2,u-3),L=c(f,2,C-3),N=(P=0,-2);N<=2;N++)for(var I=-2;I<=2;I++)P+=m.get(M+N,L+I);var O=P/25;for(N=0;N<8;N++)for(I=0;I<8;I++){d=8*w+N,l=8*f+I;var z=n.get(d,l);g.set(d,l,z<=O),a&&x.set(d,l,!(z<=O))}}return a?{binarized:g,inverted:x}:{binarized:g}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0),c=r(6),s=r(9),a=r(10);function n(o,e){for(var r=o^e,t=0;r;)t++,r&=r-1;return t}function d(o,e){return e<<1|o}var l=[{bits:21522,formatInfo:{errorCorrectionLevel:1,dataMask:0}},{bits:20773,formatInfo:{errorCorrectionLevel:1,dataMask:1}},{bits:24188,formatInfo:{errorCorrectionLevel:1,dataMask:2}},{bits:23371,formatInfo:{errorCorrectionLevel:1,dataMask:3}},{bits:17913,formatInfo:{errorCorrectionLevel:1,dataMask:4}},{bits:16590,formatInfo:{errorCorrectionLevel:1,dataMask:5}},{bits:20375,formatInfo:{errorCorrectionLevel:1,dataMask:6}},{bits:19104,formatInfo:{errorCorrectionLevel:1,dataMask:7}},{bits:30660,formatInfo:{errorCorrectionLevel:0,dataMask:0}},{bits:29427,formatInfo:{errorCorrectionLevel:0,dataMask:1}},{bits:32170,formatInfo:{errorCorrectionLevel:0,dataMask:2}},{bits:30877,formatInfo:{errorCorrectionLevel:0,dataMask:3}},{bits:26159,formatInfo:{errorCorrectionLevel:0,dataMask:4}},{bits:25368,formatInfo:{errorCorrectionLevel:0,dataMask:5}},{bits:27713,formatInfo:{errorCorrectionLevel:0,dataMask:6}},{bits:26998,formatInfo:{errorCorrectionLevel:0,dataMask:7}},{bits:5769,formatInfo:{errorCorrectionLevel:3,dataMask:0}},{bits:5054,formatInfo:{errorCorrectionLevel:3,dataMask:1}},{bits:7399,formatInfo:{errorCorrectionLevel:3,dataMask:2}},{bits:6608,formatInfo:{errorCorrectionLevel:3,dataMask:3}},{bits:1890,formatInfo:{errorCorrectionLevel:3,dataMask:4}},{bits:597,formatInfo:{errorCorrectionLevel:3,dataMask:5}},{bits:3340,formatInfo:{errorCorrectionLevel:3,dataMask:6}},{bits:2107,formatInfo:{errorCorrectionLevel:3,dataMask:7}},{bits:13663,formatInfo:{errorCorrectionLevel:2,dataMask:0}},{bits:12392,formatInfo:{errorCorrectionLevel:2,dataMask:1}},{bits:16177,formatInfo:{errorCorrectionLevel:2,dataMask:2}},{bits:14854,formatInfo:{errorCorrectionLevel:2,dataMask:3}},{bits:9396,formatInfo:{errorCorrectionLevel:2,dataMask:4}},{bits:8579,formatInfo:{errorCorrectionLevel:2,dataMask:5}},{bits:11994,formatInfo:{errorCorrectionLevel:2,dataMask:6}},{bits:11245,formatInfo:{errorCorrectionLevel:2,dataMask:7}}],i=[function(o){return(o.y+o.x)%2==0},function(o){return o.y%2==0},function(o){return o.x%3==0},function(o){return(o.y+o.x)%3==0},function(o){return(Math.floor(o.y/2)+Math.floor(o.x/3))%2==0},function(o){return o.x*o.y%2+o.x*o.y%3==0},function(o){return(o.y*o.x%2+o.y*o.x%3)%2==0},function(o){return((o.y+o.x)%2+o.y*o.x%3)%2==0}];function B(o,e,r){for(var c=i[r.dataMask],s=o.height,a=function(o){var e=17+4*o.versionNumber,r=t.BitMatrix.createEmpty(e,e);r.setRegion(0,0,9,9,!0),r.setRegion(e-8,0,8,9,!0),r.setRegion(0,e-8,9,8,!0);for(var c=0,s=o.alignmentPatternCenters;c<s.length;c++)for(var a=s[c],n=0,d=o.alignmentPatternCenters;n<d.length;n++){var l=d[n];6===a&&6===l||6===a&&l===e-7||a===e-7&&6===l||r.setRegion(a-2,l-2,5,5,!0)}return r.setRegion(6,9,1,e-17,!0),r.setRegion(9,6,e-17,1,!0),o.versionNumber>6&&(r.setRegion(e-11,0,3,6,!0),r.setRegion(0,e-11,6,3,!0)),r}(e),n=[],l=0,B=0,k=!0,u=s-1;u>0;u-=2){6===u&&u--;for(var C=0;C<s;C++)for(var m=k?s-1-C:C,f=0;f<2;f++){var w=u-f;if(!a.get(w,m)){B++;var P=o.get(w,m);c({y:m,x:w})&&(P=!P),l=d(P,l),8===B&&(n.push(l),B=0,l=0)}}k=!k}return n}function k(o){var e=function(o){var e=o.height,r=Math.floor((e-17)/4);if(r<=6)return a.VERSIONS[r-1];for(var t=0,c=5;c>=0;c--)for(var s=e-9;s>=e-11;s--)t=d(o.get(s,c),t);var l=0;for(s=5;s>=0;s--)for(c=e-9;c>=e-11;c--)l=d(o.get(s,c),l);for(var i,B=1/0,k=0,u=a.VERSIONS;k<u.length;k++){var C=u[k];if(C.infoBits===t||C.infoBits===l)return C;var m=n(t,C.infoBits);m<B&&(i=C,B=m),(m=n(l,C.infoBits))<B&&(i=C,B=m)}return B<=3?i:void 0}(o);if(!e)return null;var r=function(o){for(var e=0,r=0;r<=8;r++)6!==r&&(e=d(o.get(r,8),e));for(var t=7;t>=0;t--)6!==t&&(e=d(o.get(8,t),e));var c=o.height,s=0;for(t=c-1;t>=c-7;t--)s=d(o.get(8,t),s);for(r=c-8;r<c;r++)s=d(o.get(r,8),s);for(var a=1/0,i=null,B=0,k=l;B<k.length;B++){var u=k[B],C=u.bits,m=u.formatInfo;if(C===e||C===s)return m;var f=n(e,C);f<a&&(i=m,a=f),e!==s&&(f=n(s,C))<a&&(i=m,a=f)}return a<=3?i:null}(o);if(!r)return null;var t=function(o,e,r){var t=e.errorCorrectionLevels[r],c=[],s=0;if(t.ecBlocks.forEach((function(o){for(var e=0;e<o.numBlocks;e++)c.push({numDataCodewords:o.dataCodewordsPerBlock,codewords:[]}),s+=o.dataCodewordsPerBlock+t.ecCodewordsPerBlock})),o.length<s)return null;o=o.slice(0,s);for(var a=t.ecBlocks[0].dataCodewordsPerBlock,n=0;n<a;n++)for(var d=0,l=c;d<l.length;d++)l[d].codewords.push(o.shift());if(t.ecBlocks.length>1){var i=t.ecBlocks[0].numBlocks,B=t.ecBlocks[1].numBlocks;for(n=0;n<B;n++)c[i+n].codewords.push(o.shift())}for(;o.length>0;)for(var k=0,u=c;k<u.length;k++)u[k].codewords.push(o.shift());return c}(B(o,e,r),e,r.errorCorrectionLevel);if(!t)return null;for(var i=t.reduce((function(o,e){return o+e.numDataCodewords}),0),k=new Uint8ClampedArray(i),u=0,C=0,m=t;C<m.length;C++){var f=m[C],w=s.decode(f.codewords,f.codewords.length-f.numDataCodewords);if(!w)return null;for(var P=0;P<f.numDataCodewords;P++)k[u++]=w[P]}try{return c.decode(k,e.versionNumber)}catch(o){return null}}e.decode=function(o){if(null==o)return null;var e=k(o);if(e)return e;for(var r=0;r<o.width;r++)for(var t=r+1;t<o.height;t++)o.get(r,t)!==o.get(t,r)&&(o.set(r,t,!o.get(r,t)),o.set(t,r,!o.get(t,r)));return k(o)}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t,c,s=r(7),a=r(8);function n(o,e){for(var r=[],t="",c=[10,12,14][e],s=o.readBits(c);s>=3;){if((l=o.readBits(10))>=1e3)throw new Error("Invalid numeric value above 999");var a=Math.floor(l/100),n=Math.floor(l/10)%10,d=l%10;r.push(48+a,48+n,48+d),t+=a.toString()+n.toString()+d.toString(),s-=3}if(2===s){if((l=o.readBits(7))>=100)throw new Error("Invalid numeric value above 99");a=Math.floor(l/10),n=l%10;r.push(48+a,48+n),t+=a.toString()+n.toString()}else if(1===s){var l;if((l=o.readBits(4))>=10)throw new Error("Invalid numeric value above 9");r.push(48+l),t+=l.toString()}return{bytes:r,text:t}}!function(o){o.Numeric="numeric",o.Alphanumeric="alphanumeric",o.Byte="byte",o.Kanji="kanji",o.ECI="eci"}(t=e.Mode||(e.Mode={})),function(o){o[o.Terminator=0]="Terminator",o[o.Numeric=1]="Numeric",o[o.Alphanumeric=2]="Alphanumeric",o[o.Byte=4]="Byte",o[o.Kanji=8]="Kanji",o[o.ECI=7]="ECI"}(c||(c={}));var d=["0","1","2","3","4","5","6","7","8","9","A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P","Q","R","S","T","U","V","W","X","Y","Z"," ","$","%","*","+","-",".","/",":"];function l(o,e){for(var r=[],t="",c=[9,11,13][e],s=o.readBits(c);s>=2;){var a=o.readBits(11),n=Math.floor(a/45),l=a%45;r.push(d[n].charCodeAt(0),d[l].charCodeAt(0)),t+=d[n]+d[l],s-=2}if(1===s){n=o.readBits(6);r.push(d[n].charCodeAt(0)),t+=d[n]}return{bytes:r,text:t}}function i(o,e){for(var r=[],t="",c=[8,16,16][e],s=o.readBits(c),a=0;a<s;a++){var n=o.readBits(8);r.push(n)}try{t+=decodeURIComponent(r.map((function(o){return"%"+("0"+o.toString(16)).substr(-2)})).join(""))}catch(o){}return{bytes:r,text:t}}function B(o,e){for(var r=[],t="",c=[8,10,12][e],s=o.readBits(c),n=0;n<s;n++){var d=o.readBits(13),l=Math.floor(d/192)<<8|d%192;l+=l<7936?33088:49472,r.push(l>>8,255&l),t+=String.fromCharCode(a.shiftJISTable[l])}return{bytes:r,text:t}}e.decode=function(o,e){for(var r,a,d,k,u=new s.BitStream(o),C=e<=9?0:e<=26?1:2,m={text:"",bytes:[],chunks:[],version:e};u.available()>=4;){var f=u.readBits(4);if(f===c.Terminator)return m;if(f===c.ECI)0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(7)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(14)}):0===u.readBits(1)?m.chunks.push({type:t.ECI,assignmentNumber:u.readBits(21)}):m.chunks.push({type:t.ECI,assignmentNumber:-1});else if(f===c.Numeric){var w=n(u,C);m.text+=w.text,(r=m.bytes).push.apply(r,w.bytes),m.chunks.push({type:t.Numeric,text:w.text})}else if(f===c.Alphanumeric){var P=l(u,C);m.text+=P.text,(a=m.bytes).push.apply(a,P.bytes),m.chunks.push({type:t.Alphanumeric,text:P.text})}else if(f===c.Byte){var v=i(u,C);m.text+=v.text,(d=m.bytes).push.apply(d,v.bytes),m.chunks.push({type:t.Byte,bytes:v.bytes,text:v.text})}else if(f===c.Kanji){var h=B(u,C);m.text+=h.text,(k=m.bytes).push.apply(k,h.bytes),m.chunks.push({type:t.Kanji,bytes:h.bytes,text:h.text})}}if(0===u.available()||0===u.readBits(u.available()))return m}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(){function o(o){this.byteOffset=0,this.bitOffset=0,this.bytes=o}return o.prototype.readBits=function(o){if(o<1||o>32||o>this.available())throw new Error("Cannot read "+o.toString()+" bits");var e=0;if(this.bitOffset>0){var r=8-this.bitOffset,t=o<r?o:r,c=255>>8-t<<(s=r-t);e=(this.bytes[this.byteOffset]&c)>>s,o-=t,this.bitOffset+=t,8===this.bitOffset&&(this.bitOffset=0,this.byteOffset++)}if(o>0){for(;o>=8;)e=e<<8|255&this.bytes[this.byteOffset],this.byteOffset++,o-=8;if(o>0){var s;c=255>>(s=8-o)<<s;e=e<<o|(this.bytes[this.byteOffset]&c)>>s,this.bitOffset+=o}}return e},o.prototype.available=function(){return 8*(this.bytes.length-this.byteOffset)-this.bitOffset},o}();e.BitStream=t},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.shiftJISTable={32:32,33:33,34:34,35:35,36:36,37:37,38:38,39:39,40:40,41:41,42:42,43:43,44:44,45:45,46:46,47:47,48:48,49:49,50:50,51:51,52:52,53:53,54:54,55:55,56:56,57:57,58:58,59:59,60:60,61:61,62:62,63:63,64:64,65:65,66:66,67:67,68:68,69:69,70:70,71:71,72:72,73:73,74:74,75:75,76:76,77:77,78:78,79:79,80:80,81:81,82:82,83:83,84:84,85:85,86:86,87:87,88:88,89:89,90:90,91:91,92:165,93:93,94:94,95:95,96:96,97:97,98:98,99:99,100:100,101:101,102:102,103:103,104:104,105:105,106:106,107:107,108:108,109:109,110:110,111:111,112:112,113:113,114:114,115:115,116:116,117:117,118:118,119:119,120:120,121:121,122:122,123:123,124:124,125:125,126:8254,33088:12288,33089:12289,33090:12290,33091:65292,33092:65294,33093:12539,33094:65306,33095:65307,33096:65311,33097:65281,33098:12443,33099:12444,33100:180,33101:65344,33102:168,33103:65342,33104:65507,33105:65343,33106:12541,33107:12542,33108:12445,33109:12446,33110:12291,33111:20189,33112:12293,33113:12294,33114:12295,33115:12540,33116:8213,33117:8208,33118:65295,33119:92,33120:12316,33121:8214,33122:65372,33123:8230,33124:8229,33125:8216,33126:8217,33127:8220,33128:8221,33129:65288,33130:65289,33131:12308,33132:12309,33133:65339,33134:65341,33135:65371,33136:65373,33137:12296,33138:12297,33139:12298,33140:12299,33141:12300,33142:12301,33143:12302,33144:12303,33145:12304,33146:12305,33147:65291,33148:8722,33149:177,33150:215,33152:247,33153:65309,33154:8800,33155:65308,33156:65310,33157:8806,33158:8807,33159:8734,33160:8756,33161:9794,33162:9792,33163:176,33164:8242,33165:8243,33166:8451,33167:65509,33168:65284,33169:162,33170:163,33171:65285,33172:65283,33173:65286,33174:65290,33175:65312,33176:167,33177:9734,33178:9733,33179:9675,33180:9679,33181:9678,33182:9671,33183:9670,33184:9633,33185:9632,33186:9651,33187:9650,33188:9661,33189:9660,33190:8251,33191:12306,33192:8594,33193:8592,33194:8593,33195:8595,33196:12307,33208:8712,33209:8715,33210:8838,33211:8839,33212:8834,33213:8835,33214:8746,33215:8745,33224:8743,33225:8744,33226:172,33227:8658,33228:8660,33229:8704,33230:8707,33242:8736,33243:8869,33244:8978,33245:8706,33246:8711,33247:8801,33248:8786,33249:8810,33250:8811,33251:8730,33252:8765,33253:8733,33254:8757,33255:8747,33256:8748,33264:8491,33265:8240,33266:9839,33267:9837,33268:9834,33269:8224,33270:8225,33271:182,33276:9711,33359:65296,33360:65297,33361:65298,33362:65299,33363:65300,33364:65301,33365:65302,33366:65303,33367:65304,33368:65305,33376:65313,33377:65314,33378:65315,33379:65316,33380:65317,33381:65318,33382:65319,33383:65320,33384:65321,33385:65322,33386:65323,33387:65324,33388:65325,33389:65326,33390:65327,33391:65328,33392:65329,33393:65330,33394:65331,33395:65332,33396:65333,33397:65334,33398:65335,33399:65336,33400:65337,33401:65338,33409:65345,33410:65346,33411:65347,33412:65348,33413:65349,33414:65350,33415:65351,33416:65352,33417:65353,33418:65354,33419:65355,33420:65356,33421:65357,33422:65358,33423:65359,33424:65360,33425:65361,33426:65362,33427:65363,33428:65364,33429:65365,33430:65366,33431:65367,33432:65368,33433:65369,33434:65370,33439:12353,33440:12354,33441:12355,33442:12356,33443:12357,33444:12358,33445:12359,33446:12360,33447:12361,33448:12362,33449:12363,33450:12364,33451:12365,33452:12366,33453:12367,33454:12368,33455:12369,33456:12370,33457:12371,33458:12372,33459:12373,33460:12374,33461:12375,33462:12376,33463:12377,33464:12378,33465:12379,33466:12380,33467:12381,33468:12382,33469:12383,33470:12384,33471:12385,33472:12386,33473:12387,33474:12388,33475:12389,33476:12390,33477:12391,33478:12392,33479:12393,33480:12394,33481:12395,33482:12396,33483:12397,33484:12398,33485:12399,33486:12400,33487:12401,33488:12402,33489:12403,33490:12404,33491:12405,33492:12406,33493:12407,33494:12408,33495:12409,33496:12410,33497:12411,33498:12412,33499:12413,33500:12414,33501:12415,33502:12416,33503:12417,33504:12418,33505:12419,33506:12420,33507:12421,33508:12422,33509:12423,33510:12424,33511:12425,33512:12426,33513:12427,33514:12428,33515:12429,33516:12430,33517:12431,33518:12432,33519:12433,33520:12434,33521:12435,33600:12449,33601:12450,33602:12451,33603:12452,33604:12453,33605:12454,33606:12455,33607:12456,33608:12457,33609:12458,33610:12459,33611:12460,33612:12461,33613:12462,33614:12463,33615:12464,33616:12465,33617:12466,33618:12467,33619:12468,33620:12469,33621:12470,33622:12471,33623:12472,33624:12473,33625:12474,33626:12475,33627:12476,33628:12477,33629:12478,33630:12479,33631:12480,33632:12481,33633:12482,33634:12483,33635:12484,33636:12485,33637:12486,33638:12487,33639:12488,33640:12489,33641:12490,33642:12491,33643:12492,33644:12493,33645:12494,33646:12495,33647:12496,33648:12497,33649:12498,33650:12499,33651:12500,33652:12501,33653:12502,33654:12503,33655:12504,33656:12505,33657:12506,33658:12507,33659:12508,33660:12509,33661:12510,33662:12511,33664:12512,33665:12513,33666:12514,33667:12515,33668:12516,33669:12517,33670:12518,33671:12519,33672:12520,33673:12521,33674:12522,33675:12523,33676:12524,33677:12525,33678:12526,33679:12527,33680:12528,33681:12529,33682:12530,33683:12531,33684:12532,33685:12533,33686:12534,33695:913,33696:914,33697:915,33698:916,33699:917,33700:918,33701:919,33702:920,33703:921,33704:922,33705:923,33706:924,33707:925,33708:926,33709:927,33710:928,33711:929,33712:931,33713:932,33714:933,33715:934,33716:935,33717:936,33718:937,33727:945,33728:946,33729:947,33730:948,33731:949,33732:950,33733:951,33734:952,33735:953,33736:954,33737:955,33738:956,33739:957,33740:958,33741:959,33742:960,33743:961,33744:963,33745:964,33746:965,33747:966,33748:967,33749:968,33750:969,33856:1040,33857:1041,33858:1042,33859:1043,33860:1044,33861:1045,33862:1025,33863:1046,33864:1047,33865:1048,33866:1049,33867:1050,33868:1051,33869:1052,33870:1053,33871:1054,33872:1055,33873:1056,33874:1057,33875:1058,33876:1059,33877:1060,33878:1061,33879:1062,33880:1063,33881:1064,33882:1065,33883:1066,33884:1067,33885:1068,33886:1069,33887:1070,33888:1071,33904:1072,33905:1073,33906:1074,33907:1075,33908:1076,33909:1077,33910:1105,33911:1078,33912:1079,33913:1080,33914:1081,33915:1082,33916:1083,33917:1084,33918:1085,33920:1086,33921:1087,33922:1088,33923:1089,33924:1090,33925:1091,33926:1092,33927:1093,33928:1094,33929:1095,33930:1096,33931:1097,33932:1098,33933:1099,33934:1100,33935:1101,33936:1102,33937:1103,33951:9472,33952:9474,33953:9484,33954:9488,33955:9496,33956:9492,33957:9500,33958:9516,33959:9508,33960:9524,33961:9532,33962:9473,33963:9475,33964:9487,33965:9491,33966:9499,33967:9495,33968:9507,33969:9523,33970:9515,33971:9531,33972:9547,33973:9504,33974:9519,33975:9512,33976:9527,33977:9535,33978:9501,33979:9520,33980:9509,33981:9528,33982:9538,34975:20124,34976:21782,34977:23043,34978:38463,34979:21696,34980:24859,34981:25384,34982:23030,34983:36898,34984:33909,34985:33564,34986:31312,34987:24746,34988:25569,34989:28197,34990:26093,34991:33894,34992:33446,34993:39925,34994:26771,34995:22311,34996:26017,34997:25201,34998:23451,34999:22992,35e3:34427,35001:39156,35002:32098,35003:32190,35004:39822,35005:25110,35006:31903,35007:34999,35008:23433,35009:24245,35010:25353,35011:26263,35012:26696,35013:38343,35014:38797,35015:26447,35016:20197,35017:20234,35018:20301,35019:20381,35020:20553,35021:22258,35022:22839,35023:22996,35024:23041,35025:23561,35026:24799,35027:24847,35028:24944,35029:26131,35030:26885,35031:28858,35032:30031,35033:30064,35034:31227,35035:32173,35036:32239,35037:32963,35038:33806,35039:34915,35040:35586,35041:36949,35042:36986,35043:21307,35044:20117,35045:20133,35046:22495,35047:32946,35048:37057,35049:30959,35050:19968,35051:22769,35052:28322,35053:36920,35054:31282,35055:33576,35056:33419,35057:39983,35058:20801,35059:21360,35060:21693,35061:21729,35062:22240,35063:23035,35064:24341,35065:39154,35066:28139,35067:32996,35068:34093,35136:38498,35137:38512,35138:38560,35139:38907,35140:21515,35141:21491,35142:23431,35143:28879,35144:32701,35145:36802,35146:38632,35147:21359,35148:40284,35149:31418,35150:19985,35151:30867,35152:33276,35153:28198,35154:22040,35155:21764,35156:27421,35157:34074,35158:39995,35159:23013,35160:21417,35161:28006,35162:29916,35163:38287,35164:22082,35165:20113,35166:36939,35167:38642,35168:33615,35169:39180,35170:21473,35171:21942,35172:23344,35173:24433,35174:26144,35175:26355,35176:26628,35177:27704,35178:27891,35179:27945,35180:29787,35181:30408,35182:31310,35183:38964,35184:33521,35185:34907,35186:35424,35187:37613,35188:28082,35189:30123,35190:30410,35191:39365,35192:24742,35193:35585,35194:36234,35195:38322,35196:27022,35197:21421,35198:20870,35200:22290,35201:22576,35202:22852,35203:23476,35204:24310,35205:24616,35206:25513,35207:25588,35208:27839,35209:28436,35210:28814,35211:28948,35212:29017,35213:29141,35214:29503,35215:32257,35216:33398,35217:33489,35218:34199,35219:36960,35220:37467,35221:40219,35222:22633,35223:26044,35224:27738,35225:29989,35226:20985,35227:22830,35228:22885,35229:24448,35230:24540,35231:25276,35232:26106,35233:27178,35234:27431,35235:27572,35236:29579,35237:32705,35238:35158,35239:40236,35240:40206,35241:40644,35242:23713,35243:27798,35244:33659,35245:20740,35246:23627,35247:25014,35248:33222,35249:26742,35250:29281,35251:20057,35252:20474,35253:21368,35254:24681,35255:28201,35256:31311,35257:38899,35258:19979,35259:21270,35260:20206,35261:20309,35262:20285,35263:20385,35264:20339,35265:21152,35266:21487,35267:22025,35268:22799,35269:23233,35270:23478,35271:23521,35272:31185,35273:26247,35274:26524,35275:26550,35276:27468,35277:27827,35278:28779,35279:29634,35280:31117,35281:31166,35282:31292,35283:31623,35284:33457,35285:33499,35286:33540,35287:33655,35288:33775,35289:33747,35290:34662,35291:35506,35292:22057,35293:36008,35294:36838,35295:36942,35296:38686,35297:34442,35298:20420,35299:23784,35300:25105,35301:29273,35302:30011,35303:33253,35304:33469,35305:34558,35306:36032,35307:38597,35308:39187,35309:39381,35310:20171,35311:20250,35312:35299,35313:22238,35314:22602,35315:22730,35316:24315,35317:24555,35318:24618,35319:24724,35320:24674,35321:25040,35322:25106,35323:25296,35324:25913,35392:39745,35393:26214,35394:26800,35395:28023,35396:28784,35397:30028,35398:30342,35399:32117,35400:33445,35401:34809,35402:38283,35403:38542,35404:35997,35405:20977,35406:21182,35407:22806,35408:21683,35409:23475,35410:23830,35411:24936,35412:27010,35413:28079,35414:30861,35415:33995,35416:34903,35417:35442,35418:37799,35419:39608,35420:28012,35421:39336,35422:34521,35423:22435,35424:26623,35425:34510,35426:37390,35427:21123,35428:22151,35429:21508,35430:24275,35431:25313,35432:25785,35433:26684,35434:26680,35435:27579,35436:29554,35437:30906,35438:31339,35439:35226,35440:35282,35441:36203,35442:36611,35443:37101,35444:38307,35445:38548,35446:38761,35447:23398,35448:23731,35449:27005,35450:38989,35451:38990,35452:25499,35453:31520,35454:27179,35456:27263,35457:26806,35458:39949,35459:28511,35460:21106,35461:21917,35462:24688,35463:25324,35464:27963,35465:28167,35466:28369,35467:33883,35468:35088,35469:36676,35470:19988,35471:39993,35472:21494,35473:26907,35474:27194,35475:38788,35476:26666,35477:20828,35478:31427,35479:33970,35480:37340,35481:37772,35482:22107,35483:40232,35484:26658,35485:33541,35486:33841,35487:31909,35488:21e3,35489:33477,35490:29926,35491:20094,35492:20355,35493:20896,35494:23506,35495:21002,35496:21208,35497:21223,35498:24059,35499:21914,35500:22570,35501:23014,35502:23436,35503:23448,35504:23515,35505:24178,35506:24185,35507:24739,35508:24863,35509:24931,35510:25022,35511:25563,35512:25954,35513:26577,35514:26707,35515:26874,35516:27454,35517:27475,35518:27735,35519:28450,35520:28567,35521:28485,35522:29872,35523:29976,35524:30435,35525:30475,35526:31487,35527:31649,35528:31777,35529:32233,35530:32566,35531:32752,35532:32925,35533:33382,35534:33694,35535:35251,35536:35532,35537:36011,35538:36996,35539:37969,35540:38291,35541:38289,35542:38306,35543:38501,35544:38867,35545:39208,35546:33304,35547:20024,35548:21547,35549:23736,35550:24012,35551:29609,35552:30284,35553:30524,35554:23721,35555:32747,35556:36107,35557:38593,35558:38929,35559:38996,35560:39e3,35561:20225,35562:20238,35563:21361,35564:21916,35565:22120,35566:22522,35567:22855,35568:23305,35569:23492,35570:23696,35571:24076,35572:24190,35573:24524,35574:25582,35575:26426,35576:26071,35577:26082,35578:26399,35579:26827,35580:26820,35648:27231,35649:24112,35650:27589,35651:27671,35652:27773,35653:30079,35654:31048,35655:23395,35656:31232,35657:32e3,35658:24509,35659:35215,35660:35352,35661:36020,35662:36215,35663:36556,35664:36637,35665:39138,35666:39438,35667:39740,35668:20096,35669:20605,35670:20736,35671:22931,35672:23452,35673:25135,35674:25216,35675:25836,35676:27450,35677:29344,35678:30097,35679:31047,35680:32681,35681:34811,35682:35516,35683:35696,35684:25516,35685:33738,35686:38816,35687:21513,35688:21507,35689:21931,35690:26708,35691:27224,35692:35440,35693:30759,35694:26485,35695:40653,35696:21364,35697:23458,35698:33050,35699:34384,35700:36870,35701:19992,35702:20037,35703:20167,35704:20241,35705:21450,35706:21560,35707:23470,35708:24339,35709:24613,35710:25937,35712:26429,35713:27714,35714:27762,35715:27875,35716:28792,35717:29699,35718:31350,35719:31406,35720:31496,35721:32026,35722:31998,35723:32102,35724:26087,35725:29275,35726:21435,35727:23621,35728:24040,35729:25298,35730:25312,35731:25369,35732:28192,35733:34394,35734:35377,35735:36317,35736:37624,35737:28417,35738:31142,35739:39770,35740:20136,35741:20139,35742:20140,35743:20379,35744:20384,35745:20689,35746:20807,35747:31478,35748:20849,35749:20982,35750:21332,35751:21281,35752:21375,35753:21483,35754:21932,35755:22659,35756:23777,35757:24375,35758:24394,35759:24623,35760:24656,35761:24685,35762:25375,35763:25945,35764:27211,35765:27841,35766:29378,35767:29421,35768:30703,35769:33016,35770:33029,35771:33288,35772:34126,35773:37111,35774:37857,35775:38911,35776:39255,35777:39514,35778:20208,35779:20957,35780:23597,35781:26241,35782:26989,35783:23616,35784:26354,35785:26997,35786:29577,35787:26704,35788:31873,35789:20677,35790:21220,35791:22343,35792:24062,35793:37670,35794:26020,35795:27427,35796:27453,35797:29748,35798:31105,35799:31165,35800:31563,35801:32202,35802:33465,35803:33740,35804:34943,35805:35167,35806:35641,35807:36817,35808:37329,35809:21535,35810:37504,35811:20061,35812:20534,35813:21477,35814:21306,35815:29399,35816:29590,35817:30697,35818:33510,35819:36527,35820:39366,35821:39368,35822:39378,35823:20855,35824:24858,35825:34398,35826:21936,35827:31354,35828:20598,35829:23507,35830:36935,35831:38533,35832:20018,35833:27355,35834:37351,35835:23633,35836:23624,35904:25496,35905:31391,35906:27795,35907:38772,35908:36705,35909:31402,35910:29066,35911:38536,35912:31874,35913:26647,35914:32368,35915:26705,35916:37740,35917:21234,35918:21531,35919:34219,35920:35347,35921:32676,35922:36557,35923:37089,35924:21350,35925:34952,35926:31041,35927:20418,35928:20670,35929:21009,35930:20804,35931:21843,35932:22317,35933:29674,35934:22411,35935:22865,35936:24418,35937:24452,35938:24693,35939:24950,35940:24935,35941:25001,35942:25522,35943:25658,35944:25964,35945:26223,35946:26690,35947:28179,35948:30054,35949:31293,35950:31995,35951:32076,35952:32153,35953:32331,35954:32619,35955:33550,35956:33610,35957:34509,35958:35336,35959:35427,35960:35686,35961:36605,35962:38938,35963:40335,35964:33464,35965:36814,35966:39912,35968:21127,35969:25119,35970:25731,35971:28608,35972:38553,35973:26689,35974:20625,35975:27424,35976:27770,35977:28500,35978:31348,35979:32080,35980:34880,35981:35363,35982:26376,35983:20214,35984:20537,35985:20518,35986:20581,35987:20860,35988:21048,35989:21091,35990:21927,35991:22287,35992:22533,35993:23244,35994:24314,35995:25010,35996:25080,35997:25331,35998:25458,35999:26908,36e3:27177,36001:29309,36002:29356,36003:29486,36004:30740,36005:30831,36006:32121,36007:30476,36008:32937,36009:35211,36010:35609,36011:36066,36012:36562,36013:36963,36014:37749,36015:38522,36016:38997,36017:39443,36018:40568,36019:20803,36020:21407,36021:21427,36022:24187,36023:24358,36024:28187,36025:28304,36026:29572,36027:29694,36028:32067,36029:33335,36030:35328,36031:35578,36032:38480,36033:20046,36034:20491,36035:21476,36036:21628,36037:22266,36038:22993,36039:23396,36040:24049,36041:24235,36042:24359,36043:25144,36044:25925,36045:26543,36046:28246,36047:29392,36048:31946,36049:34996,36050:32929,36051:32993,36052:33776,36053:34382,36054:35463,36055:36328,36056:37431,36057:38599,36058:39015,36059:40723,36060:20116,36061:20114,36062:20237,36063:21320,36064:21577,36065:21566,36066:23087,36067:24460,36068:24481,36069:24735,36070:26791,36071:27278,36072:29786,36073:30849,36074:35486,36075:35492,36076:35703,36077:37264,36078:20062,36079:39881,36080:20132,36081:20348,36082:20399,36083:20505,36084:20502,36085:20809,36086:20844,36087:21151,36088:21177,36089:21246,36090:21402,36091:21475,36092:21521,36160:21518,36161:21897,36162:22353,36163:22434,36164:22909,36165:23380,36166:23389,36167:23439,36168:24037,36169:24039,36170:24055,36171:24184,36172:24195,36173:24218,36174:24247,36175:24344,36176:24658,36177:24908,36178:25239,36179:25304,36180:25511,36181:25915,36182:26114,36183:26179,36184:26356,36185:26477,36186:26657,36187:26775,36188:27083,36189:27743,36190:27946,36191:28009,36192:28207,36193:28317,36194:30002,36195:30343,36196:30828,36197:31295,36198:31968,36199:32005,36200:32024,36201:32094,36202:32177,36203:32789,36204:32771,36205:32943,36206:32945,36207:33108,36208:33167,36209:33322,36210:33618,36211:34892,36212:34913,36213:35611,36214:36002,36215:36092,36216:37066,36217:37237,36218:37489,36219:30783,36220:37628,36221:38308,36222:38477,36224:38917,36225:39321,36226:39640,36227:40251,36228:21083,36229:21163,36230:21495,36231:21512,36232:22741,36233:25335,36234:28640,36235:35946,36236:36703,36237:40633,36238:20811,36239:21051,36240:21578,36241:22269,36242:31296,36243:37239,36244:40288,36245:40658,36246:29508,36247:28425,36248:33136,36249:29969,36250:24573,36251:24794,36252:39592,36253:29403,36254:36796,36255:27492,36256:38915,36257:20170,36258:22256,36259:22372,36260:22718,36261:23130,36262:24680,36263:25031,36264:26127,36265:26118,36266:26681,36267:26801,36268:28151,36269:30165,36270:32058,36271:33390,36272:39746,36273:20123,36274:20304,36275:21449,36276:21766,36277:23919,36278:24038,36279:24046,36280:26619,36281:27801,36282:29811,36283:30722,36284:35408,36285:37782,36286:35039,36287:22352,36288:24231,36289:25387,36290:20661,36291:20652,36292:20877,36293:26368,36294:21705,36295:22622,36296:22971,36297:23472,36298:24425,36299:25165,36300:25505,36301:26685,36302:27507,36303:28168,36304:28797,36305:37319,36306:29312,36307:30741,36308:30758,36309:31085,36310:25998,36311:32048,36312:33756,36313:35009,36314:36617,36315:38555,36316:21092,36317:22312,36318:26448,36319:32618,36320:36001,36321:20916,36322:22338,36323:38442,36324:22586,36325:27018,36326:32948,36327:21682,36328:23822,36329:22524,36330:30869,36331:40442,36332:20316,36333:21066,36334:21643,36335:25662,36336:26152,36337:26388,36338:26613,36339:31364,36340:31574,36341:32034,36342:37679,36343:26716,36344:39853,36345:31545,36346:21273,36347:20874,36348:21047,36416:23519,36417:25334,36418:25774,36419:25830,36420:26413,36421:27578,36422:34217,36423:38609,36424:30352,36425:39894,36426:25420,36427:37638,36428:39851,36429:30399,36430:26194,36431:19977,36432:20632,36433:21442,36434:23665,36435:24808,36436:25746,36437:25955,36438:26719,36439:29158,36440:29642,36441:29987,36442:31639,36443:32386,36444:34453,36445:35715,36446:36059,36447:37240,36448:39184,36449:26028,36450:26283,36451:27531,36452:20181,36453:20180,36454:20282,36455:20351,36456:21050,36457:21496,36458:21490,36459:21987,36460:22235,36461:22763,36462:22987,36463:22985,36464:23039,36465:23376,36466:23629,36467:24066,36468:24107,36469:24535,36470:24605,36471:25351,36472:25903,36473:23388,36474:26031,36475:26045,36476:26088,36477:26525,36478:27490,36480:27515,36481:27663,36482:29509,36483:31049,36484:31169,36485:31992,36486:32025,36487:32043,36488:32930,36489:33026,36490:33267,36491:35222,36492:35422,36493:35433,36494:35430,36495:35468,36496:35566,36497:36039,36498:36060,36499:38604,36500:39164,36501:27503,36502:20107,36503:20284,36504:20365,36505:20816,36506:23383,36507:23546,36508:24904,36509:25345,36510:26178,36511:27425,36512:28363,36513:27835,36514:29246,36515:29885,36516:30164,36517:30913,36518:31034,36519:32780,36520:32819,36521:33258,36522:33940,36523:36766,36524:27728,36525:40575,36526:24335,36527:35672,36528:40235,36529:31482,36530:36600,36531:23437,36532:38635,36533:19971,36534:21489,36535:22519,36536:22833,36537:23241,36538:23460,36539:24713,36540:28287,36541:28422,36542:30142,36543:36074,36544:23455,36545:34048,36546:31712,36547:20594,36548:26612,36549:33437,36550:23649,36551:34122,36552:32286,36553:33294,36554:20889,36555:23556,36556:25448,36557:36198,36558:26012,36559:29038,36560:31038,36561:32023,36562:32773,36563:35613,36564:36554,36565:36974,36566:34503,36567:37034,36568:20511,36569:21242,36570:23610,36571:26451,36572:28796,36573:29237,36574:37196,36575:37320,36576:37675,36577:33509,36578:23490,36579:24369,36580:24825,36581:20027,36582:21462,36583:23432,36584:25163,36585:26417,36586:27530,36587:29417,36588:29664,36589:31278,36590:33131,36591:36259,36592:37202,36593:39318,36594:20754,36595:21463,36596:21610,36597:23551,36598:25480,36599:27193,36600:32172,36601:38656,36602:22234,36603:21454,36604:21608,36672:23447,36673:23601,36674:24030,36675:20462,36676:24833,36677:25342,36678:27954,36679:31168,36680:31179,36681:32066,36682:32333,36683:32722,36684:33261,36685:33311,36686:33936,36687:34886,36688:35186,36689:35728,36690:36468,36691:36655,36692:36913,36693:37195,36694:37228,36695:38598,36696:37276,36697:20160,36698:20303,36699:20805,36700:21313,36701:24467,36702:25102,36703:26580,36704:27713,36705:28171,36706:29539,36707:32294,36708:37325,36709:37507,36710:21460,36711:22809,36712:23487,36713:28113,36714:31069,36715:32302,36716:31899,36717:22654,36718:29087,36719:20986,36720:34899,36721:36848,36722:20426,36723:23803,36724:26149,36725:30636,36726:31459,36727:33308,36728:39423,36729:20934,36730:24490,36731:26092,36732:26991,36733:27529,36734:28147,36736:28310,36737:28516,36738:30462,36739:32020,36740:24033,36741:36981,36742:37255,36743:38918,36744:20966,36745:21021,36746:25152,36747:26257,36748:26329,36749:28186,36750:24246,36751:32210,36752:32626,36753:26360,36754:34223,36755:34295,36756:35576,36757:21161,36758:21465,36759:22899,36760:24207,36761:24464,36762:24661,36763:37604,36764:38500,36765:20663,36766:20767,36767:21213,36768:21280,36769:21319,36770:21484,36771:21736,36772:21830,36773:21809,36774:22039,36775:22888,36776:22974,36777:23100,36778:23477,36779:23558,36780:23567,36781:23569,36782:23578,36783:24196,36784:24202,36785:24288,36786:24432,36787:25215,36788:25220,36789:25307,36790:25484,36791:25463,36792:26119,36793:26124,36794:26157,36795:26230,36796:26494,36797:26786,36798:27167,36799:27189,36800:27836,36801:28040,36802:28169,36803:28248,36804:28988,36805:28966,36806:29031,36807:30151,36808:30465,36809:30813,36810:30977,36811:31077,36812:31216,36813:31456,36814:31505,36815:31911,36816:32057,36817:32918,36818:33750,36819:33931,36820:34121,36821:34909,36822:35059,36823:35359,36824:35388,36825:35412,36826:35443,36827:35937,36828:36062,36829:37284,36830:37478,36831:37758,36832:37912,36833:38556,36834:38808,36835:19978,36836:19976,36837:19998,36838:20055,36839:20887,36840:21104,36841:22478,36842:22580,36843:22732,36844:23330,36845:24120,36846:24773,36847:25854,36848:26465,36849:26454,36850:27972,36851:29366,36852:30067,36853:31331,36854:33976,36855:35698,36856:37304,36857:37664,36858:22065,36859:22516,36860:39166,36928:25325,36929:26893,36930:27542,36931:29165,36932:32340,36933:32887,36934:33394,36935:35302,36936:39135,36937:34645,36938:36785,36939:23611,36940:20280,36941:20449,36942:20405,36943:21767,36944:23072,36945:23517,36946:23529,36947:24515,36948:24910,36949:25391,36950:26032,36951:26187,36952:26862,36953:27035,36954:28024,36955:28145,36956:30003,36957:30137,36958:30495,36959:31070,36960:31206,36961:32051,36962:33251,36963:33455,36964:34218,36965:35242,36966:35386,36967:36523,36968:36763,36969:36914,36970:37341,36971:38663,36972:20154,36973:20161,36974:20995,36975:22645,36976:22764,36977:23563,36978:29978,36979:23613,36980:33102,36981:35338,36982:36805,36983:38499,36984:38765,36985:31525,36986:35535,36987:38920,36988:37218,36989:22259,36990:21416,36992:36887,36993:21561,36994:22402,36995:24101,36996:25512,36997:27700,36998:28810,36999:30561,37e3:31883,37001:32736,37002:34928,37003:36930,37004:37204,37005:37648,37006:37656,37007:38543,37008:29790,37009:39620,37010:23815,37011:23913,37012:25968,37013:26530,37014:36264,37015:38619,37016:25454,37017:26441,37018:26905,37019:33733,37020:38935,37021:38592,37022:35070,37023:28548,37024:25722,37025:23544,37026:19990,37027:28716,37028:30045,37029:26159,37030:20932,37031:21046,37032:21218,37033:22995,37034:24449,37035:24615,37036:25104,37037:25919,37038:25972,37039:26143,37040:26228,37041:26866,37042:26646,37043:27491,37044:28165,37045:29298,37046:29983,37047:30427,37048:31934,37049:32854,37050:22768,37051:35069,37052:35199,37053:35488,37054:35475,37055:35531,37056:36893,37057:37266,37058:38738,37059:38745,37060:25993,37061:31246,37062:33030,37063:38587,37064:24109,37065:24796,37066:25114,37067:26021,37068:26132,37069:26512,37070:30707,37071:31309,37072:31821,37073:32318,37074:33034,37075:36012,37076:36196,37077:36321,37078:36447,37079:30889,37080:20999,37081:25305,37082:25509,37083:25666,37084:25240,37085:35373,37086:31363,37087:31680,37088:35500,37089:38634,37090:32118,37091:33292,37092:34633,37093:20185,37094:20808,37095:21315,37096:21344,37097:23459,37098:23554,37099:23574,37100:24029,37101:25126,37102:25159,37103:25776,37104:26643,37105:26676,37106:27849,37107:27973,37108:27927,37109:26579,37110:28508,37111:29006,37112:29053,37113:26059,37114:31359,37115:31661,37116:32218,37184:32330,37185:32680,37186:33146,37187:33307,37188:33337,37189:34214,37190:35438,37191:36046,37192:36341,37193:36984,37194:36983,37195:37549,37196:37521,37197:38275,37198:39854,37199:21069,37200:21892,37201:28472,37202:28982,37203:20840,37204:31109,37205:32341,37206:33203,37207:31950,37208:22092,37209:22609,37210:23720,37211:25514,37212:26366,37213:26365,37214:26970,37215:29401,37216:30095,37217:30094,37218:30990,37219:31062,37220:31199,37221:31895,37222:32032,37223:32068,37224:34311,37225:35380,37226:38459,37227:36961,37228:40736,37229:20711,37230:21109,37231:21452,37232:21474,37233:20489,37234:21930,37235:22766,37236:22863,37237:29245,37238:23435,37239:23652,37240:21277,37241:24803,37242:24819,37243:25436,37244:25475,37245:25407,37246:25531,37248:25805,37249:26089,37250:26361,37251:24035,37252:27085,37253:27133,37254:28437,37255:29157,37256:20105,37257:30185,37258:30456,37259:31379,37260:31967,37261:32207,37262:32156,37263:32865,37264:33609,37265:33624,37266:33900,37267:33980,37268:34299,37269:35013,37270:36208,37271:36865,37272:36973,37273:37783,37274:38684,37275:39442,37276:20687,37277:22679,37278:24974,37279:33235,37280:34101,37281:36104,37282:36896,37283:20419,37284:20596,37285:21063,37286:21363,37287:24687,37288:25417,37289:26463,37290:28204,37291:36275,37292:36895,37293:20439,37294:23646,37295:36042,37296:26063,37297:32154,37298:21330,37299:34966,37300:20854,37301:25539,37302:23384,37303:23403,37304:23562,37305:25613,37306:26449,37307:36956,37308:20182,37309:22810,37310:22826,37311:27760,37312:35409,37313:21822,37314:22549,37315:22949,37316:24816,37317:25171,37318:26561,37319:33333,37320:26965,37321:38464,37322:39364,37323:39464,37324:20307,37325:22534,37326:23550,37327:32784,37328:23729,37329:24111,37330:24453,37331:24608,37332:24907,37333:25140,37334:26367,37335:27888,37336:28382,37337:32974,37338:33151,37339:33492,37340:34955,37341:36024,37342:36864,37343:36910,37344:38538,37345:40667,37346:39899,37347:20195,37348:21488,37349:22823,37350:31532,37351:37261,37352:38988,37353:40441,37354:28381,37355:28711,37356:21331,37357:21828,37358:23429,37359:25176,37360:25246,37361:25299,37362:27810,37363:28655,37364:29730,37365:35351,37366:37944,37367:28609,37368:35582,37369:33592,37370:20967,37371:34552,37372:21482,37440:21481,37441:20294,37442:36948,37443:36784,37444:22890,37445:33073,37446:24061,37447:31466,37448:36799,37449:26842,37450:35895,37451:29432,37452:40008,37453:27197,37454:35504,37455:20025,37456:21336,37457:22022,37458:22374,37459:25285,37460:25506,37461:26086,37462:27470,37463:28129,37464:28251,37465:28845,37466:30701,37467:31471,37468:31658,37469:32187,37470:32829,37471:32966,37472:34507,37473:35477,37474:37723,37475:22243,37476:22727,37477:24382,37478:26029,37479:26262,37480:27264,37481:27573,37482:30007,37483:35527,37484:20516,37485:30693,37486:22320,37487:24347,37488:24677,37489:26234,37490:27744,37491:30196,37492:31258,37493:32622,37494:33268,37495:34584,37496:36933,37497:39347,37498:31689,37499:30044,37500:31481,37501:31569,37502:33988,37504:36880,37505:31209,37506:31378,37507:33590,37508:23265,37509:30528,37510:20013,37511:20210,37512:23449,37513:24544,37514:25277,37515:26172,37516:26609,37517:27880,37518:34411,37519:34935,37520:35387,37521:37198,37522:37619,37523:39376,37524:27159,37525:28710,37526:29482,37527:33511,37528:33879,37529:36015,37530:19969,37531:20806,37532:20939,37533:21899,37534:23541,37535:24086,37536:24115,37537:24193,37538:24340,37539:24373,37540:24427,37541:24500,37542:25074,37543:25361,37544:26274,37545:26397,37546:28526,37547:29266,37548:30010,37549:30522,37550:32884,37551:33081,37552:33144,37553:34678,37554:35519,37555:35548,37556:36229,37557:36339,37558:37530,37559:38263,37560:38914,37561:40165,37562:21189,37563:25431,37564:30452,37565:26389,37566:27784,37567:29645,37568:36035,37569:37806,37570:38515,37571:27941,37572:22684,37573:26894,37574:27084,37575:36861,37576:37786,37577:30171,37578:36890,37579:22618,37580:26626,37581:25524,37582:27131,37583:20291,37584:28460,37585:26584,37586:36795,37587:34086,37588:32180,37589:37716,37590:26943,37591:28528,37592:22378,37593:22775,37594:23340,37595:32044,37596:29226,37597:21514,37598:37347,37599:40372,37600:20141,37601:20302,37602:20572,37603:20597,37604:21059,37605:35998,37606:21576,37607:22564,37608:23450,37609:24093,37610:24213,37611:24237,37612:24311,37613:24351,37614:24716,37615:25269,37616:25402,37617:25552,37618:26799,37619:27712,37620:30855,37621:31118,37622:31243,37623:32224,37624:33351,37625:35330,37626:35558,37627:36420,37628:36883,37696:37048,37697:37165,37698:37336,37699:40718,37700:27877,37701:25688,37702:25826,37703:25973,37704:28404,37705:30340,37706:31515,37707:36969,37708:37841,37709:28346,37710:21746,37711:24505,37712:25764,37713:36685,37714:36845,37715:37444,37716:20856,37717:22635,37718:22825,37719:23637,37720:24215,37721:28155,37722:32399,37723:29980,37724:36028,37725:36578,37726:39003,37727:28857,37728:20253,37729:27583,37730:28593,37731:3e4,37732:38651,37733:20814,37734:21520,37735:22581,37736:22615,37737:22956,37738:23648,37739:24466,37740:26007,37741:26460,37742:28193,37743:30331,37744:33759,37745:36077,37746:36884,37747:37117,37748:37709,37749:30757,37750:30778,37751:21162,37752:24230,37753:22303,37754:22900,37755:24594,37756:20498,37757:20826,37758:20908,37760:20941,37761:20992,37762:21776,37763:22612,37764:22616,37765:22871,37766:23445,37767:23798,37768:23947,37769:24764,37770:25237,37771:25645,37772:26481,37773:26691,37774:26812,37775:26847,37776:30423,37777:28120,37778:28271,37779:28059,37780:28783,37781:29128,37782:24403,37783:30168,37784:31095,37785:31561,37786:31572,37787:31570,37788:31958,37789:32113,37790:21040,37791:33891,37792:34153,37793:34276,37794:35342,37795:35588,37796:35910,37797:36367,37798:36867,37799:36879,37800:37913,37801:38518,37802:38957,37803:39472,37804:38360,37805:20685,37806:21205,37807:21516,37808:22530,37809:23566,37810:24999,37811:25758,37812:27934,37813:30643,37814:31461,37815:33012,37816:33796,37817:36947,37818:37509,37819:23776,37820:40199,37821:21311,37822:24471,37823:24499,37824:28060,37825:29305,37826:30563,37827:31167,37828:31716,37829:27602,37830:29420,37831:35501,37832:26627,37833:27233,37834:20984,37835:31361,37836:26932,37837:23626,37838:40182,37839:33515,37840:23493,37841:37193,37842:28702,37843:22136,37844:23663,37845:24775,37846:25958,37847:27788,37848:35930,37849:36929,37850:38931,37851:21585,37852:26311,37853:37389,37854:22856,37855:37027,37856:20869,37857:20045,37858:20970,37859:34201,37860:35598,37861:28760,37862:25466,37863:37707,37864:26978,37865:39348,37866:32260,37867:30071,37868:21335,37869:26976,37870:36575,37871:38627,37872:27741,37873:20108,37874:23612,37875:24336,37876:36841,37877:21250,37878:36049,37879:32905,37880:34425,37881:24319,37882:26085,37883:20083,37884:20837,37952:22914,37953:23615,37954:38894,37955:20219,37956:22922,37957:24525,37958:35469,37959:28641,37960:31152,37961:31074,37962:23527,37963:33905,37964:29483,37965:29105,37966:24180,37967:24565,37968:25467,37969:25754,37970:29123,37971:31896,37972:20035,37973:24316,37974:20043,37975:22492,37976:22178,37977:24745,37978:28611,37979:32013,37980:33021,37981:33075,37982:33215,37983:36786,37984:35223,37985:34468,37986:24052,37987:25226,37988:25773,37989:35207,37990:26487,37991:27874,37992:27966,37993:29750,37994:30772,37995:23110,37996:32629,37997:33453,37998:39340,37999:20467,38e3:24259,38001:25309,38002:25490,38003:25943,38004:26479,38005:30403,38006:29260,38007:32972,38008:32954,38009:36649,38010:37197,38011:20493,38012:22521,38013:23186,38014:26757,38016:26995,38017:29028,38018:29437,38019:36023,38020:22770,38021:36064,38022:38506,38023:36889,38024:34687,38025:31204,38026:30695,38027:33833,38028:20271,38029:21093,38030:21338,38031:25293,38032:26575,38033:27850,38034:30333,38035:31636,38036:31893,38037:33334,38038:34180,38039:36843,38040:26333,38041:28448,38042:29190,38043:32283,38044:33707,38045:39361,38046:40614,38047:20989,38048:31665,38049:30834,38050:31672,38051:32903,38052:31560,38053:27368,38054:24161,38055:32908,38056:30033,38057:30048,38058:20843,38059:37474,38060:28300,38061:30330,38062:37271,38063:39658,38064:20240,38065:32624,38066:25244,38067:31567,38068:38309,38069:40169,38070:22138,38071:22617,38072:34532,38073:38588,38074:20276,38075:21028,38076:21322,38077:21453,38078:21467,38079:24070,38080:25644,38081:26001,38082:26495,38083:27710,38084:27726,38085:29256,38086:29359,38087:29677,38088:30036,38089:32321,38090:33324,38091:34281,38092:36009,38093:31684,38094:37318,38095:29033,38096:38930,38097:39151,38098:25405,38099:26217,38100:30058,38101:30436,38102:30928,38103:34115,38104:34542,38105:21290,38106:21329,38107:21542,38108:22915,38109:24199,38110:24444,38111:24754,38112:25161,38113:25209,38114:25259,38115:26e3,38116:27604,38117:27852,38118:30130,38119:30382,38120:30865,38121:31192,38122:32203,38123:32631,38124:32933,38125:34987,38126:35513,38127:36027,38128:36991,38129:38750,38130:39131,38131:27147,38132:31800,38133:20633,38134:23614,38135:24494,38136:26503,38137:27608,38138:29749,38139:30473,38140:32654,38208:40763,38209:26570,38210:31255,38211:21305,38212:30091,38213:39661,38214:24422,38215:33181,38216:33777,38217:32920,38218:24380,38219:24517,38220:30050,38221:31558,38222:36924,38223:26727,38224:23019,38225:23195,38226:32016,38227:30334,38228:35628,38229:20469,38230:24426,38231:27161,38232:27703,38233:28418,38234:29922,38235:31080,38236:34920,38237:35413,38238:35961,38239:24287,38240:25551,38241:30149,38242:31186,38243:33495,38244:37672,38245:37618,38246:33948,38247:34541,38248:39981,38249:21697,38250:24428,38251:25996,38252:27996,38253:28693,38254:36007,38255:36051,38256:38971,38257:25935,38258:29942,38259:19981,38260:20184,38261:22496,38262:22827,38263:23142,38264:23500,38265:20904,38266:24067,38267:24220,38268:24598,38269:25206,38270:25975,38272:26023,38273:26222,38274:28014,38275:29238,38276:31526,38277:33104,38278:33178,38279:33433,38280:35676,38281:36e3,38282:36070,38283:36212,38284:38428,38285:38468,38286:20398,38287:25771,38288:27494,38289:33310,38290:33889,38291:34154,38292:37096,38293:23553,38294:26963,38295:39080,38296:33914,38297:34135,38298:20239,38299:21103,38300:24489,38301:24133,38302:26381,38303:31119,38304:33145,38305:35079,38306:35206,38307:28149,38308:24343,38309:25173,38310:27832,38311:20175,38312:29289,38313:39826,38314:20998,38315:21563,38316:22132,38317:22707,38318:24996,38319:25198,38320:28954,38321:22894,38322:31881,38323:31966,38324:32027,38325:38640,38326:25991,38327:32862,38328:19993,38329:20341,38330:20853,38331:22592,38332:24163,38333:24179,38334:24330,38335:26564,38336:20006,38337:34109,38338:38281,38339:38491,38340:31859,38341:38913,38342:20731,38343:22721,38344:30294,38345:30887,38346:21029,38347:30629,38348:34065,38349:31622,38350:20559,38351:22793,38352:29255,38353:31687,38354:32232,38355:36794,38356:36820,38357:36941,38358:20415,38359:21193,38360:23081,38361:24321,38362:38829,38363:20445,38364:33303,38365:37610,38366:22275,38367:25429,38368:27497,38369:29995,38370:35036,38371:36628,38372:31298,38373:21215,38374:22675,38375:24917,38376:25098,38377:26286,38378:27597,38379:31807,38380:33769,38381:20515,38382:20472,38383:21253,38384:21574,38385:22577,38386:22857,38387:23453,38388:23792,38389:23791,38390:23849,38391:24214,38392:25265,38393:25447,38394:25918,38395:26041,38396:26379,38464:27861,38465:27873,38466:28921,38467:30770,38468:32299,38469:32990,38470:33459,38471:33804,38472:34028,38473:34562,38474:35090,38475:35370,38476:35914,38477:37030,38478:37586,38479:39165,38480:40179,38481:40300,38482:20047,38483:20129,38484:20621,38485:21078,38486:22346,38487:22952,38488:24125,38489:24536,38490:24537,38491:25151,38492:26292,38493:26395,38494:26576,38495:26834,38496:20882,38497:32033,38498:32938,38499:33192,38500:35584,38501:35980,38502:36031,38503:37502,38504:38450,38505:21536,38506:38956,38507:21271,38508:20693,38509:21340,38510:22696,38511:25778,38512:26420,38513:29287,38514:30566,38515:31302,38516:37350,38517:21187,38518:27809,38519:27526,38520:22528,38521:24140,38522:22868,38523:26412,38524:32763,38525:20961,38526:30406,38528:25705,38529:30952,38530:39764,38531:40635,38532:22475,38533:22969,38534:26151,38535:26522,38536:27598,38537:21737,38538:27097,38539:24149,38540:33180,38541:26517,38542:39850,38543:26622,38544:40018,38545:26717,38546:20134,38547:20451,38548:21448,38549:25273,38550:26411,38551:27819,38552:36804,38553:20397,38554:32365,38555:40639,38556:19975,38557:24930,38558:28288,38559:28459,38560:34067,38561:21619,38562:26410,38563:39749,38564:24051,38565:31637,38566:23724,38567:23494,38568:34588,38569:28234,38570:34001,38571:31252,38572:33032,38573:22937,38574:31885,38575:27665,38576:30496,38577:21209,38578:22818,38579:28961,38580:29279,38581:30683,38582:38695,38583:40289,38584:26891,38585:23167,38586:23064,38587:20901,38588:21517,38589:21629,38590:26126,38591:30431,38592:36855,38593:37528,38594:40180,38595:23018,38596:29277,38597:28357,38598:20813,38599:26825,38600:32191,38601:32236,38602:38754,38603:40634,38604:25720,38605:27169,38606:33538,38607:22916,38608:23391,38609:27611,38610:29467,38611:30450,38612:32178,38613:32791,38614:33945,38615:20786,38616:26408,38617:40665,38618:30446,38619:26466,38620:21247,38621:39173,38622:23588,38623:25147,38624:31870,38625:36016,38626:21839,38627:24758,38628:32011,38629:38272,38630:21249,38631:20063,38632:20918,38633:22812,38634:29242,38635:32822,38636:37326,38637:24357,38638:30690,38639:21380,38640:24441,38641:32004,38642:34220,38643:35379,38644:36493,38645:38742,38646:26611,38647:34222,38648:37971,38649:24841,38650:24840,38651:27833,38652:30290,38720:35565,38721:36664,38722:21807,38723:20305,38724:20778,38725:21191,38726:21451,38727:23461,38728:24189,38729:24736,38730:24962,38731:25558,38732:26377,38733:26586,38734:28263,38735:28044,38736:29494,38737:29495,38738:30001,38739:31056,38740:35029,38741:35480,38742:36938,38743:37009,38744:37109,38745:38596,38746:34701,38747:22805,38748:20104,38749:20313,38750:19982,38751:35465,38752:36671,38753:38928,38754:20653,38755:24188,38756:22934,38757:23481,38758:24248,38759:25562,38760:25594,38761:25793,38762:26332,38763:26954,38764:27096,38765:27915,38766:28342,38767:29076,38768:29992,38769:31407,38770:32650,38771:32768,38772:33865,38773:33993,38774:35201,38775:35617,38776:36362,38777:36965,38778:38525,38779:39178,38780:24958,38781:25233,38782:27442,38784:27779,38785:28020,38786:32716,38787:32764,38788:28096,38789:32645,38790:34746,38791:35064,38792:26469,38793:33713,38794:38972,38795:38647,38796:27931,38797:32097,38798:33853,38799:37226,38800:20081,38801:21365,38802:23888,38803:27396,38804:28651,38805:34253,38806:34349,38807:35239,38808:21033,38809:21519,38810:23653,38811:26446,38812:26792,38813:29702,38814:29827,38815:30178,38816:35023,38817:35041,38818:37324,38819:38626,38820:38520,38821:24459,38822:29575,38823:31435,38824:33870,38825:25504,38826:30053,38827:21129,38828:27969,38829:28316,38830:29705,38831:30041,38832:30827,38833:31890,38834:38534,38835:31452,38836:40845,38837:20406,38838:24942,38839:26053,38840:34396,38841:20102,38842:20142,38843:20698,38844:20001,38845:20940,38846:23534,38847:26009,38848:26753,38849:28092,38850:29471,38851:30274,38852:30637,38853:31260,38854:31975,38855:33391,38856:35538,38857:36988,38858:37327,38859:38517,38860:38936,38861:21147,38862:32209,38863:20523,38864:21400,38865:26519,38866:28107,38867:29136,38868:29747,38869:33256,38870:36650,38871:38563,38872:40023,38873:40607,38874:29792,38875:22593,38876:28057,38877:32047,38878:39006,38879:20196,38880:20278,38881:20363,38882:20919,38883:21169,38884:23994,38885:24604,38886:29618,38887:31036,38888:33491,38889:37428,38890:38583,38891:38646,38892:38666,38893:40599,38894:40802,38895:26278,38896:27508,38897:21015,38898:21155,38899:28872,38900:35010,38901:24265,38902:24651,38903:24976,38904:28451,38905:29001,38906:31806,38907:32244,38908:32879,38976:34030,38977:36899,38978:37676,38979:21570,38980:39791,38981:27347,38982:28809,38983:36034,38984:36335,38985:38706,38986:21172,38987:23105,38988:24266,38989:24324,38990:26391,38991:27004,38992:27028,38993:28010,38994:28431,38995:29282,38996:29436,38997:31725,38998:32769,38999:32894,39e3:34635,39001:37070,39002:20845,39003:40595,39004:31108,39005:32907,39006:37682,39007:35542,39008:20525,39009:21644,39010:35441,39011:27498,39012:36036,39013:33031,39014:24785,39015:26528,39016:40434,39017:20121,39018:20120,39019:39952,39020:35435,39021:34241,39022:34152,39023:26880,39024:28286,39025:30871,39026:33109,39071:24332,39072:19984,39073:19989,39074:20010,39075:20017,39076:20022,39077:20028,39078:20031,39079:20034,39080:20054,39081:20056,39082:20098,39083:20101,39084:35947,39085:20106,39086:33298,39087:24333,39088:20110,39089:20126,39090:20127,39091:20128,39092:20130,39093:20144,39094:20147,39095:20150,39096:20174,39097:20173,39098:20164,39099:20166,39100:20162,39101:20183,39102:20190,39103:20205,39104:20191,39105:20215,39106:20233,39107:20314,39108:20272,39109:20315,39110:20317,39111:20311,39112:20295,39113:20342,39114:20360,39115:20367,39116:20376,39117:20347,39118:20329,39119:20336,39120:20369,39121:20335,39122:20358,39123:20374,39124:20760,39125:20436,39126:20447,39127:20430,39128:20440,39129:20443,39130:20433,39131:20442,39132:20432,39133:20452,39134:20453,39135:20506,39136:20520,39137:20500,39138:20522,39139:20517,39140:20485,39141:20252,39142:20470,39143:20513,39144:20521,39145:20524,39146:20478,39147:20463,39148:20497,39149:20486,39150:20547,39151:20551,39152:26371,39153:20565,39154:20560,39155:20552,39156:20570,39157:20566,39158:20588,39159:20600,39160:20608,39161:20634,39162:20613,39163:20660,39164:20658,39232:20681,39233:20682,39234:20659,39235:20674,39236:20694,39237:20702,39238:20709,39239:20717,39240:20707,39241:20718,39242:20729,39243:20725,39244:20745,39245:20737,39246:20738,39247:20758,39248:20757,39249:20756,39250:20762,39251:20769,39252:20794,39253:20791,39254:20796,39255:20795,39256:20799,39257:20800,39258:20818,39259:20812,39260:20820,39261:20834,39262:31480,39263:20841,39264:20842,39265:20846,39266:20864,39267:20866,39268:22232,39269:20876,39270:20873,39271:20879,39272:20881,39273:20883,39274:20885,39275:20886,39276:20900,39277:20902,39278:20898,39279:20905,39280:20906,39281:20907,39282:20915,39283:20913,39284:20914,39285:20912,39286:20917,39287:20925,39288:20933,39289:20937,39290:20955,39291:20960,39292:34389,39293:20969,39294:20973,39296:20976,39297:20981,39298:20990,39299:20996,39300:21003,39301:21012,39302:21006,39303:21031,39304:21034,39305:21038,39306:21043,39307:21049,39308:21071,39309:21060,39310:21067,39311:21068,39312:21086,39313:21076,39314:21098,39315:21108,39316:21097,39317:21107,39318:21119,39319:21117,39320:21133,39321:21140,39322:21138,39323:21105,39324:21128,39325:21137,39326:36776,39327:36775,39328:21164,39329:21165,39330:21180,39331:21173,39332:21185,39333:21197,39334:21207,39335:21214,39336:21219,39337:21222,39338:39149,39339:21216,39340:21235,39341:21237,39342:21240,39343:21241,39344:21254,39345:21256,39346:30008,39347:21261,39348:21264,39349:21263,39350:21269,39351:21274,39352:21283,39353:21295,39354:21297,39355:21299,39356:21304,39357:21312,39358:21318,39359:21317,39360:19991,39361:21321,39362:21325,39363:20950,39364:21342,39365:21353,39366:21358,39367:22808,39368:21371,39369:21367,39370:21378,39371:21398,39372:21408,39373:21414,39374:21413,39375:21422,39376:21424,39377:21430,39378:21443,39379:31762,39380:38617,39381:21471,39382:26364,39383:29166,39384:21486,39385:21480,39386:21485,39387:21498,39388:21505,39389:21565,39390:21568,39391:21548,39392:21549,39393:21564,39394:21550,39395:21558,39396:21545,39397:21533,39398:21582,39399:21647,39400:21621,39401:21646,39402:21599,39403:21617,39404:21623,39405:21616,39406:21650,39407:21627,39408:21632,39409:21622,39410:21636,39411:21648,39412:21638,39413:21703,39414:21666,39415:21688,39416:21669,39417:21676,39418:21700,39419:21704,39420:21672,39488:21675,39489:21698,39490:21668,39491:21694,39492:21692,39493:21720,39494:21733,39495:21734,39496:21775,39497:21780,39498:21757,39499:21742,39500:21741,39501:21754,39502:21730,39503:21817,39504:21824,39505:21859,39506:21836,39507:21806,39508:21852,39509:21829,39510:21846,39511:21847,39512:21816,39513:21811,39514:21853,39515:21913,39516:21888,39517:21679,39518:21898,39519:21919,39520:21883,39521:21886,39522:21912,39523:21918,39524:21934,39525:21884,39526:21891,39527:21929,39528:21895,39529:21928,39530:21978,39531:21957,39532:21983,39533:21956,39534:21980,39535:21988,39536:21972,39537:22036,39538:22007,39539:22038,39540:22014,39541:22013,39542:22043,39543:22009,39544:22094,39545:22096,39546:29151,39547:22068,39548:22070,39549:22066,39550:22072,39552:22123,39553:22116,39554:22063,39555:22124,39556:22122,39557:22150,39558:22144,39559:22154,39560:22176,39561:22164,39562:22159,39563:22181,39564:22190,39565:22198,39566:22196,39567:22210,39568:22204,39569:22209,39570:22211,39571:22208,39572:22216,39573:22222,39574:22225,39575:22227,39576:22231,39577:22254,39578:22265,39579:22272,39580:22271,39581:22276,39582:22281,39583:22280,39584:22283,39585:22285,39586:22291,39587:22296,39588:22294,39589:21959,39590:22300,39591:22310,39592:22327,39593:22328,39594:22350,39595:22331,39596:22336,39597:22351,39598:22377,39599:22464,39600:22408,39601:22369,39602:22399,39603:22409,39604:22419,39605:22432,39606:22451,39607:22436,39608:22442,39609:22448,39610:22467,39611:22470,39612:22484,39613:22482,39614:22483,39615:22538,39616:22486,39617:22499,39618:22539,39619:22553,39620:22557,39621:22642,39622:22561,39623:22626,39624:22603,39625:22640,39626:27584,39627:22610,39628:22589,39629:22649,39630:22661,39631:22713,39632:22687,39633:22699,39634:22714,39635:22750,39636:22715,39637:22712,39638:22702,39639:22725,39640:22739,39641:22737,39642:22743,39643:22745,39644:22744,39645:22757,39646:22748,39647:22756,39648:22751,39649:22767,39650:22778,39651:22777,39652:22779,39653:22780,39654:22781,39655:22786,39656:22794,39657:22800,39658:22811,39659:26790,39660:22821,39661:22828,39662:22829,39663:22834,39664:22840,39665:22846,39666:31442,39667:22869,39668:22864,39669:22862,39670:22874,39671:22872,39672:22882,39673:22880,39674:22887,39675:22892,39676:22889,39744:22904,39745:22913,39746:22941,39747:20318,39748:20395,39749:22947,39750:22962,39751:22982,39752:23016,39753:23004,39754:22925,39755:23001,39756:23002,39757:23077,39758:23071,39759:23057,39760:23068,39761:23049,39762:23066,39763:23104,39764:23148,39765:23113,39766:23093,39767:23094,39768:23138,39769:23146,39770:23194,39771:23228,39772:23230,39773:23243,39774:23234,39775:23229,39776:23267,39777:23255,39778:23270,39779:23273,39780:23254,39781:23290,39782:23291,39783:23308,39784:23307,39785:23318,39786:23346,39787:23248,39788:23338,39789:23350,39790:23358,39791:23363,39792:23365,39793:23360,39794:23377,39795:23381,39796:23386,39797:23387,39798:23397,39799:23401,39800:23408,39801:23411,39802:23413,39803:23416,39804:25992,39805:23418,39806:23424,39808:23427,39809:23462,39810:23480,39811:23491,39812:23495,39813:23497,39814:23508,39815:23504,39816:23524,39817:23526,39818:23522,39819:23518,39820:23525,39821:23531,39822:23536,39823:23542,39824:23539,39825:23557,39826:23559,39827:23560,39828:23565,39829:23571,39830:23584,39831:23586,39832:23592,39833:23608,39834:23609,39835:23617,39836:23622,39837:23630,39838:23635,39839:23632,39840:23631,39841:23409,39842:23660,39843:23662,39844:20066,39845:23670,39846:23673,39847:23692,39848:23697,39849:23700,39850:22939,39851:23723,39852:23739,39853:23734,39854:23740,39855:23735,39856:23749,39857:23742,39858:23751,39859:23769,39860:23785,39861:23805,39862:23802,39863:23789,39864:23948,39865:23786,39866:23819,39867:23829,39868:23831,39869:23900,39870:23839,39871:23835,39872:23825,39873:23828,39874:23842,39875:23834,39876:23833,39877:23832,39878:23884,39879:23890,39880:23886,39881:23883,39882:23916,39883:23923,39884:23926,39885:23943,39886:23940,39887:23938,39888:23970,39889:23965,39890:23980,39891:23982,39892:23997,39893:23952,39894:23991,39895:23996,39896:24009,39897:24013,39898:24019,39899:24018,39900:24022,39901:24027,39902:24043,39903:24050,39904:24053,39905:24075,39906:24090,39907:24089,39908:24081,39909:24091,39910:24118,39911:24119,39912:24132,39913:24131,39914:24128,39915:24142,39916:24151,39917:24148,39918:24159,39919:24162,39920:24164,39921:24135,39922:24181,39923:24182,39924:24186,39925:40636,39926:24191,39927:24224,39928:24257,39929:24258,39930:24264,39931:24272,39932:24271,4e4:24278,40001:24291,40002:24285,40003:24282,40004:24283,40005:24290,40006:24289,40007:24296,40008:24297,40009:24300,40010:24305,40011:24307,40012:24304,40013:24308,40014:24312,40015:24318,40016:24323,40017:24329,40018:24413,40019:24412,40020:24331,40021:24337,40022:24342,40023:24361,40024:24365,40025:24376,40026:24385,40027:24392,40028:24396,40029:24398,40030:24367,40031:24401,40032:24406,40033:24407,40034:24409,40035:24417,40036:24429,40037:24435,40038:24439,40039:24451,40040:24450,40041:24447,40042:24458,40043:24456,40044:24465,40045:24455,40046:24478,40047:24473,40048:24472,40049:24480,40050:24488,40051:24493,40052:24508,40053:24534,40054:24571,40055:24548,40056:24568,40057:24561,40058:24541,40059:24755,40060:24575,40061:24609,40062:24672,40064:24601,40065:24592,40066:24617,40067:24590,40068:24625,40069:24603,40070:24597,40071:24619,40072:24614,40073:24591,40074:24634,40075:24666,40076:24641,40077:24682,40078:24695,40079:24671,40080:24650,40081:24646,40082:24653,40083:24675,40084:24643,40085:24676,40086:24642,40087:24684,40088:24683,40089:24665,40090:24705,40091:24717,40092:24807,40093:24707,40094:24730,40095:24708,40096:24731,40097:24726,40098:24727,40099:24722,40100:24743,40101:24715,40102:24801,40103:24760,40104:24800,40105:24787,40106:24756,40107:24560,40108:24765,40109:24774,40110:24757,40111:24792,40112:24909,40113:24853,40114:24838,40115:24822,40116:24823,40117:24832,40118:24820,40119:24826,40120:24835,40121:24865,40122:24827,40123:24817,40124:24845,40125:24846,40126:24903,40127:24894,40128:24872,40129:24871,40130:24906,40131:24895,40132:24892,40133:24876,40134:24884,40135:24893,40136:24898,40137:24900,40138:24947,40139:24951,40140:24920,40141:24921,40142:24922,40143:24939,40144:24948,40145:24943,40146:24933,40147:24945,40148:24927,40149:24925,40150:24915,40151:24949,40152:24985,40153:24982,40154:24967,40155:25004,40156:24980,40157:24986,40158:24970,40159:24977,40160:25003,40161:25006,40162:25036,40163:25034,40164:25033,40165:25079,40166:25032,40167:25027,40168:25030,40169:25018,40170:25035,40171:32633,40172:25037,40173:25062,40174:25059,40175:25078,40176:25082,40177:25076,40178:25087,40179:25085,40180:25084,40181:25086,40182:25088,40183:25096,40184:25097,40185:25101,40186:25100,40187:25108,40188:25115,40256:25118,40257:25121,40258:25130,40259:25134,40260:25136,40261:25138,40262:25139,40263:25153,40264:25166,40265:25182,40266:25187,40267:25179,40268:25184,40269:25192,40270:25212,40271:25218,40272:25225,40273:25214,40274:25234,40275:25235,40276:25238,40277:25300,40278:25219,40279:25236,40280:25303,40281:25297,40282:25275,40283:25295,40284:25343,40285:25286,40286:25812,40287:25288,40288:25308,40289:25292,40290:25290,40291:25282,40292:25287,40293:25243,40294:25289,40295:25356,40296:25326,40297:25329,40298:25383,40299:25346,40300:25352,40301:25327,40302:25333,40303:25424,40304:25406,40305:25421,40306:25628,40307:25423,40308:25494,40309:25486,40310:25472,40311:25515,40312:25462,40313:25507,40314:25487,40315:25481,40316:25503,40317:25525,40318:25451,40320:25449,40321:25534,40322:25577,40323:25536,40324:25542,40325:25571,40326:25545,40327:25554,40328:25590,40329:25540,40330:25622,40331:25652,40332:25606,40333:25619,40334:25638,40335:25654,40336:25885,40337:25623,40338:25640,40339:25615,40340:25703,40341:25711,40342:25718,40343:25678,40344:25898,40345:25749,40346:25747,40347:25765,40348:25769,40349:25736,40350:25788,40351:25818,40352:25810,40353:25797,40354:25799,40355:25787,40356:25816,40357:25794,40358:25841,40359:25831,40360:33289,40361:25824,40362:25825,40363:25260,40364:25827,40365:25839,40366:25900,40367:25846,40368:25844,40369:25842,40370:25850,40371:25856,40372:25853,40373:25880,40374:25884,40375:25861,40376:25892,40377:25891,40378:25899,40379:25908,40380:25909,40381:25911,40382:25910,40383:25912,40384:30027,40385:25928,40386:25942,40387:25941,40388:25933,40389:25944,40390:25950,40391:25949,40392:25970,40393:25976,40394:25986,40395:25987,40396:35722,40397:26011,40398:26015,40399:26027,40400:26039,40401:26051,40402:26054,40403:26049,40404:26052,40405:26060,40406:26066,40407:26075,40408:26073,40409:26080,40410:26081,40411:26097,40412:26482,40413:26122,40414:26115,40415:26107,40416:26483,40417:26165,40418:26166,40419:26164,40420:26140,40421:26191,40422:26180,40423:26185,40424:26177,40425:26206,40426:26205,40427:26212,40428:26215,40429:26216,40430:26207,40431:26210,40432:26224,40433:26243,40434:26248,40435:26254,40436:26249,40437:26244,40438:26264,40439:26269,40440:26305,40441:26297,40442:26313,40443:26302,40444:26300,40512:26308,40513:26296,40514:26326,40515:26330,40516:26336,40517:26175,40518:26342,40519:26345,40520:26352,40521:26357,40522:26359,40523:26383,40524:26390,40525:26398,40526:26406,40527:26407,40528:38712,40529:26414,40530:26431,40531:26422,40532:26433,40533:26424,40534:26423,40535:26438,40536:26462,40537:26464,40538:26457,40539:26467,40540:26468,40541:26505,40542:26480,40543:26537,40544:26492,40545:26474,40546:26508,40547:26507,40548:26534,40549:26529,40550:26501,40551:26551,40552:26607,40553:26548,40554:26604,40555:26547,40556:26601,40557:26552,40558:26596,40559:26590,40560:26589,40561:26594,40562:26606,40563:26553,40564:26574,40565:26566,40566:26599,40567:27292,40568:26654,40569:26694,40570:26665,40571:26688,40572:26701,40573:26674,40574:26702,40576:26803,40577:26667,40578:26713,40579:26723,40580:26743,40581:26751,40582:26783,40583:26767,40584:26797,40585:26772,40586:26781,40587:26779,40588:26755,40589:27310,40590:26809,40591:26740,40592:26805,40593:26784,40594:26810,40595:26895,40596:26765,40597:26750,40598:26881,40599:26826,40600:26888,40601:26840,40602:26914,40603:26918,40604:26849,40605:26892,40606:26829,40607:26836,40608:26855,40609:26837,40610:26934,40611:26898,40612:26884,40613:26839,40614:26851,40615:26917,40616:26873,40617:26848,40618:26863,40619:26920,40620:26922,40621:26906,40622:26915,40623:26913,40624:26822,40625:27001,40626:26999,40627:26972,40628:27e3,40629:26987,40630:26964,40631:27006,40632:26990,40633:26937,40634:26996,40635:26941,40636:26969,40637:26928,40638:26977,40639:26974,40640:26973,40641:27009,40642:26986,40643:27058,40644:27054,40645:27088,40646:27071,40647:27073,40648:27091,40649:27070,40650:27086,40651:23528,40652:27082,40653:27101,40654:27067,40655:27075,40656:27047,40657:27182,40658:27025,40659:27040,40660:27036,40661:27029,40662:27060,40663:27102,40664:27112,40665:27138,40666:27163,40667:27135,40668:27402,40669:27129,40670:27122,40671:27111,40672:27141,40673:27057,40674:27166,40675:27117,40676:27156,40677:27115,40678:27146,40679:27154,40680:27329,40681:27171,40682:27155,40683:27204,40684:27148,40685:27250,40686:27190,40687:27256,40688:27207,40689:27234,40690:27225,40691:27238,40692:27208,40693:27192,40694:27170,40695:27280,40696:27277,40697:27296,40698:27268,40699:27298,40700:27299,40768:27287,40769:34327,40770:27323,40771:27331,40772:27330,40773:27320,40774:27315,40775:27308,40776:27358,40777:27345,40778:27359,40779:27306,40780:27354,40781:27370,40782:27387,40783:27397,40784:34326,40785:27386,40786:27410,40787:27414,40788:39729,40789:27423,40790:27448,40791:27447,40792:30428,40793:27449,40794:39150,40795:27463,40796:27459,40797:27465,40798:27472,40799:27481,40800:27476,40801:27483,40802:27487,40803:27489,40804:27512,40805:27513,40806:27519,40807:27520,40808:27524,40809:27523,40810:27533,40811:27544,40812:27541,40813:27550,40814:27556,40815:27562,40816:27563,40817:27567,40818:27570,40819:27569,40820:27571,40821:27575,40822:27580,40823:27590,40824:27595,40825:27603,40826:27615,40827:27628,40828:27627,40829:27635,40830:27631,40832:40638,40833:27656,40834:27667,40835:27668,40836:27675,40837:27684,40838:27683,40839:27742,40840:27733,40841:27746,40842:27754,40843:27778,40844:27789,40845:27802,40846:27777,40847:27803,40848:27774,40849:27752,40850:27763,40851:27794,40852:27792,40853:27844,40854:27889,40855:27859,40856:27837,40857:27863,40858:27845,40859:27869,40860:27822,40861:27825,40862:27838,40863:27834,40864:27867,40865:27887,40866:27865,40867:27882,40868:27935,40869:34893,40870:27958,40871:27947,40872:27965,40873:27960,40874:27929,40875:27957,40876:27955,40877:27922,40878:27916,40879:28003,40880:28051,40881:28004,40882:27994,40883:28025,40884:27993,40885:28046,40886:28053,40887:28644,40888:28037,40889:28153,40890:28181,40891:28170,40892:28085,40893:28103,40894:28134,40895:28088,40896:28102,40897:28140,40898:28126,40899:28108,40900:28136,40901:28114,40902:28101,40903:28154,40904:28121,40905:28132,40906:28117,40907:28138,40908:28142,40909:28205,40910:28270,40911:28206,40912:28185,40913:28274,40914:28255,40915:28222,40916:28195,40917:28267,40918:28203,40919:28278,40920:28237,40921:28191,40922:28227,40923:28218,40924:28238,40925:28196,40926:28415,40927:28189,40928:28216,40929:28290,40930:28330,40931:28312,40932:28361,40933:28343,40934:28371,40935:28349,40936:28335,40937:28356,40938:28338,40939:28372,40940:28373,40941:28303,40942:28325,40943:28354,40944:28319,40945:28481,40946:28433,40947:28748,40948:28396,40949:28408,40950:28414,40951:28479,40952:28402,40953:28465,40954:28399,40955:28466,40956:28364,161:65377,162:65378,163:65379,164:65380,165:65381,166:65382,167:65383,168:65384,169:65385,170:65386,171:65387,172:65388,173:65389,174:65390,175:65391,176:65392,177:65393,178:65394,179:65395,180:65396,181:65397,182:65398,183:65399,184:65400,185:65401,186:65402,187:65403,188:65404,189:65405,190:65406,191:65407,192:65408,193:65409,194:65410,195:65411,196:65412,197:65413,198:65414,199:65415,200:65416,201:65417,202:65418,203:65419,204:65420,205:65421,206:65422,207:65423,208:65424,209:65425,210:65426,211:65427,212:65428,213:65429,214:65430,215:65431,216:65432,217:65433,218:65434,219:65435,220:65436,221:65437,222:65438,223:65439,57408:28478,57409:28435,57410:28407,57411:28550,57412:28538,57413:28536,57414:28545,57415:28544,57416:28527,57417:28507,57418:28659,57419:28525,57420:28546,57421:28540,57422:28504,57423:28558,57424:28561,57425:28610,57426:28518,57427:28595,57428:28579,57429:28577,57430:28580,57431:28601,57432:28614,57433:28586,57434:28639,57435:28629,57436:28652,57437:28628,57438:28632,57439:28657,57440:28654,57441:28635,57442:28681,57443:28683,57444:28666,57445:28689,57446:28673,57447:28687,57448:28670,57449:28699,57450:28698,57451:28532,57452:28701,57453:28696,57454:28703,57455:28720,57456:28734,57457:28722,57458:28753,57459:28771,57460:28825,57461:28818,57462:28847,57463:28913,57464:28844,57465:28856,57466:28851,57467:28846,57468:28895,57469:28875,57470:28893,57472:28889,57473:28937,57474:28925,57475:28956,57476:28953,57477:29029,57478:29013,57479:29064,57480:29030,57481:29026,57482:29004,57483:29014,57484:29036,57485:29071,57486:29179,57487:29060,57488:29077,57489:29096,57490:29100,57491:29143,57492:29113,57493:29118,57494:29138,57495:29129,57496:29140,57497:29134,57498:29152,57499:29164,57500:29159,57501:29173,57502:29180,57503:29177,57504:29183,57505:29197,57506:29200,57507:29211,57508:29224,57509:29229,57510:29228,57511:29232,57512:29234,57513:29243,57514:29244,57515:29247,57516:29248,57517:29254,57518:29259,57519:29272,57520:29300,57521:29310,57522:29314,57523:29313,57524:29319,57525:29330,57526:29334,57527:29346,57528:29351,57529:29369,57530:29362,57531:29379,57532:29382,57533:29380,57534:29390,57535:29394,57536:29410,57537:29408,57538:29409,57539:29433,57540:29431,57541:20495,57542:29463,57543:29450,57544:29468,57545:29462,57546:29469,57547:29492,57548:29487,57549:29481,57550:29477,57551:29502,57552:29518,57553:29519,57554:40664,57555:29527,57556:29546,57557:29544,57558:29552,57559:29560,57560:29557,57561:29563,57562:29562,57563:29640,57564:29619,57565:29646,57566:29627,57567:29632,57568:29669,57569:29678,57570:29662,57571:29858,57572:29701,57573:29807,57574:29733,57575:29688,57576:29746,57577:29754,57578:29781,57579:29759,57580:29791,57581:29785,57582:29761,57583:29788,57584:29801,57585:29808,57586:29795,57587:29802,57588:29814,57589:29822,57590:29835,57591:29854,57592:29863,57593:29898,57594:29903,57595:29908,57596:29681,57664:29920,57665:29923,57666:29927,57667:29929,57668:29934,57669:29938,57670:29936,57671:29937,57672:29944,57673:29943,57674:29956,57675:29955,57676:29957,57677:29964,57678:29966,57679:29965,57680:29973,57681:29971,57682:29982,57683:29990,57684:29996,57685:30012,57686:30020,57687:30029,57688:30026,57689:30025,57690:30043,57691:30022,57692:30042,57693:30057,57694:30052,57695:30055,57696:30059,57697:30061,57698:30072,57699:30070,57700:30086,57701:30087,57702:30068,57703:30090,57704:30089,57705:30082,57706:30100,57707:30106,57708:30109,57709:30117,57710:30115,57711:30146,57712:30131,57713:30147,57714:30133,57715:30141,57716:30136,57717:30140,57718:30129,57719:30157,57720:30154,57721:30162,57722:30169,57723:30179,57724:30174,57725:30206,57726:30207,57728:30204,57729:30209,57730:30192,57731:30202,57732:30194,57733:30195,57734:30219,57735:30221,57736:30217,57737:30239,57738:30247,57739:30240,57740:30241,57741:30242,57742:30244,57743:30260,57744:30256,57745:30267,57746:30279,57747:30280,57748:30278,57749:30300,57750:30296,57751:30305,57752:30306,57753:30312,57754:30313,57755:30314,57756:30311,57757:30316,57758:30320,57759:30322,57760:30326,57761:30328,57762:30332,57763:30336,57764:30339,57765:30344,57766:30347,57767:30350,57768:30358,57769:30355,57770:30361,57771:30362,57772:30384,57773:30388,57774:30392,57775:30393,57776:30394,57777:30402,57778:30413,57779:30422,57780:30418,57781:30430,57782:30433,57783:30437,57784:30439,57785:30442,57786:34351,57787:30459,57788:30472,57789:30471,57790:30468,57791:30505,57792:30500,57793:30494,57794:30501,57795:30502,57796:30491,57797:30519,57798:30520,57799:30535,57800:30554,57801:30568,57802:30571,57803:30555,57804:30565,57805:30591,57806:30590,57807:30585,57808:30606,57809:30603,57810:30609,57811:30624,57812:30622,57813:30640,57814:30646,57815:30649,57816:30655,57817:30652,57818:30653,57819:30651,57820:30663,57821:30669,57822:30679,57823:30682,57824:30684,57825:30691,57826:30702,57827:30716,57828:30732,57829:30738,57830:31014,57831:30752,57832:31018,57833:30789,57834:30862,57835:30836,57836:30854,57837:30844,57838:30874,57839:30860,57840:30883,57841:30901,57842:30890,57843:30895,57844:30929,57845:30918,57846:30923,57847:30932,57848:30910,57849:30908,57850:30917,57851:30922,57852:30956,57920:30951,57921:30938,57922:30973,57923:30964,57924:30983,57925:30994,57926:30993,57927:31001,57928:31020,57929:31019,57930:31040,57931:31072,57932:31063,57933:31071,57934:31066,57935:31061,57936:31059,57937:31098,57938:31103,57939:31114,57940:31133,57941:31143,57942:40779,57943:31146,57944:31150,57945:31155,57946:31161,57947:31162,57948:31177,57949:31189,57950:31207,57951:31212,57952:31201,57953:31203,57954:31240,57955:31245,57956:31256,57957:31257,57958:31264,57959:31263,57960:31104,57961:31281,57962:31291,57963:31294,57964:31287,57965:31299,57966:31319,57967:31305,57968:31329,57969:31330,57970:31337,57971:40861,57972:31344,57973:31353,57974:31357,57975:31368,57976:31383,57977:31381,57978:31384,57979:31382,57980:31401,57981:31432,57982:31408,57984:31414,57985:31429,57986:31428,57987:31423,57988:36995,57989:31431,57990:31434,57991:31437,57992:31439,57993:31445,57994:31443,57995:31449,57996:31450,57997:31453,57998:31457,57999:31458,58e3:31462,58001:31469,58002:31472,58003:31490,58004:31503,58005:31498,58006:31494,58007:31539,58008:31512,58009:31513,58010:31518,58011:31541,58012:31528,58013:31542,58014:31568,58015:31610,58016:31492,58017:31565,58018:31499,58019:31564,58020:31557,58021:31605,58022:31589,58023:31604,58024:31591,58025:31600,58026:31601,58027:31596,58028:31598,58029:31645,58030:31640,58031:31647,58032:31629,58033:31644,58034:31642,58035:31627,58036:31634,58037:31631,58038:31581,58039:31641,58040:31691,58041:31681,58042:31692,58043:31695,58044:31668,58045:31686,58046:31709,58047:31721,58048:31761,58049:31764,58050:31718,58051:31717,58052:31840,58053:31744,58054:31751,58055:31763,58056:31731,58057:31735,58058:31767,58059:31757,58060:31734,58061:31779,58062:31783,58063:31786,58064:31775,58065:31799,58066:31787,58067:31805,58068:31820,58069:31811,58070:31828,58071:31823,58072:31808,58073:31824,58074:31832,58075:31839,58076:31844,58077:31830,58078:31845,58079:31852,58080:31861,58081:31875,58082:31888,58083:31908,58084:31917,58085:31906,58086:31915,58087:31905,58088:31912,58089:31923,58090:31922,58091:31921,58092:31918,58093:31929,58094:31933,58095:31936,58096:31941,58097:31938,58098:31960,58099:31954,58100:31964,58101:31970,58102:39739,58103:31983,58104:31986,58105:31988,58106:31990,58107:31994,58108:32006,58176:32002,58177:32028,58178:32021,58179:32010,58180:32069,58181:32075,58182:32046,58183:32050,58184:32063,58185:32053,58186:32070,58187:32115,58188:32086,58189:32078,58190:32114,58191:32104,58192:32110,58193:32079,58194:32099,58195:32147,58196:32137,58197:32091,58198:32143,58199:32125,58200:32155,58201:32186,58202:32174,58203:32163,58204:32181,58205:32199,58206:32189,58207:32171,58208:32317,58209:32162,58210:32175,58211:32220,58212:32184,58213:32159,58214:32176,58215:32216,58216:32221,58217:32228,58218:32222,58219:32251,58220:32242,58221:32225,58222:32261,58223:32266,58224:32291,58225:32289,58226:32274,58227:32305,58228:32287,58229:32265,58230:32267,58231:32290,58232:32326,58233:32358,58234:32315,58235:32309,58236:32313,58237:32323,58238:32311,58240:32306,58241:32314,58242:32359,58243:32349,58244:32342,58245:32350,58246:32345,58247:32346,58248:32377,58249:32362,58250:32361,58251:32380,58252:32379,58253:32387,58254:32213,58255:32381,58256:36782,58257:32383,58258:32392,58259:32393,58260:32396,58261:32402,58262:32400,58263:32403,58264:32404,58265:32406,58266:32398,58267:32411,58268:32412,58269:32568,58270:32570,58271:32581,58272:32588,58273:32589,58274:32590,58275:32592,58276:32593,58277:32597,58278:32596,58279:32600,58280:32607,58281:32608,58282:32616,58283:32617,58284:32615,58285:32632,58286:32642,58287:32646,58288:32643,58289:32648,58290:32647,58291:32652,58292:32660,58293:32670,58294:32669,58295:32666,58296:32675,58297:32687,58298:32690,58299:32697,58300:32686,58301:32694,58302:32696,58303:35697,58304:32709,58305:32710,58306:32714,58307:32725,58308:32724,58309:32737,58310:32742,58311:32745,58312:32755,58313:32761,58314:39132,58315:32774,58316:32772,58317:32779,58318:32786,58319:32792,58320:32793,58321:32796,58322:32801,58323:32808,58324:32831,58325:32827,58326:32842,58327:32838,58328:32850,58329:32856,58330:32858,58331:32863,58332:32866,58333:32872,58334:32883,58335:32882,58336:32880,58337:32886,58338:32889,58339:32893,58340:32895,58341:32900,58342:32902,58343:32901,58344:32923,58345:32915,58346:32922,58347:32941,58348:20880,58349:32940,58350:32987,58351:32997,58352:32985,58353:32989,58354:32964,58355:32986,58356:32982,58357:33033,58358:33007,58359:33009,58360:33051,58361:33065,58362:33059,58363:33071,58364:33099,58432:38539,58433:33094,58434:33086,58435:33107,58436:33105,58437:33020,58438:33137,58439:33134,58440:33125,58441:33126,58442:33140,58443:33155,58444:33160,58445:33162,58446:33152,58447:33154,58448:33184,58449:33173,58450:33188,58451:33187,58452:33119,58453:33171,58454:33193,58455:33200,58456:33205,58457:33214,58458:33208,58459:33213,58460:33216,58461:33218,58462:33210,58463:33225,58464:33229,58465:33233,58466:33241,58467:33240,58468:33224,58469:33242,58470:33247,58471:33248,58472:33255,58473:33274,58474:33275,58475:33278,58476:33281,58477:33282,58478:33285,58479:33287,58480:33290,58481:33293,58482:33296,58483:33302,58484:33321,58485:33323,58486:33336,58487:33331,58488:33344,58489:33369,58490:33368,58491:33373,58492:33370,58493:33375,58494:33380,58496:33378,58497:33384,58498:33386,58499:33387,58500:33326,58501:33393,58502:33399,58503:33400,58504:33406,58505:33421,58506:33426,58507:33451,58508:33439,58509:33467,58510:33452,58511:33505,58512:33507,58513:33503,58514:33490,58515:33524,58516:33523,58517:33530,58518:33683,58519:33539,58520:33531,58521:33529,58522:33502,58523:33542,58524:33500,58525:33545,58526:33497,58527:33589,58528:33588,58529:33558,58530:33586,58531:33585,58532:33600,58533:33593,58534:33616,58535:33605,58536:33583,58537:33579,58538:33559,58539:33560,58540:33669,58541:33690,58542:33706,58543:33695,58544:33698,58545:33686,58546:33571,58547:33678,58548:33671,58549:33674,58550:33660,58551:33717,58552:33651,58553:33653,58554:33696,58555:33673,58556:33704,58557:33780,58558:33811,58559:33771,58560:33742,58561:33789,58562:33795,58563:33752,58564:33803,58565:33729,58566:33783,58567:33799,58568:33760,58569:33778,58570:33805,58571:33826,58572:33824,58573:33725,58574:33848,58575:34054,58576:33787,58577:33901,58578:33834,58579:33852,58580:34138,58581:33924,58582:33911,58583:33899,58584:33965,58585:33902,58586:33922,58587:33897,58588:33862,58589:33836,58590:33903,58591:33913,58592:33845,58593:33994,58594:33890,58595:33977,58596:33983,58597:33951,58598:34009,58599:33997,58600:33979,58601:34010,58602:34e3,58603:33985,58604:33990,58605:34006,58606:33953,58607:34081,58608:34047,58609:34036,58610:34071,58611:34072,58612:34092,58613:34079,58614:34069,58615:34068,58616:34044,58617:34112,58618:34147,58619:34136,58620:34120,58688:34113,58689:34306,58690:34123,58691:34133,58692:34176,58693:34212,58694:34184,58695:34193,58696:34186,58697:34216,58698:34157,58699:34196,58700:34203,58701:34282,58702:34183,58703:34204,58704:34167,58705:34174,58706:34192,58707:34249,58708:34234,58709:34255,58710:34233,58711:34256,58712:34261,58713:34269,58714:34277,58715:34268,58716:34297,58717:34314,58718:34323,58719:34315,58720:34302,58721:34298,58722:34310,58723:34338,58724:34330,58725:34352,58726:34367,58727:34381,58728:20053,58729:34388,58730:34399,58731:34407,58732:34417,58733:34451,58734:34467,58735:34473,58736:34474,58737:34443,58738:34444,58739:34486,58740:34479,58741:34500,58742:34502,58743:34480,58744:34505,58745:34851,58746:34475,58747:34516,58748:34526,58749:34537,58750:34540,58752:34527,58753:34523,58754:34543,58755:34578,58756:34566,58757:34568,58758:34560,58759:34563,58760:34555,58761:34577,58762:34569,58763:34573,58764:34553,58765:34570,58766:34612,58767:34623,58768:34615,58769:34619,58770:34597,58771:34601,58772:34586,58773:34656,58774:34655,58775:34680,58776:34636,58777:34638,58778:34676,58779:34647,58780:34664,58781:34670,58782:34649,58783:34643,58784:34659,58785:34666,58786:34821,58787:34722,58788:34719,58789:34690,58790:34735,58791:34763,58792:34749,58793:34752,58794:34768,58795:38614,58796:34731,58797:34756,58798:34739,58799:34759,58800:34758,58801:34747,58802:34799,58803:34802,58804:34784,58805:34831,58806:34829,58807:34814,58808:34806,58809:34807,58810:34830,58811:34770,58812:34833,58813:34838,58814:34837,58815:34850,58816:34849,58817:34865,58818:34870,58819:34873,58820:34855,58821:34875,58822:34884,58823:34882,58824:34898,58825:34905,58826:34910,58827:34914,58828:34923,58829:34945,58830:34942,58831:34974,58832:34933,58833:34941,58834:34997,58835:34930,58836:34946,58837:34967,58838:34962,58839:34990,58840:34969,58841:34978,58842:34957,58843:34980,58844:34992,58845:35007,58846:34993,58847:35011,58848:35012,58849:35028,58850:35032,58851:35033,58852:35037,58853:35065,58854:35074,58855:35068,58856:35060,58857:35048,58858:35058,58859:35076,58860:35084,58861:35082,58862:35091,58863:35139,58864:35102,58865:35109,58866:35114,58867:35115,58868:35137,58869:35140,58870:35131,58871:35126,58872:35128,58873:35148,58874:35101,58875:35168,58876:35166,58944:35174,58945:35172,58946:35181,58947:35178,58948:35183,58949:35188,58950:35191,58951:35198,58952:35203,58953:35208,58954:35210,58955:35219,58956:35224,58957:35233,58958:35241,58959:35238,58960:35244,58961:35247,58962:35250,58963:35258,58964:35261,58965:35263,58966:35264,58967:35290,58968:35292,58969:35293,58970:35303,58971:35316,58972:35320,58973:35331,58974:35350,58975:35344,58976:35340,58977:35355,58978:35357,58979:35365,58980:35382,58981:35393,58982:35419,58983:35410,58984:35398,58985:35400,58986:35452,58987:35437,58988:35436,58989:35426,58990:35461,58991:35458,58992:35460,58993:35496,58994:35489,58995:35473,58996:35493,58997:35494,58998:35482,58999:35491,59e3:35524,59001:35533,59002:35522,59003:35546,59004:35563,59005:35571,59006:35559,59008:35556,59009:35569,59010:35604,59011:35552,59012:35554,59013:35575,59014:35550,59015:35547,59016:35596,59017:35591,59018:35610,59019:35553,59020:35606,59021:35600,59022:35607,59023:35616,59024:35635,59025:38827,59026:35622,59027:35627,59028:35646,59029:35624,59030:35649,59031:35660,59032:35663,59033:35662,59034:35657,59035:35670,59036:35675,59037:35674,59038:35691,59039:35679,59040:35692,59041:35695,59042:35700,59043:35709,59044:35712,59045:35724,59046:35726,59047:35730,59048:35731,59049:35734,59050:35737,59051:35738,59052:35898,59053:35905,59054:35903,59055:35912,59056:35916,59057:35918,59058:35920,59059:35925,59060:35938,59061:35948,59062:35960,59063:35962,59064:35970,59065:35977,59066:35973,59067:35978,59068:35981,59069:35982,59070:35988,59071:35964,59072:35992,59073:25117,59074:36013,59075:36010,59076:36029,59077:36018,59078:36019,59079:36014,59080:36022,59081:36040,59082:36033,59083:36068,59084:36067,59085:36058,59086:36093,59087:36090,59088:36091,59089:36100,59090:36101,59091:36106,59092:36103,59093:36111,59094:36109,59095:36112,59096:40782,59097:36115,59098:36045,59099:36116,59100:36118,59101:36199,59102:36205,59103:36209,59104:36211,59105:36225,59106:36249,59107:36290,59108:36286,59109:36282,59110:36303,59111:36314,59112:36310,59113:36300,59114:36315,59115:36299,59116:36330,59117:36331,59118:36319,59119:36323,59120:36348,59121:36360,59122:36361,59123:36351,59124:36381,59125:36382,59126:36368,59127:36383,59128:36418,59129:36405,59130:36400,59131:36404,59132:36426,59200:36423,59201:36425,59202:36428,59203:36432,59204:36424,59205:36441,59206:36452,59207:36448,59208:36394,59209:36451,59210:36437,59211:36470,59212:36466,59213:36476,59214:36481,59215:36487,59216:36485,59217:36484,59218:36491,59219:36490,59220:36499,59221:36497,59222:36500,59223:36505,59224:36522,59225:36513,59226:36524,59227:36528,59228:36550,59229:36529,59230:36542,59231:36549,59232:36552,59233:36555,59234:36571,59235:36579,59236:36604,59237:36603,59238:36587,59239:36606,59240:36618,59241:36613,59242:36629,59243:36626,59244:36633,59245:36627,59246:36636,59247:36639,59248:36635,59249:36620,59250:36646,59251:36659,59252:36667,59253:36665,59254:36677,59255:36674,59256:36670,59257:36684,59258:36681,59259:36678,59260:36686,59261:36695,59262:36700,59264:36706,59265:36707,59266:36708,59267:36764,59268:36767,59269:36771,59270:36781,59271:36783,59272:36791,59273:36826,59274:36837,59275:36834,59276:36842,59277:36847,59278:36999,59279:36852,59280:36869,59281:36857,59282:36858,59283:36881,59284:36885,59285:36897,59286:36877,59287:36894,59288:36886,59289:36875,59290:36903,59291:36918,59292:36917,59293:36921,59294:36856,59295:36943,59296:36944,59297:36945,59298:36946,59299:36878,59300:36937,59301:36926,59302:36950,59303:36952,59304:36958,59305:36968,59306:36975,59307:36982,59308:38568,59309:36978,59310:36994,59311:36989,59312:36993,59313:36992,59314:37002,59315:37001,59316:37007,59317:37032,59318:37039,59319:37041,59320:37045,59321:37090,59322:37092,59323:25160,59324:37083,59325:37122,59326:37138,59327:37145,59328:37170,59329:37168,59330:37194,59331:37206,59332:37208,59333:37219,59334:37221,59335:37225,59336:37235,59337:37234,59338:37259,59339:37257,59340:37250,59341:37282,59342:37291,59343:37295,59344:37290,59345:37301,59346:37300,59347:37306,59348:37312,59349:37313,59350:37321,59351:37323,59352:37328,59353:37334,59354:37343,59355:37345,59356:37339,59357:37372,59358:37365,59359:37366,59360:37406,59361:37375,59362:37396,59363:37420,59364:37397,59365:37393,59366:37470,59367:37463,59368:37445,59369:37449,59370:37476,59371:37448,59372:37525,59373:37439,59374:37451,59375:37456,59376:37532,59377:37526,59378:37523,59379:37531,59380:37466,59381:37583,59382:37561,59383:37559,59384:37609,59385:37647,59386:37626,59387:37700,59388:37678,59456:37657,59457:37666,59458:37658,59459:37667,59460:37690,59461:37685,59462:37691,59463:37724,59464:37728,59465:37756,59466:37742,59467:37718,59468:37808,59469:37804,59470:37805,59471:37780,59472:37817,59473:37846,59474:37847,59475:37864,59476:37861,59477:37848,59478:37827,59479:37853,59480:37840,59481:37832,59482:37860,59483:37914,59484:37908,59485:37907,59486:37891,59487:37895,59488:37904,59489:37942,59490:37931,59491:37941,59492:37921,59493:37946,59494:37953,59495:37970,59496:37956,59497:37979,59498:37984,59499:37986,59500:37982,59501:37994,59502:37417,59503:38e3,59504:38005,59505:38007,59506:38013,59507:37978,59508:38012,59509:38014,59510:38017,59511:38015,59512:38274,59513:38279,59514:38282,59515:38292,59516:38294,59517:38296,59518:38297,59520:38304,59521:38312,59522:38311,59523:38317,59524:38332,59525:38331,59526:38329,59527:38334,59528:38346,59529:28662,59530:38339,59531:38349,59532:38348,59533:38357,59534:38356,59535:38358,59536:38364,59537:38369,59538:38373,59539:38370,59540:38433,59541:38440,59542:38446,59543:38447,59544:38466,59545:38476,59546:38479,59547:38475,59548:38519,59549:38492,59550:38494,59551:38493,59552:38495,59553:38502,59554:38514,59555:38508,59556:38541,59557:38552,59558:38549,59559:38551,59560:38570,59561:38567,59562:38577,59563:38578,59564:38576,59565:38580,59566:38582,59567:38584,59568:38585,59569:38606,59570:38603,59571:38601,59572:38605,59573:35149,59574:38620,59575:38669,59576:38613,59577:38649,59578:38660,59579:38662,59580:38664,59581:38675,59582:38670,59583:38673,59584:38671,59585:38678,59586:38681,59587:38692,59588:38698,59589:38704,59590:38713,59591:38717,59592:38718,59593:38724,59594:38726,59595:38728,59596:38722,59597:38729,59598:38748,59599:38752,59600:38756,59601:38758,59602:38760,59603:21202,59604:38763,59605:38769,59606:38777,59607:38789,59608:38780,59609:38785,59610:38778,59611:38790,59612:38795,59613:38799,59614:38800,59615:38812,59616:38824,59617:38822,59618:38819,59619:38835,59620:38836,59621:38851,59622:38854,59623:38856,59624:38859,59625:38876,59626:38893,59627:40783,59628:38898,59629:31455,59630:38902,59631:38901,59632:38927,59633:38924,59634:38968,59635:38948,59636:38945,59637:38967,59638:38973,59639:38982,59640:38991,59641:38987,59642:39019,59643:39023,59644:39024,59712:39025,59713:39028,59714:39027,59715:39082,59716:39087,59717:39089,59718:39094,59719:39108,59720:39107,59721:39110,59722:39145,59723:39147,59724:39171,59725:39177,59726:39186,59727:39188,59728:39192,59729:39201,59730:39197,59731:39198,59732:39204,59733:39200,59734:39212,59735:39214,59736:39229,59737:39230,59738:39234,59739:39241,59740:39237,59741:39248,59742:39243,59743:39249,59744:39250,59745:39244,59746:39253,59747:39319,59748:39320,59749:39333,59750:39341,59751:39342,59752:39356,59753:39391,59754:39387,59755:39389,59756:39384,59757:39377,59758:39405,59759:39406,59760:39409,59761:39410,59762:39419,59763:39416,59764:39425,59765:39439,59766:39429,59767:39394,59768:39449,59769:39467,59770:39479,59771:39493,59772:39490,59773:39488,59774:39491,59776:39486,59777:39509,59778:39501,59779:39515,59780:39511,59781:39519,59782:39522,59783:39525,59784:39524,59785:39529,59786:39531,59787:39530,59788:39597,59789:39600,59790:39612,59791:39616,59792:39631,59793:39633,59794:39635,59795:39636,59796:39646,59797:39647,59798:39650,59799:39651,59800:39654,59801:39663,59802:39659,59803:39662,59804:39668,59805:39665,59806:39671,59807:39675,59808:39686,59809:39704,59810:39706,59811:39711,59812:39714,59813:39715,59814:39717,59815:39719,59816:39720,59817:39721,59818:39722,59819:39726,59820:39727,59821:39730,59822:39748,59823:39747,59824:39759,59825:39757,59826:39758,59827:39761,59828:39768,59829:39796,59830:39827,59831:39811,59832:39825,59833:39830,59834:39831,59835:39839,59836:39840,59837:39848,59838:39860,59839:39872,59840:39882,59841:39865,59842:39878,59843:39887,59844:39889,59845:39890,59846:39907,59847:39906,59848:39908,59849:39892,59850:39905,59851:39994,59852:39922,59853:39921,59854:39920,59855:39957,59856:39956,59857:39945,59858:39955,59859:39948,59860:39942,59861:39944,59862:39954,59863:39946,59864:39940,59865:39982,59866:39963,59867:39973,59868:39972,59869:39969,59870:39984,59871:40007,59872:39986,59873:40006,59874:39998,59875:40026,59876:40032,59877:40039,59878:40054,59879:40056,59880:40167,59881:40172,59882:40176,59883:40201,59884:40200,59885:40171,59886:40195,59887:40198,59888:40234,59889:40230,59890:40367,59891:40227,59892:40223,59893:40260,59894:40213,59895:40210,59896:40257,59897:40255,59898:40254,59899:40262,59900:40264,59968:40285,59969:40286,59970:40292,59971:40273,59972:40272,59973:40281,59974:40306,59975:40329,59976:40327,59977:40363,59978:40303,59979:40314,59980:40346,59981:40356,59982:40361,59983:40370,59984:40388,59985:40385,59986:40379,59987:40376,59988:40378,59989:40390,59990:40399,59991:40386,59992:40409,59993:40403,59994:40440,59995:40422,59996:40429,59997:40431,59998:40445,59999:40474,6e4:40475,60001:40478,60002:40565,60003:40569,60004:40573,60005:40577,60006:40584,60007:40587,60008:40588,60009:40594,60010:40597,60011:40593,60012:40605,60013:40613,60014:40617,60015:40632,60016:40618,60017:40621,60018:38753,60019:40652,60020:40654,60021:40655,60022:40656,60023:40660,60024:40668,60025:40670,60026:40669,60027:40672,60028:40677,60029:40680,60030:40687,60032:40692,60033:40694,60034:40695,60035:40697,60036:40699,60037:40700,60038:40701,60039:40711,60040:40712,60041:30391,60042:40725,60043:40737,60044:40748,60045:40766,60046:40778,60047:40786,60048:40788,60049:40803,60050:40799,60051:40800,60052:40801,60053:40806,60054:40807,60055:40812,60056:40810,60057:40823,60058:40818,60059:40822,60060:40853,60061:40860,60062:40864,60063:22575,60064:27079,60065:36953,60066:29796,60067:20956,60068:29081}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(1),c=r(2);e.decode=function(o,e){var r=new Uint8ClampedArray(o.length);r.set(o);for(var s=new t.default(285,256,0),a=new c.default(s,r),n=new Uint8ClampedArray(e),d=!1,l=0;l<e;l++){var i=a.evaluateAt(s.exp(l+s.generatorBase));n[n.length-1-l]=i,0!==i&&(d=!0)}if(!d)return r;var B=new c.default(s,n),k=function(o,e,r,t){var c;e.degree()<r.degree()&&(e=(c=[r,e])[0],r=c[1]);for(var s=e,a=r,n=o.zero,d=o.one;a.degree()>=t/2;){var l=s,i=n;if(n=d,(s=a).isZero())return null;a=l;for(var B=o.zero,k=s.getCoefficient(s.degree()),u=o.inverse(k);a.degree()>=s.degree()&&!a.isZero();){var C=a.degree()-s.degree(),m=o.multiply(a.getCoefficient(a.degree()),u);B=B.addOrSubtract(o.buildMonomial(C,m)),a=a.addOrSubtract(s.multiplyByMonomial(C,m))}if(d=B.multiplyPoly(n).addOrSubtract(i),a.degree()>=s.degree())return null}var f=d.getCoefficient(0);if(0===f)return null;var w=o.inverse(f);return[d.multiply(w),a.multiply(w)]}(s,s.buildMonomial(e,1),B,e);if(null===k)return null;var u=function(o,e){var r=e.degree();if(1===r)return[e.getCoefficient(1)];for(var t=new Array(r),c=0,s=1;s<o.size&&c<r;s++)0===e.evaluateAt(s)&&(t[c]=o.inverse(s),c++);return c!==r?null:t}(s,k[0]);if(null==u)return null;for(var C=function(o,e,r){for(var c=r.length,s=new Array(c),a=0;a<c;a++){for(var n=o.inverse(r[a]),d=1,l=0;l<c;l++)a!==l&&(d=o.multiply(d,t.addOrSubtractGF(1,o.multiply(r[l],n))));s[a]=o.multiply(e.evaluateAt(n),o.inverse(d)),0!==o.generatorBase&&(s[a]=o.multiply(s[a],n))}return s}(s,k[1],u),m=0;m<u.length;m++){var f=r.length-1-s.log(u[m]);if(f<0)return null;r[f]=t.addOrSubtractGF(r[f],C[m])}return r}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0}),e.VERSIONS=[{infoBits:null,versionNumber:1,alignmentPatternCenters:[],errorCorrectionLevels:[{ecCodewordsPerBlock:7,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:13,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:13}]},{ecCodewordsPerBlock:17,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:2,alignmentPatternCenters:[6,18],errorCorrectionLevels:[{ecCodewordsPerBlock:10,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:34}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:28}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:16}]}]},{infoBits:null,versionNumber:3,alignmentPatternCenters:[6,22],errorCorrectionLevels:[{ecCodewordsPerBlock:15,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:55}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:13}]}]},{infoBits:null,versionNumber:4,alignmentPatternCenters:[6,26],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:80}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:32}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:9}]}]},{infoBits:null,versionNumber:5,alignmentPatternCenters:[6,30],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:43}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:11},{numBlocks:2,dataCodewordsPerBlock:12}]}]},{infoBits:null,versionNumber:6,alignmentPatternCenters:[6,34],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68}]},{ecCodewordsPerBlock:16,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:27}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:31892,versionNumber:7,alignmentPatternCenters:[6,22,38],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:78}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:31}]},{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:13},{numBlocks:1,dataCodewordsPerBlock:14}]}]},{infoBits:34236,versionNumber:8,alignmentPatternCenters:[6,24,42],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:97}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:38},{numBlocks:2,dataCodewordsPerBlock:39}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:18},{numBlocks:2,dataCodewordsPerBlock:19}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:14},{numBlocks:2,dataCodewordsPerBlock:15}]}]},{infoBits:39577,versionNumber:9,alignmentPatternCenters:[6,26,46],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:12},{numBlocks:4,dataCodewordsPerBlock:13}]}]},{infoBits:42195,versionNumber:10,alignmentPatternCenters:[6,28,50],errorCorrectionLevels:[{ecCodewordsPerBlock:18,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:68},{numBlocks:2,dataCodewordsPerBlock:69}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:43},{numBlocks:1,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:15},{numBlocks:2,dataCodewordsPerBlock:16}]}]},{infoBits:48118,versionNumber:11,alignmentPatternCenters:[6,30,54],errorCorrectionLevels:[{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:81}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:50},{numBlocks:4,dataCodewordsPerBlock:51}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:22},{numBlocks:4,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:12},{numBlocks:8,dataCodewordsPerBlock:13}]}]},{infoBits:51042,versionNumber:12,alignmentPatternCenters:[6,32,58],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:92},{numBlocks:2,dataCodewordsPerBlock:93}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:36},{numBlocks:2,dataCodewordsPerBlock:37}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:20},{numBlocks:6,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:14},{numBlocks:4,dataCodewordsPerBlock:15}]}]},{infoBits:55367,versionNumber:13,alignmentPatternCenters:[6,34,62],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:37},{numBlocks:1,dataCodewordsPerBlock:38}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:20},{numBlocks:4,dataCodewordsPerBlock:21}]},{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:11},{numBlocks:4,dataCodewordsPerBlock:12}]}]},{infoBits:58893,versionNumber:14,alignmentPatternCenters:[6,26,46,66],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:40},{numBlocks:5,dataCodewordsPerBlock:41}]},{ecCodewordsPerBlock:20,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:16},{numBlocks:5,dataCodewordsPerBlock:17}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:5,dataCodewordsPerBlock:13}]}]},{infoBits:63784,versionNumber:15,alignmentPatternCenters:[6,26,48,70],errorCorrectionLevels:[{ecCodewordsPerBlock:22,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:87},{numBlocks:1,dataCodewordsPerBlock:88}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:41},{numBlocks:5,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:12},{numBlocks:7,dataCodewordsPerBlock:13}]}]},{infoBits:68472,versionNumber:16,alignmentPatternCenters:[6,26,50,74],errorCorrectionLevels:[{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:98},{numBlocks:1,dataCodewordsPerBlock:99}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:19},{numBlocks:2,dataCodewordsPerBlock:20}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:70749,versionNumber:17,alignmentPatternCenters:[6,30,54,78],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:1,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:22},{numBlocks:15,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:17,dataCodewordsPerBlock:15}]}]},{infoBits:76311,versionNumber:18,alignmentPatternCenters:[6,30,56,82],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:120},{numBlocks:1,dataCodewordsPerBlock:121}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:43},{numBlocks:4,dataCodewordsPerBlock:44}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:1,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:14},{numBlocks:19,dataCodewordsPerBlock:15}]}]},{infoBits:79154,versionNumber:19,alignmentPatternCenters:[6,30,58,86],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:113},{numBlocks:4,dataCodewordsPerBlock:114}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:44},{numBlocks:11,dataCodewordsPerBlock:45}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:21},{numBlocks:4,dataCodewordsPerBlock:22}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:9,dataCodewordsPerBlock:13},{numBlocks:16,dataCodewordsPerBlock:14}]}]},{infoBits:84390,versionNumber:20,alignmentPatternCenters:[6,34,62,90],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:107},{numBlocks:5,dataCodewordsPerBlock:108}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:41},{numBlocks:13,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:5,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:15},{numBlocks:10,dataCodewordsPerBlock:16}]}]},{infoBits:87683,versionNumber:21,alignmentPatternCenters:[6,28,50,72,94],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:116},{numBlocks:4,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:42}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:16},{numBlocks:6,dataCodewordsPerBlock:17}]}]},{infoBits:92361,versionNumber:22,alignmentPatternCenters:[6,26,50,74,98],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:111},{numBlocks:7,dataCodewordsPerBlock:112}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:24,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:13}]}]},{infoBits:96236,versionNumber:23,alignmentPatternCenters:[6,30,54,74,102],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:121},{numBlocks:5,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:47},{numBlocks:14,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:16,dataCodewordsPerBlock:15},{numBlocks:14,dataCodewordsPerBlock:16}]}]},{infoBits:102084,versionNumber:24,alignmentPatternCenters:[6,28,54,80,106],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:45},{numBlocks:14,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:24},{numBlocks:16,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:30,dataCodewordsPerBlock:16},{numBlocks:2,dataCodewordsPerBlock:17}]}]},{infoBits:102881,versionNumber:25,alignmentPatternCenters:[6,32,58,84,110],errorCorrectionLevels:[{ecCodewordsPerBlock:26,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:106},{numBlocks:4,dataCodewordsPerBlock:107}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:47},{numBlocks:13,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:13,dataCodewordsPerBlock:16}]}]},{infoBits:110507,versionNumber:26,alignmentPatternCenters:[6,30,58,86,114],errorCorrectionLevels:[{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:114},{numBlocks:2,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:46},{numBlocks:4,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:28,dataCodewordsPerBlock:22},{numBlocks:6,dataCodewordsPerBlock:23}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:33,dataCodewordsPerBlock:16},{numBlocks:4,dataCodewordsPerBlock:17}]}]},{infoBits:110734,versionNumber:27,alignmentPatternCenters:[6,34,62,90,118],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:45},{numBlocks:3,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:8,dataCodewordsPerBlock:23},{numBlocks:26,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:117786,versionNumber:28,alignmentPatternCenters:[6,26,50,74,98,122],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:117},{numBlocks:10,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:3,dataCodewordsPerBlock:45},{numBlocks:23,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:24},{numBlocks:31,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:31,dataCodewordsPerBlock:16}]}]},{infoBits:119615,versionNumber:29,alignmentPatternCenters:[6,30,54,78,102,126],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:7,dataCodewordsPerBlock:116},{numBlocks:7,dataCodewordsPerBlock:117}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:21,dataCodewordsPerBlock:45},{numBlocks:7,dataCodewordsPerBlock:46}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:1,dataCodewordsPerBlock:23},{numBlocks:37,dataCodewordsPerBlock:24}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:26,dataCodewordsPerBlock:16}]}]},{infoBits:126325,versionNumber:30,alignmentPatternCenters:[6,26,52,78,104,130],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:5,dataCodewordsPerBlock:115},{numBlocks:10,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:47},{numBlocks:10,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:15,dataCodewordsPerBlock:24},{numBlocks:25,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:25,dataCodewordsPerBlock:16}]}]},{infoBits:127568,versionNumber:31,alignmentPatternCenters:[6,30,56,82,108,134],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:3,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:46},{numBlocks:29,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:24},{numBlocks:1,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:23,dataCodewordsPerBlock:15},{numBlocks:28,dataCodewordsPerBlock:16}]}]},{infoBits:133589,versionNumber:32,alignmentPatternCenters:[6,34,60,86,112,138],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:24},{numBlocks:35,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:15},{numBlocks:35,dataCodewordsPerBlock:16}]}]},{infoBits:136944,versionNumber:33,alignmentPatternCenters:[6,30,58,86,114,142],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:115},{numBlocks:1,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:21,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:24},{numBlocks:19,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:11,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:141498,versionNumber:34,alignmentPatternCenters:[6,34,62,90,118,146],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:115},{numBlocks:6,dataCodewordsPerBlock:116}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:14,dataCodewordsPerBlock:46},{numBlocks:23,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:44,dataCodewordsPerBlock:24},{numBlocks:7,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:59,dataCodewordsPerBlock:16},{numBlocks:1,dataCodewordsPerBlock:17}]}]},{infoBits:145311,versionNumber:35,alignmentPatternCenters:[6,30,54,78,102,126,150],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:121},{numBlocks:7,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:12,dataCodewordsPerBlock:47},{numBlocks:26,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:39,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:22,dataCodewordsPerBlock:15},{numBlocks:41,dataCodewordsPerBlock:16}]}]},{infoBits:150283,versionNumber:36,alignmentPatternCenters:[6,24,50,76,102,128,154],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:121},{numBlocks:14,dataCodewordsPerBlock:122}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:6,dataCodewordsPerBlock:47},{numBlocks:34,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:46,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:2,dataCodewordsPerBlock:15},{numBlocks:64,dataCodewordsPerBlock:16}]}]},{infoBits:152622,versionNumber:37,alignmentPatternCenters:[6,28,54,80,106,132,158],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:17,dataCodewordsPerBlock:122},{numBlocks:4,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:29,dataCodewordsPerBlock:46},{numBlocks:14,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:49,dataCodewordsPerBlock:24},{numBlocks:10,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:24,dataCodewordsPerBlock:15},{numBlocks:46,dataCodewordsPerBlock:16}]}]},{infoBits:158308,versionNumber:38,alignmentPatternCenters:[6,32,58,84,110,136,162],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:4,dataCodewordsPerBlock:122},{numBlocks:18,dataCodewordsPerBlock:123}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:13,dataCodewordsPerBlock:46},{numBlocks:32,dataCodewordsPerBlock:47}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:48,dataCodewordsPerBlock:24},{numBlocks:14,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:42,dataCodewordsPerBlock:15},{numBlocks:32,dataCodewordsPerBlock:16}]}]},{infoBits:161089,versionNumber:39,alignmentPatternCenters:[6,26,54,82,110,138,166],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:117},{numBlocks:4,dataCodewordsPerBlock:118}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:40,dataCodewordsPerBlock:47},{numBlocks:7,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:43,dataCodewordsPerBlock:24},{numBlocks:22,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:10,dataCodewordsPerBlock:15},{numBlocks:67,dataCodewordsPerBlock:16}]}]},{infoBits:167017,versionNumber:40,alignmentPatternCenters:[6,30,58,86,114,142,170],errorCorrectionLevels:[{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:19,dataCodewordsPerBlock:118},{numBlocks:6,dataCodewordsPerBlock:119}]},{ecCodewordsPerBlock:28,ecBlocks:[{numBlocks:18,dataCodewordsPerBlock:47},{numBlocks:31,dataCodewordsPerBlock:48}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:34,dataCodewordsPerBlock:24},{numBlocks:34,dataCodewordsPerBlock:25}]},{ecCodewordsPerBlock:30,ecBlocks:[{numBlocks:20,dataCodewordsPerBlock:15},{numBlocks:61,dataCodewordsPerBlock:16}]}]}]},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=r(0);function c(o,e,r,t){var c=o.x-e.x+r.x-t.x,s=o.y-e.y+r.y-t.y;if(0===c&&0===s)return{a11:e.x-o.x,a12:e.y-o.y,a13:0,a21:r.x-e.x,a22:r.y-e.y,a23:0,a31:o.x,a32:o.y,a33:1};var a=e.x-r.x,n=t.x-r.x,d=e.y-r.y,l=t.y-r.y,i=a*l-n*d,B=(c*l-n*s)/i,k=(a*s-c*d)/i;return{a11:e.x-o.x+B*e.x,a12:e.y-o.y+B*e.y,a13:B,a21:t.x-o.x+k*t.x,a22:t.y-o.y+k*t.y,a23:k,a31:o.x,a32:o.y,a33:1}}e.extract=function(o,e){for(var r,s,a=function(o,e,r,t){var s=c(o,e,r,t);return{a11:s.a22*s.a33-s.a23*s.a32,a12:s.a13*s.a32-s.a12*s.a33,a13:s.a12*s.a23-s.a13*s.a22,a21:s.a23*s.a31-s.a21*s.a33,a22:s.a11*s.a33-s.a13*s.a31,a23:s.a13*s.a21-s.a11*s.a23,a31:s.a21*s.a32-s.a22*s.a31,a32:s.a12*s.a31-s.a11*s.a32,a33:s.a11*s.a22-s.a12*s.a21}}({x:3.5,y:3.5},{x:e.dimension-3.5,y:3.5},{x:e.dimension-6.5,y:e.dimension-6.5},{x:3.5,y:e.dimension-3.5}),n=c(e.topLeft,e.topRight,e.alignmentPattern,e.bottomLeft),d=(s=a,{a11:(r=n).a11*s.a11+r.a21*s.a12+r.a31*s.a13,a12:r.a12*s.a11+r.a22*s.a12+r.a32*s.a13,a13:r.a13*s.a11+r.a23*s.a12+r.a33*s.a13,a21:r.a11*s.a21+r.a21*s.a22+r.a31*s.a23,a22:r.a12*s.a21+r.a22*s.a22+r.a32*s.a23,a23:r.a13*s.a21+r.a23*s.a22+r.a33*s.a23,a31:r.a11*s.a31+r.a21*s.a32+r.a31*s.a33,a32:r.a12*s.a31+r.a22*s.a32+r.a32*s.a33,a33:r.a13*s.a31+r.a23*s.a32+r.a33*s.a33}),l=t.BitMatrix.createEmpty(e.dimension,e.dimension),i=function(o,e){var r=d.a13*o+d.a23*e+d.a33;return{x:(d.a11*o+d.a21*e+d.a31)/r,y:(d.a12*o+d.a22*e+d.a32)/r}},B=0;B<e.dimension;B++)for(var k=0;k<e.dimension;k++){var u=i(k+.5,B+.5);l.set(k,B,o.get(Math.floor(u.x),Math.floor(u.y)))}return{matrix:l,mappingFunction:i}}},function(o,e,r){"use strict";Object.defineProperty(e,"__esModule",{value:!0});var t=function(o,e){return Math.sqrt(Math.pow(e.x-o.x,2)+Math.pow(e.y-o.y,2))};function c(o){return o.reduce((function(o,e){return o+e}))}function s(o,e,r,c){var s,a,n,d,l=[{x:Math.floor(o.x),y:Math.floor(o.y)}],i=Math.abs(e.y-o.y)>Math.abs(e.x-o.x);i?(s=Math.floor(o.y),a=Math.floor(o.x),n=Math.floor(e.y),d=Math.floor(e.x)):(s=Math.floor(o.x),a=Math.floor(o.y),n=Math.floor(e.x),d=Math.floor(e.y));for(var B=Math.abs(n-s),k=Math.abs(d-a),u=Math.floor(-B/2),C=s<n?1:-1,m=a<d?1:-1,f=!0,w=s,P=a;w!==n+C;w+=C){var v=i?P:w,h=i?w:P;if(r.get(v,h)!==f&&(f=!f,l.push({x:v,y:h}),l.length===c+1))break;if((u+=k)>0){if(P===d)break;P+=m,u-=B}}for(var y=[],p=0;p<c;p++)l[p]&&l[p+1]?y.push(t(l[p],l[p+1])):y.push(0);return y}function a(o,e,r,t){var c,a=e.y-o.y,n=e.x-o.x,d=s(o,e,r,Math.ceil(t/2)),l=s(o,{x:o.x-n,y:o.y-a},r,Math.ceil(t/2)),i=d.shift()+l.shift()-1;return(c=l.concat(i)).concat.apply(c,d)}function n(o,e){var r=c(o)/c(e),t=0;return e.forEach((function(e,c){t+=Math.pow(o[c]-e*r,2)})),{averageSize:r,error:t}}function d(o,e,r){try{var t=a(o,{x:-1,y:o.y},r,e.length),c=a(o,{x:o.x,y:-1},r,e.length),s=a(o,{x:Math.max(0,o.x-o.y)-1,y:Math.max(0,o.y-o.x)-1},r,e.length),d=a(o,{x:Math.min(r.width,o.x+o.y)+1,y:Math.min(r.height,o.y+o.x)+1},r,e.length),l=n(t,e),i=n(c,e),B=n(s,e),k=n(d,e),u=Math.sqrt(l.error*l.error+i.error*i.error+B.error*B.error+k.error*k.error),C=(l.averageSize+i.averageSize+B.averageSize+k.averageSize)/4;return u+(Math.pow(l.averageSize-C,2)+Math.pow(i.averageSize-C,2)+Math.pow(B.averageSize-C,2)+Math.pow(k.averageSize-C,2))/C}catch(o){return 1/0}}function l(o,e){for(var r=Math.round(e.x);o.get(r,Math.round(e.y));)r--;for(var t=Math.round(e.x);o.get(t,Math.round(e.y));)t++;for(var c=(r+t)/2,s=Math.round(e.y);o.get(Math.round(c),s);)s--;for(var a=Math.round(e.y);o.get(Math.round(c),a);)a++;return{x:c,y:(s+a)/2}}function i(o,e,r,s,n){var l,i,B;try{l=function(o,e,r,s){var n=(c(a(o,r,s,5))/7+c(a(o,e,s,5))/7+c(a(r,o,s,5))/7+c(a(e,o,s,5))/7)/4;if(n<1)throw new Error("Invalid module size");var d=Math.round(t(o,e)/n),l=Math.round(t(o,r)/n),i=Math.floor((d+l)/2)+7;switch(i%4){case 0:i++;break;case 2:i--}return{dimension:i,moduleSize:n}}(s,r,n,o),i=l.dimension,B=l.moduleSize}catch(o){return null}var k=r.x-s.x+n.x,u=r.y-s.y+n.y,C=(t(s,n)+t(s,r))/2/B,m=1-3/C,f={x:s.x+m*(k-s.x),y:s.y+m*(u-s.y)},w=e.map((function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,s=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.floor(r),Math.floor(s))){var a=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1];c(a);return{x:r,y:s,score:d({x:Math.floor(r),y:Math.floor(s)},[1,1,1],o)+t({x:r,y:s},f)}}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score}));return{alignmentPattern:C>=15&&w.length?w[0]:f,dimension:i}}e.locate=function(o){for(var e=[],r=[],s=[],a=[],n=function(t){for(var n=0,d=!1,l=[0,0,0,0,0],i=function(e){var s=o.get(e,t);if(s===d)n++;else{l=[l[1],l[2],l[3],l[4],n],n=1,d=s;var i=c(l)/7,B=Math.abs(l[0]-i)<i&&Math.abs(l[1]-i)<i&&Math.abs(l[2]-3*i)<3*i&&Math.abs(l[3]-i)<i&&Math.abs(l[4]-i)<i&&!s,k=c(l.slice(-3))/3,u=Math.abs(l[2]-k)<k&&Math.abs(l[3]-k)<k&&Math.abs(l[4]-k)<k&&s;if(B){var C=e-l[3]-l[4],m=C-l[2],f={startX:m,endX:C,y:t};(w=r.filter((function(o){return m>=o.bottom.startX&&m<=o.bottom.endX||C>=o.bottom.startX&&m<=o.bottom.endX||m<=o.bottom.startX&&C>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5}))).length>0?w[0].bottom=f:r.push({top:f,bottom:f})}if(u){var w,P=e-l[4],v=P-l[3];f={startX:v,y:t,endX:P};(w=a.filter((function(o){return v>=o.bottom.startX&&v<=o.bottom.endX||P>=o.bottom.startX&&v<=o.bottom.endX||v<=o.bottom.startX&&P>=o.bottom.endX&&l[2]/(o.bottom.endX-o.bottom.startX)<1.5&&l[2]/(o.bottom.endX-o.bottom.startX)>.5}))).length>0?w[0].bottom=f:a.push({top:f,bottom:f})}}},B=-1;B<=o.width;B++)i(B);e.push.apply(e,r.filter((function(o){return o.bottom.y!==t&&o.bottom.y-o.top.y>=2}))),r=r.filter((function(o){return o.bottom.y===t})),s.push.apply(s,a.filter((function(o){return o.bottom.y!==t}))),a=a.filter((function(o){return o.bottom.y===t}))},B=0;B<=o.height;B++)n(B);e.push.apply(e,r.filter((function(o){return o.bottom.y-o.top.y>=2}))),s.push.apply(s,a);var k=e.filter((function(o){return o.bottom.y-o.top.y>=2})).map((function(e){var r=(e.top.startX+e.top.endX+e.bottom.startX+e.bottom.endX)/4,t=(e.top.y+e.bottom.y+1)/2;if(o.get(Math.round(r),Math.round(t))){var s=[e.top.endX-e.top.startX,e.bottom.endX-e.bottom.startX,e.bottom.y-e.top.y+1],a=c(s)/s.length;return{score:d({x:Math.round(r),y:Math.round(t)},[1,1,3,1,1],o),x:r,y:t,size:a}}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score})).map((function(o,e,r){if(e>4)return null;var t=r.filter((function(o,r){return e!==r})).map((function(e){return{x:e.x,y:e.y,score:e.score+Math.pow(e.size-o.size,2)/o.size,size:e.size}})).sort((function(o,e){return o.score-e.score}));if(t.length<2)return null;var c=o.score+t[0].score+t[1].score;return{points:[o].concat(t.slice(0,2)),score:c}})).filter((function(o){return!!o})).sort((function(o,e){return o.score-e.score}));if(0===k.length)return null;var u=function(o,e,r){var c,s,a,n,d,l,i,B=t(o,e),k=t(e,r),u=t(o,r);return k>=B&&k>=u?(d=(c=[e,o,r])[0],l=c[1],i=c[2]):u>=k&&u>=B?(d=(s=[o,e,r])[0],l=s[1],i=s[2]):(d=(a=[o,r,e])[0],l=a[1],i=a[2]),(i.x-l.x)*(d.y-l.y)-(i.y-l.y)*(d.x-l.x)<0&&(d=(n=[i,d])[0],i=n[1]),{bottomLeft:d,topLeft:l,topRight:i}}(k[0].points[0],k[0].points[1],k[0].points[2]),C=u.topRight,m=u.topLeft,f=u.bottomLeft,w=i(o,s,C,m,f),P=[];w&&P.push({alignmentPattern:{x:w.alignmentPattern.x,y:w.alignmentPattern.y},bottomLeft:{x:f.x,y:f.y},dimension:w.dimension,topLeft:{x:m.x,y:m.y},topRight:{x:C.x,y:C.y}});var v=l(o,C),h=l(o,m),y=l(o,f),p=i(o,s,v,h,y);return p&&P.push({alignmentPattern:{x:p.alignmentPattern.x,y:p.alignmentPattern.y},bottomLeft:{x:y.x,y:y.y},topLeft:{x:h.x,y:h.y},topRight:{x:v.x,y:v.y},dimension:p.dimension}),0===P.length?null:P}}]).default}));

    return module.exports;
  })();

  /* ------------------------------ 位图二维码解码（jsQR，支持 canvas 与二维码 img） ------------------------------ */

  const qrDecodeState = new WeakMap();

  function isQrHint(el) {
    if (!el || el.nodeType !== 1) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    const hint = (el.getAttribute('alt') || '') + ' ' + cls + ' ' + (el.id || '') + ' ' + (el.getAttribute('src') || '');
    return /(?:qr|qrcode|二维码|扫码)/i.test(hint);
  }

  function decodeQrFromElement(el) {
    if (!el || (el.tagName !== 'CANVAS' && el.tagName !== 'IMG')) return null;
    try {
      if (el.tagName === 'IMG') {
        if (!el.complete || !el.naturalWidth || !el.naturalHeight) return null;
        if (!el.getClientRects || el.getClientRects().length === 0) return null;
        const w = el.naturalWidth;
        const h = el.naturalHeight;
        if (w < 40 || h < 40) return null;
        if (Math.abs(w - h) > Math.max(w, h) * 0.35) return null;
        const scale = Math.min(1, 600 / Math.max(w, h));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        const cx = c.getContext('2d', { willReadFrequently: true });
        cx.drawImage(el, 0, 0, c.width, c.height);
        const data = cx.getImageData(0, 0, c.width, c.height);
        const res = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
        return res && res.data ? res.data : null;
      }
      const w = el.width;
      const h = el.height;
      if (!w || !h || w < 40 || h < 40 || w > 700 || h > 700) return null;
      if (Math.abs(w - h) > Math.max(w, h) * 0.35) return null;
      const cx = el.getContext('2d', { willReadFrequently: true });
      if (!cx) return null;
      const data = cx.getImageData(0, 0, w, h);
      const res = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
      return res && res.data ? res.data : null;
    } catch (e) {
      return null;
    }
  }

  function hasInlineBoxNear(el, url) {
    const set = inlineBoxes.get(url);
    if (!set || !el) return false;
    const arr = Array.from(set);
    const bParent = el.parentElement;
    const bBlock = bParent && bParent.closest ? bParent.closest('.bdp-qrcode-box, .qrcode, #qrcode-img, figure') : null;
    for (let i = 0; i < arr.length; i++) {
      const box = arr[i];
      const root = box.getRootNode ? box.getRootNode() : null;
      const host = root && root.host ? root.host : null;
      if (!host || !host.isConnected) continue;
      const aParent = host.parentElement;
      if (!aParent) continue;
      if (aParent === bParent) return true;
      if (aParent.contains(el) || (bParent && bParent.contains(host))) return true;
      const aBlock = aParent.closest ? aParent.closest('.bdp-qrcode-box, .qrcode, #qrcode-img, figure') : null;
      if (aBlock && aBlock === bBlock) return true;
    }
    return false;
  }

  function attemptQrDecode(el, st) {
    if (!el.isConnected) { st.done = true; return true; }
    const text = decodeQrFromElement(el);
    if (!text) return false;
    st.done = true;
    const found = firstNetdisk(text);
    if (found) {
      const item = addFinding(found.url, found.provider, el, { qr: true });
      if (item && !hasInlineBoxNear(el, found.url)) addInlineQrBox(el, item);
    }
    return true;
  }

  function maybeDecodeQr(el) {
    if (!getSetting('qrDecode')) return;
    if (!el || (el.tagName !== 'CANVAS' && el.tagName !== 'IMG')) return;
    if (el.getAttribute && el.getAttribute('data-ndx')) return;
    let st = qrDecodeState.get(el);
    if (!st) {
      st = { tries: 0, done: false, timer: null };
      qrDecodeState.set(el, st);
    }
    if (st.done) return;
    if (st.tries === 0) {
      st.tries = 1;
      if (attemptQrDecode(el, st)) return;
    }
    if (st.timer) return;
    if (st.tries >= 8) { st.done = true; return; }
    st.timer = setTimeout(function () {
      st.timer = null;
      if (st.done || !el.isConnected) { st.done = true; return; }
      st.tries++;
      if (attemptQrDecode(el, st)) return;
      if (st.tries < 8) maybeDecodeQr(el);
      else st.done = true;
    }, 600);
  }

  function scanLocationForLinks() {
    const links = findLinksInText(String(location.href || ''), 0);
    for (let i = 0; i < links.length; i++) addFinding(links[i].url, links[i].provider, null);
  }

  /* ------------------------------ SPA 内部跳转：自动清空并重新识别 ------------------------------ */

  let currentUrl = String(location.href);
  let routeCheckTimer = null;

  function hostOfInlineBox(box) {
    const root = box && box.getRootNode ? box.getRootNode() : null;
    return root && root.host ? root.host : null;
  }

  function removeInlineBoxes() {
    inlineBoxes.forEach(function (set) {
      set.forEach(function (box) {
        const host = hostOfInlineBox(box);
        if (host) host.remove();
      });
    });
    inlineBoxes.clear();
  }

  function clearAllFindings() {
    removeInlineBoxes();
    findings.clear();
    lastText = new WeakMap();
    try {
      document.querySelectorAll('canvas,img').forEach(function (el) { qrDecodeState.delete(el); });
    } catch (e) {}
    scheduleRender();
  }

  function pruneStaleFindings() {
    let removed = false;
    findings.forEach(function (it, url) {
      if (it.el && !it.el.isConnected) {
        findings.delete(url);
        const set = inlineBoxes.get(url);
        if (set) {
          set.forEach(function (box) {
            const host = hostOfInlineBox(box);
            if (host) host.remove();
          });
          inlineBoxes.delete(url);
        }
        removed = true;
      }
    });
    if (removed) scheduleRender();
  }

  function checkRouteChange() {
    const now = String(location.href);
    if (now === currentUrl) return;
    currentUrl = now;
    lastSelText = '';
    hideSel();
    clearAllFindings();
    scanLocationForLinks();
    scanDocument();
  }

  function scheduleRouteCheck() {
    if (routeCheckTimer) return;
    routeCheckTimer = setTimeout(function () { routeCheckTimer = null; checkRouteChange(); }, 120);
  }

  function initSpaWatch() {
    window.addEventListener('popstate', scheduleRouteCheck);
    window.addEventListener('hashchange', scheduleRouteCheck);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) scheduleRouteCheck(); });
    setInterval(scheduleRouteCheck, 800);
  }

  /* ------------------------------ 夸克分享页：自动关闭首次登录弹窗（不影响手动登录） ------------------------------ */
  function initQuarkLoginAutoClose() {
    if (!getSetting('quarkClose')) return;
    if (!/^pan\.quark\.cn$/i.test(HOST)) return;
    let closed = false;
    let closeAttempts = 0;
    let modalSeenAt = 0;
    let userInteractedSinceModal = false;
    let selfEvent = false;
    let timer = null;
    let observer = null;
    const START = Date.now();
    const MAX_WAIT = 60000; // 慢网下弹窗可能很晚才出现，等弹窗出现再计时

    function findLoginModal() {
      const list = document.querySelectorAll('.ant-modal.login-modal, .ant-modal-wrap, [role="dialog"]');
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        const txt = (m.textContent || '').replace(/\s+/g, '');
        if (!/登录|扫码|手机号/.test(txt)) continue;
        if (!m.getClientRects().length) continue;
        if (m.querySelector('.ant-modal-close, .ant-modal-close-x, [aria-label="Close"], [aria-label="关闭"]')) return m;
      }
      return null;
    }

    function stop() {
      if (timer) clearInterval(timer);
      if (observer) { try { observer.disconnect(); } catch (e) {} }
    }

    function closeModal(m) {
      const btn = m.querySelector('.ant-modal-close')
        || m.querySelector('button[aria-label="Close"]')
        || m.querySelector('[aria-label="关闭"]')
        || m.querySelector('.ant-modal-close-x');
      if (btn) {
        try {
          btn.click();
          const x = m.querySelector('.ant-modal-close-x');
          if (x && x !== btn) x.click();
        } catch (e) {}
      }
      // 部分版本 ant-design 只认 ESC，补一次；selfEvent 防止被误判成用户交互
      try {
        selfEvent = true;
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
      } catch (e) {}
      finally { selfEvent = false; }
      setTimeout(function () {
        if (userInteractedSinceModal) return;
        const still = findLoginModal();
        if (still) {
          const b2 = still.querySelector('.ant-modal-close');
          if (b2) b2.click();
          console.log(TAG, 'quark login modal close retried');
        } else if (!closed) {
          closed = true;
          console.log(TAG, 'quark login modal auto-closed (manual login still available)');
          stop();
        }
      }, 500);
    }

    function tryClose() {
      if (closed || userInteractedSinceModal || Date.now() - START > MAX_WAIT) return;
      const m = findLoginModal();
      if (!m) return;
      if (!modalSeenAt) {
        modalSeenAt = Date.now();
        console.log(TAG, 'quark login modal detected at', Math.round(modalSeenAt - START) + 'ms');
      }
      if (closeAttempts >= 2) return;
      closeAttempts++;
      closeModal(m);
    }

    function markInteract() {
      if (selfEvent || !modalSeenAt) return;
      userInteractedSinceModal = true; // 弹窗出现后用户才操作 = 手动登录，停止干预
    }
    ['pointerdown', 'mousedown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, markInteract, { capture: true, passive: true });
    });

    try { GM_registerMenuCommand('关闭夸克登录弹窗', function () {
      closed = false;
      closeAttempts = 0;
      userInteractedSinceModal = false;
      tryClose();
    }); } catch (e) {}

    tryClose();
    timer = setInterval(tryClose, 250);
    observer = new MutationObserver(tryClose);
    try { observer.observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
    setTimeout(stop, MAX_WAIT + 500);
  }

    /* ============================================================================
   * 链接直跳引擎（整合自「链接直跳助手 jump-hub v1.3.11」by EFate, MIT）
   * 提供：中转页/跳转链接直达、URL 深度解析、站点规则改写、window.open 接管、
   *       落地中转页自动跳。网盘带码/填码继续用主脚本已有逻辑。
   * 独立闭包，所有符号不与主脚本冲突；通过 JumpHub 接口对外交互。
   * ========================================================================== */
  const JumpHub = (function () {
    'use strict';

    const IS_TOP = (() => { try { return window.self === window.top; } catch (e) { return false; } })();
    const LOG_TAG = '[直跳]';
    function jlog(...a) { try { console.log(LOG_TAG, ...a); } catch (e) {} }

    const isString = (v) => typeof v === 'string';
    const isFn = (v) => typeof v === 'function';
    function qsa(sel, root) { try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; } }
    function qs(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }

    let noLayout = null;
    function hasLayout() {
      if (noLayout !== null) return !noLayout;
      try {
        const probe = document.createElement('div');
        probe.style.cssText = 'position:absolute;width:10px;height:10px;';
        (document.documentElement || document.body).appendChild(probe);
        const r = probe.getBoundingClientRect ? probe.getBoundingClientRect() : null;
        const laidOut = probe.offsetHeight > 0 || !!(r && (r.width > 0 || r.height > 0));
        if (probe.parentNode) probe.parentNode.removeChild(probe);
        noLayout = !laidOut;
      } catch (e) { noLayout = false; }
      return !noLayout;
    }
    function isVisible(el) {
      if (!el) return false;
      try {
        if (!hasLayout()) return !!(el.ownerDocument && el.ownerDocument.contains(el));
        if (el.offsetParent) return true;
        if (isFn(el.getClientRects) && el.getClientRects().length) return true;
        return false;
      } catch (e) { return true; }
    }

    /* ---- URL 解析层（纯函数） ---- */
    const STRONG_PARAMS = [
      'url', 'target', 'to', 'goto', 'jump', 'link', 'redirect', 'redir',
      'dest', 'destination', 'surl', 'href', 'gourl', 'u', 'q', 'mu', 'ext', 'pcurl'
    ];
    const WEAK_PARAMS = [
      'r', 's', 'src', 'source', 'ref', 'refurl', 'ref_url', 'next', 'go', 'out', 'relay', 'external', 'uri',
      'urls', 'jumpurl', 'jump_url', 'linkurl', 'link_url', 'redirect_url', 'redirect_uri',
      'desturl', 'dest_url', 'outurl', 'out_url', 'tourl', 'to_url', 'wapurl', 'weburl',
      'realurl', 'real_url', 'originurl', 'origin_url', 'backurl', 'back_url', 'returnurl', 'return_url'
    ];

    function decodeLoose(input) {
      if (!isString(input)) return '';
      let out = input.replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[。．｡]/g, '.');
      for (let i = 0; i < 3; i++) {
        if (!/%[0-9a-fA-F]{2}/.test(out)) break;
        try {
          const next = decodeURIComponent(out);
          if (next === out) break;
          out = next;
        } catch (e) {
          try {
            out = out.replace(/(?:%[0-9a-fA-F]{2})+/g, (m) => { try { return decodeURIComponent(m); } catch (e2) { return m; } });
          } catch (e3) {}
          break;
        }
      }
      return out;
    }
    function b64decode(body) {
      const s = String(body || '');
      try {
        if (typeof atob === 'function') {
          const bin = atob(s);
          try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; }
        }
        if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64').toString('binary');
      } catch (e) {}
      return '';
    }
    function tryDecodeBase64(input) {
      if (!isString(input)) return '';
      const s = input.trim();
      const variants = [s];
      if (/^a1[A-Za-z0-9+/=_-]{8,}$/.test(s)) variants.push(s.slice(2));
      for (const v of variants) {
        if (!/^[A-Za-z0-9+/=_-]{12,}$/.test(v)) continue;
        let body = v.replace(/-/g, '+').replace(/_/g, '/');
        const pad = body.length % 4;
        if (pad) body += '='.repeat(4 - pad);
        const out = b64decode(body);
        if (out && /^https?:\/\//i.test(out.trim())) return out.trim();
      }
      return '';
    }
    function safeUrl(raw, base) {
      if (!isString(raw)) return null;
      const s = raw.trim();
      if (!s) return null;
      try { return new URL(s, base || location.href); } catch (e) { return null; }
    }
    function tryDecodeHex(input) {
      if (!isString(input)) return '';
      const s = input.trim();
      if (s.length < 24 || s.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(s)) return '';
      let out = '';
      for (let i = 0; i < s.length; i += 2) out += String.fromCharCode(parseInt(s.slice(i, i + 2), 16));
      return /^https?:\/\//i.test(out.trim()) ? out.trim() : '';
    }
    function normalizeCandidate(raw) {
      let s = String(raw || '').trim();
      if (!s) return '';
      s = s.replace(/^[./]+(?=\/\/)/, '');
      if (/^\/\/[^/]/.test(s)) s = 'https:' + s;
      if (/^https?:\/\/{2,}/i.test(s)) s = s.replace(/\/{3,}/g, '//');
      return s;
    }
    function isHttpUrl(s) { return /^https?:\/\/[^\s]+$/i.test(String(s || '').trim()); }
    function normHost(h) { return String(h || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, ''); }
    function isSameHost(a, b) { return !!a && !!b && normHost(a) === normHost(b); }
    function registrable(host) {
      const parts = String(host || '').toLowerCase().split('.').filter(Boolean);
      if (parts.length <= 2) return parts.join('.');
      return parts.slice(-2).join('.');
    }
    function sameRegistry(a, b) { return !!a && !!b && registrable(a) === registrable(b); }
    function queryPairs(search) {
      const out = [];
      const s = String(search || '').replace(/^\?/, '');
      if (!s) return out;
      for (const seg of s.split('&')) {
        if (!seg) continue;
        const i = seg.indexOf('=');
        if (i <= 0) continue;
        out.push({ k: decodeLoose(seg.slice(0, i)), v: seg.slice(i + 1) });
      }
      return out;
    }
    function pickRedirectParam(search, names) {
      const pairs = queryPairs(search);
      for (const name of names) {
        const hit = pairs.find((p) => p.k.toLowerCase() === name);
        if (hit && hit.v) return { name, value: decodeLoose(hit.v) };
      }
      return null;
    }
    const JUMP_PATH = /\/(go|goto|jump|jumpurl|link|linkfilter|linkout|redirect|redir|out|outlink|transfer|forward|sinaurl|middlepage|checkurl|safecheck|readtemplate|exit|away|track|url|r)\d{0,3}(?![a-z])/i;
    function isJumpPath(pathname) { return JUMP_PATH.test(String(pathname || '')); }
    function rawInnerUrl(href, allowKeyed) {
      const s = String(href || '');
      const head = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i.exec(s);
      const rest = head ? s.slice(head[0].length) : s;
      const re = allowKeyed ? /[?=&](https?%3a%2f%2f|https?:\/\/)/i : /[?&](https?%3a%2f%2f|https?:\/\/)/i;
      const m = re.exec(rest);
      if (!m) return '';
      return normToUrl(rest.slice(m.index + 1));
    }
    function normToUrl(s) {
      let out = decodeLoose(normalizeCandidate(s));
      out = out.replace(/[)\]}>，。；;、]+$/, '');
      return out;
    }
    function stepOnce(url, opts) {
      const o = opts || {};
      const weakOK = o.allowWeak !== false && isJumpPath(url.pathname);
      const names = weakOK ? STRONG_PARAMS.concat(WEAK_PARAMS) : STRONG_PARAMS;
      const candidates = [];
      const pairs = queryPairs(url.search);
      for (const name of names) {
        const hit = pairs.find((p) => p.k.toLowerCase() === name);
        if (hit && hit.v) candidates.push(hit.v);
      }
      const hash = String(url.hash || '').replace(/^#/, '');
      if (hash) {
        const hp = queryPairs(hash);
        for (const name of names) {
          const hit = hp.find((p) => p.k.toLowerCase() === name);
          if (hit && hit.v) candidates.push(hit.v);
        }
        if (/^https?:\/\//i.test(hash) || /^https?%3a%2f%2f/i.test(hash)) candidates.push(hash);
      }
      const raw = rawInnerUrl(url.href, weakOK);
      if (raw) candidates.push(raw);
      if (weakOK) {
        const segs = url.pathname.split('/').filter(Boolean);
        const last = segs.length ? segs[segs.length - 1] : '';
        if (last && last.length >= 12 && last.indexOf('.') < 0) candidates.push(last);
      }
      for (const c of candidates) {
        const d = decodeLoose(c);
        const tried = [
          normToUrl(c), normToUrl(tryDecodeBase64(d)), normToUrl(tryDecodeBase64(c)),
          normToUrl(tryDecodeHex(d)), normToUrl(tryDecodeHex(c))
        ];
        for (const t of tried) {
          if (!isHttpUrl(t)) continue;
          const u = safeUrl(t);
          if (u && /^https?:$/.test(u.protocol) && u.href !== url.href) return u;
        }
      }
      return null;
    }
    function resolveTarget(rawHref, baseHref) {
      const first = safeUrl(rawHref, baseHref);
      if (!first || !/^https?:$/.test(first.protocol)) return isString(rawHref) ? rawHref : '';
      let cur = first;
      for (let depth = 0; depth < 3; depth++) {
        const next = stepOnce(cur);
        if (!next) break;
        cur = next;
      }
      return cur.href;
    }
    function shouldJump(fromHref, toHref, pageHref) {
      if (!isHttpUrl(toHref)) return false;
      const to = safeUrl(toHref);
      if (!to || !/^https?:$/.test(to.protocol)) return false;
      const page = safeUrl(pageHref || location.href);
      const pageHost = page ? page.hostname : '';
      if (to.href === fromHref) return false;
      if (isSameHost(to.hostname, pageHost)) return false;
      if (sameRegistry(to.hostname, pageHost)) return false;
      return true;
    }
    function scoreInterstitial(ctx) {
      const c = ctx || {};
      let score = 0;
      if (c.ruleHit) score += 70;
      if (c.target && !isSameHost(c.targetHost, c.pageHost) && !sameRegistry(c.targetHost, c.pageHost)) score += 25;
      if (c.jumpPath) score += 40;
      if (/即将(离开|跳转)|正在跳转|跳转中|安全检测|安全提示|继续访问|点击继续|外部链接|外链|不受信任|已离开|will be redirected|redirecting|redirect notice/i.test(c.text || '')) score += 35;
      if (c.hasCountdown) score += 10;
      if ((c.text || '').length > 0 && String(c.text).length < 260) score += 5;
      return score;
    }
    const INTERSTITIAL_THRESHOLD = 60;

    /* ---- 站点规则表（与 jump-hub v1.3.11 保持一致） ---- */
    const S = (name, host, rules) => Object.assign({ name, host }, rules);
    const SITES = [
      S('百度贴吧（安全检测页）', /^jump2?\.bdimg\.com$/, { jump: { path: '/safecheck/index', param: 'url', click: 'a.btn.btn-next[href]' } }),
      S('百度贴吧', /(^|\.)tieba\.baidu\.com$/, { jump: { path: '/mo/q/checkurl', param: 'url', click: '.btns span.j_next' } }),
      S('百度搜索', /(^|\.)baidu\.com$/, { rewrite: { selector: '#content_left > [mu]', attr: 'mu', pick: 'div[has-tts] a[href*="baidu.com/link?url="]' } }),
      S('Bing 搜索', /(^|\.)bing\.com$/, { rewrite: { selector: '#b_results a[target="_blank"][href*="www.bing.com/ck/a"][href*="&u=a1"]', custom: (a) => { const u = safeUrl(a.href); if (!u) return false; const real = normToUrl(tryDecodeBase64(u.searchParams.get('u') || '')); return isHttpUrl(real) ? real : false; } } }),
      S('Google 搜索 / 重定向页', /(^|\.)google\.(com|com?\.[a-z]{2}|co\.[a-z]{2}|[a-z]{2})$/, {
        rewrite: { selector: ['a[jsname][href][data-jsarwt]', 'a[jsname][href][ping]', '[data-rw][data-al]'].join(','), custom: (a) => { a.setAttribute('data-jrwt', '1'); a.removeAttribute('ping'); a.removeAttribute('data-rw'); const m = (a.getAttribute('href') || '').match(/\?(.*)/); if (!m) return false; const u = safeUrl(a.href); const real = normToUrl((u && u.searchParams.get('url')) || ''); return isHttpUrl(real) ? real : false; } },
        jump: { path: '/url', param: 'q' }
      }),
      S('360 搜索', /(^|\.)so\.com$/, { rewrite: { selector: 'a[href*="so.com/link?"][data-mdurl]', attr: 'data-mdurl' } }),
      S('搜狗搜索', /(^|\.)sogou\.com$/, { rewrite: { selector: '.results .vrwrap', from: '[data-url]', attr: 'data-url', pick: 'a[href*="/link?url="]' }, jump: { path: './id=' } }),
      S('知乎 / 知乎专栏', /(^|\.)zhihu\.com$/, { rewrite: { selector: '[href*="link.zhihu.com/?target="]', param: 'target' }, jump: { param: 'target' } }),
      S('掘金', /(^|\.)juejin\.cn$/, { rewrite: { selector: '[href*="link.juejin.cn?target="]', param: 'target' }, jump: { param: 'target' } }),
      S('CSDN', /(^|\.)csdn\.net$/, { rewrite: { selector: '[href*="link.csdn.net?target="]', param: 'target' }, jump: { param: 'target' } }),
      S('GitCode', /(^|\.)gitcode\.(com|net)$/, { rewrite: { selector: '[href*="link.gitcode.com/?target="]', param: 'target' }, jump: { param: 'target' } }),
      S('码云', /(^|\.)gitee\.com$/, { rewrite: { selector: '[href*="/link?target="]', param: 'target' }, jump: { path: '/link', param: 'target' } }),
      S('开源中国', /(^|\.)oschina\.net$/, { rewrite: { selector: '[href*="oschina.net/action/GoToLink?url="]', sep: 'GoToLink?url=' }, jump: { path: '/action/GoToLink', param: 'url' } }),
      S('博客园', /(^|\.)cnblogs\.com$/, { rewrite: { selector: '[href*="link.cnblogs.com/?url="]', param: 'url' } }),
      S('简书', /(^|\.)jianshu\.com$/, { rewrite: { selector: '[href*="links.jianshu.com/go?to="]', sep: 'go?to=' }, jump: { path: '/go-wild', param: 'url' } }),
      S('豆瓣', /(^|\.)douban\.com$/, { jump: { path: '/link2/', param: 'url' } }),
      S('少数派', /(^|\.)sspai\.com$/, { rewrite: { selector: '[href*="sspai.com/link?target="]', param: 'target' }, jump: { path: '/link', param: 'target' } }),
      S('InfoQ', /(^|\.)infoq\.cn$/, { jump: { path: '/link', param: 'target' } }),
      S('51CTO 博客', /(^|\.)51cto\.com$/, { rewrite: { selector: '[href*="51cto.com/transfer?"]', sep: 'transfer?' }, jump: { path: '/transfer' } }),
      S('链滴', /(^|\.)ld246\.com$/, { rewrite: { selector: '[href*="/forward?goto="]', param: 'goto' }, jump: { path: '/forward', param: 'goto', click: '.text a[href]' } }),
      S('LINUX DO', /(^|\.)linux\.do$/, { rewrite: { selector: 'a.external-link-icon, a[rel*="nofollow"]', absorb: true } }),
      S('NodeSeek', /(^|\.)nodeseek\.com$/, { rewrite: { selector: 'a[href^="/jump?to="]', param: 'to' }, jump: { path: '/jump', param: 'to' } }),
      S('NGA 玩家社区', /(^|\.)(nga\.cn|ngabbs\.com)$/, { rewrite: { selector: 'a[target="_blank"][onclick*="showUrlAlert"]', strip: ['onclick', 'onmouseover', 'onmouseout'] } }),
      S('牛客网', /(^|\.)nowcoder\.com$/, { rewrite: { selector: ['[href*="gw-c.nowcoder.com/api/sparta/jump/link?link="]', '[href*="hd.nowcoder.com/link.html?target="]'].join(',') }, jump: {} }),
      S('酷安', /(^|\.)coolapk\.com$/, { jump: { path: '/link', param: 'url' } }),
      S('力扣', /(^|\.)leetcode\.(cn|com)$/, { rewrite: { selector: '[href*="/link/?target="]', param: 'target' }, jump: { path: '/link/', param: 'target' } }),
      S('Steam 社区', /(^|\.)steamcommunity\.com$/, { jump: { path: '/linkfilter/', param: 'u' } }),
      S('哔哩哔哩游戏 WIKI', /(^|\.)game\.bilibili\.com$/, { jump: { path: '/linkfilter/', param: 'url' } }),
      S('ACG 盒子', /(^|\.)acgbox\.link$/, { rewrite: { selector: 'a[href*="/go/?url"]', param: 'url' }, jump: { path: '/go/', click: 'a.loading-btn' } }),
      S('书签地球', /(^|\.)bookmarkearth\.cn$/, { rewrite: { selector: 'a[href*="/view/"][data-ext]', attr: 'data-ext' }, jump: { path: /^\/view\//, click: '.jump-target-url', custom: () => { const el = qs('.jump-target-url'); const u = el && el.getAttribute('data-url'); return isHttpUrl(u) ? u : false; } } }),
      S('花瓣网', /(^|\.)huaban\.com$/, { jump: { path: '/go', click: '.wrapper button.ant-btn' } }),
      S('爱发电', /(^|\.)afdian\.(com|net)$/, { rewrite: { selector: '[href*="afdian.com/link?target="]', param: 'target' }, jump: { path: '/link', param: 'target' } }),
      S('pixiv', /(^|\.)pixiv\.net$/, { rewrite: { selector: '[href*="/jump.php?"]', sep: '?' }, jump: { path: '/jump.php', sep: '?', click: 'a[href]' } }),
      S('腾讯云开发者社区', /(^|\.)cloud\.tencent\.com$/, { rewrite: { selector: '[href*="/developer/tools/blog-entry?target="]', param: 'target' }, jump: { path: '/developer/tools/blog-entry', param: 'target' } }),
      S('腾讯兔小巢', /^(txc|support)\.qq\.com$/, { rewrite: { selector: 'a[href*="/link-jump?jump="]', param: 'jump' }, jump: { path: '/link-jump', param: 'jump' } }),
      S('语雀', /(^|\.)yuque\.com$/, { jump: { path: '/r/goto', param: 'url' } }),
      S('金山文档', /(^|\.)kdocs\.cn$/, { jump: { path: '/office/link' } }),
      S('腾讯文档', /^docs\.qq\.com$/, { jump: { path: '/scenario/link.html', param: 'url' } }),
      S('石墨文档', /(^|\.)shimo\.im$/, { jump: { path: '/outlink/gray', param: 'url' } }),
      S('微博', /(^|\.)weibo\.(com|cn)$/, { rewrite: { selector: '[href*="weibo.cn/sinaurl?u="]', param: 'u' }, jump: { path: '/sinaurl', param: 'u' } }),
      S('微博短链接', /(^|\.)t\.cn$/, { jump: { click: '.open-url a', custom: () => { const el = qs('#textline'); const t = el && el.innerText ? el.innerText.trim() : ''; return isHttpUrl(t) ? t : false; } } }),
      S('微信', /(^|\.)weixin110\.qq\.com$/, { jump: { path: '/cgi-bin/mmspamsupport-bin/newredirectconfirmcgi', click: 'a.weui-btn.weui-btn_default', custom: () => { const el = qs('.weui-msg p.weui-msg__desc'); const t = el && el.textContent ? el.textContent.trim() : ''; return isHttpUrl(t) ? t : false; } } }),
      S('微信开放社区', /(^|\.)developers\.weixin\.qq\.com$/, { rewrite: { selector: '[href*="/community/middlepage/href?href="]', param: 'href' }, jump: { path: '/community/middlepage/href', param: 'href' } }),
      S('QQ 邮箱', /(^|\.)mail\.qq\.com$/, { jump: { path: '/cgi-bin/readtemplate', param: ['gourl', 'url'], click: 'div.c-footer a.c-footer-a1' } }),
      S('PC 版 QQ', /(^|\.)c\.pc\.qq\.com$/, { jump: { path: /^\/[a-z]+\.html$/, param: ['pfurl', 'url'] } }),
      S('Twitter / X', /(^|\.)(twitter|x)\.com$/, { rewrite: { selector: 'a[href*="://t.co/"]', custom: (a) => { const t = String(a.innerText || '').replace(/[\u2026…]/g, '').trim(); return isHttpUrl(t) ? t : false; } } }),
      S('Facebook', /(^|\.)(facebook|fb)\.com$/, { rewrite: { selector: 'a[href*="l.facebook.com/l.php"]', param: 'u' }, jump: { param: 'u' } }),
      S('Instagram', /(^|\.)instagram\.com$/, { rewrite: { selector: '[href*="l.instagram.com/?u="]', param: 'u' }, jump: { param: 'u' } }),
      S('夸克搜索', /(^|\.)s?quark\.cn$/, { jump: { path: '/search', param: 'wd' } }),
      S('YouTube', /(^|\.)youtube\.com$/, { rewrite: { selector: '[href*="youtube.com/redirect?event="]', param: 'q' }, jump: { path: '/redirect', param: 'q' } })
    ];

    /* ---- 主脚本注入的依赖 ---- */
    let deps = null;
    function isPanLink(href) { return !!(deps && typeof deps.isPanHref === 'function' && deps.isPanHref(href)); }
    function optOn(name, def) {
      if (!deps || typeof deps.getSetting !== 'function') return def;
      const v = deps.getSetting(name);
      return v === undefined || v === null ? def : !!v;
    }
    function noteJump(to, why) {
      try { if (deps && typeof deps.onJump === 'function') deps.onJump(to, why); } catch (e) {}
    }

    /* ---- 执行层 ---- */
    const win = (() => {
      try { if (typeof unsafeWindow !== 'undefined' && unsafeWindow) return unsafeWindow; } catch (e) {}
      try { return window; } catch (e) { return {}; }
    })();
    const rawOpen = win.open && win.open.bind(win);

    function currentRule() {
      if (!HOST) return null;
      const hit = SITES.find((s) => s.host.test(HOST));
      if (!hit) return null;
      if (deps && typeof deps.isSiteMuted === 'function' && deps.isSiteMuted(hit.name)) return null;
      return hit;
    }

    function resolveAnchor(a) {
      if (!a || a.tagName !== 'A') return null;
      const href = a.href;
      if (!href || !/^https?:/i.test(href)) return null;
      const rule = currentRule();
      const rw = rule && rule.rewrite;
      if (a.getAttribute('data-jh-to')) {
        const marked = a.getAttribute('data-jh-to');
        if (isHttpUrl(marked) && marked !== href) return { to: marked, rule, why: 'marked' };
      }
      if (rw && rw.absorb) {
        try { if (a.matches(rw.selector)) return { to: resolveTarget(href, location.href) || href, rule, why: 'absorb' }; } catch (e) {}
      }
      const to = resolveTarget(href, location.href);
      if (!to || to === href) return null;
      if (!shouldJump(href, to, location.href)) return null;
      return { to, rule, why: 'resolve' };
    }

    function applyRewrite(rule, node) {
      const rw = rule.rewrite;
      let real = '';
      if (isFn(rw.custom)) {
        const r = rw.custom(node);
        if (isString(r) && isHttpUrl(r)) real = r;
        else if (r === false) return false;
      }
      if (!real && rw.attr) {
        const fromEl = rw.from ? qs(rw.from, node) : node;
        const v = fromEl && fromEl.getAttribute ? fromEl.getAttribute(rw.attr) : '';
        if (isString(v) && v) real = normToUrl(v);
      }
      if (!real && rw.sep) {
        const href = node.href || '';
        if (href.indexOf(rw.sep) >= 0) real = normToUrl(href.split(rw.sep)[1] || '');
      }
      if (!real) {
        const href = node.href || '';
        const u = safeUrl(href);
        const names = rw.param ? [].concat(rw.param) : STRONG_PARAMS;
        if (u) { const hit = pickRedirectParam(u.search, names); if (hit) real = normToUrl(hit.value); }
        if (!real) real = resolveTarget(href, location.href);
      }
      if (!isHttpUrl(real)) return false;
      const targets = rw.pick ? qsa(rw.pick, node) : (node.tagName === 'A' ? [node] : []);
      if (!targets.length) return false;
      let changed = false;
      for (const a of targets) {
        if (!a.tagName || a.tagName !== 'A') continue;
        if (!shouldJump(a.href || '', real, location.href)) continue;
        if (rw.strip) rw.strip.forEach((attr) => a.removeAttribute(attr));
        if (a.getAttribute('data-jh-to') === real) continue;
        a.setAttribute('data-jh', '1');
        a.setAttribute('data-jh-to', real);
        a.href = real;
        changed = true;
      }
      return changed;
    }

    function scan(root) {
      if (!optOn('jumpHub', true)) return 0;
      const rule = currentRule();
      if (!rule || !rule.rewrite) return 0;
      let n = 0;
      for (const node of qsa(rule.rewrite.selector, root || document)) {
        try { if (applyRewrite(rule, node)) n++; } catch (e) {}
      }
      return n;
    }

    /** 通用解析一条链接：只处理跳转壳，不碰网盘链接（网盘带码由主脚本负责） */
    function resolveLink(a) {
      if (!a || a.tagName !== 'A' || a.getAttribute('data-jh-to')) return false;
      const href = a.href || '';
      if (!/^https?:/i.test(href)) return false;
      if (isPanLink(href)) return false;
      const u = safeUrl(href);
      if (!u) return false;
      const jumpPage = isJumpPath(u.pathname);
      let to = '';
      if (href.length >= 24 && (href.indexOf('=') >= 0 || jumpPage)) {
        const real = resolveTarget(href, location.href);
        if (real && real !== href && shouldJump(href, real, location.href)) to = real;
      }
      if (!to && jumpPage) {
        const txt = String(a.textContent || '').trim();
        if (txt.length >= 11 && txt.length <= 200 && isHttpUrl(txt)) {
          const cand = normToUrl(txt);
          if (isHttpUrl(cand) && shouldJump(href, cand, location.href)) to = cand;
        }
      }
      if (!to) return false;
      if (to === a.getAttribute('data-jh-to')) return false;
      a.setAttribute('data-jh', '1');
      a.setAttribute('data-jh-to', to);
      a.href = to;
      return true;
    }

    function schedule(fn) {
      const doc = document;
      const run = () => { if (document !== doc) return; fn(); };
      try { if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 500 }); else setTimeout(run, 32); }
      catch (e) { setTimeout(run, 32); }
    }

    function deepScan() {
      if (!optOn('jumpHub', true)) return;
      let list;
      try { list = Array.prototype.slice.call(document.links || []); } catch (e) { return; }
      if (list.length > 2000) list = list.slice(0, 2000);
      let i = 0, n = 0;
      const step = () => {
        const end = Math.min(i + 60, list.length);
        for (; i < end; i++) { try { if (resolveLink(list[i])) n++; } catch (e) {} }
        if (i < list.length) schedule(step);
        else if (n) jlog(`深度预解析完成，改写 ${n} 条链接`);
      };
      schedule(step);
    }

    function anchorFromEvent(e) {
      try {
        if (isFn(e.composedPath)) {
          for (const n of e.composedPath()) if (n && n.tagName === 'A' && n.href) return n;
        }
      } catch (err) {}
      let el = e.target;
      while (el && el.tagName !== 'A') el = el.parentElement;
      return el && el.tagName === 'A' ? el : null;
    }

    function openInNewTab(to) {
      try {
        const a = document.createElement('a');
        a.href = to; a.target = '_blank'; a.rel = 'noopener';
        a.setAttribute('data-jh-bypass', '1');
        a.style.display = 'none';
        (document.body || document.documentElement).appendChild(a);
        a.click();
        if (a.parentNode) a.parentNode.removeChild(a);
        return true;
      } catch (e) { return false; }
    }

    function navigate(to, newTab) {
      if (newTab) {
        try { const w = rawOpen ? rawOpen(to, '_blank') : win.open(to, '_blank'); if (w) return; } catch (e) {}
        if (openInNewTab(to)) return;
      }
      try { location.assign(to); } catch (e) { win.location.href = to; }
    }

    function onClick(e) {
      if (!optOn('jumpHub', true)) return;
      if (typeof e.button === 'number' && e.button !== 0) return;
      const a = anchorFromEvent(e);
      if (!a) return;
      if (a.getAttribute('data-jh-bypass') === '1') return;
      // 网盘链接交给主脚本的点击带码逻辑，避免重复开标签
      if (isPanLink(a.href)) return;
      const hit = resolveAnchor(a);
      let to = hit ? hit.to : '';
      let why = hit ? hit.why : '';
      if (!to && optOn('jumpGuard', true) && a.getAttribute('data-jh') === '1') {
        const marked = a.getAttribute('data-jh-to');
        to = isHttpUrl(marked) ? marked : a.href;
        why = 'takeover';
      }
      if (!to) return;
      const newTab = optOn('jumpNewTab', true) || e.ctrlKey || e.metaKey || e.shiftKey || (a.target && a.target !== '_self');
      e.preventDefault();
      e.stopPropagation();
      noteJump(to, why);
      navigate(to, newTab);
    }

    function hookOpen() {
      if (!optOn('jumpHub', true) || !optOn('jumpGuard', true) || !win || !isFn(win.open)) return;
      if (win.__jhOpenHooked) return;
      const original = win.open;
      const wrapped = function (url, target, features) {
        try {
          if (optOn('jumpHub', true) && isString(url)) {
            if (isPanLink(url)) return original.call(this, url, target, features);
            const to = resolveTarget(url, location.href);
            if (to && to !== url && shouldJump(url, to, location.href)) {
              noteJump(to, 'window.open');
              return original.call(this, to, target, features);
            }
          }
        } catch (e) {}
        return original.call(this, url, target, features);
      };
      try { Object.defineProperty(wrapped, 'name', { value: 'open' }); Object.defineProperty(wrapped, 'toString', { value: () => original.toString() }); } catch (e) {}
      try { win.open = wrapped; win.__jhOpenHooked = true; } catch (e) {}
    }

    function pageText() {
      try { const body = document.body; return body ? String(body.innerText || body.textContent || '').slice(0, 1200) : ''; } catch (e) { return ''; }
    }

    function tryAutoJump() {
      if (!optOn('jumpHub', true) || !optOn('jumpAutoJump', true)) return;
      const here = location.href;
      const rule = currentRule();
      if (rule && rule.jump) {
        const j = rule.jump;
        let matched = false;
        if (j.path) matched = j.path instanceof RegExp ? j.path.test(location.pathname) : location.pathname.indexOf(j.path) >= 0;
        else matched = true;
        if (matched) {
          let target = '';
          if (isFn(j.custom)) { const r = j.custom(); if (isString(r) && isHttpUrl(r)) target = r; }
          if (!target && j.attr) { const el = j.from ? qs(j.from) : document.body; const v = el && el.getAttribute ? el.getAttribute(j.attr) : ''; if (isHttpUrl(v)) target = normToUrl(v); }
          if (!target && j.sep) { const part = here.split(j.sep)[1]; if (part) target = normToUrl(part); }
          if (!target && j.param) { const u = safeUrl(here); const hit = u && pickRedirectParam(u.search, [].concat(j.param)); if (hit) target = normToUrl(hit.value); }
          if (!target) target = resolveTarget(here, here);
          if (target && isHttpUrl(target) && target !== here && !isSameHost(hostOf(target), HOST)) {
            if (j.click) { const btn = qs(j.click); if (btn) { noteJump(target, '规则点击'); try { btn.click(); } catch (e) { navigate(target, false); } return; } }
            noteJump(target, '规则自跳');
            navigate(target, false);
            return;
          }
        }
      }
      const text = pageText();
      const target = resolveTarget(here, here);
      const u = safeUrl(here);
      const score = scoreInterstitial({
        ruleHit: false, target: target && target !== here ? target : '',
        targetHost: target && target !== here ? hostOf(target) : '', pageHost: HOST,
        jumpPath: !!u && isJumpPath(u.pathname), text,
        hasCountdown: /\b\d+\s*(?:秒|s)\s*(?:后|之后)?\s*(?:自动)?(?:跳转|离开)/i.test(text) || /setTimeout|countdown/i.test(text.slice(0, 200))
      });
      if (score >= INTERSTITIAL_THRESHOLD && target && target !== here && !isSameHost(hostOf(target), HOST) && !sameRegistry(hostOf(target), HOST)) {
        noteJump(target, '评分 ' + score);
        navigate(target, false);
      }
    }
    function hostOf(u) { const x = safeUrl(u); return x ? x.hostname : String(u).slice(0, 40); }

    /* ---- 编排：增量扫描 ---- */
    let observer = null;
    const pendingRoots = [];
    let pendingSet = null;
    function queueNode(node) {
      if (!node || node.nodeType !== 1) return;
      if (!pendingSet) pendingSet = new Set();
      if (pendingSet.has(node)) return;
      pendingSet.add(node); pendingRoots.push(node);
    }
    function scanRoot(root) {
      if (!optOn('jumpHub', true) || !root) return 0;
      let n = 0;
      const links = [];
      try {
        if (root.tagName === 'A' && root.href) links.push(root);
        const inner = root.querySelectorAll ? root.querySelectorAll('a[href]') : [];
        for (const a of inner) links.push(a);
      } catch (e) { return 0; }
      for (const a of links) { try { if (resolveLink(a)) n++; } catch (e) {} }
      return n;
    }
    function flushRoots() {
      if (!pendingRoots.length) return;
      const batch = pendingRoots.splice(0, pendingRoots.length);
      pendingSet = null;
      for (const node of batch) {
        if (!node.isConnected) continue;
        if (node.closest && node.closest('[data-jh]') === node) continue;
        scanRoot(node);
      }
    }
    function startObserver() {
      const root = document.documentElement;
      if (!root || observer) return;
      const doc = document;
      let queued = false, lastScanAt = 0;
      const scheduleWork = () => {
        if (queued) return;
        queued = true;
        const delay = Math.max(80, 300 - (Date.now() - lastScanAt));
        setTimeout(() => {
          const run = () => {
            queued = false;
            if (document !== doc) return;
            lastScanAt = Date.now();
            const n = scan(document);
            if (n) jlog('站点规则改写', n);
            flushRoots();
          };
          if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 500 }); else run();
        }, delay);
      };
      observer = new MutationObserver((records) => {
        if (document !== doc) return;
        for (const r of records) {
          if (r.type !== 'childList') continue;
          for (const node of r.addedNodes || []) queueNode(node);
        }
        if (pendingRoots.length) scheduleWork();
      });
      observer.observe(root, { childList: true, subtree: true });
    }

    function init(d) {
      deps = d || {};
      if (!optOn('jumpHub', true)) return;
      document.addEventListener('click', onClick, true);
      hookOpen();
      const boot = () => {
        startObserver();
        scan(document);
        deepScan();
        setTimeout(() => { tryAutoJump(); }, 120);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
      else boot();
      jlog(`v1.3.11 已整合 · 站点规则 ${SITES.length} 条`);
    }

    return {
      init,
      SITES,
      resolveTarget,
      shouldJump,
      getRuleCount: () => SITES.length,
      rescan: () => { scan(document); deepScan(); }
    };
  })();

  /* ------------------------------ 启动 ------------------------------ */

  const HOST_PROVIDER = detectHostProvider(HOST);
  const SKIP_EXTRACTION = !!HOST_PROVIDER || SKIP_HOST_RES.some(function (re) { return re.test(HOST); });
  const EARLY_PWD = readLocationPwd();

  try { initQuarkLoginAutoClose(); } catch (e) {}
  if (IS_BAIDU_PAN && getSetting('baiduVip')) {
    try { initBaiduVip(); } catch (e) {}
  }
  if (HOST_PROVIDER) {
    try { initAutofill(HOST_PROVIDER, EARLY_PWD); } catch (e) {}
  }
  try { initSelectionIdentify(); } catch (e) {}
  try {
    JumpHub.init({
      getSetting: getSetting,
      isPanHref: function (h) { const l = findLinksInText(h, 0); return l.length > 0; },
      isSiteMuted: function (name) { return false; },
      onJump: function (to, why) { bumpJumpStat(); }
    });
  } catch (e) {}

  if (!SKIP_EXTRACTION) {
    if (getSetting('unzipRecord')) {
      try { ensureUi(); } catch (e) {}
      try { initUnzipAutofill(); } catch (e) {}
    }
    try { initClickEnrich(); } catch (e) {}
    try { initTextLinkClick(); } catch (e) {}
    try { scanLocationForLinks(); } catch (e) {}
    try { initSpaWatch(); } catch (e) {}
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { scanDocument(); startObserver(); }, { once: true });
    } else {
      scanDocument();
      startObserver();
    }
  }

  console.log(TAG, 'loaded v' + SCRIPT_VERSION, location.href);
})();
