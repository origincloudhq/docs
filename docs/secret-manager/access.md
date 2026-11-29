---
id: access
title: Access to secrets
description: How role bindings decide who reads which secret, how to limit a binding to a list of secrets, and why reading metadata never reveals a value.
page_type: concept
parent: home
nav_order: 30
tags: [secret-manager, iam, roles]
last_reviewed: 2026-11-27
availability: preview
---

# Access to secrets

Who may read a secret's value, and who may manage it, is decided by role bindings, like every other permission on Origin Cloud. What Secret Manager adds is that a binding can cover exactly the secrets it lists, so a workload reads its own secrets and none of the project's others.

## Values and metadata are separate permissions

Reading a value needs `secretmanager.secret_version.access`. Every other method, reading and listing secrets and versions included, needs another permission and never returns a value. So a person can see which secrets exist, their versions and when each was added, without being able to read one.

| Role | Reads values | Manages secrets and versions |
|---|---|---|
| `roles/secretmanager.secretAccessor` | Yes | No; it can't even list secrets |
| `roles/secretmanager.viewer` | No | No; reads secrets and versions |
| `roles/secretmanager.editor` | No | Yes, except deleting a secret at once |
| `roles/secretmanager.admin` | Yes | Yes, including deleting a secret at once (`force_delete`) |

Owner holds every Secret Manager permission. Viewer reads secrets and versions but never a value. Restoring a deleted secret needs `secretmanager.secret.restore`, which `secretmanager.secret.delete` doesn't include. For every permission, see [Permissions and roles](reference/index.md#permissions-and-roles) and [Built-in roles](../iam/roles.md#rolessecretmanageradmin).

## A binding limited to a list of secrets

A role binding on a project, or on the whole organization, can list up to 100 secrets by their full names, `//secretmanager.origincloudapis.eu/projects/<project-id>/regions/<region>/secrets/<secret-id>`. It then grants its role on those secrets alone: on their versions, and on reading, changing, deleting and restoring them. It grants nothing on the project's other secrets, and nothing on the project itself, so it never lets its member list or create secrets.

```mermaid
flowchart LR
  accTitle: A binding limited to one secret
  accDescr: A service account holds Secret Accessor on the project, limited to the secret billing-db-password. It reads that secret's values, and is refused on the project's other secret, payments-api-key.
  sa[Service account of a workload] --> b[Binding: Secret Accessor, project, lists billing-db-password]
  b -->|reads| s1[Secret billing-db-password]
  b -. refused .-> s2[Secret payments-api-key]
```

A list names secrets, not secret objects: a secret deleted and later created again under the same id is covered again. To add or remove a secret, replace the binding's list; the member keeps access to every secret in both the old and the new list while the change applies. See [Limit a binding to a list of resources](../iam/assign-roles.md#limit-a-binding-to-a-list-of-resources) and [Add or remove a resource from a binding](../iam/assign-roles.md#add-or-remove-a-resource-from-a-binding).

To see who may access one secret, list the role bindings that apply to it: those listing it, and those without a list on its project or organization. To check what you may do on one secret, test your permissions on its full name. See [Check access](../iam/check-access.md).

## Workloads

Give software its own service account and bind `roles/secretmanager.secretAccessor` to it, listing the secrets it reads. An instance that runs as a `WORKLOAD` service account gets that account's credential from its metadata service, so it reads its secrets with nothing stored on the machine. See [Read a secret from an instance](read-from-instance.md).

A read made with an instance's credential is recorded in the audit log with the service account as the actor and the instance in `details.instance`.

## Refusals

A request without the permission it needs is refused with [`FORBIDDEN`](../platform/reference/errors.md#forbidden), naming the permission. A secret you hold no permission on is refused the same way whether it exists or not.

## Related

- [Access model](../iam/access-model.md#bindings-limited-to-a-list-of-resources)
- [Read a secret from an instance](read-from-instance.md)
- [Built-in roles](../iam/roles.md)
