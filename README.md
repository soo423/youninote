# YOUNINOTE · 악곡 상세

YOUNINOTE는 개인이 만든 비공식 팬 프로젝트입니다. SEGA가 제작하거나 운영하는 서비스가 아닙니다. CHUNITHM 및 관련 상표와 콘텐츠의 권리는 각 권리자에게 있습니다.

CHUNITHM 곡을 고르고 난이도를 고르면, 노트 하나의 J-Critical, Justice, Attack 점수를 보여 주는 정적 웹입니다. 

베타 버전입니다.

## 사용 방법

실제 데이터가 준비된 환경에서는 `index.html`을 브라우저에서 엽니다. 별도 서버는 필요 없습니다.

공개 소스에는 가상 연습곡만 포함합니다. 처음 내려받은 사본에서 다음 명령을 PowerShell로 실행하면 예시 파일을 준비할 수 있습니다. 기존 파일이 하나라도 있으면 복사를 중단합니다.

```powershell
$files = Get-ChildItem -LiteralPath .\data\example -Filter *.js -File
if ($files | Where-Object { Test-Path -LiteralPath (Join-Path .\data $_.Name) }) {
    throw "기존 데이터가 있습니다. 새 사본에서 실행하세요."
}
Copy-Item -LiteralPath $files.FullName -Destination .\data
```

이후 `index.html`을 열고 악곡 검색에서 ‘연습곡 A’를 선택합니다. MASTER의 총 노트는 2,000개이며 J-CRITICAL은 505점입니다. ‘삭제곡만’을 고르면 ‘연습곡 B’가 나옵니다. 예시에는 실제 자켓 및 개별 영상 링크가 없습니다.

## 점수

노트 하나의 기본 점수는 `1,000,000 / 총 노트 수`입니다. 모든 노트를 J-CRITICAL로 판정받으면 총점은 1,010,000점입니다.

- J-Critical: 기본 점수의 101%
- Justice: 기본 점수의 100%
- Attack: 기본 점수의 50%

Miss는 0점입니다. 감점은 반올림 전 J-Critical 점수와의 차이입니다. 노트 종류와 상관없이 점수는 같습니다. 화면에는 소수점 둘째 자리까지 반올림해 표시합니다.

총 노트 수가 없으면 점수를 계산하지 않습니다. 종류별 합계가 총 노트 수와 다르면 구성 그래프와 비율을 숨기고, 점수는 제공된 총 노트 수로 계산합니다.

## Cloudflare Pages 배포 준비

실제 데이터 파일 3개가 있는 로컬 프로젝트 루트에서 Node.js 22 이상으로 `node prepare-pages.mjs`를 실행합니다. 검사 결과를 확인하고 생성된 `dist/` 폴더만 업로드합니다. 변경 후에는 같은 명령으로 다시 생성하세요. 배포 폴더에 예상하지 못한 파일이 있으면 검사를 중단합니다.

실제 데이터와 배포 폴더는 Git에서 제외합니다. Git 연동만으로는 실데이터가 제공되지 않습니다. 정적 배포 시 브라우저로 전송되는 악곡과 링크 데이터는 공개되므로 배포 전에 [외부 자료 사용 조건](THIRD_PARTY_NOTICES.md)을 확인하세요.

## 데이터

로컬 실데이터는 [OTOGE DB](https://github.com/zvuc/otoge-db)의 일본판 자료를 가공한 정적 파일입니다. 자동 갱신되지 않습니다. 출처와 사용 범위는 [외부 자료 및 라이선스](THIRD_PARTY_NOTICES.md)에 정리되어 있으므로 확인이 필요한 경우 링크를 클릭하여 주시기 바랍니다.


## 삭제곡 분류

악곡 검색에서 수록곡만, 삭제곡 포함, 삭제곡만을 선택할 수 있습니다. 기본값은 수록곡만입니다.

- [채보 보관소 삭제곡 목록](https://sdvx.in/chunithm/_/json/songs_del.json)과 [OTOGE DB 삭제 기록](https://github.com/zvuc/otoge-db/blob/main/chunithm/data/music-ex-deleted.json)을 대조했습니다. 기존 목록과 중복되는 곡은 삭제곡으로 한 번만 집계합니다.
- 일본판 OTOGE DB와 대조해 현재 목록에서 빠진 WORLD'S END 채보도 삭제곡에 포함했습니다. 삭제일과 이전 버전이 확인되지 않은 경우 해당 값을 비워 둡니다. 버전 정보가 없는 곡은 버전별 필터에서 제외됩니다.
