---
id: secrets
title: Secrets and versions
description: What a secret and its versions are, how latest is chosen, which zone answers each request, and what the audit log records about them.
page_type: concept
parent: home
nav_order: 10
tags: [secret-manager, secrets]
last_reviewed: 2026-11-27
availability: preview
---

# Secrets and versions

A secret is a name for one value that changes over time, such as a database password. The value itself lives in the secret's versions: each version holds one value, which never changes. To change the value, you add a version.

## Secrets

A secret belongs to a project and a region. Its name is `projects/<project-id>/regions/<region>/secrets/<secret-id>`, and its full name, which role bindings and the audit log use, is `//secretmanager.origincloudapis.eu/` followed by that name.

You choose the secret id when you create the secret, so that people and configuration can refer to it by a name they know. The id is 1 to 63 characters: lowercase letters, digits and hyphens, starting with a letter, such as `billing-db-password`. It can't be changed. An id stays taken while a secret has it, including a deleted secret during its [recovery window](deletion.md).

A secret holds:

| Field | Means |
|---|---|
| `name` | The secret's name, ending in its id. |
| `state` | `ACTIVE`, or `DELETED` during its recovery window. See [Deletion and the recovery window](deletion.md). |
| `kmsKey` | The KMS key every version's value is encrypted under. See [Encryption and the default key](encryption.md). |
| `tags` | Labels of your own, at most 50. `origin:name` is the name the console shows. Tags aren't secret: never put a secret value in one. |
| `createTime`, `updateTime` | When the secret was created and last changed. |
| `deleteTime`, `expireTime` | For a deleted secret: when it was deleted, and when it's destroyed for good. |

Reading or listing a secret never returns a value. Only [AccessSecretVersion](reference/index.md#api-methods) does.

## Versions

A version is named `projects/<project-id>/regions/<region>/secrets/<secret-id>/versions/<version>`. Versions are numbered from 1, in the order they're added, and a number is never given to another version, not even after the version is destroyed.

A value is any bytes, 1 byte to 64 KiB (65,536 bytes). Text is stored as its UTF-8 bytes. In JSON, a value is base64, as every bytes field is.

```mermaid
stateDiagram-v2
  accTitle: Version states
  accDescr: A version is added enabled. Disabling and enabling move it between enabled and disabled. Destroying an enabled or disabled version makes it deleted, for good.
  [*] --> ENABLED: AddSecretVersion
  ENABLED --> DISABLED: DisableSecretVersion
  DISABLED --> ENABLED: EnableSecretVersion
  ENABLED --> DELETED: DestroySecretVersion
  DISABLED --> DELETED: DestroySecretVersion
  DELETED --> [*]
```

| State | Means |
|---|---|
| `ENABLED` | Its value can be read. |
| `DISABLED` | Reading its value is refused with `CONFLICT` until it's enabled again. Use it to check that nothing still reads an old value before you destroy it. |
| `DELETED` | Its value is destroyed, at once and for good. Reading it is refused with `CONFLICT`. The version stays listed when you ask for destroyed versions, with its `destroyTime`. |

Every version counts toward the bill until it's destroyed, enabled or disabled. To stop paying for an old value, destroy it.

## latest

A request may name `versions/latest` instead of a number. `latest` is the newest `ENABLED` version: adding a version makes it `latest` at once, and disabling or destroying the newest version makes the next older enabled one `latest`. A secret with no enabled version has no `latest`, and reading it is refused with `NOT_FOUND`.

A response always names the version by its number, also when the request named `latest`, so your software can log which version it read without logging the value.

## Where a request is answered

Every availability zone of a secret's region keeps a copy of the region's secrets and answers reads from it, without asking another zone: AccessSecretVersion, GetSecret, ListSecrets, GetSecretVersion and ListSecretVersions. So reading values keeps working while any one zone of the region is down.

Changes, such as creating a secret, adding a version or disabling one, are answered by one zone of the region. While it's unreachable, they're refused with [`SERVICE_UNAVAILABLE`](../platform/reference/errors.md#service_unavailable) and can be retried; reads carry on.

A change reaches the region's other zones within about a second. Until it has reached the zone that answers your read:

- Reading a version by its number is refused with `SERVICE_UNAVAILABLE`, never `NOT_FOUND`: retry it. So a program that reads the number AddSecretVersion answered always gets that version, or a retryable error.
- Reading `latest` may still return the version before it. If your software must use the value you just added, read it by number.

A zone's copy can't tell a secret or a version that was never created from one still on its way, so a read naming one that doesn't exist is refused with `SERVICE_UNAVAILABLE` too. If a read is still refused after a few seconds of retries, check the name: the project, the region, the secret id and the version number. Only a change, such as adding a version to a secret that doesn't exist, answers `NOT_FOUND`.

A value travels between the API and the zone that answers encrypted for that one request. It exists in plaintext only in the memory of the zone answering, never in a database or a log.

## Audit

Every change to a secret and every read of a value is recorded in the organization's [audit log](../iam/audit-log.md), with the caller, the secret's full name as the target, and the version number in `details`. A read made with an instance's credential also names the instance, by its full name, in `details.instance`. Values are never recorded.

| Action | Recorded when |
|---|---|
| `secretmanager.secrets.create` | A secret is created. |
| `secretmanager.secrets.updateTags` | A secret's tags change. |
| `secretmanager.secrets.delete` | A secret is deleted; `details` holds `pending_days`, or `force`. |
| `secretmanager.secrets.restore` | A deleted secret is restored. |
| `secretmanager.secrets.destroy` | A deleted secret is destroyed at the end of its recovery window, with the platform as the actor. |
| `secretmanager.secretVersions.add` | A version is added. |
| `secretmanager.secretVersions.access` | A version's value is read. |
| `secretmanager.secretVersions.enable`, `.disable`, `.destroy` | A version is enabled, disabled or destroyed. |

A read or a change that Secret Manager refuses on a secret you may see is recorded too, with outcome `FAILED` and a `reason` in `details`:

| `reason` | Refused because |
|---|---|
| `secret_deleted` | the secret is deleted |
| `version_disabled` | the version is disabled |
| `version_destroyed` | the version is destroyed |
| `no_enabled_version` | the request named `latest`, and no version is enabled |
| `key_not_usable` | the secret's KMS key is disabled or deleted |
| `invalid_request` | the request doesn't fit, such as a value over 64 KiB |
| `does_not_open` | the stored value didn't decrypt; this is a platform fault, so report the correlation ID |

A change refused for lack of a permission is recorded as a [denied attempt](../iam/audit-log.md#denied-attempts) instead. A read refused for lack of a permission isn't recorded.

## Related

- [Create a secret](create-secret.md)
- [Add and read a version](add-version.md)
- [Secret Manager reference](reference/index.md)
