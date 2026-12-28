# Real Balance — Repository Rules

## Pull Before Starting Work
Before starting any task or making changes in this repository:
1. Check the working tree (`git status`) and pull the latest changes from the remote (`git pull --ff-only` on the current branch) so the session has the newest code version across accounts.
2. If local uncommitted changes or a diverged branch block a fast-forward pull, pause and report the status to the user before proceeding (do not overwrite or discard local work).

## Auto-Commit and Push
After completing any code change in this repository:
1. Run `npm run lint` and `npm run build` (when JS/JSX/CSS/config files were modified) and fix any errors before committing.
2. Stage only the files relevant to the change (do not commit `.env`, secrets, or untracked temporary files).
3. Commit with a clear, concise commit message describing the change.
4. Push to the current branch's remote (e.g. `git push`), unless the user explicitly asks not to commit/push or verification fails.
5. Report the commit hash and pushed branch in the final response.
6. After each push to `main`, verify that the `Deploy Real Balance to GitHub Pages` workflow ran for that commit and completed successfully. If the push did not start a run, trigger the workflow with `gh workflow run deploy.yml --ref main`; report any approval requirement or deployment failure instead of claiming the web app was updated.
