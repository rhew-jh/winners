/**
 * 위너스해법영수학원 — 2026-12-02 개편(2차) 서버 함수
 * 파일명 예: WINNERS_개편_20261202.gs  (기존 WINNERS_수학오답함.gs / WINNERS_정적브리지.gs 와 같은 Apps Script 프로젝트)
 *
 * 무엇을 더하나
 *  1) 하와이매쓰: 날짜 제한 없이 남는 목록(w62HyList2) · 일반 삭제(w62HySkip) · 결석 체크(w62HyAbsent)
 *     + 2026-12-03: 「배부일」(= 풀어야 하는 날짜, PDF 상단 표기)을 함께 내려준다.
 *       · 출제 시트의 「배부일」 열(없으면 「풀어야 하는 날짜」 계열 이름)을 읽어
 *         due(YYYY-MM-DD) · dueLabel(시트에 적힌 그대로, 예: 12/7(월)) · dueSrc(배부일|기준일) 를 준다.
 *       · 열이 아직 없으면 기준일(출력일)로 대신하고 dueSrc='기준일' 로 알린다.
 *       · 목록은 배부일 순으로 정렬하고, 오늘 기준 future(예정)/oldDone(지난 완료) 수를 함께 센다.
 *       · 화면(HTML)이 배부일 <= 오늘만 노출하고, 지난 날짜라도 미기입·미채점은 계속 남긴다.
 *     + 2026-12-04: 문제지마다 단원명(unitName)도 함께 내려준다 — 화면이 「12/7(월) · 6. 다각형」처럼 병기한다.
 *       · 시트에 「단원명」 열이 있으면 그 값, 없으면 문제지명 앞 구간(「6. 다각형 > 진도 01. …」의 「6. 다각형」)을 쓴다.
 *       · 앞 구간이 문제지유형 이름(「큐브보강」)이면 건너뛰고 다음 구간을 쓴다.
 *     + 2026-12-04: 신규 문제지유형 「cube」(AI 큐브보강)도 tbk·chpt·wiz와 똑같이 다룬다.
 *       · 유형으로 거르는 곳이 없다(목록·채점·오답·결석·일반삭제·코멘트·주간·월간·일일 전부 유형과 무관).
 *       · 「문항수」 칸이 비어 있는 새 유형은 출제 줄 수로 문항수를 대신한다.
 *  2) 선생님 코멘트 원터치 태그: 날짜별 누적 저장/조회(w62CommentSave · w62CommentList)
 *     · ② 코멘트 탭과 같은 줄을 쓴다(어디서 쓰든 한 줄에 모인다) — w62WbCommentSave · w62WbCommentList
 *  3) 알자 주 1회 문자: 주간 초안 생성(w62WeeklyDraft) · 승인본 저장(w62WeeklyApprove) · 발송 표시(w62WeeklyMarkSent)
 *     + 2026-12-04 (지희 님 확정): 주간 문자 날짜도 「배부일」(풀어야 하는 날짜) 기준으로 잡는다.
 *       · 출제 시트의 배부일을 문제지(study_card_id)별로 읽어 쓰고, 열이 없거나 칸이 비면 기준일.
 *  4) 알자 월 1회: 하와이매쓰 월간 분석(w62MonthlyBuild) · 학부모용 분석표 URL 발행(w62MonthlyPublish)
 *     + 2026-12-04: 월간 분석의 달 구분·문제지 날짜도 「배부일」 기준(같은 방식으로 기준일 폴백).
 *  5) 매일 누적 저장(w62DailyLog)
 *  6) 교사 편의 (2026-12-04 지희 님 확정)
 *     · 확인 필요 알림: 목록 응답에 needWhy(사유)·needCheck(건수) — 채점 없이 정리/기입완료·미채점/O·X 수 불일치
 *     · 주간 누적 현황판(w62WeekBoard): 반별 × 월~금 완료·미기입·미채점
 *     · 여러 장 한꺼번에 일반 삭제(w62HySkipMany) · 여러 학생 같은 코멘트(w62CommentSaveMany)
 *
 * 붙이는 순서
 *  A. 이 파일을 프로젝트에 새 파일로 추가한다(기존 파일 내용은 건드리지 않는다).
 *  B. WINNERS_정적브리지.gs 의 doPost 허용 함수 목록(화이트리스트)에 아래 이름을 추가한다.
 *       'w62HyList2','w62HySkip','w62HyAbsent','w62HySkipMany','w62CommentSaveMany','w62WeekBoard',
 *       'w62CommentSave','w62CommentList','w62WbCommentSave','w62WbCommentList',
 *       'w62WeeklyDraft','w62WeeklyApprove','w62WeeklyMarkSent',
 *       'w62MonthlyBuild','w62MonthlyPublish','w62DailyLog',
 *       'w62PrintPending','w62PrintClaim','w62PrintDone'   ← 2026-12-05 학원 PC 인쇄 대기열
 *     (목록 변수 이름이 다르면, 기존에 w62HyList 를 넣어 둔 그 배열/객체에 그대로 더하면 된다.)
 *  C. 저장 후 [배포] → [배포 관리] → 새 버전으로 다시 배포한다(웹앱 주소는 그대로).
 *  D. 필요하면 스크립트 속성 W62_UPGRADE_KEY 에 임의의 긴 문자열을 넣는다.
 *     넣으면 아래 모든 함수가 args.key 를 요구한다(넣지 않으면 기존과 같이 핀/토큰 검증만 한다).
 *
 * 안전 원칙
 *  · 이 파일은 새 시트 탭 3개를 필요할 때 만든다( WINNERS_일일누적_v1 · WINNERS_하와이월간분석_v1 · 필요 시 WINNERS_수학코멘트_v1 ).
 *  · 기존 시트의 열 순서는 바꾸지 않는다. 값은 머리글 이름으로 찾아 쓴다.
 *  · 문자를 직접 보내지 않는다. 알자 발송은 지금처럼 화면에서 사람이 한다.
 *
 * 2026-12-12 (지희 님 버그): w62HySkipMany 가 w62HySkip 에 key·pin·admin 을 넘기고,
 *   한 장도 저장하지 못하면 ok:false 로 알린다(화면이 한 장씩 저장하는 길로 물러나게).
 *   ※ 「일반 삭제」는 시트 기록을 남기는 soft delete라, 화면의 [🚫 제외 항목 보기]가 켜진 채로
 *     지우면 새로 불러온 뒤 그 보기로 다시 보인다 — 화면(math-wrong.html) 쪽에서 저장 뒤 보기를 끈다.
 *
 * 2026-12-05 추가 (지희 님 확정 · 속도 개선)
 *  · w62HyList2 가 출제 시트(하와이매쓰_출제_v1)를 해석한 결과를 60초 CacheService 에 기억한다
 *    (w62uHySkeleton_). 출제 시트는 수백 줄(문항 줄 포함)이라 매 호출 다시 읽는 것이 가장 무거웠다.
 *  · 채점 시트(하와이매쓰_채점_v1)는 예전처럼 매 호출 새로 읽는다 — O/X·오답완료·결석 상태는 늘 최신.
 *  · args.nocache=1 이면 출제 캐시를 건너뛴다(화면 [🔄 새로 불러오기]·저장 뒤 새로고침이 이 값을 보낸다).
 *  · CacheService 가 없는 환경(로컬 검증)에서는 그대로 시트를 읽으므로 동작이 같다.
 *
 * 2026-12-05 추가 (지희 님 비서팀 요청 · 학원 PC 인쇄 대기열)
 *  · 학원 PC(D:\수학기출)에는 gog 가 없어 printqueue.py 가 WINNERS_수학인쇄요청_v1 을 읽지 못했다.
 *    PC 가 gog 없이 이 웹앱을 불러 시트를 읽고 상태를 적을 수 있게 세 함수를 더한다.
 *      w62PrintPending(a)  대기(pending) 요청 목록 — { token, limit, stale }
 *      w62PrintClaim(a)    처리 시작 표시(processing) — { token, id, stale }. 다른 PC 가 먼저 잡았으면 claimed:false
 *      w62PrintDone(a)     결과 기록(done|error) — { token, id, state, pdf, note }
 *  · 토큰은 스크립트 속성 W62_PRINT_TOKEN, 없으면 기본값 WPRINT-2026-4c1a(PC 쪽 data/print_queue.json 의 token 과 같게).
 *  · 시트 열(A~N)은 그대로 두고 머리글 이름으로만 찾아 쓴다(요청ID·상태·처리시각·결과PDF·비고).
 *  · 아래 「붙이는 순서 B」 화이트리스트에 이 세 이름도 함께 넣어야 한다.
 *
 * 2026-12-13 추가 (지희 님 측 요청 · 1학기 빈칸책자 「📝 개념 쪽지시험」)
 *  · 새 시트 「빈칸쪽지시험_기록」 한 장을 필요할 때 만들고, 회차별 O/X 채점 기록을 차수별로 쌓는다.
 *    w62BqSave(저장) · w62BqList(조회) · w62BqDelete(삭제) · w62BqSummary(학생별 진도·누적 집계)
 *  · 「붙이는 순서 B」 화이트리스트에 이 네 이름도 넣는다.
 */

var W62U = {
  SS_ID: '1rDuLujrsm6jjZjWQv2CTTqKRUjkvIUe-0jH4rVFvQEg',
  SH_OUT: '하와이매쓰_출제_v1',
  SH_CHK: '하와이매쓰_채점_v1',
  SH_STU: '학생관리',
  SH_CMT: 'WINNERS_수학코멘트_v1',
  SH_DAILY: 'WINNERS_일일누적_v1',
  SH_WEEK: 'WINNERS_원장일괄안내_v1968',
  SH_MONTH: 'WINNERS_하와이월간분석_v1',
  KEY_PROP: 'W62_UPGRADE_KEY',
  DRIVE_FOLDER: 'WINNERS_월간분석',
  /* 「풀어야 하는 날짜」 열 이름 후보 — 앞에서부터 찾는다(2026-12-03 지희 님 지시: 실제 열 이름은 「배부일」). */
  DUE_COLS: ['배부일', '배부 날짜', '배부일자', '풀어야 하는 날짜', '풀어야하는날짜',
             '풀어야 할 날짜', '풀어야할날짜', '풀이예정일', '풀이 예정일', '예정일'],
  /* 「단원명」 열 이름 후보 — 2026-12-04 지희 님 지시(날짜 옆에 단원명 병기).
     지금 출제 시트에는 이 열이 없어 문제지명 앞 구간에서 단원명을 뽑는다.
     나중에 민정 비서 쪽에서 「단원명」 열을 만들면 그 값을 먼저 쓴다(열 추가만으로 반영). */
  UNIT_COLS: ['단원명', '단원 명', '단원']
};

/* ───────────────────────── 공통 ───────────────────────── */
function w62uSs_() {
  try { return SpreadsheetApp.openById(W62U.SS_ID); }
  catch (e) { return SpreadsheetApp.getActive(); }
}
function w62uKeyOk_(a) {
  var want = '';
  try { want = PropertiesService.getScriptProperties().getProperty(W62U.KEY_PROP) || ''; } catch (e) { want = ''; }
  if (!want) return true;
  return String((a && a.key) || '') === want;
}
function w62uSheet_(name, headers) {
  var ss = w62uSs_();
  var sh = ss.getSheetByName(name);
  if (!sh && headers) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  }
  return sh;
}
/* 머리글 + 값 읽기: { sh, hdr, rows } — rows 는 값 배열 그대로 */
function w62uRead_(name, headers) {
  var sh = w62uSheet_(name, headers);
  if (!sh) return { sh: null, hdr: [], rows: [] };
  var lastRow = sh.getLastRow(), lastCol = Math.max(sh.getLastColumn(), (headers || []).length, 1);
  if (lastRow < 1) return { sh: sh, hdr: headers || [], rows: [] };
  var values = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var hdr = (values[0] || []).map(function (x) { return String(x || '').trim(); });
  return { sh: sh, hdr: hdr, rows: values.slice(1) };
}
function w62uIdx_(hdr, name) {
  for (var i = 0; i < hdr.length; i++) if (String(hdr[i]).trim() === name) return i;
  return -1;
}
function w62uCell_(hdr, row, name) {
  var i = w62uIdx_(hdr, name);
  return i < 0 ? '' : row[i];
}
/* 행을 이름→값 으로 */
function w62uObj_(hdr, row) {
  var o = {};
  for (var i = 0; i < hdr.length; i++) if (hdr[i]) o[hdr[i]] = row[i];
  return o;
}
function w62uDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
  var s = String(v || '').trim();
  var m = /^(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/.exec(s);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  return s.slice(0, 10);
}
function w62uToday_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }
function w62uNow_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }
function w62uAddDays_(iso, n) {
  var d = new Date(iso + 'T00:00:00+09:00');
  d.setDate(d.getDate() + n);
  return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd');
}
function w62uWeekday_(iso) {
  var d = new Date(iso + 'T00:00:00+09:00');
  return d.getDay();   /* 0=일 … 5=금 */
}
/* 이번 주 월요일~일요일 (금요일 실행이면 그 주) */
function w62uWeekOf_(iso) {
  var d = new Date(iso + 'T00:00:00+09:00');
  var wd = d.getDay();                 /* 0=일 */
  var back = (wd === 0) ? 6 : (wd - 1);
  var mon = w62uAddDays_(iso, -back);
  return { from: mon, to: w62uAddDays_(mon, 6) };
}
function w62uNorm_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
function w62uOx_(s) {
  return String(s || '').split(',').map(function (x) { return String(x || '').trim().toLowerCase(); })
    .filter(function (x) { return x === 'o' || x === 'x'; });
}

/* ───────────────────────── 「배부일」= 풀어야 하는 날짜 (2026-12-03) ─────────────────────────
   최민정 비서 쪽이 문제지 PDF 상단에 적고 출제 시트에 기록하는 값이다.
   형식이 제각각이라(12/7(월) · 12/7 · 2026-12-07 · 12월 7일 · 날짜셀) 읽어서 YYYY-MM-DD 로 맞춘다.
   연도가 없는 값은 기준일(출제일)의 해를 쓰고, 기준일보다 반년 넘게 앞서면 다음 해로 본다
   (예: 기준일 2026-12-28 · 배부일 1/4 → 2027-01-04). */
function w62uDueIso_(v, baseIso) {
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
  var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  var m = /^(\d{4})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})/.exec(s);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  var mo = 0, da = 0, md = /^(\d{1,2})\s*[.\-\/]\s*(\d{1,2})/.exec(s);
  if (md) { mo = parseInt(md[1], 10); da = parseInt(md[2], 10); }
  if (!mo) {
    var kr = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s);
    if (kr) { mo = parseInt(kr[1], 10); da = parseInt(kr[2], 10); }
  }
  if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
    var base = w62uDate_(baseIso || w62uToday_());
    var y = Number(String(base).slice(0, 4)) || Number(String(w62uToday_()).slice(0, 4));
    var iso = y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + da).slice(-2);
    if (base && iso < w62uAddDays_(base, -180)) iso = (y + 1) + '-' + ('0' + mo).slice(-2) + '-' + ('0' + da).slice(-2);
    return iso;
  }
  var d = new Date(s);
  if (!isNaN(d.getTime())) return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd');
  return '';
}
/* 출제 시트 머리글에서 「배부일」 열을 찾는다: 없으면 -1 */
function w62uDueIdx_(hdr) {
  for (var i = 0; i < W62U.DUE_COLS.length; i++) {
    var idx = w62uIdx_(hdr, W62U.DUE_COLS[i]);
    if (idx >= 0) return { idx: idx, name: W62U.DUE_COLS[i] };
  }
  return null;
}
/* 한 행의 배부일: { iso, label(시트에 적힌 그대로), src('배부일'|'기준일'), col(찾은 열 이름) } */
function w62uDueInfo_(hdr, row, baseIso) {
  var base = w62uDate_(baseIso || w62uToday_());
  var hit = w62uDueIdx_(hdr || []);
  var label = '', iso = '', src = '기준일';
  if (hit) {
    var raw = (row || [])[hit.idx];
    label = (raw instanceof Date && !isNaN(raw.getTime()))
      ? Utilities.formatDate(raw, 'Asia/Seoul', 'M/d')
      : w62uNorm_(raw);
    iso = w62uDueIso_(raw, base);
    if (iso) src = hit.name;
  }
  if (!iso) { iso = base; src = '기준일'; }
  return { iso: iso, label: label, src: src, col: hit ? hit.name : '' };
}

/* ───────────────────────── 1. 하와이매쓰 목록 ─────────────────────────
   기존 w62HyList 를 대체할 수 있는 읽기 함수.
   차이: ① 기준일로 거르지 않는다(오답완료 전까지 계속 보인다)
         ② 일반 삭제(기입상태 '제외')·결석(기입상태 '결석')을 구분해 내려준다
         ③ 문제지 기준일·경과일수를 함께 준다.
         ④ 2026-12-03: 「배부일」(= 풀어야 하는 날짜)을 due/dueLabel/dueSrc 로 내려주고
            그 날짜 순으로 정렬한다. 화면이 「배부일 <= 오늘」만 보이고,
            지난 날짜라도 미기입·미채점은 계속 누적해 보여 준다.
   args: { pin, admin, includeDone:'Y'|'N', from:'YYYY-MM-DD'(선택), to, student }
*/
/* 단원명 자리에 오는 문제지유형 이름 — 「큐브보강 > 6. 다각형」의 앞 토막처럼 유형 이름이 오면
   단원명으로 쓰지 않고 다음 토막을 본다(2026-12-04: 신규 유형 cube=AI 큐브보강 대비). */
var W62U_UNIT_SKIP = { tbk: 1, chpt: 1, wiz: 1, cube: 1,
  '교재유사': 1, '단원학습': 1, '출제마법사': 1, '큐브보강': 1, 'aicube': 1, 'ai큐브보강': 1 };
function w62uUnitSkip_(s) {
  var a = String(s == null ? '' : s).replace(/\s+/g, '');
  return !!(W62U_UNIT_SKIP[a] || W62U_UNIT_SKIP[a.toLowerCase()]);
}
/* 문제지명에서 단원명 뽑기 — 「6. 다각형 > 진도 01. 대각선 알아보기」 → 「6. 다각형」
                               「07 삼각형의 무게중심 STEP2_우리학교 기출문제 2회」 → 「07 삼각형의 무게중심」
   앞 토막이 문제지유형 이름(「큐브보강」)이면 건너뛰고 그 다음 토막을 쓴다.
   알아낼 수 없으면 ''. */
function w62uUnitFromTitle_(title) {
  var t = w62uNorm_(title || '');
  if (!t) return '';
  if (t.indexOf('>') > 0) {
    var segs = t.split('>');
    for (var i = 0; i < segs.length; i++) {
      var s = w62uNorm_(segs[i]);
      if (s && !w62uUnitSkip_(s)) return s;
    }
  }
  var m = /^(.*?)\s*STEP(?=[\s_0-9]|$)/i.exec(t);
  if (m && w62uNorm_(m[1]) && !w62uUnitSkip_(m[1])) return w62uNorm_(m[1]);
  return '';
}
/* 한 행의 단원명: ① 시트에 「단원명」 계열 열이 있으면 그 값(유형 이름이면 건너뛴다)
   ② 없으면 문제지명에서 뽑는다(위 함수)
   ③ 알아낼 수 없으면 '' (화면은 날짜만 보여 준다). */
function w62uUnitName_(hdr, row, title) {
  for (var i = 0; i < W62U.UNIT_COLS.length; i++) {
    var idx = w62uIdx_(hdr || [], W62U.UNIT_COLS[i]);
    if (idx >= 0) {
      var v = w62uNorm_((row || [])[idx]);
      if (v && !w62uUnitSkip_(v)) return v;
    }
  }
  return w62uUnitFromTitle_(title);
}

/* 문제지(study_card_id)별 「배부일」 표 — 2026-12-04 (지희 님 확정)
   주간 문자 · 월간 분석도 웹앱 탭과 갈이 「배부일」(풀어야 하는 날짜) 기준으로 날짜를 잡는다.
   채점 시트에는 배부일 열이 없는 경우가 많아, 출제 시트를 한 번 읽어 카드별로 적어 준다.
   배부일 열이 없거나 칸이 비면 기준일이 그대로 들어간다(w62uDueInfo_). */
function w62uDueByCard_() {
  var out = w62uRead_(W62U.SH_OUT);
  var map = {};
  (out.rows || []).forEach(function (r) {
    var card = String(w62uCell_(out.hdr, r, 'study_card_id') || '').trim();
    if (!card || map[card]) return;
    var base = w62uDate_(w62uCell_(out.hdr, r, '기준일'));
    var d = w62uDueInfo_(out.hdr, r, base);
    map[card] = { iso: d.iso || base, label: d.label, src: d.src };
  });
  return map;
}
/* 채점 시트 한 줄의 날짜 — 배부일이 있으면 배부일, 없으면 기준일 */
function w62uRowDate_(hdr, row, dueBy) {
  var base = w62uDate_(w62uCell_(hdr, row, '기준일'));
  var card = String(w62uCell_(hdr, row, 'study_card_id') || '').trim();
  var hit = (dueBy && card) ? dueBy[card] : null;
  return (hit && hit.iso) ? hit.iso : base;
}
/* 2026-12-04 (지희 님 확정): 교사가 한 번 봐야 하는 「확인 필요」 줄.
   · 채점(O/X) 없이 오답완료·일반삭제로 정리됨 → 점수 기록 없이 빠졌다
   · 기입완료인데 채점 없음 → 채점 누락
   · 채점완료인데 O/X 수가 문항 수와 다름 → 일부만 찍었다 */
function w62uNeedWhy_(p) {
  if (!p) return '';
  var st = String(p.status || ''), fill = String(p.fill || '');
  var ox = (p.ox || []).length;
  if ((st === '오답완료' || st === '일반삭제') && !ox) return '채점 없이 ' + (st === '오답완료' ? '오답완료' : '일반삭제');
  if (fill === '기입완료' && st !== '채점완료' && st !== '오답완료' && st !== '일반삭제') return '기입완료·미채점';
  if (st === '채점완료' && Number(p.qCount) && ox && ox !== Number(p.qCount)) return 'O/X 수 불일치(' + ox + '/' + p.qCount + ')';
  return '';
}

/* ── 2026-12-05 (속도 개선): 출제 시트 해석 결과를 60초 캐시 ─────────────
   출제 시트(수백 줄 · 문항 줄까지)를 매 호출마다 다시 읽고 문제지 뼈대를 만드는 일이 가장 무겁다.
   출제는 민정 비서가 하루 몇 번 올릴 때만 바뀌므로 그 해석 결과만 60초 기억한다.
   채점 시트는 매 호출 새로 읽으므로 O/X·오답완료·결석 상태는 늘 최신이다.
   · args.nocache=1 ([🔄 새로 불러오기]·저장 뒤 새로고침) 이면 캐시를 건너뛴다.
   · CacheService 가 없는 환경(로컬 테스트)에서는 그냥 시트를 읽는다. */
function w62uHyCacheGet_(key) {
  try {
    if (typeof CacheService === 'undefined') return null;
    var s = CacheService.getScriptCache().get(key);
    return s ? JSON.parse(s) : null;
  } catch (e) { return null; }
}
function w62uHyCachePut_(key, obj, sec) {
  try {
    if (typeof CacheService === 'undefined') return;
    var s = JSON.stringify(obj);
    if (s.length > 90000) return;   /* CacheService 값 크기 제한(100KB) — 넘으면 캐시하지 않는다 */
    CacheService.getScriptCache().put(key, s, sec || 60);
  } catch (e) { }
}
var W62U_HY_SKEL_KEY = 'w62uHySkel_v1';
function w62uHySkeleton_(nocache) {
  if (!nocache) {
    var hit = w62uHyCacheGet_(W62U_HY_SKEL_KEY);
    if (hit && hit.byCard && hit.order) return hit;
  }
  var out = w62uRead_(W62U.SH_OUT);
  if (!out.sh) return null;
  var dueCol = '';
  var byCard = {}, order = [], qRows = {};
  (out.rows || []).forEach(function (r) {
    var card = String(w62uCell_(out.hdr, r, 'study_card_id') || '').trim();
    if (!card) return;
    qRows[card] = (qRows[card] || 0) + 1;   /* 2026-12-04: 「문항수」 칸이 비었을 때 쓸 문항 줄 수 */
    if (!byCard[card]) {
      var base = w62uDate_(w62uCell_(out.hdr, r, '기준일'));
      var due = w62uDueInfo_(out.hdr, r, base);
      if (due.col) dueCol = due.col;
      byCard[card] = {
        card: card,
        date: base,
        due: due.iso,
        dueLabel: due.label,
        dueSrc: due.src,
        cls: String(w62uCell_(out.hdr, r, '반') || ''),
        clsId: String(w62uCell_(out.hdr, r, '반ID') || ''),
        student: String(w62uCell_(out.hdr, r, '학생명') || ''),
        studentId: String(w62uCell_(out.hdr, r, '학생ID') || ''),
        title: String(w62uCell_(out.hdr, r, '문제지명') || ''),
        /* 2026-12-04: 날짜 옆에 붙일 단원명 — 「단원명」 열이 있으면 그 값, 없으면 문제지명 앞 구간 */
        unitName: w62uUnitName_(out.hdr, r, w62uCell_(out.hdr, r, '문제지명')),
        type: String(w62uCell_(out.hdr, r, '문제지유형') || ''),
        paperId: String(w62uCell_(out.hdr, r, '문제지ID') || ''),
        qCount: Number(w62uCell_(out.hdr, r, '문항수') || 0),
        status: '미채점', fill: '', teacher: '', savedAt: '', doneAt: '', fillAt: '', ox: [],
        needWhy: ''
      };
      order.push(card);
    }
  });
  /* 2026-12-04: 새 유형(cube 등)에서 「문항수」 칸이 비어 있어도 출제 줄 수로 채운다 */
  order.forEach(function (card) {
    if (!byCard[card].qCount && qRows[card]) byCard[card].qCount = qRows[card];
  });
  var skel = { dueCol: dueCol, byCard: byCard, order: order };
  w62uHyCachePut_(W62U_HY_SKEL_KEY, skel, 60);
  return skel;
}

function w62HyList2(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var skel = w62uHySkeleton_(!!a.nocache);
  if (!skel) return { ok: false, error: '시트를 찾지 못했습니다: ' + W62U.SH_OUT };
  var chk = w62uRead_(W62U.SH_CHK);
  var chkByCard = {};
  (chk.rows || []).forEach(function (r) {
    var card = String(w62uCell_(chk.hdr, r, 'study_card_id') || '').trim();
    if (card) chkByCard[card] = r;
  });
  var today = w62uToday_();
  var dueCol = skel.dueCol || '';
  var byCard = skel.byCard, order = skel.order;
  order.forEach(function (card) {
    var p = byCard[card], r = chkByCard[card];
    if (!r) return;
    p.status = String(w62uCell_(chk.hdr, r, '상태') || '미채점').trim() || '미채점';
    p.fill = String(w62uCell_(chk.hdr, r, '기입상태') || '').trim();
    p.teacher = String(w62uCell_(chk.hdr, r, '채점선생님') || '');
    p.savedAt = String(w62uCell_(chk.hdr, r, '저장시각') || '');
    p.doneAt = String(w62uCell_(chk.hdr, r, '오답완료시각') || '');
    p.fillAt = String(w62uCell_(chk.hdr, r, '기입시각') || '');
    p.fillBy = String(w62uCell_(chk.hdr, r, '기입담당') || '');
    p.fillResult = String(w62uCell_(chk.hdr, r, '기입결과') || '');
    p.note = String(w62uCell_(chk.hdr, r, '비고') || '');
    p.ox = w62uOx_(w62uCell_(chk.hdr, r, 'ox_str'));
    p.needWhy = w62uNeedWhy_(p);
  });
  var counts = { '미채점': 0, '채점완료': 0, '오답완료': 0, '일반삭제': 0 };
  var future = 0, oldDone = 0, needCheck = 0;
  var papers = [];
  order.forEach(function (card) {
    var p = byCard[card];
    p.skip = !!(p.status === '일반삭제' || p.fill === '제외' || p.fillResult === '일반삭제');
    p.absent = !!(p.fill === '결석');
    p.dueStatus = (p.due > today) ? 'future' : (p.due < today ? 'old' : 'today');
    counts[p.status] = (counts[p.status] || 0) + 1;
    if (p.needWhy) needCheck++;
    if (!p.skip && p.status !== '오답완료') {
      if (p.dueStatus === 'future') future++;
      else if (p.dueStatus === 'old' && w62uHyFinished_(p)) oldDone++;
    }
    if (!a.includeDone || a.includeDone === 'N') {
      if (p.status === '오답완료' || p.status === '일반삭제' || p.skip) return;
    }
    if (a.from && p.date < a.from) return;
    if (a.to && p.date > a.to) return;
    if (a.student && p.student !== a.student) return;
    papers.push(p);
  });
  papers.sort(function (x, y) {
    var c = String(x.due).localeCompare(String(y.due));
    if (c) return c;
    c = String(x.cls).localeCompare(String(y.cls), 'ko');
    if (c) return c;
    c = String(x.student).localeCompare(String(y.student), 'ko');
    return c || String(x.card).localeCompare(String(y.card));
  });
  return { ok: true, papers: papers, counts: counts, today: today,
           total: order.length, api: 2,
           dueCol: dueCol, future: future, oldDone: oldDone, needCheck: needCheck };
}
/* 기입·채점이 모두 끝난 문제지 — 지난 배부일이면 기본 목록에서 접는다(미기입 누적 원칙의 반대편) */
function w62uHyFinished_(p) {
  return !p.absent && String(p.fill || '') === '기입완료' && p.status === '채점완료';
}

/* 채점 시트에서 이 문제지 행을 찾고, 없으면 출제 시트 정보로 새 행을 만든다. */
function w62uChkRow_(card) {
  var chk = w62uRead_(W62U.SH_CHK);
  if (!chk.sh) return null;
  var idx = -1;
  for (var i = 0; i < chk.rows.length; i++) {
    if (String(w62uCell_(chk.hdr, chk.rows[i], 'study_card_id')).trim() === String(card).trim()) { idx = i; break; }
  }
  var base = {};
  if (idx < 0) {
    /* 출제 시트에서 문제지 정보를 찾아 새 행의 뼈대를 만든다 */
    var out = w62uRead_(W62U.SH_OUT);
    var src = null;
    (out.rows || []).forEach(function (r) {
      if (!src && String(w62uCell_(out.hdr, r, 'study_card_id')).trim() === String(card).trim()) src = r;
    });
    if (!src) return null;
    base['기준일'] = w62uDate_(w62uCell_(out.hdr, src, '기준일'));
    base['배부일'] = (function (di) { return di.label || di.iso; })(w62uDueInfo_(out.hdr, src, base['기준일']));
    base['반'] = String(w62uCell_(out.hdr, src, '반') || '');
    base['학생명'] = String(w62uCell_(out.hdr, src, '학생명') || '');
    base['study_card_id'] = String(card);
    base['문제지명'] = String(w62uCell_(out.hdr, src, '문제지명') || '');
    base['문제지유형'] = String(w62uCell_(out.hdr, src, '문제지유형') || '');
    base['문항수'] = Number(w62uCell_(out.hdr, src, '문항수') || 0);
    base['ox_str'] = '';
    base['상태'] = '미채점';
    base['채점선생님'] = '';
    base['저장시각'] = '';
    base['오답완료시각'] = '';
    base['기입상태'] = '';
    base['기입시각'] = '';
    base['기입담당'] = '';
    base['기입결과'] = '';
    base['비고'] = '';
    var row = chk.hdr.map(function (h) { return base[h] !== undefined ? base[h] : ''; });
    chk.sh.appendRow(row);
    idx = chk.rows.length;
    chk.rows.push(row);
  }
  return { sh: chk.sh, hdr: chk.hdr, row: chk.rows[idx], rowno: idx + 2 };
}
/* 한 칸 쓰기 (rowno 는 시트의 실제 행 번호) */
function w62uSet_(chk, obj) {
  var hdr = chk.hdr, row = chk.row;
  Object.keys(obj).forEach(function (k) {
    var i = w62uIdx_(hdr, k);
    if (i >= 0) row[i] = obj[k];
  });
  chk.sh.getRange(chk.rowno, 1, 1, hdr.length).setValues([row]);
}

/* ── 일반 삭제: QR로 이미 채점했거나 넘어갈 문제지 ──
   상태='일반삭제'(오답완료였으면 그대로 둔다), 기입상태='제외', 기입결과='일반삭제'
   → w62HyList2 가 기본 목록·미기입 목록에서 뺀다. 시트 기록은 남는다. */
function w62HySkip(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var card = String(a.card || '').trim();
  if (!card) return { ok: false, error: 'card 없음' };
  var chk = w62uChkRow_(card);
  if (!chk) return { ok: false, error: '문제지를 찾지 못했습니다: ' + card };
  var cur = String(w62uCell_(chk.hdr, chk.row, '상태') || '').trim();
  var teacher = String(a.teacher || a.admin || '선생님');
  var set = {
    '기입상태': '제외',
    '기입결과': '일반삭제',
    '기입시각': w62uNow_(),
    '기입담당': teacher
  };
  if (cur !== '오답완료') set['상태'] = '일반삭제';
  var note = String(w62uCell_(chk.hdr, chk.row, '비고') || '');
  set['비고'] = w62uNorm_(note + ' [일반삭제 ' + w62uNow_().slice(0, 16) + ' ' + (a.memo || '') + ']');
  w62uSet_(chk, set);
  return { ok: true, card: card, status: set['상태'] || cur, skip: true,
           message: '일반 삭제로 제외했습니다. 미기입·미채점 목록에 다시 뜨지 않습니다.' };
}

/* ── 결석 체크/취소 ──
   기입상태='결석' / '기입대기'. 상태(O/X)는 건드리지 않는다. */
function w62HyAbsent(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var card = String(a.card || '').trim();
  if (!card) return { ok: false, error: 'card 없음' };
  var on = String(a.on == null ? 1 : a.on);
  on = (on === '1' || on === 'true' || on === 'Y' || on === 'y');
  var chk = w62uChkRow_(card);
  if (!chk) return { ok: false, error: '문제지를 찾지 못했습니다: ' + card };
  w62uSet_(chk, {
    '기입상태': on ? '결석' : '기입대기',
    '기입시각': w62uNow_(),
    '기입담당': String(a.teacher || a.admin || '선생님'),
    '기입결과': on ? '결석' : ''
  });
  return { ok: true, card: card, absent: on, fill: on ? '결석' : '기입대기',
           message: on ? '결석으로 표시했습니다.' : '결석을 취소했습니다.' };
}

/* ── 여러 문제지 한꺼번에 처리 (2026-12-04 지희 님 확정) ──────────────
   args: { cards:[study_card_id…], memo, teacher, key }
   반환: { ok, saved, failed:[{card,error}] } */
function w62HySkipMany(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var cards = a.cards || [];
  if (!cards.length) return { ok: false, error: '고를 문제지가 없습니다.' };
  var saved = 0, savedCards = [], failed = [];
  cards.forEach(function (c) {
    /* 2026-12-12 (지희 님 버그): 한 장씩 지울 때(w62HySkip)와 **같은 인자**를 그대로 넘긴다.
       예전에는 key 를 빼고 불렀다. 스크립트 속성 W62_UPGRADE_KEY 를 넣은 서버에서는
       카드마다 KEY 로 실패하는데도 응답이 ok:true 라 화면이 실패를 모른 채
       「저장된 것처럼」 넘어갔다(새로 불러오면 지운 항목이 그대로). */
    var r = w62HySkip({ card: c, memo: a.memo || '일괄 일반 삭제', teacher: a.teacher,
                        key: a.key, pin: a.pin, admin: a.admin });
    if (r && r.ok) { saved++; savedCards.push(String(c)); }
    else failed.push({ card: String(c), error: (r && r.error) || '저장 실패' });
  });
  var out = { ok: saved > 0, saved: saved, savedCards: savedCards, failed: failed,
              message: (saved ? saved + '장을 일반 삭제했습니다.' : '일반 삭제한 문제지가 없습니다.')
                + (failed.length ? ' (' + failed.length + '장 실패)' : '') };
  /* 한 장도 저장하지 못했으면 ok:false 로 알린다 — 화면이 한 장씩 저장하는 길로 물러난다 */
  if (!saved) out.error = failed.length ? (failed[0].error || '저장 실패') : '저장된 문제지가 없습니다.';
  return out;
}

/* ── 여러 학생에게 같은 코멘트 한꺼번에 (2026-12-04 지희 님 확정) ──────
   args: { rows:[{studentId, student, date}…], tags:[], note, teacher, key }
   반환: { ok, saved, failed:[{student,error}] } */
function w62CommentSaveMany(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var rows = a.rows || [];
  if (!rows.length) return { ok: false, error: '고를 학생이 없습니다.' };
  var saved = 0, failed = [];
  rows.forEach(function (x) {
    var r = w62CommentSave({ studentId: x.studentId, student: x.student, date: x.date,
      tags: a.tags || [], note: a.note || '', teacher: a.teacher, key: a.key });
    if (r && r.ok) saved++; else failed.push({ student: String(x.student || ''), error: (r && r.error) || '저장 실패' });
  });
  return { ok: true, saved: saved, failed: failed,
           message: saved + '명에게 같은 코멘트를 저장했습니다.' + (failed.length ? ' (' + failed.length + '명 실패)' : '') };
}

/* ── 교사용 「주간 누적 현황판」 (2026-12-04 지희 님 확정) ─────────────
   반별 × 월~금으로 「그 날 풀어야 하는(배부일) 문제지」가 몇 장이고 그중 몇 장이 끝났는지 센다.
   args: { from:'YYYY-MM-DD'(그 주 월요일 · 생략하면 이번 주), key }
   반환: { ok, from, to, today, days:[{iso,label}], classes:[…], totals } */
function w62WeekBoard(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var from = a.from ? w62uDate_(a.from) : w62uWeekOf_(w62uToday_()).from;
  var today = w62uToday_();
  var days = [], wdNames = ['월', '화', '수', '목', '금'];
  for (var i = 0; i < 5; i++) days.push({ iso: w62uAddDays_(from, i), label: wdNames[i] });
  var to = days[4].iso;
  var l = w62HyList2({ includeDone: 'Y', all: 1, key: a.key, pin: a.pin, admin: a.admin });
  if (!l || !l.ok) return l || { ok: false, error: '목록을 읽지 못했습니다.' };
  var byCls = {}, order = [];
  (l.papers || []).forEach(function (p) {
    var d = String(p.due || '').slice(0, 10);
    if (!d || d < from || d > to) return;
    var cls = String(p.cls || '반 미기재');
    if (!byCls[cls]) {
      byCls[cls] = { cls: cls, grade: w62uGradeOfCls_(cls), names: {}, cells: {}, done: 0, total: 0, need: 0 };
      order.push(cls);
    }
    var c = byCls[cls];
    c.names[String(p.student || '')] = 1;
    if (!c.cells[d]) c.cells[d] = { total: 0, done: 0, noFill: 0, noScore: 0, absent: 0, upcoming: 0, skip: 0 };
    var cell = c.cells[d];
    if (p.skip) { cell.skip++; return; }
    cell.total++; c.total++;
    if (p.needWhy) c.need++;
    if (d > today) { cell.upcoming++; return; }
    if (p.absent || p.fill === '결석') { cell.absent++; return; }
    var filled = String(p.fill || '') === '기입완료';
    var scored = String(p.status || '') === '채점완료';
    if (filled && scored) { cell.done++; c.done++; return; }
    if (!filled) cell.noFill++;
    if (!scored) cell.noScore++;
  });
  var classes = order.map(function (k) {
    var c = byCls[k];
    c.students = Object.keys(c.names).length;
    c.rate = c.total ? Math.round(c.done / c.total * 100) : 0;
    return c;
  }).sort(function (x, y) {
    return w62uGradeRank_(x.grade) - w62uGradeRank_(y.grade) || String(x.cls).localeCompare(String(y.cls), 'ko');
  });
  var totals = { total: 0, done: 0, noFill: 0, noScore: 0, need: 0, students: 0 };
  classes.forEach(function (c) {
    totals.total += c.total; totals.done += c.done; totals.need += c.need; totals.students += c.students;
    days.forEach(function (d) { var x = c.cells[d.iso]; if (x) { totals.noFill += x.noFill; totals.noScore += x.noScore; } });
  });
  totals.rate = totals.total ? Math.round(totals.done / totals.total * 100) : 0;
  return { ok: true, from: from, to: to, today: today, days: days, classes: classes, totals: totals };
}
function w62uGradeOfCls_(cls) {
  var m = /(초|중|고)\s*([1-6])/.exec(String(cls || ''));
  return m ? (m[1] + m[2]) : '';
}
function w62uGradeRank_(g) {
  var m = /^(초|중|고)\s*([1-6])$/.exec(String(g || ''));
  if (!m) return 99;
  var base = m[1] === '초' ? 0 : (m[1] === '중' ? 6 : 12);
  return base + Number(m[2]);
}

/* ───────────────────────── 2. 선생님 코멘트 태그 ─────────────────────────
   시트 「WINNERS_수학코멘트_v1」: 작성시각 · 학생ID · 학생명 · 날짜 · 코멘트 · 선생님
   학생·날짜 하나에 한 줄(덮어쓰기). 코멘트 칸 = 태그들을 ' · ' 로 이어 붙이고, 직접 입력은 ' / ' 뒤에.
   args: { studentId, student, date, tags:[], note, teacher } */
function w62CommentSave(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var headers = ['작성시각', '학생ID', '학생명', '날짜', '코멘트', '선생님'];
  var sh = w62uSheet_(W62U.SH_CMT, headers);
  var read = w62uRead_(W62U.SH_CMT, headers);
  var sid = String(a.studentId || '').trim();
  var name = String(a.student || '').trim();
  var date = w62uDate_(a.date || w62uToday_());
  var tags = (a.tags || []).map(w62uNorm_).filter(function (x) { return !!x; });
  var note = w62uNorm_(a.note || '');
  var text = tags.join(' · ') + (note ? (tags.length ? ' / ' : '') + note : '');
  var teacher = String(a.teacher || a.admin || '선생님');
  var row = null, rowno = -1;
  for (var i = 0; i < read.rows.length; i++) {
    var r = read.rows[i];
    var rid = String(w62uCell_(read.hdr, r, '학생ID') || '').trim();
    var rnm = String(w62uCell_(read.hdr, r, '학생명') || '').trim();
    /* 학생·날짜 하나에 한 줄 — 이름을 먼저 보고(학원 명단 이름은 중복 없음), 이름이 비었을 때만 ID로 본다.
       (① 숙제오답은 STxxx, ⑥ 하와이매쓰는 하와이매쓰 번호를 보내 올 수 있어 ID만으로는 줄이 갈라진다) */
    if (w62uDate_(w62uCell_(read.hdr, r, '날짜')) === date &&
        ((name && rnm === name) || (!name && sid && rid === sid))) {
      row = r; rowno = i + 2; break;
    }
  }
  var values = [w62uNow_(), sid, name, date, text, teacher];
  if (row) {
    sh.getRange(rowno, 1, 1, headers.length).setValues([values]);
    return { ok: true, saved: true, row: { studentId: sid, student: name, date: date, tags: tags, note: note, text: text, teacher: teacher },
             message: '코멘트를 저장했습니다.' };
  }
  if (!text) return { ok: true, saved: false, row: { studentId: sid, student: name, date: date, tags: [], note: '', text: '' },
                      message: '지울 코멘트가 없습니다.' };
  sh.appendRow(values);
  return { ok: true, saved: true, row: { studentId: sid, student: name, date: date, tags: tags, note: note, text: text, teacher: teacher },
           message: '코멘트를 저장했습니다.' };
}

function w62CommentList(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var headers = ['작성시각', '학생ID', '학생명', '날짜', '코멘트', '선생님'];
  var read = w62uRead_(W62U.SH_CMT, headers);
  var sid = String(a.studentId || '').trim();
  var name = String(a.student || '').trim();
  var date = a.date ? w62uDate_(a.date) : '';
  var from = a.from ? w62uDate_(a.from) : '';
  var to = a.to ? w62uDate_(a.to) : '';
  var rows = [];
  (read.rows || []).forEach(function (r) {
    var rid = String(w62uCell_(read.hdr, r, '학생ID') || '').trim();
    var rnm = String(w62uCell_(read.hdr, r, '학생명') || '').trim();
    var d = w62uDate_(w62uCell_(read.hdr, r, '날짜'));
    if (sid && rid && rid !== sid) return;
    if (!sid && name && rnm !== name) return;
    if (date && d !== date) return;
    if (from && d < from) return;
    if (to && d > to) return;
    var text = String(w62uCell_(read.hdr, r, '코멘트') || '');
    /* 2026-12-18 — 태그는 아는 태그만. ② 탭에서 쓴 자유 글은 통째로 글로 읽는다. */
    var sp = w62uCmtSplit_(text);
    rows.push({
      date: d, studentId: rid, student: rnm,
      tags: sp.tags,
      note: sp.note,
      text: text,
      teacher: String(w62uCell_(read.hdr, r, '선생님') || ''),
      at: String(w62uCell_(read.hdr, r, '작성시각') || '')
    });
  });
  rows.sort(function (x, y) { return String(x.date).localeCompare(String(y.date)); });
  return { ok: true, row: date ? (rows[0] || null) : null, rows: rows };
}

/* ── 코멘트 한 줄 해석 (2026-12-18) ────────────────────────────────────
   시트의 「코멘트」 한 칸 = `태그 · 태그 / 직접 쓴 글` 이다.
   · 태그는 아는 태그(W62U_TAG_SENT)만 태그로 읽는다 — ② 코멘트 탭에서 쓴 자유 글이
     태그처럼 보이던 문제를 막는다(글이 「 / 」 없이 통째로 들어와도 글로 남는다).
   · 태그를 하나도 못 알아보면 앞부분까지 전부 글로 돌려준다. */
function w62uCmtSplit_(text) {
  var raw = String(text == null ? '' : text);
  if (!raw) return { tags: [], note: '' };
  var segs = raw.split(' / ');
  var head = String(segs[0] || '');
  var rest = segs.length > 1 ? segs.slice(1).join(' / ') : '';
  var parts = head.split(' · ').map(w62uNorm_).filter(function (x) { return !!x; });
  var known = [], unknown = [];
  parts.forEach(function (t) { (W62U_TAG_SENT[t] ? known : unknown).push(t); });
  var note = unknown.join(' · ');
  if (rest) note = note ? (note + ' / ' + rest) : rest;
  return { tags: known, note: note };
}

/* ② 선생님 코멘트 탭 — 직접 쓴 글 저장 (2026-12-18)
   args: { studentId, student, date, text, teacher }
   · ⑥ 하와이매쓰 채점의 원터치 태그(w62CommentSave)와 **같은 시트·같은 줄**을 쓴다.
     그래서 어디서 쓰든 다른 화면에서 그대로 보이고, 알자 주간 문자에도 함께 들어간다.
   · 이 함수는 글(코멘트)만 바꾸고, 이미 붙어 있는 태그는 지우지 않는다. */
function w62WbCommentSave(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var headers = ['작성시각', '학생ID', '학생명', '날짜', '코멘트', '선생님'];
  var sh = w62uSheet_(W62U.SH_CMT, headers);
  var read = w62uRead_(W62U.SH_CMT, headers);
  var sid = String(a.studentId || '').trim();
  var name = String(a.student || '').trim();
  var date = w62uDate_(a.date || w62uToday_());
  var text = String(a.text == null ? '' : a.text).replace(/\s+$/, '');
  var teacher = String(a.teacher || a.admin || '선생님');
  var row = null, rowno = -1, keepTags = [];
  for (var i = 0; i < read.rows.length; i++) {
    var r = read.rows[i];
    var rid = String(w62uCell_(read.hdr, r, '학생ID') || '').trim();
    var rnm = String(w62uCell_(read.hdr, r, '학생명') || '').trim();
    if (w62uDate_(w62uCell_(read.hdr, r, '날짜')) === date &&
        ((name && rnm === name) || (!name && sid && rid === sid))) {
      row = r; rowno = i + 2;
      keepTags = w62uCmtSplit_(w62uCell_(read.hdr, r, '코멘트')).tags;
      break;
    }
  }
  var body = keepTags.join(' · ') + (text ? (keepTags.length ? ' / ' : '') + text : '');
  if (!body) {
    if (row) {
      sh.getRange(rowno, 1, 1, headers.length).setValues([[w62uNow_(), sid, name, date, '', teacher]]);
    }
    return { ok: true, saved: false, row: { studentId: sid, student: name, date: date, tags: [], note: '', text: '' },
             message: '코멘트를 지웠습니다.' };
  }
  var values = [w62uNow_(), sid, name, date, body, teacher];
  if (row) sh.getRange(rowno, 1, 1, headers.length).setValues([values]);
  else sh.appendRow(values);
  return { ok: true, saved: true,
           row: { studentId: sid, student: name, date: date, tags: keepTags, note: text, text: body, teacher: teacher },
           message: '코멘트를 저장했습니다.' };
}

/* ② 코멘트 기록 — args: { studentId?, student?, date?, from?, to?, limit? } */
function w62WbCommentList(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var r = w62CommentList({ studentId: a.studentId, student: a.student, date: a.date,
                           from: a.from, to: a.to, key: a.key });
  if (!r || !r.ok) return r || { ok: false, error: '코멘트를 읽지 못했습니다.' };
  var rows = (r.rows || []).slice().reverse();
  var limit = Number(a.limit) || 40;
  if (rows.length > limit) rows = rows.slice(0, limit);
  return { ok: true, rows: rows, row: a.date ? (rows[0] || null) : null };
}

/* ───────────────────────── 3. 알자 주 1회 문자 ───────────────────────── */

/* 태그 → 학부모용 문장 (부드럽게) */
var W62U_TAG_SENT = {
  '수업태도 산만': '수업 태도가 조금 산만했습니다',
  '계산실수 잦음': '급하게 풀어서 계산 실수가 잦았습니다',
  '집중 좋음': '집중을 잘 하며 수업에 임했습니다',
  '과제 미완료': '과제를 끝까지 해 오지 못했습니다',
  '풀이과정 생략': '풀이 과정을 생략하는 경우가 있었습니다',
  '질문 많음': '모르는 부분을 바로 질문하며 확인했습니다',
  '이해 빠름': '새로 배운 내용을 빠르게 이해했습니다',
  '복습 필요': '배운 내용을 한 번 더 복습하면 좋겠습니다'
};
function w62uTagSentence_(t, i) {
  var s = W62U_TAG_SENT[t] || t;
  if (i === 0) return s;
  return s;
}
function w62uDayLabel_(iso) {
  var s = String(iso || '');
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? (Number(m[2]) + '.' + Number(m[3])) : s;
}
/* 코멘트 문단 — 학부모에게 그대로 보낼 수 있는 부드러운 문장으로 잇는다.
   예) 12.1 수업 때는 조금 산만했고, 급하게 풀어서 계산 실수가 잦았습니다.
       12.2 수업에서는 집중을 잘 하며 수업에 임했습니다.
       다음 수업에서는 조금 더 집중할 수 있도록 지도하겠습니다. */
var W62U_TAG_NEG = { '수업태도 산만': 1, '계산실수 잦음': 1, '과제 미완료': 1, '풀이과정 생략': 1, '복습 필요': 1 };
function w62uToAnd_(s) {
  /* "…산만했습니다" → "…산만했고" (한 날의 코멘트를 이어 붙일 때) */
  var t = String(s || '');
  if (/습니다$/.test(t)) return t.replace(/습니다$/, '고');
  return t;
}
function w62uCommentParagraph_(comments) {
  var days = [], seen = {};
  (comments || []).forEach(function (c) {
    var d = String(c.date || '');
    if (!seen[d]) { seen[d] = { date: d, tags: [], note: [] }; days.push(seen[d]); }
    (c.tags || []).forEach(function (t) { if (t) seen[d].tags.push(t); });
    if (c.note) seen[d].note.push(c.note);
    if (!(c.tags || []).length && !c.note && c.text) seen[d].note.push(c.text);
  });
  days.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  var out = [], neg = false;
  days.forEach(function (d, di) {
    var sent = d.tags.map(function (t, i) { return w62uTagSentence_(t, i); });
    var notes = d.note.map(function (n) { return w62uNorm_(n).replace(/\.$/, ''); }).filter(Boolean);
    if (!sent.length && !notes.length) return;
    d.tags.forEach(function (t) { if (W62U_TAG_NEG[t]) neg = true; });
    var parts = [];
    if (sent.length) {
      var body = sent.map(function (x, i) { return i < sent.length - 1 ? w62uToAnd_(x) : x; }).join(', ');
      parts.push(body.replace(/\.\.+/g, '.').replace(/\.$/, '') + '.');
    }
    notes.forEach(function (n) { parts.push(n + '.'); });
    var label = w62uDayLabel_(d.date);
    var head = (di === 0) ? (label + ' 수업 때는 ') : (label + ' 수업에서는 ');
    out.push(head + parts.join(' '));
  });
  if (!out.length) return '';
  var para = out.join(' ');
  if (neg) para += ' 다음 수업에서는 조금 더 집중할 수 있도록 지도하겠습니다.';
  return para;
}
/* 학생 한 명의 주간 초안 */
function w62uWeeklyText_(st, week, monthlyUrl) {
  var lines = [];
  lines.push('[위너스영수학원]');
  lines.push('안녕하세요. ' + st.name + ' 학생 주간 학습 안내입니다.');
  lines.push('');
  lines.push('(수학) 이번 주 학습');
  if (!st.papers.length) {
    lines.push('- 이번 주 수학 수업 기록이 없습니다.');
  } else {
    st.papers.forEach(function (p) {
      var sc = p.q ? Math.round(p.correct / p.q * 100) : 0;
      lines.push('- ' + w62uDayLabel_(p.date) + ' ' + p.title + ' (' + p.correct + '/' + p.q + ', ' + sc + '점)');
    });
    var q = 0, c = 0;
    st.papers.forEach(function (p) { q += p.q; c += p.correct; });
    if (q) lines.push('  이번 주 모두 ' + q + '문제 중 ' + c + '문제를 맞혔습니다(정답률 ' + Math.round(c / q * 100) + '%).');
  }
  var para = w62uCommentParagraph_(st.comments);
  if (para) {
    lines.push('');
    lines.push('선생님 코멘트');
    lines.push(para);
  }
  if (monthlyUrl) {
    lines.push('');
    lines.push('이번 달 하와이매쓰 분석표: ' + monthlyUrl);
  }
  lines.push('');
  lines.push('감사합니다.');
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

/* 주간 초안 만들기
   args: { from, to, includeEmpty:'Y'|'N', monthlyUrl, key }
   반환: { ok, week:{from,to,label}, students:[{studentId,name,cls,grade,phone,days,papers,comments,autoText}], counts } */
function w62WeeklyDraft(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var today = w62uToday_();
  var wk = w62uWeekOf_(a.from ? w62uDate_(a.from) : today);
  var from = a.from ? w62uDate_(a.from) : wk.from;
  var to = a.to ? w62uDate_(a.to) : wk.to;

  var chk = w62uRead_(W62U.SH_CHK);
  var stu = w62uRead_(W62U.SH_STU);
  var cmt = w62CommentList({ from: from, to: to, key: a.key });
  /* 2026-12-04 (지희 님 확정): 주간 문자도 「배부일」 기준 — 그 주에 풀어야 하는 문제지를 그 주에 넣는다. */
  var dueBy = w62uDueByCard_();

  var stuBy = {};
  (stu.rows || []).forEach(function (r) {
    var id = String(w62uCell_(stu.hdr, r, '학생ID') || '').trim();
    var nm = String(w62uCell_(stu.hdr, r, '학생명') || '').trim();
    if (!id || !nm) return;
    stuBy[nm] = {
      id: id, name: nm,
      grade: String(w62uCell_(stu.hdr, r, '학년') || ''),
      cls: String(w62uCell_(stu.hdr, r, '반') || ''),
      phone: String(w62uCell_(stu.hdr, r, '학부모연락처') || ''),
      status: String(w62uCell_(stu.hdr, r, '재원상태') || '')
    };
  });
  var studs = {}, order = [];
  function ensure(key, name, cls) {
    if (!studs[key]) {
      var s = stuBy[key] || null;
      studs[key] = {
        studentId: s ? s.id : '', name: s ? s.name : (name || ''),
        cls: s ? s.cls : (cls || ''),
        grade: s ? s.grade : '', phone: s ? s.phone : '',
        papers: [], comments: [], days: {}
      };
      order.push(key);
    }
    return studs[key];
  }
  (chk.rows || []).forEach(function (r) {
    var d = w62uRowDate_(chk.hdr, r, dueBy);
    if (!d || d < from || d > to) return;
    var name = String(w62uCell_(chk.hdr, r, '학생명') || '').trim();
    if (!name) return;
    var fill = String(w62uCell_(chk.hdr, r, '기입상태') || '').trim();
    if (fill === '제외') return;                       /* 일반 삭제는 문자에서 뺀다 */
    var ox = w62uOx_(w62uCell_(chk.hdr, r, 'ox_str'));
    var st = ensure(name, name, String(w62uCell_(chk.hdr, r, '반') || ''));
    if (fill === '결석') {
      st.days[d] = st.days[d] || { date: d, papers: [], comments: [], absent: true };
      st.days[d].absent = true;
      st.absentDays = (st.absentDays || 0) + 1;
      return;
    }
    var p = {
      date: d,
      title: String(w62uCell_(chk.hdr, r, '문제지명') || ''),
      q: Number(w62uCell_(chk.hdr, r, '문항수') || ox.length || 0),
      correct: ox.filter(function (x) { return x === 'o'; }).length,
      status: String(w62uCell_(chk.hdr, r, '상태') || ''),
      /* 2026-12-04: 검수표의 「(완)」 표기·확인 필요 표시용 */
      done: (fill === '기입완료' && String(w62uCell_(chk.hdr, r, '상태') || '') === '채점완료'),
      need: (String(w62uCell_(chk.hdr, r, '상태') || '') === '오답완료' && !ox.length)
    };
    if (ox.length) st.papers.push(p);
    st.days[d] = st.days[d] || { date: d, papers: [], comments: [] };
    if (ox.length) st.days[d].papers.push(p);
  });
  (cmt.rows || []).forEach(function (c) {
    var mom = String(c.student || '');
    var st = ensure(mom, mom, '');
    st.comments.push({ date: c.date, tags: c.tags || [], note: c.note || '' });
    st.days[c.date] = st.days[c.date] || { date: c.date, papers: [], comments: [] };
    st.days[c.date].comments.push(c);
  });
  var students = [];
  order.forEach(function (k) {
    var st = studs[k];
    var days = Object.keys(st.days).sort().map(function (d) { return st.days[d]; });
    var rec = {
      studentId: st.studentId, name: st.name, cls: st.cls, grade: st.grade, phone: st.phone,
      days: days, papers: st.papers, comments: st.comments, include: (st.papers.length + st.comments.length) > 0
    };
    rec.autoText = w62uWeeklyText_(rec, { from: from, to: to }, a.monthlyUrl || '');
    rec.text = rec.autoText;
    rec.status = '초안';
    if (rec.include || String(a.includeEmpty) === 'Y') students.push(rec);
  });
  students.sort(function (x, y) {
    return String(x.cls).localeCompare(String(y.cls), 'ko') || String(x.name).localeCompare(String(y.name), 'ko');
  });
  return {
    ok: true, week: { from: from, to: to, label: w62uWeekLabel_(from, to) },
    generatedAt: w62uNow_(), students: students,
    counts: { students: students.length, papers: students.reduce(function (n, s) { return n + s.papers.length; }, 0) }
  };
}
function w62uWeekLabel_(from, to) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from);
  return m ? (m[2] + '월 ' + Math.ceil(Number(m[3]) / 7) + '주 (' + from + ' ~ ' + to + ')') : (from + ' ~ ' + to);
}

/* 승인본 저장 — 시트 「WINNERS_원장일괄안내_v1968」 (기존 열 그대로)
   args: { rows:[{studentId,name,date,text,autoText}], approver, key } */
function w62WeeklyApprove(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var rows = a.rows || [];
  if (!rows.length) return { ok: false, error: '승인할 문구가 없습니다.' };
  var headers = ['학생ID', '학습일', '학생명', '안내문', '상태', '최종수정시각', '수정자', '승인시각', '승인자',
                 '원본자동안내문', '초안기준해시', '검증버전', '알자발송상태', '알자전송일시', '알자발송메모'];
  var read = w62uRead_(W62U.SH_WEEK, headers);
  var sh = read.sh;
  if (!sh) return { ok: false, error: '시트를 찾지 못했습니다: ' + W62U.SH_WEEK };
  var now = w62uNow_();
  var who = String(a.approver || a.admin || '원장');
  var saved = 0;
  rows.forEach(function (r) {
    var sid = String(r.studentId || '');
    var date = w62uDate_(r.date || w62uToday_());
    var text = String(r.text || '');
    if (!sid || !text) return;
    var row = null, rowno = -1;
    for (var i = 0; i < read.rows.length; i++) {
      var rr = read.rows[i];
      if (String(w62uCell_(read.hdr, rr, '학생ID')).trim() === sid &&
          w62uDate_(w62uCell_(read.hdr, rr, '학습일')) === date) { row = rr; rowno = i + 2; break; }
    }
    var obj = {
      '학생ID': sid, '학습일': date, '학생명': String(r.name || ''),
      '안내문': text, '상태': '승인완료', '최종수정시각': now, '수정자': who,
      '승인시각': now, '승인자': who,
      '원본자동안내문': String(r.autoText || ''), '검증버전': 'weekly-v1',
      '알자발송상태': '대기'
    };
    if (row) {
      var vals = read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : w62uCell_(read.hdr, row, h); });
      sh.getRange(rowno, 1, 1, read.hdr.length).setValues([vals]);
    } else {
      var vals2 = read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; });
      sh.appendRow(vals2);
    }
    saved++;
  });
  return { ok: true, saved: saved, message: '승인본 ' + saved + '건을 저장했습니다.' };
}

/* 알자 발송 표시 — 화면에서 실제 발송한 뒤 결과만 적는다 */
function w62WeeklyMarkSent(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var rows = a.rows || [];
  var read = w62uRead_(W62U.SH_WEEK);
  if (!read.sh) return { ok: false, error: '시트를 찾지 못했습니다.' };
  var n = 0;
  rows.forEach(function (r) {
    var sid = String(r.studentId || '');
    var date = w62uDate_(r.date || '');
    for (var i = 0; i < read.rows.length; i++) {
      var rr = read.rows[i];
      if (String(w62uCell_(read.hdr, rr, '학생ID')).trim() === sid &&
          w62uDate_(w62uCell_(read.hdr, rr, '학습일')) === date) {
        var obj = { '알자발송상태': String(r.result || '발송완료'), '알자전송일시': w62uNow_(),
                    '알자발송메모': String(r.memo || '') };
        var vals = read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : w62uCell_(read.hdr, rr, h); });
        read.sh.getRange(i + 2, 1, 1, read.hdr.length).setValues([vals]);
        n++;
        break;
      }
    }
  });
  return { ok: true, saved: n };
}

/* ───────────────────────── 4. 월 1회 분석 ───────────────────────── */

/* 월간 분석 만들기 — args: { ym:'2026-12' } */
function w62MonthlyBuild(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var ym = String(a.ym || w62uToday_().slice(0, 7));
  var from = ym + '-01';
  var nextM = Number(ym.slice(5, 7)) + 1, nextY = Number(ym.slice(0, 4));
  if (nextM > 12) { nextM = 1; nextY++; }
  var to = nextY + '-' + ('0' + nextM).slice(-2) + '-01';
  var chk = w62uRead_(W62U.SH_CHK);
  var stu = w62uRead_(W62U.SH_STU);
  var cmt = w62CommentList({ from: from, to: w62uAddDays_(to, -1) });
  /* 2026-12-04 (지희 님 확정): 월간 분석도 「배부일」 기준 — 그 달에 풀어야 하는 문제지로 센다. */
  var dueBy = w62uDueByCard_();
  var byStu = {};
  function ensure(nm) {
    if (!byStu[nm]) byStu[nm] = { name: nm, papers: [], q: 0, correct: 0, absent: 0, units: {}, tags: {} };
    return byStu[nm];
  }
  (chk.rows || []).forEach(function (r) {
    var d = w62uRowDate_(chk.hdr, r, dueBy);
    if (!d || d < from || d >= to) return;
    var nm = String(w62uCell_(chk.hdr, r, '학생명') || '').trim();
    if (!nm) return;
    var fill = String(w62uCell_(chk.hdr, r, '기입상태') || '').trim();
    var st = ensure(nm);
    if (fill === '결석') { st.absent++; return; }
    if (fill === '제외') return;
    var ox = w62uOx_(w62uCell_(chk.hdr, r, 'ox_str'));
    if (!ox.length) return;
    var title = String(w62uCell_(chk.hdr, r, '문제지명') || '');
    var unit = w62uUnitFromTitle_(title) || w62uNorm_(title);
    var c = ox.filter(function (x) { return x === 'o'; }).length;
    st.papers.push({ date: d, title: title, q: ox.length, correct: c });
    st.q += ox.length; st.correct += c;
    st.units[unit] = st.units[unit] || { q: 0, c: 0 };
    st.units[unit].q += ox.length; st.units[unit].c += c;
  });
  (cmt.rows || []).forEach(function (c) {
    var st = ensure(c.student);
    (c.tags || []).forEach(function (t) { st.tags[t] = (st.tags[t] || 0) + 1; });
  });
  var stuBy = {};
  (stu.rows || []).forEach(function (r) {
    stuBy[String(w62uCell_(stu.hdr, r, '학생명') || '')] = {
      id: String(w62uCell_(stu.hdr, r, '학생ID') || ''),
      cls: String(w62uCell_(stu.hdr, r, '반') || ''),
      grade: String(w62uCell_(stu.hdr, r, '학년') || '')
    };
  });
  var headers = ['월', '학생ID', '학생명', '반', '문제지수', '문항수', '정답수', '정답률', '결석',
                 '주요단원', '태그요약', '분석JSON', '보고서URL', '생성시각'];
  var read = w62uRead_(W62U.SH_MONTH, headers);
  var sh = read.sh;
  var out = [];
  Object.keys(byStu).forEach(function (nm) {
    var st = byStu[nm];
    if (!st.papers.length && !st.absent) return;
    var units = Object.keys(st.units).map(function (u) {
      return { unit: u, q: st.units[u].q, c: st.units[u].c, rate: st.units[u].q ? Math.round(st.units[u].c / st.units[u].q * 100) : 0 };
    }).sort(function (x, y) { return y.q - x.q; });
    var tags = Object.keys(st.tags).map(function (t) { return { tag: t, n: st.tags[t] }; })
      .sort(function (x, y) { return y.n - x.n; });
    var info = stuBy[nm] || {};
    var rec = {
      ym: ym, studentId: info.id || '', name: nm, cls: info.cls || '', grade: info.grade || '',
      papers: st.papers.length, q: st.q, correct: st.correct,
      rate: st.q ? Math.round(st.correct / st.q * 100) : 0,
      absent: st.absent, units: units, tags: tags
    };
    rec.html = w62uMonthlyHtml_(rec);
    out.push(rec);
    /* 시트 저장(같은 월·학생 줄은 덮어쓰기) */
    var row = null, rowno = -1;
    for (var i = 0; i < read.rows.length; i++) {
      var rr = read.rows[i];
      if (String(w62uCell_(read.hdr, rr, '월')) === ym &&
          String(w62uCell_(read.hdr, rr, '학생ID')) === rec.studentId &&
          String(w62uCell_(read.hdr, rr, '학생명')) === nm) { row = rr; rowno = i + 2; break; }
    }
    var obj = {
      '월': ym, '학생ID': rec.studentId, '학생명': nm, '반': rec.cls,
      '문제지수': rec.papers, '문항수': rec.q, '정답수': rec.correct, '정답률': rec.rate,
      '결석': rec.absent,
      '주요단원': units.slice(0, 3).map(function (u) { return u.unit + ' ' + u.rate + '%'; }).join(' / '),
      '태그요약': tags.map(function (t) { return t.tag + '×' + t.n; }).join(', '),
      '분석JSON': JSON.stringify({ papers: rec.papers, q: rec.q, correct: rec.correct, rate: rec.rate, absent: rec.absent, units: units, tags: tags }),
      '생성시각': w62uNow_()
    };
    if (row) {
      var vals = read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : w62uCell_(read.hdr, row, h); });
      sh.getRange(rowno, 1, 1, read.hdr.length).setValues([vals]);
    } else {
      sh.appendRow(read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; }));
    }
  });
  return { ok: true, ym: ym, students: out, count: out.length };
}

/* 학부모용 월간 분석표 HTML (한 학생만 담는다 — 다른 학생 정보 없음) */
function w62uMonthlyHtml_(r) {
  var rows = r.units.map(function (u) {
    return '<tr><td>' + w62uEsc_(u.unit) + '</td><td>' + u.q + '</td><td>' + u.c + '</td><td>' + u.rate + '%</td></tr>';
  }).join('');
  var tags = r.tags.map(function (t) { return '<span class="tg">' + w62uEsc_(t.tag) + ' ×' + t.n + '</span>'; }).join(' ');
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + w62uEsc_(r.name) + ' ' + w62uEsc_(r.ym) + ' 수학 학습 분석</title><style>'
    + 'body{font-family:"Apple SD Gothic Neo","Malgun Gothic",sans-serif;margin:0;background:#f2f6fc;color:#1d2b3a}'
    + '.wrap{max-width:640px;margin:0 auto;padding:18px}'
    + '.card{background:#fff;border:1px solid #dce5ef;border-radius:16px;padding:18px 20px;margin-bottom:12px}'
    + 'h1{font-size:19px;margin:0 0 4px;color:#12447e}h2{font-size:14px;margin:18px 0 8px;color:#174777}'
    + '.sub{color:#6f8093;font-size:13px}.big{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}'
    + '.kpi{flex:1 1 120px;background:#f7fafd;border:1px solid #e4edf6;border-radius:12px;padding:10px 12px}'
    + '.kpi b{display:block;font-size:22px;color:#0f6b64}.kpi span{font-size:12px;color:#6f8093}'
    + 'table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #eef2f7;padding:7px 4px;text-align:left}'
    + 'th{color:#6f8093;font-size:12px}td:nth-child(2),td:nth-child(3),td:nth-child(4){text-align:right}'
    + '.tg{display:inline-block;background:#fff1e6;color:#a4530a;border-radius:20px;padding:3px 10px;font-size:12px;margin:0 4px 4px 0}'
    + '.foot{font-size:12px;color:#8fa0b1;text-align:center;margin:10px 0 24px}'
    + '</style></head><body><div class="wrap"><div class="card">'
    + '<h1>' + w62uEsc_(r.name) + ' · ' + w62uEsc_(r.ym) + ' 하와이매쓰 분석</h1>'
    + '<div class="sub">' + w62uEsc_(r.cls || '') + (r.grade ? ' · ' + w62uEsc_(r.grade) : '') + '</div>'
    + '<div class="big">'
    + '<div class="kpi"><b>' + r.papers + '</b><span>푼 문제지</span></div>'
    + '<div class="kpi"><b>' + r.q + '</b><span>푼 문항</span></div>'
    + '<div class="kpi"><b>' + r.rate + '%</b><span>정답률</span></div>'
    + '<div class="kpi"><b>' + r.absent + '</b><span>결석</span></div>'
    + '</div>'
    + '<h2>단원별 정답률</h2><table><tr><th>단원</th><th>문항</th><th>정답</th><th>정답률</th></tr>' + rows + '</table>'
    + (tags ? '<h2>이번 달 수업 코멘트</h2><div>' + tags + '</div>' : '')
    + '</div><div class="foot">위너스해법영수학원 · 하와이매쓰 학습 분석</div></div></body></html>';
}
function w62uEsc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* 월간 분석표를 학부모가 링크로 바로 볼 수 있게 만든다.
   · 구글 문서(Docs)로 만들어 「링크 있는 사람 보기」로 공유한다 — 휴대폰에서도 바로 열린다.
   · 한 학생 문서에는 그 학생 자료만 들어간다(다른 학생 정보 없음).
   · 같은 달에 다시 발행하면 같은 문서를 새 내용으로 고쳐 쓴다(주소 그대로).
   args: { ym, studentId(없으면 그 달 전원), key }  → { ok, ym, published:[{studentId,name,url}] }
*/
function w62MonthlyPublish(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var ym = String(a.ym || w62uToday_().slice(0, 7));
  var built = w62MonthlyBuild({ ym: ym, key: a.key });
  if (!built.ok) return built;
  var folder;
  var it = DriveApp.getFoldersByName(W62U.DRIVE_FOLDER);
  folder = it.hasNext() ? it.next() : DriveApp.createFolder(W62U.DRIVE_FOLDER);
  var out = [];
  built.students.forEach(function (r) {
    if (a.studentId && String(a.studentId) !== String(r.studentId)) return;
    var title = '하와이분석_' + (r.studentId || r.name) + '_' + ym;
    var doc = null;
    var files = folder.getFilesByName(title);
    while (files.hasNext()) {
      var f0 = files.next();
      if (f0.getMimeType() === MimeType.GOOGLE_DOCS) { doc = DocumentApp.openById(f0.getId()); break; }
    }
    if (!doc) {
      doc = DocumentApp.create(title);
      try { DriveApp.getFileById(doc.getId()).moveTo(folder); } catch (e) { }
    }
    var body = doc.getBody();
    body.clear();
    var h = body.appendParagraph(r.name + ' · ' + ym + ' 하와이매쓰 분석');
    h.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    body.appendParagraph([r.cls || '', r.grade || ''].filter(Boolean).join(' · '))
      .setForegroundColor('#6f8093');
    body.appendParagraph('푼 문제지 ' + r.papers + '장 · 푼 문항 ' + r.q + '개 · 정답률 ' + r.rate + '% · 결석 ' + r.absent + '회')
      .setBold(true);
    body.appendParagraph('단원별 정답률').setHeading(DocumentApp.ParagraphHeading.HEADING2);
    var rows = [['단원', '문항', '정답', '정답률']];
    (r.units || []).forEach(function (u) { rows.push([u.unit, String(u.q), String(u.c), u.rate + '%']); });
    if (rows.length > 1) {
      var tb = body.appendTable(rows);
      tb.setBorderColor('#dce5ef');
    } else {
      body.appendParagraph('이번 달 채점 기록이 없습니다.');
    }
    if ((r.tags || []).length) {
      body.appendParagraph('수업 코멘트').setHeading(DocumentApp.ParagraphHeading.HEADING2);
      body.appendParagraph(r.tags.map(function (t) { return t.tag + ' ×' + t.n; }).join(' · '));
    }
    body.appendParagraph('위너스해법영수학원 · 하와이매쓰 학습 분석').setForegroundColor('#8fa0b1');
    doc.saveAndClose();
    var file = DriveApp.getFileById(doc.getId());
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { }
    var url = doc.getUrl();
    /* 시트의 보고서URL 칸 갱신 */
    var read = w62uRead_(W62U.SH_MONTH);
    for (var i = 0; i < read.rows.length; i++) {
      var rr = read.rows[i];
      if (String(w62uCell_(read.hdr, rr, '월')) === ym &&
          String(w62uCell_(read.hdr, rr, '학생ID')) === String(r.studentId) &&
          String(w62uCell_(read.hdr, rr, '학생명')) === String(r.name)) {
        var vals = read.hdr.map(function (h2) {
          if (h2 === '보고서URL') return url;
          return w62uCell_(read.hdr, rr, h2);
        });
        read.sh.getRange(i + 2, 1, 1, read.hdr.length).setValues([vals]);
        break;
      }
    }
    out.push({ studentId: r.studentId, name: r.name, url: url });
  });
  return { ok: true, ym: ym, published: out };
}

/* ───────────────────────── 5. 매일 누적 저장 ───────────────────────── */
/* 그 날의 학습 결과 + 코멘트를 한 줄로 남긴다(발송하지 않는다).
   args: { date:'YYYY-MM-DD', key } */
function w62DailyLog(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var date = w62uDate_(a.date || w62uToday_());
  var headers = ['기준일', '학생ID', '학생명', '반', '과목', '학습요약', '코멘트', '태그', '선생님', '저장시각'];
  var read = w62uRead_(W62U.SH_DAILY, headers);
  var sh = read.sh;
  var chk = w62uRead_(W62U.SH_CHK);
  var stu = w62uRead_(W62U.SH_STU);
  var cmt = w62CommentList({ date: date });
  var cmtBy = {};
  (cmt.rows || []).forEach(function (c) { cmtBy[c.student || c.studentId] = c; });
  var stuBy = {};
  (stu.rows || []).forEach(function (r) {
    stuBy[String(w62uCell_(stu.hdr, r, '학생명') || '')] = {
      id: String(w62uCell_(stu.hdr, r, '학생ID') || ''),
      cls: String(w62uCell_(stu.hdr, r, '반') || '')
    };
  });
  var by = {}, order = [];
  (chk.rows || []).forEach(function (r) {
    if (w62uDate_(w62uCell_(chk.hdr, r, '기준일')) !== date) return;
    var nm = String(w62uCell_(chk.hdr, r, '학생명') || '').trim();
    if (!nm) return;
    var fill = String(w62uCell_(chk.hdr, r, '기입상태') || '').trim();
    if (fill === '제외') return;
    var ox = w62uOx_(w62uCell_(chk.hdr, r, 'ox_str'));
    if (!by[nm]) { by[nm] = { name: nm, lines: [], q: 0, c: 0, absent: false, cls: String(w62uCell_(chk.hdr, r, '반') || '') }; order.push(nm); }
    var st = by[nm];
    if (fill === '결석') { st.absent = true; st.lines.push('결석'); return; }
    if (!ox.length) return;
    var c = ox.filter(function (x) { return x === 'o'; }).length;
    st.lines.push(String(w62uCell_(chk.hdr, r, '문제지명') || '') + ' (' + c + '/' + ox.length + ')');
    st.q += ox.length; st.c += c;
  });
  var n = 0;
  order.forEach(function (nm) {
    var st = by[nm];
    if (!st.lines.length) return;
    var info = stuBy[nm] || {};
    var c = cmtBy[nm] || null;
    var summary = st.absent && !st.q ? '결석' :
      (st.lines.join(' · ') + (st.q ? ' — 정답률 ' + Math.round(st.c / st.q * 100) + '%' : ''));
    var obj = {
      '기준일': date, '학생ID': info.id || (c ? c.studentId : ''), '학생명': nm, '반': info.cls || st.cls,
      '과목': '수학', '학습요약': summary,
      '코멘트': c ? c.text : '', '태그': c ? (c.tags || []).join(', ') : '',
      '선생님': c ? c.teacher : '', '저장시각': w62uNow_()
    };
    var row = null, rowno = -1;
    for (var i = 0; i < read.rows.length; i++) {
      if (w62uDate_(w62uCell_(read.hdr, read.rows[i], '기준일')) === date &&
          String(w62uCell_(read.hdr, read.rows[i], '학생명')) === nm) { row = read.rows[i]; rowno = i + 2; break; }
    }
    if (row) {
      var vals = read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : w62uCell_(read.hdr, row, h); });
      sh.getRange(rowno, 1, 1, read.hdr.length).setValues([vals]);
    } else {
      sh.appendRow(read.hdr.map(function (h) { return obj[h] !== undefined ? obj[h] : ''; }));
    }
    n++;
  });
  return { ok: true, date: date, saved: n };
}

/* ───────────────────────── 6. 오프라인책 오답인쇄 — 학원 PC 대기열 ───────────────────────── */
/* 화면(math-wrong.html)이 [오프라인책 오답인쇄]로 만든 요청을 학원 PC(printqueue.py)가 가져간다.
   PC 는 gog 가 없어 이 웹앱으로만 시트를 읽고 쓴다.
   흐름: pending → (claim) processing → (build PDF·인쇄) → done | error
   · 상태 값은 화면 폴링과 같은 영문 소문자(pending·processing·done·error)를 쓴다.
   · D(학생명)·E(학생ID) 등 다른 칸은 건드리지 않는다(상태·처리시각·결과PDF·비고만). */
var W62P = {
  SH: 'WINNERS_수학인쇄요청_v1',
  TOKEN_PROP: 'W62_PRINT_TOKEN',
  TOKEN_DEFAULT: 'WPRINT-2026-4c1a',
  HEAD: ['요청ID', '요청시각', '상태', '학생명', '학생ID', '교재ID', '교재명',
         '쪽수', '문항번호', '채점선생님', '처리시각', '결과PDF', '비고', '쪽별문항']
};
function w62PrintTokenOk_(a) {
  var want = W62P.TOKEN_DEFAULT;
  try {
    var p = PropertiesService.getScriptProperties().getProperty(W62P.TOKEN_PROP);
    if (p) want = String(p);
  } catch (e) { }
  return String((a && a.token) || '') === want;
}
/* 시트 칸 → 문자열. 쪽수('8-9')가 날짜로 바뀌어 있어도 읽을 수 있게 글자로 맞춘다. */
function w62PrintText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd');
  return String(v == null ? '' : v).replace(/\s+$/, '').replace(/^\s+/, '');
}
function w62PrintIsPending_(st) {
  var s = String(st || '').trim().toLowerCase();
  return s === '' || s === 'pending' || s === '대기' || s === '요청' || s === '요청됨';
}
/* 처리 중인 채로 멈춘 요청까지 다시 가져올 때 쓰는 경과(분). 읽을 수 없으면 -1. */
function w62PrintAgeMin_(hdr, row) {
  var v = w62uCell_(hdr, row, '처리시각');
  if (!v) return -1;
  var t;
  if (v instanceof Date) t = v.getTime();
  else t = Date.parse(String(v).replace(' ', 'T'));
  if (isNaN(t)) return -1;
  return (new Date().getTime() - t) / 60000;
}
function w62PrintObj_(hdr, row, id, st, rowno) {
  return {
    row: rowno,
    id: id,
    at: w62PrintText_(w62uCell_(hdr, row, '요청시각')),
    state: st,
    student: w62PrintText_(w62uCell_(hdr, row, '학생명')),
    sid: w62PrintText_(w62uCell_(hdr, row, '학생ID')),
    book: w62PrintText_(w62uCell_(hdr, row, '교재ID')),
    bookTitle: w62PrintText_(w62uCell_(hdr, row, '교재명')),
    pages: w62PrintText_(w62uCell_(hdr, row, '쪽수')),
    nos: w62PrintText_(w62uCell_(hdr, row, '문항번호')),
    teacher: w62PrintText_(w62uCell_(hdr, row, '채점선생님')),
    done: w62PrintText_(w62uCell_(hdr, row, '처리시각')),
    pdf: w62PrintText_(w62uCell_(hdr, row, '결과PDF')),
    note: w62PrintText_(w62uCell_(hdr, row, '비고')),
    byPage: w62PrintText_(w62uCell_(hdr, row, '쪽별문항'))
  };
}
/* 시트 탭 찾기 — 이름이 정확히 같지 않으면 공백·밑줄만 다른 탭까지 찾고, 없으면 null. */
function w62PrintSheet_() {
  /* 이름이 정확히 같은 탭을 먼저, 없으면 공백·밑줄만 다른 탭을 찾는다.
     (없는 이름으로 새 탭을 만들면 빈 탭이 생겨 대기열이 영영 비어 보이므로 만들지 않는다.) */
  var ss = w62uSs_();
  var sh = null;
  try { sh = ss.getSheetByName(W62P.SH); } catch (e) { sh = null; }
  if (sh) return sh;
  var want = String(W62P.SH).replace(/[\s_]+/g, '').toLowerCase();
  var all = [];
  try { all = ss.getSheets() || []; } catch (e) { all = []; }
  for (var i = 0; i < all.length; i++) {
    var nm = String(all[i].getName() || '').replace(/[\s_]+/g, '').toLowerCase();
    if (nm === want) return all[i];
  }
  return null;
}
function w62PrintRead_() {
  var sh = w62PrintSheet_();
  if (!sh) return null;
  var lastRow = sh.getLastRow(), lastCol = Math.max(sh.getLastColumn(), W62P.HEAD.length, 1);
  if (lastRow < 1) return { sh: sh, hdr: W62P.HEAD.slice(), rows: [] };
  var values = sh.getRange(1, 1, lastRow, lastCol).getValues();
  var hdr = (values[0] || []).map(function (x) { return String(x || '').trim(); });
  return { sh: sh, hdr: hdr, rows: values.slice(1) };
}
function w62PrintFindById_(id) {
  var read = w62PrintRead_();
  if (!read) return null;
  for (var i = 0; i < read.rows.length; i++) {
    var r = read.rows[i];
    if (w62PrintText_(w62uCell_(read.hdr, r, '요청ID')) === id) {
      return { sh: read.sh, hdr: read.hdr, row: r, rowno: i + 2,
               state: w62PrintText_(w62uCell_(read.hdr, r, '상태')) };
    }
  }
  return null;
}
/* 상태·처리시각·결과PDF·비고만 적는다(D·E 등 다른 칸은 그대로). */
function w62PrintWrite_(f, state, pdf, note) {
  var hdr = f.hdr, row = (f.row || []).slice();
  while (row.length < hdr.length) row.push('');
  function set(name, val) {
    var i = w62uIdx_(hdr, name);
    if (i >= 0) row[i] = val;
  }
  set('상태', state);
  set('처리시각', w62uNow_());
  set('결과PDF', pdf || '');
  if (note !== undefined && note !== null) set('비고', note);
  f.sh.getRange(f.rowno, 1, 1, Math.max(hdr.length, row.length)).setValues([row]);
}

/* 대기 목록 — 학원 PC 가 10초마다 부른다.
   args: { token, limit:5, stale:0(분) }
   stale>0 이면, 처리 중(processing)인 채로 그 시간이 지난 요청도 pending 으로 다시 내려 준다
   (PC 가 꺼져 claim 만 남은 요청을 되살린다 — stale:true 표시). */
function w62PrintPending(a) {
  a = a || {};
  if (!w62PrintTokenOk_(a)) return { ok: false, error: 'TOKEN' };
  var read = w62PrintRead_();
  if (!read) return { ok: false, error: '시트를 찾지 못했습니다: ' + W62P.SH };
  var lim = Number(a.limit || 5);
  if (!(lim > 0)) lim = 5;
  if (lim > 20) lim = 20;
  var stale = Number(a.stale || 0);
  var out = [];
  for (var i = 0; i < read.rows.length && out.length < lim; i++) {
    var r = read.rows[i];
    var id = w62PrintText_(w62uCell_(read.hdr, r, '요청ID'));
    if (!id) continue;
    var st = w62PrintText_(w62uCell_(read.hdr, r, '상태'));
    var pend = w62PrintIsPending_(st);
    var isStale = false;
    if (!pend && stale > 0 && String(st).toLowerCase() === 'processing') {
      var age = w62PrintAgeMin_(read.hdr, r);
      isStale = (age >= 0 && age >= stale);
    }
    if (!pend && !isStale) continue;
    if (!w62PrintText_(w62uCell_(read.hdr, r, '학생명')) &&
        !w62PrintText_(w62uCell_(read.hdr, r, '교재ID'))) continue;
    var o = w62PrintObj_(read.hdr, r, id, pend ? st : 'pending', i + 2);
    if (isStale) { o.stale = true; o.was = st; }
    out.push(o);
  }
  return { ok: true, rows: out, at: w62uNow_() };
}

/* 처리 시작 표시 — 한 대만 잡도록 잠금 안에서 확인하고 적는다.
   args: { token, id, stale:0(분) }
   이미 다른 PC(또는 사람)가 잡았으면 { ok:true, claimed:false, state:'...' } */
function w62PrintClaim(a) {
  a = a || {};
  if (!w62PrintTokenOk_(a)) return { ok: false, error: 'TOKEN' };
  var id = String(a.id || '').trim();
  if (!id) return { ok: false, error: '요청ID 없음' };
  var stale = Number(a.stale || 0);
  var lock = null;
  try { lock = LockService.getScriptLock(); lock.waitLock(10000); } catch (e) { lock = null; }
  try {
    var f = w62PrintFindById_(id);
    if (!f) return { ok: false, error: '요청을 찾지 못했습니다: ' + id + (w62PrintSheet_() ? '' : ' (시트도 없음)') };
    if (!w62PrintIsPending_(f.state)) {
      var canTake = false;
      if (stale > 0 && String(f.state).toLowerCase() === 'processing') {
        var age = w62PrintAgeMin_(f.hdr, f.row);
        canTake = (age >= 0 && age >= stale);
      }
      if (!canTake) return { ok: true, claimed: false, id: id, state: f.state };
    }
    w62PrintWrite_(f, 'processing', '', '학원 PC 처리 중');
    return { ok: true, claimed: true, id: id, row: f.rowno };
  } finally {
    try { if (lock) lock.releaseLock(); } catch (e) { }
  }
}

/* 결과 기록 — args: { token, id, state:'done'|'error', pdf:'파일명', note:'...' } */
function w62PrintDone(a) {
  a = a || {};
  if (!w62PrintTokenOk_(a)) return { ok: false, error: 'TOKEN' };
  var id = String(a.id || '').trim();
  if (!id) return { ok: false, error: '요청ID 없음' };
  var st = String(a.state || 'done').trim().toLowerCase();
  if (st !== 'done' && st !== 'error') st = 'error';
  var f = w62PrintFindById_(id);
  if (!f) return { ok: false, error: '요청을 찾지 못했습니다: ' + id + (w62PrintSheet_() ? '' : ' (시트도 없음)') };
  var note = (a.note === undefined || a.note === null) ? '' : String(a.note).slice(0, 200);
  w62PrintWrite_(f, st, String(a.pdf || ''), note);
  return { ok: true, id: id, state: st, row: f.rowno };
}

/* 브리지 화이트리스트에 넣을 이름 (참고용) */
/* ═══════════ 2026-12-13: 1학기 빈칸책자 「📝 개념 쪽지시험」 ═══════════
   유지희 님 측 요청 — 빈칸책자 답지(5과정 26단원 · 130회차 · 650문항)을 회차별 O/X로 채점해 기록한다.
   · 새 시트 탭 「빈칸쪽지시험_기록」을 필요할 때 만든다(머리글 1행 고정).
   · 한 회차 = 5문항(문항당 20점 · 100점 만점), 80점 이상 통과 · 80점 미만 재시.
   · 같은 학생·단원·회차를 다시 보면 차수(1차 초시 / 2차 재시 / N차)가 늘어나고 앞 기록을 덮어쓰지 않는다.
     같은 차수를 다시 저장하면 그 차수 한 줄만 고친다(선생님이 잘못 눌렀을 때 수정용).
   · 회차 구성은 답지 기준 「용어·공식 빈칸 3 + 기본 연산 2」 고정 — 유형(kinds)이 다르면 저장을 막는다.
   · 함수: w62BqSave(저장) · w62BqList(조회) · w62BqDelete(삭제) · w62BqSummary(학생별 진도·누적 집계)
   · 라벨: 답지 [개념] 문항 = 「용어·공식 빈칸」(참·거짓 포함), [연산] = 「기본 연산」.
     「개념 이해」 같은 표현은 쓰지 않는다 — 기본 용어·공식을 아예 모르진 않는지 보는 기초 숙지 확인이다.
   · 기존 함수·시트는 건드리지 않는다(새 시트 1장만 만든다).
   · 열: 읽기·수정 판별은 머리글 이름(w62uCell_), 쓰기(appendRow · setValues)는 A열부터 W62BQ.HDR 순서(위치) 기준.
     뒤에 열을 더하는 것은 안전하나, 중간에 열을 끼우거나 순서를 바꾸면 값이 어긎난다(2026-12-13 교차검증 B-2).
*/
var W62BQ = {
  SH: '빈칸쪽지시험_기록',
  HDR: ['기록ID', '날짜', '시각', '과정', '단원번호', '단원명', '회차', '차수', '학생명', '학생ID',
        'O/X', '유형', '문항1', '문항2', '문항3', '문항4', '문항5', '점수', '판정',
        '용어빈칸O', '용어빈칸문항', '용어빈칸률', '기본연산O', '기본연산문항', '기본연산률',
        '선생님', '비고'],
  PASS: 80,
  PT: 20,
  ROUNDS: 5,
  /* 과정별 단원 수 (1학기) — 진도율 분모 = 단원 수 × 5회차 */
  UNITS: { '초5-1': 6, '초6-1': 6, '중1-1': 5, '중2-1': 5, '중3-1': 4 },
  ORDER: ['초5-1', '초6-1', '중1-1', '중2-1', '중3-1']
};

function w62BqSheet_() {
  return w62uSheet_(W62BQ.SH, W62BQ.HDR);
}
/* ── 2026-12-13 (지희 님 지적 #3): 날짜·시각을 한국 시간 문자열로 고정 ────
   · 앱스크립트 setValues/appendRow 는 「사용자가 입력한 것」처럼 값을 해석한다. 그래서
     '2026-12-13 09:15:00' 같은 문자열이 시트 시간대(스크립트·시트 설정이 한국이 아니면)로 Date 로 바뀌고,
     다시 읽으면 'Sat Dec 13 2026 …'(영문) 이거나 시간대 차이만큼 밀려 「내일 새벽」이 되었다.
   · 그래서 「날짜」「시각」 두 열은 시트에서 일반 텍스트(@)로 두고 문자열 그대로 적는다.
   · 이미 Date 로 바뀌어 버린 줄은 「시트 시간대」로 다시 적으면 처음 적으려던 벽시계(한국 시간)로 돌아오므로,
     그렇게 찾아 문자열로 고쳤다. */
function w62BqTz_() {
  try { return w62uSs_().getSpreadsheetTimeZone() || 'Asia/Seoul'; } catch (e) { return 'Asia/Seoul'; }
}
function w62BqWall_(v, kind) {
  var atFmt = 'yyyy-MM-dd HH:mm:ss', dFmt = 'yyyy-MM-dd';
  if (v instanceof Date) {
    try { return Utilities.formatDate(v, w62BqTz_(), kind === 'date' ? dFmt : atFmt); } catch (e) { }
    return '';
  }
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var m = /(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (m) {
    var y = m[1], mo = ('0' + m[2]).slice(-2), da = ('0' + m[3]).slice(-2);
    if (kind === 'date') return y + '-' + mo + '-' + da;
    return y + '-' + mo + '-' + da + ' ' + ('0' + (m[4] || '0')).slice(-2) + ':'
      + ('0' + (m[5] || '00')).slice(-2) + ':' + ('0' + (m[6] || '00')).slice(-2);
  }
  if (/[A-Za-z]{3}/.test(s)) {          /* 영문 Date 문자열이 남아 있으면 읽어서 한국 시간으로 */
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      try { return Utilities.formatDate(d, 'Asia/Seoul', kind === 'date' ? dFmt : atFmt); } catch (e) { }
    }
  }
  return s;
}
/* 「날짜」「시각」 두 열을 텍스트로 두고, Date 로 남은 값을 벽시계 문자열로 고친다. */
function w62BqTextCols_(sh) {
  if (!sh) return;
  try {
    var idx = W62BQ.HDR.indexOf('날짜') + 1;      /* 2열부터 2칸(날짜·시각) */
    if (idx < 1) return;
    sh.getRange(1, idx, Math.max(sh.getMaxRows(), 2), 2).setNumberFormat('@');
    var last = sh.getLastRow();
    if (last >= 2) {
      var n = last - 1;
      var vals = sh.getRange(2, idx, n, 2).getValues();
      var fixed = false;
      for (var i = 0; i < n; i++) {
        for (var j = 0; j < 2; j++) {
          if (vals[i][j] instanceof Date) {
            vals[i][j] = w62BqWall_(vals[i][j], j === 0 ? 'date' : 'at');
            fixed = true;
          }
        }
      }
      if (fixed) sh.getRange(2, idx, n, 2).setValues(vals);
    }
  } catch (e) { }
}
/* 저장·조회·삭제·집계가 모두 같은 준비(시트 열 서식·이전 날짜값 정리)를 거치게 한다 */
function w62BqReady_() {
  var sh = w62BqSheet_();
  w62BqTextCols_(sh);
  return sh;
}
function w62BqId_(course, unitNo, round, student, attempt) {
  return [course, Number(unitNo), Number(round), student, Number(attempt)].join('|');
}
/* O/X 5개 + 문항 유형(B=용어·공식 빈칸, C=기본 연산) → 점수·판정·정답 수
   화면(math-wrong.html)의 bqScore()와 같은 규칙이다. */
function w62BqScore_(ox, kinds) {
  ox = String(ox || '').toUpperCase();
  kinds = String(kinds || 'BCBBC').toUpperCase();
  var out = { score: 0, pass: '재시', blankT: 0, blankN: 0, calcT: 0, calcN: 0, blankRate: 0, calcRate: 0 };
  for (var i = 0; i < W62BQ.ROUNDS; i++) {
    var ch = ox.charAt(i);
    var isB = kinds.charAt(i) !== 'C';
    if (isB) out.blankN++; else out.calcN++;
    if (ch === 'O') {
      out.score += W62BQ.PT;
      if (isB) out.blankT++; else out.calcT++;
    }
  }
  out.pass = out.score >= W62BQ.PASS ? '통과' : '재시';
  out.blankRate = out.blankN ? Math.round(out.blankT * 100 / out.blankN) : 0;
  out.calcRate = out.calcN ? Math.round(out.calcT * 100 / out.calcN) : 0;
  return out;
}
/* 시트 한 줄 → 화면이 쓰는 객체 */
function w62BqObj_(hdr, row) {
  var o = {
    id: String(w62uCell_(hdr, row, '기록ID') || ''),
    date: w62BqWall_(w62uCell_(hdr, row, '날짜'), 'date'),
    at: w62BqWall_(w62uCell_(hdr, row, '시각'), 'at'),
    course: String(w62uCell_(hdr, row, '과정') || ''),
    unitNo: Number(w62uCell_(hdr, row, '단원번호') || 0),
    unitName: String(w62uCell_(hdr, row, '단원명') || ''),
    round: Number(w62uCell_(hdr, row, '회차') || 0),
    attempt: Number(w62uCell_(hdr, row, '차수') || 0),
    student: String(w62uCell_(hdr, row, '학생명') || ''),
    studentId: String(w62uCell_(hdr, row, '학생ID') || ''),
    ox: String(w62uCell_(hdr, row, 'O/X') || '').toUpperCase(),
    kinds: String(w62uCell_(hdr, row, '유형') || '').toUpperCase(),
    teacher: String(w62uCell_(hdr, row, '선생님') || ''),
    note: String(w62uCell_(hdr, row, '비고') || '')
  };
  if (o.kinds.length !== 5) o.kinds = 'BCBBC';
  var sc = w62BqScore_(o.ox, o.kinds);
  var score = w62uCell_(hdr, row, '점수');
  var pass = String(w62uCell_(hdr, row, '판정') || '');
  o.score = (score === '' || score == null) ? sc.score : Number(score);
  o.pass = pass || sc.pass;
  var bt = w62uCell_(hdr, row, '용어빈칸O');
  var bn = w62uCell_(hdr, row, '용어빈칸문항');
  var ct = w62uCell_(hdr, row, '기본연산O');
  var cn = w62uCell_(hdr, row, '기본연산문항');
  o.blankT = (bt === '' || bt == null) ? sc.blankT : Number(bt);
  o.blankN = (bn === '' || bn == null) ? sc.blankN : Number(bn);
  o.calcT = (ct === '' || ct == null) ? sc.calcT : Number(ct);
  o.calcN = (cn === '' || cn == null) ? sc.calcN : Number(cn);
  o.blankRate = o.blankN ? Math.round(o.blankT * 100 / o.blankN) : 0;
  o.calcRate = o.calcN ? Math.round(o.calcT * 100 / o.calcN) : 0;
  return o;
}
function w62BqFind_(sh, id) {
  var lastRow = sh.getLastRow();
  if (lastRow < 2) return null;
  var hdr = W62BQ.HDR;
  var values = sh.getRange(1, 1, lastRow, Math.max(sh.getLastColumn(), hdr.length)).getValues();
  var h = values[0].map(function (x) { return String(x || '').trim(); });
  for (var i = 1; i < values.length; i++) {
    if (String(w62uCell_(h, values[i], '기록ID')).trim() === String(id)) {
      return { rowno: i + 1, obj: w62BqObj_(h, values[i]) };
    }
  }
  return null;
}

/* ── 저장: 같은 학생·단원·회차라도 차수가 다르면 새 줄(이력), 같은 차수면 그 줄만 수정 ── */
function w62BqSave(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var course = w62uNorm_(a.course);
  var student = w62uNorm_(a.student);
  var unitNo = Number(a.unitNo || 0);
  var round = Number(a.round || 0);
  var attempt = Number(a.attempt || 0);
  if (!course || !student) return { ok: false, error: '과정·학생을 함께 보내 주세요.' };
  if (!W62BQ.UNITS[course]) return { ok: false, error: '알 수 없는 과정입니다: ' + course };
  if (!(unitNo >= 1 && unitNo <= W62BQ.UNITS[course])) return { ok: false, error: '단원번호가 올바르지 않습니다.' };
  if (!(round >= 1 && round <= W62BQ.ROUNDS)) return { ok: false, error: '회차는 1~5 입니다.' };
  if (!(attempt >= 1 && attempt <= 9)) return { ok: false, error: '차수는 1~9 입니다.' };
  var ox = String(a.ox || '').toUpperCase().replace(/\s+/g, '');
  if (ox.length !== W62BQ.ROUNDS || /[^OX]/.test(ox)) return { ok: false, error: 'O/X 다섯 개가 필요합니다.' };
  var kinds = String(a.kinds || '').toUpperCase().replace(/\s+/g, '');
  if (!kinds) kinds = 'BCBBC';
  if (kinds.length !== W62BQ.ROUNDS || /[^BC]/.test(kinds)) return { ok: false, error: '문항 유형이 올바르지 않습니다.' };
  /* 회차 구성은 답지 기준 「용어·공식 빈칸 3 + 기본 연산 2」로 고정이다(130회차 전부 확인).
     화면이 유형을 잘못 보내면 점수는 남아도 정답률이 뒤집히므로 저장을 막는다. */
  var nB = kinds.split('B').length - 1;
  if (nB !== 3) return { ok: false, error: '문항 유형은 「용어·공식 빈칸 3 + 기본 연산 2」여야 합니다: ' + kinds };
  var sc = w62BqScore_(ox, kinds);
  var sh = w62BqReady_();
  if (!sh) return { ok: false, error: '빈칸쪽지시험 시트를 열지 못했습니다.' };
  var id = w62BqId_(course, unitNo, round, student, attempt);
  var found = w62BqFind_(sh, id);
  var now = w62uNow_();          /* Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss') */
  var today = now.slice(0, 10);
  var rec = {
    '기록ID': id,
    /* 2026-12-13 (지적 #3): 날짜·시각은 저장한 그 순간의 한국 시간.
       지난 차수를 고쳐 저장할 때도 「마지막으로 저장한 시각」으로 맞춘다(화면과 시트가 같은 값). */
    '날짜': today,
    '시각': now,
    '과정': course,
    '단원번호': unitNo,
    '단원명': w62uNorm_(a.unitName),
    '회차': round,
    '차수': attempt,
    '학생명': student,
    '학생ID': w62uNorm_(a.studentId),
    'O/X': ox,
    '유형': kinds,
    '문항1': ox.charAt(0), '문항2': ox.charAt(1), '문항3': ox.charAt(2),
    '문항4': ox.charAt(3), '문항5': ox.charAt(4),
    '점수': sc.score,
    '판정': sc.pass,
    '용어빈칸O': sc.blankT, '용어빈칸문항': sc.blankN, '용어빈칸률': sc.blankRate,
    '기본연산O': sc.calcT, '기본연산문항': sc.calcN, '기본연산률': sc.calcRate,
    '선생님': w62uNorm_(a.teacher || a.admin || '선생님'),
    '비고': w62uNorm_(a.note)
  };
  var row = W62BQ.HDR.map(function (h) { return rec[h] !== undefined ? rec[h] : ''; });
  if (found) sh.getRange(found.rowno, 1, 1, W62BQ.HDR.length).setValues([row]);
  else sh.appendRow(row);
  return { ok: true, saved: true, updated: !!found, id: id, sheet: W62BQ.SH,
           row: w62BqObj_(W62BQ.HDR, row) };
}

/* ── 조회: 기록 전체(또는 과정·학생·단원·회차로 걸러서) ── */
function w62BqList(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  w62BqReady_();
  var r = w62uRead_(W62BQ.SH, W62BQ.HDR);
  var out = [];
  (r.rows || []).forEach(function (row) {
    var o = w62BqObj_(r.hdr, row);
    if (!o.id) return;
    if (a.course && o.course !== a.course) return;
    if (a.student && o.student !== a.student) return;
    if (a.unitNo && o.unitNo !== Number(a.unitNo)) return;
    if (a.round && o.round !== Number(a.round)) return;
    if (a.studentId && o.studentId && o.studentId !== String(a.studentId)) return;
    out.push(o);
  });
  var ord = W62BQ.ORDER;
  out.sort(function (p, q) {
    var cp = ord.indexOf(p.course), cq = ord.indexOf(q.course);
    if (cp !== cq) return cp - cq;
    if (p.unitNo !== q.unitNo) return p.unitNo - q.unitNo;
    if (p.round !== q.round) return p.round - q.round;
    if (p.student !== q.student) return p.student < q.student ? -1 : 1;
    return p.attempt - q.attempt;
  });
  return { ok: true, today: w62uToday_(), sheet: W62BQ.SH, total: out.length, rows: out };
}

/* ── 삭제: 기록ID 한 줄 ── */
function w62BqDelete(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  var id = String(a.id || '').trim();
  if (!id) return { ok: false, error: '기록ID가 없습니다.' };
  var sh = w62BqReady_();
  if (!sh) return { ok: false, error: '빈칸쪽지시험 시트를 열지 못했습니다.' };
  var found = w62BqFind_(sh, id);
  if (!found) return { ok: false, error: '기록을 찾지 못했습니다: ' + id };
  sh.deleteRow(found.rowno);
  return { ok: true, deleted: 1, id: id, removed: found.obj };
}

/* ── 학생별 집계: 1학기 단원 진도율 · 누적 평균(점수·용어·공식률·기본 연산률) ──
   진도율 = 통과한 회차 수 ÷ (과정 단원 수 × 5). 누적 평균은 회차마다 마지막 차수 결과로 센다.
   args: { course?, student?, key }
   반환: { ok, today, students:[{course, student, rounds, passed, progress, done, retests,
                                  avgScore, blankRate, calcRate, lastAt}], courses:[…] } */
function w62BqSummary(a) {
  a = a || {};
  if (!w62uKeyOk_(a)) return { ok: false, error: 'KEY' };
  w62BqReady_();
  var r = w62uRead_(W62BQ.SH, W62BQ.HDR);
  var by = {};                       /* course|student → { rounds:{unit|round: rec} } */
  (r.rows || []).forEach(function (row) {
    var o = w62BqObj_(r.hdr, row);
    if (!o.id) return;
    if (a.course && o.course !== a.course) return;
    if (a.student && o.student !== a.student) return;
    var k = o.course + '|' + o.student;
    if (!by[k]) by[k] = { course: o.course, student: o.student, rounds: {}, attempts: 0, lastAt: '' };
    var g = by[k];
    g.attempts++;
    if (o.at > g.lastAt) g.lastAt = o.at;
    var rk = o.unitNo + '|' + o.round;
    if (!g.rounds[rk] || g.rounds[rk].attempt < o.attempt) g.rounds[rk] = o;
  });
  var students = [], courses = {}, excludedTest = 0;
  Object.keys(by).forEach(function (k) {
    var g = by[k];
    /* 2026-12-13 (지희 님 지적 #7): 이름에 「테스트」가 든 계정은 통계·인원수·평균에서 뺀다.
       기록은 시트에 그대로 남아 있고, 몇 명을 뺐는지만 알려 준다. */
    if (/테스트/.test(g.student)) { excludedTest++; return; }
    var total = (W62BQ.UNITS[g.course] || 0) * W62BQ.ROUNDS;
    var passed = 0, done = 0, sScore = 0, bt = 0, bn = 0, ct = 0, cn = 0, retests = 0;
    Object.keys(g.rounds).forEach(function (rk) {
      var o = g.rounds[rk];
      done++;
      sScore += o.score;
      bt += o.blankT; bn += o.blankN; ct += o.calcT; cn += o.calcN;
      if (o.pass === '통과') passed++;
      retests += Math.max(0, o.attempt - 1);
    });
    var row = {
      course: g.course, student: g.student,
      rounds: total, passed: passed, done: done, retests: retests,
      progress: total ? Math.round(passed * 100 / total) : 0,
      avgScore: done ? Math.round(sScore / done) : 0,
      blankRate: bn ? Math.round(bt * 100 / bn) : 0,
      calcRate: cn ? Math.round(ct * 100 / cn) : 0,
      lastAt: g.lastAt
    };
    students.push(row);
    var c = courses[g.course] || (courses[g.course] = {
      course: g.course, students: 0, rounds: total, passed: 0, done: 0,
      _p: 0, _ss: 0, _bt: 0, _bn: 0, _ct: 0, _cn: 0
    });
    c.students++; c.passed += passed; c.done += done;
    /* 과정 평균 점수 = Σ(학생별 마지막 차수 점수) ÷ Σ(응시 회차) — 회차 가중 평균.
       화면 「전체 학생」 과정 평균 줄과 같은 식(bq_patch.js)이다. 2026-12-13 교차검증 A-1 반영. */
    c._p += row.progress; c._ss += sScore;
    c._bt += bt; c._bn += bn; c._ct += ct; c._cn += cn;
  });
  var ord = W62BQ.ORDER;
  students.sort(function (p, q) {
    var cp = ord.indexOf(p.course), cq = ord.indexOf(q.course);
    if (cp !== cq) return cp - cq;
    return p.student < q.student ? -1 : (p.student > q.student ? 1 : 0);
  });
  var cout = Object.keys(courses).map(function (k) {
    var c = courses[k];
    return {
      course: c.course, students: c.students, rounds: c.rounds, passed: c.passed, done: c.done,
      avgProgress: c.students ? Math.round(c._p / c.students) : 0,
      avgScore: c.done ? Math.round(c._ss / c.done) : 0,
      blankRate: c._bn ? Math.round(c._bt * 100 / c._bn) : 0,
      calcRate: c._cn ? Math.round(c._ct * 100 / c._cn) : 0
    };
  });
  cout.sort(function (p, q) { return ord.indexOf(p.course) - ord.indexOf(q.course); });
  return { ok: true, today: w62uToday_(), sheet: W62BQ.SH,
           pass: W62BQ.PASS, students: students, courses: cout, excludedTest: excludedTest,
           note: '진도율 = 통과 회차 ÷ (단원 수 × 5). 누적 평균은 회차별 마지막 차수 기준. '
               + '「용어·공식 빈칸」은 답지 [개념] 3문항, 「기본 연산」은 [연산] 2문항 정답률입니다. '
               + '이름에 「테스트」가 들어간 계정 ' + excludedTest + '명은 통계·인원수·평균에서 제외했습니다.' };
}

function w62UpgradeFns_() {
  return ['w62HyList2', 'w62HySkip', 'w62HyAbsent', 'w62HySkipMany', 'w62CommentSaveMany',
          'w62WeekBoard',
          'w62CommentSave', 'w62CommentList', 'w62WbCommentSave', 'w62WbCommentList',
          'w62WeeklyDraft', 'w62WeeklyApprove', 'w62WeeklyMarkSent',
          'w62MonthlyBuild', 'w62MonthlyPublish', 'w62DailyLog',
          'w62PrintPending', 'w62PrintClaim', 'w62PrintDone',
          'w62BqSave', 'w62BqList', 'w62BqDelete', 'w62BqSummary'];
}
