/**
 * ════════════════════════════════════════════════════════════════════
 * WINNERS 영어 채점 웹앱 — GAS 백엔드 (english_wrong_gas.gs)
 * 2026-12-11 · 1단계(교재 데이터 업로드 전 웹앱 틀 + 서버 구조)
 * 2026-12-11 · 2단계 보완 — ①「단어시험」 탭 저장(초·중·고 전 학년 · 원장일괄안내 승인대기)
 *                          ② 인쇄 2종(오답지 / 완전한 페이지) 큐·렌더
 *                          ③ 채점 화면 정답 표시용 빠른정답 응답(ewWbPages 그대로)
 * 2026-12-12 · answers 파서 보완 — 예문 원문의 ';'·':' 를 살리는 정규식 파서
 *            /(\d+):([\s\S]*?)(?=;\d+:|$)/g  (『천일문 기본』 1,001문항 복원)
 * 2026-12-12 · v4.1 — ①영어 수강생만 명단에(학생관리 「수강과목」, 이름에 '테스트'인 계정은 항상 포함)
 *                    ②로그인 안내에서 초기 핀 문구 제거
 * 2026-12-12 · v4.1.1 — 「정답 데이터 점검」의 「답지 그림 없음」이 answerImage(본책 쪽 그림)만 보던 것을
 *                      answerKeyImages(정답지 크롭)까지 보도록 고침(천일문 기본 132쪽 → 실제 64쪽)
 * 2026-12-16 · v4.3 — ①테스트 답지(교사용 정답)에 우리말 해석을 함께 싣는다(새 시트 「영어_해석」)
 *                      ②「단어시험」 탭에서 단어 시험지를 바로 뽑는다(ewWbWords — WINNERS_단어장목록·항목)
 * 2026-12-16 · v5.1 — ①학생 단어숙제 PIN(4자리)만 입력하는 로그인 — ewWbHwPinLookup(맞는 학생만 반환, 전체 명단 비노출)
 *                      ②테스트 계정 판별에 재원상태 「테스트」 포함(STTEST02 로그인), 서버 at 시각 KST 보정(ewAtStr_)
 *                      ③Gemini Flash-Lite(latest) 판정 — 공책 사진의 오늘 단어 범위 확인 · 단어 발음 판정
 *                        (API 키는 스크립트 속성 GEMINI_API_KEY 에서만 읽는다. 키가 없으면 기존 방식으로 조용히 넘어간다)
 * 2026-12-17 · v5.2.1 — 발음 판정(ewWbHwPronCheck)을 원어민 채점자 수준으로 엄격화
 *                      ①끝소리(-l·-r·-f·-v·-t·-d·-p·-b·-k·-g·-s·-th)·음절·강세 빠지면 ok=false
 *                      ②한국어식 뭉갠 발음 · 비슷한 다른 단어로 읽기 = ok=false, 확신 없으면 false
 *                      ③모델이 통과시켜도 들린 말이 목표 단어와 철자 유사도 0.7 미만이면 서버에서 false(ewPronSim_)
 *                      ④reason 에 고칠 점을 한국어 짧게 적게 한다(학생 화면에 그대로 보임)
 *                      ⑤ EW.VERSION 을 2026-12-17.v5.2.1 로 표시 — /exec 응답의 version 으로 새 파일이 배포됐는지 확인할 수 있다(화면은 버전을 비교하지 않는다)
 * 2026-12-17 · v5.4 — ⑥ 단어시험의 「선생님 코멘트」를 ③ 코멘트와 한 통로로 묶는다(영어_코멘트 = 학생+날짜 한 줄)
 *                      ① 단어시험 저장(ewWbVocabSave)이 코멘트도 영어_코멘트에 같이 남긴다(ewCommentUpsert_)
 *                      ② 안내문(메시지)은 코멘트를 영어_코멘트에서 읽는다(ewCommentText_) — 어느 탭에서 썼든 같은 문구가 들어간다
 *                      ③ ③ 코멘트 저장·삭제도 그 날 안내문의 코멘트 자리를 맞춰 고친다(ewCommentNoticeSync_) —
 *                        승인완료·발송제외 안내문은 건드리지 않고 원본자동안내문만 갱신(기존 단어시험 규칙과 같다)
 *                      ④ ewWbVocabList 가 줄마다 그 날 코멘트를 함께 돌려주고, ewWbCommentList 는 date 로 한 줄만 고를 수 있다
 *                      ⑤ EW.VERSION 을 2026-12-17.v5.4 로 표시 — /exec?action=ewWbHealth 의 version 으로 재배포 확인
 * 2026-12-17 · v5.3 — 발음 판정을 2단계(blind)로 바꿔 끝소리 뭉갬을 실제로 잡는다
 *                      ①1단계: 목표 단어·뜻을 주지 않고 오디오만 받아쓰기 → {phon(음가 표기), guess(들린 단어), clean}
 *                        (정답을 보고 "알아들었다"고 넘기는 경로를 없앤다)
 *                      ②2단계: 서버 규칙 — 목표 단어의 어말 자음(-l·-r·-f·-v·-t·-d·-p·-b·-k·-g·-s·-th·-m·-n·-ng)이
 *                        받아쓴 phon 의 마지막 음절에 없거나 음절이 크게 빠지면 모델에게 묻지 않고 false (ewPronCodaOk_·ewPronSylls_)
 *                      ③3단계: 규칙으로 못 가릴 때만 목표 단어+받아쓰기를 함께 준 엄격 채점 1회 — 모델 호출은 최대 2회
 *                      ④발음 판정 모델만 gemini-2.5-flash 로 올리고 thinking low/budget 512 (404·403 → flash-lite 자동 폴백,
 *                        EW_PRON_MODEL 속성으로 교체 가능). 사진 확인(ewWbHwPhotoCheck)은 flash-lite 그대로
 *                      ⑤ EW.VERSION 을 2026-12-17.v5.3 으로 표시 — /exec?action=ewWbHealth 의 version 으로 재배포 확인
 *
 * 2026-12-18 · v5.8 — ⑧ 내신프린트 정답 괄호 숫자 보존
 *                      · 문항은행 정답 '(14)' 같은 괄호 숫자가 시트에 숫자 -14 로 바뀌던 문제
 *                        (Google Sheets 가 setValues 의 '(14)' 를 음수로 읽는다)
 *                      ① 탑재(ewNaesinDoSeed_)·올리기(ewWbNaesinAddQuestions)는 정답 열을 글자 형식('@')으로 두고 쓴다
 *                      ② 이미 숫자로 들어가 버린 정답(-14)은 ewNaesinFixAnswers_ 가 '(14)' 로 한 번 되돌린다
 *                        (ewWbNaesinList · ewNaesinQuestions_ 첫 호출 때 자동 · 다시 쓰기(ewNaesinRewrite_)도 글자 형식 유지)
 *                      ③ ewNaesinQuestions_ 는 숫자로 읽힌 정답도 '(14)' 모양으로 내려준다
 *                      ④ EW.VERSION 을 2026-12-18.v5.8 로 표시 — /exec?action=ewWbHealth 의 version 으로 재배포 확인
 *
 * 2026-12-18 · v5.7 — 2단계 통합
 *                      ① ⑨ 초등 탭 — 기존 시트(WINNERS_교재Unit목록/항목·초등커리큘럼/학습기록)를 읽어
 *                        태블릿 학습(?mode=elem) · 녹음 · 학부모 QR(?mode=audio) 을 붙인다
 *                      ② 문제지 QR 채점(?mode=paper) — 인쇄 지면에 QR, 폰에서 핀 → 번호 O/X → 저장
 *                      ③ 오늘 할 일 요약(ewWbTodaySummary) · 학생별 지정 교재(영어_지정교재)
 *                      ④ 문제 이미지 배치 조회 ewWbCropImgBatch(24장) — 43장 로딩 병목 완화
 * 2026-12-18 · v5.6 — ⑧ 내신프린트 탭(시범: 중2 8과)
 *                      ① 새 시트 3개(영어_내신프린트 · 영어_내신프린트_문항 · 영어_내신프린트_채점)만 쓰고,
 *                        WINNERS_영어문항은행_v3 의 중2 동아(윤정미) 8과 승인 문항만 첫 호출 때 한 번 탑재한다
 *                      ② [첫 시험지 인쇄] · [오답지 인쇄(틀린 것만 / +랜덤 2)] 지면(HTML) — ewWbNaesinRender
 *                      ③ 문제 그림은 ewWbNaesinImages(교사 핀 인증 · Drive 파일 → data URL)
 *                      ④ 새 시험지 올리기(ewWbNaesinCreate · ewWbNaesinAddQuestions) — 전용 Drive 폴더
 *                      ⑤ 삭제(ewWbNaesinDelete · ewWbNaesinDeleteAll)는 연결된 전용 Drive 파일·폴더도 휴지통으로
 *                      ⑥ '이그잼'·'exam4you' 출처 문구는 지면·제목·문항 글에서 지운다(ewNaesinClean_)
 *                      ⑦ EW.VERSION 을 2026-12-18.v5.6 으로 표시 — /exec?action=ewWbHealth 의 version 으로 재배포 확인
 *
 * 2026-12-18 · v5.9 — 학생 전용 화면(?mode=student) + 사진 AI 자동채점
 *                      ① ewWbStudentBooks · ewWbStudentPages · ewWbStudentNaesin — 학생(PIN) 인증으로
 *                        교재·쪽·내신프린트 목록만 내려준다. 정답(answer·answers·answerKeys)은 절대 안 보낸다
 *                      ② ewWbStudentGradePhoto — GEMINI_API_KEY(gemini-flash-lite-latest)로 문제지 사진의
 *                        학생 답을 읽어 정답과 대조: 맞음(O) · 틀림(X) · 선생님 확인 필요(?) 로 나눈다
 *                        · 글씨를 읽을 수 없으면 「글씨를 알아보기 어려워요…」 거절 안내만 돌려주고 저장하지 않는다
 *                        · 채점되면 사진을 Drive(WINNERS_영어학생사진채점)에 저장하고
 *                          일반 교재 → 영어_채점기록(src=학생사진채점, state=확인필요?),
 *                          내신프린트 → 영어_내신프린트_채점(note=학생사진채점) 에 바로 남긴다
 *                        · 두 시트 뒤에 photoId · pendingNos 열을 덧붙인다(기존 열 순서 그대로)
 *                      ③ ewWbStudentPhoto — 선생님 화면에서 제출 사진 보기(교사 핀 인증)
 *                      ④ ewWbTodaySummary 에 studentPhoto(오늘 학생 사진 제출·확인필요 건수) 추가
 *                      ⑤ EW.VERSION 을 2026-12-18.v5.9 로 표시
 *
 * 2026-12-18 · v5.10 — 숙제 배정(교재 + 단어) · 학생 화면 「📋 배정된 숙제 보기」 · 글씨 불량 재업로드 루프
 *                      ① ④ 숙제배정 탭에 「단어 숙제」 추가 — 영어_숙제배정 뒤에 열을 덧붙인다:
 *                        kind(book|word) · vocabId · vocabTitle · days · doneAt · doneRef · doneBy
 *                        (기존 교재 숙제 행은 kind 가 비어 있어도 book 으로 읽는다 — 100% 호환)
 *                      ② ewWbAssignSave · ewWbAssignList — kind='word' 일 때 vocabId·days(단어장 Day 목록)를 받는다
 *                      ③ ewWbStudentHomework — 학생(PIN) 인증으로 그 학생의 배정 숙제(교재+단어)와 진행(완료/일부)을
 *                        돌려준다. 정답 데이터는 없다. 미완료 건수(pending)로 학생 화면 배지에 쓴다
 *                      ④ 완료 표시 — ewWbStudentGradePhoto(교재 사진 채점) 가 영어_숙제배정의 해당 배정(교재·쪽 범위)을
 *                        찾아 doneRef(p<쪽>:<사진ID>)에 쌓고, 범위의 쪽을 다 내면 doneAt 을 남긴다.
 *                        ewWbHwFinish(단어숙제 제출) 는 단어장·Day 가 맞는 배정에 제출한 Day 를 쌓고 다 내면 doneAt.
 *                        두 응답 모두 hwMarks(진행 상태)를 돌려준다
 *                      ⑤ ewWbHwPhotoCheck — 공책 사진 글씨가 흐리거나 날려 판독이 어려우면 unreadable=true 로
 *                        돌려주고(rejected:true, message=EW.SG_REJECT_MSG), 저장하지 않는다.
 *                        ewWbHwFinish 도 photoAi 에 unreadable 이 있으면 제출을 거부한다
 *                      ⑥ EW.VERSION 을 2026-12-18.v5.10 로 표시 — /exec?action=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-20 · v5.12 — 단어숙제 파일 올리기 개선(12-19 김연우 제출 누락 사고)
 *                      ① ewWbHwFile 의 idx 40 제한(41번째부터 A01.webm 로 겹쳐 저장)을 499 까지 풀고
 *                        파일 번호를 100 이상에서도 안전하게(01~99, 100, 101…) 만든다
 *                      ② 같은 이름·같은 크기의 파일이 이미 있으면 새로 만들지 않고 그 파일을 돌려준다
 *                        (응답이 늦어 다시 보낸 요청이 중복 파일을 만들지 않게)
 *                      ③ ewWbHwFinish 가 파일 이름을 숫자 순으로 정렬한다(A100 이 A99 뒤에 온다)
 *                      ④ EW.VERSION 을 2026-12-20.v5.12 로 표시 — /exec?action=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-21 · v5.13 — 단어숙제 공책 사진·발음 판정 강화
 *                      ① ewWbHwPhotoCheck — 공책 사진 판독 모델을 최신 full flash(ewPhotoModel_() → gemini-flash-latest = gemini-3.8-flash)로 올리고
 *                        (2026-12-21 실호출: gemini-2.5-flash 는 404 — 구글 2.5 신규 접근 제한 — 로 이 키에서 쓸 수 없어 최신 flash 로 대체)
 *                        필기·철자 검수를 깐깐하게: 획이 무너지거나 휘갈긴 단어·철자 오타(Satam)·쓰다 만 단어(teles)가
 *                        2개 이상(또는 전체의 20% 이상)이면 unreadable=true, ok=null 로 거절하고 reason 에
 *                        다시 써야 할 단어·사유를 적는다. 모델이 넘겨도 problems 가 2개 이상이면 서버가 거절로 돌린다
 *                      ② 화면(english-wrong.html)이 거절 안내에 ai.reason(다시 써야 할 단어·이유)을 함께 보여 준다
 *                      ③ ewWbHwPronCheck — sim>=0.85 지름길 제거(1단계 guess 가 목표 단어와 완전히 같고 clean=true 일 때만
 *                        건너뜀), 3단계 채점에 첫소리·모음·끝소리 검사(first·vowels·coda)를 넣고 서버 후처리 강화
 *                        (첫소리 탈락·끝소리 탈락·철자 유사도 0.7 미만이면 모델이 통과시켜도 false)
 *                      ④ PRON_MODEL_DOWN_PROP — 한 번 404/403 났다고 영구히 flash-lite 로 내리지 않는다(30분만 유효,
 *                        옛 값 '1' 은 만료로 보고 gemini-2.5-flash 를 다시 시도). 성공하면 속성을 지운다
 *                        · 2026-12-21 실호출: gemini-2.5-flash 는 404 로 폴백됐고 flash-lite 가 4.9초, gemini-flash-latest
 *                          (3.8 flash)는 호출당 50~80초로 느려 발음 판정은 flash-lite 폴백을 기본 동작으로 둔다
 *                          (EW_PRON_MODEL 속성으로 상위 모델 전환 가능). 사진 판독은 위 ① 처럼 상위 모델 사용
 *                      ⑤ ewGeminiPost_ 429·503 자동 재시도 1회(0.6초) → 2회(0.8초 → 1.8초)
 *                        · 그래도 503 이면 상위 모델(사진 판독)은 이번 요청만 flash-lite 로 폴백(다운 기록 안 함)
 *                      ⑥ EW.VERSION 을 2026-12-21.v5.13 로 표시 — /exec?action=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-22 · v5.14 — 단어숙제 첫 실사용(HW-20261222-GHKD, 김연우 90단어)에서 발견된 두 문제 패치
 *                      (발음 과부하 44개 비어 있음 · 공책 사진 AI 판정 4장 모두 비어 있음)
 *                      ① ewModelCall_ 폴백을 실제로 타게 고침 — 예외(UrlFetchApp 60초 한도·네트워크)·429·5xx·빈 응답·
 *                        JSON 없음에도 flash-lite 로 폴백한다(v5.13 은 예외가 나면 폴백 없이 끝났고 429·빈 응답도 안 탔다).
 *                        상위 모델 실패는 잠시 기억해(발음 30분 · 사진 1시간) 다음부터는 바로 flash-lite 로 간다
 *                      ② ewGeminiPost_ — 429(요청 한도)는 서버에서 재시도하지 않는다(503 만 지터 두고 2회).
 *                        429 본문의 retryDelay 초를 retryAfterSec 으로 돌려준다 — 화면 대기열이 쉬었다 다시 보낸다
 *                      ③ ewWbHwPhotoCheck / ewWbHwPronCheck — 판정 실패(ok:null) 응답에 rejected:false · rateLimited · retryAfterSec 을 싣는다.
 *                        사진은 JSON 이 없거나 형식이 깨진 200 응답을 거절로 돌리지 않고 '판정 못 함'(다시 시도)으로 돌려준다
 *                      ④ EW.PHOTO_MODEL_DOWN_TTL_MS 신설(1시간) — gemini-flash-latest 호출이 56~80초로 길어 UrlFetchApp 60초 한도에
 *                        걸리기 쉽다(무료 등급 20 RPD · 5 RPM). 실패를 기억해 그동안은 flash-lite 로 바로 받는다
 *                      ⑤ 발음 엄격화(guessExact && clean · ewPronEdge_ · first/vowels/coda · sim<0.7)와 사진 거절 기준은 그대로 둔다
 *                      ⑥ EW.VERSION 을 2026-12-22.v5.14 로 표시 — /exec?action=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-22 · v5.15 — 단어숙제 검수: 단어당 영어 5번 + 한글 뜻 1번 · 배정 Day 전체 대조 · 미제출 목록
 *                      ① ewWbHwPhotoCheck — 사진 판독이 단어마다 영어로 몇 번 쓰였는지(enCount)와 한글 뜻이
 *                        쓰였는지(koFound)를 세어 돌려준다. 기대 단어 목록은 ①배정(assignmentId) ②단어장·Day(vocabId+days)
 *                        ③화면이 준 expectedWords 순으로 서버가 시트에서 직접 찾는다(기존 호출자는 그대로 동작)
 *                      ② 응답에 mode(db|generic)·expectedTotal·foundTotal·missingWords·insufficientCountWords
 *                        ([{word,enCount,koFound}])·handwritingOk·handwritingScore·summary 를 싣는다.
 *                        거절 기준(불량 2개 이상 또는 20% 이상 · unreadable)과 v5.14 폴백·429 처리는 그대로다
 *                      ③ 여러 장 사진 합산 — ewHwAggWords_ 가 사진별 words 세기를 합쳐 Day 전체 커버리지
 *                        (18/20)·누락 단어·5회 미만·뜻 누락·글씨 판정을 하나의 요약(photoSummary)으로 만든다.
 *                        ewWbHwFinish 가 제출 때 이를 계산해 영어_단어숙제 시트 photoSummary 열에 저장하고,
 *                        ewWbHwList(ewHwRowOut_)가 교사 화면에 돌려준다 → 사진이 여러 장이어도 단어가 나뉘어 있어도 OK
 *                      ④ 단어장 DB 에 없는 교재(직접 입력한 교재명·Day)는 범용(generic) 모드로: 사진에 보이는 단어
 *                        기준으로 5회+뜻1회·글씨를 검사하고 '단어 DB 미등록 교재라 사진 내 단어 기준으로 5회+뜻1회·글씨 검수됨
 *                        (전체 누락 대조 불가)' 를 화면·교사 요약에 그대로 적는다. ewWbAssignSave 도 교재명 직접 입력을 받는다
 *                      ⑤ ewWbHwUnsubmitted 신설 — 교사 화면 ⑦ 단어숙제 맨 위 「🚨 숙제 안 한 학생(미제출)」:
 *                        완료되지 않은 영어_숙제배정(단어·교재)을 학생 학년/반·교재·Day·마감(지남/오늘/예정)과 함께
 *                        기본은 지남+오늘+기한없음(urgent), 전체(예정 포함)는 scope:'all'. 학생 필터(진행 중 학생만)
 *                      ⑥ ewWbHwWords — registered(단어장 DB 등록 여부)·matched(그 Day 단어 유무) 를 함께 돌려준다
 *                      ⑦ EW.VERSION 을 2026-12-22.v5.15 로 표시 — /exec?action=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-22 · v5.16 — 발음 평가 1순위로 Azure AI Speech Pronunciation Assessment(무료 F0 · koreacentral) 연결
 *                      ① ewWbHwPronCheck — 16kHz 16bit 모노 PCM WAV 녹음을 Azure 짧은 오디오 REST 로 보내
 *                        단어 AccuracyScore·ErrorType·음소별 AccuracyScore 로 합격/불합격을 정한다(engine:'azure')
 *                        · RecognitionStatus 가 Success 가 아니거나(NoMatch·InitialSilenceTimeout) 불합격
 *                        · ErrorType Omission/Insertion/Mispronunciation → 불합격
 *                        · 단어 정확도 < 75 또는 음소 정확도 < 55(첫소리·끝소리·모음 모두) → 불합격
 *                        · 응답에 engine·score·recognized·weakPhonemes 를 싣고 ai.ok/heard/reason 모양은 그대로 유지
 *                      ② 무료 F0 는 동시 요청 1개 — LockService.getScriptLock().tryLock(9초) 로 한 번에 하나만 돌린다
 *                      ③ 키 없음·WAV 아님(구형 8kHz 캐시 화면)·잠금 시간 초과·429/401/403/5xx·타임아웃·잘못된 응답이면
 *                        기존 Gemini 발음 판정(blind 2단계)으로 자동 폴백(engine:'gemini-fallback' · fallbackReason)
 *                        월 한도 소진(429·403 + quota 문구)은 EW_AZURE_DOWN_UNTIL 로 1시간 기억해 곧바로 Gemini 로 간다
 *                      ④ 키는 스크립트 속성 AZURE_SPEECH_KEY(지역 AZURE_SPEECH_REGION 기본 koreacentral)에서만 읽는다.
 *                        코드·저장소·응답에 키를 적지 않는다(ewWbHealth 의 ai.azure 는 설정 여부·지역만)
 *                      ⑤ 공책 사진 확인(ewWbHwPhotoCheck)은 Gemini 그대로 — 건드리지 않는다
 *                      ⑥ EW.VERSION 을 2026-12-22.v5.16 로 표시 — /exec?fn=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-23 · v5.17 — 공책 사진 누락·"글씨 통과" 오표시 패치 (12-22 22:07 최현우 첫 실사용 제출 HW-20261222-2JGL)
 *                      ① ewWbHwFinish — 올라간 사진 수(photos)보다 photoAi 슬롯이 적게 오면 부족한 만큼
 *                        {ok:null, unreadable:false, reason:'사진 검수 결과 누락 — 재확인 필요', …} 슬롯으로 채워
 *                        photoSummary.photoCount === photos(올라간 사진 수) 를 서버가 보장한다
 *                      ② ewHwAggWords_ — AI 판정이 없는 사진(ok:null · words 없음 · photosWithAi 0)을 '글씨 통과'
 *                        (handwritingOk:true)로 세지 않는다. 사진별 handwritingOk 3상태(true/false/null)로 계산:
 *                        지적·unreadable·false 가 있으면 false · 모든 사진이 null 이면 null · 통과가 하나라도 있으면 true.
 *                        complete 는 photosWithAi === photoCount 이고 handwritingOk === true 일 때만 true
 *                      ③ ewHwSummaryText_ — 한 장도 검수 못 했으면 「사진 검수 실패 (재확인 필요) · 글씨 미판정」,
 *                        일부만 검수했으면 「글씨 통과 (일부 사진 미검수 N장)」 으로 적는다(complete false 유지)
 *                      ④ ewHwAggWords_ 결과에 photosUnchecked 추가 · 발음(Azure)·사진 확인(ewWbHwPhotoCheck) 경로는 그대로
 *                      ⑤ EW.VERSION 을 2026-12-23.v5.17 로 표시 — /exec?fn=ewWbHealth 의 version 으로 확인
 *
 * 2026-12-23 · 배포 v26 — 통합 숙제 제출(hwu*) 추가 (기존 ew* 코드 변경 없음 · EW.VERSION 문자열은 v5.17 그대로)
 *                      ① 학생 통합 입구 hw.html: hwuStudents(공용 PIN 4자리) · hwuStudentHome(학년·오늘 영어 단어숙제·오늘 낸 숙제)
 *                      ② hwuUploadStart · hwuUploadPhoto · hwuFinish — Drive 「WINNERS_통합숙제」/YYYY-MM-DD/{submitId}_{학생명}_{과목}/P01.jpg…
 *                        + 시트 「통합_숙제제출」 한 줄(reportTarget 자동: 클리닉→권유리+원장 · 수학+고등→황인태+원장 · 그 밖 수학→원장)
 *                      ③ 숙제 검사(hwuList·hwuReview·hwuPhoto) — 원장(전체) · 황인태(황인태+원장 대상만)
 *                      ④ /exec?fn=hwuHealth → { ok, hwu:'hwu-1', version, today, sheet, folder, students, rows }
 *
 * 2026-12-23 · 배포 v27 — 통합 숙제 제출(hwu*) 풀이과정·사유 표시 업그레이드 (ew* 코드·EW.VERSION 변경 없음)
 *                      ① 시트 「통합_숙제제출」 U열 hasSolution(Y|N|'') · V열 solutionReason 머리글 추가(A~T 그대로)
 *                      ② hwuUploadStart·hwuFinish: 수학 제출에 hasSolution(Y|N|'') 저장 · 클리닉은 ''
 *                      ③ hwuStudentHome: 오늘 낸 숙제에 hasSolution·solutionReason·reviewNote 도 함께 돌려준다(학생 화면 노출)
 *                      ④ hwuReview: solutionReason 저장(보낸 경우에만 바꿈 · 기존 reviewNote 와 함께)
 *                      ⑤ hwuList·hwuPhoto 등 행 출력(hwuRowOut_)에 hasSolution·solutionReason 포함 · /exec?fn=hwuHealth 의 hwu:'hwu-2'
 *
 * 2026-12-24 · 배포 v28 — 통합 숙제 제출(hwu*) 사진 제출 즉시 AI 1차 채점·오답률 (ew* 코드·EW.VERSION 변경 없음)
 *                      ① 시트 「통합_숙제제출」 W~AD열: aiStatus(done|no_key|error|'') · aiWrongNumbers · aiWrongCount · aiTotalCount · aiWrongRate · aiSolOk · aiSolNote · aiDetailJson (A~V 22열 그대로)
 *                      ② 신규 hwuAutoGrade{ submitId, studentId?, pin, force? } — 학생 PIN(본인) 또는 교사 PIN
 *                        · 교재명·쪽수로 「WINNERS_수학교재_구조_v1」·「WINNERS_수학빠른정답_v1」 정답 매칭 → Gemini에 사진+정답을 주고 문항별 O/X/? + 풀이과정(식)·글씨체 판정
 *                        · 답지 없는 교재/매칭 실패 → aiStatus 'no_key' + 사진만 보고 풀이과정(식)·글씨체만 1차 확인
 *                        · 429·네트워크 오류는 지수 백오프로 최대 2회 재시도, 그래도 실패하면 aiStatus 'error' + '선생님이 직접 확인해 드릴게요.' (제출은 실패시키지 않음)
 *                      ③ hwuReview: wrongNumbers·wrongCount·totalCount·wrongRate 를 보낸 경우에만 수정 저장(안 보내면 기존 값 보존) · 자동 오답률 계산
 *                      ④ hwuRowOut_·hwuList·hwuStudentHome: AI 1차 채점 필드 포함 · /exec?fn=hwuHealth 의 hwu:'hwu-3'
 *
 * 2026-12-24 · 배포 v29 — 통합 숙제 제출(hwu*) 진행 중인 책 · 일일 기준 쪽수 주간 누적 · 오늘 숙제 없음 (ew* 코드·EW.VERSION 변경 없음)
 * 2026-12-24 · 배포 v30 — 통합 숙제 제출(hwu-5) 채점 정확도·입력 검증·속도: 오답 번호 쉼표 유지(시트 숫자 변환 방지),
 *   AI 프롬프트(동그라미·체크·박스 숫자만/중간 계산 무시/빨간 채점표시 무시/애매하면 '?'→선생님 확인/사진별 담당 쪽 고정),
 *   사진 10장 강제·쪽수 범위 검증(역순·큰 범위)·교재/쪽수 필수·푼 쪽수 1~200·중복 제출 방지·사진 md5 채점 캐시 (ew* 코드·EW.VERSION 변경 없음)
 *                      ① 시트 「통합_숙제제출」 AE열 donePages 추가(A~AD 30열 그대로 · pageInfo 에서 자동 추출, 학생/선생님 수정 가능)
 *                      ② 새 탭 「통합_숙제설정」(studentId·studentName·activeBooksJson·dailyTargetPages·includeWeekend·updatedAt·updatedBy)
 *                        · 학생별 진행 중인 책(복수) · 일일 기준 쪽수 · 주말 포함. 행이 없으면 학년 기본값
 *                        · 기본: 초등 2쪽(1장) · 중등 4쪽(2장·주말 포함) · 고등 자율(0쪽) · 예외 김아린 4쪽(2장·주말 포함)
 *                      ③ 새 탭 「통합_숙제없음」(date·studentId·studentName·note·updatedAt·updatedBy) — 선생님 화면 전용 체크
 *                      ④ 주간 누적(A안 · 2026-12-28(월) 1주차 시작 · 매주 월요일 리셋)
 *                        · 일일: 오늘 한 쪽수 / (오늘 목표 + 전날까지 누락) — 예 월 2/4 → 화 2/6 · 초등 초과분은 '완료'로만 표시하고 다음 날 계산에 반영
 *                        · 주간: 전체 푼 쪽수 / 주간 총 목표 수 · 고등(0쪽)은 자율
 *                      ⑤ 신규 엔드포인트: hwuBoard · hwuSettingSave · hwuNoHw
 *                      ⑥ hwuStudentHome(hw.html: 지정된 진행 책만 선택 · 오늘/주간 현황) · hwuList(weekly) · hwuAutoGrade(진행 책 범위에서만 매칭)
 *                        · hwuFinish·hwuReview: donePages 저장/수정 · /exec?fn=hwuHealth 의 hwu:'hwu-4'
 *
 *
 * 2026-12-25 · 배포 v35 — 통합 숙제 제출(hwu-5) 899류 판독 보완 + 업로드 가속 (ew* 코드·EW.VERSION 변경 없음)
 *                      ① hwuBlindPrompt_: 보기 번호·보기 텍스트에 걸친 동그라미는 circledOption 확정 · 여백 계산 메모(예: -4 or -3)와 답안 동그라미 구분 ·
 *                        객관식 문항은 options 에 보기 ①~⑤ 값 전사(반드시) · 2차 focus 프롬프트에도 같은 안내
 *                      ② hwuReadPhoto_ 가 entries.options 에 보관 → hwuJudgeEntry_: circledOption 없이 writtenValue 만 있을 때
 *                        options 와 유일 일치하면 그 보기로 O/X 판정(애매·불일치는 ? 유지 · flags.valueMatch) · detail v35
 *                      ③ hwuEscPlan_: choice-num-only 재판독은 판정이 ? 인 문항만(1차에서 O/X 로 판정된 문항은 재판독 제외 → 흔들림 방지)
 *                      ④ hwuUploadPhoto: autoCreate=1 이면 화면이 만든 submitId 로 빈 제출 폴더를 잠금 안에서 생성(hwuEnsureSubmitFolder_)
 *                        → hw.html 이 hwuUploadStart 왕복 없이 사진부터 병렬 업로드(왕복 3단계 → 2단계 · 동시 4장 · 압축 상한 720KB)
 *
 * 2026-12-26 · 배포 v5.18 — 빈 녹음(5바이트 stub) 차단 (EW.VERSION 변경 · 화면 english-wrong.html v5.18)
 *                      ① ewWbHwPronCheck: 디코딩한 오디오가 1,000바이트 미만이면(빈 WebM stub 등)
 *                        Azure·Gemini 어느 쪽에도 보내지 않고 available:false · empty:true · stage:'empty' · fallbackReason:'empty_audio',
 *                        message '녹음이 제대로 저장되지 않았어요. 다시 녹음해 주세요.' 로 돌려보낸다
 *                        (12-26 강아향 HW-20261226-ESJK belt·dress·scarf·jacket·suit 5바이트 빈 WebM → WAV 디코딩 실패 → Gemini 폴백 허구 전사·0점 사고)
 *                      ② 화면(v5.17 이하 캐시 포함)은 available:false 를 받으면 재시도하지 않고 안내만 띄운다
 *                      ③ 그 밖의 Azure 평가·Gemini 폴백 경로는 v5.17 그대로(음성 인식·사진 확인·통합 숙제 hwu 코드 무변경)
 *
 * 2026-12-29 · 배포 hwu-6 — 통합 숙제(hwu*) 명단 정리·클리닉 필터
 *                      ① 학생 숨김(hwuStudentHide): 학생관리 행은 삭제하지 않고 재원상태만 '퇴원'으로 바꿔 숙제 검사 목록에서 숨김 (클리닉 학생 탭 active=N도 함께)
 *                      ② hwuBoard·hwuList·hwuWeeklyMap: 재원상태가 퇴원/휴원인 학생은 제외
 *                      ③ hwuBoard { filter } — 클리닉 탭은 WINNERS_클리닉 「학생」 탭의 books 배정 학생만, 고등 탭은 고1~3만 표시
 *                      ④ /exec?fn=hwuHealth 의 hwu:'hwu-6'
 *
 *
 * 2026-12-29 · 배포 hwu-7 — 통합 숙제 자동채점 대조 규칙 강화(김가연 58 + 나유진 24 = 82문항 회귀 검증 통과)
 *                      ① hwuSameAns_: 라벨(꼭짓점의 좌표·축의 방정식) 제거 · 단위(cm·cm²·개·도·°·% 등) 제거 ·
 *                        LaTeX/위첨자/원문자(③=3) 정규화 · 소문항 (1)…(2)… 분할 대조 · 쉼표 나열 순서 무관 ·
 *                        좌표쌍 괄호 유무 무시 · 간단한 수치/대수 동치 비교 (정답 쪽 객관식은 원문자만 인정)
 *                      ② hwuJudgeEntry_: [그림] 그래프 문항 분기 — 그래프·텍스트 미기재는 오답(X) 대신 검수필요(?)로 분리
 *                        (검수필요는 aiWrongNumbers 에서 제외 · 그래프 문항은 X 로 확정하지 않는다)
 *                      ③ hwuBlindPrompt_: 문항 유형 힌트 (객관식/주관식/그래프) 확장(정답 값은 계속 숨김) ·
 *                        애매·복수 표시·낮은 확신도는 unclear=true(검수필요)로 남기라는 안내 강화
 *                      ④ AI_DETAIL_V 35 → 36 (v35 캐시로 옛 대조 결과가 재사용되지 않게) · /exec?fn=hwuHealth 의 hwu:'hwu-7'
 *
 * 2026-12-29 · 배포 hwu-8 — 교재명 유연 매칭 + 학생 화면 경고 순화(화면 hw.html · 서버 hwu*)
 *                      ① hwuMatchBook_: 정확 일치 → 기존 정규화(85) → 추가 유연 매칭(82/78/76) 순서.
 *                        괄호·공백·하이픈 제거, 학년 접두사(중/초/고) 생략 허용 ("쎈1-1" ↔ "쎈 중1-1", "라이트쎈3-1" ↔ "라이트쎈 중3-1",
 *                        별칭 개뿔유/개뿔라이트/개념플러스유형/라쎈 → 개념유형·개념유형라이트·라이트쎈).
 *                        학기 숫자(1-1·3-2 …)와 편(개념편/유형편)은 반드시 일치(오매칭 금지) · 편 없는 동일 이름 2권은 동점 → null(no_key)
 *                      ② hwuKeyFor_: 학생에 '진행 중인 책'이 지정돼 있어도 직접 입력한 교재명은 전체 등록 교재에서 유연 매칭으로 한 번 더 찾는다
 *                      ③ hw.html: 학생 화면에서 "식(풀이과정)을 써서 다시 올려 주세요" 경고를 띄우지 않고 중립 안내만 표시
 *                        (aiSolOk·aiSolNote 원본은 시트와 선생님 숙제 검사 화면에 그대로 유지) · /exec?fn=hwuHealth 의 hwu:'hwu-8'
 *
 * 2026-12-29 · 배포 hwu-9 — 문항번호 전용 우회(쪽수 대신 고유 문항번호로 채점 · 라이트쎈 중3-2 임시 쪽수 대응)
 *                      ① hwuKeyFor_: 쪽 기반 정답 조회가 0건이면 책 전체 정답 행에서 문항번호 맵(byQNo)을 확인 →
 *                        전 문항 번호가 책 전체에서 유일한 책만 qnoMode 로 전환(중복 번호 책은 기존처럼 no_key 유지 · 오채점 0건).
 *                        쪽수 정확 매칭되는 기존 책은 기존 동작 그대로.
 *                      ② qnoMode 판독 — 1단계 블라인드 판독(hwuBlindPromptQNo_: 쪽 필터·문항 후보 목록 없이 사진에 인쇄된 번호와 학생 답만,
 *                        정답은 프롬프트에 절대 미노출) → 2단계 판독 번호(선행 0 정규화 '0015'='15')를 byQNo 에서 O(1) 조회
 *                        → 기존 hwuSameAns_·hwuJudgeEntry_ 그대로 판정. 교재에 없는 번호는 검수필요(?).
 *                        2차 에스컬레이션도 다시 판독할 문항번호 목록만 넘겨 같은 방식으로.
 *                      ③ /exec?fn=hwuHealth 의 hwu:'hwu-9'
 *
 * 2026-12-29 · 배포 hwu-10 — 하이픈 하위 문항번호('1-1'·'3-1') 보존(임은령 ST031 제보 · 화면 hw.html·hw-check.js · 서버 hwu*)
 *                      ① hwuQNoList_·hwuQNo_: '1-1'·'3-1'·'1-2' 같은 하이픈 하위번호를 범위(a-b = a부터 b까지)로 펼치지 않고 원문 그대로 둔다
 *                        (예전에는 '1-1'→1, '3-1'→1,2,3 으로 펼쳐져 하위번호가 오답 목록·오답 수·오답률에서 통째로 사라졌다).
 *                        범위 표기는 '~' 만 펼친다('3~5'→3,4,5) · '3번'·'1 - 1' 표기도 정리 · 번호는 1, 1-1, 2, 3, 3-1 순 자연 정렬.
 *                      ② hwuAiOut_ unclear·hwuFindGradeCache_ 오답 목록이 ewNums_(숫자만 뽑음)를 타던 곳을 hwuQNoList_ 로 교체.
 *                      ③ hwuBlindPrompt_·hwuBlindPromptQNo_ 에 8-2) 하이픈 하위번호는 하이픈까지 그대로 적으라는 판독 규칙 추가(정답은 계속 숨김).
 *                      ④ AI_DETAIL_V 36 → 37 (옛 하위번호 누락 캐시 무효화) · /exec?fn=hwuHealth 의 hwu:'hwu-10'
 *
 * 2026-12-30 · 배포 hwu-11 — 수능 독해 FLOW 1·2·3 숙제 (해석 쓰기 · 문제 풀이 · 둘 다 한 번에 · 학생 hw.html · 교사 hw-check.js v13)
 *                      ① 비공개 탭「FLOW_해석정답」(90지문 = 3레벨 × 30 READING · 문장별 전문해석·STEP1/2/STEP3 정답 JSON)을 읽기 전용으로 읽는다
 *                        (공개 저장소에 전문해석·정답 없음 · 학생 응답에서 aiDetail 제거 · flowPub 만 내려줌).
 *                      ② 해석 쓰기: 1단계(완성 해석) / 2단계(1차 빈칸 해석 → 단어 찾기 → 2차 완성 해석). 빠진 문장·1차 빈칸·단어 찾기·2차 완성 검사.
 *                        Gemini flash-lite 1차 → 실패·판독불가 시 gemini-3.5-flash 폴백(hwuGeminiBatch_) · 힌트에 공식 해석 문구가 새면 기본 힌트로 대체.
 *                      ③ 문제 풀이: STEP1·2 객관식 + STEP3(①·② 보기 단어, ③ 우리말 요지 단답 — 대괄호 동의어 확장·규칙으로 못 가리면 AI 판정).
 *                      ④ 제출: hwuUploadStart/Photo/Finish subject '영어' 허용 · HWU_HDR AF열 flowJson(level·type·mode·pages·transCount·readingId).
 *                        hwuAutoGrade 가 flowJson 행을 hwuFlowGradeCore_ 로 보내고 aiStatus/aiWrongNumbers/…/aiDetailJson 에 저장.
 *                      ⑤ 신규: hwuFlowIndex(공개 메타 목차) · hwuFlowGradeCore_ 등 flow* 함수 · /exec?fn=hwuHealth 의 hwu:'hwu-11', flowReadings
 *                      ⑥ AI_MAX_DETAIL 6000 → 12000 (해석 문장별 대조 상세 저장) · 학생 화면 결과 카드(flowResult: 정답·원문 없음)
 * 2026-12-31 · 배포 hwu-11.1 — 수학 1차 채점 프롬프트에 교재·쪽 선확인(book_mismatch) + 풀이노트 판독 보강
 *                      ① 판독 전에 사진의 인쇄 교재명(개념편/유형편 등)·부록(대단원 모의고사)·쪽 번호를 제출란과 대조 — bookMatch(ok|mismatch|note|unknown)
 *                      ② bookMatch="mismatch"(다른 교재/부록) → results 비우고 채점 없음: aiStatus error · aiSolNote "교재 불일치: ..." ·
 *                        aiDetailJson bookMismatch:true( classifier book_mismatch ) · bookMismatchNote · bookMismatchPhotos
 *                      ③ bookMatch="note"(교재 지면 없이 손글씨 풀이노트뿐) → 문항 채점 대신 가독성·풀이 과정 오류만 확인:
 *                        aiDetailJson noteOnly:true · noteMemo "[풀이노트] 가독성: … · 과정 오류: …"(선생님 전용) · noteStudent(학생용 일반 피드백만, 내부 기준 문구 제거) · aiSolNote = noteStudent
 *                      ④ 본문 사진과 풀이노트 사진이 섞인 제출은 본문만 채점하고 noteMemo 를 함께 기록 · 풀이노트/불일치 사진은 2차 재판독 대상 제외
 *                      ⑤ hwuFindGradeCache_ 는 bkchk 없는 옛 캐시·noteOnly 결과를 재사용하지 않는다(AI_DETAIL_V 37 유지)
 * 2026-12-26 · 배포 v5.19 — Azure 발음 기준 완화(하이브리드) + 문제그림 배치 인증 1회로 (EW.VERSION 변경 · 화면 english-wrong.html v5.19)
 *                      ① 단어 AccuracyScore 75 → 70 · 첫 음소를 뺀 나머지 음소 55 → 45 · 첫 음소는 55 유지(AZURE_PRON_PHON_FIRST_FAIL 신규)
 *                        — 실학생 24개 통과 6 → 9(suntan·sunglasses·scuba) · 틀린 소리 새 오통과 0 · 맞는 발음 오거절 1 → 0
 *                        (ear→year y=42 · ear_guy→year y=54 · shore 첫소리 sh=47 은 그대로 불합격)
 *                      ② ewWbCropImgBatch: 앞에서 이미 받은 인증 결과(t)의 이름을 재사용 — 마지막 응답의 ewAuth_ 중복 호출 제거
 *                      ③ 그 밖의 코드(Azure 요청·Gemini 폴백·통합 숙제 hwu·사진 확인)는 v5.18 그대로
 *
 * 수학 오답함(WINNERS_수학오답함.gs 계열)과 같은 방식으로 맞춘다.
 *  · 화면은 google.script.run(정적 호스팅에서는 bridge.js)으로 아래 함수를 부른다.
 *  · bridge 는 {bridge:1, key, fn, args:[{...}]} 를 POST 하고, doPost 가
 *    화이트리스트(EW_API)에 있는 함수만 실행해 JSON 으로 답한다.
 *  · 인증은 수학과 같은 선생님 핀(4자리). 핀은 「영어_교사」 시트에서 읽는다.
 *  · 학생 명단은 학원 공통 「학생관리」(+「WINNERS_원장일괄안내」 보강)를 읽는다.
 *  · 쓰기는 아래 영어 전용 시트에만 한다(수학·영어 기존 시트는 건드리지 않음):
 *      영어_교재데이터 / 영어_채점기록 / 영어_재출제 / 영어_숙제배정 / 영어_코멘트 / 영어_교사 / 영어_단어장
 *
 * 설치: 학원 스프레드시트에 붙인 GAS 프로젝트(또는 스크립트 속성
 *       ENGLISH_SHEET_ID)에 이 파일 하나를 넣고 웹앱으로 배포하면 된다.
 *       첫 호출 때 시트·헤더·샘플 교재 1종이 자동으로 만들어진다.
 * ════════════════════════════════════════════════════════════════════
 */

var EW = {
  VERSION: '2026-12-26.v5.19',
  SHEET_BOOK: '영어_교재데이터',
  SHEET_SCORE: '영어_채점기록',
  SHEET_RETEST: '영어_재출제',
  SHEET_HW: '영어_숙제배정',
  SHEET_COMMENT: '영어_코멘트',
  SHEET_TEACHER: '영어_교사',
  SHEET_VOCAB: '영어_단어장',   /* 수능독해 FLOW 3권 단어장 — 단어시험 범위 불러오기(수능독해 FLOW 병합) */
  SHEET_STUDENT: '학생관리',
  SHEET_NOTICE: 'WINNERS_원장일괄안내_v1968',
  SHEET_NOTICE2: 'WINNERS_원장일괄안내',
  /* 2단계: 인쇄 큐(영어 전용) — 수학 WINNERS_수학인쇄요청_v1 과 같은 앞 14열 + 영어 구분열 */
  SHEET_PRINT: '영어_인쇄요청',
  /* 2단계: 단어시험 직접 입력이 쓰는 기존 학원 시트(읽기·갱신만, 새로 만들지 않는다) */
  SHEET_LEDGER: 'WINNERS_시험지QR원장',
  /* v4.3: 우리말 해석(테스트 답지용) — bookId | no | 해석  (한 줄 = 한 문항) */
  SHEET_HAESEK: '영어_해석',
  /* v4.3: 단어 시험지용 단어장(기존 시트, 읽기만) */
  SHEET_WORDBOOK: 'WINNERS_단어장목록',
  SHEET_WORDITEM: 'WINNERS_단어장항목',
  /* v5.0 — 단어 숙제(공책 사진·발음 녹음) · 누적 단어 테스트 · 폰 자동 인쇄 기록 */
  SHEET_WORDHW: '영어_단어숙제',
  SHEET_WORDTEST: '영어_단어테스트',
  SHEET_AUTOPRINT: '영어_자동인쇄',
  /* v5.6 — ⑧ 내신프린트(새 시트 3개만 쓴다) · 시범 탑재용 문항은행(읽기만) */
  SHEET_NAESIN: '영어_내신프린트',
  SHEET_NAESIN_Q: '영어_내신프린트_문항',
  SHEET_NAESIN_G: '영어_내신프린트_채점',
  NAESIN_BANK: 'WINNERS_영어문항은행_v3',
  NAESIN_FOLDER: 'WINNERS_내신프린트',
  NAESIN_SEED_PROP: 'ew_naesin_seed_v1',
  NAESIN_FIX_PROP: 'ew_naesin_fix_paren_v1',
  NAESIN_IMG_MAX_BYTES: 400000,
  NAESIN_IMG_MAX_TOTAL: 2500000,
  DEFAULT_PIN: '0000',
  LOGIN_FAIL_LIMIT: 15,
  LOGIN_FAIL_SEC: 600,
  SEED_BOOK_ID: '천일문_기본_파란색_샘플',
  SEED_BOOK_TITLE: '천일문 기본 (파란색) — 샘플',
  SEED_BOOK_GRADE: '중1',
  /* 단어시험(2단계) */
  VOCAB_TYPE: '단어시험',
  VOCAB_PATH: '교사직접입력',
  VOCAB_STAGE: '단어시험',
  VOCAB_MAX_TOTAL: 300,
  VOCAB_MAX_DAY: 40,
  VOCAB_MAX_COMMENT: 500,
  VOCAB_LIST_LIMIT: 30,
  /* ── 방안 C(2026-12-13 v4.2): 인쇄 지면에 문제를 싣는다 ─────────────────
     · 누적영문법N제 L2/L3 = 비공개 Drive 문항 크롭 이미지(교사 핀 인증 프록시)
     · 천일문 기본 = 시트 answers 열의 영어 예문 텍스트(한국어 해석 없이) */
  QIMG_MAX_BATCH: 15,            /* ewWbQuestionImages 1회 요청 상한(문항 수) */
  QIMG_MAX_BYTES: 300000,        /* 문항 이미지 1장 상한(원본 바이트). 넘으면 건너뛰고 안내 */
  QIMG_MAX_BYTES_CALL: 2500000,  /* 1회 응답에 담는 base64 총량 상한 — 넘으면 나머지는 DEFER(다음 묶음에서 재시도) */
  QIMG_CACHE_SEC: 1800,          /* 쪽별 파일 목록 CacheService 보관 시간(30분) */
  QIMG_ROOT_PROP: 'CROP_ROOT_FOLDER_ID',
  QIMG_ROOT_FOLDER_ID: '',       /* 스크립트 속성이 비어 있을 때 쓰는 기본값(비워 두면 속성만 쓴다) */
  QIMG_BOOKS_PROP: 'EW_QIMG_BOOKS',   /* {"교재ID":"폴더명"} JSON 으로 기본 규칙을 덮어쓸 수 있다 */
  TEXT_BOOKS_PROP: 'EW_TEXT_BOOKS',   /* {"교재ID":true} JSON — 예문 텍스트로 인쇄할 교재 */
  TEXT_MIN_LEN: 12,              /* 이보다 짧은 정답은 문제로 싣지 않는다(객관식 ③ 같은 값) */
  /* v5.1 — Gemini Flash-Lite(최신 별칭) 실시간 판정(공책 사진 범위 확인 · 단어 발음).
     gemini-2.5-flash-lite 는 신규 키에서 404 NOT_FOUND 이므로 최신 별칭을 쓴다.
     키는 공개 저장소·코드에 적지 않고 스크립트 속성 GEMINI_API_KEY 에서만 읽는다. */
  GEMINI_MODEL: 'gemini-flash-lite-latest',   /* 기본(flash-lite) — 학생 사진 채점 · 상위 모델 폴백 */
  GEMINI_PROP: 'GEMINI_API_KEY',
  /* v5.3 — 발음 판정 상위 flash 모델(목표 단어를 주지 않는 받아쓰기 1단계 + 채점 3단계).
     404/403(모델 미지원)이면 GEMINI_MODEL(flash-lite)로 자동 폴백하고 PRON_MODEL_DOWN_PROP 에 잠시(30분) 기억한다.
     모델은 스크립트 속성 EW_PRON_MODEL 로 바꿀 수 있다(예: gemini-flash-latest). */
  PRON_MODEL_DEFAULT: 'gemini-2.5-flash',
  PRON_MODEL_FALLBACK: 'gemini-flash-lite-latest',
  PRON_MODEL_PROP: 'EW_PRON_MODEL',
  PRON_MODEL_DOWN_PROP: 'EW_PRON_MODEL_DOWN',
  /* v5.13.1 — 공책 사진 판독은 정밀도 우선으로 최신 full flash(gemini-flash-latest → gemini-3.8-flash)를 쓴다.
     2026-12-21 실호출: gemini-2.5-flash 는 404(구글 2.5 신규 접근 제한)로 이 키에서 쓸 수 없었다.
     발음 판정은 단어 수가 많아 속도가 중요하므로 2.5-flash 가 안 되면 flash-lite 로 폴백한다(위 TTL).
     404/403 이면 flash-lite 로 폴백하고 PHOTO_MODEL_DOWN_PROP 에 잠시 기억한다. */
  PHOTO_MODEL_DEFAULT: 'gemini-flash-latest',
  PHOTO_MODEL_PROP: 'EW_PHOTO_MODEL',
  PHOTO_MODEL_DOWN_PROP: 'EW_PHOTO_MODEL_DOWN',
  /* v5.13 — 상위 모델이 404/403 으로 잠시 내려갔을 때만 이 시간 동안 flash-lite 를 쓰고, 지나면 다시 시도한다 */
  PRON_MODEL_DOWN_TTL_MS: 30 * 60 * 1000,
  /* v5.14 — 공책 사진 상위 모델(gemini-flash-latest)이 실패(타임아웃·5xx·429·빈 응답)하면 1시간은 바로 flash-lite 로 간다 */
  PHOTO_MODEL_DOWN_TTL_MS: 60 * 60 * 1000,
  /* v5.15 — 단어 숙제 검수 기준: 단어당 영어 5번 + 한글 뜻 1번 */
  HW_WORD_COUNT: 5,
  HW_KO_COUNT: 1,
  HW_KIND_MIN: 5,            /* 단어마다 영어로 써야 하는 횟수 */
  HW_PHOTO_MAX_OUT: 4096,    /* v5.15 — 사진 판독 응답 최대 토큰(단어 120개까지 words[] 를 다 받도록 2048 → 4096) */
  /* v5.3 — 발음 판정 규칙 표시(blind 2단계). 응답의 rule·stage 값으로 배포본을 확인할 수 있다. */
  PRON_RULE: 'blind-v2',
  /* v5.18 — 이보다 작은 녹음(5바이트 stub 등)은 빈 파일로 보고 판정하지 않는다(12-26 강아향 사고) */
  PRON_MIN_AUDIO_BYTES: 1000,
  /* v5.16 — Azure AI Speech 발음 평가(무료 F0 · koreacentral)가 발음 판정 1순위.
     키는 스크립트 속성 AZURE_SPEECH_KEY 에서만 읽고, 지역은 AZURE_SPEECH_REGION(기본 koreacentral).
     실패하면 기존 Gemini 판정으로 자동 폴백한다(engine:'gemini-fallback'). */
  AZURE_SPEECH_KEY_PROP: 'AZURE_SPEECH_KEY',
  AZURE_SPEECH_REGION_PROP: 'AZURE_SPEECH_REGION',
  AZURE_SPEECH_REGION_DEFAULT: 'koreacentral',
  AZURE_PRON_URL: 'https://{region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed',
  AZURE_PRON_CONTENT_TYPE: 'audio/wav; codecs=audio/pcm; samplerate=16000',
  AZURE_PRON_LOCK_MS: 9000,             /* F0 는 동시 요청 1개 — 잠금을 최대 9초까지 기다린다(넘으면 Gemini 폴백) */
  AZURE_PRON_ACC_FAIL: 70,              /* 단어 AccuracyScore 가 이보다 낮으면 불합격 (v5.19: 75 → 70) */
  AZURE_PRON_PHON_FAIL: 45,             /* 첫 음소를 뺀 나머지 음소 AccuracyScore 가 이보다 낮으면 불합격 (v5.19: 55 → 45) */
  AZURE_PRON_PHON_FIRST_FAIL: 55,       /* v5.19 — 첫 음소만은 55 유지(ear→year 같은 첫소리 오인 통과 방지) */
  AZURE_PRON_COOLDOWN_PROP: 'EW_AZURE_DOWN_UNTIL',   /* 월 한도 소진을 잠시 기억하는 시각(ms) */
  AZURE_PRON_COOLDOWN_TTL_MS: 60 * 60 * 1000,        /* 1시간 */
  GEMINI_ENDPOINT: 'https://generativelanguage.googleapis.com/v1beta/models/',
  GEMINI_PHOTO_MAX_B64: 2400000,   /* 사진 확인 요청 1장 상한(약 1.8MB 원본) */
  GEMINI_AUDIO_MAX_B64: 2400000,   /* 발음 확인 요청 1개 상한 */
  /* v5.7 — 2단계 통합: 지정 교재 · 종이 QR 채점 · 초등(기존 시트 읽기) · 배치 이미지 */
  SHEET_PREF: '영어_지정교재',
  SHEET_PAPER: '영어_종이채점',
  SHEET_ELEM_UNITS: 'WINNERS_교재Unit목록',    /* 읽기만 — 운영 앱이 쓰는 초등 교재 단원/자료 */
  SHEET_ELEM_ITEMS: 'WINNERS_교재Unit항목',    /* 읽기만 — 단원 단어·스크립트 JSON */
  SHEET_ELEM_CUR: 'WINNERS_초등커리큘럼',      /* 학생별 배정(한 줄) */
  SHEET_ELEM_LOG: 'WINNERS_초등학습기록',      /* 오늘 단계·첫시도 점수 */
  SHEET_ELEM_REC: 'WINNERS_초등녹음',          /* 녹음(뒤에 확인 열만 덧붙인다) */
  ELEM_REC_FOLDER: 'WINNERS_초등녹음',
  CROP_BATCH: 24,                  /* ewWbCropImgBatch 1회 요청 상한(문항 수) */
  CROP_MAX_BYTES_CALL: 6000000,    /* 배치 응답 1회 base64 총량 상한 */
  PAPER_BASE: 'https://rhew-jh.github.io/winners/english-wrong.html',  /* 문제지 QR 이 여는 화면 */
  /* v5.9 — 학생 전용 화면(?mode=student) · 학생 사진 AI 자동채점 */
  SG_FOLDER_NAME: 'WINNERS_영어학생사진채점',
  SG_FOLDER_PROP: 'EW_SG_FOLDER_ID',
  SG_SRC: '학생사진채점',
  SG_PHOTO_MAX_B64: 2400000,       /* 제출 사진 1장 상한(약 1.8MB 원본) */
  SG_GRADE_MAX_OUT: 2048,          /* 채점 응답 최대 토큰 */
  SG_REJECT_MSG: '글씨를 알아보기 어려워요. 다시 깔끔하게 써서 찍어 주세요!'
};

/* 시트 헤더 — 열 순서를 바꾸지 말고 뒤에만 덧붙인다(기존 기록 호환). */
var EW_HDR = {
  /* answerKeyNos/answerKeys/answerKeyImages = 본책 답지에서 옮긴 값(빈칸·영작 문항의 완전한 문장과 답지 그림).
     뒤에 덧붙이기만 하므로 기존 시트·기존 기록과 호환된다. */
  book: ['bookId', 'bookTitle', 'grade', 'unit', 'unitNo', 'page', 'nos', 'answers', 'answerImage', 'memo', 'updatedAt', 'question',
    'answerKeyNos', 'answerKeys', 'answerKeyImages'],
  score: ['at', 'date', 'studentId', 'studentName', 'bookId', 'bookTitle', 'page', 'nos', 'rightNos', 'total', 'attitude', 'state', 'src', 'teacher', 'note',
    'photoId', 'pendingNos'],
  retest: ['at', 'date', 'studentId', 'studentName', 'bookId', 'bookTitle', 'mode', 'includeRight', 'pages', 'nos', 'byPage', 'count', 'teacher', 'note'],
  hw: ['at', 'studentId', 'studentName', 'bookId', 'bookTitle', 'unit', 'from', 'to', 'nos', 'due', 'memo', 'teacher',
    /* v5.10 — 숙제 유형(book|word) · 단어 숙제(vocabId·vocabTitle·days) · 완료 표시(doneAt·doneRef·doneBy) */
    'kind', 'vocabId', 'vocabTitle', 'days', 'doneAt', 'doneRef', 'doneBy'],
  comment: ['at', 'date', 'studentId', 'studentName', 'bookId', 'text', 'teacher'],
  teacher: ['name', 'pin', 'slot', 'scope', 'admin', 'active', 'memo'],
  /* 수능독해 FLOW 단어장(출판사 제공 단어장 PDF에서 옮긴 목록).
     bookId·unitNo·readingNo 로 범위를 잡고, no 순서가 그 READING 안의 단어 차례다. */
  vocab: ['bookId', 'level', 'unitNo', 'unit', 'readingNo', 'reading', 'no', 'word', 'pron', 'pos', 'meaning', 'note'],
  /* 앞 14열은 수학 인쇄요청과 같은 순서·같은 이름(학원 PC 인쇄 프로그램이 그대로 읽을 수 있게).
     15열부터가 영어 구분열 — 인쇄방식(wrong|page)이 두 인쇄를 가른다. */
  print: ['요청ID', '요청시각', '상태', '학생명', '학생ID', '교재ID', '교재명', '쪽수', '문항번호',
    '채점선생님', '처리시각', '결과PDF', '비고', '쪽별문항', '과목', '인쇄방식', '문항수', '정답포함', '요청경로'],
  /* v5.0 — 학생이 낸 단어 숙제(공책 사진 + 단어 발음 녹음) */
  wordhw: ['at', 'date', 'submitId', 'studentId', 'studentName', 'grade', 'bookId', 'book', 'day',
    'photos', 'audios', 'photoIds', 'audioIds', 'folderId', 'words', 'pronOk', 'pronNo', 'pronUnknown',
    'pronTotal', 'state', 'comment', 'teacher', 'checkedAt', 'memo', 'photoAi',
    /* v5.15 — 여러 장 사진 합산 검수 요약(JSON): coverage·missingWords·insufficientCountWords·handwritingOk */
    'photoSummary'],
  /* v5.0 — 누적 단어 테스트 결과 */
  wordtest: ['at', 'date', 'studentId', 'studentName', 'grade', 'bookId', 'book', 'dayFrom', 'dayTo',
    'total', 'correct', 'score', 'wrong', 'seconds', 'src'],
  /* v5.0 — 폰에서 건 자동 인쇄 기록(인쇄 프로그램과 무관, 이력용) */
  autoprint: ['at', 'teacher', 'kind', 'studentId', 'studentName', 'book', 'count', 'pages', 'bytes',
    'name', 'fileId', 'folder', 'from', 'state'],
  /* v5.6 — ⑧ 내신프린트: 시험지 목록 / 문항 / 채점 */
  naesin: ['examId', 'title', 'grade', 'publisher', 'unit', 'count', 'source', 'sourceBookId',
    'driveFileId', 'driveFolderId', 'createdAt', 'createdBy', 'memo'],
  naesinQ: ['examId', 'no', 'sectionId', 'srcNo', 'type', 'page', 'answer', 'text',
    'imageFileId', 'passageFileId', 'srcId'],
  naesinG: ['at', 'date', 'examId', 'examTitle', 'studentId', 'studentName', 'wrongNos', 'total', 'teacher', 'note',
    'photoId', 'pendingNos'],
  /* v5.7 — 학생별 지정 교재(여러 권, order 가 우선순위) */
  pref: ['at', 'studentId', 'studentName', 'bookId', 'bookTitle', 'order', 'teacher', 'memo'],
  /* v5.7 — 문제지 QR 채점: 인쇄 지면 한 건 = 한 줄. specJson 에 문항 목록( page·no )을 둔다. */
  paper: ['paperId', 'at', 'kind', 'refId', 'teacher', 'studentId', 'studentName', 'bookId', 'bookTitle',
    'mode', 'pages', 'byPage', 'count', 'state', 'wrongNos', 'rightNos', 'total', 'savedAt', 'note', 'specJson'],
  /* v5.7 — WINNERS_초등녹음 의 기존 14열(운영 앱과 같은 순서). 뒤에 확인·확인선생님·메모를 덧붙인다. */
  elemRecBase: ['recording_id', '학생ID', '학생이름', '교재ID', '교재명', '단원', '단계', '녹음일시',
    '파일ID', '파일크기', '길이초', 'MIME', '공개URL', '삭제여부']
};

/* 원장( WINNERS_시험지QR원장 ) 19열 — 기존 영어 QR 앱과 같은 순서 */
var EW_LEDGER_HEAD = ['exam_uid', '학생ID', '학생이름', '학년', '시험유형', '교재ID', '교재명', '학습단계',
  '회차', '시험일', '문항수', '출제구성JSON', '상태', '채점경로', '점수', '오답번호JSON',
  '출력요청ID', '생성일시', '확정일시'];

/* 학부모 일괄안내 15열 — WINNERS_원장일괄안내_v1968 A:O 와 같은 순서 */
var EW_NOTICE_HEAD = ['학생ID', '학습일', '학생명', '안내문', '상태', '최종수정시각', '수정자', '승인시각', '승인자',
  '원본자동안내문', '초안기준해시', '검증버전', '알자발송상태', '알자전송일시', '알자발송메모'];

/* ═══════════ 0. 기본 도우미 ═══════════ */

function ewErr_(msg, code) {
  var e = new Error(String(msg || '오류'));
  e.ewCode = String(code || 'ERR');
  e.ewOk = false;
  return e;
}

function ewOk_(obj) {
  var o = obj || {};
  o.ok = true;
  return o;
}

/** CacheService 대역 — 없거나 막혀 있으면 null(호출 쪽은 캐시 없이도 동작해야 한다). */
function ewCache_() {
  try { return CacheService.getScriptCache(); } catch (e) { return null; }
}

function ewPropGet_(key) {
  try { return PropertiesService.getScriptProperties().getProperty(key) || ''; } catch (e) { return ''; }
}

function ewSs_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (!ss) {
    var id = '';
    try { id = PropertiesService.getScriptProperties().getProperty('ENGLISH_SHEET_ID') || ''; } catch (e) { id = ''; }
    if (id) ss = SpreadsheetApp.openById(id);
  }
  if (!ss) {
    throw ewErr_('스프레드시트를 찾지 못했습니다. 이 GAS를 학원 스프레드시트에 붙이거나(컨테이너), 스크립트 속성 ENGLISH_SHEET_ID에 시트 ID를 넣어 주세요.', 'NO_SS');
  }
  return ss;
}

function ewNow_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}
function ewToday_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
}

/**
 * 시트의 날짜 칸을 화면·기록용 'yyyy-MM-dd' 로 맞춘다(2026-12-12).
 * Google Sheets 는 날짜를 Date 로 돌려주므로 String() 하면
 * "Sat Dec 12 2026 00:00:00 GMT+0900 (한국 표준시)" 처럼 나간다.
 */
function ewDateStr_(v) {
  if (v == null || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    try { return Utilities.formatDate(v, 'Asia/Seoul', 'yyyy-MM-dd'); } catch (e) { return ''; }
  }
  var s = String(v).replace(/\s+/g, ' ').trim();
  var m = s.match(/(\d{4})\D{1,2}(\d{1,2})\D{1,2}(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if (/GMT|UTC|KST|표준시/.test(s)) {
    var d = new Date(s);
    if (!isNaN(d.getTime())) { try { return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd'); } catch (e2) { return ''; } }
  }
  return s;
}

/** 마감일처럼 시각까지 있는 값 — 'yyyy-MM-dd HH:mm' (시각이 없으면 날짜만) */
function ewDateTimeStr_(v) {
  var d = ewDateStr_(v);
  if (!d) return '';
  var t = '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    try { t = Utilities.formatDate(v, 'Asia/Seoul', 'HH:mm'); } catch (e) { t = ''; }
  } else {
    var s = String(v);
    var m = s.match(/(\d{1,2}):(\d{2})/);
    if (m) {
      if (/GMT|UTC|KST|표준시/.test(s)) {
        var dd = new Date(s);
        if (!isNaN(dd.getTime())) { try { t = Utilities.formatDate(dd, 'Asia/Seoul', 'HH:mm'); } catch (e2) { t = ''; } }
      }
      if (!t) t = ('0' + m[1]).slice(-2) + ':' + m[2];
    }
  }
  return t && t !== '00:00' ? (d + ' ' + t) : d;
}

/**
 * 스프레드시트의 시간대 — 시트가 '2026-12-16 13:43:39' 같은 KST 벽시계 문자열을
 * 자기 시간대(예: America/Los_Angeles)로 Date 로 바꿔 보관하는 경우가 있다.
 * 그 Date 를 시트 시간대로 되돌려 표시하면 원래 적은 KST 벽시계가 그대로 나온다.
 */
var EW_SHEET_TZ = '';
function ewSheetTz_() {
  if (EW_SHEET_TZ) return EW_SHEET_TZ;
  try { EW_SHEET_TZ = ewSs_().getSpreadsheetTimeZone() || 'Asia/Seoul'; } catch (e) { EW_SHEET_TZ = 'Asia/Seoul'; }
  return EW_SHEET_TZ;
}

/**
 * 시트에서 읽은 'at'·'checkedAt' 같은 시각 값을 화면용 'yyyy-MM-dd HH:mm:ss' (KST 벽시계) 로 돌려준다.
 *  · Date 이면 시트 시간대로 포맷해 원래 KST 로 적은 시각을 복원한다(2026-12-16 13:43:39).
 *  · 문자열이면 앞의 yyyy-MM-dd HH:mm:ss 를 그대로 쓰고, JS Date 문자열이면 파싱해 시트 시간대로 바꾼다.
 *  · v5.0 프런트도 읽을 수 있도록 'Thu Dec 17 2026 ...' 같은 영문 Date 문자열은 돌려보내지 않는다.
 */
function ewAtStr_(v) {
  if (v == null || v === '') return '';
  var tag = Object.prototype.toString.call(v);
  if (tag === '[object Date]') {
    try { return Utilities.formatDate(v, ewSheetTz_(), 'yyyy-MM-dd HH:mm:ss'); } catch (e) { return ''; }
  }
  var s = String(v).replace(/\s+/g, ' ').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2)
      + (m[4] != null ? ' ' + ('0' + m[4]).slice(-2) + ':' + m[5] + ':' + (m[6] || '00') : '');
  }
  if (/GMT|UTC|KST|표준시|^\s*(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /.test(s)) {
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      try { return Utilities.formatDate(d, ewSheetTz_(), 'yyyy-MM-dd HH:mm:ss'); } catch (e2) { return ''; }
    }
  }
  return s;
}

function ewNorm_(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

/** 숫자 목록 파서: "1,2,3" · "1-10" · "1~5, 7" · "3번" 모두 받는다. 정렬·중복제거. */
function ewNums_(v) {
  var out = [], seen = {};
  if (v == null) return out;
  if (Object.prototype.toString.call(v) === '[object Array]') {
    for (var i = 0; i < v.length; i++) {
      var q = parseInt(String(v[i]).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(q) && q > 0 && !seen[q]) { seen[q] = 1; out.push(q); }
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  var s = String(v).replace(/[\[\]{}"']/g, ' ');
  var parts = s.split(/[,;\s]+/);
  for (var p = 0; p < parts.length; p++) {
    var t = parts[p];
    if (!t) continue;
    var r = t.match(/^(\d+)\s*[-~]\s*(\d+)$/);
    if (r) {
      var a = parseInt(r[1], 10), b = parseInt(r[2], 10);
      if (a > b) { var tmp = a; a = b; b = tmp; }
      for (var n = a; n <= b && n - a < 500; n++) if (n > 0 && !seen[n]) { seen[n] = 1; out.push(n); }
      continue;
    }
    var q = parseInt(String(t).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(q) && q > 0 && !seen[q]) { seen[q] = 1; out.push(q); }
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

/**
 * 정답 문자열 파서 — 교재 데이터 answers 열("1:③;2:②")을 [["1","③"],["2","②"]] 로.
 *
 * 유지희 님 측 확정(2026-12-12): 예문 원문 안에 든 ';' · ':' 는 그대로 두고,
 * **';번호:' 또는 문자열 끝**에서만 끊는다 → /(\d+):([\s\S]*?)(?=;\d+:|$)/g
 *  · 『천일문 기본』 1,001문항의 answers 에는 원문 ';' 12건 · ':' 7건이 들어 있어
 *    단순 split(';') 로는 12행·12문항이 문장 중간에서 잘렸다.
 *  · 값 안의 줄바꿈도 한 값으로 유지한다([\s\S]).
 */
function ewAnsPairs_(s) {
  var out = [];
  var re = /(\d+):([\s\S]*?)(?=;\d+:|$)/g;
  var m;
  while ((m = re.exec(s)) !== null) {
    out.push([String(parseInt(m[1], 10)), String(m[2]).replace(/^\s+|\s+$/g, '')]);
  }
  return out;
}

/**
 * 예전 손입력 형식 호환 — 새 규칙으로 한 쌍도 못 찾았을 때만 쓴다.
 * ("1：③;2：②" 전각 콜론 · "1=③" · "3번 ③" 같은 입력)
 */
function ewAnsPairsLegacy_(s) {
  var out = [];
  var parts = String(s).split(/[;\n]+/);
  for (var p = 0; p < parts.length; p++) {
    var t = parts[p];
    if (!t) continue;
    var m = t.match(/^\s*(\d+)\s*[:：=]\s*([\s\S]*)$/);
    if (!m) m = t.match(/^\s*(\d+)\s*번\s*[:：]?\s*([\s\S]+)$/);
    if (!m) continue;
    out.push([String(parseInt(m[1], 10)), String(m[2]).replace(/^\s+|\s+$/g, '')]);
  }
  return out;
}

/**
 * 정답 파서: "1:③;2:②" · "1:Success happens ...;2:..." · '{"1":"③"}' · 이미 만든 객체를
 * 모두 {번호:정답} 으로 만든다. 번호:정답 쌍이 없는 값(단일 문장 등)·빈 값·null 은 {} (예전과 같다).
 */
function ewAnsMap_(v) {
  var out = {};
  if (v == null || v === '') return out;
  if (typeof v === 'object') {
    var ks = Object.keys(v);
    for (var i = 0; i < ks.length; i++) out[String(parseInt(ks[i], 10) || ks[i])] = String(v[ks[i]] == null ? '' : v[ks[i]]);
    return out;
  }
  var s = String(v).trim();
  if (!s) return out;
  if (s.charAt(0) === '{') {
    try { return ewAnsMap_(JSON.parse(s)); } catch (e) { /* 아래 문자열 파서로 */ }
  }
  var pairs = ewAnsPairs_(s);
  if (!pairs.length) pairs = ewAnsPairsLegacy_(s);
  for (var p = 0; p < pairs.length; p++) if (pairs[p][1]) out[pairs[p][0]] = pairs[p][1];
  return out;
}

/**
 * {번호:정답} → 교재 데이터 문자열("1:③;2:②").
 * 값 안에 ';번호:' 가 들어 있으면 이어 붙일 때 다시 파싱이 어긋나므로 JSON 으로 쓴다
 * (ewAnsMap_ 이 두 모양을 모두 읽는다).
 */
function ewAnsStr_(map) {
  var ks = Object.keys(map || {}).sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
  var risky = false, i;
  for (i = 0; i < ks.length; i++) if (/;\s*\d+\s*:/.test(String(map[ks[i]]))) risky = true;
  if (risky) {
    var o = {};
    for (i = 0; i < ks.length; i++) o[ks[i]] = String(map[ks[i]]);
    return JSON.stringify(o);
  }
  var out = [];
  for (i = 0; i < ks.length; i++) out.push(ks[i] + ':' + map[ks[i]]);
  return out.join(';');
}

function ewByPageStr_(byPage) {
  if (!byPage) return '';
  if (typeof byPage === 'string') return byPage;
  var pages = Object.keys(byPage).sort(function (a, b) { return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0); });
  var out = [];
  for (var i = 0; i < pages.length; i++) {
    var nos = ewNums_(byPage[pages[i]]);
    if (nos.length) out.push(pages[i] + ':' + nos.join(','));
  }
  return out.join(';');
}

function ewPageLabel_(page) {
  return String(page) + 'p';
}

/** 학년 표기 → 초등/중등/고등 (공개 범위 비교용) */
function ewGradeGroup_(g) {
  var s = String(g || '');
  if (/(초|초등|[1-6]\s*학년)/.test(s)) return '초등';
  if (/(중|중등|중[1-3])/.test(s)) return '중등';
  if (/(고|고등|고[1-3])/.test(s)) return '고등';
  return '';
}

function ewGradeRank_(g) {
  var s = String(g || '');
  var m = s.match(/([1-6])/);
  var n = m ? parseInt(m[1], 10) : 9;
  if (/초|학년/.test(s) && !/중|고/.test(s)) return n;           /* 초1~6 → 1~6 */
  if (/중/.test(s)) return 10 + n;                              /* 중1~3 → 11~13 */
  if (/고/.test(s)) return 20 + n;                              /* 고1~3 → 21~23 */
  if (/[1-6]\s*학년/.test(s)) return n;
  return 50 + n;
}

/* ═══════════ 1. 시트 읽기/쓰기 ═══════════ */

function ewSheet_(name, hdr) {
  var ss = ewSs_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    try { sh.getRange(1, 1, 1, hdr.length).setValues([hdr]); } catch (e) { }
    try { sh.setFrozenRows(1); } catch (e) { }
    try { sh.getRange(1, 1, 1, hdr.length).setFontWeight('bold'); } catch (e) { }
    return sh;
  }
  var last = 0;
  try { last = sh.getLastRow(); } catch (e) { last = 0; }
  if (!last) {
    try { sh.getRange(1, 1, 1, hdr.length).setValues([hdr]); } catch (e) { }
    try { sh.setFrozenRows(1); } catch (e) { }
  }
  return sh;
}

/** 헤더 이름으로 열을 찾는 읽기. 시트 열 순서가 달라도 동작한다. */
function ewRead_(name, hdr) {
  var sh = ewSheet_(name, hdr);
  var vals = [];
  try { vals = sh.getDataRange().getValues() || []; } catch (e) { vals = []; }
  var head = (vals[0] || []).map(function (h) { return ewNorm_(h); });
  var idx = {};
  /* 사람이 손으로 만든 시트를 대비해 같은 뜻의 다른 열 이름도 받는다. */
  var alt = {
    studentName: ['학생명', '학생이름', '이름'],
    bookTitle: ['교재명', '교재'],
    page: ['쪽', '페이지'],
    nos: ['문항', '번호'],
    answers: ['정답', '빠른정답'],
    studentId: ['학생코드', 'ID'],
    text: ['코멘트'],
    pin: ['핀', 'PIN']
  };
  for (var i = 0; i < hdr.length; i++) {
    var at = head.indexOf(hdr[i]);
    if (at < 0 && alt[hdr[i]]) {
      for (var j = 0; j < alt[hdr[i]].length && at < 0; j++) at = head.indexOf(alt[hdr[i]][j]);
    }
    idx[hdr[i]] = at;
  }
  /* 영어 전용 시트인데 헤더가 전혀 다르면 잘못된 시트에 쓰지 않도록 먼친히 멈춘다. */
  if (name.indexOf('영어_') === 0 && vals.length > 0) {
    var hit = 0;
    for (var k = 0; k < hdr.length; k++) if (idx[hdr[k]] >= 0) hit++;
    if (!hit) {
      throw ewErr_('「' + name + '」 시트의 첫 줄 머리글을 찾지 못했습니다. 시트를 비우거나 머리글을 되돌려 주세요. (필요한 열: ' + hdr.join(', ') + ')', 'BAD_SHEET');
    }
  }
  return { sh: sh, hdr: head, idx: idx, rows: vals.slice(1), width: hdr.length };
}

function ewRow_(rd, row) {
  var o = {};
  for (var k in rd.idx) {
    if (!Object.prototype.hasOwnProperty.call(rd.idx, k)) continue;
    var i = rd.idx[k];
    o[k] = i >= 0 && i < row.length ? row[i] : '';
  }
  return o;
}

function ewArr_(rd, o) {
  var out = [];
  for (var i = 0; i < rd.width; i++) out.push('');
  var names = Object.keys(rd.idx);
  for (var j = 0; j < names.length; j++) {
    var i2 = rd.idx[names[j]];
    if (i2 >= 0 && i2 < out.length) out[i2] = o[names[j]] == null ? '' : o[names[j]];
  }
  return out;
}

function ewAppend_(rd) {
  rd.sh.appendRow(ewArr_(rd, arguments[1] || {}));
}

function ewUpdate_(rd, rowIndex1, o) {
  rd.sh.getRange(rowIndex1, 1, 1, rd.width).setValues([ewArr_(rd, o)]);
}

function ewLock_(fn) {
  var lock = null;
  try {
    lock = LockService.getScriptLock();
    lock.waitLock(8000);
  } catch (e) { lock = null; }
  try {
    return fn();
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (e2) { } }
  }
}

/* ═══════════ 2. 첫 설치(시트·헤더·샘플 교재·교사) ═══════════ */

function ewSeedBookRows_() {
  var b = EW.SEED_BOOK_ID, t = EW.SEED_BOOK_TITLE, g = EW.SEED_BOOK_GRADE;
  var at = ewNow_();
  return [
    [b, t, g, 'Chapter 1 문장의 형식', '1', 12, '1-10', '1:③;2:②;3:⑤;4:①;5:④;6:②;7:③;8:①;9:⑤;10:④', '', '샘플(문항 10개)', at],
    [b, t, g, 'Chapter 1 문장의 형식', '1', 13, '1-10', '1:②;2:④;3:①;4:③;5:⑤;6:①;7:②;8:④;9:③;10:⑤', '', '샘플(문장의 형식)', at],
    [b, t, g, 'Chapter 2 동사의 시제', '2', 14, '1-8', '1:③;2:①;3:②;4:⑤;5:④;6:②;7:①;8:③', '', '샘플(문항 8개)', at],
    [b, t, g, 'Chapter 2 동사의 시제', '2', 15, '1-10', '1:④;2:②;3:③;4:①;5:⑤;6:③;7:④;8:②;9:①;10:⑤', '', '샘플(동사의 시제)', at]
  ];
}

/** 이미 있는 시트의 머리글에 빠진 열 이름을 오른쪽 끝에 덧붙인다(기존 값·열 순서는 건드리지 않는다). */
function ewEnsureCols_(name, hdr) {
  try {
    var sh = ewSs_().getSheetByName(name);
    if (!sh) return false;
    var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
    if (!lastRow || !lastCol) return false;
    var head = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return ewNorm_(h); });
    var add = [];
    for (var i = 0; i < hdr.length; i++) if (head.indexOf(hdr[i]) < 0 && add.indexOf(hdr[i]) < 0) add.push(hdr[i]);
    if (!add.length) return false;
    sh.getRange(1, lastCol + 1, 1, add.length).setValues([add]);
    return true;
  } catch (e) { return false; }
}

function ewEnsure_() {
  /* 시트 6개를 만들고, 처음 한 번만 헤더·샘플을 넣는다. 매 호출은 가볍다(getLastRow 만 본다). */
  var ss = ewSs_();
  var defs = [
    [EW.SHEET_BOOK, EW_HDR.book],
    [EW.SHEET_SCORE, EW_HDR.score],
    [EW.SHEET_RETEST, EW_HDR.retest],
    [EW.SHEET_HW, EW_HDR.hw],
    [EW.SHEET_COMMENT, EW_HDR.comment],
    [EW.SHEET_TEACHER, EW_HDR.teacher],
    [EW.SHEET_VOCAB, EW_HDR.vocab],
    [EW.SHEET_PRINT, EW_HDR.print],
    [EW.SHEET_WORDHW, EW_HDR.wordhw],
    [EW.SHEET_WORDTEST, EW_HDR.wordtest],
    [EW.SHEET_AUTOPRINT, EW_HDR.autoprint],
    [EW.SHEET_NAESIN, EW_HDR.naesin],
    [EW.SHEET_NAESIN_Q, EW_HDR.naesinQ],
    [EW.SHEET_NAESIN_G, EW_HDR.naesinG],
    [EW.SHEET_PREF, EW_HDR.pref],
    [EW.SHEET_PAPER, EW_HDR.paper]
  ];
  for (var i = 0; i < defs.length; i++) ewSheet_(defs[i][0], defs[i][1]);
  /* 예전에 만든 시트에는 뒤에 붙인 열(answerKeys·answerKeyImages 등)이 없다 — 머리글만 덧붙여 준다. */
  try { ewEnsureCols_(EW.SHEET_BOOK, EW_HDR.book); } catch (eCol) { }
  /* v5.1: 예전 단어숙제 시트에 뒤에 붙인 열(photoAi)이 없으면 머리글을 덧붙인다. */
  try { ewEnsureCols_(EW.SHEET_WORDHW, EW_HDR.wordhw); } catch (eCol2) { }
  /* v5.7: 초등 녹음 시트 뒤에 확인 열(확인·확인선생님·메모)을 덧붙인다 — 기존 14열은 그대로. */
  try { ewEnsureCols_(EW.SHEET_ELEM_REC, EW_HDR.elemRecBase.concat(['확인', '확인선생님', '메모'])); } catch (eCol3) { }
  /* v5.9: 학생 사진 자동채점 — 채점기록·내신 채점 뒤에 photoId·pendingNos 열을 덧붙인다 */
  try { ewEnsureCols_(EW.SHEET_SCORE, EW_HDR.score); } catch (eCol4) { }
  try { ewEnsureCols_(EW.SHEET_NAESIN_G, EW_HDR.naesinG); } catch (eCol5) { }
  /* v5.10: 숙제배정 시트 뒤에 교재·단어 구분과 완료 표시 열을 덧붙인다(기존 12열은 그대로) */
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (eCol6) { }
  var props = null;
  try { props = PropertiesService.getScriptProperties(); } catch (e) { props = null; }
  var done = '';
  try { done = props ? (props.getProperty('ew_seed_done') || '') : ''; } catch (e) { done = ''; }
  if (done) return false;
  var changed = false;
  try {
    var bsh = ss.getSheetByName(EW.SHEET_BOOK);
    if (bsh && bsh.getLastRow() <= 1) {
      var seed = ewSeedBookRows_();
      for (var s = 0; s < seed.length; s++) bsh.appendRow(seed[s]);
      changed = true;
    }
    var tsh = ss.getSheetByName(EW.SHEET_TEACHER);
    if (tsh && tsh.getLastRow() <= 1) {
      tsh.appendRow(['원장', EW.DEFAULT_PIN, 'ADMIN', '전체', 'Y', 'Y', '초기 핀입니다. 「영어_교사」 시트에서 4자리 핀을 꼭 바꿔 주세요.']);
      changed = true;
    }
    if (props) props.setProperty('ew_seed_done', '1');
  } catch (e) { }
  return changed;
}

/* ═══════════ 3. 인증 ═══════════ */

function ewTeachers_() {
  var rd = ewRead_(EW.SHEET_TEACHER, EW_HDR.teacher);
  var out = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var pin = ewNorm_(o.pin);
    if (!pin) continue;
    if (String(ewNorm_(o.active)).toUpperCase() === 'N') continue;
    out.push({
      name: ewNorm_(o.name) || '선생님',
      pin: pin,
      slot: ewNorm_(o.slot) || ('T' + (out.length + 1)),
      scope: ewNorm_(o.scope) || '전체',
      admin: String(ewNorm_(o.admin)).toUpperCase() === 'Y'
    });
  }
  return out;
}

function ewTeacherByPin_(pin) {
  var p = ewNorm_(pin);
  var list = ewTeachers_();
  for (var i = 0; i < list.length; i++) if (list[i].pin === p) return list[i];
  return null;
}

/** 원장(ADMIN) 전용 — 아니면 서버에서 막는다. */
function ewAuthAdmin_(a) {
  var t = ewAuth_(a || {});
  if (!t.admin) throw ewErr_('선생님 핀 관리는 원장(ADMIN)만 할 수 있습니다.', 'AUTH_ADMIN');
  return t;
}

/** 「영어_교사」 시트의 모든 행(사용 안 함 포함) — 관리 화면용. */
function ewTeacherRows_() {
  var rd = ewRead_(EW.SHEET_TEACHER, EW_HDR.teacher);
  var out = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var pin = ewNorm_(o.pin);
    var name = ewNorm_(o.name);
    if (!pin && !name) continue;
    out.push({
      row: i + 2,
      name: name || '선생님',
      pin: pin,
      slot: ewNorm_(o.slot) || ('T' + (i + 1)),
      scope: ewNorm_(o.scope) || '전체',
      admin: /^Y$/i.test(ewNorm_(o.admin)),
      active: !/^N$/i.test(ewNorm_(o.active)),
      memo: ewNorm_(o.memo)
    });
  }
  return out;
}

function ewTeacherFind_(rows, a) {
  var slot = ewNorm_(a.slot), pin = ewNorm_(a.pin), name = ewNorm_(a.name);
  for (var i = 0; i < rows.length; i++) if (slot && rows[i].slot === slot) return rows[i];
  for (var j = 0; j < rows.length; j++) if (pin && rows[j].pin === pin && (!name || rows[j].name === name)) return rows[j];
  return null;
}

/** 선생님 목록(원장만) — 핀은 원장에게만 보낸다. */
function ewWbTeacherList(a) {
  a = a || {};
  var me = ewAuthAdmin_(a);
  var rows = ewTeacherRows_();
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    out.push({
      name: rows[i].name, pin: rows[i].pin, slot: rows[i].slot, scope: rows[i].scope,
      admin: rows[i].admin, active: rows[i].active, memo: rows[i].memo,
      me: rows[i].pin === me.pin
    });
  }
  return ewOk_({ teachers: out, count: out.length, scopeOptions: ['전체', '초등', '중등', '고등'],
                 message: '선생님 ' + out.length + '명' });
}

/**
 * 선생님 추가/수정(원장만). slot 이 있으면 그 행을 고치고, 없으면 새로 넣는다.
 *  · 핀은 숫자 4자리, 초기 핀과 겹치는 핀은 거절(로그인은 핀으로 사람을 찾으므로 중복 금지)
 *  · 지금 로그인한 원장 계정은 원장 권한·사용을 끌 수 없다(잠김 방지)
 */
function ewWbTeacherSave(a) {
  a = a || {};
  var me = ewAuthAdmin_(a);
  var name = ewNorm_(a.name);
  /* a.pin 은 '부른 사람'의 로그인 핀이다. 새로 넣을 선생님의 핀은 teacherPin 으로 받는다. */
  var pin = ewNorm_(a.teacherPin).replace(/[^0-9]/g, '');
  if (!name) throw ewErr_('선생님 이름을 넣어 주세요.', 'T_NAME');
  if (!/^\d{4}$/.test(pin)) throw ewErr_('핀은 숫자 4자리로 넣어 주세요.', 'T_PIN');
  if (pin === EW.DEFAULT_PIN) throw ewErr_('초기 핀은 쓸 수 없습니다. 다른 4자리를 넣어 주세요.', 'T_PIN');
  var scope = ewNorm_(a.scope) || '전체';
  if (['전체', '초등', '중등', '고등'].indexOf(scope) < 0) scope = '전체';
  var admin = /^Y$/i.test(ewNorm_(a.admin)) || a.admin === true;
  var active = !(/^N$/i.test(ewNorm_(a.active)) || a.active === false);
  var memo = ewNorm_(a.memo);
  var slot = ewNorm_(a.slot);
  var rows = ewTeacherRows_();
  var target = slot ? ewTeacherFind_(rows, { slot: slot }) : null;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].pin === pin && (!target || rows[i].row !== target.row)) {
      throw ewErr_('그 핀은 이미 ' + rows[i].name + ' 선생님이 씁니다. 다른 번호를 넣어 주세요.', 'T_DUP');
    }
  }
  if (target && target.pin === me.pin && (!admin || !active)) {
    throw ewErr_('지금 로그인한 원장 계정은 원장 권한과 사용을 끌 수 없습니다.', 'T_SELF');
  }
  var rd = ewRead_(EW.SHEET_TEACHER, EW_HDR.teacher);
  var body = { name: name, pin: pin, slot: slot || ('T' + (rows.length + 1)), scope: scope,
               admin: admin ? 'Y' : 'N', active: active ? 'Y' : 'N', memo: memo };
  var at = ewNow_();
  ewLock_(function () {
    if (target) ewUpdate_(rd, target.row, body);
    else rd.sh.appendRow(ewArr_(rd, body));
  });
  var changedPin = !!(target && target.pin === me.pin && target.pin !== pin);
  return ewOk_({
    saved: target ? 'update' : 'add',
    teacher: { name: name, pin: pin, slot: body.slot, scope: scope, admin: admin, active: active, memo: memo },
    changedPin: changedPin, at: at,
    message: (target ? name + ' 선생님 정보를 고쳤습니다.' : name + ' 선생님을 추가했습니다.')
      + (changedPin ? ' 핀을 바꿨으니 다시 로그인해 주세요.' : '')
  });
}

/** 선생님 삭제(원장만) — 지금 로그인한 계정과 마지막 원장은 지울 수 없다. */
function ewWbTeacherDel(a) {
  a = a || {};
  var me = ewAuthAdmin_(a);
  var rows = ewTeacherRows_();
  var target = ewTeacherFind_(rows, a);
  if (!target) throw ewErr_('그 선생님을 찾지 못했습니다.', 'NO_ROW');
  if (target.pin === me.pin) throw ewErr_('지금 로그인한 계정은 지울 수 없습니다.', 'T_SELF');
  var admins = 0;
  for (var i = 0; i < rows.length; i++) if (rows[i].admin && rows[i].active) admins++;
  if (target.admin && target.active && admins <= 1) throw ewErr_('마지막 원장 계정은 지울 수 없습니다.', 'T_LAST_ADMIN');
  var rd = ewRead_(EW.SHEET_TEACHER, EW_HDR.teacher);
  ewLock_(function () { rd.sh.deleteRow(target.row); });
  return ewOk_({ deleted: true, name: target.name, message: target.name + ' 선생님을 삭제했습니다.' });
}

function ewIsDefaultPin_(t) {
  return !!t && String(t.pin) === String(EW.DEFAULT_PIN);
}

function ewAuth_(a) {
  a = a || {};
  ewEnsure_();
  var pin = ewNorm_(a.pin);
  if (!pin) throw ewErr_('선생님 핀을 넣어 주세요.', 'AUTH');
  var t = ewTeacherByPin_(pin);
  if (!t) throw ewErr_('선생님 핀을 확인해 주세요.', 'AUTH');
  return t;
}

function ewLogin_(a) {
  a = a || {};
  ewEnsure_();
  var pin = ewNorm_(a.pin);
  if (!/^[0-9]{4,8}$/.test(pin)) throw ewErr_('핀은 숫자 4자리입니다.', 'PIN');
  var cache = null;
  try { cache = CacheService.getScriptCache(); } catch (e) { cache = null; }
  var K = 'ew_login_fail';
  var fail = 0;
  if (cache) { try { fail = parseInt(cache.get(K) || '0', 10) || 0; } catch (e) { fail = 0; } }
  if (fail >= EW.LOGIN_FAIL_LIMIT) {
    throw ewErr_('핀을 여러 번 잘못 넣었습니다. 10분 뒤에 다시 시도해 주세요.', 'LOCKED');
  }
  var t = ewTeacherByPin_(pin);
  if (!t) {
    if (cache) { try { cache.put(K, String(fail + 1), EW.LOGIN_FAIL_SEC); } catch (e) { } }
    throw ewErr_('선생님 핀을 확인해 주세요.', 'AUTH');
  }
  if (cache) { try { cache.remove(K); } catch (e) { } }
  return ewOk_({
    teacher: { name: t.name, slot: t.slot, scope: t.scope, admin: t.admin },
    today: ewToday_(),
    defaultPin: ewIsDefaultPin_(t),
    /* v4.1 — 로그인 화면에서 초기 핀 안내를 없앴다. 아직 기본 핀이면 바꾸라고만 알린다. */
    warn: ewIsDefaultPin_(t) ? '아직 처음 그대로인 핀입니다. 원장은 「교사 관리」에서 핀을 바꿔 주세요.' : '',
    version: EW.VERSION
  });
}

/* ═══════════ 4. 학생 명단 · 교재 목록 ═══════════ */

function ewStudents_() {
  var out = [], seen = {}, i;
  var rd = null;
  try { rd = ewRead_(EW.SHEET_STUDENT, ['학생ID', '학생명', '학년', '반', '출결번호', '수강과목', '재원상태']); } catch (e) { rd = null; }
  if (rd) {
    var ix = rd.idx;
    for (i = 0; i < rd.rows.length; i++) {
      var r = rd.rows[i];
      var id = ewNorm_(r[ix['학생ID']]).toUpperCase();
      if (!id || seen[id]) continue;
      var name = ewNorm_(r[ix['학생명']]);
      if (!name) continue;
      seen[id] = 1;
      out.push({
        id: id, name: name,
        grade: ewNorm_(r[ix['학년']]),
        cls: ewNorm_(r[ix['반']]),
        att: ewNorm_(r[ix['출결번호']]),
        course: ewNorm_(r[ix['수강과목']]),
        status: ewNorm_(r[ix['재원상태']])
      });
    }
  }
  /* 학생관리 시트가 없거나 비었을 때만 「원장일괄안내」로 이름만 보강 */
  if (!out.length) {
    var names = [EW.SHEET_NOTICE, EW.SHEET_NOTICE2];
    for (var n = 0; n < names.length && !out.length; n++) {
      var nr = null;
      try {
        var ss = ewSs_();
        var sh = ss.getSheetByName(names[n]);
        if (!sh) continue;
        var vals = sh.getDataRange().getValues() || [];
        var head = (vals[0] || []).map(function (h) { return ewNorm_(h); });
        var iId = head.indexOf('학생ID'), iNm = head.indexOf('학생명');
        if (iNm < 0) iNm = head.indexOf('학생이름');
        if (iId < 0 || iNm < 0) continue;
        for (var x = 1; x < vals.length; x++) {
          var id2 = ewNorm_(vals[x][iId]).toUpperCase(), nm2 = ewNorm_( vals[x][iNm]);
          if (!id2 || !nm2 || seen[id2]) continue;
          seen[id2] = 1;
          out.push({ id: id2, name: nm2, grade: '', cls: '', att: '', course: '', status: '' });
        }
        nr = sh;
      } catch (e) { }
    }
  }
  out.sort(function (a, b) {
    var g = ewGradeRank_(a.grade) - ewGradeRank_(b.grade);
    if (g) return g;
    return String(a.name).localeCompare(String(b.name), 'ko');
  });
  return out;
}

/* ── 2026-12-12 v4.1: 영어를 수강하는 학생만 ─────────────────────────────
   「학생관리」의 수강과목 열을 보고 수학만 다니는 학생을 영어 채점·단어시험 명단에서 뺀다.
   · 수강과목에 「영어」가 있으면(예: 영어 · 수학+영어 · 영어+수학) 영어 수강생.
     학원에서 쓰는 줄임말 「영수」(영어+수학)도 영어 수강생으로 본다.
   · 이름에 「테스트」가 들어간 테스트 계정은 과목과 무관하게 항상 포함한다(점검용).
   · 수강과목이 비었거나 머리글이 달라 「영어」 표시가 한 명도 없으면 거르지 않는다
     (열을 아직 안 채운 시트에서 명단이 통째로 비어 보이는 것을 막는다). 그때는 applied:false 로 알린다. */
function ewEnglishCourse_(s) {
  var c = ewNorm_(s && s.course).replace(/\s+/g, '');
  if (!c) return false;
  return c.indexOf('영어') >= 0 || c.indexOf('영수') >= 0;
}
function ewIsTestAccount_(s) {
  /* 이름에 「테스트」가 있거나, 재원상태가 「테스트」이면 테스트 계정으로 다룬다(STTEST02=영어연동확인). */
  return String((s && s.name) || '').indexOf('테스트') >= 0
    || String((s && s.status) || '').indexOf('테스트') >= 0;
}
function ewEnglishOnly_(all) {
  all = all || [];
  var marked = 0, i, list = [];
  for (i = 0; i < all.length; i++) if (ewEnglishCourse_(all[i])) marked++;
  for (i = 0; i < all.length; i++) {
    var s = all[i];
    if (!marked || ewIsTestAccount_(s) || ewEnglishCourse_(s)) list.push(s);
  }
  return { list: list, applied: marked > 0, total: all.length, hidden: all.length - list.length };
}

function ewInScope_(t, s) {
  var scope = ewNorm_(t.scope);
  if (!scope || scope === '전체' || t.admin) return true;
  var toks = scope.split(/[,/·|]+/);
  for (var i = 0; i < toks.length; i++) {
    var k = ewNorm_(toks[i]);
    if (!k) continue;
    if (String(s.grade).indexOf(k) >= 0) return true;
    if (String(s.cls).indexOf(k) >= 0) return true;
    if (k === '초등' && ewGradeGroup_(s.grade) === '초등') return true;
    if (k === '중등' && ewGradeGroup_(s.grade) === '중등') return true;
    if (k === '고등' && ewGradeGroup_(s.grade) === '고등') return true;
  }
  return false;
}

function ewBooks_() {
  var rd = ewRead_(EW.SHEET_BOOK, EW_HDR.book);
  var map = {}, order = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var id = ewNorm_(o.bookId);
    if (!id) continue;
    if (!map[id]) {
      map[id] = {
        bookId: id,
        title: ewNorm_(o.bookTitle) || id,
        grade: ewNorm_(o.grade),
        pages: 0, pageFrom: '', pageTo: '', units: [],
        updatedAt: ''
      };
      order.push(id);
    }
    var b = map[id];
    var pg = parseInt(String(o.page).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(pg)) {
      b.pages++;
      if (b.pageFrom === '' || pg < parseInt(b.pageFrom, 10)) b.pageFrom = String(pg);
      if (b.pageTo === '' || pg > parseInt(b.pageTo, 10)) b.pageTo = String(pg);
    }
    var u = ewNorm_(o.unit);
    if (u && b.units.indexOf(u) < 0) b.units.push(u);
    if (!b.grade && ewNorm_(o.grade)) b.grade = ewNorm_(o.grade);
    var at = ewNorm_(o.updatedAt);
    if (at > b.updatedAt) b.updatedAt = at;
  }
  var out = [];
  for (var k = 0; k < order.length; k++) out.push(map[order[k]]);
  out.sort(function (a, b) {
    var g = ewGradeRank_(a.grade) - ewGradeRank_(b.grade);
    if (g) return g;
    return String(a.title).localeCompare(String(b.title), 'ko');
  });
  return out;
}

/* ═══════════ 5. 교재 구조(쪽·문항·빠른정답) ═══════════ */

function ewPagesOf_(bookId) {
  var rd = ewRead_(EW.SHEET_BOOK, EW_HDR.book);
  var want = ewNorm_(bookId);
  var pages = [], quick = {}, byPage = {}, rowNo = {};
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.bookId) !== want) continue;
    var pgNum = parseInt(String(o.page).replace(/[^0-9]/g, ''), 10);
    if (isNaN(pgNum)) continue;
    var page = String(pgNum);
    var nos = ewNums_(o.nos);
    var am = ewAnsMap_(o.answers);
    rowNo[page] = (rowNo[page] || 0) + 1;
    var rec = {
      page: page,
      rowKey: rowNo[page] === 1 ? page : (page + '#' + rowNo[page]),
      label: ewPageLabel_(page),
      unit: ewNorm_(o.unit),
      unitNo: ewNorm_(o.unitNo),
      nos: nos,
      answerImage: ewNorm_(o.answerImage),
      answerKeys: ewAnsMap_(o.answerKeys),
      answerKeyImages: ewNorm_(o.answerKeyImages).split(';').filter(function (x) { return !!x; }),
      memo: ewNorm_(o.memo),
      question: ewNorm_(o.question)
    };
    pages.push(rec);
    if (!byPage[page]) byPage[page] = { answers: {}, answerImage: '', unit: rec.unit, questions: {} };
    if (!byPage[page].questions) byPage[page].questions = {};
    if (rec.question) byPage[page].questions['row' + rowNo[page]] = rec.question;
    for (var k in am) {
      if (!Object.prototype.hasOwnProperty.call(am, k)) continue;
      if (!byPage[page].answers[k]) byPage[page].answers[k] = am[k];
      quick[page] = quick[page] || {};
      if (!quick[page][k]) quick[page][k] = am[k];
    }
    if (rec.answerImage && !byPage[page].answerImage) byPage[page].answerImage = rec.answerImage;
    byPage[page].answerKeys = byPage[page].answerKeys || {};
    byPage[page].answerKeyImages = byPage[page].answerKeyImages || [];
    for (var ak in rec.answerKeys) {
      if (!Object.prototype.hasOwnProperty.call(rec.answerKeys, ak)) continue;
      if (!byPage[page].answerKeys[ak]) byPage[page].answerKeys[ak] = rec.answerKeys[ak];
    }
    for (var ai = 0; ai < rec.answerKeyImages.length; ai++) {
      if (byPage[page].answerKeyImages.indexOf(rec.answerKeyImages[ai]) < 0) byPage[page].answerKeyImages.push(rec.answerKeyImages[ai]);
    }
    if (!byPage[page].unit && rec.unit) byPage[page].unit = rec.unit;
  }
  pages.sort(function (a, b) { return parseInt(a.page, 10) - parseInt(b.page, 10) || (a.rowKey < b.rowKey ? -1 : 1); });
  return { pages: pages, quick: quick, byPage: byPage, count: pages.length };
}

/* ═══════════ 6. 채점 기록 ═══════════ */

function ewScoreAll_(studentId, bookId) {
  var rd = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
  var sid = ewNorm_(studentId), bid = bookId == null ? null : ewNorm_(bookId);
  var out = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.studentId) !== sid) continue;
    if (bid != null && bid !== '' && ewNorm_(o.bookId) !== bid) continue;
    o.__row = i + 2;
    out.push(o);
  }
  out.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
  return out;
}

function ewStateOf_(studentId, bookId) {
  var rows = ewScoreAll_(studentId, bookId);
  var pages = {}, rep = {}, i, k;
  for (i = 0; i < rows.length; i++) {
    var o = rows[i];
    var pg = String(parseInt(String(o.page).replace(/[^0-9]/g, ''), 10) || '');
    if (!pg) continue;
    var nos = ewNums_(o.nos);
    var right = ewNums_(o.rightNos);
    var total = parseInt(String(o.total).replace(/[^0-9]/g, ''), 10);
    if (isNaN(total)) total = nos.length + right.length;
    pages[pg] = {
      page: pg, nos: nos, rightNos: right, total: total,
      state: ewNorm_(o.state) || (nos.length ? '대기' : '페이지완료'),
      src: ewNorm_(o.src), attitude: ewNorm_(o.attitude),
      teacher: ewNorm_(o.teacher), at: ewAtStr_(o.at), date: ewDateStr_(o.date),
      note: ewNorm_(o.note),
      photoId: ewNorm_(o.photoId), pendingNos: ewNums_(o.pendingNos)
    };
    for (k = 0; k < nos.length; k++) {
      var key = pg + ':' + nos[k];
      rep[key] = (rep[key] || 0) + 1;
    }
  }
  return { pages: pages, rep: rep };
}

function ewUpsertScore_(a) {
  try { ewEnsureCols_(EW.SHEET_SCORE, EW_HDR.score); } catch (eEC) { }
  var rd = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
  var sid = ewNorm_(a.studentId), bid = ewNorm_(a.bookId);
  var page = String(parseInt(String(a.page).replace(/[^0-9]/g, ''), 10) || '');
  var date = ewDateStr_(a.date) || ewToday_();
  var nos = ewNums_(a.nos);
  var right = ewNums_(a.rightNos);
  var total = parseInt(String(a.total).replace(/[^0-9]/g, ''), 10);
  /* 교재 구조(영어_교재데이터)에 그 쪽 문항이 있으면,
     맞은 문항 = 그 쪽 전체 문항 − 틀린 문항 으로 빠짐없이 다시 계산한다.
     (화면이 rightNos 를 덜 보내도 맞은 문항 재출제가 정확해진다) */
  try {
    var pgs = ewPagesOf_(bid);
    var all = [];
    for (var q = 0; q < pgs.pages.length; q++) {
      if (String(pgs.pages[q].page) !== page) continue;
      for (var w = 0; w < pgs.pages[q].nos.length; w++) {
        if (all.indexOf(pgs.pages[q].nos[w]) < 0) all.push(pgs.pages[q].nos[w]);
      }
    }
    if (all.length) {
      all.sort(function (x, y) { return x - y; });
      nos = nos.filter(function (n) { return all.indexOf(n) >= 0; });
      right = all.filter(function (n) { return nos.indexOf(n) < 0; });
      total = all.length;
    }
  } catch (e) { }
  if (isNaN(total)) total = nos.length + right.length;
  var state = ewNorm_(a.state) || (nos.length ? '대기' : '페이지완료');
  var body = {
    at: ewNow_(),
    date: date,
    studentId: sid,
    studentName: ewNorm_(a.studentName),
    bookId: bid,
    bookTitle: ewNorm_(a.bookTitle),
    page: page,
    nos: nos.join(','),
    rightNos: right.join(','),
    total: total,
    attitude: ewNorm_(a.attitude),
    state: state,
    src: ewNorm_(a.src) || '영어채점',
    teacher: ewNorm_(a.teacher),
    note: ewNorm_(a.note),
    photoId: ewNorm_(a.photoId),
    pendingNos: ewNums_(a.pendingNos).join(',')
  };
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  if (!page) throw ewErr_('쪽 번호가 없습니다.', 'NO_PAGE');
  /* 같은 학생·교재·쪽은 한 줄만 남긴다(마지막 저장이 최신). */
  var matches = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.studentId) === sid && ewNorm_(o.bookId) === bid
      && String(parseInt(String(o.page).replace(/[^0-9]/g, ''), 10) || '') === page) {
      matches.push(i + 2);
    }
  }
  if (matches.length) {
    var keep = matches[matches.length - 1];
    /* v5.9 — 교사가 다시 저장할 때 photoId/pendingNos 를 보내지 않으면 기존 값을 살린다.
       (학생 사진 자동채점 기록 위에 선생님이 손으로 채점 저장해도 제출 사진 연결이 남는다) */
    var oldRow = null;
    try { oldRow = ewRow_(rd, rd.rows[keep - 2]); } catch (eOld) { oldRow = null; }
    if (oldRow) {
      if (a.photoId == null) body.photoId = ewNorm_(oldRow.photoId);
      if (a.pendingNos == null) body.pendingNos = ewNums_(oldRow.pendingNos).join(',');
    }
    for (var m = matches.length - 2; m >= 0; m--) {          /* 옛 중복 줄은 지운다(위에서부터 지우면 keep 이 밀린다) */
      try { rd.sh.deleteRow(matches[m]); keep--; } catch (e) { }
    }
    ewUpdate_(rd, keep, body);
  } else {
    rd.sh.appendRow(ewArr_(rd, body));
  }
  return body;
}

/* ═══════════ 7. API — 화면이 부르는 함수 ═══════════ */

function ewWbHealth(a) {
  var info = { version: EW.VERSION, today: ewToday_(), now: ewNow_(), sheets: {}, students: 0, books: 0 };
  ewEnsure_();
  var names = [EW.SHEET_BOOK, EW.SHEET_SCORE, EW.SHEET_RETEST, EW.SHEET_HW, EW.SHEET_COMMENT, EW.SHEET_TEACHER, EW.SHEET_PRINT,
    EW.SHEET_WORDHW, EW.SHEET_WORDTEST, EW.SHEET_AUTOPRINT,
    EW.SHEET_NAESIN, EW.SHEET_NAESIN_Q, EW.SHEET_NAESIN_G, EW.SHEET_PREF, EW.SHEET_PAPER];
  for (var i = 0; i < names.length; i++) {
    var n = 0;
    try {
      var sh = ewSs_().getSheetByName(names[i]);
      n = sh ? Math.max(0, sh.getLastRow() - 1) : -1;
    } catch (e) { n = -1; }
    info.sheets[names[i]] = n;
  }
  info.students = ewStudents_().length;
  info.books = ewBooks_().length;
  info.teachers = ewTeachers_().length;
  /* v5.13 — AI 모델 설정 진단(비밀 없음: 모델 이름·다운 기한만) — 재배포 확인용 */
  try {
    info.ai = { model: EW.GEMINI_MODEL, pronModel: ewPronModel_(),
                pronModelDefault: EW.PRON_MODEL_DEFAULT, photoModel: ewPhotoModel_(),
                photoModelDefault: EW.PHOTO_MODEL_DEFAULT,
                pronModelProp: ewPropGet_(EW.PRON_MODEL_PROP) || '',
                photoModelProp: ewPropGet_(EW.PHOTO_MODEL_PROP) || '',
                pronDown: ewPropGet_(EW.PRON_MODEL_DOWN_PROP) || '',
                photoDown: ewPropGet_(EW.PHOTO_MODEL_DOWN_PROP) || '',
                /* v5.16 — Azure 발음 평가 진단(비밀 없음: 키 설정 여부·지역·쿨다운 기한만) */
                azure: ewAzureInfo_(), pronEngine: 'azure-f0' };
  } catch (eAi) { }
  return ewOk_(info);
}

function ewWbLogin(a) {
  return ewLogin_(a || {});
}

function ewWbRoster(a) {
  a = a || {};
  var t = ewAuth_(a);
  ewEnsure_();
  var all = ewStudents_();
  /* v4.1 — 영어 수강생만(테스트 계정은 항상) → 그다음 교사 공개범위 */
  var en = ewEnglishOnly_(all);
  var students = [];
  for (var i = 0; i < en.list.length; i++) if (ewInScope_(t, en.list[i])) students.push(en.list[i]);
  var books = ewBooks_();
  /* v4.2 — 인쇄 지면에 문제를 싣는 방식(그림/예문/번호+여백)을 화면이 미리 알 수 있게 합니다. */
  for (var bi = 0; bi < books.length; bi++) books[bi].mode = ewBookMode_(books[bi].bookId);
  var today = ewToday_();
  var done = {};
  try {
    var rd = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
    for (var r = 0; r < rd.rows.length; r++) {
      var o = ewRow_(rd, rd.rows[r]);
      if (ewDateStr_(o.date) !== today) continue;
      var sid = ewNorm_(o.studentId);
      if (!sid) continue;
      done[sid] = done[sid] || { pages: 0, wrong: 0 };
      done[sid].pages++;
      done[sid].wrong += ewNums_(o.nos).length;
    }
  } catch (e) { }
  return ewOk_({
    teacher: { name: t.name, slot: t.slot, scope: t.scope, admin: t.admin },
    today: today,
    scope: t.scope,
    students: students,
    allCount: all.length,
    /* v4.1 — 명단을 영어 수강생만으로 줄였는지 화면에 알린다 */
    flt: { applied: en.applied, total: en.total, hidden: en.hidden, shown: students.length },
    books: books,
    prefs: ewPrefRows_(),
    todayDone: done,
    defaultPin: ewIsDefaultPin_(t),
    version: EW.VERSION
  });
}

function ewWbPages(a) {
  a = a || {};
  ewAuth_(a);
  var bid = ewNorm_(a.bookId);
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var r = ewPagesOf_(bid);
  var book = null;
  var books = ewBooks_();
  for (var i = 0; i < books.length; i++) if (books[i].bookId === bid) book = books[i];
  if (!book) throw ewErr_('교재를 찾지 못했습니다: ' + bid, 'NO_BOOK');
  return ewOk_({ book: book, pages: r.pages, quick: r.quick, byPage: r.byPage, count: r.count });
}

function ewWbState(a) {
  a = a || {};
  ewAuth_(a);
  var sid = ewNorm_(a.studentId);
  var bid = ewNorm_(a.bookId);
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var st = ewStateOf_(sid, bid);
  return ewOk_({ studentId: sid, bookId: bid, pages: st.pages, rep: st.rep });
}

function ewWbSavePage(a) {
  a = a || {};
  var t = ewAuth_(a);
  var r = ewLock_(function () { return ewUpsertScore_(a); });
  var msg = ewPageLabel_(r.page) + ' 저장 완료 · '
    + (r.nos ? '틀린 문항 ' + r.nos.split(',').join(', ') + '번' : '틀린 문항 없음(완료)')
    + (r.total ? ' (' + r.nos.split(',').filter(function (x) { return x; }).length + '/' + r.total + ')' : '');
  return ewOk_({ page: r.page, at: r.at, state: r.state, nos: r.nos, rightNos: r.rightNos, total: r.total, teacher: t.name, message: msg });
}

function ewWbSavePagesBatch(a) {
  a = a || {};
  var t = ewAuth_(a);
  var list = a.pages;
  if (Object.prototype.toString.call(list) !== '[object Array]' || !list.length) {
    throw ewErr_('저장할 쪽이 없습니다.', 'NO_PAGES');
  }
  var saved = [];
  ewLock_(function () {
    for (var i = 0; i < list.length; i++) {
      var one = list[i] || {};
      one.studentId = one.studentId || a.studentId;
      one.studentName = one.studentName || a.studentName;
      one.bookId = one.bookId || a.bookId;
      one.bookTitle = one.bookTitle || a.bookTitle;
      one.date = one.date || a.date;
      one.teacher = t.name;
      saved.push(ewUpsertScore_(one));
    }
  });
  return ewOk_({ count: saved.length, saved: saved, message: saved.length + '쪽 저장 완료' });
}

function ewWbWrongAll(a) {
  a = a || {};
  ewAuth_(a);
  var sid = ewNorm_(a.studentId);
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var rows = ewScoreAll_(sid, null);
  var books = [], map = {}, i;
  for (i = 0; i < rows.length; i++) {
    var o = rows[i];
    var bid = ewNorm_(o.bookId) || '(교재없음)';
    var nos = ewNums_(o.nos), right = ewNums_(o.rightNos);
    if (!nos.length && !right.length) continue;
    if (!map[bid]) {
      map[bid] = { bookId: bid, title: ewNorm_(o.bookTitle) || bid, pages: [] };
      books.push(map[bid]);
    }
    map[bid].pages.push({
      page: String(parseInt(String(o.page).replace(/[^0-9]/g, ''), 10) || ''),
      nos: nos,
      rightNos: right,
      total: parseInt(String(o.total).replace(/[^0-9]/g, ''), 10) || (nos.length + right.length),
      state: ewNorm_(o.state),
      src: ewNorm_(o.src),
      date: ewDateStr_(o.date),
      at: ewAtStr_(o.at)
    });
  }
  for (i = 0; i < books.length; i++) {
    books[i].pages.sort(function (x, y) { return (parseInt(x.page, 10) || 0) - (parseInt(y.page, 10) || 0); });
  }
  return ewOk_({ studentId: sid, books: books, pageCount: books.reduce(function (n, b) { return n + b.pages.length; }, 0) });
}

function ewWbRetestSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var sid = ewNorm_(a.studentId);
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var bid = ewNorm_(a.bookId);
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var mode = ewNorm_(a.mode) || 'wrong';          /* wrong | right | both */
  if (mode !== 'right' && mode !== 'both') mode = 'wrong';
  var byPage = a.byPage || {};
  var pagesStr = ewNorm_(a.pages);
  var nos = ewNums_(a.nos);
  var byPageStr = ewByPageStr_(byPage);
  var count = 0;
  var keys = Object.keys(byPage);
  if (keys.length) {
    for (var i = 0; i < keys.length; i++) count += ewNums_(byPage[keys[i]]).length;
  } else if (nos.length) count = nos.length;
  if (!count) throw ewErr_('재출제할 문항을 하나 이상 골라 주세요.', 'NO_ITEMS');
  var rd = ewRead_(EW.SHEET_RETEST, EW_HDR.retest);
  var at = ewNow_();
  var id = 'ERT' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  var body = {
    at: at, date: ewDateStr_(a.date) || ewToday_(),
    studentId: sid, studentName: ewNorm_(a.studentName),
    bookId: bid, bookTitle: ewNorm_(a.bookTitle),
    mode: mode,
    includeRight: (mode === 'right' || mode === 'both' || a.includeRight === true || String(a.includeRight) === 'true') ? 'Y' : 'N',
    pages: pagesStr, nos: nos.join(','), byPage: byPageStr,
    count: count, teacher: t.name, note: ewNorm_(a.note)
  };
  rd.sh.appendRow(ewArr_(rd, body));
  var modeLabel = mode === 'right' ? '맞은 문항만' : (mode === 'both' ? '틀린+맞은 문항' : '틀린 문항만');
  return ewOk_({
    id: id, at: at, count: count, mode: mode, byPage: byPageStr,
    message: ewNorm_(a.studentName || sid) + ' · ' + ewNorm_(a.bookTitle || bid) + ' · ' + count + '문항 재출제 저장 (' + modeLabel + ')'
  });
}

function ewWbRetestList(a) {
  a = a || {};
  ewAuth_(a);
  var rd = ewRead_(EW.SHEET_RETEST, EW_HDR.retest);
  var sid = ewNorm_(a.studentId);
  var limit = parseInt(String(a.limit || 40), 10) || 40;
  var rows = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (sid && ewNorm_(o.studentId) !== sid) continue;
    rows.push({
      at: ewAtStr_(o.at), date: ewDateStr_(o.date),
      studentId: ewNorm_(o.studentId), student: ewNorm_(o.studentName),
      bookId: ewNorm_(o.bookId), book: ewNorm_(o.bookTitle),
      mode: ewNorm_(o.mode), includeRight: ewNorm_(o.includeRight),
      pages: ewNorm_(o.pages), nos: ewNorm_(o.nos), byPage: ewNorm_(o.byPage),
      count: parseInt(String(o.count).replace(/[^0-9]/g, ''), 10) || 0,
      teacher: ewNorm_(o.teacher), note: ewNorm_(o.note)
    });
  }
  rows.sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
  return ewOk_({ rows: rows.slice(0, limit), total: rows.length });
}

/* ═══════════════════════════════════════════════════════════════════
   ③ 코멘트 저장 통로 (v5.4) — ⑥ 단어시험 탭과 ③ 코멘트 탭이 같이 쓴다
   · 한 줄 = 학생 + 날짜(하루 한 줄). 같은 날 다시 저장하면 그 줄을 덮어쓴다.
   · ⑥ 단어시험의 「선생님 코멘트」도 이 통로(ewCommentUpsert_)로 들어와 같은 줄이 된다.
   · 안내문(메시지)은 이 시트에서 코멘트를 읽는다(ewCommentText_) — 어느 탭에서 썼든 같은 문구가 들어간다.
   ═══════════════════════════════════════════════════════════════════ */

/** 영어_코멘트에서 학생·날짜 줄을 찾는다 — { row(1부터), o } 또는 null */
function ewCommentFind_(rd, sid, date) {
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.studentId).toUpperCase() === String(sid).toUpperCase() && ewDateStr_(o.date) === date) {
      return { row: i + 2, o: o };
    }
  }
  return null;
}

/**
 * 코멘트 한 줄 저장(없으면 만들고, 있으면 덮어쓴다).
 * 돌려주는 값의 oldText 는 덮어쓰기 전 문구다 — 안내문의 코멘트 자리를 찾아 고칠 때 쓴다.
 */
function ewCommentUpsert_(sid, studentName, date, text, teacherName) {
  var rd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
  var hit = ewCommentFind_(rd, sid, date);
  var at = ewNow_();
  var body = {
    at: at, date: date, studentId: sid, studentName: studentName || '',
    bookId: hit ? ewNorm_(hit.o.bookId) : '', text: text, teacher: teacherName || '선생님'
  };
  if (hit) ewUpdate_(rd, hit.row, body);
  else rd.sh.appendRow(ewArr_(rd, body));
  return { at: at, created: !hit, oldText: hit ? String(hit.o.text == null ? '' : hit.o.text) : '' };
}

/** 영어_코멘트에서 학생·날짜 코멘트 문구만 읽는다(없거나 읽기 실패면 ''). */
function ewCommentText_(sid, date) {
  try {
    var rd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
    var hit = ewCommentFind_(rd, sid, date);
    return hit ? String(hit.o.text == null ? '' : hit.o.text).trim() : '';
  } catch (e) { return ''; }
}

/** 코멘트 한 줄 지우기 — 지운 문구를 돌려준다(안내문에서 그 문구를 빼는 데 쓴다). */
function ewCommentDelete_(sid, date) {
  var rd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
  var hit = ewCommentFind_(rd, sid, date);
  if (!hit) return null;
  var old = String(hit.o.text == null ? '' : hit.o.text);
  rd.sh.deleteRow(hit.row);
  return { oldText: old };
}

/**
 * 안내문 글에서 코멘트 자리만 바꾼다(다른 줄·다른 문구는 건드리지 않는다).
 *  ① 예전 문구가 따옴표 한 줄로 있으면 그 줄을 바꾸거나 지운다
 *  ② 아니면 예전 문구와 꼭 같은 글자가 있으면 마지막 것만 바꾼다(다른 앱이 만든 안내문 대비)
 *  ③ 지울 자리를 못 찾으면 그대로 둔다
 *  ④ 새 문구만 있고 예전 문구가 없을 때만 「감사합니다.」 앞에 한 줄 넣는다 —
 *     글에 이미 다른 코멘트(따옴표 한 줄)가 있으면 넣지 않는다(문구가 두 개로 겹치는 것을 막는다)
 */
function ewNoticeComment_(text, oldText, newText) {
  var s = String(text == null ? '' : text);
  var oldT = String(oldText == null ? '' : oldText).trim();
  var newT = String(newText == null ? '' : newText).trim();
  if (!s || oldT === newT) return s;
  var lines = s.split('\n');
  var i;
  if (oldT) {
    var qOld = '"' + oldT + '"';
    for (i = 0; i < lines.length; i++) {
      if (ewNorm_(lines[i]) === qOld) {
        if (newT) { lines[i] = '"' + newT + '"'; }
        else {
          lines.splice(i, 1);
          if (i < lines.length && ewNorm_(lines[i]) === '') lines.splice(i, 1);
        }
        return lines.join('\n');
      }
    }
    if (s.indexOf(oldT) >= 0) {
      if (newT) {
        var at2 = s.lastIndexOf(oldT);
        return s.slice(0, at2) + newT + s.slice(at2 + oldT.length);
      }
      var at3 = s.lastIndexOf(oldT);
      return s.slice(0, at3) + s.slice(at3 + oldT.length);
    }
    return s;                     /* 예전 문구 자리를 못 찾았다 — 그대로 둔다(겹쳐 넣지 않는다) */
  }
  if (!newT) return s;
  if (s.indexOf(newT) >= 0) return s;   /* 이미 같은 문구가 들어 있다 */
  /* 다른 코멘트 자리(따옴표 한 줄)가 이미 있으면 새로 넣지 않는다 */
  for (i = 0; i < lines.length; i++) {
    var ln = ewNorm_(lines[i]);
    if (ln.length > 2 && ln.charAt(0) === '"' && ln.charAt(ln.length - 1) === '"') return s;
  }
  var at = -1;
  for (i = lines.length - 1; i >= 0; i--) {
    if (/^감사합니다\.?$/.test(ewNorm_(lines[i]))) { at = i; break; }
  }
  if (at >= 0) {
    lines.splice(at, 0, '"' + newT + '"', '');
    return lines.join('\n');
  }
  return s + '\n\n"' + newT + '"';
}

/**
 * 그 학생·날짜의 안내( WINNERS_원장일괄안내 ) 한 줄에서 코멘트 자리를 맞춘다.
 * · 안내 줄이 없으면 아무것도 하지 않는다(코멘트만 남는다 — 다음 단어시험 저장 때 안내문에 들어간다)
 * · 상태가 승인완료·발송제외면 안내문은 그대로 두고 원본자동안내문만 고친다(기존 단어시험 규칙과 같다)
 * 돌려주는 값: { touched, approved, note } — note 는 화면에 그대로 보여 줄 한 마디
 */
function ewCommentNoticeSync_(sid, date, oldText, newText, teacherName) {
  var out = { touched: false, approved: false, note: '' };
  try {
    var ss = ewSs_();
    var sh = ss.getSheetByName(EW.SHEET_NOTICE) || ss.getSheetByName(EW.SHEET_NOTICE2);
    if (!sh) { out.note = '안내 시트를 찾지 못해 안내문은 그대로 두었습니다.'; return out; }
    var rd = ewRead_(sh.getName(), EW_NOTICE_HEAD);
    var hit = -1, base = null;
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o['학생ID']).toUpperCase() !== String(sid).toUpperCase()) continue;
      if (ewDateStr_(o['학습일']) !== date) continue;
      hit = i + 2; base = o;
    }
    if (hit < 0) {
      out.note = '그 날 안내문이 아직 없어 코멘트만 저장했습니다(단어시험을 저장할 때 안내문에 들어갑니다).';
      return out;
    }
    var was = ewNorm_(base['상태']);
    var approved = was === '승인완료' || was === '발송제외';
    var autoOld = String(base['원본자동안내문'] == null ? '' : base['원본자동안내문']);
    var draftOld = String(base['안내문'] == null ? '' : base['안내문']);
    var autoNew = ewNoticeComment_(autoOld || draftOld, oldText, newText);
    var draftNew = approved ? draftOld : ewNoticeComment_(draftOld, oldText, newText);
    /* 바뀐 것이 없으면 그 줄을 건드리지 않는다(이미 승인된 안내문의 수정시각을 흔들지 않게) */
    if (autoOld === autoNew && draftOld === draftNew) { out.note = ''; return out; }
    /* 새 문구를 넣을 자리를 못 찾았으면 안내문은 건드리지 않는다(코멘트 시트에만 남긴다) */
    var want = String(newText == null ? '' : newText).trim();
    if (want && autoNew.indexOf(want) < 0 && draftNew.indexOf(want) < 0) {
      out.note = '안내문에서 코멘트 자리를 찾지 못해 안내문은 그대로 두었습니다 — ⑥ 단어시험에서 그 날 점수를 다시 저장하면 안내문이 새로 만들어집니다.';
      return out;
    }
    if (!want && autoOld === autoNew && draftOld === draftNew) {
      out.note = '안내문에는 그 코멘트가 없어 손대지 않았습니다.';
      return out;
    }
    var at = ewNow_();
    var row = {
      '학생ID': ewNorm_(base['학생ID']), '학습일': ewDateStr_(base['학습일']), '학생명': ewNorm_(base['학생명']),
      '안내문': draftNew, '상태': was, '최종수정시각': at, '수정자': teacherName || '자동',
      '승인시각': ewNorm_(base['승인시각']), '승인자': ewNorm_(base['승인자']),
      '원본자동안내문': autoNew, '초안기준해시': ewVocabHash_(autoNew), '검증버전': ewNorm_(base['검증버전']) || 'elem-notice-v1',
      '알자발송상태': ewNorm_(base['알자발송상태']) || '대기',
      '알자전송일시': ewNorm_(base['알자전송일시']), '알자발송메모': ewNorm_(base['알자발송메모'])
    };
    ewUpdate_(rd, hit, row);
    out.touched = true; out.approved = approved;
    out.note = approved
      ? '그 날 안내문이 ' + was + ' 상태라 안내문은 그대로 두고 원본자동안내문만 맞췄습니다.'
      : '그 날 안내문(승인대기)에도 코멘트를 맞춰 넣었습니다.';
    return out;
  } catch (e) {
    out.note = '안내문 반영은 건너뛰었습니다(' + String((e && e.message) || e) + ').';
    return out;
  }
}

/* ── v5.4 · 1회용: 예전에 안내문에만 남아 있는 코멘트를 영어_코멘트로 옮긴다 ─────────
   · v5.4 전에는 단어시험 코멘트가 안내문 글에만 들어가고 코멘트 시트에는 남지 않았다.
     그래서 ③ 코멘트·⑥ 칸에서 지난 날짜를 보면 그 문구가 보이지 않는다.
   · 안내문에서 따옴표 한 줄("...")을 코멘트로 보고, 그 학생·날짜 줄이 아직 없을 때만 넣는다.
   · ewBackfillCommentsFromNotice()       = 미리보기(아무것도 쓰지 않는다)
   · ewBackfillCommentsFromNoticeApply()  = 실제로 넣는다(한 번만)
   두 함수는 HTTP 로 열지 않는다(EW_API 에 없음) — 편집기에서 직접 실행한다. */
function ewNoticeQuote_(text) {
  var lines = String(text == null ? '' : text).split('\n');
  for (var i = lines.length - 1; i >= 0; i--) {
    var ln = ewNorm_(lines[i]);
    if (ln.length > 2 && ln.charAt(0) === '"' && ln.charAt(ln.length - 1) === '"') return ln.slice(1, -1);
  }
  return '';
}

function ewBackfillComments_(apply) {
  var sh = ewSs_().getSheetByName(EW.SHEET_NOTICE) || ewSs_().getSheetByName(EW.SHEET_NOTICE2);
  if (!sh) return { ok: false, error: '안내 시트를 찾지 못했습니다.' };
  var rd = ewRead_(sh.getName(), EW_NOTICE_HEAD);
  var have = {}, crd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
  for (var c = 0; c < crd.rows.length; c++) {
    var co = ewRow_(crd, crd.rows[c]);
    have[ewNorm_(co.studentId).toUpperCase() + '|' + ewDateStr_(co.date)] = true;
  }
  var found = [], skipped = 0;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var sid = ewNorm_(o['학생ID']).toUpperCase();
    var date = ewDateStr_(o['학습일']);
    if (!sid || !date) continue;
    var text = String(o['원본자동안내문'] || o['안내문'] || '');
    var cm = ewNoticeQuote_(text);
    if (!cm) continue;
    if (have[sid + '|' + date]) { skipped++; continue; }
    found.push({ studentId: sid, studentName: ewNorm_(o['학생명']), date: date,
                 text: cm, state: ewNorm_(o['상태']) });
  }
  if (apply) {
    for (var k = 0; k < found.length; k++) {
      ewCommentUpsert_(found[k].studentId, found[k].studentName, found[k].date, found[k].text, '안내문에서 옮김');
    }
  }
  return {
    ok: true, apply: !!apply, count: found.length, skipped: skipped,
    message: (apply ? '영어_코멘트로 옮겼습니다 ' : '옮길 수 있습니다 ') + found.length
      + '건 · 이미 코멘트가 있어 건너뜀 ' + skipped + '건',
    rows: found.slice(0, 200)
  };
}

function ewBackfillCommentsFromNotice() { return ewBackfillComments_(false); }
function ewBackfillCommentsFromNoticeApply() { return ewBackfillComments_(true); }

function ewWbCommentSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var text = ewNorm_(a.text);
  if (!text) throw ewErr_('코멘트를 적어 주세요.', 'NO_TEXT');
  var date = ewDateStr_(a.date) || ewToday_();
  /* 같은 학생·같은 날 코멘트는 덮어쓴다(하루 한 줄). */
  var up = ewCommentUpsert_(sid, ewNorm_(a.studentName), date, text, t.name);
  /* 그 날 안내문(메시지)의 코멘트 자리도 같은 문구로 맞춘다 */
  var nt = ewCommentNoticeSync_(sid, date, up.oldText, text, t.name);
  return ewOk_({
    message: ewNorm_(a.studentName || sid) + ' · ' + date + ' 코멘트 저장'
      + (nt.touched ? ' · 안내문 반영' : '') + (nt.note ? ' — ' + nt.note : ''),
    at: up.at, date: date, text: text, created: up.created,
    notice: nt, note: nt.note
  });
}

function ewWbCommentList(a) {
  a = a || {};
  ewAuth_(a);
  var rd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var want = ewDateStr_(a.date);
  var limit = parseInt(String(a.limit || 40), 10) || 40;
  var rows = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (sid && ewNorm_(o.studentId).toUpperCase() !== sid) continue;
    if (want && ewDateStr_(o.date) !== want) continue;
    rows.push({
      at: ewAtStr_(o.at), date: ewDateStr_(o.date), studentId: ewNorm_(o.studentId).toUpperCase(),
      student: ewNorm_(o.studentName), bookId: ewNorm_(o.bookId),
      text: String(o.text == null ? '' : o.text), teacher: ewNorm_(o.teacher)
    });
  }
  rows.sort(function (x, y) { return String(y.date + ' ' + y.at).localeCompare(String(x.date + ' ' + x.at)); });
  return ewOk_({ rows: rows.slice(0, limit), total: rows.length });
}

/* ── v5.10 숙제 배정 도우미 — 교재(book) / 단어(word) 두 유형, 완료(doneRef) ── */

/** Day 목록 정리 — 배열 또는 'Day 1, Day 2' 문자열 → ['Day 1','Day 2'] */
function ewHwDaysOf_(v) {
  var out = [], seen = {};
  var arr = Object.prototype.toString.call(v) === '[object Array]' ? v : String(v == null ? '' : v).split(/[,;]+/);
  for (var i = 0; i < arr.length; i++) {
    var d = ewNorm_(arr[i]);
    if (!d || seen[d]) continue;
    seen[d] = 1; out.push(d);
  }
  return out;
}

/** 숙제 유형 — 비어 있으면(기존 행) book */
function ewHwKind_(o) {
  var k = ewNorm_(o && o.kind).toLowerCase();
  return (k === 'word' || k === '단어' || k === 'wordhw') ? 'word' : 'book';
}

/** doneRef 문자열 '10:SG-..;11:SG-..' (교재 쪽) · 'Day 1:HW-..' (단어 Day) → 객체 */
function ewHwRefParse_(s) {
  var out = {};
  var parts = String(s == null ? '' : s).split(/[;\n]+/);
  for (var i = 0; i < parts.length; i++) {
    var x = String(parts[i] || '').trim();
    if (!x) continue;
    var at = x.indexOf(':');
    if (at < 0) continue;
    var k = ewNorm_(x.slice(0, at)), v = ewNorm_(x.slice(at + 1));
    if (k && v) out[k] = v;
  }
  return out;
}

function ewHwRefStr_(ref) {
  var ks = Object.keys(ref || {});
  ks.sort();
  var out = [];
  for (var i = 0; i < ks.length; i++) out.push(ks[i] + ':' + ref[ks[i]]);
  return out.join(';');
}

/** 교재 숙제 from~to 범위 안에 실제로 있는 쪽 번호 목록(오름차순). 범위가 없으면 [] */
function ewHwBookNeedPages_(bookId, from, to) {
  var f = parseInt(String(from == null ? '' : from).replace(/[^0-9]/g, ''), 10);
  var t = parseInt(String(to == null ? '' : to).replace(/[^0-9]/g, ''), 10);
  if (!f && !t) return [];
  if (!t) t = f;
  if (!f) f = t;
  if (f > t) { var x = f; f = t; t = x; }
  var r;
  try { r = ewPagesOf_(bookId); } catch (e) { return []; }
  var seen = {}, out = [];
  for (var i = 0; i < r.pages.length; i++) {
    var pn = parseInt(String(r.pages[i].page).replace(/[^0-9]/g, ''), 10);
    if (pn >= f && pn <= t && !seen[String(pn)]) { seen[String(pn)] = 1; out.push(String(pn)); }
  }
  out.sort(function (a, b) { return Number(a) - Number(b); });
  return out;
}

/** 숙제배정 한 줄 → 화면·API 용(진행 상태 포함). 정답 데이터 없음. */
function ewHwOut_(o) {
  var kind = ewHwKind_(o);
  var ref = ewHwRefParse_(o.doneRef);
  var out = {
    at: ewAtStr_(o.at), studentId: ewNorm_(o.studentId), student: ewNorm_(o.studentName),
    kind: kind, due: ewDateTimeStr_(o.due), memo: ewNorm_(o.memo), teacher: ewNorm_(o.teacher),
    done: !!ewNorm_(o.doneAt), doneAt: ewAtStr_(o.doneAt), doneBy: ewNorm_(o.doneBy)
  };
  if (kind === 'word') {
    out.vocabId = ewNorm_(o.vocabId);
    out.vocabTitle = ewNorm_(o.vocabTitle) || out.vocabId;
    out.days = ewHwDaysOf_(o.days);
    out.totalDays = out.days.length;
    out.doneDays = out.days.filter(function (d) { return !!ref[d]; });
    out.remainingDays = out.days.filter(function (d) { return !ref[d]; });
    if (!out.done && out.totalDays > 0 && out.doneDays.length >= out.totalDays) out.done = true;
    out.bookId = ''; out.book = ''; out.unit = ''; out.from = ''; out.to = ''; out.nos = '';
    out.donePages = []; out.totalPages = 0; out.remainingPages = [];
  } else {
    out.bookId = ewNorm_(o.bookId);
    out.book = ewNorm_(o.bookTitle) || out.bookId;
    out.unit = ewNorm_(o.unit); out.from = ewNorm_(o.from); out.to = ewNorm_(o.to); out.nos = ewNorm_(o.nos);
    var need = ewHwBookNeedPages_(out.bookId, out.from, out.to);
    out.totalPages = need.length || 1;
    out.donePages = need.length ? need.filter(function (p) { return !!ref[p]; }) : Object.keys(ref);
    out.remainingPages = need.length ? need.filter(function (p) { return !ref[p]; }) : [];
    if (need.length && out.donePages.length >= need.length) out.done = true;
    if (!need.length && out.donePages.length) out.done = true;
    out.vocabId = ''; out.vocabTitle = ''; out.days = []; out.doneDays = []; out.remainingDays = []; out.totalDays = 0;
  }
  return out;
}

/** 한 학생의 숙제 배정 목록(미완료 먼저 → 최신 배정 순) */
function ewHwRowsFor_(sid) {
  var sidU = ewNorm_(sid).toUpperCase();
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (e0) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var out = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.studentId).toUpperCase() !== sidU) continue;
    if (!ewNorm_(o.at)) continue;
    out.push(ewHwOut_(o));
  }
  out.sort(function (x, y) {
    if (x.done !== y.done) return x.done ? 1 : -1;
    return String(y.at).localeCompare(String(x.at));
  });
  return out;
}

/** 교재 사진 채점이 끝나면 — 그 학생의 교재 숙제 배정 중 이 교재·쪽 범위에 맞는 줄에 제출 표시 */
function ewHwMarkBook_(sid, bookId, page, photoId) {
  var sidU = ewNorm_(sid).toUpperCase(), bid = ewNorm_(bookId);
  var pg = String(parseInt(String(page == null ? '' : page).replace(/[^0-9]/g, ''), 10) || '');
  if (!sidU || !bid || !pg) return [];
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (e0) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var out = [];
  ewLock_(function () {
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.studentId).toUpperCase() !== sidU) continue;
      if (ewHwKind_(o) !== 'book') continue;
      if (ewNorm_(o.bookId) !== bid) continue;
      var f = parseInt(String(ewNorm_(o.from)).replace(/[^0-9]/g, ''), 10) || 0;
      var t = parseInt(String(ewNorm_(o.to)).replace(/[^0-9]/g, ''), 10) || 0;
      if (f || t) {
        if (!f) f = t;
        if (!t) t = f;
        if (f > t) { var x = f; f = t; t = x; }
        var pgN = parseInt(pg, 10);
        if (pgN < f || pgN > t) continue;
      }
      var ref = ewHwRefParse_(o.doneRef);
      if (!ref[pg]) ref[pg] = photoId || '1';
      var need = ewHwBookNeedPages_(bid, o.from, o.to);
      var complete = need.length ? need.every(function (p) { return !!ref[p]; }) : Object.keys(ref).length > 0;
      var one = {};
      for (var key in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, key)) one[key] = o[key];
      one.doneRef = ewHwRefStr_(ref);
      if (complete && !ewNorm_(o.doneAt)) { one.doneAt = ewNow_(); one.doneBy = EW.SG_SRC; }
      ewUpdate_(rd, i + 2, one);
      var res = ewHwOut_(one);
      out.push({ at: res.at, kind: 'book', done: res.done, donePages: res.donePages, totalPages: res.totalPages, remainingPages: res.remainingPages });
    }
  });
  return out;
}

/** 단어숙제 제출 — 그 학생의 단어 숙제 배정 중 단어장·Day 가 맞는 줄에 제출한 Day 표시 */
function ewHwMarkWord_(sid, vocabId, days, submitId) {
  var sidU = ewNorm_(sid).toUpperCase(), vid = ewNorm_(vocabId);
  var subDays = ewHwDaysOf_(days);
  if (!sidU || !vid || !subDays.length) return [];
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (e0) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var out = [];
  ewLock_(function () {
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.studentId).toUpperCase() !== sidU) continue;
      if (ewHwKind_(o) !== 'word') continue;
      if (ewNorm_(o.vocabId) !== vid) continue;
      var assigned = ewHwDaysOf_(o.days);
      var hit = subDays.filter(function (d) { return assigned.indexOf(d) >= 0; });
      if (!hit.length) continue;
      var ref = ewHwRefParse_(o.doneRef);
      for (var h = 0; h < hit.length; h++) if (!ref[hit[h]]) ref[hit[h]] = submitId || '1';
      var complete = assigned.length ? assigned.every(function (d) { return !!ref[d]; }) : Object.keys(ref).length > 0;
      var one = {};
      for (var key in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, key)) one[key] = o[key];
      one.doneRef = ewHwRefStr_(ref);
      if (complete && !ewNorm_(o.doneAt)) { one.doneAt = ewNow_(); one.doneBy = '단어숙제'; }
      ewUpdate_(rd, i + 2, one);
      var res = ewHwOut_(one);
      out.push({ at: res.at, kind: 'word', done: res.done, doneDays: res.doneDays, totalDays: res.totalDays, remainingDays: res.remainingDays });
    }
  });
  return out;
}

function ewWbAssignSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (eH0) { }
  var ids = a.studentIds;
  if (Object.prototype.toString.call(ids) !== '[object Array]' || !ids.length) {
    throw ewErr_('배정할 학생을 골라 주세요.', 'NO_STUDENT');
  }
  var kind = (ewNorm_(a.kind).toLowerCase() === 'word' || ewNorm_(a.kind) === '단어') ? 'word' : 'book';
  var bid = '', vocabId = '', vocabTitle = '', days = [], customVocab = false;
  if (kind === 'word') {
    vocabId = ewNorm_(a.vocabId);
    days = ewHwDaysOf_(a.days);
    if (!days.length) throw ewErr_('단어 숙제 Day 를 하나 이상 골라 주세요.', 'NO_DAYS');
    var vdata = ewVocabBooks_(), vhit = null;
    for (var vb = 0; vb < vdata.books.length; vb++) if (vdata.books[vb].vocabId === vocabId) vhit = vdata.books[vb];
    if (vhit) {
      vocabTitle = ewNorm_(a.vocabTitle) || vhit.title || vocabId;
    } else {
      /* v5.15 — 단어장 DB 에 없는 교재 직접 입력: 교재명이 있으면 통과(사진 내 단어 기준 범용 검수) */
      vocabTitle = ewNorm_(a.vocabTitle);
      if (!vocabTitle) {
        if (!vocabId) throw ewErr_('단어장을 골라 주세요.', 'NO_VOCAB');
        throw ewErr_('단어장을 찾지 못했습니다: ' + vocabId, 'NO_VOCAB');
      }
      if (!vocabId) vocabId = ewHwCustomId_(vocabTitle);
      customVocab = true;
    }
  } else {
    bid = ewNorm_(a.bookId);
    if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  }
  var all = ewStudents_(), byId = {};
  for (var i = 0; i < all.length; i++) byId[all[i].id] = all[i];
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var at = ewNow_();
  var n = 0;
  for (var j = 0; j < ids.length; j++) {
    var sid = ewNorm_(ids[j]).toUpperCase();
    if (!sid) continue;
    var stu = byId[sid];
    var body = {
      at: at, studentId: sid,
      studentName: stu ? stu.name : ewNorm_(a.studentName),
      bookId: bid, bookTitle: kind === 'book' ? ewNorm_(a.bookTitle) : '',
      unit: kind === 'book' ? ewNorm_(a.unit) : '',
      from: kind === 'book' ? ewNorm_(a.from) : '', to: kind === 'book' ? ewNorm_(a.to) : '',
      nos: kind === 'book' ? ewNums_(a.nos).join(',') : '',
      due: ewDateTimeStr_(a.due), memo: ewNorm_(a.memo), teacher: t.name,
      kind: kind,
      vocabId: kind === 'word' ? vocabId : '',
      vocabTitle: kind === 'word' ? vocabTitle : '',
      days: kind === 'word' ? days.join(', ') : '',
      doneAt: '', doneRef: '', doneBy: ''
    };
    rd.sh.appendRow(ewArr_(rd, body));
    n++;
  }
  if (!n) throw ewErr_('배정할 학생을 골라 주세요.', 'NO_STUDENT');
  var label = kind === 'word'
    ? (vocabTitle + ' ' + days.join(', '))
    : ((ewNorm_(a.bookTitle) || bid) + ' ' + ((ewNorm_(a.from) || '') + (ewNorm_(a.to) ? '~' + ewNorm_(a.to) : '') + 'p'));
  return ewOk_({ count: n, at: at, kind: kind, vocabId: vocabId, customVocab: customVocab,
                 message: n + '명 숙제 배정 저장 · ' + label
                   + (customVocab ? ' (단어장 DB 미등록 교재 — 사진 내 단어 기준으로 검수됩니다)' : '') });
}

function ewWbAssignList(a) {
  a = a || {};
  ewAuth_(a);
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (eH1) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var limit = parseInt(String(a.limit || 40), 10) || 40;
  var rows = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.at)) continue;
    if (sid && ewNorm_(o.studentId).toUpperCase() !== sid) continue;
    rows.push(ewHwOut_(o));
  }
  rows.sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
  return ewOk_({ rows: rows.slice(0, limit), total: rows.length, version: EW.VERSION });
}

/* ── v5.15 — 「🚨 숙제 안 한 학생(미제출)」 — 교사 확인 화면 맨 위 ───────── */

/** yyyy-MM-dd 두 날짜의 날수 차(b - a). 계산할 수 없으면 null */
function ewDateDiff_(a, b) {
  function toUTC(s) {
    var m = String(s == null ? '' : s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return NaN;
    return Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  }
  var x = toUTC(a), y = toUTC(b);
  if (isNaN(x) || isNaN(y)) return null;
  return Math.round((y - x) / 86400000);
}

/** 완료되지 않은 영어_숙제배정 줄들 → 미제출 목록(상태·정렬·필터). 순수 함수라 테스트용으로도 쓴다.
 *  status: overdue(마감 지남) · today(오늘) · upcoming(예정) · none(기한 없음)
 *  scope(기본 urgent) = overdue + today + none / all · overdue · today · upcoming · none */
function ewHwUnsubBuild_(rawRows, stuMap, today, opt) {
  opt = opt || {};
  stuMap = stuMap || {};
  var out = [];
  for (var i = 0; i < rawRows.length; i++) {
    var o = rawRows[i] || {};
    if (!ewNorm_(o.at)) continue;
    var h = ewHwOut_(o);
    if (h.done) continue;
    var due = ewDateTimeStr_(o.due);
    var dueDate = due ? String(due).slice(0, 10) : '';
    var status = 'none', dday = null;
    if (dueDate) {
      var dd = ewDateDiff_(today, dueDate);
      dday = dd;
      if (dd === null) status = 'none';
      else if (dd < 0) status = 'overdue';
      else if (dd === 0) status = 'today';
      else status = 'upcoming';
    }
    var st = stuMap[ewNorm_(h.studentId).toUpperCase()] || {};
    var bookRange = '';
    if (h.kind !== 'word') {
      var bits = [];
      if (h.unit) bits.push(h.unit);
      if (h.from || h.to) bits.push(String(h.from || h.to) + (h.to && h.to !== h.from ? '~' + h.to : '') + '쪽');
      bookRange = bits.join(' · ');
    }
    out.push({
      at: h.at, studentId: h.studentId, student: h.student || ewNorm_(o.studentName),
      grade: ewNorm_(st.grade), cls: ewNorm_(st.cls),
      kind: h.kind,
      title: h.kind === 'word' ? (h.vocabTitle || h.vocabId) : (h.book || h.bookId),
      range: h.kind === 'word' ? (h.remainingDays || []).join(', ') : bookRange,
      days: h.days || [], doneDays: h.doneDays || [], remainingDays: h.remainingDays || [],
      donePages: h.donePages || [], remainingPages: h.remainingPages || [],
      totalDays: h.totalDays || 0, totalPages: h.totalPages || 0,
      due: due, dueDate: dueDate, status: status, dday: dday,
      statusText: status === 'overdue' ? '마감 지남' : (status === 'today' ? '오늘 마감' : (status === 'upcoming' ? '마감 예정' : '기한 없음')),
      memo: h.memo || '', teacher: h.teacher || ''
    });
  }
  var scope = ewNorm_(opt.scope || 'urgent').toLowerCase() || 'urgent';
  var sid = ewNorm_(opt.studentId).toUpperCase();
  var rows = [];
  for (var r = 0; r < out.length; r++) {
    var row = out[r];
    if (sid && String(row.studentId).toUpperCase() !== sid) continue;
    if (scope === 'all') { rows.push(row); continue; }
    if (scope === 'urgent') { if (row.status !== 'upcoming') rows.push(row); continue; }
    if (row.status === scope) rows.push(row);
  }
  var rank = { overdue: 0, today: 1, none: 2, upcoming: 3 };
  rows.sort(function (x, y) {
    var rx = rank[x.status] == null ? 9 : rank[x.status], ry = rank[y.status] == null ? 9 : rank[y.status];
    if (rx !== ry) return rx - ry;
    if (x.dueDate && y.dueDate && x.dueDate !== y.dueDate) return x.dueDate < y.dueDate ? -1 : 1;
    if (x.dueDate && !y.dueDate) return -1;
    if (!x.dueDate && y.dueDate) return 1;
    if (String(x.student) !== String(y.student)) return String(x.student).localeCompare(String(y.student));
    return String(x.at).localeCompare(String(y.at));
  });
  var counts = { overdue: 0, today: 0, upcoming: 0, none: 0 };
  for (var c = 0; c < out.length; c++) { if (counts[out[c].status] != null) counts[out[c].status]++; }
  var stuSeen = {}, stuN = 0;
  for (var q = 0; q < rows.length; q++) {
    var sk = String(rows[q].studentId).toUpperCase();
    if (!stuSeen[sk]) { stuSeen[sk] = 1; stuN++; }
  }
  return { rows: rows, count: rows.length, total: out.length, studentCount: stuN,
           counts: counts, urgent: counts.overdue + counts.today + counts.none, today: today, scope: scope };
}

/** 교사 확인 화면 — 숙제 안 한 학생(미제출). 입력: { pin, scope?, studentId? } */
function ewWbHwUnsubmitted(a) {
  a = a || {};
  ewAuth_(a);
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (e0) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  var list = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.at)) continue;
    list.push(o);
  }
  var stuMap = {};
  try {
    var all = ewStudents_();
    for (var s = 0; s < all.length; s++) stuMap[ewNorm_(all[s].id).toUpperCase()] = all[s];
  } catch (eS) { }
  var built = ewHwUnsubBuild_(list, stuMap, ewToday_(), { scope: a.scope, studentId: a.studentId });
  return ewOk_({
    rows: built.rows, count: built.count, total: built.total, studentCount: built.studentCount,
    counts: built.counts, urgent: built.urgent, today: built.today, scope: built.scope, version: EW.VERSION
  });
}

function ewWbAnswers(a) {
  a = a || {};
  ewAuth_(a);
  var bid = ewNorm_(a.bookId);
  if (!bid) {
    var books = ewBooks_();
    return ewOk_({ books: books.map(function (b) { return { bookId: b.bookId, title: b.title, grade: b.grade, pages: b.pages }; }) });
  }
  var r = ewPagesOf_(bid);
  var book = null;
  var list = ewBooks_();
  for (var i = 0; i < list.length; i++) if (list[i].bookId === bid) book = list[i];
  var pages = [];
  var haeMap = ewHaeseokMap_(bid);
  var keys = Object.keys(r.byPage).sort(function (x, y) { return (parseInt(x, 10) || 0) - (parseInt(y, 10) || 0); });
  for (var k = 0; k < keys.length; k++) {
    var pg = keys[k];
    var rec = r.byPage[pg];
    var nos = [];
    for (var p = 0; p < r.pages.length; p++) {
      if (r.pages[p].page === pg) nos = nos.concat(r.pages[p].nos);
    }
    var uniq = [];
    for (var n = 0; n < nos.length; n++) if (uniq.indexOf(nos[n]) < 0) uniq.push(nos[n]);
    uniq.sort(function (x, y) { return x - y; });
    pages.push({
      page: pg, label: ewPageLabel_(pg), unit: rec.unit || '',
      nos: uniq,
      answers: rec.answers || {},
      hae: (function () {
        var o = {};
        for (var z = 0; z < uniq.length; z++) {
          var hv = haeMap[String(uniq[z])];
          if (hv) o[String(uniq[z])] = hv;
        }
        return o;
      })(),
      answerKeys: rec.answerKeys || {},
      answerKeyImages: rec.answerKeyImages || [],
      answerImage: rec.answerImage || ''
    });
  }
  return ewOk_({ book: book || { bookId: bid, title: bid, pages: 0 }, pages: pages, quick: r.quick, count: pages.length });
}

/**
 * 정답이 비었거나 문장이 중간에서 끊긴 문항인지 (관리자 점검 목록용).
 *  · none      : 정답 없음
 *  · truncated : 잘린 정답 — ① 빈칸(밑줄)이 지워져 마침표 앞이 띄어진 모양("My dad sometimes .")
 *                              ② 답지에 완전한 문장이 있는데 그 내용이 정답에 없음(문장이 잘림)
 *                              ③ 세 단어 이하 조각이 마침표로 끝남("We.")
 *  · suspect   : 확인 권장 — 문장부호 없이 기능어(the, to, of …)로 끝남
 */
function ewAnsFlags_(val, keyVal) {
  var v = ewNorm_(val);
  var k = ewNorm_(keyVal);
  var out = [];
  if (!v) { out.push('none'); return out; }
  var norm = function (s0) {
    return String(s0).toLowerCase().replace(/[()\[\]\u201c\u201d\u2018\u2019"']/g, '').replace(/\s+/g, ' ').trim();
  };
  var nv = norm(v), nk = norm(k);
  if (/[\s,;:]\s*\.$/.test(v)) { out.push('truncated'); return out; }
  if (nv.split(' ').length <= 3 && /\.$/.test(v)) { out.push('truncated'); return out; }
  if (nk && nv.split(' ').length < 6 && nk.split(' ').length >= 2) {
    var head = nk.split(' ').slice(0, 3).join(' ');
    var hit = false;
    try { hit = new RegExp('\\b' + head.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(nv); } catch (e) { hit = true; }
    if (!hit) { out.push('truncated'); return out; }
  }
  if (!/[.!?\u2026"\u201d\u2019)\]]\s*$/.test(v)
      && /\b(the|a|an|to|of|in|on|for|with|and|or|that|this|his|her|their|my|your|our|its|is|are|was|were|be|done|do|does|did|have|has|had|will|would|can|could|should|may|might|must|not|very|so|as|at|by|from|about|into|over|under|between|sometimes|many)\s*$/.test(v)) {
    out.push('suspect');
  }
  return out;
}

/** 관리자용 정답 데이터 점검 — 교재 한 권의 정답 없음·잘린 정답·그림 없는 쪽을 모은다.
 *  그림은 answerImage(본책 쪽 그림)와 answerKeyImages(정답지 크롭)를 모두 본다 — 둘 중 하나라도 있으면 있는 쪽이다.
 *  (v4.1.1: answerImage 만 보던 탓에 정답지 크롭만 있는 『천일문 기본』 68쪽까지 「답지 그림 없음」으로 세던 것을 고침) */
function ewWbAnsAudit(a) {
  a = a || {};
  ewAuth_(a);
  var bid = ewNorm_(a.bookId);
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var r = ewPagesOf_(bid);
  var counts = { none: 0, truncated: 0, suspect: 0, noimg: 0 };
  var rows = [], noImg = [], total = 0, seen = {};
  for (var i = 0; i < r.pages.length; i++) {
    var p = r.pages[i];
    var bp = r.byPage[p.page] || { answers: {}, answerKeys: {} };
    var keys = bp.answerKeys || {};
    if (!p.answerImage && !(p.answerKeyImages || []).length && noImg.indexOf(p.page) < 0) noImg.push(p.page);
    for (var j = 0; j < p.nos.length; j++) {
      var no = p.nos[j];
      var sk = p.page + '|' + no;
      if (seen[sk]) continue;
      seen[sk] = 1;
      total++;
      var val = (bp.answers || {})[String(no)] || '';
      var key = keys[String(no)] || '';
      var f = ewAnsFlags_(val, key);
      for (var k = 0; k < f.length; k++) if (counts[f[k]] != null) counts[f[k]]++;
      if (f.length) rows.push({ page: p.page, no: no, value: val, key: key, flags: f, rowKey: p.rowKey });
    }
  }
  counts.noimg = noImg.length;
  var book = { bookId: bid, title: bid };
  var books = ewBooks_();
  for (var b = 0; b < books.length; b++) if (books[b].bookId === bid) book = books[b];
  return ewOk_({
    bookId: bid, book: book, items: total, counts: counts, rows: rows, noImagePages: noImg,
    message: '정답 없음 ' + counts.none + ' · 잘린 정답 ' + counts.truncated + ' · 확인 권장 ' + counts.suspect
      + ' · 답지 그림 없음 ' + counts.noimg + '쪽'
  });
}

/**
 * 최근 기록 지우기(테스트 데이터 정리용).
 *  kind: comment | assign | retest  → 이 앱의 영어 전용 시트에서 그 줄만 지운다.
 *        vocab  → 원장( WINNERS_시험지QR원장 )과 안내( WINNERS_원장일괄안내 )에서 지운다.
 *                 단, 학부모 안내가 승인완료·발송된 줄은 지우지 않는다(원장 전용).
 */
function ewWbRowDel(a) {
  a = a || {};
  var t = ewAuth_(a);
  var kind = ewNorm_(a.kind);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var i, o, n = 0;
  if (kind === 'comment') {
    var date = ewDateStr_(a.date) || ewDateStr_(a.at);
    if (!sid || !date) throw ewErr_('어떤 코멘트인지 알 수 없습니다.', 'NO_KEY');
    var rc = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
    var oldCmt = '';
    for (i = rc.rows.length - 1; i >= 0; i--) {
      o = ewRow_(rc, rc.rows[i]);
      if (ewNorm_(o.studentId).toUpperCase() === sid && ewDateStr_(o.date) === date) {
        oldCmt = String(o.text == null ? '' : o.text);
        rc.sh.deleteRow(i + 2); n++;
      }
    }
    /* v5.4 — 그 날 안내문(초안)의 코멘트 자리에서도 같은 문구를 뺀다 */
    var ntDel = null;
    if (n && oldCmt) ntDel = ewCommentNoticeSync_(sid, date, oldCmt, '', t.name);
    return ewOk_({ count: n,
      message: n ? (date + ' 코멘트 ' + n + '건을 지웠습니다.' + (ntDel && ntDel.touched ? ' · 안내문 코멘트도 뺐습니다.' : ''))
                : '지울 코멘트를 찾지 못했습니다.' });
  }
  if (kind === 'assign') {
    var at = ewNorm_(a.at), bid = ewNorm_(a.bookId);
    if (!sid || !at) throw ewErr_('어떤 배정인지 알 수 없습니다.', 'NO_KEY');
    try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (eH2) { }
    var rh = ewRead_(EW.SHEET_HW, EW_HDR.hw);
    /* v5.10 — 교재/단어 배정이 같은 at 에 같이 있어도 유형·단어장까지 맞춰 한 건만 지운다 */
    var ak = ewNorm_(a.assignKind).toLowerCase();
    var vid = ewNorm_(a.vocabId);
    for (i = rh.rows.length - 1; i >= 0; i--) {
      o = ewRow_(rh, rh.rows[i]);
      if (ewNorm_(o.studentId).toUpperCase() !== sid) continue;
      if (ewAtStr_(o.at) !== at && ewNorm_(o.at) !== at) continue;
      if (bid && ewNorm_(o.bookId) !== bid) continue;
      if ((ak === 'word' || ak === 'book') && ewHwKind_(o) !== ak) continue;
      if (vid && ewNorm_(o.vocabId) !== vid) continue;
      rh.sh.deleteRow(i + 2); n++;
    }
    return ewOk_({ count: n, message: n ? ('숙제 배정 ' + n + '건을 지웠습니다.') : '지울 배정을 찾지 못했습니다.' });
  }
  if (kind === 'retest') {
    var at2 = ewNorm_(a.at), bid2 = ewNorm_(a.bookId);
    if (!sid || !at2) throw ewErr_('어떤 재출제인지 알 수 없습니다.', 'NO_KEY');
    var rr = ewRead_(EW.SHEET_RETEST, EW_HDR.retest);
    for (i = rr.rows.length - 1; i >= 0; i--) {
      o = ewRow_(rr, rr.rows[i]);
      if (ewNorm_(o.studentId) === sid && ewNorm_(o.at) === at2 && (!bid2 || ewNorm_(o.bookId) === bid2)) { rr.sh.deleteRow(i + 2); n++; }
    }
    return ewOk_({ count: n, message: n ? ('재출제 기록 ' + n + '건을 지웠습니다.') : '지울 재출제를 찾지 못했습니다.' });
  }
  if (kind === 'wordhw') {
    if (!t.admin) throw ewErr_('숙제 기록 삭제는 원장만 할 수 있습니다.', 'AUTH_ADMIN');
    var subId = ewNorm_(a.submitId);
    if (!subId) throw ewErr_('어떤 숙제인지 알 수 없습니다.', 'NO_KEY');
    var rhw = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
    var nHW = 0, fid = '';
    for (i = rhw.rows.length - 1; i >= 0; i--) {
      o = ewRow_(rhw, rhw.rows[i]);
      if (ewNorm_(o.submitId) !== subId) continue;
      fid = ewNorm_(o.folderId);
      rhw.sh.deleteRow(i + 2);
      nHW++;
    }
    /* 올린 사진·녹음 폴더는 휴지통으로(되살릴 수 있다) */
    if (fid) { try { DriveApp.getFolderById(fid).setTrashed(true); } catch (eT) { } }
    return ewOk_({ count: nHW, message: nHW ? ('단어 숙제 ' + nHW + '건을 지웠습니다(사진·녹음은 휴지통).') : '지울 숙제를 찾지 못했습니다.' });
  }
  if (kind === 'vocab') {
    if (!t.admin) throw ewErr_('단어시험 기록 삭제는 원장만 할 수 있습니다.', 'AUTH_ADMIN');
    var d2 = ewDateStr_(a.date);
    if (!sid || !d2) throw ewErr_('어떤 단어시험인지 알 수 없습니다.', 'NO_KEY');
    var day = ewNorm_(a.day);
    var ss = ewSs_();
    var led = ss.getSheetByName(EW.SHEET_LEDGER);
    var nl = 0, nn = 0;
    if (led) {
      var rl = ewRead_(EW.SHEET_LEDGER, EW_LEDGER_HEAD);
      for (i = rl.rows.length - 1; i >= 0; i--) {
        o = ewRow_(rl, rl.rows[i]);
        if (String(o['학생ID']).toUpperCase() !== sid) continue;
        if (ewNorm_(o['시험유형']) !== EW.VOCAB_TYPE) continue;
        if (ewDateStr_(o['시험일']) !== d2) continue;
        if (day && ewNorm_(o['교재명']) !== day) continue;
        rl.sh.deleteRow(i + 2); nl++;
      }
    }
    var nsh = ss.getSheetByName(EW.SHEET_NOTICE) || ss.getSheetByName(EW.SHEET_NOTICE2);
    if (nsh) {
      var rn = ewRead_(nsh.getName(), EW_NOTICE_HEAD);
      for (i = rn.rows.length - 1; i >= 0; i--) {
        o = ewRow_(rn, rn.rows[i]);
        if (String(o['학생ID']).toUpperCase() !== sid) continue;
        if (ewDateStr_(o['학습일']) !== d2) continue;
        var st = ewNorm_(o['상태']), al = ewNorm_(o['알자발송상태']);
        if (/승인완료|발송|전송/.test(st) || /발송|전송|완료/.test(al)) continue;  /* 이미 나간 안내는 지우지 않는다 */
        rn.sh.deleteRow(i + 2); nn++;
      }
    }
    var msg = (nl || nn)
      ? ('단어시험 기록 원장 ' + nl + '행 · 학부모 안내(승인대기) ' + nn + '행을 지웠습니다.')
      : '지울 단어시험 기록을 찾지 못했습니다. (이미 승인·발송된 안내는 지우지 않습니다)';
    return ewOk_({ count: nl + nn, ledger: nl, notice: nn, message: msg });
  }
  throw ewErr_('지울 수 없는 종류입니다: ' + kind, 'BAD_KIND');
}

function ewWbToday(a) {
  a = a || {};
  var t = ewAuth_(a);
  var today = ewToday_();
  var rd = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
  var by = {};
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewDateStr_(o.date) !== today) continue;
    var sid = ewNorm_(o.studentId);
    if (!sid) continue;
    by[sid] = by[sid] || { pages: 0, wrong: 0, check: 0 };
    by[sid].pages++;
    by[sid].wrong += ewNums_(o.nos).length;
    if (ewNorm_(o.state) === '확인필요') by[sid].check++;
  }
  return ewOk_({ today: today, students: by, teacher: t.name });
}

/* ═══════════════════════════════════════════════════════════════════
   7-B. 인쇄 2종 — 오답지(wrong) / 완전한 페이지(page)
   · 두 방식은 요청 페이로드의 mode('wrong'|'page')로 갈리고,
     시트(영어_인쇄요청)의 인쇄방식 열과 렌더(ewWbPrintRender)의 지면이 서로 다르다.
   · 앞 14열은 수학 인쇄요청(WINNERS_수학인쇄요청_v1)과 같은 순서라
     학원 PC 인쇄 프로그램이 같은 방식으로 읽을 수 있고, 16열 인쇄방식이 두 가지를 가른다.
   ═══════════════════════════════════════════════════════════════════ */

function ewEsc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** "12-14,16" · [12,13] · "12, 13" → [12,13,14,16] (숫자만, 정렬) */
function ewPageList_(v) {
  var out = [];
  function push(n) { if (n > 0 && out.indexOf(n) < 0) out.push(n); }
  if (v == null) return out;
  if (Object.prototype.toString.call(v) === '[object Array]') {
    for (var i = 0; i < v.length; i++) {
      var arr = ewPageList_(v[i]);
      for (var j = 0; j < arr.length; j++) push(arr[j]);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }
  var s = String(v);
  var parts = s.split(/[,;\s]+/);
  for (var p = 0; p < parts.length; p++) {
    var t = parts[p];
    if (!t) continue;
    var r = t.match(/^(\d+)\s*[-~]\s*(\d+)$/);
    if (r) {
      var a = parseInt(r[1], 10), b = parseInt(r[2], 10);
      if (a > b) { var tmp = a; a = b; b = tmp; }
      for (var n = a; n <= b && n - a < 500; n++) push(n);
      continue;
    }
    var q = parseInt(String(t).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(q)) push(q);
  }
  out.sort(function (a, b) { return a - b; });
  return out;
}

/** {12:[3,5]} · "12:3,5;13:1" → {"12":[3,5],"13":[1]} */
function ewByPageObj_(v) {
  var out = {};
  if (v == null || v === '') return out;
  if (typeof v === 'object' && Object.prototype.toString.call(v) !== '[object Array]') {
    var ks = Object.keys(v);
    for (var i = 0; i < ks.length; i++) {
      var pg = String(parseInt(String(ks[i]).replace(/[^0-9]/g, ''), 10) || '');
      if (!pg) continue;
      var nos = ewNums_(v[ks[i]]);
      if (nos.length) out[pg] = nos;
    }
    return out;
  }
  String(v).split(/[;|]+/).forEach(function (part) {
    if (!part || part.indexOf(':') < 0) return;
    var f = part.split(':');
    var pg2 = String(parseInt(String(f[0]).replace(/[^0-9]/g, ''), 10) || '');
    if (!pg2) return;
    var n2 = ewNums_(f.slice(1).join(':'));
    if (n2.length) out[pg2] = n2;
  });
  return out;
}

/** 교재 구조 → {쪽: {nos:[], answers:{}, label, unit}} */
function ewBookPagesMap_(bookId) {
  var r = ewPagesOf_(bookId);
  var map = {};
  for (var i = 0; i < r.pages.length; i++) {
    var p = r.pages[i];
    if (!map[p.page]) map[p.page] = { page: p.page, label: p.label, unit: p.unit || '', nos: [], answers: {}, question: '' };
    if (!map[p.page].question && p.question) map[p.page].question = p.question;
    for (var j = 0; j < p.nos.length; j++) {
      if (map[p.page].nos.indexOf(p.nos[j]) < 0) map[p.page].nos.push(p.nos[j]);
    }
    if (!map[p.page].unit && p.unit) map[p.page].unit = p.unit;
  }
  var qk = Object.keys(r.byPage || {});
  for (var k = 0; k < qk.length; k++) {
    if (!map[qk[k]]) map[qk[k]] = { page: qk[k], label: ewPageLabel_(qk[k]), unit: '', nos: [], answers: {}, question: '' };
    map[qk[k]].answers = (r.byPage[qk[k]] || {}).answers || {};
    if (!map[qk[k]].unit && (r.byPage[qk[k]] || {}).unit) map[qk[k]].unit = r.byPage[qk[k]].unit;
  }
  var keys = Object.keys(map);
  for (var m = 0; m < keys.length; m++) map[keys[m]].nos.sort(function (a, b) { return a - b; });
  return map;
}

/** 인쇄 한 건의 재료(쪽·문항·정답) — 화면이 보낸 것과 교재 구조를 대조해 서버가 확정한다. */
function ewPrintRow_(id) {
  var rd = ewRead_(EW.SHEET_PRINT, EW_HDR.print);
  var hit = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o['요청ID']) === id) hit = o;
  }
  if (!hit) return null;
  return {
    id: id, bookId: ewNorm_(hit['교재ID']), book: ewNorm_(hit['교재명']),
    studentId: ewNorm_(hit['학생ID']), student: ewNorm_(hit['학생명']),
    mode: ewNorm_(hit['인쇄방식']), pages: ewNorm_(hit['쪽수']),
    byPage: ewNorm_(hit['쪽별문항']), answerKey: ewNorm_(hit['정답포함']) || 'Y',
    note: ewNorm_(hit['비고'])
  };
}

function ewPrintSpec_(a) {
  a = a || {};
  /* 요청ID만 주면 그 인쇄요청을 그대로 다시 그린다(다시 인쇄) */
  if (ewNorm_(a.id) && !ewNorm_(a.bookId)) {
    var old = ewPrintRow_(a.id);
    if (!old) throw ewErr_('인쇄요청을 찾지 못했습니다: ' + a.id, 'NO_ROW');
    a = { bookId: old.bookId, bookTitle: old.book, studentId: old.studentId, studentName: old.student,
          mode: old.mode, pages: old.pages, byPage: old.byPage, answerKey: old.answerKey, note: old.note };
  }
  var mode = ewNorm_(a.mode) === 'page' ? 'page' : 'wrong';
  var bookId = ewNorm_(a.bookId);
  if (!bookId) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var book = null, books = ewBooks_();
  for (var i = 0; i < books.length; i++) if (books[i].bookId === bookId) book = books[i];
  if (!book) throw ewErr_('교재를 찾지 못했습니다: ' + bookId, 'NO_BOOK');
  var pmap = ewBookPagesMap_(bookId);
  var byPage = ewByPageObj_(a.byPage);
  var pageList = ewPageList_(a.pages);
  if (!pageList.length) pageList = Object.keys(byPage).map(function (x) { return parseInt(x, 10); }).sort(function (x, y) { return x - y; });
  var items = [], missing = [];
  var target = [];
  if (mode === 'wrong') {
    /* 틀린 문항 인쇄 — 쪽별문항(byPage)이 유일한 재료. 교재 구조에 없는 번호는 뺀다. */
    var ks = Object.keys(byPage).sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); });
    for (var k = 0; k < ks.length; k++) {
      var pg = ks[k];
      var pgRec = pmap[pg];
      var want = byPage[pg];
      if (!pgRec) { for (var w = 0; w < want.length; w++) missing.push(pg + 'p ' + want[w] + '번'); continue; }
      for (var n = 0; n < want.length; n++) {
        if (pgRec.nos.indexOf(want[n]) < 0) { missing.push(pg + 'p ' + want[n] + '번'); continue; }
        items.push({ page: String(pg), no: want[n], answer: (pgRec.answers || {})[String(want[n])] || '' });
      }
      if (target.indexOf(String(pg)) < 0) target.push(String(pg));
    }
    if (!items.length) throw ewErr_('인쇄할 오답 문항이 없습니다. 틀린 번호를 먼저 눌러 주세요.', 'NO_ITEMS');
  } else {
    /* 완전한 페이지 — 고른 쪽의 모든 문항을 그대로 편다. */
    for (var p = 0; p < pageList.length; p++) {
      var pageRec = pmap[String(pageList[p])];
      if (!pageRec) { missing.push(pageList[p] + 'p'); continue; }
      target.push(String(pageList[p]));
      for (var q = 0; q < pageRec.nos.length; q++) {
        var no = pageRec.nos[q];
        items.push({ page: String(pageList[p]), no: no, answer: (pageRec.answers || {})[String(no)] || '' });
      }
    }
    if (!items.length) throw ewErr_('고른 쪽에 인쇄할 문항이 없습니다. 교재 쪽·문항 데이터를 확인해 주세요.', 'NO_ITEMS');
  }
  items.sort(function (x, y) { return (parseInt(x.page, 10) - parseInt(y.page, 10)) || (x.no - y.no); });
  /* v4.3 — 교사용 정답 장에 실을 우리말 해석(없는 교재·문항은 비워 둔다) */
  var haeMap = ewHaeseokMap_(bookId);
  for (var hn = 0; hn < items.length; hn++) {
    var hv = haeMap[String(items[hn].no)] || '';
    if (hv) items[hn].hae = hv;
  }
  var bp = {};
  for (var it = 0; it < items.length; it++) {
    if (!bp[items[it].page]) bp[items[it].page] = [];
    bp[items[it].page].push(items[it].no);
  }
  var answerKey = String(a.answerKey == null ? 'Y' : a.answerKey).toUpperCase() !== 'N';
  var margin = ewNorm_(a.margin) === 'wide' ? 'wide' : 'normal';
  /* v4.2 — 이 교재를 지면 어느 모양으로 싣는가: image(크롭 그림) / text(영어 예문) / plain(번호+쓰기 여백)
     · noBody=Y(화면의 「문제 싣지 않기」)면 그림·예문 없이 옛 지면으로 — 아주 많은 쪽을 빨리 인쇄할 때 쓴다. */
  var noBody = String(a.noBody == null ? '' : a.noBody).toUpperCase() === 'Y' || a.noBody === true;
  var bookMode = noBody ? 'plain' : ewBookMode_(bookId);
  var meta = {};
  for (var mt = 0; mt < target.length; mt++) {
    var mr = pmap[target[mt]];
    if (mr) meta[target[mt]] = { label: mr.label, unit: mr.unit || '', question: mr.question || '' };
  }
  return {
    mode: mode,
    modeLabel: mode === 'page' ? '완전한 페이지' : '오답지',
    bookId: bookId,
    bookTitle: ewNorm_(a.bookTitle) || book.title,
    bookMode: bookMode,
    qimgFolder: ewQimgFolderFor_(bookId),
    studentId: ewNorm_(a.studentId),
    studentName: ewNorm_(a.studentName),
    pageList: target,
    pageMeta: meta,
    pagesExpr: ewPagesExprOf_(target),
    items: items,
    byPage: bp,
    byPageStr: ewByPageStr_(bp),
    missing: missing,
    answerKey: answerKey,
    answerKeyYN: answerKey ? 'Y' : 'N',
    margin: margin
  };
}

/** [12,13,15] → "12-13,15" (수학 pages 표기와 같게) */
function ewPagesExprOf_(pages) {
  var ns = (pages || []).map(function (x) { return parseInt(x, 10); }).filter(function (n) { return n > 0; });
  if (!ns.length) return '';
  var out = [], start = ns[0], prev = ns[0];
  for (var i = 1; i < ns.length; i++) {
    if (ns[i] === prev + 1) { prev = ns[i]; continue; }
    out.push(start === prev ? String(start) : start + '-' + prev);
    start = prev = ns[i];
  }
  out.push(start === prev ? String(start) : start + '-' + prev);
  return out.join(',');
}

function ewWbPrintSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var spec = ewPrintSpec_(a);
  var rd = ewRead_(EW.SHEET_PRINT, EW_HDR.print);
  var at = ewNow_();
  var id = 'EWP' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  var nosAll = [];
  for (var i = 0; i < spec.items.length; i++) if (nosAll.indexOf(spec.items[i].no) < 0) nosAll.push(spec.items[i].no);
  nosAll.sort(function (x, y) { return x - y; });
  var note = ewNorm_(a.note);
  var body = {
    요청ID: id,
    요청시각: at,
    상태: 'pending',
    학생명: spec.studentName || spec.studentId,
    학생ID: spec.studentId,
    교재ID: spec.bookId,
    교재명: spec.bookTitle,
    쪽수: spec.pagesExpr,
    문항번호: nosAll.join(','),
    채점선생님: t.name,
    처리시각: '',
    결과PDF: '',
    비고: (spec.modeLabel + (spec.margin === 'wide' ? ' · 여백넓게' : '') + (note ? ' · ' + note : '')),
    쪽별문항: spec.byPageStr,
    과목: '영어',
    인쇄방식: spec.mode,
    문항수: spec.items.length,
    정답포함: spec.answerKeyYN,
    요청경로: ewNorm_(a.from) || '앱'
  };
  ewLock_(function () { rd.sh.appendRow(ewArr_(rd, body)); });
  return ewOk_({
    id: id, at: at, mode: spec.mode, modeLabel: spec.modeLabel,
    count: spec.items.length, pages: spec.pagesExpr, byPage: spec.byPageStr,
    missing: spec.missing,
    message: spec.modeLabel + ' 인쇄요청 접수 · ' + spec.studentName + ' · ' + spec.bookTitle
      + ' · ' + spec.items.length + '문항 (' + spec.pagesExpr + 'p)'
  });
}

function ewWbPrintList(a) {
  a = a || {};
  ewAuth_(a);
  var rd = ewRead_(EW.SHEET_PRINT, EW_HDR.print);
  var sid = ewNorm_(a.studentId);
  var ids = Object.prototype.toString.call(a.ids) === '[object Array]' ? a.ids.map(function (x) { return ewNorm_(x); }) : [];
  var limit = parseInt(String(a.limit || 40), 10) || 40;
  var rows = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (sid && ewNorm_(o['학생ID']) !== sid) continue;
    var id = ewNorm_(o['요청ID']);
    if (ids.length && ids.indexOf(id) < 0) continue;
    rows.push({
      id: id, at: ewAtStr_(o['요청시각']), state: ewNorm_(o['상태']),
      student: ewNorm_(o['학생명']), studentId: ewNorm_(o['학생ID']),
      bookId: ewNorm_(o['교재ID']), book: ewNorm_(o['교재명']),
      pages: ewNorm_(o['쪽수']), nos: ewNorm_(o['문항번호']),
      teacher: ewNorm_(o['채점선생님']), done: ewAtStr_(o['처리시각']), pdf: ewNorm_(o['결과PDF']),
      note: ewNorm_(o['비고']), byPage: ewNorm_(o['쪽별문항']),
      subject: ewNorm_(o['과목']), mode: ewNorm_(o['인쇄방식']),
      count: parseInt(String(o['문항수']).replace(/[^0-9]/g, ''), 10) || 0,
      answerKey: ewNorm_(o['정답포함']), from: ewNorm_(o['요청경로'])
    });
  }
  rows.sort(function (x, y) { return String(y.at).localeCompare(String(x.at)); });
  return ewOk_({ rows: rows.slice(0, limit), total: rows.length });
}

/** 인쇄 상태만(대기/인쇄중/완료) — 화면이 10초마다 물어본다. */
function ewWbPrintState(a) {
  a = a || {};
  var list = ewWbPrintList({ pin: a.pin, ids: a.ids, limit: 50 });
  return ewOk_({ ids: (a.ids || []), rows: list.rows });
}

/** 실제로 인쇄했을 때 그 요청을 완료로 바꾼다(대기 행이 영원히 남지 않게). */
function ewWbPrintMark(a) {
  a = a || {};
  ewAuth_(a);
  var id = ewNorm_(a.id);
  if (!id) throw ewErr_('요청ID가 없습니다.', 'NO_ID');
  var rd = ewRead_(EW.SHEET_PRINT, EW_HDR.print);
  var hit = -1, base = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o['요청ID']) === id) { hit = i + 2; base = o; }
  }
  if (hit < 0) throw ewErr_('인쇄요청을 찾지 못했습니다: ' + id, 'NO_ROW');
  var state = ewNorm_(a.state) || 'done';
  ewUpdate_(rd, hit, {
    '요청ID': id, '요청시각': ewAtStr_(base['요청시각']), '상태': state,
    '학생명': ewNorm_(base['학생명']), '학생ID': ewNorm_(base['학생ID']),
    '교재ID': ewNorm_(base['교재ID']), '교재명': ewNorm_(base['교재명']),
    '쪽수': ewNorm_(base['쪽수']), '문항번호': ewNorm_(base['문항번호']),
    '채점선생님': ewNorm_(base['채점선생님']), '처리시각': ewNow_(),
    '결과PDF': ewNorm_(a.result) || '브라우저 인쇄',
    '비고': ewNorm_(base['비고']), '쪽별문항': ewNorm_(base['쪽별문항']),
    '과목': '영어', '인쇄방식': ewNorm_(base['인쇄방식']), '문항수': ewNorm_(base['문항수']),
    '정답포함': ewNorm_(base['정답포함']), '요청경로': ewNorm_(base['요청경로'])
  });
  return ewOk_({ id: id, state: state, message: '인쇄 완료로 기록했습니다.' });
}

/* ── 렌더 — 두 방식이 지면부터 다르다 ───────────────────────────── */
/** 지면에 실제로 실린 문제 칸 수 — image 는 이미지 자리, text 는 예문이 있는 문항. */
/* ═══════════ 6-B. 우리말 해석 (테스트 답지용) ═══════════
   · 시트 「영어_해석」 — bookId | no | 해석  (한 줄 = 한 문항. 정답처럼 ';'·':' 로 묶지 않는다)
   · 교사용 정답 장에 정답 아래 우리말 해석을 함께 싣는다.
   · 해석이 없는 교재·문항은 그냥 정답만 나간다(안전한 폴백). */
var EW_HAE_MEMO = {};
function ewHaeseokMap_(bookId) {
  var bid = ewNorm_(bookId);
  if (!bid) return {};
  if (EW_HAE_MEMO[bid]) return EW_HAE_MEMO[bid];
  var out = {};
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_HAESEK);
    if (sh) {
      var v = sh.getDataRange().getValues();
      for (var i = 1; i < v.length; i++) {
        var r = v[i] || [];
        if (!r.length) continue;
        if (ewNorm_(r[0]) !== bid) continue;
        var no = String(parseInt(String(r[1]).replace(/[^0-9]/g, ''), 10) || '');
        var hae = ewNorm_(r[2]);
        if (no && hae && !out[no]) out[no] = hae;
      }
    }
  } catch (e) { out = {}; }
  EW_HAE_MEMO[bid] = out;
  return out;
}

function ewPrintBodyCount_(spec) {
  var n = 0;
  if (!spec || !spec.items) return 0;
  for (var i = 0; i < spec.items.length; i++) {
    if (spec.bookMode === 'image') n++;
    else if (spec.bookMode === 'text' && ewPrintSentence_(spec.items[i])) n++;
  }
  return n;
}

function ewWbPrintRender(a) {
  a = a || {};
  var t = ewAuth_(a);
  /* 여러 교재를 고른 경우 — 교재마다 지면을 만들어 한 문서로 이어 붙인다(P1: 다교재 미리보기) */
  if (Object.prototype.toString.call(a.items) === '[object Array]' && a.items.length > 1) {
    var specs = [], i, total = 0, missing = [], pagesArr = [];
    for (i = 0; i < a.items.length; i++) {
      var one = a.items[i] || {};
      var s1 = ewPrintSpec_({
        pin: a.pin, bookId: one.bookId, bookTitle: one.bookTitle,
        mode: a.mode || one.mode, pages: one.pages, byPage: one.byPage,
        answerKey: a.answerKey, margin: a.margin, noBody: a.noBody,
        studentId: a.studentId, studentName: a.studentName, note: a.note, from: a.from
      });
      specs.push(s1);
      total += s1.items.length;
      missing = missing.concat(s1.missing);
      if (s1.pagesExpr) pagesArr.push(s1.pagesExpr);
    }
    if (!total) throw ewErr_('인쇄할 문항이 없습니다.', 'NO_ITEMS');
    var f0 = specs[0];
    /* v5.7 — 문제지 QR 채점: 이 지면 한 건을 기록해 두고 QR 에 주소를 넣는다. */
    var paperId = '';
    try {
      paperId = ewPaperEnsure_(specs, { studentId: f0.studentId, studentName: f0.studentName }, f0.mode, t,
        { sig: 'multi|' + f0.studentId + '|' + f0.mode + '|' + specs.map(function (x) { return x.bookId + ':' + x.byPageStr; }).join('+') });
      var pUrl = ewPaperUrl_(paperId);
      for (var pi = 0; pi < specs.length; pi++) specs[pi].paperUrl = pUrl;
    } catch (eP) { paperId = ''; }
    return ewOk_({
      mode: f0.mode, modeLabel: f0.modeLabel, count: total,
      pages: pagesArr.join(' + '), byPage: specs.map(function (x) { return x.byPageStr; }).filter(function (x) { return !!x; }).join(' | '),
      missing: missing, answerKey: f0.answerKeyYN, margin: f0.margin, books: specs.length,
      bookTitles: specs.map(function (x) { return x.bookTitle; }),
      bookModes: specs.map(function (x) { return x.bookMode; }),
      qimgSlots: specs.reduce(function (n, x) { return n + (x.bookMode === 'image' ? ewPrintBodyCount_(x) : 0); }, 0),
      textSlots: specs.reduce(function (n, x) { return n + (x.bookMode === 'text' ? ewPrintBodyCount_(x) : 0); }, 0),
      title: (f0.mode === 'page' ? 'WINNERS 영어 페이지 문제지' : 'WINNERS 영어 오답 재시험지'),
      paperId: paperId, paperUrl: paperId ? ewPaperUrl_(paperId) : '',
      html: ewPrintHtmlMulti_(specs, t)
    });
  }
  var spec = ewPrintSpec_(a);
  /* v5.7 — 지면 한 건 = 종이 채점 한 줄. QR 주소를 지면에 넣는다. */
  var paperId1 = '';
  try {
    paperId1 = ewPaperEnsure_([spec], { studentId: spec.studentId, studentName: spec.studentName }, spec.mode, t,
      { sig: 'one|' + spec.studentId + '|' + spec.mode + '|' + spec.bookId + ':' + spec.byPageStr });
    spec.paperUrl = ewPaperUrl_(paperId1);
  } catch (eP1) { paperId1 = ''; }
  return ewOk_({
    mode: spec.mode, modeLabel: spec.modeLabel, count: spec.items.length, paperId: paperId1,
    paperUrl: paperId1 ? ewPaperUrl_(paperId1) : '',
    pages: spec.pagesExpr, byPage: spec.byPageStr, missing: spec.missing,
    answerKey: spec.answerKeyYN, margin: spec.margin,
    bookMode: spec.bookMode, qimgFolder: spec.qimgFolder,
    qimgSlots: spec.bookMode === 'image' ? ewPrintBodyCount_(spec) : 0,
    textSlots: spec.bookMode === 'text' ? ewPrintBodyCount_(spec) : 0,
    title: (spec.mode === 'page' ? 'WINNERS 영어 페이지 문제지' : 'WINNERS 영어 오답 재시험지'),
    html: ewPrintHtml_(spec, t)
  });
}

function ewPrintCss_(wide) {
  var css = [
    '@page{size:A4;margin:12mm 11mm}',
    '*{box-sizing:border-box}',
    'body{margin:0;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#10233a}',
    '.hd{display:flex;align-items:flex-end;gap:8px;border-bottom:2.4px solid #12447e;padding-bottom:5px;margin-bottom:9px}',
    '.hd .lg{font-weight:900;font-size:17px;letter-spacing:-.4px;color:#12447e}',
    '.hd .lg b{color:#e2622b}',
    '.hd .ti{font-size:14px;font-weight:900;margin-left:2px}',
    '.hd .meta{margin-left:auto;font-size:10.5px;font-weight:800;color:#3c5a78;text-align:right;line-height:1.35}',
    '.bk{font-size:12.5px;font-weight:900;color:#0f3b67;background:#eef5fc;border:1px solid #cfe0f2;'
      + 'border-left:5px solid #e2622b;padding:5px 9px;margin:10px 0 2px}',
    '.bk.brk{page-break-before:always;break-before:page;margin-top:0}',
    '.pg{margin-top:8px}',
    '.pg-hd{display:flex;align-items:center;gap:8px;background:#eef5fc;border:1px solid #cfe0f2;border-left:5px solid #12447e;padding:5px 8px;margin-bottom:6px}',
    '.pg-hd .p{font-size:13.5px;font-weight:900;color:#0f3b67}',
    '.pg-hd .u{font-size:10px;font-weight:800;color:#5e7b96}',
    '.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}',
    '.q{border:1px solid #dbe5ef;border-radius:4px;padding:5px 6px;break-inside:avoid;page-break-inside:avoid}',
    '.q .top{display:flex;align-items:baseline;gap:5px}',
    '.q .no{font-size:11px;font-weight:900;color:#12447e;border:1px solid #b9cfe6;border-radius:3px;padding:0 4px}',
    '.q .al{font-size:9.5px;font-weight:800;color:#8a97a4}',
    '.q .box{height:34mm;border-bottom:1px dotted #b9c7d4;margin-top:3px}',
    /* v4.2 — 지면에 문제를 싣는 두 모양(크롭 그림 / 영어 예문)과 그 아래 쓰기 줄 */
    '.grid.one{grid-template-columns:1fr}',
    '.q .qbody{min-height:11mm;border:1px dashed #dfc9ab;border-radius:3px;padding:3px 4px;background:#fffdf8}',
    '.q .qbody.on{border-style:solid;border-color:#e6d3b8}',
    '.q .qbody img{display:block;max-width:100%;width:auto;height:auto;max-height:85mm}',
    '.q .qbody .qph{font-size:9px;font-weight:800;color:#b08968}',
    '.q .qbody .qmiss{font-size:9px;font-weight:800;color:#b3261e}',
    '.q .qsent{font-size:11.5px;line-height:1.55;font-weight:700;color:#10233a;margin:2px 0 1px;word-break:break-word}',
    '.q .wline{border-bottom:1px solid #c9d5e1;height:8.5mm}',
    '.passage{font-size:10.5px;line-height:1.5;color:#1d3550;background:#f7fafd;border:1px solid #e2ebf4;'
      + 'border-radius:4px;padding:5px 7px;margin-bottom:5px;white-space:normal}',
    '.q .ans{margin-top:4px;display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;color:#5e7b96}',
    '.q .line{flex:1 1 auto;border-bottom:1px solid #93a7ba;height:13px}',
    '.q .ox{display:flex;gap:5px}',
    '.q .ox i{font-style:normal;width:15px;height:15px;border:1px solid #93a7ba;border-radius:50%;display:inline-block}',
    '.key{page-break-before:always;break-before:page;margin-top:14px;border:1.4px dashed #c08a3e;border-radius:6px;padding:8px 10px;background:#fffaf2}',
    '.key h3{margin:0 0 6px;font-size:12px;color:#8a5a12}',
    '.key .kt{font-size:10.5px;font-weight:800;color:#243b53;line-height:1.7}',
    '.key .kt .hk{display:block;font-size:10px;font-weight:700;color:#5c7591;line-height:1.6;margin:0 0 5px;padding-left:2px}',
    '.key .kt b{color:#12447e}',
    '.kind{display:inline-block;font-size:9px;font-weight:900;color:#fff;background:#e2622b;padding:2px 7px;border-radius:3px}',
    '.kind-row{text-align:right;margin-bottom:3px}',
    '.ft{margin-top:10px;font-size:9.5px;color:#7c8b99;text-align:right}',
    'body{position:relative}',
    /* v5.7 — 문제지 채점 QR */
    '.hd .qrb{width:22mm;text-align:center;margin-left:6px;flex:0 0 auto}',
    '.hd .qrb img{width:20mm;height:20mm;display:block;margin:0 auto}',
    '.hd .qrb span{display:block;font-size:6.5px;font-weight:900;color:#12447e;margin-top:1px}'
  ].join('\n');
  if (wide) css += '\n.q .box{height:52mm}\n.q .wline{height:11mm}';
  return css;
}

/** 영어 예문을 문제로 실을 수 있는가 — 객관식 ③ 같은 짧은 값은 문제가 되지 않는다. */
function ewPrintSentence_(qq) {
  var s = String(qq && qq.answer != null ? qq.answer : '');
  s = ewNorm_(s);
  if (!s) return '';
  if (s.length < EW.TEXT_MIN_LEN) return '';
  if (!/[A-Za-z]{2}/.test(s)) return '';
  return s;
}

/**
 * 문항 한 칸 — 모드(wrong/page) × 교재 모드(plain/text/image)로 모양이 갈린다.
 *   plain(기존): 번호 + 빈 여백
 *   text(천일문): 영어 예문 + 해석 쓰기 줄
 *   image(L2/L3): 문제 이미지 자리(data-q) + 답 쓰기 줄 — 화면이 ewWbQuestionImages 로 채운다
 */
function ewPrintQ_(spec, pg, qq, wide) {
  var bk = ewEsc_(spec.bookId);
  var key = bk + '|' + ewEsc_(pg) + '|' + ewEsc_(qq.no);
  var sent = spec.bookMode === 'text' ? ewPrintSentence_(qq) : '';
  var hasBody = spec.bookMode === 'image' || !!sent;
  var p = [];
  p.push('<div class="q" data-page="' + ewEsc_(pg) + '" data-no="' + ewEsc_(qq.no) + '">');
  p.push('<div class="top"><span class="no">' + ewEsc_(qq.no) + '</span>');
  p.push('<span class="al">' + (spec.mode === 'wrong' ? ewEsc_(pg) + 'p' : '답을 적는 칸') + '</span></div>');
  if (spec.bookMode === 'image') {
    p.push('<div class="qbody" data-q="' + key + '"><span class="qph">문제 이미지 불러오는 중…</span></div>');
  } else if (sent) {
    p.push('<div class="qsent">' + ewEsc_(sent) + '</div>');
  }
  if (spec.mode === 'wrong') {
    if (!hasBody) {
      p.push('<div class="box"></div>');
    } else if (spec.bookMode === 'image') {
      p.push('<div class="wline"></div>' + (wide ? '<div class="wline"></div>' : ''));
    } else {
      p.push('<div class="wline"></div><div class="wline"></div><div class="wline"></div>'
        + (wide ? '<div class="wline"></div><div class="wline"></div>' : ''));
    }
  } else {
    p.push('<div class="ans"><span>답</span><span class="line"></span></div>');
    p.push('<div class="ans" style="margin-top:2px"><span>채점</span><span class="ox"><i></i><i></i></span></div>');
    if (!hasBody) p.push('<div class="box" style="height:12mm"></div>');
    else if (spec.bookMode === 'image') p.push('<div class="wline"></div>');
    else p.push('<div class="wline"></div><div class="wline"></div>');
  }
  p.push('</div>');
  return p.join('');
}

/** 한 장 또는 여러 교재(specs)를 한 문서로 — 교재마다 지면을 만들고 교사용 정답은 문서 끝에 한 번. */
function ewPrintDocHtml_(specs, teacher) {
  var first = specs[0];
  var css = ewPrintCss_(wideOf_(specs));
  var total = 0, i0;
  for (i0 = 0; i0 < specs.length; i0++) total += specs[i0].items.length;
  var parts = [];
  parts.push('<!doctype html><html lang="ko"><head><meta charset="utf-8">');
  parts.push('<title>' + ewEsc_(first.mode === 'page' ? '영어 페이지 문제지' : '영어 오답 재시험지')
    + ' — ' + ewEsc_(first.studentName) + '</title>');
  parts.push('<style>' + css + '</style></head><body>');
  parts.push('<div class="kind-row"><span class="kind">' + ewEsc_(first.modeLabel) + '</span></div>');
  parts.push('<div class="hd"><div class="lg">WINNERS <b>ENGLISH</b></div>'
    + '<div class="ti">' + (first.mode === 'page' ? '페이지 문제지 (쪽 통째)' : '오답 재시험지') + '</div>'
    + '<div class="meta">' + ewEsc_(specs.length > 1 ? (specs.length + '권 한 번에') : first.bookTitle) + '<br>'
    + ewEsc_(first.studentName || '') + ' · ' + total + '문항<br>'
    + ewEsc_(ewToday_()) + ' · ' + ewEsc_(teacher.name) + '</div>'
    + (first.paperUrl ? '<div class="qrb"><img data-qrurl="' + ewEsc_(first.paperUrl) + '" data-qrcell="4" alt=""><span>폰으로 채점</span></div>' : '')
    + '</div>');
  var keyLines = [];
  for (var s2 = 0; s2 < specs.length; s2++) {
    var spec = specs[s2];
    if (specs.length > 1) {
      parts.push('<div class="bk' + (s2 ? ' brk' : '') + '">' + ewEsc_(spec.bookTitle) + ' · '
        + ewEsc_(spec.pagesExpr) + 'p · ' + spec.items.length + '문항</div>');
    }
    var byPage = {};
    for (var i = 0; i < spec.items.length; i++) {
      var it = spec.items[i];
      if (!byPage[it.page]) byPage[it.page] = [];
      byPage[it.page].push(it);
    }
    var keys = Object.keys(byPage).sort(function (x, y) { return parseInt(x, 10) - parseInt(y, 10); });
    var pm = spec.pageMeta || {};
    for (var k = 0; k < keys.length; k++) {
      var pg = keys[k];
      parts.push('<div class="pg"><div class="pg-hd"><span class="p">' + ewEsc_(pg) + 'p</span>');
      if (pm[pg] && pm[pg].unit) parts.push('<span class="u">' + ewEsc_(pm[pg].unit) + '</span>');
      parts.push('<span class="u" style="margin-left:auto">' + byPage[pg].length + '문항</span></div>');
      if (pm[pg] && pm[pg].question) {
        parts.push('<div class="passage">' + ewEsc_(pm[pg].question).replace(/\n/g, '<br>') + '</div>');
      }
      parts.push('<div class="grid' + (spec.bookMode === 'plain' ? '' : ' one') + '">');
      for (var q = 0; q < byPage[pg].length; q++) {
        var qq = byPage[pg][q];
        parts.push(ewPrintQ_(spec, pg, qq, wideOf_([spec])));
      }
      parts.push('</div></div>');
    }
    if (spec.answerKey) {
      for (var a1 = 0; a1 < keys.length; a1++) {
        var pgk = keys[a1];
        var arr = byPage[pgk].map(function (x) { return x.no + ':' + (x.answer || '—'); });
        keyLines.push('<b>' + ewEsc_(specs.length > 1 ? (spec.bookTitle + ' ' + pgk + 'p') : (pgk + 'p')) + '</b> '
          + ewEsc_(arr.join('  ')));
        /* v4.3 — 정답 아래에 우리말 해석을 한 줄 더 (해석이 있는 문항만) */
        var haeArr = byPage[pgk].filter(function (x) { return !!x.hae; })
          .map(function (x) { return x.no + ') ' + x.hae; });
        if (haeArr.length) {
          keyLines.push('<span class="hk">해석 — ' + ewEsc_(haeArr.join('   ')) + '</span>');
        }
      }
    }
  }
  if (keyLines.length) {
    parts.push('<div class="key"><h3>교사용 정답 · 해석 (학생 배포 시 이 장을 빼세요)</h3><div class="kt">'
      + keyLines.join('<br>') + '</div></div>');
  }
  parts.push('<div class="ft">WINNERS 영어 채점 · ' + ewEsc_(first.modeLabel) + ' · ' + ewEsc_(teacher.name) + '</div>');
  parts.push('</body></html>');
  return parts.join('\n');
}

function wideOf_(specs) {
  for (var i = 0; i < specs.length; i++) if (specs[i].margin === 'wide') return true;
  return false;
}

function ewPrintHtml_(spec, teacher) {
  return ewPrintDocHtml_([spec], teacher);
}

function ewPrintHtmlMulti_(specs, teacher) {
  return ewPrintDocHtml_(specs, teacher);
}

/* ═══════════════════════════════════════════════════════════════════
   7-C. 「단어시험」 탭 — 초·중·고 전 학년 직접 입력
   · 저장하면 ① WINNERS_시험지QR원장 에 시험유형 '단어시험' 1행
             ② WINNERS_원장일괄안내_v1968 에 당일 안내 1행(상태 승인대기 · 알자발송상태 대기)
   · 안내문은 기존 확정 포맷을 그대로 쓴다. 문자·알자 자동 발송은 절대 하지 않는다.
   · 기존 영어 QR 앱(WAE3T)이 배포되어 있으면 그쪽 액션(vocab_manual_save)으로 넘겨
     초등 학습설정 학생의 숙제·교재 줄까지 들어간 정식 안내문을 만든다(1순위).
   ═══════════════════════════════════════════════════════════════════ */

function ewProp_(key) {
  try { return PropertiesService.getScriptProperties().getProperty(key) || ''; } catch (e) { return ''; }
}

function ewVocabInt_(v, label) {
  var s = String(v == null ? '' : v).replace(/[,\s]/g, '');
  if (s === '' || !/^-?\d+$/.test(s)) throw ewErr_(label + '는 숫자로 입력하세요.', 'VOCAB_NUM');
  return Number(s);
}

function ewVocabDate_(v) {
  var s = ewNorm_(v);
  if (!s) return ewToday_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw ewErr_('학습일은 YYYY-MM-DD 형식으로 입력하세요.', 'VOCAB_DATE');
  var t = new Date(s + 'T12:00:00+09:00');
  if (isNaN(t.getTime())) throw ewErr_('학습일이 올바르지 않습니다: ' + s, 'VOCAB_DATE');
  if (Utilities.formatDate(t, 'Asia/Seoul', 'yyyy-MM-dd') !== s) throw ewErr_('학습일이 올바르지 않습니다(없는 날짜): ' + s, 'VOCAB_DATE');
  return s;
}

function ewVocabBody_(a) {
  a = a || {};
  var sid = ewNorm_(a.studentId || a['학생ID']).toUpperCase();
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var stu = null, all = ewStudents_();
  for (var i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) stu = all[i];
  if (!stu) throw ewErr_('학생 명부(학생관리)에서 학생을 찾지 못했습니다: ' + sid, 'NO_STUDENT');
  var date = ewVocabDate_(a['학습일'] != null ? a['학습일'] : (a.학습일 || a.date));
  var total = ewVocabInt_(a['총문항수'] != null ? a['총문항수'] : a.total, '총 문항수');
  var correct = ewVocabInt_(a['맞은개수'] != null ? a['맞은개수'] : a.correct, '맞은 개수');
  if (total < 1 || total > EW.VOCAB_MAX_TOTAL) throw ewErr_('총 문항수는 1~' + EW.VOCAB_MAX_TOTAL + ' 사이로 입력하세요.', 'VOCAB_TOTAL');
  if (correct < 0 || correct > total) throw ewErr_('맞은 개수는 0~' + total + ' 사이여야 합니다(총 문항수 이하).', 'VOCAB_CORRECT');
  var day = ewNorm_(a.day != null ? a.day : (a['Day메모'] || a['시험명']));
  if (day.length > EW.VOCAB_MAX_DAY) throw ewErr_('Day/시험명 메모는 ' + EW.VOCAB_MAX_DAY + '자 이내로 입력하세요.', 'VOCAB_DAY');
  var comment = ewNorm_(a['코멘트'] != null ? a['코멘트'] : a.comment);
  if (comment.length > EW.VOCAB_MAX_COMMENT) throw ewErr_('선생님 코멘트는 ' + EW.VOCAB_MAX_COMMENT + '자 이내로 입력하세요.', 'VOCAB_COMMENT');
  return { stu: stu, studentId: sid, date: date, total: total, correct: correct, day: day, comment: comment };
}

/** 화면이 쓰는 학생 목록 — 단어시험은 전 학년(초·중·고) 공통이다. */
function ewWbVocabStudents(a) {
  a = a || {};
  var t = ewAuth_(a);
  /* v4.1 — 단어시험도 영어 수강생만(테스트 계정은 항상) */
  var en = ewEnglishOnly_(ewStudents_());
  var all = en.list;
  var out = [];
  for (var i = 0; i < all.length; i++) {
    out.push({
      id: all[i].id, name: all[i].name, grade: all[i].grade, cls: all[i].cls,
      inScope: ewInScope_(t, all[i]) ? 'Y' : 'N'
    });
  }
  return ewOk_({
    students: out, count: out.length, today: ewToday_(),
    allCount: en.total, flt: { applied: en.applied, total: en.total, hidden: en.hidden, shown: out.length },
    teacher: { name: t.name, scope: t.scope, admin: t.admin },
    forward: !!ewProp_('WAE3T_EXEC'), warn: ewProp_('WAE3T_EXEC') ? '' : '영어 QR 앱(WAE3T) 주소가 설정되지 않아 안내문을 이 앱이 직접 만듭니다(단어시험 줄만).'
  });
}

function ewWbVocabSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var b = ewVocabBody_(a);
  /* v5.4 — 코멘트는 ③ 코멘트와 같은 통로(영어_코멘트 한 줄)에 먼저 남긴다.
     · 글자를 적었으면 그 문구로 덮어쓴다(예전 문구는 안내문 코멘트 자리를 찾는 데 쓴다).
     · 빈칸인데 화면이 그 날 코멘트를 불러온 뒤였다면(cmKnown) 지운 것으로 본다. */
  var cmUp = null;
  var cmKnown = !!(a.cmKnown || a.commentKnown || a['코멘트확인']);
  if (b.comment) {
    cmUp = ewCommentUpsert_(b.studentId, b.stu.name, b.date, b.comment, t.name);
  } else if (cmKnown) {
    cmUp = ewCommentDelete_(b.studentId, b.date);
  }
  /* 안내문(메시지)에 들어갈 코멘트 — 어느 탭에서 썼든 영어_코멘트의 지금 문구를 쓴다 */
  var effComment = ewCommentText_(b.studentId, b.date);
  if (!effComment) effComment = b.comment;
  var b2 = { stu: b.stu, studentId: b.studentId, date: b.date, total: b.total, correct: b.correct,
             day: b.day, comment: effComment };
  if (cmUp) {
    /* 그 날 안내문(초안)의 코멘트 자리도 같은 문구로 맞춘다 — WAE3T 로 넘길 때도 여기서 먼저 맞춘다 */
    ewCommentNoticeSync_(b.studentId, b.date, cmUp.oldText, b.comment, t.name);
  }
  var exec = ewProp_('WAE3T_EXEC');
  var fwdErr = '';
  if (exec) {
    /* 1순위: 기존 영어 QR 앱의 검증된 저장·안내 경로로 그대로 넘긴다 */
    try {
      var fwd = ewVocabForward_(exec, b2, t.name, a.wtoken);
      if (fwd && fwd.ok !== false && (fwd['저장'] || fwd.notice || fwd['안내'])) {
        var nn = fwd['안내'] || {};
        /* v5.4 — 영어 QR 앱이 그 날 안내 줄을 만들었을 수 있으니, 그 줄에 코멘트가 빠져 있으면 채운다.
           (이미 들어 있으면 ewNoticeComment_ 가 아무것도 바꾸지 않는다) */
        var ntF = null;
        try { ntF = ewCommentNoticeSync_(b.studentId, b.date, '', effComment, t.name); } catch (eNF) { ntF = null; }
        return ewOk_({
          경로: 'WAE3T', 저장: fwd['저장'] || {}, 안내: nn, 안내문: fwd['안내문'] || '',
          간이: false, '코멘트': effComment, 안내문조정: ntF, message: ewVocabMsg_(b2, nn)
        });
      }
      fwdErr = (fwd && fwd.error) || '영어 QR 앱이 저장 결과를 돌려주지 않았습니다.';
    } catch (eF) {
      /* 넘기기 실패 → 아래 직접 기록으로 이어 간다(점수는 반드시 남긴다) */
      fwdErr = String((eF && eF.message) || eF);
    }
  }
  var out = ewVocabDirect_(b2, t.name);
  return ewOk_({
    경로: '직접기록', 저장: out['저장'], 안내: out['안내'], 안내문: out['안내문'], 간이: true,
    전달오류: fwdErr, '코멘트': effComment, message: ewVocabMsg_(b2, out['안내'])
  });
}

function ewVocabMsg_(b, notice) {
  var st = (notice && (notice['상태'] || notice.state)) || '승인대기';
  var al = (notice && (notice['알자발송상태'] || notice.alja)) || '대기';
  return b.stu.name + ' · ' + b.date + ' · 단어 ' + b.correct + '/' + b.total
    + (b.day ? ' (' + b.day + ')' : '') + ' 저장 · 안내 ' + st + ' · 알자 ' + al;
}

/** WAE3T 웹앱의 wae3tRun({action:'vocab_manual_save'}) 호출 — 실패는 예외로 알린다. */
function ewVocabForward_(exec, b, teacherName, wtoken) {
  var token = ewNorm_(wtoken) || ewProp_('WAE3T_TEACHER_TOKEN');
  if (!token) throw ewErr_('영어 QR 앱 교사 토큰이 없습니다.', 'VOCAB_TOKEN');
  var payload = {
    bridge: 1, fn: 'wae3tRun',
    args: [{
      action: 'vocab_manual_save', token: token,
      studentId: b.studentId, '학습일': b.date, '총문항수': b.total, '맞은개수': b.correct,
      day: b.day, '코멘트': b.comment, teacher: teacherName || '선생님'
    }]
  };
  var res = UrlFetchApp.fetch(exec, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify(payload)
  });
  var code = res && res.getResponseCode ? res.getResponseCode() : 0;
  var text = res && res.getContentText ? res.getContentText() : '';
  var j = null;
  try { j = JSON.parse(text); } catch (e) { j = null; }
  if (!j) throw ewErr_('영어 QR 앱 응답을 읽지 못했습니다(HTTP ' + code + ').', 'VOCAB_FWD');
  return j;
}

/* ── 직접 기록(넘길 곳이 없을 때) — 기존 시트는 읽고 고치기만 하고 새로 만들지 않는다 ── */
function ewVocabDirect_(b, teacherName) {
  var ss = ewSs_();
  var led = ss.getSheetByName(EW.SHEET_LEDGER);
  if (!led) throw ewErr_('「' + EW.SHEET_LEDGER + '」 시트를 찾지 못했습니다. 영어 QR 앱(WAE3T) 주소를 스크립트 속성 WAE3T_EXEC 에 넣거나, 이 시트가 있는 스프레드시트에 이 GAS를 붙여 주세요.', 'NO_LEDGER');
  var rd = ewRead_(EW.SHEET_LEDGER, EW_LEDGER_HEAD);
  var at = ewNow_();
  var score = Math.round(b.correct / b.total * 100);
  var prevRow = -1, prev = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o['시험유형']) !== EW.VOCAB_TYPE) continue;
    if (String(o['학생ID']).toUpperCase() !== b.studentId) continue;
    if (ewNorm_(o['시험일']) !== b.date) continue;
    if (ewNorm_(o['교재명']) !== b.day) continue;
    prevRow = i + 2; prev = o;
  }
  var uid = prev ? ewNorm_(prev.exam_uid) : ('EX-MV' + Utilities.getUuid().replace(/-/g, '').slice(0, 14).toUpperCase());
  var body = {
    exam_uid: uid, '학생ID': b.studentId, '학생이름': b.stu.name, '학년': b.stu.grade,
    '시험유형': EW.VOCAB_TYPE, '교재ID': '', '교재명': b.day, '학습단계': EW.VOCAB_STAGE,
    '회차': 1, '시험일': b.date, '문항수': b.total, '출제구성JSON': '[]',
    '상태': '채점완료', '채점경로': EW.VOCAB_PATH, '점수': score,
    '오답번호JSON': JSON.stringify({ '직접입력': true, '맞은개수': b.correct, '오답수': b.total - b.correct }),
    '출력요청ID': '', '생성일시': prev ? ewNorm_(prev['생성일시']) : at, '확정일시': at
  };
  if (prevRow > 0) ewUpdate_(rd, prevRow, body); else rd.sh.appendRow(ewArr_(rd, body));
  var notice = ewVocabNotice_(b, teacherName, at);
  return {
    '저장': {
      exam_uid: uid, '학생ID': b.studentId, '학생이름': b.stu.name, '학년': b.stu.grade,
      '학습일': b.date, day: b.day, '문항수': b.total, '맞은개수': b.correct,
      '오답수': b.total - b.correct, '점수': score, '상태': '채점완료', '갱신': prevRow > 0
    },
    '안내': notice, '안내문': notice['안내문']
  };
}

/** 학부모 일괄안내 1행 — 상태 승인대기 · 알자발송상태 대기 (문자·알자 자동 발송 없음) */
function ewVocabNotice_(b, teacherName, at) {
  var ss = ewSs_();
  var sh = ss.getSheetByName(EW.SHEET_NOTICE) || ss.getSheetByName(EW.SHEET_NOTICE2);
  if (!sh) throw ewErr_('「' + EW.SHEET_NOTICE + '」 시트를 찾지 못했습니다. 학원 스프레드시트에 이 GAS를 붙여 주세요.', 'NO_NOTICE');
  var name = sh.getName();
  var rd = ewRead_(name, EW_NOTICE_HEAD);
  var text = ewVocabNoticeText_(b);
  var hit = -1, base = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (String(o['학생ID']).toUpperCase() !== b.studentId) continue;
    if (ewDateStr_(o['학습일']) !== b.date) continue;
    hit = i + 2; base = o;
  }
  var state = '승인대기', alja = '대기', reason = '';
  if (hit > 0) {
    var was = ewNorm_(base['상태']);
    var approved = was === '승인완료' || was === '발송제외';
    var row = {
      '학생ID': b.studentId, '학습일': b.date, '학생명': b.stu.name,
      '안내문': approved ? String(base['안내문'] == null ? '' : base['안내문']) : text,
      '상태': was || '승인대기', '최종수정시각': at, '수정자': teacherName || '자동',
      '승인시각': ewNorm_(base['승인시각']), '승인자': ewNorm_(base['승인자']),
      '원본자동안내문': text, '초안기준해시': ewVocabHash_(text), '검증버전': 'elem-notice-v1',
      '알자발송상태': ewNorm_(base['알자발송상태']) || '대기',
      '알자전송일시': ewNorm_(base['알자전송일시']), '알자발송메모': ewNorm_(base['알자발송메모'])
    };
    ewUpdate_(rd, hit, row);
    state = was || '승인대기'; alja = row['알자발송상태'];
    if (approved) reason = was + ' 상태라 안내문은 그대로 두고 원본만 갱신했습니다.';
    return { '반영': !approved, '새행': false, '상태': state, '알자발송상태': alja, '사유': reason, '안내문': text };
  }
  var row2 = {
    '학생ID': b.studentId, '학습일': b.date, '학생명': b.stu.name, '안내문': text,
    '상태': '승인대기', '최종수정시각': at, '수정자': teacherName || '자동',
    '승인시각': '', '승인자': '', '원본자동안내문': text, '초안기준해시': ewVocabHash_(text),
    '검증버전': 'elem-notice-v1', '알자발송상태': '대기', '알자전송일시': '', '알자발송메모': ''
  };
  rd.sh.appendRow(ewArr_(rd, row2));
  return { '반영': true, '새행': true, '상태': '승인대기', '알자발송상태': '대기', '사유': '', '안내문': text };
}

function ewVocabHash_(s) {
  var h = 0, t = String(s || '');
  for (var i = 0; i < t.length; i++) { h = (h * 31 + t.charCodeAt(i)) % 1000000007; }
  return 'h' + h;
}

var EW_WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 기존 확정 포맷(2026-11-24) 뼈대 그대로 — 그 날 단어시험 줄을 모두 적는다(Day가 다르면 둘 다) */
function ewVocabNoticeText_(b) {
  /* 날짜 표기는 문자열에서 바로 만든다(스크립트 시간대·SimpleDateFormat 패턴에 기대지 않게) */
  var md = Number(b.date.slice(5, 7)) + '/' + Number(b.date.slice(8, 10));
  var wd = EW_WEEK[new Date(b.date + 'T00:00:00Z').getUTCDay()];
  var lines = [];
  lines.push('안녕하세요 ');
  lines.push(md + '(' + wd + ')');
  lines.push(b.stu.name + '학생의 학습안내입니다.');
  lines.push('');
  lines.push('<영어>');
  var rows = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_LEDGER);
    if (sh) {
      var rd = ewRead_(EW.SHEET_LEDGER, EW_LEDGER_HEAD);
      for (var i = 0; i < rd.rows.length; i++) {
        var o = ewRow_(rd, rd.rows[i]);
        if (ewNorm_(o['시험유형']) !== EW.VOCAB_TYPE) continue;
        if (String(o['학생ID']).toUpperCase() !== b.studentId) continue;
        if (ewNorm_(o['시험일']) !== b.date) continue;
        rows.push(o);
      }
    }
  } catch (e) { rows = []; }
  if (!rows.length) rows = [{ '교재명': b.day, '문항수': b.total, '오답번호JSON': JSON.stringify({ '맞은개수': b.correct }) }];
  rows.sort(function (x, y) {
    return String(x['확정일시'] || x['생성일시'] || '').localeCompare(String(y['확정일시'] || y['생성일시'] || ''));
  });
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var n = Number(row['문항수'] || 0);
    var parse = {};
    try { parse = JSON.parse(String(row['오답번호JSON'] || '{}')) || {}; } catch (e2) { parse = {}; }
    var ok = parse['맞은개수'] != null ? Number(parse['맞은개수']) : Math.round(n * Number(row['점수'] || 0) / 100);
    var day = ewNorm_(row['교재명']);
    lines.push('- 단어 test' + (day ? ' (' + day + ')' : '') + ' - ' + ok + ' / ' + n);
  }
  if (b.comment) { lines.push(''); lines.push('"' + b.comment + '"'); }
  lines.push('');
  lines.push('');
  lines.push('감사합니다.');
  lines.push('');
  lines.push('<위너스 영수학원>');
  return lines.join('\n');
}

function ewWbVocabList(a) {
  a = a || {};
  ewAuth_(a);
  var ss = ewSs_();
  var sh = ss.getSheetByName(EW.SHEET_LEDGER);
  if (!sh) return ewOk_({ rows: [], total: 0, warn: '「' + EW.SHEET_LEDGER + '」 시트가 없어 목록을 읽지 못했습니다.' });
  var rd = ewRead_(EW.SHEET_LEDGER, EW_LEDGER_HEAD);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var limit = parseInt(String(a.limit || EW.VOCAB_LIST_LIMIT), 10) || EW.VOCAB_LIST_LIMIT;
  var notices = {};
  try {
    var ns = ss.getSheetByName(EW.SHEET_NOTICE) || ss.getSheetByName(EW.SHEET_NOTICE2);
    if (ns) {
      var nrd = ewRead_(ns.getName(), EW_NOTICE_HEAD);
      for (var z = 0; z < nrd.rows.length; z++) {
        var no = ewRow_(nrd, nrd.rows[z]);
        notices[String(no['학생ID']).toUpperCase() + '|' + ewDateStr_(no['학습일'])] = { '상태': ewNorm_(no['상태']), '알자발송상태': ewNorm_(no['알자발송상태']) };
      }
    }
  } catch (eN) { notices = {}; }
  var rows = [];
  /* v5.4 — 그 날 ③ 코멘트(영어_코멘트)도 함께 돌려준다 — 목록에서 어떤 코멘트를 썼는지 바로 보이게 */
  var cmts = {};
  try {
    var crd = ewRead_(EW.SHEET_COMMENT, EW_HDR.comment);
    for (var c = 0; c < crd.rows.length; c++) {
      var co = ewRow_(crd, crd.rows[c]);
      var ck = ewNorm_(co.studentId).toUpperCase() + '|' + ewDateStr_(co.date);
      cmts[ck] = { text: String(co.text == null ? '' : co.text), teacher: ewNorm_(co.teacher), at: ewAtStr_(co.at) };
    }
  } catch (eC) { cmts = {}; }
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o['시험유형']) !== EW.VOCAB_TYPE) continue;
    var id = String(o['학생ID']).toUpperCase();
    if (sid && id !== sid) continue;
    var n = parseInt(String(o['문항수']).replace(/[^0-9]/g, ''), 10) || 0;
    var parse = {};
    try { parse = JSON.parse(String(o['오답번호JSON'] || '{}')) || {}; } catch (eP) { parse = {}; }
    var ok = parse['맞은개수'] != null ? Number(parse['맞은개수']) : Math.round(n * Number(o['점수'] || 0) / 100);
    var nt = notices[id + '|' + ewDateStr_(o['시험일'])] || {};
    var cm = cmts[id + '|' + ewDateStr_(o['시험일'])] || null;
    rows.push({
      exam_uid: ewNorm_(o.exam_uid), studentId: id, student: ewNorm_(o['학생이름']), grade: ewNorm_(o['학년']),
      date: ewDateStr_(o['시험일']), day: ewNorm_(o['교재명']), total: n, correct: ok, wrong: n - ok,
      score: o['점수'] === '' ? null : Number(o['점수']), state: ewNorm_(o['상태']),
      noticeState: nt['상태'] || '', alja: nt['알자발송상태'] || '', at: ewAtStr_(o['확정일시']) || ewAtStr_(o['생성일시']),
      comment: cm ? cm.text : '', commentTeacher: cm ? cm.teacher : '', commentAt: cm ? cm.at : ''
    });
  }
  rows.sort(function (x, y) { return String(y.date + ' ' + y.at).localeCompare(String(x.date + ' ' + x.at)); });
  return ewOk_({ rows: rows.slice(0, limit), total: rows.length, today: ewToday_() });
}

/* ═══════════════════════════════════════════════════════════════════
   7-D. 방안 C(2026-12-13 v4.2) — 인쇄 지면에 문제 싣기
     · 누적영문법N제 L2/L3: 비공개 Drive(rhew0625@gmail.com)의 문항 크롭 이미지를
       교사 핀을 통과한 요청에만 base64 Data URL 로 돌려준다(공개 저장소에 Drive ID·저작물이 남지 않게).
     · 천일문 기본: 시트 answers 열의 영어 예문을 지면에 그대로 싣는다(한국어 해석 없이 — 본책과 같다).
     · 조회는 쪽(pNNN) 폴더 단위로 CacheService 에 올려 두고, 문항 번호는
       교재 데이터 nos 의 "그 쪽 안에서 몇 번째"로 qNNN.png 를 고른다
       (L2는 쪽을 넘어 번호가 이어지는 쪽이 있어 파일 이름 = 번호가 아니다).
   ═══════════════════════════════════════════════════════════════════ */

/** 교재 ID 비교용 키 — 대소문자·공백·밑줄·괄호를 없앤다. */
function ewQKey_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[\s_\-()\[\]{}\u00b7.]/g, '');
}

function ewQPropMap_(propKey) {
  var raw = ewPropGet_(propKey);
  if (!raw) return {};
  var obj = null;
  try { obj = JSON.parse(raw); } catch (e) { obj = null; }
  if (!obj || typeof obj !== 'object') return {};
  var out = {};
  for (var k in obj) {
    if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
    out[ewQKey_(k)] = obj[k];
  }
  return out;
}

/** 교재 ID → 문항 크롭 폴더 이름(nujuk_lv2 / nujuk_lv3). 없으면 ''(이미지 모드 아님). */
function ewQimgFolderFor_(bookId) {
  var over = ewQPropMap_(EW.QIMG_BOOKS_PROP);
  var key = ewQKey_(bookId);
  if (over[key]) return String(over[key]);
  if (!key) return '';
  /* 수능독해 FLOW 1~3 (교재 ID 예: 수능독해FLOW_LEVEL1 / suneung-flow-level2) */
  if (/수능독해|suneung/.test(key)) {
    var sf = key.match(/level\s*([123])/) || key.match(/lv\s*([123])/) || key.match(/flow\s*([123])/) || key.match(/([123])\s*권/);
    if (sf) return 'suneung_lv' + sf[1];
  }
  var lv = '';
  var m = key.match(/level\s*([23])/) || key.match(/lv\s*([23])/) || key.match(/n제\s*([23])/);
  if (m) lv = m[1];
  if (!lv && /level3/.test(key)) lv = '3';
  if (!lv && /level2/.test(key)) lv = '2';
  if (!lv) return '';
  if (!/누적|nujek|n제/.test(key)) return '';
  return 'nujuk_lv' + lv;
}

/** 예문 텍스트를 문제로 싣는 교재인가 — 천일문(기본) 계열. */
function ewTextBook_(bookId) {
  var over = ewQPropMap_(EW.TEXT_BOOKS_PROP);
  var key = ewQKey_(bookId);
  if (over[key]) return true;
  return /천일문|cheunilmun|1001sentences/.test(key);
}

/** 인쇄 지면 모드 — image(크롭 그림) / text(예문 텍스트) / plain(옛 방식: 번호+여백). */
function ewBookMode_(bookId) {
  if (ewQimgFolderFor_(bookId)) return 'image';
  if (ewTextBook_(bookId)) return 'text';
  return 'plain';
}

/** CROP_ROOT_FOLDER_ID — 스크립트 속성 → 상수 순서. */
function ewQimgRootId_() {
  var id = ewPropGet_(EW.QIMG_ROOT_PROP);
  if (!id) id = String(EW.QIMG_ROOT_FOLDER_ID || '');
  return ewNorm_(id);
}

function ewQimgRoot_() {
  var id = ewQimgRootId_();
  if (!id) throw ewErr_('문제 이미지 폴더가 아직 설정되지 않았습니다. Apps Script 「프로젝트 설정 → 스크립트 속성」에 CROP_ROOT_FOLDER_ID 를 넣어 주세요.', 'QIMG_CONF');
  try { return DriveApp.getFolderById(id); }
  catch (e) {
    throw ewErr_('문제 이미지 폴더를 열지 못했습니다. CROP_ROOT_FOLDER_ID 와 그 폴더의 공유(보기) 권한을 확인해 주세요.', 'QIMG_CONF');
  }
}

function ewQimgSub_(parent, name) {
  if (!parent || !name) return null;
  try {
    var it = parent.getFoldersByName(String(name));
    if (it && it.hasNext()) return it.next();
  } catch (e) { return null; }
  return null;
}

function ewPad3_(page) {
  var n = String(parseInt(String(page).replace(/[^0-9]/g, ''), 10));
  while (n.length < 3) n = '0' + n;
  return n;
}

/**
 * 한 쪽의 문항 그림 목록 { "1": {id,size}, "2": ... } — qNNN.png 의 번호를 키로 쓴다.
 * 쪽 폴더를 한 번만 훑고 CacheService(QIMG_CACHE_SEC)에 올려 둔다(전체 7,410장 순회 금지).
 * 폴더가 없으면 null(자산 없음) — 호출 쪽이 폴백 문구로 처리한다.
 */
function ewQimgPageMap_(folderName, page) {
  var ck = 'ew_qp_' + folderName + '_' + ewPad3_(page);
  var cache = ewCache_();
  if (cache) {
    var raw = null;
    try { raw = cache.get(ck); } catch (e) { raw = null; }
    if (raw) {
      try {
        var hit = JSON.parse(raw);
        if (hit && hit.__empty) return null;
        return hit;
      } catch (e2) { /* 깨진 캐시는 무시하고 다시 만든다 */ }
    }
  }
  var root = ewQimgRoot_();
  var bk = ewQimgSub_(root, folderName);
  if (!bk) return null;
  var pg = ewQimgSub_(bk, 'p' + ewPad3_(page)) || ewQimgSub_(bk, 'p' + String(page)) || ewQimgSub_(bk, String(page));
  if (!pg) {
    if (cache) { try { cache.put(ck, JSON.stringify({ __empty: 1 }), 300); } catch (e3) { } }
    return null;
  }
  var map = {}, files = null;
  try { files = pg.getFiles(); } catch (e4) { files = null; }
  if (files) {
    while (files.hasNext()) {
      var f = files.next();
      var nm = '';
      try { nm = f.getName(); } catch (e5) { nm = ''; }
      var m = /^q0*(\d+)\.(png|jpe?g|webp|gif)$/i.exec(nm);
      if (!m) continue;
      var size = 0;
      try { size = Number(f.getSize()) || 0; } catch (e6) { size = 0; }
      map[String(parseInt(m[1], 10))] = { id: f.getId(), size: size };
    }
  }
  if (cache) { try { cache.put(ck, JSON.stringify(map), EW.QIMG_CACHE_SEC); } catch (e7) { } }
  return map;
}

/* 한 호출 안에서 교재 구조를 여러 번 읽지 않게 하는 메모(실행 인스턴스마다 새로 시작된다). */
var EW_QMAP_MEMO = {};

/**
 * 문항 번호 → 그 쪽 안에서의 차례(1부터). qNNN.png 의 N 이다.
 * L2 는 쪽을 넘어 번호가 이어지는 쪽(예: 32쪽 10~17번)이 있어 번호 그대로 쓰면 어긋난다.
 */
function ewQimgIndex_(bookId, page, no) {
  var m = EW_QMAP_MEMO[bookId];
  if (!m) { m = ewBookPagesMap_(bookId); EW_QMAP_MEMO[bookId] = m; }
  var rec = m[String(page)];
  if (!rec || !rec.nos || !rec.nos.length) return 0;
  var at = rec.nos.indexOf(no);
  return at < 0 ? 0 : at + 1;
}

/** "교재|쪽|번호" — 화면과 서버가 주고받는 문항 열쇠. */
function ewQimgKeyOf_(bookId, page, no) {
  return String(bookId) + '|' + String(parseInt(String(page).replace(/[^0-9]/g, ''), 10) || '') + '|' + String(parseInt(String(no).replace(/[^0-9]/g, ''), 10) || '');
}

/**
 * 문항 그림 배치 조회 — 교사 핀이 있어야만 동작한다.
 *   입력: { pin, items:[{bookId,page,no} | "교재|쪽|번호"] }
 *   출력: { images:{ "교재|쪽|번호":"data:image/png;base64,…" }, failed:[{key,reason}], count, bytes, deferred }
 *   · Drive 파일 ID 는 응답에 넣지 않는다(공개 저장소·브라우저에 남지 않게).
 *   · 일부 실패는 failed 로 알리고 나머지는 정상 반환 — 화면은 그 자리에 안내 문구를 둔다.
 */
function ewWbQuestionImages(a) {
  a = a || {};
  var t = ewAuth_(a);
  var items = a.items;
  if (Object.prototype.toString.call(items) !== '[object Array]' || !items.length) {
    throw ewErr_('불러올 문항이 없습니다.', 'NO_ITEMS');
  }
  if (items.length > EW.QIMG_MAX_BATCH) {
    throw ewErr_('문제 이미지는 한 번에 ' + EW.QIMG_MAX_BATCH + '문항까지 불러옵니다(나눠서 요청하세요).', 'QIMG_BATCH');
  }
  var images = {}, failed = [], bytes = 0, deferred = 0, pmapMemo = {};
  for (var i = 0; i < items.length; i++) {
    var one = items[i];
    var bk = '', pg = 0, no = 0;
    if (one && typeof one === 'object') {
      bk = ewNorm_(one.bookId);
      pg = parseInt(String(one.page).replace(/[^0-9]/g, ''), 10);
      no = parseInt(String(one.no).replace(/[^0-9]/g, ''), 10);
    } else {
      var parts = String(one == null ? '' : one).split('|');
      no = parseInt(parts.pop(), 10);
      pg = parseInt(parts.pop(), 10);
      bk = parts.join('|');
    }
    var key = ewQimgKeyOf_(bk, pg, no);
    if (!bk || !pg || !no) { failed.push({ key: key, reason: 'BAD_ITEM' }); continue; }
    if (bytes >= EW.QIMG_MAX_BYTES_CALL) { failed.push({ key: key, reason: 'DEFER' }); deferred++; continue; }
    var folder = ewQimgFolderFor_(bk);
    if (!folder) { failed.push({ key: key, reason: 'NO_ASSET' }); continue; }
    var idx = ewQimgIndex_(bk, pg, no);
    if (!idx) { failed.push({ key: key, reason: 'NO_NUMBER' }); continue; }
    var pmk = folder + '|' + pg;
    var pageMap = pmapMemo[pmk];
    if (pageMap === undefined) { pageMap = ewQimgPageMap_(folder, pg); pmapMemo[pmk] = pageMap; }
    if (!pageMap) { failed.push({ key: key, reason: 'NO_PAGE' }); continue; }
    var ent = pageMap[String(idx)];
    if (!ent || !ent.id) { failed.push({ key: key, reason: 'NO_FILE' }); continue; }
    if (ent.size && ent.size > EW.QIMG_MAX_BYTES) { failed.push({ key: key, reason: 'TOO_BIG' }); continue; }
    var dataUrl = '';
    try {
      var blob = DriveApp.getFileById(ent.id).getBlob();
      var mime = 'image/png';
      try { mime = blob.getContentType() || mime; } catch (eM) { mime = 'image/png'; }
      dataUrl = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
    } catch (eR) {
      failed.push({ key: key, reason: 'READ_FAIL' }); continue;
    }
    images[key] = dataUrl;
    bytes += dataUrl.length;
  }
  return ewOk_({
    images: images, failed: failed, count: Object.keys(images).length,
    bytes: bytes, deferred: deferred, batch: EW.QIMG_MAX_BATCH,
    teacher: t.name, version: EW.VERSION
  });
}

/**
 * 교재별 인쇄 지면 모드 확인(교사 핀) — 배포 점검용.
 * Drive 폴더 ID 자체는 돌려주지 않고, 설정 여부만 알려 준다.
 */
function ewWbBookModes(a) {
  a = a || {};
  ewAuth_(a);
  var books = ewBooks_(), out = [];
  for (var i = 0; i < books.length; i++) {
    var b = books[i];
    out.push({
      bookId: b.bookId, title: b.title, grade: b.grade, pages: b.pages,
      mode: ewBookMode_(b.bookId), folder: ewQimgFolderFor_(b.bookId)
    });
  }
  return ewOk_({
    rootConfigured: !!ewQimgRootId_(), books: out,
    batch: EW.QIMG_MAX_BATCH, maxBytes: EW.QIMG_MAX_BYTES, version: EW.VERSION
  });
}

/* ═══════════ 7-D. 단어 시험지 — WINNERS_단어장목록 / WINNERS_단어장항목 (읽기만) ═══════════
   · 교사가 단어장을 고르면 그 단어장의 단어(번호·영단어·뜻·단원)를 전부 돌려준다.
   · 화면(⑥ 단어시험)이 그 단어로 시험지를 만들어 브라우저 인쇄로 바로 뽑는다.
   · 이 함수는 쓰기가 없다 — 단어장 시트는 초등 태블릿 앱도 함께 쓰므로 건드리지 않는다. */
function ewWbWords(a) {
  a = a || {};
  ewAuth_(a);
  var want = ewNorm_(a.vocabId);
  var books = [], items = [], total = {};
  var shI = null, shB = null;
  try { shI = ewSs_().getSheetByName(EW.SHEET_WORDITEM); } catch (e) { shI = null; }
  try { shB = ewSs_().getSheetByName(EW.SHEET_WORDBOOK); } catch (e) { shB = null; }
  if (shI) {
    var vi = shI.getDataRange().getValues();
    for (var i = 1; i < vi.length; i++) {
      var r = vi[i] || [];
      var vid = ewNorm_(r[0]);
      if (!vid) continue;
      total[vid] = (total[vid] || 0) + 1;
      if (!want || vid !== want) continue;
      var word = ewNorm_(r[2]);
      if (!word) continue;
      var no = parseInt(String(r[1]).replace(/[^0-9]/g, ''), 10);
      items.push({ no: isNaN(no) ? items.length + 1 : no, word: word, mean: ewNorm_(r[3]), unit: ewNorm_(r[4]) });
    }
  }
  if (shB) {
    var vb = shB.getDataRange().getValues();
    for (var b = 1; b < vb.length; b++) {
      var rb = vb[b] || [];
      var id = ewNorm_(rb[0]);
      if (!id) continue;
      books.push({ vocabId: id, title: ewNorm_(rb[1]) || id,
                   total: total[id] || parseInt(ewNorm_(rb[2]), 10) || 0 });
    }
  }
  items.sort(function (x, y) { return x.no - y.no; });
  var units = [], seen = {};
  for (var u = 0; u < items.length; u++) {
    var un = items[u].unit || '';
    if (!un || seen[un]) continue;
    seen[un] = 1;
    units.push({ unit: un, n: items.filter(function (x) { return (x.unit || '') === un; }).length });
  }
  return ewOk_({ books: books, vocabId: want, words: items, count: items.length, units: units,
                 version: EW.VERSION });
}

/* ══════════════════════════════════════════════════════════════════════
   9. v5.0 (2026-12-16) — 단어 숙제(공책 사진·발음 녹음) · 누적 단어 테스트 · 폰 자동 인쇄
   · 학생 화면(?mode=wordhw)은 교사 핀이 아니라 「출결번호(PIN) 4자리」로 들어온다(v5.1).
     PIN 에 맞는 학생만 ewWbHwPinLookup 이 돌려준다(전체 명단 비노출).
     테스트 계정(이름 또는 재원상태에 「테스트」)은 출결번호가 없으면 기본 PIN 으로 들어온다(점검·시연용).
   · 올린 사진·녹음은 스크립트 계정(rhew0625)의 비공개 Drive 폴더
     「WINNERS_영어단어숙제/<날짜>/<제출ID>_<이름>」에만 저장한다(공개 저장소에 올리지 않는다).
   · 「자동 인쇄 걸기」는 화면이 만든 PDF(base64)를 Drive 「학원_인쇄대기」 폴더에 넣는다 —
     학원 PC 의 PrintAgent_Academy.ps1 이 그 폴더를 10초마다 보고 종이로 뽑는다.
   ══════════════════════════════════════════════════════════════════════ */

/** 단어장(목록·항목) 읽기 — 화면 여러 곳이 같이 쓴다(읽기 전용). */
function ewVocabBooks_() {
  var books = [], items = {}, total = {}, i;
  var shI = null, shB = null;
  try { shI = ewSs_().getSheetByName(EW.SHEET_WORDITEM); } catch (e) { shI = null; }
  try { shB = ewSs_().getSheetByName(EW.SHEET_WORDBOOK); } catch (e) { shB = null; }
  if (shI) {
    var vi = shI.getDataRange().getValues();
    for (i = 1; i < vi.length; i++) {
      var r = vi[i] || [];
      var vid = ewNorm_(r[0]);
      if (!vid) continue;
      var word = ewNorm_(r[2]);
      if (!word) continue;
      total[vid] = (total[vid] || 0) + 1;
      if (!items[vid]) items[vid] = [];
      var no = parseInt(String(r[1]).replace(/[^0-9]/g, ''), 10);
      items[vid].push({ no: isNaN(no) ? items[vid].length + 1 : no, word: word, mean: ewNorm_(r[3]), unit: ewNorm_(r[4]) });
    }
  }
  if (shB) {
    var vb = shB.getDataRange().getValues();
    for (i = 1; i < vb.length; i++) {
      var rb = vb[i] || [];
      var id = ewNorm_(rb[0]);
      if (!id) continue;
      books.push({ vocabId: id, title: ewNorm_(rb[1]) || id, total: total[id] || parseInt(ewNorm_(rb[2]), 10) || 0 });
    }
  }
  for (var k in items) {
    if (!Object.prototype.hasOwnProperty.call(items, k)) continue;
    items[k].sort(function (x, y) { return x.no - y.no; });
  }
  return { books: books, items: items };
}

/** 단어장 한 권의 Day 목록(단원) — [{unit, n}] */
function ewVocabUnits_(items) {
  var seen = {}, out = [];
  for (var i = 0; i < (items || []).length; i++) {
    var u = items[i].unit || '';
    if (!u || seen[u]) continue;
    seen[u] = 1;
    out.push({ unit: u, n: 0 });
  }
  for (var j = 0; j < out.length; j++) {
    var c = 0;
    for (var q = 0; q < items.length; q++) if ((items[q].unit || '') === out[j].unit) c++;
    out[j].n = c;
  }
  return out;
}

function ewDayNo_(u) {
  var m = String(u == null ? '' : u).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

/** 학생 확인 — 이름(학생ID) + 출결번호 4자리. 테스트 계정은 통과. */
function ewHwStudent_(a) {
  a = a || {};
  var sid = ewNorm_(a.studentId).toUpperCase();
  if (!sid) throw ewErr_('학생을 먼저 골라 주세요.', 'NO_STUDENT');
  var all = ewStudents_(), s = null;
  for (var i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) { s = all[i]; break; }
  if (!s) throw ewErr_('학생 명단에서 찾지 못했습니다. 이름을 다시 골라 주세요.', 'NO_STUDENT');
  if (ewIsTestAccount_(s)) return s;
  var att = String(s.att == null ? '' : s.att).replace(/[^0-9]/g, '');
  var code = String(a.code == null ? '' : a.code).replace(/[^0-9]/g, '');
  if (!att) throw ewErr_('출결번호가 등록되어 있지 않습니다 — 선생님께 알려 주세요.', 'NO_CODE');
  if (code !== att && code !== att.slice(-4)) throw ewErr_('출결번호가 맞지 않아요. 다시 눌러 주세요.', 'BAD_CODE');
  return s;
}

/** 숙제 파일을 두는 비공개 Drive 폴더(없으면 만든다) */
function ewHwRoot_() {
  var prop = 'EW_HW_FOLDER_ID';
  var id = ewPropGet_(prop);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { }
  }
  var it = DriveApp.getFoldersByName('WINNERS_영어단어숙제');
  var f = it.hasNext() ? it.next() : DriveApp.createFolder('WINNERS_영어단어숙제');
  try { PropertiesService.getScriptProperties().setProperty(prop, f.getId()); } catch (e) { }
  return f;
}

function ewHwSub_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function ewHwFolderById_(id) {
  var f = DriveApp.getFolderById(id);
  return f;
}

/** 제출ID — HW-20261216-A1B2 (날짜 + 임의 4자리) */
function ewHwNewId_() {
  var d = ewToday_().replace(/-/g, '');
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ2345678923456789';
  var s = '';
  for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return 'HW-' + d + '-' + s;
}

/** 인쇄대기 폴더 — 「학원_인쇄대기」 */
var EW_PRINT_FOLDER_ID = '1iYRv8MisdmK6Nq3R3GLXZ7hdulqgzcAs';
function ewPrintQueueFolder_() {
  var id = ewPropGet_('EW_PRINT_FOLDER_ID') || EW_PRINT_FOLDER_ID;
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { }
  }
  var it = DriveApp.getFoldersByName('학원_인쇄대기');
  if (it.hasNext()) {
    var f = it.next();
    try { PropertiesService.getScriptProperties().setProperty('EW_PRINT_FOLDER_ID', f.getId()); } catch (e2) { }
    return f;
  }
  throw ewErr_('Drive 에 「학원_인쇄대기」 폴더를 찾지 못했습니다. 폴더를 확인해 주세요.', 'NO_PRINT_FOLDER');
}

/* ── ① 학생 화면: 명단·들어가기·단어 ─────────────────────────────── */

/**
 * v5.1 학생 화면 PIN 조회 — 4자리 PIN(출결번호)에 맞는 학생만 id·name 만 돌려준다.
 *  · 전체 명단·전화번호·출결번호 원문은 프런트에 내려보내지 않는다.
 *  · 테스트 계정(이름 또는 재원상태에 「테스트」) 중 출결번호가 비어 있는 계정은
 *    기본 PIN 으로만 들어올 수 있다(맞는 실제 학생이 있으면 그 학생이 우선).
 *    그래야 학생이 PIN 을 잘못 눌렀을 때 0명 안내가 테스트 계정에 가려지지 않는다.
 *  · 호출 이름: ewWbHwPinLookup({pin:'1234'}) → { students:[{id,name}], count }
 */
function ewWbHwPinLookup(a) {
  a = a || {};
  var pin = String(a.pin == null ? '' : a.pin).replace(/[^0-9]/g, '');
  if (!/^[0-9]{4}$/.test(pin)) throw ewErr_('PIN(출결번호) 4자리를 눌러 주세요.', 'BAD_PIN');
  var list = ewEnglishOnly_(ewStudents_()).list;
  var exact = [], testAny = [];
  for (var i = 0; i < list.length; i++) {
    var s = list[i];
    var att = String(s.att == null ? '' : s.att).replace(/[^0-9]/g, '');
    var hit = !!att && (att === pin || att.slice(-4) === pin);
    if (ewIsTestAccount_(s)) {
      if (!att) { if (pin === '0000') testAny.push({ id: s.id, name: s.name }); }
      else if (hit) exact.push({ id: s.id, name: s.name });
    } else if (hit) {
      exact.push({ id: s.id, name: s.name });
    }
  }
  var matches = exact.length ? exact : testAny;
  return ewOk_({ students: matches, count: matches.length, version: EW.VERSION });
}

/** 학생 화면 명단 — 출결번호는 보내지 않는다(이름·학년·반만). v5.0 프런트 호환용으로 남겨 둔다. */
function ewWbHwStudents(a) {
  var all = ewEnglishOnly_(ewStudents_()).list;
  var out = [];
  for (var i = 0; i < all.length; i++) {
    out.push({ id: all[i].id, name: all[i].name, grade: all[i].grade, cls: all[i].cls });
  }
  return ewOk_({ students: out, count: out.length, version: EW.VERSION });
}

/** 학생 화면 들어가기 — 이름 + 출결번호 → 단어장 목록 · 지난 숙제 Day */
function ewWbHwLogin(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var data = ewVocabBooks_();
  var books = [];
  for (var i = 0; i < data.books.length; i++) {
    var b = data.books[i];
    books.push({ vocabId: b.vocabId, title: b.title, total: b.total,
                 units: ewVocabUnits_(data.items[b.vocabId] || []) });
  }
  /* 지난 숙제에서 낸 Day(단어장별) — 누적 테스트 기본 범위로 쓴다 */
  var myDays = {}, last = {};
  try {
    var rd = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
    for (var r = 0; r < rd.rows.length; r++) {
      var o = ewRow_(rd, rd.rows[r]);
      if (String(o.studentId).toUpperCase() !== String(s.id).toUpperCase()) continue;
      if (/삭제|취소/.test(ewNorm_(o.state))) continue;
      var bid = ewNorm_(o.bookId) || '';
      var days = String(ewNorm_(o.day) || '').split(',').filter(function (x) { return !!x; });
      if (bid && days.length) {
        if (!myDays[bid]) myDays[bid] = [];
        for (var d = 0; d < days.length; d++) if (myDays[bid].indexOf(days[d]) < 0) myDays[bid].push(days[d]);
        last = { vocabId: bid, day: days[days.length - 1] };
      }
    }
  } catch (e) { }
  for (var k in myDays) {
    if (!Object.prototype.hasOwnProperty.call(myDays, k)) continue;
    myDays[k].sort(function (x, y) { return ewDayNo_(x) - ewDayNo_(y); });
  }
  return ewOk_({ student: { id: s.id, name: s.name, grade: s.grade, cls: s.cls },
                 books: books, myDays: myDays, last: last, version: EW.VERSION });
}

/** 고른 Day 들의 단어 */
function ewWbHwWords(a) {
  a = a || {};
  ewHwStudent_(a);
  var vid = ewNorm_(a.vocabId);
  var days = a.days;
  if (Object.prototype.toString.call(days) !== '[object Array]') days = String(days == null ? '' : days).split(',');
  var want = {};
  for (var i = 0; i < days.length; i++) { var d = ewNorm_(days[i]); if (d) want[d] = 1; }
  var data = ewVocabBooks_();
  var items = data.items[vid] || [];
  var registered = false;
  for (var bi = 0; bi < (data.books || []).length; bi++) if (data.books[bi].vocabId === vid) registered = true;
  var out = [];
  for (var j = 0; j < items.length && out.length < 120; j++) {
    var it = items[j];
    if (Object.keys(want).length && !want[it.unit]) continue;
    out.push({ no: it.no, word: it.word, mean: it.mean, unit: it.unit });
  }
  /* v5.15 — registered: 단어장 DB에 있는 책인지 · matched: 고른 Day 에 단어가 있는지(화면의 범용 모드 판단) */
  return ewOk_({ vocabId: vid, words: out, count: out.length, registered: registered, matched: out.length > 0,
                 version: EW.VERSION });
}

/* ── ② 학생 화면: 파일 올리기 · 마무리 ─────────────────────────── */

function ewWbHwStart(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var id = ewHwNewId_();
  var lock = LockService.getScriptLock();
  var folder = ewLock_(function () {
    var root = ewHwRoot_();
    var day = ewHwSub_(root, ewToday_());
    var name = id + '_' + ewNorm_(s.name).replace(/[\\/:*?"<>|]/g, ' ').slice(0, 20);
    return ewHwSub_(day, name);
  });
  return ewOk_({ submitId: id, folderId: folder.getId(), folder: folder.getName(), at: ewNow_(),
                 message: '숙제 제출을 준비했습니다.' });
}

/** 사진·녹음 한 개 올리기 — submitId 폴더에 P01/A01 로 저장 */
function ewWbHwFile(a) {
  a = a || {};
  var submitId = ewNorm_(a.submitId);
  if (!/^HW-\d{8}-[A-Z0-9]{4}$/.test(submitId)) throw ewErr_('제출 번호가 올바르지 않습니다.', 'BAD_SUBMIT');
  var b64 = String(a.b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64) throw ewErr_('올릴 내용이 없습니다.', 'NO_DATA');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length > 12 * 1024 * 1024) throw ewErr_('파일이 너무 큽니다(12MB 초과).', 'TOO_BIG');
  var kind = ewNorm_(a.kind) === 'audio' ? 'audio' : 'photo';
  var idx = parseInt(a.idx, 10);
  /* v5.12 — 41개까지만 받던 제한을 풀었다(단어 90개까지 한 번에 올릴 수 있다) */
  if (isNaN(idx) || idx < 0 || idx > 499) idx = 0;
  var folder = ewHwFolderSearch_(submitId);
  if (!folder) throw ewErr_('제출 폴더를 찾지 못했습니다 — 처음부터 다시 해 주세요.', 'NO_FOLDER');
  /* v5.12 — 100 이상에서도 번호가 겹치지 않게 두 자리부터 채운다(01~99, 100, 101…) */
  var numNo = idx + 1;
  var no = numNo < 10 ? '0' + numNo : String(numNo);
  var mime = ewNorm_(a.mime) || (kind === 'audio' ? 'audio/webm' : 'image/jpeg');
  var ext = mime.indexOf('png') >= 0 ? 'png' : (mime.indexOf('jpeg') >= 0 || mime.indexOf('jpg') >= 0 ? 'jpg'
          : (mime.indexOf('mp4') >= 0 ? 'm4a' : (mime.indexOf('ogg') >= 0 ? 'ogg' : (kind === 'audio' ? 'webm' : 'jpg'))));
  var name = (kind === 'audio' ? 'A' : 'P') + no + '.' + ext;
  /* v5.12 — 응답이 늦어 다시 보낸 요청이면 이미 올라간 같은 파일을 그대로 돌려준다(중복 파일 방지) */
  var prev = folder.getFilesByName(name);
  while (prev.hasNext()) {
    var pf = prev.next();
    if (pf.getSize() === bytes.length) {
      return ewOk_({ submitId: submitId, fileId: pf.getId(), name: name, bytes: bytes.length, kind: kind, idx: idx, reused: true });
    }
  }
  var blob = Utilities.newBlob(bytes, mime, name);
  var f = folder.createFile(blob);
  return ewOk_({ submitId: submitId, fileId: f.getId(), name: name, bytes: bytes.length, kind: kind, idx: idx });
}

/** v5.12 — 파일 이름의 숫자 부분(정렬용). A100 이 A99 뒤에 오도록 숫자로 비교한다 */
function ewHwFileNo_(name) {
  var m = String(name == null ? '' : name).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

/** submitId 로 제출 폴더 찾기 — 「<날짜>/<submitId>_<이름>」 (한 번 찾으면 30분 캐시) */
function ewHwFolderSearch_(submitId) {
  var c = ewCache_(), ck = 'ewhwf_' + submitId;
  if (c) {
    var hit = '';
    try { hit = c.get(ck) || ''; } catch (e0) { hit = ''; }
    if (hit) { try { return DriveApp.getFolderById(hit); } catch (e1) { } }
  }
  var f0 = ewHwFolderFind_(submitId);
  if (f0 && c) { try { c.put(ck, f0.getId(), 1800); } catch (e2) { } }
  return f0;
}

function ewHwFolderFind_(submitId) {
  var root;
  try { root = ewHwRoot_(); } catch (e) { return null; }
  var ds = String(submitId).split('-');
  var ymd = ds.length >= 2 ? ds[1] : '';
  var dateName = ymd.length === 8 ? (ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8)) : ewToday_();
  var day = null;
  var it = root.getFoldersByName(dateName);
  if (it.hasNext()) day = it.next();
  if (day) {
    var subs = day.getFolders();
    while (subs.hasNext()) {
      var f = subs.next();
      if (f.getName().indexOf(submitId) === 0) return f;
    }
  }
  /* 날짜 폴더가 다르면(자정을 넘긴 경우) 루트 아래 전부 훑는다 */
  var all = root.getFolders();
  while (all.hasNext()) {
    var d2 = all.next();
    var s2 = d2.getFolders();
    while (s2.hasNext()) {
      var f2 = s2.next();
      if (f2.getName().indexOf(submitId) === 0) return f2;
    }
  }
  return null;
}

/** 숙제 마무리 — 시트 한 줄 + 올린 파일 목록 */
function ewWbHwFinish(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  /* v5.1: 교사 화면을 아직 안 열었어도 photoAi 열 머리글이 있게 한다. */
  try { ewEnsureCols_(EW.SHEET_WORDHW, EW_HDR.wordhw); } catch (eCol) { }
  var submitId = ewNorm_(a.submitId);
  if (!/^HW-\d{8}-[A-Z0-9]{4}$/.test(submitId)) throw ewErr_('제출 번호가 올바르지 않습니다.', 'BAD_SUBMIT');
  var folder = ewHwFolderSearch_(submitId);
  var photos = [], audios = [];
  if (folder) {
    var files = folder.searchFiles('trashed = false');
    var list = [];
    while (files.hasNext()) {
      var f = files.next();
      var n = f.getName() || '';
      list.push({ name: n, id: f.getId(), size: f.getSize(), mime: f.getMimeType() || '' });
    }
    /* v5.12 — 글자순 정렬은 A100 이 A11 앞에 오는 문제가 있어 숫자 순으로 정렬한다 */
    list.sort(function (x, y) {
      var px = /^P/.test(x.name) ? 0 : 1, py = /^P/.test(y.name) ? 0 : 1;
      if (px !== py) return px - py;
      var nx = ewHwFileNo_(x.name), ny = ewHwFileNo_(y.name);
      if (nx !== ny) return nx - ny;
      return String(x.name).localeCompare(String(y.name));
    });
    for (var i = 0; i < list.length; i++) {
      if (/^P/.test(list[i].name)) photos.push(list[i]);
      else audios.push(list[i]);
    }
  }
  var words = a.words;
  if (Object.prototype.toString.call(words) !== '[object Array]') words = [];
  var clean = [];
  var okN = 0, noN = 0, unN = 0;
  for (var w = 0; w < words.length && w < 200; w++) {
    var x = words[w] || {};
    var one = { w: ewNorm_(x.w), unit: ewNorm_(x.unit), ok: (x.ok === true ? true : (x.ok === false ? false : null)),
                heard: ewNorm_(x.heard), score: x.score === '' || x.score == null ? '' : Number(x.score), dur: Number(x.dur) || 0,
                src: ewNorm_(x.src).slice(0, 12), note: ewNorm_(x.note).slice(0, 120) };
    if (!one.w) continue;
    if (one.ok === true) okN++;
    else if (one.ok === false) noN++;
    else unN++;
    clean.push(one);
  }
  /* 사진별 AI 판정 — [{ok:true|false|null, reason:'...', words:[{word,enCount,koFound}], problems:[...]}]
     v5.15 — 단어 세기·글씨 판정을 같이 받는다(옛 호출자는 words/problems 없이 보내도 호환). */
  var paiIn = a.photoAi;
  if (Object.prototype.toString.call(paiIn) !== '[object Array]') paiIn = [];
  var pai = [];
  for (var pi = 0; pi < paiIn.length && pi < 12; pi++) {
    var pa = paiIn[pi] || {};
    var pw = [];
    if (Object.prototype.toString.call(pa.words) === '[object Array]') {
      for (var wi = 0; wi < pa.words.length && wi < 200; wi++) {
        var ww = pa.words[wi] || {};
        var wname = ewNorm_(ww.word || ww.en || ww.w || '');
        if (!wname) continue;
        var wcnt = parseInt(ww.enCount != null ? ww.enCount : ww.count, 10);
        if (isNaN(wcnt) || wcnt < 0) wcnt = 0;
        if (wcnt > 50) wcnt = 50;
        pw.push({ word: wname.slice(0, 40), enCount: wcnt, koFound: ww.koFound === true });
      }
    }
    var ppr = [];
    if (Object.prototype.toString.call(pa.problems) === '[object Array]') {
      for (var pri = 0; pri < pa.problems.length && pri < 20; pri++) {
        var ps1 = ewNorm_(pa.problems[pri]).slice(0, 80);
        if (ps1) ppr.push(ps1);
      }
    }
    var hsc = null;
    if (pa.handwritingScore !== null && pa.handwritingScore !== undefined && pa.handwritingScore !== '') {
      var hsn = Number(pa.handwritingScore);
      if (!isNaN(hsn)) hsc = Math.max(0, Math.min(100, Math.round(hsn)));
    }
    pai.push({ ok: (pa.ok === true ? true : (pa.ok === false ? false : null)),
               unreadable: pa.unreadable === true, reason: ewNorm_(pa.reason).slice(0, 120),
               words: pw, problems: ppr,
               handwritingOk: (pa.handwritingOk === true ? true : (pa.handwritingOk === false ? false : null)),
               handwritingScore: hsc });
  }
  /* v5.10 — 글씨를 알아볼 수 없어 다시 찍어야 하는 사진은 제출을 받지 않는다 */
  for (var pu = 0; pu < pai.length; pu++) {
    if (pai[pu].unreadable) throw ewErr_(EW.SG_REJECT_MSG, 'UNREADABLE');
  }
  /* v5.17 — 올라간 사진 수(photos)만큼 photoAi 슬롯이 있는지 맞춘다.
     화면이 빠뜨린 사진(제출 도중 삭제 등)은 ok:null + 실패 사유 슬롯으로 채워 검수 표시가 사라지지 않게 한다. */
  if (photos.length > pai.length) {
    for (var pad = pai.length; pad < photos.length; pad++) {
      pai.push({ ok: null, unreadable: false, reason: '사진 검수 결과 누락 — 재확인 필요',
                 words: [], problems: [], handwritingOk: null, handwritingScore: null });
    }
  }
  /* v5.15 — 여러 장 사진 합산 요약(단어 커버리지·누락·5회 미만·뜻 누락·글씨 판정)을 서버가 계산해 저장한다.
     기대 단어는 ①배정(assignmentId) ②단어장·Day(bookId=단어장ID, day=Day 목록) ③화면이 준 expectedWords 순으로 찾는다.
     단어장 DB에 없는 교재면 범용(generic) 모드 — 사진에 보이는 단어 기준으로 5회+뜻1회·글씨만 본다. */
  var expF = null;
  try {
    expF = ewHwExpectedFor_({ vocabId: a.bookId, days: a.day, assignmentId: a.assignmentId,
                              expectedWords: a.expectedWords, vocabTitle: a.book }, s);
  } catch (eExp) { expF = null; }
  var expMode = (expF && expF.mode === 'generic') ? 'generic' : 'db';
  var expWords = expF ? (expF.words || []) : [];
  var photoSummary = ewHwAggWords_(expWords, pai, { mode: expMode });
  var rd = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
  var row = {
    at: ewNow_(), date: ewToday_(),
    submitId: submitId,
    studentId: s.id, studentName: s.name, grade: s.grade,
    bookId: ewNorm_(a.bookId), book: ewNorm_(a.book), day: ewNorm_(a.day),
    photos: photos.length, audios: audios.length,
    photoIds: photos.map(function (p) { return p.id; }).join(','),
    audioIds: audios.map(function (p) { return p.id; }).join(','),
    folderId: folder ? folder.getId() : '',
    words: JSON.stringify(clean),
    pronOk: okN, pronNo: noN, pronUnknown: unN, pronTotal: clean.length,
    state: '제출', comment: '', teacher: '', checkedAt: '', memo: '',
    photoAi: JSON.stringify(pai),
    photoSummary: JSON.stringify(photoSummary)
  };
  ewLock_(function () { ewAppend_(rd, row); });
  /* v5.10 — 이 제출이 단어 숙제 배정(단어장·Day)에 맞으면 배정 줄에 제출 표시 */
  var hwMarks = [];
  try { hwMarks = ewHwMarkWord_(s.id, ewNorm_(a.bookId), ewNorm_(a.day), submitId); } catch (eHm) { hwMarks = []; }
  return ewOk_({
    submitId: submitId, at: row.at, photos: row.photos, audios: row.audios,
    pronOk: row.pronOk, pronNo: row.pronNo, pronUnknown: row.pronUnknown, pronTotal: row.pronTotal,
    day: row.day, hwMarks: hwMarks, photoSummary: photoSummary, message: '숙제를 받았습니다.'
  });
}

/* ── ③ 선생님 화면: 목록 · 확인 · 파일 보기 ─────────────────────── */

function ewHwRowOut_(o) {
  var words = [];
  try { words = JSON.parse(String(o.words || '[]')); } catch (e) { words = []; }
  var pai = [];
  try { pai = JSON.parse(String(o.photoAi || '[]')); } catch (e2) { pai = []; }
  if (Object.prototype.toString.call(pai) !== '[object Array]') pai = [];
  /* v5.15 — 사진 합산 검수 요약(없는 옛 제출은 null — 화면은 기존 photoAi 만 보여 준다) */
  var ps = null;
  try { ps = JSON.parse(String(o.photoSummary || '')); } catch (e3) { ps = null; }
  if (!ps || typeof ps !== 'object' || Object.prototype.toString.call(ps) === '[object Array]') ps = null;
  return {
    id: ewNorm_(o.submitId), at: ewAtStr_(o.at), date: ewDateStr_(o.date),
    studentId: ewNorm_(o.studentId), studentName: ewNorm_(o.studentName), grade: ewNorm_(o.grade),
    bookId: ewNorm_(o.bookId), book: ewNorm_(o.book), day: ewNorm_(o.day),
    photos: Number(o.photos) || 0, audios: Number(o.audios) || 0,
    pronOk: Number(o.pronOk) || 0, pronNo: Number(o.pronNo) || 0, pronUnknown: Number(o.pronUnknown) || 0,
    pronTotal: Number(o.pronTotal) || 0,
    state: ewNorm_(o.state) || '제출', comment: ewNorm_(o.comment), teacher: ewNorm_(o.teacher),
    checkedAt: ewAtStr_(o.checkedAt), words: words, photoAi: pai, photoSummary: ps
  };
}

function ewWbHwList(a) {
  a = a || {};
  ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var st = ewNorm_(a.state);
  var limit = parseInt(a.limit, 10) || 30;
  var rd = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
  var out = [];
  for (var i = rd.rows.length - 1; i >= 0 && out.length < limit; i--) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.submitId)) continue;
    if (sid && String(o.studentId).toUpperCase() !== sid) continue;
    if (st && ewNorm_(o.state) !== st) continue;
    out.push(ewHwRowOut_(o));
  }
  return ewOk_({ rows: out, count: out.length, total: rd.rows.length, version: EW.VERSION });
}

function ewWbHwReview(a) {
  a = a || {};
  var t = ewAuth_(a);
  var id = ewNorm_(a.submitId);
  var state = ewNorm_(a.state) === '다시올리기' ? '다시올리기' : '확인완료';
  if (!id) throw ewErr_('어떤 숙제인지 알 수 없습니다.', 'NO_KEY');
  var rd = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
  var hit = -1, cur = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.submitId) === id) { hit = i + 2; cur = o; break; }
  }
  if (hit < 0) throw ewErr_('숙제를 찾지 못했습니다(이미 지웠을 수 있습니다).', 'NOT_FOUND');
  ewLock_(function () {
    var one = {};
    for (var k in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, k)) one[k] = cur[k];
    one.state = state;
    one.comment = String(a.comment || '').slice(0, 60);
    one.teacher = t.name || '';
    one.checkedAt = ewNow_();
    ewUpdate_(rd, hit, one);
  });
  return ewOk_({ submitId: id, state: state, message: (state === '확인완료' ? '확인 완료로 표시했습니다.' : '다시 올리기 요청으로 표시했습니다.') });
}

/** 사진·녹음 한 개(base64) — 교사 핀 필요 */
function ewWbHwMedia(a) {
  a = a || {};
  ewAuth_(a);
  var id = ewNorm_(a.submitId);
  var kind = ewNorm_(a.kind) === 'audio' ? 'audio' : 'photo';
  var idx = parseInt(a.idx, 10);
  if (isNaN(idx) || idx < 0) idx = 0;
  var rd = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
  var row = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.submitId) === id) { row = o; break; }
  }
  if (!row) throw ewErr_('숙제를 찾지 못했습니다.', 'NOT_FOUND');
  var ids = String(kind === 'audio' ? row.audioIds : row.photoIds || '').split(',').filter(function (x) { return !!x; });
  if (!ids.length) throw ewErr_(kind === 'audio' ? '녹음이 없습니다.' : '사진이 없습니다.', 'NO_FILE');
  if (idx >= ids.length) throw ewErr_('그 번호의 파일이 없습니다.', 'NO_FILE');
  var f = DriveApp.getFileById(ids[idx]);
  var blob = f.getBlob();
  var size = blob.getBytes().length;
  if (size > 6 * 1024 * 1024) throw ewErr_('파일이 너무 큽니다(6MB 초과) — 화면에서 바로 보기는 어렵습니다.', 'TOO_BIG');
  return ewOk_({
    submitId: id, kind: kind, idx: idx, name: f.getName(),
    mime: blob.getContentType() || (kind === 'audio' ? 'audio/webm' : 'image/jpeg'),
    b64: Utilities.base64Encode(blob.getBytes()), bytes: size, count: ids.length
  });
}

/* ── ④ 누적 단어 테스트 ─────────────────────────────────────────── */

function ewShuffle_(arr) {
  var a2 = arr.slice();
  for (var i = a2.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a2[i]; a2[i] = a2[j]; a2[j] = t;
  }
  return a2;
}

function ewWbWordTest(a) {
  a = a || {};
  ewHwStudent_(a);
  var vid = ewNorm_(a.vocabId);
  var from = ewDayNo_(a.dayFrom), to = ewDayNo_(a.dayTo);
  if (from && to && from > to) { var t0 = from; from = to; to = t0; }
  var data = ewVocabBooks_();
  var items = data.items[vid] || [];
  var pool = [], all = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    all.push(it);
    var dn = ewDayNo_(it.unit);
    if (from && to && (dn < from || dn > to)) continue;
    if (!it.word || !it.mean) continue;
    pool.push(it);
  }
  if (!pool.length) pool = all.filter(function (x) { return x.word && x.mean; });
  var count = parseInt(a.count, 10) || 20;
  if (count < 5) count = 5;
  if (count > 50) count = 50;
  if (count > pool.length) count = pool.length;
  var picked = ewShuffle_(pool).slice(0, count);
  var pool2 = pool.length >= 8 ? pool : all.filter(function (x) { return x.word && x.mean; });
  var qs = [];
  for (var q = 0; q < picked.length; q++) {
    var w = picked[q];
    var ask = (q % 2 === 0) ? 'word' : 'mean';   /* 영어→뜻 / 뜻→영어 를 번갈아 */
    var right = ask === 'word' ? w.mean : w.word;
    var wrongs = [], guard = 0;
    while (wrongs.length < 3 && guard < 200) {
      guard++;
      var cand = pool2[Math.floor(Math.random() * pool2.length)];
      if (!cand) break;
      var v = ask === 'word' ? cand.mean : cand.word;
      if (!v || v === right) continue;
      if (wrongs.indexOf(v) >= 0) continue;
      wrongs.push(v);
    }
    if (wrongs.length < 3) continue;
    var choices = ewShuffle_([right].concat(wrongs));
    qs.push({ no: q + 1, word: w.word, mean: w.mean, unit: w.unit, ask: ask,
              choices: choices, ans: choices.indexOf(right) });
  }
  return ewOk_({ vocabularyId: vid, dayFrom: a.dayFrom || '', dayTo: a.dayTo || '',
                 total: qs.length, questions: qs, version: EW.VERSION });
}

function ewWbWordTestSave(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var total = parseInt(a.total, 10) || 0;
  var correct = parseInt(a.correct, 10) || 0;
  if (total < 1) throw ewErr_('문항 수가 없습니다.', 'NO_TOTAL');
  if (correct < 0) correct = 0;
  if (correct > total) correct = total;
  var wrong = a.wrong;
  if (Object.prototype.toString.call(wrong) !== '[object Array]') wrong = [];
  var wl = [];
  for (var i = 0; i < wrong.length && i < 60; i++) {
    var w = wrong[i] || {};
    wl.push({ word: ewNorm_(w.word), mean: ewNorm_(w.mean) });
  }
  var rd = ewRead_(EW.SHEET_WORDTEST, EW_HDR.wordtest);
  var row = {
    at: ewNow_(), date: ewToday_(),
    studentId: s.id, studentName: s.name, grade: s.grade,
    bookId: ewNorm_(a.vocabId), book: ewNorm_(a.book),
    dayFrom: ewNorm_(a.dayFrom), dayTo: ewNorm_(a.dayTo),
    total: total, correct: correct, score: Math.round(correct / total * 100),
    wrong: JSON.stringify(wl), seconds: parseInt(a.seconds, 10) || 0, src: 'wordhw'
  };
  ewLock_(function () { ewAppend_(rd, row); });
  return ewOk_({ studentId: s.id, total: total, correct: correct, score: row.score,
                 message: '누적 테스트 결과를 선생님께 보냈습니다.' });
}

function ewWbWordTestList(a) {
  a = a || {};
  ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var limit = parseInt(a.limit, 10) || 20;
  var rd = ewRead_(EW.SHEET_WORDTEST, EW_HDR.wordtest);
  var out = [];
  for (var i = rd.rows.length - 1; i >= 0 && out.length < limit; i--) {
    var o = ewRow_(rd, rd.rows[i]);
    if (sid && String(o.studentId).toUpperCase() !== sid) continue;
    var wl = [];
    try { wl = JSON.parse(String(o.wrong || '[]')); } catch (e) { wl = []; }
    out.push({ at: ewAtStr_(o.at), date: ewDateStr_(o.date), studentId: ewNorm_(o.studentId),
               studentName: ewNorm_(o.studentName), grade: ewNorm_(o.grade),
               bookId: ewNorm_(o.bookId), book: ewNorm_(o.book),
               dayFrom: ewNorm_(o.dayFrom), dayTo: ewNorm_(o.dayTo),
               total: Number(o.total) || 0, correct: Number(o.correct) || 0,
               score: o.score === '' ? null : Number(o.score), wrong: wl,
               seconds: Number(o.seconds) || 0 });
  }
  return ewOk_({ rows: out, count: out.length, version: EW.VERSION });
}

/* ── ④-B. v5.1/v5.2 Gemini 실시간 판정 (공책 사진 범위 확인 · 단어 발음) ─────
   · 모델: gemini-flash-lite-latest (generateContent, inline_data 멀티모달)
   · 키: 스크립트 속성 GEMINI_API_KEY 에서만 읽는다. 코드·HTML 에 적지 않는다.
   · 키가 없거나 Gemini 오류(429·네트워크 등)이면 예외를 내지 않고
     available:false / ai:{ok:null} 을 돌려줘 화면이 기존 방식으로 계속 동작하게 한다.
   · v5.2 속도: thinkingConfig { thinkingLevel: 'minimal' } — thinking 지연·토큰을 거의 없앤다
     (모델이 이를 거부해 400 이 나면 thinkingConfig 없이 1회 폴백).
   · v5.2 안정: 503·429 일시 오류는 0.6초 쉬고 1회 자동 재시도.
   ─────────────────────────────────────────────────────────────────────── */

function ewGeminiKey_() {
  return ewPropGet_(EW.GEMINI_PROP);
}

/** Gemini JSON 응답 텍스트에서 JSON 객체만 꺼낸다(코드펜스·앞뒤 설명 허용). */
function ewGeminiParse_(text) {
  var s = String(text == null ? '' : text).replace(/^\s+|\s+$/g, '');
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').replace(/^\s+|\s+$/g, '');
  try { return JSON.parse(s); } catch (e) { }
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e2) { }
  }
  return null;
}

/** generationConfig — v5.2 부터 thinking 을 최소로 (flash-lite 는 thinkingLevel:'minimal' 만 받는다). */
function ewGeminiGen_(withThinking) {
  var g = { temperature: 0.1, maxOutputTokens: 1024, responseMimeType: 'application/json' };
  if (withThinking) g.thinkingConfig = { thinkingLevel: 'minimal' };
  return g;
}

/** fetch 1회 + 일시 과부하(503) 자동 재시도 2회(약 0.8~1.2초 → 1.8~2.6초, 지터) → {code, raw}
 *  v5.14 — 429(요청 한도)는 여기서 재시도하지 않는다(retry429:false 가 아닌 호출만 1회).
 *  12-22 김연우 90단어 제출에서 429 가 난 순간 같은 요청을 3번씩 다시 보내 한도 회복을 막고
 *  빈 결과(ok:null)를 쌓았다 — 이제 호출 쪽(화면 대기열)이 쉬었다 다시 보낸다. */
function ewGeminiPost_(url, key, parts, gen, opt) {
  var o = opt || {};
  var payload = JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: gen });
  function once() {
    return UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': key },
      payload: payload,
      muteHttpExceptions: true
    });
  }
  var waits = [800 + Math.floor(Math.random() * 400), 1800 + Math.floor(Math.random() * 800)];
  var res = once();
  var code = res.getResponseCode();
  for (var t = 0; t < waits.length && code === 503; t++) {
    /* 과부하 순간 초과는 잠깐 뒤 같은 요청으로 대개 풀린다(호출마다 지터를 섞어 동시에 몰리지 않게) */
    Utilities.sleep(waits[t]);
    res = once();
    code = res.getResponseCode();
  }
  if (code === 429 && o.retry429 !== false) {
    Utilities.sleep(waits[1]);
    res = once();
    code = res.getResponseCode();
  }
  return { code: code, raw: res.getContentText() };
}

/** Gemini generateContent 호출 — {ok, json, text} 또는 {ok:false, skipped?, error} */
function ewGeminiCall_(parts, gen) {
  var key = ewGeminiKey_();
  if (!key) return { ok: false, skipped: true, error: 'AI 판정이 설정되지 않았습니다.' };
  var url = EW.GEMINI_ENDPOINT + EW.GEMINI_MODEL + ':generateContent';
  try {
    var r = ewGeminiPost_(url, key, parts, gen || ewGeminiGen_(true));
    /* 모델이 thinkingConfig 를 거부(400)하면 그것 없이 1회 다시 — 모델 교체 대비 안전장치 */
    if (r.code === 400) {
      var gNo = ewGeminiGen_(false);
      if (gen) {
        gNo = {};
        for (var gk in gen) if (Object.prototype.hasOwnProperty.call(gen, gk) && gk !== 'thinkingConfig') gNo[gk] = gen[gk];
      }
      r = ewGeminiPost_(url, key, parts, gNo);
    }
    var code = r.code;
    var raw = r.raw;
    if (code < 200 || code >= 300) {
      return { ok: false, status: code, error: code === 429 ? 'AI 요청이 잠시 많아요. 조금 뒤 다시 해 주세요.' : ('AI 응답 오류(' + code + ')') };
    }
    var j = null;
    try { j = JSON.parse(raw); } catch (e) { return { ok: false, error: 'AI 응답을 읽지 못했습니다.' }; }
    var cand = (j && j.candidates && j.candidates[0]) || null;
    var out = '';
    if (cand && cand.content && cand.content.parts) {
      for (var i = 0; i < cand.content.parts.length; i++) {
        var pt = cand.content.parts[i];
        if (pt && !pt.thought && typeof pt.text === 'string') out += pt.text;
      }
    }
    if (!out) return { ok: false, error: 'AI가 답을 비워 보냈습니다.' };
    return { ok: true, text: out, json: ewGeminiParse_(out) };
  } catch (e) {
    return { ok: false, error: 'AI 연결에 실패했습니다.' };
  }
}

/** true/false/null 정규화 */
function ewTriBool_(v) {
  if (v === true || v === false) return v;
  var s = String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase();
  if (s === 'true' || s === 'yes' || s === 'o' || s === '맞음') return true;
  if (s === 'false' || s === 'no' || s === 'x' || s === '틀림') return false;
  return null;
}

/* ══════════════════════════════════════════════════════════════════════
   v5.15 (2026-12-22) — 단어숙제 검수: 단어당 영어 5번 + 한글 뜻 1번 · 배정 Day 전체 대조
   · 사진 한 장에서 각 단어가 영어로 몇 번 쓰였는지(enCount)와 한글 뜻이 쓰였는지(koFound)를 센다.
   · 여러 장의 사진은 ewHwAggWords_ 가 합산해 Day 전체 커버리지(18/20)·누락·5회 미만·뜻 누락·글씨 판정을 만든다.
   · 단어장 DB 에 없는 교재(직접 입력한 교재명·Day)는 범용(generic) 모드로 사진에 보이는 단어 기준으로 검수한다.
   ══════════════════════════════════════════════════════════════════════ */

/** 기대 단어 목록 정리 — [{en, ko}] · [{word, mean}] · "rocket (로켓)" 문자열 모두 → [{en, ko}] */
function ewHwNormExpected_(arr) {
  var out = [], seen = {};
  if (Object.prototype.toString.call(arr) !== '[object Array]') return out;
  for (var i = 0; i < arr.length && out.length < 200; i++) {
    var x = arr[i], en = '', ko = '';
    if (typeof x === 'string') {
      var m = String(x).match(/^\s*([A-Za-z][A-Za-z' \-\.]*?)\s*(?:\(([^)]*)\))?\s*$/);
      if (m) { en = ewNorm_(m[1]); ko = ewNorm_(m[2] || ''); }
    } else if (x && typeof x === 'object') {
      en = ewNorm_(x.en || x.word || x.w || x.english || '');
      ko = ewNorm_(x.ko || x.mean || x.m || x.korean || x.meaning || '');
    }
    if (!en) continue;
    var key = en.toLowerCase().replace(/\s+/g, ' ');
    if (seen[key]) continue;
    seen[key] = 1;
    out.push({ en: en.replace(/\s+/g, ' ').slice(0, 40), ko: ko.replace(/\s+/g, ' ').slice(0, 80) });
  }
  return out;
}

/** 단어장 DB 에 없는 교재의 가짜 vocabId — 교재명으로 만든 안정된 ID (CUSTOM_V123456) */
function ewHwCustomId_(title) {
  var s = String(title == null ? '' : title);
  var h = 0;
  for (var i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) % 1000000007;
  return 'CUSTOM_V' + ('000000' + h).slice(-6);
}

/** 학생 + 배정 시각(at) 으로 단어 숙제 배정 줄 찾기 */
function ewHwAssignRow_(sid, assignmentId) {
  var sidU = ewNorm_(sid).toUpperCase(), aid = ewNorm_(assignmentId);
  if (!sidU || !aid) return null;
  try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (e0) { }
  var rd = ewRead_(EW.SHEET_HW, EW_HDR.hw);
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.studentId).toUpperCase() !== sidU) continue;
    if (ewHwKind_(o) !== 'word') continue;
    var at = ewAtStr_(o.at);
    if (at === aid || ewNorm_(o.at) === aid) return ewHwOut_(o);
  }
  return null;
}

/** 사진 확인에 쓸 기대 단어 목록을 정한다.
 *  ① 배정(assignmentId) ② 단어장·Day(vocabId+days) ③ 화면이 준 expectedWords ④ 범용(단어 DB 미등록)
 *  · ①②는 서버가 시트에서 직접 읽어 화면이 오래된 목록을 들고 있어도 배정과 어긋나지 않게 한다.
 *  · 아무 문맥도 없으면 null (화면은 Day 를 고르라는 기존 안내를 본다). */
function ewHwExpectedFor_(a, s) {
  a = a || {};
  var assign = null;
  if (a.assignmentId) { try { assign = ewHwAssignRow_(s && s.id, a.assignmentId); } catch (eA) { assign = null; } }
  var vid = assign ? ewNorm_(assign.vocabId) : ewNorm_(a.vocabId);
  var days = assign ? ewHwDaysOf_(assign.days) : [];
  var cliDays = ewHwDaysOf_(a.days);
  if (cliDays.length) days = cliDays;
  var title = assign ? ewNorm_(assign.vocabTitle) : ewNorm_(a.vocabTitle || a.bookTitle || a.book);
  var data = null, items = [], words = [], vocabKnown = false;
  if (vid) {
    try { data = ewVocabBooks_(); } catch (e0) { data = { books: [], items: {} }; }
    var books = (data && data.books) || [];
    for (var b = 0; b < books.length; b++) {
      if (books[b].vocabId === vid) { vocabKnown = true; if (!title) title = ewNorm_(books[b].title); }
    }
    items = ((data && data.items && data.items[vid]) || []);
    if (items.length) vocabKnown = true;
    if (items.length && days.length) {
      var want = {};
      for (var i = 0; i < days.length; i++) want[days[i]] = 1;
      for (var j = 0; j < items.length && words.length < 120; j++) {
        if (!want[ewNorm_(items[j].unit)]) continue;
        if (!ewNorm_(items[j].word)) continue;
        words.push({ en: ewNorm_(items[j].word), ko: ewNorm_(items[j].mean) });
      }
    }
  }
  if (words.length) {
    return { mode: 'db', dbMatched: true, vocabId: vid, days: days, title: title || vid, vocabKnown: true,
             source: assign ? 'assignment' : 'vocab', words: words };
  }
  var exp = ewHwNormExpected_(a.expectedWords);
  if (exp.length) {
    return { mode: 'db', dbMatched: true, vocabId: vid, days: days, title: title || vid, vocabKnown: vocabKnown,
             source: 'expectedWords', words: exp };
  }
  if (!vid && !days.length && !title) return null;
  return { mode: 'generic', dbMatched: false, vocabId: vid, days: days, title: title || vid || '직접 입력한 교재',
           vocabKnown: vocabKnown, source: 'generic', words: [] };
}

var EW_HW_GENERIC_NOTICE = '단어 DB 미등록 교재라 사진 내 단어 기준으로 5회+뜻1회·글씨 검수됨 (전체 누락 대조 불가)';

/** 검수 요약 문장 — 사진 한 장 결과와 여러 장 합산 결과가 같이 쓴다 */
function ewHwSummaryText_(sm) {
  var bits = [];
  if (!sm) return '';
  /* v5.17 — 사진 검수 상태: 한 장도 못 했으면(file) 커버리지·누락·글씨 통과를 단정하지 않는다 */
  var pc = (sm.photoCount == null) ? 0 : (Number(sm.photoCount) || 0);
  var pwa = (sm.photosWithAi == null) ? null : (Number(sm.photosWithAi) || 0);
  var allFail = (pc > 0 && pwa === 0);
  if (allFail) {
    bits.push('사진 검수 실패 (재확인 필요)');
    bits.push('글씨 미판정');
    if (sm.notice) bits.push(sm.notice);
    return bits.join(' · ');
  }
  if (sm.mode === 'generic') bits.push('사진 내 단어 ' + (sm.foundTotal || 0) + '개');
  else bits.push((sm.foundTotal || 0) + '/' + (sm.expectedTotal || 0) + '개 확인');
  var miss = sm.missingWords || [];
  if (miss.length) bits.push('누락 ' + miss.length + '개(' + miss.slice(0, 3).join(', ') + (miss.length > 3 ? ' 외' : '') + ')');
  var ins = sm.insufficientCountWords || [];
  if (ins.length) {
    bits.push('5회 미만·뜻 누락 ' + ins.length + '개(' + ins.slice(0, 3).map(function (x) {
      return x.word + ' ' + x.enCount + '/' + EW.HW_WORD_COUNT + (x.koFound ? '' : ' 뜻없음');
    }).join(', ') + (ins.length > 3 ? ' 외' : '') + ')');
  }
  var hp = sm.handwritingProblems || [];
  var unchecked = (pc > 0 && pwa != null) ? Math.max(0, pc - pwa) : 0;
  var partTxt = unchecked > 0 ? (' (일부 사진 미검수 ' + unchecked + '장)') : '';
  if (hp.length) bits.push('글씨 지적 ' + hp.length + '건' + partTxt);
  else if (sm.handwritingOk === null || sm.handwritingOk === undefined) bits.push('글씨 미판정' + partTxt);
  else if (sm.handwritingOk === false) bits.push('글씨 지적 — 재확인 필요' + partTxt);
  else bits.push('글씨 통과' + partTxt);
  if (sm.notice) bits.push(sm.notice);
  return bits.join(' · ');
}

/** 여러 장 사진의 단어 세기(words)를 합산해 Day 전체 검수 요약을 만든다.
 *  expected: [{en,ko}] (db 모드) · photos: [{ok,unreadable,words:[{word,enCount,koFound}],problems,handwritingScore}]
 *  opt: {mode:'db'|'generic'} */
function ewHwAggWords_(expected, photos, opt) {
  opt = opt || {};
  var isGen = opt.mode === 'generic';
  var exp = ewHwNormExpected_(expected);
  var list = (Object.prototype.toString.call(photos) === '[object Array]') ? photos : [];
  var acc = {}, order = [], problems = [], pset = {}, scores = [], photoCount = 0, unreadCount = 0, withAi = 0;
  /* v5.17 — 사진별 글씨 판정 3상태를 센다: true / false / null(명시적 미판정) / 없는 필드(옛 응답 호환) */
  var hTrue = 0, hFalse = 0, hNull = 0, hAbsent = 0;
  for (var i = 0; i < list.length; i++) {
    var p = list[i] || {};
    photoCount++;
    if (p.unreadable === true) unreadCount++;
    if (p.handwritingOk === true) hTrue++;
    else if (p.handwritingOk === false) hFalse++;
    else if (p.handwritingOk === null) hNull++;
    else hAbsent++;
    var pr = (Object.prototype.toString.call(p.problems) === '[object Array]') ? p.problems : [];
    for (var q = 0; q < pr.length; q++) {
      var s1 = ewNorm_(pr[q]).slice(0, 80);
      if (s1 && !pset[s1]) { pset[s1] = 1; problems.push(s1); }
    }
    if (p.handwritingScore !== null && p.handwritingScore !== undefined && p.handwritingScore !== '') {
      var sc = Number(p.handwritingScore);
      if (!isNaN(sc)) scores.push(sc);
    }
    var ws = (Object.prototype.toString.call(p.words) === '[object Array]') ? p.words : [];
    /* v5.17 — AI 판정이 있는 사진: ok 가 true/false 이거나 단어 세기가 하나라도 있음(옛 응답 ok:true·words 없음 포함) */
    if (ws.length || p.ok === true || p.ok === false) withAi++;
    for (var w = 0; w < ws.length; w++) {
      var e = ws[w] || {};
      var en = ewNorm_(e.word || e.en || e.w || '');
      if (!en) continue;
      var k = en.toLowerCase().replace(/\s+/g, ' ');
      if (!acc[k]) { acc[k] = { word: en.slice(0, 40), enCount: 0, koFound: false }; order.push(k); }
      var cnt = parseInt(e.enCount != null ? e.enCount : e.count, 10);
      if (isNaN(cnt) || cnt < 0) cnt = 0;
      acc[k].enCount += cnt;
      if (e.koFound === true) acc[k].koFound = true;
    }
  }
  var counts = [], missing = [], insufficient = [];
  if (!isGen) {
    for (var j = 0; j < exp.length; j++) {
      var k2 = exp[j].en.toLowerCase().replace(/\s+/g, ' ');
      var a2 = acc[k2] || { enCount: 0, koFound: false };
      var one = { word: exp[j].en, enCount: a2.enCount, koFound: a2.koFound };
      counts.push(one);
      if (one.enCount <= 0) missing.push(exp[j].en);
      else if (one.enCount < EW.HW_WORD_COUNT || !one.koFound) insufficient.push(one);
    }
  } else {
    for (var g = 0; g < order.length; g++) {
      var a3 = acc[order[g]];
      var c2 = { word: a3.word, enCount: a3.enCount, koFound: a3.koFound };
      counts.push(c2);
      if (c2.enCount < EW.HW_WORD_COUNT || !c2.koFound) insufficient.push(c2);
    }
  }
  var foundTotal = 0;
  for (var f = 0; f < counts.length; f++) if (counts[f].enCount > 0) foundTotal++;
  var expectedTotal = isGen ? counts.length : exp.length;
  var hScore = null;
  if (scores.length) {
    var sum = 0;
    for (var si = 0; si < scores.length; si++) sum += scores[si];
    hScore = Math.round(sum / scores.length);
  }
  /* v5.17 — AI 검수가 없는 사진을 '글씨 통과'로 세지 않는다(모든 사진 null → null · 일부 미검수는 true+미검수 표기) */
  var hOk = null;
  if (problems.length > 0 || unreadCount > 0 || hFalse > 0) hOk = false;
  else if (photoCount > 0 && withAi === 0) hOk = null;
  else if (hTrue > 0) hOk = true;
  else if (hNull > 0) hOk = null;
  else if (hAbsent > 0) hOk = (withAi > 0) ? true : null;
  var complete = hOk === true && insufficient.length === 0
    && (isGen ? (counts.length > 0 && foundTotal === counts.length) : (missing.length === 0))
    && photoCount > 0 && withAi === photoCount;
  var sm = {
    mode: isGen ? 'generic' : 'db', dbMatched: !isGen,
    expectedTotal: expectedTotal, foundTotal: foundTotal,
    coverage: isGen ? '' : (foundTotal + '/' + expectedTotal),
    missingWords: missing, insufficientCountWords: insufficient,
    handwritingOk: hOk, handwritingScore: hScore, handwritingProblems: problems,
    complete: complete, photoCount: photoCount, photosWithAi: withAi,
    photosUnchecked: Math.max(0, photoCount - withAi),
    notice: isGen ? EW_HW_GENERIC_NOTICE : ''
  };
  sm.summary = ewHwSummaryText_(sm);
  return sm;
}

/** 사진 한 장 판정 결과(Gemini JSON) → 화면·시트가 쓰는 구조로 바꾼다. */
function ewHwPhotoJudge_(jj, exp, model) {
  jj = jj || {};
  var isGen = exp.mode === 'generic';
  var expected = exp.words || [];
  var okV = ewTriBool_(jj.ok);
  var unread = ewTriBool_(jj.unreadable) === true;
  var found = [];
  if (Object.prototype.toString.call(jj.found) === '[object Array]') {
    for (var f = 0; f < jj.found.length && f < 40; f++) {
      var wf = ewNorm_(jj.found[f]);
      if (wf) found.push(wf.slice(0, 40));
    }
  }
  var problems = [];
  if (Object.prototype.toString.call(jj.problems) === '[object Array]') {
    for (var pi = 0; pi < jj.problems.length && pi < 20; pi++) {
      var wpr = ewNorm_(jj.problems[pi]);
      if (wpr) problems.push(wpr.slice(0, 60));
    }
  }
  var extraWords = [];
  if (Object.prototype.toString.call(jj.extraWords) === '[object Array]') {
    for (var ex = 0; ex < jj.extraWords.length && ex < 30; ex++) {
      var we = ewNorm_(jj.extraWords[ex]);
      if (we) extraWords.push(we.slice(0, 40));
    }
  }
  var reason = ewNorm_(jj.reason).slice(0, 120);
  var hOkRaw = ewTriBool_(jj.handwritingOk);
  var hScore = null;
  if (jj.handwritingScore !== null && jj.handwritingScore !== undefined && jj.handwritingScore !== '') {
    var hsN = Number(jj.handwritingScore);
    if (!isNaN(hsN)) hScore = Math.max(0, Math.min(100, Math.round(hsN)));
  }

  /* 모델이 센 단어: [{en|word, enCount, koFound}] → 키맵 */
  var rawWords = Object.prototype.toString.call(jj.words) === '[object Array]' ? jj.words : [];
  var modelMap = {}, order = [];
  for (var i = 0; i < rawWords.length && i < 200; i++) {
    var w = rawWords[i];
    if (!w) continue;
    var en = '', cnt = 0, kf = false;
    if (typeof w === 'string') { en = ewNorm_(w); }
    else {
      en = ewNorm_(w.en || w.word || w.w || w.english || '');
      var rawc = w.enCount != null ? w.enCount : (w.count != null ? w.count : (w.en_count != null ? w.en_count : w.times));
      cnt = parseInt(rawc, 10);
      if (isNaN(cnt) || cnt < 0) cnt = 0;
      if (cnt > 50) cnt = 50;
      kf = (w.koFound === true || w.ko === true || w.meanFound === true || w.ko_found === true
            || ewTriBool_(w.koFound) === true || Number(w.koCount) > 0);
    }
    if (!en) continue;
    var key = en.toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
    if (!modelMap[key]) { modelMap[key] = { word: en.slice(0, 40), enCount: 0, koFound: false }; order.push(key); }
    modelMap[key].enCount += cnt;
    if (kf) modelMap[key].koFound = true;
  }

  var counts = [], missing = [], insufficient = [];
  if (!isGen) {
    var expKeys = {};
    for (var e1 = 0; e1 < expected.length; e1++) {
      var xw = expected[e1];
      var k2 = xw.en.toLowerCase().replace(/\s+/g, ' ');
      expKeys[k2] = 1;
      var hit = modelMap[k2];
      var enCount = hit ? hit.enCount : 0;
      var koFound = hit ? hit.koFound : false;
      counts.push({ word: xw.en, enCount: enCount, koFound: koFound });
      if (enCount <= 0) missing.push(xw.en);
      else if (enCount < EW.HW_WORD_COUNT || !koFound) insufficient.push({ word: xw.en, enCount: enCount, koFound: koFound });
    }
    for (var o = 0; o < order.length; o++) {
      if (expKeys[order[o]]) continue;
      if (extraWords.indexOf(modelMap[order[o]].word) < 0) extraWords.push(modelMap[order[o]].word);
    }
    if (extraWords.length > 30) extraWords = extraWords.slice(0, 30);
  } else {
    for (var g = 0; g < order.length; g++) {
      var mw = modelMap[order[g]];
      counts.push({ word: mw.word, enCount: mw.enCount, koFound: mw.koFound });
      if (mw.enCount < EW.HW_WORD_COUNT || !mw.koFound) insufficient.push({ word: mw.word, enCount: mw.enCount, koFound: mw.koFound });
    }
  }
  var expectedTotal = isGen ? counts.length : expected.length;
  var foundTotal = 0;
  for (var c = 0; c < counts.length; c++) if (counts[c].enCount > 0) foundTotal++;

  /* v5.13 거절 기준 유지 — 불량 단어 2개 이상 또는 전체의 20% 이상이면 unreadable */
  var nWords = isGen ? Math.max(counts.length, 1) : expected.length;
  var badRatio = nWords > 0 ? problems.length / nWords : 0;
  var problemsReject = problems.length >= 2 || (problems.length >= 1 && badRatio >= 0.2);
  if (problemsReject) {
    if (!unread || !reason) reason = problems.slice(0, 3).join(' · ').slice(0, 120) || reason;
    unread = true;
  }
  var hOk = (hOkRaw === true || hOkRaw === false) ? hOkRaw : (problems.length === 0);
  if (problemsReject) hOk = false;

  if (unread || okV === null) {
    return ewOk_({ available: true, rejected: true, saved: false,
                   mode: exp.mode, dbMatched: exp.dbMatched, expectedTotal: expectedTotal, foundTotal: 0,
                   missingWords: [], insufficientCountWords: [],
                   handwritingOk: false, handwritingScore: hScore, summary: reason || EW.SG_REJECT_MSG,
                   ai: { ok: null, unreadable: true, found: [], problems: problems, reason: reason,
                         model: model || '', words: [], extraWords: extraWords, handwritingOk: false, handwritingScore: hScore },
                   message: EW.SG_REJECT_MSG, version: EW.VERSION });
  }
  var smBase = {
    mode: exp.mode, dbMatched: exp.dbMatched,
    expectedTotal: expectedTotal, foundTotal: foundTotal,
    missingWords: missing, insufficientCountWords: insufficient,
    handwritingOk: hOk, handwritingScore: hScore, handwritingProblems: problems,
    notice: isGen ? EW_HW_GENERIC_NOTICE : ''
  };
  smBase.summary = ewHwSummaryText_(smBase);
  var msg = okV === true
    ? (isGen ? ('사진에서 단어 ' + foundTotal + '개를 확인했어요.') : ('단어 ' + foundTotal + '/' + expectedTotal + '개를 확인했어요.'))
    : '오늘 단어와 달라 보입니다 — 다시 찍어 주세요.';
  return ewOk_({ available: true, rejected: false, saved: false,
                 mode: exp.mode, dbMatched: exp.dbMatched, source: exp.source,
                 expectedTotal: expectedTotal, foundTotal: foundTotal,
                 missingWords: missing, insufficientCountWords: insufficient,
                 handwritingOk: hOk, handwritingScore: hScore, summary: smBase.summary,
                 ai: { ok: okV, unreadable: false, found: found, problems: problems, reason: reason,
                       model: model || '', words: counts, extraWords: extraWords,
                       handwritingOk: hOk, handwritingScore: hScore },
                 message: msg, version: EW.VERSION });
}

/** 공책 사진 검수 — 단어당 영어 5번 + 한글 뜻 1번, 배정 Day 전체 대조.
 *  입력: { studentId, code, vocabId, days, assignmentId?, expectedWords?, vocabTitle?, photoIndex?, photoTotal?, mime, b64 }
 *  출력: { available, rejected, saved:false, mode:'db'|'generic', dbMatched, expectedTotal, foundTotal,
 *          missingWords, insufficientCountWords:[{word,enCount,koFound}], handwritingOk, handwritingScore,
 *          summary, ai:{ok,unreadable,found,problems,reason,model,words,extraWords,handwritingOk,handwritingScore},
 *          message, version }  ← v5.14 폴백·429 응답 모양과 호환 */
function ewWbHwPhotoCheck(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var b64 = String(a.b64 == null ? '' : a.b64).replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  var mime = ewNorm_(a.mime) || 'image/jpeg';
  if (!/^image\//.test(mime)) mime = 'image/jpeg';
  if (!b64) throw ewErr_('사진 내용이 없습니다.', 'NO_IMAGE');
  if (b64.length > EW.GEMINI_PHOTO_MAX_B64) throw ewErr_('사진이 너무 큽니다 — 조금 작게 찍어 주세요.', 'TOO_BIG');
  var exp = ewHwExpectedFor_(a, s);
  if (!exp) {
    return ewOk_({ available: false, ai: { ok: null, found: [], reason: '' },
                   message: 'Day 를 고르면 사진 내용을 확인할 수 있어요.' });
  }
  if (!ewGeminiKey_()) {
    return ewOk_({ available: false, mode: exp.mode, dbMatched: exp.dbMatched,
                   ai: { ok: null, found: [], reason: '' },
                   message: 'AI 사진 확인이 설정되지 않았습니다.' });
  }
  var isGen = exp.mode === 'generic';
  var dayList = (exp.days || []).join(', ') || '범위 미지정';
  var pNo = parseInt(a.photoIndex, 10), pTot = parseInt(a.photoTotal, 10);
  var photoDesc = (pTot > 0 && pNo >= 0) ? ('제출한 공책 사진 ' + pTot + '장 중 ' + (pNo + 1) + '번째 사진') : '제출한 공책 사진';
  var prompt;
  if (isGen) {
    prompt = '너는 한국 학원의 영어 단어 숙제 공책을 아주 깐깐하게 검수하는 선생님이다.\n'
      + '학생(' + ewNorm_(s.name) + ')이 외운 교재·범위: ' + (exp.title || '직접 입력한 교재') + ' · ' + dayList + '\n'
      + '이 교재는 단어장 DB에 등록돼 있지 않아 정해진 단어 목록이 없다. 첨부된 사진은 ' + photoDesc + '이다.\n'
      + '사진에 보이는 영어 단어를 기준으로 아래 순서대로 검수하라.\n'
      + '1) 사진에 보이는 서로 다른 영어 단어마다 영어로 몇 번 쓰였는지(enCount)와 한글 뜻이 쓰였는지(koFound)를 센다. 기준은 단어당 영어 5번 + 한글 뜻 1번이다.\n'
      + '2) 단어마다 글씨(획)와 철자를 한 자 한 자 검수한다. 아래는 모두 불량(problems)으로 센다.\n'
      + '   · 획이 무너지거나 휘갈겨 써서(날려 써서) 알파벳을 다른 글자로 읽게 되는 단어\n'
      + '   · 철자 오타(예: Saturn→Satam, Jupiter→Jupitar)\n'
      + '   · 중간에 쓰다 만 단어(예: telescope→teles, Venus→Ven)\n'
      + '   · 한글 뜻이 뭉개져 읽기 어려운 단어\n'
      + '3) 불량 단어가 서로 다른 단어 기준으로 2개 이상이거나 전체 단어의 20% 이상이면 반드시 unreadable=true, ok=null 로 판정한다(관대하게 넘기지 말 것). reason 에는 다시 써야 할 구체적 단어와 사유를 한국어 40자 이내로 적는다.\n'
      + '4) 불량 단어가 없으면 problems=[] · ok=true · unreadable=false. 불량 단어가 1개뿐이면 problems 에 그 단어를 적고 ok=true, unreadable=false 로 한다.\n'
      + '5) 사진이 너무 흐리거나 어둡거나 잘려서 단어를 읽어 낼 수 없으면 unreadable=true, ok=null 로 하고 reason 에 다시 찍을 이유를 적는다.\n'
      + '6) 사진이 공책·단어 필기가 아니면 ok=false, unreadable=false, words=[] 로 한다.\n'
      + '7) handwritingOk(글씨 전체가 깔끔한지 true/false), handwritingScore(0~100) 도 적는다.\n'
      + '8) 단어를 세는 것은 이 사진에 보이는 것만 센다(다른 사진에 있어도 여기에는 쓰지 않는다).\n'
      + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
      + '{"ok": true 또는 false 또는 null, "unreadable": true 또는 false, "handwritingOk": true 또는 false, "handwritingScore": 0~100, '
      + '"words": [{"en": "사진에 보인 영어 단어", "enCount": 5, "koFound": true}], "extraWords": [], '
      + '"problems": ["불량 단어와 사유(예: Saturn→Satam 철자)"], "reason": "한국어로 짧게(40자 이내)"}';
  } else {
    var wordsLine = (exp.words || []).map(function (w) { return w.en + (w.ko ? ' (' + w.ko + ')' : ''); }).join(', ');
    prompt = '너는 한국 학원의 영어 단어 숙제 공책을 아주 깐깐하게 검수하는 선생님이다.\n'
      + '학생(' + ewNorm_(s.name) + ')이 외운 단어장·범위: ' + (exp.title || '') + ' · ' + dayList + '\n'
      + '단어 목록: ' + wordsLine + '\n'
      + '첨부된 사진은 ' + photoDesc + '이다. 이 제출은 사진이 여러 장일 수 있다. 아래 순서대로 검수하라.\n'
      + '1) 이 사진에 보이는 것만 세어라. 다른 사진에 있을 단어는 이 사진에 안 보일 수 있으니, 안 보이는 단어는 words 에 "enCount": 0, "koFound": false 로 적어라(누락으로 단정하지 말 것).\n'
      + '2) 단어 목록의 단어마다: 이 사진에 그 영어 단어가 몇 번 쓰였는지(enCount), 한글 뜻이 한 번이라도 쓰였는지(koFound)를 센다. 기준은 단어당 영어 5번 + 한글 뜻 1번이다. 5번을 다 안 쓰고 3번·4번만 쓴 것도 enCount 에 그 횟수를 그대로 적는다.\n'
      + '3) 단어마다 글씨(획)와 철자를 한 자 한 자 검수한다. 아래는 모두 불량(problems)으로 센다.\n'
      + '   · 획이 무너지거나 휘갈겨 써서(날려 써서) 알파벳을 다른 글자로 읽게 되는 단어(예: Mercury·Venus 가 뭉개짐)\n'
      + '   · 철자 오타(예: Saturn→Satam, Jupiter→Jupitar)\n'
      + '   · 중간에 쓰다 만 단어(예: telescope→teles, Venus→Ven)\n'
      + '   · 한글 뜻이 뭉개져 읽기 어려운 단어\n'
      + '4) 불량 단어가 서로 다른 단어 기준으로 2개 이상이거나 전체 단어의 20% 이상이면 반드시 unreadable=true, ok=null 로 판정한다(관대하게 넘기지 말 것). reason 에는 다시 써야 할 구체적 단어와 사유를 한국어 40자 이내로 적는다(예: "Saturn→Satam 철자, telescope→teles 쓰다 만 단어").\n'
      + '5) 불량 단어가 없으면 problems=[] · ok=true · unreadable=false. 불량 단어가 1개뿐이면 problems 에 그 단어를 적고 ok=true, unreadable=false 로 한다.\n'
      + '6) 사진이 너무 흐리거나 어둡거나 잘려서 단어를 읽어 낼 수 없으면 unreadable=true, ok=null 로 하고 reason 에 다시 찍을 이유를 적는다.\n'
      + '7) 사진이 공책·단어 필기가 아니거나 단어 목록과 전혀 다른 내용이면 ok=false, unreadable=false, words 에 목록 단어를 enCount 0 으로 적는다.\n'
      + '8) handwritingOk(글씨 전체가 깔끔한지 true/false), handwritingScore(0~100) 도 적는다.\n'
      + '9) 목록에 없는 영어 단어가 보이면 extraWords 에 적는다.\n'
      + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
      + '{"ok": true 또는 false 또는 null, "unreadable": true 또는 false, "handwritingOk": true 또는 false, "handwritingScore": 0~100, '
      + '"words": [{"en": "단어 목록의 단어", "enCount": 5, "koFound": true}], "extraWords": [], '
      + '"problems": ["불량 단어와 사유(예: Saturn→Satam 철자)"], "reason": "한국어로 짧게(40자 이내)"}';
  }
  var callParts = [{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }];
  var r = ewModelCall_(callParts, ewPhotoModel_(), EW.HW_PHOTO_MAX_OUT, ewPhotoModelDown_, EW.PHOTO_MODEL_DOWN_PROP);
  if (!r.ok) {
    return ewOk_({ available: true, rejected: false, saved: false, mode: exp.mode, dbMatched: exp.dbMatched,
                   rateLimited: r.rateLimited === true, retryAfterSec: r.retryAfterSec || 0,
                   ai: { ok: null, unreadable: false, found: [], problems: [], reason: '' },
                   message: r.error || 'AI 확인을 하지 못했습니다.', version: EW.VERSION });
  }
  var jj = r.json;
  function shapeOk(j) { return !!j && typeof j === 'object' && (('ok' in j) || ('unreadable' in j) || ('words' in j)); }
  if (!shapeOk(jj)) {
    if (r.model !== EW.PRON_MODEL_FALLBACK) {
      var rFb = ewModelCall_(callParts, EW.PRON_MODEL_FALLBACK, EW.HW_PHOTO_MAX_OUT, null, '');
      if (rFb.ok && shapeOk(rFb.json)) { r = rFb; jj = rFb.json; }
      if (!rFb.ok && rFb.rateLimited === true) {
        return ewOk_({ available: true, rejected: false, saved: false, mode: exp.mode, dbMatched: exp.dbMatched,
                       rateLimited: true, retryAfterSec: rFb.retryAfterSec || 0,
                       ai: { ok: null, unreadable: false, found: [], problems: [], reason: '' },
                       message: rFb.error || 'AI 확인을 하지 못했습니다.', version: EW.VERSION });
      }
    }
    if (!shapeOk(jj)) {
      return ewOk_({ available: true, rejected: false, saved: false, mode: exp.mode, dbMatched: exp.dbMatched,
                     ai: { ok: null, unreadable: false, found: [], problems: [], reason: '' },
                     message: 'AI 응답을 읽지 못했습니다. 다시 시도해 주세요.', version: EW.VERSION });
    }
  }
  return ewHwPhotoJudge_(jj, exp, r.model || '');
}

/** 들린 말과 목표 단어의 철자 유사도(0~1). 한글·빈 값처럼 비교할 수 없으면 -1.
 *  모델이 통과시켜도 "다른 단어로 읽은" 경우를 서버에서 한 번 더 거르는 데 쓴다(v5.2.1). */
function ewPronSim_(heard, word) {
  function nrm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z]/g, ''); }
  var x = nrm(heard), y = nrm(word);
  if (!x || !y) return -1;
  var m = x.length, n = y.length, i, j;
  var prev = [], cur = [];
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur[0] = i;
    for (j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x.charAt(i - 1) === y.charAt(j - 1) ? 0 : 1));
    }
    prev = cur.slice();
  }
  return 1 - prev[n] / Math.max(m, n);
}

/* ── v5.3 · 발음 판정 2단계(blind) 도우미 ───────────────────────────────
   1단계(모델) = 목표 단어를 알려 주지 않고 오디오만 받아쓰기 → phon(들린 음가) · guess(들린 단어)
   2단계(서버) = 끝소리·음절 규칙 검사 — 하나라도 빠지면 false (모델에게 묻지 않는다)
   3단계(모델, 규칙으로 못 가릴 때만) = 목표 단어 + 1단계 결과를 준 깐깐한 채점
   모델 호출은 최대 2회 — 끝소리·음절이 빠진 녹음은 1회로 끝낸다.
   ─────────────────────────────────────────────────────────────────────── */

/* 발음 판정·공책 사진 확인 모델(v5.13) — 두 기능 모두 상위 flash(gemini-2.5-flash)를 쓴다.
   스크립트 속성 EW_PRON_MODEL 로 바꿀 수 있고, 404/403 이면 flash-lite 로 폴백해 잠시(30분) 기억한다.
   v5.13 — 예전에는 한 번 404/403 이 나면 EW_PRON_MODEL_DOWN='1' 로 영구히 flash-lite 로 내려갔었다.
   이제는 만료 시각(ms)을 적어 두고 30분이 지나면 gemini-2.5-flash 를 다시 시도한다(옛 값 '1' 은 만료로 본다). */
function ewPronModel_() {
  var down = String(ewPropGet_(EW.PRON_MODEL_DOWN_PROP) || '');
  var until = /^\d+$/.test(down) ? parseInt(down, 10) : 0;
  if (until > 1000000000000 && Date.now() < until) return EW.PRON_MODEL_FALLBACK;
  return ewPropGet_(EW.PRON_MODEL_PROP) || EW.PRON_MODEL_DEFAULT;
}

/** 상위 모델을 이 키로 못 쓴 경우를 잠시 기억한다(EW.PRON_MODEL_DOWN_TTL_MS 동안만 flash-lite). */
function ewPronModelDown_() {
  try { PropertiesService.getScriptProperties().setProperty(EW.PRON_MODEL_DOWN_PROP, String(Date.now() + EW.PRON_MODEL_DOWN_TTL_MS)); } catch (e) { }
}

/* v5.13.1 — 공책 사진 판독 모델(정밀도 우선): 기본 gemini-flash-latest. 404/403 이면 flash-lite 로 폴백하고 잠시 잊지 않는다. */
function ewPhotoModel_() {
  var down = String(ewPropGet_(EW.PHOTO_MODEL_DOWN_PROP) || '');
  var until = /^\d+$/.test(down) ? parseInt(down, 10) : 0;
  if (until > 1000000000000 && Date.now() < until) return EW.GEMINI_MODEL;
  return ewPropGet_(EW.PHOTO_MODEL_PROP) || EW.PHOTO_MODEL_DEFAULT;
}
function ewPhotoModelDown_() {
  /* v5.14 — 사진 상위 모델 실패는 1시간 기억한다(발음보다 길게 — 타임아웃 한 번이 60초를 잡아먹는다) */
  try { PropertiesService.getScriptProperties().setProperty(EW.PHOTO_MODEL_DOWN_PROP, String(Date.now() + EW.PHOTO_MODEL_DOWN_TTL_MS)); } catch (e) { }
}

/** 모델별 generationConfig — 2.5 계열은 thinkingBudget, 별칭(lite 등)은 thinkingLevel.
 *  noThinking=true 이면 thinkingConfig 없이(모델이 400 으로 거부했을 때 1회 재시도용). */
function ewPronGen_(model, maxOut, noThinking) {
  var g = { temperature: 0.1, maxOutputTokens: maxOut || 1200, responseMimeType: 'application/json' };
  if (noThinking) return g;
  var m = String(model || '');
  if (/gemini-2\.5/.test(m)) g.thinkingConfig = { thinkingBudget: 512 };
  else if (/lite/.test(m)) g.thinkingConfig = { thinkingLevel: 'minimal' };
  else g.thinkingConfig = { thinkingLevel: 'low' };
  return g;
}

/** 모델을 지정해 Gemini 호출 — 실패하면 flash-lite 폴백 + thinking 거부(400) 1회 폴백.
 *  돌려주는 모양: {ok, json, text, model} 또는 {ok:false, error, status?, rateLimited?, retryAfterSec?, skipped?}.
 *  onDown: 폴백할 때 기억할 함수(발음 ewPronModelDown_ · 사진 ewPhotoModelDown_), downProp: 성공하면 지울 속성.
 *  v5.13 — 발음 판정(ewPronCall_)과 공책 사진 확인(ewWbHwPhotoCheck)이 같이 쓴다.
 *  v5.14 — 폴백이 실제로 타게 고쳤다:
 *   · UrlFetchApp 예외(60초 한도·네트워크)가 나도 폴백한다(v5.13 은 try 바깥으로 빠져 폴백 없이 끝났다)
 *   · 404/403 뿐 아니라 429·5xx·빈 응답·JSON 없음에도 폴백한다(429 는 상위 모델 한도 소진 — 무료 3.8 flash 는 20 RPD)
 *   · 상위 모델이 이번 요청에서 실패하면 onDown 으로 잠시 기억해 다음부터는 바로 flash-lite 로 간다
 *   · 429 는 서버에서 재시도하지 않고 rateLimited·retryAfterSec 을 돌려줘 화면이 쉬었다 다시 보내게 한다 */
function ewModelCall_(parts, model, maxOut, onDown, downProp) {
  var key = ewGeminiKey_();
  if (!key) return { ok: false, skipped: true, error: 'AI 판정이 설정되지 않았습니다.' };
  var fb = EW.PRON_MODEL_FALLBACK;
  var mdl = model || EW.GEMINI_MODEL;

  function call(m, noThink) {
    var url = EW.GEMINI_ENDPOINT + m + ':generateContent';
    try {
      var r = ewGeminiPost_(url, key, parts, ewPronGen_(m, maxOut, noThink), { retry429: false });
      return { model: m, code: r.code, raw: r.raw, out: '' };
    } catch (e) {
      return { model: m, code: -1, raw: '', out: '' };
    }
  }
  function extract(r) {
    r.out = '';
    if (r.code < 200 || r.code >= 300) return r;
    var j = null;
    try { j = JSON.parse(r.raw); } catch (eJ) { return r; }
    var cand = (j && j.candidates && j.candidates[0]) || null;
    if (cand && cand.content && cand.content.parts) {
      for (var i = 0; i < cand.content.parts.length; i++) {
        var pt = cand.content.parts[i];
        if (pt && !pt.thought && typeof pt.text === 'string') r.out += pt.text;
      }
    }
    return r;
  }
  function unusable(r) {
    if (r.code === -1) return true;                                   /* 예외 — 타임아웃·네트워크 */
    if (r.code === 404 || r.code === 403) return true;               /* 이 키로 모델을 못 씀 */
    if (r.code === 429 || r.code === 408 || r.code >= 500) return true;
    if (r.code === 200) {
      if (!r.out) return true;                                        /* 빈 응답 */
      var pj = ewGeminiParse_(r.out);
      if (!pj || typeof pj !== 'object') return true;                 /* JSON 으로 읽을 수 없는 응답 */
    }
    return false;
  }
  function retrySec(raw) {
    var m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(String(raw || ''));
    return m ? Math.max(1, Math.ceil(parseFloat(m[1]))) : 0;
  }

  var r = extract(call(mdl, false));
  /* thinking 설정을 모델이 거부(400) → thinking 없이 1회 */
  if (r.code === 400) r = extract(call(mdl, true));
  if (unusable(r)) {
    /* 상위 모델이 실패하면 이번 요청은 flash-lite 로 받고, 상위 모델의 실패를 잠시 기억한다 */
    if (onDown) onDown();
    if (mdl !== fb) {
      var r2 = extract(call(fb, false));
      if (r2.code === 400) r2 = extract(call(fb, true));
      r = r2;   /* flash-lite 쪽 결과를 그대로 쓴다 — 성공이면 답, 실패면 그 오류(429 면 rateLimited) */
    }
  }
  if (r.code < 200 || r.code >= 300) {
    return { ok: false, status: r.code, model: r.model, rateLimited: r.code === 429, retryAfterSec: r.code === 429 ? retrySec(r.raw) : 0,
             error: r.code === 429 ? 'AI 요청이 잠시 많아요. 조금 뒤 다시 해 주세요.'
               : (r.code === -1 ? 'AI 연결에 실패했습니다.' : ('AI 응답 오류(' + r.code + ')')) };
  }
  if (!r.out) return { ok: false, error: 'AI가 답을 비워 보냈습니다.', model: r.model };
  /* 상위 모델로 성공하면 잠시-다운 기록을 지운다(폴백으로 성공한 경우는 기한을 지킨다) */
  if (downProp && r.model !== fb) {
    try { if (ewPropGet_(downProp)) PropertiesService.getScriptProperties().deleteProperty(downProp); } catch (eClr) { }
  }
  return { ok: true, text: r.out, json: ewGeminiParse_(r.out), model: r.model };
}

/** 발음 판정 전용 Gemini 호출 — 모델 상향 + 404/403 flash-lite 폴백 + thinking 거부(400) 1회 폴백. */
function ewPronCall_(parts) {
  return ewModelCall_(parts, ewPronModel_(), 1200, ewPronModelDown_, EW.PRON_MODEL_DOWN_PROP);
}

/* 한글 자모 → 소리 분류. 받침(끝소리)을 그대로 살린다. */
var EW_PRON_CHO = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'p', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
var EW_PRON_JONG = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'l', 'l', 'l', 'l', 'l', 'l', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

/** 영문 철자 하나 → 소리 분류(모음은 'V', 자음은 소문자 분류) */
function ewPronLetterClass_(ch) {
  var s = String(ch == null ? '' : ch).toLowerCase();
  if (/[aeiouy]/.test(s)) return 'V';
  if (s === 'c' || s === 'q' || s === 'x') return 'k';
  return s;
}

/** 초성 기호 정리(된소리는 예사소리로 본다) */
function ewPronChoCls_(cho) {
  if (cho === 'kk' || cho === 'k') return 'k';
  if (cho === 'tt' || cho === 't') return 't';
  if (cho === 'pp' || cho === 'p') return 'p';
  if (cho === 'ss' || cho === 's') return 's';
  if (cho === 'jj' || cho === 'j') return 'j';
  return cho;
}

/** 음가 표기 한 덩어리 → 소리 분류 배열(모음 'V'). th·sh·ch·ph·ng·ck 같은 두 글자 소리는 한 분류로 본다. */
function ewPronChunk_(chunk) {
  var s = String(chunk == null ? '' : chunk).toLowerCase().replace(/[^a-z]/g, '');
  var out = [], i = 0;
  while (i < s.length) {
    var two = s.substr(i, 2), one = s.charAt(i), cls = '';
    if (two === 'th') cls = 'th';
    else if (two === 'sh') cls = 'sh';
    else if (two === 'ch') cls = 'ch';
    else if (two === 'ph') cls = 'f';
    else if (two === 'ng') cls = 'ng';
    else if (two === 'ck') cls = 'k';
    else {
      if (one === 'c') cls = /[eiy]/.test(s.charAt(i + 1)) ? 's' : 'k';
      else cls = ewPronLetterClass_(one);
      if (cls) out.push(cls);
      i += 1;
      continue;
    }
    out.push(cls);
    i += 2;
  }
  return out;
}

/** 음가 표기 → {syls:[[소리 분류…]…], n:음절 수}. 하이픈·공백·한글 음절을 경계로 본다. 모음은 'V'. */
function ewPronSylls_(phon) {
  var raw = String(phon == null ? '' : phon);
  var chunks = [], i, k;
  if (/[\s\-_,·\/|]/.test(raw)) chunks = raw.split(/[\s\-_,·\/|]+/);
  else if (/[\uac00-\ud7a3]/.test(raw)) chunks = raw.split('');
  else chunks = [raw];
  var syls = [];
  for (i = 0; i < chunks.length; i++) {
    var c = String(chunks[i] || '');
    if (!c) continue;
    var toks = [];
    for (k = 0; k < c.length; k++) {
      var ch = c.charAt(k), code = ch.charCodeAt(0);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        var idx = code - 0xAC00;
        var onc = EW_PRON_CHO[Math.floor(idx / 588)];
        var coc = EW_PRON_JONG[idx % 28];
        if (onc) toks.push(ewPronChoCls_(onc));
        toks.push('V');
        if (coc) toks.push(coc);
      } else if (/[a-z]/i.test(ch)) {
        var m2 = /^(th|sh|ch|ph|ng|ck|wh|qu)/i.exec(c.slice(k));
        if (m2) {
          var d = m2[1].toLowerCase();
          toks.push(d === 'ph' ? 'f' : (d === 'ck' ? 'k' : d));
          k += 1;
        } else {
          var cls1 = ewPronChunk_(ch);
          if (cls1.length) toks.push(cls1[0]);
        }
      }
    }
    var keep = [];
    for (k = 0; k < toks.length; k++) if (toks[k]) keep.push(toks[k]);
    if (keep.length) syls.push(keep);
  }
  var n = syls.length;
  if (syls.length <= 1) {
    /* 하이픈 없는 한 덩어리는 모음 묶음 수로 음절을 센다 */
    var groups = 0, prevV = false;
    var lat = raw.toLowerCase().replace(/[^a-z]/g, '');
    for (i = 0; i < lat.length; i++) {
      var v = /[aeiouy]/.test(lat.charAt(i));
      if (v && !prevV) groups++;
      prevV = v;
    }
    n = groups || n;
  }
  return { syls: syls, n: n };
}

/** 목표 단어의 끝소리(어말 자음) 분류 후보. 모음으로 끝나면 빈 배열. */
function ewPronCodaOf_(word) {
  var w = String(word == null ? '' : word).toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return [];
  if (/([^aeiouy])le$/.test(w)) return ['l'];                        /* apple · table — 끝 -le 는 /l/ */
  if (/e$/.test(w) && w.length >= 3 && !/[aeiouy]e$/.test(w)) w = w.slice(0, -1);  /* 묵음 e */
  if (!w) return [];
  var t3 = w.slice(-3), t2 = w.slice(-2);
  if (t3 === 'igh') return ['t'];
  if (t2 === 'th') return ['th'];
  if (t2 === 'sh') return ['sh'];
  if (t2 === 'ch') return ['ch'];
  if (t2 === 'ph') return ['f'];
  if (t2 === 'ng') return ['ng'];
  if (t2 === 'ck') return ['k'];
  var lastCh = w.charAt(w.length - 1);
  if (lastCh === 'x') return ['k', 's'];
  var c = ewPronLetterClass_(lastCh);
  if (c === 'V') return [];
  /* 같은 소리로 들리는 짝은 함께 인정한다(복수 -s 는 /z/, -ed 는 /t/ 로 나기도 한다) */
  if (c === 's') return ['s', 'z'];
  if (c === 'z') return ['z', 's'];
  if (c === 't') return ['t', 'd'];
  if (c === 'd') return ['d', 't'];
  return [c];
}

/** 목표 단어의 끝소리가 1단계 phon 의 마지막 음절 안에 실제로 있는지. */
function ewPronCodaOk_(phon, word) {
  var want = ewPronCodaOf_(word);
  if (!want.length) return { need: '', ok: true };
  var p = ewPronSylls_(phon);
  if (!p.syls.length) return { need: want[0], ok: false };
  var last = p.syls[p.syls.length - 1] || [];
  var ok = false;
  for (var i = 0; i < want.length; i++) if (last.indexOf(want[i]) >= 0) ok = true;
  return { need: want[0], ok: ok };
}

/** 목표 단어의 음절 수(철자 기준 어림값) — 음절이 크게 빠진 녹음을 거르는 데만 쓴다. */
function ewPronSylOfWord_(word) {
  var w = String(word == null ? '' : word).toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  var n = 0, prevV = false, i;
  for (i = 0; i < w.length; i++) {
    var v = /[aeiouy]/.test(w.charAt(i));
    if (v && !prevV) n++;
    prevV = v;
  }
  if (/e$/.test(w) && w.length >= 3 && n > 1 && !/[^aeiouy]le$/.test(w)) n--;
  return Math.max(1, n);
}

/** v5.13 — 들린 단어(heard)가 목표 단어와 첫소리·끝소리에서 어긋나는지 서버가 한 번 더 본다.
 *  · 첫소리 탈락: 목표 단어가 자음(또는 반모음 y)으로 시작하는데 들린 단어가 모음으로 시작(예: year→ear)
 *    (hour·honest 같은 묵음 h, one·once 같은 /w/ 발음은 예외)
 *  · 끝소리 탈락: 목표 단어의 어말 자음이 들린 단어 끝에 없음(예: careful→carefu)
 *  돌려주는 모양: {bad: true|false, why: '첫소리'|'끝소리'|''} */
function ewPronEdge_(heard, word) {
  function nrm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z]/g, ''); }
  var h = nrm(heard), w = nrm(word);
  if (!h || !w || h === w) return { bad: false, why: '' };
  var wc = w.charAt(0), hc = h.charAt(0);
  var wVowel = /[aeiou]/.test(wc), hVowel = /[aeiou]/.test(hc);
  /* y 는 모음 앞에서 반모음 /j/ 로 시작하는 자음이다(year → ear 는 첫소리 탈락) */
  if (wc === 'y' && /[aeiou]/.test(w.charAt(1))) wVowel = false;
  var silentH = /^(hour|honest|honor|honour|heir|herb|hourly)/.test(w);
  var oGlide = /^(one|once)/.test(w);
  if (!wVowel && hVowel && !(wc === 'h' && silentH)) return { bad: true, why: '첫소리' };
  if (wVowel && !hVowel && !oGlide) return { bad: true, why: '첫소리' };
  var coda = ewPronCodaOk_(h, word);
  if (!coda.ok) return { bad: true, why: '끝소리' };
  return { bad: false, why: '' };
}

/* ── v5.16 · Azure AI Speech 발음 평가(무료 F0 · koreacentral) ──────────────
   발음 판정의 1순위 엔진. 짧은 오디오 REST API(16kHz 16bit 모노 PCM WAV)로
   단어 정확도·ErrorType·음소별 정확도를 받아 합격/불합격을 정한다.
   · 키는 스크립트 속성 AZURE_SPEECH_KEY 에서만 읽는다(코드·저장소·화면에 적지 않는다)
   · 무료 F0 는 동시 요청 1개뿐이라 LockService 로 한 번에 하나만 돌린다
   · 키 없음 · 월 한도 소진(1시간 쿨다운) · 429 · 401/403 · 5xx · 타임아웃 · WAV 아님 · 잠금 시간 초과
     → 기존 Gemini 판정(blind 2단계)으로 폴백한다
   ─────────────────────────────────────────────────────────────────────────── */

/** Azure 발음 평가 설정. 키가 없거나 월 한도 쿨다운 중이면 null. */
function ewAzureCfg_() {
  var key = String(ewPropGet_(EW.AZURE_SPEECH_KEY_PROP) || '').replace(/\s+/g, '');
  if (!key) return null;
  var until = parseInt(String(ewPropGet_(EW.AZURE_PRON_COOLDOWN_PROP) || '0'), 10) || 0;
  if (until > Date.now()) return null;
  var region = String(ewPropGet_(EW.AZURE_SPEECH_REGION_PROP) || '').replace(/[^a-z0-9-]/gi, '').toLowerCase();
  return { key: key, region: region || EW.AZURE_SPEECH_REGION_DEFAULT };
}

/** Azure 발음 평가 진단값(비밀 없음 — 키 설정 여부·지역·쿨다운 기한만). ewWbHealth 가 싣는다. */
function ewAzureInfo_() {
  var keyOn = !!String(ewPropGet_(EW.AZURE_SPEECH_KEY_PROP) || '').replace(/\s+/g, '');
  var region = String(ewPropGet_(EW.AZURE_SPEECH_REGION_PROP) || '').replace(/[^a-z0-9-]/gi, '').toLowerCase() || EW.AZURE_SPEECH_REGION_DEFAULT;
  var until = parseInt(String(ewPropGet_(EW.AZURE_PRON_COOLDOWN_PROP) || '0'), 10) || 0;
  return { configured: keyOn, region: region, downUntil: until > Date.now() ? until : 0 };
}

/** 월 한도 소진(무료 F0 시간 한도)을 잠시 기억한다 — 그동안은 바로 Gemini 로 간다. */
function ewAzureDown_() {
  try { PropertiesService.getScriptProperties().setProperty(EW.AZURE_PRON_COOLDOWN_PROP, String(Date.now() + EW.AZURE_PRON_COOLDOWN_TTL_MS)); } catch (e) { }
}

/** base64 오디오가 16kHz · 16bit · 모노 PCM WAV 인지 검사한다.
 *  아니면 null → 호출 쪽은 Azure 를 건너뛰고 Gemini 로 폴백한다(구형 캐시 화면의 8kHz WAV 포함). */
function ewAzureWav_(b64) {
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (e) { return null; }
  if (!bytes || bytes.length < 46) return null;
  function u16(i) { return (bytes[i] & 255) | ((bytes[i + 1] & 255) << 8); }
  function u32(i) { return ((bytes[i] & 255) | ((bytes[i + 1] & 255) << 8) | ((bytes[i + 2] & 255) << 16) | ((bytes[i + 3] & 255) << 24)) >>> 0; }
  function tag(i) { return String.fromCharCode(bytes[i] & 255, bytes[i + 1] & 255, bytes[i + 2] & 255, bytes[i + 3] & 255); }
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  var p = 12, fmt = -1, dataLen = 0;
  while (p + 8 <= bytes.length) {
    var id = tag(p), sz = u32(p + 4);
    if (id === 'fmt ') fmt = p + 8;
    if (id === 'data') { dataLen = sz; break; }
    p += 8 + sz + (sz & 1);
  }
  if (fmt < 0 || fmt + 16 > bytes.length) return null;
  if (u16(fmt) !== 1 || u16(fmt + 2) !== 1 || u32(fmt + 4) !== 16000 || u16(fmt + 14) !== 16) return null;
  if (!dataLen || dataLen <= 44) return null;
  return { bytes: bytes, rate: 16000, dataLen: Math.min(dataLen, bytes.length - 44) };
}

/** Azure 짧은 오디오 발음 평가 REST 1회 호출.
 *  돌려주는 모양: {ok:true, code:200, json} | {ok:false, kind:'quota'|'rate'|'auth'|'http'|'net'|'bad', code} */
function ewAzurePost_(cfg, wav, word) {
  var pa = { ReferenceText: word, GradingSystem: 'HundredMark', Granularity: 'Phoneme',
             Dimension: 'Comprehensive', EnableMiscue: true };
  var url = EW.AZURE_PRON_URL.replace('{region}', cfg.region);
  var r = null;
  try {
    r = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: EW.AZURE_PRON_CONTENT_TYPE,
      headers: {
        'Ocp-Apim-Subscription-Key': cfg.key,
        'Pronunciation-Assessment': Utilities.base64Encode(JSON.stringify(pa), Utilities.Charset.UTF_8),
        'Accept': 'application/json'
      },
      payload: wav.bytes,
      muteHttpExceptions: true
    });
  } catch (e) { return { ok: false, kind: 'net', code: -1 }; }
  var code = -1, raw = '';
  try { code = r.getResponseCode(); } catch (e1) { code = -1; }
  try { raw = String(r.getContentText() || ''); } catch (e2) { raw = ''; }
  if (code === 200) {
    var js = null;
    try { js = JSON.parse(raw); } catch (e3) { js = null; }
    if (!js || typeof js !== 'object') return { ok: false, kind: 'bad_response', code: 200 };
    return { ok: true, code: 200, json: js };
  }
  var quotaLike = /quota|1007|monthly|allowance|한도/i.test(raw);
  if (code === 429) return { ok: false, kind: quotaLike ? 'quota' : 'rate', code: code };
  if (code === 403) return { ok: false, kind: quotaLike ? 'quota' : 'auth', code: code };
  if (code === 401) return { ok: false, kind: 'auth', code: code };
  return { ok: false, kind: 'http', code: code };
}

/** Azure 응답 JSON 을 합격/불합격으로 판정한다(한국 중·초등 학습자 기준).
 *   · RecognitionStatus 가 Success 가 아니면 불합격(NoMatch·InitialSilenceTimeout 등)
 *   · ErrorType 이 Omission·Insertion·Mispronunciation 이면 불합격
 *   · 단어 AccuracyScore < 70 → 불합격 (v5.19: 75 → 70)
 *   · 첫 음소 AccuracyScore < 55 → 불합격 (v5.19 — 첫소리 55 유지: ear→year 방지)
 *   · 그 밖의 음소 AccuracyScore < 45 → 불합격 (v5.19: 55 → 45)
 *  돌려주는 모양: {invalid:true} 이면 호출 쪽이 Gemini 로 폴백한다. */
function ewAzureJudge_(j, word) {
  var res = { ok: null, recognized: '', score: 0, errorType: '', status: '', phonemes: [], weakPhonemes: [],
              reason: '', first: null, codaJudge: null };
  var st = String((j && j.RecognitionStatus) || '');
  res.status = st;
  if (st !== 'Success') {
    res.ok = false;
    res.reason = (st === 'InitialSilenceTimeout' || st === 'BabbleTimeout')
      ? '소리가 거의 안 들렸어요 — 다시 녹음해 주세요'
      : '단어가 또렷하게 들리지 않았어요 — 다시 녹음해 주세요';
    return res;
  }
  var nb = (j.NBest && j.NBest[0]) || null;
  if (!nb) return { invalid: true };
  var words = nb.Words || [];
  if (!words.length) return { invalid: true };
  var wantWord = String(word == null ? '' : word).toLowerCase().replace(/[^a-z]/g, '');
  var w0 = null;
  for (var wi = 0; wi < words.length; wi++) {
    if (String(words[wi].Word || '').toLowerCase().replace(/[^a-z]/g, '') === wantWord) { w0 = words[wi]; break; }
  }
  if (!w0) w0 = words[0];
  var rawHeard = String(nb.Display || w0.Word || j.DisplayText || '').replace(/[^A-Za-z' -]/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  res.recognized = rawHeard;
  var acc = Number(nb.AccuracyScore);
  if (isNaN(acc) && w0.AccuracyScore != null) acc = Number(w0.AccuracyScore);
  if (isNaN(acc)) acc = 0;
  res.score = Math.round(acc);
  var et = String((w0.ErrorType || (nb.PronunciationAssessment && nb.PronunciationAssessment.ErrorType) || 'None'));
  /* v5.16 — 여러 단어가 들어 있으면(EnableMiscue) 어느 단어든 Omission·Insertion·Mispronunciation 이면 불합격 */
  for (var wj = 0; wj < words.length; wj++) {
    var we = String(words[wj].ErrorType || 'None');
    if (we === 'Omission' || we === 'Insertion' || we === 'Mispronunciation') { et = we; break; }
  }
  res.errorType = et;
  var ph = w0.Phonemes || [];
  for (var i = 0; i < ph.length; i++) {
    var p = { phoneme: String(ph[i].Phoneme || ''), score: Math.round(Number(ph[i].AccuracyScore) || 0),
              pos: (i === 0 ? 'first' : (i === ph.length - 1 ? 'last' : 'mid')) };
    res.phonemes.push(p);
    /* v5.19 — 첫 음소만 기준을 더 높게(55) 잡아 ear→year 같은 첫소리 오인 통과를 막는다. 나머지 음소는 45. */
    if (p.score < (i === 0 ? EW.AZURE_PRON_PHON_FIRST_FAIL : EW.AZURE_PRON_PHON_FAIL)) res.weakPhonemes.push(p);
  }
  var first = res.phonemes.length ? res.phonemes[0] : null;
  var last = res.phonemes.length > 1 ? res.phonemes[res.phonemes.length - 1] : null;
  res.first = first ? first.score >= EW.AZURE_PRON_PHON_FIRST_FAIL : null;
  res.codaJudge = last ? last.score >= EW.AZURE_PRON_PHON_FAIL : null;
  var weakest = null;
  for (var k = 0; k < res.phonemes.length; k++) if (!weakest || res.phonemes[k].score < weakest.score) weakest = res.phonemes[k];
  var accFail = acc < EW.AZURE_PRON_ACC_FAIL;
  if (et === 'Omission') {
    res.ok = false;
    res.reason = '단어를 끝까지 읽지 않았어요 — 다시 녹음해 주세요';
    return res;
  }
  if (et === 'Insertion') {
    res.ok = false;
    res.reason = '단어에 없는 소리가 들어갔어요 — 단어만 또렷하게 읽어 주세요';
    return res;
  }
  if (accFail || et === 'Mispronunciation' || res.weakPhonemes.length) {
    res.ok = false;
    if (accFail) {
      if (weakest && weakest.pos === 'first') res.reason = '첫 소리(' + weakest.phoneme + ')가 잘 안 들렸어요 (정확도 ' + res.score + '점)';
      else if (weakest && weakest.pos === 'last') res.reason = '끝 소리(' + weakest.phoneme + ')가 약해요 (정확도 ' + res.score + '점)';
      else if (weakest) res.reason = '소리 \'' + weakest.phoneme + '\'가 약해요 (정확도 ' + res.score + '점) — 다시 또렷하게 읽어 주세요';
      else res.reason = '정확도 ' + res.score + '점 — 다시 또렷하게 읽어 주세요';
    } else if (first && first.score < EW.AZURE_PRON_PHON_FIRST_FAIL) {
      res.reason = '첫 소리(' + first.phoneme + ')가 잘 안 들렸어요';
    } else if (last && last.score < EW.AZURE_PRON_PHON_FAIL) {
      res.reason = '끝 소리(' + last.phoneme + ')를 또렷하게 발음해 주세요';
    } else if (et === 'Mispronunciation') {
      res.reason = weakest ? ('소리 \'' + weakest.phoneme + '\'가 약해요 — 다시 또렷하게 읽어 주세요')
                           : '발음이 정확하지 않아요 — 다시 또렷하게 읽어 주세요';
    } else if (weakest) {
      res.reason = weakest.pos === 'first' ? ('첫 소리(' + weakest.phoneme + ')가 잘 안 들렸어요')
        : (weakest.pos === 'last' ? ('끝 소리(' + weakest.phoneme + ')를 또렷하게 발음해 주세요')
          : ('소리 \'' + weakest.phoneme + '\'가 약해요 — 다시 또렷하게 읽어 주세요'));
    } else {
      res.reason = '발음이 정확하지 않아요 — 다시 또렷하게 읽어 주세요';
    }
    return res;
  }
  res.ok = true;
  res.reason = '';
  return res;
}

/** 잠금 안에서 Azure 발음 평가 1회 — 실패하면 {fallback:'azure_…'} 를 돌려준다. */
function ewAzurePron_(cfg, wav, word) {
  var r = ewAzurePost_(cfg, wav, word);
  if (!r.ok) {
    if (r.kind === 'quota') { ewAzureDown_(); return { fallback: 'azure_quota' }; }
    return { fallback: 'azure_' + r.kind };
  }
  var v = ewAzureJudge_(r.json, word);
  if (!v || v.invalid) return { fallback: 'azure_bad_response' };
  return v;
}

/** Azure 판정 결과를 기존 Gemini 응답과 같은 모양으로 돌려준다
 *  (available·ai.ok·ai.heard·ai.reason 유지 + engine·score·recognized·weakPhonemes). */
function ewAzureResp_(v, word) {
  var okV = v.ok;
  var reason = String(v.reason || '').slice(0, 120);
  var msg = okV === true ? '발음이 정확합니다.'
    : ('발음이 정확하지 않아요 — ' + (reason || '다시 녹음해 주세요'));
  var heard = v.recognized || '';
  return ewOk_({ available: true, rule: EW.PRON_RULE, stage: 'azure', engine: 'azure',
                 score: v.score, recognized: heard, weakPhonemes: v.weakPhonemes,
                 ai: { ok: okV, heard: heard, phon: '', guess: heard, reason: reason,
                       sim: ewPronSim_(heard, word), flipped: false, coda: '', codaOk: null,
                       first: v.first, vowels: null, codaJudge: v.codaJudge,
                       syls: null, wordSyls: ewPronSylOfWord_(word), model: 'azure-speech',
                       engine: 'azure', score: v.score, accuracy: v.score,
                       errorType: v.errorType, status: v.status,
                       phonemes: v.phonemes, weakPhonemes: v.weakPhonemes },
                 message: msg, version: EW.VERSION });
}

/** 단어 발음 판정 — v5.3: ①목표 단어를 주지 않는 받아쓰기 ②서버 규칙(끝소리·음절) ③필요할 때만 채점(최대 2회 호출).
 *  v5.13 — ① sim>=0.85 지름길 제거: 1단계 guess 가 목표 단어와 완전히 같고(철자 일치) clean=true 일 때만 3단계를 건너뛴다
 *            ② 3단계 채점에 첫소리·모음·끝소리 검사(first·vowels·coda)를 넣고 서버 후처리(첫소리·끝소리 어긋남)를 더한다
 *  응답 모양(available·ai.ok·ai.heard·ai.reason·message)은 v5.2 와 같아 화면(english-wrong.html)은 고치지 않는다. */
function ewWbHwPronCheck(a) {
  a = a || {};
  ewHwStudent_(a);
  var word = ewNorm_(a.word);
  if (!word) throw ewErr_('확인할 단어가 없습니다.', 'NO_WORD');
  var b64 = String(a.b64 == null ? '' : a.b64).replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!b64) throw ewErr_('녹음 내용이 없습니다.', 'NO_AUDIO');
  if (b64.length > EW.GEMINI_AUDIO_MAX_B64) throw ewErr_('녹음이 너무 깁니다 — 짧게 다시 녹음해 주세요.', 'TOO_BIG');
  var mime = ewNorm_(a.mime) || 'audio/wav';
  if (!/^audio\//.test(mime)) mime = 'audio/wav';

  /* v5.18 — 빈 녹음(5바이트 stub 등)은 Azure·Gemini 어느 쪽에도 보내지 않는다.
     12-26 강아향 제출: belt·dress·scarf·jacket·suit 가 5바이트 빈 WebM 으로 올라와
     WAV 디코딩 실패 → Gemini 폴백의 허구 전사·0점이 됐다.
     크기가 비정상적으로 작으면(1,000바이트 미만) '다시 녹음' 안내로 돌려보낸다.
     available:false 로 보내면 화면(v5.17 이하 포함)이 재시도하지 않고 안내만 띄운다. */
  try {
    if (Utilities.base64Decode(b64).length < EW.PRON_MIN_AUDIO_BYTES) {
      return ewOk_({ available: false, empty: true, rule: EW.PRON_RULE, stage: 'empty', engine: '',
                     fallbackReason: 'empty_audio',
                     ai: { ok: null, heard: '', phon: '', guess: '', reason: '', sim: -1, flipped: false },
                     message: '녹음이 제대로 저장되지 않았어요. 다시 녹음해 주세요.' });
    }
  } catch (eLen) { }

  /* ── v5.16 · 1순위: Azure AI Speech 발음 평가(무료 F0 — 동시 1개, LockService 로 줄 세운다) ── */
  var fbReason = '';
  var azKey = !!String(ewPropGet_(EW.AZURE_SPEECH_KEY_PROP) || '').replace(/\s+/g, '');
  var azCfg = ewAzureCfg_();
  var wav = null;
  if (!azCfg) fbReason = azKey ? 'azure_cooldown' : 'no_key';
  else {
    wav = ewAzureWav_(b64);
    if (!wav) fbReason = 'non_wav';       /* 16kHz WAV 가 아니면(구형 캐시 화면 등) Azure 를 건너뛰고 Gemini 로 */
  }
  if (!fbReason) {
    var azLock = null, azLocked = false;
    try { azLock = LockService.getScriptLock(); azLocked = azLock.tryLock(EW.AZURE_PRON_LOCK_MS); } catch (eL) { azLocked = false; }
    if (!azLocked) fbReason = 'lock';
    else {
      var azRes = null;
      try { azRes = ewAzurePron_(azCfg, wav, word); } finally { try { azLock.releaseLock(); } catch (eR) { } }
      if (azRes && !azRes.fallback) return ewAzureResp_(azRes, word);
      fbReason = (azRes && azRes.fallback) || 'azure_bad_response';
    }
  }

  /* ── 2순위(폴백): 기존 Gemini 발음 판정(v5.13 blind 2단계) — Azure 가 안 되면 그대로 쓴다 ── */
  var gemKey = ewGeminiKey_();
  if (!gemKey) {
    return ewOk_({ available: false, rule: EW.PRON_RULE, stage: 'blind', engine: '', fallbackReason: fbReason,
                   ai: { ok: null, heard: '', phon: '', guess: '', reason: '', sim: -1, flipped: false },
                   message: 'AI 발음 확인이 설정되지 않았습니다.' });
  }
  var mean = ewNorm_(a.mean);
  var audio = { inline_data: { mime_type: mime, data: b64 } };

  /* ── 1단계: 목표 단어를 알려 주지 않는 순수 받아쓰기 ───────────────── */
  var p1 = '너는 영어 듣기 받아쓰기를 하는 사람이다. 너는 아직 어떤 단어인지 알지 못한다.\n'
    + '첨부된 오디오는 한국 학생이 영어 단어 하나를 소리 내어 읽은 아주 짧은 녹음이다.\n'
    + '목표 단어도, 뜻도, 단어 목록도 주어지지 않는다. 정답을 짐작해 채워 넣지 말고 실제로 들린 소리만 적어라.\n'
    + '규칙:\n'
    + '1) 들린 소리를 음가 표기로 phon 에 적어라. 발음기호(IPA)는 쓰지 말고 영문 소문자와 하이픈만 쓰며, 음절마다 하이픈(-)으로 나눈다. 예: "ker-pul", "a-pl", "weo-keu". 한국어로 들리면 한글로 적어도 된다(예: "케어푸").\n'
    + '2) 첫소리(첫 자음, y·w 같은 반모음)와 어말(끝) 자음 소리를 절대 빼지 말고 들린 그대로 적어라. 끝소리가 들리지 않으면 억지로 붙이지 말고 적지 않는다.\n'
    + '   예: year 를 y 소리 없이 읽어 "ear(이어)" 처럼 들리면 phon="i-eo", guess="ear" 로 적어라. 비슷한 정답 단어로 보정하지 마라.\n'
    + '3) 들린 소리와 가장 비슷한 영어 단어 하나를 guess 에 적어라. 모르겠으면 빈 문자열로 둔다.\n'
    + '4) 무음·잡음이라 영어 단어로 알아듣지 못하면 clean=false, phon="", guess="" 로 하고 reason 에 이유를 적어라.\n'
    + '5) clean 은 영어 단어 하나가 또렷하게 들렸으면 true, 아니면 false 다.\n'
    + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
    + '{"phon": "들린 소리(음가 표기)", "guess": "들린 영어 단어(모르면 빈 문자열)", "clean": true 또는 false, "reason": "한국어로 짧게(40자 이내)"}';
  var r1 = ewPronCall_([{ text: p1 }, audio]);
  if (!r1.ok) {
    /* v5.14 — 429(요청 한도)면 rateLimited·retryAfterSec 을 실어 보내 화면이 쉬었다 다시 보내게 한다 */
    return ewOk_({ available: true, rule: EW.PRON_RULE, stage: 'blind', rateLimited: r1.rateLimited === true,
                   retryAfterSec: r1.retryAfterSec || 0,
                   engine: 'gemini-fallback', fallbackReason: fbReason,
                   ai: { ok: null, heard: '', phon: '', guess: '', reason: '', sim: -1, flipped: false },
                   message: r1.error || 'AI 발음을 확인하지 못했습니다.' });
  }
  var j1 = r1.json || {};
  var phon = String(j1.phon == null ? '' : j1.phon).replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').slice(0, 80);
  var guess = ewNorm_(j1.guess).slice(0, 60);
  var clean = ewTriBool_(j1.clean);
  var r1reason = ewNorm_(j1.reason).slice(0, 120);
  var heard = guess || phon;

  /* ── 2단계: 서버가 끝소리·음절을 직접 검사 ─────────────────────────── */
  var coda = ewPronCodaOk_(phon || guess, word);
  var pinfo = ewPronSylls_(phon);
  var nWord = ewPronSylOfWord_(word);
  var sim = ewPronSim_(heard, word);
  var shortSyl = (nWord >= 3 && pinfo.n > 0 && pinfo.n <= nWord - 2);
  var okV = null, reason = '', stage = 'blind', flipped = false;
  var jFirst = null, jVowels = null, jCoda = null;
  var guessExact = !!guess && ewPronSim_(guess, word) === 1;

  if (!phon && !guess) {
    /* 1단계가 아무것도 적지 못했다(무음·잡음·응답 형식 오류) — 학생을 떨어뜨리지 않고 다시 녹음받는다 */
    okV = null;
    reason = clean === false ? (r1reason || '소리가 거의 안 들려요') : '받아쓰기를 하지 못했어요';
  } else if (!coda.ok) {
    okV = false;
    reason = ('끝소리 ' + coda.need + ' 발음이 들리지 않았어요' + (phon ? ' ("' + phon + '" 로 들림)' : '')).slice(0, 120);
  } else if (shortSyl) {
    okV = false;
    reason = ('음절이 빠졌어요 ("' + (phon || heard) + '" 로 들림) — 단어를 끝까지 읽어 주세요').slice(0, 120);
  } else if (guessExact && clean === true) {
    /* v5.13 — 1단계 받아쓴 단어(guess)가 목표 단어와 철자까지 완전히 같고 또렷하게 들렸을 때만 3단계를 건너뛴다.
       예전 sim>=0.85 지름길은 철자만 비슷한 다른 말(철자 흔들림 0.875 등)도 3단계 채점 없이 통과시켰다 — 이제는 애매하면 항상 3단계에서 엄격 채점한다. */
    okV = true;
  } else {
    /* ── 3단계: 목표 단어 + 1단계 받아쓰기를 함께 준 깐깐한 채점(두 번째이자 마지막 호출) ── */
    var p2 = '너는 영어 원어민(미국식) 발음을 아주 엄격하게 채점하는 채점자다.\n'
      + '한국 학원 학생이 단어 하나를 소리 내어 읽은 짧은 녹음이 첨부되어 있다. 이 학생이 목표 단어를 정확히 발음했는지만 본다.\n'
      + '목표 단어: "' + word + '"' + (mean ? ' (뜻: ' + mean + ')' : '') + '\n'
      + '참고 — 목표 단어를 모르는 사람이 같은 녹음을 받아쓴 결과: 받아쓴 소리 phon="' + phon + '", 들린 단어 guess="' + (guess || '') + '"\n'
      + '채점 절차 — 아래 세 항목을 하나씩 직접 들어 보고 판정한 뒤 JSON 에 적어라:\n'
      + '1) first — 첫소리: 목표 단어의 첫 자음(또는 반모음 y·w·h) 소리가 녹음에 그대로 있는가?\n'
      + '   · 첫소리를 빼먹거나 다른 소리로 바꿨으면 first=false. 예: year 를 "ear(이어)" 처럼 y 소리 없이 읽음, eat 을 "it" 로 읽음, window 를 "indow" 로 읽음.\n'
      + '2) vowels — 모음: 목표 단어의 모음(짧은/긴 모음, 이중모음)이 정확한가?\n'
      + '   · 모음이 다르면 vowels=false. 예: ship↔sheep(짧은 i ↔ 긴 ee), full↔fool, walk↔work, bad↔bed, man↔men, cut↔cat.\n'
      + '3) coda — 끝소리: 목표 단어의 어말 자음(-l·-r·-f·-v·-t·-d·-p·-b·-k·-g·-s·-z·-th·-m·-n·-ng)을 끝까지 발음했는가?\n'
      + '   · 끝소리를 빼먹거나 뭉갰으면 coda=false. 예: careful 을 "케어푸"처럼 -l 없이 읽음, apple 의 -le 를 뭉갬, work 의 -k 가 없음.\n'
      + '4) heard — 녹음에서 실제로 들린 영어 단어를 보정하지 말고 그대로 적어라. 받아쓰기(phon·guess)와 크게 다르면 녹음을 우선한다.\n'
      + '5) 첫소리·모음·끝소리 중 하나라도 틀렸거나 빠졌거나 소리가 다르면 ok=false 다. 셋 다 정확할 때만 ok=true.\n'
      + '6) 한국어식으로 뭉개거나 자음을 다른 소리로 바꾼 경우(r↔l, f↔p, v↔b, th↔ㅅ·ㄸ, z↔ㅈ)도 ok=false.\n'
      + '7) 비슷하지만 다른 단어로 읽은 경우(예: year→ear, walk→work, full→pool, ship→sheep, careful→capable)는 ok=false. 받아쓰기 guess 가 목표 단어와 다르면 그 차이를 녹음에서 반드시 확인하라.\n'
      + '8) 원어민이나 영어 교사가 들어도 "이 단어를 정확히 발음했다"고 인정할 수준일 때만 ok=true. 확신이 서지 않으면 ok=false 로 판정하라(관대하게 넘기지 말 것). 억양·말 속도만의 차이는 감점하지 않는다(음소가 정확하면 통과).\n'
      + '9) 소리가 거의 들리지 않거나 무음이면 ok=null, first·vowels·coda=null 로 하고 reason 에 다시 녹음하라고 적어라.\n'
      + '10) ok=false 일 때 reason 에는 학생이 무엇을 고쳐야 하는지 한국어로 짧고 구체적으로 적어라(예: "첫소리 y 가 빠졌어요", "모음이 ship 처럼 들렸어요", "끝소리 l 발음이 빠졌어요"). 40자 이내.\n'
      + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
      + '{"ok": true 또는 false 또는 null, "heard": "들린 영어 단어(보정 없이)", "first": true 또는 false 또는 null, "vowels": true 또는 false 또는 null, "coda": true 또는 false 또는 null, "reason": "한국어로 짧게(40자 이내)"}';
    var r2 = ewPronCall_([{ text: p2 }, audio]);
    stage = 'judge';
    if (!r2.ok) {
      return ewOk_({ available: true, rule: EW.PRON_RULE, stage: 'judge', rateLimited: r2.rateLimited === true,
                     retryAfterSec: r2.retryAfterSec || 0,
                     engine: 'gemini-fallback', fallbackReason: fbReason,
                     ai: { ok: null, heard: heard, phon: phon, guess: guess, reason: r2.error || '', sim: sim, flipped: false },
                     message: r2.error || 'AI 발음을 확인하지 못했습니다.' });
    }
    var j2 = r2.json || {};
    okV = ewTriBool_(j2.ok);
    var heard2 = ewNorm_(j2.heard).slice(0, 60);
    var reason2 = ewNorm_(j2.reason).slice(0, 120);
    jFirst = ewTriBool_(j2.first); jVowels = ewTriBool_(j2.vowels); jCoda = ewTriBool_(j2.coda);
    if (heard2) heard = heard2;
    reason = reason2;
    sim = ewPronSim_(heard, word);
    /* v5.13 — 모델이 ok=true 라고 해도 서버가 한 번 더 거른다:
       ① 3단계의 첫소리·모음·끝소리 검사(first·vowels·coda) 중 하나라도 false
       ② 들린 단어의 첫소리·끝소리가 목표 단어와 어긋남(예: year→ear)
       ③ 들린 말이 목표 단어와 확실히 다름(철자 유사도 0.7 미만) */
    if (okV === true) {
      var edge = ewPronEdge_(heard, word);
      var badWhy = '';
      if (jFirst === false) badWhy = '첫소리가 빠졌거나 달라요';
      else if (jVowels === false) badWhy = '모음 발음이 정확하지 않아요';
      else if (jCoda === false) badWhy = '끝소리 발음이 빠졌어요';
      else if (edge.bad) badWhy = (edge.why + '가 어긋나요');
      else if (sim >= 0 && sim < 0.7) badWhy = '다른 단어처럼 들렸어요';
      if (badWhy) {
        okV = false;
        flipped = true;
        reason = ('"' + heard + '" 로 들렸어요 — ' + (reason || (badWhy + ' 다시 확인하고 녹음해 주세요'))).slice(0, 120);
      }
    }
  }

  /* 학생 화면은 ai.heard 를 「…로 들렸습니다」로 보여 준다 — 규칙으로 떨어뜨린 경우엔 짐작한 단어 대신
     실제로 받아쓴 소리(phon)를 보여 줘야 무엇이 문제인지 보인다. */
  if (okV === false && stage === 'blind') heard = phon || guess || heard;
  var msg = okV === true ? '발음이 정확합니다.'
    : (okV === false ? ('발음이 정확하지 않아요 — ' + (reason || '다시 녹음해 주세요'))
      : (reason ? (reason + ' — 다시 녹음해 주세요.') : '발음을 판단하지 못했습니다 — 다시 녹음해 주세요.'));
  return ewOk_({ available: true, rule: EW.PRON_RULE, stage: stage,
                 engine: 'gemini-fallback', fallbackReason: fbReason,
                 ai: { ok: okV, heard: heard, phon: phon, guess: guess, reason: reason,
                       sim: sim, flipped: flipped, coda: coda.need, codaOk: coda.ok,
                       first: jFirst, vowels: jVowels, codaJudge: jCoda,
                       syls: pinfo.n, wordSyls: nWord, model: r1.model,
                       engine: 'gemini-fallback', fallbackReason: fbReason },
                 message: msg, version: EW.VERSION });
}

/* ── ⑤ 폰에서 학원 프린터로 — PDF 올리기 ────────────────────────── */

/** 화면이 만든 PDF(base64)를 Drive 「학원_인쇄대기」에 올린다. */
function ewWbAutoPrint(a) {
  a = a || {};
  var t = ewAuth_(a);
  var b64 = String(a.pdfB64 || a.b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64) throw ewErr_('PDF 내용이 비었습니다. 화면에서 다시 시도해 주세요.', 'NO_PDF');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length < 2000) throw ewErr_('PDF 가 너무 작습니다(만들지 못한 것 같습니다).', 'BAD_PDF');
  if (bytes.length > 30 * 1024 * 1024) throw ewErr_('PDF 가 너무 큽니다(30MB 초과). 쪽 수를 줄여 주세요.', 'TOO_BIG');
  var name = String(a.name || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) name = '영어_' + ewToday_() + '.pdf';
  if (!/\.pdf$/i.test(name)) name += '.pdf';
  var folder = ewPrintQueueFolder_();
  var blob = Utilities.newBlob(bytes, 'application/pdf', name);
  var f = folder.createFile(blob);
  var meta = a.meta || {};
  /* 기록 — 어떤 종이를 왜 뽑았는지 남긴다(인쇄 프로그램과는 무관) */
  try {
    var rd = ewRead_(EW.SHEET_AUTOPRINT, EW_HDR.autoprint);
    ewAppend_(rd, {
      at: ewNow_(), teacher: t.name || '', kind: ewNorm_(meta.kind), studentId: ewNorm_(meta.studentId),
      studentName: ewNorm_(meta.studentName), book: ewNorm_(meta.book), count: ewNorm_(meta.count),
      pages: parseInt(a.pages, 10) || 0, bytes: bytes.length, name: name, fileId: f.getId(),
      folder: folder.getName(), from: ewNorm_(meta.from), state: '대기'
    });
  } catch (eLog) { }
  return ewOk_({
    fileId: f.getId(), name: name, bytes: bytes.length, pages: parseInt(a.pages, 10) || 0,
    folder: folder.getName(),
    message: '「' + name + '」 을(를) 학원 인쇄대기에 올렸습니다. 학원 PC 가 10초마다 보고 뽑습니다.'
  });
}

/* ═══════════════════════════════════════════════════════════════════
   9. ⑧ 내신프린트 — v5.6 (2026-12-18)
   · 새 시트 3개만 쓴다: 영어_내신프린트(시험지 목록) · 영어_내신프린트_문항 · 영어_내신프린트_채점
     (기존 운영 시트는 WINNERS_영어문항은행_v3 · WINNERS_영어교재승인_v3 — 읽기만 한다)
   · 시범: WINNERS_영어문항은행_v3 의 「중2 동아(윤정미) 8과」 승인 문항만 첫 호출 때 한 번 탑재한다.
     · 번호(원본문항번호)가 겹치는 곳에서 시험지(묶음)를 나눈다 — 한 시험지 안에서 번호가 유일해야
       틀린 번호를 눌러 채점할 수 있기 때문이다.
   · [첫 시험지 인쇄] · [오답지 인쇄] 지면(HTML)을 만들어 준다. 문제 그림은 교사 핀 인증으로
     ewWbNaesinImages 가 Drive 파일을 data URL 로 내려준다(화면이 지면의 .qbody[data-fid] 를 채운다).
   · 새 시험지 올리기(JSON·텍스트·이미지·PDF 를 쪼갠 그림)를 올리면 시험지 전용 Drive 폴더에 넣는다.
     · 삭제하면 그 시험지에 연결된 driveFileId·driveFolderId(내신프린트 전용 폴더만)도 휴지통으로 보낸다.
       공용 폴더(문항은행 그림 폴더 등)는 절대 건드리지 않는다.
   · '이그잼' · 'exam4you' 같은 출처 문구는 지면·제목·문항 글에서 지운다(ewNaesinClean_).
   ═══════════════════════════════════════════════════════════════════ */

/** '이그잼'·'exam4you' 같은 출처 문구가 화면·인쇄에 절대 나가지 않게 지운다. */
function ewNaesinClean_(s) {
  var t = String(s == null ? '' : s);
  t = t.replace(/(?:www\.)?exam4you\.com\.?/ig, ' ');
  t = t.replace(/exam4you|exam4u/ig, ' ');
  t = t.replace(/이그잼\s*포유|이그잼/ig, ' ');
  return ewNorm_(t);
}

/** 2026-12-18 (v5.8) — 정답 글자.
    문항은행 정답에는 '(14)' 처럼 괄호 숫자가 있다. Google Sheets 는 이런 문자열을 숫자 -14 로 바꿔 저장한다.
    · 이미 숫자(-14)로 바뀌어 버린 값은 원래 괄호 모양 '(14)' 로 되돌려 보여 준다. */
function ewNaesinAnsText_(v) {
  if (typeof v === 'number' && isFinite(v) && v < 0) return '(' + Math.abs(v) + ')';
  var s = ewNorm_(v);
  if (/^-\d+$/.test(s)) return '(' + s.slice(1) + ')';
  return ewNaesinClean_(s);
}

/** 2026-12-18 (v5.8) — 문항 시트의 「정답」 열을 글자 형식('@')으로 둔다.
    글자 형식이 아니면 setValues 가 '(14)' 를 -14 로 바꿔 버린다. */
function ewNaesinAnswerColText_(sh, rd, startRow, count) {
  if (!sh || !rd || !rd.idx) return;
  var i = rd.idx.answer;
  if (i === undefined || i < 0) return;
  var from = startRow || 2;
  var n = count || Math.max(sh.getMaxRows() - from + 1, 1);
  try { sh.getRange(from, i + 1, n, 1).setNumberFormat('@'); } catch (e) { }
}

/** 2026-12-18 (v5.8) — 이미 시트에 숫자로 들어가 버린 정답(-14)을 '(14)' 로 되돌린다(배포 뒤 첫 호출 때 한 번). */
function ewNaesinFixAnswers_() {
  if (ewPropGet_(EW.NAESIN_FIX_PROP)) return 0;
  var rd = ewRead_(EW.SHEET_NAESIN_Q, EW_HDR.naesinQ);
  var iAns = rd.idx.answer;
  if (iAns === undefined || iAns < 0) return 0;
  /* 앞으로 다시 써도 바뀌지 않게 정답 열 전체를 글자 형식으로 */
  ewNaesinAnswerColText_(rd.sh, rd);
  var fixed = 0;
  for (var i = 0; i < rd.rows.length; i++) {
    var v = rd.rows[i][iAns];
    if (typeof v === 'number' && isFinite(v) && v < 0) {
      try {
        var cell = rd.sh.getRange(i + 2, iAns + 1);
        cell.setNumberFormat('@');
        cell.setValue('(' + Math.abs(v) + ')');
        fixed++;
      } catch (e) { }
    }
  }
  try { PropertiesService.getScriptProperties().setProperty(EW.NAESIN_FIX_PROP, '1'); } catch (e2) { }
  return fixed;
}

/** 시트를 새로 만들지 않고 있는 것만 읽는다(문항은행처럼 남의 시트). */
function ewNaesinPeekSheet_(name) {
  var sh = null;
  try { sh = ewSs_().getSheetByName(name); } catch (e) { sh = null; }
  if (!sh) return null;
  var vals = [];
  try { vals = sh.getDataRange().getValues() || []; } catch (e2) { vals = []; }
  if (!vals.length) return null;
  var head = vals[0].map(function (x) { return ewNorm_(x); });
  var idx = {};
  for (var i = 0; i < head.length; i++) if (head[i] && idx[head[i]] === undefined) idx[head[i]] = i;
  return { head: head, idx: idx, rows: vals.slice(1) };
}

function ewNaesinCell_(pk, row, name) {
  var i = pk.idx[name];
  return i === undefined ? '' : (row[i] == null ? '' : row[i]);
}

/** 문항은행에서 중2 8과(승인·출제가능·그림 있음)만 뽑는다 — 다른 과·다른 학년은 절대 넣지 않는다. */
function ewNaesinBankRows_() {
  var pk = ewNaesinPeekSheet_(EW.NAESIN_BANK);
  if (!pk) return { rows: [], books: {} };
  var out = [], books = {};
  for (var i = 0; i < pk.rows.length; i++) {
    var r = pk.rows[i];
    if (ewNorm_(ewNaesinCell_(pk, r, '학년')) !== '중2') continue;
    var title = ewNorm_(ewNaesinCell_(pk, r, '교재명'));
    if (!/(^|_)8과(_|$)/.test(title)) continue;
    if (ewNorm_(ewNaesinCell_(pk, r, '출제가능')) !== 'Y') continue;
    var st = ewNorm_(ewNaesinCell_(pk, r, '승인상태'));
    if (st && st !== '승인') continue;
    var png = ewNorm_(ewNaesinCell_(pk, r, 'PNG파일ID'));
    var ans = ewNorm_(ewNaesinCell_(pk, r, '정답'));
    if (!png && !ans) continue;
    var bid = ewNorm_(ewNaesinCell_(pk, r, '교재ID'));
    out.push({
      id: ewNorm_(ewNaesinCell_(pk, r, '고유문항ID')),
      bookId: bid, title: title,
      sec: ewNorm_(ewNaesinCell_(pk, r, '섹션ID')),
      no: ewNorm_(ewNaesinCell_(pk, r, '원본문항번호')),
      type: ewNorm_(ewNaesinCell_(pk, r, '문항유형')),
      page: ewNorm_(ewNaesinCell_(pk, r, '페이지')),
      answer: ans, png: png, passage: ewNorm_(ewNaesinCell_(pk, r, '지문PNG파일ID'))
    });
    if (!books[bid]) books[bid] = title;
  }
  return { rows: out, books: books };
}

/** 교재명에서 「중2 8과 ·」 앞을 떼고 보기 좋게 고친다. */
function ewNaesinTitleTail_(bookTitle) {
  var t = String(bookTitle || '');
  t = t.replace(/^\(2022개정\)\s*\d{4}년_/, '');
  t = t.replace(/^중2_?/, '');
  t = t.replace(/^동아\(윤정미\)_/, '');
  t = t.replace(/^8과_/, '');
  t = t.replace(/^\[(\d+)\]/, '[$1] ');
  t = t.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return t;
}

/** 시범 탑재용 — 문항은행 중2 8과에서 시험지(번호가 겹치지 않는 묶음) 목록과 문항을 만든다. */
function ewNaesinBuildSeed_() {
  var bank = ewNaesinBankRows_();
  var rows = bank.rows;
  var byBook = {}, order = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!byBook[r.bookId]) { byBook[r.bookId] = []; order.push(r.bookId); }
    byBook[r.bookId].push(r);
  }
  order.sort(function (a, b) { return String(bank.books[a]).localeCompare(String(bank.books[b]), 'ko'); });

  var exams = [], qs = [], seq = 0;
  for (var b = 0; b < order.length; b++) {
    var bid = order[b];
    var list = byBook[bid];
    var title0 = bank.books[bid];
    var tail = ewNaesinTitleTail_(title0);
    var runs = [], cur = [], seen = {};
    for (var j = 0; j < list.length; j++) {
      var q = list[j];
      var k = String(q.no);
      if (seen[k]) { if (cur.length) runs.push(cur); cur = []; seen = {}; }
      cur.push(q); seen[k] = 1;
    }
    if (cur.length) runs.push(cur);
    for (var u = 0; u < runs.length; u++) {
      seq++;
      var examId = 'NS8-' + ('0' + seq).slice(-2);
      var run = runs[u];
      var title = '중2 8과 · ' + tail + (runs.length > 1 ? ' · ' + (u + 1) + '부' : '');
      exams.push({
        examId: examId, title: ewNaesinClean_(title), grade: '중2', publisher: '동아(윤정미)', unit: '8과',
        count: run.length, source: '은행', sourceBookId: bid, driveFileId: '', driveFolderId: '',
        createdAt: ewNow_(), createdBy: '시범 탑재(문항은행)',
        memo: 'WINNERS_영어문항은행_v3 · ' + ewNorm_(title0)
      });
      for (var v = 0; v < run.length; v++) {
        var it = run[v];
        qs.push({
          examId: examId, no: it.no, sectionId: it.sec, srcNo: it.no, type: it.type, page: it.page,
          answer: ewNaesinClean_(it.answer), text: '', imageFileId: it.png,
          passageFileId: it.passage, srcId: it.id
        });
      }
    }
  }
  return { exams: exams, questions: qs };
}

function ewNaesinDoSeed_(rdExam) {
  var built = ewNaesinBuildSeed_();
  if (!built.exams.length) return 0;
  var sh = rdExam.sh;
  var arr = built.exams.map(function (o) { return ewArr_(rdExam, o); });
  var start = sh.getLastRow() + 1;
  sh.getRange(start, 1, arr.length, rdExam.width).setValues(arr);

  var qrd = ewRead_(EW.SHEET_NAESIN_Q, EW_HDR.naesinQ);
  var qarr = built.questions.map(function (o) { return ewArr_(qrd, o); });
  if (qarr.length) {
    var qs = qrd.sh, qstart = qs.getLastRow() + 1;
    /* 2026-12-18 (v5.8) — 정답 '(14)' 같은 괄호 숫자가 -14 로 바뀌지 않게 정답 열을 글자 형식으로 둔 뒤 쓴다 */
    ewNaesinAnswerColText_(qs, qrd, qstart, qarr.length);
    qs.getRange(qstart, 1, qarr.length, qrd.width).setValues(qarr);
  }
  try { PropertiesService.getScriptProperties().setProperty(EW.NAESIN_SEED_PROP, '1'); } catch (e) { }
  return built.exams.length;
}

/** 처음 한 번만 탑재 — 사용자가 다 지운 뒤에는 저절로 다시 넣지 않는다(원하면 ewWbNaesinSeed). */
function ewNaesinEnsureSeeded_() {
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  if (rd.rows.length) return 0;
  if (ewPropGet_(EW.NAESIN_SEED_PROP)) return 0;
  var n = 0;
  ewLock_(function () {
    var rd2 = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
    if (rd2.rows.length) return;
    n = ewNaesinDoSeed_(rd2);
  });
  return n;
}

function ewNaesinExamRow_(examId) {
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.examId) === examId) { o._row = i + 2; return o; }
  }
  return null;
}

/** 시험지 한 개를 화면에 넘길 모양으로 */
function ewNaesinExamOut_(o) {
  return {
    examId: ewNorm_(o.examId), title: ewNaesinClean_(o.title),
    grade: ewNorm_(o.grade), publisher: ewNorm_(o.publisher), unit: ewNorm_(o.unit),
    count: parseInt(o.count, 10) || 0, source: ewNorm_(o.source) || '업로드',
    hasDrive: !!(ewNorm_(o.driveFileId) || ewNorm_(o.driveFolderId)),
    createdAt: ewAtStr_(o.createdAt)
  };
}

function ewWbNaesinList(a) {
  a = a || {};
  ewAuth_(a);
  ewEnsure_();
  var seeded = ewNaesinEnsureSeeded_();
  /* 2026-12-18 (v5.8) — 시트에 숫자로 들어가 버린 정답(-14)을 '(14)' 로 한 번 되돌린다(배포 뒤 첫 호출 때) */
  try { ewNaesinFixAnswers_(); } catch (eFx) { }
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  var exams = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.examId)) continue;
    exams.push(ewNaesinExamOut_(o));
  }
  return ewOk_({ exams: exams, count: exams.length, seeded: seeded, version: EW.VERSION });
}

function ewNaesinQuestions_(examId) {
  try { ewNaesinFixAnswers_(); } catch (eFx) { }
  var rd = ewRead_(EW.SHEET_NAESIN_Q, EW_HDR.naesinQ);
  var out = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.examId) !== examId) continue;
    out.push({
      no: parseInt(String(o.no).replace(/[^0-9]/g, ''), 10) || (out.length + 1),
      sectionId: ewNorm_(o.sectionId), srcNo: ewNorm_(o.srcNo), type: ewNorm_(o.type),
      page: ewNorm_(o.page), answer: ewNaesinAnsText_(o.answer), text: ewNaesinClean_(o.text),
      imageFileId: ewNorm_(o.imageFileId), passageFileId: ewNorm_(o.passageFileId)
    });
  }
  return out;
}

function ewWbNaesinQuestions(a) {
  a = a || {};
  ewAuth_(a);
  var examId = ewNorm_(a.examId);
  if (!examId) throw ewErr_('시험지를 골라 주세요.', 'NO_EXAM');
  var ex = ewNaesinExamRow_(examId);
  if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
  var qs = ewNaesinQuestions_(examId);
  return ewOk_({ exam: ewNaesinExamOut_(ex), questions: qs, count: qs.length, version: EW.VERSION });
}

/** 문제 그림(Drive 파일 ID)을 교사 핀 인증으로 data URL 로 내려준다. */
function ewWbNaesinImages(a) {
  a = a || {};
  ewAuth_(a);
  var ids = [];
  var src = a.ids || [];
  for (var i = 0; i < src.length; i++) {
    var s = ewNorm_(src[i]);
    if (s && ids.indexOf(s) < 0) ids.push(s);
  }
  if (ids.length > 24) throw ewErr_('문제 이미지는 한 번에 24장까지 불러옵니다.', 'NS_BATCH');
  var images = {}, failed = [], total = 0;
  for (var j = 0; j < ids.length; j++) {
    var id = ids[j];
    try {
      var f = DriveApp.getFileById(id);
      var blob = f.getBlob();
      var bytes = blob.getBytes();
      if (bytes.length > EW.NAESIN_IMG_MAX_BYTES) { failed.push({ key: id, reason: 'TOO_BIG' }); continue; }
      if (total + bytes.length * 1.37 > EW.NAESIN_IMG_MAX_TOTAL) { failed.push({ key: id, reason: 'DEFER' }); continue; }
      total += bytes.length;
      var mime = blob.getContentType() || 'image/png';
      images[id] = 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes);
    } catch (e) { failed.push({ key: id, reason: 'NOT_FOUND' }); }
  }
  return ewOk_({ images: images, failed: failed, count: Object.keys(images).length });
}

/** 채점 저장 — 시험지·학생·틀린 번호 한 줄 */
function ewWbNaesinSaveGrade(a) {
  a = a || {};
  var t = ewAuth_(a);
  var examId = ewNorm_(a.examId);
  if (!examId) throw ewErr_('시험지를 골라 주세요.', 'NO_EXAM');
  var ex = ewNaesinExamRow_(examId);
  if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
  var sid = ewNorm_(a.studentId), sname = ewNorm_(a.studentName);
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var wrong = ewNums_(a.wrongNos);
  var date = ewDateStr_(a.date) || ewToday_();
  var rec = {
    at: ewNow_(), date: date, examId: examId, examTitle: ewNaesinClean_(ex.title),
    studentId: sid, studentName: sname, wrongNos: wrong.join(','),
    total: parseInt(ex.count, 10) || parseInt(a.total, 10) || 0,
    teacher: t.name || '', note: ''
  };
  var rd = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
  ewLock_(function () { ewAppend_(rd, rec); });
  return ewOk_({
    at: rec.at, date: date, wrongNos: wrong, total: rec.total,
    message: (sname || sid) + ' · 틀린 ' + wrong.length + '문항으로 저장했습니다.'
  });
}

function ewWbNaesinGrades(a) {
  a = a || {};
  ewAuth_(a);
  var examId = ewNorm_(a.examId);
  var sid = ewNorm_(a.studentId);
  var rd = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
  var out = [];
  for (var i = rd.rows.length - 1; i >= 0 && out.length < 10; i--) {
    var o = ewRow_(rd, rd.rows[i]);
    if (examId && ewNorm_(o.examId) !== examId) continue;
    if (sid && ewNorm_(o.studentId) !== sid) continue;
    out.push({
      at: ewAtStr_(o.at), date: ewDateStr_(o.date), examId: ewNorm_(o.examId),
      examTitle: ewNaesinClean_(o.examTitle), studentId: ewNorm_(o.studentId),
      studentName: ewNorm_(o.studentName), wrongNos: ewNums_(o.wrongNos),
      total: parseInt(o.total, 10) || 0, teacher: ewNorm_(o.teacher),
      note: ewNorm_(o.note), photoId: ewNorm_(o.photoId), pendingNos: ewNums_(o.pendingNos)
    });
  }
  return ewOk_({ rows: out, count: out.length, version: EW.VERSION });
}

function ewNaesinCss_() {
  return [
    '@page{size:A4;margin:11mm 10mm}',
    '*{box-sizing:border-box}',
    'body{margin:0;font-family:"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#10233a}',
    '.hd{display:flex;align-items:flex-end;gap:8px;border-bottom:2.4px solid #12447e;padding-bottom:5px}',
    '.hd .lg{font-weight:900;font-size:17px;letter-spacing:-.4px;color:#12447e}',
    '.hd .lg b{color:#e2622b}',
    '.hd .ti{font-size:12px;font-weight:800;margin-left:2px;color:#3c5a78}',
    '.hd .meta{margin-left:auto;font-size:10.5px;font-weight:800;color:#3c5a78;text-align:right;line-height:1.35}',
    '.tt{font-size:17px;font-weight:900;color:#0f3b67;margin:10px 0 4px;line-height:1.3}',
    '.stu{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;font-weight:800;color:#22415e;border:1px solid #cfe0f2;background:#f5f9fd;border-radius:5px;padding:6px 9px;margin:6px 0 11px}',
    '.qs{padding-top:2px}',
    '.q{break-inside:avoid;page-break-inside:avoid;margin:0 0 5.5mm}',
    '.qbody img{display:block;width:auto;max-width:100%;height:auto}',
    '.qbody .qph{font-size:9px;font-weight:800;color:#b08968}',
    '.ps{break-inside:avoid;page-break-inside:avoid;margin:0 0 3mm}',
    '.ps img{display:block;width:auto;max-width:100%;height:auto}',
    '.ps .qph{font-size:9px;font-weight:800;color:#6d8aa5}',
    '.qt{font-size:12.5px;line-height:1.65;font-weight:600;border:1px dashed #dbe5ef;border-radius:4px;padding:4px 6px;white-space:pre-wrap}',
    '.qt .qn{color:#12447e;font-weight:900;margin-right:4px}',
    '.wline{border-bottom:1px dotted #b9c7d4;height:8mm;margin-top:2mm}',
    '.key{page-break-before:always;break-before:page;border:1.4px dashed #c08a3e;border-radius:6px;padding:8px 10px;background:#fffaf2;margin-top:14px}',
    '.key h3{margin:0 0 6px;font-size:12px;color:#8a5a12}',
    '.key .kt{font-size:10.5px;font-weight:800;color:#243b53;line-height:1.9}',
    '.key .kt b{color:#12447e}',
    '.ft{margin-top:12px;font-size:9.5px;color:#7c8b99;text-align:right}',
    '.hd .qrb{width:22mm;text-align:center;margin-left:6px;flex:0 0 auto}',
    '.hd .qrb img{width:20mm;height:20mm;display:block;margin:0 auto}',
    '.hd .qrb span{display:block;font-size:6.5px;font-weight:900;color:#12447e;margin-top:1px}'
  ].join('\n');
}

function ewNaesinHtml_(exam, qs, opt, teacher) {
  var title = ewNaesinClean_(exam.title) || '내신 시험지';
  var label = opt.mode === 'wrong' ? '오답 재시험지' : '내신 시험지';
  var modeNote = '';
  if (opt.mode === 'wrong') {
    modeNote = '틀린 ' + opt.wrongCount + '문항' + (opt.addRandom ? ' + 랜덤 ' + opt.addRandom + '문항' : '');
  } else {
    modeNote = qs.length + '문항';
  }
  var p = [];
  p.push('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>'
    + ewEsc_(label + ' — ' + title) + '</title>');
  p.push('<style>' + ewNaesinCss_() + '</style></head><body>');
  p.push('<div class="hd"><div class="lg">WINNERS <b>ENGLISH</b></div><div class="ti">내신프린트</div>'
    + '<div class="meta">' + ewEsc_(label) + '<br>' + ewEsc_(modeNote) + '<br>'
    + ewEsc_(ewToday_()) + ' · ' + ewEsc_((teacher && teacher.name) || '') + '</div>'
    + (opt.paperUrl ? '<div class="qrb"><img data-qrurl="' + ewEsc_(opt.paperUrl) + '" data-qrcell="4" alt=""><span>폰으로 채점</span></div>' : '')
    + '</div>');
  p.push('<div class="tt">' + ewEsc_(title) + '</div>');
  if (opt.mode === 'wrong') {
    p.push('<div class="stu"><span>학생 : ' + ewEsc_(opt.studentName || '') + '</span>'
      + '<span>틀린 ' + opt.wrongCount + '문항' + (opt.addRandom ? ' + 랜덤 ' + opt.addRandom + '문항' : '') + '</span>'
      + '<span>풀이일 : ' + ewEsc_(ewToday_()) + '</span></div>');
  } else {
    p.push('<div class="stu"><span>학교·학년 : ______________________</span>'
      + '<span>반 : __________</span>'
      + '<span>이름 : ______________________</span>'
      + '<span>점수 : ______________</span></div>');
  }
  p.push('<div class="qs">');
  var lastPassage = '';
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    var no = ewEsc_(q.no);
    var pass = (q.passageFileId && q.type !== 'ten_check_blank') ? q.passageFileId : '';
    if (pass && pass !== lastPassage) {
      p.push('<div class="ps" data-fid="' + ewEsc_(pass) + '"><span class="qph">지문 불러오는 중…</span></div>');
    }
    lastPassage = pass;
    p.push('<div class="q" data-no="' + no + '">');
    if (q.imageFileId) {
      p.push('<div class="qbody" data-fid="' + ewEsc_(q.imageFileId) + '"><span class="qph">문제 이미지 불러오는 중…</span></div>');
    } else if (q.text) {
      p.push('<div class="qt"><b class="qn">' + no + '.</b>' + ewEsc_(q.text) + '</div>');
    } else {
      p.push('<div class="qt"><b class="qn">' + no + '.</b> (문제 내용 없음)</div>');
    }
    if (opt.mode === 'wrong') p.push('<div class="wline"></div>');
    p.push('</div>');
  }
  p.push('</div>');
  if (opt.answerKey) {
    var lines = [];
    for (var a = 0; a < qs.length; a++) {
      lines.push('<b>' + ewEsc_(qs[a].no) + '</b> ' + ewEsc_(ewNaesinClean_(qs[a].answer) || '—'));
    }
    p.push('<div class="key"><h3>교사용 정답 — 학생 배포용에는 이 장을 빼세요</h3><div class="kt">'
      + lines.join(' &nbsp;·&nbsp; ') + '</div></div>');
  }
  p.push('<div class="ft">WINNERS 내신프린트 · ' + ewEsc_(label) + '</div>');
  p.push('</body></html>');
  return p.join('\n');
}

/**
 * 인쇄 지면 만들기.
 *   a = { pin, examId, mode:'paper'|'wrong', answerKey:'Y'|'N', wrongNos:[...], addRandom:0|2, studentName }
 *   · paper : 시험지 전체
 *   · wrong : 틀린 번호만 (+ addRandom 2 = 맞은 문항 중 무작위 2개를 보태서)
 */
function ewWbNaesinRender(a) {
  a = a || {};
  var t = ewAuth_(a);
  var examId = ewNorm_(a.examId);
  var ex = ewNaesinExamRow_(examId);
  if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
  var qs = ewNaesinQuestions_(examId);
  var mode = a.mode === 'wrong' ? 'wrong' : 'paper';
  var sel = [], wrongCount = 0, addRandom = 0;
  if (mode === 'wrong') {
    var w = ewNums_(a.wrongNos);
    var keep = {};
    for (var i = 0; i < qs.length; i++) {
      if (w.indexOf(qs[i].no) >= 0) { keep[qs[i].no] = 1; sel.push(qs[i]); }
    }
    wrongCount = sel.length;
    if (!wrongCount) throw ewErr_('틀린 문항이 없습니다. 먼저 틀린 번호를 눌러 주세요.', 'NO_WRONG');
    addRandom = Math.max(0, Math.min(5, parseInt(a.addRandom, 10) || 0));
    if (addRandom) {
      var rest = [];
      for (var j = 0; j < qs.length; j++) if (!keep[qs[j].no]) rest.push(qs[j]);
      for (var k = rest.length - 1; k > 0; k--) {
        var r2 = Math.floor(Math.random() * (k + 1));
        var tmp = rest[k]; rest[k] = rest[r2]; rest[r2] = tmp;
      }
      var pick = rest.slice(0, addRandom);
      var chosen = {};
      for (var m = 0; m < pick.length; m++) chosen[pick[m].no] = 1;
      var merged = [];
      for (var n = 0; n < qs.length; n++) if (keep[qs[n].no] || chosen[qs[n].no]) merged.push(qs[n]);
      sel = merged;
      addRandom = pick.length;   /* 실제로 뽑힌 수 */
    }
  } else {
    sel = qs.slice();
  }
  if (!sel.length) throw ewErr_('인쇄할 문항이 없습니다.', 'NO_ITEMS');
  var opt = {
    mode: mode, answerKey: a.answerKey === 'Y' || a.answerKey === true,
    addRandom: addRandom, wrongCount: wrongCount, studentName: ewNorm_(a.studentName), total: qs.length,
    /* v5.7 — 이 시험지의 QR(폰 채점) 주소. 저장하면 그 학생의 내신 채점에 남는다. */
    paperUrl: (ewProp_('EW_PAPER_BASE') || EW.PAPER_BASE) + '?mode=paper&eid=' + encodeURIComponent(examId)
      + (ewNorm_(a.studentId) ? '&sid=' + encodeURIComponent(ewNorm_(a.studentId)) : '')
  };
  var html = ewNaesinHtml_(ex, sel, opt, t);
  return ewOk_({
    html: html, count: sel.length, mode: mode, examId: examId,
    title: ewNaesinClean_(ex.title), wrongCount: wrongCount, addRandom: addRandom,
    total: qs.length, version: EW.VERSION
  });
}

/* ── 삭제 — 연결된 내신프린트 전용 Drive 파일·폴더도 함께 휴지통으로 ───────── */

function ewNaesinTrashExamDrive_(o) {
  var out = { files: [], folders: [], skipped: [] };
  var fid = ewNorm_(o.driveFileId);
  if (fid) {
    try { DriveApp.getFileById(fid).setTrashed(true); out.files.push(fid); }
    catch (e) { out.skipped.push('file:' + fid); }
  }
  var folderId = ewNorm_(o.driveFolderId);
  if (folderId) {
    try {
      var f = DriveApp.getFolderById(folderId);
      var nm = String(f.getName() || '');
      /* 내신프린트가 시험지마다 만든 전용 폴더만 지운다(공용 폴더는 절대 건드리지 않는다) */
      if (nm.indexOf(EW.NAESIN_FOLDER + '_') === 0) {
        var files = f.getFiles();
        while (files.hasNext()) {
          var ff = files.next();
          try { ff.setTrashed(true); out.files.push(ff.getId()); } catch (e2) { out.skipped.push(ff.getId()); }
        }
        var subs = f.getFolders();
        while (subs.hasNext()) {
          var sf = subs.next();
          try { sf.setTrashed(true); out.folders.push(sf.getId()); } catch (e3) { }
        }
        f.setTrashed(true);
        out.folders.push(folderId);
      } else {
        out.skipped.push('folder-not-owned:' + folderId);
      }
    } catch (e4) { out.skipped.push('folder:' + folderId); }
  }
  return out;
}

function ewNaesinRewrite_(name, hdr, keepFn) {
  var rd = ewRead_(name, hdr);
  var vals = [];
  try { vals = rd.sh.getDataRange().getValues() || []; } catch (e) { vals = []; }
  if (vals.length <= 1) return 0;
  var width = vals[0].length;
  var kept = [vals[0]];
  for (var i = 1; i < vals.length; i++) {
    var o = ewRow_(rd, vals[i]);
    if (keepFn(o)) kept.push(vals[i]);
  }
  var removed = vals.length - kept.length;
  if (!removed) return 0;
  rd.sh.clearContents();
  var outRows = [];
  for (var r = 0; r < kept.length; r++) {
    var a = kept[r].slice(0, width);
    while (a.length < width) a.push('');
    outRows.push(a);
  }
  /* 2026-12-18 (v5.8) — 문항 시트를 다시 쓸 때도 정답 열을 글자 형식으로(괄호 숫자 '(14)' 가 -14 로 바뀌지 않게) */
  if (rd.idx && rd.idx.answer !== undefined && rd.idx.answer >= 0) {
    try { rd.sh.getRange(2, rd.idx.answer + 1, Math.max(outRows.length - 1, 1), 1).setNumberFormat('@'); } catch (eFmt) { }
  }
  rd.sh.getRange(1, 1, outRows.length, width).setValues(outRows);
  return removed;
}

function ewNaesinDeleteMany_(ids) {
  var set = {};
  for (var q = 0; q < ids.length; q++) { var s = ewNorm_(ids[q]); if (s) set[s] = 1; }
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  var drive = { files: 0, folders: 0, skipped: [] };
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!set[ewNorm_(o.examId)]) continue;
    var d = ewNaesinTrashExamDrive_(o);
    drive.files += d.files.length;
    drive.folders += d.folders.length;
    drive.skipped = drive.skipped.concat(d.skipped);
  }
  var keep = function (o) { return !set[ewNorm_(o.examId)]; };
  var removedQ = ewNaesinRewrite_(EW.SHEET_NAESIN_Q, EW_HDR.naesinQ, keep);
  var removedG = ewNaesinRewrite_(EW.SHEET_NAESIN_G, EW_HDR.naesinG, keep);
  var removedE = ewNaesinRewrite_(EW.SHEET_NAESIN, EW_HDR.naesin, keep);
  return { removedExams: removedE, removedQuestions: removedQ, removedGrades: removedG, drive: drive };
}

function ewWbNaesinDelete(a) {
  a = a || {};
  ewAuth_(a);
  var examId = ewNorm_(a.examId);
  if (!examId) throw ewErr_('지울 시험지를 골라 주세요.', 'NO_EXAM');
  var ex = ewNaesinExamRow_(examId);
  if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
  var r = ewLock_(function () { return ewNaesinDeleteMany_([examId]); });
  var msg = '「' + ewNaesinClean_(ex.title) + '」 을(를) 지웠습니다 · 문항 ' + r.removedQuestions + '개';
  if (r.drive.files || r.drive.folders) msg += ' · 드라이브 파일 ' + r.drive.files + '개·폴더 ' + r.drive.folders + '개도 휴지통으로';
  return ewOk_({
    deleted: true, examId: examId, removedQuestions: r.removedQuestions,
    removedGrades: r.removedGrades, drive: r.drive, message: msg
  });
}

function ewWbNaesinDeleteAll(a) {
  a = a || {};
  ewAuth_(a);
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  var ids = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (ewNorm_(o.examId)) ids.push(ewNorm_(o.examId));
  }
  if (!ids.length) return ewOk_({ deleted: 0, message: '지울 시험지가 없습니다.' });
  var r = ewLock_(function () { return ewNaesinDeleteMany_(ids); });
  var msg = '시험지 ' + r.removedExams + '개를 모두 지웠습니다 · 문항 ' + r.removedQuestions + '개';
  if (r.drive.files || r.drive.folders) msg += ' · 드라이브 파일 ' + r.drive.files + '개·폴더 ' + r.drive.folders + '개도 휴지통으로';
  return ewOk_({
    deleted: r.removedExams, removedQuestions: r.removedQuestions,
    removedGrades: r.removedGrades, drive: r.drive, message: msg
  });
}

/** 중2 8과 시범을 다시 넣기(목록이 비었을 때만 — 이미 있으면 그대로 둔다). */
function ewWbNaesinSeed(a) {
  a = a || {};
  ewAuth_(a);
  ewEnsure_();
  var out = ewLock_(function () {
    var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
    if (rd.rows.length) return { seeded: 0, message: '이미 시험지가 ' + rd.rows.length + '개 있습니다. 먼저 [🗑 삭제]로 비운 뒤 다시 넣어 주세요.' };
    var n = ewNaesinDoSeed_(rd);
    return { seeded: n, message: '중2 8과 시범 시험지 ' + n + '개를 다시 넣었습니다.' };
  });
  return ewOk_({ seeded: out.seeded, message: out.message, version: EW.VERSION });
}

/* ── 새 시험지 올리기 — 시험지 1개 만들고 문항을 묶어서 올린다 ─────────── */

function ewNaesinFolderFor_(examId) {
  var root = null;
  var it = DriveApp.getFoldersByName(EW.NAESIN_FOLDER);
  if (it.hasNext()) root = it.next();
  else root = DriveApp.createFolder(EW.NAESIN_FOLDER);
  var nm = EW.NAESIN_FOLDER + '_' + examId;
  var sub = DriveApp.getFoldersByName(nm);
  if (sub.hasNext()) return sub.next();
  return root.createFolder(nm);
}

function ewNaesinSaveImage_(folder, b64, baseName) {
  var data = String(b64 || '');
  var mime = 'image/jpeg';
  var mm = data.match(/^data:([^;,]+)[;,]/);
  if (mm) mime = mm[1] || mime;
  data = data.replace(/^data:[^,]*,/, '');
  if (!data) throw ewErr_('이미지 내용이 비었습니다.', 'NO_IMG');
  var bytes = Utilities.base64Decode(data);
  if (bytes.length > EW.NAESIN_IMG_MAX_BYTES) throw ewErr_('그림이 너무 큽니다(한 장 400KB 이하로 줄여 주세요).', 'TOO_BIG');
  var ext = /png/i.test(mime) ? '.png' : (/gif/i.test(mime) ? '.gif' : '.jpg');
  var blob = Utilities.newBlob(bytes, mime, String(baseName || 'q') + ext);
  var f = folder.createFile(blob);
  return f.getId();
}

function ewWbNaesinCreate(a) {
  a = a || {};
  var t = ewAuth_(a);
  var title = ewNaesinClean_(a.title);
  if (!title) title = '내신 시험지 ' + ewToday_();
  var stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd-HHmmss');
  var examId = 'NSU-' + stamp + '-' + Math.floor(Math.random() * 900 + 100);
  var rec = {
    examId: examId, title: title.slice(0, 120),
    grade: ewNaesinClean_(a.grade) || '중2', publisher: ewNaesinClean_(a.publisher), unit: ewNaesinClean_(a.unit),
    count: 0, source: '업로드', sourceBookId: '', driveFileId: '', driveFolderId: '',
    createdAt: ewNow_(), createdBy: t.name || '', memo: ewNaesinClean_(a.memo).slice(0, 200)
  };
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  ewLock_(function () { ewAppend_(rd, rec); });
  return ewOk_({ examId: examId, title: rec.title, message: '시험지를 만들었습니다 — 문제를 올리는 중…' });
}

function ewWbNaesinAddQuestions(a) {
  a = a || {};
  ewAuth_(a);
  var examId = ewNorm_(a.examId);
  var ex = ewNaesinExamRow_(examId);
  if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
  var list = a.questions;
  if (Object.prototype.toString.call(list) !== '[object Array]' || !list.length) throw ewErr_('올릴 문제가 없습니다.', 'NO_Q');
  if (list.length > 12) throw ewErr_('한 번에 12문항까지 올립니다.', 'NS_BATCH');

  var out = ewLock_(function () {
    var exRd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
    var idxExam = -1, curCount = 0, curFolder = ewNorm_(ex.driveFolderId);
    for (var i = 0; i < exRd.rows.length; i++) {
      var eo = ewRow_(exRd, exRd.rows[i]);
      if (ewNorm_(eo.examId) === examId) { idxExam = i + 2; curCount = parseInt(eo.count, 10) || 0; curFolder = ewNorm_(eo.driveFolderId) || curFolder; break; }
    }
    if (idxExam < 0) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');

    var folder = null;
    if (curFolder) { try { folder = DriveApp.getFolderById(curFolder); } catch (e0) { folder = null; } }
    var newFolderId = curFolder;
    var qrd = ewRead_(EW.SHEET_NAESIN_Q, EW_HDR.naesinQ);
    var newRows = [], added = 0;
    for (var j = 0; j < list.length; j++) {
      var q = list[j] || {};
      var no = parseInt(String(q.no == null ? '' : q.no).replace(/[^0-9]/g, ''), 10);
      if (!no) no = curCount + added + 1;
      var img = '', pass = '';
      if (q.imageB64) {
        if (!folder) { folder = ewNaesinFolderFor_(examId); newFolderId = folder.getId(); }
        img = ewNaesinSaveImage_(folder, q.imageB64, 'q' + ('000' + no).slice(-3));
      }
      if (q.passageB64) {
        if (!folder) { folder = ewNaesinFolderFor_(examId); newFolderId = folder.getId(); }
        pass = ewNaesinSaveImage_(folder, q.passageB64, 'p' + ('000' + no).slice(-3));
      }
      newRows.push({
        examId: examId, no: no, sectionId: ewNorm_(q.sectionId), srcNo: ewNorm_(q.srcNo),
        type: ewNorm_(q.type) || '업로드', page: ewNorm_(q.page),
        answer: ewNaesinClean_(q.answer), text: ewNaesinClean_(q.text),
        imageFileId: img, passageFileId: pass, srcId: ''
      });
      added++;
    }
    var qsh = qrd.sh, start = qsh.getLastRow() + 1;
    var arr = newRows.map(function (o) { return ewArr_(qrd, o); });
    /* 2026-12-18 (v5.8) — 올린 정답의 괄호 숫자 '(14)' 가 -14 로 바뀌지 않게 정답 열을 글자 형식으로 둔다 */
    ewNaesinAnswerColText_(qsh, qrd, start, arr.length);
    qsh.getRange(start, 1, arr.length, qrd.width).setValues(arr);

    var eo2 = ewRow_(exRd, exRd.rows[idxExam - 2]);
    eo2.count = curCount + added;
    eo2.driveFolderId = newFolderId || eo2.driveFolderId || '';
    ewUpdate_(exRd, idxExam, eo2);
    return { added: added, count: eo2.count, folderId: newFolderId || '' };
  });
  return ewOk_({
    examId: examId, added: out.added, count: out.count, folderId: out.folderId,
    message: out.added + '문항을 올렸습니다 (모두 ' + out.count + '문항)'
  });
}

/* ══════════════════════════════════════════════════════════════════════
   9. 2단계 통합 (2026-12-18 v5.7)
     ⑨ 초등 탭 · 문제지 QR 채점(?mode=paper) · 오늘 할 일 · 지정 교재 ·
     문제 이미지 배치 조회(ewWbCropImgBatch)

   · 새로 쓰는 시트는 3개뿐이다 — 영어_지정교재 · 영어_종이채점 · (초등 녹음은 기존
     WINNERS_초등녹음 뒤에 확인 열만 덧붙인다)
   · 초등 교재·단원·단어·스크립트·커리큘럼은 운영 앱이 쓰는 기존 시트를 **읽기만** 한다
     (WINNERS_교재Unit목록 · WINNERS_교재Unit항목 · WINNERS_초등커리큘럼 · WINNERS_초등학습기록).
     교재 내용은 공개 저장소에 넣지 않는다(저작권) — 시트에 있는 것을 그대로 읽는다.
   · 실학생에게 인쇄·문자·알림은 이 절에서 하나도 보내지 않는다.
   ══════════════════════════════════════════════════════════════════════ */

/* ── 9-A. 지정 교재(학생별 여러 권) ─────────────────────────────────── */

/** 학생별 지정 교재 — { rows:[{studentId,studentName,books:[{bookId,bookTitle,order}]}] } */
/** 지정 교재 줄 → {rows:[{studentId,studentName,books:[...]}]} (roster 와 pref 목록이 같이 쓴다) */
function ewPrefRows_() {
  var rd;
  try { rd = ewRead_(EW.SHEET_PREF, EW_HDR.pref); } catch (e) { rd = { rows: [] }; }
  var by = {}, order = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var sid = ewNorm_(o.studentId).toUpperCase();
    var bid = ewNorm_(o.bookId);
    if (!sid || !bid) continue;
    if (!by[sid]) { by[sid] = { studentId: sid, studentName: ewNorm_(o.studentName), books: [] }; order.push(sid); }
    if (!by[sid].studentName && ewNorm_(o.studentName)) by[sid].studentName = ewNorm_(o.studentName);
    by[sid].books.push({ bookId: bid, bookTitle: ewNorm_(o.bookTitle), order: parseInt(o.order, 10) || (by[sid].books.length + 1) });
  }
  var rows = order.map(function (k) {
    by[k].books.sort(function (x, y) { return x.order - y.order; });
    return by[k];
  });
  var titles = {}, books = ewBooks_();
  for (var b = 0; b < books.length; b++) titles[books[b].bookId] = books[b].title;
  for (var r = 0; r < rows.length; r++) {
    for (var c = 0; c < rows[r].books.length; c++) {
      if (!rows[r].books[c].bookTitle) rows[r].books[c].bookTitle = titles[rows[r].books[c].bookId] || rows[r].books[c].bookId;
    }
  }
  return rows;
}

function ewWbPrefList(a) {
  a = a || {};
  ewAuth_(a);
  var rows = ewPrefRows_();
  return ewOk_({ rows: rows, count: rows.length, version: EW.VERSION });
}

/** 지정 교재 저장 — 한 학생의 지정 교재를 통째로 바꾼다(여러 권, 보낸 순서가 우선순위). */
function ewWbPrefSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var list = a.books;
  if (Object.prototype.toString.call(list) !== '[object Array]') list = [];
  var books = ewBooks_(), titles = {}, i;
  for (i = 0; i < books.length; i++) titles[books[i].bookId] = books[i].title;
  var stu = null, all = ewStudents_();
  for (i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) stu = all[i];
  if (!stu) throw ewErr_('학생 명부에서 찾지 못했습니다: ' + sid, 'NO_STUDENT');
  var want = [], seen = {};
  for (i = 0; i < list.length && want.length < 12; i++) {
    var bid = ewNorm_(list[i] && list[i].bookId != null ? list[i].bookId : list[i]);
    if (!bid || seen[bid]) continue;
    if (!titles[bid]) continue;    /* 없는 교재는 넣지 않는다 */
    seen[bid] = 1;
    want.push(bid);
  }
  var rd = ewRead_(EW.SHEET_PREF, EW_HDR.pref);
  var at = ewNow_();
  ewLock_(function () {
    /* 이 학생의 기존 줄을 지운다(뒤에서부터) */
    for (var r = rd.rows.length - 1; r >= 0; r--) {
      var o = ewRow_(rd, rd.rows[r]);
      if (ewNorm_(o.studentId).toUpperCase() === sid) { try { rd.sh.deleteRow(r + 2); } catch (e) { } }
    }
    for (var k = 0; k < want.length; k++) {
      rd.sh.appendRow(ewArr_(rd, {
        at: at, studentId: sid, studentName: stu.name, bookId: want[k],
        bookTitle: titles[want[k]] || want[k], order: k + 1, teacher: (t && t.name) || '', memo: ''
      }));
    }
  });
  return ewOk_({
    studentId: sid, studentName: stu.name, count: want.length,
    books: want.map(function (b, ix) { return { bookId: b, bookTitle: titles[b] || b, order: ix + 1 }; }),
    message: want.length ? (stu.name + ' 지정 교재 ' + want.length + '권을 저장했습니다.') : (stu.name + ' 지정 교재를 지웠습니다.')
  });
}

/* ── 9-B. 문제 이미지 배치 조회(속도) ─────────────────────────────────
   · ewWbQuestionImages(15장) 를 그대로 두고, 더 큰 묶음(24장)·큰 응답 한도로 새 함수를 둔다.
   · 화면은 이 함수가 없으면(NOROUTE) 예전 함수로 스스로 내려간다.
   · Drive 파일 ID 는 응답에 넣지 않는다(공개 저장소·브라우저에 남지 않게).
   ──────────────────────────────────────────────────────────────────── */
function ewWbCropImgBatch(a) {
  a = a || {};
  var t = ewAuth_(a);                 /* v5.19 — 앞에서 한 번만 인증하고 이름은 t.name 재사용(끝의 중복 호출 제거) */
  var items = a.items;
  if (Object.prototype.toString.call(items) !== '[object Array]' || !items.length) {
    throw ewErr_('불러올 문항이 없습니다.', 'NO_ITEMS');
  }
  if (items.length > EW.CROP_BATCH) {
    throw ewErr_('문제 이미지는 한 번에 ' + EW.CROP_BATCH + '문항까지 불러옵니다.', 'QIMG_BATCH');
  }
  var images = {}, failed = [], bytes = 0, deferred = 0, pmapMemo = {};
  for (var i = 0; i < items.length; i++) {
    var one = items[i];
    var bk = '', pg = 0, no = 0;
    if (one && typeof one === 'object') {
      bk = ewNorm_(one.bookId);
      pg = parseInt(String(one.page).replace(/[^0-9]/g, ''), 10);
      no = parseInt(String(one.no).replace(/[^0-9]/g, ''), 10);
    } else {
      var parts = String(one == null ? '' : one).split('|');
      no = parseInt(parts.pop(), 10);
      pg = parseInt(parts.pop(), 10);
      bk = parts.join('|');
    }
    var key = ewQimgKeyOf_(bk, pg, no);
    if (!bk || !pg || !no) { failed.push({ key: key, reason: 'BAD_ITEM' }); continue; }
    if (bytes >= EW.CROP_MAX_BYTES_CALL) { failed.push({ key: key, reason: 'DEFER' }); deferred++; continue; }
    var folder = ewQimgFolderFor_(bk);
    if (!folder) { failed.push({ key: key, reason: 'NO_ASSET' }); continue; }
    var idx = ewQimgIndex_(bk, pg, no);
    if (!idx) { failed.push({ key: key, reason: 'NO_NUMBER' }); continue; }
    var pmk = folder + '|' + pg;
    var pageMap = pmapMemo[pmk];
    if (pageMap === undefined) { pageMap = ewQimgPageMap_(folder, pg); pmapMemo[pmk] = pageMap; }
    if (!pageMap) { failed.push({ key: key, reason: 'NO_PAGE' }); continue; }
    var ent = pageMap[String(idx)];
    if (!ent || !ent.id) { failed.push({ key: key, reason: 'NO_FILE' }); continue; }
    if (ent.size && ent.size > EW.QIMG_MAX_BYTES) { failed.push({ key: key, reason: 'TOO_BIG' }); continue; }
    var dataUrl = '';
    try {
      var blob = DriveApp.getFileById(ent.id).getBlob();
      var mime = 'image/png';
      try { mime = blob.getContentType() || mime; } catch (eM) { mime = 'image/png'; }
      dataUrl = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
    } catch (eR) {
      failed.push({ key: key, reason: 'READ_FAIL' }); continue;
    }
    images[key] = dataUrl;
    bytes += dataUrl.length;
  }
  return ewOk_({
    images: images, failed: failed, count: Object.keys(images).length,
    bytes: bytes, deferred: deferred, batch: EW.CROP_BATCH,
    teacher: (t && t.name) || '', version: EW.VERSION
  });
}

/* ── 9-C. 오늘 할 일 요약 · 카톡 복사용 명단 ───────────────────────── */
function ewWbTodaySummary(a) {
  a = a || {};
  ewAuth_(a);
  var today = ewToday_();
  var out = { today: today, printPending: 0, hwMissing: { count: 0, names: [] },
              wordhwWaiting: { count: 0, names: [] }, elemRecNew: { count: 0, names: [] },
              studentPhoto: { count: 0, names: [], pending: 0, pendingNames: [] },
              naesinToday: 0, version: EW.VERSION };

  /* ① 오답 인쇄 대기 — 영어_인쇄요청 상태 pending */
  try {
    var pr = ewRead_(EW.SHEET_PRINT, EW_HDR.print);
    for (var i = 0; i < pr.rows.length; i++) {
      var po = ewRow_(pr, pr.rows[i]);
      if (String(ewNorm_(po['상태'])).toLowerCase() === 'pending') out.printPending++;
    }
  } catch (e1) { }

  /* ② 오늘 숙제 미제출 — 오늘 마감인 숙제배정 중 오늘 채점기록이 없는 학생 */
  try {
    var done = {};
    var sr = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
    for (var s = 0; s < sr.rows.length; s++) {
      var so = ewRow_(sr, sr.rows[s]);
      if (ewDateStr_(so.date) !== today) continue;
      var sid0 = ewNorm_(so.studentId).toUpperCase();
      if (sid0) done[sid0] = 1;
    }
    try { ewEnsureCols_(EW.SHEET_HW, EW_HDR.hw); } catch (eHwC) { }
    var hr = ewRead_(EW.SHEET_HW, EW_HDR.hw);
    var names = [], seen = {};
    var wdone = {};
    try {
      var wrh = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
      for (var wd = 0; wd < wrh.rows.length; wd++) {
        var wdo = ewRow_(wrh, wrh.rows[wd]);
        if (ewDateStr_(wdo.date) !== today) continue;
        var wdsid = ewNorm_(wdo.studentId).toUpperCase();
        if (wdsid) wdone[wdsid] = 1;
      }
    } catch (eWd) { }
    for (var h = 0; h < hr.rows.length; h++) {
      var ho = ewRow_(hr, hr.rows[h]);
      var due = ewDateStr_(ho.due);
      if (!due || due !== today) continue;
      if (ewNorm_(ho.doneAt)) continue;                 /* v5.10 — 배정 숙제 완료 표시 */
      var sid = ewNorm_(ho.studentId).toUpperCase();
      if (!sid || seen[sid]) continue;
      var isWord = ewHwKind_(ho) === 'word';
      if (isWord ? wdone[sid] : done[sid]) { seen[sid] = 1; continue; }
      seen[sid] = 1;
      names.push(ewNorm_(ho.studentName) || sid);
    }
    out.hwMissing = { count: names.length, names: names };
  } catch (e2) { }

  /* ③ 단어숙제 미확인 — 상태가 확인완료/다시올리기 가 아닌 제출 */
  try {
    var wr = ewRead_(EW.SHEET_WORDHW, EW_HDR.wordhw);
    var wnames = [], wseen = {};
    for (var w = 0; w < wr.rows.length; w++) {
      var wo = ewRow_(wr, wr.rows[w]);
      if (!ewNorm_(wo.submitId)) continue;
      var st = ewNorm_(wo.state);
      if (/확인완료|다시올리기/.test(st)) continue;
      var wsid = ewNorm_(wo.studentId).toUpperCase();
      if (wsid && wseen[wsid]) continue;
      if (wsid) wseen[wsid] = 1;
      wnames.push(ewNorm_(wo.studentName) || wsid || ewNorm_(wo.submitId));
    }
    out.wordhwWaiting = { count: wnames.length, names: wnames };
  } catch (e3) { }

  /* ④ 초등 녹음 미확인 — WINNERS_초등녹음 중 확인 열이 Y 가 아닌 것 */
  try {
    var rr = ewRead_(EW.SHEET_ELEM_REC, EW_HDR.elemRec);
    var rnames = [], rseen = {};
    for (var r = 0; r < rr.rows.length; r++) {
      var ro = ewRow_(rr, rr.rows[r]);
      var rid = ewNorm_(ro.recording_id);
      if (!rid) continue;
      if (String(ewNorm_(ro['삭제여부'])).toUpperCase() === 'Y') continue;
      if (String(ewNorm_(ro['확인'])).toUpperCase() === 'Y') continue;
      var rsid = ewNorm_(ro['학생ID']).toUpperCase();
      if (rsid && rseen[rsid]) continue;
      if (rsid) rseen[rsid] = 1;
      rnames.push(ewNorm_(ro['학생이름']) || rsid);
    }
    out.elemRecNew = { count: rnames.length, names: rnames };
  } catch (e4) { }

  /* ⑤ 오늘 내신 채점 건수(참고) */
  try {
    var nr = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
    for (var n = 0; n < nr.rows.length; n++) {
      var no = ewRow_(nr, nr.rows[n]);
      if (ewDateStr_(no.date) === today) out.naesinToday++;
    }
  } catch (e5) { }

  /* ⑥ v5.9 — 학생 사진 자동채점 제출(오늘) · 서술형 등 확인필요 건수 */
  try {
    var sgCount = 0, sgPending = 0, sgNames = [], sgPendNames = [], sgSeen = {}, sgPSeen = {};
    var sr3 = ewRead_(EW.SHEET_SCORE, EW_HDR.score);
    for (var s3 = 0; s3 < sr3.rows.length; s3++) {
      var o3 = ewRow_(sr3, sr3.rows[s3]);
      if (ewNorm_(o3.src) !== EW.SG_SRC) continue;
      if (ewDateStr_(o3.date) !== today) continue;
      sgCount++;
      var n3 = ewNorm_(o3.studentName) || ewNorm_(o3.studentId);
      if (n3 && !sgSeen[n3]) { sgSeen[n3] = 1; sgNames.push(n3); }
      if (ewNums_(o3.pendingNos).length) {
        sgPending++;
        if (n3 && !sgPSeen[n3]) { sgPSeen[n3] = 1; sgPendNames.push(n3); }
      }
    }
    var nr3 = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
    for (var g3 = 0; g3 < nr3.rows.length; g3++) {
      var go3 = ewRow_(nr3, nr3.rows[g3]);
      if (String(ewNorm_(go3.note)).indexOf(EW.SG_SRC) !== 0) continue;
      if (ewDateStr_(go3.date) !== today) continue;
      sgCount++;
      var gn3 = ewNorm_(go3.studentName) || ewNorm_(go3.studentId);
      if (gn3 && !sgSeen[gn3]) { sgSeen[gn3] = 1; sgNames.push(gn3); }
      if (ewNums_(go3.pendingNos).length) {
        sgPending++;
        if (gn3 && !sgPSeen[gn3]) { sgPSeen[gn3] = 1; sgPendNames.push(gn3); }
      }
    }
    out.studentPhoto = { count: sgCount, names: sgNames, pending: sgPending, pendingNames: sgPendNames };
  } catch (e6) { }
  return ewOk_(out);
}

/* ── 9-D. 문제지 QR 채점 (종이 인쇄 → 폰에서 O/X) ────────────────────
   · 인쇄 지면을 만들 때 `영어_종이채점` 에 한 줄(paperId)을 남기고 QR 에 그 주소를 넣는다.
   · 폰은 english-wrong.html?mode=paper&pid=... 로 열려 교사 핀 4자리를 확인한 뒤
     문항 번호를 눌러 틀린 것만 표시하고 저장한다. 저장하면 페이지 채점(영어_채점기록)에도 남는다.
   · 내신프린트는 eid(시험지)로 같은 화면을 쓴다 — 저장은 영어_내신프린트_채점.
   ──────────────────────────────────────────────────────────────────── */

/** 같은 지면을 10분 안에 다시 미리보기하면 같은 paperId 를 쓴다(줄이 쌓이지 않게). */
function ewPaperEnsure_(specs, student, mode, t, extra) {
  extra = extra || {};
  var sig = (extra.sig || '');
  var rd = ewRead_(EW.SHEET_PAPER, EW_HDR.paper);
  if (sig) {
    for (var i = rd.rows.length - 1; i >= 0 && i >= rd.rows.length - 30; i--) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.note) !== sig) continue;
      var at = new Date(ewAtStr_(o.at) || 0);
      if (!isNaN(at.getTime()) && (Date.now() - at.getTime()) < 10 * 60 * 1000) return ewNorm_(o.paperId);
    }
  }
  var id = 'EWQ' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 900 + 100);
  var items = [], byPage = {}, count = 0;
  for (var s = 0; s < specs.length; s++) {
    var sp = specs[s];
    for (var q = 0; q < sp.items.length; q++) {
      items.push({ page: String(sp.items[q].page), no: sp.items[q].no });
      if (!byPage[String(sp.items[q].page)]) byPage[String(sp.items[q].page)] = [];
      byPage[String(sp.items[q].page)].push(sp.items[q].no);
      count++;
    }
  }
  var row = {
    paperId: id, at: ewNow_(), kind: 'print', refId: ewNorm_(extra.refId),
    teacher: (t && t.name) || '', studentId: ewNorm_(student.studentId),
    studentName: ewNorm_(student.studentName),
    bookId: specs.length === 1 ? specs[0].bookId : 'MULTI',
    bookTitle: specs.map(function (x) { return x.bookTitle; }).join(' + '),
    mode: mode, pages: specs.map(function (x) { return x.pagesExpr; }).join(' + '),
    byPage: JSON.stringify(byPage), count: count, state: '대기',
    wrongNos: '', rightNos: '', total: count, savedAt: '', note: sig,
    specJson: JSON.stringify({ items: items })
  };
  ewLock_(function () { rd.sh.appendRow(ewArr_(rd, row)); });
  return id;
}

/** QR 주소 만들기 — 화면(깃허브) 주소 + ?mode=paper&pid=... */
function ewPaperUrl_(pid) {
  var base = ewProp_('EW_PAPER_BASE') || EW.PAPER_BASE;
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'mode=paper&pid=' + encodeURIComponent(pid);
}

/** 종이 채점 한 건 불러오기 — pid(인쇄 지면) 또는 eid(내신 시험지) */
function ewWbPaperGet(a) {
  a = a || {};
  ewAuth_(a);
  var pid = ewNorm_(a.pid), eid = ewNorm_(a.eid);
  if (pid) {
    var rd = ewRead_(EW.SHEET_PAPER, EW_HDR.paper);
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.paperId) !== pid) continue;
      var items = [];
      try { items = (JSON.parse(String(o.specJson || '{}')) || {}).items || []; } catch (e) { items = []; }
      return ewOk_({
        kind: ewNorm_(o.kind), pid: pid, eid: '', title: ewNorm_(o.mode) === 'wrong' ? '오답 재시험지' : '페이지 문제지',
        studentId: ewNorm_(o.studentId), studentName: ewNorm_(o.studentName),
        bookId: ewNorm_(o.bookId), bookTitle: ewNorm_(o.bookTitle), pages: ewNorm_(o.pages),
        count: parseInt(o.count, 10) || items.length, items: items,
        state: ewNorm_(o.state) || '대기', wrongNos: ewNums_(o.wrongNos), total: parseInt(o.total, 10) || items.length,
        at: ewAtStr_(o.at), savedAt: ewAtStr_(o.savedAt), teacher: ewNorm_(o.teacher),
        mode: ewNorm_(o.mode), version: EW.VERSION
      });
    }
    throw ewErr_('이 QR 의 채점지를 찾지 못했습니다. 인쇄할 때 QR 이 함께 나왔는지 확인해 주세요.', 'NO_PAPER');
  }
  if (eid) {
    /* 첫 호출이면 중2 8과 시범 탑재를 한 번 돌린다(목록 화면을 거치지 않고 QR 로 바로 들어온 경우) */
    try { ewNaesinEnsureSeeded_(); } catch (eSeed) { }
    var ex = ewNaesinExamRow_(eid);
    if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
    var qs = ewNaesinQuestions_(eid);
    var list = [], prev = null, g = 0;
    for (var q = 0; q < qs.length; q++) {
      /* 내신은 쪽 개념이 없다 — 문제 순서대로 20문항씩 묶어 화면에 보여 준다 */
      var grp = Math.floor(q / 20) + 1;
      list.push({ page: String(grp), no: qs[q].no, sec: qs[q].sectionId });
    }
    var graded = ewNaesinGradesOf_(eid, ewNorm_(a.studentId));
    var stuList = [];
    var allStu = ewEnglishOnly_(ewStudents_()).list;
    for (var si = 0; si < allStu.length; si++) stuList.push({ id: allStu[si].id, name: allStu[si].name, grade: allStu[si].grade });
    return ewOk_({
      kind: 'naesin', pid: '', eid: eid, title: ewNaesinClean_(ex.title) || '내신 시험지',
      students: stuList,
      studentId: graded ? graded.studentId : ewNorm_(a.studentId),
      studentName: graded ? graded.studentName : ewNorm_(a.studentName),
      bookId: '', bookTitle: ewNorm_(ex.unit) || '', pages: '',
      count: qs.length, items: list,
      state: graded ? '채점완료' : '대기', wrongNos: graded ? graded.wrongNos : [],
      total: qs.length, at: '', savedAt: graded ? graded.at : '', teacher: graded ? graded.teacher : '',
      mode: 'paper', version: EW.VERSION
    });
  }
  throw ewErr_('채점할 지면 번호가 없습니다.', 'NO_PID');
}

function ewNaesinGradesOf_(examId, sid) {
  try {
    var rd = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
    for (var i = rd.rows.length - 1; i >= 0; i--) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.examId) !== examId) continue;
      if (sid && ewNorm_(o.studentId).toUpperCase() !== String(sid).toUpperCase()) continue;
      return {
        at: ewAtStr_(o.at), studentId: ewNorm_(o.studentId), studentName: ewNorm_(o.studentName),
        wrongNos: ewNums_(o.wrongNos), total: parseInt(o.total, 10) || 0, teacher: ewNorm_(o.teacher),
        note: ewNorm_(o.note), photoId: ewNorm_(o.photoId), pendingNos: ewNums_(o.pendingNos)
      };
    }
  } catch (e) { }
  return null;
}

/** 종이 채점 저장 — 틀린 번호를 받아 지면 한 줄 + 페이지 채점(또는 내신 채점)에 남긴다. */
function ewWbPaperSave(a) {
  a = a || {};
  var t = ewAuth_(a);
  var pid = ewNorm_(a.pid), eid = ewNorm_(a.eid);
  var wrong = ewNums_(a.wrongNos);
  if (pid) {
    var rd = ewRead_(EW.SHEET_PAPER, EW_HDR.paper);
    var hit = -1, cur = null;
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o.paperId) === pid) { hit = i + 2; cur = o; break; }
    }
    if (hit < 0) throw ewErr_('채점지를 찾지 못했습니다.', 'NO_PAPER');
    var items = [];
    try { items = (JSON.parse(String(cur.specJson || '{}')) || {}).items || []; } catch (e) { items = []; }
    var byPage = {};
    for (var k = 0; k < items.length; k++) {
      var pg = String(items[k].page);
      if (!byPage[pg]) byPage[pg] = [];
      byPage[pg].push(items[k].no);
    }
    var valid = {};
    for (var v = 0; v < items.length; v++) valid[String(items[v].no)] = 1;
    wrong = wrong.filter(function (n) { return !!valid[String(n)]; });
    var total = items.length;
    var right = [];
    for (var r = 0; r < items.length; r++) if (wrong.indexOf(items[r].no) < 0 && right.indexOf(items[r].no) < 0) right.push(items[r].no);
    /* 같은 학생·교재·쪽의 채점기록을 지면 채점으로 덮어쓴다(마지막 저장이 최신) */
    var saved = 0;
    var pages = Object.keys(byPage);
    ewLock_(function () {
      for (var p = 0; p < pages.length; p++) {
        var pnos = byPage[pages[p]];
        var pgWrong = wrong.filter(function (n) { return pnos.indexOf(n) >= 0; });
        try {
          ewUpsertScore_({
            studentId: ewNorm_(cur.studentId), studentName: ewNorm_(cur.studentName),
            bookId: ewNorm_(cur.bookId), bookTitle: ewNorm_(cur.bookTitle),
            page: pages[p], nos: pgWrong, total: pnos.length,
            src: '종이QR', teacher: (t && t.name) || '', state: pgWrong.length ? '대기' : '페이지완료'
          });
          saved++;
        } catch (eP) { }
      }
      var one = {};
      for (var kk in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, kk)) one[kk] = cur[kk];
      one.state = '채점완료';
      one.wrongNos = wrong.join(',');
      one.rightNos = right.join(',');
      one.total = total;
      one.savedAt = ewNow_();
      one.teacher = (t && t.name) || ewNorm_(cur.teacher);
      ewUpdate_(rd, hit, one);
    });
    return ewOk_({
      pid: pid, wrongNos: wrong, rightNos: right, total: total, pages: saved,
      message: '종이 채점을 저장했습니다 · 틀린 ' + wrong.length + '/' + total + '문항'
        + (saved ? ' · 페이지 채점 ' + saved + '쪽 반영' : '')
    });
  }
  if (eid) {
    var ex = ewNaesinExamRow_(eid);
    if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
    var sid = ewNorm_(a.studentId), sname = ewNorm_(a.studentName);
    if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
    var qs = ewNaesinQuestions_(eid);
    var ok = {};
    for (var q = 0; q < qs.length; q++) ok[String(qs[q].no)] = 1;
    wrong = wrong.filter(function (n) { return !!ok[String(n)]; });
    var rec = {
      at: ewNow_(), date: ewToday_(), examId: eid, examTitle: ewNaesinClean_(ex.title),
      studentId: sid, studentName: sname, wrongNos: wrong.join(','),
      total: qs.length, teacher: (t && t.name) || '', note: '종이QR'
    };
    var grd = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
    ewLock_(function () { ewAppend_(grd, rec); });
    return ewOk_({
      eid: eid, wrongNos: wrong, total: qs.length,
      message: (sname || sid) + ' · 틀린 ' + wrong.length + '/' + qs.length + '문항으로 저장했습니다.'
    });
  }
  throw ewErr_('채점할 지면 번호가 없습니다.', 'NO_PID');
}

/* ── 9-E. ⑨ 초등 — 교재·단원·단어·스크립트(기존 시트 읽기) ─────────── */

function ewElemUnitRows_() {
  var out = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_UNITS);
    if (!sh) return out;
    var v = sh.getDataRange().getValues() || [];
    for (var i = 1; i < v.length; i++) {
      var r = v[i] || [];
      var bid = ewNorm_(r[0]);
      if (!bid) continue;
      out.push({
        bookId: bid, bookTitle: ewNorm_(r[1]), unit: ewNorm_(r[2]), kind: ewNorm_(r[3]),
        fileId: ewNorm_(r[4]), url: ewNorm_(r[5]), pages: parseInt(r[6], 10) || 0,
        count: parseInt(r[9], 10) || 0
      });
    }
  } catch (e) { }
  return out;
}

function ewElemItemRows_() {
  var out = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_ITEMS);
    if (!sh) return out;
    var v = sh.getDataRange().getValues() || [];
    for (var i = 1; i < v.length; i++) {
      var r = v[i] || [];
      var bid = ewNorm_(r[0]);
      if (!bid) continue;
      out.push({ bookId: bid, unit: ewNorm_(r[1]), kind: ewNorm_(r[2]), json: String(r[3] == null ? '' : r[3]), count: parseInt(r[4], 10) || 0 });
    }
  } catch (e) { }
  return out;
}

function ewElemBooks_() {
  var rows = ewElemUnitRows_();
  var items = ewElemItemRows_();
  var counts = {};
  for (var i = 0; i < items.length; i++) {
    var k = items[i].bookId + '|' + items[i].unit;
    counts[k] = counts[k] || {};
    counts[k][items[i].kind] = items[i].count;
  }
  var by = {}, order = [];
  for (var r = 0; r < rows.length; r++) {
    var one = rows[r];
    if (!by[one.bookId]) { by[one.bookId] = { bookId: one.bookId, title: one.bookTitle || one.bookId, units: [] }; order.push(one.bookId); }
    var u = null;
    for (var x = 0; x < by[one.bookId].units.length; x++) if (by[one.bookId].units[x].unit === one.unit) u = by[one.bookId].units[x];
    if (!u) {
      u = { unit: one.unit, unitNo: parseInt(String(one.unit).replace(/[^0-9]/g, ''), 10) || 0,
            files: {}, words: 0, scripts: 0 };
      by[one.bookId].units.push(u);
    }
    u.files[one.kind] = { fileId: one.fileId, url: one.url, pages: one.pages };
    var c = counts[one.bookId + '|' + one.unit] || {};
    u.words = c.word || u.words;
    u.scripts = c.script || u.scripts;
  }
  var books = order.map(function (b) {
    by[b].units.sort(function (m, n) { return m.unitNo - n.unitNo; });
    return by[b];
  });
  return books;
}

/** ⑨ 초등 — 교재 목록(단원·자료·문항수) */
function ewWbElemBooks(a) {
  a = a || {};
  ewAuth_(a);
  var books = ewElemBooks_();
  return ewOk_({ books: books, count: books.length, version: EW.VERSION,
                 empty: books.length ? '' : 'NO_ELEM_DATA' });
}

/** 단원의 단어·스크립트·대본 — 화면(퀴즈)에는 정답을 빼고 보낸다. */
function ewElemUnitData_(bookId, unit) {
  var items = ewElemItemRows_();
  var out = { bookId: bookId, unit: unit, words: [], scripts: [], meta: {} };
  for (var i = 0; i < items.length; i++) {
    if (items[i].bookId !== bookId || items[i].unit !== unit) continue;
    if (items[i].kind === 'word') {
      try { out.words = JSON.parse(items[i].json) || []; } catch (e) { out.words = []; }
    } else if (items[i].kind === 'script') {
      try { out.scripts = JSON.parse(items[i].json) || []; } catch (e2) { out.scripts = []; }
    } else if (items[i].kind === 'script_meta') {
      try { out.meta = JSON.parse(items[i].json) || {}; } catch (e3) { out.meta = {}; }
    }
  }
  return out;
}

function ewElemQuizItems_(data, step) {
  var out = [], i;
  var useWords = (step === 'vocab' || step === 'book_word');
  if (useWords) {
    for (i = 0; i < data.words.length; i++) {
      var w = data.words[i] || {};
      var opts = w['보기'] || [];
      if (!opts.length) { opts = [w['뜻'] || '']; }
      out.push({ no: w['번호'] || (i + 1), type: 'word', q: ewNorm_(w['영단어']), options: opts.map(ewNorm_), answer: ewNorm_(w['뜻']) });
    }
    return out;
  }
  /* 스크립트 — 워크시트는 해석 중심, 나머지는 빈칸+해석 전부 */
  for (i = 0; i < data.scripts.length; i++) {
    var s = data.scripts[i] || {};
    var type = ewNorm_(s['유형']);
    if (step === 'book_worksheet' && type !== '해석') continue;
    var o2 = s['보기'] || [];
    out.push({ no: s['번호'] || (i + 1), type: type || '빈칸', q: ewNorm_(s['문장']),
               options: o2.map(ewNorm_), answer: ewNorm_(s['정답']), hae: ewNorm_(s['해석']) });
  }
  if (!out.length) {
    for (var j = 0; j < data.scripts.length; j++) {
      var s2 = data.scripts[j] || {};
      out.push({ no: s2['번호'] || (j + 1), type: ewNorm_(s2['유형']) || '빈칸', q: ewNorm_(s2['문장']),
                 options: (s2['보기'] || []).map(ewNorm_), answer: ewNorm_(s2['정답']), hae: ewNorm_(s2['해석']) });
    }
  }
  return out;
}

function ewElemStepLabel_(step) {
  if (step === 'vocab') return '단어시험';
  if (step === 'book_word') return '교재 단어';
  if (step === 'book_script') return '스크립트';
  if (step === 'book_worksheet') return '워크시트';
  if (step === 'book_test') return 'Unit Test';
  return step || '학습';
}

function ewElemCurRows_() {
  var out = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_CUR);
    if (!sh) return out;
    var v = sh.getDataRange().getValues() || [];
    for (var i = 1; i < v.length; i++) {
      var r = v[i] || [];
      var sid = ewNorm_(r[0]).toUpperCase();
      if (!sid) continue;
      var steps = [], today = [], done = [];
      try { steps = JSON.parse(String(r[4] || '[]')) || []; } catch (e) { steps = []; }
      try { today = JSON.parse(String(r[6] || '[]')) || []; } catch (e2) { today = []; }
      try { done = JSON.parse(String(r[7] || '[]')) || []; } catch (e3) { done = []; }
      out.push({ row: i + 1, studentId: sid, bookId: ewNorm_(r[1]), bookTitle: ewNorm_(r[2]),
                 unit: ewNorm_(r[3]), steps: steps, today: ewNorm_(r[5]), todaySteps: today,
                 doneSteps: done, doneDate: ewNorm_(r[8]), at: ewAtStr_(r[9]) });
    }
  } catch (e) { }
  return out;
}

function ewElemLogRows_() {
  var out = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_LOG);
    if (!sh) return out;
    var v = sh.getDataRange().getValues() || [];
    for (var i = 1; i < v.length; i++) {
      var r = v[i] || [];
      if (!ewNorm_(r[0])) continue;
      out.push({ row: i + 1, studentId: ewNorm_(r[0]).toUpperCase(), studentName: ewNorm_(r[1]),
                 date: ewDateStr_(r[2]), bookId: ewNorm_(r[3]), bookTitle: ewNorm_(r[4]),
                 unit: ewNorm_(r[5]), step: ewNorm_(r[6]), total: parseInt(r[7], 10) || 0,
                 firstScore: r[8] === '' ? null : (parseInt(r[8], 10) || 0),
                 firstRight: r[9] === '' ? null : (parseInt(r[9], 10) || 0),
                 firstAt: ewAtStr_(r[10]),
                 lastScore: r[11] === '' ? null : (parseInt(r[11], 10) || 0),
                 lastAt: ewAtStr_(r[12]), attempts: parseInt(r[13], 10) || 0 });
    }
  } catch (e) { }
  return out;
}

/** ⑨ 초등 현황판 — 초등 영어 학생 · 배정 · 오늘 완료 · 녹음 수 */
function ewWbElemBoard(a) {
  a = a || {};
  ewAuth_(a);
  var all = ewEnglishOnly_(ewStudents_()).list;
  var cur = ewElemCurRows_();
  var curBy = {};
  for (var c = 0; c < cur.length; c++) curBy[cur[c].studentId] = cur[c];
  var logs = ewElemLogRows_();
  var today = ewToday_();
  var logBy = {};
  for (var l = 0; l < logs.length; l++) {
    if (logs[l].date !== today) continue;
    var lk = logs[l].studentId + '|' + logs[l].bookId + '|' + logs[l].unit + '|' + logs[l].step;
    logBy[lk] = logs[l];
  }
  var recs = ewElemRecRows_();
  var recToday = {};
  for (var rr = 0; rr < recs.length; rr++) {
    if (recs[rr].date !== today) continue;
    recToday[recs[rr].studentId] = (recToday[recs[rr].studentId] || 0) + 1;
  }
  var rows = [], i;
  for (i = 0; i < all.length; i++) {
    var s = all[i];
    if (!/^초/.test(String(s.grade || ''))) continue;
    var cr = curBy[String(s.id).toUpperCase()] || null;
    var steps = cr ? (cr.today === today && cr.todaySteps.length ? cr.todaySteps : cr.steps) : [];
    var done = cr && cr.today === today ? cr.doneSteps : [];
    var items = [];
    for (var st = 0; st < steps.length; st++) {
      var lg = logBy[String(s.id).toUpperCase() + '|' + (cr ? cr.bookId : '') + '|' + (cr ? cr.unit : '') + '|' + steps[st]];
      items.push({ step: steps[st], label: ewElemStepLabel_(steps[st]),
                   done: done.indexOf(steps[st]) >= 0,
                   firstScore: lg ? lg.firstScore : null, lastScore: lg ? lg.lastScore : null,
                   attempts: lg ? lg.attempts : 0 });
    }
    rows.push({
      studentId: s.id, name: s.name, grade: s.grade, cls: s.cls,
      assigned: !!cr, bookId: cr ? cr.bookId : '', bookTitle: cr ? cr.bookTitle : '',
      unit: cr ? cr.unit : '', steps: steps, stepItems: items,
      todaySteps: cr && cr.today === today ? cr.todaySteps : [],
      doneCount: done.length, recToday: recToday[String(s.id).toUpperCase()] || 0,
      hasPin: !!String(s.att || '').replace(/[^0-9]/g, '')
    });
  }
  return ewOk_({ today: today, rows: rows, count: rows.length,
                 books: ewElemBooks_(), version: EW.VERSION,
                 empty: rows.length ? '' : 'NO_ELEM_STUDENTS' });
}

/** 배정 저장 — WINNERS_초등커리큘럼 한 줄(학생당 하나)을 새로 쓰거나 고친다. */
function ewWbElemAssign(a) {
  a = a || {};
  var t = ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  if (!sid) throw ewErr_('학생을 골라 주세요.', 'NO_STUDENT');
  var stu = null, all = ewStudents_();
  for (var i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) stu = all[i];
  if (!stu) throw ewErr_('학생 명부에서 찾지 못했습니다: ' + sid, 'NO_STUDENT');
  var bookId = ewNorm_(a.bookId);
  var books = ewElemBooks_(), book = null;
  for (var b = 0; b < books.length; b++) if (books[b].bookId === bookId) book = books[b];
  if (!book) throw ewErr_('초등 교재를 골라 주세요.', 'NO_BOOK');
  var unit = ewNorm_(a.unit) || (book.units.length ? book.units[0].unit : '');
  var hasUnit = false;
  for (var u = 0; u < book.units.length; u++) if (book.units[u].unit === unit) hasUnit = true;
  if (!hasUnit) throw ewErr_('그 교재에 없는 단원입니다: ' + unit, 'NO_UNIT');
  var okSteps = { vocab: 1, book_word: 1, book_script: 1, book_worksheet: 1, book_test: 1 };
  var steps = [];
  var src = a.steps;
  if (Object.prototype.toString.call(src) === '[object Array]') {
    for (var s = 0; s < src.length; s++) {
      var st = ewNorm_(src[s]);
      if (okSteps[st] && steps.indexOf(st) < 0) steps.push(st);
    }
  }
  if (!steps.length) steps = ['book_word', 'book_script', 'book_worksheet'];
  var today = ewToday_();
  var rdRows = ewElemCurRows_();
  var hit = null;
  for (var r = 0; r < rdRows.length; r++) if (rdRows[r].studentId === sid) hit = rdRows[r];
  var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_CUR);
  if (!sh) throw ewErr_('「' + EW.SHEET_ELEM_CUR + '」 시트를 찾지 못했습니다.', 'NO_SHEET');
  var rowVals = [sid, book.bookId, book.title, unit, JSON.stringify(steps), today, JSON.stringify(steps),
                 '[]', today, ewNow_()];
  ewLock_(function () {
    if (hit) sh.getRange(hit.row, 1, 1, rowVals.length).setValues([rowVals]);
    else sh.appendRow(rowVals);
  });
  return ewOk_({
    studentId: sid, studentName: stu.name, bookId: book.bookId, bookTitle: book.title,
    unit: unit, steps: steps, today: today,
    message: stu.name + ' → ' + book.title + ' ' + unit + ' · ' + steps.map(ewElemStepLabel_).join(' → ')
  });
}

/** 태블릿 로그인 — 출결번호 4자리로 초등 배정 학생만 찾는다(전체 명단 비노출). */
function ewWbElemLogin(a) {
  a = a || {};
  var pin = String(a.pin == null ? '' : a.pin).replace(/[^0-9]/g, '');
  if (!/^[0-9]{4}$/.test(pin)) throw ewErr_('PIN(출결번호) 4자리를 눌러 주세요.', 'BAD_PIN');
  var cur = ewElemCurRows_();
  var curBy = {};
  for (var c = 0; c < cur.length; c++) curBy[cur[c].studentId] = cur[c];
  var all = ewEnglishOnly_(ewStudents_()).list;
  var out = [], testAny = [];
  for (var i = 0; i < all.length; i++) {
    var s = all[i];
    var att = String(s.att == null ? '' : s.att).replace(/[^0-9]/g, '');
    var hit = !!att && (att === pin || att.slice(-4) === pin);
    var cr = curBy[String(s.id).toUpperCase()] || null;
    var one = { id: s.id, name: s.name, grade: s.grade,
                bookId: cr ? cr.bookId : '', bookTitle: cr ? cr.bookTitle : '', unit: cr ? cr.unit : '',
                assigned: !!cr };
    if (ewIsTestAccount_(s)) {
      if (!att) { if (pin === '0000') testAny.push(one); }
      else if (hit) out.push(one);
    } else if (hit) out.push(one);
  }
  var matches = out.length ? out : testAny;
  return ewOk_({ students: matches, count: matches.length, version: EW.VERSION });
}

/** 오늘 학습 — 단계 목록과 그날 첫시도 점수 */
function ewWbElemToday(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var sid = String(s.id).toUpperCase();
  var cur = ewElemCurRows_(), cr = null;
  for (var c = 0; c < cur.length; c++) if (cur[c].studentId === sid) cr = cur[c];
  if (!cr) throw ewErr_('선생님이 아직 교재를 배정하지 않았습니다. 선생님께 알려 주세요.', 'NO_CURRICULUM');
  var today = ewToday_();
  var steps = (cr.today === today && cr.todaySteps.length) ? cr.todaySteps : cr.steps;
  var done = cr.today === today ? cr.doneSteps : [];
  var logs = ewElemLogRows_();
  var out = [];
  for (var i = 0; i < steps.length; i++) {
    var lg = null;
    for (var l = 0; l < logs.length; l++) {
      if (logs[l].studentId === sid && logs[l].date === today && logs[l].bookId === cr.bookId
        && logs[l].unit === cr.unit && logs[l].step === steps[i]) lg = logs[l];
    }
    out.push({ step: steps[i], label: ewElemStepLabel_(steps[i]),
               done: done.indexOf(steps[i]) >= 0,
               firstScore: lg ? lg.firstScore : null, lastScore: lg ? lg.lastScore : null,
               attempts: lg ? lg.attempts : 0 });
  }
  var recs = ewElemRecRows_();
  var mine = [];
  for (var r = 0; r < recs.length; r++) {
    if (recs[r].studentId !== sid) continue;
    mine.push({ recId: recs[r].recId, unit: recs[r].unit, at: recs[r].at, secs: recs[r].secs });
  }
  return ewOk_({
    student: { id: s.id, name: s.name, grade: s.grade },
    bookId: cr.bookId, bookTitle: cr.bookTitle, unit: cr.unit,
    today: today, steps: out, recordings: mine.slice(-5).reverse(),
    version: EW.VERSION
  });
}

/** 단계 퀴즈 문항 — 정답은 서버에만 있고 화면에는 보기(선택지)만 보낸다. */
function ewWbElemQuiz(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var cur = ewElemCurRows_(), cr = null;
  var sid = String(s.id).toUpperCase();
  for (var c = 0; c < cur.length; c++) if (cur[c].studentId === sid) cr = cur[c];
  if (!cr) throw ewErr_('배정된 교재가 없습니다.', 'NO_CURRICULUM');
  var step = ewNorm_(a.step) || cr.steps[0];
  var data = ewElemUnitData_(cr.bookId, cr.unit);
  var items = ewElemQuizItems_(data, step);
  var quiz = [];
  for (var i = 0; i < items.length; i++) {
    quiz.push({ no: items[i].no, type: items[i].type, q: items[i].q, options: items[i].options, hae: items[i].hae || '' });
  }
  return ewOk_({
    student: { id: s.id, name: s.name }, step: step, label: ewElemStepLabel_(step),
    bookId: cr.bookId, bookTitle: cr.bookTitle, unit: cr.unit,
    items: quiz, count: quiz.length, script: (data.meta && data.meta['대본']) || '',
    version: EW.VERSION
  });
}

/** 채점·저장 — 첫 시도 점수는 한 번만 공식으로 남기고, 다시 하면 연습 점수만 갱신한다. */
function ewWbElemSubmit(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var sid = String(s.id).toUpperCase();
  var cur = ewElemCurRows_(), cr = null;
  for (var c = 0; c < cur.length; c++) if (cur[c].studentId === sid) cr = cur[c];
  if (!cr) throw ewErr_('배정된 교재가 없습니다.', 'NO_CURRICULUM');
  var step = ewNorm_(a.step) || cr.steps[0];
  var data = ewElemUnitData_(cr.bookId, cr.unit);
  var items = ewElemQuizItems_(data, step);
  if (!items.length) throw ewErr_('이 단계에 문항이 없습니다. 선생님께 알려 주세요.', 'NO_ITEMS');
  var ans = a.answers;
  if (Object.prototype.toString.call(ans) !== '[object Array]') ans = [];
  var picked = {};
  for (var i = 0; i < ans.length; i++) {
    var one = ans[i] || {};
    picked[String(ewNorm_(one.no))] = ewNorm_(one.pick);
  }
  var results = [], right = 0;
  for (var q = 0; q < items.length; q++) {
    var it = items[q];
    var mine = picked[String(it.no)] || '';
    var ok = !!mine && mine === it.answer;
    if (ok) right++;
    results.push({ 번호: it.no, 유형: it.type, 정답여부: ok, 정답: it.answer, 내답: mine, 문장: it.q });
  }
  var total = items.length;
  var score = total ? Math.round(right * 100 / total) : 0;
  var today = ewToday_();
  var logs = ewElemLogRows_();
  var hit = null;
  for (var l = 0; l < logs.length; l++) {
    if (logs[l].studentId === sid && logs[l].date === today && logs[l].bookId === cr.bookId
      && logs[l].unit === cr.unit && logs[l].step === step) hit = logs[l];
  }
  var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_LOG);
  if (!sh) throw ewErr_('「' + EW.SHEET_ELEM_LOG + '」 시트를 찾지 못했습니다.', 'NO_SHEET');
  var firstScore = score, firstRight = right, firstAt = ewNow_(), attempts = 1;
  var firstJson = JSON.stringify(results);
  var lastScore = score, lastAt = ewNow_();
  var lastJson = JSON.stringify(results);
  var base = [sid, s.name, today, cr.bookId, cr.bookTitle, cr.unit, step, total];
  ewLock_(function () {
    if (hit) {
      firstScore = hit.firstScore == null ? score : hit.firstScore;
      firstRight = hit.firstRight == null ? right : hit.firstRight;
      firstAt = hit.firstAt || ewNow_();
      attempts = (hit.attempts || 0) + 1;
      /* 첫 시도 결과(15열)는 처음 것을 그대로 두고, 최근 결과(16열)만 이번 풀이로 바꾼다 */
      var keepFirst = firstJson;
      try {
        var prev = sh.getRange(hit.row, 15, 1, 1).getValues();
        if (prev && prev[0] && String(prev[0][0] || '')) keepFirst = String(prev[0][0]);
      } catch (eKeep) { }
      sh.getRange(hit.row, 1, 1, 8).setValues([base]);
      sh.getRange(hit.row, 9, 1, 6).setValues([[firstScore, firstRight, firstAt, lastScore, lastAt, attempts]]);
      sh.getRange(hit.row, 15, 1, 2).setValues([[keepFirst, lastJson]]);
    } else {
      var rowVals = base.concat([firstScore, firstRight, firstAt, lastScore, lastAt, attempts, firstJson, lastJson]);
      sh.appendRow(rowVals);
    }
    /* 그날 완료 단계에 더한다(커리큘럼 오늘단계·완료단계) */
    var done = (cr.today === today) ? cr.doneSteps : [];
    if (done.indexOf(step) < 0) done.push(step);
    try {
      sh = ewSs_().getSheetByName(EW.SHEET_ELEM_CUR);
      if (sh) sh.getRange(cr.row, 6, 1, 4).setValues([[today, JSON.stringify(cr.todaySteps.length ? cr.todaySteps : cr.steps), JSON.stringify(done), today]]);
    } catch (eC) { }
  });
  return ewOk_({
    step: step, label: ewElemStepLabel_(step), total: total, correct: right, score: score,
    firstScore: firstScore, attempt: attempts, results: results,
    message: '첫 시도 ' + score + '점 (' + right + '/' + total + ') — 공식 점수로 저장했습니다.'
  });
}

/* ── 9-F. 초등 녹음 · 학부모 QR ────────────────────────────────────── */

function ewElemRecRows_() {
  var out = [];
  try {
    var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_REC);
    if (!sh) return out;
    var v = sh.getDataRange().getValues() || [];
    for (var i = 1; i < v.length; i++) {
      var r = v[i] || [];
      var id = ewNorm_(r[0]);
      if (!id) continue;
      out.push({ row: i + 1, recId: id, studentId: ewNorm_(r[1]).toUpperCase(), studentName: ewNorm_(r[2]),
                 bookId: ewNorm_(r[3]), bookTitle: ewNorm_(r[4]), unit: ewNorm_(r[5]), step: ewNorm_(r[6]),
                 at: ewAtStr_(r[7]), date: ewDateStr_(r[7]), fileId: ewNorm_(r[8]),
                 bytes: parseInt(r[9], 10) || 0, secs: parseFloat(r[10]) || 0, mime: ewNorm_(r[11]),
                 publicUrl: ewNorm_(r[12]), deleted: String(ewNorm_(r[13])).toUpperCase() === 'Y',
                 checked: String(ewNorm_(r[14])).toUpperCase() === 'Y', memo: ewNorm_(r[16]) });
    }
  } catch (e) { }
  return out;
}

function ewElemRecRoot_() {
  var id = ewProp_('EW_ELEM_REC_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var it = DriveApp.getFoldersByName(EW.ELEM_REC_FOLDER);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(EW.ELEM_REC_FOLDER);
  try { PropertiesService.getScriptProperties().setProperty('EW_ELEM_REC_FOLDER_ID', f.getId()); } catch (e2) { }
  return f;
}

/** 학생 녹음 올리기(교사 핀 불필요 — 학생 출결번호로 확인) */
function ewWbElemRecSave(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var cur = ewElemCurRows_(), cr = null;
  var sid = String(s.id).toUpperCase();
  for (var c = 0; c < cur.length; c++) if (cur[c].studentId === sid) cr = cur[c];
  if (!cr) throw ewErr_('배정된 교재가 없습니다.', 'NO_CURRICULUM');
  var b64 = String(a.b64 || '').replace(/^data:[^,]*,/, '');
  if (!b64) throw ewErr_('올릴 녹음이 없습니다.', 'NO_DATA');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length > 12 * 1024 * 1024) throw ewErr_('녹음이 너무 큽니다(12MB 초과).', 'TOO_BIG');
  var mime = ewNorm_(a.mime) || 'audio/webm';
  var ext = mime.indexOf('mp4') >= 0 ? 'm4a' : (mime.indexOf('ogg') >= 0 ? 'ogg' : (mime.indexOf('wav') >= 0 ? 'wav' : 'webm'));
  var id = 'REC-' + (function () {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = '';
    for (var i = 0; i < 10; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  })();
  var name = id + '_' + String(s.name || sid).replace(/[\\/:*?"<>|]/g, ' ') + '_' + cr.unit + '.' + ext;
  var fileId = '', folderId = '';
  try {
    var root = ewElemRecRoot_();
    var stuF = ewHwSub_(root, String(s.name || sid).slice(0, 20) + '_' + sid);
    var dayF = ewHwSub_(stuF, ewToday_());
    var f = dayF.createFile(Utilities.newBlob(bytes, mime, name));
    fileId = f.getId();
    folderId = dayF.getId();
  } catch (eF) {
    throw ewErr_('녹음을 저장하지 못했습니다 — Drive 권한을 확인해 주세요. (' + ((eF && eF.message) || eF) + ')', 'DRIVE_FAIL');
  }
  var rd = ewRead_(EW.SHEET_ELEM_REC, EW_HDR.elemRecBase);
  var secs = Math.max(0, Math.round(parseFloat(a.secs) || 0));
  var step = ewNorm_(a.step) || 'book_script';
  ewLock_(function () {
    var row = [id, sid, s.name, cr.bookId, cr.bookTitle, cr.unit, step, ewNow_(), fileId,
               bytes.length, String(secs), mime, '', 'N'];
    while (row.length < EW_HDR.elemRecBase.length) row.push('');
    rd.sh.appendRow(row);
  });
  return ewOk_({
    recId: id, fileId: fileId, bytes: bytes.length, secs: secs, folderId: folderId,
    url: ewPaperAudioUrl_(id), message: '녹음을 저장했습니다 — 학부모 QR을 만들 수 있습니다.'
  });
}

function ewPaperAudioUrl_(recId) {
  var base = ewProp_('EW_PAPER_BASE') || EW.PAPER_BASE;
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'mode=audio&rec=' + encodeURIComponent(recId);
}

/** 교사: 녹음 목록 */
function ewWbElemRecList(a) {
  a = a || {};
  ewAuth_(a);
  var sid = ewNorm_(a.studentId).toUpperCase();
  var limit = parseInt(a.limit, 10) || 30;
  var rows = ewElemRecRows_();
  var out = [];
  for (var i = rows.length - 1; i >= 0 && out.length < limit; i--) {
    if (rows[i].deleted) continue;
    if (sid && rows[i].studentId !== sid) continue;
    out.push({ recId: rows[i].recId, studentId: rows[i].studentId, studentName: rows[i].studentName,
               bookId: rows[i].bookId, bookTitle: rows[i].bookTitle, unit: rows[i].unit, step: rows[i].step,
               at: rows[i].at, date: rows[i].date, secs: rows[i].secs, mime: rows[i].mime,
               checked: rows[i].checked, memo: rows[i].memo,
               url: ewPaperAudioUrl_(rows[i].recId) });
  }
  return ewOk_({ rows: out, count: out.length, version: EW.VERSION });
}

function ewElemRecById_(recId) {
  var rows = ewElemRecRows_();
  for (var i = rows.length - 1; i >= 0; i--) if (rows[i].recId === recId) return rows[i];
  return null;
}

/** 교사: 녹음 듣기(base64) */
function ewWbElemRecMedia(a) {
  a = a || {};
  ewAuth_(a);
  var rec = ewElemRecById_(ewNorm_(a.recId));
  if (!rec) throw ewErr_('녹음을 찾지 못했습니다.', 'NOT_FOUND');
  return ewOk_(ewElemRecMediaOut_(rec));
}

/** 학부모 QR: 녹음 듣기 — 추측하기 어려운 녹음 ID 하나로만 열린다(로그인 없음). */
function ewWbElemAudio(a) {
  a = a || {};
  var rec = ewElemRecById_(ewNorm_(a.rec));
  if (!rec) throw ewErr_('녹음을 찾지 못했습니다. QR 주소를 다시 확인해 주세요.', 'NOT_FOUND');
  if (rec.deleted) throw ewErr_('지워진 녹음입니다.', 'DELETED');
  var out = ewElemRecMediaOut_(rec);
  var data = ewElemUnitData_(rec.bookId, rec.unit);
  out.script = (data.meta && data.meta['대본']) || '';
  out.date = rec.date;
  return ewOk_(out);
}

function ewElemRecMediaOut_(rec) {
  var b64 = '', bytes = 0, mime = rec.mime || 'audio/webm';
  try {
    var f = DriveApp.getFileById(rec.fileId);
    var blob = f.getBlob();
    bytes = blob.getBytes().length;
    if (bytes > 12 * 1024 * 1024) throw ewErr_('녹음이 너무 큽니다.', 'TOO_BIG');
    b64 = Utilities.base64Encode(blob.getBytes());
    try { mime = blob.getContentType() || mime; } catch (eM) { }
  } catch (e) {
    throw ewErr_('녹음 파일을 읽지 못했습니다 — Drive 권한을 확인해 주세요.', 'READ_FAIL');
  }
  return { recId: rec.recId, studentId: rec.studentId, studentName: rec.studentName,
           bookId: rec.bookId, bookTitle: rec.bookTitle, unit: rec.unit, step: rec.step,
           at: rec.at, secs: rec.secs, mime: mime, b64: b64, bytes: bytes };
}

/** 교사: 녹음 확인 표시 */
function ewWbElemRecCheck(a) {
  a = a || {};
  var t = ewAuth_(a);
  var rec = ewElemRecById_(ewNorm_(a.recId));
  if (!rec) throw ewErr_('녹음을 찾지 못했습니다.', 'NOT_FOUND');
  var sh = ewSs_().getSheetByName(EW.SHEET_ELEM_REC);
  if (!sh) throw ewErr_('녹음 시트를 찾지 못했습니다.', 'NO_SHEET');
  try { ewEnsureCols_(EW.SHEET_ELEM_REC, EW_HDR.elemRecBase.concat(['확인', '확인선생님', '메모'])); } catch (e) { }
  ewLock_(function () {
    sh.getRange(rec.row, 15, 1, 3).setValues([['Y', (t && t.name) || '', String(a.memo || '').slice(0, 60)]]);
  });
  return ewOk_({ recId: rec.recId, message: '녹음을 확인 완료로 표시했습니다.' });
}


/* ═══════════ 8. HTTP 진입점 ═══════════ */

/* 화이트리스트 = 이름 → 함수. 여기 없는 이름은 절대 실행되지 않는다. */
/* ══════════════════════════════════════════════════════════════════════
   10. v5.9 — 학생 전용 화면(?mode=student) + 사진 AI 자동채점
     · 학생 PIN 4자리(ewWbHwPinLookup) → 본인 확인 → 교재/내신프린트 사진 채점 또는 단어숙제.
     · 학생 화면에 정답을 절대 내려보내지 않는다 —
       ewWbStudentBooks · ewWbStudentPages · ewWbStudentNaesin · ewWbStudentGradePhoto 응답에
       answer · 정답 글자 · 모델의 reason(정답이 섞일 수 있음)이 들어가지 않는다.
     · ewWbStudentGradePhoto → GEMINI_API_KEY(gemini-flash-lite-latest).
       글씨를 읽을 수 없으면 거절 안내만 돌려주고 저장하지 않는다(rejected:true, saved:false).
     · 채점되면 사진은 Drive(WINNERS_영어학생사진채점)에, 결과는
       일반 교재 → 영어_채점기록(src=학생사진채점), 내신프린트 → 영어_내신프린트_채점(note=학생사진채점)에 바로 남긴다.
   ══════════════════════════════════════════════════════════════════════ */

/** 학생 제출 사진 보관 폴더 (WINNERS_영어학생사진채점, 없으면 만든다) */
function ewSgRoot_() {
  var prop = EW.SG_FOLDER_PROP;
  var id = ewPropGet_(prop);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { }
  }
  var it = DriveApp.getFoldersByName(EW.SG_FOLDER_NAME);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(EW.SG_FOLDER_NAME);
  try { PropertiesService.getScriptProperties().setProperty(prop, f.getId()); } catch (e2) { }
  return f;
}

/** 사진 번호 — SG-20261218-A1B2 */
function ewSgNewId_() {
  var d = ewToday_().replace(/-/g, '');
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var s = '';
  for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return 'SG-' + d + '-' + s;
}

/** 제출 사진 1장을 Drive 에 저장 → {id, name, bytes} */
function ewSgSavePhoto_(b64, mime, opt) {
  opt = opt || {};
  var bytes = Utilities.base64Decode(b64);
  var ext = /png/i.test(mime) ? 'png' : 'jpg';
  var id = ewSgNewId_();
  function safe(t) { return String(t == null ? '' : t).replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28); }
  var name = id + '_' + (safe(opt.studentName) || '학생') + '_' + (safe(opt.title) || '문제지')
    + (opt.sub ? '_' + safe(opt.sub) : '') + '.' + ext;
  var folder = ewLock_(function () {
    var root = ewSgRoot_();
    return ewHwSub_(root, ewToday_());
  });
  var file = folder.createFile(Utilities.newBlob(bytes, mime || 'image/jpeg', name));
  return { id: file.getId(), name: name, bytes: bytes.length };
}

/** 채점용 Gemini 설정 — 결과 배열이 길어질 수 있어 토큰을 넉넉히(2048) */
function ewGeminiGradeGen_() {
  return { temperature: 0.1, maxOutputTokens: EW.SG_GRADE_MAX_OUT || 2048, responseMimeType: 'application/json',
           thinkingConfig: { thinkingLevel: 'minimal' } };
}

/** 학생 인증(ewHwStudent_) 후 고를 수 있는 교재 목록 — 지정 교재(영어_지정교재)를 우선순위 순으로 앞에. 정답 없음. */
function ewWbStudentBooks(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var sid = String(s.id || '').toUpperCase();
  var prefs = [];
  var rows = ewPrefRows_();
  for (var r = 0; r < rows.length; r++) {
    if (String(rows[r].studentId || '').toUpperCase() === sid) { prefs = rows[r].books || []; break; }
  }
  var byId = {}, list = [], books = ewBooks_();
  for (var i = 0; i < books.length; i++) {
    var b = books[i];
    var one = { bookId: b.bookId, title: b.title, grade: b.grade, pages: b.pages,
                pageFrom: b.pageFrom, pageTo: b.pageTo, pref: false };
    byId[b.bookId] = one;
    list.push(one);
  }
  var ordered = [], used = {}, prefOut = [];
  for (var p = 0; p < prefs.length; p++) {
    var pb = byId[prefs[p].bookId];
    if (!pb) continue;
    if (pb.pref) continue;
    pb.pref = true;
    ordered.push(pb); used[pb.bookId] = 1;
    prefOut.push({ bookId: pb.bookId, bookTitle: prefs[p].bookTitle || pb.title, order: prefs[p].order || (prefOut.length + 1) });
  }
  for (var j = 0; j < list.length; j++) if (!used[list[j].bookId]) ordered.push(list[j]);
  return ewOk_({
    student: { id: s.id, name: s.name, grade: s.grade, cls: s.cls },
    prefs: prefOut, books: ordered, count: ordered.length, version: EW.VERSION
  });
}

/** 한 교재의 쪽 목록 — 쪽 번호·단원·문항 수만. 정답(answers·answerKeys)은 절대 내려보내지 않는다. */
function ewWbStudentPages(a) {
  a = a || {};
  ewHwStudent_(a);
  var bid = ewNorm_(a.bookId);
  if (!bid) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
  var book = null, books = ewBooks_();
  for (var i = 0; i < books.length; i++) if (books[i].bookId === bid) book = books[i];
  if (!book) throw ewErr_('교재를 찾지 못했습니다.', 'NO_BOOK');
  var r = ewPagesOf_(bid);
  var map = {}, order = [];
  for (var p = 0; p < r.pages.length; p++) {
    var pg = r.pages[p];
    var key = String(pg.page);
    if (!map[key]) { map[key] = { page: key, label: pg.label || (key + 'p'), unit: pg.unit || '', nos: [] }; order.push(map[key]); }
    if (!map[key].unit && pg.unit) map[key].unit = pg.unit;
    for (var n = 0; n < pg.nos.length; n++) if (map[key].nos.indexOf(pg.nos[n]) < 0) map[key].nos.push(pg.nos[n]);
  }
  order.sort(function (x, y) { return (parseInt(x.page, 10) || 0) - (parseInt(y.page, 10) || 0); });
  var pages = order.map(function (x) {
    x.nos.sort(function (m, k) { return m - k; });
    return { page: x.page, label: x.label, unit: x.unit, count: x.nos.length, nos: x.nos };
  });
  return ewOk_({ bookId: bid, title: book.title, grade: book.grade, pages: pages, count: pages.length, version: EW.VERSION });
}

/** 내신프린트(⑧) 시험지 목록 — 학생 화면용. 제목·학년·단원·문항 수만(문제·정답 없음). */
function ewWbStudentNaesin(a) {
  a = a || {};
  ewHwStudent_(a);
  ewEnsure_();
  try { ewNaesinEnsureSeeded_(); } catch (eSeed) { }
  var rd = ewRead_(EW.SHEET_NAESIN, EW_HDR.naesin);
  var exams = [];
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.examId)) continue;
    exams.push({
      examId: ewNorm_(o.examId), title: ewNaesinClean_(o.title),
      grade: ewNorm_(o.grade), publisher: ewNorm_(o.publisher), unit: ewNorm_(o.unit),
      count: parseInt(o.count, 10) || 0
    });
  }
  return ewOk_({ exams: exams, count: exams.length, version: EW.VERSION });
}

/** v5.10 — 학생 화면 「📋 배정된 숙제 보기」: PIN 인증 후 그 학생의 배정 숙제(교재 + 단어)와 진행 상태.
 *  정답 데이터는 없다 — 교재 제목·쪽 범위 / 단어장 제목·Day / 마감·메모·완료 여부만 돌려준다. */
function ewWbStudentHomework(a) {
  a = a || {};
  var s = ewHwStudent_(a);
  var rows = ewHwRowsFor_(s.id);
  var pending = 0;
  for (var i = 0; i < rows.length; i++) if (!rows[i].done) pending++;
  return ewOk_({
    student: { id: s.id, name: s.name, grade: s.grade, cls: s.cls },
    rows: rows.slice(0, 50), count: rows.length, pending: pending, version: EW.VERSION
  });
}

/** 사진 한 장을 AI 로 채점해 선생님 화면(① 페이지 채점 / ⑧ 내신프린트)으로 바로 보낸다.
 *  입력: { studentId, code, kind:'book'|'naesin', bookId?, page? , examId?, b64, mime }
 *  출력(성공): { saved:true, rejected:false, kind, title, sub, total, right, wrongNos, pendingNos, message }
 *  출력(판독 불가): { rejected:true, saved:false, message:'글씨를 알아보기 어려워요. 다시 깔끔하게 써서 찍어 주세요!' }
 *  ※ 응답에는 정답 글자·모델의 reason 이 절대 들어가지 않는다. */
function ewWbStudentGradePhoto(a) {
  a = a || {};
  try { ewEnsureCols_(EW.SHEET_SCORE, EW_HDR.score); ewEnsureCols_(EW.SHEET_NAESIN_G, EW_HDR.naesinG); } catch (eCol) { }
  var s = ewHwStudent_(a);
  var kind = ewNorm_(a.kind) === 'naesin' ? 'naesin' : 'book';
  var b64 = String(a.b64 == null ? '' : a.b64).replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  var mime = ewNorm_(a.mime) || 'image/jpeg';
  if (!/^image\//.test(mime)) mime = 'image/jpeg';
  if (!b64) throw ewErr_('사진 내용이 없습니다.', 'NO_IMAGE');
  if (b64.length > EW.SG_PHOTO_MAX_B64) throw ewErr_('사진이 너무 큽니다 — 조금 작게 찍어 주세요.', 'TOO_BIG');

  var questions = [], title = '', sub = '', bookId = '', page = '', examId = '';
  if (kind === 'book') {
    bookId = ewNorm_(a.bookId);
    if (!bookId) throw ewErr_('교재를 골라 주세요.', 'NO_BOOK');
    page = String(parseInt(String(a.page).replace(/[^0-9]/g, ''), 10) || '');
    if (!page) throw ewErr_('쪽을 골라 주세요.', 'NO_PAGE');
    var book = null, books = ewBooks_();
    for (var bi = 0; bi < books.length; bi++) if (books[bi].bookId === bookId) book = books[bi];
    if (!book) throw ewErr_('교재를 찾지 못했습니다.', 'NO_BOOK');
    var pgs = ewPagesOf_(bookId);
    var pageRecs = [], nos = [];
    for (var p = 0; p < pgs.pages.length; p++) {
      if (String(pgs.pages[p].page) !== page) continue;
      pageRecs.push(pgs.pages[p]);
      for (var n = 0; n < pgs.pages[p].nos.length; n++) {
        if (nos.indexOf(pgs.pages[p].nos[n]) < 0) nos.push(pgs.pages[p].nos[n]);
      }
    }
    if (!pageRecs.length) throw ewErr_('교재에 없는 쪽입니다.', 'NO_PAGE');
    var bp = pgs.byPage[page] || {};
    var am = bp.answers || {};
    var akm = bp.answerKeys || {};
    nos.sort(function (x, y) { return x - y; });
    for (var q = 0; q < nos.length; q++) {
      var ans = ewNorm_(am[nos[q]]) || ewNorm_(akm[nos[q]]);
      if (ans) questions.push({ no: nos[q], answer: ans, type: '' });
    }
    if (!questions.length) throw ewErr_('이 쪽은 정답 정보가 없어 채점할 수 없어요. 선생님께 알려 주세요.', 'NO_ANSWER');
    title = book.title; sub = ewPageLabel_(page);
  } else {
    examId = ewNorm_(a.examId);
    if (!examId) throw ewErr_('시험지를 골라 주세요.', 'NO_EXAM');
    var ex = ewNaesinExamRow_(examId);
    if (!ex) throw ewErr_('시험지를 찾지 못했습니다.', 'NO_EXAM');
    var qs = ewNaesinQuestions_(examId);
    for (var i2 = 0; i2 < qs.length; i2++) {
      var qq = qs[i2];
      questions.push({ no: qq.no, answer: ewNorm_(qq.answer), type: ewNorm_(qq.type) });
    }
    if (!questions.length) throw ewErr_('이 시험지는 문항이 없습니다.', 'NO_QUESTION');
    title = ewNaesinClean_(ex.title); sub = ewNorm_(ex.unit) || '';
  }

  var lines = questions.map(function (x) {
    return x.no + ': ' + (x.answer || '(정답 없음)') + (x.type ? ' [' + x.type + ']' : '');
  }).join('\n');
  var prompt = '너는 한국 학원의 영어 채점 도우미다.\n'
    + '첨부된 사진은 학생이 푼 문제지다. 사진에서 학생이 손으로 쓴 답을 읽고, 아래 각 문항의 정답과 대조해 채점하라.\n'
    + '문항과 정답 (번호: 정답):\n' + lines + '\n'
    + '규칙:\n'
    + '- 각 문항의 학생 답을 정답과 비교해 맞으면 mark="O", 틀리면 mark="X".\n'
    + '- 서술형·주관식처럼 표현이 달라도 맞을 수 있는 문항은 뜻이 같으면 "O", 확실히 틀리면 "X", 맞는지 애매하면 "?" 로 하라.\n'
    + '- 비어 있거나 보이지 않는 답은 "X".\n'
    + '- 사진이 너무 흐리거나 어둡거나 잘려서, 또는 글씨가 날려서 학생 답을 읽기 어렵거나 문제지가 아니면 readable=false 로 하고 results 는 빈 배열로 두라.\n'
    + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
    + '{"readable": true 또는 false, "results": [{"no": 1, "mark": "O" 또는 "X" 또는 "?"}]}';
  var r = ewGeminiCall_([{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }], ewGeminiGradeGen_());
  if (!r.ok) {
    if (r.skipped) throw ewErr_('AI 채점이 설정되지 않았어요. 선생님께 알려 주세요.', 'NO_AI');
    throw ewErr_(r.error || 'AI 채점을 하지 못했어요. 잠시 뒤 다시 해 주세요.', 'AI_FAIL');
  }
  var jj = r.json || {};
  var readable = ewTriBool_(jj.readable);
  var rawRes = Object.prototype.toString.call(jj.results) === '[object Array]' ? jj.results : [];
  if (readable === false || !rawRes.length) {
    return ewOk_({ rejected: true, saved: false, message: EW.SG_REJECT_MSG, version: EW.VERSION });
  }

  var qmap = {};
  for (var qm = 0; qm < questions.length; qm++) qmap[String(questions[qm].no)] = questions[qm];
  var right = [], wrong = [], pending = [], seen = {};
  for (var rr = 0; rr < rawRes.length; rr++) {
    var x = rawRes[rr] || {};
    var no = parseInt(String(x.no == null ? '' : x.no).replace(/[^0-9]/g, ''), 10);
    if (!no || !qmap[String(no)] || seen[String(no)]) continue;
    seen[String(no)] = 1;
    var mk = String(x.mark == null ? '' : x.mark).trim().toUpperCase();
    if (mk === 'O' || mk === '○' || mk === '맞음' || mk === '정답' || mk === 'TRUE') right.push(no);
    else if (mk === 'X' || mk === '✕' || mk === '×' || mk === '틀림' || mk === '오답' || mk === 'FALSE') wrong.push(no);
    else pending.push(no);
  }
  for (var qx = 0; qx < questions.length; qx++) {
    var qno = questions[qx].no;
    if (!seen[String(qno)]) pending.push(qno);   /* AI 가 판정하지 못한 문항 = 선생님 확인 필요 */
  }
  /* 확실히 맞음/틀림이 하나도 없으면 판독 실패로 본다(저장하지 않음) */
  if (!right.length && !wrong.length) {
    return ewOk_({ rejected: true, saved: false, message: EW.SG_REJECT_MSG, version: EW.VERSION });
  }
  right.sort(function (x, y) { return x - y; });
  wrong.sort(function (x, y) { return x - y; });
  pending.sort(function (x, y) { return x - y; });

  var date = ewToday_();
  var at = ewNow_();
  var photo = ewSgSavePhoto_(b64, mime, { studentName: s.name, title: title, sub: sub });
  var noteTail = pending.length ? (' · 확인필요 ' + pending.join(',')) : '';

  if (kind === 'book') {
    ewLock_(function () {
      ewUpsertScore_({
        studentId: s.id, studentName: s.name, bookId: bookId, bookTitle: title,
        page: page, nos: wrong, total: questions.length,
        state: pending.length ? '확인필요' : (wrong.length ? '대기' : '페이지완료'),
        src: EW.SG_SRC, teacher: '', note: EW.SG_SRC + noteTail, date: date,
        photoId: photo.id, pendingNos: pending
      });
    });
    /* v5.10 — 배정된 교재 숙제(교재·쪽 범위)에 제출 표시 */
    var hwMarks = [];
    try { hwMarks = ewHwMarkBook_(s.id, bookId, page, photo.id); } catch (eHm) { hwMarks = []; }
    return ewOk_({
      saved: true, rejected: false, kind: 'book', title: title, sub: sub,
      total: questions.length, right: right.length, wrongNos: wrong, pendingNos: pending,
      at: at, date: date, hwMarks: hwMarks, message: '채점 결과를 선생님께 보냈어요.', version: EW.VERSION
    });
  }
  var gRec = {
    at: at, date: date, examId: examId, examTitle: title,
    studentId: s.id, studentName: s.name, wrongNos: wrong.join(','),
    total: questions.length, teacher: '', note: EW.SG_SRC + noteTail,
    photoId: photo.id, pendingNos: pending.join(',')
  };
  var grd = ewRead_(EW.SHEET_NAESIN_G, EW_HDR.naesinG);
  ewLock_(function () { ewAppend_(grd, gRec); });
  return ewOk_({
    saved: true, rejected: false, kind: 'naesin', title: title, sub: sub,
    total: questions.length, right: right.length, wrongNos: wrong, pendingNos: pending,
    at: at, date: date, hwMarks: [], message: '채점 결과를 선생님께 보냈어요.', version: EW.VERSION
  });
}

/** 선생님 화면에서 학생이 낸 사진 보기 — 교사 핀 인증 필요 */
function ewWbStudentPhoto(a) {
  a = a || {};
  ewAuth_(a);
  var id = ewNorm_(a.photoId);
  if (!id) throw ewErr_('사진 번호가 없습니다.', 'NO_PHOTO');
  var f = null;
  try { f = DriveApp.getFileById(id); } catch (e) { throw ewErr_('제출 사진을 찾지 못했습니다.', 'NO_PHOTO'); }
  var blob = f.getBlob();
  var bytes = blob.getBytes();
  if (bytes.length > 6 * 1024 * 1024) throw ewErr_('사진이 너무 큽니다.', 'TOO_BIG');
  return ewOk_({
    photoId: id, name: f.getName(), mime: blob.getContentType() || 'image/jpeg',
    b64: Utilities.base64Encode(bytes), bytes: bytes.length, version: EW.VERSION
  });
}

var EW_API = (function () {
  return {
    ewWbHealth: ewWbHealth,
    ewWbLogin: ewWbLogin,
    ewWbRoster: ewWbRoster,
    ewWbPages: ewWbPages,
    ewWbState: ewWbState,
    ewWbSavePage: ewWbSavePage,
    ewWbSavePagesBatch: ewWbSavePagesBatch,
    ewWbWrongAll: ewWbWrongAll,
    ewWbRetestSave: ewWbRetestSave,
    ewWbRetestList: ewWbRetestList,
    ewWbCommentSave: ewWbCommentSave,
    ewWbCommentList: ewWbCommentList,
    ewWbAssignSave: ewWbAssignSave,
    ewWbAssignList: ewWbAssignList,
    ewWbAnswers: ewWbAnswers,
    ewWbAnsAudit: ewWbAnsAudit,
    ewWbRowDel: ewWbRowDel,
    ewWbTeacherList: ewWbTeacherList,
    ewWbTeacherSave: ewWbTeacherSave,
    ewWbTeacherDel: ewWbTeacherDel,
    ewWbToday: ewWbToday,
    /* 2단계 — 인쇄 2종 */
    ewWbPrintSave: ewWbPrintSave,
    ewWbPrintList: ewWbPrintList,
    ewWbPrintState: ewWbPrintState,
    ewWbPrintMark: ewWbPrintMark,
    ewWbPrintRender: ewWbPrintRender,
    /* 2단계 — 단어시험(초·중·고) */
    ewWbVocabStudents: ewWbVocabStudents,
    ewWbVocabSave: ewWbVocabSave,
    ewWbVocabList: ewWbVocabList,
    /* v4.3 — 단어 시험지(단어장 목록·단어) */
    ewWbWords: ewWbWords,
    /* 수능독해 FLOW — 단어장 범위 불러오기 */
    ewWbVocabWords: ewWbVocabWords,
    /* v4.2 — 방안 C: 인쇄 지면의 문제(비공개 Drive 크롭 이미지 · 교사 핀 인증) */
    ewWbQuestionImages: ewWbQuestionImages,
    ewWbBookModes: ewWbBookModes,
    /* v5.0 — 단어 숙제(학생 화면·선생님 확인) · 누적 단어 테스트 · 폰 자동 인쇄 */
    ewWbHwStudents: ewWbHwStudents,
    ewWbHwPinLookup: ewWbHwPinLookup,   /* v5.1 — PIN 4자리로 맞는 학생만 조회 */
    ewWbHwLogin: ewWbHwLogin,
    ewWbHwWords: ewWbHwWords,
    ewWbHwStart: ewWbHwStart,
    ewWbHwFile: ewWbHwFile,
    ewWbHwFinish: ewWbHwFinish,
    ewWbHwList: ewWbHwList,
    ewWbHwUnsubmitted: ewWbHwUnsubmitted,   /* v5.15 — 🚨 숙제 안 한 학생(미제출) */
    ewWbHwReview: ewWbHwReview,
    ewWbHwMedia: ewWbHwMedia,
    ewWbWordTest: ewWbWordTest,
    ewWbWordTestSave: ewWbWordTestSave,
    ewWbWordTestList: ewWbWordTestList,
    /* v5.1 — Gemini 실시간 판정(사진 범위 확인 · 단어 발음) */
    ewWbHwPhotoCheck: ewWbHwPhotoCheck,
    ewWbHwPronCheck: ewWbHwPronCheck,
    ewWbAutoPrint: ewWbAutoPrint,
    /* v5.6 — ⑧ 내신프린트 */
    ewWbNaesinList: ewWbNaesinList,
    ewWbNaesinQuestions: ewWbNaesinQuestions,
    ewWbNaesinImages: ewWbNaesinImages,
    ewWbNaesinSaveGrade: ewWbNaesinSaveGrade,
    ewWbNaesinGrades: ewWbNaesinGrades,
    ewWbNaesinRender: ewWbNaesinRender,
    ewWbNaesinDelete: ewWbNaesinDelete,
    ewWbNaesinDeleteAll: ewWbNaesinDeleteAll,
    ewWbNaesinSeed: ewWbNaesinSeed,
    ewWbNaesinCreate: ewWbNaesinCreate,
    ewWbNaesinAddQuestions: ewWbNaesinAddQuestions,
    /* v5.7 — 2단계 통합 */
    ewWbPrefList: ewWbPrefList,
    ewWbPrefSave: ewWbPrefSave,
    ewWbCropImgBatch: ewWbCropImgBatch,
    ewWbTodaySummary: ewWbTodaySummary,
    ewWbPaperGet: ewWbPaperGet,
    ewWbPaperSave: ewWbPaperSave,
    ewWbElemBooks: ewWbElemBooks,
    ewWbElemBoard: ewWbElemBoard,
    ewWbElemAssign: ewWbElemAssign,
    ewWbElemLogin: ewWbElemLogin,
    ewWbElemToday: ewWbElemToday,
    ewWbElemQuiz: ewWbElemQuiz,
    ewWbElemSubmit: ewWbElemSubmit,
    ewWbElemRecSave: ewWbElemRecSave,
    ewWbElemRecList: ewWbElemRecList,
    ewWbElemRecMedia: ewWbElemRecMedia,
    ewWbElemAudio: ewWbElemAudio,
    ewWbElemRecCheck: ewWbElemRecCheck,
    /* v5.9 — 학생 전용 화면(?mode=student) · 사진 AI 자동채점 */
    ewWbStudentBooks: ewWbStudentBooks,
    ewWbStudentPages: ewWbStudentPages,
    ewWbStudentNaesin: ewWbStudentNaesin,
    ewWbStudentGradePhoto: ewWbStudentGradePhoto,
    ewWbStudentPhoto: ewWbStudentPhoto,
    /* v5.10 — 학생 배정 숙제 보기 */
    ewWbStudentHomework: ewWbStudentHomework,
    /* 배포 v26 (2026-12-23) — 통합 숙제 제출(hw.html · 숙제 검사) hwu* */
    hwuHealth: hwuHealth,
    hwuStudents: hwuStudents,
    hwuStudentHome: hwuStudentHome,
    hwuUploadStart: hwuUploadStart,
    hwuUploadPhoto: hwuUploadPhoto,
    hwuFinish: hwuFinish,
    hwuList: hwuList,
    hwuReview: hwuReview,
    hwuPhoto: hwuPhoto,
    /* 배포 v28 (2026-12-24) — 사진 제출 즉시 AI 1차 채점·오답률 */
    hwuAutoGrade: hwuAutoGrade,
    /* 배포 v29 (2026-12-24) — 진행 중인 책·기준 쪽수 주간 누적·오늘 숙제 없음 */
    hwuBoard: hwuBoard,
    hwuSettingSave: hwuSettingSave,
    hwuNoHw: hwuNoHw,
    hwuStudentHide: hwuStudentHide,
    /* 배포 hwu-11 (2026-12-30) — 수능독해 FLOW 1·2·3 숙제 목차(메타만) */
    hwuFlowIndex: hwuFlowIndex
  };
})();

/**
 * 수능독해 FLOW — 단어장 범위 불러오기.
 *   입력: { pin, bookId?, unitNo?, readingNo? }   (pin 은 교사 인증 — 다른 조회와 같다)
 *   출력: { ok, books:[{bookId,title,levels:[{level,label}]}], units:[{unitNo,unit}],
 *          readings:[{readingNo,reading}], words:[{no,word,pron,pos,meaning,note}], count }
 *   · 시트 「영어_단어장」 한 장만 읽는다. 없으면 빈 목록(NO_VOCAB) — 화면은 안내만 띄운다.
 */
function ewWbVocabWords(a) {
  a = a || {};
  ewAuth_(a);
  var rd;
  try { rd = ewRead_(EW.SHEET_VOCAB, EW_HDR.vocab); } catch (e) { rd = { rows: [] }; }
  var bid = ewNorm_(a.bookId);
  var un = ewNorm_(a.unitNo);
  var rn = ewNorm_(a.readingNo);
  var books = [], bookSeen = {}, units = [], unitSeen = {}, readings = [], readSeen = {}, words = [];
  /* 교재명 — 「영어_교재데이터」의 bookTitle 이 있으면 그 이름을 쓴다(화면·시험지 제목). */
  var titles = {};
  try {
    var brd = ewRead_(EW.SHEET_BOOK, EW_HDR.book);
    for (var bi = 0; bi < brd.rows.length; bi++) {
      var bo = ewRow_(brd, brd.rows[bi]);
      var bk = ewNorm_(bo.bookId), bt = ewNorm_(bo.bookTitle);
      if (bk && bt && !titles[bk]) titles[bk] = bt;
    }
  } catch (eT) { titles = {}; }
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var b = ewNorm_(o.bookId);
    if (!b) continue;
    if (!bookSeen[b]) { bookSeen[b] = 1; books.push({ bookId: b, level: ewNorm_(o.level), title: titles[b] || b }); }
    if (bid && b !== bid) continue;
    var u = ewNorm_(o.unitNo);
    if (!u) continue;
    var uk = b + '|' + u;
    if (!unitSeen[uk]) { unitSeen[uk] = 1; units.push({ unitNo: u, unit: ewNorm_(o.unit) }); }
    if (un && u !== un) continue;
    var r = ewNorm_(o.readingNo);
    var rk = uk + '|' + r;
    if (!readSeen[rk]) { readSeen[rk] = 1; readings.push({ readingNo: r, reading: ewNorm_(o.reading) }); }
    if (rn && r !== rn) continue;
    words.push({ no: parseInt(String(o.no).replace(/[^0-9]/g, ''), 10) || (words.length + 1),
      word: ewNorm_(o.word), pron: ewNorm_(o.pron), pos: ewNorm_(o.pos),
      meaning: ewNorm_(o.meaning), note: ewNorm_(o.note) });
  }
  words.sort(function (x, y) { return x.no - y.no; });
  units.sort(function (x, y) { return (parseInt(x.unitNo, 10) || 0) - (parseInt(y.unitNo, 10) || 0); });
  readings.sort(function (x, y) { return (parseInt(x.readingNo, 10) || 0) - (parseInt(y.readingNo, 10) || 0); });
  return ewOk_({ books: books, units: units, readings: readings, words: words, count: words.length, empty: words.length ? '' : 'NO_VOCAB' });
}

function ewJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ewRun_(fn, args) {
  var name = String(fn || '');
  var f = Object.prototype.hasOwnProperty.call(EW_API, name) ? EW_API[name] : null;
  if (typeof f !== 'function') {
    return { ok: false, code: 'NOROUTE', error: '지원하지 않는 호출입니다: ' + name };
  }
  try {
    var out = args === undefined || args === null ? {} : args;
    if (Object.prototype.toString.call(out) !== '[object Array]') out = [out];
    return f.apply(null, out);
  } catch (e) {
    return { ok: false, code: (e && e.ewCode) || 'ERR', error: String((e && e.message) || e) };
  }
}

function doPost(e) {
  var body = {};
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '';
    body = raw ? JSON.parse(raw) : {};
  } catch (err) {
    return ewJson_({ ok: false, code: 'BAD_JSON', error: '요청을 읽지 못했습니다.' });
  }
  var fn = body.fn || body.api || '';
  var args;
  if (Object.prototype.toString.call(body.args) === '[object Array]') args = body.args;
  else if (body.arg !== undefined) args = [body.arg];
  else args = [body];
  if (body.bridge === 1 || body.bridge === '1') {
    /* bridge 는 key 를 함께 보낸다. 함수 자체가 핀으로 인증하므로 key 는 쓰지 않는다. */
  }
  return ewJson_(ewRun_(fn, args));
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  var fn = p.fn || p.api || '';
  if (!fn) {
    return ewJson_({ ok: true, app: 'WINNERS 영어 채점', version: EW.VERSION, today: ewToday_(),
      hint: '이 주소는 영어 채점 웹앱의 서버입니다. 화면(english-wrong.html)에서 호출합니다.' });
  }
  return ewJson_(ewRun_(fn, [p]));
}

/* 편의: 스프레드시트 메뉴에서 첫 설치/점검 */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('영어 채점')
      .addItem('시트·샘플 준비', 'ewSetup')
      .addItem('상태 점검', 'ewHealthLog')
      .addToUi();
  } catch (e) { }
}

function ewSetup() {
  var ch = ewEnsure_();
  ewHealthLog(ch ? '시트를 새로 만들고 샘플 교재를 넣었습니다.' : '이미 준비되어 있습니다.');
}

function ewHealthLog(prefix) {
  var r = ewWbHealth({});
  var lines = [prefix || '', '버전 ' + r.version + ' · 학생 ' + r.students + '명 · 교재 ' + r.books + '권'];
  for (var k in r.sheets) lines.push(k + ': ' + r.sheets[k] + '행');
  var msg = lines.join('\n');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
  return r;
}

/* ══════════════════════════════════════════════════════════════════
   통합 숙제 제출 (hwu*) — 2026-12-23 (GAS 배포 v26) · 신규
   ──────────────────────────────────────────────────────────────────
   · 학생 통합 입구(hw.html)에서 [수학]·[클리닉] 숙제 사진을 올리면
     Drive 「WINNERS_통합숙제」/YYYY-MM-DD/{submitId}_{학생명}_{과목}/P01.jpg… 와
     시트 「통합_숙제제출」 에 한 줄로 저장한다.
   · 원장(math-wrong.html [숙제 검사] 탭) · 황인태 선생님(math-hw-check.html)이
     제출 사진을 보고 검수 상태(검수완료/부족분/재제출필요)를 남긴다.
   · 기존 영어 단어숙제(ew*) 코드는 건드리지 않는다 — 함수 이름은 모두 hwu 로 시작한다.
   · 보고 대상(reportTarget) 자동 규칙:
       클리닉(학년 무관)                          → 권유리+원장
       수학 + (고1·고2·고3 또는 [고등] 체크 Y)      → 황인태+원장
       그 밖의 수학                                → 원장
   · 색인(EW_API)에 hwuHealth·hwuStudents·hwuStudentHome·hwuUploadStart·hwuUploadPhoto·
     hwuFinish·hwuList·hwuReview·hwuPhoto 를 등록한다.
   ══════════════════════════════════════════════════════════════════ */

var HWU = {
  VERSION: 'hwu-11',
  /* hwu-11 (2026-12-30) — 수능 독해 FLOW 1·2·3 숙제: 비공개 탭「FLOW_해석정답」(전문해석 원문·STEP 정답 JSON) */
  FLOW_SHEET: 'FLOW_해석정답',
  FLOW_HDR: ['readingId', 'level', 'unitNo', 'unitName', 'readingNo', 'title', 'passagePage', 'step12Page', 'step3Page', 'checkPage', 'sentencesJson', 'step1Json', 'step2Json', 'step3Json', 'updatedAt'],
  SHEET: '통합_숙제제출',
  FOLDER_NAME: 'WINNERS_통합숙제',
  FOLDER_PROP: 'HWU_ROOT_FOLDER_ID',
  MAX_PHOTOS: 10,                  /* 한 제출에 받는 사진 수 상한 — 화면·서버 모두 10장 강제 (v30) */
  MAX_DONE_PAGES: 200,             /* 푼 쪽수 수동 입력 상한 (v30) */
  MAX_PAGE_SPAN: 30,               /* 한 범위(a~b) 최대 쪽수 (v30) */
  MAX_PAGES_TOTAL: 12,             /* 한 제출 최대 쪽수 (v30) */
  MAX_PAGE_NO: 2000,               /* 쪽 번호 상한 (v30) */
  MAX_B64: 12 * 1024 * 1024,       /* 사진 1장 상한(원본 바이트) — 영어 단어숙제와 같다 */
  REVIEW_PENDING: '검수대기',
  REVIEW_OK: '통과',
  REVIEW_NEED: '보완필요',
  TEACHER_SHEET: 'WINNERS_수학선생님_v1',
  CLINIC_SS: '1YaRnL-ZWPUlwlVowDJ1TBIxzYGiHrGH0Xjf88TKOdFM',   /* 클리닉 대상 명단: WINNERS_클리닉「학생」.books */
  CLINIC_SHEET: '학생',
  /* v28 — AI 1차 채점: 수학 교재 구조·빠른정답 시트(하와이매쓰_학원자동관리) */
  AK_SHEET: 'WINNERS_수학빠른정답_v1',
  BOOK_SHEET: 'WINNERS_수학교재_구조_v1',
  AI_MAX_PHOTOS: 10,                /* v30 — 10장까지 AI 에 보낸다 */
  AI_MAX_PAGES: 12,
  AI_MAX_QUESTIONS: 80,
  AI_MAX_DETAIL: 12000,   /* hwu-11 — FLOW 해석 상세(문장별 official·first·second·hint)까지 담도록 6000→12000 */
  AI_RETRY_WAITS: [1500, 3500],     /* 429·네트워크 실패 시 지수 백오프(최대 2회 재시도) */
  AI_ERR_NOTE: '선생님이 직접 확인해 드릴게요.',
  /* v34 — AI 판독(블라인드)과 코드 O/X 판정 분리 · 사진 1장씩 병렬(1차 flash-lite) ·
     오답/unclear/객관식 숫자만/누락/판독실패가 있는 쪽만 상위 flash 로 1회 재판독(적응형 에스컬레이션) */
  /* v35 — 899류 판독 보완: 보기 번호·텍스트를 감싼 동그라미는 circledOption 으로 확정 · 여백 계산 메모와 답안 동그라미 구분 ·
     객관식 보기 값 전사(options)와 writtenValue 유일 일치 → 그 보기 번호로 O/X 판정(애매·불일치는 ? 유지) ·
     choice-num-only 재판독은 ? 판정 문항만 · 업로드 가속: 화면이 만든 submitId 로 hwuUploadPhoto 가 빈 제출 폴더를 대신 만든다(autoCreate) */
  AI_DETAIL_V: 37,          /* hwu-10 — 하위번호('1-1'·'3-1') 누락 캐시 무효화 (hwu-7 에서 36) */
  AI_MODEL_FAST: 'gemini-flash-lite-latest',                 /* 1차 판독(쪽별 병렬) */
  AI_MODEL_ESC: ['gemini-3.5-flash'],                       /* 2차 에스컬레이션 후보 — 2026-12-25 실측: gemini-3.5-flash 200·5.6초 / 2.5-flash 404 / gemini-flash-latest(3.8)는 50~150초로 느려 제외(HWU_ESC_MODEL 로 변경 가능) */
  AI_MODEL_ESC_PROP: 'HWU_ESC_MODEL',                        /* 스크립트 속성으로 2차 모델을 바꿀 수 있다 */
  AI_MAX_OUT_TOKENS: 4096,                                   /* 판독 응답 최대 토큰 */
  AI_ESC_RETRIES: 1,                                         /* 2차 에스컬레이션 재시도 횟수 — 실패해도 1차 판독 유지(지연 묶음) */
  AI_ESC_DOWN_PROP: 'HWU_ESC_DOWN_V2',                       /* 잠시 쉬는(429·5xx·404) 에스컬레이션 모델 기억 */
  /* v29 — 진행 중인 책 · 일일 기준 쪽수 주간 누적 · 오늘 숙제 없음 */
  SETTINGS_SHEET: '통합_숙제설정',
  NOHW_SHEET: '통합_숙제없음',
  START_DATE: '2026-12-28',                                  /* 주간 누적 1주차 시작(월) — 이전 날짜는 세팅 기간으로 집계 제외 */
  DEFAULT_TARGET: { '초등': 2, '중등': 4, '고등': 0 },       /* 고등 0 = 자율(목표 미계산) */
  DEFAULT_WEEKEND: { '초등': false, '중등': true, '고등': false },
  SPECIAL_TARGET: { '김아린': { pages: 4, weekend: true } }, /* 예외 — 김아린만 주말 포함 하루 4쪽(2장) */
  SEED_STUDENT: { studentId: 'ST040', studentName: '김아린', pages: 4, weekend: true },
  MAX_BOOKS: 20,
  MAX_BOOK_NAME: 60,
  MAX_TARGET: 100
};

/* 「통합_숙제제출」 머리글 — 순서를 바꾸지 말고 뒤에만 덧붙인다.
   (reviewResult 는 검수 버튼 이름: 검수완료 | 부족분 | 재제출필요 — T열,
    U열 hasSolution: Y|N|'' · V열 solutionReason — 2026-12-23 배포 v27 에서 덧붙인 열,
    W~AD열 AI 1차 채점 — 2026-12-24 배포 v28 에서 덧붙인 열 · A~V 22열은 그대로) */
var HWU_HDR = ['submitId', 'submittedAt', 'date', 'studentId', 'studentName', 'grade', 'subject',
  'isHighSchool', 'bookOrNote', 'pageInfo', 'photoCount', 'photoIds', 'folderId', 'reportTarget',
  'reviewStatus', 'reviewNote', 'reviewedBy', 'reviewedAt', 'sentAljaAt', 'reviewResult',
  'hasSolution', 'solutionReason',
  'aiStatus', 'aiWrongNumbers', 'aiWrongCount', 'aiTotalCount', 'aiWrongRate', 'aiSolOk', 'aiSolNote', 'aiDetailJson',
  'donePages', 'flowJson'];   /* AF열 flowJson — hwu-11 FLOW 숙제 메타(level·type·pages·transCount·readingId) */

/* v29 — 「통합_숙제설정」(학생별 진행 책·기준 쪽수·주말 포함) · 「통합_숙제없음」(선생님 화면 전용 체크) 머리글 */
var HWU_SETTINGS_HDR = ['studentId', 'studentName', 'activeBooksJson', 'dailyTargetPages', 'includeWeekend',
  'updatedAt', 'updatedBy'];
var HWU_NOHW_HDR = ['date', 'studentId', 'studentName', 'note', 'updatedAt', 'updatedBy'];

/* ── 작은 도우미 ─────────────────────────────────────────────── */

/** 풀이과정 있음(Y)/없음(N) — 그 밖의 값은 '' (기록 없음) */
function hwuSol_(v) {
  var s = String(ewNorm_(v)).toUpperCase();
  return (s === 'Y' || s === 'N') ? s : '';
}

/** 제출 시 hasSolution — 수학만 받고 클리닉은 '' */
function hwuSolForSubmit_(subject, v) {
  return subject === '수학' ? hwuSol_(v) : '';
}

function hwuIsHighGrade_(g) {
  var s = ewNorm_(g).replace(/\s+/g, '');
  return /^고[1-3]$/.test(s) || s.indexOf('고등') === 0;
}

/** 이름 비교용 키(공백 제거) */
function hwuNameKey_(name) {
  return String(ewNorm_(name)).replace(/\s+/g, '');
}

/** 재원상태가 퇴원·휴원 등이면 숙제 검사 명단에서 숨긴다. 빈 칸은 기존 재원생과 같게 활성으로 본다. */
function hwuInactiveStudent_(s) {
  var st = String(ewNorm_(s && s.status)).replace(/\s+/g, '');
  if (!st) return false;
  return st.indexOf('퇴원') >= 0 || st.indexOf('휴원') >= 0 || st.indexOf('비활성') >= 0
    || st.indexOf('미재원') >= 0 || String(st).toUpperCase() === 'N';
}

/** WINNERS_클리닉 「학생」 탭에서 books 가 배정된 active 학생 이름 키 → { 이름키: 1 } */
function hwuClinicTargetNames_() {
  var names = {};
  try {
    var ss = SpreadsheetApp.openById(HWU.CLINIC_SS);
    var sh = ss.getSheetByName(HWU.CLINIC_SHEET);
    if (!sh) return names;
    var vals = sh.getDataRange().getValues() || [];
    if (!vals.length) return names;
    var head = (vals[0] || []).map(function (h) { return String(ewNorm_(h)).toLowerCase(); });
    var iName = head.indexOf('name'), iBooks = head.indexOf('books'), iActive = head.indexOf('active');
    if (iName < 0 || iBooks < 0) return names;
    for (var i = 1; i < vals.length; i++) {
      var r = vals[i] || [];
      var key = hwuNameKey_(r[iName]);
      if (!key) continue;
      if (iActive >= 0 && String(ewNorm_(r[iActive])).toUpperCase() === 'N') continue;
      if (ewNorm_(r[iBooks])) names[key] = 1;
    }
  } catch (e) { }
  return names;
}

/** WINNERS_클리닉 「학생」 탭에서 같은 이름의 active 를 N 으로 바꾼다(행 삭제 없음). */
function hwuClinicHideByName_(name) {
  try {
    var key = hwuNameKey_(name);
    if (!key) return false;
    var ss = SpreadsheetApp.openById(HWU.CLINIC_SS);
    var sh = ss.getSheetByName(HWU.CLINIC_SHEET);
    if (!sh) return false;
    var vals = sh.getDataRange().getValues() || [];
    if (!vals.length) return false;
    var head = (vals[0] || []).map(function (h) { return String(ewNorm_(h)).toLowerCase(); });
    var iName = head.indexOf('name'), iActive = head.indexOf('active');
    if (iName < 0 || iActive < 0) return false;
    var changed = false;
    for (var i = 1; i < vals.length; i++) {
      var r = vals[i] || [];
      if (hwuNameKey_(r[iName]) !== key) continue;
      if (String(ewNorm_(r[iActive])).toUpperCase() === 'N') continue;
      sh.getRange(i + 1, iActive + 1).setValue('N');
      changed = true;
    }
    return changed;
  } catch (e) { return false; }
}

/** 보고 대상 자동 계산 — 지희 님 확정 규칙 */
function hwuReportTarget_(subject, grade, isHigh) {
  if (subject === '클리닉') return '권유리+원장';
  if (subject === '수학' && (hwuIsHighGrade_(grade) || String(isHigh || '').toUpperCase() === 'Y')) return '황인태+원장';
  return '원장';
}

function hwuOk_(obj) {
  var o = obj || {};
  o.ok = true;
  o.hwu = HWU.VERSION;
  o.version = EW.VERSION;
  return o;
}

function hwuRoot_() {
  var id = ewPropGet_(HWU.FOLDER_PROP);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var it = DriveApp.getFoldersByName(HWU.FOLDER_NAME);
  var f = it.hasNext() ? it.next() : DriveApp.createFolder(HWU.FOLDER_NAME);
  try { PropertiesService.getScriptProperties().setProperty(HWU.FOLDER_PROP, f.getId()); } catch (e2) { }
  return f;
}

/** 「통합_숙제제출」 W~AD열(30열)이 들어가도록 그리드 열을 늘리고 머리글을 덧붙인다. A~V 22열과 값은 건드리지 않는다. (v28) */
function hwuEnsureAiCols_() {
  try {
    var sh = ewSs_().getSheetByName(HWU.SHEET);
    var need = HWU_HDR.length;
    if (sh && typeof sh.getMaxColumns === 'function') {
      var mc = sh.getMaxColumns();
      if (mc < need && typeof sh.insertColumnsAfter === 'function') sh.insertColumnsAfter(mc, need - mc);
    }
    ewEnsureCols_(HWU.SHEET, HWU_HDR);
    /* v30 — aiWrongNumbers 열은 텍스트 서식('@'): "879, 880" 을 Sheets 가 숫자로 바꿔 쉼표를 없애지 못하게 한다.
       (한 번만 적용 — 스크립트 속성 HWU_XFMT_V30 로 기억해 매 호출 비용을 줄인다) */
    try {
      if (!ewPropGet_('HWU_XFMT_V30')) {
        var wCol = HWU_HDR.indexOf('aiWrongNumbers') + 1;
        if (wCol > 0 && sh && typeof sh.getMaxRows === 'function' && typeof sh.getRange === 'function') {
          var wRng = sh.getRange(2, wCol, Math.max(1, sh.getMaxRows() - 1), 1);
          if (wRng && typeof wRng.setNumberFormat === 'function') {
            wRng.setNumberFormat('@');
            try { PropertiesService.getScriptProperties().setProperty('HWU_XFMT_V30', '1'); } catch (ePr) { }
          }
        }
      }
    } catch (eFmt) { }
  } catch (e) { }
}

function hwuSub_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

/** submitId(HWU-YYYYMMDD-XXXX) 로 제출 폴더 찾기 — 「YYYY-MM-DD/{submitId}_{학생명}_{과목}」 */
function hwuFindFolder_(submitId) {
  var sid = String(submitId || '').toUpperCase();
  var ds = sid.split('-');
  var ymd = ds.length >= 2 ? ds[1] : '';
  var dateName = ymd.length === 8 ? (ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8)) : '';
  var root;
  try { root = hwuRoot_(); } catch (e) { return null; }
  var day = null;
  if (dateName) {
    var it = root.getFoldersByName(dateName);
    if (it.hasNext()) day = it.next();
  }
  if (day) {
    var subs = day.getFolders();
    while (subs.hasNext()) {
      var f = subs.next();
      var nm = f.getName();
      if (nm.indexOf(sid + '_') === 0 || nm === sid) return f;
    }
  }
  return null;
}

function hwuNewId_() {
  var d = ewToday_().replace(/-/g, '');
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var s = '';
  for (var i = 0; i < 4; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return 'HWU-' + d + '-' + s;
}

/** 사진 파일들의 md5 목록 (실패하면 이름·크기 대체) — v30 중복 제출 판별·채점 캐시 키 */
function hwuFileMd5List_(files) {
  var out = [];
  for (var i = 0; i < files.length; i++) {
    var h = '';
    try { h = files[i].getMd5(); } catch (e) { h = ''; }
    if (!h) { try { h = 'sz' + files[i].getSize() + ':' + files[i].getName(); } catch (e2) { h = ''; } }
    out.push(h);
  }
  return out;
}

/** 같은 날 같은 학생 · 같은 과목 · 같은 교재 · 같은 쪽수 · 같은 사진(md5)으로 이미 제출했는지 (v30) */
function hwuFindDuplicate_(rd, studentId, subject, bookVal, pageKey, files) {
  try {
    var mine = hwuFileMd5List_(files);
    if (!mine.length) return false;
    var sig = mine.join('|');
    var today = ewToday_();
    for (var i = rd.rows.length - 1; i >= 0 && i >= rd.rows.length - 15; i--) {
      var o = ewRow_(rd, rd.rows[i]);
      if (!ewNorm_(o.submitId)) continue;
      if (ewDateStr_(o.date) !== today) continue;
      if (String(ewNorm_(o.studentId)).toUpperCase() !== String(studentId).toUpperCase()) continue;
      if (ewNorm_(o.subject) !== subject) continue;
      if (ewNorm_(o.bookOrNote) !== bookVal) continue;
      if (hwuPages_(o.pageInfo).join(',') !== pageKey) continue;
      if ((parseInt(o.photoCount, 10) || 0) !== files.length) continue;
      var fo = hwuFindFolder_(ewNorm_(o.submitId));
      if (!fo) continue;
      var fs = [], it = fo.getFiles();
      while (it.hasNext()) { var f = it.next(); if (/^P\d+\.(jpg|jpeg|png)$/i.test(f.getName())) fs.push(f); }
      fs.sort(function (x, y) { return x.getName() < y.getName() ? -1 : (x.getName() > y.getName() ? 1 : 0); });
      if (hwuFileMd5List_(fs).join('|') === sig) return true;
    }
  } catch (e) { }
  return false;
}

/** 제출 한 줄 → 화면/API 용 */
function hwuRowOut_(o) {
  var ids = String(o.photoIds || '').split(',').filter(function (x) { return !!x; });
  var out = {
    submitId: ewNorm_(o.submitId), submittedAt: ewAtStr_(o.submittedAt), date: ewDateStr_(o.date),
    studentId: ewNorm_(o.studentId), studentName: ewNorm_(o.studentName), grade: ewNorm_(o.grade),
    subject: ewNorm_(o.subject), isHighSchool: String(ewNorm_(o.isHighSchool)).toUpperCase() === 'Y' ? 'Y' : 'N',
    bookOrNote: ewNorm_(o.bookOrNote), pageInfo: ewNorm_(o.pageInfo),
    photoCount: parseInt(o.photoCount, 10) || ids.length, photoIds: ids, folderId: ewNorm_(o.folderId),
    reportTarget: ewNorm_(o.reportTarget) || '원장',
    reviewStatus: ewNorm_(o.reviewStatus) || HWU.REVIEW_PENDING,
    reviewResult: ewNorm_(o.reviewResult), reviewNote: ewNorm_(o.reviewNote),
    reviewedBy: ewNorm_(o.reviewedBy), reviewedAt: ewAtStr_(o.reviewedAt), sentAljaAt: ewAtStr_(o.sentAljaAt),
    hasSolution: hwuSol_(o.hasSolution), solutionReason: ewNorm_(o.solutionReason),
    donePages: hwuAiInt_(o.donePages)   /* v29 — 푼 쪽수(한 쪽수) · '' = 미확인 */
  };
  /* v28 — AI 1차 채점 필드(W~AD) */
  var ai = hwuAiOut_(o);
  for (var ak in ai) if (Object.prototype.hasOwnProperty.call(ai, ak)) out[ak] = ai[ak];
  /* hwu-11 — FLOW 숙제 메타 + 학생 화면용 결과(flowResult: 정답·원문 없음) */
  var flRaw = ewNorm_(o.flowJson);
  if (flRaw) {
    var flObj = null;
    try { flObj = JSON.parse(flRaw); } catch (eFl) { flObj = null; }
    if (flObj && typeof flObj === 'object') {
      out.flow = flObj;
      if (out.aiDetail && out.aiDetail.flowPub) out.flowResult = out.aiDetail.flowPub;
    }
  }
  return out;
}

/** 검수 화면 권한 — 원장(전체) · 황인태(황인태+원장 대상만). 그 밖의 PIN 은 막는다. */
function hwuTeacher_(pin) {
  var p = String(pin == null ? '' : pin).replace(/[^0-9]/g, '');
  if (!/^[0-9]{4}$/.test(p)) throw ewErr_('선생님 PIN 4자리를 넣어 주세요.', 'BAD_PIN');
  var name = '';
  try {
    var rd = ewRead_(HWU.TEACHER_SHEET, ['슬롯', '이름', '핀', '사용', '메모', '공개범위']);
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (ewNorm_(o['핀']).replace(/[^0-9]/g, '') !== p) continue;
      if (String(ewNorm_(o['사용'])).toUpperCase() === 'N') continue;
      name = ewNorm_(o['이름']);
      break;
    }
  } catch (e) { name = ''; }
  if (!name) {
    if (p === '0524') name = '원장';
    else if (p === '5437') name = '황인태';
  }
  var admin = (name === '원장');
  if (!admin && name !== '황인태') {
    throw ewErr_('이 화면은 황인태 선생님과 원장님만 쓸 수 있습니다.', 'AUTH');
  }
  return { name: name, role: admin ? 'admin' : 'teacher', admin: admin, pin: p,
           restrict: admin ? '' : '황인태+원장' };
}

/* ── ① 상태 점검 ─────────────────────────────────────────────── */

function hwuHealth(a) {
  a = a || {};
  var cnt = 0, sc = 0, nSet = 0, nNo = 0;
  hwuEnsureTabs_();
  try { hwuSeedSettings_(); } catch (eS) { }
  try { hwuEnsureAiCols_(); } catch (eC) { }
  try {
    var rd = ewRead_(HWU.SHEET, HWU_HDR);
    for (var i = 0; i < rd.rows.length; i++) {
      if (ewNorm_(ewRow_(rd, rd.rows[i]).submitId)) cnt++;
    }
  } catch (e) { }
  try { nSet = Number(Object.keys(hwuReadSettings_()).length) || 0; } catch (e3) { }
  try { nNo = Number(Object.keys(hwuReadNoHw_()).length) || 0; } catch (e4) { }
  try { sc = ewStudents_().length; } catch (e2) { }
  var flowN = 0;
  try { var fsh = ewSs_().getSheetByName(HWU.FLOW_SHEET); flowN = fsh ? Math.max(0, fsh.getLastRow() - 1) : 0; } catch (eF5) { }
  return hwuOk_({ app: 'WINNERS 통합 숙제', today: ewToday_(), sheet: HWU.SHEET,
                  folder: HWU.FOLDER_NAME, students: sc, rows: cnt,
                  settingsSheet: HWU.SETTINGS_SHEET, settings: nSet, noHwSheet: HWU.NOHW_SHEET, noHw: nNo,
                  flowSheet: HWU.FLOW_SHEET, flowReadings: flowN,
                  startDate: HWU.START_DATE });
}

/* ── ② 학생 PIN 조회 (공용 PIN 4자리 — 형제·이름 구분) ───────────── */

function hwuStudents(a) {
  a = a || {};
  var pin = String(a.pin == null ? '' : a.pin).replace(/[^0-9]/g, '');
  if (!/^[0-9]{4}$/.test(pin)) throw ewErr_('PIN(출결번호) 4자리를 눌러 주세요.', 'BAD_PIN');
  var all = ewStudents_();
  var exact = [], testAny = [];
  for (var i = 0; i < all.length; i++) {
    var s = all[i];
    var att = String(s.att == null ? '' : s.att).replace(/[^0-9]/g, '');
    var hit = !!att && (att === pin || att.slice(-4) === pin);
    if (ewIsTestAccount_(s)) {
      if (!att) { if (pin === '0000') testAny.push(s); }
      else if (hit) exact.push(s);
    } else if (hit) exact.push(s);
  }
  var list = exact.length ? exact : testAny;
  var out = [];
  for (var j = 0; j < list.length; j++) {
    var x = list[j];
    out.push({ id: x.id, name: x.name, grade: x.grade, cls: x.cls, course: x.course,
               english: ewEnglishCourse_(x), high: hwuIsHighGrade_(x.grade) });
  }
  return hwuOk_({ students: out, count: out.length });
}

/* ── ③ 학생 홈 — 학년(승급 후 C열) · 오늘 영어 단어숙제 · 오늘 낸 숙제 ── */

function hwuStudentHome(a) {
  a = a || {};
  var s = ewHwStudent_({ studentId: a.studentId, code: a.pin });
  var today = ewToday_();

  /* 오늘 배정된 영어 단어숙제 (영어_숙제배정 — kind=word, due=오늘) */
  var wordRows = [];
  try {
    var rows = ewHwRowsFor_(s.id) || [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.kind !== 'word') continue;
      var due = String(r.due || '').slice(0, 10);
      if (due !== today) continue;
      wordRows.push({ vocabId: r.vocabId, vocabTitle: r.vocabTitle, days: r.days || [], due: due,
                      done: !!r.done, doneDays: r.doneDays || [], remainingDays: r.remainingDays || [],
                      totalDays: r.totalDays || 0, doneAt: r.doneAt || '' });
    }
  } catch (e) { wordRows = []; }

  /* 오늘 낸 통합 숙제(수학·클리닉) + v29 주간 누적용 일별 쪽수 */
  var subs = [];
  var rdHwu = null;
  try { rdHwu = ewRead_(HWU.SHEET, HWU_HDR); } catch (eRd) { rdHwu = null; }
  try {
    if (rdHwu) {
      for (var k = rdHwu.rows.length - 1; k >= 0 && subs.length < 10; k--) {
        var o = ewRow_(rdHwu, rdHwu.rows[k]);
        if (!ewNorm_(o.submitId)) continue;
        if (String(ewNorm_(o.studentId)).toUpperCase() !== String(s.id).toUpperCase()) continue;
        if (ewDateStr_(o.date) !== today) continue;
        var ro = hwuRowOut_(o);
        subs.push({ submitId: ro.submitId, submittedAt: ro.submittedAt, subject: ro.subject,
                    isHighSchool: ro.isHighSchool, photoCount: ro.photoCount, bookOrNote: ro.bookOrNote,
                    pageInfo: ro.pageInfo, donePages: ro.donePages,
                    hasSolution: ro.hasSolution, solutionReason: ro.solutionReason,
                    reviewStatus: ro.reviewStatus, reviewResult: ro.reviewResult,
                    reviewNote: ro.reviewNote, reportTarget: ro.reportTarget,
                    aiStatus: ro.aiStatus, aiWrongNumbers: ro.aiWrongNumbers, aiWrongCount: ro.aiWrongCount,
                    aiTotalCount: ro.aiTotalCount, aiWrongRate: ro.aiWrongRate,
                    aiUnclearNumbers: ro.aiUnclearNumbers, aiUnclearCount: ro.aiUnclearCount,
                    aiSolOk: ro.aiSolOk, aiSolNote: ro.aiSolNote,
                    flow: ro.flow || null, flowResult: ro.flowResult || null });
      }
    }
  } catch (e2) { subs = []; }

  /* v29 — 진행 중인 책(책 설정) · 일일 기준 쪽수 · 오늘/이번 주 누적 */
  var bookSettings = { activeBooks: [], dailyTargetPages: 0, includeWeekend: false, gradeGroup: '' };
  var progress = { active: false, startDate: HWU.START_DATE };
  var catalog = [];
  try {
    var smap = hwuReadSettings_();
    var eff = hwuEffective_(s, smap);
    bookSettings = { activeBooks: eff.activeBooks, dailyTargetPages: eff.dailyTargetPages,
                     includeWeekend: eff.includeWeekend, gradeGroup: eff.group, custom: eff.custom,
                     defaultPages: eff.defaultPages, defaultWeekend: eff.defaultWeekend };
    var nset = hwuReadNoHw_();
    var dm = {};
    try { dm = hwuDayMapFromRd_(rdHwu); } catch (eDm) { dm = {}; }
    progress = hwuProgressFor_(s, eff, dm, nset, today);
    var cands = hwuBookCands_();
    for (var cb = 0; cb < cands.length; cb++) catalog.push({ bookId: cands[cb].bookId, name: cands[cb].name });
  } catch (e3) { }

  return hwuOk_({
    today: today,
    student: { id: s.id, name: s.name, grade: s.grade, cls: s.cls, course: s.course,
               english: ewEnglishCourse_(s), high: hwuIsHighGrade_(s.grade) },
    wordHw: wordRows, wordHwCount: wordRows.length,
    todaySubs: subs,
    bookSettings: bookSettings, progress: progress, books: catalog, booksCount: catalog.length,
    startDate: HWU.START_DATE
  });
}

/* ── ④ 제출: 시작 → 사진 올리기 → 마무리 ────────────────────────── */

function hwuUploadStart(a) {
  a = a || {};
  var s = ewHwStudent_({ studentId: a.studentId, code: a.pin });
  var subject = ewNorm_(a.subject);
  if (subject !== '수학' && subject !== '클리닉' && subject !== '영어') throw ewErr_('과목을 [수학]·[클리닉]·[영어] 중에서 골라 주세요.', 'BAD_SUBJECT');
  var high = (subject === '수학' && (hwuIsHighGrade_(s.grade) || String(ewNorm_(a.isHighSchool)).toUpperCase() === 'Y')) ? 'Y' : 'N';
  var hasSolution = hwuSolForSubmit_(subject, a.hasSolution);
  var submitId = '', folder = null;
  var nm = String(s.name || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) || s.id;
  ewLock_(function () {
    for (var t = 0; t < 6; t++) {
      var id = hwuNewId_();
      if (hwuFindFolder_(id)) continue;
      var root = hwuRoot_();
      var day = hwuSub_(root, ewToday_());
      var f = day.createFolder(id + '_' + nm + '_' + subject);
      submitId = id; folder = f;
      break;
    }
  });
  if (!folder) throw ewErr_('제출 폴더를 만들지 못했습니다. 잠시 뒤 다시 해 보세요.', 'NO_FOLDER');
  return hwuOk_({ submitId: submitId, folderId: folder.getId(), folder: folder.getName(),
                  subject: subject, isHighSchool: high, hasSolution: hasSolution,
                  reportTarget: hwuReportTarget_(subject, s.grade, high), date: ewToday_(),
                  student: { id: s.id, name: s.name, grade: s.grade } });
}

/** v35 — 화면이 미리 만든 submitId 로 사진을 올릴 때 빈 제출 폴더(YYYY-MM-DD/{submitId}_{이름}_{과목})를 잠금 안에서 만든다.
    hwuUploadStart 왕복을 건너뛰고 사진부터 병렬 업로드하기 위한 것 — 이미 있으면 그대로 돌려준다. */
function hwuEnsureSubmitFolder_(s, submitId, subject) {
  var found = null;
  var sid = String(submitId || '').toUpperCase();
  ewLock_(function () {
    var f = hwuFindFolder_(sid);
    if (f) { found = f; return; }
    var nm = String((s && s.name) || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 20) || String((s && s.id) || '');
    var sjF = ewNorm_(subject);
    var subj = (sjF === '클리닉') ? '클리닉' : (sjF === '영어' ? '영어' : '수학');
    var ds = sid.split('-');
    var ymd = ds.length >= 2 ? ds[1] : '';
    var dateName = ymd.length === 8 ? (ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8)) : ewToday_();
    var root = hwuRoot_();
    var day = hwuSub_(root, dateName);
    found = day.createFolder(sid + '_' + nm + '_' + subj);
  });
  return found;
}

/** 사진 한 장 — submitId 폴더에 P01.jpg … (두 번째부터 P02…) · v35 autoCreate=1 이면 빈 제출 폴더를 대신 만든다 */
function hwuUploadPhoto(a) {
  a = a || {};
  var s = ewHwStudent_({ studentId: a.studentId, code: a.pin });
  var submitId = String(ewNorm_(a.submitId)).toUpperCase();
  if (!/^HWU-\d{8}-[A-Z0-9]{4}$/.test(submitId)) throw ewErr_('제출 번호가 올바르지 않습니다.', 'BAD_SUBMIT');
  var b64 = String(a.b64 || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!b64) throw ewErr_('올릴 사진이 없습니다.', 'NO_DATA');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length > HWU.MAX_B64) throw ewErr_('사진이 너무 큽니다(12MB 초과) — 조금 작게 찍어 주세요.', 'TOO_BIG');
  var idx = parseInt(a.idx, 10);
  /* v30 — 사진은 최대 10장: 11번째(idx 10 이상)는 서버에서도 거부한다 */
  if (isNaN(idx) || idx < 0 || idx >= HWU.MAX_PHOTOS) {
    throw ewErr_('사진은 최대 ' + HWU.MAX_PHOTOS + '장까지 올릴 수 있어요.', 'TOO_MANY_PHOTOS');
  }
  var folder = hwuFindFolder_(submitId);
  if (!folder && (String(a.autoCreate == null ? '' : a.autoCreate) === '1' || a.autoCreate === true)) {
    folder = hwuEnsureSubmitFolder_(s, submitId, a.subject);
  }
  if (!folder) throw ewErr_('제출 폴더를 찾지 못했습니다 — 처음부터 다시 해 주세요.', 'NO_FOLDER');
  var mime = ewNorm_(a.mime) || 'image/jpeg';
  var ext = mime.indexOf('png') >= 0 ? 'png' : 'jpg';
  var no = (idx + 1 < 10 ? '0' : '') + (idx + 1);
  var name = 'P' + no + '.' + ext;
  /* 다시 보낸 요청이면 이미 올라간 같은 이름·같은 크기 파일을 그대로 돌려준다(중복 방지) */
  var prev = folder.getFilesByName(name);
  while (prev.hasNext()) {
    var pf = prev.next();
    if (pf.getSize() === bytes.length) {
      return hwuOk_({ submitId: submitId, fileId: pf.getId(), name: name, bytes: bytes.length, idx: idx, reused: true });
    }
    try { pf.setTrashed(true); } catch (eT) { }
  }
  var haveCnt = 0, itCnt = folder.getFiles();
  while (itCnt.hasNext()) { var cf = itCnt.next(); if (/^P\d+\.(jpg|jpeg|png)$/i.test(cf.getName())) haveCnt++; }
  if (haveCnt >= HWU.MAX_PHOTOS) throw ewErr_('사진은 최대 ' + HWU.MAX_PHOTOS + '장까지 올릴 수 있어요.', 'TOO_MANY_PHOTOS');
  var blob = Utilities.newBlob(bytes, mime, name);
  var f = folder.createFile(blob);
  return hwuOk_({ submitId: submitId, fileId: f.getId(), name: name, bytes: bytes.length, idx: idx });
}

/** 숙제 마무리 — 시트 「통합_숙제제출」 한 줄 추가(같은 submitId 는 한 번만) */
function hwuFinish(a) {
  a = a || {};
  var s = ewHwStudent_({ studentId: a.studentId, code: a.pin });
  var submitId = String(ewNorm_(a.submitId)).toUpperCase();
  if (!/^HWU-\d{8}-[A-Z0-9]{4}$/.test(submitId)) throw ewErr_('제출 번호가 올바르지 않습니다.', 'BAD_SUBMIT');
  hwuEnsureAiCols_();
  var rd = ewRead_(HWU.SHEET, HWU_HDR);
  for (var i = 0; i < rd.rows.length; i++) {
    var o0 = ewRow_(rd, rd.rows[i]);
    if (String(ewNorm_(o0.submitId)).toUpperCase() !== submitId) continue;
    var prevRow = hwuRowOut_(o0);
    return hwuOk_({ submitId: submitId, existing: true, row: prevRow, reportTarget: prevRow.reportTarget,
                    message: '이미 접수된 제출입니다.' });
  }
  var subject = ewNorm_(a.subject);
  if (subject !== '수학' && subject !== '클리닉' && subject !== '영어') throw ewErr_('과목을 [수학]·[클리닉]·[영어] 중에서 골라 주세요.', 'BAD_SUBJECT');
  var bookVal = String(a.bookOrNote == null ? '' : a.bookOrNote).replace(/\s+/g, ' ').trim().slice(0, 120);
  var pageVal = String(a.pageInfo == null ? '' : a.pageInfo).replace(/\s+/g, ' ').trim().slice(0, 60);
  /* v30 — 채점 불가 상태로 조용히 제출되지 않도록: 수학은 교재·쪽수 필수, 쪽수 범위 검증 */
  if (subject === '수학') {
    if (!bookVal) throw ewErr_('교재명을 적어 주세요 — 교재를 알아야 정답과 대조해 채점할 수 있어요.', 'NEED_BOOK');
    if (!pageVal) throw ewErr_('쪽수를 적어 주세요 — 쪽수를 알아야 채점할 수 있어요. 예: 32~35쪽', 'NEED_PAGE');
  }
  var pageCheck = pageVal ? hwuParsePages_(pageVal) : { ok: false, code: 'NEED_PAGE', error: '쪽수를 적어 주세요. 예: 32~35쪽' };
  if (pageVal && !pageCheck.ok) throw ewErr_(pageCheck.error, pageCheck.code);
  if (subject === '수학' && !pageCheck.ok) throw ewErr_(pageCheck.error || '쪽수를 적어 주세요.', pageCheck.code || 'NEED_PAGE');
  /* hwu-11 — 수능독해 FLOW: 레벨·유형·쪽수 검증 → flowMeta */
  var flowMeta = null;
  if (subject === '영어') {
    var fLv = parseInt(a.flowLevel, 10) || 0;
    if (!(fLv >= 1 && fLv <= 3)) throw ewErr_('FLOW 레벨(1·2·3)을 골라 주세요.', 'BAD_FLOW');
    var fType = ewNorm_(a.flowType);
    if (fType !== 'trans' && fType !== 'prob' && fType !== 'both') throw ewErr_('FLOW 제출 유형(해석 쓰기·문제 풀이·둘 다)을 골라 주세요.', 'BAD_FLOW');
    var fMode = ewNorm_(a.flowTransMode) === 'two' ? 'two' : 'simple';
    if (!pageCheck.ok) throw ewErr_('쪽수를 적어 주세요 — 예: 124~126', 'NEED_PAGE');
    var fData = hwuFlowReadData_();
    var fCand = hwuFlowResolve_(fData, fLv, pageCheck.pages);
    if (!fCand.length) throw ewErr_('FLOW ' + fLv + '에서 채점 대상이 되는 쪽수가 아니에요. 해석은 지문 쪽, 문제는 STEP1·2·STEP3 쪽으로 넣어 주세요. 예: 124~126', 'FLOW_NO_READING');
    if (fCand.length > 1) throw ewErr_('한 번에 한 지문만 낼 수 있어요 — 쪽수 범위를 한 지문 안(예: 124~126)으로 맞춰 주세요.', 'FLOW_MULTI');
    var fC = fCand[0];
    var wantT = (fType === 'trans' || fType === 'both'), wantP = (fType === 'prob' || fType === 'both');
    if (wantT && !fC.doTrans) throw ewErr_('해석 쓰기인데 지문 쪽(p.' + fC.r.passagePage + ')이 쪽수 범위에 없어요.', 'FLOW_PAGES');
    if (wantP && !(fC.doProb12 || fC.doProb3)) throw ewErr_('문제 풀이인데 문제 쪽(p.' + fC.r.step12Page + '~' + fC.r.step3Page + ')이 쪽수 범위에 없어요.', 'FLOW_PAGES');
    flowMeta = { v: 1, lv: fLv, type: fType, mode: fMode, pages: pageCheck.pages, pagesText: pageVal,
      readingId: fC.r.id, doTrans: wantT && fC.doTrans, doProb12: wantP && fC.doProb12, doProb3: wantP && fC.doProb3,
      transCount: 0 };
    bookVal = '수능독해 FLOW ' + fLv;
  }
  /* v30 — 푼 쪽수 수동 입력 상한(1~MAX_DONE_PAGES) · 0쪽 저장 차단 */
  var rawDone = String(a.donePages == null ? '' : a.donePages).replace(/\s+/g, '');
  if (subject === '수학' && rawDone !== '') {
    var dnCheck = hwuAiInt_(rawDone);
    if (dnCheck === '' || dnCheck < 1 || dnCheck > HWU.MAX_DONE_PAGES) {
      throw ewErr_('푼 쪽수는 1~' + HWU.MAX_DONE_PAGES + '쪽 사이로 넣어 주세요.', 'BAD_DONE_PAGES');
    }
  }
  var folder = hwuFindFolder_(submitId);
  if (!folder) throw ewErr_('제출 폴더를 찾지 못했습니다 — 처음부터 다시 해 주세요.', 'NO_FOLDER');

  var files = [], it = folder.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    if (/^P\d+\.(jpg|jpeg|png)$/i.test(f.getName())) files.push(f);
  }
  files.sort(function (x, y) { return x.getName() < y.getName() ? -1 : (x.getName() > y.getName() ? 1 : 0); });
  if (!files.length) throw ewErr_('올린 사진이 없습니다. 사진을 한 장 이상 올려 주세요.', 'NO_PHOTO');
  if (files.length > HWU.MAX_PHOTOS) throw ewErr_('사진은 최대 ' + HWU.MAX_PHOTOS + '장까지 올릴 수 있어요.', 'TOO_MANY_PHOTOS');
  /* hwu-11 — FLOW 사진 분리(해석 사진 앞, 문제 사진 뒤) */
  var flowVal = '';
  if (flowMeta) {
    var phN = files.length;
    if (flowMeta.type === 'trans') flowMeta.transCount = phN;
    else if (flowMeta.type === 'prob') flowMeta.transCount = 0;
    else {
      var tt = parseInt(a.flowTransCount, 10) || 0;
      if (!(tt >= 1 && tt < phN)) throw ewErr_('해석 사진과 문제 사진을 각각 1장 이상 올려 주세요.', 'FLOW_PHOTOS');
      flowMeta.transCount = tt;
    }
    flowVal = JSON.stringify(flowMeta);
  }
  /* v30 — 같은 날 같은 학생이 같은 교재·쪽수·같은 사진(md5)으로 이미 낸 숙제면 중복 제출로 막는다 */
  if (hwuFindDuplicate_(rd, s.id, subject, bookVal, pageCheck.ok ? pageCheck.pages.join(',') : '', files)) {
    try { folder.setTrashed(true); } catch (eDup) { }
    throw ewErr_('같은 사진·같은 쪽수로 이미 제출한 숙제가 있어요. 다시 낼 필요 없어요.', 'DUPLICATE');
  }
  var ids = [];
  for (var j = 0; j < files.length; j++) ids.push(files[j].getId());

  var high = (subject === '수학' && (hwuIsHighGrade_(s.grade) || String(ewNorm_(a.isHighSchool)).toUpperCase() === 'Y')) ? 'Y' : 'N';
  var one = {
    submitId: submitId, submittedAt: ewNow_(), date: ewToday_(),
    studentId: s.id, studentName: s.name, grade: s.grade,
    subject: subject, isHighSchool: high,
    bookOrNote: bookVal,
    pageInfo: pageVal,
    photoCount: ids.length, photoIds: ids.join(','), folderId: folder.getId(),
    reportTarget: hwuReportTarget_(subject, s.grade, high),
    reviewStatus: HWU.REVIEW_PENDING, reviewNote: '', reviewedBy: '', reviewedAt: '', sentAljaAt: '',
    reviewResult: '', hasSolution: hwuSolForSubmit_(subject, a.hasSolution), solutionReason: '',
    donePages: hwuDonePages_(subject === '수학' ? a.donePages : '', subject === '수학' ? pageVal : ''),   /* v29 — 푼 쪽수 · v30 검증 후 */
    flowJson: flowVal   /* hwu-11 — FLOW 숙제일 때만 값이 있다 */
  };
  ewLock_(function () { ewAppend_(rd, one); });
  var row = hwuRowOut_(one);
  return hwuOk_({ submitId: submitId, row: row, reportTarget: one.reportTarget,
                  message: '숙제 제출이 접수되었습니다.' });
}

/* ── ⑤ 검수 화면: 목록(미제출·집계 포함) ─────────────────────────── */

function hwuList(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  var date = ewDateStr_(a.date) || ewToday_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = ewToday_();
  var filter = ewNorm_(a.filter) || '전체';
  if (filter !== '전체' && filter !== '수학' && filter !== '클리닉' && filter !== '고등' && filter !== '영어') filter = '전체';
  if (t.restrict) filter = '고등';   /* 황인태 = 자기 보고 대상(고등)만 */
  hwuEnsureTabs_();

  var rd = ewRead_(HWU.SHEET, HWU_HDR);
  var dayRows = [];
  for (var i = rd.rows.length - 1; i >= 0; i--) {
    var o = ewRow_(rd, rd.rows[i]);
    if (!ewNorm_(o.submitId)) continue;
    if (ewDateStr_(o.date) !== date) continue;
    dayRows.push(hwuRowOut_(o));
  }
  var out = [];
  for (var j = 0; j < dayRows.length; j++) {
    var r = dayRows[j];
    if (t.restrict && r.reportTarget !== t.restrict) continue;
    if (filter === '수학' && r.subject !== '수학') continue;
    if (filter === '클리닉' && r.subject !== '클리닉') continue;
    if (filter === '고등' && !(r.subject === '수학' && r.isHighSchool === 'Y')) continue;
    if (filter === '영어' && r.subject !== '영어') continue;
    out.push(r);
  }

  /* 같은 날 제출(위 필터에 맞는 것)이 없는 수학 재원생 = 미제출 · hwu-11: 영어(FLOW) 제출은 수학 미제출에서 빼지 않는다 */
  var submitted = {};
  for (var k = 0; k < out.length; k++) { if (out[k].subject === '영어') continue; submitted[String(out[k].studentId).toUpperCase()] = 1; }
  var missing = [];
  if (filter !== '클리닉' && filter !== '영어') {
    var all = ewStudents_();
    for (var q = 0; q < all.length; q++) {
      var s = all[q];
      if (ewIsTestAccount_(s)) continue;
      if (hwuInactiveStudent_(s)) continue;
      var c = ewNorm_(s.course).replace(/\s+/g, '');
      if (c.indexOf('수학') < 0 && c.indexOf('영수') < 0) continue;
      if (filter === '고등') { if (!hwuIsHighGrade_(s.grade)) continue; }
      if (submitted[String(s.id).toUpperCase()]) continue;
      missing.push({ id: s.id, name: s.name, grade: s.grade });
    }
    missing.sort(function (x, y) {
      return ewGradeRank_(x.grade) - ewGradeRank_(y.grade) || String(x.name).localeCompare(String(y.name), 'ko');
    });
  }

  var cPending = 0, cOk = 0, cNeed = 0;
  for (var x = 0; x < out.length; x++) {
    if (out[x].reviewStatus === HWU.REVIEW_OK) cOk++;
    else if (out[x].reviewStatus === HWU.REVIEW_NEED) cNeed++;
    else cPending++;
  }

  /* v29 — 주간 누적 요약(선택한 날짜 기준 · 12/28 이전이면 active:false) */
  var weekly = hwuWeeklyMap_(rd, date, t);

  return hwuOk_({
    date: date, filter: filter,
    viewer: { name: t.name, role: t.role, admin: t.admin }, restrict: t.restrict,
    rows: out, count: out.length,
    unsubmitted: missing, unsubmittedCount: missing.length,
    counts: { total: out.length, pending: cPending, ok: cOk, need: cNeed },
    weekly: weekly, startDate: HWU.START_DATE
  });
}

/* ── ⑥ 검수 저장: 검수완료(통과) · 부족분/재제출필요(보완필요) ───────── */

function hwuReview(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  var id = String(ewNorm_(a.submitId)).toUpperCase();
  if (!id) throw ewErr_('어떤 제출인지 알 수 없습니다.', 'NO_SUBMIT');
  var result = ewNorm_(a.result);
  var hasResult = !!result;
  var status = '';
  if (result === '검수완료') status = HWU.REVIEW_OK;
  else if (result === '부족분' || result === '재제출필요') status = HWU.REVIEW_NEED;
  else if (result === '검수대기') status = HWU.REVIEW_PENDING;
  else if (hasResult) throw ewErr_('검수 결과를 [검수완료]·[부족분]·[재제출필요] 중에서 골라 주세요.', 'BAD_RESULT');
  /* v29 — result 없이 donePages 만 보내면 검수 상태는 그대로 두고 쪽수만 고친다 */
  var hasDone = Object.prototype.hasOwnProperty.call(a, 'donePages');
  if (!hasResult && !hasDone) throw ewErr_('검수 결과를 [검수완료]·[부족분]·[재제출필요] 중에서 골라 주세요.', 'BAD_RESULT');

  hwuEnsureAiCols_();
  var rd = ewRead_(HWU.SHEET, HWU_HDR);
  var hitRow = -1, cur = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (String(ewNorm_(o.submitId)).toUpperCase() === id) { hitRow = i + 2; cur = o; break; }
  }
  if (hitRow < 0) throw ewErr_('제출 기록을 찾지 못했습니다.', 'NOT_FOUND');
  if (t.restrict && ewNorm_(cur.reportTarget) !== t.restrict) {
    throw ewErr_('황인태 선생님은 자기 보고 대상(고등) 제출만 검수할 수 있습니다.', 'AUTH_SCOPE');
  }
  var one = {};
  for (var k2 in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, k2)) one[k2] = cur[k2];
  if (hasResult) {
    one.reviewStatus = status;
    one.reviewResult = (result === '검수대기') ? '' : result;
  }
  /* reviewNote 는 보낸 경우에만 바꾼다(쪽수만 저장할 때 기존 메모를 지우지 않도록) */
  if (Object.prototype.hasOwnProperty.call(a, 'reviewNote')) {
    one.reviewNote = String(a.reviewNote == null ? '' : a.reviewNote).replace(/\s+/g, ' ').trim().slice(0, 300);
  }
  /* v29 — 푼 쪽수(한 쪽수) 직접 수정 · 보낸 경우에만 */
  if (hasDone) {
    var dpStr = String(a.donePages == null ? '' : a.donePages).replace(/\s+/g, '');
    if (dpStr === '') one.donePages = '';
    else {
      var dpN = hwuAiInt_(dpStr);
      if (dpN === '' || dpN < 1 || dpN > HWU.MAX_DONE_PAGES) {
        throw ewErr_('푼 쪽수는 1~' + HWU.MAX_DONE_PAGES + '쪽 사이로 넣어 주세요.', 'BAD_DONE_PAGES');
      }
      one.donePages = dpN;
    }
  }
  /* solutionReason 은 보낸 경우에만 바꾼다 — 옛 화면(칸 없음)이 기존 사유를 지우지 않도록 */
  if (Object.prototype.hasOwnProperty.call(a, 'solutionReason')) {
    one.solutionReason = String(a.solutionReason == null ? '' : a.solutionReason).replace(/\s+/g, ' ').trim().slice(0, 200);
  }
  /* v28 — AI 가채점 결과를 선생님이 확정·수정 (보낸 필드만 바꾼다 · 안 보내면 기존 값 보존 · 하위 호환) */
  var hWN = Object.prototype.hasOwnProperty.call(a, 'wrongNumbers');
  var hWC = Object.prototype.hasOwnProperty.call(a, 'wrongCount');
  var hTC = Object.prototype.hasOwnProperty.call(a, 'totalCount');
  var hWR = Object.prototype.hasOwnProperty.call(a, 'wrongRate');
  if (hWN || hWC || hTC || hWR) {
    var curAi = hwuAiOut_(cur);
    var curWN = curAi.aiWrongNumbers;
    var nWN = hWN ? hwuAiWrongStr_(a.wrongNumbers) : curWN;
    /* v30 — 옛 화면이 손상된 숫자(879880884 등)를 보내면 지금 행의 복구된 값으로 대체한다 */
    if (hWN && /^\d{5,}$/.test(nWN) && curWN && curWN.indexOf(',') >= 0) nWN = curWN;
    var nWC = hWC ? hwuAiInt_(a.wrongCount) : (hWN ? hwuQNoList_(nWN).length : hwuAiInt_(cur.aiWrongCount));
    var nTC = hTC ? hwuAiInt_(a.totalCount) : hwuAiInt_(cur.aiTotalCount);
    var nWR;
    if (hWR) {
      nWR = hwuAiInt_(a.wrongRate);
      if (nWR !== '') nWR = Math.max(0, Math.min(100, nWR));
    } else if (nWC !== '' && nTC !== '' && nTC > 0) {
      nWR = hwuAiRate_(nWC, nTC);
    } else {
      nWR = (hWN || hWC || hTC) ? '' : hwuAiInt_(cur.aiWrongRate);
    }
    one.aiWrongNumbers = hwuQNoList_(nWN).join(', ');   /* v30 — 시트 숫자 변환 방지(', ') · v36 글자 라벨 유지 */
    one.aiWrongCount = nWC;
    one.aiTotalCount = nTC;
    one.aiWrongRate = nWR;
  }
  if (hasResult) {
    one.reviewedBy = (status === HWU.REVIEW_PENDING) ? '' : t.name;
    one.reviewedAt = (status === HWU.REVIEW_PENDING) ? '' : ewNow_();
  }
  ewLock_(function () { ewUpdate_(rd, hitRow, one); });
  return hwuOk_({ submitId: id, row: hwuRowOut_(one), message: '검수 상태를 저장했습니다.' });
}

/* ── ⑦ 사진 원본(확대 보기) — 교사 핀 필요 ─────────────────────────── */

function hwuPhoto(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  var id = String(ewNorm_(a.submitId)).toUpperCase();
  var idx = parseInt(a.idx, 10);
  if (isNaN(idx) || idx < 0) idx = 0;
  var rd = ewRead_(HWU.SHEET, HWU_HDR);
  var row = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (String(ewNorm_(o.submitId)).toUpperCase() === id) { row = o; break; }
  }
  if (!row) throw ewErr_('제출 기록을 찾지 못했습니다.', 'NOT_FOUND');
  if (t.restrict && ewNorm_(row.reportTarget) !== t.restrict) throw ewErr_('이 제출을 볼 권한이 없습니다.', 'AUTH_SCOPE');
  var ids = String(row.photoIds || '').split(',').filter(function (x) { return !!x; });
  if (!ids.length) throw ewErr_('사진이 없습니다.', 'NO_FILE');
  if (idx >= ids.length) throw ewErr_('그 번호의 사진이 없습니다.', 'NO_FILE');
  var f = DriveApp.getFileById(ids[idx]);
  var blob = f.getBlob();
  var bytes = blob.getBytes();
  if (bytes.length > 8 * 1024 * 1024) throw ewErr_('사진이 너무 큽니다(8MB 초과) — 화면에서 바로 보기 어렵습니다.', 'TOO_BIG');
  return hwuOk_({ submitId: id, idx: idx, name: f.getName(),
                  mime: blob.getContentType() || 'image/jpeg',
                  b64: Utilities.base64Encode(bytes), bytes: bytes.length, count: ids.length });
}


/* ══════════════════════════════════════════════════════════════════
   v28 (2026-12-24 · hwu-3) — 사진 제출 즉시 AI 1차 채점 · 오답률
   ──────────────────────────────────────────────────────────────────
   · hwuAutoGrade{ submitId, studentId?, pin, force? }
       학생(본인 PIN) 또는 교사가 호출한다.
       ① 교재명(bookOrNote)·쪽수(pageInfo)로 「WINNERS_수학교재_구조_v1」 의 교재를 찾고
          「WINNERS_수학빠른정답_v1」 (교재ID·쪽·문항·정답) 에서 그 쪽들 정답을 모은다.
       ② 정답이 있으면 사진 + 정답 목록을 Gemini(flash-lite · EW.GEMINI_MODEL)에 주고
          문항별 O/X/? 와 풀이과정(식)·글씨체를 1차 판정 → aiStatus 'done'
          aiWrongNumbers·aiWrongCount·aiTotalCount·aiWrongRate(틀린수/채점한수) 저장.
       ③ 정답 매칭 실패(답지 미등록·쪽수 없음)면 사진만 보고 풀이과정(식)·글씨체만 확인 → aiStatus 'no_key'
          (문항 정오·오답률은 비워 둔다 → 화면은 '답지 미등록 · 선생님 채점' 안내).
       ④ 429·네트워크·5xx 는 지수 백오프(1.5초 → 3.5초)로 최대 2회 재시도.
          그래도 실패하면 aiStatus 'error' · aiSolNote '선생님이 직접 확인해 드릴게요.' — 제출은 실패시키지 않는다.
   · 이미 'done'/'no_key' 인 행은 다시 부르면 저장된 결과를 돌려준다(force:1 이면 재채점).
   · 시트 여분 열 W~AD 를 쓰고 A~V 22열은 손대지 않는다. 기존 ew* 함수는 쓰기만 한다.
   ══════════════════════════════════════════════════════════════════ */

/** AI 상태값 정리 — done | no_key | error | '' */
function hwuAiStatus_(v) {
  var s = String(ewNorm_(v)).toLowerCase();
  return (s === 'done' || s === 'no_key' || s === 'error') ? s : '';
}

/** 0 이상 정수 또는 '' */
function hwuAiInt_(v) {
  if (v === '' || v == null) return '';
  var n = parseInt(String(v).replace(/[^0-9]/g, ''), 10);
  if (isNaN(n) || n < 0) return '';
  return n;
}

/** v36 — 문항 번호 정규화: '12' → 12 · '예제1'·'유제1' 같은 글자 키는 글자 그대로 둔다.
    (parseInt 로 숫자만 뽑으면 예제1·유제1 이 모두 1 로 합쳐져 엉뚱한 정답과 대조된다 — 일품 중3-1 사고력 창의문제)
    v37(hwu-10) — 하위 번호 '1-1'·'3-1' 은 하이픈 그대로 둔다(대시 종류는 '-' 로 통일). */
function hwuQNo_(v) {
  var s = ewNorm_(v).replace(/\s+/g, '').replace(/[\u2013\u2014\u2212]/g, '-');
  if (!s) return '';
  return /^\d+$/.test(s) ? parseInt(s, 10) : s;
}

/** v36 — 문항 번호 목록("879, 유제1" · 배열) → 숫자·글자 라벨·하위번호 토큰 배열(중복제거 · 자연 정렬)
    v37(hwu-10) — 하이픈 하위 번호('1-1'·'3-1'·'1-2')는 범위로 펼치지 않고 원문 그대로 둔다.
      (예전에는 '3-1'→1,2,3 · '1-1'→1 범위로 해석해 하위 번호가 오답 목록·오답 수에서 통째로 사라졌다 — 임은령 ST031 12-29)
      범위 표기는 '~' 만 펼친다('3~5'→3,4,5). 정렬은 1, 1-1, 2, 3, 3-1, 10 처럼 자연 순서. */
function hwuQNoList_(v) {
  var raw = Object.prototype.toString.call(v) === '[object Array]' ? v.join(',') : String(v == null ? '' : v);
  raw = String(raw).replace(/[\u2013\u2014\u2212]/g, '-').replace(/(\d)\s*-\s*(\d)/g, '$1-$2').replace(/(\d)\s*~\s*(\d)/g, '$1~$2');
  var parts = raw.replace(/[\[\]{}"']/g, ' ').split(/[,;\/\s]+/);
  var out = [], seen = {}, i;
  for (i = 0; i < parts.length; i++) {
    var t = ewNorm_(parts[i]).replace(/번$/, '');
    if (!t) continue;
    var r = /^(\d+)~(\d+)$/.exec(t);
    if (r) {
      var a = parseInt(r[1], 10), b = parseInt(r[2], 10);
      if (a > b) { var tmp = a; a = b; b = tmp; }
      for (var n = a; n <= b && n - a < 500; n++) if (n > 0 && !seen[n]) { seen[n] = 1; out.push(n); }
      continue;
    }
    if (/^\d+-\d+$/.test(t)) { if (!seen['s:' + t]) { seen['s:' + t] = 1; out.push(t); } continue; }
    if (/^\d+$/.test(t)) { var q = parseInt(t, 10); if (q > 0 && !seen[q]) { seen[q] = 1; out.push(q); } continue; }
    if (!seen['s:' + t]) { seen['s:' + t] = 1; out.push(t); }
  }
  out.sort(function (x, y) { return String(x).localeCompare(String(y), 'ko', { numeric: true }); });
  return out;
}

/** 틀린 수/전체 수 → 오답률 정수 퍼센트(0~100) 또는 '' */
function hwuAiRate_(wrong, total) {
  var w = hwuAiInt_(wrong), t = hwuAiInt_(total);
  if (w === '' || t === '' || t <= 0) return '';
  return Math.max(0, Math.min(100, Math.round(w * 100 / t)));
}

/** 틀린 번호 목록 정리 — 배열·"3,7,12"·"3번, 7번" → "3,7,12" (정렬·중복제거) */
function hwuAiWrongStr_(v) {
  return hwuQNoList_(v).join(',');
}

/** W~AD열 → 화면/API 용 AI 필드 */
function hwuAiOut_(o) {
  var d = '';
  var raw = ewNorm_(o.aiDetailJson);
  if (raw) { try { d = JSON.parse(raw); } catch (e) { d = ''; } }
  var sol = String(ewNorm_(o.aiSolOk)).toUpperCase();
  var rawWrong = ewNorm_(o.aiWrongNumbers);
  var wrongStr = hwuAiWrongStr_(rawWrong);
  var dWrong = (d && Object.prototype.toString.call(d.wrong) === '[object Array]') ? hwuQNoList_(d.wrong) : [];
  /* v30 — 예전 시트가 "879, 880" 을 숫자로 바꿔 저장해 버린 행(예: 879880884)은
     같은 행의 aiDetail.wrong 으로 표시만 복구한다(시트 값은 건드리지 않는다). */
  if (dWrong.length) {
    var bare = String(rawWrong).replace(/[^0-9]/g, '');
    var hasSep = /[,;\/\s]/.test(String(rawWrong));
    if (!hasSep && bare.length >= 5 && wrongStr === bare) wrongStr = dWrong.join(',');
  }
  var wc = hwuAiInt_(o.aiWrongCount);
  if (wc === '' && dWrong.length) wc = dWrong.length;
  var unc = (d && d.unclear != null) ? hwuQNoList_(d.unclear) : [];
  return {
    aiStatus: hwuAiStatus_(o.aiStatus),
    aiWrongNumbers: wrongStr,
    aiWrongCount: wc,
    aiTotalCount: hwuAiInt_(o.aiTotalCount),
    aiWrongRate: hwuAiInt_(o.aiWrongRate),
    aiUnclearNumbers: unc.join(','),
    aiUnclearCount: unc.length,
    aiSolOk: (sol === 'Y' || sol === 'N') ? sol : '',
    aiSolNote: ewNorm_(o.aiSolNote),
    aiDetail: d
  };
}

/** JSON 문자열로 만들되 AI_MAX_DETAIL 을 넘으면 문항별 상세(res)를 빼고 줄인다. */
/* ── v34: AI 판독(블라인드) 과 코드 O/X 판정 분리 · 쪽별 병렬 · 선택적 모델 에스컬레이션 ──
   1차: 사진 1장씩 gemini-flash-lite-latest 로 병렬 판독(UrlFetchApp.fetchAll). 정답은 모델에게 주지 않는다 —
        모델은 학생이 표시한 값만 JSON 으로 읽고, O/X 는 아래 코드(hwuJudgeEntry_)가 정답과 대조해 정한다.
   2차: 1차 코드 판정에서 오답·unclear·객관식 숫자만(동그라미 없음)·누락·판독실패가 있는 사진(쪽)만
        상위 flash 모델로 1회 재판독한다. 다 맞힌 쪽은 건너뛴다(비용·지연 0).
   ───────────────────────────────────────────────────────────────────── */

/** 객관식 정답 여부 — 정답 문자열이 ①~⑤(복수면 쉼표·공백·/ 구분)만으로 이루어졌는가 */
function hwuAnsIsChoice_(ans) {
  var s = String(ans == null ? '' : ans).replace(/\s+/g, '');
  if (!s) return false;
  var toks = s.split(/[,，、\/]/);
  for (var i = 0; i < toks.length; i++) {
    if (!toks[i]) return false;
    for (var j = 0; j < toks[i].length; j++) if ('①②③④⑤'.indexOf(toks[i].charAt(j)) < 0) return false;
  }
  return true;
}

/** 보기 번호 문자열 → 숫자 배열(정렬·중복제거). 예 "③"→[3] · "②, ③"→[2,3] · "보기 3"→[3]. 해석 불가면 null */
function hwuChoiceTokens_(v) {
  var raw = String(v == null ? '' : v).replace(/\s+/g, '');
  if (!raw) return null;
  var out = [], seen = {};
  var circ = '①②③④⑤';
  var hit = false;
  for (var i = 0; i < raw.length; i++) {
    var k = circ.indexOf(raw.charAt(i));
    if (k >= 0) { hit = true; if (!seen[k + 1]) { seen[k + 1] = 1; out.push(k + 1); } }
  }
  if (!hit) {
    var t = raw.replace(/^보기/, '').replace(/[()\[\]{}]/g, '');
    if (!/^[1-5](?:[,，、\/][1-5])*$/.test(t)) return null;
    var parts = t.split(/[,，、\/]/);
    for (var p = 0; p < parts.length; p++) {
      var n = parseInt(parts[p], 10);
      if (n >= 1 && n <= 5 && !seen[n]) { seen[n] = 1; out.push(n); }
    }
  }
  if (!out.length) return null;
  out.sort(function (a, b) { return a - b; });
  return out;
}

/** 정렬된 보기 번호 배열끼리 같은지(순서 무관) */
function hwuTokensEqual_(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/* ── v37 (hwu-7) — 답 대조 정규화·동치 규칙 (work_hwu_verify/verify_compare.py 이식) ──
   · LaTeX(√·\frac·±) → 기호, 위첨자(²→^2)·유니코드 마이너스·전각/원문자 NFKC 정규화
   · 라벨 제거(꼭짓점의 좌표: · 축의 방정식:), 단위 제거(cm²·cm·m·개·도·°·% 등)
   · 소문항 (1)…(2)… 분할 대조 · 쉼표 나열 순서 무관 · 좌표쌍 괄호 유무 무시
   · 간단한 수치 동치(분수·소수·근호) · 일변수 식 동치(표본값 대입)
   · 정답 쪽 객관식 판별은 원문자(①~⑤)만 인정 — 주관식 정답 '4' 를 ④ 로 오인하지 않는다. */

var HWU_ANS_SUP_ = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

/** v37 — 전각 영숫자·기호, 전각 공백, 원문자(①~⑤) → 반각/숫자 (NFKC 축약판) */
function hwuAnsNfkc_(s) {
  s = String(s == null ? '' : s);
  var out = '', i, c, code;
  for (i = 0; i < s.length; i++) {
    c = s.charAt(i); code = s.charCodeAt(i);
    if (code >= 0xFF01 && code <= 0xFF5E) out += String.fromCharCode(code - 0xFEE0);
    else if (code === 0x3000) out += ' ';
    else if (code >= 0x2460 && code <= 0x2464) out += String(code - 0x2460 + 1);   /* ①~⑤ → 1~5 */
    else out += c;
  }
  return out;
}

/** v37 — 답 비교 전처리: 위첨자·마이너스·LaTeX·단위기호를 보통 기호로 되돌리고 NFKC 정규화 */
function hwuAnsPre_(s) {
  s = String(s == null ? '' : s).trim();
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return '^' + (HWU_ANS_SUP_[c] || c); });
  s = s.replace(/[\u2212\u2010-\u2015\uFF0D]/g, '-');
  s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
  s = s.replace(/\\sqrt\s*(\d+)/g, '√$1');
  s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '($1)/($2)');
  s = s.replace(/\\pm/g, '±').replace(/\\cdot/g, '*').replace(/\\times/g, '*').replace(/\\div/g, '/');
  s = s.replace(/\\(?:left|right|mathrm|text)\b/g, '');
  s = s.replace(/\\[,;!:\s]/g, '');
  s = s.replace(/√\{/g, '√(').replace(/√ /g, '√');
  s = s.replace(/㎠/g, 'cm^2').replace(/㎤/g, 'cm^3');
  s = s.replace(/×/g, '*').replace(/·/g, '*').replace(/÷/g, '/');
  return hwuAnsNfkc_(s);
}

/** v37 — 공백 제거 · "보기" 접두/끝 마침표 제거 */
function hwuAnsCanon_(s) {
  s = hwuAnsPre_(s);
  s = s.replace(/ /g, '').replace(/\u00a0/g, '');
  s = s.replace(/^보기/, '');
  s = s.replace(/（/g, '(').replace(/）/g, ')');
  s = s.replace(/[.。]+$/, '');
  return s;
}

var HWU_ANS_UNIT_RE_ = /(?:\(?(?:cm\^?2|cm\^?3|cm|m\^?2|m\^?3|km|mm|개|명|도|°|%|원|분|초|시|쪽|칸|배|걸음|g|kg|L|ml|ℓ)\)?)$/i;

/** v37 — 답 끝에 붙은 단위 제거: "4개"→"4", "5√7cm"→"5√7", "16√3/3cm^2"→"16√3/3", "30°"→"30" */
function hwuAnsStripUnits_(s) {
  s = String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  while (HWU_ANS_UNIT_RE_.test(s)) {
    var m = HWU_ANS_UNIT_RE_.exec(s);
    if (!m) break;
    s = s.slice(0, m.index).replace(/^\s+|\s+$/g, '');
  }
  return s;
}

/** v37 — 간이 수식 계산기(숫자·+ - * / ( ) ^ sqrt 만 허용). 실패하면 null */
function hwuAnsEval_(text) {
  var s = String(text == null ? '' : text), i = 0;
  function skip() { while (i < s.length && /\s/.test(s.charAt(i))) i++; }
  function peek() { skip(); return s.charAt(i); }
  function atom() {
    skip();
    var ch = s.charAt(i);
    if (ch === '(') {
      i++; var v = expr(); skip();
      if (s.charAt(i) !== ')') throw 'bad';
      i++; return v;
    }
    if (s.substr(i, 4) === 'sqrt') {
      i += 4; skip();
      if (s.charAt(i) !== '(') throw 'bad';
      i++;
      var a = expr(); skip();
      if (s.charAt(i) !== ')') throw 'bad';
      i++;
      if (!(a >= 0)) throw 'bad';
      return Math.sqrt(a);
    }
    var m = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(s.slice(i));
    if (!m) throw 'bad';
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function power() {
    var b = atom();
    if (peek() === '^') { i++; var e = factor(); return Math.pow(b, e); }
    return b;
  }
  function factor() {
    skip();
    var ch = s.charAt(i);
    if (ch === '+') { i++; return factor(); }
    if (ch === '-') { i++; return -factor(); }
    return power();
  }
  function term() {
    var v = factor();
    while (true) {
      var ch = peek();
      if (ch === '*') { i++; v *= factor(); }
      else if (ch === '/') { i++; v /= factor(); }
      else break;
    }
    return v;
  }
  function expr() {
    var v = term();
    while (true) {
      var ch = peek();
      if (ch === '+') { i++; v += term(); }
      else if (ch === '-') { i++; v -= term(); }
      else break;
    }
    return v;
  }
  try {
    var out = expr();
    skip();
    if (i < s.length) return null;
    if (typeof out !== 'number' || !isFinite(out)) return null;
    return out;
  } catch (e) { return null; }
}

/** v37 — 비교용 수식 문자열(실패면 null). xval 을 주면 x 자리에 그 값을 대입 */
function hwuAnsToPy_(expr, xval) {
  var x = String(expr == null ? '' : expr);
  if (x.indexOf('±') >= 0) return null;
  if (xval == null && x.indexOf('x') >= 0) return null;
  x = x.replace(/√\s*\(([^()]*)\)/g, 'sqrt($1)');
  x = x.replace(/√\s*(\d+(?:\.\d+)?)/g, 'sqrt($1)');
  if (xval != null) x = x.replace(/x/g, '(' + String(xval) + ')');
  x = x.replace(/(\d|\))\s*(sqrt\()/g, '$1*$2');
  x = x.replace(/(\d|\))\s*\(/g, '$1*(');
  x = x.replace(/\)\s*(\d|sqrt\()/g, ')*$1');
  if (/[^0-9+\-*/().\s^]/.test(x.replace(/sqrt/g, ''))) return null;
  return x;
}

/** v37 — 수치 동치(분수·소수·근호). true/false/null(비교 불가) */
function hwuAnsNumEq_(a, b) {
  var pa = hwuAnsToPy_(a, null), pb = hwuAnsToPy_(b, null);
  if (pa === null || pb === null) return null;
  var va = hwuAnsEval_(pa), vb = hwuAnsEval_(pb);
  if (va === null || vb === null) return null;
  return Math.abs(va - vb) <= 1e-9 * Math.max(1, Math.abs(va), Math.abs(vb));
}

/** v37 — 일변수(x) 식 동치: 표본값 6개 대입해 비교. true/false/null(비교 불가) */
function hwuAnsAlgEq_(a, b) {
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  if (a.indexOf('x') < 0 && b.indexOf('x') < 0) return null;
  if (hwuAnsToPy_(a, 0) === null || hwuAnsToPy_(b, 0) === null) return null;
  var xs = [0, 1, -1, 2, 0.5, 3.7];
  for (var i = 0; i < xs.length; i++) {
    var qa = hwuAnsToPy_(a, xs[i]), qb = hwuAnsToPy_(b, xs[i]);
    var va = (qa === null) ? null : hwuAnsEval_(qa);
    var vb = (qb === null) ? null : hwuAnsEval_(qb);
    if (va === null || vb === null) return null;
    if (Math.abs(va - vb) > 1e-6 * Math.max(1, Math.abs(va), Math.abs(vb))) return false;
  }
  return true;
}

/** v37 — "(1) … (2) …" 소문항 분리 → [[번호, 내용], ...] · 없으면 null */
function hwuAnsSplitNumbered_(s) {
  var parts = String(s == null ? '' : s).split(/\(\s*([1-9])\s*\)/);
  if (parts.length < 3) return null;
  var out = [];
  for (var i = 1; i < parts.length; i += 2) {
    var body = (i + 1 < parts.length) ? parts[i + 1] : '';
    body = body.replace(/^[\s,;]+|[\s,;]+$/g, '');
    out.push([parts[i], body]);
  }
  return out;
}

/** v37 — 라벨 제거("꼭짓점의 좌표:", "축의 방정식:" …) */
function hwuAnsStripLabels_(s) {
  return String(s == null ? '' : s).replace(/(?:꼭짓점\s*의\s*좌표|꼭짓점|축\s*의\s*방정식)\s*[:：]?/g, '');
}

/** v37 — 괄호 깊이 0 기준 쉼표·세미콜론 나열 분리 */
function hwuAnsSplitTop_(s) {
  s = String(s == null ? '' : s);
  var out = [], cur = '', depth = 0;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
    if (depth === 0 && ',，、;；'.indexOf(ch) >= 0) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  var res = [];
  for (var j = 0; j < out.length; j++) {
    var t = out[j].replace(/^\s+|\s+$/g, '');
    if (t) res.push(t);
  }
  return res;
}

function hwuAnsStripBrackets_(s) {
  return String(s == null ? '' : s).replace(/[()\[\]{}]/g, '');
}

/** v37 — 좌표쌍 "(a, b)" 괄호 유무 무시용: 전체를 감싼 바깥 괄호 한 겹만 벗긴다 */
function hwuAnsDropOuterParen_(s) {
  if (s.charAt(0) === '(' && s.charAt(s.length - 1) === ')') {
    var d = 0;
    for (var i = 0; i < s.length; i++) {
      if (s.charAt(i) === '(') d++;
      else if (s.charAt(i) === ')') {
        d--;
        if (d === 0 && i !== s.length - 1) return s;
      }
    }
    return s.slice(1, -1);
  }
  return s;
}

/** v37 — 토큰 1개 비교: 단위 제거 → 괄호 제거 문자열 / 수치 동치 / 일변수 식 동치 */
function hwuSameToken_(s, o) {
  var s2 = hwuAnsStripUnits_(s), o2 = hwuAnsStripUnits_(o);
  var cs = hwuAnsCanon_(hwuAnsStripBrackets_(s2)), co = hwuAnsCanon_(hwuAnsStripBrackets_(o2));
  if (cs !== '' && cs === co) return true;
  if (hwuAnsNumEq_(s2, o2) === true) return true;
  if (hwuAnsAlgEq_(hwuAnsCanon_(s2), hwuAnsCanon_(o2)) === true) return true;
  return false;
}

/** v37 — 정답(빠른정답) 쪽 객관식 판별: 원문자(①~⑤)만으로 이루어진 경우에만 번호 목록(정렬),
    아니면 null. 주관식 정답 '4' 를 ④ 로 오인하지 않도록 정답 쪽은 원문자만 인정한다. */
function hwuKeyChoiceTokens_(o) {
  var raw = String(o == null ? '' : o).replace(/\s+/g, '');
  var nums = [], seen = {}, i, k, circ = '①②③④⑤';
  for (i = 0; i < raw.length; i++) {
    k = circ.indexOf(raw.charAt(i));
    if (k >= 0 && !seen[k + 1]) { seen[k + 1] = 1; nums.push(k + 1); }
  }
  if (!nums.length) return null;
  var rest = raw.replace(/[①-⑤,、\/;]/g, '');
  if (rest !== '') return null;
  nums.sort(function (a, b) { return a - b; });
  return nums;
}

/** v37 — 학생 판독값에서 객관식 번호 추출: 원문자가 있으면 그것, 없으면 1~5 숫자 나열만 인정.
    '⑤ / 5' 처럼 뒤에 쓴 값은 원문자 쪽을 우선한다. */
function hwuStudentChoiceTokens_(s) {
  var raw = String(s == null ? '' : s).replace(/\s+/g, '');
  var nums = [], seen = {}, i, k, circ = '①②③④⑤';
  for (i = 0; i < raw.length; i++) {
    k = circ.indexOf(raw.charAt(i));
    if (k >= 0 && !seen[k + 1]) { seen[k + 1] = 1; nums.push(k + 1); }
  }
  if (nums.length) { nums.sort(function (a, b) { return a - b; }); return nums; }
  var t = raw.replace(/^보기/, '').replace(/^[()\[\]]+/, '').replace(/[()\[\]]+$/, '');
  if (!/^[1-5](?:[,、\/][1-5])*$/.test(t)) return null;
  var parts = t.split(/[,、\/]/), seen2 = {}, out = [];
  for (i = 0; i < parts.length; i++) {
    var n = parseInt(parts[i], 10);
    if (n >= 1 && n <= 5 && !seen2[n]) { seen2[n] = 1; out.push(n); }
  }
  out.sort(function (a, b) { return a - b; });
  return out.length ? out : null;
}

/** v37 — 최종 답 비교(verify_compare.same_answer 이식). true=같음 / false=다름 / null=비교 불가 */
function hwuSameAnswer_(student, official) {
  var s = String(student == null ? '' : student).trim();
  var o = String(official == null ? '' : official).trim();
  if (o === '') return null;
  var co = hwuKeyChoiceTokens_(o);
  if (co) {
    var cs = hwuStudentChoiceTokens_(s);
    if (!cs) return s ? null : false;
    return hwuTokensEqual_(cs, co);
  }
  var po = hwuAnsSplitNumbered_(hwuAnsCanon_(o));
  if (po) {
    var ps = hwuAnsSplitNumbered_(hwuAnsCanon_(s));
    if (!ps || ps.length !== po.length) return false;
    for (var i = 0; i < po.length; i++) {
      if (po[i][0] !== ps[i][0]) return false;
      if (hwuSameAnswer_(ps[i][1], po[i][1]) !== true) return false;
    }
    return true;
  }
  var o2 = hwuAnsStripLabels_(hwuAnsCanon_(o));
  var s2 = hwuAnsStripLabels_(hwuAnsCanon_(s));
  var op = o2.charAt(0) === '(' && o2.charAt(o2.length - 1) === ')';
  var sp = s2.charAt(0) === '(' && s2.charAt(s2.length - 1) === ')';
  if (op !== sp) {
    if (op) o2 = hwuAnsDropOuterParen_(o2);
    if (sp) s2 = hwuAnsDropOuterParen_(s2);
  }
  var to = hwuAnsSplitTop_(o2), ts = hwuAnsSplitTop_(s2);
  if (to.length > 1 || ts.length > 1) {
    if (to.length !== ts.length) return false;
    var used = [];
    for (var a1 = 0; a1 < to.length; a1++) {
      var hit = false;
      for (var b1 = 0; b1 < ts.length; b1++) {
        if (!used[b1] && hwuSameToken_(ts[b1], to[a1])) { used[b1] = 1; hit = true; break; }
      }
      if (!hit) return false;
    }
    return true;
  }
  if (hwuAnsCanon_(s2) === '') return false;
  return hwuSameToken_(s2, o2);
}

/** v37 — 기존(≤hwu-6) 라벨 대조 호환: "x=-4" ↔ "-4" 같은 변수 접두 차이, "a=…, b=…" 라벨별 대조.
    새 규칙(hwuSameAnswer_)으로 '다름'일 때만 보조로 불린다. */
function hwuAnsLabelFallback_(a, b) {
  function parseSide(x) {
    var c = hwuAnsStripLabels_(hwuAnsCanon_(x));
    if (!c) return null;
    var parts = hwuAnsSplitTop_(c), list = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], lab = '', m = /^([a-zA-Z])=(.+)$/.exec(p);
      if (m) { lab = m[1].toLowerCase(); p = m[2]; }
      else p = p.replace(/^[a-zA-Z]=/, '');
      if (!p) continue;
      list.push({ lab: lab, v: p });
    }
    return list.length ? list : null;
  }
  var A = parseSide(a), B = parseSide(b);
  if (!A || !B || A.length !== B.length) return false;
  var allA = true, allB = true, i, j;
  for (i = 0; i < A.length; i++) if (!A[i].lab) allA = false;
  for (i = 0; i < B.length; i++) if (!B[i].lab) allB = false;
  if (allA && allB) {
    var used = [];
    for (i = 0; i < A.length; i++) {
      var hit = -1;
      for (j = 0; j < B.length; j++) if (!used[j] && B[j].lab === A[i].lab) { hit = j; break; }
      if (hit < 0 || !hwuSameToken_(A[i].v, B[hit].v)) return false;
      used[hit] = 1;
    }
    return true;
  }
  var used2 = [];
  for (i = 0; i < A.length; i++) {
    var h2 = -1;
    for (j = 0; j < B.length; j++) if (!used2[j] && hwuSameToken_(A[i].v, B[j].v)) { h2 = j; break; }
    if (h2 < 0) return false;
    used2[h2] = 1;
  }
  return true;
}

/** v34 — 학생 답(studentAnswer)과 정답이 같은 값인지(표기 정규화 + v37 대조 규칙).
    · v37(hwu-7): hwuSameAnswer_(verify_compare.py 이식) + 기존 라벨 호환(hwuAnsLabelFallback_)
    · v33 의 기존 동작(③=③, -1=−1, 보기③=③, ⑤=5, 12≠③, ''≠0) 은 그대로 유지한다. */
function hwuSameAns_(a, b) {
  var r = hwuSameAnswer_(a, b);
  if (r === true) return true;
  if (r === null) return false;
  return hwuAnsLabelFallback_(a, b);
}

/** v37 — 정답에 "[그림]" 이 있으면 그래프 문항: [그림] 을 뺀 나머지 텍스트(없으면 ''), 아니면 null */
function hwuGraphText_(ans) {
  var s = String(ans == null ? '' : ans);
  if (!/[\[［]\s*그림\s*[\]］]/.test(s)) return null;
  s = s.replace(/[\[［]\s*그림\s*[\]］]/g, '');
  s = s.replace(/^[\s;；:：]+/, '').replace(/[\s;；]+$/, '');
  return s;
}

/** v37 — 판독 프롬프트 문항 유형 힌트: 객관식 / 주관식 / 그래프 / 그래프+좌표·축 텍스트 (정답 값은 알려 주지 않는다) */
function hwuQTypeHint_(ans) {
  var g = hwuGraphText_(ans);
  if (g !== null) return g === '' ? '그래프' : '그래프+좌표·축 텍스트';
  return hwuAnsIsChoice_(ans) ? '객관식' : '주관식';
}

function hwuDetailJson_(obj) {
  var s = '';
  try { s = JSON.stringify(obj); } catch (e) { return ''; }
  if (s.length <= HWU.AI_MAX_DETAIL) return s;
  var small = {};
  for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k) && k !== 'res') small[k] = obj[k];
  small.resOmitted = true;
  try { s = JSON.stringify(small); } catch (e2) { return ''; }
  if (s.length <= HWU.AI_MAX_DETAIL) return s;
  return s.slice(0, HWU.AI_MAX_DETAIL - 16) + ',"trunc":true}';
}

/* ── 교재명 매칭 ─────────────────────────────────────────────────── */

function hwuNormKeyRaw_(s) {
  return String(s == null ? '' : s).toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[\s_\-+·.,\/\\~'"“”‘’\[\]{}<>]/g, '');
}

function hwuNormKeyLoose_(s) {
  return hwuNormKeyRaw_(s)
    .replace(/22개정|개정/g, '')
    .replace(/중등|초등|고등/g, '')
    .replace(/[중초고]/g, '')
    .replace(/수학/g, '');
}

/** hwu-8 — 추가 유연 매칭용 토막: 학기 숫자(sem) · 편(ed: 개념편/유형편) · 나머지 본문(body).
    · sem  — 괄호 내용·개정·학년 접두사를 뗀 뒤 남는 모든 숫자 묶음(예: 1-1, 2-1, 1). 다르면 절대 매칭하지 않는다.
    · ed   — 개념편/유형편 (없으면 '')
    · body — 숫자·편·학년 접두사·수학·개정을 뗀 글자(별칭 정리: 개뿔/개뿔유/개념플러스유형→개념유형, 라쎈→라이트쎈) */
function hwuBookFlex_(s) {
  var raw = String(s == null ? '' : s).toLowerCase();
  var ed = raw.indexOf('개념편') >= 0 ? '개념편' : (raw.indexOf('유형편') >= 0 ? '유형편' : '');
  var t = raw.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  t = t.replace(/22\s*개정|개정/g, ' ');
  t = t.replace(/개념\s*\+\s*유형|개념\s*플러스\s*유형|개념플러스유형/g, '개념유형');
  t = t.replace(/개뿔\s*라이트/g, '개념유형라이트');
  t = t.replace(/개뿔\s*유/g, '개념유형');
  t = t.replace(/개뿔/g, '개념유형');
  t = t.replace(/라쎈/g, '라이트쎈');
  t = t.replace(/(?:중등|초등|고등|중|초|고)\s*(?=\d)/g, ' ');
  var nums = t.match(/\d+/g) || [];
  var sem = nums.join('-');                            /* "중1-1" → 1-1 · "초6-2" → 6-2 · "공통수학1" → 1 */
  var body = t.replace(/\d+/g, ' ').replace(/개념편|유형편|[^0-9a-z가-힣]/g, '').replace(/수학/g, '');
  return { sem: sem, ed: ed, body: body };
}

/** 「WINNERS_수학교재_구조_v1」 (교재ID, 교재명) 목록 */
function hwuBookCands_() {
  var sh = null;
  try { sh = ewSs_().getSheetByName(HWU.BOOK_SHEET); } catch (e) { sh = null; }
  if (!sh) return [];
  var last = 0;
  try { last = sh.getLastRow(); } catch (e1) { last = 0; }
  if (last < 2) return [];
  var vals = [];
  try { vals = sh.getRange(2, 1, last - 1, 2).getValues(); } catch (e2) { return []; }
  var out = [], seen = {};
  for (var i = 0; i < vals.length; i++) {
    var id = ewNorm_(vals[i][0]), nm = ewNorm_(vals[i][1]);
    if (!id || seen[id]) continue;
    seen[id] = 1;
    out.push({ bookId: id, name: nm });
  }
  return out;
}

/** 학생이 적은 교재명 → 등록 교재 1개. 애매하면 null(→ no_key 로 안전 처리).
    minScore 를 주면 그 점수 미만(부분 문자열 매칭 등)은 매칭하지 않는다 — 진행 책 범위 제한용(v29). */
function hwuMatchBook_(query, books, minScore) {
  var q = ewNorm_(query);
  if (!q || !books || !books.length) return null;
  var qRaw = hwuNormKeyRaw_(q), qLoose = hwuNormKeyLoose_(q);
  if (!qLoose) return null;
  var qConcept = q.indexOf('개념편') >= 0, qType = q.indexOf('유형편') >= 0;
  var q2 = q.indexOf('2회') >= 0, qMid = q.indexOf('중간') >= 0, qFin = q.indexOf('기말') >= 0;
  var qFlex = hwuBookFlex_(q);
  var scored = [];
  for (var i = 0; i < books.length; i++) {
    var b = books[i], nm = b.name || '';
    var tail = b.bookId.indexOf('/') >= 0 ? b.bookId.split('/').pop() : b.bookId;
    var cands = [nm, tail, b.bookId];
    var best = 0;
    for (var j = 0; j < cands.length; j++) {
      var cR = hwuNormKeyRaw_(cands[j]), cL = hwuNormKeyLoose_(cands[j]);
      if (!cL) continue;
      var sc = 0;
      if (cR === qRaw) sc = 100;
      else if (cL === qLoose) sc = 85;
      else if (qLoose.length >= 3 && cL.indexOf(qLoose) >= 0) sc = 60;
      else if (cL.length >= 3 && qLoose.indexOf(cL) >= 0 && cL.length >= qLoose.length * 0.6) sc = 55;
      if (sc > best) best = sc;
    }
    /* hwu-8 — 추가 유연 매칭: 학기 숫자·편은 엄격 일치, 학년 접두사 생략·별칭·축약만 허용.
       후보 이름/교재ID 꼬리표만 쓴다(전체 bookId 의 폴더 접두사 숫자는 학기와 섞이므로 제외). */
    if (qFlex.sem && qFlex.body) {
      var flexEd = '';
      for (var jf = 0; jf < 2; jf++) {
        var candStr = (jf === 0 ? nm : tail);
        var fc = hwuBookFlex_(candStr);
        if (!fc.sem || !fc.body) continue;
        if (fc.ed && !flexEd) flexEd = fc.ed;
        if (fc.sem !== qFlex.sem) continue;                       /* 학기 숫자 엄격 일치 (1-1 ≠ 1-2) */
        if (qFlex.ed && fc.ed !== qFlex.ed) continue;             /* 편 엄격 일치 (개념편 ≠ 유형편) */
        var fs = 0;
        if (fc.body === qFlex.body) fs = 82;
        else if (qFlex.body.length >= 3 && fc.body.indexOf(qFlex.body) >= 0) fs = 78;
        else if (fc.body.length >= 3 && qFlex.body.indexOf(fc.body) >= 0 && fc.body.length >= qFlex.body.length * 0.6) fs = 76;
        if (fs > best) best = fs;
      }
      if (qFlex.ed && flexEd && flexEd !== qFlex.ed) best = 0;    /* 편이 다르면 기존 점수도 무효 */
    }
    if (best <= 0) continue;
    var combined = nm + ' ' + tail;
    if (qConcept && combined.indexOf('개념편') < 0) continue;
    if (qType && combined.indexOf('유형편') < 0) continue;
    if (q2 && combined.indexOf('2회') < 0) continue;
    if (qMid && combined.indexOf('중간') < 0) continue;
    if (qFin && combined.indexOf('기말') < 0) continue;
    scored.push({ book: b, score: best });
  }
  scored.sort(function (a, c) { return c.score - a.score; });
  if (!scored.length) return null;
  if (scored.length > 1 && scored[1].score === scored[0].score) return null;
  if (minScore && scored[0].score < minScore) return null;
  return scored[0].book;
}

/** 쪽수 문자열 파싱 + 검증 (v30) — 역순 범위·과도하게 큰 범위·비정상 쪽 번호는 오류로 돌려준다.
    성공: { ok:true, pages:[...] } / 실패: { ok:false, code, error } */
function hwuParsePages_(s) {
  var raw = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  if (!raw) return { ok: false, code: 'NEED_PAGE', error: '쪽수를 적어 주세요. 예: 32~35쪽' };
  var t = raw.replace(/페이지|쪽|page|p\./gi, ' ')
    .replace(/\d+\s*(?:대단원|중단원|소단원|단원|차시|일차|유형|문항|번|회|과|장|절)/g, ' ');
  var out = [], seen = {};
  var re = /(\d+)\s*(?:([-~～–—])\s*(\d+))?/g, m;
  while ((m = re.exec(t))) {
    var a = parseInt(m[1], 10);
    if (isNaN(a) || a <= 0 || a > HWU.MAX_PAGE_NO) {
      return { ok: false, code: 'BAD_PAGE', error: '쪽 번호는 1~' + HWU.MAX_PAGE_NO + ' 사이로 적어 주세요.' };
    }
    if (m[3] != null) {
      var b = parseInt(m[3], 10);
      if (isNaN(b) || b <= 0 || b > HWU.MAX_PAGE_NO) {
        return { ok: false, code: 'BAD_PAGE', error: '쪽 번호는 1~' + HWU.MAX_PAGE_NO + ' 사이로 적어 주세요.' };
      }
      if (b < a) {
        return { ok: false, code: 'REVERSED_PAGE', error: '쪽수 범위가 거꾸로 적혀 있어요(' + a + '-' + b + '). ' + b + '~' + a + '처럼 적어 주세요.' };
      }
      if (b - a > HWU.MAX_PAGE_SPAN) {
        return { ok: false, code: 'TOO_WIDE_PAGE', error: '한 번에 ' + HWU.MAX_PAGE_SPAN + '쪽이 넘는 범위는 넣을 수 없어요. 예: 32~35쪽처럼 나눠 적어 주세요.' };
      }
      for (var n = a; n <= b; n++) if (!seen[n]) { seen[n] = 1; out.push(n); }
    } else if (!seen[a]) { seen[a] = 1; out.push(a); }
  }
  if (!out.length) return { ok: false, code: 'BAD_PAGE', error: '쪽수를 읽지 못했어요. 예: 32~35쪽처럼 적어 주세요.' };
  out.sort(function (x, y) { return x - y; });
  if (out.length > HWU.MAX_PAGES_TOTAL) {
    return { ok: false, code: 'TOO_MANY_PAGES', error: '쪽수는 한 번에 ' + HWU.MAX_PAGES_TOTAL + '쪽까지 넣을 수 있어요.' };
  }
  return { ok: true, pages: out };
}

/** 쪽수 문자열("32~35쪽" · "10" · "18-21" · "10,12쪽") → 정수 쪽 배열 (검증 실패면 빈 배열) */
function hwuPages_(s) {
  var r = hwuParsePages_(s);
  return r.ok ? r.pages : [];
}

/** 「WINNERS_수학빠른정답_v1」 에서 교재ID 행만 꺼낸다. pageMap 이 있으면 그 쪽만, null 이면 책 전체(hwu-9). [{page,no,answer}] */
function hwuAnswerRowsCore_(bookId, pageMap) {
  var sh = null;
  try { sh = ewSs_().getSheetByName(HWU.AK_SHEET); } catch (e) { return []; }
  if (!sh) return [];
  var rows = [];
  try {
    if (typeof sh.createTextFinder === 'function') {
      var finder = sh.createTextFinder(bookId).matchEntireCell(true).findAll();
      if (finder && finder.length) {
        var minR = 0, maxR = 0;
        for (var f = 0; f < finder.length; f++) {
          var rr = finder[f].getRow();
          if (rr <= 1) continue;
          if (!minR || rr < minR) minR = rr;
          if (rr > maxR) maxR = rr;
        }
        if (minR) rows = sh.getRange(minR, 1, maxR - minR + 1, 4).getValues();
      }
    } else {
      rows = sh.getDataRange().getValues();
    }
  } catch (e2) { return []; }
  var out = [];
  for (var k = 0; k < rows.length; k++) {
    var r = rows[k] || [];
    if (ewNorm_(r[0]) !== bookId) continue;
    var pg = parseInt(String(r[1]).replace(/[^0-9]/g, ''), 10);
    if (pageMap && !pageMap[String(pg)]) continue;
    var no = hwuQNo_(r[2]);                       /* v36 — 예제1·유제1 글자 키를 1 로 합치지 않는다 */
    var ans = ewNorm_(r[3]);
    if (no === '' || !ans) continue;
    out.push({ page: pg, no: no, answer: ans });
  }
  out.sort(function (x, y) { return x.page - y.page || String(x.no).localeCompare(String(y.no), 'ko', { numeric: true }); });
  return out;
}

/** 「WINNERS_수학빠른정답_v1」 에서 교재ID·쪽의 정답 행만 꺼낸다. [{page,no,answer}] */
function hwuAnswerRows_(bookId, pages) {
  var pageMap = {};
  for (var i = 0; i < pages.length; i++) pageMap[String(pages[i])] = 1;
  return hwuAnswerRowsCore_(bookId, pageMap);
}

/** hwu-9 — 쪽 필터 없이 책 전체 정답 행 [{page,no,answer}]. 문항번호 우회 판단·조회용 */
function hwuAnswerRowsAll_(bookId) {
  return hwuAnswerRowsCore_(bookId, null);
}

/** hwu-9 — 문항번호 전용 우회 안전 점검: 책 전체 정답 행의 문항번호(선행 0 제거)가 모두 유일한가?
    같은 번호가 2개 이상(쪽이 달라도)이면 절대 우회하지 않는다 — 오채점 0건 보장.
    반환: { ok:true, byQNo:{번호:행}, count } | { ok:false, reason } */
function hwuQNoFallback_(rows) {
  if (!rows || !rows.length) return { ok: false, reason: 'empty' };
  var byQNo = {}, dup = 0, n = 0;
  for (var i = 0; i < rows.length; i++) {
    var k = String(hwuQNo_(rows[i].no));          /* '0012' → '12' (선행 0 정규화 비교) */
    if (!k) continue;
    if (Object.prototype.hasOwnProperty.call(byQNo, k)) { dup++; continue; }
    byQNo[k] = rows[i];
    n++;
  }
  if (dup > 0) return { ok: false, reason: 'dup', dup: dup, count: rows.length };
  if (!n) return { ok: false, reason: 'empty' };
  return { ok: true, byQNo: byQNo, count: n };
}

/** 제출 행 → { book, pages, questions:[{page,no,answer}] } 또는 null.
    v29 — 학생에게 '진행 중인 책'이 지정돼 있으면 그 책 범위 안에서만 매칭한다. */
function hwuKeyFor_(row) {
  var all = hwuBookCands_();
  var pool = all;
  var act = [];
  try { act = hwuActiveBooksFor_(row.studentId); } catch (eA) { act = []; }
  if (act && act.length) {
    pool = [];
    var seenB = {};
    for (var ai = 0; ai < act.length; ai++) {
      var ab = act[ai], hit = null;
      if (ab.bookId) {
        for (var aj = 0; aj < all.length; aj++) if (all[aj].bookId === ab.bookId) { hit = all[aj]; break; }
        if (!hit) hit = { bookId: ab.bookId, name: ab.name || ab.bookId };
      } else {
        hit = hwuMatchBook_(ab.name, all);
        if (!hit) hit = { bookId: '', name: ab.name };
      }
      if (hit && hit.bookId && !seenB[hit.bookId]) { seenB[hit.bookId] = 1; pool.push(hit); }
    }
  }
  /* hwu-8 — 진행 중인 책이 지정돼 있어도, 학생이 직접 입력한 다른 교재명은 전체 등록 교재에서
     유연 매칭으로 한 번 더 찾는다(학기 숫자·편은 엄격 일치, 부분 문자열 오매칭은 75 미만이라 제외). */
  var book = null;
  if (act && act.length) {
    book = hwuMatchBook_(row.bookOrNote, pool, 75);
    if (!book) book = hwuMatchBook_(row.bookOrNote, all, 75);
  } else {
    book = hwuMatchBook_(row.bookOrNote, all, 0);
  }
  if (!book || !book.bookId) return null;
  var pages = hwuPages_(row.pageInfo);
  if (pages.length > HWU.AI_MAX_PAGES) pages = pages.slice(0, HWU.AI_MAX_PAGES);
  var qs = [];
  if (pages.length) {
    var allAns = hwuAnswerRows_(book.bookId, pages);
    /* hwu-9 — 한 쪽에 정답이 AI_MAX_QUESTIONS(80)개를 넘게 몰려 있으면 그 쪽 값은 임시값(라이트쎈 중3-2: 전부 1쪽)으로 본다.
       (쪽 기반 후보 목록을 쓰지 않고 아래 문항번호 우회로 간다) */
    var pageSus = allAns.length > HWU.AI_MAX_QUESTIONS;
    var seen = {};
    if (!pageSus) {
      for (var i = 0; i < allAns.length && qs.length < HWU.AI_MAX_QUESTIONS; i++) {
        var k = allAns[i].page + '|' + allAns[i].no;
        if (seen[k]) continue;
        seen[k] = 1;
        qs.push(allAns[i]);
      }
    }
  }
  /* hwu-9 — 쪽 기반 조회 0건(시트 쪽이 임시값인 책: 라이트쎈 중3-2 등)이면 쪽수 대신 문항번호로 조회하는 우회(qnoMode).
     단, 책 전체 문항번호가 유일한 책에만 허용 — 같은 번호가 2개 이상인 책(개뿔·특급기출 등)은 절대 우회하지 않고 기존처럼 no_key. */
  if (!qs.length) {
    var full = [];
    try { full = hwuAnswerRowsAll_(book.bookId); } catch (eAll) { full = []; }
    var qf = hwuQNoFallback_(full);
    if (qf.ok) {
      var allQ = [], seenQ = {};
      for (var fi = 0; fi < full.length; fi++) {
        var fk = String(hwuQNo_(full[fi].no));
        if (!fk || seenQ[fk]) continue;
        seenQ[fk] = 1;
        allQ.push(full[fi]);
      }
      return { book: book, pages: pages, questions: allQ, qnoMode: true, byQNo: qf.byQNo };
    }
  }
  return { book: book, pages: pages, questions: qs };
}

/* ── hwu-11.1 (2026-12-31) — 교재·쪽 선확인(book_mismatch) + 풀이노트 판독 규칙 ──
   판독 전에 사진에 인쇄된 교재명(개념편/유형편 등)·부록·쪽 번호를 제출란과 먼저 대조한다.
   · bookMatch="mismatch" → 명백히 다른 교재/부록 → results 를 비우고 book_mismatch 로 기록(억지 채점 금지)
   · bookMatch="note"     → 교재 지면 없이 손글씨 풀이 노트뿐 → 문항 채점 대신 가독성·풀이 과정 오류만 확인
   · bookMatch="ok" | "unknown" → 기존 판독 규칙 그대로 */
function hwuBookCheckRules_(bookName, pageInfo, candLine) {
  return '\n[교재·쪽 확인 — 판독 전에 먼저]\n'
    + '0) 사진 상단·하단·모서리에 인쇄된 교재명(예: 개념편·유형편·개념원리·라이트쎈 등) · 부록 표시(예: 대단원 모의고사·권말부록) · 쪽 번호를 먼저 읽고 아래 제출란과 대조하라.\n'
    + '   - 제출 교재: ' + bookName + ' · 제출 범위: ' + (pageInfo || '미입력') + (candLine ? ' · ' + candLine : '') + '\n'
    + '   - bookMatch 값:\n'
    + '     · "ok" — 사진의 교재가 제출 교재와 같다(같은 책 · 쪽 번호가 후보 쪽 중 하나이거나 본문 지면이 맞음). 이때만 평소처럼 문항을 판독한다.\n'
    + '     · "mismatch" — 사진에 인쇄된 교재가 제출 교재와 명백히 다르다(예: 제출은 개념편인데 사진은 유형편 · 책 제목 자체가 다름) 또는 제출 범위에 없는 부록·대단원 모의고사 지면이다. 이때는 문항을 이 교재 번호로 억지로 바꿔 읽지 말고 results 를 [] 로 비워라. bookPage 에 사진에서 읽은 교재명·쪽(예: "유형편 13쪽"), bookNote 에 짧은 근거(예: "제출은 개념편")를 적어라.\n'
    + '     · "note" — 인쇄된 교재 지면·쪽 번호가 전혀 없이 손글씨 풀이 노트(공책)만 찍힌 사진이다. 이때도 results 는 [] 로 비우고, 아래 [풀이노트 판독] 규칙으로만 답하라.\n'
    + '     · "unknown" — 인쇄 부분이 잘리거나 흐려 어느 교재인지 알 수 없다. 이때는 기존 판독 규칙을 그대로 따른다.\n'
    + '   - 제출 범위에 부록 쪽 번호가 포함돼 있고 사진의 쪽 번호가 후보 쪽에 있으면(예: 부록 모의고사 1~2쪽) mismatch 가 아니라 "ok" 다.\n'
    + '   - 같은 교재인데 쪽 번호만 다르면 mismatch 로 하지 말고, photoPages 에 인쇄된 실제 쪽 번호를 적어라.\n'
    + '   - 제출 교재명에 "개념편"이 있는데 사진에 "유형편"이 인쇄돼 있으면(또는 그 반대) 확실히 다른 책이므로 mismatch 다.\n'
    + '   - 제목 표기가 조금 달라도(예: "개념+유형 라이트 중1-1 개념편 (22개정)" ↔ "개념편 13쪽") 같은 책이면 "ok" 로 판단하라.\n'
    + '\n[풀이노트 판독 — bookMatch="note" 일 때만]\n'
    + 'N1) 교재 문제·정답과 대조하지 않는다. 노트에 쓴 풀이만 보고 두 가지만 확인한다.\n'
    + '   ① 글씨 가독성: 또렷하게 읽히는지, 줄·번호가 정돈돼 있는지 → noteLegibility 에 "좋음" / "보통" / "나쁨" 중 하나, noteLegibilityNote 에 짧은 근거(예: "또렷하고 줄이 정리됨").\n'
    + '   ② 풀이 과정 오류: 적힌 식을 한 줄씩 직접 검산하라 — 이항 할 때 부호가 바뀌었는지 · 괄호를 풀 때 분배법칙을 지켰는지 · 양변 계산(더하기·빼기·곱하기)이 맞는지 · 마지막 답을 식에 넣어 맞는지. 틀린 줄이 있으면 noteErrors 에 어느 문제·몇 번째 줄이 어떻게 틀렸는지 구체적으로 적어라(예: "7번 셋째 줄 계산: 9-6=3 으로 썼는데 9+6=15 여야 함"). 틀린 줄이 하나도 없을 때만 "없음". 판단이 어려우면 "확인 불가".\n'
    + 'N2) noteStudent — 학생에게 보여 줄 한두 마디. "글씨 깔끔하네", "이 줄 부호 다시 봐", "계산 다시 확인해 봐" 처럼 다정한 일반 피드백만 적는다. 칭찬할 점이 있으면 먼저 쓰고 고칠 점은 짧게. noteErrors 가 "없음"이 아니면 돌려 볼 곳을 일반 표현으로 꼭 한 마디 넣어라(예: "7번 계산 다시 확인해 봐") — 칭찬만 하고 끝내지 마라. 정답을 직접 알려 주지는 말고 어디를 다시 볼지만 알려 줘라. 문제가 교재와 맞는지 · 채점하지 않는다는 말 · 교재 지면이 없다는 말 · "확인 불가" 같은 내부 기준은 noteStudent 에 절대 쓰지 마라.\n'
    + 'N3) noteLegibility·noteLegibilityNote·noteErrors 는 선생님만 보는 기록이고, bookMatch="note" 일 때만 채운다(다른 때는 빈 문자열 ""). bookMatch="note" 이면 글씨를 전혀 못 읽을 때만 readable=false 로 하고, 그 밖에는 readable=true · results=[] · note 필드로 답하라.\n';
}

/* ── v34 블라인드 판독 프롬프트 — 정답 값은 절대 넣지 않는다(객관식/주관식 유형만 알려 준다) ── */

function hwuBlindPrompt_(row, key, photoNo, photoCount, qs, fixedPage, pgs, recheck) {
  var byPg = {}, order = [];
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i];
    if (!byPg[q.page]) { byPg[q.page] = []; order.push(q.page); }
    byPg[q.page].push(q.no + '(' + hwuQTypeHint_(q.answer) + ')');
  }
  order.sort(function (a, b) { return a - b; });
  var listLines = [];
  for (var j = 0; j < order.length; j++) listLines.push('[' + order[j] + '쪽] ' + byPg[order[j]].join(' '));
  var mapLine;
  if (fixedPage) {
    mapLine = '이 사진은 ' + fixedPage + '쪽 담당이다. 이 사진에서는 ' + fixedPage + '쪽 문항만 판독하라.';
  } else {
    var cand = (pgs && pgs.length) ? pgs.join(', ') : order.join(', ');
    mapLine = '이 사진에 인쇄된 쪽 번호를 보고 ' + cand + '쪽 중 어느 쪽인지 먼저 정한 뒤, 각 결과의 page 에 그 쪽 번호를 적어라.';
  }
  var exPg = fixedPage || (order.length ? order[0] : 0);
  var bmBook = (key && key.book) ? (key.book.name || key.book.bookId) : ewNorm_(row.bookOrNote);
  var bmPages = fixedPage ? (fixedPage + '쪽') : ((pgs && pgs.length) ? (pgs.join(', ') + '쪽') : (order.join(', ') + '쪽'));
  var bmRules = hwuBookCheckRules_(bmBook, ewNorm_(row.pageInfo), '이 사진의 후보 쪽: ' + bmPages);
  return '너는 한국 수학 학원의 숙제 사진 판독 도우미다. 채점(O/X 판정)은 하지 않는다 — 정답은 너에게 주어지지 않는다.\n'
    + '학생: ' + ewNorm_(row.studentName) + ' (' + ewNorm_(row.grade) + ') · 과목: ' + ewNorm_(row.subject) + '\n'
    + '교재: ' + (key.book.name || key.book.bookId) + ' · 범위: ' + ewNorm_(row.pageInfo) + '\n'
    + '첨부된 사진은 학생이 낸 숙제 사진 ' + photoCount + '장 중 ' + photoNo + '번째 사진이다.\n'
    + mapLine + '\n'
    + (recheck ? '\n[2차 정밀 재판독] 1차 판독에서 확인이 필요했던 문항만 다시 판독한다. 박스·동그라미 안에 적힌 글자를 있는 그대로 베껴 적어라 — 계산하거나 문제를 다시 풀지 마라. 박스 밖 풀이 줄의 식(예: x+3=±√2, -3±√2)은 답이 아니다. 오른쪽 여백·풀이 줄의 손글씨 계산 메모(예: -4 or -3)는 답안 동그라미가 아니므로 답안 동그라미와 구분하라.\n' : '')
    + bmRules + '\n'
    + '\n[이 사진에서 판독할 문항 — 문항번호(유형)]\n' + listLines.join('\n') + '\n'
    + '\n[판독 규칙]\n'
    + '1) 너는 O/X 를 정하지 않는다. 정답·오답·mark 같은 필드는 만들지 마라. 학생이 실제로 표시한 값만 그대로 읽어 적는다.\n'
    + '2) 객관식(유형 객관식): ①~⑤ 보기 번호에 동그라미(○)를 하거나 체크(✓)를 한 보기를 circledOption 에 적는다(예: "③"). 보기 옆이나 풀이에 함께 적은 숫자·값(예: "12", "a=12", "-4", "3")은 writtenValue 에 적는다. 동그라미·체크가 여러 개면 "②, ③" 처럼 적는다.\n'
    + '   - 보기 번호 옆에 크게 적은 숫자(예: 보기 ④ 옆에 큰 4)나 네모·동그라미 박스 안의 숫자(예: [-1], [2])도 학생 표시다. 다만 보기 번호에 동그라미·체크가 없고 숫자만 있으면 circledOption 은 비우고 writtenValue 에 적는다.\n'
    + '   - 보기 번호 ③에 동그라미·체크가 있으면 옆에 12·a=12 같은 값을 적었더라도 circledOption 은 "③" 이다.\n'
    + '   - 동그라미·체크가 보기 번호(①~⑤)나 보기 텍스트에 걸쳐 있으면(보기 번호와 보기 글자를 함께 감싼 손글씨 타원) 그 보기 번호를 circledOption 으로 적는다.\n'
    + '   - 문제 옆·여백의 손글씨 계산 메모(예: "-4 or -3")는 답안 동그라미가 아니다 — 답안 동그라미와 구분하라.\n'
    + '   - 객관식 문항은 반드시 options 에 보기 ①~⑤의 값을 "① 1 | ② 3 | ③ 5 | ④ 7 | ⑤ 9" 처럼 전사해라(번호와 값을 함께 · 주관식은 "").\n'
    + '3) 주관식(유형 주관식): 동그라미·박스 안에 적힌 최종 답을 있는 그대로 베껴 writtenValue 에 적는다(예: "a=12", "x=-6", "5±2√7", "②, ③"). 계산하거나 새로 풀지 말고, 풀이 줄의 식은 적지 마라. 근호·±·분수는 LaTeX 없이 √, ±, / 기호 그대로 적어라(\\sqrt·\\pm 금지). circledOption 은 빈 문자열 "" 로 둔다.\n'
    + '3-1) 그래프(유형 그래프·그래프+좌표·축 텍스트): 정답 그래프의 모양·값은 알려 주지 않는다.\n'
    + '   - 유형이 "그래프"뿐이면: 학생이 좌표평면에 그래프(포물선 등)를 그렸으면 writtenValue 에 "(그래프)" 라고 적고 answered=true, circledOption="" 로 하라. 아무것도 그리지 않았거나 비어 있으면 answered=false, writtenValue="" 로 하라.\n'
    + '   - 유형이 "그래프+좌표·축 텍스트"이면: 학생이 그래프와 함께 적은 꼭짓점의 좌표·축의 방정식 텍스트를 있는 그대로 베껴 writtenValue 에 적어라(예: "꼭짓점의 좌표: (1, 2), 축의 방정식: x=1"). 텍스트 없이 그래프만 있으면 writtenValue="(그래프)", answered=true 로 하라.\n'
    + '4) 풀이과정 중간의 계산 숫자·식(예: 6x-3x², a=3, -1+0+1+2, 4a=-28)은 답이 아니므로 절대 writtenValue 에 적지 마라.\n'
    + '5) 문제 위에 선생님이 그려 둔 빨간 채점 동그라미·X표시, 다른 보기에 그어진 X표시는 무시하고, 학생이 연필·검정 펜으로 표시한 답만 읽는다.\n'
    + '6) 별표(★)·빈 답란처럼 최종 답 표시가 없는 문항은 answered=false, circledOption="", writtenValue="" 로 하라.\n'
    + '7) 글씨를 읽을 수 없거나 표시가 겹치거나 잘려 어느 것이 최종 답인지 애매하면 추측하지 말고 unclear=true, reason="이유" 로 하라.\n'
    + '   - 조금이라도 확신이 낮거나, 여러 보기·값이 동시에 표시돼 어느 것이 최종 답인지 확정하기 어려우면 답을 단정하지 말고 unclear=true, reason="이유" 로 남겨라(그 문항은 선생님 확인=검수필요로 처리된다).\n'
    + '8) 사진에 아예 없는 문항은 results 에 넣지 마라.\n'
    + '8-1) 문항 번호가 숫자가 아니라 예제1·유제1 처럼 글자로 인쇄돼 있으면 no 에 글자까지 그대로 적어라(예: "유제1"). 숫자만 남겨 1 로 적지 마라.\n'
    + '8-2) 문항 번호가 1-1·3-1 처럼 하이픈(-)이 붙은 하위 번호면 하이픈까지 그대로 적어라(예: "1-1", "3-1"). 1-1 을 1 로, 3-1 을 3 으로 적지 마라.\n'
    + '9) 풀이과정(식): 문제 옆·아래에 계산 식이나 풀이 과정이 쓰여 있으면 solutionOk=true. 답만 적고 식이 없거나 일부 문항(1개 이상)에 식이 없으면 solutionOk=false 로 하고 solutionNote 에 구체적으로 적어라. 예: "879번에 풀이 식이 없습니다. 식을 써서 다시 올려 주세요."\n'
    + '10) 글씨체: 글씨가 흐리거나 날려 읽기 어려운 문항이 있으면 handwritingOk=false, handwritingNote 에 "글씨를 알아보기 어려운 문항이 있습니다." 처럼 적어라. 아니면 true 와 "" .\n'
    + '11) 사진이 흐리거나 잘려 대부분 문항을 판독할 수 없으면 results 를 비워 두고 readable=false 로 하라.\n'
    + '\n반드시 아래 JSON 형식으로만 답하라(다른 말 금지 — 아래 예시의 번호·보기는 형식 예시일 뿐이다):\n'
    + '{"readable": true, "bookMatch": "ok", "bookPage": "개념편 13쪽", "bookNote": "", "photoPages": [{"photo": ' + photoNo + ', "page": ' + exPg + '}], "results": [{"no": 999, "page": ' + exPg + ', "circledOption": "②", "writtenValue": "3", "options": "", "answered": true, "unclear": false, "reason": ""}], "solutionOk": true, "solutionNote": "", "handwritingOk": true, "handwritingNote": "", "noteLegibility": "", "noteLegibilityNote": "", "noteErrors": "", "noteStudent": ""}';
}

/** 답지 미등록(no_key) — 사진 1장씩 풀이과정(식)·글씨체만 확인 */
function hwuNoKeyPhotoPrompt_(row, key, photoNo, photoCount) {
  var matched;
  if (key && key.book) {
    var bn = key.book.name || key.book.bookId;
    if (key.pages && key.pages.length) {
      matched = '교재 "' + bn + '" 의 ' + key.pages.join(', ') + '쪽 정답은 등록돼 있지 않다.\n';
    } else {
      matched = '교재 "' + bn + '" 는 등록돼 있지만 쪽수 정보가 없어 문항 정답을 찾지 못했다.\n';
    }
  } else {
    matched = '교재 "' + (ewNorm_(row.bookOrNote) || '미입력') + '"(쪽 ' + (ewNorm_(row.pageInfo) || '미입력') + ')는 정답지가 등록돼 있지 않다.\n';
  }
  return '너는 한국 수학 학원의 숙제 사진 1차 확인 도우미다.\n'
    + '학생: ' + ewNorm_(row.studentName) + ' (' + ewNorm_(row.grade) + ') · 과목: ' + ewNorm_(row.subject) + '\n'
    + '첨부된 사진은 학생이 낸 숙제 사진 ' + photoCount + '장 중 ' + photoNo + '번째 사진이다.\n'
    + matched
    + '문항 정오 채점은 하지 말고, 아래 두 가지만 확인하라.\n'
    + '1) 풀이과정(식): 문제 옆·아래에 계산 식이나 풀이 과정이 쓰여 있는지. 답만 적고 식이 없거나 일부 문항(1개 이상)에 식이 없으면 solOk=false 로 하고 solNote 에 구체적으로 적어라. 예: "7번에 풀이 식이 없습니다. 식을 써서 다시 올려 주세요."\n'
    + '2) 글씨체: 글씨가 흐리거나 날려 읽기 어려운 문항이 있으면 handwritingOk=false, handwritingNote 에 "글씨를 알아보기 어려운 문항이 있습니다." 처럼 적어라. 아니면 true 와 "" .\n'
    + '3) 사진이 흐리거나 잘려서 확인할 수 없으면 solOk=null, solNote 에 다시 찍을 이유를 적어라.\n'
    + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
    + '{"solOk": true, "solNote": "", "handwritingOk": true, "handwritingNote": ""}';
}

/* ── v34 Gemini 병렬 호출 — UrlFetchApp.fetchAll · 모델별 설정 · 재시도/폴백 ── */

/** 모델별 generationConfig — 2.5 계열은 thinkingBudget, lite 는 thinkingLevel minimal, 그 밖의 flash 는 low.
    noThink=true 이면 thinkingConfig 없이(모델이 400 으로 거부했을 때 1회 재시도용) */
function hwuGenFor_(model, noThink) {
  var g = { temperature: 0.1, maxOutputTokens: HWU.AI_MAX_OUT_TOKENS || 4096, responseMimeType: 'application/json' };
  if (noThink) return g;
  var m = String(model || '');
  if (/gemini-2\.5/.test(m)) g.thinkingConfig = { thinkingBudget: 512 };
  else g.thinkingConfig = { thinkingLevel: 'minimal' };   /* v34.2 — 상위 flash 도 minimal: 호출 50~100초 지연을 줄인다(400 이면 thinking 없이 재시도) */
  return g;
}

/** v34.1 — 잠시 쉬는(429·5xx·404) 에스컬레이션 모델 기억 { 모델: 만료 ms } */
function hwuEscDownMap_() {
  try {
    var raw = ewPropGet_(HWU.AI_ESC_DOWN_PROP);
    var j = raw ? JSON.parse(raw) : {};
    return (j && typeof j === 'object') ? j : {};
  } catch (e) { return {}; }
}

/** 에스컬레이션 모델을 ttlMs 동안 '쉬는 모델'로 기억한다(만료 지난 항목은 정리). */
function hwuEscMarkDown_(model, ttlMs) {
  try {
    if (!model) return;
    var m = hwuEscDownMap_(), now = Date.now();
    m[model] = now + (ttlMs || 5 * 60 * 1000);
    for (var k in m) if (!(m[k] > now)) delete m[k];
    PropertiesService.getScriptProperties().setProperty(HWU.AI_ESC_DOWN_PROP, JSON.stringify(m));
  } catch (e) { }
}

/** 2차 에스컬레이션 모델 후보 — 스크립트 속성 HWU_ESC_MODEL 이 있으면 맨 앞에, 잠시 쉬는 모델은 뺀다. */
function hwuEscModels_() {
  var out = [];
  var down = hwuEscDownMap_(), now = Date.now();
  var cands = [];
  try {
    var p = String(ewPropGet_(HWU.AI_MODEL_ESC_PROP) || '').trim();
    if (p) cands.push(p);
  } catch (e) { }
  var defs = HWU.AI_MODEL_ESC || [];
  for (var d = 0; d < defs.length; d++) cands.push(defs[d]);
  for (var i = 0; i < cands.length; i++) {
    var md = cands[i];
    if (!md || out.indexOf(md) >= 0) continue;
    if (down[md] && down[md] > now) continue;   /* 잠시 쉬는 모델은 건너뛴다 */
    out.push(md);
  }
  return out;
}

/** 여러 장의 사진을 병렬(UrlFetchApp.fetchAll)로 판독한다.
    items: [{ models: ['gemini-flash-lite-latest'] | ['gemini-flash-latest','gemini-2.5-flash', fast], parts: [...] }]
    결과(같은 순서): { ok, json, text, model, error, status, skipped }
    · 429·408·5xx·네트워크 실패 → HWU.AI_RETRY_WAITS 로 최대 2회 재시도(대기 후 재호출)
    · 400(thinking 설정 거부) → thinkingConfig 없이 1회 재시도
    · 404·403(모델 사용 불가) → item.models 의 다음 후보 모델로 전환(에스컬레이션 모델 폴백) */
function hwuGeminiBatch_(items) {
  var key = ewGeminiKey_();
  var out = [];
  for (var i0 = 0; i0 < items.length; i0++) out.push({ ok: false, json: null, text: '', model: '', error: 'AI 판정이 설정되지 않았습니다.', status: 0, skipped: true });
  if (!key) return out;
  var waits = HWU.AI_RETRY_WAITS;
  var st = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var models = (Object.prototype.toString.call(it.models) === '[object Array]' && it.models.length) ? it.models.slice() : [it.model || HWU.AI_MODEL_FAST];
    var maxRet = (typeof it.retries === 'number' && it.retries >= 0) ? it.retries : waits.length;
    st.push({ item: it, models: models, mi: 0, noThink: false, done: false, maxRet: maxRet });
  }
  function payloadFor(s2) {
    return JSON.stringify({ contents: [{ role: 'user', parts: s2.item.parts }], generationConfig: hwuGenFor_(s2.models[s2.mi], s2.noThink) });
  }
  function pickText(raw) {
    var j = null;
    try { j = JSON.parse(raw); } catch (eJ) { return { text: '', json: null }; }
    var cand = (j && j.candidates && j.candidates[0]) || null;
    var t = '';
    if (cand && cand.content && cand.content.parts) {
      for (var p = 0; p < cand.content.parts.length; p++) {
        var pt = cand.content.parts[p];
        if (pt && !pt.thought && typeof pt.text === 'string') t += pt.text;
      }
    }
    return { text: t, json: t ? ewGeminiParse_(t) : null };
  }
  for (var round = 0; round <= waits.length; round++) {
    var idx = [];
    for (var k = 0; k < st.length; k++) if (!st[k].done) idx.push(k);
    if (!idx.length) break;
    var reqs = [];
    for (var q = 0; q < idx.length; q++) {
      var s = st[idx[q]], mdl = s.models[s.mi];
      reqs.push({ url: EW.GEMINI_ENDPOINT + mdl + ':generateContent', method: 'post', contentType: 'application/json',
        headers: { 'x-goog-api-key': key }, payload: payloadFor(s), muteHttpExceptions: true });
    }
    var resps = null;
    try { resps = UrlFetchApp.fetchAll(reqs); } catch (eF) { resps = null; }
    var again = false, sleepNeeded = false;
    for (var q2 = 0; q2 < idx.length; q2++) {
      var s2 = st[idx[q2]], mdl2 = s2.models[s2.mi], one = out[idx[q2]];
      var code = -1, raw = '';
      if (resps && resps[q2]) {
        try { code = resps[q2].getResponseCode(); raw = resps[q2].getContentText(); } catch (eR) { code = -1; raw = ''; }
      }
      if (code >= 200 && code < 300) {
        var pt2 = pickText(raw);
        one.status = code; one.model = mdl2; one.skipped = false;
        if (pt2.text) { one.ok = true; one.text = pt2.text; one.json = pt2.json; one.error = ''; }
        else { one.ok = false; one.error = 'AI가 답을 비워 보냈습니다.'; }
        s2.done = true;
      } else if (code === 400 && !s2.noThink) {
        s2.noThink = true; again = true;   /* 다음 라운드에 thinking 없이 이 모델 재시도 */
      } else if ((code === 404 || code === 403) && s2.mi + 1 < s2.models.length) {
        if (s2.item.markDown) s2.item.markDown(mdl2, 60 * 60 * 1000);   /* 이 키로 못 쓰는 모델 — 1시간 기억 */
        s2.mi++; s2.noThink = false; again = true;   /* 다음 후보 모델로 전환 */
      } else {
        var retryable = (code === 429 || code === 408 || code >= 500 || code === -1);
        one.ok = false; one.status = code; one.model = mdl2; one.skipped = false;
        one.error = code === 429 ? 'AI 요청이 잠시 많아요. 조금 뒤 다시 해 주세요.'
          : (code === -1 ? 'AI 연결에 실패했습니다.' : ('AI 응답 오류(' + code + ')'));
        if (retryable && s2.item.advanceOnError && s2.mi + 1 < s2.models.length) {
          /* v34.1 — 2차 에스컬레이션: 상위 모델이 429·5xx·네트워크로 실패하면 기다리지 않고 다음 후보로 넘어간다 */
          if (s2.item.markDown) s2.item.markDown(mdl2, (code === 429 || code === 408) ? 60 * 1000 : 45 * 1000);   /* v34.3 — 분당 제한이면 금방 풀리므로 짧게 쉰다 */
          s2.mi++; s2.noThink = false; again = true;
        } else if (retryable && round < s2.maxRet) {
          again = true; sleepNeeded = true;
        } else s2.done = true;
      }
    }
    if (!again) break;
    if (sleepNeeded) {
      try { Utilities.sleep(waits[Math.min(round, waits.length - 1)] + Math.floor(Math.random() * 500)); } catch (eS) { }
    }
  }
  for (var z = 0; z < st.length; z++) if (!st[z].done && !out[z].error) out[z].error = 'AI 연결에 실패했습니다.';
  return out;
}

/* ── hwu-9 블라인드 판독 프롬프트(문항번호 우회) — 쪽수 필터·문항 후보 목록 없이
      사진에 인쇄된 문항 번호와 학생 답만 읽는다. 정답 값은 절대 넣지 않는다(블라인드 원칙 유지). ── */

function hwuBlindPromptQNo_(row, key, photoNo, photoCount, recheck, focusNos) {
  var bn = ewNorm_(key && key.book ? (key.book.name || key.book.bookId) : row.bookOrNote);
  var focusLine = '';
  if (recheck) {
    if (focusNos && focusNos.length) {
      focusLine = '\n[2차 정밀 재판독] 이번에는 아래 문항번호만 다시 판독한다: ' + focusNos.join(', ')
        + '. 박스·동그라미 안에 적힌 글자를 있는 그대로 베껴 적어라 — 계산하거나 문제를 다시 풀지 마라. '
        + '박스 밖 풀이 줄의 식(예: x+3=±√2, -3±√2)은 답이 아니다. 오른쪽 여백·풀이 줄의 손글씨 계산 메모(예: -4 or -3)는 답안 동그라미가 아니므로 답안 동그라미와 구분하라.\n';
    } else {
      focusLine = '\n[2차 정밀 재판독] 1차 판독에서 확인이 필요했던 문항만 다시 판독한다. 박스·동그라미 안에 적힌 글자를 있는 그대로 베껴 적어라 — 계산하거나 문제를 다시 풀지 마라. 박스 밖 풀이 줄의 식은 답이 아니다.\n';
    }
  }
  var bmRulesQ = hwuBookCheckRules_(bn, ewNorm_(row.pageInfo), '');
  return '너는 한국 수학 학원의 숙제 사진 판독 도우미다. 채점(O/X 판정)은 하지 않는다 — 정답은 너에게 주어지지 않는다.\n'
    + '학생: ' + ewNorm_(row.studentName) + ' (' + ewNorm_(row.grade) + ') · 과목: ' + ewNorm_(row.subject) + '\n'
    + '교재: ' + bn + ' · 학생이 적은 범위: ' + (ewNorm_(row.pageInfo) || '미입력') + '\n'
    + '첨부된 사진은 학생이 낸 숙제 사진 ' + photoCount + '장 중 ' + photoNo + '번째 사진이다.\n'
    + '이 교재는 문항 번호가 책 전체에서 이어지는 고유 번호다. 쪽 번호로 추측하지 말고, 사진에서 문제 옆에 인쇄된 문항 번호를 그대로 읽어 no 에 적어라(선행 0은 빼고 — 예: 0007 → 7 · 1-1·3-1 처럼 하이픈 하위 번호는 하이픈까지 그대로). 풀이 번호·보기 번호(①~⑤)·소문항 번호 (1), (2) 는 문항 번호가 아니므로 no 에 적지 마라.\n'
    + focusLine
    + bmRulesQ + '\n'
    + '\n[판독 규칙]\n'
    + '1) 너는 O/X 를 정하지 않는다. 정답·오답·mark 같은 필드는 만들지 마라. 학생이 실제로 표시한 값만 그대로 읽어 적는다.\n'
    + '2) 객관식(보기 ①~⑤가 있는 문제): ①~⑤ 보기 번호에 동그라미(○)를 하거나 체크(✓)를 한 보기를 circledOption 에 적는다(예: "③"). 보기 옆이나 풀이에 함께 적은 숫자·값(예: "12", "a=12", "-4", "3")은 writtenValue 에 적는다. 동그라미·체크가 여러 개면 "②, ③" 처럼 적는다.\n'
    + '   - 보기 번호 옆에 크게 적은 숫자(예: 보기 ④ 옆에 큰 4)나 네모·동그라미 박스 안의 숫자(예: [-1], [2])도 학생 표시다. 다만 보기 번호에 동그라미·체크가 없고 숫자만 있으면 circledOption 은 비우고 writtenValue 에 적는다.\n'
    + '   - 보기 번호 ③에 동그라미·체크가 있으면 옆에 12·a=12 같은 값을 적었더라도 circledOption 은 "③" 이다.\n'
    + '   - 동그라미·체크가 보기 번호(①~⑤)나 보기 텍스트에 걸쳐 있으면(보기 번호와 보기 글자를 함께 감싼 손글씨 타원) 그 보기 번호를 circledOption 으로 적는다.\n'
    + '   - 문제 옆·여백의 손글씨 계산 메모(예: "-4 or -3")는 답안 동그라미가 아니다 — 답안 동그라미와 구분하라.\n'
    + '   - 객관식 문제는 반드시 options 에 보기 ①~⑤의 값을 "① 1 | ② 3 | ③ 5 | ④ 7 | ⑤ 9" 처럼 전사해라(번호와 값을 함께 · 주관식은 "").\n'
    + '3) 주관식(보기 없이 답을 쓰는 문제): 동그라미·박스 안에 적힌 최종 답을 있는 그대로 베껴 writtenValue 에 적는다(예: "a=12", "x=-6", "5±2√7", "②, ③"). 계산하거나 새로 풀지 말고, 풀이 줄의 식은 적지 마라. 근호·±·분수는 LaTeX 없이 √, ±, / 기호 그대로 적어라(\\sqrt·\\pm 금지). circledOption 은 빈 문자열 "" 로 둔다.\n'
    + '3-1) 그래프: 정답 그래프의 모양·값은 알려 주지 않는다. 학생이 좌표평면에 그래프(포물선 등)를 그렸으면 writtenValue 에 "(그래프)" 라고 적고 answered=true, circledOption="" 로 하라. 그래프와 함께 꼭짓점의 좌표·축의 방정식 같은 텍스트를 적었으면 그 텍스트를 있는 그대로 베껴 writtenValue 에 적어라(예: "꼭짓점의 좌표: (1, 2), 축의 방정식: x=1"). 아무것도 그리지 않았으면 answered=false, writtenValue="" 로 하라.\n'
    + '4) 풀이과정 중간의 계산 숫자·식(예: 6x-3x², a=3, -1+0+1+2, 4a=-28)은 답이 아니므로 절대 writtenValue 에 적지 마라.\n'
    + '5) 문제 위에 선생님이 그려 둔 빨간 채점 동그라미·X표시, 다른 보기에 그어진 X표시는 무시하고, 학생이 연필·검정 펜으로 표시한 답만 읽는다.\n'
    + '6) 별표(★)·빈 답란처럼 최종 답 표시가 없는 문항은 answered=false, circledOption="", writtenValue="" 로 하라.\n'
    + '7) 글씨를 읽을 수 없거나 표시가 겹치거나 잘려 어느 것이 최종 답인지 애매하면 추측하지 말고 unclear=true, reason="이유" 로 하라.\n'
    + '   - 조금이라도 확신이 낮거나, 여러 보기·값이 동시에 표시돼 어느 것이 최종 답인지 확정하기 어려우면 답을 단정하지 말고 unclear=true, reason="이유" 로 남겨라(그 문항은 선생님 확인=검수필요로 처리된다).\n'
    + '8) 사진에 아예 없는 문항은 results 에 넣지 마라. 사진에 없는 번호를 지어내지 마라.\n'
    + '8-1) 문항 번호가 숫자가 아니라 예제1·유제1 처럼 글자로 인쇄돼 있으면 no 에 글자까지 그대로 적어라(예: "유제1"). 숫자만 남겨 1 로 적지 마라.\n'
    + '8-2) 문항 번호가 1-1·3-1 처럼 하이픈(-)이 붙은 하위 번호면 하이픈까지 그대로 적어라(예: "1-1", "3-1"). 1-1 을 1 로, 3-1 을 3 으로 적지 마라.\n'
    + '9) 풀이과정(식): 문제 옆·아래에 계산 식이나 풀이 과정이 쓰여 있으면 solutionOk=true. 답만 적고 식이 없거나 일부 문항(1개 이상)에 식이 없으면 solutionOk=false 로 하고 solutionNote 에 구체적으로 적어라. 예: "879번에 풀이 식이 없습니다. 식을 써서 다시 올려 주세요."\n'
    + '10) 글씨체: 글씨가 흐리거나 날려 읽기 어려운 문항이 있으면 handwritingOk=false, handwritingNote 에 "글씨를 알아보기 어려운 문항이 있습니다." 처럼 적어라. 아니면 true 와 "" .\n'
    + '11) 사진이 흐리거나 잘려 대부분 문항을 판독할 수 없으면 results 를 비워 두고 readable=false 로 하라.\n'
    + '\n반드시 아래 JSON 형식으로만 답하라(다른 말 금지 — 아래 예시의 번호·보기는 형식 예시일 뿐이다):\n'
    + '{"readable": true, "bookMatch": "ok", "bookPage": "", "bookNote": "", "results": [{"no": 15, "circledOption": "②", "writtenValue": "3", "options": "", "answered": true, "unclear": false, "reason": ""}], "solutionOk": true, "solutionNote": "", "handwritingOk": true, "handwritingNote": "", "noteLegibility": "", "noteLegibilityNote": "", "noteErrors": "", "noteStudent": ""}';
}

/* ── v34 판독 응답 정리 · 코드 O/X 판정 ─────────────────────────── */

/** 사진 1장 판독 응답(hwuGeminiBatch_ 결과 1개) → 정리된 판독값.
    plan: { photo, page(담당 쪽, 매핑 불분명이면 0), qs } */
function hwuReadPhoto_(resp, plan, key, byKey, byNo) {
  var out = { ok: false, readable: false, err: '', model: '', status: 0,
              solOk: null, solNote: '', handOk: null, handNote: '',
              bookMatch: '', bookPage: '', bookNote: '',
              noteLegibility: '', noteLegibilityNote: '', noteErrors: '', noteStudent: '',
              entries: {}, photoPage: plan.page || 0 };
  if (!resp || !resp.ok) { out.err = String((resp && resp.error) || 'ai_fail'); out.status = (resp && resp.status) || 0; out.model = (resp && resp.model) || ''; return out; }
  var jj = resp.json;
  out.model = resp.model || '';
  out.status = resp.status || 0;
  if (!jj || typeof jj !== 'object' || Object.prototype.toString.call(jj) === '[object Array]') { out.err = 'bad_json'; return out; }
  out.ok = true;
  out.readable = ewTriBool_(jj.readable) !== false;
  out.solOk = ewTriBool_(Object.prototype.hasOwnProperty.call(jj, 'solutionOk') ? jj.solutionOk : jj.solOk);
  out.handOk = ewTriBool_(jj.handwritingOk);
  out.solNote = ewNorm_(jj.solutionNote != null ? jj.solutionNote : jj.solNote);
  out.handNote = ewNorm_(jj.handwritingNote);

  /* hwu-11.1 — 교재·쪽 선확인 결과(bookMatch) · 풀이노트 확인값. bookMatch 가 mismatch/note 면 문항 판독(results)은 버린다. */
  var bmRaw = String(ewNorm_(jj.bookMatch)).toLowerCase();
  out.bookMatch = (bmRaw === 'mismatch' || bmRaw === 'note' || bmRaw === 'ok' || bmRaw === 'unknown') ? bmRaw : '';
  out.bookPage = String(ewNorm_(jj.bookPage)).slice(0, 60);
  out.bookNote = String(ewNorm_(jj.bookNote)).slice(0, 80);
  out.noteLegibility = String(ewNorm_(jj.noteLegibility)).slice(0, 20);
  out.noteLegibilityNote = String(ewNorm_(jj.noteLegibilityNote)).slice(0, 80);
  out.noteErrors = String(ewNorm_(jj.noteErrors)).slice(0, 160);
  out.noteStudent = String(ewNorm_(jj.noteStudent)).slice(0, 120);
  var bookStop = (out.bookMatch === 'mismatch' || out.bookMatch === 'note');

  /* 담당 쪽이 정해지지 않은 사진(매핑 불분명)은 모델이 알려준 photoPages 에서 이 사진의 쪽을 찾는다 */
  var photoPage = plan.page || 0;
  if (!photoPage && Object.prototype.toString.call(jj.photoPages) === '[object Array]') {
    for (var pp = 0; pp < jj.photoPages.length; pp++) {
      var po = jj.photoPages[pp] || {};
      var pi0 = parseInt(String(po.photo == null ? '' : po.photo).replace(/[^0-9]/g, ''), 10);
      var ppg = parseInt(String(po.page == null ? '' : po.page).replace(/[^0-9]/g, ''), 10);
      if (ppg > 0 && (!pi0 || pi0 === plan.photo)) { photoPage = ppg; break; }
    }
  }
  out.photoPage = photoPage;

  var arr = (!bookStop && Object.prototype.toString.call(jj.results) === '[object Array]') ? jj.results : [];
  for (var i = 0; i < arr.length; i++) {
    var x = arr[i] || {};
    var no = hwuQNo_(x.no);                       /* v36 — 판독 no 도 글자 라벨(유제1) 허용 */
    if (no === '') continue;
    var pg = parseInt(String(x.page == null ? '' : x.page).replace(/[^0-9]/g, ''), 10) || 0;
    var qq = null, unkKey = '';
    if (plan.qno) {
      /* hwu-9 문항번호 우회 — 판독된 번호(선행 0 정규화)를 책 전체 byQNo 에서 O(1) 조회.
         교재에 없는 번호는 버리지 않고 검수필요(?) 후보로 남긴다. */
      var qmap = (key && key.byQNo) ? key.byQNo : {};
      var kno = String(no);
      if (Object.prototype.hasOwnProperty.call(qmap, kno)) qq = qmap[kno];
      else unkKey = '?' + kno;
    } else if (plan.page) {
      qq = byKey[plan.page + '|' + no] || null;   /* 담당 쪽이 고정된 사진은 그 쪽 문항만 인정 */
    } else {
      if (pg) { if (byKey[pg + '|' + no]) qq = byKey[pg + '|' + no]; }
      else if (photoPage && byKey[photoPage + '|' + no]) qq = byKey[photoPage + '|' + no];
      else if (byNo[no] && byNo[no].length === 1) qq = byNo[no][0];
    }
    if (!qq && !unkKey) continue;
    var kk = qq ? (qq.page + '|' + qq.no) : unkKey;
    if (out.entries[kk]) continue;
    var circ = (x.circledOption != null) ? x.circledOption : (x.option != null ? x.option : '');
    var wv = (x.writtenValue != null) ? x.writtenValue : (x.finalAnswer != null ? x.finalAnswer : (x.studentAnswer != null ? x.studentAnswer : ''));
    /* v35 — 객관식 보기 값 전사(예: "① x=-4 | ② x=-3 | …") — circledOption 이 비었을 때 값으로 보기를 찾는 안전장치 */
    var optRaw = (x.options != null) ? x.options : (x.choices != null ? x.choices : '');
    if (Object.prototype.toString.call(optRaw) === '[object Array]') optRaw = optRaw.join(' | ');
    var ansd = ewTriBool_(x.answered);
    if (ansd === null) ansd = !!(String(circ == null ? '' : circ).trim() || String(wv == null ? '' : wv).trim());
    var unc = (ewTriBool_(x.unclear) === true) || (String(x.mark == null ? '' : x.mark).trim() === '?');
    if (!qq) unc = true;                        /* hwu-9 — 교재에 없는 번호 → 검수필요 */
    out.entries[kk] = {
      page: qq ? qq.page : 0, no: qq ? qq.no : no,
      circledOption: String(circ == null ? '' : circ).replace(/\s+/g, ' ').trim().slice(0, 24),
      writtenValue: String(wv == null ? '' : wv).replace(/\s+/g, ' ').trim().slice(0, 40),
      answered: ansd === true, unclear: unc,
      options: String(optRaw == null ? '' : optRaw).replace(/\s+/g, ' ').trim().slice(0, 160),
      reason: qq ? String(x.reason == null ? '' : x.reason).slice(0, 60) : '교재에 없는 문항번호(확인 필요)'
    };
  }
  return out;
}

/** v35 — 객관식 보기 값 전사(options) 파싱 → [{no, text}] (보기 번호 ①~⑤ 또는 "1)" "2." "(3)" 표기).
    예: "① x=-4 | ② x=-3 | ③ 3/2 | ④ 3 | ⑤ 9" · "①x=-4 ②x=-3 …" · "1) x=-4 2) x=-3 …" — 해석 불가/빈 값이면 [] */
function hwuOptionList_(options) {
  var s = String(options == null ? '' : options).replace(/\s+/g, ' ').trim();
  if (!s) return [];
  s = s.replace(/\s*[|;]\s*/g, ' ');
  var circ = '①②③④⑤';
  var out = [], cur = null, expect = 1;
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i), no = 0, step = 0;
    var k = circ.indexOf(ch);
    if (k >= 0) { no = k + 1; step = 1; }
    else if (i === 0 || s.charAt(i - 1) === ' ') {
      /* "1)" "2." "3:" "(4)" 같은 숫자 번호 — 앞이 시작·공백이고 차례로 오는 번호일 때만(값 2.5·1.5 같은 소수와 구분) */
      var m = /^\(?([1-5])[).:．](?!\d)/.exec(s.slice(i));
      if (m && parseInt(m[1], 10) === expect) { no = parseInt(m[1], 10); step = m[0].length; }
    }
    if (no) {
      if (cur) out.push(cur);
      cur = { no: no, text: '' };
      expect = no + 1;
      i += step - 1;
      continue;
    }
    if (cur) cur.text += ch;
  }
  if (cur) out.push(cur);
  for (var j = 0; j < out.length; j++) out[j].text = out[j].text.replace(/\s+/g, ' ').trim();
  return out;
}

/** v35 — writtenValue 가 보기 값과 '유일하게' 일치하면 그 보기 번호(1~5), 아니면 0(확인 필요 유지).
    hwuSameAns_ 로 표기 정규화 비교(부호·공백·x= 라벨·분수/소수·근호). 예: "-4" ↔ "x=-4" → 일치. */
function hwuValueMatch_(wv, options) {
  var list = hwuOptionList_(options);
  if (!list.length) return 0;
  var hits = [];
  for (var i = 0; i < list.length; i++) {
    if (!list[i].text) continue;
    if (hwuSameAns_(wv, list[i].text) && hits.indexOf(list[i].no) < 0) hits.push(list[i].no);
  }
  return hits.length === 1 ? hits[0] : 0;
}

/** v34 — 판독값 1개를 코드가 정답과 대조해 O/X/? 로 판정한다(모델의 mark 는 쓰지 않는다).
    flags.numOnly = 객관식인데 circledOption 없이 숫자(writtenValue)만 읽힘 → 에스컬레이션 대상
    v35 — circledOption 없이 writtenValue 만 있을 때, 보기 값(options 전사)과 유일 일치하는 보기가 있으면
          그 보기 번호로 O/X 판정(flags.valueMatch). 애매(2개 이상·불일치)하면 기존처럼 ? 
    v37(hwu-7) — [그림] 그래프 문항 분기: 그림·텍스트 미기재는 오답(X) 대신 검수필요(?)로 분리한다.
          그래프 문항은 어떤 경우에도 X(오답)로 확정하지 않으므로 aiWrongNumbers 에 들어가지 않는다. */
function hwuJudgeEntry_(qq, e) {
  e = e || {};
  var ans = String(qq.answer == null ? '' : qq.answer);
  var co = String(e.circledOption == null ? '' : e.circledOption).slice(0, 24);
  var wv = String(e.writtenValue == null ? '' : e.writtenValue).slice(0, 40);
  var reason = String(e.reason == null ? '' : e.reason).slice(0, 40);
  var choice = hwuAnsIsChoice_(ans);
  var flags = { numOnly: false };
  var shown = choice ? (co || wv) : (wv || co);
  /* v37 — [그림] 그래프 문항:
     · [그림] 만 정답: 그래프를 그렸다는 판독이 있으면 O, 없거나 비어 있으면 검수필요(?)
     · [그림] + 텍스트(꼭짓점 좌표·축의 방정식): 텍스트를 대조해 맞으면 O, 없거나 다르면 검수필요(?) */
  var gText = hwuGraphText_(ans);
  if (gText !== null) {
    var gShown = String(shown == null ? '' : shown).trim();
    flags.graph = true;
    if (e.unclear) return { m: '?', a: gShown, r: reason || '판독 애매(확인 필요)', flags: flags };
    if (gText === '') {
      if (gShown && e.answered !== false) return { m: 'O', a: gShown, r: '', flags: flags };
      return { m: '?', a: gShown, r: '그래프 문항 — 그림 답안 확인 필요', flags: flags };
    }
    if (!gShown) return { m: '?', a: '', r: '그래프 문항 — 텍스트 답안 미기재(확인 필요)', flags: flags };
    if (/^\(?\s*그래프\s*\)?$/.test(gShown)) return { m: '?', a: gShown, r: '그래프만 그리고 텍스트 미기재(확인 필요)', flags: flags };
    var okG = hwuSameAnswer_(gShown, gText);
    if (okG === true) return { m: 'O', a: gShown, r: '', flags: flags };
    return { m: '?', a: gShown, r: '그래프 문항 — 텍스트 답안 확인 필요', flags: flags };
  }
  if (e.unclear) return { m: '?', a: shown, r: reason || '판독 애매(확인 필요)', flags: flags };
  if (choice) {
    var kt = hwuChoiceTokens_(ans);
    var ct = co ? hwuChoiceTokens_(co) : null;
    if (ct && kt) {
      var okC = hwuTokensEqual_(ct, kt);
      var dispC = co + (wv && wv !== co ? (' / ' + wv) : '');
      return { m: okC ? 'O' : 'X', a: dispC, r: okC ? '' : ('표시 ' + co), flags: flags };
    }
    if (wv) {
      flags.numOnly = true;
      var wt = hwuChoiceTokens_(wv);
      if (wt && kt && hwuTokensEqual_(wt, kt)) return { m: 'O', a: wv, r: '', flags: flags };
      /* v35 — 보기 값 전사와 유일 일치 → 그 보기로 판정 (예: writtenValue "-4" ↔ "① x=-4" → ①) */
      var vm = hwuValueMatch_(wv, e.options);
      if (vm >= 1) {
        flags.valueMatch = vm;
        var hitOk = (kt && kt.length === 1 && kt[0] === vm);
        return { m: hitOk ? 'O' : 'X', a: wv, r: hitOk ? '' : ('보기 값 일치(보기 ' + vm + ')'), flags: flags };
      }
      return { m: '?', a: wv, r: '보기 동그라미 대신 숫자만 읽힘(확인 필요)', flags: flags };
    }
    if (e.answered === false) return { m: 'X', a: '', r: '최종 답이 없음(미완료)', flags: flags };
    if (!shown) return { m: 'X', a: '', r: '최종 답이 없음(미완료)', flags: flags };
    return { m: '?', a: shown, r: '표시 불명확(확인 필요)', flags: flags };
  }
  if (e.answered === false || !shown) return { m: 'X', a: '', r: '최종 답이 없음(미완료)', flags: flags };
  var okS = hwuSameAns_(shown, ans);
  return { m: okS ? 'O' : 'X', a: shown, r: okS ? '' : '정답과 다름', flags: flags };
}

/** v34 — 1차 판독으로 에스컬레이션할 사진(쪽)을 고른다.
    조건: 오답(X)·unclear(?)·객관식 숫자만(numOnly)·담당 쪽 문항 누락(missing)·판독 실패/불가
    각 사진마다 { reasons:[...], focus:[문항...] } 를 돌려준다 — focus 는 2차 정밀 재판독에서 다시 볼 문항. */
function hwuEscPlan_(reads, plan, qs, allowMissing) {
  var out = [];
  for (var a = 0; a < reads.length; a++) {
    var rd = reads[a], pl = plan[a], reasons = [], focus = [], seenF = {};
    var addF = function (q) { var k = q.page + '|' + q.no; if (!seenF[k]) { seenF[k] = 1; focus.push(q); } };
    if (rd.ok && (rd.bookMatch === 'mismatch' || rd.bookMatch === 'note')) {
      /* hwu-11.1 — 교재 불일치·풀이노트 사진은 문항 판독을 하지 않으므로(읽기 어려워도) 2차 재판독 대상에서 뺀다 */
      out.push({ reasons: [], focus: [] });
      continue;
    }
    if (!rd.ok || !rd.readable) {
      reasons.push(!rd.ok ? 'fail' : 'unreadable');
      var exp0 = pl.qs || [];
      for (var z0 = 0; z0 < exp0.length; z0++) addF(exp0[z0]);
    } else {
      var wrongs = 0, unc = 0, numOnly = 0, missing = 0, got = 0;
      var expected = pl.qs || [];
      for (var x = 0; x < expected.length; x++) {
        var qq = expected[x], kk = qq.page + '|' + qq.no;
        var e = rd.entries[kk];
        if (!e) {
          if (pl.page && allowMissing) { missing++; addF(qq); }   /* 담당 쪽이 고정된 1:1 사진만 누락을 센다(일부만 담긴 사진·매핑 불분명 사진 제외) */
          continue;
        }
        got++;
        var j = hwuJudgeEntry_(qq, e);
        if (j.m === 'X') { wrongs++; addF(qq); }
        else if (j.m === '?') { unc++; addF(qq); }
        if (j.flags && j.flags.numOnly && j.m === '?') { numOnly++; addF(qq); }   /* v35 — 숫자만 읽혀 판정이 안 된(? ) 문항만 재판독 · 이미 O/X 로 판정된 문항은 재판독서 빼서 흔들림 방지 */
      }
      if (wrongs) reasons.push('wrong');
      if (unc) reasons.push('unclear');
      if (numOnly) reasons.push('choice-num-only');
      if (missing) reasons.push('missing');
      if (!got && expected.length && pl.page) {
        reasons.push('no-result');
        for (var z1 = 0; z1 < expected.length; z1++) addF(expected[z1]);
      }
    }
    out.push({ reasons: reasons, focus: focus });
  }
  return out;
}

/** hwu-9 — 문항번호 우회(qnoMode)용 2차 에스컬레이션 계획.
    기대 문항 목록(쪽별 후보)이 없으므로 판독된 문항만 보고 오답·검수필요·객관식 숫자만·결과 없음·판독 실패를 고른다. */
function hwuEscPlanQNo_(reads, key) {
  var out = [];
  for (var a = 0; a < reads.length; a++) {
    var rd = reads[a], reasons = [], focus = [], seenF = {};
    var addF = function (qq) {
      var k = (qq.page || 0) + '|' + qq.no + '|' + (qq.answer || '');
      if (!seenF[k] && focus.length < 40) { seenF[k] = 1; focus.push(qq); }
    };
    if (rd.ok && (rd.bookMatch === 'mismatch' || rd.bookMatch === 'note')) {   /* hwu-11.1 — 교재 불일치·풀이노트 사진은 재판독 제외 */
      out.push({ reasons: [], focus: [] });
      continue;
    }
    if (!rd.ok || !rd.readable) {
      reasons.push(!rd.ok ? 'fail' : 'unreadable');
      out.push({ reasons: reasons, focus: focus });
      continue;
    }
    var wrongs = 0, unc = 0, numOnly = 0, got = 0;
    for (var kk in rd.entries) if (Object.prototype.hasOwnProperty.call(rd.entries, kk)) {
      var e = rd.entries[kk];
      var kno = String(e.no);
      var qq = (key && key.byQNo && Object.prototype.hasOwnProperty.call(key.byQNo, kno))
        ? key.byQNo[kno] : { page: 0, no: e.no, answer: '' };
      var j = hwuJudgeEntry_(qq, e);
      got++;
      if (j.m === 'X') { wrongs++; addF(qq); }
      else if (j.m === '?') { unc++; addF(qq); }
      if (j.flags && j.flags.numOnly && j.m === '?') numOnly++;
    }
    if (wrongs) reasons.push('wrong');
    if (unc) reasons.push('unclear');
    if (numOnly) reasons.push('choice-num-only');
    if (!got) reasons.push('no-result');
    out.push({ reasons: reasons, focus: focus });
  }
  return out;
}

/* ── 판정 로직 (v34) ─────────────────────────────────────────────── */

/* ── hwu-11.1 (2026-12-31) — 교재 불일치·풀이노트 결과 정리 도우미 ──────────── */

/** reads 에서 bookMatch="mismatch" 인 사진 목록 */
function hwuBookMismatchInfo_(reads) {
  var list = [];
  for (var i = 0; i < (reads || []).length; i++) {
    var r = reads[i];
    if (!r || !r.ok || r.bookMatch !== 'mismatch') continue;
    list.push({ ph: i + 1, bookPage: String(r.bookPage || '').slice(0, 40), bookNote: String(r.bookNote || '').slice(0, 60) });
  }
  return list;
}

/** 교재 불일치 메모 — "교재 불일치: 사진은 유형편 13쪽 (제출은 개념편) — 제출: 개념+유형 라이트 중1-1 개념편 (22개정) 13쪽" */
function hwuBookMismatchNote_(list, key, row) {
  var parts = [];
  for (var i = 0; i < (list || []).length; i++) {
    var m = list[i];
    var d = m.bookPage || '다른 교재';
    if (m.bookNote) d += ' (' + m.bookNote + ')';
    parts.push((list.length > 1 ? ('사진 ' + m.ph + ' ') : '') + d);
  }
  var sub = '';
  if (key && key.book) sub = (key.book.name || key.book.bookId) + (key.pages && key.pages.length ? ' ' + key.pages.join(',') + '쪽' : '');
  else sub = ewNorm_(row && row.bookOrNote);
  return ('교재 불일치: 사진은 ' + parts.join(' / ') + (sub ? ' — 제출: ' + sub : '')).replace(/\s+/g, ' ').trim().slice(0, 180);
}

/** 교재 불일치 결과 — 채점하지 않고 선생님 확인용으로만 남긴다(classifier book_mismatch: aiDetailJson.bookMismatch=true). */
function hwuBookMismatchOut_(res, key, qnoMode, total, ph, fastModel, list, tMs) {
  var note = hwuBookMismatchNote_(list, key, null);
  res.aiStatus = 'error';
  res.aiWrongNumbers = ''; res.aiWrongCount = ''; res.aiTotalCount = ''; res.aiWrongRate = '';
  res.aiSolOk = '';
  res.aiSolNote = (note + ' · 제출한 교재와 달라 채점하지 않았습니다. 선생님이 확인해 드릴게요.').slice(0, 200);
  res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'key', bkchk: 1, err: 'book_mismatch',
    bookMismatch: true, bookMismatchNote: note, bookMismatchPhotos: list,
    bookId: key && key.book ? key.book.bookId : '', bookName: key && key.book ? (key.book.name || '') : '',
    pages: key && key.pages ? key.pages.join(',') : '', qno: qnoMode ? true : undefined,
    total: total || 0, judged: 0, model: fastModel, tMs: tMs || null, ph: ph });
  return res;
}

/** reads 에서 bookMatch="note"(풀이노트만) 사진의 확인값 목록 */
function hwuNoteChecks_(reads) {
  var out = [];
  for (var i = 0; i < (reads || []).length; i++) {
    var r = reads[i];
    if (!r || !r.ok || r.bookMatch !== 'note') continue;
    out.push({ ph: i + 1,
      leg: String(r.noteLegibility || '').slice(0, 12),
      legNote: String(r.noteLegibilityNote || '').slice(0, 60),
      errs: String(r.noteErrors || '').slice(0, 120),
      student: String(r.noteStudent || '').slice(0, 100) });
  }
  return out;
}

/** 선생님 전용 메모 — "[풀이노트] 가독성: 좋음 (또렷하고 줄이 정리됨) · 과정 오류: 없음" */
function hwuNoteMemo_(list) {
  var parts = [];
  for (var i = 0; i < (list || []).length; i++) {
    var n = list[i];
    var line = '[풀이노트] 가독성: ' + (n.leg || '미확인') + (n.legNote ? ' (' + n.legNote + ')' : '')
      + ' · 과정 오류: ' + (n.errs || '미확인');
    parts.push(list.length > 1 ? ('사진 ' + n.ph + ' ' + line) : line);
  }
  return parts.join(' / ').replace(/\s+/g, ' ').trim().slice(0, 220);
}

/** 학생에게 나갈 수 있는 일반 피드백만 통과 — 교재 대조·채점 기준·내부 표현은 버린다 */
function hwuNoteStudentSafe_(s) {
  var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (/교재|지면|대조|채점|풀이\s*노트|노트뿐|확인\s*불가|문제와\s*맞|정답|제출란/.test(t)) return '';
  return t.slice(0, 120);
}

/** 학생에게 나갈 일반 피드백(교재 대조·채점 기준 언급 금지) */
function hwuNoteStudent_(list) {
  var parts = [];
  for (var i = 0; i < (list || []).length; i++) {
    var s = hwuNoteStudentSafe_(list[i].student);
    if (s) parts.push(s);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 140);
}

function hwuGradeCore_(row, photos, gm) {
  var res = { aiStatus: '', aiWrongNumbers: '', aiWrongCount: '', aiTotalCount: '', aiWrongRate: '',
              aiSolOk: '', aiSolNote: '', aiDetailJson: '' };
  var ph = [];
  for (var g = 0; g < (gm || []).length; g++) ph.push(String(gm[g]));
  if (!photos.length) {
    res.aiStatus = 'error';
    res.aiSolNote = HWU.AI_ERR_NOTE;
    res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, err: 'no_photo', ph: ph });
    return res;
  }
  var key = null;
  try { key = hwuKeyFor_(row); } catch (eK) { key = null; }
  var keyOk = !!(key && key.questions && key.questions.length);
  var fastModel = HWU.AI_MODEL_FAST;

  /* ── 답지 미등록(no_key): 사진 1장씩 병렬로 풀이과정·글씨체만 확인 ── */
  if (!keyOk) {
    var itemsNK = [];
    for (var n0 = 0; n0 < photos.length; n0++) {
      itemsNK.push({ models: [fastModel], parts: [
        { text: hwuNoKeyPhotoPrompt_(row, key, n0 + 1, photos.length) },
        { inline_data: { mime_type: photos[n0].mime, data: photos[n0].b64 } } ] });
    }
    var rrNK = hwuGeminiBatch_(itemsNK);
    var usedNK = {}, namesNK = {}, anyOk = false, solB = null, handB = null, notesNK = [];
    for (var n1 = 0; n1 < photos.length; n1++) {
      var rp = rrNK[n1] || {};
      usedNK[String(n1 + 1)] = 'flash-lite';
      namesNK[String(n1 + 1)] = rp.model || fastModel;
      if (!rp.ok || !rp.json || typeof rp.json !== 'object') continue;
      anyOk = true;
      var jn = rp.json;
      var sb = ewTriBool_(Object.prototype.hasOwnProperty.call(jn, 'solutionOk') ? jn.solutionOk : jn.solOk);
      var hb = ewTriBool_(jn.handwritingOk);
      var sn = ewNorm_(jn.solutionNote != null ? jn.solutionNote : jn.solNote);
      var hn = ewNorm_(jn.handwritingNote);
      if (sb === false) solB = false; else if (sb === true && solB !== false) solB = true;
      if (hb === false) handB = false; else if (hb === true && handB !== false) handB = true;
      if (sn && notesNK.indexOf(sn) < 0) notesNK.push(sn);
      if (hn && notesNK.indexOf(hn) < 0) notesNK.push(hn);
    }
    if (!anyOk) {
      res.aiStatus = 'error';
      res.aiSolNote = HWU.AI_ERR_NOTE;
      res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'no_key', err: String((rrNK[0] && rrNK[0].error) || 'ai_fail'),
        status: (rrNK[0] && rrNK[0].status) || 0, skipped: !!(rrNK[0] && rrNK[0].skipped), ph: ph,
        modelUsed: usedNK, modelNames: namesNK, escalatedPages: [] });
      return res;
    }
    var noteOutNK = notesNK.slice();
    if (solB === false && !noteOutNK.length) noteOutNK.unshift('식(풀이과정)이 없는 문항이 있습니다. 식을 써서 다시 올려 주세요.');
    if (handB === false && !noteOutNK.length) noteOutNK.push('글씨를 알아보기 어려운 문항이 있습니다.');
    res.aiSolOk = solB === true ? 'Y' : (solB === false ? 'N' : '');
    res.aiSolNote = noteOutNK.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
    res.aiStatus = 'no_key';
    res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'no_key', model: fastModel,
      modelUsed: usedNK, modelNames: namesNK, escalatedPages: [],
      bookId: key && key.book ? key.book.bookId : '', pages: key && key.pages ? key.pages.join(',') : '',
      solOk: solB, solNote: res.aiSolNote, handOk: handB, handNote: notesNK.join(' ').slice(0, 100), ph: ph });
    return res;
  }

  /* ── 정답 모드 — 쪽별 병렬 블라인드 판독 + 코드 판정 + 선택적 에스컬레이션 ── */
  var qs = key.questions;
  var qnoMode = !!key.qnoMode;   /* hwu-9 — 쪽 대신 고유 문항번호로 조회하는 우회 */
  var byKey = {}, byNo = {}, byPage = {}, pgs = (key.pages || []).slice();
  for (var q = 0; q < qs.length; q++) {
    byKey[qs[q].page + '|' + qs[q].no] = qs[q];
    if (!byNo[qs[q].no]) byNo[qs[q].no] = [];
    byNo[qs[q].no].push(qs[q]);
    if (!byPage[qs[q].page]) byPage[qs[q].page] = [];
    byPage[qs[q].page].push(qs[q]);
  }
  var fixedMap = !qnoMode && !!(pgs.length && photos.length === pgs.length);
  var singlePage = !qnoMode && (pgs.length === 1);
  var plan = [];
  for (var pi = 0; pi < photos.length; pi++) {
    if (qnoMode) { plan.push({ photo: pi + 1, page: 0, qs: [], qno: true }); continue; }
    var pgFixed = 0;
    if (fixedMap) pgFixed = pgs[pi];
    else if (singlePage) pgFixed = pgs[0];
    plan.push({ photo: pi + 1, page: pgFixed, qs: pgFixed ? (byPage[pgFixed] || []) : qs });
  }

  /* 1차 — 사진 1장씩 병렬, flash-lite, 정답 없이 판독만 */
  var tStart = Date.now();
  var items1 = [];
  for (var i1 = 0; i1 < photos.length; i1++) {
    items1.push({ models: [fastModel], parts: [
      { text: qnoMode ? hwuBlindPromptQNo_(row, key, i1 + 1, photos.length, false, null)
                      : hwuBlindPrompt_(row, key, i1 + 1, photos.length, plan[i1].qs, plan[i1].page, pgs) },
      { inline_data: { mime_type: photos[i1].mime, data: photos[i1].b64 } } ] });
  }
  var rr1 = hwuGeminiBatch_(items1);
  var tPass1 = Date.now();
  var reads = [];
  for (var i2 = 0; i2 < photos.length; i2++) reads.push(hwuReadPhoto_(rr1[i2], plan[i2], key, byKey, byNo));

  /* hwu-11.1 — 교재 불일치 선확인: 불일치 사진이 하나라도 있으면 억지로 채점하지 않고 선생님 확인용 결과로 */
  var mis1 = hwuBookMismatchInfo_(reads);
  if (mis1.length) return hwuBookMismatchOut_(res, key, qnoMode, qs.length, ph, fastModel, mis1, { p1: Date.now() - tStart });

  /* 판독값 합치기(사진 순서 우선) → 문항별 코드 판정 목록 */
  function collect(readsArr) {
    var merged = {}, srcPhoto = {};
    for (var a = 0; a < readsArr.length; a++) {
      var rd = readsArr[a];
      if (!rd || !rd.ok) continue;
      for (var kk in rd.entries) if (Object.prototype.hasOwnProperty.call(rd.entries, kk)) {
        if (merged[kk]) continue;
        merged[kk] = rd.entries[kk];
        srcPhoto[kk] = a;
      }
    }
    var list = [];
    for (var q2 = 0; q2 < qs.length; q2++) {
      var qq = qs[q2], k2 = qq.page + '|' + qq.no;
      var e = merged[k2];
      if (!e) continue;
      list.push({ q: qq, j: hwuJudgeEntry_(qq, e), ph: (srcPhoto[k2] == null ? 0 : srcPhoto[k2]) + 1 });
    }
    if (qnoMode) {
      /* hwu-9 — 교재에 없는 번호(키 '?번호')는 검수필요(?)로 목록에 남긴다 */
      for (var uk in merged) if (Object.prototype.hasOwnProperty.call(merged, uk) && uk.charAt(0) === '?') {
        var ue = merged[uk];
        var uq = { page: 0, no: ue.no, answer: '' };
        list.push({ q: uq, j: hwuJudgeEntry_(uq, ue), ph: (srcPhoto[uk] == null ? 0 : srcPhoto[uk]) + 1 });
      }
    }
    return list;
  }

  /* 2차 — 1차 판정에서 걸린 사진(쪽)만 상위 flash 모델로 1회 재판독 */
  var allowMissing = fixedMap || photos.length === 1;
  var escPlan = qnoMode ? hwuEscPlanQNo_(reads, key) : hwuEscPlan_(reads, plan, qs, allowMissing);
  var escIdx = [];
  for (var e1 = 0; e1 < escPlan.length; e1++) if (escPlan[e1].reasons.length) escIdx.push(e1);

  var tPass2End = 0;
  var readsFinal = reads.slice();
  var modelUsed = {}, modelNames = {}, escalatedPages = [], escDetail = {};
  for (var m0 = 0; m0 < photos.length; m0++) {
    modelUsed[String(m0 + 1)] = 'flash-lite';
    modelNames[String(m0 + 1)] = (reads[m0] && reads[m0].model) || fastModel;
  }
  if (escIdx.length) {
    /* v34.3 — 상위 flash 모델은 무료 한도 분당 요청 제한이 있어 한 장씩 순서대로 보낸다(429 로 다른 장까지 죽지 않게).
       앞 장에서 429·5xx 로 쉬는 모델이 되면 다음 장은 자동으로 flash-lite 포커스 재판독으로 간다. */
    var rr2 = [];
    for (var e2 = 0; e2 < escIdx.length; e2++) {
      var ix = escIdx[e2];
      var fq = escPlan[ix].focus;
      var qs2 = fq.length ? fq : plan[ix].qs;
      var focusNos = [];
      if (qnoMode) for (var fn = 0; fn < fq.length; fn++) focusNos.push(String(fq[fn].no));
      var escModels = hwuEscModels_().concat([fastModel]);
      var r2 = hwuGeminiBatch_([{ models: escModels, retries: HWU.AI_ESC_RETRIES, advanceOnError: true, markDown: hwuEscMarkDown_, parts: [
        { text: qnoMode ? hwuBlindPromptQNo_(row, key, ix + 1, photos.length, true, focusNos)
                        : hwuBlindPrompt_(row, key, ix + 1, photos.length, qs2, plan[ix].page, pgs, true) },
        { inline_data: { mime_type: photos[ix].mime, data: photos[ix].b64 } } ] }]);
      rr2.push((r2 && r2[0]) || {});
    }
    tPass2End = Date.now();
    for (var e3 = 0; e3 < escIdx.length; e3++) {
      var ix2 = escIdx[e3], rp2 = rr2[e3] || {};
      var rd2 = hwuReadPhoto_(rp2, plan[ix2], key, byKey, byNo);
      var noteEsc = escPlan[ix2].reasons.join('+');
      if (rd2.ok && rd2.readable && rd2.bookMatch !== 'note' && rd2.bookMatch !== 'mismatch') {
        var base = reads[ix2];
        var usedEsc = !!(rp2.model && rp2.model !== fastModel);
        /* 2차 판독으로 이 사진의 판독값을 교체하되, 2차가 빠뜨린 문항은 1차 판독값을 남긴다.
           v34.4 — · 상위 모델(flash-escalated): 1차 O 를 X 로 뒤집으면(충돌) X 확정 대신 확인 필요(?)
                    · flash-lite 폴백 재판독: 1차 O 는 건드리지 않는다(같은 모델 재판독으로 맞던 답을 뒤집지 않게) */
        var mergedEntries = {}, kk2;
        for (kk2 in (base.entries || {})) if (Object.prototype.hasOwnProperty.call(base.entries, kk2)) mergedEntries[kk2] = base.entries[kk2];
        for (kk2 in rd2.entries) if (Object.prototype.hasOwnProperty.call(rd2.entries, kk2)) {
          var qqC = byKey[kk2], e1C = (base.entries || {})[kk2], e2C = rd2.entries[kk2];
          if (qqC && e1C) {
            var j1C = hwuJudgeEntry_(qqC, e1C), j2C = hwuJudgeEntry_(qqC, e2C);
            if (j1C.m === 'O' && !usedEsc) continue;   /* 폴백 재판독은 1차 O 유지 */
            if (j1C.m === 'O' && j2C.m === 'X') {
              e2C = { page: e2C.page, no: e2C.no, circledOption: e2C.circledOption, writtenValue: e2C.writtenValue, answered: e2C.answered,
                      unclear: true, reason: '1·2차 판독 충돌(확인 필요)' };
            }
          }
          mergedEntries[kk2] = e2C;
        }
        rd2.entries = mergedEntries;
        readsFinal[ix2] = rd2;
        modelUsed[String(ix2 + 1)] = usedEsc ? 'flash-escalated' : 'flash-lite-fallback';
        modelNames[String(ix2 + 1)] = rp2.model || fastModel;
        if (!usedEsc) noteEsc += ';fallback' + (rp2.status ? (':' + rp2.status) : '');
      } else {
        /* 2차 실패 → 1차 판독 유지 */
        modelUsed[String(ix2 + 1)] = 'flash-lite';
        noteEsc += ';esc-fail:' + String((rp2 && rp2.error) || rd2.err || 'unknown');
      }
      var epg = plan[ix2].page || (rd2 && rd2.photoPage) || 0;
      if (epg > 0 && escalatedPages.indexOf(epg) < 0) escalatedPages.push(epg);
      escDetail[String(ix2 + 1)] = noteEsc;
    }
    escalatedPages.sort(function (a, b) { return a - b; });
  }

  var tMs = { p1: tPass1 - tStart, p2: tPass2End ? (tPass2End - tPass1) : 0, judge: Date.now() - (tPass2End || tPass1) };
  /* hwu-11.1 — 2차 재판독에서 교재 불일치가 드러난 경우도 채점하지 않는다 */
  var mis2 = hwuBookMismatchInfo_(readsFinal);
  if (mis2.length) return hwuBookMismatchOut_(res, key, qnoMode, qs.length, ph, fastModel, mis2, tMs);
  /* 최종 판정 — 합쳐진 판독값을 코드가 다시 대조 */
  var listF = collect(readsFinal);
  var judgedCount = 0, wrongList = [], unclearList = [], detailRes = [];
  for (var q3 = 0; q3 < listF.length; q3++) {
    var it = listF[q3], qq3 = it.q, j3 = it.j;
    if (j3.m === 'O' || j3.m === 'X') judgedCount++;
    if (j3.m === 'X') wrongList.push(qq3.no);
    if (j3.m === '?') unclearList.push(qq3.no);
    detailRes.push({ p: qnoMode ? 0 : qq3.page, n: qq3.no, m: j3.m, ph: it.ph,
      a: String(j3.a == null ? '' : j3.a).slice(0, 28), r: String(j3.r == null ? '' : j3.r).slice(0, 40) });
  }

  /* 풀이과정(식)·글씨체 — 사진별 결과를 합친다(하나라도 false 면 false) */
  var solB2 = null, handB2 = null, notes = [];
  for (var m1 = 0; m1 < readsFinal.length; m1++) {
    var rm = readsFinal[m1];
    if (!rm || !rm.ok) continue;
    if (rm.bookMatch === 'note' || rm.bookMatch === 'mismatch') continue;   /* hwu-11.1 — 풀이노트 사진은 풀이과정·글씨체 판정에서 뺸다(별도 기록) */
    if (rm.solOk === false) solB2 = false; else if (rm.solOk === true && solB2 !== false) solB2 = true;
    if (rm.handOk === false) handB2 = false; else if (rm.handOk === true && handB2 !== false) handB2 = true;
    if (rm.solNote && notes.indexOf(rm.solNote) < 0) notes.push(rm.solNote);
    if (rm.handNote && notes.indexOf(rm.handNote) < 0) notes.push(rm.handNote);
  }
  var notesOut = notes.slice();
  if (solB2 === false && !notesOut.length) notesOut.unshift('식(풀이과정)이 없는 문항이 있습니다. 식을 써서 다시 올려 주세요.');
  if (handB2 === false && !notesOut.length) notesOut.push('글씨를 알아보기 어려운 문항이 있습니다.');
  res.aiSolOk = solB2 === true ? 'Y' : (solB2 === false ? 'N' : '');
  res.aiSolNote = notesOut.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  var solNoteJoined = solB2 === false || solB2 === true ? res.aiSolNote : '';
  var noteChecks = hwuNoteChecks_(readsFinal);
  var noteMemo = noteChecks.length ? hwuNoteMemo_(noteChecks) : '';
  var noteStudent = noteChecks.length ? hwuNoteStudent_(noteChecks) : '';
  /* 본문 사진과 풀이노트가 섞인 제출 — 풀이 노트의 일반 피드백(학생용)을 풀이 메모 뒤에 붙인다 */
  if (noteStudent && res.aiSolNote.indexOf(noteStudent) < 0) {
    res.aiSolNote = ((res.aiSolNote ? res.aiSolNote + ' ' : '') + noteStudent).replace(/\s+/g, ' ').trim().slice(0, 200);
    solNoteJoined = (solB2 === false || solB2 === true) ? res.aiSolNote : '';
  }

  /* hwu-11.1 — 풀이노트만 있는 사진뿐(교재 지면 없음): 문항 채점 대신 가독성·풀이 과정 오류만 확인해 기록 */
  var nonNoteOk = 0;
  for (var nn = 0; nn < readsFinal.length; nn++) {
    var rn = readsFinal[nn];
    if (rn && rn.ok && rn.bookMatch !== 'note' && rn.bookMatch !== 'mismatch') nonNoteOk++;
  }
  if (!judgedCount && noteChecks.length && !nonNoteOk) {
    var stuNote = noteStudent;
    if (!stuNote) {
      var badLeg = false;
      for (var nl = 0; nl < noteChecks.length; nl++) if (noteChecks[nl].leg === '나쁨') badLeg = true;
      stuNote = badLeg ? '글씨를 조금만 더 또렷하게 써 줘!' : '글씨 잘 읽혀요! 오늘도 수고했어.';
    }
    res.aiStatus = 'done';
    res.aiSolOk = '';
    res.aiSolNote = stuNote;
    res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'key', bkchk: 1, noteOnly: true,
      noteMemo: noteMemo, noteStudent: stuNote, noteChecks: noteChecks,
      bookId: key.book.bookId, bookName: key.book.name || '', pages: key.pages.join(','), qno: qnoMode ? true : undefined,
      total: qs.length, judged: 0, model: fastModel, modelUsed: modelUsed, modelNames: modelNames,
      escalatedPages: escalatedPages, esc: escDetail, tMs: tMs, ph: ph });
    return res;
  }

  if (!judgedCount) {
    res.aiStatus = 'error';
    var anyReadable = false;
    for (var ar = 0; ar < readsFinal.length; ar++) if (readsFinal[ar] && readsFinal[ar].ok && readsFinal[ar].readable) anyReadable = true;
    var why = (!anyReadable) ? '사진을 읽기 어려워요. '
      : (unclearList.length ? '판독이 애매한 문항이 있어요. ' : 'AI가 문항을 채점하지 못했어요. ');
    res.aiSolNote = why + HWU.AI_ERR_NOTE;
    res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'key', bkchk: 1, err: 'no_marks', bookId: key.book.bookId,
      bookName: key.book.name || '', pages: key.pages.join(','), total: qs.length, qno: qnoMode ? true : undefined,
      model: fastModel, modelUsed: modelUsed, modelNames: modelNames, escalatedPages: escalatedPages,
      esc: escDetail, tMs: tMs, solOk: solB2, solNote: solNoteJoined,
      unclear: hwuQNoList_(unclearList), res: detailRes, ph: ph });
    return res;
  }
  var wNums = hwuQNoList_(wrongList);
  res.aiStatus = 'done';
  res.aiWrongNumbers = wNums.join(', ');   /* v30 — 시트가 숫자로 바꾸지 않게 ', ' 로 쓴다 */
  res.aiWrongCount = wNums.length;
  res.aiTotalCount = judgedCount;
  res.aiWrongRate = hwuAiRate_(wNums.length, judgedCount);
  res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'key', bkchk: 1, model: fastModel,
    modelUsed: modelUsed, modelNames: modelNames, escalatedPages: escalatedPages, esc: escDetail, tMs: tMs,
    bookId: key.book.bookId, bookName: key.book.name || '', pages: key.pages.join(','), qno: qnoMode ? true : undefined,
    total: qs.length, judged: judgedCount, wrong: wNums, unclear: hwuQNoList_(unclearList),
    res: detailRes, solOk: solB2, solNote: solNoteJoined, handOk: handB2, handNote: notes.join(' ').slice(0, 100), ph: ph,
    noteChecks: noteChecks.length ? noteChecks : undefined,
    noteMemo: noteMemo || undefined, noteStudent: noteStudent || undefined });
  return res;
}

/** AI 결과를 W~AD열에만 저장 — 잠금 안에서 행을 다시 읽어 다른 열은 건드리지 않는다. */
function hwuSaveAi_(submitId, f) {
  ewLock_(function () {
    hwuEnsureAiCols_();
    var rd = ewRead_(HWU.SHEET, HWU_HDR);
    var hitRow = -1, cur = null;
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      if (String(ewNorm_(o.submitId)).toUpperCase() === submitId) { hitRow = i + 2; cur = o; break; }
    }
    if (hitRow < 0) return;
    var one = {};
    for (var k in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, k)) one[k] = cur[k];
    for (var k2 in f) if (Object.prototype.hasOwnProperty.call(f, k2)) one[k2] = f[k2];
    ewUpdate_(rd, hitRow, one);
  });
}

/** v30 — 같은 사진(md5 목록) + 같은 교재 + 같은 쪽수 + 같은 정답 모드(v30 이후)로 이미 채점된 행을 찾아 결과를 재사용한다. */
function hwuFindGradeCache_(mySubmitId, curOut, md5s) {
  try {
    if (!md5s || !md5s.length) return null;
    var key = hwuKeyFor_(curOut);
    if (!key || !key.questions || !key.questions.length) return null;
    var bookId = key.book.bookId, pagesKey = key.pages.join(',');
    var sig = md5s.join('|');
    var rd = ewRead_(HWU.SHEET, HWU_HDR);
    var seen = 0;
    for (var i = rd.rows.length - 1; i >= 0 && seen < 40; i--) {
      var o = ewRow_(rd, rd.rows[i]);
      var sid = String(ewNorm_(o.submitId)).toUpperCase();
      if (!sid) continue;
      if (sid === String(mySubmitId).toUpperCase()) continue;
      if (hwuAiStatus_(o.aiStatus) !== 'done') continue;
      seen++;
      var raw = ewNorm_(o.aiDetailJson);
      if (!raw) continue;
      var d = null;
      try { d = JSON.parse(raw); } catch (e) { continue; }
      if (!d || d.mode !== 'key' || Number(d.v) < HWU.AI_DETAIL_V) continue;   /* v34 — v30~33(합산 판독) 캐시는 쓰지 않는다 */
      if (!d.bkchk || d.noteOnly) continue;   /* hwu-11.1 — 교재·쪽 선확인 전 캐시·풀이노트 전용 결과는 재사용하지 않는다 */
      if (ewNorm_(d.bookId) !== bookId || ewNorm_(d.pages) !== pagesKey) continue;
      if (Object.prototype.toString.call(d.ph) !== '[object Array]') continue;
      if (d.ph.join('|') !== sig) continue;
      var src = hwuRowOut_(o);
      var d2 = {};
      for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) d2[k] = d[k];
      d2.cached = true;
      d2.cachedFrom = src.submitId;
      return { aiStatus: 'done', aiWrongNumbers: hwuQNoList_(src.aiWrongNumbers).join(', '),
               aiWrongCount: src.aiWrongCount, aiTotalCount: src.aiTotalCount, aiWrongRate: src.aiWrongRate,
               aiSolOk: src.aiSolOk, aiSolNote: src.aiSolNote, aiDetailJson: hwuDetailJson_(d2) };
    }
  } catch (eC) { }
  return null;
}

/* ── 공개 엔드포인트: hwuAutoGrade ────────────────────────────────── */

function hwuAutoGrade(a) {
  a = a || {};
  var submitId = String(ewNorm_(a.submitId)).toUpperCase();
  if (!/^HWU-\d{8}-[A-Z0-9]{4}$/.test(submitId)) throw ewErr_('제출 번호가 올바르지 않습니다.', 'BAD_SUBMIT');
  hwuEnsureAiCols_();
  var rd = ewRead_(HWU.SHEET, HWU_HDR);
  var hitRow = -1, cur = null;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (String(ewNorm_(o.submitId)).toUpperCase() === submitId) { hitRow = i + 2; cur = o; break; }
  }
  if (hitRow < 0) throw ewErr_('제출 기록을 찾지 못했습니다.', 'NOT_FOUND');

  /* 인증 — 교사 또는 본인 학생 PIN */
  var t = null;
  try { t = hwuTeacher_(a.pin); } catch (eT) { t = null; }
  if (t) {
    if (t.restrict && ewNorm_(cur.reportTarget) !== t.restrict) throw ewErr_('이 제출을 볼 권한이 없습니다.', 'AUTH_SCOPE');
  } else {
    var sid = ewNorm_(a.studentId) || ewNorm_(cur.studentId);
    if (String(sid).toUpperCase() !== String(ewNorm_(cur.studentId)).toUpperCase()) {
      throw ewErr_('본인 숙제만 AI 채점을 요청할 수 있습니다.', 'AUTH');
    }
    ewHwStudent_({ studentId: sid, code: a.pin });
  }

  var curOut = hwuRowOut_(cur);
  var force = (String(a.force || '') === '1' || a.force === true);
  if (!force && (curOut.aiStatus === 'done' || curOut.aiStatus === 'no_key')) {
    return hwuOk_({ submitId: submitId, cached: true, row: t ? curOut : hwuPubRow_(curOut) });
  }

  /* 사진(최대 10장) + 사진 md5 목록(캐시 키) */
  var photos = [], md5s = [], ids = curOut.photoIds || [];
  for (var p = 0; p < ids.length && photos.length < HWU.AI_MAX_PHOTOS; p++) {
    try {
      var f = DriveApp.getFileById(ids[p]);
      var blob = f.getBlob();
      var bytes = blob.getBytes();
      var mime = blob.getContentType() || 'image/jpeg';
      if (!/^image\//.test(mime)) mime = 'image/jpeg';
      photos.push({ mime: mime, b64: Utilities.base64Encode(bytes) });
      var md5 = '';
      try { md5 = f.getMd5(); } catch (eM) { md5 = ''; }
      md5s.push(md5 || ('b' + bytes.length + ':' + photos.length));
    } catch (eP) { }
  }

  /* v30 — 같은 사진+교재+쪽수의 이전 채점 결과가 있으면 Gemini 를 다시 부르지 않고 재사용 */
  var cacheHit = force ? null : hwuFindGradeCache_(submitId, curOut, md5s);
  /* hwu-11 — FLOW 숙제(subject 영어 · flowJson 있음)는 전용 채점 코어로 */
  var out = curOut.flow ? hwuFlowGradeCore_(curOut, photos, md5s) : (cacheHit || hwuGradeCore_(curOut, photos, md5s));
  hwuSaveAi_(submitId, out);

  var rd2 = ewRead_(HWU.SHEET, HWU_HDR);
  var fresh = null;
  for (var q = 0; q < rd2.rows.length; q++) {
    var o2 = ewRow_(rd2, rd2.rows[q]);
    if (String(ewNorm_(o2.submitId)).toUpperCase() === submitId) { fresh = hwuRowOut_(o2); break; }
  }
  var finalRow = fresh || curOut;
  if (!t && finalRow.flow) finalRow = hwuPubRow_(finalRow);   /* 학생에게는 aiDetail(전문해석 원문·정답)을 절대 내리지 않는다 */
  return hwuOk_({ submitId: submitId, cached: cacheHit ? 'photo' : false, row: finalRow });
}



/* ══════════════════════════════════════════════════════════════════
   v29 (2026-12-24 · hwu-4) — 진행 중인 책 · 일일 기준 쪽수 주간 누적 · 오늘 숙제 없음
   ──────────────────────────────────────────────────────────────────
   · 「통합_숙제설정」 — 학생별 진행 중인 책(복수) · 일일 기준 쪽수 · 주말 포함
       행이 없으면 학년 기본값(초등 2 · 중등 4 · 고등 자율 0 · 김아린 예외 4/주말 포함)
   · 「통합_숙제없음」 — 선생님 화면 전용. 체크한 날은 그날 목표(분모)에서 빠지고 누락으로도 안 쌓인다
   · 「통합_숙제제출」 AE열 donePages — pageInfo 자동 추출, 학생/선생님이 직접 고칠 수 있다
   · 주간 누적(A안) — 2026-12-28(월) 1주차 시작, 매주 월요일 리셋
       일일 표기: 오늘 한 쪽수 / (오늘 목표 + 전날까지 누락)  예) 월 2/4 → 화 2/6
       초등: 기준보다 더 하면 초과 강조 없이 '완료' · 초과분은 다음 날 계산에 반영
       주간 표기: 전체 푼 쪽수 / 주간 총 목표 수 (금요일 보고) · 고등(0쪽)은 자율
   ══════════════════════════════════════════════════════════════════ */

/** 학년 표기 → 초등 | 중등 | 고등 | '' */
function hwuGradeGroup_(g) {
  var s = String(g == null ? '' : g).replace(/\s+/g, '');
  if (!s) return '';
  if (/^(고|고등)/.test(s)) return '고등';
  if (/^(중|중등)/.test(s)) return '중등';
  if (/^(초|초등)|^[1-6]학년/.test(s)) return '초등';
  return ewGradeGroup_(s);
}

function hwuBool_(v) {
  if (v === true) return true;
  var s = String(v == null ? '' : v).replace(/\s+/g, '').toUpperCase();
  return (s === 'Y' || s === 'TRUE' || s === '1' || s === 'ON' || s === 'YES');
}

/** 「통합_숙제설정」·「통합_숙제없음」 탭 보장 + 머리글. 필요하면 김아린 예외 기본값을 심는다. */
function hwuEnsureTabs_() {
  try { ewSheet_(HWU.SETTINGS_SHEET, HWU_SETTINGS_HDR); } catch (e) { }
  try { ewSheet_(HWU.NOHW_SHEET, HWU_NOHW_HDR); } catch (e2) { }
  try { ewEnsureCols_(HWU.SETTINGS_SHEET, HWU_SETTINGS_HDR); ewEnsureCols_(HWU.NOHW_SHEET, HWU_NOHW_HDR); } catch (e3) { }
}

/** 김아린(ST040 · 고1) 예외 기본값 — 설정 시트에 행이 없을 때만 한 번 심는다. */
function hwuSeedSettings_() {
  try {
    var sh = ewSs_().getSheetByName(HWU.SETTINGS_SHEET);
    if (!sh) return false;
    var vals = sh.getDataRange().getValues() || [];
    for (var i = 1; i < vals.length; i++) {
      var r = vals[i] || [];
      if (String(ewNorm_(r[0])).toUpperCase() === HWU.SEED_STUDENT.studentId || ewNorm_(r[1]) === HWU.SEED_STUDENT.studentName) return false;
    }
    var rd = ewRead_(HWU.SETTINGS_SHEET, HWU_SETTINGS_HDR);
    var seed = { studentId: HWU.SEED_STUDENT.studentId, studentName: HWU.SEED_STUDENT.studentName,
                 activeBooksJson: '', dailyTargetPages: HWU.SEED_STUDENT.pages,
                 includeWeekend: HWU.SEED_STUDENT.weekend ? 'Y' : 'N', updatedAt: ewNow_(), updatedBy: '기본값 시드' };
    ewLock_(function () { ewAppend_(rd, seed); });
    return true;
  } catch (e) { return false; }
}

/** activeBooksJson → [{name, bookId}] (안전 파싱 · 최대 HWU.MAX_BOOKS) */
function hwuBooksParse_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return [];
  var arr = null;
  try { arr = JSON.parse(s); } catch (e) { arr = null; }
  if (Object.prototype.toString.call(arr) !== '[object Array]') return [];
  var out = [], seen = {};
  for (var i = 0; i < arr.length && out.length < HWU.MAX_BOOKS; i++) {
    var x = arr[i], nm = '', bid = '';
    if (typeof x === 'string') nm = ewNorm_(x);
    else if (x && typeof x === 'object') { nm = ewNorm_(x.name); bid = ewNorm_(x.bookId); }
    nm = nm.replace(/\s+/g, ' ').slice(0, HWU.MAX_BOOK_NAME);
    if (!nm) continue;
    var key = nm + '|' + bid;
    if (seen[key]) continue;
    seen[key] = 1;
    out.push({ name: nm, bookId: bid });
  }
  return out;
}

/** [{name, bookId}] · 문자열 배열 → activeBooksJson 문자열 (없으면 '') */
function hwuBooksStr_(arr) {
  var list = Object.prototype.toString.call(arr) === '[object Array]' ? arr : [];
  var out = [], seen = {};
  for (var i = 0; i < list.length && out.length < HWU.MAX_BOOKS; i++) {
    var x = list[i], nm = '', bid = '';
    if (typeof x === 'string') nm = ewNorm_(x);
    else if (x && typeof x === 'object') { nm = ewNorm_(x.name); bid = ewNorm_(x.bookId); }
    nm = nm.replace(/\s+/g, ' ').slice(0, HWU.MAX_BOOK_NAME);
    if (!nm) continue;
    var key = nm + '|' + bid;
    if (seen[key]) continue;
    seen[key] = 1;
    out.push({ name: nm, bookId: bid });
  }
  if (!out.length) return '';
  try { return JSON.stringify(out); } catch (e) { return ''; }
}

/** 「통합_숙제설정」 전체 읽기 → map[studentId] */
function hwuReadSettings_() {
  var map = {};
  try {
    var rd = ewRead_(HWU.SETTINGS_SHEET, HWU_SETTINGS_HDR);
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      var id = String(ewNorm_(o.studentId)).toUpperCase();
      if (!id) continue;
      var we = String(ewNorm_(o.includeWeekend)).toUpperCase();
      var dp = ewNorm_(o.dailyTargetPages);
      map[id] = {
        studentId: id, studentName: ewNorm_(o.studentName),
        activeBooks: hwuBooksParse_(o.activeBooksJson),
        dailyTargetPages: (dp === '' ? '' : hwuAiInt_(dp)),
        includeWeekend: (we === 'Y' ? 'Y' : (we === 'N' ? 'N' : '')),
        updatedAt: ewAtStr_(o.updatedAt), updatedBy: ewNorm_(o.updatedBy)
      };
    }
  } catch (e) { }
  return map;
}

/** 「통합_숙제없음」 전체 읽기 → set['date|studentId'] */
function hwuReadNoHw_() {
  var set = {};
  try {
    var rd = ewRead_(HWU.NOHW_SHEET, HWU_NOHW_HDR);
    for (var i = 0; i < rd.rows.length; i++) {
      var o = ewRow_(rd, rd.rows[i]);
      var d = ewDateStr_(o.date), id = String(ewNorm_(o.studentId)).toUpperCase();
      if (!d || !id) continue;
      set[d + '|' + id] = { note: ewNorm_(o.note), updatedAt: ewAtStr_(o.updatedAt), updatedBy: ewNorm_(o.updatedBy) };
    }
  } catch (e) { }
  return set;
}

/** 학생 기본값 — 학년 + 김아린 예외 */
function hwuDefaultFor_(student) {
  var g = hwuGradeGroup_(student && student.grade);
  var pages = Object.prototype.hasOwnProperty.call(HWU.DEFAULT_TARGET, g) ? HWU.DEFAULT_TARGET[g] : 0;
  var weekend = Object.prototype.hasOwnProperty.call(HWU.DEFAULT_WEEKEND, g) ? HWU.DEFAULT_WEEKEND[g] : false;
  var nm = ewNorm_(student && student.name);
  var special = false;
  if (Object.prototype.hasOwnProperty.call(HWU.SPECIAL_TARGET, nm)) {
    pages = HWU.SPECIAL_TARGET[nm].pages;
    weekend = HWU.SPECIAL_TARGET[nm].weekend;
    special = true;
  }
  return { pages: pages, weekend: weekend, special: special };
}

/** 학생 1명의 유효 설정 — 시트 값이 있으면 그 값, 없으면 기본값 */
function hwuEffective_(student, map) {
  var id = String((student && student.id) || '').toUpperCase();
  var row = (map && map[id]) || null;
  var def = hwuDefaultFor_(student);
  var pages = def.pages, weekend = def.weekend, books = [];
  if (row) {
    if (row.dailyTargetPages !== '' && row.dailyTargetPages != null) pages = row.dailyTargetPages;
    if (row.includeWeekend === 'Y') weekend = true;
    else if (row.includeWeekend === 'N') weekend = false;
    books = row.activeBooks || [];
  }
  return { studentId: id, studentName: ewNorm_(student && student.name), grade: ewNorm_(student && student.grade),
           group: hwuGradeGroup_(student && student.grade), activeBooks: books,
           dailyTargetPages: pages, includeWeekend: weekend, custom: !!row,
           defaultPages: def.pages, defaultWeekend: def.weekend, special: def.special };
}

/** 학생에게 지정된 '진행 중인 책' — 없으면 [] */
function hwuActiveBooksFor_(studentId) {
  var id = String(ewNorm_(studentId)).toUpperCase();
  if (!id) return [];
  try {
    var m = hwuReadSettings_();
    if (m[id]) return m[id].activeBooks || [];
  } catch (e) { }
  return [];
}

/* ── 날짜 도우미 (UTC 자정 기준 · 시간대 영향 없음) ─────────────── */

function hwuDateUtc_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), da = parseInt(m[3], 10);
  if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
  var d = new Date(Date.UTC(y, mo - 1, da));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== da) return null;
  return d;
}
function hwuDateAdd_(s, n) {
  var d = hwuDateUtc_(s);
  if (!d) return '';
  d = new Date(d.getTime() + n * 86400000);
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
/** 0=일 … 6=토 */
function hwuDow_(s) { var d = hwuDateUtc_(s); return d ? d.getUTCDay() : -1; }
/** 그 날이 속한 주의 월요일 */
function hwuMondayOf_(s) {
  var dow = hwuDow_(s);
  if (dow < 0) return '';
  return hwuDateAdd_(s, -((dow + 6) % 7));
}
function hwuDayName_(dow) { return ['일', '월', '화', '수', '목', '금', '토'][dow] || ''; }
function hwuWeekNoOf_(date) {
  var ws = hwuMondayOf_(date);
  if (!ws || date < HWU.START_DATE) return '';
  return Math.floor((hwuDateUtc_(ws).getTime() - hwuDateUtc_(HWU.START_DATE).getTime()) / (7 * 86400000)) + 1;
}

/** 제출 행(통합_숙제제출 rd) → dayMap[studentId][date] = {done, unknown, count} · 수학만 */
function hwuDayMapFromRd_(rd) {
  var map = {};
  if (!rd) return map;
  for (var i = 0; i < rd.rows.length; i++) {
    var o = hwuRowOut_(ewRow_(rd, rd.rows[i]));
    if (!o.submitId || o.subject !== '수학') continue;
    var d = o.date;
    if (!d) continue;
    var id = String(o.studentId).toUpperCase();
    if (!map[id]) map[id] = {};
    var cell = map[id][d] || { done: 0, unknown: 0, count: 0 };
    cell.count++;
    if (o.donePages === '' || o.donePages == null) cell.unknown++;
    else cell.done += Number(o.donePages) || 0;
    map[id][d] = cell;
  }
  return map;
}

/**
 * 주간 누적 계산(A안) — 2026-12-28(월) 1주차, 매주 월요일 리셋.
 *  일일: 오늘 한 쪽수 / (오늘 목표 + 전날까지 누락) — 월 2/4 → 화 2/6
 *  초등: 기준보다 더 하면 초과 강조 없이 '완료' · 초과분은 다음 날 계산에 반영(누적 차감)
 *  기준 0(고등 자율): 목표 미계산 — 자율
 *  오늘 숙제 없음: 그날 목표(분모)에서 제외 · 누락으로도 쌓지 않음
 */
function hwuProgressFor_(student, eff, daysMap, noHwSet, date) {
  var start = HWU.START_DATE;
  var isSelf = (Number(eff.dailyTargetPages) === 0);
  var out = { active: false, startDate: start, date: date, self: isSelf,
              dailyTarget: eff.dailyTargetPages, includeWeekend: !!eff.includeWeekend, group: eff.group,
              weekStart: '', weekEnd: '', weekNo: '', weekDone: 0, weekTarget: 0, weekDisplay: '', percent: '',
              today: null, days: [], hasUnknownPages: false };
  if (!hwuDateUtc_(date) || date < start) return out;
  var weekStart = hwuMondayOf_(date);
  if (weekStart < start) weekStart = start;
  out.weekStart = weekStart;
  out.weekEnd = hwuDateAdd_(weekStart, 6);
  out.weekNo = hwuWeekNoOf_(date);
  out.active = true;

  var id = String(eff.studentId || '').toUpperCase();
  var cumDone = 0, cumTarget = 0, unknownAny = false;
  for (var d = weekStart; d <= date; d = hwuDateAdd_(d, 1)) {
    var dow = hwuDow_(d), weekend = (dow === 0 || dow === 6);
    var counted = !!eff.includeWeekend || !weekend;
    var noHw = !!(noHwSet && noHwSet[d + '|' + id]);
    var cell = (daysMap && daysMap[id] && daysMap[id][d]) || null;
    var done = cell ? cell.done : 0;
    var unknown = cell ? cell.unknown : 0;
    if (unknown) unknownAny = true;
    var row = { date: d, dow: dow, label: hwuDayName_(dow), counted: counted, noHw: noHw, done: done,
                unknown: unknown, denom: 0, display: '—', status: 'weekend' };
    if (!counted) {
      row.display = '—'; row.status = 'weekend';
    } else if (noHw) {
      row.display = '숙제없음'; row.status = 'no_hw';
    } else if (isSelf) {
      row.status = 'self'; row.denom = 0;
      row.display = (done > 0 ? done + '쪽' : '자율');
      cumDone += done;
    } else {
      var t = Number(eff.dailyTargetPages) || 0;
      var debt = cumTarget - cumDone;              /* >0 누락 · <0 초과분 */
      var missed = debt > 0 ? debt : 0;
      var excess = debt < 0 ? -debt : 0;
      var borrow = excess < t ? excess : t;        /* 전날 초과분을 오늘 목표에서 차감 */
      var denom = (t - borrow) + missed;
      if (denom < 0) denom = 0;
      row.denom = denom;
      var ok = done >= denom;
      row.status = ok ? 'done' : 'short';
      if (denom === 0) row.display = '완료';
      else if (eff.group === '초등' && ok) row.display = '완료';   /* 초등 초과분은 강조하지 않는다 */
      else row.display = done + '/' + denom;
      cumTarget += t;
      cumDone += done;
    }
    out.days.push(row);
  }
  out.today = out.days.length ? out.days[out.days.length - 1] : null;
  out.weekDone = cumDone;
  out.weekTarget = cumTarget;
  if (isSelf) {
    out.weekDisplay = '자율' + (cumDone > 0 ? ' · ' + cumDone + '쪽' : '');
    out.percent = '';
  } else {
    out.weekDisplay = cumDone + '/' + cumTarget;
    out.percent = cumTarget > 0 ? Math.max(0, Math.round(cumDone * 100 / cumTarget)) : '';
  }
  out.hasUnknownPages = unknownAny;
  return out;
}

/** hwuList 응답용 주간 요약 — 학생별 오늘 표기·주간 표기 */
function hwuWeeklyMap_(rd, date, t) {
  var out = { active: false, startDate: HWU.START_DATE, date: date, weekStart: '', weekEnd: '', weekNo: '', byStudent: {} };
  if (!hwuDateUtc_(date) || date < HWU.START_DATE) return out;
  var ws = hwuMondayOf_(date);
  out.active = true; out.weekStart = ws; out.weekEnd = hwuDateAdd_(ws, 6); out.weekNo = hwuWeekNoOf_(date);
  var settings = hwuReadSettings_();
  var noHw = hwuReadNoHw_();
  var dayMapAll = hwuDayMapFromRd_(rd);
  var dayMap = {};
  for (var idk in dayMapAll) {
    if (!Object.prototype.hasOwnProperty.call(dayMapAll, idk)) continue;
    var src = dayMapAll[idk], keep = {};
    for (var dk in src) {
      if (!Object.prototype.hasOwnProperty.call(src, dk)) continue;
      if (dk >= ws && dk <= date) keep[dk] = src[dk];
    }
    dayMap[idk] = keep;
  }
  var all = ewStudents_();
  for (var q = 0; q < all.length; q++) {
    var s = all[q];
    if (ewIsTestAccount_(s)) continue;
    if (hwuInactiveStudent_(s)) continue;
    var c = ewNorm_(s.course).replace(/\s+/g, '');
    if (c && c.indexOf('수학') < 0 && c.indexOf('영수') < 0) continue;   /* 영어만 수강은 제외 · 빈 칸은 포함 */
    if (t && t.restrict && !hwuIsHighGrade_(s.grade)) continue;
    var eff = hwuEffective_(s, settings);
    var p = hwuProgressFor_(s, eff, dayMap, noHw, date);
    out.byStudent[String(s.id).toUpperCase()] = {
      active: p.active, self: p.self,
      todayDisplay: p.today ? p.today.display : '', todayDone: p.today ? p.today.done : 0,
      todayDenom: p.today ? p.today.denom : 0, todayStatus: p.today ? p.today.status : '',
      weekDone: p.weekDone, weekTarget: p.weekTarget, weekDisplay: p.weekDisplay,
      percent: p.percent, noHomework: !!(p.today && p.today.noHw), hasUnknownPages: p.hasUnknownPages
    };
  }
  return out;
}

/** 푼 쪽수 — 학생이 보낸 값이 있으면 그 값, 없으면 pageInfo 에서 자동 추출(모호하면 '' → 선생님 확인).
    v30 — 0·상한 초과는 저장하지 않는다(1 ~ MAX_DONE_PAGES). */
function hwuDonePages_(v, pageInfo) {
  if (v != null && String(v).replace(/\s+/g, '') !== '') {
    var n = hwuAiInt_(v);
    if (n !== '' && n >= 1 && n <= HWU.MAX_DONE_PAGES) return n;
    return '';
  }
  if (pageInfo == null || pageInfo === '') return '';
  var r = hwuParsePages_(pageInfo);
  return (r.ok && r.pages.length) ? r.pages.length : '';
}

/* ── v29 공개 엔드포인트 ─────────────────────────────────────────── */

/** hwuBoard { pin, date?, filter? } — 학생별 진행 책·기준 쪽수·오늘 숙제 없음·주간 누적 + 등록 교재 목록
 *  filter: 전체/수학 = 재원 중 수학 수강생 · 클리닉 = WINNERS_클리닉 「학생」.books 배정 학생 · 고등 = 고1~3 */
function hwuBoard(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  hwuEnsureTabs_();
  try { hwuSeedSettings_(); } catch (eS) { }
  try { hwuEnsureAiCols_(); } catch (eC) { }
  var date = ewDateStr_(a.date) || ewToday_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hwuDateUtc_(date)) date = ewToday_();
  var filter = ewNorm_(a.filter) || '전체';
  if (filter !== '전체' && filter !== '수학' && filter !== '클리닉' && filter !== '고등') filter = '전체';
  if (t.restrict) filter = '고등';   /* 황인태 = 자기 보고 대상(고등)만 */
  return hwuOk_(hwuBoardStore_(t, date, filter));
}

function hwuBoardStore_(t, date, filter) {
  filter = filter || '전체';
  var clinicNames = (filter === '클리닉') ? hwuClinicTargetNames_() : null;
  var settings = hwuReadSettings_();
  var noHw = hwuReadNoHw_();
  var dayMap = {};
  try { dayMap = hwuDayMapFromRd_(ewRead_(HWU.SHEET, HWU_HDR)); } catch (e) { dayMap = {}; }
  var all = ewStudents_();
  var students = [];
  for (var q = 0; q < all.length; q++) {
    var s = all[q];
    if (ewIsTestAccount_(s)) continue;
    if (hwuInactiveStudent_(s)) continue;
    if (filter === '클리닉') {
      if (!clinicNames || !clinicNames[hwuNameKey_(s.name)]) continue;
    } else {
      var c = ewNorm_(s.course).replace(/\s+/g, '');
      if (c && c.indexOf('수학') < 0 && c.indexOf('영수') < 0) continue;   /* 영어만 수강은 제외 · 빈 칸은 포함 */
      if (t && t.restrict && !hwuIsHighGrade_(s.grade)) continue;
      if (filter === '고등' && !hwuIsHighGrade_(s.grade)) continue;
    }
    var eff = hwuEffective_(s, settings);
    var prog = hwuProgressFor_(s, eff, dayMap, noHw, date);
    var nh = noHw[date + '|' + String(s.id).toUpperCase()];
    students.push({
      id: s.id, name: s.name, grade: s.grade, gradeGroup: eff.group,
      activeBooks: eff.activeBooks, dailyTargetPages: eff.dailyTargetPages, includeWeekend: eff.includeWeekend,
      custom: eff.custom, defaultPages: eff.defaultPages, defaultWeekend: eff.defaultWeekend, special: eff.special,
      noHomework: !!nh, noHomeworkNote: nh ? nh.note : '', progress: prog
    });
  }
  var books = hwuBookCands_();
  var bOut = [];
  for (var b = 0; b < books.length; b++) bOut.push({ bookId: books[b].bookId, name: books[b].name });
  var active = date >= HWU.START_DATE;
  var ws = active ? hwuMondayOf_(date) : '';
  var noHwCount = 0;
  for (var z = 0; z < students.length; z++) if (students[z].noHomework) noHwCount++;
  return { today: ewToday_(), date: date, filter: filter, startDate: HWU.START_DATE, active: active,
           weekStart: ws, weekEnd: ws ? hwuDateAdd_(ws, 6) : '', weekNo: active ? hwuWeekNoOf_(date) : '',
           viewer: { name: t.name, role: t.role, admin: t.admin }, canEdit: t.admin, canHide: true,
           students: students, count: students.length,
           books: bOut, booksCount: bOut.length, noHwCount: noHwCount };
}

/** hwuStudentHide { pin, studentId } — 숙제 검사 목록에서 학생 숨김.
 *  학생관리 시트의 재원상태만 '퇴원'으로 바꾸고(행 삭제 없음) 클리닉 학생 탭의 active 도 N 으로 둔다. */
function hwuStudentHide(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  var sid = String(ewNorm_(a.studentId)).toUpperCase();
  if (!sid) throw ewErr_('숨길 학생을 알 수 없습니다.', 'NO_STUDENT');
  var rd = ewRead_(EW.SHEET_STUDENT, ['학생ID', '학생명', '재원상태']);
  var col = rd.idx['재원상태'];
  if (col < 0) throw ewErr_('학생관리 시트에 재원상태 열이 없습니다.', 'BAD_SHEET');
  var hit = -1, name = '', prev = '';
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    if (String(ewNorm_(o['학생ID'])).toUpperCase() === sid) {
      hit = i; name = ewNorm_(o['학생명']); prev = ewNorm_(o['재원상태']); break;
    }
  }
  if (hit < 0) throw ewErr_('학생 명부(학생관리)에서 학생을 찾지 못했습니다: ' + sid, 'NO_STUDENT');
  var clinicHidden = false;
  ewLock_(function () {
    rd.sh.getRange(hit + 2, col + 1, 1, 1).setValue('퇴원');
    clinicHidden = hwuClinicHideByName_(name);
  });
  return hwuOk_({ studentId: sid, studentName: name, status: '퇴원', previousStatus: prev, by: t.name,
                  clinicHidden: clinicHidden,
                  message: name + ' 학생을 숙제 검사 목록에서 숨겼습니다. 학생관리 시트의 재원상태만 퇴원으로 바꿨고 원본 행과 기록은 그대로입니다.'
                    + (clinicHidden ? ' 클리닉 학생 목록에서도 숨김 처리했습니다.' : '') });
}

/** hwuSettingSave { pin, studentId, activeBooks?, dailyTargetPages?, includeWeekend? } — 원장 전용 */
function hwuSettingSave(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  if (!t.admin) throw ewErr_('진행 책·기준 쪽수 설정은 원장님만 바꿀 수 있습니다.', 'AUTH_SCOPE');
  hwuEnsureTabs_();
  var sid = String(ewNorm_(a.studentId)).toUpperCase();
  if (!sid) throw ewErr_('학생을 알 수 없습니다.', 'NO_STUDENT');
  var all = ewStudents_(), stu = null;
  for (var i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) { stu = all[i]; break; }
  if (!stu) throw ewErr_('학생 명단에서 찾지 못했습니다.', 'NO_STUDENT');

  var rd = ewRead_(HWU.SETTINGS_SHEET, HWU_SETTINGS_HDR);
  var hitRow = -1, cur = null;
  for (var r = 0; r < rd.rows.length; r++) {
    var o = ewRow_(rd, rd.rows[r]);
    if (String(ewNorm_(o.studentId)).toUpperCase() === sid) { hitRow = r + 2; cur = o; break; }
  }
  var one = {};
  for (var k in rd.idx) if (Object.prototype.hasOwnProperty.call(rd.idx, k)) one[k] = cur ? cur[k] : '';
  one.studentId = sid;
  one.studentName = stu.name;
  if (Object.prototype.hasOwnProperty.call(a, 'activeBooks')) one.activeBooksJson = hwuBooksStr_(a.activeBooks);
  if (Object.prototype.hasOwnProperty.call(a, 'dailyTargetPages')) {
    if (a.dailyTargetPages === '' || a.dailyTargetPages == null) one.dailyTargetPages = '';
    else {
      var tp = hwuAiInt_(a.dailyTargetPages);
      if (tp === '') throw ewErr_('일일 기준 쪽수는 0 이상 숫자로 넣어 주세요.', 'BAD_TARGET');
      one.dailyTargetPages = Math.min(HWU.MAX_TARGET, tp);
    }
  }
  if (Object.prototype.hasOwnProperty.call(a, 'includeWeekend')) {
    one.includeWeekend = hwuBool_(a.includeWeekend) ? 'Y' : 'N';
  }
  one.updatedAt = ewNow_();
  one.updatedBy = t.name;
  ewLock_(function () { if (hitRow > 0) ewUpdate_(rd, hitRow, one); else ewAppend_(rd, one); });

  var rowMap = {};
  rowMap[sid] = { activeBooks: hwuBooksParse_(one.activeBooksJson),
                  dailyTargetPages: (ewNorm_(one.dailyTargetPages) === '' ? '' : hwuAiInt_(one.dailyTargetPages)),
                  includeWeekend: (ewNorm_(one.includeWeekend) === 'Y' ? 'Y' : (ewNorm_(one.includeWeekend) === 'N' ? 'N' : '')) };
  var eff = hwuEffective_(stu, rowMap);
  return hwuOk_({ studentId: sid, studentName: stu.name, activeBooks: eff.activeBooks,
                  dailyTargetPages: eff.dailyTargetPages, includeWeekend: eff.includeWeekend,
                  custom: true, message: '저장했습니다.' });
}

/** hwuNoHw { pin, date, studentId, noHw } — 원장 전용 '오늘 숙제 없음' 체크/해제 */
function hwuNoHw(a) {
  a = a || {};
  var t = hwuTeacher_(a.pin);
  if (!t.admin) throw ewErr_('오늘 숙제 없음 체크는 원장님만 할 수 있습니다.', 'AUTH_SCOPE');
  hwuEnsureTabs_();
  var date = ewDateStr_(a.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hwuDateUtc_(date)) throw ewErr_('날짜가 올바르지 않습니다.', 'BAD_DATE');
  var sid = String(ewNorm_(a.studentId)).toUpperCase();
  if (!sid) throw ewErr_('학생을 알 수 없습니다.', 'NO_STUDENT');
  var all = ewStudents_(), stu = null;
  for (var i = 0; i < all.length; i++) if (String(all[i].id).toUpperCase() === sid) { stu = all[i]; break; }
  if (!stu) throw ewErr_('학생 명단에서 찾지 못했습니다.', 'NO_STUDENT');
  var want = hwuBool_(a.noHw);
  if (Object.prototype.hasOwnProperty.call(a, 'on') && !Object.prototype.hasOwnProperty.call(a, 'noHw')) want = hwuBool_(a.on);
  var note = String(a.note == null ? '' : a.note).replace(/\s+/g, ' ').trim().slice(0, 100);

  var rd = ewRead_(HWU.NOHW_SHEET, HWU_NOHW_HDR);
  var hits = [];
  for (var r = 0; r < rd.rows.length; r++) {
    var o = ewRow_(rd, rd.rows[r]);
    if (ewDateStr_(o.date) === date && String(ewNorm_(o.studentId)).toUpperCase() === sid) hits.push(r + 2);
  }
  ewLock_(function () {
    for (var h = hits.length - 1; h >= 0; h--) { try { rd.sh.deleteRow(hits[h]); } catch (eD) { } }
    if (want) {
      ewAppend_(rd, { date: date, studentId: sid, studentName: stu.name, note: note,
                      updatedAt: ewNow_(), updatedBy: t.name });
    }
  });
  return hwuOk_({ date: date, studentId: sid, studentName: stu.name, noHomework: want,
                  message: want ? '오늘 숙제 없음으로 표시했습니다.' : '오늘 숙제 없음 체크를 풀었습니다.' });
}

/* ══════════════════════════════════════════════════════════════════
   hwu-11 (2026-12-30) — 수능 독해 FLOW 1·2·3 숙제 (해석 쓰기 / 문제 풀이 / 둘 다 한 번에)
   hwu-11.2 (2026-12-31) — 해석 쓰기: 학생이 지문을 요약·의역해 문장 수가 모범 해석과 달라도 내용으로 대응,
     괄호 ( … ) 부연 문장은 생략해도 빠짐으로 세지 않음(opt, total 제외) · 경량 모델이 readable=false/JSON 실패면 상위 모델로 한 번 더 판독
   ──────────────────────────────────────────────────────────────────
   · 데이터: 비공개 탭 「FLOW_해석정답」 (읽기 전용 — 전문해석 원문·STEP 정답 JSON). GAS 에서만 읽는다.
   · 해석 쓰기: 1단계(완성 해석) 또는 2단계(1차 빈칸 해석 → 단어 찾기 → 2차 완성 해석).
       학생 화면에는 모범 전문해석 원문·정답을 절대 내리지 않는다 — flowPub 에 방향 힌트만.
       4가지 필수 체크: ① 빠진 문장 ② 1차 빈칸 ③ 단어 찾기(뜻·철자) ④ 2차 해석 완성도
   · 문제 풀이: STEP1·2(객관식) + STEP3(① 보기 단어 · ② 보기 단어 · ③ 우리말 요지 단답 — 의미 동치 인정).
   · 기존 칸 재사용: aiStatus·aiWrongNumbers·aiWrongCount·aiTotalCount·aiWrongRate·aiDetailJson + flowJson 열 추가.
   · AI: 기존 Gemini 2단계(flash-lite 1차 → 실패·판독불가 시 gemini-3.5-flash) 파이프라인(hwuGeminiBatch_)을 그대로 쓴다.
   ══════════════════════════════════════════════════════════════════ */

function hwuFlowParseJson_(s, dflt) {
  try { var v = JSON.parse(String(s == null ? '' : s)); return v == null ? dflt : v; } catch (e) { return dflt; }
}

function hwuFlowTxt_(v) {
  return String(v == null ? '' : ewNorm_(v)).replace(/\s+/g, ' ').trim();
}

/** 「FLOW_해석정답」 시트 → { list, map } (읽기 전용 · 90지문) */
function hwuFlowReadData_() {
  var rd;
  try { rd = ewRead_(HWU.FLOW_SHEET, HWU.FLOW_HDR); } catch (e) { return { list: [], map: {} }; }
  var list = [], map = {};
  for (var i = 0; i < rd.rows.length; i++) {
    var o = ewRow_(rd, rd.rows[i]);
    var id = ewNorm_(o.readingId);
    if (!id) continue;
    var r = {
      id: id, level: parseInt(o.level, 10) || 0, unitNo: parseInt(o.unitNo, 10) || 0, unitName: ewNorm_(o.unitName),
      readingNo: parseInt(o.readingNo, 10) || 0, title: ewNorm_(o.title),
      passagePage: parseInt(o.passagePage, 10) || 0, step12Page: parseInt(o.step12Page, 10) || 0,
      step3Page: parseInt(o.step3Page, 10) || 0, checkPage: parseInt(o.checkPage, 10) || 0,
      sentences: hwuFlowParseJson_(o.sentencesJson, []),
      step1: hwuFlowParseJson_(o.step1Json, []),
      step2: hwuFlowParseJson_(o.step2Json, []),
      step3: hwuFlowParseJson_(o.step3Json, { g1: [], g2: [], g3: '' })
    };
    if (!r.step3) r.step3 = { g1: [], g2: [], g3: '' };
    list.push(r); map[id] = r;
  }
  return { list: list, map: map };
}

/** 공개 메타 목차 — 정답·해석 원문 없음 (쪽수·Unit·Reading · 문장 수만) */
function hwuFlowIndex(a) {
  a = a || {};
  var d = hwuFlowReadData_();
  var levels = [];
  for (var lv = 1; lv <= 3; lv++) {
    var rs = [];
    for (var i = 0; i < d.list.length; i++) {
      var r = d.list[i];
      if (r.level !== lv) continue;
      rs.push({ id: r.id, unitNo: r.unitNo, unitName: r.unitName, readingNo: r.readingNo, title: r.title,
        passagePage: r.passagePage, step12Page: r.step12Page, step3Page: r.step3Page, checkPage: r.checkPage,
        sentenceCount: r.sentences.length, step12Count: r.step1.length + r.step2.length,
        step3Count: r.step3.g1.length + r.step3.g2.length + (r.step3.g3 ? 1 : 0) });
    }
    rs.sort(function (x, y) { return x.passagePage - y.passagePage; });
    levels.push({ level: lv, name: '수능 독해 FLOW ' + lv, readings: rs });
  }
  return hwuOk_({ levels: levels, count: d.list.length });
}

/** 쪽수 목록으로 지문 후보 찾기 — 해석=지문쪽 · 문제=STEP1·2 쪽/STEP3 쪽 */
function hwuFlowResolve_(d, lv, pages) {
  var out = [];
  function has(p) { for (var k = 0; k < pages.length; k++) if (pages[k] === p) return true; return false; }
  for (var i = 0; i < d.list.length; i++) {
    var r = d.list[i];
    if (r.level !== lv) continue;
    var t = has(r.passagePage), p12 = has(r.step12Page), p3 = has(r.step3Page);
    if (t || p12 || p3) out.push({ r: r, doTrans: t, doProb12: p12, doProb3: p3 });
  }
  return out;
}

/** 제출 행의 flowJson → 객체 (없으면 null) — hwuRowOut_ 결과(row.flow)도 받는다 */
function hwuFlowOfRow_(row) {
  if (row && row.flow && typeof row.flow === 'object') return row.flow;
  var raw = ewNorm_(row && row.flowJson);
  if (!raw) return null;
  var o = hwuFlowParseJson_(raw, null);
  return (o && typeof o === 'object') ? o : null;
}

function hwuFlowLabelType_(t) {
  return t === 'trans' ? '해석' : (t === 'prob' ? '문제' : '해석+문제');
}

/** 학생에게 내려도 되는 행 사본 — aiDetailJson(전문해석 원문/정답 포함)을 뺀다 */
function hwuPubRow_(row) {
  if (!row || typeof row !== 'object') return row;
  var o = {};
  for (var k in row) if (Object.prototype.hasOwnProperty.call(row, k)) o[k] = row[k];
  if (o.aiDetail) o.aiDetail = null;
  return o;
}

/* ── Gemini 호출 (hwuGeminiBatch_ 재사용 · flash-lite 1차 → 상위 모델 폴백) ── */
function hwuFlowGemini_(parts, models) {
  var ms = (Object.prototype.toString.call(models) === '[object Array]' && models.length) ? models.slice() : [HWU.AI_MODEL_FAST].concat(hwuEscModels_());
  var items = [{ models: ms, parts: parts, advanceOnError: true, markDown: hwuEscMarkDown_ }];
  var rs = hwuGeminiBatch_(items);
  return (rs && rs[0]) || { ok: false, json: null, error: 'AI 연결에 실패했습니다.', status: 0, model: '' };
}

/** hwu-11.2 — 경량 모델(flash-lite)이 판독 불가(readable=false)·JSON 실패를 내면 상위 모델(gemini-3.5-flash)로 한 번 더 읽는다.
    손글씨 사진을 경량 모델이 못 읽었다고 바로 "다시 써서 올리라"로 반려하지 않게. */
function hwuFlowGeminiRead_(parts) {
  var resp = hwuFlowGemini_(parts);
  var bad = !resp || !resp.ok || !resp.json || typeof resp.json !== 'object' || resp.json.readable === false;
  if (!bad) return resp;
  var esc = hwuEscModels_();
  if (!esc.length) return resp;
  var used = String((resp && resp.model) || '');
  if (used && esc.indexOf(used) >= 0) return resp;   /* 이미 상위 모델이 답했다 */
  var r2 = hwuFlowGemini_(parts, esc.slice());
  if (r2 && r2.ok && r2.json && typeof r2.json === 'object' && r2.json.readable !== false) return r2;
  if (r2 && r2.ok && r2.json && typeof r2.json === 'object') return r2;   /* 상위 모델도 readable=false → 그대로 */
  return resp;   /* 상위 모델 호출 실패 → 1차 결과 유지 */
}

/* ── 해석 쓰기 ───────────────────────────────────────────────────── */

function hwuFlowTransPrompt_(r, mode, photoN) {
  var lines = [];
  for (var i = 0; i < r.sentences.length; i++) lines.push((i + 1) + '. ' + r.sentences[i].text);
  var two = (mode === 'two');
  return '너는 한국 영어 학원의 「수능 독해 FLOW」 해석 쓰기 숙제 검수 도우미다. 학생이 노트에 쓴 한국어 해석 사진(들)을 읽고, 아래 공식 모범 해석과 문장별로 대조해 JSON으로만 답한다.\n'
    + '[지문] 수능 독해 FLOW ' + r.level + ' · UNIT ' + (r.unitNo < 10 ? '0' + r.unitNo : r.unitNo) + ' ' + r.unitName + ' · READING ' + (r.readingNo < 10 ? '0' + r.readingNo : r.readingNo) + ' ' + r.title + ' · 지문 쪽 p.' + r.passagePage + '\n'
    + '[제출 방식] ' + (two ? '2단계 — ① 1차 해석(모르는 단어 자리는 빈칸 ( ), ____ 등으로 비움) → ② 단어 찾기(영단어 + 한글 뜻) → ③ 2차 완성 해석' : '1단계 — 처음부터 완성 해석만 씀(빈칸 없음)') + '\n'
    + '[공식 모범 해석 — 문장 1~' + r.sentences.length + '번. 이 문장들의 문구·단어를 응답의 hint·note 에 절대 옮겨 적지 마라]\n' + lines.join('\n') + '\n'
    + '[사진 ' + photoN + '장] 순서는 1차 해석 → 단어 찾기 → 2차 해석(또는 완성 해석). 모든 사진의 글씨를 읽어라.\n'
    + '[판정 규칙]\n'
    + '0) 사진은 손글씨다 — 띄어쓰기·맞춤법·조사가 조금 틀려도 뜻으로 읽어라. 학생은 모범 해석을 그대로 베끼지 않고 자기 말로 요약·의역할 수 있으며, 학생이 쓴 문장 수가 모범 해석(' + r.sentences.length + '문장)과 다를 수 있다. 학생이 노트에 적은 번호를 모범 번호와 1:1로 맞추려 하지 말고, 내용이 어느 모범 문장에 해당하는지로 대응시켜라.\n'
    + '1) 모범 문장 1~' + r.sentences.length + ' 마다 항목을 만든다. 각 모범 문장의 핵심 의미가 학생 글(어느 문장이든)에 담겨 있으면 그 학생 문장을 first(와 second)에 적는다. 학생 한 문장이 모범 문장 두 개(예: 7번과 8번)의 내용을 함께 담고 있으면 그 두 항목에 같은 학생 문장을 적어도 된다. 그 모범 문장의 내용이 학생 글 어디에도 없을 때만 first="", second="" 로 두고 missing 에 넣는다.\n'
    + '1-1) 괄호 ( … ) 로 묶인 부연 문장(모범 해석이 "(" 로 시작하거나, 앞 문장이 "(" 로 끝나고 이어 ")" 로 끝나는 문장)은 학생이 따로 쓰지 않았어도 빠진 것으로 보지 마라 — verdict "opt", first "", second "" 로 하라. (학생이 그 내용을 다른 문장에 함께 썼으면 그 문장을 적고 평소대로 판정.)\n'
    + '2) first = 1차 해석(1단계면 완성 해석)에서 학생이 쓴 한국어를 있는 그대로. 없으면 "". second = 2차 완성 해석(1단계면 first와 같은 값).\n'
    + '3) blank = 1차 해석에 빈칸(( ), (  ), ____, ___ 등)이 있는지 true/false.\n'
    + '4) verdict — 2단계면 second(2차 해석) 기준, 1단계면 완성 해석 기준:\n'
    + '   "ok" = 모범 문장의 핵심 의미가 학생 글에 있음(표현이 달라도, 요약·의역이어도 뜻이 같으면 ok)\n'
    + '   "awkward" = 있지만 핵심 표현·문법·시제가 어색하거나 일부 빠짐\n'
    + '   "off" = 핵심 의미가 다르거나 반대·엉뚱함\n'
    + '   "missing" = 그 모범 문장의 내용이 학생 글 어디에도 없음\n'
    + '   "opt" = 괄호 부연 문장이라 학생이 쓰지 않아도 되는 것\n'
    + '   "blank_pending" = 2단계에서 1차에 빈칸이 있었는데 2차 해석이 없거나 2차에도 빈칸이 남음\n'
    + '5) missing = 학생 글이 다루지 않은 모범 문장 번호 배열(괄호 부연 "opt" 문장은 넣지 마라). blankNoSecond = 1차 빈칸인데 2차 해석이 없거나 불완전한 문장 번호 배열.\n'
    + '6) hint = 학생이 다시 볼 점을 짧은 한국어(20자 이내)로. 공식 모범 해석의 문구·단어를 그대로 인용하지 마라. 예: "핵심 표현·시제 다시 확인", "주어·동사 관계 확인", "부정 표현 빠짐", "문장 끝까지 해석". 문장 번호는 넣지 마라. verdict 가 ok·missing·opt 이면 "".\n'
    + '7) words = 학생이 단어 찾기에 적은 목록 [{"word":"animal","meaning":"동물"}]. 사진에 없으면 [].\n'
    + '8) wordIssues = 찾은 단어 중 문맥상 뜻이 틀리거나 철자가 틀린 것 [{"word":"animal","issue":"뜻 다시 확인"}]. 정확한 뜻을 알려 주지 마라. 없으면 [].\n'
    + '9) readable = 사진 글씨를 대부분 읽을 수 있으면 true. 조금 흐리거나 기울어도 대부분 읽히면 true 이고, 정말 대부분 못 읽을 때만 false.\n'
    + '10) note = 선생님용 짧은 메모(선택).\n'
    + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
    + '{"readable":true,"sentences":[{"no":1,"first":"...","second":"...","blank":false,"verdict":"ok","hint":""}],"words":[],"wordIssues":[],"missing":[],"blankSentences":[],"blankNoSecond":[],"note":""}';
}

function hwuFlowTransAI_(r, photos, mode) {
  var parts = [{ text: hwuFlowTransPrompt_(r, mode, photos.length) }];
  for (var i = 0; i < photos.length; i++) parts.push({ inline_data: { mime_type: photos[i].mime || 'image/jpeg', data: photos[i].b64 } });
  var resp = hwuFlowGeminiRead_(parts);
  if (!resp || !resp.ok || !resp.json || typeof resp.json !== 'object') {
    return { ok: false, err: (resp && resp.error) || 'ai_fail', status: (resp && resp.status) || 0, model: (resp && resp.model) || '' };
  }
  if (resp.json.readable === false) return { ok: false, err: 'unreadable', status: resp.status || 0, model: resp.model || '' };
  return { ok: true, json: resp.json, model: resp.model || '', status: resp.status || 0 };
}

/** 모범 해석 문장이 괄호 ( … ) 부연인지 — 통째로 '(' 로 시작하거나, 앞 문장이 '(' 로 끝나고 이어 ')' 로 끝나는 문장 */
function hwuFlowOptSent_(r, n) {
  var s = r.sentences[n - 1] || {};
  var t = String(s.text == null ? '' : s.text).trim();
  if (!t) return false;
  if (t.charAt(0) === '(' || t.charAt(0) === '[') return true;
  if ((t.charAt(t.length - 1) === ')' || t.charAt(t.length - 1) === ']') && n > 1) {
    var p = String((r.sentences[n - 2] || {}).text || '').trim();
    if (/[(\[]$/.test(p)) return true;
  }
  return false;
}

/** 힌트에 공식 모범 해석 문구가 새어 나오지 않게 — 4글자 이상 또는 공식 낱말(2글자+) 포함이면 버린다 */
function hwuFlowHintSafe_(hint, official) {
  var h = hwuFlowTxt_(hint).replace(/^[\-·•\s]+/, '').slice(0, 30);
  if (!h) return '';
  var hs = h.replace(/\s+/g, '');
  var os = String(official || '').replace(/\s+/g, '');
  for (var i = 0; i + 4 <= hs.length; i++) if (os.indexOf(hs.substr(i, 4)) >= 0) return '';
  var toks = String(official || '').split(/\s+/);
  for (var t = 0; t < toks.length; t++) {
    var tk = toks[t].replace(/[^\uAC00-\uD7A3A-Za-z0-9]/g, '');
    if (tk.length >= 3 && hs.indexOf(tk) >= 0) return '';
  }
  return h;
}

function hwuFlowTransProcess_(r, j, mode) {
  var N = r.sentences.length;
  var two = (mode === 'two');
  var byNo = {};
  var arr = (j && j.sentences) || [];
  for (var i = 0; i < arr.length; i++) {
    var x = arr[i] || {};
    var no = parseInt(x.no, 10);
    if (no >= 1 && no <= N && !byNo[no]) byNo[no] = x;
  }
  var reBlank = /(\(\s*\)|\[\s*\]|_{2,}|▢|□|\(\s*[?？]\s*\)|\{\s*\})/;
  var detail = [], issues = [], missing = [], blankS = [], blankNoSecond = [];
  var read = 0, total = 0;
  for (var n = 1; n <= N; n++) {
    var x2 = byNo[n] || {};
    var first = hwuFlowTxt_(x2.first);
    var second = hwuFlowTxt_(x2.second);
    if (!two) second = '';
    var official = r.sentences[n - 1].text;
    var isBlank = reBlank.test(first) || x2.blank === true;
    var miss = !first && !second;
    var optSent = hwuFlowOptSent_(r, n);
    var bNoSecond = two && isBlank && (!second || reBlank.test(second));
    var v = String(x2.verdict == null ? '' : x2.verdict).toLowerCase().replace(/\s+/g, '_');
    var verdict;
    if (miss && optSent) verdict = 'opt';   /* hwu-11.2 — 괄호 부연 문장은 학생이 쓰지 않아도 빠짐·가산 제외 */
    else if (miss) verdict = 'missing';
    else if (bNoSecond) verdict = 'blank_pending';
    else if (v === 'awkward' || v === 'off') verdict = v;
    else verdict = 'ok';
    if (verdict === 'opt') { detail.push({ no: n, v: 'opt', first: '', second: '', blank: false, hint: '', official: official }); continue; }
    total++;
    if (first || second) read++;
    var hint = '';
    var line = '';
    if (miss) { missing.push(n); line = n + '번 문장 빠짐'; }
    if (isBlank) blankS.push(n);
    if (bNoSecond) blankNoSecond.push(n);
    if (verdict !== 'ok') {
      var def = verdict === 'off' ? '핵심 의미 다시 확인' : (verdict === 'awkward' ? '핵심 표현·시제 다시 확인' : '');
      hint = (verdict === 'awkward' || verdict === 'off') ? hwuFlowHintSafe_(x2.hint, official) : '';
      if (!hint && def) hint = def;
      if (verdict === 'blank_pending') line = n + '번 문장 1차 빈칸 — 2차 해석 다시 쓰기';
      else if (verdict === 'off') line = n + '번 문장 ' + (hint || '핵심 의미 다시 확인');
      else if (verdict === 'awkward') line = n + '번 문장 ' + (hint || '핵심 표현·시제 다시 확인');
      issues.push({ no: n, verdict: verdict, hint: hint, line: line });
    }
    detail.push({ no: n, v: verdict, first: first, second: second, blank: !!isBlank, hint: hint, official: official });
  }
  /* 단어 찾기 — 뜻·철자 이슈는 사실 문구로만 정리(정답 뜻 노출 금지) */
  var wi = (j && Object.prototype.toString.call(j.wordIssues) === '[object Array]') ? j.wordIssues : [];
  var wordIssues = [];
  for (var w = 0; w < wi.length; w++) {
    var ww = hwuFlowTxt_(wi[w] && wi[w].word).slice(0, 40);
    if (!ww) continue;
    var raw = hwuFlowTxt_(wi[w] && wi[w].issue);
    var issue = /철자|spell|오타/i.test(raw) ? '철자 다시 확인' : '뜻 다시 확인';
    wordIssues.push({ word: ww, issue: issue, line: "찾은 단어 '" + ww + "' " + issue });
  }
  var words = [];
  var wl = (j && Object.prototype.toString.call(j.words) === '[object Array]') ? j.words : [];
  for (var w2 = 0; w2 < wl.length && w2 < 60; w2++) {
    var xw = wl[w2] || {};
    words.push({ word: hwuFlowTxt_(xw.word).slice(0, 40), meaning: hwuFlowTxt_(xw.meaning).slice(0, 60) });
  }
  var pub = { mode: mode, total: total, read: read, rate: total ? Math.round(read * 100 / total) : 0,
    missing: missing, blankSentences: blankS, blankNoSecond: blankNoSecond,
    /* 빠진 문장·2차 미작성 빈칸은 missing/blankNoSecond 배열로 따로 알린다 — hints 는 어색/벗어남 문장만 */
    hints: issues.filter(function (x) { return x.verdict === 'awkward' || x.verdict === 'off'; })
      .map(function (x) { return { no: x.no, verdict: x.verdict, line: x.line }; }),
    wordIssues: wordIssues.map(function (x) { return { word: x.word, issue: x.issue, line: x.line }; }) };
  var dt = { total: total, read: read, rate: pub.rate, missing: missing, blankSentences: blankS, blankNoSecond: blankNoSecond,
    issues: issues, words: words, wordIssues: wordIssues, sentences: detail,
    note: hwuFlowTxt_(j && j.note).slice(0, 120) };
  return { ok: true, detail: dt, pub: pub, issues: issues };
}

/* ── 문제 풀이 (STEP1·2 + STEP3) ─────────────────────────────────── */

function hwuFlowProbItems_(r, doP12, doP3) {
  var items = [];
  if (doP12) {
    for (var i = 0; i < r.step1.length; i++) items.push({ id: 'S1-' + r.step1[i].no, label: r.step1[i].label, kind: 'choice', ans: r.step1[i].ans });
    for (var i2 = 0; i2 < r.step2.length; i2++) items.push({ id: 'S2-' + r.step2[i2].no, label: r.step2[i2].label, kind: 'choice', ans: r.step2[i2].ans });
  }
  if (doP3) {
    var g1 = r.step3.g1 || [], g2 = r.step3.g2 || [];
    for (var a = 0; a < g1.length; a++) items.push({ id: g1[a].id || ('S3-1' + g1[a].label), label: 'STEP3-①(' + g1[a].label + ')', kind: 'word', ans: g1[a].ans });
    for (var b = 0; b < g2.length; b++) items.push({ id: g2[b].id || ('S3-2' + g2[b].label), label: 'STEP3-②(' + g2[b].label + ')', kind: 'word', ans: g2[b].ans });
    if (r.step3.g3) items.push({ id: 'S3-3', label: 'STEP3-③', kind: 'short', ans: r.step3.g3 });
  }
  return items;
}

function hwuFlowProbPrompt_(r, items, photoN) {
  var lines = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var k = it.kind === 'choice' ? '객관식 — ①~⑤ 보기 번호' : (it.kind === 'word' ? '보기 단어(동그라미 또는 손글씨)' : '우리말 단답(손글씨)');
    lines.push('- [' + it.id + '] ' + it.label + ' : ' + k);
  }
  return '너는 한국 영어 학원의 「수능 독해 FLOW」 문제 숙제 사진 판독 도우미다. 채점은 하지 않는다 — 정답은 너에게 주어지지 않았고, 묻지도 말고 추측하지도 마라.\n'
    + '[지문] 수능 독해 FLOW ' + r.level + ' · UNIT ' + (r.unitNo < 10 ? '0' + r.unitNo : r.unitNo) + ' ' + r.unitName + ' · READING ' + (r.readingNo < 10 ? '0' + r.readingNo : r.readingNo) + ' ' + r.title + '\n'
    + '[사진 ' + photoN + '장] 학생이 푼 문제 페이지(STEP1·2 p.' + r.step12Page + ' · STEP3 p.' + r.step3Page + ') 사진이다. 사진 순서는 정해져 있지 않다.\n'
    + '[읽을 항목 — 사진에서 학생이 쓴/표시한 답만 그대로 전사 · 대괄호 [ ] 안이 항목 id 다]\n' + lines.join('\n') + '\n'
    + '[규칙]\n'
    + '0) 응답의 id 는 반드시 대괄호 [ ] 안의 값(예: S1-1, S2-1, S3-1a, S3-3)을 그대로 써라. 라벨(STEP1-1 등)이 아니라 id 다.\n'
    + '1) 객관식(STEP1·2): 보기 번호 ①~⑤ 에 동그라미·체크를 한 번호를 value 에 적어라(예: "③"). 보기 글자를 감싼 타원이면 그 보기 번호. 동그라미·체크가 없으면 value="" .\n'
    + '2) STEP3 ①·②: (a)·(b)·(c) 자리에 학생이 동그라미한 단어 또는 손으로 쓴 단어를 있는 그대로 베껴 적어라(영어 · 대소문자 그대로). 보기에 인쇄된 글자를 베껴라 — 고치거나 다른 단어로 바꾸지 마라.\n'
    + '3) STEP3 ③: 빈칸에 손으로 쓴 우리말을 있는 그대로 베껴 적어라.\n'
    + '4) 사진에 그 항목이 없거나 아예 표시·작성이 없으면 value="" , unclear=false. 사진에 없는데 지어내지 마라. 모든 항목의 id 를 items 에 남겨라.\n'
    + '5) 글씨·동그라미가 겹쳐 어느 것이 최종 답인지 확정하기 어려우면 unclear=true, value="", reason="이유" 로 하라.\n'
    + '6) 선생님이 그려 둔 빨간 동그라미·X표시는 무시하고 학생이 연필·검정 펜으로 표시한 답만 읽어라.\n'
    + '7) readable = 사진 대부분을 읽을 수 있으면 true.\n'
    + '반드시 아래 JSON 형식으로만 답하라(다른 말 금지):\n'
    + '{"readable":true,"items":[{"id":"S1-1","value":"③","unclear":false,"reason":""}],"note":""}';
}

function hwuFlowProbAI_(r, photos, items) {
  var parts = [{ text: hwuFlowProbPrompt_(r, items, photos.length) }];
  for (var i = 0; i < photos.length; i++) parts.push({ inline_data: { mime_type: photos[i].mime || 'image/jpeg', data: photos[i].b64 } });
  var resp = hwuFlowGeminiRead_(parts);
  if (!resp || !resp.ok || !resp.json || typeof resp.json !== 'object') {
    return { ok: false, err: (resp && resp.error) || 'ai_fail', status: (resp && resp.status) || 0, model: (resp && resp.model) || '' };
  }
  if (resp.json.readable === false) return { ok: false, err: 'unreadable', status: resp.status || 0, model: resp.model || '' };
  return { ok: true, json: resp.json, model: resp.model || '', status: resp.status || 0 };
}

function hwuFlowChoiceCanon_(v) {
  var s = String(v == null ? '' : ewNorm_(v)).replace(/\s+/g, '');
  var map = { '1': '①', '2': '②', '3': '③', '4': '④', '5': '⑤',
    '➀': '①', '➁': '②', '➂': '③', '➃': '④', '➄': '⑤',
    '➊': '①', '➋': '②', '➌': '③', '➍': '④', '➎': '⑤',
    '❶': '①', '❷': '②', '❸': '③', '❹': '④', '❺': '⑤' };
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if ('①②③④⑤'.indexOf(ch) >= 0) out += ch;
    else if (map[ch]) out += map[ch];
  }
  return out;
}

function hwuFlowWordCanon_(v) {
  return String(v == null ? '' : ewNorm_(v)).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function hwuFlowWordEq_(a, b) {
  var x = hwuFlowWordCanon_(a), y = hwuFlowWordCanon_(b);
  if (!x || !y) return false;
  if (x === y) return true;
  /* 보기 단어에서 흔한 관사·품사 표기 차이 정도만 허용 */
  var strip = function (s) { return s.replace(/^(a|an|the|to)/, ''); };
  return strip(x) === strip(y) && strip(x).length >= 3;
}

function hwuFlowExpandBrackets_(s) {
  var res = [];
  function rec(cur) {
    /* [동의어] — 바로 앞 낱말을 [ ] 안 내용으로 바꾼 변형 또는 앞 낱말만 남긴 변형 */
    var m = /\[([^\]]*)\]\.?/.exec(cur);
    if (m) {
      var before = cur.slice(0, m.index), after = cur.slice(m.index + m[0].length);
      rec(before + after);
      var wm = /([\uAC00-\uD7A3A-Za-z]+)$/.exec(before);
      if (wm) rec(before.slice(0, before.length - wm[1].length) + m[1] + after);
      else rec(before + m[1] + after);
      return;
    }
    var m2 = /\(([^)]*)\)/.exec(cur);
    if (m2) {
      rec(cur.slice(0, m2.index) + m2[1] + cur.slice(m2.index + m2[0].length));
      rec(cur.slice(0, m2.index) + cur.slice(m2.index + m2[0].length));
      return;
    }
    res.push(cur);
  }
  rec(String(s == null ? '' : s));
  return res;
}

function hwuFlowKoCanon_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[\s.,;:!?~'"“”‘’()\[\]…·-]/g, '');
}

/** STEP3 ③ 우리말 단답 — 규칙으로 맞으면 true · 다른 것 같으면 false · 애매하면 null(AI 판정) */
function hwuFlowShortRule_(student, official) {
  var st = hwuFlowKoCanon_(student);
  if (!st) return false;
  var offs = String(official || '').split(/\s*,\s*/);
  if (offs.length > 1) return null;   /* 빈칸이 여러 개인 답 — AI 판정 */
  var terms = hwuFlowExpandBrackets_(official);
  var any = false, hit = 0;
  for (var i = 0; i < terms.length; i++) {
    var t = hwuFlowKoCanon_(terms[i]);
    if (!t) continue;
    any = true;
    if (st === t) return true;
    if (t.length >= 2 && st.indexOf(t) >= 0) return true;
    if (st.length >= 2 && t.indexOf(st) >= 0) hit++;
  }
  if (!any) return null;
  if (hit > 0) return null;   /* 학생 답이 더 짧게 — AI 판정 */
  return false;
}

function hwuFlowShortJudge_(r, item, student) {
  var prompt = '다음은 수능 독해 FLOW 지문 "' + r.title + '" 의 STEP3 ③ 요지 완성하기 빈칸에 대한 학생 답이다.\n'
    + '공식 인정 답(대괄호 [ ] 안은 동의어 허용, 괄호 ( ) 안은 있어도 없어도 됨 · 쉼표로 나뉜 것은 빈칸이 여러 개): ' + item.ans + '\n'
    + '학생 답(손글씨 판독): ' + student + '\n'
    + '의미가 같으면 accept=true (동의어·유사 표현 허용 · 조사 차이 허용). 문맥상 다른 뜻이거나 빠진 빈칸이 있으면 accept=false.\n'
    + '틀렸을 때 학생에게 보여 줄 짧은 방향 힌트(hint, 20자 이내)를 적어라 — 공식 답의 단어를 그대로 쓰지 마라 (예: "요지 표현 다시 확인"). 맞으면 hint="".\n'
    + '반드시 JSON 만: {"accept":true,"hint":""}';
  var resp = hwuFlowGemini_([{ text: prompt }]);
  if (!resp || !resp.ok || !resp.json || typeof resp.json !== 'object') return { accept: false, hint: '', err: true };
  var h = hwuFlowHintSafe_(resp.json.hint, item.ans);
  return { accept: resp.json.accept === true, hint: h || '요지 표현 다시 확인', err: false };
}

function hwuFlowIdKey_(v) {
  return String(v == null ? '' : ewNorm_(v)).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function hwuFlowProbProcess_(r, items, j) {
  var byId = {};
  var arr = (j && j.items) || [];
  for (var i = 0; i < arr.length; i++) {
    var x = arr[i] || {};
    var id = hwuFlowTxt_(x.id).toUpperCase();
    if (id && !byId[id]) byId[id] = x;
  }
  /* AI 가 id 대신 라벨(STEP1-1 · STEP3-①(a) …)을 쓴 경우도 받는다 — 별칭키 등록 */
  function aliasKeys_(it) {
    var ks = [it.id, it.label, String(it.label || '').replace(/^STEP/, '')];
    var g1 = /^S3-1([a-z])$/.exec(it.id || ''); if (g1) ks.push('STEP3-①(' + g1[1] + ')', 'STEP3 ①-' + g1[1], '①-' + g1[1], g1[1]);
    var g2 = /^S3-2([a-z])$/.exec(it.id || ''); if (g2) ks.push('STEP3-②(' + g2[1] + ')', 'STEP3 ②-' + g2[1], '②-' + g2[1]);
    if (it.id === 'S3-3') ks.push('STEP3 ③', '③', 'S3-③');
    var c1 = /^S1-(\d+)$/.exec(it.id || ''); if (c1) ks.push('STEP1 ' + c1[1]);
    var c2 = /^S2-(\d+)$/.exec(it.id || ''); if (c2) ks.push('STEP2 ' + c2[1]);
    return ks;
  }
  var ali = {};
  for (var a0 = 0; a0 < items.length; a0++) {
    var ks = aliasKeys_(items[a0]);
    for (var k0 = 0; k0 < ks.length; k0++) { var kk = hwuFlowIdKey_(ks[k0]); if (kk && !ali[kk]) ali[kk] = items[a0].id; }
  }
  var out = [], wrong = [], unclear = [];
  var pendingShort = [];
  for (var k = 0; k < items.length; k++) {
    var it = items[k];
    var xr = byId[it.id.toUpperCase()] || byId[it.label.toUpperCase()] || {};
    if (!xr || xr.value == null) {
      var wantId = ali[hwuFlowIdKey_(it.id)];
      for (var q0 = 0; q0 < arr.length; q0++) {
        var xq = arr[q0] || {};
        if (hwuFlowIdKey_(xq.id) === hwuFlowIdKey_(it.id) || (wantId && ali[hwuFlowIdKey_(xq.id)] === wantId)) { xr = xq; break; }
      }
    }
    var val = hwuFlowTxt_(xr.value).slice(0, 80);
    var unc = (xr.unclear === true || String(xr.unclear).toLowerCase() === 'true');
    var verdict = '?';
    var hint = '';
    if (!val) unc = true;
    if (unc) { verdict = '?'; unclear.push(it.label); }
    else if (it.kind === 'choice') {
      var g = hwuFlowChoiceCanon_(val), a = hwuFlowChoiceCanon_(it.ans);
      verdict = (g && a && g === a) ? 'O' : 'X';
      if (verdict === 'X') wrong.push(it.label);
    } else if (it.kind === 'word') {
      verdict = hwuFlowWordEq_(val, it.ans) ? 'O' : 'X';
      if (verdict === 'X') wrong.push(it.label);
    } else {
      var rule = hwuFlowShortRule_(val, it.ans);
      if (rule === true) verdict = 'O';
      else if (rule === false) { verdict = 'X'; hint = '요지 표현 다시 확인'; wrong.push(it.label); }
      else { verdict = 'J'; pendingShort.push(k); }
    }
    out.push({ id: it.id, label: it.label, kind: it.kind, official: it.ans, student: val, verdict: verdict, hint: hint });
  }
  /* STEP3 ③ 의미 판정 (규칙으로 못 가린 것만 AI 1회) */
  for (var p = 0; p < pendingShort.length; p++) {
    var idx = pendingShort[p], o = out[idx];
    var jg = hwuFlowShortJudge_(r, o, o.student);
    if (jg.accept) { o.verdict = 'O'; }
    else {
      o.verdict = 'X'; o.hint = jg.hint || '요지 표현 다시 확인';
      if (wrong.indexOf(o.label) < 0) wrong.push(o.label);
    }
  }
  var detail = { items: out, wrong: wrong, unclear: unclear };
  var pub = { total: items.length, wrongCount: wrong.length, wrong: wrong, unclear: unclear,
    hints: out.filter(function (x) { return x.verdict === 'X' && x.hint; }).map(function (x) { return { label: x.label, line: x.label + ' ' + x.hint }; }) };
  return { detail: detail, pub: pub, wrong: wrong, unclear: unclear };
}

/* ── FLOW 채점 코어 (hwuAutoGrade 에서 분기) ─────────────────────── */

function hwuFlowGradeCore_(row, photos, gm) {
  var res = { aiStatus: '', aiWrongNumbers: '', aiWrongCount: '', aiTotalCount: '', aiWrongRate: '', aiSolOk: '', aiSolNote: '', aiDetailJson: '' };
  var fl = hwuFlowOfRow_(row) || {};
  var data = hwuFlowReadData_();
  var r = data.map[fl.readingId];
  var ph = [];
  for (var g = 0; g < (gm || []).length; g++) ph.push(String(gm[g]));
  if (!r) {
    res.aiStatus = 'error';
    res.aiSolNote = HWU.AI_ERR_NOTE;
    res.aiDetailJson = hwuDetailJson_({ v: HWU.AI_DETAIL_V, mode: 'flow', err: 'no_reading', readingId: fl.readingId || '', ph: ph });
    return res;
  }
  var type = fl.type || 'prob';
  var doTrans = (type === 'trans' || type === 'both') && fl.doTrans !== false;
  var doP12 = (type === 'prob' || type === 'both') && !!fl.doProb12;
  var doP3 = (type === 'prob' || type === 'both') && !!fl.doProb3;
  var mode = fl.mode === 'two' ? 'two' : 'simple';
  var transP = [], probP = [];
  var tc = parseInt(fl.transCount, 10) || 0;
  if (type === 'trans') { transP = photos.slice(); }
  else if (type === 'prob') { probP = photos.slice(); }
  else {
    if (tc < 0) tc = 0;
    if (tc > photos.length) tc = photos.length;
    transP = photos.slice(0, tc);
    probP = photos.slice(tc);
  }
  var detail = { v: HWU.AI_DETAIL_V, mode: 'flow', flowv: 1, readingId: r.id, level: r.level, unitNo: r.unitNo, unitName: r.unitName,
    readingNo: r.readingNo, title: r.title, type: type, pages: fl.pages || [], transMode: mode, ph: ph, wrong: [], unclear: [] };
  var pub = { level: r.level, readingId: r.id, unitNo: r.unitNo, unitName: r.unitName, readingNo: r.readingNo, title: r.title,
    type: type, pages: fl.pages || [], transMode: mode, passagePage: r.passagePage, step12Page: r.step12Page, step3Page: r.step3Page };
  var wrongLabels = [], unclearLabels = [];
  var totalUnits = 0, wrongCount = 0, errs = [], models = [];
  if (doTrans) {
    if (!transP.length) errs.push('no_trans_photo');
    else {
      var ta = hwuFlowTransAI_(r, transP, mode);
      if (ta.model) models.push(ta.model);
      if (!ta.ok) { errs.push(ta.err || 'trans_ai_fail'); detail.trans = { err: ta.err || 'ai_fail', status: ta.status || 0 }; }
      else {
        var tp = hwuFlowTransProcess_(r, ta.json, mode);
        detail.trans = tp.detail; pub.trans = tp.pub;
        totalUnits += tp.pub.total; wrongCount += tp.issues.length;
        for (var t1 = 0; t1 < tp.issues.length; t1++) wrongLabels.push('해석' + tp.issues[t1].no);
      }
    }
  }
  if (doP12 || doP3) {
    var items = hwuFlowProbItems_(r, doP12, doP3);
    if (!probP.length) errs.push('no_prob_photo');
    else {
      var pa = hwuFlowProbAI_(r, probP, items);
      if (pa.model) models.push(pa.model);
      if (!pa.ok) { errs.push(pa.err || 'prob_ai_fail'); detail.prob = { err: pa.err || 'ai_fail', status: pa.status || 0 }; }
      else {
        var pp = hwuFlowProbProcess_(r, items, pa.json);
        detail.prob = pp.detail; pub.prob = pp.pub;
        totalUnits += pp.pub.total; wrongCount += pp.wrong.length;
        for (var w1 = 0; w1 < pp.wrong.length; w1++) if (wrongLabels.indexOf(pp.wrong[w1]) < 0) wrongLabels.push(pp.wrong[w1]);
        for (var u1 = 0; u1 < pp.unclear.length; u1++) if (unclearLabels.indexOf(pp.unclear[u1]) < 0) unclearLabels.push(pp.unclear[u1]);
      }
    }
  }
  detail.wrong = wrongLabels;
  detail.unclear = unclearLabels;
  detail.flowPub = pub;
  detail.model = models.join(' → ');
  res.aiTotalCount = totalUnits;
  res.aiWrongCount = wrongCount;
  res.aiWrongNumbers = wrongLabels.join(', ');
  res.aiWrongRate = hwuAiRate_(wrongCount, totalUnits);
  res.aiSolOk = '';
  res.aiSolNote = errs.length ? HWU.AI_ERR_NOTE : '';
  res.aiStatus = errs.length ? 'error' : 'done';
  if (errs.length) detail.err = errs.join(',');
  /* 알자 발송 비서가 그대로 쓸 수 있는 구조화 데이터 — studentFeedback(학생 본인용 힌트) · parentSummary(학부모용 요약)
     둘 다 정답·모범 전문해석은 담지 않는다. */
  var sfLines = hwuFlowSummaryLines_(pub);
  if (pub.trans) {
    for (var h1 = 0; h1 < (pub.trans.hints || []).length; h1++) sfLines.push(pub.trans.hints[h1].line);
    for (var h2 = 0; h2 < (pub.trans.wordIssues || []).length; h2++) sfLines.push(pub.trans.wordIssues[h2].line);
  }
  if (pub.prob) for (var h3 = 0; h3 < (pub.prob.hints || []).length; h3++) sfLines.push(pub.prob.hints[h3].line);
  pub.studentFeedback = {
    lines: sfLines,
    trans: pub.trans ? { read: pub.trans.read, total: pub.trans.total, rate: pub.trans.rate, missing: pub.trans.missing, blankNoSecond: pub.trans.blankNoSecond } : null,
    prob: pub.prob ? { wrongCount: pub.prob.wrongCount, total: pub.prob.total, wrong: pub.prob.wrong } : null
  };
  var psType = type === 'trans' ? '해석 쓰기' : (type === 'prob' ? '문제 풀이' : '해석+문제');
  var psPages = fl.pagesText || (r.passagePage + '~' + r.step3Page);
  var psParts = ['수능독해 FLOW ' + r.level + ' ' + psType + ' (p.' + psPages + ') 제출 완료'];
  if (pub.trans) psParts.push('해석 ' + pub.trans.read + '/' + pub.trans.total + '문장 (완료율 ' + pub.trans.rate + '%)');
  if (pub.prob) psParts.push('문제 ' + (pub.prob.total - pub.prob.wrongCount - ((pub.prob.unclear || []).length)) + '/' + pub.prob.total + '개 정답');
  psParts.push(res.aiStatus === 'done' ? 'AI 1차 채점 완료 · 선생님 최종 확인 예정' : '선생님 확인 예정');
  pub.parentSummary = {
    submitted: true, level: r.level, type: type, typeText: psType, pagesText: psPages, readingTitle: r.title,
    trans: pub.trans ? { read: pub.trans.read, total: pub.trans.total, rate: pub.trans.rate } : null,
    prob: pub.prob ? { correct: pub.prob.total - pub.prob.wrongCount - ((pub.prob.unclear || []).length), total: pub.prob.total } : null,
    aiStatus: res.aiStatus, text: psParts.join(' · ')
  };
  res.aiDetailJson = hwuDetailJson_(detail);
  return res;
}

/* ── 학생 화면용 FLOW 결과 요약 문구 (flowResult.hints 등에서) ───── */
function hwuFlowSummaryLines_(flowPub) {
  var out = [];
  if (!flowPub) return out;
  var t = flowPub.trans;
  if (t) {
    if (t.missing && t.missing.length) out.push('빠진 문장: ' + t.missing.join('번, ') + '번');
    if (t.blankSentences && t.blankSentences.length && flowPub.transMode === 'two') {
      out.push('1차 빈칸 문장: ' + t.blankSentences.join('번, ') + '번');
    }
    if (t.blankNoSecond && t.blankNoSecond.length) out.push('1차 빈칸인데 2차 해석이 없는 문장: ' + t.blankNoSecond.join('번, ') + '번');
  }
  return out;
}
