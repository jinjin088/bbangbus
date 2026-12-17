// 빵버스 버스찾기 중계 서버 (Cloudflare Worker)
// 제주 버스정보 API(bus.jeju.go.kr)는 인증키가 필요 없지만, 다른 웹사이트에서 바로 부를 수 없어요(CORS).
// 이 Worker가 중간에서 대신 받아 와서 빵버스 사이트에 넘겨 줘요. 숨길 키가 없으니 설정할 비밀값도 없어요.
//
// 주소 모양 (배포 후 https://<이름>.<계정>.workers.dev 뒤에 붙여요)
//   /stations                                  제주 정류장 전체 [[id, 이름, 위도, 경도], ...]  (하루 동안 저장해 둠)
//   /searchArrivalInfoList.do?station_id=…      정류장에 오는 버스 (실시간, 15초 저장)
//   /searchRouteByStationList.do?station_id=…   정류장을 지나는 노선 (하루 저장)
//   /searchBusRouteStationList.do?route_id=…    노선이 지나는 정류장 순서 (하루 저장)

const JEJU = "https://bus.jeju.go.kr/api/";
const STATION_XML = "http://busopen.jeju.go.kr/OpenAPI/service/bis/Station";
const ALLOW = {
  "searchArrivalInfoList.do": { param: "station_id", ttl: 15 },
  "searchRouteByStationList.do": { param: "station_id", ttl: 86400 },
  "searchBusRouteStationList.do": { param: "route_id", ttl: 86400 },
};
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(body, ttl, status = 200) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json;charset=UTF-8", "Cache-Control": `public, max-age=${ttl}` },
  });
}

async function stations() {
  const r = await fetch(STATION_XML, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!r.ok) throw new Error("station " + r.status);
  const xml = await r.text();
  const out = [];
  for (const item of xml.split("<item>").slice(1)) {
    const g = tag => (item.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)) || [])[1];
    if (g("useYn") !== "Y") continue;
    out.push([+g("stationId"), g("stationNm"), +(+g("localY")).toFixed(6), +(+g("localX")).toFixed(6)]);
  }
  return out;
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (req.method !== "GET") return json({ error: "GET만 돼요" }, 0, 405);
    const url = new URL(req.url);
    const name = url.pathname.replace(/^\/+/, "");

    // 같은 요청은 잠시 저장해 두고 다시 써요 (제주 서버 부담 줄이기)
    const cache = caches.default;
    const key = new Request(url.toString(), { method: "GET" });
    const hit = await cache.match(key);
    if (hit) return hit;

    let res;
    try {
      if (name === "stations") {
        res = json(await stations(), 86400);
      } else if (ALLOW[name]) {
        const { param, ttl } = ALLOW[name];
        const v = url.searchParams.get(param) || "";
        if (!/^\d{6,12}$/.test(v)) return json({ error: param + " 숫자가 필요해요" }, 0, 400);
        const r = await fetch(`${JEJU}${name}?${param}=${v}`, { redirect: "follow" });
        if (!r.ok) return json({ error: "제주 버스 서버 응답 " + r.status }, 0, 502);
        res = json(await r.text(), ttl);
      } else {
        return json({ error: "없는 주소예요" }, 0, 404);
      }
    } catch (e) {
      return json({ error: "불러오지 못했어요: " + e.message }, 0, 502);
    }
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },
};
