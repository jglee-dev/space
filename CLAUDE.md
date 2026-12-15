# space — 구현 규약

3D 우주 뷰어(항성계 → 우리은하 → 국부은하군). 구조·도구는 gasp-web-front 와 맞춘다.

## 스택
Next.js 16.4 (App Router) · React 19 · TypeScript · three / @react-three/fiber · drei · SCSS · pnpm · **Node 22.23.4**(.nvmrc).

## 명령
```
source ~/.nvm/nvm.sh && nvm use
pnpm install
pnpm dev        # http://localhost:3000 (다른 앱이 쓰면 -p 3100)
pnpm lint
pnpm build
```

## 구조
- 라우트는 `src/app/[locale]/` — `/[locale]`(태양계 이웃·항성계, `?system`·`target`·`view`), `/local-group`, `/galaxies/[galaxy]`, `/superclusters/[region]`, `/universe`. `[locale]/layout.tsx` 가 탐색기를 한 번 마운트하고 page 는 메타데이터만. 경로 문자열은 `components/utils/paths.ts` 에서만 만든다. 로케일 없는 주소는 `src/proxy.ts` 가 로케일 경로로 보낸다.
- 다국어는 `src/i18n/` — `ko.json`·`en.json` 키를 같게 유지. 데이터 문구는 `message(key)`(CatalogText), 화면은 `useLanguage()` 의 `t`·`catalogText`.
- 천체 데이터 단일 소스: `src/constants/space/` — 순수 값만(three 등 렌더링 의존성·렌더링 계산 금지, 공용 계산은 `components/utils/`. 논문의 궤도 요소·물리량을 카탈로그 타입으로 바꾸는 파일 안의 작은 헬퍼는 허용). 포함 관계: **항성계·은하 속 천체 ⊂ 은하 ⊂ 국부은하군·은하군 ⊂ 초은하단 ⊂ 관측 가능한 우주**.
  - `types.ts` — 모든 데이터 타입. `units.ts` — 단위·물리 상수와 환산(`KM_PER_KPC`, `LIGHT_YEARS_PER_KPC`, `KPC_PER_MLY`, `EARTH_RADIUS_KM`, `SOLAR_TEMPERATURE_K` 등, 파일마다 다시 정의하지 않는다).
  - `star-systems/<계>/` — `star-systems/index.ts` 의 `systems` 에 등록, **첫 항목이 기본 계**. 통과 관측 모형만 있는 적색왜성 계(LHS 1140·Gliese 12)는 `star-systems/nearby-exoplanets.ts` 에서 `redDwarf`·`transitPlanet` 헬퍼로 함께 정의한다. `bodies` 는 **부모가 자식보다 먼저**, `validate` 가 순서·parent·orbit(탐사선은 trajectory) 누락을 검사. 다른 은하의 계는 `galaxyId`.
  - `featured-objects/` — 종류별 파일(nebulae·stellar-outflows·stars·star-clusters·compact-objects), 순서는 `index.ts`. 은하 속 성운·잔해·블랙홀(`galaxyId` 없으면 우리은하, 확대해 들어가는 하위 천체는 `parentObjectId`).
  - `galaxies/` — 은하 정의 파일(한 파일에 여러 은하도 둔다, 등록용 index 없음). `/galaxies/[id]` 경로가 열리는 전체 목록 `galaxies` 는 `constants/space/index.ts` 가 `local-group.ts`·`nearbyShowcase`·`galaxy-associations.ts` 구성원을 합쳐 만든다 — **새 은하는 이 셋 중 하나에 넣어야 경로·마커가 생긴다**. `milky-way.ts` 만 `HostGalaxy`(기준 항성계 `systemId`, 이웃 지도, 은하 중심).
  - `local-group.ts` — 국부은하군 소속 은하(첫 항목이 기준 은하, `dwarfs` 는 왜소은하. V 대역 자료는 `local-group-photometry.ts`에 둔다). `galaxy-associations.ts` — 초은하단 지도 위 은하군·은하단(`mapRegionId`). `superclusters.ts` — **안쪽 → 바깥 순서**(줌 전환이 배열 위치를 따른다, id 로 분기하지 않는다). `observable-universe.ts` — 원거리 천체. 은하단 관측 표본은 `constants/space/` 의 `*-survey.ts`(pandora·bullet·macs-j0416)·`bullet-webb-sources.ts`, 노르마 은하단 표본은 `galaxies/norma-survey.ts`.
  - 바깥에서는 `index.ts` 로만 가져온다(`units` 제외). 계층 간 id 참조·중복 id·문구 키·검색 경로·`/textures`·`/models` 파일 존재·궤도 요소(0 ≤ e < 1)·항성계 지도 배치·이름과 별칭으로 검색되는지는 `components/utils/validate-catalog.ts` 가 빌드 시(`[locale]/layout.tsx` 의 generateStaticParams) 검사한다 — 데이터 폴더는 components 를 import 하지 않는다.
  - 대상마다 다른 UI 문구·형태는 데이터에 둔다(`overviewLabel`, `wideOverview.label`, `outerRegion`, `summary`, `title`, `notes`, `diskTilt`, `embeddedCluster` 등). 모델 형태도 필드로: 은하 `structure`·`ramPressureTail`·`diskObservation.blendProcedural`, 은하 속 천체 `clusterModel`·`stellarWind`·`thermalSurface`·`accretionDisk`·`modelCameraDistance`, 천체 `stellar.prominences`·`surfaceEffect`·`surfaceMap.hidden`·`silhouette`·`rockySurface`, 항성계 `home`·`protoplanetaryDisk`(AU 단위의 먼지 고리)·`observation`(출처와 크기를 포함한 관측 이미지)·`events`(날짜로 건너뛰는 일식·월식·충, 시각순 UTC — `star-systems/solar-system/events.ts`), 천체 `trajectory`(궤도 대신 JPL Horizons 비행 경로 표본을 보간하는 탐사선 경로, `kind: 'spacecraft'`, 표본은 `star-systems/solar-system/trajectories.ts`)·`shapeModelExposure`(관측 GLB의 표시 밝기)·`shapeModelPointing`(3D 모형의 축을 늘 겨눌 천체, 예: JWST 차양막 → 태양, 탐사선 안테나 → 지구). 탐사선(`kind: 'spacecraft'`)은 자전 주기를 보이지 않고, 모형이 준비되기 전에는 그리지 않으며, 위성계 표시 배율을 키우지 않는다(허블처럼 모행성에 파묻히면 자기 배율로 꺼낸다), 초은하단 `flowModel`·`flowAnchors`, 원거리 은하 `observationModel`(관측 영상·볼륨 `shape`·설명 `note`). 우주론 거리 출처도 데이터에(`observableUniverse.cosmologySource`).
- 렌더링은 `src/components/` — 천체·계·은하 id 로 분기하지 않고 데이터 필드만 읽는다. 특정 대상 전용 처리가 필요하면 필드를 추가.
  - `explorer/` 탐색기 — `explorer.tsx` 가 상태·화면 사이 이동을 맡아 조립하고, `view-state.ts`(URL → 지금 화면 계산·주소 기록), `scene-loaders.tsx`(장면 dynamic import), `hooks.ts`(정보 패널·재생·축척 막대), `explorer-header.tsx`(찾기·내비게이션), `playback-bar.tsx`(+ `simulation-clock.tsx` 서버 시각·시뮬레이션 시각·날짜 이동, `light-travel.tsx` 빛 이동, `tour.tsx` 둘러보기), `details-panel.tsx` 로 나눈다. 시뮬레이션 시계는 서버 시각(`/api/time`)에서 0일로 출발하고, 계 장면은 `epochDays`(J2000 기준 날수)를 더해 궤도를 지금 날짜에 맞춘다. 속도는 부호가 방향(음수는 역재생), `?date=` 는 그 순간으로 건너뛴다. `details.tsx` 정보 패널·툴팁 내용(`size-comparison.tsx` 크기 비교, `sky-events.tsx` 천문 현상 목록), `language-select.tsx`.
  - 지도에서 같은 영역에 속한 천체를 검색해 상세를 열 때 이전 주소의 `focus`를 갱신한다. 뒤로 가면 지도는 해당 천체를 중심에 두고 라벨에 우선순위를 준다.
  - 상위 천체가 있는 항목도 자체 상세 장면이 열리며, 상세 패널의 연결이나 확대 후 축소로 상위 천체에 돌아갈 수 있다.
  - 우리은하 지도는 항성계 위치에 카탈로그의 항성·주요 행성으로 구성한 3D 미리보기를 표시한다. 전체 은하 축척에서는 대표 항성계만, 확대하면 인근 항성계도 렌더링한다. 모형 크기와 내부 배치는 식별용이다.
  - 우리은하 지도는 화면에서 태양 주변 항성계가 한곳에 모이면 개수를 하나로 묶고, 누르면 이웃 영역을 프레이밍하고 묶인 항성계 목록을 연다. 항성계 탐색 패널은 카탈로그의 3차원 위치로 거리순 목록을 계산하고 태양계와 항성·행성 수 및 궤도 반장축을 공통 AU 축에서 비교한다. 거리 대상을 고르면 지도에 거리선을 표시하고 두 항성계의 위치 출처를 확인할 수 있다. 비교 차트와 목록에서 행성을 선택하면 반장축과 카탈로그 출처를 보고 해당 행성 상세로 이동할 수 있다.
  - 모바일 지도 프레임 실측은 `MEASURE_GALAXY=1 PLAYWRIGHT_CHANNEL=chrome pnpm exec playwright test e2e/galaxy-navigation.spec.ts`로 실행한다. 라벨 켜짐·꺼짐 각 3회 rAF 간격과 라벨 배치 시간을 JSON으로 기록한다. 우리은하 URL에 `profileGalaxy=1`이 있으면 브라우저 Performance API에 `galaxy-label-layout` 시간을 기록한다.
  - 지도 라벨 표시 설정은 `explorer/celestial-labels.ts`의 컨텍스트를 사용한다. DOM 라벨과 WebGL 마커 레이어 모두 이 값을 따른다.
  - `scenes/` — WebGL 장면(`system`·`galaxy`·`neighborhood`·`local-group`·`featured-object`·`universe`), `ssr:false` 로만 로드. 새 장면은 Canvas 안에 `<KeyboardOrbitControls />`(방향키 회전·+/− 확대)를 두고 OrbitControls 에 `makeDefault` 를 준다. 줌 전환(onEnd)의 확대·축소 판정은 `utils/zoom.ts` 의 `zoomedIn`·`zoomedOut` 으로 한다(회전만 해도 생기는 부동소수 오차를 무시).
  - 관측 가능한 우주 지도는 관측 위치에 천체 유형별 입체 모형을 표시하고 화면 크기에 따라 표시량을 조절한다.
  - 원거리 지도와 국부은하군 지도는 모형의 클릭 후보를 모아 겹친 천체 선택 목록을 연다. 작은 모형은 강착원반·성단의 볼륨 샘플 수를 낮추거나 단순 광도 분포로 그린다.
  - 혜성은 `cometActivity`의 태양 거리 범위에 따라 코마와 반태양 방향의 꼬리를 표시한다. 근일점과 원일점 이동은 현재 모형 공전 주기에서 계산한다. `Body.observation`은 천체 상세에 관측 영상이나 스펙트럼을 연결하며, 스펙트럼의 관측 특징은 파장과 그림 좌표를 가진다.
  - 원반이 있는 항성계는 원반 고리 모형과 관측 영상을 나란히 제공한다. 디디모스·디모르포스의 형상 GLB는 NASA PDS의 DART 파생 OBJ(v003·v004)에서 축을 변환한 것이다.
  - 관측 영상이 지정된 펄서 상세는 중심 광원과 관측 기반 입자 바람 볼륨을 사용한다.
  - 관측 사진이 있는 성운·잔해 및 원거리 볼륨 상세 패널은 사진과 회전 가능한 모형을 비교하고 `ObservationViewReset`으로 관측 기준 구도를 복원할 수 있다. 제트의 비교 사진은 `accretionDisk.jet.observation` 에 출처와 함께 둔다. EHT 비교는 기존 관측 텍스처를 쓰고 모형 기본 구도를 복원한다. 관측 원반은 항성계의 `initialView`와 개요 거리로 복원한다.
  - 관측 사진의 구조 표시에는 왼쪽 위 기준 정규화 좌표를 사용한다. 게성운은 `observationImage.annotations` 주위의 텍스처 좌표에서 필라멘트를 강조한다. 총알은하단은 `comparisonImage`의 합성 영상에서 가스·질량 레이어를 전환하고 NIRCam 장면과 같은 이미지 좌표 변환으로 분포를 배치한다. 관측 볼륨, 총알은하단, 원시행성계 원반은 세로 화면에서 관측 방향을 유지하고 시야각을 넓혀 관측 영역의 좌우 잘림을 줄인다.
  - 상호작용 은하 쌍은 뒤틀린 원반과 타원 동반은하를 다른 밀도 분포로 그린다. 별 형성 영역은 먼지 공동 또는 구름 속 광원으로 모형화하며, 관측 기반 상호작용 은하와 별 형성 영역은 사진 신호를 모형 좌표계의 밀도와 색에 적용해 회전해도 같은 구조가 이어진다. 성운과 잔해에서 사진의 세부 무늬는 관측면에서 멀어질수록 부드럽게 하고, 외곽은 자연스럽게 감쇠시킨다. N79의 3D 모형에 쓰는 사진 신호는 회절 방향을 따라 완화하며, 비교 패널에는 원본 관측 구도를 표시한다.
  - 입자 고리·제트와 충돌 고리의 비교 표시는 같은 볼륨 셰이더에서 대응 구조의 밀도와 색을 강조한다.
  - 분광 관측 표본이 있는 은하단 지도는 시야 안에 중심부터 가까운 순서로 배치하고 확대 단계에 따라 최대 12·40·96개를 렌더링한다. 전체 목록은 정보 패널과 검색에서 제공한다.
  - 초은하단과 소속 은하군 지도는 `GalaxyPreview` 볼륨을 재사용한다. 은하단 미리보기는 카탈로그의 대표 구성원 일부로 만든다.
  - `three/` — 장면들이 공유하는 three 부품. `utils/` — 궤도·줌·거리 축척·좌표·우주론 거리·포맷·경로·seeded 난수(`random.ts`)·카탈로그 검증.
- 스타일은 `*.module.scss`, 공용 토큰은 `src/styles/_variables.scss`(모든 scss 에 자동 @use).
- 포맷은 Prettier(`printWidth 200`, singleQuote).

## 작업 체크리스트

### 천체 추가
- [ ] 종류에 맞는 `src/constants/space/` 파일에 등록하고, 경로 id 가 기존 값과 겹치지 않는지 확인
- [ ] 좌표·거리·적색편이·출처 URL 은 원문(SIMBAD·NASA·논문)에서 직접 확인(그럴듯한 오값이 섞인다)
- [ ] `ko.json`·`en.json` 에 같은 키로 이름·설명, 통용 별칭은 `aliases`
- [ ] 새 은하는 `local-group.ts`·`nearbyShowcase`·`galaxy-associations.ts`(은하군·은하단) 중 하나에 넣어야 경로가 생긴다. 은하 속 하위 천체면 `galaxyId`·`parentObjectId`. 새 항성계는 우리은하면 `neighborhood`, 다른 은하면 `galaxyMarkerKpc` 로 지도에 놓는다
- [ ] 3D 모형(`shapeModel`)은 GLB, 내장 텍스처는 WebP(EXT_texture_webp). Draco 압축도 되며 디코더는 `public/draco/`(three 의 `examples/jsm/libs/draco/gltf` 사본, three 를 올리면 함께 갱신)
- [ ] 내려받은 천체 이미지와 텍스처는 WebP로 인코딩해 정해진 폴더에 저장한다(`cwebp -q 82` 항성계, `-q 85` 관측 이미지). 파일이 원본보다 작은지 확인한다(데이터의 `/textures`·`/models` 경로는 빌드가 실제 파일과 대조)
- [ ] 지구 및 지구 인근의 망원경으로 촬영한 외계 천체 이미지는 촬영 장비 위치에서 본 한 방향의 관측 자료로 다룬다. 원본의 관측 방향과 파장 정보를 가능한 범위에서 표시하고, 다른 시점의 3D 모형은 별도로 추정해 관측·추정 범위를 명시한다. 근접 탐사선 등 다른 위치에서 촬영한 자료에는 해당 촬영 출처와 시점을 적용한다.
- [ ] 대상 전용 모양·문구는 데이터 필드로 — 렌더러에서 id 로 분기하지 않는다(원거리 은하의 3D 볼륨은 `observationModel.shape` 로 고르고, 맞는 모형이 없으면 렌더러에 새 shape 를 추가)

### 기능 추가
- [ ] 경로 문자열은 `utils/paths.ts` 로만, 화면 문구는 ko/en 양쪽
- [ ] WebGL 장면은 `ssr:false` 로만 로드, 서버 코드(page·layout·validate-catalog)는 훅 있는 모듈을 import 하지 않는다
- [ ] 새 데이터 필드에 참조·형식 규칙이 있으면 `validate-catalog.ts` 에 검사 추가
- [ ] 브라우저에서 확인: 콘솔 WebGL 오류, 모바일(560px 이하), `prefers-reduced-motion`
- [ ] 새 필드·파일·규칙은 이 문서의 구조 설명에도 반영

### 마무리
- [ ] `pnpm lint && pnpm typecheck && pnpm format:check && pnpm build`(빌드가 카탈로그를 검증)
- [ ] 새 천체·기능마다 e2e 하나 추가(검색 → 열기 → 텍스처 로드). `e2e/fixtures.ts` 의 `test` 가 페이지 예외·WebGL 셰이더 오류를 자동으로 실패 처리한다
- [ ] `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` — CI 는 `@smoke` 태그 테스트(장면 종류마다 하나 이상과 라우팅 — 로케일 리다이렉트·404)만 돌리므로 전체는 푸시 전 로컬에서. 새 장면 종류를 만들면 대표 테스트에 `{ tag: '@smoke' }` 를 단다
- [ ] 데이터 추가와 렌더링 변경은 커밋을 나누고, 푸시 후 GitHub Actions CI 결과 확인
