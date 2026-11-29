---
id: delete-restore
title: Delete and restore a secret
description: Delete a secret with a recovery window of 7 to 30 days, restore it before the window ends, or delete it at once with force.
page_type: task
parent: home
nav_order: 90
tags: [secret-manager, secrets, api]
last_reviewed: 2026-11-27
availability: preview
---

# Delete and restore a secret

Deleting a secret stops every read of it at once, and keeps it for a recovery window in which you can restore it. For what the window means, see [Deletion and the recovery window](deletion.md).

## Before you begin

- `secretmanager.secret.delete` on the secret to delete it, and `secretmanager.secret.restore` to restore it. `roles/secretmanager.editor` holds both.
- To delete a secret at once, `secretmanager.secret.force_delete` as well. Owner and `roles/secretmanager.admin` hold it.
- Check that no software still reads the secret: look in the audit log for recent `secretmanager.secretVersions.access` entries on it. See [Audit log](../iam/audit-log.md).

## Delete a secret

Delete it with a recovery window of 7 days, in `pendingDays`. Leave `pendingDays` out for 30 days.

```sh
curl -sS -X DELETE \
  "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password?pendingDays=7" \
  -H "$(origin id token --as-header --raw)"
```

The response is the secret, `DELETED`, with `deleteTime` and `expireTime`. From now on, reading its values is refused with `CONFLICT`. Deleting it again changes nothing.

A `pendingDays` outside 7 to 30 is refused with `BAD_REQUEST`.

## Restore a secret

Before its `expireTime`, restore it:

```sh
curl -sS -X POST \
  "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password:restore" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"name": "projects/<project-id>/regions/eu-central1/secrets/billing-db-password"}'
```

The response is the secret, `ACTIVE`, with every version in the state it had. Software that read it reads it again at once. A secret that isn't deleted is refused with `CONFLICT`. Once its `expireTime` has passed, the secret is destroyed and can't be restored.

To find a deleted secret, list the region's secrets with `showDeleted=true`:

```sh
curl -sS "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets?showDeleted=true" \
  -H "$(origin id token --as-header --raw)"
```

## Delete a secret at once

> **Warning:** A force deletion destroys the secret and every version for good. It can't be restored.

Delete with `force=true`, without `pendingDays`:

```sh
curl -sS -X DELETE \
  "https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets/billing-db-password?force=true" \
  -H "$(origin id token --as-header --raw)"
```

This also destroys a secret already in its recovery window, and frees its id at once. Without `secretmanager.secret.force_delete`, it's refused with `FORBIDDEN`. With `pendingDays` too, it's refused with `BAD_REQUEST`.

## Related

- [Deletion and the recovery window](deletion.md)
- [Delete a project](../platform/organizations/projects.md#delete-a-project)
