# goeast29.github.io

서동진 선생님의 수업 기록과 자료: https://goeast29.github.io/

수업 자료 파일은 [goeast29/class](https://github.com/goeast29/class)에 있습니다.

고친 뒤 배포하기 전에 `python tools/stamp.py`를 실행합니다. 브라우저에 남은 예전 파일이 새 화면에 섞이지 않게 합니다.

아이콘은 두 가지입니다. 이 사이트는 `assets/icons/`의 go 아이콘을 쓰고, 아이콘을 따로 정하지 않은 페이지(수업 자료)에는 `favicon.ico`와 `apple-touch-icon.png`의 해돋이 아이콘이 저절로 나옵니다.

자료를 새로 올릴 때(썸네일과 카카오톡 미리보기는 따로 부탁하지 않아도 언제나 함께 넣어 배포합니다):

- `library.html`에서 `data-kind`로 탭을 정합니다: `lesson`(수업 자료), `play`(교실 놀이), `tool`(선생님 도구).
- `library.html`에 `data-date`와 `<time>`으로 올린 날짜를 적습니다. 새 자료 표시(14일)와 QR코드 단추는 저절로 생깁니다.
- `assets/thumbs/`에 1280x720 WebP 썸네일을 넣습니다. 자료의 실제 화면으로 만듭니다.
- `assets/og/`에 1200x630 JPG를 넣고, 자료의 html에 `og:` 태그를 적습니다. 카카오톡 링크 미리보기에 쓰입니다.
- `sitemap.xml`에 주소를 더합니다.

SUIT 글꼴(`assets/fonts/`, OFL)과 QR코드 부품(`assets/vendor/`, MIT)은 사이트 안에 둡니다.

글꼴은 `tools/font.py`가 여러 파일로 나눕니다. 사이트에 쓰인 글자는 첫 파일에 모여 있고, 나머지는 필요할 때만 받습니다. 새 글을 많이 넣으면 다시 실행합니다. 실행하지 않아도 글자는 바르게 나옵니다.

수업 안내는 `library.html` 아래쪽의 `<dialog class="guide">`에 적고, 자료에 `data-guide="그 id"`를 답니다.

유튜브 최신 영상은 깃허브가 하루 한 번 `tools/videos.py`로 바꿉니다. 저장소에 저절로 올라온 커밋이 있을 수 있으니 고치기 전에 `git pull`을 먼저 합니다.
