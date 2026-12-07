> **0.1.55** · QQ 커뮤니티를 그룹 1058101982로 변경하고 초대 링크를 업데이트했습니다. 비즈니스 문의 등 기존 Modelflare 웹 링크에서 이제 okinto.com이 열립니다. [한국어](./CHANGELOG_ko.md#0155---2026-12-07)

<h1 align="center">okinto 中转</h1>


<p align="center"><b>내 컴퓨터에서 실행하는 AI 봇 팀. 어떤 모델이든, 사용한 만큼만.</b></p>

<p align="center">
  <a href="https://bot.okinto.com/ko/">웹사이트</a> |
  <a href="https://github.com/wmn1525/AnyModelBot/releases">다운로드</a> |
  <a href="./README.md">简体中文</a> |
[简体中文](./README.md) | [繁體中文（台灣）](./README_zh-TW.md) | [English](./README_en.md) | [日本語](./README_ja.md) | **한국어** | [Русский](./README_ru.md) | [Español](./README_es.md) | [Português (Brasil)](./README_pt.md) | [Türkçe](./README_tr.md)
  <a href="./README_en.md">English</a> |
  <a href="./README_ja.md">日本語</a> |
  한국어 |
  <a href="./README_ru.md">Русский</a> |
  <a href="./README_es.md">Espa?ol</a> |
  <a href="./README_pt.md">Portugu?s (Brasil)</a> |
  <a href="https://api.okinto.com">okinto 中转</a> |
  <a href="https://api.okinto.com/pricing">요금</a> |
  <a href="./docs/development_ko.md">개발</a> |
  <a href="https://github.com/wmn1525/AnyModelBot/issues">의견 보내기</a>
</p>

<div align="center">

[![릴리스][release-shield]][releases-link]
[![다운로드][downloads-shield]][releases-link]
[![스타][stars-shield]][stars-link]
[![라이선스][license-shield]][license-link]
[![CI][ci-shield]][ci-link]

[![플랫폼][platform-shield]][releases-link]
[![요금][pricing-shield]][pricing-link]
[![okinto 中转][okinto-shield]][okinto-link]

[![Discord][discord-shield]][discord-link]
[![Telegram][telegram-shield]][telegram-link]

</div>

# 🤖 okinto 中转

okinto 中转은 Windows, macOS, Linux에서 실행하는 로컬 우선 AI 에이전트 앱입니다. 봇마다 역할, 기본 모델, 작업 공간, 기억을 따로 갖습니다. 앱에서 대화하거나 WeChat, Feishu, Telegram, Slack, Discord에서 불러 보세요. 파일 읽기와 쓰기, 명령 실행, 데스크톱 조작을 맡길 수 있으며 작업 공간을 벗어날 때는 승인을 요청합니다.

대화, 기억, 파일, API 키는 내 기기에 저장됩니다. 모델은 [okinto 中转](https://api.okinto.com)(하나의 계정으로 원하는 모델을 사용하고 토큰 단위로 결제)를 통해 쓰거나, 내 공식 API 키로 OpenAI, Anthropic, Google 등에 직접 연결해 쓸 수 있습니다. okinto 中转 자체에는 구독료가 없습니다.

xAI의 Grok Bot, OpenAI의 dots, Anthropic의 Claude Duet처럼 백그라운드에서 일하고 사용자의 결정이 필요할 때 찾아오는 상시 작동 개인 AI 에이전트입니다. okinto 中转은 MIT 오픈 소스이며 내 컴퓨터나 서버에서 실행하고, GPT·Claude·Gemini·Grok 등 다양한 모델을 사용하며, 특정 업체의 구독 없이 사용량에 따라 결제한다는 점이 다릅니다([전체 비교](#-okinto-中转과-grok-bot-openai-dots-claude-duet-비교)).

별도 설정 없이 Super Agent로 사용할 수 있습니다. 백그라운드 작업, 예약 규칙, ‘내 확인 필요’ 기능이 기본 제공됩니다. 설계는 DeepSeek의 [super-agent 프로토타입](https://github.com/deepseek-ai/dsh-superagent-prototype)에서 영감을 받았으며 에이전트는 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)로 실행합니다([자세한 소개, 중국어](./docs/blog/superagent.md)).

📥 [다운로드](#-다운로드-및-실행) · 🎨 [디자인](#-디자인) · 🌟 [기능](#-주요-기능) · 🆚 [비교](#-okinto-中转과-grok-bot-openai-dots-claude-duet-비교) · 🔐 [개인정보](#-작동-방식과-개인정보)

⭐ okinto 中转이 마음에 들면 저장소에 스타를 눌러 새 릴리스를 확인하세요.

---

**[okinto 中转](https://api.okinto.com)** 으로 모델을 이용할 수 있습니다. [콘솔](https://api.okinto.com)에서 계정을 등록하고 API 키를 만든 뒤 앱에 호환 API를 설정하세요. 지원 모델, 그룹, 가격과 사용량은 [가격표](https://api.okinto.com/pricing)와 계정 기록을 확인하세요.

API 주소: `https://api.okinto.com`. 설정 방법은 [API 문서](https://docs.newapi.pro)를 참고하세요. 공급자의 공식 API 키로 직접 연결할 수도 있습니다.

---

# 📥 다운로드 및 실행

플랫폼을 선택하세요. 각 릴리스 페이지에서 모든 설치 파일과 `SHA256SUMS` 파일을 제공합니다.

| 플랫폼 | 아키텍처 | 설치 파일 | |
| :--- | :--- | :--- | :--- |
| ![Windows][win-badge] | x64 | `okbot-<version>-win-x64.exe` | [다운로드][releases-link] |
| ![Windows][win-badge] | arm64 | `okbot-<version>-win-arm64.exe` | [다운로드][releases-link] |
| ![macOS][mac-badge] | Apple silicon | `okbot-<version>-mac-arm64.dmg` | [다운로드][releases-link] |
| ![macOS][mac-badge] | Intel | `okbot-<version>-mac-x64.dmg` | [다운로드][releases-link] |
| ![Linux][linux-badge] | x64 | `okbot-<version>-linux-x86_64.AppImage` | [다운로드][releases-link] |
| ![Linux][linux-badge] | arm64 | `okbot-<version>-linux-arm64.AppImage` | [다운로드][releases-link] |

**첫 실행.** 인터넷에서 받은 앱이라는 경고가 나타나면 Windows에서는 *추가 정보 → 실행*, macOS에서는 *시스템 설정 → 개인정보 보호 및 보안 → 확인 없이 열기*를 선택하세요. Linux에서는 AppImage에 실행 권한을 부여하고(`chmod +x`) 실행합니다. 창을 닫으면 okinto 中转이 트레이로 숨겨집니다. 종료하려면 트레이 메뉴나 설정을 사용하세요.

**다운로드 검증.**

```bash
sha256sum -c SHA256SUMS --ignore-missing
```

macOS에서는 `shasum -a 256 <file>`, Windows PowerShell에서는 `Get-FileHash <file>`을 사용하세요. 결과를 `SHA256SUMS`의 해당 줄과 비교합니다.

**NAS나 서버에서 Docker로 실행**(x64와 arm64 모두 지원하는 이미지)

```bash
git clone https://github.com/wmn1525/AnyModelBot.git
cd okbot
git submodule update --init --depth 1 vendor/magpie
docker build -t okbot .
docker run -d --name amb -p 3600:3600 -v amb-data:/data okbot
docker exec amb cat /data/ui-token   # 이후 http://<host>:3600/?token=<token> 열기
```

3600 포트를 인터넷에 직접 노출하지 마세요.

**소스에서 실행**

```bash
git clone https://github.com/wmn1525/AnyModelBot.git
cd okbot
npm install
npm run setup      # 내장 게이트웨이를 가져와 빌드
npm start          # http://127.0.0.1:3600/에서 로컬 콘솔 실행(처음에는 출력되는 토큰 포함 주소로 열기)
```

소스 빌드에는 Node.js 22.13 이상과 Go 1.26.8 이상이 필요합니다. Docker 이미지를 직접 빌드하려면 [개발 안내](./docs/development_ko.md)를 확인하세요.

# 🎨 디자인

화면 구성, 색상과 상호작용 규칙은 [디자인 라이브러리](./ui/design/README.md)를 참고하세요.

# 🌟 주요 기능

## 🤖 실제 작업을 해내는 봇

봇은 대화창 그 이상입니다. 역할, 기본 모델, 전용 작업 공간, 기억을 갖습니다.

- **필요한 만큼 봇을 만드세요.** 역할, 모델, 작업 공간, 아바타를 각각 설정할 수 있습니다.
- **봇 하나하나를 내가 정합니다.** 역할은 텍스트로 작성하며 템플릿은 출발점입니다. 여섯 아바타는 외형만 바꾸고 기능에는 영향을 주지 않습니다.
- **실제 파일 작업.** 파일을 읽고 쓰며 샌드박스에서 명령을 실행하고 결과 파일을 대화로 전달합니다.
- **봇별 세 가지 권한.** *읽기 전용*, *작업 공간 쓰기*(기본값: 봇 폴더 안에서만 쓰고, 작업 공간 밖에 쓸 때는 먼저 확인), *전체 접근*(샌드박스 없음, 폴더를 통째로 삭제하기 전에는 확인)을 선택합니다.
- **스킬: 설치, 가져오기, 직접 저장.** "앱과 스킬"의 스킬 라이브러리에서 고른 뒤 설치 문구나 GitHub 링크를 봇에게 보내고 카드에서 확인하면 설치됩니다. 「봇 설정 → 스킬」에서는 `SKILL.md`가 포함된 ZIP(패키지당 스킬 1개, 최대 20 MB)도 가져올 수 있습니다. 봇이 일을 제대로 해냈다면 "스킬로 저장"이라고 말하거나 `/skill`을 보내고 초안 카드를 확인하세요. "내 스킬"에 저장되어 여러 봇에서 쓰고, ZIP으로 내보내고, 예약 실행으로 설정할 수 있습니다. 변경 사항은 현재 작업이 끝난 뒤 적용됩니다. [스킬 사용 안내](./docs/skills_ko.md).
- **승인 카드로 확인.** 작업 공간 밖에 쓰는 작업은 멈추고 답변을 기다립니다.
- **다시 시작 후 안내.** 앱 종료나 충돌 당시 처리 중이던 메시지는 다음 실행 시 해당 대화에 표시됩니다. 직접 다시 보낼 수 있으며 앱이 임의로 재실행하지 않습니다.
- **그룹 대화.** 그룹을 만들고 봇을 여러 개 추가하세요. @로 지정한 봇이 답하고, 지정하지 않으면 마지막으로 답한 봇이 계속합니다. 봇도 다른 구성원을 @하여 작업을 넘길 수 있습니다. 각 봇의 모델, 작업 공간, 기억은 독립적이며 비용도 따로 추적합니다.
- **봇끼리 메시지 보내기.** 앱에서 봇에게 "B에게 맡겨"라고 하면 B가 자기 모델, 권한, 예산으로 백그라운드에서 일하고 답장하며, 처음 봇이 결과를 확인한 뒤 알려 줍니다. 승인이 필요하면 B 이름으로 같은 대화에서 묻고, 두 봇이 주고받은 내용은 언제든 볼 수 있습니다. Okinto 로그인과 두 봇 모두 Okinto 모델이 필요합니다.
- **대화 기록 검색.** 사이드바에서 기기에 저장된 모든 메시지를 검색하고 봇, 대화, 채널, 날짜로 필터링하여 원래 메시지로 이동할 수 있습니다. `Ctrl/Cmd+Shift+F`는 전체 검색, `Ctrl/Cmd+F`는 현재 대화 검색입니다. 검색에는 모델 호출이 없습니다. 입력하기 전에는 검색 대화상자에 최근 대화를 날짜별로 보여 줍니다.
- **작업 폴더와 ZIP.** 데스크톱 앱에서 입력창 위에서 폴더를 고르면 봇이 그 자리에서 파일을 읽고 수정합니다(작업 공간 권한에서는 이 폴더 안의 변경에 매번 승인이 필요 없음). ZIP을 대화에 끌어 놓으면 무엇을 할지 말한 뒤 안전하게 압축을 풉니다.
- **PDF, Word, Excel.** PDF, Word, Excel, PowerPoint 파일을 대화에 끌어 놓으면 봇이 안의 텍스트를 읽습니다. 결과를 Excel 표나 Word 문서로 만들어 줄 수도 있습니다. 이전 형식 .doc / .xls / .ppt와 스캔본은 읽을 수 없습니다.
- **이미지를 생성 참고 자료로 사용.** Okinto 로그인 후 1:1 채팅에서 이미지 참고 기능을 켜면 오른쪽 아래에서 선택한 모델이 이미지를 생성합니다. 이미지 생성 모델을 바로 고를 수도 있습니다. 전송 전에 모델 기능과 이미지 제한을 확인하며, 확인할 수 없으면 보내지 않습니다.
- **이미지를 생성 참고로.** Okinto에 로그인한 뒤 대화에 이미지를 넣고 「이미지 생성 참고로 사용」을 켜면, 오른쪽 아래에서 고른 모델이 그 이미지를 바탕으로 새 이미지를 만듭니다. 이미지 생성 모델을 골라 한 문장으로 생성할 수도 있습니다. 조건이 맞지 않으면 입력창 위에 이유가 표시됩니다.
- **이 컴퓨터에서 스킬 가져오기.** 데스크톱 앱이 Claude Code, Codex, Cursor 같은 도구가 이 컴퓨터에 설치한 스킬을 찾아, 확인한 뒤 내 스킬 라이브러리로 한 번에 가져옵니다. 라이브러리에는 스킬마다 한 벌만 있고, 켤지는 봇마다 정합니다.
- **수식과 다이어그램.** 답변의 LaTeX 수식, Mermaid 다이어그램, 코드 색상, 알림 상자, 각주를 바로 표시합니다. 수식은 원본을 복사하고 다이어그램은 확대할 수 있습니다.
- **슬래시 명령어.** `/model`, `/reset` 등을 앱과 모든 채팅 채널에서 사용할 수 있습니다. 채팅 채널에서는 `/bot`으로 다른 봇으로 전환합니다.

## 🧩 바로 쓰는 봇

페르소나를 직접 쓰지 않아도 「둘러보기」에 있는 준비된 봇을 바로 쓸 수 있습니다. 봇마다 전용 화면이 있으며, 열면 먼저 예시를 보여 주고 첫 메시지를 보낼 때 설치합니다.

공식 봇의 화면, 예시, 역할 지침과 스킬은 설치 파일에 포함되어 있어 처음 열거나 설치할 때 봇 패키지를 내려받지 않습니다. 업데이트는 앱 버전과 함께 배포되며 기존 프로젝트 데이터는 유지됩니다. 모델 호출과 온라인 조사에는 네트워크가 필요합니다. 모든 봇은 데스크톱 작업 공간으로, 왼쪽에 작업 목록, 오른쪽에 내용이 있습니다. ‘새로 만들기’는 안내형 양식으로 시작하고, 상단 바에서 전체 대화로 전환하며, 입력창에서 모델도 고를 수 있습니다.

- **기업 리서치:** 내 컴퓨터에서 기업을 실사하고 출처가 있는 브리핑과 PDF를 만듭니다.
- **PPT 마스터:** 문서나 주제를 편집 가능한 슬라이드로 만들고, 기존 발표 자료도 수정합니다.
- **영상 스튜디오:** 숏폼과 시리즈 드라마를 대본, 스토리보드부터 음성, 편집, 완성까지 만듭니다.
- **미국 주식 리서치:** 미국 상장사의 재무제표와 SEC 공시를 조사해 수치를 추적할 수 있는 보고서를 작성합니다.

자세한 내용은 [공식 사이트의 봇 페이지](https://api.okinto.com)를 참고하세요.

## ⏳ 백그라운드에서 일하고 필요할 때만 알립니다

- **백그라운드 작업.** 자료 조사, 보고서, 파일 정리처럼 오래 걸리는 일이나 ‘백그라운드에서 해 줘’라는 요청을 받으면 백그라운드 작업을 시작합니다. 대화는 계속할 수 있고 결과는 요청했던 대화로 돌아옵니다.
- **추가 요청.** WeChat에서는 결과를 인용하고 Feishu에서는 결과에 답장하면 같은 작업에 요청을 이어갈 수 있습니다.
- **규칙.** ‘매일 아침 8시에 X 가격을 확인하고 200 미만이면 알려 줘’라고 말하면 일정에 따라 확인하고 중요한 변화만 알리는 규칙이 됩니다. 먼저 동작을 확인하려면 ‘우선 관찰해 줘’라고 요청하세요. 보낼 내용을 기록하지만 실제로 전송하거나 파일을 변경하지 않습니다. 확인 후 실행 모드로 전환하세요.
- **내 확인 필요.** 답변, 승인, 재시도 등 모든 봇이 기다리는 항목이 사이드바 한곳에 모입니다. 필요한 항목이 있을 때만 표시됩니다. 정보 패널의 작업 그룹에서 봇의 작업과 규칙, 각 실행 단계를 볼 수 있습니다.
- **기본은 조용하게.** 진행 상황은 보내지 않고 결과, 결정 요청, 실패만 알립니다. 방해 금지 시간은 22:00~08:00입니다. 먼저 보내는 메시지는 하루 WeChat 3개, 다른 채널 5개로 제한하며 나머지는 하나로 묶습니다.
- **예산.** 작업과 규칙마다 예산이 있습니다(작업당 1 USD, 규칙 실행당 0.10 USD 및 월 3 USD). 소진되면 멈추고 확인합니다. 작업 상세와 규칙 편집기에서 변경할 수 있습니다.
- **언제든 일시 중지.** 봇 설정 › 먼저 보내는 메시지의 스위치 하나로 백그라운드 작업을 멈춥니다. 대화는 계속됩니다.
- **자동 정리.** 작업과 실행 기록은 30일간 보관합니다. 30일간 사용하지 않은 작업 폴더는 별도 확인 없이 삭제됩니다. 작업 상세에서 날짜를 확인하고 ‘보관’으로 유지할 수 있습니다. 실행 기록은 Markdown으로 내보냅니다.

자세한 소개(중국어): [okinto 中转 슈퍼 에이전트](./docs/blog/superagent.md).

## 🖥️ 컴퓨터를 조작하고 이미지와 동영상을 만듭니다

- **컴퓨터 사용**은 내장 [Cua Driver](https://github.com/trycua/cua)가 담당합니다. 기본적으로 자동 실행하며 봇을 *화면 변경 전에 확인*으로 설정하면 클릭과 키 입력마다 승인을 기다립니다. 화면 읽기는 승인이 필요하지 않습니다. macOS에서는 베타 기능이며, ‘손쉬운 사용’과 ‘화면 기록’ 권한은 처음 필요할 때만 요청하고 빠진 권한은 채팅에서 안내합니다.
- **이미지 및 동영상 생성**은 모호한 요청도 가장 합리적으로 해석해 바로 진행합니다. 예상 비용이 0.50 USD를 초과할 때만 먼저 확인하므로 모델과 프롬프트를 보고 즉석에서 모델을 바꿀 수 있습니다. 매번 확인받으려면 봇 설정에서 켜세요.

## 🌐 okinto 中转 또는 공식 API로 원하는 모델 사용

- **okinto 中转 사용.** [콘솔](https://api.okinto.com)에서 API 키를 만든 뒤 [API 문서](https://docs.newapi.pro)에 따라 호환 API와 모델 ID를 설정하세요.
- **공식 API 키도 사용 가능.** OpenAI, Anthropic, Google Gemini, xAI, DeepSeek, Kimi, GLM, Qwen, MiniMax, Mistral을 지원합니다. 공식 API 요청은 공급자에게 직접 전송되며 공급자가 요금을 청구합니다.
- **봇마다 기본 모델을 설정**하고 대화 중에 모델을 바꿀 수 있습니다.
- **가격과 사용량.** 지원 모델, 과금 그룹, 잔액과 사용량은 okinto 中转 콘솔에서 확인하세요.

## 🧠 기억을 이어 가고 어디서든 연결됩니다

- **대화가 바뀌어도 이어지는 기억.** 나에 관한 정보는 모든 봇이 함께 쓰는 "내 정보"에 들어가 한 번만 말하면 모든 봇이 알고, 설정에서 보고 고치고 취소할 수 있습니다. 주소·전화번호·이메일은 저장하기 전에 묻습니다. 봇과 그룹도 각자의 기억을 Markdown으로 가지며 서로 섞이지 않습니다. 비밀번호나 키로 보이는 내용은 기억하지 않습니다.
- **긴 대화도 계속 편하게.** 컨텍스트 관리자가 한도에 도달하기 전에 압축하거나 인계 요약과 함께 새 구간을 시작합니다.
- **모든 봇이 계정 공유.** 설정 › 채팅 채널에서 WeChat, Feishu, Telegram, Slack, Discord, WhatsApp 채팅 계정을 한 번 추가하면 모든 봇이 공유합니다. 채널마다 여러 계정과 별칭을 사용할 수 있습니다. 채팅 앱에서 `/bot name`을 한 번 보내 다른 봇으로 전환하세요.
- **앱 연결.** 아바타 메뉴의 ‘앱과 스킬’에는 Feishu, Tencent Docs, DingTalk, Amap, Yuque, Notion, GitHub, Linear, Atlassian, Canva 커넥터가 들어 있고, 커스텀 MCP(원격 서비스 또는 로컬 명령)도 추가할 수 있습니다. 한 번 연결하면 기본적으로 모든 봇이 사용할 수 있으며 봇별·도구별로 좁힐 수 있습니다. 읽기는 바로 실행하고, 쓰기는 먼저 묻고, 삭제와 외부 전송은 매번 묻습니다.
- **WeChat과 Feishu.** QR 코드로 WeChat을 연결하거나 실시간 응답 카드를 지원하는 Feishu 봇을 연결하세요. WeChat에서도 이미지와 파일을 주고받을 수 있습니다.
- **Telegram, Slack, Discord.** 설정 › 채팅 채널에 토큰을 붙여 넣으세요. 공개 주소가 필요하지 않습니다. 답변은 작성되는 대로 표시되고 이미지와 파일을 양방향으로 지원합니다. 현재는 개인 메시지만 지원하며 승인과 질문에는 텍스트로 답합니다.
- **WhatsApp.** 휴대폰 WhatsApp으로 QR 코드를 스캔해 연결합니다. 공개 주소가 필요하지 않습니다. 나와의 채팅(나에게 메시지 보내기)에서 봇과 대화하고 이미지와 파일도 주고받습니다. 기본적으로 나에게만 답합니다. 공식 봇 API가 아니며 일부 계정은 WhatsApp에서 제한될 수 있습니다.
- **음성 메시지.** WhatsApp, Telegram, Discord, Slack에서 음성 메시지를 보내면 봇은 받아 적은 텍스트를 받습니다. WeChat은 플랫폼 자체 받아쓰기를 사용합니다.
- **네 가지 실행 방법.** 데스크톱 앱, 명령줄, Docker, `127.0.0.1:3600`의 로컬 웹 콘솔을 사용하세요.

## 🔒 로컬 우선, 편안한 화면

- **데이터는 내 곁에.** 대화, 기억, 파일, API 키는 기기에 저장됩니다. 로컬 콘솔은 `127.0.0.1`에서만 수신 대기하며 접근 토큰이 있어야 열립니다(데스크톱 앱은 실행마다 새 토큰을 생성합니다).
- **허용한 사람에게만 응답.** 기본적으로 소유자와 허용 목록의 사용자에게만 답합니다. WeChat과 WhatsApp 소유자는 QR 코드를 스캔한 계정이고 Feishu, Telegram, Slack, Discord에서는 연결 후 처음 메시지를 보내는 본인입니다. 다른 사람에게는 짧은 안내만 보내고 모델을 호출하지 않습니다. 정보 패널이나 대화의 `yes <code>` 응답으로 허용할 수 있습니다.
- **답변을 잃지 않도록.** 전송 전에 로컬에 저장합니다. 네트워크 오류는 재시도하고 다시 시작해도 전송을 재개합니다. WeChat의 24시간 제한이 지나면 다음 메시지를 받을 때까지 기다렸다가 전달합니다.
- **볼 수 있고 끌 수 있는 사용 통계.** 기본적으로 하루 한 번 익명 사용 통계를 보냅니다. 각 기능의 사용 횟수와 성공 여부만 담기며 대화, 파일, 계정은 포함하지 않습니다. 「설정 › 개인정보 및 보안」에서 보내는 내용을 그대로 확인하고 끌 수 있고, 환경 변수 `AMB_TELEMETRY=0`으로도 끌 수 있습니다. 자세한 내용은 [개인정보 문서](./docs/privacy_ko.md#anonymous-usage-statistics)를 확인하세요. 내장 컴퓨터 사용 드라이버의 텔레메트리를 끄고 내장 게이트웨이의 자동 업데이트를 비활성화했습니다.
- **앱 내 업데이트.** 0.1.29부터 데스크톱 설치 버전은 설정 → 일반 → 업데이트 자동 다운로드가 기본으로 켜져 있습니다. 새 버전을 백그라운드에서 내려받고 완료되면 ‘재시작하여 업데이트’를 표시합니다. 사용자가 클릭하고 실행 중인 작업이 없을 때 설치하며, 설정을 끄면 직접 내려받을 수 있습니다. 0.1.28 이전 사용자는 먼저 0.1.29 이상을 한 번 직접 설치해야 합니다. Docker와 소스 배포는 계속 수동으로 업데이트합니다. 0.1.30부터는 업데이트 후 처음 열 때 바뀐 내용을 보여 주며, 사이드바 계정 옆 업데이트 버튼으로 다운로드하고 준비가 되면 재시작하여 설치할 수 있으며, 설정 → 앱 정보에서 언제든 업데이트 기록을 볼 수 있습니다.
- **라이트, 다크, 시스템 테마.** 여섯 봇 캐릭터의 눈이 마우스 포인터를 따라 움직입니다.
- **트레이와 자동 시작.** 창을 닫으면 트레이에 숨깁니다. macOS와 Windows에서는 자동 시작을 지원합니다.

> [!NOTE]
> 기능은 선택한 모델, 운영체제, 부여한 권한에 따라 달라집니다. 컴퓨터 사용에는 데스크톱 세션이 필요하며 macOS에서는 베타입니다. 모델 요청은 선택한 제공업체로 전달됩니다(공식 API 키는 직접, 그 외에는 okinto 中转 경유). [작동 방식과 개인정보](#-작동-방식과-개인정보)를 확인하세요.

# 🆚 okinto 中转과 Grok Bot, OpenAI dots, Claude Duet 비교

2026년 하반기 xAI의 [Grok Bot](https://x.ai/bot), OpenAI의 [dots](https://openai.com/index/introducing-dots/), Anthropic의 Claude Duet으로 상시 작동 개인 AI 에이전트가 주목받았습니다. 상황을 지켜보고 백그라운드에서 일하며 결정이 필요하면 사용자에게 묻습니다. okinto 中转도 같은 종류의 일을 오픈 소스로, 내 기기에서, 원하는 모델로 수행합니다.

| | okinto 中转 | Grok Bot | OpenAI dots | Claude Duet |
| :--- | :--- | :--- | :--- | :--- |
| 오픈 소스 | ✅ MIT | — | — | — |
| 에이전트 실행 위치 | 내 컴퓨터 또는 서버 | xAI 클라우드 컴퓨터 | OpenAI 클라우드 컴퓨터 | Anthropic 클라우드 |
| 모델 | GPT, Claude, Gemini, Grok, DeepSeek, Kimi, GLM 등 70개 이상(okinto 中转 또는 공식 API 경유) | 주로 xAI Grok 모델 | OpenAI 모델 | Claude(Opus 5.5) |
| 비용 | 앱 무료, 모델은 토큰 단위 과금 | 구독 | ChatGPT Pro / Business Premium 구독 | Claude Pro / Max 구독 |
| 이용 경로 | 데스크톱 앱(Windows, macOS, Linux), Docker, WeChat, Feishu, Telegram, Slack, Discord, WhatsApp | 데스크톱 앱, iPhone | ChatGPT, Slack, Teams | iOS, Android, claude.ai |
| 제공 상태 | 지금 다운로드 가능 | 베타 | 일부 시장 | 연구 미리 보기, 미국 대기 명단 |

okinto 中转도 백그라운드에서 일합니다. 맡긴 작업을 마친 뒤 채팅 앱으로 결과를 보내고 승인이나 답변이 필요한 항목은 사이드바의 ‘내 확인 필요’에 표시합니다. 모든 작업 단계를 볼 수 있으며 작업 공간 밖의 작업은 먼저 확인합니다.

> [!NOTE]
> 다른 제품에 관한 정보는 2026년 10월 공개 자료를 기준으로 하며 변경되었을 수 있습니다. 각 업체의 공식 정보를 확인하세요. Grok Bot, dots, Claude Duet은 각각 xAI, OpenAI, Anthropic의 제품 및 상표입니다. okinto 中转은 이들과 제휴 관계가 없습니다.

# 🔐 작동 방식과 개인정보

| 기기에 남는 정보 | 기기 외부로 전송되는 정보 |
| :--- | :--- |
| 대화와 세션(로컬 SQLite 데이터베이스) | 모델 답변에 필요한 프롬프트, 파일, 도구 결과. 선택한 제공업체로 전달(공식 API 키는 직접, 그 외에는 okinto 中转 경유) |
| 기억(Markdown 파일) | 컴퓨터 사용으로 화면을 보도록 요청할 때의 스크린샷 |
| 봇별 작업 공간 파일 | 각 플랫폼을 거치는 채팅 채널 메시지 |
| API 키와 로그인 토큰 | okinto 中转 콘솔과 API 접속(api.okinto.com) |
| 설정 | Notion 또는 Feishu 계정을 추가하면 해당 계정에서 읽고 쓰는 내용. 읽은 내용은 모델 요청에도 포함 |

okinto 中转 사용 시 모델 요청은 기기를 떠나 중계 서비스를 통과합니다. [콘솔](https://api.okinto.com)에 게시된 서비스 약관과 개인정보 안내를 확인하세요. 전체 데이터 흐름은 [개인정보 문서](./docs/privacy_ko.md)를 참고하세요.

| 계층 | 기술 |
| :--- | :--- |
| 화면 | Preact + htm, 별도 빌드 단계 없음 |
| 백엔드 | Node.js 22.13 이상, TypeScript, `node:sqlite` |
| 데스크톱 셸 | Electron, 트레이 지원 |
| 모델 게이트웨이 | [magpie](https://github.com/yetone/magpie)(Go, MIT), 앱에 포함되어 자동 시작 |
| 에이전트 런타임 | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)(MIT), 별도 프로세스로 실행 |
| 컴퓨터 사용 | 내장 [Cua Driver](https://github.com/trycua/cua) |
| 채널 | Feishu(지속 연결 + 실시간 카드), WeChat(iLink), Telegram(롱 폴링), Slack(Socket Mode), Discord(Gateway), WhatsApp(기기 연결, Baileys) |
| 앱 연결 | 기본 제공 커넥터: Feishu, Tencent Docs, DingTalk, Amap, Yuque, Notion, GitHub, Linear, Atlassian, Canva. 커스텀 MCP: Streamable HTTP(SSE 호환), 로컬 명령 |
| 테스트 및 CI | Vitest, GitHub Actions |

# 📝 로드맵

검토 중인 방향입니다. 약속이나 일정은 아닙니다. 버전별 변경 사항은 [변경 내역](./CHANGELOG_ko.md)을 확인하세요.

- [x] **예약 작업**: 봇이 정해진 시간에 작업 실행(위에서 설명한 규칙으로 출시).
- [x] **앱 내 그룹 대화**: 그룹을 만들고 여러 봇과 동시에 대화.
- [ ] **채팅 채널의 그룹 대화**: 현재 채팅 채널은 일대일 대화만 지원.
- [x] **다국어 화면**: 중국어 간체, 중국어 번체(대만), 영어, 일본어, 한국어, 러시아어, 스페인어, 포르투갈어(브라질), 튀르키예어를 지원하며 설정에서 변경.
- [ ] **macOS 컴퓨터 사용**: 더 많은 실제 기기에서 직접 실행 모드를 검증하고 베타 종료.
- [ ] **이메일, 캘린더, 이벤트 트리거**: 이메일과 캘린더 계정을 연결하고 특정 발신자의 메시지나 곧 시작하는 회의처럼 이벤트가 발생하면 규칙 실행. 외부 콘텐츠가 유발한 실행에는 더 낮은 권한을 적용해 타인의 글이 봇에 명령을 내리지 못하도록 제한.
- [ ] **상시 호스팅, 백업, 이전**: 컴퓨터가 꺼져 있으면 규칙이 실행되지 않음. 누구나 자신의 서버에 한 번에 배포하고 대화·기억·계정을 이전하며 백업·복원할 수 있도록 개선.
- [ ] **사용자 지정 MCP 서버**: 현재는 내장 도구와 계정만 사용 가능. GitHub, Linear 등의 서비스를 직접 연결할 수 있도록 확장.
- [ ] **봇 간 협업**: 서로 다른 모델로 초안 작성과 검토를 나누는 등 봇끼리 작업을 넘기고 비용은 별도 추적.
- [x] **음성 메시지 전사**: WhatsApp, Telegram, Discord, Slack의 음성 메시지는 텍스트로 바꿔 봇에 전달합니다. WeChat은 플랫폼 자체 전사에 의존.
- [ ] **독립 모바일 앱**: 현재는 WeChat, Feishu, Telegram, Slack, Discord, WhatsApp으로 봇에 접근.

다른 아이디어가 있나요? [이슈](https://github.com/wmn1525/AnyModelBot/issues)나 [토론](https://github.com/wmn1525/AnyModelBot/discussions)을 열어 주세요. 진행하기로 한 항목은 [`roadmap`](https://github.com/wmn1525/AnyModelBot/labels/roadmap) 레이블로 추적합니다.

# 🤝 기여하기

버그 제보, 수정, 문서, 아이디어 모두 환영합니다.

1. 먼저 기존 [이슈](https://github.com/wmn1525/AnyModelBot/issues)와 [토론](https://github.com/wmn1525/AnyModelBot/discussions)을 확인하세요. [`good first issue`](https://github.com/wmn1525/AnyModelBot/labels/good%20first%20issue)부터 시작하기 좋습니다.
2. 저장소를 포크하고 `master`에서 브랜치를 만드세요.
3. 로컬에서 실행하고 변경하세요.

   ```bash
   npm install
   npm run setup          # 내장 게이트웨이를 가져와 빌드
   npm run electron:dev   # 개발 모드 데스크톱 앱
   npm run typecheck && npm test
   ```

4. `master`를 대상으로 풀 리퀘스트를 열고 변경 사항과 이유를 설명하세요. 작은 수정을 넘어서는 작업은 먼저 이슈를 열어 방향을 논의해 주세요.

전체 [기여 안내](./CONTRIBUTING_ko.md)를 읽어 주세요. 보안 문제는 공개 이슈 대신 [보안 정책](./SECURITY_ko.md)을 따라 신고하세요.

# 🔗 관련 프로젝트

- [okinto 中转](https://api.okinto.com): okinto 中转 모델을 제공하는 AI API 게이트웨이.
- [magpie](https://github.com/yetone/magpie): 앱에 포함된 Go 게이트웨이(MIT).
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness): 에이전트 런타임(MIT).
- [Cua](https://github.com/trycua/cua): 컴퓨터 사용 드라이버.
- [kimi-computer-use](https://github.com/songkeys/kimi-computer-use): macOS 컴퓨터 사용 브리지.
- [openclaw-weixin](https://github.com/Tencent/openclaw-weixin): WeChat 채널 포팅 원본(MIT).
- [DS Bot](https://github.com/Fei2411/DS-Bot): 기억 및 컨텍스트 관리자 설계 참고(Apache-2.0).

전체 라이선스 및 고지: [제3자 고지](./THIRD_PARTY_NOTICES_ko.md).

# 💬 커뮤니티

- **질문과 아이디어:** [GitHub Discussions](https://github.com/wmn1525/AnyModelBot/discussions)
- **버그 및 기능 요청:** [GitHub Issues](https://github.com/wmn1525/AnyModelBot/issues)

# 🚀 기여자

<a href="https://github.com/wmn1525/AnyModelBot/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=wmn1525/AnyModelBot" alt="okinto 中转 기여자" />
</a>

# ⭐️ 스타 기록

<a href="https://www.star-history.com/#wmn1525/AnyModelBot&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=wmn1525/AnyModelBot&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=wmn1525/AnyModelBot&type=Date" />
    <img alt="okinto 中转 스타 기록 차트" src="https://api.star-history.com/svg?repos=wmn1525/AnyModelBot&type=Date" width="100%" />
  </picture>
</a>

# 📜 라이선스

okinto 中转은 [MIT 라이선스](./LICENSE)로 배포됩니다. 포함된 제3자 소프트웨어는 각각의 라이선스를 유지합니다. [제3자 고지](./THIRD_PARTY_NOTICES_ko.md)와 [`LICENSES/`](./LICENSES) 폴더를 확인하세요.

<!-- link & badge references -->
[release-shield]: https://img.shields.io/github/v/release/wmn1525/AnyModelBot?include_prereleases&label=release&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48cmVjdCB4PSIzIiB5PSI5IiB3aWR0aD0iOTQiIGhlaWdodD0iODIiIHJ4PSIzNiIgZmlsbD0iI2Q3ZmYwMCIvPjxyZWN0IHg9IjI5IiB5PSIzNiIgd2lkdGg9IjEzIiBoZWlnaHQ9IjI4IiByeD0iNi41IiBmaWxsPSIjMTYxYTAwIi8+PHJlY3QgeD0iNTgiIHk9IjM2IiB3aWR0aD0iMTMiIGhlaWdodD0iMjgiIHJ4PSI2LjUiIGZpbGw9IiMxNjFhMDAiLz48L3N2Zz4=&style=flat-square&labelColor=161a00&color=d7ff00
[downloads-shield]: https://img.shields.io/github/downloads/wmn1525/AnyModelBot/total?logo=github&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[stars-shield]: https://img.shields.io/github/stars/wmn1525/AnyModelBot?logo=github&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[license-shield]: https://img.shields.io/github/license/wmn1525/AnyModelBot?logo=opensourceinitiative&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[ci-shield]: https://img.shields.io/github/actions/workflow/status/wmn1525/AnyModelBot/ci.yml?branch=master&label=CI&logo=githubactions&logoColor=d7ff00&style=flat-square&labelColor=161a00&color=d7ff00
[platform-shield]: https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Docker-d7ff00?style=flat-square&labelColor=161a00
[pricing-shield]: https://img.shields.io/badge/pricing-pay--as--you--go-d7ff00?style=flat-square&labelColor=161a00
[okinto-shield]: https://img.shields.io/badge/okinto-%E4%B8%AD%E8%BD%AC-d7ff00?style=flat-square&labelColor=161a00
[win-badge]: https://img.shields.io/badge/Windows-161a00?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI2Q3ZmYwMCI+PHJlY3QgeD0iMiIgeT0iMyIgd2lkdGg9IjkuNSIgaGVpZ2h0PSI4LjUiLz48cmVjdCB4PSIxMi41IiB5PSIzIiB3aWR0aD0iOS41IiBoZWlnaHQ9IjguNSIvPjxyZWN0IHg9IjIiIHk9IjEyLjUiIHdpZHRoPSI5LjUiIGhlaWdodD0iOC41Ii8+PHJlY3QgeD0iMTIuNSIgeT0iMTIuNSIgd2lkdGg9IjkuNSIgaGVpZ2h0PSI4LjUiLz48L3N2Zz4=
[mac-badge]: https://img.shields.io/badge/macOS-161a00?style=for-the-badge&logo=apple&logoColor=d7ff00
[linux-badge]: https://img.shields.io/badge/Linux-161a00?style=for-the-badge&logo=linux&logoColor=d7ff00

[releases-link]: https://github.com/wmn1525/AnyModelBot/releases
[stars-link]: https://github.com/wmn1525/AnyModelBot/stargazers
[license-link]: https://github.com/wmn1525/AnyModelBot/blob/master/LICENSE
[ci-link]: https://github.com/wmn1525/AnyModelBot/actions/workflows/ci.yml
[pricing-link]: https://api.okinto.com/pricing
[okinto-link]: https://api.okinto.com
> 连接应用与自定义 MCP、侧栏分组、右侧标签面板，以及西班牙语和葡萄牙语（巴西）；保留 Okinto 登录、余额、模型分组及生图适配。

[qq-shield]: https://img.shields.io/badge/QQ-1058101982-d7ff00?style=flat-square&labelColor=161a00&logo=qq&logoColor=d7ff00
[qq-link]: https://qm.qq.com/q/xihUtsMcjm
