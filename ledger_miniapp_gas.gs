/**
 * ════════════════════════════════════════════════════════════════════
 * WINNERS 통합가계부 — 미니앱 입력용 GAS 백엔드 (ledger_miniapp_gas.gs)
 * 2026-12-16 · v3 — 지출/학원입금/가계수입 실시간 기록 · 조회 · 취소
 *   v3: 가계수입을 오른쪽 「가계수입 상세」표(AP30:AS200)에 쌓고,
 *       왼쪽 「가계 수입 내역」10~16행은 분류별 SUMIF 합계만 보여주도록 바꿨다.
 *
 *  · 대상 시트: 「통합가계부_분류완성_구글시트」의 이번 달 탭(예: 12월)
 *      - 지출      → '가계 지출 내역' (L=일자, N=분류, P=상세, T=금액, 20행부터)
 *      - 학원입금  → '학원매출 입금표' (신한 AI=일자·AJ=금액·AM=상세 /
 *                                      우리 AK=일자·AL=금액·AN=상세, 30~92행)
 *      - 가계수입  → '가계수입 상세' (AP=일자, AQ=분류, AR=상세, AS=금액, 30~200행)
 *                    왼쪽 '가계 수입 내역'(10~16행)은 분류별 SUMIF 합계 줄이라 읽기만 한다.
 *      - 위 표들의 소계·합계·분류별 합계 수식은 건드리지 않고 값만 넣는다.
 *
 *  설치 (한 번만, 약 3분)
 *   1) 통합가계부_분류완성_구글시트를 연다
 *   2) [확장 프로그램] → [Apps Script]  (이 시트에 붙은 스크립트가 된다)
 *   3) 기본 Code.gs 내용을 모두 지우고 이 파일 내용을 그대로 붙여넣고 저장
 *      (파일 이름은 아무거나, 예: ledger_miniapp)
 *   4) [배포] → [새 배포] → 유형 [웹 앱]
 *        · 설명: 가계부 미니앱
 *        · 다음 사용자로 실행: 나
 *        · 액세스 권한: 모든 사용자
 *      → [배포] → 권한 승인(처음 한 번) → 웹 앱 URL(.../exec) 복사
 *   5) 그 URL을 가계부 미니앱 화면의 ⚙ 설정에 붙여넣고 [연결 확인]
 *
 *  · 다른 시트에 따로 스크립트를 만들어 붙였다면(시트에 붙지 않은 프로젝트),
 *    스크립트 속성 SS_ID 에 그 시트 ID를 넣어 주면 된다.
 *  · 스크립트 속성 TOKEN 을 넣으면 그 값을 아는 호출만 기록할 수 있다(선택).
 * ════════════════════════════════════════════════════════════════════
 */

var LM = {
  VERSION: '2026-12-16.v3',
  PROP_SS: 'SS_ID',
  PROP_TOKEN: 'TOKEN',
  TAB_FALLBACK: '12월',
  EXP_FIRST: 20,  EXP_LAST: 400,      // 가계 지출 내역 본문
  DEP_FIRST: 30,  DEP_LAST: 92,       // 학원매출 입금표 본문 (93행 소계)
  HI_FIRST: 10,   HI_LAST: 16,        // 가계 수입 내역(분류별 합계) 본문 — 읽기 전용
  DET_FIRST: 30,  DET_LAST: 200,      // 가계수입 상세 표 본문 (AP..AS, 29행 머리)
  // 열 번호 (1=A)
  COL_EXP_DATE: 12,  COL_EXP_CAT: 14,  COL_EXP_DETAIL: 16,  COL_EXP_AMT: 20,   // L N P T
  COL_DEP_SH_DATE: 35, COL_DEP_SH_AMT: 36, COL_DEP_SH_DETAIL: 39,               // AI AJ AM
  COL_DEP_WR_DATE: 37, COL_DEP_WR_AMT: 38, COL_DEP_WR_DETAIL: 40,               // AK AL AN
  COL_HI_DATE: 12, COL_HI_CAT: 14, COL_HI_DETAIL: 16, COL_HI_AMT: 19,           // L N P S
  COL_DET_DATE: 42, COL_DET_CAT: 43, COL_DET_DETAIL: 44, COL_DET_AMT: 45,       // AP AQ AR AS
  KIND_EXPENSE: 'expense',
  KIND_INCOME: 'income',
  KIND_HOUSEHOLD: 'household'
};

/* ───────────── 진입점 ───────────── */

function doGet(e) {
  var p = (e && e.parameter) || {};
  return handle_(p.action || 'ping', p, null);
}

function doPost(e) {
  var body = null;
  try {
    if (e && e.postData && e.postData.contents) body = JSON.parse(e.postData.contents);
  } catch (err) { body = null; }
  if (!body && e && e.parameter) body = e.parameter;
  var action = (body && body.action) || (e && e.parameter && e.parameter.action) || 'ping';
  return handle_(action, e && e.parameter, body);
}

function handle_(action, query, body) {
  var p = {};
  if (query) for (var k in query) p[k] = query[k];
  if (body) for (var k2 in body) p[k2] = body[k2];
  try {
    if (!tokenOk_(p)) return out_({ ok: false, error: 'BAD_TOKEN', message: '접근 토큰이 맞지 않습니다.' });
    var isWrite = (action === 'expense' || action === 'income' || action === 'household' || action === 'undo');
    var sh = sheetFor_(p.month, isWrite);
    if (action === 'ping' || action === 'config') return out_(ping_(sh));
    if (action === 'data') return out_(data_(sh));
    if (action === 'expense') return out_(withLock_(function () { return addExpense_(sh, p); }));
    if (action === 'income') return out_(withLock_(function () { return addIncome_(sh, p); }));
    if (action === 'household') return out_(withLock_(function () { return addHousehold_(sh, p); }));
    if (action === 'undo') return out_(withLock_(function () { return undo_(sh, p); }));
    return out_({ ok: false, error: 'UNKNOWN_ACTION', message: '알 수 없는 요청입니다: ' + action });
  } catch (err) {
    return out_({ ok: false, error: 'EXCEPTION', message: String((err && err.message) || err) });
  }
}

/* ───────────── 기본 ───────────── */

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function prop_(k) {
  try { return PropertiesService.getScriptProperties().getProperty(k) || ''; } catch (e) { return ''; }
}

function ss_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (ss) return ss;
  var id = prop_(LM.PROP_SS);
  if (!id) throw new Error('이 스크립트가 시트에 붙어 있지 않습니다. 시트의 [확장 프로그램] → [Apps Script]로 열거나, 스크립트 속성 ' + LM.PROP_SS + '에 시트 ID를 넣어 주세요.');
  return SpreadsheetApp.openById(id);
}

function tokenOk_(p) {
  var t = prop_(LM.PROP_TOKEN);
  if (!t) return true;
  return String(p.token || '') === t;
}

function sheetFor_(month, strict) {
  var ss = ss_();
  var m = parseInt(month, 10);
  if (m) {
    var want = m + '월';
    var hit = ss.getSheetByName(want);
    if (hit) return hit;
    // 기록할 때는 그 달 탭이 없으면 다른 달에 넣지 않고 멈춘다
    if (strict) throw new Error(want + ' 탭이 시트에 없습니다. 시트에 ' + want + ' 탭을 먼저 만들고, 그 탭에도 같은 표 머리를 놓아 주세요.');
  }
  var fb = ss.getSheetByName(LM.TAB_FALLBACK);
  if (fb) return fb;
  var all = ss.getSheets();
  return all[all.length - 1];
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (e) { /* 잠금 실패해도 진행 */ }
  try { return fn(); } finally { try { lock.releaseLock(); } catch (e2) {} }
}

function nowStr_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
}

function num_(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Math.round(v);
  var s = String(v).replace(/[^0-9.\-]/g, '');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : Math.round(n);
}

function dayNum_(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  var n = parseInt(String(v).replace(/[^0-9]/g, ''), 10);
  return isNaN(n) ? null : n;
}

function blank_(v) { return v === '' || v === null || v === undefined; }

/* ───────────── 표 구조 확인 ───────────── */

function layout_(sh) {
  var head = sh.getRange(19, 1, 1, 21).getValues()[0]; // 19행: 일자/분류/상세/금액
  var dep = sh.getRange(29, 35, 1, 6).getValues()[0];   // 29행: 신한/금액/우리/금액/상세/상세
  var hi = sh.getRange(9, 12, 1, 8).getValues()[0];     // 9행 L..S: 일자/분류/상세/금액
  var got = {
    expDate: String(head[LM.COL_EXP_DATE - 1] || '').trim(),
    expCat: String(head[LM.COL_EXP_CAT - 1] || '').trim(),
    expDetail: String(head[LM.COL_EXP_DETAIL - 1] || '').trim(),
    expAmt: String(head[LM.COL_EXP_AMT - 1] || '').trim(),
    shBank: String(dep[0] || '').trim(),
    wrBank: String(dep[2] || '').trim(),
    hiDate: String(hi[LM.COL_HI_DATE - 12] || '').trim(),
    hiCat: String(hi[LM.COL_HI_CAT - 12] || '').trim(),
    hiDetail: String(hi[LM.COL_HI_DETAIL - 12] || '').trim(),
    hiAmt: String(hi[LM.COL_HI_AMT - 12] || '').trim()
  };
  var problems = [];
  if (got.expDate !== '일자') problems.push('L19(일자)=' + got.expDate);
  if (got.expCat !== '분류') problems.push('N19(분류)=' + got.expCat);
  if (got.expDetail !== '상세') problems.push('P19(상세)=' + got.expDetail);
  if (got.expAmt !== '금액') problems.push('T19(금액)=' + got.expAmt);
  if (got.shBank !== '신한') problems.push('AI29(신한)=' + got.shBank);
  if (got.wrBank !== '우리') problems.push('AK29(우리)=' + got.wrBank);
  if (got.hiDate !== '일자') problems.push('L9(일자)=' + got.hiDate);
  if (got.hiCat !== '분류') problems.push('N9(분류)=' + got.hiCat);
  if (got.hiDetail !== '상세') problems.push('P9(상세)=' + got.hiDetail);
  if (got.hiAmt !== '금액') problems.push('S9(금액)=' + got.hiAmt);
  return { ok: problems.length === 0, problems: problems };
}

// 가계수입 상세 표(AP29:AS29 머리) 구조 확인 — 이 표가 없으면 가계수입만 기록할 수 없다.
function detailLayout_(sh) {
  var head = sh.getRange(29, LM.COL_DET_DATE, 1, 4).getValues()[0]; // AP..AS
  var got = [
    String(head[0] || '').trim(), String(head[1] || '').trim(),
    String(head[2] || '').trim(), String(head[3] || '').trim()
  ];
  var want = ['일자', '분류', '상세', '금액'];
  var problems = [];
  for (var i = 0; i < 4; i++) {
    if (got[i] !== want[i]) problems.push('AP29~AS29 중 ' + (i + 1) + '번째=' + got[i]);
  }
  return { ok: problems.length === 0, problems: problems };
}

/* ───────────── 빈 행 찾기 ───────────── */

function nextExpenseRow_(sh) {
  var n = LM.EXP_LAST - LM.EXP_FIRST + 1;
  var v = sh.getRange(LM.EXP_FIRST, 12, n, 9).getValues(); // L..T
  for (var i = 0; i < v.length; i++) {
    if (blank_(v[i][0]) && blank_(v[i][2]) && blank_(v[i][4]) && blank_(v[i][8])) return LM.EXP_FIRST + i;
  }
  return 0;
}

function nextDetailRow_(sh) {
  var n = LM.DET_LAST - LM.DET_FIRST + 1;
  var v = sh.getRange(LM.DET_FIRST, LM.COL_DET_DATE, n, 4).getValues(); // AP..AS
  for (var i = 0; i < v.length; i++) {
    if (blank_(v[i][0]) && blank_(v[i][1]) && blank_(v[i][2]) && blank_(v[i][3])) return LM.DET_FIRST + i;
  }
  return 0;
}

function nextDepositRow_(sh, bank) {
  var n = LM.DEP_LAST - LM.DEP_FIRST + 1;
  var v = sh.getRange(LM.DEP_FIRST, 35, n, 6).getValues(); // AI..AN
  var isSh = bank === '신한';
  for (var i = 0; i < v.length; i++) {
    var dateCell = isSh ? v[i][0] : v[i][2];
    var amtCell = isSh ? v[i][1] : v[i][3];
    var detCell = isSh ? v[i][4] : v[i][5];
    var freeLabel = blank_(dateCell) || String(dateCell).trim() === '일자';
    // 그 은행 칸(일자·금액·상세)이 통째로 비어 있을 때만 쓴다 — 남의 메모를 덮지 않도록
    if (blank_(amtCell) && blank_(detCell) && freeLabel) return LM.DEP_FIRST + i;
  }
  return 0;
}

/* ───────────── 읽기 ───────────── */

function ping_(sh) {
  var lay = layout_(sh);
  var det = detailLayout_(sh);
  return {
    ok: true, version: LM.VERSION, time: nowStr_(),
    sheet: sh.getParent ? sh.getParent().getName() : '',
    tab: sh.getName(), layout_ok: lay.ok, layout_problems: lay.problems,
    detail_ok: det.ok, detail_problems: det.problems,
    free: {
      expense: nextExpenseRow_(sh),
      shinhan: nextDepositRow_(sh, '신한'),
      woori: nextDepositRow_(sh, '우리'),
      household: det.ok ? nextDetailRow_(sh) : 0
    }
  };
}

function data_(sh) {
  var lay = layout_(sh);
  if (!lay.ok) {
    return { ok: false, error: 'LAYOUT', message: '시트 표 구조가 예상과 다릅니다: ' + lay.problems.join(', '), tab: sh.getName() };
  }

  // 분류별 합계 (AC9:AG15)
  var catRows = sh.getRange(9, 29, 7, 5).getValues();
  var cats = [];
  for (var i = 0; i < catRows.length; i++) {
    var name = String(catRows[i][0] || '').trim();
    if (!name) continue;
    cats.push({ name: name, amount: num_(catRows[i][1]) });
  }

  // 지출 내역 최근 8건
  var expN = LM.EXP_LAST - LM.EXP_FIRST + 1;
  var exp = sh.getRange(LM.EXP_FIRST, 12, expN, 9).getValues();
  var recentExp = [];
  for (var r = exp.length - 1; r >= 0 && recentExp.length < 8; r--) {
    var d = dayNum_(exp[r][0]), cat = String(exp[r][2] || '').trim(), det = String(exp[r][4] || '').trim(), amt = num_(exp[r][8]);
    if (!amt && !det) continue;
    recentExp.push({ kind: 'expense', row: LM.EXP_FIRST + r, day: d, category: cat, detail: det, amount: amt });
  }

  // 입금 내역 최근 8건 (신한·우리 합쳐서 행 역순)
  var dep = sh.getRange(LM.DEP_FIRST - 1, 35, LM.DEP_LAST - LM.DEP_FIRST + 2, 6).getValues(); // 29행 헤더 ~ 92행
  var recentInc = [];
  for (var r2 = dep.length - 1; r2 >= 1 && recentInc.length < 8; r2--) {
    var row = 29 + r2;
    var shDate = dayNum_(dep[r2][0]), shAmt = num_(dep[r2][1]), shDet = String(dep[r2][4] || '').trim();
    var wrDate = dayNum_(dep[r2][2]), wrAmt = num_(dep[r2][3]), wrDet = String(dep[r2][5] || '').trim();
    if (shAmt) recentInc.push(incomeEntry_('신한', row, shDate, shDet, shAmt));
    if (recentInc.length >= 8) break;
    if (wrAmt) recentInc.push(incomeEntry_('우리', row, wrDate, wrDet, wrAmt));
  }

  // 가계수입 — 왼쪽「가계 수입 내역」10~16행은 분류별 SUMIF 합계줄(읽기만)
  var hiN = LM.HI_LAST - LM.HI_FIRST + 1;
  var hiRows = sh.getRange(LM.HI_FIRST, LM.COL_HI_DATE, hiN, LM.COL_HI_AMT - LM.COL_HI_DATE + 1).getValues();
  var homeCats = [];
  for (var c2 = 0; c2 < hiRows.length; c2++) {
    var cName = String(hiRows[c2][2] || '').trim();    // N 분류
    var cDet0 = String(hiRows[c2][4] || '').trim();    // P 상세
    var cAmt = num_(hiRows[c2][7]);                    // S 금액
    if (!cName && !cDet0) continue;
    homeCats.push({ name: cName || cDet0, amount: cAmt });
  }

  // 가계수입 상세 내역 최근 8건 (AP..AS, 30~200행)
  var det = detailLayout_(sh);
  var recentHome = [];
  if (det.ok) {
    var dN = LM.DET_LAST - LM.DET_FIRST + 1;
    var dRows = sh.getRange(LM.DET_FIRST, LM.COL_DET_DATE, dN, 4).getValues();
    for (var h = dRows.length - 1; h >= 0 && recentHome.length < 8; h--) {
      var hDay = dayNum_(dRows[h][0]), hCat = String(dRows[h][1] || '').trim();
      var hDet = String(dRows[h][2] || '').trim(), hAmt = num_(dRows[h][3]);
      if (!hAmt) continue;
      recentHome.push({ kind: 'household', row: LM.DET_FIRST + h, day: hDay, category: hCat, detail: hDet, amount: hAmt });
    }
  }

  return {
    ok: true,
    tab: sh.getName(),
    expense_total: num_(sh.getRange('Q5').getValue()),
    income: {
      shinhan: num_(sh.getRange('AJ93').getValue()),
      woori: num_(sh.getRange('AL93').getValue()),
      total: num_(sh.getRange('AJ94').getValue())
    },
    household: {
      total: num_(sh.getRange('Q4').getValue()),
      categories: homeCats,
      detail_ok: det.ok,
      detail_problems: det.problems
    },
    categories: cats,
    recent_expense: recentExp,
    recent_income: recentInc,
    recent_household: recentHome,
    free: {
      expense: nextExpenseRow_(sh),
      shinhan: nextDepositRow_(sh, '신한'),
      woori: nextDepositRow_(sh, '우리'),
      household: det.ok ? nextDetailRow_(sh) : 0
    },
    fetched_at: nowStr_()
  };
}

function incomeEntry_(bank, row, day, detail, amount) {
  var kind = '원비';
  var det = detail || '';
  if (/^기타소득/.test(det)) { kind = '기타소득'; det = det.replace(/^기타소득\s*/, ''); }
  else if (/^원비\s*/.test(det)) { det = det.replace(/^원비\s*/, ''); }
  return { kind: 'income', row: row, bank: bank, kind_label: kind, day: day, detail: det, amount: amount, raw: detail };
}

/* ───────────── 쓰기 ───────────── */

function addExpense_(sh, p) {
  var lay = layout_(sh);
  if (!lay.ok) return { ok: false, error: 'LAYOUT', message: '시트 표 구조가 예상과 다릅니다: ' + lay.problems.join(', ') };

  var day = dayNum_(p.day);
  var cat = String(p.category || '').trim();
  var det = String(p.detail || '').trim();
  var amt = num_(p.amount);
  if (!day) return { ok: false, error: 'BAD_DAY', message: '날짜(일)가 없습니다.' };
  if (!cat) return { ok: false, error: 'BAD_CATEGORY', message: '분류를 골라 주세요.' };
  if (!det) return { ok: false, error: 'BAD_DETAIL', message: '내역을 적어 주세요.' };
  if (!(amt > 0)) return { ok: false, error: 'BAD_AMOUNT', message: '금액이 0입니다.' };

  var row = nextExpenseRow_(sh);
  if (!row) return { ok: false, error: 'NO_SPACE', message: '지출 표(' + LM.EXP_FIRST + '~' + LM.EXP_LAST + '행)에 빈 줄이 없습니다.' };

  sh.getRange(row, LM.COL_EXP_DATE).setValue(day);
  sh.getRange(row, LM.COL_EXP_CAT).setValue(cat);
  sh.getRange(row, LM.COL_EXP_DETAIL).setValue(det);
  sh.getRange(row, LM.COL_EXP_AMT).setValue(amt);
  SpreadsheetApp.flush();

  return { ok: true, row: row, entry: { kind: 'expense', row: row, day: day, category: cat, detail: det, amount: amt } };
}

function addIncome_(sh, p) {
  var lay = layout_(sh);
  if (!lay.ok) return { ok: false, error: 'LAYOUT', message: '시트 표 구조가 예상과 다릅니다: ' + lay.problems.join(', ') };

  var day = dayNum_(p.day);
  var bank = String(p.bank || '').trim();
  var kind = String(p.kind_label || p.kind || '').trim();
  var det = String(p.detail || '').trim();
  var amt = num_(p.amount);
  if (bank !== '신한' && bank !== '우리') return { ok: false, error: 'BAD_BANK', message: '은행은 신한 또는 우리만 됩니다.' };
  if (!day) return { ok: false, error: 'BAD_DAY', message: '날짜(일)가 없습니다.' };
  if (!(amt > 0)) return { ok: false, error: 'BAD_AMOUNT', message: '금액이 0입니다.' };
  if (kind !== '원비' && kind !== '기타소득') return { ok: false, error: 'BAD_KIND', message: '구분은 원비 또는 기타소득입니다.' };
  if (!det) det = kind;

  var row = nextDepositRow_(sh, bank);
  if (!row) return { ok: false, error: 'NO_SPACE', message: '입금 표(' + LM.DEP_FIRST + '~' + LM.DEP_LAST + '행)에 빈 줄이 없습니다.' };

  var label = (kind === '원비' ? '원비 ' : '기타소득 ') + det;
  var dateStr = day + '일';
  if (bank === '신한') {
    sh.getRange(row, LM.COL_DEP_SH_DATE).setValue(dateStr);
    sh.getRange(row, LM.COL_DEP_SH_AMT).setValue(amt);
    sh.getRange(row, LM.COL_DEP_SH_DETAIL).setValue(label);
  } else {
    sh.getRange(row, LM.COL_DEP_WR_DATE).setValue(dateStr);
    sh.getRange(row, LM.COL_DEP_WR_AMT).setValue(amt);
    sh.getRange(row, LM.COL_DEP_WR_DETAIL).setValue(label);
  }
  SpreadsheetApp.flush();

  return {
    ok: true, row: row,
    entry: { kind: 'income', row: row, bank: bank, kind_label: kind, day: day, detail: det, amount: amt }
  };
}

function addHousehold_(sh, p) {
  var lay = layout_(sh);
  if (!lay.ok) return { ok: false, error: 'LAYOUT', message: '시트 표 구조가 예상과 다릅니다: ' + lay.problems.join(', ') };
  var det = detailLayout_(sh);
  if (!det.ok) return { ok: false, error: 'NO_DETAIL', message: '오른쪽 「가계수입 상세」표 머리가 없습니다(AP29~AS29 = 일자/분류/상세/금액). 시트에서 이 표를 먼저 만들어 주세요: ' + det.problems.join(', ') };

  var day = dayNum_(p.day);
  var cat = String(p.category || '').trim();
  var detTxt = String(p.detail || '').trim();
  var amt = num_(p.amount);
  if (!day) return { ok: false, error: 'BAD_DAY', message: '날짜(일)가 없습니다.' };
  if (!cat) return { ok: false, error: 'BAD_CATEGORY', message: '분류를 골라 주세요.' };
  if (!detTxt) detTxt = cat;
  if (!(amt > 0)) return { ok: false, error: 'BAD_AMOUNT', message: '금액이 0입니다.' };

  var row = nextDetailRow_(sh);
  if (!row) return { ok: false, error: 'NO_SPACE', message: '가계수입 상세 표(' + LM.DET_FIRST + '~' + LM.DET_LAST + '행)에 빈 줄이 없습니다.' };

  sh.getRange(row, LM.COL_DET_DATE).setValue(day);
  sh.getRange(row, LM.COL_DET_CAT).setValue(cat);
  sh.getRange(row, LM.COL_DET_DETAIL).setValue(detTxt);
  sh.getRange(row, LM.COL_DET_AMT).setValue(amt);
  SpreadsheetApp.flush();

  return { ok: true, row: row, entry: { kind: 'household', row: row, day: day, category: cat, detail: detTxt, amount: amt } };
}

function undo_(sh, p) {
  var kind = String(p.kind || '');
  var row = parseInt(p.row, 10);
  var amt = num_(p.amount);
  if (!row) return { ok: false, error: 'BAD_ROW', message: '지울 행 번호가 없습니다.' };

  if (kind === 'expense') {
    if (row < LM.EXP_FIRST || row > LM.EXP_LAST) return { ok: false, error: 'BAD_ROW', message: '행 범위를 벗어났습니다.' };
    var cur = num_(sh.getRange(row, LM.COL_EXP_AMT).getValue());
    if (amt && cur !== amt) return { ok: false, error: 'MISMATCH', message: '그 행의 금액이 달라 지우지 않았습니다(' + cur + '원).' };
    sh.getRange(row, LM.COL_EXP_DATE).clearContent();
    sh.getRange(row, LM.COL_EXP_CAT).clearContent();
    sh.getRange(row, LM.COL_EXP_DETAIL).clearContent();
    sh.getRange(row, LM.COL_EXP_AMT).clearContent();
  } else if (kind === 'household') {
    if (row < LM.DET_FIRST || row > LM.DET_LAST) return { ok: false, error: 'BAD_ROW', message: '가계수입 상세 표(' + LM.DET_FIRST + '~' + LM.DET_LAST + '행) 범위를 벗어났습니다.' };
    var cur3 = num_(sh.getRange(row, LM.COL_DET_AMT).getValue());
    if (amt && cur3 !== amt) return { ok: false, error: 'MISMATCH', message: '그 행의 금액이 달라 지우지 않았습니다(' + cur3 + '원).' };
    sh.getRange(row, LM.COL_DET_DATE).clearContent();
    sh.getRange(row, LM.COL_DET_CAT).clearContent();
    sh.getRange(row, LM.COL_DET_DETAIL).clearContent();
    sh.getRange(row, LM.COL_DET_AMT).clearContent();
  } else if (kind === 'income') {
    if (row < LM.DEP_FIRST || row > LM.DEP_LAST) return { ok: false, error: 'BAD_ROW', message: '행 범위를 벗어났습니다.' };
    var bank = String(p.bank || '신한');
    var col = bank === '신한' ? LM.COL_DEP_SH_AMT : LM.COL_DEP_WR_AMT;
    var cur2 = num_(sh.getRange(row, col).getValue());
    if (amt && cur2 !== amt) return { ok: false, error: 'MISMATCH', message: '그 행의 금액이 달라 지우지 않았습니다(' + cur2 + '원).' };
    if (bank === '신한') {
      sh.getRange(row, LM.COL_DEP_SH_DATE).clearContent();
      sh.getRange(row, LM.COL_DEP_SH_AMT).clearContent();
      sh.getRange(row, LM.COL_DEP_SH_DETAIL).clearContent();
    } else {
      sh.getRange(row, LM.COL_DEP_WR_DATE).clearContent();
      sh.getRange(row, LM.COL_DEP_WR_AMT).clearContent();
      sh.getRange(row, LM.COL_DEP_WR_DETAIL).clearContent();
    }
  } else {
    return { ok: false, error: 'BAD_KIND', message: '종류가 없습니다.' };
  }
  SpreadsheetApp.flush();
  return { ok: true, row: row, cleared: true };
}

/* ───────────── 테스트용 (편집기에서 직접 실행) ───────────── */

function test_ping() {
  Logger.log(JSON.stringify(ping_(sheetFor_(12)), null, 2));
}

function test_data() {
  Logger.log(JSON.stringify(data_(sheetFor_(12)), null, 2));
}
