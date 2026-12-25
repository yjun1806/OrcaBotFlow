<h1 align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/hero-ko-dark.webp">
  <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/hero-ko-light.webp" width="100%" alt="Bot Flow: 봇들이 지금 무엇을 하는지, 누가 시켰는지 한눈에 봅니다. 내가 시키면 봇이 시작하고 다른 봇에게 넘기며, 두 줄이 패널로 이어집니다.">
</picture>
</h1>

<p align="center">
  <img alt="Orca 1.4.318 이상" src="https://img.shields.io/badge/Orca-1.4.318%2B-1da786?style=flat-square">
  <img alt="macOS에서 검증" src="https://img.shields.io/badge/검증_환경-macOS-55751d?style=flat-square">
  <img alt="한국어와 영어" src="https://img.shields.io/badge/언어-한국어_·_English-9b4872?style=flat-square">
  <a href="LICENSE"><img alt="MIT 라이선스" src="https://img.shields.io/badge/라이선스-MIT-6e7781?style=flat-square"></a>
</p>

<p align="center">
  <a href="#설치"><b>설치</b></a> ·
  <a href="#활용-시나리오">활용 시나리오</a> ·
  <a href="#주요-기능">주요 기능</a> ·
  <a href="#타임라인-읽는-법">타임라인 읽는 법</a> ·
  <a href="#동작-원리">동작 원리</a> ·
  <a href="#보안과-개인정보">보안</a> ·
  <a href="README.md">English</a>
</p>

**Bot Flow는 [Orca](https://onorca.dev) 봇 오케스트레이션을 위한 실시간 옵저버빌리티(observability) 패널입니다.** 봇 사이의 핸드오프를 추적해, 내 지시가 어느 봇의 어떤 작업으로 이어졌는지 타임라인에 그립니다. 대화를 열지 않고도 작업의 실행 상태와 담당 에이전트, 봇이 멈춘 이유, 내 답이 필요한 질문을 확인할 수 있습니다.

로컬 봇도, Orca에 페어링한 원격 호스트의 봇도 한 패널에 나옵니다.

## 활용 시나리오

| 상황 | Bot Flow로 확인하는 것 |
| --- | --- |
| **봇 하나가 여러 봇을 오케스트레이션할 때** | 작업이 어느 봇에 위임됐고 그 봇이 지금 무엇을 실행하는지 봅니다. 지시를 선택하면 그 지시에서 이어진 작업만 강조됩니다 |
| **자리를 비웠다가 돌아왔을 때** | 내 답을 기다리는 질문이 맨 위에 오래 기다린 순서로 나옵니다. 타임라인과 실행 중인 작업이 그 아래에 이어집니다 |
| **봇이 조용할 때** | 쉬는 중인지, 무언가를 기다리는지, 세션이 종료됐는지 구분합니다. 멈춘 봇에는 멈춘 지 얼마나 됐는지도 나옵니다 |
| **다른 일에 집중할 때** | 답을 기다리는 질문의 수가 상태 표시줄에 남습니다. 데스크톱 알림도 켤 수 있습니다 |
| **봇이 여러 호스트에 분산돼 있을 때** | 로컬 봇과 원격 봇을 함께 보고 봇마다 실행 환경을 확인합니다 |
| **여러 오케스트레이션을 병행할 때** | 그룹마다 타임라인이 분리돼 작업이 섞이지 않습니다 |

Bot Flow는 관측만 합니다. 작업은 봇이 나누고 위임하고 실행합니다. Bot Flow는 감사 로그나 비용 분석 도구도 아닙니다. 현재 상태와 그 상태에 이르기까지의 실행 경로만 다룹니다. 봇 하나와 대화 하나로 일한다면 Orca의 대화 화면으로 충분합니다.

## 설치

Orca 플러그인 디렉터리의 [Bot Flow 페이지](https://orca.dev/plugins/yjun1806/orcabotflow)에서 **Open in Orca**를 누르고 설치를 승인합니다.

터미널에서 설치하려면 아래 명령을 실행합니다. 플러그인이 요청하는 권한과 승인 명령이 출력됩니다. 출력된 승인 명령까지 실행하면 설치가 끝납니다.

```sh
orca plugin install yjun1806/OrcaBotFlow
```

설치가 끝나면 오른쪽 사이드바에서 **Bot Flow**를 열고 관측할 봇을 고릅니다. 처음에는 아무 봇도 선택돼 있지 않습니다.

## 주요 기능

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/use-ko-dark.webp">
  <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/use-ko-light.webp" align="right" width="400" alt="패널을 쓰는 모습. 검은 말풍선을 누르면 그 지시에서 이어진 작업이 강조되고, 새 작업이 N 배지와 함께 들어오고, 끝난 작업이 사라지고, 멈춘 봇이 무엇을 기다리는지 알려 줍니다.">
</picture>

**휴먼 인 더 루프(human-in-the-loop) 대기열.** 내 답이 필요한 질문을 그룹마다 맨 위에, 오래 기다린 순서로 둡니다. 클릭하면 Orca의 해당 질문으로 바로 이동합니다. 패널을 닫아도 질문 건수가 상태 표시줄에 남습니다.

**지시부터 작업까지 추적.** 최근에 내린 지시와 실행 중인 작업으로 이어진 지시는 이를 받은 봇의 레인에 말풍선으로 나옵니다. 포인터를 올리면 말풍선이 펼쳐집니다. 클릭하면 그 지시에서 이어진 작업이 다른 봇에게 넘어간 것까지 강조됩니다.

**핸드오프 시각화.** 작업을 위임한 봇에서 그 작업을 받은 봇으로 화살표가 이어집니다. 작업이 실행되는 동안에는 받은 봇의 레인을 따라 점선이 흐릅니다.

**실시간 실행 상태.** 「지금」 선 아래에 작업 중인 봇마다 카드가 놓이고, 카드에는 실행 중인 작업이 나열됩니다. 작업마다 위임한 봇과 담당 에이전트, 현재 동작, 그 동작의 경과 시간이 나옵니다. 시작한 지 1분이 안 된 작업에는 **N** 배지가 붙습니다.

**정지 사유 표시.** 대기 중인 봇과 세션이 종료된 봇을 구분합니다. 무엇을 기다리는지, 멈춘 지 얼마나 됐는지도 보여 줍니다. 사용 한도에 걸려 멈춘 봇과 작업에는 한도가 초기화되는 시각이나 Orca가 자동으로 이어서 실행할 시각이 나옵니다. 계정을 바꿔 바로 이어서 할 수 있게 되면 「한도 풀림」으로 바뀝니다.

<sub>모든 그림은 실제 패널에 예시 데이터를 넣은 화면입니다.</sub>

<br clear="right">
<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>지시 추적</h3>
      <p>말풍선을 선택하면 다른 봇에게 넘어간 작업까지 실행 경로가 강조됩니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/said-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/said-ko-light.webp" width="100%" alt="말풍선 하나가 펼쳐져 있고, 그 지시에서 River와 Moss까지 이어지는 경로가 강조돼 있습니다. 나머지는 흐립니다.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>작업 상세</h3>
      <p>작업을 펼치면 요청자, 최근에 받은 메시지, 현재 동작이 시간순으로 나옵니다. 「이 대화 열기」를 누르면 원격 호스트의 작업도 실행 중인 에이전트의 대화로 바로 이동합니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/job-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/job-ko-light.webp" width="100%" alt="펼친 작업에 누가 시켰는지, River의 답, Moss가 알린 문제, 지금 하는 일이 시간순으로 나옵니다.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>정지 사유</h3>
      <p>멈춘 봇을 펼치면 무엇을 기다리는지 나오고 그 봇의 대화로 바로 이동할 수 있습니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/stop-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/stop-ko-light.webp" width="100%" alt="멈춘 봇 세 개 가운데 Moss가 펼쳐져 있고, 기다리는 일 두 건이 나옵니다.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>봇 그룹</h3>
      <p>그룹마다 독립된 타임라인을 그립니다. 봇의 이름과 아바타는 Orca의 설정을 그대로 씁니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/pick-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/pick-ko-light.webp" width="100%" alt="봇을 고르는 화면. 쇼핑몰 그룹에 봇 네 개, 개인 그룹에 봇 두 개가 있습니다.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>하위 에이전트</h3>
      <p>작업이 하위 에이전트를 실행하면 카드에 그 수가 나옵니다. 작업을 펼치면 하위 에이전트마다 맡은 일, 현재 동작, 실행 시간을 볼 수 있습니다.</p>
      <p>끝난 하위 에이전트는 목록에서 빠집니다.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crew-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crew-ko-light.webp" width="100%" alt="펼친 작업에 실행 중인 하위 에이전트 세 개가 있고, 저마다 맡은 일, 현재 동작, 실행 시간이 나옵니다.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>그룹 밖에 위임한 작업</h3>
      <p>그룹의 봇이 어느 그룹에도 없는 봇에게 작업을 위임하면, 위임받은 봇의 카드가 그룹 카드 아래의 별도 구역에 나옵니다.</p>
      <p>그 봇이 따로 하는 작업은 나오지 않으며, 위임한 작업이 끝나면 구역도 사라집니다.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/outside-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/outside-ko-light.webp" width="100%" alt="그룹 카드 아래에 그룹 밖에 맡긴 일 구역이 있고, 그룹에 없는 봇 Fern이 Maple에게 받은 배송비 비교를 하고 있습니다.">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>봇이 많은 그룹</h3>
      <p>패널의 폭에 들어가는 만큼만 레인을 그리고 나머지 봇은 레인 하나로 모읍니다. 작업 중인 봇이 아홉 개 이상이면 카드는 한 줄로 접힙니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crowd-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/crowd-ko-light.webp" width="100%" alt="봇 20개가 작업 중인 그룹. 봇 10개는 자기 레인이 있고 나머지 10개는 +10 레인에 모여 있습니다. 카드는 봇마다 한 줄입니다.">
      </picture>
    </td>
    <td width="50%" valign="top">
      <h3>질문 대기열</h3>
      <p>내 답이 필요한 질문이 스크롤로 화면을 벗어나면 아래쪽에 버튼이 뜹니다. 버튼을 클릭하면 질문 목록이 펼쳐집니다.</p>
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/ask-ko-dark.webp">
        <img src="https://raw.githubusercontent.com/yjun1806/OrcaBotFlow/media/ask-ko-light.webp" width="100%" alt="스크롤을 내린 화면의 아래쪽에 내 답을 기다리는 질문 두 건이 펼쳐져 있습니다.">
      </picture>
    </td>
  </tr>
</table>

## 타임라인 읽는 법

**검정**(어두운 테마에서는 흰색)은 내 지시, **주황**은 내 답이 필요한 질문과 사람을 기다리는 작업, **봇의 레인 색**은 그 봇이 실행 중인 작업, **회색**은 봇 사이의 핸드오프입니다. 레인 색은 봇의 아바타에서 추출하며, 한 그룹에서 색이 비슷하게 겹치면 아바타의 다른 색을 씁니다.

| 요소 | 의미 |
| --- | --- |
| 검은 말풍선 | 그 레인의 봇에게 내린 지시. 숫자는 함께 묶은 연속된 지시의 수입니다 |
| 고리 모양 점 | 작업의 시작점. 숫자가 적힌 점은 그 행에서 시작된 작업의 수입니다 |
| 회색 화살표 | 한 봇이 다른 봇에게 위임한 작업. 흐린 화살표는 새 작업으로 이어지지 않은 메시지입니다 |
| 흐르는 점선 | 실행 중인 작업. 아바타 테두리에서 나온 레인이 「지금」에서 한 줄기로 모였다가 봇마다 카드로 갈라집니다 |
| 레인 위의 아이콘 | 현재 동작. 명령 실행, 파일 수정, 읽기, 추론 등. 오른쪽에 동작의 이름과 경과 시간이 나옵니다. 폭이 좁으면 시간만 나옵니다 |
| 일시정지 아이콘과 실선 | 백그라운드 명령이나 위임한 하위 작업의 결과, 또는 작업을 위임한 봇의 답을 기다리는 작업 |
| 주황 카드 | 내 답이 필요한 질문. 스크롤해서 화면을 벗어나면 아래쪽에 버튼으로 떠 있습니다 |
| **N** | 시작한 지 1분이 안 된 작업 |
| 작업 이름 앞 아바타와 화살표 | 작업을 위임한 봇. 사람 아이콘은 내가 직접 내린 지시를 뜻합니다 |
| 경과 시간 칸의 아이콘 | 작업을 실행하는 에이전트. Claude, Codex, Gemini 등 |
| **+N** | 패널에 다 들어가지 않는 봇 N개를 모은 레인. 클릭하면 아래에 카드가 펼쳐집니다 |

맨 위의 아바타를 클릭하면 그 봇의 작업과 그 봇이 위임한 작업만 강조됩니다. Esc를 누르거나 빈 곳을 클릭하면 펼친 말풍선, 작업, 봇이 접힙니다. 작업과 봇은 「접기」로도 접을 수 있습니다.

<details>
<summary>전체 레퍼런스</summary>

<br>

**말풍선.** 그룹마다 지시를 다섯 개까지 표시합니다. 실행 중인 작업으로 이어진 지시와 최근 30분 안의 지시가 대상입니다. 이미지를 첨부한 지시에는 이미지 수가 함께 나옵니다.

**그래프.** 작업을 위임하거나 받은 봇마다 레인이 하나씩 있고, 시간은 위에서 아래로 흐릅니다. 한 봇이 보낸 핸드오프는 시각이 분까지 같으면 한 행에 모입니다. 작업이 시작된 행이 여섯 개를 넘으면 묶는 시간을 최대 12시간까지 단계적으로 넓힙니다. 이때도 내 지시의 앞뒤에 있는 작업은 한 행에 섞지 않습니다. 행을 클릭하면 모인 작업의 목록이 나옵니다. 그룹 밖에서 요청한 작업은 화살표 없이 시작점만 나옵니다. 단독으로 일하는 봇은 그래프에서 빠집니다. 그 봇의 작업이 내가 요청한 작업이면 카드에 「내가 시킴」으로 표시됩니다.

**봇이 많은 그룹.** 레인은 패널의 폭에 들어가는 만큼만 그리고 나머지 봇은 「+N」 레인 하나로 모읍니다. 위임한 작업과 받은 지시를 합쳐 두 건 이상인 봇 가운데 최대 세 개와, 최근에 활동한 봇이 자기 레인을 가집니다. 작업 중인 봇이 아홉 개 이상이면 카드는 한 줄로 접힙니다. 접힌 카드에는 가장 최근에 시작한 작업의 이름과 그 작업을 위임한 봇, 작업별 상태 아이콘이 나오며, 카드를 클릭하면 펼쳐집니다.

**하위 에이전트.** 작업이나 대화가 하위 에이전트를 실행하면 카드에 적힌 그 항목의 둘째 줄 맨 앞에 수가 나옵니다. 한 줄로 접힌 카드는 펼쳐야 수가 보입니다. 작업을 펼치면 하위 에이전트마다 맡은 일, 현재 동작, 실행 시간이 나오며, 여덟 개까지 나열하고 나머지는 「외 N개」로 표시합니다. 실행 시간은 Orca가 하위 에이전트를 처음 확인한 때부터 잽니다. 작업이 하위 에이전트나 백그라운드 명령의 결과만 기다리는 동안에는 상태가 「결과 대기」로 나옵니다. 목록의 내용은 에이전트가 Orca에 보고하는 정보에 따라 달라집니다.

**그룹 밖에 맡긴 일.** 그룹의 봇이 어느 그룹에도 없는 봇에게 작업을 위임하면, 위임받은 봇의 카드가 그룹 카드 아래의 별도 구역에 나옵니다. 그 봇이 따로 하는 작업은 나오지 않으며, 위임한 작업이 끝나면 구역도 사라집니다. 다른 그룹에 속한 봇은 그 그룹의 타임라인에만 나옵니다. 위임한 지 12시간이 지난 작업은 표시하지 않습니다.

**멈춘 봇과 쉬는 봇.** 실행 중인 작업이 없는 봇은 멈춘 봇, 쉬는 봇, 사람을 기다리는 봇으로 나뉩니다. 대기 중인 작업이나 종료된 세션이 있거나, 사용 한도에 걸렸거나, 대기 사유가 Orca에 기록돼 있으면 멈춘 봇입니다. 사람이 답하거나 승인해야 이어지는 작업과 대화는 주황색 「답 필요」로 따로 표시합니다. 봇이 같은 대화에서 질문을 등록했으면 그 질문만 나옵니다. Orca에서 일시정지한 봇에는 다음 예약 대신 「일시정지됨」이 나옵니다. 쉬는 봇에는 위임한 작업의 수나 하루 안에 실행될 예약의 시각이 나옵니다. 연결되지 않은 호스트의 봇은 「쉬는 봇」이 아니라 「읽지 못한 봇」으로 분류합니다.

**그룹 설정.** 일시정지 왼쪽의 버튼을 누르면 「볼 봇 고르기」 화면이 열립니다. 봇 하나는 그룹 하나에만 속합니다. 그룹 제목을 클릭하면 접힙니다.

**상태 표시줄과 알림.** 상태 표시줄의 항목은 답을 기다리는 질문이 있을 때만 나타납니다. 클릭하면 가장 오래 기다린 질문이 열립니다. 「답 필요」로 표시된 작업은 이 수에 들어가지 않습니다. 데스크톱 알림은 기본으로 꺼져 있으며 「볼 봇 고르기」 화면의 맨 아래에서 켭니다. Orca에서 미뤄 둔 질문은 패널, 상태 표시줄, 알림 어디에도 나오지 않습니다.

**현지화와 접근성.** 패널은 Orca의 언어 설정을 따릅니다. 한국어면 한국어로, 그 밖에는 영어로 표시합니다. 시스템에서 동작 줄이기를 켜면 애니메이션을 끕니다.

</details>

## 동작 원리

```mermaid
flowchart TB
  local["로컬 봇"]
  remote["페어링한 호스트의 봇"]
  worker["워커 프로세스<br>수집, 연결 추정, 마스킹"]
  panel["패널<br>타임라인 렌더링"]
  local <-- "Orca 런타임" --> worker
  remote <-- "암호화된 WebSocket" --> worker
  worker <-- "3초 또는 8초 폴링" --> panel
```

- **프로세스 분리.** 데이터 수집은 로컬 호스트의 전용 Node.js 워커 프로세스가 맡고 패널은 렌더링만 합니다.
- **적응형 폴링.** 패널은 실행 중인 작업이 있으면 3초, 없으면 8초마다 갱신하고, 보이지 않는 동안에는 멈춥니다. 백그라운드에서는 답을 기다리는 질문을 1분마다, 새 지시를 10분마다 워커가 확인합니다.
- **변경 감지.** 워커가 원격 호스트에서는 에이전트 상태 스트림을 구독하고, 로컬 호스트에서는 모든 에이전트의 상태를 요청 한 번으로 조회합니다. 그런 다음 바뀐 봇과 작업만 다시 읽고, 바뀌지 않은 것도 늦어도 1분마다 확인합니다.
- **한도 해제 확인.** 사용 한도에 걸린 대화가 있으면, 그 대화가 지금 쓰는 계정의 사용량을 Orca에 1분마다 조회합니다. 멈추게 한 한도가 그 계정에 없고 남은 사용량이 있을 때만 「한도 풀림」으로 표시합니다. 계정 이름과 이메일은 쓰지 않습니다.
- **연결 재사용.** 원격 호스트마다 암호화된 WebSocket 연결 하나를 유지하고 20초 동안 요청이 없으면 닫습니다.
- **장애 격리.** 호스트 하나가 응답하지 않아도 나머지는 계속 갱신됩니다. 끊긴 호스트는 백그라운드에서 확인하다가 응답이 돌아오면 다시 포함합니다.
- **핸드오프 연결 추정.** Orca는 작업의 요청자를 기록하지 않습니다. 그래서 Bot Flow는 작업 시작 전 45분 동안 봇이 받은 메시지를 겹치는 낱말, 시간 간격, 메시지 종류로 점수화합니다. 점수가 임계값에 이른 메시지가 없으면 화살표를 그리지 않습니다.
- **증분 렌더링.** 변경된 DOM 노드만 갱신하므로, 패널이 갱신돼도 포커스와 스크롤 위치가 유지됩니다.

## 보안과 개인정보

**Bot Flow는 읽기 전용입니다.** 봇에게 메시지를 보내거나 작업을 변경하지 않습니다. 텔레메트리가 없으며 데이터는 내 호스트 사이에서만 오갑니다. 작업과 메시지의 텍스트에 든 링크, 이메일 주소, 전화번호, 자격 증명으로 보이는 문자열은 워커가 패널로 넘기기 전에 마스킹합니다. 패턴으로 찾으므로 일부를 놓칠 수 있습니다. 취약점은 [보안 정책](.github/SECURITY.md)에 따라 비공개로 신고해 주세요.

| 권한 | 용도 |
| --- | --- |
| 신뢰된 워커(trusted worker) | Orca 데이터를 읽는 프로세스를 사용자 계정의 권한으로 실행합니다 |
| 플러그인 저장소 | 그룹과 접힘 상태, 알림 설정, 표시 언어를 저장합니다 |
| 작업 공간 열기 | 클릭한 대화나 질문으로 이동합니다 |
| 알림 | 직접 켰을 때만 새 질문을 알립니다 |

## 제약 사항

- **핸드오프 연결은 휴리스틱입니다.** 화살표는 Orca의 기록이 아니라 가장 잘 맞는 메시지를 찾은 결과입니다.
- **지시가 누락되거나 시각이 없을 수 있습니다.** Orca는 대화의 마지막 100개 항목만, 타임스탬프 없이 반환합니다. Bot Flow는 패널이 열려 있는 동안 들어온 지시에만 시각을 표시합니다.
- **Orca의 내부 API에 의존합니다.** Orca 업데이트로 호환성이 깨지면 공개된 `orca` CLI로 폴백합니다. 이때 아바타는 이름의 첫 글자로 대체됩니다.
- **로컬 봇의 대화가 사용 한도에 걸린 것은 표시하지 못합니다.** Orca가 알려 주지 않기 때문입니다. 로컬 봇이 위임받은 작업이 한도에 걸린 것은 표시합니다.
- **macOS에서만 검증했습니다.** Windows와 Linux에서는 자동 테스트만 통과했고, 실제 패널은 아직 확인하지 않았습니다.

<details>
<summary>기술 노트</summary>

<br>

- 지시는 메모리에만 보관하므로 Orca를 재시작하면 초기화됩니다.
- 이미지 없이 250자가 넘는 대화 메시지는 봇이 스스로 예약한 실행의 프롬프트와 구분되지 않습니다. 이런 메시지는 패널이 열려 있는 동안 들어온 것만 내 지시로 처리합니다.
- 지시와 작업은 시간으로 연결합니다. 한 봇이 지시를 받은 뒤 다음 지시를 받기 전까지 시작된 작업을 그 지시에 연결합니다.
- 내부 API는 `orca` CLI가 쓰는 연결 모듈입니다. 같은 프로세스에서 직접 호출해, 읽을 때마다 명령을 실행하는 비용을 없앴습니다.
- 한국어 화면에서는 봇이 쓴 진행 문구 가운데 글자 대부분이 영어인 것을 숨깁니다. 영어 화면에서는 진행 문구를 번역하지 않고 원래 언어로 표시합니다.

</details>

## 개발

TypeScript로 작성했습니다. 패널은 `panel/`에, Orca를 읽는 워커는 `src/`에 있습니다. `worker.mjs`와 `index.html`은 빌드 산출물이므로 직접 수정하지 않습니다. zod를 번들에 포함해, 따로 설치할 런타임 의존성이 없습니다.

개발 환경 준비, 검사, PR 절차는 [CONTRIBUTING.md](.github/CONTRIBUTING.md)(영문)에 있습니다. 이슈와 PR은 한국어나 영어로 쓰면 됩니다.

버전은 `0.0.N` 형식이며 `main`에 변경을 병합할 때마다 N을 1 올립니다.

## 라이선스

MIT. zod, Lucide 아이콘, Orca에서 가져온 에이전트 아이콘의 라이선스는 `licenses/`에 있습니다. 에이전트 로고는 각 소유자의 상표입니다.
