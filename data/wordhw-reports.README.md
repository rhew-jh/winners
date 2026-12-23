# data/wordhw-reports.json — 영어 단어숙제 보고 데이터 규격 (v1)

`wordhw-report.html`이 읽는 데이터 파일입니다. 새 날짜·새 학생 보고를 추가할 때는 **이 파일만** 수정해 `main`에 push하면 됩니다.
(`english-wrong.html`·`hw.html`·GAS·시트는 건드리지 않습니다.)

- 화면 주소: https://rhew-jh.github.io/winners/wordhw-report.html
- 데이터 주소: https://rhew-jh.github.io/winners/data/wordhw-reports.json
- 날짜·학생 바로 열기: `wordhw-report.html?date=2026-12-22`, `wordhw-report.html?date=2026-12-22&student=최현우`

## 절대 넣지 않는 것

- 학부모·학생 **연락처(전화번호)**, 학부모 이름, 주소, 계좌 등 개인정보
- 학생 이름(`student`)과 학습 결과(발음·누락·횟수 부족·오타·기타)만 넣습니다.

## 최상위 구조

| 키 | 타입 | 설명 |
|---|---|---|
| `schemaVersion` | number | 지금은 `1` 고정 |
| `updatedAt` | string | 마지막 수정 시각 (ISO 8601, 예 `2026-12-23T19:30:00+09:00`) |
| `reports` | array | 보고 1건 = 제출 학생 1명·날짜 1개. 순서는 자유(화면은 날짜 내림차순, 같은 날짜 안은 적힌 순서대로 표시) |

## `reports[]` 항목

| 키 | 필수 | 타입 | 설명 |
|---|---|---|---|
| `date` | ✅ | string | 제출 날짜 `YYYY-MM-DD`. 날짜 탭/드롭다운은 이 값으로 묶입니다 |
| `student` | ✅ | string | 학생 이름 (예 `최현우`) |
| `day` | 권장 | string | 교재 Day (예 `Day 35`) |
| `book` | 권장 | string | 교재 이름 (예 `Word Master 중등실력`) |
| `submittedAt` | 권장 | string | 제출 시각 표시용 문자열 (예 `22:07`, 다음 날 아침 제출이면 `12/23 07:12`) |
| `homeworkId` | 선택 | string | 제출 ID (예 `HW-20261222-2JGL`) — 카드 아래 작게 표시 |
| `parentSms` | 권장 | object | 학부모 문자 발송 여부 — `{ "sent": true, "at": "12/23 08:00" }` / 미발송이면 `{ "sent": false, "note": "발송 대기" }` |
| `pronunciation` | 권장 | object \| null | 아래 표 참고 |
| `missing` | 선택 | string[] | 누락 단어 목록 (예 `["absent"]`). 없으면 생략 또는 `[]` |
| `lowCount` | 선택 | object[] | 횟수 부족 — `{ "word": "exam", "count": 3 }` (3회 씀 = 부족) |
| `typos` | 선택 | object[] | 오타 — `{ "word": "kindergarten", "written": "kingdergarten", "count": 5, "note": "5회 모두" }` (`count`·`note` 둘 다 선택, `note`가 있으면 화면엔 `note`를 보여 줌) |
| `notes` | 선택 | string[] | 기타 (예 `"pay attention(to 누락)"`, `"instruct 뜻: 교수하다"`) |
| `wrongRate` | 선택 | number | **오답률 정수 퍼센트(0~100)**. 있으면 화면 카드에 `오답률 XX%` 로 그대로 표시합니다 (v28, 2026-12-24) |
| `wrongCount` | 선택 | number | 틀린 문항 수 (예 `3`). `totalCount` 와 함께 있고 `wrongRate` 가 없으면 `round(wrongCount/totalCount*100)` 으로 계산해 표시 |
| `totalCount` | 선택 | number | 채점 대상 전체 문항 수 (예 `15`) |
| `wrongRateNote` | 선택 | string | 오답률 옆에 작게 붙는 한 줄 메모 (예 `"AI 1차 채점 · 선생님 확인 전"`, `"발음 통과 기준"`) |

### `pronunciation`

| 키 | 타입 | 설명 |
|---|---|---|
| `status` | string | `passed`(통과) · `partial`(일부 통과) · `failed`(불통과) · `unknown`(미판정) |
| `passedCount` | number | 통과 단어 수 (예 `30`) |
| `total` | number | 전체 단어 수 (예 `30`) |
| `average` | number | 평균 점수 (예 `91.7`) |
| `lowest` | object[] | 최저 점수 단어 — `[{ "word": "knowledge", "score": 80 }, { "word": "pupil", "score": 81 }]` |

### 오답률 표시 규칙 (v28)

1. `wrongRate` 가 있으면 그대로 **`오답률 XX%`** (0~100 정수로 맞춰 주세요). `wrongCount`·`totalCount` 가 있으면 `(3/15문항)` 처럼 함께 표시됩니다.
2. `wrongRate` 가 없고 `wrongCount`·`totalCount` 가 있으면 `round(wrongCount/totalCount*100)` 으로 계산합니다.
3. 둘 다 없고 `pronunciation.passedCount`·`pronunciation.total` 이 있으면 **`발음 오답률 XX%`** (통과하지 못한 단어 `total - passedCount` 기준, `(6/30단어)` · `발음 통과 기준` 라벨)로 보수적으로 표시합니다.
4. 셋 다 없으면 오답률 배지를 표시하지 않습니다 — **추정해서 채우지 않습니다.**

날짜 요약 바에는 명확한 `wrongRate` 가 있는 학생들의 `오답률 평균` 과, 발음 기준으로만 계산되는 학생들의 `발음 오답률 평균` 이 따로 표시됩니다.
기존 보고(`12/22` 최현우·김연우, `12/23` 최현우)는 `wrongRate` 필드 없이 발음 기준으로만 표시되며 원본 수치는 바꾸지 않았습니다.

## 새 보고 추가 예시

같은 날짜에 새 학생을 **추가**할 때는 `reports` 배열에 항목을 하나 더 넣으면 됩니다.
같은 학생·같은 날짜를 **정정**할 때는 기존 항목을 지우고 새 항목으로 바꿔 주세요(한 학생·한 날짜 = 1건).

```json
{
  "date": "2026-12-23",
  "student": "최현우",
  "day": "Day 36",
  "book": "Word Master 중등실력",
  "submittedAt": "22:14",
  "homeworkId": "HW-20261223-XXXX",
  "parentSms": { "sent": true, "at": "22:30" },
  "wrongRate": 13,
  "wrongCount": 2,
  "totalCount": 15,
  "wrongRateNote": "AI 1차 채점 · 선생님 확인 전",
  "pronunciation": {
    "status": "passed",
    "passedCount": 30,
    "total": 30,
    "average": 93.2,
    "lowest": [{ "word": "climate", "score": 84 }]
  },
  "missing": [],
  "lowCount": [{ "word": "forecast", "count": 4 }],
  "typos": [{ "word": "environment", "written": "enviroment", "count": 2 }],
  "notes": []
}
```

## 갱신 방법 (git push)

`main`에 push하면 GitHub Pages가 1분 안팎으로 반영합니다. 화면은 열 때마다 `?t=시각`을 붙여 최신 JSON을 받아옵니다.

```bash
git clone --depth 1 https://github.com/rhew-jh/winners.git
cd winners
python3 - <<'PY'
import json, datetime
p = 'data/wordhw-reports.json'
d = json.load(open(p, encoding='utf-8'))
d['reports'].append({ ... })          # 위 예시 형식
d['updatedAt'] = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).isoformat(timespec='seconds')
json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
PY
git add data/wordhw-reports.json
git commit -m "단어숙제 보고 12/23 추가"
git push origin main
```

> `gh api`로 올릴 때는 `GET repos/rhew-jh/winners/contents/data/wordhw-reports.json`의 `sha`를 받아 같은 경로에 `PUT`(content=base64, message, sha) 하면 됩니다.
> JSON이 깨지면 화면에 "데이터를 불러오지 못했어요"가 뜨니, push 전에 `python3 -m json.tool data/wordhw-reports.json`으로 확인해 주세요.
