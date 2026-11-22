---
name: airtable-settlement-sync
description: 한화비전 정산 엑셀(키퍼_주문정산통합데이터_*.xlsx)과 Airtable(영원 TM A, SKB 영원 TM A)를 휴대폰번호로 대조하고, 정산에서 취소된 건의 Airtable 상태를 "결제후 취소"로 맞추는 동기화 작업. "정산과 에어테이블 대조", "정산에 있는데 진행 중인 리드", "취소 건 상태 바꿔줘", "채널 라벨 어긋난 건 뽑아줘" 요청에 사용.
---

# 정산 ↔ Airtable 대조·동기화

대시보드(`channel-owner-dashboard` 스킬)의 숫자가 왜 어긋나는지 건별로 확인하고, 정산 기준으로 Airtable 상태를 바로잡는 작업이다.

## 원칙
- 먼저 읽기 전용으로 대상을 계산하고 건수와 범위를 사용자에게 보여 준 뒤 확인을 받는다. Airtable 수정은 그 다음이다
- 레코드 수정은 `revert_action`으로 되돌릴 수 없다. 수정 전에 레코드 ID와 변경 전 상태를 Downloads에 CSV로 백업한다
- 고객명·번호가 든 중간 파일은 작업 후 scratchpad에서 삭제한다. 사용자에게 주는 목록 파일은 `Downloads`에 두고, 개인정보가 들어 있다고 알린다
- 대량 응답(리드 약 8,800건 + 2,500건)은 서브에이전트가 파일로 저장하게 하고 내 컨텍스트에는 건수만 받는다

## 데이터 준비
1. 정산 xlsx를 scratchpad에 압축 해제한다(PowerShell `ZipFile.ExtractToDirectory`). 시트1 `1. 주문건`: 주문번호 A, 주문일시 B, 매장명 C, 주문유입채널 E, 주문금액 F, 주문상태 N, 고객명 S, 휴대폰번호 T
2. Airtable 원본을 서브에이전트로 내려받아 `yw_full.json`, `skb_full.json`(레코드 id 포함, 수정 없이)으로 저장한다. 도구 `list_records_for_table`, `pageSize` 8000, `cursor`로 이어서 읽는다
   - 영원 TM A `appDK3yVyLDHSBXuq` / `tbl6HOrwDweBfzGNc`: 연락처 `fldJhTtp8uMVaC2UU`, 고객명 `fldZXpUkwdclxHZgW`, 담당자 `fldIeckVj6avFQJLe`, 완료 상태 `fldUMp2SCnlcb5Csd`, 진행 단계 `fldHyMoH3jAtmSJOs`, 유입시간 `fldlXZFkpEvJZovji`, UTM_source `fldr9SbgZUIbIhnY5`
   - SKB 영원 TM A `appa2Foo0JnvfPmlp` / `tbl45D05oiu3wffTT`: 연락처 `fldbnmvxehjROiU7F`, 이름 `fld5lulxjq6xEzeFd`, [콜]담당자 `fldnC89ZCGUR6GqSo`, [콜]최종 결과 `fldd1dH8O0oHM4uUy`, 고객 기준 `fldToJZ3WEfP8KTEx`, [설치] 완료여부 `fldz9BIdqOEuyA3XA`, 유입시간 `fldrOltsd8uFrdaeX`, UTM_source `fldVlstauqExCKcg0`
3. 전화번호는 숫자만 남겨 비교한다

## 작업 1. 정산에 결제로 있는데 Airtable에 진행 중인 리드
`scripts/open_list.js "<scratchpad>" "<출력 csv>"`
- 대상: 정산 주문 중 `취소(설치전)`과 `입금 대기중`을 뺀 결제/계약 건
- 진행 중 = 완료 상태(SKB는 최종 결과)가 비어 있고, 같은 번호에 결제 완료·설치완료 리드가 없는 경우
- 2026-11-22 기준: 결제 3,593건 중 Airtable에 없음 2,084, 전환 처리됨 1,387, 종료 99, 진행 중 23

## 작업 2. 채널 라벨 대조 목록
`scripts/recon_list.js "<scratchpad>" "<출력 csv>"`
- 포함: 정산 채널이 인바운드A 또는 SKB인 주문, 또는 다른 채널·빈 값인데 같은 번호 Airtable 리드에 우리 담당자가 표시된 주문(주문상태는 취소 포함 전부)
- 케이스: 1 영원 채널·Airtable에 없음, 2 영원 채널·담당자 있음, 3 영원 채널·Airtable에 있으나 담당자 없음, 4 다른 채널인데 우리 담당자 표기
- 번호당 리드가 여러 개면 담당자 있음, 채널과 같은 베이스, 최근 유입 순으로 하나만 골라 보여주고 마지막 열에 리드 수를 둔다
- 2026-11-22 기준: 총 2,073건(1번 187, 2번 1,406, 3번 237, 4번 243)

## 작업 3. 정산 취소 건의 Airtable 상태를 "결제후 취소"로
1. 읽기 전용 계산: `scripts/cancel_plan.js "<scratchpad>"`
   - 정산에서 해당 번호의 주문이 **전부** 취소인 번호만 대상. 취소와 진행·완료가 섞인 번호는 제외(2026-11-22 기준 303개 대상, 416개 제외)
   - 현재 상태별 건수를 사용자에게 보여 준다
2. 범위를 사용자에게 확인한다. 기본 권장: 결제 완료 + 진행 중(비어 있음)만. 종료-실패·종료-무효는 기존 종료 사유가 사라지므로 명시적으로 승인받은 경우에만 바꾼다. 이미 결제후 취소인 건은 건드리지 않는다
3. 백업 CSV(record_id, 변경 전·후 상태)를 Downloads에 저장
4. 수정: `update_records_for_table`, 한 번에 50건 이하
   - 영원 TM A: `fldUMp2SCnlcb5Csd` = `결제후 취소` (선택지 존재)
   - SKB: `fldd1dH8O0oHM4uUy` = `결제후 취소`. 선택지가 없으면 `update_field`로는 추가할 수 없으므로 `typecast: true`로 수정해 선택지를 자동 생성하고 스키마로 확인한다(이미 생성됨, id `sel8R5rsje1Q6voa4`). 새 선택지 생성은 베이스 구조 변경이므로 사용자 승인 후에만
5. 응답의 새 값과 `get_table_schema`로 결과를 확인하고 건수를 보고한다
- 2026-11-22 실행 이력: 영원 TM A 24건(결제 완료 18, 진행 중 6), SKB 16건(결제 완료 16) 변경. 백업 `airtable_결제후취소_변경전_백업_20261122.csv`

## 변경 후 대시보드
Airtable 전환은 결제 완료·설치완료만 세므로 변경 건은 전환에서 빠진다. 이번 달은 페이지를 열 때 반영되고, 이전 달은 편집자가 "Airtable 유입 동기화"를 눌러야 갱신된다.

## 주의
- 같은 번호에 리드가 여러 개면 조건에 맞는 리드를 모두 바꾼다(2026-11-22 기준 번호 18개)
- 정산 파일에 번호가 없는 주문은 대조할 수 없다
- 스크립트의 입력 파일 이름(`yw_full.json`, `skb_full.json`)과 압축 해제 경로(`xl/xl/...`)는 scratchpad 기준이다
