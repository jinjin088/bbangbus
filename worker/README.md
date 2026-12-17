# 버스찾기 중계 서버 올리기 (Cloudflare Worker, 무료)

빵 노선도의 '🚌 버스찾기'는 제주 버스정보시스템의 실시간 도착 정보를 보여 줘요.
제주 버스 API는 인증키가 필요 없지만, 다른 웹사이트(우리 GitHub Pages)에서 바로 부를 수 없어요.
그래서 `bus-relay.js`를 Cloudflare Worker로 올려 중간에서 전달하게 해요. **숨길 키나 비밀값은 없어요.**

## 1. 가입 (처음 한 번)
1. https://dash.cloudflare.com/sign-up 에서 무료 가입 (이메일 인증까지)
2. 카드 등록은 필요 없어요. 무료 플랜은 하루 10만 번 요청까지 돼요.

## 2. Worker 만들기
1. 왼쪽 메뉴 **Workers & Pages (컴퓨트)** → **만들기(Create)** → **Worker** → "Hello World" 시작
2. 이름: `bbangbus-bus` (원하는 이름 가능) → **배포(Deploy)**
3. **코드 편집(Edit code)** 을 눌러, 왼쪽 `worker.js` 내용을 모두 지우고
   이 폴더의 `bus-relay.js` 내용을 통째로 붙여 넣기 → 오른쪽 위 **배포(Deploy)**

## 3. 잘 되는지 확인
주소창에 아래처럼 열어 보세요. (`<주소>`는 배포 화면에 나온 `https://bbangbus-bus.xxxx.workers.dev`)

- `<주소>/searchArrivalInfoList.do?station_id=405002036` → 제주시청에 오는 버스 목록(JSON)이 나오면 성공
- `<주소>/stations` → 정류장 목록이 길게 나오면 성공

## 4. 사이트에 연결
Worker 주소(`https://….workers.dev`)를 Claude에게 알려 주세요.
`index.html`의 `const BUS_API_URL="";` 안에 넣어서 연결해 드려요.
(주소는 비밀이 아니라 채팅에 붙여도 괜찮아요.)

## 알아 둘 점
- 제주 버스정보시스템이 공식 안내 없이 여는 주소라, 바뀌면 버스찾기가 멈출 수 있어요.
  그때는 화면에 "불러오지 못했어요"와 카카오맵 길찾기 안내가 나와요.
- 막차 이후에는 도착 정보가 비어 있어요. 발표용 캡처는 낮에 만들어 두세요.
- '갈아타지 않고 가는 버스'만 보여 줘요. 갈아타는 길은 카카오맵 길찾기를 이용해요.
