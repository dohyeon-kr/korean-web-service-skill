---
name: build-korean-web-service
description: 한국 손님이 쓰는 웹사이트나 앱 화면을 만들거나, 고치거나, 검수할 때 써요. "예약 사이트 만들어 줘", "쇼핑몰 하나 만들어 줘"처럼 예약, 쇼핑몰, 신청·상담, 회원제, 가게 소개, 관리자 화면을 통째로 부탁할 때도, 로그인·가입, 탈퇴, 신청 폼, 목록·검색, 결제·환불, 쿠폰, 알림 동의, 공지 팝업, 빈 화면·오류처럼 화면 하나만 부탁할 때도 써요. 화면의 느낌이나 한글 글꼴을 고를 때, 한글 줄바꿈이 어색할 때도 써요. Use when building, changing or reviewing a website, web app or UI for customers in Korea, even if the request never mentions Korean rules. 해외 손님만 쓰는 서비스, 화면이 없는 서버·데이터·배포 작업, 문서나 발표 자료에는 쓰지 않아요.
---

# 한국 웹 서비스 만들기

## 1. 읽을 파일 고르기

화면 하나면 목록에서 그 기능만, 서비스 전체면 표에서 골라 한 번에, 끝까지 읽어요. "검수"가 맨 뒤에 있어요.

| 서비스 | 꼭 읽기 | 부탁에 있을 때만 |
| --- | --- | --- |
| 예약 | booking, form, state, terms | pay, list(고를 것이 많을 때) |
| 쇼핑몰 | list, pay, state, terms | coupon, points, event, invite, tier |
| 신청·상담·견적 | form, state, terms | pay, event |
| 회원제·커뮤니티·강의 | login, terms, delete, list, state | form(글쓰기), pay, points, invite, tier |
| 가게·회사 소개 | 없음 | form과 terms(문의), notice |
| 관리자 화면 | admin, state | role(직원이 여럿), 다루는 기능 |

더 읽을 때: 손님 정보나 돈을 받으면 terms, 회원가입은 login과 delete, 손님이 쓴 글이 남에게 보이면 report, 문자·메일·푸시나 광고 동의는 notify.

<!-- 기능 목록: 가져오기가 써요 -->
- 로그인·가입: `features/login.md`
- 약관 동의: `features/terms.md`
- 삭제·탈퇴: `features/delete.md`
- 목록·검색·필터: `features/list.md`
- 신청 폼: `features/form.md`
- 빈 화면·불러오는 중·오류: `features/state.md`
- 결제·주문 확인: `features/pay.md`
- 쿠폰: `features/coupon.md`
- 이벤트(선착순·추첨): `features/event.md`
- 적립금: `features/points.md`
- 친구 초대: `features/invite.md`
- 회원 등급: `features/tier.md`
- 예약: `features/booking.md`
- 알림 발송·수신 동의: `features/notify.md`
- 공지·팝업: `features/notice.md`
- 신고: `features/report.md`
- 권한·담당자: `features/role.md`
- 관리자 목록·내보내기: `features/admin.md`
- 글꼴 고르기: `features/fonts.md`
<!-- 기능 목록 끝 -->

느낌이나 색을 부탁받으면 `wishes.md`에서 가까운 파일 하나, 글꼴이면 fonts를 읽고, 아니면 `grep ^pretendard features/fonts-web.tsv`의 주소를 걸어요.

## 2. 만들 것 정하기

처음 온 손님이 되어 답해요.
- 무엇을 받나요? 종류나 양에 따라 값이나 걸리는 시간이 달라지나요?
- 모두 얼마이고, 지금과 나중에 얼마씩 내나요?
- 가게가 한 건을 받으려면 무엇을 꼭 알아야 하나요?

답이 없으면 예시로 정하고, 손님이 고르게 만들어요.

손님에게서 받는 것이 있으면, 가게가 처리할 가장 작은 길 하나를 만들어요: 터미널 명령, 또는 비밀번호를 정해야 열리고 손님 화면에 링크가 없는 목록. 건마다 손님이 할 수 있는 일을 바꾸는 상태도 고치게 해요. 통계, 상품 편집, 권한은 부탁받을 때만요.

화면마다 `화면 | 손님이 하는 일 하나 | 칸과 버튼 | 근거`로 적어요. 근거는 부탁한 말, [법·표준], "국내", 위의 답뿐이에요. 없으면 만들지 않아요. 부탁하지 않은 칸은 비우면 접수할 수 없는 것만 둬요. 글은 고르거나 실수를 막는 말만 둬요.

## 3. 만들기

- "만들 때"는 기본값이고 오너의 결정이 먼저예요. 자료에 없는 기준은 묻거나 임시로 정해요.
- 금액 내역에는 0원이나 값에 든 비용도 적고, 할인이나 금액이 바뀌면 까닭을 보여요.
- 가짜 메일·문자의 인증 코드는 개발용 서버 기록에만 남겨요.

## 4. 확인하기

1. "검수"에 모두 대 보고 고쳐요.
2. 스크립트 하나로 폭 320과 1440에서 봐요. 고른 것에 마우스를 올려도 글자가 읽히고, 500으로 실패해도 안내와 적은 값이 남아야 해요.
3. 글자 배치 검사는 모든 화면을 한 번에, 고친 뒤엔 걸린 화면만 `--only <주소 글자>`로 돌려요. 버튼을 실제로 누르니 개발용 데이터만 써요.
   `node <이 폴더>/textcheck/textcheck.mjs http://localhost:3000 / /다른화면`
   Playwright는 프로젝트 밖에 받아요: `PLAYWRIGHT=<index.mjs 경로>`, `CHROMIUM=<브라우저 경로>`.

상자가 서버나 브라우저를 막으면 허락받고, 안 되면 못 봤다고 알려요. npm이 캐시에 못 쓰면 `--cache`를 써요.

## 5. 답하기 직전에

- 가게가 한 건의 상태를 바꾸면, 손님이 못 하게 된 일을 서버도 거절하나요?
- 손님 정보를 받으면 처리방침, 팔면 사업자 정보가 첫 화면에 있나요? 모르는 값은 '입력 전'으로 둬요.
- 답에 있나요? 가게가 처리하는 방법, 못 고치고 못 본 것, 임시로 정한 값, 국내 규정과 주소·확인한 날(`grep -E 'form|terms' laws.tsv`), 공개 전에 고치거나 전문가에게 확인할 것.
