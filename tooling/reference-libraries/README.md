# Reference Libraries

Shallow/sparse Git clones of external reference repositories used for design intelligence, UX/component study, and AI skill sources.

**Rules:**
- These clones are gitignored because they contain nested `.git` repositories.
- Re-create or update them safely with `bash scripts/bootstrap-references.sh`.
- Never import directly from this directory into `apps/` or `packages/`.
- Never install these repositories as runtime dependencies.
- Always check the original `LICENSE` file and accessibility before adapting any snippet.
