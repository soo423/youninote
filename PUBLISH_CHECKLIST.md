# GitHub 공개 전 체크리스트

소스 코드와 가상 연습곡을 공개하는 경우를 기준으로 합니다. 실제 데이터 공개와 사이트 배포는 별도로 확인합니다.

## 1. 공개 범위와 권리

- [x] README에 비공식 팬 프로젝트임을 표시하고 자료 출처를 정리했다.
- [x] 글꼴 3종의 고지 파일과 페이지 번호 예제의 MIT 전문을 포함했다.
- [x] 로컬 데이터와 IDE 설정을 제외하고 가상 연습곡을 준비했다.
- [ ] 직접 작성한 코드의 공개 라이선스를 결정하고 적용 범위를 적는다. 외부 자료에는 각 자료의 조건을 유지한다.
- [ ] 참고 프로젝트에서 가져온 스타일과 코드의 공개 권한을 확인한다.
- [ ] 실제 데이터를 포함하려면 [외부 자료 목록](THIRD_PARTY_NOTICES.md)의 출처별로 공개 저장소 재배포와 웹 제공 범위를 각각 확인한다. 근거 URL, 확인일, 허가 범위를 기록한다.

## 2. 커밋 직전

영상과 채보 바로 가기는 선택 사항입니다. 로컬에서는 `data/local-links.js`의 `window.CHUNI_LINKS`를 사용합니다. 배포 시에는 웹 제공이 허용된 링크만 Cloudflare Pages의 KV 바인딩 `CHART_LINKS`에 넣습니다. 키는 `links`이고 값은 `data/local-links.json` 형식의 JSON입니다. 예를 들어 `{"100":{"id":"01001","viewer":["mst"],"videos":{"mst":"abcdefghijk"}}}`에서 100은 SEGA 곡 ID입니다. KV에 없는 곡은 Worker가 sdvx.in 목록과 곡명, 난이도를 대조합니다. 연결할 수 없으면 채널 검색과 보관소 목록을 표시합니다. 두 로컬 파일 모두 Git과 빌드 결과에서 제외합니다.

Git 저장소에서 공개할 파일을 스테이징한 뒤 다음 명령으로 확인한다.

```powershell
git status --short --ignored
git diff --cached --name-only
git diff --cached --check
git ls-files -- .idea .env data
git log --all --oneline -- data/songs.js data/songs-intl.js data/removed.js data/chart-links.js .idea .env
```

- [ ] 추적되는 `data/` 파일이 `data/example/`의 가상 자료뿐인지 확인한다. 로컬 데이터와 `.idea/`는 추적 목록에 없어야 한다.
- [ ] 변경 내용과 이전 커밋에서 비밀번호, 토큰, 쿠키, 개인 경로, 플레이 기록, 실제 데이터가 노출되지 않는지 확인한다. 이미 추적한 파일과 과거 커밋에는 `.gitignore`가 소급 적용되지 않는다.
- [ ] 새 사본에서 [실행 절차](README.md)에 따라 빌드 후 악곡 검색, 필터, 즐겨찾기, 점수 계산을 확인한다.

## 3. Cloudflare Pages

- [ ] Git 연동에서 빌드한 `dist`에 `_worker.js`가 있고 기존 `data/` 사본이 없는지 확인한다.
- [ ] 미리보기 주소에서 `/api/catalog`가 악곡 목록과 채보 정보를 반환하는지 확인한다.
- [ ] 외부 자켓 표시 및 가공 데이터 제공 조건을 확인한다.
