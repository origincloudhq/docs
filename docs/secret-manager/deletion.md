---
id: deletion
title: Deletion and the recovery window
description: What happens when a secret is deleted, how long it can be restored, what force deletion does, and how a project with secrets is deleted.
page_type: concept
parent: home
nav_order: 40
tags: [secret-manager, secrets]
last_reviewed: 2026-11-27
availability: preview
---

# Deletion and the recovery window

Deleting a secret doesn't destroy it at once. It's kept for a recovery window of 7 to 30 days, 30 unless you choose otherwise, during which nobody can read it and you can restore it as it was. At the end of the window it's destroyed with every version, for good.

```mermaid
stateDiagram-v2
  accTitle: Secret states
  accDescr: A secret is created active. Deleting it makes it deleted for its recovery window, during which restoring makes it active again. At its expire time it's destroyed. Deleting with force destroys it at once, active or deleted.
  [*] --> ACTIVE: CreateSecret
  ACTIVE --> DELETED: DeleteSecret
  DELETED --> ACTIVE: RestoreSecret, before expireTime
  DELETED --> [*]: expireTime, destroyed
  ACTIVE --> [*]: DeleteSecret with force
  DELETED --> [*]: DeleteSecret with force
```

## During the recovery window

A deleted secret has `state` `DELETED`, the time it was deleted in `deleteTime`, and the time it will be destroyed in `expireTime`. Until then:

- Reading any of its values is refused with [`CONFLICT`](../platform/reference/errors.md#conflict), and so is adding a version or changing its tags.
- It's listed only when you ask for deleted secrets (`showDeleted`). GetSecret still returns it.
- Its id stays taken: creating a secret with the same id is refused with `CONFLICT`, and the message names RestoreSecret and `force` as the ways out.
- Its versions keep their states and still count toward the bill.
- Role bindings that list it keep listing it.

RestoreSecret makes it `ACTIVE` again, with every version in the state it had. Software that read it before reads it again at once. See [Delete and restore a secret](delete-restore.md).

## At the end of the window

At `expireTime` the secret and every version are destroyed: nothing can read their values again, and the id is free for a new secret. The audit log records `secretmanager.secrets.destroy`, with the platform as the actor.

## Force deletion

A deletion with `force` destroys the secret and every version at once, with no recovery window, and frees the id. It also destroys a secret that's already deleted. It needs `secretmanager.secret.force_delete` beside `secretmanager.secret.delete`: Owner and `roles/secretmanager.admin` hold it, `roles/secretmanager.editor` doesn't. A force deletion can't be undone.

To stop serving one value without touching the rest of the secret, disable or destroy that version instead. See [Rotate a secret by hand](rotate-secret.md).

## Deleting a project

A project that holds a secret that isn't deleted can't be deleted: the deletion is refused with `CONFLICT`, naming the secret. Delete the project's secrets first. A secret in its recovery window doesn't block the project's deletion; it's destroyed when its window ends. The project's [default Secret Manager key](encryption.md#the-default-secret-manager-key) is deleted with the project. See [Delete a project](../platform/organizations/projects.md#delete-a-project).

## Related

- [Delete and restore a secret](delete-restore.md)
- [Secrets and versions](secrets.md)
