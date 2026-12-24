# Real Balance — Repository Rules

## Auto-Commit and Push
After completing any code change in this repository:
1. Run `npm run lint` and `npm run build` (when JS/JSX/CSS/config files were modified) and fix any errors before committing.
2. Stage only the files relevant to the change (do not commit `.env`, secrets, or untracked temporary files).
3. Commit with a clear, concise commit message describing the change.
4. Push to the current branch's remote (e.g. `git push`), unless the user explicitly asks not to commit/push or verification fails.
5. Report the commit hash and pushed branch in the final response.
