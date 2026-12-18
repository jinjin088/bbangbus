"""같은 버스로 이어 가기(SAME_BUS) 다시 계산하기
사용법: python tools/samebus.py index.html samebus.json
 - index.html 안의 STOP(빵집 근처 정류장)을 읽고, 버스 중계 서버로 노선을 물어봐요.
 - 결과 JSON을 index.html의 `const SAME_BUS=` 값으로 바꿔 넣으면 돼요.
 - 비밀 키는 필요 없어요.
"""
import json,sys,urllib.request,concurrent.futures as cf
s=open(sys.argv[1],encoding="utf-8").read()
i=s.index("const STOP={");j=s.index("\n};",i)
STOP=json.loads(s[i+len("const STOP="):j+2].replace("\n",""))
B="https://round-cell-43b9.ekfrl818.workers.dev/"
def get(p):
  for _ in range(3):
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(B+p,headers={"User-Agent":"bbangbus-build"}),timeout=25).read())
    except Exception: pass
  return None
near={shop:{sid for sid,nm,d in v if d<=350} for shop,v in STOP.items()}
ids={x for v in near.values() for x in v}
with cf.ThreadPoolExecutor(8) as ex: R=dict(zip(ids,ex.map(lambda i:get("searchRouteByStationList.do?station_id="+str(i)),ids)))
rid={}
for v in R.values():
  for x in v or []: rid[x["ROUTE_ID"]]=x["ROUTE_NUM"]
rl=list(rid)
with cf.ThreadPoolExecutor(8) as ex: L=dict(zip(rl,ex.map(lambda r:get("searchBusRouteStationList.do?route_id="+str(r)),rl)))
print("routes",len(rl),"fail",sum(1 for v in L.values() if not v),file=sys.stderr)
best={}  # (a,b,num)->min stops forward
for r,lst in L.items():
  if not lst: continue
  seq=[x["STATION_ID"] for x in lst]
  pos={}
  for shop,ns in near.items():
    pos[shop]=[k for k,sid in enumerate(seq) if sid in ns]
  for a,pa in pos.items():
    if not pa: continue
    for b,pb in pos.items():
      if b==a or not pb: continue
      d=min((y-x for x in pa for y in pb if y>x),default=None)
      if d is None: continue
      k=(a,b,rid[r])
      if k not in best or d<best[k]: best[k]=d
out={}
for a in STOP:
  by={}
  for (x,b,n),d in best.items():
    if x==a and d<=25: by.setdefault(n,[]).append((d,b))
  rows=sorted(([n,sorted(v)] for n,v in by.items()),key=lambda r:(-len(r[1]),r[1][0][0]))
  # avoid repeating same set
  seen=set();res=[]
  for n,v in rows:
    key=tuple(b for _,b in v)
    if key in seen: continue
    seen.add(key);res.append([n,[[b,d] for d,b in v[:4]]])
    if len(res)==2: break
  out[a]=res
json.dump(out,open(sys.argv[2],"w",encoding="utf-8"),ensure_ascii=False)
for k,v in out.items(): print(k,v)
