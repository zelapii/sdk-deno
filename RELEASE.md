# Release Guide

This document describes how to release `@zelapi/sdk` (Deno/JSR).

## Versioning

- Follow Semantic Versioning (`MAJOR.MINOR.PATCH`).
- Update version in `deno.json`.
- Ensure changelog/release notes reflect user-visible changes.

## Pre-release Checklist

- [ ] Working tree clean except intended release changes
- [ ] `deno task check` passes
- [ ] `deno task test` passes
- [ ] `deno task doc` passes
- [ ] `deno publish --dry-run` passes
- [ ] README/examples/docs updated
- [ ] No secrets, tokens, or sensitive data in repo or logs
- [ ] License metadata is correct (`Apache-2.0`)

## Verify

```bash
deno task check
deno task test
deno task doc
deno publish --dry-run
```

## Publish to JSR

Authenticate with JSR, then publish:

```bash
deno publish
# or non-interactive:
deno publish --token "$JSR_TOKEN"
```

## Git Tag and GitHub Release

After publishing:

```bash
git tag vX.Y.Z
git push origin vX.Y.Z
```

Create a GitHub Release for the tag with:
- Summary
- Breaking changes (if any)
- New features
- Fixes
- Migration notes

## Post-release

- [ ] Verify package on JSR
- [ ] Verify import in a clean Deno project
- [ ] Verify README badges/links
- [ ] Announce release if needed
