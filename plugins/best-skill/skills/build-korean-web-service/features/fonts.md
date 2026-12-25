# 글꼴 고르기

<!-- data/fonts.json에서 만든 파일이에요. 직접 고치지 마세요. -->
1. 느낌 표에서 후보를 찾아요. "차갑지 않게"처럼 부정하면 반대 느낌에서 찾고, 그 느낌의 글꼴은 빼요.
2. 후보의 줄에서 쓸 자리와 조심할 것을 봐요. 긴 글에는 "본문"이 있는 글꼴만 써요.
3. 작은 글씨는 14~16px 기준이에요. "작으면 주의"는 획이 가늘거나 촘촘하고, "크게만"은 뭉치거나 흐려져요.
4. `fonts-web.tsv`에서 id가 있는 줄만 찾아 주소와 CSS를 그대로 써요.

## 느낌
| 느낌 (비슷한말) | 반대 | 글꼴 id |
| --- | --- | --- |
| 따뜻한 (포근한, 다정한) | 차가운 | gowun-dodum nanum-square-round dongle gowun-batang maru-buri nanum-pen-script gaegu gamja-flower yeon-sung |
| 차가운 (쌀쌀맞은, 냉정한) | 따뜻한, 부드러운 | grandiflora-one |
| 부드러운 (둥근, 둥글둥글한) | 차가운, 날카로운 | suite nanum-gothic gowun-dodum nanum-square-round jua dongle bagel-fat-one |
| 날카로운 (각진, 뾰족한) | 부드러운 | ibm-plex-sans-kr do-hyeon black-han-sans |
| 친근한 (편안한, 부담 없는) | 격식 있는 | nanum-gothic gowun-dodum nanum-square-round jua nanum-pen-script gaegu gamja-flower nanum-barun-pen single-day do-hyeon |
| 격식 있는 (공식적인, 점잖은) | 친근한, 귀여운, 장난스러운 | noto-serif-kr nanum-myeongjo song-myung |
| 믿음직한 (신뢰감 있는, 든든한) | 장난스러운 | pretendard noto-sans-kr ibm-plex-sans-kr nanum-gothic nanum-square-neo noto-serif-kr hahmlet |
| 차분한 (조용한, 잔잔한) | 눈에 띄는 | gowun-dodum nanum-myeongjo gowun-batang maru-buri diphylleia gamja-flower nanum-barun-pen orbit |
| 눈에 띄는 (강한, 힘 있는) | 차분한, 무난한 | bagel-fat-one east-sea-dokdo do-hyeon kirang-haerang black-han-sans gasoek-one gugi |
| 깔끔한 (단정한, 정돈된) | 거친 | pretendard noto-sans-kr ibm-plex-sans-kr suite nanum-square-neo nanum-square-round noto-serif-kr maru-buri nanum-barun-pen orbit d2coding |
| 거친 (투박한, 날것의) | 깔끔한, 우아한 | nanum-brush-script east-sea-dokdo kirang-haerang |
| 현대적인 (요즘 느낌의, 세련된) | 옛날 느낌의 | pretendard ibm-plex-sans-kr suite nanum-square-neo hahmlet grandiflora-one moirai-one orbit |
| 옛날 느낌의 (복고, 레트로) | 현대적인 | jua song-myung do-hyeon yeon-sung kirang-haerang gugi galmuri neodgm |
| 책 같은 (문학적인, 서점 같은) |  | noto-serif-kr nanum-myeongjo gowun-batang maru-buri hahmlet song-myung diphylleia |
| 우아한 (고급스러운, 기품 있는) | 거친 | noto-serif-kr nanum-myeongjo diphylleia grandiflora-one moirai-one |
| 귀여운 (깜찍한, 아기자기한) | 격식 있는 | jua dongle bagel-fat-one gaegu single-day galmuri |
| 장난스러운 (재미있는, 발랄한) | 격식 있는, 믿음직한, 무난한 | jua dongle bagel-fat-one gaegu single-day kirang-haerang gasoek-one gugi moirai-one galmuri |
| 손으로 쓴 듯한 (손맛 나는, 직접 쓴 것 같은) |  | nanum-pen-script nanum-brush-script gaegu gamja-flower nanum-barun-pen east-sea-dokdo single-day yeon-sung |
| 전통적인 (한국적인, 고풍스러운) |  | song-myung nanum-brush-script east-sea-dokdo yeon-sung |
| 디지털 느낌의 (개발자 같은, 미래적인) |  | ibm-plex-sans-kr gugi orbit d2coding galmuri neodgm |
| 무난한 (평범한, 튀지 않는) | 눈에 띄는, 장난스러운 | pretendard noto-sans-kr nanum-gothic d2coding |
| 가냘픈 (가는, 얇은) | 묵직한 | gowun-dodum gowun-batang diphylleia grandiflora-one moirai-one |
| 묵직한 (두꺼운, 굵은) | 가냘픈 | bagel-fat-one hahmlet song-myung black-han-sans gasoek-one |

## 고딕
- pretendard 프리텐다드: 제목·본문, 작아도 됨. 소문자 l과 대문자 I가 똑같이 생겨 암호를 적으면 헷갈려요.
- noto-sans-kr 본고딕: 제목·본문, 작아도 됨. 눈에 띄는 특징이 거의 없어 가게 개성을 보여 주기는 어려워요.
- ibm-plex-sans-kr IBM 플렉스 산스: 제목·본문, 작아도 됨. 모서리가 분명해서 포근한 분위기를 내고 싶은 곳에는 차갑게 보일 수 있어요.
- suite 스위트: 제목·본문, 작아도 됨. l, I, 1이 비슷해서 예약 번호나 암호를 적으면 헷갈려요.
- nanum-gothic 나눔고딕: 제목·본문, 작아도 됨. 많이 보던 모양이라 색다른 인상을 주기는 어려워요.
- nanum-square-neo 나눔스퀘어 네오: 제목·본문, 작아도 됨. 숫자가 아주 넓어서 좁은 표에 넣으면 자리를 많이 차지해요.
- gowun-dodum 고운돋움: 제목·본문, 작으면 주의. 흐린 색으로 작게 쓰면 글자가 잘 안 보여요.

## 명조
- noto-serif-kr 본명조: 제목·본문, 작아도 됨. 반듯한 모양이라 장난스러운 행사에는 딱딱해 보여요.
- nanum-myeongjo 나눔명조: 제목·본문, 작으면 주의. 굵게 해도 많이 진해지지 않아 강한 제목에는 약해요.
- gowun-batang 고운바탕: 제목·본문, 작으면 주의. 연한 글자색을 쓰면 가는 획이 흐릿해져요.
- maru-buri 마루 부리: 제목·본문, 작아도 됨. 드물게 쓰는 글자(예: 꽯)는 빈칸으로 나와요.
- hahmlet 함렡: 제목·본문, 작아도 됨. 굵은 제목은 아주 단단해 보여 여린 분위기와는 안 맞아요.
- song-myung 송명: 제목, 작으면 주의.
- diphylleia 산하엽체: 제목, 작으면 주의.
- grandiflora-one 능소화: 제목, 크게만.

## 둥근 글씨
- nanum-square-round 나눔스퀘어라운드: 제목·본문, 작아도 됨. 둥근 획 끝 때문에 엄격한 공지에는 가볍게 보일 수 있어요. 드문 글자는 빈칸으로 나와요.
- jua 주아체: 제목, 작으면 주의.
- dongle 동글: 제목, 크게만. 같은 px에서 작게 나와서 크기를 1.5배쯤 키워야 해요.
- bagel-fat-one 베이글 팻: 제목, 크게만.

## 손글씨
- nanum-pen-script 나눔손글씨 펜: 제목, 크게만. 24px 이상.
- nanum-brush-script 나눔손글씨 붓: 제목, 크게만.
- gaegu 개구쟁이: 제목, 작으면 주의.
- gamja-flower 감자꽃마을: 제목, 작으면 주의. 숫자 0과 영문 o가 똑같이 보여 제품 번호에는 헷갈려요.
- nanum-barun-pen 나눔바른펜: 제목·본문, 작으면 주의. 연한 색으로 작게 쓰면 가는 획이 잘 안 보여요. 굵기당 2.7MB.
- east-sea-dokdo 대한민국독도: 제목, 크게만.
- single-day 싱글데이: 제목, 작으면 주의. 진지한 공지에 쓰면 글자에 붙은 하트가 어울리지 않아요.

## 옛날 간판
- do-hyeon 도현체: 제목, 작으면 주의.
- yeon-sung 연성체: 제목, 작으면 주의.
- kirang-haerang 기랑해랑체: 제목, 크게만. 글자 모양이 복잡해서 나눠 받아도 커요.

## 제목용
- black-han-sans 검은고딕: 제목, 크게만.
- gasoek-one 가속: 제목, 크게만.
- gugi 구기: 제목, 크게만.
- moirai-one 모이라이: 제목, 크게만. 80px 이상.

## 고정폭
- orbit 오빗: 제목·본문, 작으면 주의. 좁은 칸에 긴 문장을 넣으면 줄이 자주 넘어가요.
- d2coding D2Coding: 본문, 작아도 됨. 띄어쓰기가 넓어 일반 안내문에 쓰면 띄엄띄엄 보여요. 굵기당 2.0MB.

## 픽셀
- galmuri 갈무리11: 제목, 작으면 주의. 12의 배수가 아닌 크기로 쓰면 점이 흐트러져 보여요.
- neodgm Neo둥근모: 제목, 작으면 주의. 16의 배수가 아닌 크기에서는 글자가 덜 또렷해요.

## 라이선스
- 모두 SIL Open Font License 1.1. 웹, 상업, 로고·간판, 영상에 써도 돼요.
- 앱에 넣거나 다시 배포할 때는 저작권 표시와 라이선스 글을 넣고, 글꼴만 팔지 않아요.
- 직접 글자를 나눈 파일에는 `fonts-web.tsv`의 예약 이름을 쓸 수 없어요.

한자가 있는 글꼴: noto-sans-kr noto-serif-kr nanum-barun-pen d2coding galmuri
