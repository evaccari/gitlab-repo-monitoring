# GitLab Repo Monitoring

## What is this project

A small TypeScript script that helps keep GitLab repositories tidy by reporting:

- stale branches (non-protected branches with no commits in >30 days), and
- open issues older than 30 days

It automatically creates a monthly issue in the target project that lists stale items per responsible user.

## Features

- Detects and lists stale branches and old open issues
- Groups items by responsible user (assignee or author)
- Creates a monthly GitLab issue with the report and closes the previous monitoring issue

## Requirements

- Node.js (v16+ recommended)
- pnpm to install dependencies

## Setup

1. Install dependencies

```bash
pnpm install
```

2. Configure the monitoring username

Open `src/gitlab/monitoring.ts` and replace the `static #USERNAME = '<username>'` placeholder with the GitLab username used to create the report issues (so the script can identify and close previous monitoring issues).

## Usage

Run the script with the GitLab host, a personal access token and the project ID as arguments:

```bash
pnpm start -- https://gitlab.com "<PERSONAL_ACCESS_TOKEN>" <PROJECT_ID>
```

Example:

```bash
pnpm start -- https://gitlab.com "glpat-xxxx" 229
```

Notes:
- The script expects the repository's project ID (not the project path).
- You can schedule this command monthly in your CI/CD or a cron job.

## Development

- Type checking: `pnpm typecheck`
- Linting: `pnpm lint`
- The main entry is `src/gitlab/monitoring.ts`

## Limitations & Notes

- This project is provided as an example and is not actively maintained.
- There is no open contribution policy — the repository is archived and provided for inspiration only.
- Use at your own risk and adapt to your needs.

## License

No license file is included; please treat this repository as an archived example.
