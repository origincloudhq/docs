---
id: assign-roles
title: Assign and revoke roles
description: Bind a built-in or custom role to a user, an email address or a service account org-wide or in one project, change a binding's resources, and revoke it.
page_type: task
parent: home
nav_order: 30
tags: [iam, roles, cli, api]
last_reviewed: 2027-01-01
---

# Assign and revoke roles

Assign a role to give a user or service account access, and revoke it to take that access away. In the `origin iam` commands and the REST API, each assignment is a role binding: one role for one member, org-wide or in one project. A change takes effect within seconds. You can name a user by their email address: if they have no Origin Cloud account yet, the binding waits for them as a [pending role binding](#pending-role-bindings) and the platform emails them an invitation. In a project, a binding to an email address is always such an invitation; see [Invite people into a project](#invite-people-into-a-project).

## Before you begin

- A `roles/owner` or `roles/iam.editor` assignment where the binding goes: org-wide for any binding, or on the project for a binding in that project. You also need every permission of the role you assign or revoke at the scope of the binding. For example, an Owner needs `roles/billing.administrator` as well to assign a billing role. See [Who can assign a role](access-model.md#who-can-assign-a-role).
- Your organization ID (`<org-id>`) and, for a project-scoped binding, the project ID (`<project-id>`).
- The member, one of:
  - A user by email address, `user:<email>`, such as `user:jane@example.com`. Org-wide, if one enabled account has verified the address, the binding is made to that account. If none has, the binding is pending until someone signs up with the address; see [Pending role bindings](#pending-role-bindings). In a project, the binding is always pending until the address's account accepts it; see [Invite people into a project](#invite-people-into-a-project).
  - A member by its full name: a user, `//iam.origincloudapis.eu/users/<user-id>`, one of the organization's service accounts, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`, or of its projects', `//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>`, or a platform service agent such as `//iam.origincloudapis.eu/serviceAgents/compute`, which can hold only the roles its service needs.

  To find a user's full name by their verified address without granting anything, run `origin iam lookup-user --email jane@example.com --organization //resourcemanager.origincloudapis.eu/organizations/<org-id>`. See [Principals](access-model.md#principals) and [Service agents](service-agents.md).

## Assign a role

1. Find the role's name, such as `roles/iam.editor` for IAM Editor; a binding takes its full name, `//iam.origincloudapis.eu/roles/iam.editor`. The command lists every built-in role with its permissions.

   ```sh
   origin iam list-roles
   ```

   For the permissions of each role, see [Built-in roles](roles.md). To bind a role you made yourself, use its full name, such as `//iam.origincloudapis.eu/organizations/<org-id>/roles/deployer`. An organization's custom role can be bound anywhere in the organization. A project's custom role can be bound only in that project. See [Bind a custom role](custom-roles.md#bind-a-custom-role).

2. Bind the role to the member. A binding under the organization, as here, is org-wide.

   ```sh
   origin iam create-role-binding --organization <org-id> \
     --member //iam.origincloudapis.eu/users/<user-id> \
     --role //iam.origincloudapis.eu/roles/viewer
   ```

   To name a user by email address, pass `--member user:jane@example.com`. The answer's `member` is the user's full name when the address has an account, and `user:jane@example.com` with `state` `PENDING` when it has none.

   To grant the role in one project only, create the binding under the project instead of the organization; see [Grant access in a project](#grant-access-in-a-project). See [Role assignments and scopes](access-model.md#role-assignments-and-scopes). To let someone impersonate one service account alone, bind `roles/iam.service-account-token-creator` limited to that account; see [Grant impersonation of one service account](service-accounts.md#grant-impersonation-of-one-service-account). To limit the binding to some resources of its organization or project, add `--resource` with each one's full name; see [Limit a binding to a list of resources](#limit-a-binding-to-a-list-of-resources).

3. Verify the binding. The output lists the member's bindings in the organization and its projects, each with its role.

   ```sh
   origin iam list-role-bindings --organization <org-id> --member //iam.origincloudapis.eu/users/<user-id>
   ```

The platform refuses the binding, and changes nothing, in these cases:

- The user has no enabled account, or the service account is another organization's: [`NOT_FOUND`](../platform/reference/errors.md#not_found).
- The member or role isn't a full name or, for the member, `user:<email>`, such as `roles/viewer` or a bare `jane@example.com`: [`BAD_REQUEST`](../platform/reference/errors.md#bad_request).
- The address in `user:<email>` isn't one plain address, `local@domain`: one with a display name, such as `user:Jane <jane@example.com>`, a list of addresses, quotes, spaces or any of `< > , ; : " \ ( ) [ ]`: [`BAD_REQUEST`](../platform/reference/errors.md#bad_request), naming `roleBinding.member`.
- More than one account has verified the address: [`CONFLICT`](../platform/reference/errors.md#conflict). Bind the user by their full name instead.
- The member already holds the role at that scope with the same list of resources, or both bindings have none: [`CONFLICT`](../platform/reference/errors.md#conflict), naming the binding they hold. A retry of the command with the same `--request-id` within a day returns the binding the first one created instead.
- The role has permissions you don't hold yourself at that scope: [`FORBIDDEN`](../platform/reference/errors.md#forbidden).
- The member is a deleted service account: [`BAD_REQUEST`](../platform/reference/errors.md#bad_request).
- The role is a custom role of another organization, or doesn't exist: [`NOT_FOUND`](../platform/reference/errors.md#not_found). A project's custom role bound outside its project: `BAD_REQUEST`. A deleted custom role: `FAILED_PRECONDITION`. See [Bind a custom role](custom-roles.md#bind-a-custom-role).

## Revoke a role

1. Find the binding's ID in the member's bindings.

   ```sh
   origin iam list-role-bindings --organization <org-id> --member //iam.origincloudapis.eu/users/<user-id>
   ```

2. Delete the binding. Deleting can't be undone, so the command needs `--yes`.

   ```sh
   origin iam delete-role-binding --organization <org-id> \
     --role-binding <role-binding-id> --yes
   ```

3. Optionally, run `list-role-bindings` again to check that the binding is gone.

Deleting a pending binding withdraws the invitation; see [Pending role bindings](#pending-role-bindings). Deleting a binding removes that one binding only, whoever created it: another binding of the same role at another scope stays. Deleting a binding needs `iam.role.revoke` on its organization or project and every permission of its role at its scope, so a binding of a role with permissions you don't hold yourself is refused with [`FORBIDDEN`](../platform/reference/errors.md#forbidden).

If the binding is the organization's last org-wide `roles/owner` binding, the platform refuses with [`CONFLICT`](../platform/reference/errors.md#conflict) and removes nothing. Bind `roles/owner` org-wide to someone else first. See [The last owner is protected](access-model.md#the-last-owner-is-protected).

To take away every role a member holds in the organization, delete each of their bindings, or [remove the member](manage-members.md#remove-a-member) in the console.

## Pending role bindings

A role granted to an email address that hasn't accepted it yet is a pending role binding. Org-wide, you create one with `create-role-binding --member user:<email>` when no enabled account has verified the address. In a project, every binding to an email address is created pending; see [Invite people into a project](#invite-people-into-a-project). The platform then emails the address an invitation. Delivery is best effort: a bounced or delayed email doesn't affect the binding.

```sh
origin iam create-role-binding --organization <org-id> \
  --member user:jane@example.com \
  --role //iam.origincloudapis.eu/roles/viewer
```

`list-role-bindings` and the REST API show a pending binding with `state` `PENDING` and the address as its member, `user:<email>`, as you typed it. An active binding has `state` `ACTIVE`.

A pending binding grants nothing and counts toward no permission check. It covers the whole organization or the whole project it is under, never a list of resources. When an account that verified its address signs in with a client that calls `ActivatePendingRoleBindings`, such as the console, it becomes active at the same scope: its member becomes that user's full name, and its name stays the same. A person can also call [`ActivatePendingRoleBindings`](reference/index.md#rest-api) themselves with `POST /v1beta1/users/me:activatePendingRoleBindings`; an address their account hasn't verified activates nothing. It activates only while whoever created it can still assign the role where it is; otherwise it's dropped. Deleting a project removes the pending bindings under it.

```mermaid
stateDiagram-v2
    accTitle: Lifecycle of a role binding
    accDescr: A pending binding becomes active when the person verifies its address and signs in, or ends when withdrawn or dropped; an active binding ends when deleted.
    [*] --> PENDING: user:email in a project, or org-wide with no account for the address
    PENDING --> ACTIVE: the address's verified account signs in with a client that activates it
    PENDING --> [*]: deleted (withdrawn), its project deleted, or creator can no longer assign the role
    ACTIVE --> [*]: deleted (revoked)
```

Creating a pending binding needs, besides what any binding needs, `iam.member.create` where it goes, on the organization or the project, which `roles/owner` has and `roles/iam.editor` doesn't. So an IAM Editor can bind people who already have an account by their address org-wide, but can't make the platform email an address. The platform also refuses a pending binding, and changes nothing, in these cases:

- A list of resources is set: [`BAD_REQUEST`](../platform/reference/errors.md#bad_request) on `roleBinding.resources`.
- The address already holds a pending binding of the role under the same organization or project, in any spelling: [`CONFLICT`](../platform/reference/errors.md#conflict).

A retry with the same `--request-id` within a day returns the binding the first request created, pending or since activated.

To withdraw a pending binding, delete it as in [Revoke a role](#revoke-a-role). A sign-in with its address afterwards grants nothing. Withdrawing needs the same permissions as deleting an active binding: `iam.role.revoke` and every permission of its role on its organization or project.

In the REST API, `ListRoleBindings` lists the pending bindings for one address when its `member` filter is `user:<email>`, matched without regard to case:

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roleBindings?member=user:jane@example.com"
```

## Using the API

In the REST API, these are `CreateRoleBinding` and `DeleteRoleBinding`, and `UpdateRoleBinding` changes a binding's list of resources; see the [IAM reference](reference/index.md#rest-api). A grant takes the `member` and the `role` as full names. Its parent says where it grants: `organizations/<org-id>` org-wide, `projects/<project-id>` in one project.

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/users/<user-id>", "role": "//iam.origincloudapis.eu/roles/iam.editor"}'
```

### Limit a binding to a list of resources

`CreateRoleBinding` takes `resources`, the full names of the resources inside the binding's organization or project the role applies to; see [Bindings limited to a list of resources](access-model.md#bindings-limited-to-a-list-of-resources). In the `origin iam` commands, `create-role-binding` takes it as `--resource`, once for each resource.

Only the kinds of resource a service offers per-resource access for can be listed; a list naming anything else is refused with `BAD_REQUEST`:

- A Secret Manager secret, `//secretmanager.origincloudapis.eu/projects/<project-id>/regions/<region>/secrets/<secret-id>`. To let a workload read only its own secrets, see [Access to secrets](../secret-manager/access.md) and [Read a secret from an instance](../secret-manager/read-from-instance.md).
- A service account, `//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>` or `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`. To let someone act as or impersonate only some of a project's service accounts, see [Access to one service account](service-accounts.md#access-to-one-service-account).

```sh
origin iam create-role-binding --organization <org-id> \
  --member //iam.origincloudapis.eu/users/<user-id> \
  --role //iam.origincloudapis.eu/roles/<role> \
  --resource <full name of a resource in the organization> \
  --resource <full name of another resource in the organization>
```

A binding in a project lists resources of that project, under the project's parent:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/users/<user-id>",
       "role": "//iam.origincloudapis.eu/roles/<role>",
       "resources": ["<full name of a resource in the project>"]}'
```

`GetRoleBinding` and `ListRoleBindings` return `resources` in name order, and empty for a binding on its whole scope; the table of `list-role-bindings` shows them by their IDs, in its `RESOURCES` column. To change the list, see [Add or remove a resource from a binding](#add-or-remove-a-resource-from-a-binding). Besides the refusals above, the platform refuses a list with [`BAD_REQUEST`](../platform/reference/errors.md#bad_request) on the field `roleBinding.resources`, naming the entry, when an entry isn't a full name, is of a kind that can't be listed, is outside the binding's organization or project, or is listed twice; when the list has more than 100 entries; and when none of the role's permissions applies to a listed kind of resource. You need every permission of the role on each listed resource; see [Who can assign a role](access-model.md#who-can-assign-a-role).

To see who has access to one resource, filter `ListRoleBindings` by its full name. The answer holds the bindings that list it and those without a list on its organization or project, which cover it as a whole:

```sh
origin iam list-role-bindings --organization <org-id> --resource <full name of the resource>
```

```sh
curl -G -H "Authorization: Bearer $TOKEN" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roleBindings" \
  --data-urlencode "resource=<full name of the resource>"
```

The audit log's `iam.role.assign` and `iam.role.revoke` entries of a binding with a list hold its `resources`.

### Add or remove a resource from a binding

`UpdateRoleBinding` replaces a binding's list of resources with a new one, for example to give an application's binding one more secret. Send the whole new list, and set `updateMask` to `resources`, the only field of a binding that can change. The member, the role and the scope stay as they are; to change one of them, create another binding and delete this one.

With the CLI, `update-role-binding` sends the mask for you. Give `--resource` once for each resource of the new list, the ones you keep as well as the ones you add:

```sh
origin iam update-role-binding --organization <org-id> --role-binding <role-binding-id> \
  --resource <full name of a resource kept> \
  --resource <full name of a resource added>
```

`--no-resources` instead sends an empty list. The command needs one of the two, and refuses both together.

```sh
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roleBindings/<binding-id>?updateMask=resources" \
  -d '{"resources": ["<full name of a resource kept>", "<full name of a resource added>"]}'
```

The answer is the binding with its new list. The new list replaces the old one at once: the member keeps the role on every resource in both lists while the change applies, gains it on the resources added and loses it on those left out. Deleting the binding and creating another would instead leave a moment with no access at all. An empty list, `--no-resources` or `"resources": []`, widens the binding to its whole organization or project.

The new list is checked as on create, and refused with [`BAD_REQUEST`](../platform/reference/errors.md#bad_request) on `roleBinding.resources` for the same entries. The platform also refuses with `BAD_REQUEST`:

- an `updateMask` that is missing or names anything but `resources`, `*` included, on the field `updateMask`;
- a [pending role binding](#pending-role-bindings), on the field `roleBinding.name`: it covers its whole organization or project until its address accepts it.

An unknown binding is [`NOT_FOUND`](../platform/reference/errors.md#not_found). For a binding in a project, use its name, `projects/<project-id>/roleBindings/<binding-id>`. A list another binding of the same role to the same member at the same scope already has is refused with [`CONFLICT`](../platform/reference/errors.md#conflict) naming that binding, and so is an empty list beside a binding on the whole scope: two bindings of a role at one scope can't have the same list. Changing a list needs `iam.role.assign` on the binding's organization or project, and every permission of the role on each resource of both the new and the old list, as creating the new binding and deleting the old one would; see [Who can assign a role](access-model.md#who-can-assign-a-role). A retry with the same `requestId` within a day answers with the binding as it is then, and changes nothing.

Each change is recorded in the [audit log](audit-log.md) as `iam.role_binding.update`, naming the resources added and removed. Sending the list the binding already has changes nothing and records nothing.


## Grant access in a project

A binding in a project belongs to the project: it is created under it and named `projects/<project-id>/roleBindings/<binding-id>`. It applies only to the project and the resources in it, never to the organization or another project. Every call on it is checked on the project, so an owner of the project can grant, change, read and revoke access there without any role on the organization, and can't touch the organization's bindings or another project's.

The `origin iam` commands above name the organization. To manage a project's bindings, use the REST API with `projects/<project-id>` as the parent:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/users/<user-id>", "role": "//iam.origincloudapis.eu/roles/viewer"}'
```

List the project's bindings, and delete one by its name:

```sh
curl -H "Authorization: Bearer $TOKEN" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings

curl -X DELETE -H "Authorization: Bearer $TOKEN" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings/<binding-id>
```

| Call | Needs, on the project or the organization |
|---|---|
| Create, change a binding's list | `iam.role.assign`, and every permission of the role there |
| Delete | `iam.role.revoke`, and every permission of the role there |
| Get, list | `iam.member.list` |

The project's list holds the project's bindings alone. The organization's bindings apply in the project too, but are listed only in the organization's list, `organizations/<org-id>/roleBindings`, which holds every binding of the organization and its projects; its `project` filter narrows it to one project's. A binding is found only under the parent its name gives: a project's binding named under the organization, or the organization's named under a project, is [`NOT_FOUND`](../platform/reference/errors.md#not_found).

A project you can't see is answered as one that doesn't exist, `NOT_FOUND`.

### Invite people into a project

An owner of a project can invite people into it by email address, with access to that project alone. Create a binding under the project with `member` set to `user:<email>`:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "user:jane@example.com", "role": "//iam.origincloudapis.eu/roles/viewer"}'
```

The binding is always created `PENDING`, under the project, and the platform emails the address an invitation, whether or not the address already has an account. The answer is the same either way, so it doesn't tell you whether the person has an account. The person accepts by signing in with an account that verified the address, or signing up with it first; the binding then becomes active on the project under the same name. They hold only what the project's bindings grant them, and are a member of the organization because they hold a binding in it.

An invitation activates only into a project that still exists in the organization. If the project is deleted before the person accepts, the invitation is removed and grants nothing, neither on the project nor membership of the organization.

```mermaid
sequenceDiagram
    accTitle: Inviting a person into a project
    accDescr: A project owner creates a binding to an email address under the project; it is pending and an invitation is emailed; when the address's account signs in, the binding becomes active on the project.
    participant Owner as Project owner
    participant IAM
    participant Person
    Owner->>IAM: CreateRoleBinding under the project, member user:email
    IAM-->>Owner: binding, state PENDING
    IAM->>Person: invitation email
    Person->>IAM: signs in (or signs up) with the address
    IAM->>IAM: binding becomes ACTIVE on the project
```

Inviting needs `iam.role.assign` and `iam.member.create` on the project, which `roles/owner` there has, and every permission of the role on the project. Without `iam.member.create`, the invitation is refused with [`FORBIDDEN`](../platform/reference/errors.md#forbidden) before the address is looked up, the same for any address. An owner of a project can't invite under the organization or another project. To bind someone in the project at once, name them by their full name, `//iam.origincloudapis.eu/users/<user-id>`, which needs `iam.role.assign` only.

> **Changed:** a binding in a project used to be made under the organization, with its project in a field, `project`, and the CLI's `--project`; every call on it needed a role on the organization. That field is gone: a request that sends it is refused with `BAD_REQUEST`, so it never grants org-wide instead. Create the binding under `projects/<project-id>`. A binding made before is named by its project now.

## Related

- [Access model](access-model.md)
- [Built-in roles](roles.md)
- [`create-role-binding`](reference/cli.md#create-role-binding), [`update-role-binding`](reference/cli.md#update-role-binding) and [`delete-role-binding`](reference/cli.md#delete-role-binding) commands
- [Audit log](audit-log.md) – every assignment, change of a list and revocation is recorded
