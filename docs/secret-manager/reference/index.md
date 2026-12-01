---
id: reference
title: Secret Manager reference
nav_title: Reference
description: How to call the Secret Manager API, every method with its permission, the fields of secrets and versions, the roles, the limits and the errors.
page_type: reference
parent: home
nav_order: 100
tags: [secret-manager, reference, api]
last_reviewed: 2026-11-30
availability: preview
---

# Secret Manager reference

For explanations, follow the links back to the concept and task pages.

## Tools

### CLI

[`origin secretmanager` commands](cli.md) lists every command with its flags. The `origin` CLI has `origin secretmanager` from v4.0.0. Secrets and versions are regional: `--project` and `--region` default as for every command; see [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region).

| Commands | Do |
|---|---|
| `create-secret`, `get-secret`, `list-secrets`, `update-secret`, `delete-secret`, `restore-secret` | Manage secrets. `delete-secret` asks for `--yes`. |
| `add-secret-version` | Adds a version. Its value is read byte for byte from `--data-file PATH`, or `-` for standard input; no argument takes the value. `--parent` takes the secret's full name. |
| `access-secret-version` | Reads a version's value and writes it byte for byte to standard output, or to `--out-file PATH`, created readable by you alone; an existing file is refused unless you give `--overwrite`. The value is never part of the printed response, in any `--output` format. |
| `get-secret-version`, `list-secret-versions`, `disable-secret-version`, `enable-secret-version`, `destroy-secret-version` | Manage versions, never their values. |

On an instance that runs as a service account, with no login session, the commands call as that service account with the credential of the metadata service. See [Read a secret from an instance](../read-from-instance.md#read-the-secret-with-the-cli).

### Terraform

The Terraform provider `origincloud` has Secret Manager from v0.39.0:

| Name | Kind | Is |
|---|---|---|
| `origincloud_secret_manager_secret` | Resource | A secret, with its tags. |
| `origincloud_secret_manager_secret_version` | Resource | A version. `enabled` disables and enables it in place; a new value is a new version, which replaces the resource. |
| `origincloud_secret_manager_secret_version` | Data source | A version by number, or `latest`, with its value in `payload`. |
| `origincloud_secret_manager_secrets`, `origincloud_secret_manager_secret_versions` | Data sources | A project's secrets in a region, and a secret's versions, without values. |

**A value Terraform handles can end up in its state, in plain text**, where anyone who can read the state can read it:

- The version resource's `payload` is stored in the state. Set `payload_wo` instead, a write-only argument, with `payload_wo_version`, which you change to add a new value: the value is sent to the API and never stored in the plan or the state. Write-only arguments need Terraform 1.11 or OpenTofu 1.11, or later. Set exactly one of `payload` and `payload_wo`.
- The version data source stores the `payload` it reads in the state of the configuration that reads it. Read values from your software, rather than through Terraform, where you can.

The provider's documentation lists every argument.

### SDKs

The Go SDK from v0.71.0, the Rust SDK from v0.69.0 and the TypeScript SDK from v0.71.0 have a Secret Manager client, with every method of the [API](#api-methods).

### MCP tools

The `secretmanager` toolset of the [hosted MCP server](../../platform/access/hosted-mcp.md) manages secrets and versions. It has no tool that reads a value: a value read by a tool would reach the agent's conversation. Read values from your software instead.

The [MCP server of the `origin` CLI](../../platform/access/mcp.md), `origin mcp serve`, has the same toolset from v4.0.0, also without the tool that reads a value.

## Call the Secret Manager API

The Secret Manager API answers at `https://secretmanager.origincloudapis.eu`, and at the regional name `https://secretmanager.eu-central1.origincloudapis.eu`. It's a preview (`v1beta1`): names and fields may still change. Every request carries an access token; with the `origin` CLI logged in, `origin id token --as-header --raw` prints the header. See [Use the REST APIs](../../platform/access/api.md).

```sh
curl -sS https://secretmanager.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/secrets \
  -H "$(origin id token --as-header --raw)"
```

The service answers in `eu-central1`. A request naming another region is refused with `BAD_REQUEST`.

## Resource names

| Resource | Name |
|---|---|
| Secret | `projects/<project-id>/regions/<region>/secrets/<secret-id>` |
| Version | `projects/<project-id>/regions/<region>/secrets/<secret-id>/versions/<version>`, where `<version>` is a number or `latest` |

Outside the Secret Manager API, such as in a role binding's list of resources or in the audit log, a secret is named by its full name, `//secretmanager.origincloudapis.eu/` followed by its name.

## API methods

Paths are relative to `https://secretmanager.origincloudapis.eu/v1beta1/`, and `<secret>` stands for `projects/<project-id>/regions/<region>/secrets/<secret-id>`. Every permission is checked on the secret, except listing and creating secrets, which are checked on the project.

| Method | HTTP | Permission | Does |
|---|---|---|---|
| `ListSecrets` | `GET projects/<project-id>/regions/<region>/secrets` | `secretmanager.secret.list` | The project's secrets in the region, by name, without values. `showDeleted` lists deleted ones too. |
| `GetSecret` | `GET <secret>` | `secretmanager.secret.get` | One secret, deleted or not, without values. |
| `CreateSecret` | `POST projects/<project-id>/regions/<region>/secrets?secretId=<secret-id>` | `secretmanager.secret.create` | Creates a secret with no version, under the id in `secretId`, with optional `tags`. |
| `UpdateSecret` | `PATCH <secret>?updateMask=tags` | `secretmanager.secret.update` | Replaces `tags`, the one field that changes. |
| `DeleteSecret` | `DELETE <secret>` | `secretmanager.secret.delete`; with `force`, also `secretmanager.secret.force_delete` | Deletes a secret for `pendingDays`, 7 to 30, or 30; with `force=true`, destroys it at once. |
| `RestoreSecret` | `POST <secret>:restore` | `secretmanager.secret.restore` | Restores a deleted secret before its `expireTime`. |
| `AddSecretVersion` | `POST <secret>:addVersion` | `secretmanager.secret_version.add` | Adds a version holding `payload.data`, `ENABLED`, which becomes `latest`. |
| `ListSecretVersions` | `GET <secret>/versions` | `secretmanager.secret_version.list` | The secret's versions, newest first, without values. `showDeleted` lists destroyed ones too. |
| `GetSecretVersion` | `GET <secret>/versions/<version>` | `secretmanager.secret_version.get` | One version, without its value. |
| `AccessSecretVersion` | `GET <secret>/versions/<version>:access` | `secretmanager.secret_version.access` | The version's value, in `payload.data`, and the version's full name, by number, in `secretVersion`. |
| `DisableSecretVersion` | `POST <secret>/versions/<version>:disable` | `secretmanager.secret_version.disable` | Disables a version: reading it is refused, and `latest` skips it. |
| `EnableSecretVersion` | `POST <secret>/versions/<version>:enable` | `secretmanager.secret_version.enable` | Enables a disabled version. |
| `DestroySecretVersion` | `POST <secret>/versions/<version>:destroy` | `secretmanager.secret_version.destroy` | Destroys a version's value at once and for good. |

The `:restore`, `:disable`, `:enable` and `:destroy` methods take a body with the `name` of the secret or version, by number. Every method that changes something takes a `requestId`, a UUID: a repeat with the same id within a day answers as the first request did and changes nothing again. Enabling an enabled version, disabling a disabled one, destroying a destroyed one and deleting a deleted secret without `force` succeed and change nothing.

## Secret fields

| Field | Description |
|---|---|
| `name` | The secret's resource name, ending in its id. |
| `state` | Output only. `ACTIVE` or `DELETED`. See [Deletion and the recovery window](../deletion.md). |
| `kmsKey` | The full name of the KMS key its values are encrypted under. Set by Secret Manager to the project's default Secret Manager key; fixed at creation. See [Encryption and the default key](../encryption.md). |
| `tags` | Labels of your own, at most 50. The `origin:name` tag is the secret's name, which the console shows. Not secret. See [Tags](../../platform/tags.md). |
| `createTime`, `updateTime` | Output only. When the secret was created and last changed. |
| `deleteTime` | Output only. For a deleted secret, when it was deleted. |
| `expireTime` | Output only. For a deleted secret, when it's destroyed with its versions. |

## Version fields

| Field | Description |
|---|---|
| `name` | The version's resource name, by number. |
| `state` | Output only. `ENABLED`, `DISABLED` or `DELETED`. See [Versions](../secrets.md#versions). |
| `createTime` | Output only. When the version was added. |
| `destroyTime` | Output only. For a destroyed version, when its value was destroyed. |

## Permissions and roles

Owner holds every Secret Manager permission; Viewer holds `get` and `list` on secrets and versions. The Secret Manager roles, assignable org-wide, on one project, or on a [list of secrets](../access.md#a-binding-limited-to-a-list-of-secrets):

| Role | Permissions | For |
|---|---|---|
| `roles/secretmanager.admin` | secrets: `get`, `list`, `create`, `update`, `delete`, `force_delete`, `restore`; versions: `get`, `list`, `add`, `access`, `enable`, `disable`, `destroy` | Full control, including reading values |
| `roles/secretmanager.editor` | secrets: `get`, `list`, `create`, `update`, `delete`, `restore`; versions: `get`, `list`, `add`, `enable`, `disable`, `destroy` | Managing secrets without reading values |
| `roles/secretmanager.secretAccessor` | versions: `access` | A workload that reads values |
| `roles/secretmanager.viewer` | secrets: `get`, `list`; versions: `get`, `list` | Reading secrets and versions, never values |

The permissions are `secretmanager.secret.<action>` and `secretmanager.secret_version.<action>`. A binding limited to a list of secrets grants nothing on `list` and `create`, which act on the project. See [Built-in roles](../../iam/roles.md) and [Assign roles](../../iam/assign-roles.md).

## Limits

| Limit | Value |
|---|---|
| Secret id | 1 to 63 characters, `[a-z][a-z0-9-]{0,62}` |
| Value of a version | 1 byte to 64 KiB (65,536 bytes) |
| Tags on a secret | 50 |
| Recovery window (`pendingDays`) | 7 to 30 whole days; 30 by default |
| Secrets in one role binding's list | 100 |
| Page size | 25 by default, at most 250 |

## Errors

| Code | When |
|---|---|
| `BAD_REQUEST` | A malformed name or field, a secret id that doesn't fit, a region the service doesn't answer in, a `kmsKey` given to CreateSecret, a value that's empty or over 64 KiB, a `pendingDays` outside 7 to 30, or `pendingDays` with `force`. The error names the field. |
| `NOT_FOUND` | A change names a secret or a version that doesn't exist, or a read names `latest` and no version is enabled. A read naming a secret or version that doesn't exist answers `SERVICE_UNAVAILABLE` instead; see [Where a request is answered](../secrets.md#where-a-request-is-answered). |
| `CONFLICT` | A secret id already taken, also by a deleted secret; reading a disabled or destroyed version; reading, adding to or changing a deleted secret; restoring a secret that isn't deleted; enabling or disabling a destroyed version; or the secret's KMS key is disabled or deleted, which the message names. |
| `FORBIDDEN` | The caller lacks the method's permission on the secret or its project, or `force` without `secretmanager.secret.force_delete`. |
| `SERVICE_UNAVAILABLE` | Retryable: a read of a secret or version the zone that answered doesn't hold, because it hasn't arrived yet or doesn't exist; the zone that answers changes is unreachable; or the KMS can't answer now. |

See [Error codes](../../platform/reference/errors.md) for how errors are returned.

## Related

- [Secrets and versions](../secrets.md)
- [Access to secrets](../access.md)
- [Troubleshoot Secret Manager](../troubleshooting/index.md)
