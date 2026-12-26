/*!
 * alja_guard.js — 알자(alja.kr) 문자 안전 가드 (2026-12-26)
 *
 * 알자 서버·입력창에서 확인된 제약(2026-12-25 dry-run · 2026-12-26 실발송):
 *   1) '%' 문자는 서버가 자동 제거한다.              → '퍼센트' 로 바꾼다.
 *   2) 줄바꿈(\r\n · \n · \r)은 '_n' 으로 치환된다.  → 한 줄로 펼친다(기본: 공백).
 *   3) 입력 상한은 150byte (CP949/EUC-KR 기준: ASCII 1 · 그 외 2). → 넘으면 문장/어절 경계로
 *      '(1/2) …' '(2/2) …' 처럼 나눠 각 통 150byte 이내로 보낸다.
 *   4) 기존 필터 문자 | < > ' "  — 바꾸지 않고 경고(warnings)만 남긴다.
 *
 * 브라우저 <script> · GAS(붙여넣기) · Node(require) 모두에서 그대로 쓴다(ES5).
 * alja_guard.py 와 같은 규칙·같은 결과를 돌려준다(test_alja_guard.py 가 둘을 대조).
 *
 *   AljaGuard.guard(text[, opts])    → { ok, code, inputBytes, sanitized, bytes, maxBytes,
 *                                         split, parts:[{index,total,marker,text,bytes}], texts:[…],
 *                                         changed:{percent,urlPercent,newlines}, warnings:[…] }
 *   AljaGuard.parts(text[, opts])    → ['(1/2) …', '(2/2) …']   (보낼 글 그대로)
 *   AljaGuard.aljaBytes(s)           → byte 수
 *   AljaGuard.sanitize(text[, opts]) → { text, changed, warnings }   (분할 전 한 줄 가공만)
 *   AljaGuard.preflight(text[, opts])→ 화면 점검용 요약
 *
 *   opts = { maxBytes:150, lineSeparator:' ', percentWord:'퍼센트',
 *            markerStyle:'paren'|'plain'|'bracket'|'none' }
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.AljaGuard = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var MAX_BYTES = 150;
  var SMS_BYTES = 80;                 /* 알자 화면 표시용 단문 기준(요금 단문/장문 구분과는 별개) */
  var PERCENT_WORD = '퍼센트';
  var FILTER_CHARS = ['|', '<', '>', "'", '"'];
  var URL_RE = /https?:\/\/[^\s]+/gi;
  var HSPACE_RE = /[ \t\u00a0\u3000]+/g;
  var SENT_END = '.!?';
  var COMMA_END = ',，、;；·';

  function str(s) { return s == null ? '' : String(s); }

  /* ─────────────────────────────────────────── 바이트 계산 */
  function aljaBytes(s) {
    s = str(s);
    var n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) < 128 ? 1 : 2;
    return n;
  }

  /* ─────────────────────────────────────────── 한 줄 펼치기 + % 처리 */
  function decodeUrlPercent(u) {
    if (u.indexOf('%') < 0 && u.indexOf('％') < 0) return { text: u, count: 0 };
    var w = u.replace(/％/g, '%');
    var dec;
    try { dec = decodeURIComponent(w); } catch (e) { return { text: null, count: 0 }; }
    if (/\s/.test(dec) || dec.indexOf('%') >= 0) return { text: null, count: 0 };
    return { text: dec, count: w.split('%').length - 1 };
  }

  function urlSpans(s) {
    var out = [], m, re = new RegExp(URL_RE.source, 'gi');
    while ((m = re.exec(s)) !== null) {
      out.push([m.index, m.index + m[0].length]);
      if (m[0].length === 0) re.lastIndex++;
    }
    return out;
  }

  function insideUrl(spans, pos) {
    for (var i = 0; i < spans.length; i++) {
      if (spans[i][0] < pos && pos < spans[i][1]) return true;
    }
    return false;
  }

  function sanitize(text, opts) {
    opts = opts || {};
    var lineSep = opts.lineSeparator != null ? String(opts.lineSeparator) : ' ';
    var pctWord = opts.percentWord != null ? String(opts.percentWord) : PERCENT_WORD;

    var t = str(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
      .replace(/\u2028/g, '\n').replace(/\u2029/g, '\n');
    var nlCount = t.split('\n').length - 1;
    var rawLines = t.split('\n');
    var lines = [];
    for (var i = 0; i < rawLines.length; i++) {
      var ln = rawLines[i].replace(HSPACE_RE, ' ').replace(/^ +| +$/g, '');
      if (ln) lines.push(ln);
    }
    var s = lines.join(lineSep);
    s = s.replace(HSPACE_RE, ' ').replace(/^ +| +$/g, '');

    /* URL 안의 %XX(인코딩된 한글 등)는 글자로 되돌려 % 없이 쓴다. */
    var urlDecoded = 0, urlFallback = false;
    s = s.replace(URL_RE, function (u) {
      var r = decodeUrlPercent(u);
      if (r.text == null) {
        if (u.indexOf('%') >= 0 || u.indexOf('％') >= 0) urlFallback = true;
        return u;
      }
      urlDecoded += r.count;
      return r.text;
    });

    /* 남은 % · ％ 는 '퍼센트' 로 */
    var pctCount = (s.split('%').length - 1) + (s.split('％').length - 1);
    if (pctCount) s = s.replace(/%|％/g, pctWord);

    s = s.replace(HSPACE_RE, ' ').replace(/^ +| +$/g, '');

    var warnings = [];
    if (urlFallback) warnings.push('URL_PERCENT_FALLBACK');
    for (var f = 0; f < FILTER_CHARS.length; f++) {
      var ch = FILTER_CHARS[f];
      var c = s.split(ch).length - 1;
      if (c) warnings.push('FILTER_CHAR:' + ch + ':' + c);
    }
    var emoji = 0;
    for (var e = 0; e < s.length; e++) {
      var cc = s.charCodeAt(e);
      if (cc >= 0xD800 && cc <= 0xDBFF && e + 1 < s.length) {
        var c2 = s.charCodeAt(e + 1);
        if (c2 >= 0xDC00 && c2 <= 0xDFFF) { emoji++; e++; }
      }
    }
    if (emoji) warnings.push('EMOJI:' + emoji);

    return {
      text: s,
      changed: { percent: pctCount, urlPercent: urlDecoded, newlines: nlCount },
      warnings: warnings
    };
  }

  /* ─────────────────────────────────────────── 분할 */
  function isHigh(c) { return c >= 0xD800 && c <= 0xDBFF; }
  function isLow(c) { return c >= 0xDC00 && c <= 0xDFFF; }

  function boundaryType(s, pos) {
    var prev = s.charAt(pos - 1);
    var next = pos < s.length ? s.charAt(pos) : '';
    if (SENT_END.indexOf(prev) >= 0 && (next === '' || next === ' ')) return 'sentence';
    if (COMMA_END.indexOf(prev) >= 0) return 'comma';
    if (prev === ' ') return 'space';
    return '';
  }

  function splitBodies(s, limit) {
    var bodies = [], rest = s, hardCuts = 0, urlSplit = false;
    while (aljaBytes(rest) > limit) {
      /* 코드포인트 경계 pos[k] 와 누적 바이트 cum[k] (k = 0..m) */
      var pos = [0], cum = [0], i = 0, b = 0, len = rest.length;
      while (i < len) {
        var c = rest.charCodeAt(i), step = 1, bb;
        if (isHigh(c) && i + 1 < len && isLow(rest.charCodeAt(i + 1))) step = 2;
        bb = step === 2 ? 4 : (c < 128 ? 1 : 2);
        i += step; b += bb;
        pos.push(i); cum.push(b);
      }
      var kmax = 0;
      for (var k = 1; k < cum.length; k++) {
        if (cum[k] <= limit) kmax = k; else break;
      }
      if (kmax < 1) kmax = 1;
      var spans = urlSpans(rest);
      var minFill = Math.ceil(limit * 0.35);

      var lastSent = 0, lastSentOk = 0;
      var lastComma = 0, lastCommaOk = 0;
      var lastSpace = 0, lastSpaceOk = 0;
      for (var k2 = 1; k2 <= kmax; k2++) {
        var p = pos[k2];
        if (insideUrl(spans, p)) continue;
        var ty = boundaryType(rest, p);
        if (!ty) continue;
        var ok = cum[k2] >= minFill;
        if (ty === 'sentence') { lastSent = k2; if (ok) lastSentOk = k2; }
        else if (ty === 'comma') { lastComma = k2; if (ok) lastCommaOk = k2; }
        else { lastSpace = k2; if (ok) lastSpaceOk = k2; }
      }

      var kk;
      if (lastSentOk) kk = lastSentOk;
      else if (lastCommaOk) kk = lastCommaOk;
      else if (lastSpaceOk) kk = lastSpaceOk;
      else if (lastSent) kk = lastSent;
      else if (lastComma) kk = lastComma;
      else if (lastSpace) kk = lastSpace;
      else {
        kk = kmax;
        if (insideUrl(spans, pos[kk])) urlSplit = true;
        hardCuts++;
      }

      var cut = pos[kk];
      var piece = rest.slice(0, cut).replace(/ +$/, '');
      if (!piece) {
        cut = pos[Math.min(kmax, pos.length - 1)];
        piece = rest.slice(0, cut);
      }
      bodies.push(piece);
      rest = rest.slice(cut).replace(/^ +/, '');
    }
    if (rest) bodies.push(rest);
    return { bodies: bodies, hardCuts: hardCuts, urlSplit: urlSplit };
  }

  function markerText(i, n, style) {
    style = style || 'paren';
    if (style === 'none' || n <= 1) return '';
    if (style === 'plain') return i + '/' + n + ' ';
    if (style === 'bracket') return '[' + i + '/' + n + '] ';
    return '(' + i + '/' + n + ') ';
  }

  function markerReserve(n, style) {
    return aljaBytes(markerText(n, n, style));
  }

  function splitSanitized(s, maxBytes, markerStyle) {
    var n = 2, bodies = [s], hardCuts = 0, urlSplit = false;
    for (var iter = 0; iter < 20; iter++) {
      var reserve = markerReserve(n, markerStyle);
      var limit = maxBytes - reserve;
      if (limit < 1) limit = maxBytes;
      var r = splitBodies(s, limit);
      bodies = r.bodies;
      hardCuts = r.hardCuts;
      urlSplit = r.urlSplit;
      if (bodies.length <= n) break;
      n = bodies.length;
    }
    var total = bodies.length;
    var parts = [];
    for (var i = 0; i < total; i++) {
      var mk = markerText(i + 1, total, markerStyle);
      var txt = mk + bodies[i];
      parts.push({ index: i + 1, total: total, marker: mk, text: txt, bytes: aljaBytes(txt) });
    }
    return { parts: parts, hardCuts: hardCuts, urlSplit: urlSplit };
  }

  /* ─────────────────────────────────────────── 공개 API */
  function guard(text, opts) {
    opts = opts || {};
    var maxBytes = opts.maxBytes != null ? Number(opts.maxBytes) : MAX_BYTES;
    if (!(maxBytes > 0)) maxBytes = MAX_BYTES;
    var markerStyle = opts.markerStyle != null ? String(opts.markerStyle) : 'paren';

    var san = sanitize(text, opts);
    var s = san.text;
    var b = aljaBytes(s);
    var out = {
      ok: true,
      code: 'OK',
      inputBytes: aljaBytes(text),
      sanitized: s,
      bytes: b,
      maxBytes: maxBytes,
      split: false,
      parts: [],
      texts: [],
      changed: san.changed,
      warnings: san.warnings.slice()
    };
    if (!s) { out.ok = false; out.code = 'EMPTY'; return out; }
    if (b <= maxBytes) {
      out.parts = [{ index: 1, total: 1, marker: '', text: s, bytes: b }];
    } else {
      var sp = splitSanitized(s, maxBytes, markerStyle);
      out.parts = sp.parts;
      out.split = true;
      if (sp.hardCuts) out.warnings.push('HARD_CUT:' + sp.hardCuts);
      if (sp.urlSplit) out.warnings.push('URL_SPLIT');
    }
    for (var i = 0; i < out.parts.length; i++) out.texts.push(out.parts[i].text);
    return out;
  }

  function parts(text, opts) { return guard(text, opts).texts; }

  function preflight(text, opts) {
    var r = guard(text, opts);
    return {
      ok: r.ok, code: r.code, bytes: r.bytes, maxBytes: r.maxBytes,
      partCount: r.parts.length, split: r.split,
      changed: r.changed, warnings: r.warnings.slice(), texts: r.texts.slice()
    };
  }

  return {
    MAX_BYTES: MAX_BYTES,
    SMS_BYTES: SMS_BYTES,
    PERCENT_WORD: PERCENT_WORD,
    FILTER_CHARS: FILTER_CHARS.slice(),
    aljaBytes: aljaBytes,
    sanitize: sanitize,
    guard: guard,
    parts: parts,
    preflight: preflight,
    markerText: markerText
  };
});
