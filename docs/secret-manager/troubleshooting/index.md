---
id: troubleshooting
title: Troubleshoot Secret Manager
nav_title: Troubleshooting
description: Fixes for common Secret Manager problems - refused reads, retryable errors that don't go away, an id that's taken, and an old value read after a change.
page_type: troubleshooting
parent: home
nav_order: 110
tags: [secret-manager, troubleshooting]
last_reviewed: 2026-11-27
availability: preview
---

# Troubleshoot Secret Manager

## A read answers FORBIDDEN

**Cause:** no role binding gives the caller `secretmanager.secret_version.access` on this secret. A binding limited to a list of secrets covers only the secrets it lists, by their full names, in its project.

**Fix:** list the bindings that apply to the secret, and check that one of them names the caller with `roles/secretmanager.secretAccessor`, `roles/secretmanager.admin` or Owner:

```sh
origin iam list-role-bindings --organization <org-id> \
  --resource //secretmanager.origincloudapis.eu/projects/<project-id>/regions/eu-central1/secrets/<secret-id>
```

For an instance, the caller is its service account: check the instance's `serviceAccount`. `roles/secretmanager.viewer` and `roles/secretmanager.editor` never read values. See [Access to secrets](../access.md).

## A read keeps answering SERVICE_UNAVAILABLE

**Cause:** the zone that answered doesn't hold the secret or the version. Right after a change, that's because the change hasn't arrived yet; it normally does within a second. If it goes on, the name is wrong: a zone can't tell a secret that doesn't exist from one on its way, so it never answers `NOT_FOUND` to a read.

**Fix:** retry with a growing delay. If the refusal outlasts a few seconds, check every part of the name: the project id, the region, the secret id and the version number. ListSecrets and ListSecretVersions show what exists. See [Where a request is answered](../secrets.md#where-a-request-is-answered).

## latest answers the previous value

**Cause:** the version was added less than about a second ago, and the zone that answered hasn't received it yet.

**Fix:** read the version by the number AddSecretVersion answered. Software that reads `latest` picks the new version up on its next read.

## A read answers CONFLICT

**Cause:** one of the following, which the message names:

- The version is disabled or destroyed.
- The secret is deleted and in its recovery window.
- The secret's KMS key is disabled or deleted.

**Fix:** read the version with GetSecretVersion and the secret with GetSecret. Enable a disabled version, or read another one; a destroyed version can't be read again. Restore a deleted secret before its `expireTime`; see [Delete and restore a secret](../delete-restore.md). For the key, see [When the key can't be used](../encryption.md#when-the-key-cant-be-used).

## latest answers NOT_FOUND

**Cause:** no version of the secret is enabled: it has none yet, or every one is disabled or destroyed.

**Fix:** add a version, or enable a disabled one. See [Add and read a version](../add-version.md).

## CreateSecret answers CONFLICT

**Cause:** the id is taken in the project and region, by a secret that exists or by a deleted one still in its recovery window.

**Fix:** list secrets with `showDeleted=true`. Restore the deleted secret with RestoreSecret, or choose another id. To free the id at once, delete the old secret with `force`, which destroys it for good. See [Deletion and the recovery window](../deletion.md).

## CreateSecret answers BAD_REQUEST on secret.kmsKey

**Cause:** a secret can't name a KMS key of your own yet.

**Fix:** leave `kmsKey` out. The secret is encrypted under the project's default Secret Manager key. See [Encryption and the default key](../encryption.md).

## A change answers SERVICE_UNAVAILABLE

**Cause:** the zone that answers changes in the region is unreachable. Reads carry on in the other zones.

**Fix:** retry the change with the same `requestId`, with a growing delay. A retry with the same `requestId` never makes a second secret or version.

## An instance can't reach Secret Manager

**Cause:** its subnet has no route to the internet. Instances reach Secret Manager at its public address.

**Fix:** give the subnet a route through an Internet Gateway or a NAT gateway. See [Read a secret from an instance](../read-from-instance.md).

## Related

- [Secret Manager reference](../reference/index.md)
- [Error codes](../../platform/reference/errors.md)
