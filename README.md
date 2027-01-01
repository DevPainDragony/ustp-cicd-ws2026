
# USTP CI/CD Tetris – Vector Blocks

[![Build](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/build.yml/badge.svg?branch=main&event=push)](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/build.yml)
[![Publish](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/publish.yml/badge.svg)](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/publish.yml)
[![Release](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/release.yml/badge.svg)](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/release.yml)
![Coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fdevpaindragony.github.io%2Fustp-cicd-ws2026%2Fcoverage-badge.json)
[![Spellcheck](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/spellcheck.yml/badge.svg?event=pull_request)](https://github.com/DevPainDragony/ustp-cicd-ws2026/actions/workflows/spellcheck.yml)
A browser-playable Tetris game built with TypeScript and Vite.

This repository was created as part of the Continuous
Integration and Continuous Delivery practical assignment
at USTP.

## Play online

[Play Tetris on GitHub Pages](https://devpaindragony.github.io/ustp-cicd-ws2026/)

## Blast Mode

Toggle **BLAST MODE** in the controls panel. Every 12th piece becomes a bomb
that cannot be held; when it lands it blasts a diamond-shaped crater (radius 2)
out of your stack for bonus points, but leaves holes behind. Blast Mode keeps
its own best score.

## Developer instructions

### Prerequisites

- Node.js 24
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/DevPainDragony/ustp-cicd-ws2026.git
cd ustp-cicd-ws2026
npm ci
```

### Start the development server

```bash
npm run dev
```

### Build the application

```bash
npm run build
```

The production build is generated in the `dist/` directory.

### Preview the production build

```bash
npm run preview
```

### Run unit tests

```bash
npm test
```

### Run tests with code coverage

```bash
npm run test:coverage
```

The coverage report is generated in the `coverage/` directory.
Open `coverage/index.html` to inspect the results.

## CI/CD pipeline

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| Build | Push to main and pull requests | Build, test and upload artifacts |
| Publish | Manual | Deploy the application to GitHub Pages |
| Release | Version tag | Create a release with build artifacts |

Unit tests are executed on Windows and Ubuntu.
Test results and coverage reports are available as workflow artifacts.

Dependabot checks for dependency updates weekly and groups
them into a combined pull request.

## How to play

| Action | Keys |
| --- | --- |
| Move | Left / Right or A / D |
| Soft drop | Down or S |
| Rotate | Up / X or W |
| Hard drop | Space |
| Hold piece | C or Shift |
| Pause / resume | P or Escape |
| Restart after game over | Enter |

On small screens, use the touch controls below the board.

## Technologies

- TypeScript
- Vite
- Vitest
- GitHub Actions
- GitHub Pages
- Dependabot
