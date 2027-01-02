# Release records

Records of releases up to 2 January 2027 were removed from the working folder on that day. Git keeps every one of them. To read one:

```
git show 1f4ca75c:feature-documentation/versions/<folder>/README.md
git ls-tree --name-only 1f4ca75c feature-documentation/versions/
```

A release is now recorded in three short places: its commits, the log in [CORE-FLOW-WORKSPACE.md](../CORE-FLOW-WORKSPACE.md) and the deployment list in [vercel.md](../backend-system/vercel.md). Add a folder here only when a release has open items that need their own list, as the [second-pass audit](2026-12-08-second-pass-audit/README.md) does.
