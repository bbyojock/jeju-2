# JEJU 3.0 플레이 가이드

## Windows 실행

1. 이전 JEJU가 켜져 있으면 그 명령 프롬프트에서 Ctrl+C로 서버를 종료합니다. JEJU-3.zip을 **새 폴더에 모두 압축 해제**합니다.
2. Node.js 22 이상을 설치한 PC에서 `jeju/START-JEJU.cmd`를 더블클릭합니다. 서버가 준비되면 기본 브라우저가 열립니다. 브라우저가 자동으로 열리지 않으면 `JEJU ready`가 나온 뒤 [localhost:3000](http://localhost:3000)을 엽니다.
3. 게임 중 서버 창을 유지합니다. 종료할 때 Ctrl+C를 누릅니다. 같은 폴더에서 `npm start`를 실행해도 됩니다. HTML 파일을 직접 열면 서버에 연결할 수 없습니다.

배포 ZIP에는 실행용 라이브러리와 지도, 이미지, 글꼴을 포함했습니다. 로컬 실행에는 게임 계정, 로그인, API 키, 인터넷 연결이 필요 없습니다. 브라우저는 WebGL 2와 하드웨어 가속을 지원하는 최신 Chrome 또는 Edge를 권장합니다. 원격 서버 연결이 끊긴 상황에서 오프라인으로 플레이하려면 로컬 주소에서 별도 경기를 시작합니다. 진행 중인 원격 경기의 상태는 로컬 서버로 복사되지 않습니다.

## 3.0에서 달라진 점

- **캐릭터** — 자유 탐험에서 V를 눌러 3인칭으로 전환합니다. 관절이 움직이는 인체에 디지털 위장복과 얼굴 가리개, 헬멧, 헤드셋, 태극기 패치, 전투화, 전술조끼와 배낭을 입혔습니다. C와 Z를 각각 누르고 있을 때 앉기와 엎드리기 자세가 바뀝니다. 이동과 조준, 재장전, 탑승 상태에 따라 손발과 몸통의 위치를 계산합니다.
- **휴대 장비** — 기본 소형 가방에 지퍼 손잡이, 압축끈과 파우치를 달았습니다. Tab에서 Backpack을 장착하면 가방 크기와 수납 한도가 바뀝니다. 방탄복 보강재와 총기 부착물도 다른 플레이어에게 보입니다. 탑승 시 등받이와 겹치지 않게 가방을 숨깁니다. 국군 장구류의 외관을 참고해 만든 게임 모델로 보급품 규격과 일치하는지는 확인하지 못했습니다.
- **운전석** — 탑승 후 V를 누르고 마우스로 좌우와 아래를 둘러봅니다. 속도계는 이동 속도를 표시하고 조향 장치는 입력에 맞춰 움직입니다. 회전계는 속도 기반 연출입니다. 공조기와 보조 스위치는 외관만 구현했습니다. 조작 가능한 모든 차량에서 실제 차량의 계기 배치와 기능을 재현한 것은 아닙니다.
- **건물과 항구** — 성산에서 건물 외곽선과 층별 창문, 처마, 배수관을 볼 수 있습니다. 성산항의 여객선 탑승구와 부두, 우도 등대의 외관도 수정했습니다.

## 먼저 체험해 보기

- **성산항에서 우도까지**. Game mode에서 Free Roam을 고르고 Island Map 하단의 Seongsan Port를 선택합니다. Confirm region을 누른 뒤 Deploy로 들어갑니다. E 또는 T → Maritime → Seongsan ↔ Cheonjin으로 승선합니다. 첫 승선 5초 후 자동으로 출발합니다. 약 2.64km 항로이며 게임 내 편도 약 100초가 걸립니다. Arrived가 뜨면 E로 내립니다. 천진항 실내에서 시작할 수 있습니다. 출입문 앞에서 E를 누르고 바깥으로 나옵니다. 같은 방법으로 반대편으로 돌아갑니다.
- **운전**. Free Roam에서 T를 눌러 Road, Military, Maritime 중 선택합니다. 선박은 두 항구의 탑승 구역에서만 호출할 수 있습니다. 먼저 탄 사람이 운전하며 동승자는 차체 가까이 가서 E를 누릅니다. 정지 후 E로 하차합니다. 헬기는 착륙부터 해야 합니다. V로 좌석과 추적 카메라를 전환합니다.
- **드론**. 탁 트인 실외에서 B로 소형 드론을 띄우거나 Tab에서 기종별 Pilot을 선택합니다. 배터리와 신호가 화면에 표시됩니다. B로 회수합니다. 저전력이나 신호 약화 시 자동 복귀하며 배터리가 소진되면 낙하 지점에 장비가 남습니다. 고정익은 계속 전진합니다. 조종 중 본체는 현장에 남습니다.
- **배틀로얄**. Game mode의 Squad와 Battle Royale을 선택합니다. 솔로 10명, 듀오 5팀, 트리오 4팀, 5인조 2팀 구성입니다. Loadout에서 선호 주무기를 정합니다. 권총과 칼을 들고 약 6초 동안 낙하합니다. 착지 직후 주변 보급함에서 F를 누르면 장비를 모읍니다. 흰 원은 다음 안전지대이며 바깥에서는 피해를 받습니다. 사망하면 장비를 전리품으로 남깁니다. 클릭하면 관전 대상을 바꿀 수 있습니다.
- **인벤토리**. Tab 왼쪽에 가장 가까운 상자, 가운데에 소지품, 오른쪽에 장비가 보입니다. Take 또는 +1로 획득하고 Equip으로 장착합니다. Drop과 −1로 아이템을 바닥에 내려놓아 전달합니다. 모듈은 장비 세트에 공통 적용되며 모든 총기별 호환표가 구현되어 있지는 않습니다.

| 기본 키 | 동작 |
|---|---|
| 클릭, 마우스 이동, 좌클릭, 우클릭 | 마우스 고정, 시점, 공격, 조준 또는 드론 줌 |
| WASD, Shift, C, Z, Space | 이동, 질주, 앉기, 엎드리기, 점프 |
| E, F, Tab | 문·유리·탑승 상호작용, 일괄 획득, 가방 |
| 1–4, Q, R, H | 무기 슬롯, 무기 전환, 재장전, 치료 |
| P, M, Esc | 팀 위치 표시, 지도, 메뉴 |
| T, L, V | 자유 탐험 운송 수단, 전조등, 시점 전환 |
| WASD, Space | 조향·가속·후진, 지상·선박 제동 |
| Space, C, B | 헬기·드론 상승, 하강, 드론 출격·복귀 |
| G | 자유 탐험 비행 전환. 장비를 조작하려면 먼저 착지 |

## 멀티플레이

Deploy는 대전 모드 빈자리를 봇으로 채웁니다. Multiplayer Rooms에서 Find match를 누르면 같은 서버에서 모드, 지역, 분대 크기가 맞는 인원과 연결합니다. 정원이 차거나 20초가 지나면 시작하며 빈자리는 봇으로 채웁니다. 1v1, 2v2, 2v2v2, 3v3도 지원합니다. Create room으로 직접 방을 만들면 인원, 팀, 지역, 날씨, AI 충원을 설정할 수 있습니다. Custom Match는 2~10명입니다. 친구는 목록 또는 6자리 코드로 참가합니다. 팀 로비에서는 팀을 바꿀 수 있습니다. 방장이 Start match를 누릅니다. Free Roam에서는 전투 피해와 안전지대가 꺼지고, M으로 육지에 빠른 이동을 할 수 있습니다.

모두 같은 서버에 접속해야 합니다. 같은 신뢰할 수 있는 LAN에 있다면 방장 외의 플레이어는 방장 PC의 사설 IP와 3000번 포트를 사용합니다. 서버는 모든 인터페이스에서 수신합니다. 방 코드가 접근을 제한하지 않으며 접속자가 목록을 볼 수 있습니다. 메뉴가 떠 있어도 경기는 계속됩니다. 연결이 끊겨도 35초 동안 캐릭터가 남습니다. 같은 탭에서 자동 재접속하거나 새로고침할 수 있습니다. 사람이 모두 나가면 방이 삭제됩니다. 전적과 설정은 브라우저에 저장합니다.

## 구현 범위와 한계

- AWS Terrain Tiles 높이 격자 3,264×1,664, 동서 약 26m, 남북 약 31m 간격을 사용합니다. OSM 해안선, 도로, 교량, 부두, 수계, 건물과 ESA WorldCover, 2024년 Sentinel-2 영상으로 지표를 구성합니다. 우도는 같은 월드에 포함되며 항구 좌표와 등대 위치는 OSM을 참고했습니다. 선착장은 지형의 유효한 수면으로 보정했습니다. 해안 형태, 필지, 고도, 등대 외관, 부두 길이와 항로가 실제와 다를 수 있습니다. 항해나 측량에 사용할 수 없습니다.
- 이 배포본은 중복을 정리한 건물 외곽선 25,459개를 포함합니다. 미니맵에는 원본을 미터 단위로 반올림한 윤곽을 그립니다. 14,544동은 다각형 벽과 충돌 면을 생성하며 직사각형에 가까운 건물은 회전한 직사각형으로 단순화합니다. 층수 기록은 1,674동, 지붕 형상 기록은 248동에 있습니다. 누락된 값은 크기와 위치로 추정하고 지붕 형상은 제한된 종류로 표현합니다. 폭 6~85m, 깊이 5~65m 범위의 일부 건물에 출입구와 창, 조명, 가구를 배치했습니다. 일정 크기 이상인 다층 건물은 계단과 최대 4개 층을 제공합니다. 내부는 추정 구조입니다. 일부 지형 경계, 경사, 가구, 차량 탑승 자세와 소품에 겹침이나 충돌 누락이 남아 있을 수 있습니다. 모든 주소, 실내와 식생을 실측하지 않았습니다.
- WebGL 2와 Three.js로 지형 및 주변 512m 단위 벡터 데이터를 표시합니다. 텍스처, 그림자, 시간대, 비와 안개, 수면 반사, 선박 항적 등을 조합합니다. 잎에는 투명 텍스처를 사용하고 반사에는 하늘 이미지를 사용합니다. 실시간 전역 조명, 실측 파랑과 해류, 실사 인물 스캔과 모션 캡처는 포함하지 않습니다. 메뉴 키 아트와 실제 3D 플레이 화면은 다릅니다. 성능이 부족하면 Settings → Graphics → Performance를 고릅니다. 그래픽 품질 변경 후 새로고침하면 안티앨리어싱 설정도 적용됩니다.
- 장비는 공개 자료에 기반한 직접 제작 게임용 근사 모델입니다. 차종 간에 공용 차체 및 실내 구조를 사용합니다. 군용은 K151, K153, K311A1, K511, K312, K808, K21, K2, K1 계열 공병차량과 KUH-1을 참고했습니다. 수송과 이동이 목적입니다. 탑재 무장 운용, 실차 정비나 내부 장비의 재현은 포함하지 않습니다. 선박과 드론은 용도별 모델입니다. 소리는 Web Audio로 합성했습니다. 실제 엔진 녹음, 실차별 운전 특성과 승하차 전신 모션의 정확도는 검증되지 않았습니다.
- 서버는 목표 40Hz로 이동, 충돌, 체력, 탄약, 장비, 안전지대와 결과를 관리하며 목표 20Hz로 상태를 전송합니다. 봇은 보급품과 문을 탐색하고 엄폐물을 우회하지만 복잡한 실내에서 막힐 수 있습니다. 음성 채팅, 영구 계정, 다중 서버 간 매칭, 상용 부정행위 방지 시스템은 없습니다. 가상 CPU 그래픽 환경에서 기능을 검사했으며 일반 사용자 PC의 프레임률을 보장하지 않습니다.

## 개발 및 배포

Git 소스에서는 Node.js 22 이상으로 `npm ci`, `npm start`를 순서대로 실행합니다. 포트를 바꾸려면 PORT 환경 변수를 지정합니다. 배포본을 다시 만들려면 Python 3에서 `python release.py`를 실행합니다. Git에 등록된 파일과 설치된 실행 의존성을 ZIP에 넣습니다.

`worker.js`는 선택 사항인 Cloudflare Worker 모듈입니다. GAME_ORIGIN에 WebSocket을 지원하는 단일 Node 서버의 전용 HTTPS 원본 주소를 지정합니다. Worker 주소와 원본 주소는 달라야 합니다. HTTP 요청과 WebSocket 업그레이드를 동일한 원본으로 전달합니다. 방 상태는 Node 프로세스가 보유합니다. 인증 쿠키를 전달하지 않으므로 소유자 전용 클라우드 미리보기를 원본으로 사용할 수 없습니다. 업스트림 전달은 모의 요청으로 검사했습니다. 실제 Cloudflare 배포나 외부 접속 성능은 검증하지 않았습니다.

`npm test`는 별도 서버와 실제 지도 파일로 방·재접속·전투·아이템·드론·승차·페리·충돌·경기 결과 등을 검사합니다. 테스트 서버의 기본 포트는 39234입니다. Chromium을 설치한 뒤 CHROME과 GAME_URL 환경 변수를 설정하면 실행 중인 게임에 대해 `npm run test:browser`, `node tests/field-browser.cjs`를 실행할 수 있습니다. SINGLE_FRAME=1은 대전 입력 테스트에서 첫 HUD 프레임 이후 렌더링을 제한합니다. 필드 테스트는 실제 네트워크를 유지하면서 필요한 프레임을 그립니다. FLEET=1로 실행하면 별도 장비 렌더링 검사와 모델 모음 이미지를 생성합니다. PORTRAIT=1은 캐릭터 네 자세를 렌더링합니다. DETAIL=1은 자유 탐험에서 배낭 장착, 앉기, 운전석 4종과 성산 이동을 확인합니다. CAPTURES로 이미지 저장 폴더를 지정합니다.

## Data and licensing

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) © under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), via [Geofabrik South Korea](https://download.geofabrik.de/asia/south-korea.html). Derived vector, land and coastline-adjusted data are included under ODbL. The Python scripts provide the extraction and conversion logic. The game map is a produced work.
- [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) via [N33E126](https://elevation-tiles-prod.s3.amazonaws.com/skadi/N33/N33E126.hgt.gz), from the Mapzen terrain project, including NASA SRTM. See [source attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- [Poly Haven](https://polyhaven.com/license) CC0 materials are aerial_grass_rock, grass_ground, coast_sand_01, asphalt_02, forest_ground_04, concrete_wall_004 and dark_rock. Panoramas are kloofendal_48d_partly_cloudy_puresky and qwantani_sunset_puresky. They supply lighting imagery and materials, not geolocation. The cover, vegetation, façade, uniform, pack, seat, wheel and control panel textures were generated for this project. The 3D character uses custom profiled meshes and procedural animation. Sound effects are synthesized using Web Audio.
- Three.js and ws use MIT. Lucide icons use ISC with MIT portions. Anton, Barlow Condensed and IBM Plex Mono are distributed via Fontsource with their font licenses. Dependency notices are included by npm.

Rebuilding the bundled map is optional. Use Python with NumPy, SciPy, Pillow and osmium. Supply the downloaded height file and South Korea OpenStreetMap extract in this order. Running the scripts rewrites the data files. Different dates produce different results.

```sh
python geography.py N33E126.hgt.gz south-korea.osm.pbf
python coast.py south-korea.osm.pbf N33E126.hgt.gz
```


- Contains modified Copernicus Sentinel data (2024). [Sentinel-2 L2A COGs](https://registry.opendata.aws/sentinel-2-l2a-cogs/), true colour TCI, 2024-05-16, S2A tiles 52SBB, 52SBC, 52SCB and 52SCC. Reprojected, mosaicked, cropped and compressed.
- [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). N33E126 resampled and remapped into terrain material classes, with OSM features taking precedence.
- Vehicle references include [Kia K5](https://www.kia.com/kr/vehicles/k5/specification), [Sportage](https://www.kia.com/kr/vehicles/sportage/specification), [Sorento](https://www.kia.com/kr/vehicles/sorento/specification), [Carnival](https://www.kia.com/kr/vehicles/carnival/specification), [Avante](https://en.wikipedia.org/wiki/Hyundai_Avante) and [Grandeur](https://en.wikipedia.org/wiki/Hyundai_Grandeur). Some references, including Renault Korea model pages, were unavailable for full dimensional checks.
- Equipment reference articles include [KLTV](https://en.wikipedia.org/wiki/Kia_KLTV), [KM450](https://en.wikipedia.org/wiki/Kia_KM450), [KM250](https://en.wikipedia.org/wiki/Kia_KM250), [K808](https://en.wikipedia.org/wiki/K808_White_Tiger), [K21](https://en.wikipedia.org/wiki/K21), [K2](https://en.wikipedia.org/wiki/K2_Black_Panther), [K1 family](https://en.wikipedia.org/wiki/K1_88-Tank), [Surion](https://en.wikipedia.org/wiki/KAI_KUH-1_Surion), [Inspire](https://en.wikipedia.org/wiki/DJI_Inspire) and [Matrice 350 RTK](https://enterprise.dji.com/matrice-350-rtk/specs). The [game category reference](https://www.pubg.com/en/game-info/weapons) supplies genre context. All game balance values are independent.

For the extra map layers use GDAL, the four TCI files above and the WorldCover map file.

```sh
gdal_translate -q -of PNG -projwin 126.08 33.6 126.98666666667 33.1377777778 -outsize 6528 3328 -r mode wc.tif cover.png
python enrich.py cover.png south-korea.osm.pbf
gdalwarp -overwrite -q -t_srs EPSG:4326 -te 126.08 33.137777778 126.9866666667 33.6 -ts 6528 3328 -srcnodata 0 -r bilinear S2A_52S*_20240516_0_L2A.tif mosaic.tif
gdal_translate -q -of JPEG -co QUALITY=91 mosaic.tif public/satellite.jpg
```
