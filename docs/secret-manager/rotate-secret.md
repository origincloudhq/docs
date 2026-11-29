---
id: rotate-secret
title: Rotate a secret by hand
description: Change a secret's value without an outage - add a new version, move your software to it, disable the old version, then destroy it.
page_type: task
parent: home
nav_order: 80
tags: [secret-manager, secrets, api]
last_reviewed: 2026-11-27
availability: preview
---

# Rotate a secret by hand

To rotate a secret, you change the credential where it's used, such as a database user's password, and store the new value as a new version. Secret Manager doesn't rotate for you and doesn't change the credential at its source.

> **Not yet available.** Secret Manager doesn't schedule rotations or notify you when one is due. Rotate on your own schedule.

```mermaid
flowchart LR
  accTitle: Rotating a secret by hand
  accDescr: Add the new value as a version, move the software to it, disable the old version and watch for refused reads, then destroy the old version.
  a[Add version N+1] --> b[Software reads latest or N+1]
  b --> c[Disable version N]
  c --> d{Refused reads of N?}
  d -->|none| e[Destroy version N]
  d -->|some| f[Enable N again and move that software]
  f --> c
```

## Before you begin

- `secretmanager.secret_version.add`, `.disable`, `.enable` and `.destroy` on the secret. `roles/secretmanager.editor` holds them.
- `iam.audit_log.list` on the organization, to check for refused reads.

## Add the new value

1. Create the new credential at its source, such as a second password for the database user, so the old and the new one both work for a while.

2. Add the new value as a version, as in [Add and read a version](add-version.md#add-a-version). Note its number, `<new>`. It's `latest` from now on.

## Move your software to the new value

Software that reads `latest` picks up the new version the next time it reads the secret. Software that reads a version number needs its configuration changed to `<new>`. Restart or reload each program as it needs.

## Disable the old version

1. Disable the version you replaced, `<old>`:

   ```sh
   curl -sS -X POST \
     "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/<old>:disable" \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"name": "projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/<old>"}'
   ```

2. Watch the audit log for `secretmanager.secretVersions.access` entries on the secret with outcome `FAILED` and reason `version_disabled`. Each one names the caller, and the instance for an instance's credential, that still reads the old value. See [Audit log](../iam/audit-log.md).

3. If something still needs it, enable `<old>` again with `:enable`, the same request as `:disable`, and move that software first.

## Retire the old value

1. Once nothing reads `<old>`, revoke the old credential at its source.

2. Destroy the old version. Its value is gone at once and for good, and it stops counting toward the bill:

   ```sh
   curl -sS -X POST \
     "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/<old>:destroy" \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{"name": "projects/<project-id>/regions/eu-central1/secrets/billing-db-password/versions/<old>"}'
   ```

   The response shows the version `DELETED`, with its `destroyTime`. Destroying it can't be undone.

## Related

- [Secrets and versions](secrets.md#versions)
- [Add and read a version](add-version.md)
