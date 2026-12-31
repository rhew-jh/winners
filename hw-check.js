/* ------------------------------------------------------------------
   WINNERS 통합 숙제 검사 — 공용 위젯 (2026-12-23)
   · math-wrong.html 의 [숙제 검사] 탭(원장 등)과 math-hw-check.html(황인태 전용)이 같이 쓴다.
   · 서버: english_wrong_gas.gs 의 hwu* 엔드포인트(같은 영어 GAS 배포 URL).
       hwuList  { pin, date, filter }      → 날짜별 제출 목록 · 미제출 · 집계
       hwuReview{ pin, submitId, result, reviewNote, solutionReason, donePages?, wrongNumbers?, wrongCount?, totalCount?, wrongRate? }
                                            → 검수 상태 저장 + AI 1차 채점 오답률 확정/수정(보낸 필드만 바뀜)
       hwuPhoto { pin, submitId, idx }     → 사진 원본(확대 보기, base64)
       hwuBoard { pin, date, filter }      → 학생별 진행 책·기준 쪽수·오늘 숙제 없음·주간 누적 + 등록 교재 49권 (filter별 대상 학생)
       hwuSettingSave { pin, studentId, activeBooks?, dailyTargetPages?, includeWeekend? }  → 원장 전용 설정 저장 (v29)
       hwuNoHw { pin, date, studentId, noHw }  → 원장 전용 '오늘 숙제 없음' 체크/해제 (v29)
       hwuStudentHide { pin, studentId }   → 학생 삭제(목록 숨김): 원본 행 삭제 없이 학생관리 재원상태=퇴원
   · 2026-12-29 v36:
       - 기준 쪽수 입력 옆에 명시적인 [수정] 버튼(Enter 도 저장) + 저장 완료 토스트/응답 검증
       - hwuSettingSave 를 학생별 직렬 큐로 보낸다(저장 중에 들어온 삭제·추가를 버리지 않음 — 포커스 이동으로 쪽수 저장이 시작된 직후 × 를
         눌러도 삭제가 이어서 저장된다). 책 추가·삭제는 화면에 먼저 반영
       - 교재 목록 중복 제거를 이름 → 교재ID 기준으로(개념+유형 라이트 중1-2 개념편·유형편처럼 이름이 같은 책이 서로를 목록에서 지우지 않게)
         · 이름이 같은 책은 '이름 · 개념편' 처럼 끝 토큰을 붙여 표시
   · 2026-12-29 v37 — 💬 선생님 코멘트 입력 (숙제 검사 화면 · 황인태 쌤/원장 · math-hw-check.html · math-wrong.html 숙제 검사 탭)
       - 카드마다 코멘트 칸(빠른 태그 8 + 직접 입력 · Enter 또는 [저장] · 저장 토스트), 카드 머리·집계 줄에 저장된 코멘트 미리보기
       - 저장소는 새로 만들지 않고 「코멘트가 모이는 곳」 그대로 — 시트 「WINNERS_수학코멘트_v1」(학생·날짜 한 줄).
         ② 선생님 코멘트 탭·① 숙제오답·⑥ 하와이매쓰 채점과 같은 줄을 수학 GAS 의 기존 API(w62CommentSave·w62CommentList)로 읽고 쓴다.
         (금요일 알자 주간 문자에도 그대로 들어간다)
   · 2026-12-30 v38:
       - 📚 책으로 학생 일괄 배정: [📚 책으로 학생 일괄 배정] → ① 책 1권 고르기(검색 · 개념편/유형편 구분) → ② 학생 여러 명 체크
         (학년 칩 · 이름 검색 · 학년 전체 선택 · 이미 그 책이 있는 학생은 '✓ 이미 있음'으로 잠금) → ③ [선택한 N명에게 추가]
         · 저장은 기존 hwuSettingSave 를 학생별로 차례로(activeBooks 만 보냄 → 기존 책·기준 쪽수·주말 포함 그대로). GAS 변경 없음
       - 화면 순서: 요약/필터 → 숙제 미제출 → 숙제 제출 명단 → 교재 선정(맨 아래)
       - 다시 그려도 화면이 맨 위로 튀지 않는다(keepScroll — 보드·목록을 비우기 전 스크롤 위치를 잡아 두고 되돌림 · 교재 선정 펼침 유지)
       - 사진 모달: ✕ 단추·Esc·배경 탭 닫기, 배경 스크롤 잠금 + overscroll-behavior + touchmove 막기(당겨서 새로고침으로 튕기던 것),
         base64 → Blob objectURL, img onerror → [다시 불러오기] + [원본 드라이브로 열기], 60초 시간초과 안내
       - AI '검토 필요 N문항' 배지는 이미 검수 끝난 카드(통과·보완필요)에서 숨김
       - 괄호 소문항 '23-(2)' · '7-1(3)' · '23(2)' 을 parseWrongNums 가 버리지 않고 토큰 하나로 유지·집계
   · 2026-12-31 v39 — 수학 AI 1차 채점 교재불일치·풀이노트 표시(hwu-11.1, GAS 배포 v63)
   · 2026-12-31 v40 — FLOW 해석 상세: 괄호 부연(opt) 문장 표시(hwu-11.2, GAS 배포 v65)
       - aiDetail.bookMismatchNote → 카드에 '📌 교재 불일치: …' 줄 + 머리 배지 '교재 불일치 · 선생님 확인'
       - aiDetail.noteMemo(선생님 전용) → '📝 [풀이노트] 가독성 · 과정 오류' 줄 + 배지 '풀이노트 확인' (noteOnly)
       - 상세 문구는 교사 PIN 응답의 aiDetail 에만 실린다 — 학생 화면은 그대로 일반 안내만 보인다
   · 인증: 원장 PIN(전체) · 황인태 선생님 PIN(황인태+원장 대상만) — 서버에서도 막는다.
   사용법:
     var ctl = WINNERS_HWCHECK.mount(containerEl, {
        getPin: function(){ return pin; },     // 지금 로그인한 PIN
        defaultFilter: '전체' | '고등',
        allowFilter: true | false,             // 원장만 필터 칩 표시
        onViewer: function(viewer){ ... }
     });
     ctl.reload();
   ------------------------------------------------------------------ */
(function (global) {
  'use strict';

  var EXEC = 'https://script.google.com/macros/s/AKfycbwnKCHTH6ny5nCTlkEUjeWQffpAGwjyq0tx579SmM3LxjM6YBRXa7s37OAZizF07_lK0A/exec';
  var FILTERS = ['전체', '수학', '클리닉', '고등', '영어'];
  /* 풀이과정/글씨체 상태 사유 — 검수 화면 빠른 입력 칩 (직접 입력도 가능) */
  var SOL_CHIPS = ['글씨를 알아보기 어려움', '계산 과정 생략', '연습장 풀이 누락'];
  /* v37 — 선생님 코멘트 빠른 태그 (math-wrong.html commentBox 와 같은 8개 · 같은 저장소) */
  var CMT_TAGS = ['수업태도 산만', '계산실수 잦음', '집중 좋음', '과제 미완료',
                  '풀이과정 생략', '질문 많음', '이해 빠름', '복습 필요'];
  /* v37 — 코멘트 저장소(시트 WINNERS_수학코멘트_v1)는 수학 GAS 가 연다. 기존 API(w62CommentSave·w62CommentList)를 그대로 부른다. */
  var MATH_EXEC = 'https://script.google.com/macros/s/AKfycbymRr0dMKGbCob4w9LyNR08N2RbmfyK4xxXrgt2SgcZan9daWbro64jG_NP3GVvpRK3sg/exec';
  var CSS_ID = 'hwc-style-v1';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(cls, text) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    if (text != null) b.textContent = text;
    return b;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function hhmm(at) {
    var m = /(\d{1,2}):(\d{2})/.exec(String(at || ''));
    /* m[1] 은 문자열('08') — pad2('08') 이 '008' 이 되지 않도록 숫자로 바꿔 0을 채운다 */
    return m ? (pad2(parseInt(m[1], 10)) + ':' + m[2]) : String(at || '');
  }
  /* v30 — AI 결과 행의 틀린 번호 목록: 시트가 "879, 880" 을 숫자로 바꿔 버린 손상값(879880884)은
     같은 행의 aiDetail.wrong 으로 복구한다. */
  function wrongNumsOf(r) {
    var raw = String((r && r.aiWrongNumbers) || '').trim();
    if (!raw) return [];
    var toks = raw.split(/[,;/\s]+/).filter(function (s) { return s !== ''; });
    var corrupted = toks.length === 1 && toks[0].replace(/[^0-9]/g, '').length >= 5;
    if (corrupted) {
      var d = r && r.aiDetail;
      if (d && Object.prototype.toString.call(d.wrong) === '[object Array]' && d.wrong.length) {
        return parseWrongNums(d.wrong.join(','));
      }
      return [];
    }
    return parseWrongNums(raw);
  }
  /* v30 — 판독이 애매해 선생님 확인으로 넘긴 문항 번호 목록 ('?' 표시) */
  function unclearNumsOf(r) {
    var s = (r && r.aiUnclearNumbers != null) ? String(r.aiUnclearNumbers) : '';
    if (s) return parseWrongNums(s);
    var d = r && r.aiDetail;
    if (d && d.unclear != null) {
      return parseWrongNums(Object.prototype.toString.call(d.unclear) === '[object Array]' ? d.unclear.join(',') : d.unclear);
    }
    return [];
  }

  /* 틀린 번호 입력("3, 7, 12" · "3번, 7번" · "3~5" · "유제1" · "1-1") → 정렬된 번호 배열.
     v36 — 일품 중3-1 사고력 창의문제처럼 문항 번호가 '예제1'·'유제1' 글자 라벨이면
     숫자만 남겨 1 로 합치지 않고 라벨 그대로 둔다.
     v37 — '1-1'·'3-1' 하이픈 하위 번호는 범위로 펼치지 않고 그대로 둔다(예전에는 '3-1'→1,2,3 범위로 해석).
           범위 표기는 '~' 만: '3~5' → 3,4,5. 정렬은 1, 1-1, 2, 3, 3-1, 유제1 순 자연 순서.
     v38 — 괄호 소문항('23-(2)' · '7-1(3)' · '23(2)' · '유제1(2)')을 버리지 않고 토큰 하나로 유지·집계한다.
           (예: "10, 23-(2)" → [10, '23-(2)'] → 2문항 — 전에는 23-(2)가 빠져 1문항 4%로 잘못 계산) */
  function parseWrongNums(v) {
    var out = [], seen = {};
    var s = String(v == null ? '' : v)
      .replace(/[\u2013\u2014\u2212\uFF0D]/g, '-')
      .replace(/\uFF08/g, '(').replace(/\uFF09/g, ')')
      .replace(/(\d)\s*-\s*(\d)/g, '$1-$2')
      .replace(/(\d)\s*~\s*(\d)/g, '$1~$2')
      .replace(/(\d)\s+\(/g, '$1(');
    s.replace(/[\[\]{}"']/g, ' ').split(/[,;\s]+/).forEach(function (t) {
      if (!t) return;
      var tok = String(t).replace(/번$/, '');      /* "12번" → "12", "유제1번" → "유제1", "3-1번" → "3-1" */
      if (!tok) return;
      var m = /^(\d+)~(\d+)$/.exec(tok);
      if (m) {
        var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
        if (a > b) { var tmp = a; a = b; b = tmp; }
        for (var n = a; n <= b && n - a < 200; n++) if (n > 0 && !seen[n]) { seen[n] = 1; out.push(n); }
        return;
      }
      if (/^\d+-\d+$/.test(tok)) {
        if (!seen['s:' + tok]) { seen['s:' + tok] = 1; out.push(tok); }
        return;
      }
      if (/^\d+$/.test(tok)) {
        var q = parseInt(tok, 10);
        if (q > 0 && !seen[q]) { seen[q] = 1; out.push(q); }
        return;
      }
      /* v38 — 괄호 소문항 토큰: '23-(2)' · '7-1(3)' · '23(2)' · '유제1(2)' */
      if (/^[0-9A-Za-z가-힣-]+\(\d+\)$/.test(tok)) {
        if (!seen['s:' + tok]) { seen['s:' + tok] = 1; out.push(tok); }
        return;
      }
      if (/\d/.test(tok) && /^[가-힣A-Za-z]+\d+$/.test(tok) && !seen['s:' + tok]) { seen['s:' + tok] = 1; out.push(tok); }
    });
    out.sort(function (x, y) { return String(x).localeCompare(String(y), 'ko', { numeric: true }); });
    return out;
  }

  /* 서버 호출 — text/plain POST (CORS preflight 없음) → GAS 302 Location GET 결과(JSON) */
  function api(fn, arg) {
    var body = JSON.stringify({ bridge: 1, fn: fn, args: [arg || {}] });
    return fetch(EXEC, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body, redirect: 'follow', cache: 'no-store'
    }).then(function (r) {
      if (!r.ok) throw new Error('서버가 잠시 불안정해요 (' + r.status + ')');
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); }
      catch (e) { throw new Error('서버 응답을 읽지 못했습니다'); }
      if (j && j.ok === false) {
        var err = new Error(j.error || '요청을 처리하지 못했습니다.');
        err.code = j.code || '';
        throw err;
      }
      return j || {};
    });
  }

  /* 수학 GAS 브리지 호출 (hw-check 의 api() 와 같은 text/plain POST 방식) — v37 코멘트 읽기/쓰기 */
  function apiMath(fn, arg) {
    var body = JSON.stringify({ bridge: 1, fn: fn, args: [arg || {}] });
    return fetch(MATH_EXEC, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body, redirect: 'follow', cache: 'no-store'
    }).then(function (r) {
      if (!r.ok) throw new Error('서버가 잠시 불안정해요 (' + r.status + ')');
      return r.text();
    }).then(function (t) {
      var j;
      try { j = JSON.parse(t); }
      catch (e) { throw new Error('코멘트 서버 응답을 읽지 못했습니다'); }
      if (j && j.ok === false) {
        var err = new Error(j.error || '코멘트를 처리하지 못했습니다.');
        err.code = j.code || '';
        throw err;
      }
      return j || {};
    });
  }

  function injectCss() {
    if (document.getElementById(CSS_ID)) return;
    var s = document.createElement('style');
    s.id = CSS_ID;
    s.textContent = [
      '.hwc{font-family:\'Apple SD Gothic Neo\',\'Malgun Gothic\',\'Noto Sans KR\',system-ui,sans-serif;color:#1d2b3a;max-width:1080px}',
      '.hwc *{box-sizing:border-box}',
      '.hwc-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:2px 0 6px}',
      '.hwc-date{min-height:40px;border:1px solid #cdd9e6;border-radius:10px;padding:4px 8px;font-weight:800;font-size:14px;color:#12447e;background:#fff}',
      '.hwc-ref{min-height:40px;padding:0 12px;border-radius:10px;border:1px solid #d3e0ec;background:#eef4f8;color:#2d5470;font-weight:800;font-size:13.5px;cursor:pointer}',
      '.hwc-ref:active{background:#dfeaf4}',
      '.hwc-who{margin-left:auto;font-size:12.5px;font-weight:800;color:#125f8c}',
      '.hwc-filters{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}',
      '.hwc-chip{min-height:36px;padding:0 13px;border-radius:999px;border:1px solid #d3e0ec;background:#fff;color:#2d5470;font-weight:800;font-size:13px;cursor:pointer}',
      '.hwc-chip.on{background:#174777;border-color:#174777;color:#fff}',
      '.hwc-sum{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 6px}',
      '.hwc-pill{display:inline-flex;align-items:center;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:800;border:1px solid #d5dfeb;background:#f1f4f9;color:#47607a;white-space:nowrap}',
      '.hwc-pill.wait{background:#fff7e6;border-color:#f3d08a;color:#a05a00}',
      '.hwc-pill.ok{background:#e8f5ee;border-color:#a9d6bb;color:#1f6f4a}',
      '.hwc-pill.need{background:#fdecec;border-color:#f2b8b8;color:#b42318}',
      '.hwc-pill.high{background:#e9f0ff;border-color:#b5c9f2;color:#1a3f8f}',
      '.hwc-pill.tgt{background:#f3ecff;border-color:#cdb8f0;color:#5b2ea6}',
      '.hwc-pill.solnone{background:#fff1e6;border-color:#f0a488;color:#a5300a}',
      /* v30 — 틀린 번호가 많을 때 390px 에서 줄바꿈되도록 */
      '.hwc-pill.wn{white-space:normal;line-height:1.55;word-break:break-word;max-width:100%;border-radius:10px;align-items:flex-start}',
      '.hwc-pill.ai{background:#eef6ff;border-color:#b9d3f2;color:#1a4f8f}',
      '.hwc-pill.aiwait{background:#fff7e6;border-color:#f3d08a;color:#a05a00}',
      '.hwc-aibox{margin-top:8px;border:1px solid #cfe0f0;background:#f7fbff;border-radius:12px;padding:9px 10px}',
      '.hwc-aibox.warn{border-color:#f0c987;background:#fffaf0}',
      '.hwc-aihead{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:4px}',
      '.hwc-ailab{font-size:12.5px;font-weight:900;color:#12447e}',
      '.hwc-aipill{display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:900;border:1px solid #d5dfeb;background:#fff;color:#47607a;white-space:nowrap}',
      '.hwc-aipill.rate{background:#fdecec;border-color:#f2b8b8;color:#b42318}',
      '.hwc-aipill.rate.zero{background:#e8f5ee;border-color:#a9d6bb;color:#1f6f4a}',
      '.hwc-aipill.nokey{background:#fff7e6;border-color:#f3d08a;color:#a05a00}',
      '.hwc-aipill.err{background:#fdecec;border-color:#f2b8b8;color:#b42318}',
      '.hwc-ailine{font-size:12.5px;font-weight:800;color:#2d4a66;line-height:1.55;margin:2px 0}',
      '.hwc-aisol{font-size:12.5px;font-weight:800;color:#8a3f00;background:#fff;border:1px dashed #f0c987;border-radius:8px;padding:5px 8px;margin:4px 0;line-height:1.5}',
      '.hwc-aiedit{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}',
      '.hwc-aifield{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:#47607a}',
      '.hwc-aiin{height:36px;border:1px solid #cdd9e6;border-radius:8px;padding:0 8px;font-size:13.5px;font-weight:800;color:#12447e;background:#fff;font-family:inherit}',
      '.hwc-aiin.num{width:64px}',
      '.hwc-aiin.wn{width:132px}',
      '.hwc-aipreview{font-size:12.5px;font-weight:900;color:#b42318}',
      '.hwc-aipreview.zero{color:#1f6f4a}',
      '.hwc-aipreview.empty{color:#6f8093;font-weight:800}',
      '.hwc-solbox{margin-top:8px;border:1px solid #f0c987;background:#fffaf0;border-radius:10px;padding:8px 9px}',
      '.hwc-sollab{font-size:12.5px;font-weight:900;color:#8a3f00;margin-bottom:2px}',
      '.hwc-solchips{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 4px}',
      '.hwc-solchip{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid #f0c987;background:#fff;color:#8a4b00;font-weight:800;font-size:12.5px;cursor:pointer}',
      '.hwc-solchip.on{background:#ffe7c2;border-color:#e3a34d;color:#6b3200}',
      '.hwc-note.sol{border-color:#f0c987;background:#fffdf7}',
      '.hwc-miss{background:#fff;border:1px dashed #cdd9e6;border-radius:12px;padding:8px 10px;margin:4px 0 10px;font-size:13px;line-height:1.7}',
      '.hwc-miss b{font-size:13px;color:#12447e}',
      '.hwc-missh{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.hwc-mtoggle{margin-left:auto;min-height:30px;padding:0 10px;border-radius:8px;border:1px solid #cdd9e6;background:#f2f8ff;color:#1769bd;font-weight:800;font-size:12px;cursor:pointer}',
      '.hwc-mchips{margin-top:6px;border-top:1px dashed #dce5ef;padding-top:6px}',
      '.hwc-mchip{display:inline-block;background:#eef2f8;border-radius:999px;padding:2px 9px;margin:2px 4px 0 0;font-size:12px;font-weight:700;color:#3c5872}',
      '.hwc-msg{font-size:13.5px;color:#6f8093;padding:10px 2px;line-height:1.5}',
      '.hwc-msg.err{color:#b42318;font-weight:700}',
      '.hwc-list{display:flex;flex-direction:column;gap:10px}',
      '.hwc-card{background:#fff;border:1px solid #dce5ef;border-radius:16px;padding:12px 13px;box-shadow:0 1px 2px rgba(20,40,70,.04)}',
      '.hwc-card.need{border-color:#efb9b9}',
      '.hwc-card.ok{border-color:#bfe0cf}',
      /* hwu-11 — FLOW 카드 */
      '.hwc-pill.flow{background:#eef6ff;border-color:#b9d3f2;color:#12508f;font-weight:900}',
      '.hwc-meta.flow{font-weight:900;color:#12508f;margin-top:2px}',
      '.hwc-aibox.flow{border-color:#c5daf3;background:#f7fbff}',
      '.hwc-flowdet{margin-top:6px}',
      '.hwc-flowdet summary{cursor:pointer;font-size:12.5px;font-weight:900;color:#1769bd;padding:4px 0;min-height:32px}',
      '.hwc-flowsub{font-size:12px;font-weight:900;color:#12447e;margin:8px 0 3px}',
      '.hwc-flowrow{border:1px solid #e3ebf4;border-radius:8px;padding:5px 7px;margin-top:4px;background:#fbfdff}',
      '.hwc-flowrow.ok{border-color:#cfe8da;background:#f8fdfa}',
      '.hwc-flowrow.warn{border-color:#f0d39b;background:#fffdf5}',
      '.hwc-flowrow.miss{border-color:#f2b8b8;background:#fffafa}',
      '.hwc-flowlinehead{font-size:12px;font-weight:900;color:#23415f;line-height:1.45}',
      '.hwc-flowtxt{font-size:12px;color:#3a4f66;line-height:1.5;white-space:pre-wrap;word-break:break-word}',
      '.hwc-flowtxt.off{color:#7a2e2e}',
      '.hwc-chead{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:4px}',
      '.hwc-name{font-size:17px;font-weight:900;color:#12447e}',
      '.hwc-grade{font-size:13px;font-weight:800;color:#47607a}',
      '.hwc-meta{font-size:13px;color:#3c5872;line-height:1.6;margin:2px 0}',
      '.hwc-meta .k{color:#8194a8;font-weight:700;margin-right:3px}',
      '.hwc-photos{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}',
      '.hwc-photo{min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #cfe0f0;background:#f2f8ff;color:#1769bd;font-weight:800;font-size:13px;cursor:pointer}',
      '.hwc-photo:active{background:#e2efff}',
      '.hwc-note{width:100%;min-height:40px;border:1px solid #cdd9e6;border-radius:10px;padding:6px 10px;font-size:14px;font-family:inherit;margin-top:6px;background:#fbfdff;color:inherit}',
      '.hwc-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
      '.hwc-act{min-height:40px;padding:0 12px;border-radius:10px;border:1px solid #d3e0ec;background:#fff;color:#2d5470;font-weight:800;font-size:13.5px;cursor:pointer}',
      '.hwc-act.ok{border-color:#9dcfaf;background:#e8f5ee;color:#1f6f4a}',
      '.hwc-act.need{border-color:#f0b1a8;background:#fdecec;color:#b42318}',
      '.hwc-act.redo{border-color:#f0c987;background:#fff7e6;color:#a05a00}',
      '.hwc-act.on{box-shadow:0 0 0 2px rgba(23,71,119,.25)}',
      '.hwc-saved{font-size:12px;color:#6f8093;margin-top:6px}',
      '.hwc-modal{position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(8,18,34,.86);z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;overscroll-behavior:contain;touch-action:manipulation;-webkit-user-select:none;user-select:none}',
      '.hwc-modal img{max-width:96vw;max-height:76vh;border-radius:8px;background:#fff;object-fit:contain;-webkit-user-drag:none}',
      /* v38 — 사진 모달 강화: 닫기 ✕ 단추 · 오류 안내 · 배경 스크롤 잠금(당겨서 새로고침으로 페이지가 튕기지 않게) */
      '.hwc-mx{position:absolute;top:10px;right:10px;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.55);background:rgba(8,18,34,.6);color:#fff;font-size:19px;font-weight:900;line-height:1;cursor:pointer;z-index:10001;padding:0}',
      '.hwc-mstage{position:relative;display:flex;align-items:center;justify-content:center;flex:1 1 auto;min-height:0;max-width:96vw}',
      '.hwc-merr{display:none;max-width:88vw;background:#fff;color:#1d2b3a;border-radius:14px;padding:16px 14px;text-align:center;font-size:14px;font-weight:800;line-height:1.6}',
      '.hwc-merr.show{display:block}',
      '.hwc-merrb{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:10px}',
      '.hwc-mact{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #cdd9e6;background:#f2f8ff;color:#1769bd;font-weight:900;font-size:13.5px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}',
      '.hwc-mact.retry{border-color:#174777;background:#174777;color:#fff}',
      '.hwc-lock,.hwc-lock body{overflow:hidden!important;overscroll-behavior:none!important}',
      '.hwc-mbar{display:flex;align-items:center;gap:8px;margin-top:10px;color:#fff;font-weight:800;font-size:14px}',
      '.hwc-mbtn{min-height:42px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.5);background:rgba(255,255,255,.12);color:#fff;font-weight:800;font-size:14px;cursor:pointer}',
      '.hwc-mcap{color:#dbe6f2;font-size:13px;margin-top:4px}',
      /* v29 — 학생별 진행 책·기준 쪽수·주간 누적 보드 · 푼 쪽수 편집 */
      '.hwc-board{margin:6px 0 10px;border:1px solid #dce5ef;background:#fff;border-radius:14px;padding:10px 11px}',
      '.hwc-bhead{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
      '.hwc-btitle{font-size:14px;font-weight:900;color:#12447e}',
      '.hwc-bweek{display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:800;border:1px solid #d5dfeb;background:#f1f4f9;color:#47607a;white-space:nowrap}',
      '.hwc-bweek.on{background:#eef6ff;border-color:#b9d3f2;color:#1a4f8f}',
      '.hwc-bnote{font-size:11.5px;font-weight:800;color:#6f8093}',
      '.hwc-bmsg{margin-top:7px;font-size:12.5px;font-weight:800;color:#1f6f4a;background:#eefaf3;border:1px solid #b7dfc6;border-radius:10px;padding:6px 9px;line-height:1.5}',
      '.hwc-sdelrow{display:flex;justify-content:flex-end;margin-top:7px}',
      '.hwc-stu-del{min-height:30px;padding:0 10px;border-radius:8px;border:1px solid #f0b1a8;background:#fff6f5;color:#b42318;font-weight:800;font-size:11.5px;cursor:pointer}',
      '.hwc-stu-del:disabled{opacity:.55}',
      '.hwc-btoggle{margin-left:auto;min-height:32px;padding:0 10px;border-radius:8px;border:1px solid #cdd9e6;background:#f2f8ff;color:#1769bd;font-weight:800;font-size:12px;cursor:pointer}',
      '.hwc-bstart{margin-top:7px;font-size:12.5px;font-weight:800;color:#8a4b00;background:#fffaf0;border:1px dashed #f0c987;border-radius:10px;padding:6px 9px;line-height:1.5}',
      '.hwc-bgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:8px;margin-top:8px;max-height:470px;overflow-y:auto;padding:1px}',
      '.hwc-stu{border:1px solid #e1e9f2;border-radius:12px;padding:8px 9px;background:#fbfdff}',
      '.hwc-stu.nohw{background:#f6f7f9;border-style:dashed}',
      '.hwc-shead{display:flex;flex-wrap:wrap;align-items:center;gap:5px}',
      '.hwc-sname{font-size:14.5px;font-weight:900;color:#12447e}',
      '.hwc-sgrade{font-size:11.5px;font-weight:800;color:#6f8093}',
      '.hwc-sweek{margin-left:auto;display:inline-flex;align-items:center;border-radius:999px;padding:2px 9px;font-size:11.5px;font-weight:900;border:1px solid #d5dfeb;background:#f1f4f9;color:#47607a;white-space:nowrap}',
      '.hwc-sweek.on{background:#e8f5ee;border-color:#a9d6bb;color:#1f6f4a}',
      '.hwc-sweek.short{background:#fdecec;border-color:#f2b8b8;color:#b42318}',
      '.hwc-sbooks{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;align-items:center}',
      '.hwc-bookchip{display:inline-flex;align-items:center;gap:3px;background:#eef6ff;border:1px solid #b9d3f2;border-radius:999px;padding:2px 4px 2px 9px;font-size:12px;font-weight:800;color:#1a4f8f}',
      '.hwc-bookx{width:24px;height:24px;border-radius:50%;border:0;background:#dbe8f8;color:#12447e;font-weight:900;font-size:13px;line-height:1;cursor:pointer;padding:0}',
      '.hwc-booknone{font-size:11.5px;font-weight:700;color:#8194a8}',
      '.hwc-bookadd{min-height:28px;padding:0 9px;border-radius:999px;border:1px dashed #9dc2ea;background:#fff;color:#1769bd;font-weight:800;font-size:11.5px;cursor:pointer}',
      '.hwc-pick{margin-top:6px;border:1px solid #c5daf3;background:#f8fbff;border-radius:10px;padding:7px 8px}',
      '.hwc-pickrow{display:flex;gap:5px;align-items:center}',
      '.hwc-picksearch{flex:1;min-width:0;min-height:34px;border:1px solid #cdd9e6;border-radius:8px;padding:0 8px;font-size:13px;font-weight:700;font-family:inherit;background:#fff;color:inherit}',
      '.hwc-pickcnt{font-size:11px;font-weight:800;color:#6f8093;white-space:nowrap}',
      '.hwc-picklist{display:flex;flex-direction:column;gap:3px;max-height:170px;overflow-y:auto;margin:5px 0}',
      '.hwc-pickitem{text-align:left;min-height:32px;padding:2px 8px;border-radius:7px;border:1px solid #dce5ef;background:#fff;color:#1d3a5a;font-weight:800;font-size:12.5px;cursor:pointer}',
      '.hwc-pickitem:active{background:#eef6ff}',
      '.hwc-pickempty{font-size:12px;font-weight:700;color:#6f8093;padding:4px 2px;line-height:1.5}',
      '.hwc-pickadd{min-height:34px;padding:0 11px;border-radius:8px;border:1px solid #174777;background:#174777;color:#fff;font-weight:800;font-size:12.5px;cursor:pointer;white-space:nowrap}',
      '.hwc-srow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:6px}',
      '.hwc-bfield{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:#47607a}',
      '.hwc-bnum{width:46px;height:32px;border:1px solid #cdd9e6;border-radius:8px;text-align:center;font-size:13.5px;font-weight:900;color:#12447e;background:#fff;font-family:inherit}',
      '.hwc-bchk{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:#47607a;cursor:pointer}',
      '.hwc-bchk input{width:18px;height:18px;accent-color:#174777;margin:0}',
      '.hwc-bchk.nohw{color:#8a4b00}',
      '.hwc-bchk.nohw input{accent-color:#d98a00}',
      '.hwc-sdays{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}',
      '.hwc-sday{font-size:11px;font-weight:800;border-radius:999px;padding:1px 7px;border:1px solid #d5dfeb;background:#f7fafd;color:#3c5872}',
      '.hwc-sday.done{background:#e8f5ee;border-color:#a9d6bb;color:#1f6f4a}',
      '.hwc-sday.short{background:#fdecec;border-color:#f2b8b8;color:#b42318}',
      '.hwc-sday.nohw{background:#eef2f8;border-color:#cdd9e6;color:#47607a}',
      '.hwc-sday.unk{background:#fff7e6;border-color:#f3d08a;color:#a05a00}',
      '.hwc-sday.today{box-shadow:0 0 0 2px rgba(23,71,119,.22)}',
      '.hwc-dpedit{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;border:1px solid #dce5ef;background:#fbfdff;border-radius:10px;padding:7px 9px}',
      '.hwc-dpedit .hwc-aiin.num{width:58px}',
      /* v36 — 기준 쪽수 수정 버튼 · 저장 표시 · 토스트 */
      '.hwc-bsave{min-height:32px;padding:0 11px;border-radius:8px;border:1px solid #174777;background:#174777;color:#fff;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap}',
      '.hwc-bsave:disabled{opacity:.55}',
      '.hwc-bsave.dirty{box-shadow:0 0 0 2px rgba(23,71,119,.28)}',
      '.hwc-tstate{font-size:11.5px;font-weight:800;color:#6f8093}',
      '.hwc-tstate.dirty{color:#a05a00}',
      '.hwc-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(12px);z-index:10000;max-width:92vw;background:#12447e;color:#fff;font-weight:800;font-size:13.5px;padding:10px 14px;border-radius:12px;box-shadow:0 6px 20px rgba(8,18,34,.28);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;line-height:1.45;text-align:center}',
      '.hwc-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}',
      '.hwc-toast.err{background:#b42318}',
      /* v37 — 💬 선생님 코멘트 (기존 저장소 WINNERS_수학코멘트_v1 로 모임) */
      '.hwc-pill.cmt{background:#e9f7ef;border-color:#a9d6bb;color:#1f6f4a;white-space:normal;line-height:1.5;border-radius:10px;max-width:100%;word-break:break-word;align-items:flex-start;text-align:left}',
      '.hwc-cmtbox{margin-top:8px;border:1px solid #bfe0cf;background:#f7fcf9;border-radius:12px;padding:8px 10px}',
      '.hwc-cmtbox.has{background:#f0faf4}',
      '.hwc-cmtlab{font-size:12.5px;font-weight:900;color:#1f6f4a}',
      '.hwc-cmthint{font-size:11.5px;font-weight:700;color:#5d7d6c;line-height:1.5;margin-top:2px}',
      '.hwc-cmtchips{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 2px}',
      '.hwc-cmtchip{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid #b7dfc6;background:#fff;color:#1f6f4a;font-weight:800;font-size:12.5px;cursor:pointer}',
      '.hwc-cmtchip.on{background:#1f6f4a;border-color:#1f6f4a;color:#fff}',
      '.hwc-cmtrow{display:flex;gap:6px;align-items:center;margin-top:6px}',
      '.hwc-cmtin{flex:1;min-width:0;min-height:40px;border:1px solid #b7d6c4;border-radius:10px;padding:6px 10px;font-size:14px;font-family:inherit;background:#fff;color:inherit}',
      '.hwc-cmtsave{min-height:40px;padding:0 14px;border-radius:10px;border:1px solid #1f6f4a;background:#1f6f4a;color:#fff;font-weight:900;font-size:13.5px;cursor:pointer;white-space:nowrap}',
      '.hwc-cmtsave:disabled{opacity:.55}',
      '.hwc-cmtstate{font-size:11.5px;font-weight:800;color:#5d7d6c;margin-top:4px;line-height:1.5}',
      '.hwc-cmtstate.err{color:#b42318}',
      /* v38 — 📚 책으로 학생 일괄 배정 (책 1권 → 학생 여러 명 → 한 번에 추가) */
      '.hwc-bulkopen{min-height:34px;padding:0 11px;border-radius:9px;border:1px solid #174777;background:#174777;color:#fff;font-weight:800;font-size:12.5px;cursor:pointer;white-space:nowrap}',
      '.hwc-bulkopen:active{background:#12447e}',
      '.hwc-bulk{position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(8,18,34,.72);z-index:9998;display:flex;align-items:center;justify-content:center;padding:10px}',
      '.hwc-bulkpanel{width:min(680px,100%);max-height:94vh;background:#fff;border-radius:16px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 34px rgba(8,18,34,.35)}',
      '.hwc-bulkhead{display:flex;align-items:center;gap:8px;padding:12px 14px 6px;flex:0 0 auto}',
      '.hwc-bulktitle{font-size:16.5px;font-weight:900;color:#12447e}',
      '.hwc-bulkx{margin-left:auto;min-height:38px;padding:0 12px;border-radius:10px;border:1px solid #d3e0ec;background:#eef4f8;color:#2d5470;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap}',
      '.hwc-bulkx:disabled{opacity:.5}',
      '.hwc-bulksteps{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;padding:0 14px 8px;font-size:12px;font-weight:800;color:#8194a8;flex:0 0 auto}',
      '.hwc-bkstepnum{padding:2px 9px;border-radius:999px;border:1px solid #d5dfeb;background:#f7fafd;white-space:nowrap}',
      '.hwc-bkstepnum.on{background:#174777;border-color:#174777;color:#fff}',
      '.hwc-bkarrow{color:#b3c1d0}',
      '.hwc-bulkbody{flex:1 1 auto;overflow-y:auto;padding:0 14px 10px;min-height:0}',
      '.hwc-bkinstr{font-size:12.5px;font-weight:800;color:#47607a;line-height:1.55;margin:0 0 8px}',
      '.hwc-bkqrow{display:flex;gap:6px;align-items:center;margin:0 0 8px}',
      '.hwc-bksearch{flex:1;min-width:0;min-height:42px;border:1px solid #cdd9e6;border-radius:10px;padding:0 10px;font-size:14px;font-weight:700;font-family:inherit;background:#fff;color:inherit}',
      '.hwc-bkcount{font-size:11.5px;font-weight:800;color:#6f8093;white-space:nowrap}',
      '.hwc-bkbooks{display:flex;flex-direction:column;gap:5px}',
      '.hwc-bkbook{display:flex;align-items:center;gap:8px;text-align:left;min-height:46px;padding:6px 10px;border-radius:10px;border:1px solid #dce5ef;background:#fff;color:#1d3a5a;font-weight:800;font-size:14px;cursor:pointer}',
      '.hwc-bkbook:active{background:#eef6ff}',
      '.hwc-bkbookt{flex:1;min-width:0;line-height:1.35}',
      '.hwc-bkbookn{flex:0 0 auto;font-size:11.5px;font-weight:800;color:#6f8093;white-space:nowrap}',
      '.hwc-bkselbook{margin:0 0 6px}',
      '.hwc-bkstep{font-size:12.5px;font-weight:900;color:#47607a;margin-bottom:4px}',
      '.hwc-bkbookbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#eef6ff;border:1px solid #b9d3f2;border-radius:10px;padding:7px 9px}',
      '.hwc-bkbookname{flex:1;min-width:0;font-size:14px;font-weight:900;color:#12447e;line-height:1.35}',
      '.hwc-bkchange{min-height:34px;padding:0 10px;border-radius:8px;border:1px solid #cdd9e6;background:#fff;color:#1769bd;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap}',
      '.hwc-bkchange:disabled{opacity:.5}',
      '.hwc-bkgrades{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 8px}',
      '.hwc-bkgradechip{min-height:34px;padding:0 11px;border-radius:999px;border:1px solid #d3e0ec;background:#fff;color:#2d5470;font-weight:800;font-size:12.5px;cursor:pointer}',
      '.hwc-bkgradechip.on{background:#174777;border-color:#174777;color:#fff}',
      '.hwc-bkall{min-height:42px;padding:0 11px;border-radius:10px;border:1px solid #174777;background:#fff;color:#174777;font-weight:800;font-size:12.5px;cursor:pointer;white-space:nowrap}',
      '.hwc-bkall.on{background:#e8f5ee;border-color:#1f6f4a;color:#1f6f4a}',
      '.hwc-bkall:disabled{opacity:.5}',
      '.hwc-bkstus{display:flex;flex-direction:column;gap:4px;margin-top:2px}',
      '.hwc-bkstu{display:flex;align-items:center;gap:7px;min-height:46px;padding:5px 9px;border-radius:10px;border:1px solid #e1e9f2;background:#fbfdff;cursor:pointer}',
      '.hwc-bkstu.on{background:#eef6ff;border-color:#9dc2ea}',
      '.hwc-bkstu.have{background:#f4f6f8;border-style:dashed;cursor:default}',
      '.hwc-bkcb{width:20px;height:20px;accent-color:#174777;margin:0;flex:0 0 auto}',
      '.hwc-bkname{font-size:14.5px;font-weight:900;color:#12447e}',
      '.hwc-bkgrade{font-size:11.5px;font-weight:800;color:#6f8093}',
      '.hwc-bkhave{margin-left:auto;display:inline-flex;align-items:center;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:900;border:1px solid #a9d6bb;background:#e8f5ee;color:#1f6f4a;white-space:nowrap}',
      '.hwc-bkother{margin-left:auto;font-size:11px;font-weight:800;color:#8194a8;white-space:nowrap}',
      '.hwc-bkfoot{flex:0 0 auto;border-top:1px solid #dce5ef;background:#fbfdff;padding:8px 14px 10px}',
      '.hwc-bkhint{font-size:12px;font-weight:800;color:#47607a;line-height:1.5;margin-bottom:6px}',
      '.hwc-bkhint.err{color:#b42318}',
      '.hwc-bkfootrow{display:flex;align-items:center;gap:8px}',
      '.hwc-bkpick{font-size:13px;font-weight:900;color:#6f8093}',
      '.hwc-bkpick.on{color:#174777}',
      '.hwc-bkadd{margin-left:auto;min-height:46px;padding:0 16px;border-radius:12px;border:1px solid #174777;background:#174777;color:#fff;font-weight:900;font-size:14.5px;cursor:pointer}',
      '.hwc-bkadd:disabled{opacity:.45;cursor:default}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  function mount(container, opt) {
    opt = opt || {};
    injectCss();
    if (!container) throw new Error('hwc container missing');
    container.innerHTML = '';

    var st = {
      date: todayStr(),
      filter: opt.defaultFilter === '고등' ? '고등' : (opt.defaultFilter === '수학' || opt.defaultFilter === '클리닉' ? opt.defaultFilter : '전체'),
      data: null, loading: false, err: '', viewer: null, allowFilter: !!opt.allowFilter,
      notes: {}, solReasons: {}, aiEdits: {}, modal: null, seq: 0, missOpen: false,
      /* v29 — 학생별 진행 책·기준·숙제없음·주간 누적 보드 */
      board: null, boardErr: '', boardSeq: 0, boardOpen: true, boardMsg: '', picker: null, saving: {}, doneEdits: {},
      saveQ: {},  /* v36 — 학생별 hwuSettingSave 직렬 큐 (저장 중 요청을 버리지 않는다) */
      cmts: [], cmtEdits: {},   /* v37 — 그 날의 선생님 코멘트(시트 WINNERS_수학코멘트_v1) · 카드별 편집 중 값 */
      bulk: null,   /* v38 — 📚 책으로 학생 일괄 배정 모달 상태 */
      gridTop: 0    /* v38 — 교재 선정 내부 스크롤 위치 유지 */
    };

    var root = el('div', 'hwc');
    container.appendChild(root);

    /* ── 상단 바 ── */
    var top = el('div', 'hwc-top');
    var dateIn = document.createElement('input');
    dateIn.type = 'date';
    dateIn.className = 'hwc-date';
    dateIn.setAttribute('data-k', 'hwc-date');
    dateIn.value = st.date;
    dateIn.onchange = function () {
      st.date = dateIn.value || todayStr();
      st.boardMsg = '';
      load();
    };
    top.appendChild(dateIn);

    var refBtn = btn('hwc-ref', '🔄 새로고침');
    refBtn.setAttribute('data-k', 'hwc-ref');
    refBtn.onclick = function () { st.boardMsg = ''; load(); };
    top.appendChild(refBtn);

    var who = el('span', 'hwc-who', '');
    who.setAttribute('data-k', 'hwc-who');
    top.appendChild(who);
    root.appendChild(top);

    /* ── 필터 칩 (원장만) ── */
    var filters = el('div', 'hwc-filters');
    filters.setAttribute('data-k', 'hwc-filters');
    root.appendChild(filters);

    /* ── 집계 ── */
    var sum = el('div', 'hwc-sum');
    sum.setAttribute('data-k', 'hwc-sum');
    root.appendChild(sum);

    /* ── v38 — 화면 순서: 요약/필터 → 숙제 미제출 → 숙제 제출 명단 → 교재 선정(맨 아래) ── */
    /* ── 미제출 (맨 위) ── */
    var miss = el('div', 'hwc-miss');
    miss.setAttribute('data-k', 'hwc-miss');
    root.appendChild(miss);

    var msg = el('div', 'hwc-msg', '불러오는 중…');
    msg.setAttribute('data-k', 'hwc-msg');
    root.appendChild(msg);

    /* ── 숙제 제출 명단 ── */
    var list = el('div', 'hwc-list');
    list.setAttribute('data-k', 'hwc-list');
    root.appendChild(list);

    /* ── v29 — 학생별 진행 책·기준 쪽수·오늘 숙제 없음·주간 누적 (교재 선정 · 맨 아래) ── */
    var board = el('div', 'hwc-board');
    board.setAttribute('data-k', 'hwc-board');
    root.appendChild(board);

    function paintFilters() {
      filters.innerHTML = '';
      if (!st.allowFilter) { filters.style.display = 'none'; return; }
      filters.style.display = '';
      var show = FILTERS;
      if (st.viewer && st.viewer.role !== 'admin') show = ['고등'];
      show.forEach(function (f) {
        var c = btn('hwc-chip' + (st.filter === f ? ' on' : ''), f === '고등' ? '고등(황인태 대상)' : f);
        c.setAttribute('data-k', 'hwc-filter-' + f);
        c.onclick = function () {
          if (st.filter === f) return;
          st.filter = f;
          st.boardMsg = '';
          paintFilters();
          load();
        };
        filters.appendChild(c);
      });
    }

    /* 2026-12-30 (QA 5): 통계 숫자가 비거나 NaN·undefined 로 보이지 않게 숫자로만 읽는다. */
    function _cnt(v) { var n = Number(v); return isFinite(n) ? n : 0; }
    function paintSum() {
      sum.innerHTML = '';
      var d = st.data;
      if (!d) return;
      function pill(cls, txt) {
        var p = el('span', 'hwc-pill ' + cls, txt);
        sum.appendChild(p);
      }
      var rows = d.rows || [];
      var counts = d.counts || null;
      if (!counts) {
        /* 서버가 counts 를 안 주면 rows 의 검수상태에서 직접 센다 */
        counts = { pending: 0, ok: 0, need: 0 };
        rows.forEach(function (x) {
          var rs = String(x.reviewStatus || '');
          if (/보완|부족|재제출/.test(rs)) counts.need++;
          else if (/통과|완료/.test(rs)) counts.ok++;
          else counts.pending++;
        });
      }
      pill('wait', '검수대기 ' + _cnt(counts.pending));
      pill('ok', '검수완료 ' + _cnt(counts.ok));
      pill('need', '보완필요 ' + _cnt(counts.need));
      var nSolNone = 0, nRated = 0, sumRate = 0, nAiNeed = 0;
      (d.rows || []).forEach(function (x) {
        if (x.hasSolution === 'N') nSolNone++;
        var hasRate = (x.aiStatus === 'done' && x.aiWrongRate !== '' && x.aiWrongRate != null && isFinite(Number(x.aiWrongRate)));
        if (hasRate) { nRated++; sumRate += Number(x.aiWrongRate); } else nAiNeed++;
      });
      if (nSolNone > 0) pill('solnone', '풀이과정 없음 ' + nSolNone);
      if (nRated > 0) pill('ai', 'AI 평균 오답률 ' + Math.round(sumRate / nRated) + '%');
      if (nAiNeed > 0) pill('aiwait', 'AI 확인 필요 ' + nAiNeed);
      var nCmt = 0;
      (d.rows || []).forEach(function (x) { var cc = commentOf(x); if (cc && cc.text) nCmt++; });
      if (nCmt > 0) pill('cmt', '💬 코멘트 ' + nCmt);
      pill('miss', '제출 ' + _cnt(d.count != null ? d.count : rows.length) + '건');
      pill('miss', '미제출 ' + _cnt(d.unsubmittedCount) + '명');
    }

    /* ══════════ v29 — 학생별 진행 책 · 기준 쪽수 · 오늘 숙제 없음 · 주간 누적 ══════════ */
    function boardPin() {
      try { return String(opt.getPin ? (opt.getPin() || '') : ''); } catch (e) { return ''; }
    }

    function loadBoard() {
      var seq = ++st.boardSeq;
      st.boardErr = '';
      api('hwuBoard', { pin: boardPin(), date: st.date, filter: st.filter }).then(function (res) {
        if (seq !== st.boardSeq) return;
        st.board = res;
        if (st.picker && res && res.canEdit === false) st.picker = null;
        paintBoard();
      }).catch(function (e) {
        if (seq !== st.boardSeq) return;
        st.board = null;
        st.boardErr = (e && e.message) || '학생별 설정을 불러오지 못했습니다.';
        paintBoard();
      });
    }

    function mmdd(s) { return String(s || '').slice(5).replace('-', '/'); }

    /* v36 — 끝에 붙은 구분 토큰(개념편·유형편 등): bookId '중1-2/개념플러스유형라이트_중1-2_개념편' → '개념편' */
    function bookTail(bookId) {
      var s = String(bookId || '');
      if (!s) return '';
      var tail = s.indexOf('/') >= 0 ? s.split('/').pop() : s;
      var parts = String(tail).split('_').filter(function (x) { return !!x; });
      return parts.length ? parts[parts.length - 1] : '';
    }
    /* 같은 이름의 책이 여럿이면(개념+유형 라이트 중1-2 개념편·유형편) 끝 토큰을 덧붙여 구분한다.
       이름 자체(activeBooks.name · 제출 bookOrNote)는 바꾸지 않는다. */
    function bookLabel(b, nameCount) {
      var nm = String((b && b.name) || '');
      var t = bookTail(b && b.bookId);
      if (t && nm.indexOf(t) < 0 && (!nameCount || nameCount[nm] > 1)) return nm + ' · ' + t;
      return nm;
    }
    function bookNameCounts(b) {
      var m = {};
      ((b && b.books) || []).forEach(function (bk) { var nm = String(bk.name || ''); m[nm] = (m[nm] || 0) + 1; });
      return m;
    }

    /* 저장 결과 안내 토스트 (화면 아래 잠깐 뜨고 사라진다) */
    var toastEl = null, toastTimer = null;
    function toast(text, isErr) {
      try {
        if (!toastEl || !toastEl.parentNode) {
          toastEl = el('div', 'hwc-toast');
          toastEl.setAttribute('data-k', 'hwc-toast');
          document.body.appendChild(toastEl);
        }
        toastEl.textContent = text;
        toastEl.className = 'hwc-toast show' + (isErr ? ' err' : '');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { if (toastEl) toastEl.className = 'hwc-toast'; }, 2800);
      } catch (e) { }
    }

    /* ══════════ v37 — 💬 선생님 코멘트 (기존 저장소 WINNERS_수학코멘트_v1 · 학생+날짜 한 줄) ══════════ */
    function cmtNameKey(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toUpperCase(); }
    function cmtMatchRow(c, r, date) {
      if (!c) return false;
      if (String(c.date || '').slice(0, 10) !== String(date || '').slice(0, 10)) return false;
      var cn = cmtNameKey(c.student), rn = cmtNameKey(r.studentName);
      if (cn && rn) return cn === rn;
      return !!(c.studentId && r.studentId && String(c.studentId).toUpperCase() === String(r.studentId).toUpperCase());
    }
    function commentOf(r) {
      var arr = st.cmts || [];
      var date = String(r.date || st.date || '').slice(0, 10);
      var any = null;
      for (var i = 0; i < arr.length; i++) {
        if (cmtMatchRow(arr[i], r, date)) { any = arr[i]; if (arr[i].text) return arr[i]; }
      }
      return any;
    }
    function cmtWhen(at) {
      var s = String(at || '');
      if (!s) return '';
      var m = /(\d{1,2}):(\d{2})/.exec(s);
      var d = s.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (d) return d[2] + '-' + d[3] + (m ? ' ' + pad2(parseInt(m[1], 10)) + ':' + m[2] : '');
      try {
        var dt = new Date(s);
        if (!isNaN(dt.getTime())) return pad2(dt.getMonth() + 1) + '-' + pad2(dt.getDate()) + ' ' + pad2(dt.getHours()) + ':' + pad2(dt.getMinutes());
      } catch (e) { }
      return '';
    }
    function loadComments(seq) {
      var pin = boardPin();
      if (!pin) return;
      apiMath('w62CommentList', { pin: pin, date: st.date }).then(function (res) {
        if (seq !== st.seq) return;
        st.cmts = (res && res.rows) || [];
        if (!st.loading && st.data) { paintSum(); paintList(); }
      }).catch(function () { /* 코멘트를 못 읽어도 검수 목록은 그대로 보여 준다 */ });
    }
    function saveComment(r, b) {
      var pin = boardPin();
      var date = String(r.date || st.date || '').slice(0, 10);
      var ed = st.cmtEdits[r.submitId];
      var cmt0 = commentOf(r);
      var tags = ed ? ed.tags.slice() : ((cmt0 && cmt0.tags) || []).slice();
      var note = String(ed ? ed.note : ((cmt0 && cmt0.note) || '')).replace(/\s+/g, ' ').trim().slice(0, 200);
      var clearing = !tags.length && !note;
      if (clearing && !(cmt0 && cmt0.text)) { toast('적은 코멘트가 없어요.'); return; }
      var who = (st.viewer && st.viewer.name) || '';
      if (b) b.disabled = true;
      apiMath('w62CommentSave', {
        pin: pin, studentId: r.studentId || '', student: r.studentName || '', date: date,
        tags: tags, note: note, teacher: who, admin: (st.viewer && st.viewer.role === 'admin') ? '원장' : ''
      }).then(function (res) {
        if (b) b.disabled = false;
        var row = (res && res.row) || {
          studentId: r.studentId || '', student: r.studentName || '', date: date, tags: tags, note: note,
          text: tags.join(' · ') + (note ? (tags.length ? ' / ' : '') + note : ''), teacher: who, at: ''
        };
        if (!row.at) row.at = '';
        var arr = st.cmts || (st.cmts = []);
        var hit = -1;
        for (var i = 0; i < arr.length; i++) if (cmtMatchRow(arr[i], r, date)) { hit = i; break; }
        if (hit >= 0) arr[hit] = row; else arr.push(row);
        delete st.cmtEdits[r.submitId];
        paintSum();
        paintList();
        toast(clearing ? ('✅ ' + (r.studentName || '') + ' 코멘트를 지웠어요.')
          : ('✅ ' + (r.studentName || '') + ' 선생님 코멘트 저장 완료 — ② 코멘트·주간 문자에 함께 모입니다.'));
        if (opt.onCommentSaved) { try { opt.onCommentSaved({ studentId: r.studentId || '', student: r.studentName || '', date: date, row: row }); } catch (e) { } }
      }).catch(function (e) {
        if (b) b.disabled = false;
        toast('코멘트를 저장하지 못했습니다: ' + ((e && e.message) || e), true);
      });
    }

    /* v36 — hwuSettingSave 를 학생별로 줄 세워 보낸다.
       (예전에는 저장 중에 들어온 요청을 그냥 버려서 — 기준 쪽수를 고친 직후 × 를 누르면 blur→change 저장이 먼저 시작되고
        × 의 삭제 저장은 조용히 사라져 '삭제가 반영 안 됨' 이 됐다. 이제는 보낼 때까지 합쳐 두고 차례로 보낸다.) */
    function saveSetting(s, patch, onDone) {
      var id = s.id;
      var q = st.saveQ[id];
      if (!q) { q = st.saveQ[id] = { patch: null, running: false, cbs: [] }; }
      if (!q.patch) q.patch = {};
      for (var k0 in patch) if (Object.prototype.hasOwnProperty.call(patch, k0)) q.patch[k0] = patch[k0];
      if (typeof onDone === 'function') q.cbs.push(onDone);
      if (q.running) return;
      q.running = true;
      (function run() {
        var send = q.patch; q.patch = null;
        var arg = { pin: boardPin(), studentId: id };
        for (var k in send) if (Object.prototype.hasOwnProperty.call(send, k)) arg[k] = send[k];
        api('hwuSettingSave', arg).then(function (res) {
          if (q.patch) { run(); return; }
          q.running = false;
          var cbs = q.cbs; q.cbs = [];
          cbs.forEach(function (fn) { try { fn(null, res || {}); } catch (eC) { } });
          loadBoard();
        }).catch(function (e) {
          q.running = false; q.patch = null;
          var cbs2 = q.cbs; q.cbs = [];
          cbs2.forEach(function (fn) { try { fn(e, null); } catch (eC2) { } });
          alert('설정을 저장하지 못했습니다: ' + ((e && e.message) || e));
          loadBoard();
        });
      })();
    }
    function addBook(s, bobj) {
      var cur = (s.activeBooks || []).slice();
      /* v36 — 교재ID 가 있으면 교재ID 로 견준다(이름이 같은 개념편·유형편을 다른 책으로 본다). 직접 입력(bookId '')은 이름으로. */
      var dup = cur.some(function (x) { return bobj.bookId ? x.bookId === bobj.bookId : x.name === bobj.name; });
      if (st.picker) st.picker = null;
      if (dup) { paintBoard(); toast('이미 추가된 책이에요: ' + bookLabel(bobj)); return; }
      cur.push(bobj);
      s.activeBooks = cur;                 /* 화면에 바로 반영 */
      paintBoard();
      saveSetting(s, { activeBooks: cur }, function (err, res) {
        if (err) return;
        var sent = cur.map(function (x) { return (x.bookId || '') + '|' + x.name; }).join('\n');
        var back = (res && res.activeBooks || []).map(function (x) { return (x.bookId || '') + '|' + x.name; }).join('\n');
        if (back === sent) {
          var msg = '✅ ' + (s.name || '') + ' 책 추가: ' + bookLabel(bobj);
          st.boardMsg = msg; toast(msg);
        } else {
          toast('책 추가 결과가 서버와 달라요 — 새로고침해 확인해 주세요.', true);
        }
      });
    }
    function toggleNoHw(s, on) {
      api('hwuNoHw', { pin: boardPin(), date: st.date, studentId: s.id, noHw: !!on }).then(function () {
        loadBoard();
      }).catch(function (e) {
        alert('저장하지 못했습니다: ' + ((e && e.message) || e));
        loadBoard();
      });
    }

    function bookPicker(s, b) {
      var pk = el('div', 'hwc-pick');
      pk.setAttribute('data-k', 'hwc-bookpicker');
      var qRow = el('div', 'hwc-pickrow');
      var qIn = document.createElement('input');
      qIn.type = 'text'; qIn.className = 'hwc-picksearch'; qIn.placeholder = '교재 검색 (예: 라이트쎈)';
      qIn.setAttribute('data-k', 'hwc-booksearch');
      qIn.value = (st.picker && st.picker.q) || '';
      qRow.appendChild(qIn);
      var cnt = el('span', 'hwc-pickcnt', '');
      cnt.setAttribute('data-k', 'hwc-pickcnt');
      qRow.appendChild(cnt);
      pk.appendChild(qRow);

      var listEl = el('div', 'hwc-picklist');
      listEl.setAttribute('data-k', 'hwc-booklist');
      pk.appendChild(listEl);

      var customRow = el('div', 'hwc-pickrow');
      var cIn = document.createElement('input');
      cIn.type = 'text'; cIn.className = 'hwc-picksearch'; cIn.maxLength = 60;
      cIn.placeholder = '목록에 없으면 직접 입력 (예: 라이트쎈 3-1)';
      cIn.setAttribute('data-k', 'hwc-bookcustom');
      customRow.appendChild(cIn);
      var cAdd = btn('hwc-pickadd', '추가');
      cAdd.setAttribute('data-k', 'hwc-bookcustom-add');
      cAdd.onclick = function () {
        var name = String(cIn.value || '').replace(/\s+/g, ' ').trim();
        if (!name) return;
        addBook(s, { name: name, bookId: '' });
      };
      customRow.appendChild(cAdd);
      pk.appendChild(customRow);

      var have = {};   /* v36 — 교재ID 가 있으면 교재ID 로, 직접 입력(bookId '')만 이름으로 견준다.
                          (이름으로 견주면 개념+유형 라이트 중1-2 개념편을 고를 때 이름이 같은 유형편도 목록에서 사라졌다) */
      (s.activeBooks || []).forEach(function (x) {
        if (x.bookId) have['id|' + x.bookId] = 1;
        else have['n|' + x.name] = 1;
      });
      var nameCnt = bookNameCounts(b);

      function paintList() {
        var q = String(qIn.value || '').replace(/\s+/g, '').toLowerCase();
        if (st.picker) st.picker.q = qIn.value;
        listEl.innerHTML = '';
        var shown = 0;
        (b.books || []).forEach(function (bk) {
          if (bk.bookId ? have['id|' + bk.bookId] : have['n|' + bk.name]) return;
          var lab = bookLabel(bk, nameCnt);
          var hay = (String(bk.name || '') + ' ' + lab + ' ' + String(bk.bookId || '')).replace(/\s+/g, '').toLowerCase();
          if (q && hay.indexOf(q) < 0) return;
          if (shown >= 60) return;
          shown++;
          var it = btn('hwc-pickitem', lab);
          it.setAttribute('data-k', 'hwc-bookitem');
          it.title = bk.bookId || bk.name;
          it.onclick = function () { addBook(s, { name: bk.name, bookId: bk.bookId || '' }); };
          listEl.appendChild(it);
        });
        if (!shown) listEl.appendChild(el('div', 'hwc-pickempty', q ? '검색 결과가 없어요 — 아래에 직접 입력해 추가하세요.' : '추가할 수 있는 등록 교재가 없어요 — 아래에 직접 입력해 추가하세요.'));
        cnt.textContent = (b.booksCount || 0) + '권 중 ' + shown + '권';
      }
      qIn.oninput = paintList;
      paintList();
      return pk;
    }

    function studentCard(s, b) {
      var canEdit = !!b.canEdit;
      var nameCnt = bookNameCounts(b);
      var c = el('div', 'hwc-stu' + (s.noHomework ? ' nohw' : ''));
      c.setAttribute('data-k', 'hwc-stu');
      c.setAttribute('data-student', s.id);

      var hd = el('div', 'hwc-shead');
      hd.appendChild(el('span', 'hwc-sname', s.name));
      hd.appendChild(el('span', 'hwc-sgrade', (s.grade || '') + (s.gradeGroup ? ' · ' + s.gradeGroup : '')));
      if (s.special) hd.appendChild(el('span', 'hwc-pill', '예외'));
      var p = s.progress || {};
      var wTxt = p.active ? ('주간 ' + (p.weekDisplay || '—') + ((p.percent !== '' && p.percent != null) ? (' · ' + p.percent + '%') : '')) : '—';
      var wEl = el('span', 'hwc-sweek' + (p.active ? (p.today && p.today.status === 'short' ? ' short' : ' on') : ''), wTxt);
      wEl.setAttribute('data-k', 'hwc-stu-week');
      hd.appendChild(wEl);
      c.appendChild(hd);

      /* 진행 중인 책 — 복수 선택 · 삭제 · 변경 */
      var bk = el('div', 'hwc-sbooks');
      bk.setAttribute('data-k', 'hwc-stu-books');
      (s.activeBooks || []).forEach(function (bobj, bi) {
        var chip = el('span', 'hwc-bookchip');
        chip.setAttribute('data-k', 'hwc-bookchip');
        chip.appendChild(document.createTextNode(bookLabel(bobj, nameCnt)));
        if (canEdit) {
          var x = btn('hwc-bookx', '×');
          x.setAttribute('data-k', 'hwc-bookdel');
          x.title = '책 빼기';
          x.onclick = function () {
            var next = (s.activeBooks || []).filter(function (_, i) { return i !== bi; });
            if (st.picker) st.picker = null;
            s.activeBooks = next;                /* 화면에 먼저 반영 — 곧바로 저장 요청 */
            paintBoard();
            saveSetting(s, { activeBooks: next }, function (err, res) {
              if (err) return;
              var sent = next.map(function (y) { return (y.bookId || '') + '|' + y.name; }).join('\n');
              var back = (res && res.activeBooks || []).map(function (y) { return (y.bookId || '') + '|' + y.name; }).join('\n');
              if (back === sent) {
                var msg = '✅ ' + (s.name || '') + ' 책 뺐음: ' + bookLabel(bobj, nameCnt);
                st.boardMsg = msg; toast(msg);
              } else {
                toast('책 빼기 결과가 서버와 달라요 — 새로고침해 확인해 주세요.', true);
              }
            });
          };
          chip.appendChild(x);
        }
        bk.appendChild(chip);
      });
      if (!s.activeBooks || !s.activeBooks.length) {
        bk.appendChild(el('span', 'hwc-booknone', canEdit ? '진행 책 미지정 — 학생이 직접 입력해요' : '진행 책 미지정'));
      }
      if (canEdit) {
        var addB = btn('hwc-bookadd', (s.activeBooks && s.activeBooks.length) ? '＋ 책' : '＋ 책 추가');
        addB.setAttribute('data-k', 'hwc-bookadd');
        addB.onclick = function () {
          st.picker = (st.picker && st.picker.id === s.id) ? null : { id: s.id, q: '' };
          paintBoard();
        };
        bk.appendChild(addB);
      }
      c.appendChild(bk);

      if (canEdit && st.picker && st.picker.id === s.id) c.appendChild(bookPicker(s, b));

      /* 기준 쪽수 · 주말 포함 · 오늘 숙제 없음 */
      var row = el('div', 'hwc-srow');
      var lbT = el('label', 'hwc-bfield', '기준 ');
      var tIn = document.createElement('input');
      tIn.type = 'text'; tIn.inputMode = 'numeric'; tIn.className = 'hwc-bnum';
      tIn.setAttribute('data-k', 'hwc-stu-target');
      tIn.value = (s.dailyTargetPages == null || s.dailyTargetPages === '') ? '0' : String(s.dailyTargetPages);
      tIn.title = '하루 기준 쪽수 (0 = 자율)';
      tIn.disabled = !canEdit;
      lbT.appendChild(tIn);
      lbT.appendChild(document.createTextNode(' 쪽'));
      row.appendChild(lbT);

      /* v36 — 기준 쪽수를 바꾸면 명시적인 [수정] 버튼(또는 Enter)으로 저장한다.
         (예전에는 포커스를 옮길 때 onchange 가 몰래 저장해서 — 버튼이 없고, 그 직후 × 로 책을 빼면 저장이 버려졌다) */
      if (canEdit) {
        var tBtn = btn('hwc-bsave', '수정');
        tBtn.setAttribute('data-k', 'hwc-stu-target-save');
        tBtn.title = '바꾼 기준 쪽수를 저장합니다';
        var tState = el('span', 'hwc-tstate', '');
        tState.setAttribute('data-k', 'hwc-stu-target-state');
        function markTargetDirty() {
          var raw = String(tIn.value || '').replace(/[^0-9]/g, '');
          var dirty = raw !== String(s.dailyTargetPages) || String(tIn.value || '') !== String(s.dailyTargetPages);
          tBtn.classList.toggle('dirty', dirty);
          tState.className = 'hwc-tstate' + (dirty ? ' dirty' : '');
          tState.textContent = dirty ? '수정을 눌러 저장' : '';
        }
        function saveTarget() {
          var raw = String(tIn.value || '').replace(/[^0-9]/g, '');
          if (raw === '') { tState.className = 'hwc-tstate dirty'; tState.textContent = '0~100 숫자를 넣어 주세요'; try { tIn.focus(); } catch (eF0) { } return; }
          var val = parseInt(raw, 10);
          if (isNaN(val) || val < 0 || val > 100) { tState.className = 'hwc-tstate dirty'; tState.textContent = '0~100 사이로 넣어 주세요'; try { tIn.focus(); } catch (eF1) { } return; }
          if (val === Number(s.dailyTargetPages)) { toast('이미 기준 쪽수 ' + val + '쪽으로 저장돼 있어요.'); tIn.value = String(s.dailyTargetPages); markTargetDirty(); return; }
          tBtn.disabled = true; tBtn.textContent = '저장 중…';
          saveSetting(s, { dailyTargetPages: val }, function (err, res) {
            tBtn.disabled = false; tBtn.textContent = '수정';
            if (err) return;
            var sv = (res && res.dailyTargetPages != null && res.dailyTargetPages !== '') ? Number(res.dailyTargetPages) : null;
            if (sv === val) {
              s.dailyTargetPages = val;
              var msg = '✅ ' + (s.name || '') + ' 기준 쪽수 ' + val + '쪽 저장 완료';
              st.boardMsg = msg; toast(msg);
            } else {
              var wm = '기준 쪽수를 저장했는데 서버 값이 ' + (sv == null ? '비어 있어요' : (sv + '쪽으로 돌아왔어요')) + ' — 다시 확인해 주세요.';
              st.boardMsg = '';
              toast(wm, true);
              alert(wm);
            }
          });
        }
        tIn.oninput = markTargetDirty;
        tIn.onkeydown = function (ev) { if (ev && (ev.key === 'Enter' || ev.keyCode === 13)) { ev.preventDefault(); saveTarget(); } };
        tBtn.onclick = function () { saveTarget(); };
        row.appendChild(tBtn);
        row.appendChild(tState);
      }

      var wLab = el('label', 'hwc-bchk');
      var wIn = document.createElement('input');
      wIn.type = 'checkbox'; wIn.checked = !!s.includeWeekend; wIn.setAttribute('data-k', 'hwc-stu-weekend');
      wIn.disabled = !canEdit;
      wIn.onchange = function () {
        saveSetting(s, { includeWeekend: wIn.checked }, function (err, res) {
          if (err) return;
          var got = !!(res && res.includeWeekend);
          if (got === wIn.checked) {
            var msg = (got ? '✅ 주말 포함' : '✅ 주말 제외') + ' — ' + (s.name || '');
            st.boardMsg = msg; toast(msg);
          } else {
            toast('주말 포함 설정이 서버와 달라요 — 새로고침해 확인해 주세요.', true);
          }
        });
      };
      wLab.appendChild(wIn);
      wLab.appendChild(document.createTextNode(' 주말 포함'));
      row.appendChild(wLab);

      var nLab = el('label', 'hwc-bchk nohw');
      var nIn = document.createElement('input');
      nIn.type = 'checkbox'; nIn.checked = !!s.noHomework; nIn.setAttribute('data-k', 'hwc-stu-nohw');
      nIn.disabled = !canEdit;
      nIn.onchange = function () { toggleNoHw(s, nIn.checked); };
      nLab.appendChild(nIn);
      nLab.appendChild(document.createTextNode(' 오늘 숙제 없음'));
      row.appendChild(nLab);
      c.appendChild(row);

      /* 이번 주 일별 표기 (월 2/4 · 화 2/6 …) */
      if (p.active && p.days && p.days.length) {
        var dl = el('div', 'hwc-sdays');
        dl.setAttribute('data-k', 'hwc-stu-days');
        p.days.forEach(function (d) {
          if (!d.counted) return;
          var cls = 'hwc-sday' + (d.status === 'short' ? ' short' : ((d.status === 'done' || d.status === 'self') ? ' done' : (d.status === 'no_hw' ? ' nohw' : '')))
            + ((p.today && d.date === p.today.date) ? ' today' : '');
          var lab = d.label + ' ' + d.display + ((p.today && d.date === p.today.date) ? ' (오늘)' : '');
          dl.appendChild(el('span', cls, lab));
        });
        if (p.hasUnknownPages) dl.appendChild(el('span', 'hwc-sday unk', '쪽수 확인 필요'));
        c.appendChild(dl);
      }

      /* 학생 삭제 — 원본 행은 남기고 학생관리 재원상태=퇴원으로 숨김 */
      if (b.canHide !== false) {
        var dr = el('div', 'hwc-sdelrow');
        var delB = btn('hwc-stu-del', '학생 삭제');
        delB.setAttribute('data-k', 'hwc-stu-delete');
        delB.title = '목록에서 숨기기 (학생관리 재원상태=퇴원 · 원본 행 유지)';
        delB.onclick = function () {
          if (!confirm((s.name || '') + ' 학생을 숙제 검사 목록에서 숨길까요?\n\n· 학생관리 시트의 재원상태를 "퇴원"으로 바꿉니다.\n· 원본 학생 행과 지난 제출·검수 기록은 지우지 않고 그대로 남깁니다.')) return;
          delB.disabled = true;
          api('hwuStudentHide', { pin: boardPin(), studentId: s.id }).then(function (r) {
            st.boardMsg = (r && r.message) || ((s.name || '') + ' 학생을 목록에서 숨겼습니다.');
            load();
          }).catch(function (e) {
            delB.disabled = false;
            alert('학생을 숨기지 못했습니다: ' + ((e && e.message) || e));
          });
        };
        dr.appendChild(delB);
        c.appendChild(dr);
      }
      return c;
    }

    /* ══ v38 — 재렌더해도 화면이 맨 위로 튀지 않게: 스크롤 위치를 기억했다가 그리기 직후 · 다음 프레임에 되돌린다 ══
       (보드·목록을 innerHTML='' 로 비우는 순간 문서 높이가 줄어 브라우저가 스크롤을 위로 밀어 올리던 것)
       · keepScroll(fn): 그리기 전 scrollY 를 잡아 두고 fn() 직후에 되돌리고, 한 프레임 뒤에도 한 번 더 맞춘다. */
    function scrollYNow() {
      try { return global.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0; } catch (e) { return 0; }
    }
    function scrollToY(y) {
      try { global.scrollTo(0, y); } catch (e) { }
    }
    function keepScroll(fn) {
      var y = scrollYNow();
      var r = fn();
      scrollToY(y);
      try {
        if (global.requestAnimationFrame) global.requestAnimationFrame(function () { scrollToY(y); });
      } catch (e) { }
      return r;
    }

    /* ══════════ v38 — 📚 책으로 학생 일괄 배정 (책 1권 → 학생 여러 명 체크 → 한 번에 추가) ══════════
       · 교사 검사 화면의 [📚 책으로 학생 일괄 배정] 단추로 연다(원장 · canEdit).
       · ① 책 1권 고르기(검색 · 개념편/유형편은 bookId 꼬리로 구분) → ② 학생 여러 명 체크(학년 칩 · 이름 검색 ·
         학년 전체 선택 · 이미 그 책이 있는 학생은 '✓ 이미 있음' 배지로 잠금) → ③ [선택한 N명에게 추가].
       · 저장은 기존 hwuSettingSave 를 학생별로 차례로 부른다 — activeBooks 에 이 책만 덧붙이고
         기준 쪽수·주말 포함은 보내지 않는다(GAS 는 보낸 필드만 바꾼다 → 기존 책·설정 그대로 남는다).
       · 같은 학생에게 먼저 보내 둔 저장(기준 쪽수 등)이 끝나기를 기다렸다가 보낸다(순서가 뒤바뀌어 책 배정이 덮이지 않게). */
    var bulkEl = null;

    function bulkGradeRank(g) {
      var s = String(g || '').trim();
      var ord = { '4학년': 1, '5학년': 2, '6학년': 3, '초4': 1, '초5': 2, '초6': 3, '중1': 4, '중2': 5, '중3': 6, '고1': 7, '고2': 8, '고3': 9 };
      if (ord[s]) return ord[s];
      var m = /^(\d+)\s*학년/.exec(s);
      if (m) return 10 + parseInt(m[1], 10);
      if (/^초/.test(s)) return 20;
      if (/^중/.test(s)) return 30;
      if (/^고/.test(s)) return 40;
      return 90;
    }
    function bulkGradeKey(s) { return String((s && s.grade) || '').trim() || '학년 미정'; }
    function bulkBooksList() { return (st.board && st.board.books) || []; }
    function bulkBookKey(bk) { return String((bk && (bk.bookId || bk.name)) || ''); }
    function bulkBookById(key) {
      var arr = bulkBooksList();
      for (var i = 0; i < arr.length; i++) if (bulkBookKey(arr[i]) === String(key || '')) return arr[i];
      return null;
    }
    /* 학생이 이미 그 책을 갖고 있나 — bookId 가 있으면 bookId 로, 없으면(직접 입력) 이름으로 견준다 */
    function studHasBook(s, bk) {
      if (!s || !bk) return false;
      var cur = (s && s.activeBooks) || [];
      var bid = String(bk.bookId || '');
      if (bid) return cur.some(function (x) { return String(x.bookId || '') === bid; });
      return cur.some(function (x) { return String(x.name || '') === String(bk.name || ''); });
    }
    function bulkStudentsSorted() {
      var arr = ((st.board && st.board.students) || []).slice();
      arr.sort(function (a, c) {
        var ra = bulkGradeRank(bulkGradeKey(a)), rc = bulkGradeRank(bulkGradeKey(c));
        if (ra !== rc) return ra - rc;
        return String(a.name || '').localeCompare(String(c.name || ''), 'ko');
      });
      return arr;
    }
    function closeBulk(force) {
      if (st.bulk && st.bulk.saving && !force) return;
      st.bulk = null;
      if (bulkEl && bulkEl.parentNode) bulkEl.parentNode.removeChild(bulkEl);
      bulkEl = null;
    }
    function openBulk() {
      var b = st.board;
      if (!b || !b.canEdit) { toast('책 배정은 원장님만 바꿀 수 있어요.', true); return; }
      st.bulk = { step: 1, bookId: '', q: '', gq: '전체', sq: '', sel: {}, saving: false, done: 0, total: 0, fails: [] };
      if (bulkEl && bulkEl.parentNode) bulkEl.parentNode.removeChild(bulkEl);
      bulkEl = el('div', 'hwc-bulk');
      bulkEl.setAttribute('data-k', 'hwc-bulk');
      bulkEl.onclick = function (ev) { if (ev.target === bulkEl) closeBulk(); };
      document.body.appendChild(bulkEl);
      paintBulk();
    }

    function paintBulk() {
      if (!bulkEl || !st.bulk) return;
      var B = st.bulk;
      bulkEl.innerHTML = '';
      var panel = el('div', 'hwc-bulkpanel');
      panel.setAttribute('data-k', 'hwc-bulkpanel');
      bulkEl.appendChild(panel);

      var head = el('div', 'hwc-bulkhead');
      head.appendChild(el('b', 'hwc-bulktitle', '📚 책으로 학생 일괄 배정'));
      var x = btn('hwc-bulkx', '닫기 ✕');
      x.setAttribute('data-k', 'hwc-bulk-close');
      x.disabled = !!B.saving;
      x.onclick = function () { closeBulk(); };
      head.appendChild(x);
      panel.appendChild(head);

      var steps = el('div', 'hwc-bulksteps');
      steps.appendChild(el('span', 'hwc-bkstepnum' + (B.step === 1 ? ' on' : ''), '① 책 고르기'));
      steps.appendChild(el('span', 'hwc-bkarrow', '→'));
      steps.appendChild(el('span', 'hwc-bkstepnum' + (B.step === 2 ? ' on' : ''), '② 학생 고르기'));
      steps.appendChild(el('span', 'hwc-bkarrow', '→'));
      steps.appendChild(el('span', 'hwc-bkstepnum', '③ 선택한 학생에게 추가'));
      panel.appendChild(steps);

      if (B.step === 1) buildBulkBookStep(panel); else buildBulkStudentStep(panel);
    }

    function buildBulkBookStep(panel) {
      var B = st.bulk;
      var body = el('div', 'hwc-bulkbody');
      body.setAttribute('data-k', 'hwc-bulk-bookstep');
      body.appendChild(el('div', 'hwc-bkinstr', '1️⃣ 숙제로 지정할 책을 1권 고르세요. 이름이 같은 개념편·유형편은 끝에 편 이름이 붙습니다.'));
      var qrow = el('div', 'hwc-bkqrow');
      var qIn = document.createElement('input');
      qIn.type = 'text'; qIn.className = 'hwc-bksearch';
      qIn.placeholder = '교재 검색 (예: 라이트쎈 3-1 · 개념편)';
      qIn.setAttribute('data-k', 'hwc-bulk-booksearch');
      qIn.value = B.q || '';
      qrow.appendChild(qIn);
      var cnt = el('span', 'hwc-bkcount');
      cnt.setAttribute('data-k', 'hwc-bulk-bookcount');
      qrow.appendChild(cnt);
      body.appendChild(qrow);
      var listEl = el('div', 'hwc-bkbooks');
      listEl.setAttribute('data-k', 'hwc-bulk-booklist');
      body.appendChild(listEl);
      panel.appendChild(body);

      var books = bulkBooksList();
      var nameCnt = bookNameCounts(st.board);
      var students = (st.board && st.board.students) || [];

      function paintBookList() {
        listEl.innerHTML = '';
        B.q = qIn.value;
        var q = String(qIn.value || '').replace(/\s+/g, '').toLowerCase();
        var shown = 0;
        books.forEach(function (bk) {
          var lab = bookLabel(bk, nameCnt);
          var hay = (String(bk.name || '') + ' ' + lab + ' ' + String(bk.bookId || '')).replace(/\s+/g, '').toLowerCase();
          if (q && hay.indexOf(q) < 0) return;
          shown++;
          var nHave = 0;
          students.forEach(function (s) { if (studHasBook(s, bk)) nHave++; });
          var it = btn('hwc-bkbook', '');
          it.setAttribute('data-k', 'hwc-bulk-book');
          it.setAttribute('data-bookid', bk.bookId || '');
          it.appendChild(el('span', 'hwc-bkbookt', lab));
          it.appendChild(el('span', 'hwc-bkbookn', nHave ? (nHave + '명 보유') : '아직 0명'));
          it.onclick = function () {
            if (B.saving) return;
            B.bookId = bulkBookKey(bk);
            B.step = 2;
            B.gq = '전체';
            B.sq = '';
            B.sel = {};
            paintBulk();
          };
          listEl.appendChild(it);
        });
        if (!shown) listEl.appendChild(el('div', 'hwc-pickempty', q ? '검색 결과가 없어요 — 다른 말로 찾아 보세요.' : '등록 교재가 없어요.'));
        cnt.textContent = books.length + '권 중 ' + shown + '권';
      }
      qIn.oninput = paintBookList;
      paintBookList();
    }

    function buildBulkStudentStep(panel) {
      var B = st.bulk;
      var bk = bulkBookById(B.bookId);
      if (!bk) { B.step = 1; paintBulk(); return; }
      var nameCnt = bookNameCounts(st.board);
      var students = bulkStudentsSorted();
      var byId = {};
      students.forEach(function (s) { byId[s.id] = s; });

      var body = el('div', 'hwc-bulkbody');
      body.setAttribute('data-k', 'hwc-bulk-stustep');

      var top = el('div', 'hwc-bkselbook');
      top.appendChild(el('div', 'hwc-bkstep', '2️⃣ 이 책을 받을 학생을 고르세요'));
      var bar = el('div', 'hwc-bkbookbar');
      var nmEl = el('span', 'hwc-bkbookname', bookLabel(bk, nameCnt));
      nmEl.setAttribute('data-k', 'hwc-bulk-selbook');
      bar.appendChild(nmEl);
      var chg = btn('hwc-bkchange', '← 다른 책 고르기');
      chg.setAttribute('data-k', 'hwc-bulk-changebook');
      chg.disabled = !!B.saving;
      chg.onclick = function () { if (B.saving) return; B.step = 1; paintBulk(); };
      bar.appendChild(chg);
      top.appendChild(bar);
      body.appendChild(top);

      var chips = el('div', 'hwc-bkgrades');
      chips.setAttribute('data-k', 'hwc-bulk-grades');
      body.appendChild(chips);

      var qrow = el('div', 'hwc-bkqrow');
      var sIn = document.createElement('input');
      sIn.type = 'text'; sIn.className = 'hwc-bksearch';
      sIn.placeholder = '학생 이름 검색';
      sIn.setAttribute('data-k', 'hwc-bulk-stusearch');
      sIn.value = B.sq || '';
      qrow.appendChild(sIn);
      var selAll = btn('hwc-bkall', '전체 선택');
      selAll.setAttribute('data-k', 'hwc-bulk-selectall');
      qrow.appendChild(selAll);
      body.appendChild(qrow);

      var listEl = el('div', 'hwc-bkstus');
      listEl.setAttribute('data-k', 'hwc-bulk-stulist');
      body.appendChild(listEl);
      panel.appendChild(body);

      var foot = el('div', 'hwc-bkfoot');
      foot.setAttribute('data-k', 'hwc-bulk-foot');
      var hint = el('div', 'hwc-bkhint', '');
      hint.setAttribute('data-k', 'hwc-bulk-hint');
      foot.appendChild(hint);
      var frow = el('div', 'hwc-bkfootrow');
      var pick = el('span', 'hwc-bkpick', '');
      pick.setAttribute('data-k', 'hwc-bulk-pickcnt');
      frow.appendChild(pick);
      var addBtn = btn('hwc-bkadd', '선택한 0명에게 추가');
      addBtn.setAttribute('data-k', 'hwc-bulk-add');
      addBtn.onclick = function () { runBulkAssign(); };
      frow.appendChild(addBtn);
      foot.appendChild(frow);
      panel.appendChild(foot);

      function filtered() {
        var q = String(B.sq || '').replace(/\s+/g, '').toLowerCase();
        return students.filter(function (s) {
          if (B.gq !== '전체' && bulkGradeKey(s) !== B.gq) return false;
          if (q && String(s.name || '').replace(/\s+/g, '').toLowerCase().indexOf(q) < 0) return false;
          return true;
        });
      }
      function selectable() { return filtered().filter(function (s) { return !studHasBook(s, bk); }); }
      function selectedIds() {
        var out = [];
        Object.keys(B.sel).forEach(function (id) {
          var s = byId[id];
          if (s && !studHasBook(s, bk)) out.push(id);
        });
        return out;
      }

      function paintGrades() {
        chips.innerHTML = '';
        var all = btn('hwc-bkgradechip' + (B.gq === '전체' ? ' on' : ''), '전체 ' + students.length);
        all.setAttribute('data-k', 'hwc-bulk-gradechip');
        all.setAttribute('data-grade', '전체');
        all.onclick = function () { if (B.saving) return; B.gq = '전체'; paintGrades(); paintStudents(); };
        chips.appendChild(all);
        var seen = {}, grades = [];
        students.forEach(function (s) { var g = bulkGradeKey(s); if (!seen[g]) { seen[g] = 1; grades.push(g); } });
        grades.sort(function (x, y) { return bulkGradeRank(x) - bulkGradeRank(y) || x.localeCompare(y, 'ko'); });
        grades.forEach(function (g) {
          var n = 0; students.forEach(function (s) { if (bulkGradeKey(s) === g) n++; });
          var c = btn('hwc-bkgradechip' + (B.gq === g ? ' on' : ''), g + ' ' + n);
          c.setAttribute('data-k', 'hwc-bulk-gradechip');
          c.setAttribute('data-grade', g);
          c.onclick = function () { if (B.saving) return; B.gq = g; paintGrades(); paintStudents(); };
          chips.appendChild(c);
        });
      }

      function paintSelectAll() {
        var cands = selectable();
        var allOn = cands.length > 0 && cands.every(function (s) { return !!B.sel[s.id]; });
        var pre = (B.gq === '전체' ? '' : B.gq + ' ') + (String(B.sq || '').trim() ? '검색 결과 ' : '');
        selAll.textContent = allOn ? (pre + '전체 해제')
          : (pre + '전체 선택' + (cands.length ? ' (' + cands.length + '명)' : ''));
        selAll.className = 'hwc-bkall' + (allOn ? ' on' : '');
        selAll.disabled = !cands.length || !!B.saving;
      }
      selAll.onclick = function () {
        if (B.saving) return;
        var cands = selectable();
        var allOn = cands.length > 0 && cands.every(function (s) { return !!B.sel[s.id]; });
        cands.forEach(function (s) { if (allOn) delete B.sel[s.id]; else B.sel[s.id] = 1; });
        paintStudents();
      };

      function paintFoot() {
        var ids = selectedIds();
        var nHave = 0;
        students.forEach(function (s) { if (studHasBook(s, bk)) nHave++; });
        hint.className = 'hwc-bkhint';
        if (B.saving) {
          hint.textContent = '저장 중… ' + B.done + '/' + B.total + '명';
        } else {
          hint.textContent = '기존 책은 그대로 유지되고 이 책만 추가돼요.' + (nHave ? (' 이 책이 이미 있는 ' + nHave + '명은 선택할 수 없어요.') : '');
        }
        pick.textContent = '선택 ' + ids.length + '명';
        pick.className = 'hwc-bkpick' + (ids.length ? ' on' : '');
        if (B.saving) {
          addBtn.textContent = '저장 중… ' + B.done + '/' + B.total;
          addBtn.disabled = true;
        } else {
          addBtn.textContent = '선택한 ' + ids.length + '명에게 추가';
          addBtn.disabled = !ids.length;
        }
      }

      function paintStudents() {
        listEl.innerHTML = '';
        var arr = filtered();
        if (!arr.length) listEl.appendChild(el('div', 'hwc-pickempty', '조건에 맞는 학생이 없어요.'));
        arr.forEach(function (s) {
          var have = studHasBook(s, bk);
          var on = !have && !!B.sel[s.id];
          var row = el('label', 'hwc-bkstu' + (have ? ' have' : '') + (on ? ' on' : ''));
          row.setAttribute('data-k', 'hwc-bulk-stu');
          row.setAttribute('data-student', s.id);
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.className = 'hwc-bkcb';
          cb.setAttribute('data-k', 'hwc-bulk-stucb');
          cb.checked = on;
          cb.disabled = have || !!B.saving;
          cb.onchange = function () {
            if (cb.checked) B.sel[s.id] = 1; else delete B.sel[s.id];
            row.className = 'hwc-bkstu' + (have ? ' have' : '') + (cb.checked ? ' on' : '');
            paintFoot();
            paintSelectAll();
          };
          row.appendChild(cb);
          row.appendChild(el('span', 'hwc-bkname', s.name || s.id));
          row.appendChild(el('span', 'hwc-bkgrade', s.grade || ''));
          if (have) {
            var hb = el('span', 'hwc-bkhave', '✓ 이미 있음');
            hb.setAttribute('data-k', 'hwc-bulk-have');
            row.appendChild(hb);
          } else if (s.activeBooks && s.activeBooks.length) {
            row.appendChild(el('span', 'hwc-bkother', '책 ' + s.activeBooks.length + '권'));
          }
          listEl.appendChild(row);
        });
        paintSelectAll();
        paintFoot();
      }

      function runBulkAssign() {
        if (B.saving) return;
        var ids = selectedIds();
        var targets = [];
        ids.forEach(function (id) {
          var s = byId[id];
          if (!s || studHasBook(s, bk)) return;
          var next = (s.activeBooks || []).slice();
          next.push({ name: bk.name, bookId: bk.bookId || '' });
          targets.push({ s: s, next: next });
        });
        if (!targets.length) { toast('추가할 학생을 먼저 선택해 주세요.'); return; }
        B.saving = true; B.total = targets.length; B.done = 0; B.fails = [];
        paintFoot();
        paintStudents();

        function step(i) {
          if (i >= targets.length) { finishBulk(); return; }
          var t = targets[i];
          /* 같은 학생에게 먼저 보내 둔 저장(기준 쪽수 등)이 끝나기를 기다렸다 — 순서가 뒤바뀌어 책 배정이 덮이지 않게 */
          var q = st.saveQ[t.s.id];
          if (q && q.running) { setTimeout(function () { step(i); }, 120); return; }
          api('hwuSettingSave', { pin: boardPin(), studentId: t.s.id, activeBooks: t.next }).then(function (res) {
            var got = (res && res.activeBooks) || [];
            var ok = false;
            for (var k = 0; k < got.length; k++) {
              if (String(got[k].bookId || '') === String(bk.bookId || '') && String(got[k].name || '') === String(bk.name || '')) { ok = true; break; }
            }
            if (ok && got.length >= t.next.length) {
              t.s.activeBooks = got;
              B.done++;
            } else {
              B.fails.push((t.s.name || t.s.id) + ' — 저장 결과가 서버와 달라요');
            }
            if (st.bulk === B) paintFoot();
            step(i + 1);
          }).catch(function (e) {
            B.fails.push((t.s.name || t.s.id) + ' — ' + ((e && e.message) || e));
            if (st.bulk === B) paintFoot();
            step(i + 1);
          });
        }

        function finishBulk() {
          var okN = B.done, failN = B.fails.length;
          var lab = bookLabel(bk, nameCnt);
          if (okN === 0) {
            B.saving = false;
            paintStudents();
            hint.className = 'hwc-bkhint err';
            hint.textContent = '⚠️ 저장하지 못했어요: ' + (B.fails[0] || '알 수 없는 오류');
            toast('책을 추가하지 못했습니다: ' + (B.fails[0] || ''), true);
            return;
          }
          B.saving = false;
          var msgTxt = failN ? ('✅ ' + okN + '명에게 책 추가: ' + lab + ' · ⚠️ ' + failN + '명 실패 — ' + B.fails.slice(0, 2).join(' / '))
            : ('✅ ' + okN + '명에게 책 추가: ' + lab);
          st.boardMsg = msgTxt;
          closeBulk(true);
          paintBoard();
          toast(msgTxt, failN > 0);
          loadBoard();
        }
        step(0);
      }

      paintGrades();
      paintStudents();
    }

    function paintBoard() { keepScroll(paintBoardNow); }
    function paintBoardNow() {
      /* v38 — 보드 안쪽 스크롤(.hwc-bgrid · max-height:470px) 위치도 지킨다
         (다시 그릴 때마다 보드 안 첫 학생으로 튀어 올라가던 것) */
      var oldGrid = board.querySelector('[data-k="hwc-bgrid"]');
      if (oldGrid) st.gridTop = oldGrid.scrollTop;
      board.innerHTML = '';
      if (st.boardErr) { board.appendChild(el('div', 'hwc-msg err', st.boardErr)); return; }
      var b = st.board;
      if (!b) { board.appendChild(el('div', 'hwc-msg', '학생별 설정 불러오는 중…')); return; }

      var head = el('div', 'hwc-bhead');
      head.appendChild(el('b', 'hwc-btitle', '📚 학생별 진행 책 · 기준 쪽수 · 주간 누적'));
      var wk = b.active
        ? (b.weekNo + '주차 · ' + mmdd(b.weekStart) + '~' + mmdd(b.weekEnd))
        : (mmdd(b.startDate) + '(월)부터 집계 시작');
      var wkb = el('span', 'hwc-bweek' + (b.active ? ' on' : ''), wk);
      wkb.setAttribute('data-k', 'hwc-bweek');
      head.appendChild(wkb);
      if (b.active) head.appendChild(el('span', 'hwc-bnote', '금요일 보고: 전체 푼 쪽수 / 주간 총 목표'));
      /* v38 — 📚 책으로 학생 일괄 배정 (원장만) */
      if (b.canEdit && b.students && b.students.length) {
        var bulkOpenBtn = btn('hwc-bulkopen', '📚 책으로 학생 일괄 배정');
        bulkOpenBtn.setAttribute('data-k', 'hwc-bulkopen');
        bulkOpenBtn.title = '책 1권을 먼저 고르고 학생 여러 명을 체크해 한 번에 배정합니다';
        bulkOpenBtn.onclick = function () { openBulk(); };
        head.appendChild(bulkOpenBtn);
      }
      var tg = btn('hwc-btoggle', st.boardOpen ? '접기 ▴' : '펼치기 ▾');
      tg.setAttribute('data-k', 'hwc-btoggle');
      tg.onclick = function () { st.boardOpen = !st.boardOpen; paintBoard(); };
      head.appendChild(tg);
      board.appendChild(head);
      if (st.boardMsg) {
        var bm = el('div', 'hwc-bmsg', st.boardMsg);
        bm.setAttribute('data-k', 'hwc-bmsg');
        board.appendChild(bm);
      }

      if (!b.active) {
        var sb = el('div', 'hwc-bstart', mmdd(b.startDate) + '(월)부터 주간 누적이 시작돼요 — 그 전 날짜는 테스트·세팅 기간이라 집계에서 빠져요. (진행 책·기준 쪽수는 지금 미리 정해 둘 수 있어요)');
        sb.setAttribute('data-k', 'hwc-bstart');
        board.appendChild(sb);
      }
      if (!st.boardOpen) return;

      var grid = el('div', 'hwc-bgrid');
      grid.setAttribute('data-k', 'hwc-bgrid');
      (b.students || []).forEach(function (s) { grid.appendChild(studentCard(s, b)); });
      board.appendChild(grid);
      if (st.gridTop) { try { grid.scrollTop = st.gridTop; } catch (eG) { } }
    }

    function paintMiss() {
      miss.innerHTML = '';
      var d = st.data;
      if (!d) { miss.style.display = 'none'; return; }
      miss.style.display = '';
      var ms = d.unsubmitted || [];
      var hd = el('div', 'hwc-missh');
      hd.appendChild(el('b', '', '미제출 ' + ms.length + '명'));
      if (d.filter === '클리닉') {
        hd.appendChild(el('span', '', ' — 클리닉은 대상 명단이 따로 없어 미제출을 세지 않습니다.'));
      } else if (!ms.length) {
        hd.appendChild(el('span', '', ' — 이 날 제출한 학생은 모두 냈어요.'));
      } else {
        var tg = btn('hwc-mtoggle', st.missOpen ? '명단 접기 ▴' : '명단 보기 ▾');
        tg.setAttribute('data-k', 'hwc-miss-toggle');
        tg.onclick = function () { st.missOpen = !st.missOpen; paintMiss(); };
        hd.appendChild(tg);
      }
      miss.appendChild(hd);
      if (st.missOpen && ms.length && d.filter !== '클리닉') {
        var box = el('div', 'hwc-mchips');
        ms.forEach(function (s) {
          box.appendChild(el('span', 'hwc-mchip', (s.name || '') + (s.grade ? ' · ' + s.grade : '')));
        });
        miss.appendChild(box);
      }
    }

    function paintList() { keepScroll(paintListNow); }
    function paintListNow() {
      list.innerHTML = '';
      var d = st.data;
      if (!d) return;
      if (!d.rows || !d.rows.length) {
        list.appendChild(el('div', 'hwc-msg', '이 날은 ' + (st.filter === '전체' ? '' : '[' + st.filter + '] ') + '제출된 숙제가 없습니다.'));
        return;
      }
      d.rows.forEach(function (r) {
        list.appendChild(card(r));
      });
    }

    function flowTypeTxt_(t) { return t === 'trans' ? '해석 쓰기' : (t === 'prob' ? '문제 풀이' : '해석+문제'); }

    /* hwu-11 — FLOW 제출 카드 본문: AI 요약 + (펼치면) 학생 사진 판독 vs 공식 전문해석·문제 정답 대조 */
    function flowBox(r) {
      var fl = r.flow || {};
      var d = r.aiDetail || null;
      var fr = r.flowResult || (d && d.flowPub) || null;
      var box = el('div', 'hwc-aibox flow');
      box.setAttribute('data-k', 'hwc-flowbox');
      var head = el('div', 'hwc-aihead');
      head.appendChild(el('span', 'hwc-ailab', '🤖 FLOW AI 1차 채점'));
      if (r.aiStatus === 'done') {
        var wc0 = (r.aiWrongCount === '' || r.aiWrongCount == null) ? 0 : Number(r.aiWrongCount);
        head.appendChild(el('span', 'hwc-aipill rate' + (wc0 === 0 ? ' zero' : ''), '오답률 ' + r.aiWrongRate + '%'));
        head.appendChild(el('span', 'hwc-pill wn', wc0 + '/' + (r.aiTotalCount === '' || r.aiTotalCount == null ? 0 : r.aiTotalCount) + '개 재확인'));
      } else if (r.aiStatus === 'error') {
        head.appendChild(el('span', 'hwc-aipill err', 'AI 확인 실패 · 선생님이 직접 확인'));
      } else {
        head.appendChild(el('span', 'hwc-aipill', 'AI 1차 채점 전'));
      }
      box.appendChild(head);
      if (fr) {
        if (fr.trans) {
          box.appendChild(el('div', 'hwc-ailine', '📝 해석: 읽은 문장 ' + fr.trans.read + '/' + fr.trans.total + ' · 완료율 ' + fr.trans.rate + '%'
            + (fr.trans.missing && fr.trans.missing.length ? ' · 빠진 문장 ' + fr.trans.missing.join(', ') : '')
            + (fr.trans.blankNoSecond && fr.trans.blankNoSecond.length ? ' · 2차 해석 없는 빈칸 ' + fr.trans.blankNoSecond.join(', ') : '')));
        }
        if (fr.prob) {
          box.appendChild(el('div', 'hwc-ailine', '✏️ 문제: 틀린 ' + fr.prob.wrongCount + '/' + fr.prob.total + '항목'
            + (fr.prob.wrong && fr.prob.wrong.length ? ' (' + fr.prob.wrong.join(', ') + ')' : '')
            + (fr.prob.unclear && fr.prob.unclear.length ? ' · 확인필요 ' + fr.prob.unclear.join(', ') : '')));
        }
      }
      if (d && d.flowv) {
        var det = el('details', 'hwc-flowdet');
        det.setAttribute('data-k', 'hwc-flow-detail');
        det.appendChild(el('summary', '', '📖 AI 판독 vs 공식 전문해석 · 문제 채점 상세 보기'));
        if (d.trans && d.trans.sentences) {
          det.appendChild(el('div', 'hwc-flowsub', '해석 쓰기 — 문장별 (공식 전문해석은 선생님 화면에만 보여요)'));
          var tb = el('div', 'hwc-flowtbl');
          d.trans.sentences.forEach(function (s) {
            var st = s.v === 'ok' ? '확인' : (s.v === 'opt' ? '괄호 부연(선택)' : (s.v === 'missing' ? '빠짐' : (s.v === 'blank_pending' ? '1차 빈칸(2차 없음)' : (s.v === 'off' ? '의미 벗어남' : '어색함'))));
            var row = el('div', 'hwc-flowrow' + ((s.v === 'ok' || s.v === 'opt') ? ' ok' : (s.v === 'missing' ? ' miss' : ' warn')));
            row.appendChild(el('div', 'hwc-flowlinehead', '#' + s.no + ' · ' + st + (s.blank ? ' · 빈칸' : '') + (s.hint ? ' · 힌트: ' + s.hint : '')));
            row.appendChild(el('div', 'hwc-flowtxt stu', '학생 1차: ' + (s.first || '—')));
            if (d.transMode === 'two') row.appendChild(el('div', 'hwc-flowtxt stu', '학생 2차: ' + (s.second || '—')));
            row.appendChild(el('div', 'hwc-flowtxt off', '공식 전문해석: ' + (s.official || '')));
            tb.appendChild(row);
          });
          det.appendChild(tb);
        }
        if (d.trans && d.trans.wordIssues && d.trans.wordIssues.length) {
          det.appendChild(el('div', 'hwc-flowsub', '단어 찾기 — 확인: ' + d.trans.wordIssues.map(function (w) { return w.word + ' (' + w.issue + ')'; }).join(', ')));
        }
        if (d.prob && d.prob.items) {
          det.appendChild(el('div', 'hwc-flowsub', '문제 풀이 — 항목별 (학생 → 정답)'));
          var tb2 = el('div', 'hwc-flowtbl');
          d.prob.items.forEach(function (it) {
            var row = el('div', 'hwc-flowrow ' + (it.verdict === 'O' ? 'ok' : (it.verdict === '?' ? 'warn' : 'miss')));
            row.appendChild(el('div', 'hwc-flowlinehead', it.label + ' · ' + (it.verdict === 'O' ? 'O' : (it.verdict === '?' ? '확인 필요' : 'X')) + (it.hint ? ' · ' + it.hint : '')));
            row.appendChild(el('div', 'hwc-flowtxt stu', '학생: ' + (it.student || '—') + '  →  정답: ' + (it.official || '')));
            tb2.appendChild(row);
          });
          det.appendChild(tb2);
        }
        if (d.err) det.appendChild(el('div', 'hwc-ailine', 'error: ' + d.err));
        box.appendChild(det);
      } else if (r.aiDetail === null) {
        box.appendChild(el('div', 'hwc-ailine', '상세 대조는 교사 PIN으로 불러올 때 표시됩니다.'));
      }
      return box;
    }

    function card(r) {
      var c = el('div', 'hwc-card' + (r.reviewStatus === '통과' ? ' ok' : (r.reviewStatus === '보완필요' ? ' need' : '')));
      c.setAttribute('data-k', 'hwc-card');
      c.setAttribute('data-submit', r.submitId);

      var head = el('div', 'hwc-chead');
      head.appendChild(el('span', 'hwc-name', r.studentName || r.studentId));
      if (r.grade) head.appendChild(el('span', 'hwc-grade', r.grade));
      head.appendChild(el('span', 'hwc-pill', r.subject || '수학'));
      if (r.flow) head.appendChild(el('span', 'hwc-pill flow', 'FLOW ' + (r.flow.lv || '') + ' · ' + flowTypeTxt_(r.flow.type) + ((r.flow.mode === 'two' && r.flow.type !== 'prob') ? ' · 2단계' : '')));
      if (r.isHighSchool === 'Y') head.appendChild(el('span', 'hwc-pill high', r.subject === '클리닉' ? '고등 체크' : '고등'));
      head.appendChild(el('span', 'hwc-pill tgt', '보고: ' + (r.reportTarget || '원장')));
      if (r.hasSolution === 'N') {
        var sn = el('span', 'hwc-pill solnone', '풀이과정 없음');
        sn.setAttribute('data-k', 'hwc-sol-none');
        head.appendChild(sn);
      }
      if (r.reviewStatus === '통과') head.appendChild(el('span', 'hwc-pill ok', '검수완료'));
      else if (r.reviewStatus === '보완필요') head.appendChild(el('span', 'hwc-pill need', '보완필요' + (r.reviewResult && r.reviewResult !== '검수완료' ? ' · ' + r.reviewResult : '')));
      else head.appendChild(el('span', 'hwc-pill wait', '검수대기'));
      var cmt0 = commentOf(r);
      if (cmt0 && cmt0.text) {
        var cpl = el('span', 'hwc-pill cmt', '💬 ' + (cmt0.text.length > 40 ? cmt0.text.slice(0, 40) + '…' : cmt0.text));
        cpl.setAttribute('data-k', 'hwc-cmt-pill');
        cpl.title = '선생님 코멘트: ' + cmt0.text;
        head.appendChild(cpl);
      }
      c.appendChild(head);

      var meta = el('div', 'hwc-meta');
      meta.appendChild(el('span', 'k', '제출'));
      meta.appendChild(document.createTextNode(' ' + hhmm(r.submittedAt) + ' · 사진 ' + (r.photoCount || 0) + '장'));
      if (r.bookOrNote) { meta.appendChild(document.createTextNode(' · ')); meta.appendChild(el('span', 'k', '교재')); meta.appendChild(document.createTextNode(' ' + r.bookOrNote)); }
      if (r.pageInfo) { meta.appendChild(document.createTextNode(' · ')); meta.appendChild(el('span', 'k', '쪽')); meta.appendChild(document.createTextNode(' ' + r.pageInfo)); }
      meta.appendChild(document.createTextNode(' · '));
      meta.appendChild(el('span', 'k', '푼 쪽수'));
      meta.appendChild(document.createTextNode(' ' + ((r.donePages === '' || r.donePages == null) ? '미확인' : (r.donePages + '쪽'))));
      c.appendChild(meta);
      if (r.flow) {
        var flMeta = el('div', 'hwc-meta flow');
        flMeta.setAttribute('data-k', 'hwc-flow-meta');
        flMeta.textContent = '영어 · 수능독해 FLOW ' + (r.flow.lv || '') + ' · ' + flowTypeTxt_(r.flow.type) + (r.pageInfo ? ' · p.' + String(r.pageInfo).replace(/쪽$/, '') : '');
        c.appendChild(flMeta);
      }

      /* 사진 — 누르면 원본(모달 확대) */
      var ph = el('div', 'hwc-photos');
      (r.photoIds || []).forEach(function (fid, i) {
        var b = btn('hwc-photo', '📷 사진 ' + (i + 1));
        b.setAttribute('data-k', 'hwc-photo-' + i);
        b.onclick = function () { openModal(r, i); };
        ph.appendChild(b);
      });
      c.appendChild(ph);

      /* ── AI 1차 채점 박스 (v28) · hwu-11: FLOW 는 전용 박스 ── */
      if (r.flow) {
        c.appendChild(flowBox(r));
      } else {
      var aiDone = (r.aiStatus === 'done' && r.aiWrongRate !== '' && r.aiWrongRate != null);
      var aiBox = el('div', 'hwc-aibox' + (aiDone ? '' : ' warn'));
      aiBox.setAttribute('data-k', 'hwc-aibox');
      var aiHead = el('div', 'hwc-aihead');
      aiHead.appendChild(el('span', 'hwc-ailab', '🤖 AI 1차 채점'));
      if (aiDone) {
        var wc0 = (r.aiWrongCount === '' || r.aiWrongCount == null) ? 0 : Number(r.aiWrongCount);
        var tc0 = (r.aiTotalCount === '' || r.aiTotalCount == null) ? 0 : Number(r.aiTotalCount);
        aiHead.appendChild(el('span', 'hwc-aipill rate' + (wc0 === 0 ? ' zero' : ''), '오답률 ' + r.aiWrongRate + '%'));
        /* v30 — 틀린 번호는 쉼표로 구분해 표시: "틀린 번호 879, 880, 881번" */
        var wnums = wrongNumsOf(r);
        var wnTxt = wnums.join(', ');
        var wnPill = el('span', 'hwc-pill wn', wc0 + '/' + tc0 + '문항 · ' + (wc0 > 0 ? ('틀린 번호 ' + (wnTxt ? (wnTxt + '번') : (wc0 + '문항'))) : '틀린 번호 없음'));
        wnPill.setAttribute('data-k', 'hwc-ai-wrongpill');
        aiHead.appendChild(wnPill);
      } else if (r.aiDetail && r.aiDetail.bookMismatch) {
        aiHead.appendChild(el('span', 'hwc-aipill err', '교재 불일치 · 선생님 확인'));
      } else if (r.aiDetail && r.aiDetail.noteOnly) {
        aiHead.appendChild(el('span', 'hwc-aipill nokey', '풀이노트 확인'));
      } else if (r.aiStatus === 'no_key') {
        aiHead.appendChild(el('span', 'hwc-aipill nokey', '답지 미등록 · 문항 채점은 선생님이 확인'));
      } else if (r.aiStatus === 'error') {
        aiHead.appendChild(el('span', 'hwc-aipill err', 'AI 확인 실패 · 선생님이 직접 확인'));
      } else {
        aiHead.appendChild(el('span', 'hwc-aipill', 'AI 1차 채점 전'));
      }
      /* v30 — 판독이 애매해 '?' 로 넘긴 문항(선생님 확인 필요)
         v38 — 이미 검수를 끝낸 카드(통과·보완필요·검수완료)에서는 노란 '검토 필요 N문항' 배지를 숨긴다
                (최종 검수한 카드에 배지가 남아 '또 뭐가 있나' 오해하던 것) */
      var unums = unclearNumsOf(r);
      var uncN = (r.aiUnclearCount === '' || r.aiUnclearCount == null) ? 0 : Number(r.aiUnclearCount);
      if (!uncN) uncN = unums.length;
      var reviewDone = (r.reviewStatus === '통과' || r.reviewStatus === '보완필요' || r.reviewStatus === '검수완료');
      if (uncN > 0 && !reviewDone) {
        var uncPill = el('span', 'hwc-aipill nokey', '검토 필요 ' + uncN + '문항' + (unums.length ? (' (' + unums.join(', ') + '번)') : ''));
        uncPill.setAttribute('data-k', 'hwc-ai-unclear');
        aiHead.appendChild(uncPill);
      }
      aiBox.appendChild(aiHead);
      if (r.aiSolOk === 'Y' || r.aiSolOk === 'N' || r.aiSolNote) {
        var solTxt = '풀이과정(식): ' + (r.aiSolOk === 'Y' ? '식 보임' : (r.aiSolOk === 'N' ? '식 부족' : '미판정'));
        if (r.aiSolNote) solTxt += ' — ' + r.aiSolNote;
        var solLine = el('div', (r.aiSolOk === 'N' ? 'hwc-aisol' : 'hwc-ailine'), solTxt);
        solLine.setAttribute('data-k', 'hwc-ai-sol');
        aiBox.appendChild(solLine);
      }
      /* hwu-11.1 — 교재 불일치 · 풀이노트 선생님 전용 메모(aiDetail 은 교사 PIN 응답에만 실린다) */
      if (r.aiDetail && r.aiDetail.bookMismatchNote) {
        var bmL = el('div', 'hwc-aisol', '📌 ' + r.aiDetail.bookMismatchNote);
        bmL.setAttribute('data-k', 'hwc-ai-bookmismatch');
        aiBox.appendChild(bmL);
      }
      if (r.aiDetail && r.aiDetail.noteMemo) {
        var nmL = el('div', 'hwc-ailine', '📝 ' + r.aiDetail.noteMemo);
        nmL.setAttribute('data-k', 'hwc-ai-notememo');
        aiBox.appendChild(nmL);
      }
      /* 선생님 수정 — 틀린 번호 · 전체 문항 수 → 오답률 자동 계산 */
      var aed = st.aiEdits[r.submitId] || {};
      var editRow = el('div', 'hwc-aiedit');
      var lb1 = el('label', 'hwc-aifield', '틀린 번호 ');
      var wnIn = document.createElement('input');
      wnIn.type = 'text'; wnIn.className = 'hwc-aiin wn'; wnIn.placeholder = '예: 3, 7, 12 · 1-1 (범위는 3~5)';
      wnIn.setAttribute('data-k', 'hwc-ai-wrongnums');
      wnIn.value = (aed.wn != null) ? aed.wn : wrongNumsOf(r).join(', ');
      var lb2 = el('label', 'hwc-aifield', '전체 문항 ');
      var tcIn = document.createElement('input');
      tcIn.type = 'text'; tcIn.inputMode = 'numeric'; tcIn.className = 'hwc-aiin num'; tcIn.placeholder = '예: 15';
      tcIn.setAttribute('data-k', 'hwc-ai-total');
      tcIn.value = (aed.tc != null) ? aed.tc : ((r.aiTotalCount === '' || r.aiTotalCount == null) ? '' : String(r.aiTotalCount));
      var prev = el('span', 'hwc-aipreview');
      prev.setAttribute('data-k', 'hwc-ai-preview');
      function calcAi(silent) {
        st.aiEdits[r.submitId] = { wn: wnIn.value, tc: tcIn.value };
        var nums = parseWrongNums(wnIn.value);
        var tcStr = String(tcIn.value || '').replace(/[^0-9]/g, '');
        var tc = tcStr ? parseInt(tcStr, 10) : '';
        var wc = nums.length;
        var wr = (tc !== '' && tc > 0) ? Math.max(0, Math.min(100, Math.round(wc * 100 / tc))) : '';
        if (!silent) {
          if (wr === '') { prev.textContent = '전체 문항 수를 넣으면 오답률이 계산돼요'; prev.className = 'hwc-aipreview empty'; }
          else { prev.textContent = '오답률 ' + wr + '% (' + wc + '/' + tc + '문항)'; prev.className = 'hwc-aipreview' + (wc === 0 ? ' zero' : ''); }
        }
        return { wn: nums.join(','), wc: wc, tc: tc, wr: wr };
      }
      wnIn.oninput = function () { calcAi(false); };
      tcIn.oninput = function () { calcAi(false); };
      calcAi(false);
      editRow.appendChild(lb1); editRow.appendChild(wnIn);
      editRow.appendChild(lb2); editRow.appendChild(tcIn);
      editRow.appendChild(prev);
      aiBox.appendChild(editRow);
      c.appendChild(aiBox);
      }

      /* ── v37 — 💬 선생님 코멘트 (기존 저장소 WINNERS_수학코멘트_v1 · 학생+날짜 한 줄) ── */
      var cmtDate = String(r.date || st.date || '').slice(0, 10);
      var ced = st.cmtEdits[r.submitId];
      var ctags = ced ? ced.tags.slice() : ((cmt0 && cmt0.tags) || []).slice();
      var cbox = el('div', 'hwc-cmtbox' + (cmt0 && cmt0.text ? ' has' : ''));
      cbox.setAttribute('data-k', 'hwc-cmtbox');
      cbox.appendChild(el('div', 'hwc-cmtlab', '💬 선생님 코멘트'));
      cbox.appendChild(el('div', 'hwc-cmthint', '② 선생님 코멘트·하와이매쓰 채점과 같은 곳에 저장(학생·날짜 한 줄) · 금요일 알자 주간 문자에도 들어갑니다.'));
      var cchips = el('div', 'hwc-cmtchips');
      cchips.setAttribute('data-k', 'hwc-cmtchips');
      var chipBtns = [];
      function paintCmtChips() {
        chipBtns.forEach(function (o) { o.b.className = 'hwc-cmtchip' + (ctags.indexOf(o.t) >= 0 ? ' on' : ''); });
      }
      var cin = document.createElement('input');
      cin.type = 'text';
      cin.className = 'hwc-cmtin';
      cin.setAttribute('data-k', 'hwc-cmt-input');
      cin.maxLength = 200;
      cin.placeholder = '코멘트 직접 적기 (예: 3쪽 풀이가 빠져 있어요 — 다음에 보충해요)';
      cin.value = ced ? ced.note : ((cmt0 && cmt0.note) || '');
      var cstate = el('div', 'hwc-cmtstate');
      cstate.setAttribute('data-k', 'hwc-cmt-state');
      function paintCmtState() {
        cstate.className = 'hwc-cmtstate';
        if (st.cmtEdits[r.submitId]) { cstate.textContent = '저장을 눌러 반영해 주세요.'; return; }
        var cc = commentOf(r);
        if (cc && cc.text) {
          var when = cmtWhen(cc.at);
          cstate.textContent = '저장됨 · ' + (cc.teacher || '선생님') + (when ? ' · ' + when : '') + ' — 이 학생·날짜 코멘트로 모입니다.';
        } else cstate.textContent = '아직 코멘트가 없습니다.';
      }
      function markCmtEdit() {
        st.cmtEdits[r.submitId] = { tags: ctags.slice(), note: String(cin.value || '') };
        paintCmtState();
      }
      CMT_TAGS.forEach(function (t, ci) {
        var b = btn('hwc-cmtchip', t);
        b.setAttribute('data-k', 'hwc-cmtchip-' + ci);
        b.onclick = function () {
          var at = ctags.indexOf(t);
          if (at >= 0) ctags.splice(at, 1); else ctags.push(t);
          markCmtEdit();
          paintCmtChips();
        };
        chipBtns.push({ b: b, t: t });
        cchips.appendChild(b);
      });
      paintCmtChips();
      cbox.appendChild(cchips);
      var crow = el('div', 'hwc-cmtrow');
      var csave = btn('hwc-cmtsave', '저장');
      csave.setAttribute('data-k', 'hwc-cmt-save');
      csave.onclick = function () { saveComment(r, csave); };
      cin.oninput = markCmtEdit;
      cin.onkeydown = function (ev) { if (ev && (ev.key === 'Enter' || ev.keyCode === 13)) { ev.preventDefault(); saveComment(r, csave); } };
      crow.appendChild(cin); crow.appendChild(csave);
      cbox.appendChild(crow);
      cbox.appendChild(cstate);
      paintCmtState();
      c.appendChild(cbox);

      /* 메모 */
      var noteIn = document.createElement('input');
      noteIn.type = 'text';
      noteIn.className = 'hwc-note';
      noteIn.setAttribute('data-k', 'hwc-note');
      noteIn.placeholder = '검수 메모 (예: 3쪽 풀이 누락 — 다시 풀어오기)';
      noteIn.maxLength = 300;
      noteIn.value = (st.notes[r.submitId] != null) ? st.notes[r.submitId] : (r.reviewNote || '');
      noteIn.oninput = function () { st.notes[r.submitId] = noteIn.value; };
      c.appendChild(noteIn);

      /* 풀이과정/글씨체 상태 사유 — 빠른 칩 + 직접 입력 (reviewNote 와 함께 저장) */
      var solBox = el('div', 'hwc-solbox');
      solBox.setAttribute('data-k', 'hwc-solbox');
      solBox.appendChild(el('div', 'hwc-sollab', '✍️ 풀이과정/글씨체 상태 사유'));
      var chipRow = el('div', 'hwc-solchips');
      var chipEls = [];
      var solIn = document.createElement('input');
      solIn.type = 'text';
      solIn.className = 'hwc-note sol';
      solIn.setAttribute('data-k', 'hwc-solreason');
      solIn.placeholder = '예: 글씨를 알아보기 어려움 · 계산 과정 생략';
      solIn.maxLength = 200;
      solIn.value = (st.solReasons[r.submitId] != null) ? st.solReasons[r.submitId] : (r.solutionReason || '');
      function paintChips() {
        var v = String(solIn.value || '');
        chipEls.forEach(function (o) { o.b.className = 'hwc-solchip' + (v.indexOf(o.t) >= 0 ? ' on' : ''); });
      }
      SOL_CHIPS.forEach(function (t, ci) {
        var b = btn('hwc-solchip', t);
        b.setAttribute('data-k', 'hwc-solchip-' + ci);
        b.onclick = function () {
          var cur = String(solIn.value || '').trim();
          var parts = cur ? cur.split(/\s*,\s*/).filter(function (x) { return !!x; }) : [];
          var at = parts.indexOf(t);
          if (at >= 0) parts.splice(at, 1);
          else parts.push(t);
          solIn.value = parts.join(', ');
          st.solReasons[r.submitId] = solIn.value;
          paintChips();
        };
        chipRow.appendChild(b);
        chipEls.push({ b: b, t: t });
      });
      solBox.appendChild(chipRow);
      solIn.oninput = function () { st.solReasons[r.submitId] = solIn.value; paintChips(); };
      paintChips();
      solBox.appendChild(solIn);
      c.appendChild(solBox);

      /* v29 — 푼 쪽수 직접 수정 · 저장 (검수 상태는 그대로) */
      var dpRow = el('div', 'hwc-dpedit');
      dpRow.setAttribute('data-k', 'hwc-done-row');
      dpRow.appendChild(el('span', 'hwc-sollab', '📄 푼 쪽수'));
      var dpIn = document.createElement('input');
      dpIn.type = 'text'; dpIn.inputMode = 'numeric'; dpIn.className = 'hwc-aiin num'; dpIn.placeholder = '예: 4';
      dpIn.setAttribute('data-k', 'hwc-done-pages');
      dpIn.value = (st.doneEdits[r.submitId] != null) ? st.doneEdits[r.submitId] : ((r.donePages === '' || r.donePages == null) ? '' : String(r.donePages));
      dpIn.oninput = function () { st.doneEdits[r.submitId] = dpIn.value; };
      dpRow.appendChild(dpIn);
      dpRow.appendChild(document.createTextNode(' 쪽'));
      var dpBtn = btn('hwc-act', '쪽수 저장');
      dpBtn.setAttribute('data-k', 'hwc-done-save');
      dpBtn.onclick = function () { saveReview(r, null, noteIn.value, solIn.value, dpBtn, r.flow ? null : calcAi(true), dpIn.value); };
      dpRow.appendChild(dpBtn);
      c.appendChild(dpRow);

      /* 검수 버튼 */
      var acts = el('div', 'hwc-acts');
      [['검수완료', 'ok', '검수완료'], ['부족분', 'need', '부족분'], ['재제출필요', 'redo', '재제출필요']].forEach(function (x) {
        var b = btn('hwc-act ' + x[1] + (r.reviewResult === x[0] ? ' on' : ''), x[2]);
        b.setAttribute('data-k', 'hwc-review-' + x[0]);
        b.onclick = function () { saveReview(r, x[0], noteIn.value, solIn.value, b, r.flow ? null : calcAi(true)); };
        acts.appendChild(b);
      });
      c.appendChild(acts);

      if (r.reviewedAt || r.reviewedBy) {
        var savedTxt = '검수: ' + (r.reviewedBy || '') + ' · ' + String(r.reviewedAt || '').slice(0, 16);
        if (r.solutionReason) savedTxt += ' · 사유: ' + r.solutionReason;
        if (r.reviewNote) savedTxt += ' · 메모: ' + r.reviewNote;
        c.appendChild(el('div', 'hwc-saved', savedTxt));
      }
      return c;
    }

    function saveReview(r, result, note, solReason, b, aiCalc, donePages) {
      if (b) b.disabled = true;
      var pin = '';
      try { pin = String(opt.getPin ? (opt.getPin() || '') : ''); } catch (e) { pin = ''; }
      var payload = { pin: pin, submitId: r.submitId, reviewNote: note || '', solutionReason: solReason || '' };
      if (result) payload.result = result;
      if (donePages !== undefined && donePages !== null) payload.donePages = String(donePages).replace(/[^0-9]/g, '');
      if (aiCalc) {
        payload.wrongNumbers = aiCalc.wn || '';
        payload.wrongCount = aiCalc.wc;
        payload.totalCount = aiCalc.tc;
        payload.wrongRate = aiCalc.wr;
      }
      api('hwuReview', payload).then(function (res) {
        if (b) b.disabled = false;
        if (res && res.row) {
          var row = res.row;
          /* 목록의 해당 행을 서버 응답으로 교체 */
          for (var i = 0; i < (st.data.rows || []).length; i++) {
            if (st.data.rows[i].submitId === row.submitId) { st.data.rows[i] = row; break; }
          }
          var cnt = { total: st.data.rows.length, pending: 0, ok: 0, need: 0 };
          st.data.rows.forEach(function (x) {
            if (x.reviewStatus === '통과') cnt.ok++;
            else if (x.reviewStatus === '보완필요') cnt.need++;
            else cnt.pending++;
          });
          st.data.counts = cnt;
          delete st.notes[row.submitId];
          delete st.solReasons[row.submitId];
          delete st.aiEdits[row.submitId];
          delete st.doneEdits[row.submitId];
          paintSum();
          paintList();
          loadBoard();
        }
      }).catch(function (e) {
        if (b) b.disabled = false;
        alert('저장하지 못했습니다: ' + ((e && e.message) || e));
      });
    }

    /* ── 사진 확대 모달 (v38 — 안드로이드에서 사진 보다가 화면이 튕기던 것 방지)
       · 배경 스크롤 잠금 + overscroll-behavior:contain + touchmove 기본동작 막기 → 사진 위에서 밀어내려도
         당겨서 새로고침(페이지 리로드 → PIN 화면으로 튕김)이 일어나지 않는다.
       · ✕ 단추(오른쪽 위) · 배경 탭 · 닫기 · Esc 로 닫히고 history/location 은 건드리지 않는다.
       · base64 → Blob objectURL 로 띄우고 닫을 때 해제. img onerror → 안내 + [다시 불러오기] + [원본 드라이브로 열기].
       · hwuPhoto 응답이 오래 걸리면 60초 뒤 시간초과 안내(다시 불러오기). */
    var modalEl = null, modalKeyFn = null, modalObjUrl = '';
    function modalRevoke() {
      try { if (modalObjUrl && global.URL && global.URL.revokeObjectURL) global.URL.revokeObjectURL(modalObjUrl); } catch (e) { }
      modalObjUrl = '';
    }
    function modalLock(on) {
      try { document.documentElement.classList.toggle('hwc-lock', !!on); } catch (e) { }
    }
    function closeModal() {
      if (modalKeyFn) { try { document.removeEventListener('keydown', modalKeyFn); } catch (e0) { } modalKeyFn = null; }
      modalRevoke();
      modalLock(false);
      if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
      modalEl = null;
      st.modal = null;
    }
    function withTimeout(p, ms, msg) {
      return new Promise(function (resolve, reject) {
        var done = false;
        var tm = setTimeout(function () { if (!done) { done = true; reject(new Error(msg || '시간이 너무 오래 걸려요')); } }, ms);
        p.then(function (v) { if (done) return; done = true; clearTimeout(tm); resolve(v); },
          function (e) { if (done) return; done = true; clearTimeout(tm); reject(e); });
      });
    }
    function openModal(r, idx) {
      closeModal();
      st.modal = { r: r, idx: idx };
      var M = st.modal;
      var total = (r.photoIds || []).length;
      var m = el('div', 'hwc-modal');
      m.setAttribute('data-k', 'hwc-modal');

      var xBtn = btn('hwc-mx', '✕');
      xBtn.setAttribute('data-k', 'hwc-modal-x');
      xBtn.setAttribute('aria-label', '사진 닫기');
      xBtn.title = '닫기';
      xBtn.onclick = function (ev) { if (ev) ev.stopPropagation(); closeModal(); };
      m.appendChild(xBtn);

      var stage = el('div', 'hwc-mstage');
      var img = document.createElement('img');
      img.alt = (r.studentName || '') + ' 사진 ' + (idx + 1);
      img.setAttribute('data-k', 'hwc-modal-img');
      img.setAttribute('draggable', 'false');
      img.style.display = 'none';
      stage.appendChild(img);
      var errBox = el('div', 'hwc-merr');
      errBox.setAttribute('data-k', 'hwc-modal-err');
      stage.appendChild(errBox);
      m.appendChild(stage);

      var bar = el('div', 'hwc-mbar');
      var prev = btn('hwc-mbtn', '← 이전');
      prev.setAttribute('data-k', 'hwc-modal-prev');
      prev.onclick = function (ev) { ev.stopPropagation(); if (st.modal) showIdx(st.modal.idx - 1); };
      var next = btn('hwc-mbtn', '다음 →');
      next.setAttribute('data-k', 'hwc-modal-next');
      next.onclick = function (ev) { ev.stopPropagation(); if (st.modal) showIdx(st.modal.idx + 1); };
      var close = btn('hwc-mbtn', '닫기 ✕');
      close.setAttribute('data-k', 'hwc-modal-close');
      close.onclick = function (ev) { ev.stopPropagation(); closeModal(); };
      bar.appendChild(prev); bar.appendChild(next); bar.appendChild(close);
      m.appendChild(bar);
      var cap = el('div', 'hwc-mcap', '불러오는 중…');
      cap.setAttribute('data-k', 'hwc-modal-cap');
      m.appendChild(cap);

      m.onclick = function (ev) { if (ev.target === m || ev.target === stage) closeModal(); };
      /* 사진·배경 위에서 손가락을 끌어도 페이지가 밀리거나 당겨서 새로고침되지 않게 (단추 터치는 그대로) */
      m.addEventListener('touchmove', function (ev) {
        var tg = ev.target;
        if ((tg && tg.tagName === 'IMG') || tg === m || tg === stage || (tg && tg.className === 'hwc-merr')) {
          if (ev.cancelable) ev.preventDefault();
        }
      }, { passive: false });

      document.body.appendChild(m);
      modalEl = m;
      modalLock(true);

      modalKeyFn = function (ev) {
        if (!ev) return;
        if (ev.key === 'Escape' || ev.keyCode === 27) { closeModal(); return; }
        if (ev.key === 'ArrowLeft' || ev.keyCode === 37) { showIdx((st.modal ? st.modal.idx : idx) - 1); return; }
        if (ev.key === 'ArrowRight' || ev.keyCode === 39) { showIdx((st.modal ? st.modal.idx : idx) + 1); return; }
      };
      try { document.addEventListener('keydown', modalKeyFn); } catch (eK) { }

      var seq = 0;

      function clearErr() { errBox.className = 'hwc-merr'; errBox.innerHTML = ''; }
      function showErr(msg, i) {
        img.style.display = 'none';
        errBox.innerHTML = '';
        errBox.className = 'hwc-merr show';
        errBox.appendChild(el('div', 'hwc-merrmsg', msg));
        var row = el('div', 'hwc-merrb');
        var rt = btn('hwc-mact retry', '다시 불러오기');
        rt.setAttribute('data-k', 'hwc-modal-retry');
        rt.onclick = function (ev) { ev.stopPropagation(); showIdx(i); };
        row.appendChild(rt);
        var pid = (r.photoIds || [])[i];
        if (pid) {
          var a = document.createElement('a');
          a.className = 'hwc-mact';
          a.setAttribute('data-k', 'hwc-modal-drive');
          a.href = 'https://drive.google.com/file/d/' + encodeURIComponent(pid) + '/view';
          a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.textContent = '원본 드라이브로 열기';
          a.onclick = function (ev) { ev.stopPropagation(); };
          row.appendChild(a);
        }
        errBox.appendChild(row);
      }

      function showIdx(i) {
        if (!st.modal || st.modal !== M) return;
        if (i < 0 || i >= total) return;
        M.idx = i;
        var mySeq = ++seq;
        clearErr();
        img.style.display = 'none';
        cap.textContent = (r.studentName || '') + ' · 사진 ' + (i + 1) + '/' + total + ' 불러오는 중…';
        prev.disabled = i <= 0; next.disabled = i >= total - 1;
        var pin = '';
        try { pin = String(opt.getPin ? (opt.getPin() || '') : ''); } catch (eP) { pin = ''; }
        withTimeout(api('hwuPhoto', { pin: pin, submitId: r.submitId, idx: i }), 60000, '사진을 불러오는 시간이 너무 길어요')
          .then(function (res) {
            if (st.modal !== M || M.idx !== i || mySeq !== seq) return;
            var mime = (res && res.mime) || 'image/jpeg';
            var b64 = (res && res.b64) || '';
            cap.textContent = (r.studentName || '') + ' · ' + (r.grade || '') + ' · ' + (r.subject || '') + ' · 사진 ' + (i + 1) + '/' + total + ((res && res.name) ? (' (' + res.name + ')') : '');
            if (!b64) { showErr('사진 데이터가 비어 있어요.', i); return; }
            modalRevoke();
            var url = '';
            try {
              var bin = global.atob(b64);
              var n = bin.length, buf = new Uint8Array(n);
              for (var k = 0; k < n; k++) buf[k] = bin.charCodeAt(k);
              if (global.Blob && global.URL && global.URL.createObjectURL) url = global.URL.createObjectURL(new global.Blob([buf], { type: mime }));
              else url = 'data:' + mime + ';base64,' + b64;
            } catch (e1) { url = 'data:' + mime + ';base64,' + b64; }
            modalObjUrl = url;
            img.onload = function () { if (st.modal === M) img.style.display = ''; };
            img.onerror = function () {
              if (st.modal !== M) return;
              showErr('사진을 화면에 표시하지 못했어요.', i);
            };
            img.src = url;
          }).catch(function (e) {
            if (st.modal !== M || M.idx !== i || mySeq !== seq) return;
            var em = (e && e.message) || '';
            cap.textContent = (r.studentName || '') + ' · 사진 ' + (i + 1) + '/' + total;
            showErr('사진을 불러오지 못했어요.' + (em ? (' — ' + em) : ''), i);
          });
      }
      showIdx(idx);
    }

    /* ── 목록 불러오기 ── */
    function load() {
      var seq = ++st.seq;
      st.loading = true;
      st.err = '';
      msg.className = 'hwc-msg';
      msg.textContent = '불러오는 중…';
      msg.style.display = '';
      /* v38 — 불러오는 동안 예전 목록을 비우지 않는다(비우면 문서 높이가 줄어 스크롤이 맨 위로 튐) */
      st.cmts = []; st.cmtEdits = {};
      loadBoard();
      var pin = '';
      try { pin = String(opt.getPin ? (opt.getPin() || '') : ''); } catch (e) { pin = ''; }
      api('hwuList', { pin: pin, date: st.date, filter: st.filter }).then(function (res) {
        if (seq !== st.seq) return;
        st.loading = false;
        st.data = res;
        st.viewer = res.viewer || null;
        if (res.viewer) {
          who.textContent = (res.viewer.name || '') + (res.viewer.role === 'admin' ? ' (원장)' : ' 선생님') + (res.restrict ? ' · ' + res.restrict + ' 대상' : '');
          if (opt.onViewer) { try { opt.onViewer(res.viewer); } catch (e) { } }
        }
        /* 원장이 아니면 필터는 고등(황인태 대상)으로 고정 */
        if (!st.viewer || st.viewer.role !== 'admin') { st.filter = '고등'; st.allowFilter = false; }
        paintFilters();
        msg.style.display = 'none';
        paintSum();
        paintMiss();
        paintList();
        loadComments(seq);
      }).catch(function (e) {
        if (seq !== st.seq) return;
        keepScroll(function () {
          st.loading = false;
          st.data = null;
          sum.innerHTML = '';
          miss.style.display = 'none';
          list.innerHTML = '';
          msg.style.display = '';
          msg.className = 'hwc-msg err';
          var m = (e && e.message) || '불러오지 못했습니다.';
          if (e && e.code === 'AUTH') m = '이 화면은 황인태 선생님과 원장님 PIN으로만 열 수 있습니다.';
          msg.textContent = m;
        });
      });
    }

    paintFilters();
    paintSum();

    var ctl = {
      reload: load,
      reloadBoard: loadBoard,
      getState: function () { return st; },
      setDate: function (d) { if (d) { st.date = d; dateIn.value = d; } },
      setFilter: function (f) { st.filter = f; paintFilters(); load(); },
      closeModal: closeModal
    };
    global.WINNERS_HWCHECK_LAST = ctl;
    return ctl;
  }

  global.WINNERS_HWCHECK = { EXEC: EXEC, MATH_EXEC: MATH_EXEC, mount: mount, api: api, apiMath: apiMath, todayStr: todayStr, CMT_TAGS: CMT_TAGS };
})(typeof window !== 'undefined' ? window : this);
