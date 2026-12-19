# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Qoo Code가 당신을 위해 무엇을 할 수 있을까요?

- 자연어 설명으로 코드 생성
- 모드로 적응: 코드, 아키텍트, 질문, 디버그 및 사용자 지정 모드
- 기존 코드 리팩터링 및 디버깅
- 문서 작성 및 업데이트
- 코드베이스에 대한 질문에 답변
- 반복적인 작업 자동화
- MCP 서버 활용

## 모드

Qoo Code는 당신의 작업 방식에 맞춰 적응합니다.

- 코드 모드: 일상적인 코딩, 편집 및 파일 작업
- 아키텍트 모드: 시스템, 사양 및 마이그레이션 계획
- 질문 모드: 빠른 답변, 설명 및 문서
- 디버그 모드: 문제 추적, 로그 추가, 근본 원인 격리
- 사용자 지정 모드: 팀이나 워크플로우를 위한 특수 모드 구축

자세히: [모드 사용](https://docs.zoocode.dev/basic-usage/using-modes) • [사용자 지정 모드](https://docs.zoocode.dev/advanced-usage/custom-modes)

## 로컬 설정 및 개발

1. **리포지토리 복제**:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **의존성 설치**:

```sh
pnpm install
```

3. **확장 프로그램 실행**:

Qoo Code 확장 프로그램을 실행하는 방법에는 여러 가지가 있습니다:

### 개발 모드 (F5)

활성 개발을 위해 VSCode의 내장 디버깅을 사용하세요:

VSCode에서 `F5`를 누르거나 **실행** → **디버깅 시작**으로 이동하세요. 그러면 Qoo Code 확장 프로그램이 실행되는 새 VSCode 창이 열립니다.

- 웹뷰 빌드가 끝나면 **Developer: Reload Webviews**를 실행하여 변경 사항을 확인하세요.
- 핵심 확장 프로그램 변경 사항도 자동으로 핫 리로드됩니다.

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
