---
id: custom-roles
title: Manage custom roles
nav_title: Custom roles
description: Create your own roles from the permission catalog in an organization or a project, bind them, change them, and delete or restore them within 7 days.
page_type: task
parent: home
nav_order: 22
tags: [iam, roles, api]
last_reviewed: 2027-01-01
---

# Manage custom roles

A custom role is a named set of permissions that you put together yourself, from the same catalog the built-in roles use. It belongs to an organization or to one of its projects, and its name says which:

- `organizations/<org-id>/roles/<role-id>`: a role of the organization.
- `projects/<project-id>/roles/<role-id>`: a role of the project. Only that project sees it.

The built-in roles stay `roles/<role>`; see [Built-in roles](roles.md). A custom role has the same shape as a built-in one: a display name, a description and a list of permissions.

You can bind a custom role to a member as you bind a built-in one; see [Bind a custom role](#bind-a-custom-role). A binding grants the role's permissions as they are now; see [What a bound custom role grants](#what-a-bound-custom-role-grants).

Custom roles are managed through the REST API at `https://iam.origincloudapis.eu`; see the [IAM reference](reference/index.md#rest-api). The examples use `$TOKEN` for an access token, as in [Use the REST APIs](../platform/access/api.md). The `origin` CLI has the same operations; see [`create-role`](reference/cli.md#create-role). In Terraform, see [Manage custom roles with Terraform](#manage-custom-roles-with-terraform).

## Before you begin

Each operation needs a permission on the role's organization or project. A permission held on the organization counts for each of its projects.

| Operation | Permission |
|---|---|
| Read a custom role (`GetRole`) | `iam.role.get` |
| List custom roles (`ListRoles` with a parent) | `iam.role.list` |
| Create (`CreateRole`) | `iam.role.create` |
| Change (`UpdateRole`) | `iam.role.update` |
| Delete (`DeleteRole`) | `iam.role.delete` |
| Restore (`UndeleteRole`) | `iam.role.undelete` |

Owner holds all six. `iam.role.delete` doesn't include `iam.role.undelete`. Changing a role's permissions and restoring a role also need the permissions themselves; see [Adding permissions needs you to hold them](#adding-permissions-needs-you-to-hold-them). Reading and listing the built-in roles needs no permission. For what each permission allows, see [Permissions](permissions.md).

## Create a custom role

Send the role's ID in `roleId`, and the role with its `displayName`, an optional `description` and its `includedPermissions`, each a permission's full name:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roles?roleId=deployer" \
  -d '{"displayName": "Deployer",
       "description": "Starts and stops instances",
       "includedPermissions": [
         "//iam.origincloudapis.eu/permissions/compute.instance.get",
         "//iam.origincloudapis.eu/permissions/compute.instance.start",
         "//iam.origincloudapis.eu/permissions/compute.instance.stop"]}'
```

For a project's role, post to `/v1beta1/projects/<project-id>/roles` instead. The answer is the role, `ACTIVE`, with its `etag`, `createTime` and `updateTime`.

The rules a role must meet:

- **ID**: a lowercase letter, then 2 to 63 lowercase letters, digits, `_`, `.` or `-`, such as `deployer` or `ci.read-only`. It can't be changed later.
- **Display name**: required, at most 100 characters.
- **Description**: at most 1000 characters.
- **Permissions**: at least one, each a permission that [`ListPermissions`](permissions.md) lists, none twice. They keep the order you send them in.

The platform refuses with [`BAD_REQUEST`](../platform/reference/errors.md#bad_request) a role that breaks one of these rules, naming the field (`roleId`, `role.displayName`, `role.description` or `role.includedPermissions`) and, for a permission, the entry. It refuses with [`CONFLICT`](../platform/reference/errors.md#conflict) an ID that the organization or project already uses, including a deleted role's ID until that role is purged. An organization and each project can hold at most 300 custom roles, deleted ones within their 7 days included; one more is refused with [`QUOTA_EXCEEDED`](../platform/reference/errors.md#quota_exceeded). The organization's 300 and each project's 300 are counted separately.

A create retried with the same `requestId` (a UUID) within a day returns the role the first request created, instead of `CONFLICT`.

## Read and list custom roles

`GetRole` reads one role by its name; a deleted one still reads, until it is purged:

```sh
curl -H "Authorization: Bearer $TOKEN" \
  https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roles/deployer
```

`ListRoles` with an organization or a project lists that parent's custom roles, oldest first, at most 100 a page (50 unless `pageSize` says otherwise). Pass the answer's `nextPageToken` as `pageToken` for the next page. Deleted roles are left out unless `showDeleted` is `true`:

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roles?showDeleted=true"
```

An organization's list holds its own roles only, not its projects'. `GET /v1beta1/roles`, without a parent, still lists the built-in roles, in one page.

## Change a custom role

`UpdateRole` changes the fields that `updateMask` names: `displayName`, `description`, `includedPermissions`, or `*` for all three. A permission list replaces the old one whole. Send the `etag` you read to make sure no one changed the role in between:

```sh
curl -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roles/deployer?updateMask=includedPermissions" \
  -d '{"etag": "<etag>",
       "includedPermissions": [
         "//iam.origincloudapis.eu/permissions/compute.instance.get",
         "//iam.origincloudapis.eu/permissions/compute.instance.start"]}'
```

The answer is the role with a new `etag` and `updateTime`. The platform refuses with `CONFLICT` an `etag` that is no longer the role's, so read the role again and retry; without an `etag`, the change applies whatever the role's version. It also refuses with `CONFLICT` a deleted role (restore it first) and a built-in role, and with `BAD_REQUEST` a missing `updateMask` or one that names another field. The values are checked as on create.

### Adding permissions needs you to hold them

A role's permissions go to everyone the role is granted to. So that changing a role can't hand out more than its editor has, you can add to a role only the permissions you hold yourself, at the role's organization or project:

- **An organization's role**: you must hold each permission you add through a role granted to you on the whole organization.
- **A project's role**: you must hold each permission you add through a role granted to you on the whole organization or on that project.

A role granted to you narrowed to a list of resources doesn't count. It is the same rule that lets you [grant only roles within your own permissions](assign-roles.md).


If you are missing any permission you add, the platform refuses the change with [`FORBIDDEN`](../platform/reference/errors.md#forbidden). The message lists each missing permission, and the role stays as it was. Only the permissions you add are checked. You can remove a permission you don't hold, or change only the display name or description, with `iam.role.update` alone.


## Delete and restore a custom role

`DeleteRole` deletes a role. It becomes `DELETED` at once, with a `deleteTime` and a `purgeTime` 7 days later:

```sh
curl -X DELETE -H "Authorization: Bearer $TOKEN" \
  https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roles/deployer
```

A delete retried with the same `requestId` (a UUID, `?requestId=<uuid>`) within a day returns the role as it is then and deletes nothing again, even if it was restored in between.

```mermaid
stateDiagram-v2
    accTitle: A custom role's lifecycle
    accDescr: A role is active until deleted; a deleted role can be restored until its purge time, after which it is gone. Deleting its project or organization removes it at once, deleted or not.
    [*] --> ACTIVE: CreateRole
    ACTIVE --> ACTIVE: UpdateRole
    ACTIVE --> DELETED: DeleteRole
    DELETED --> ACTIVE: UndeleteRole, before purgeTime
    DELETED --> [*]: purgeTime passes
    ACTIVE --> [*]: project or organization deleted
    DELETED --> [*]: project or organization deleted
```

Until its `purgeTime`, a deleted role:

- still reads with `GetRole`, and is listed when `showDeleted` is `true`;
- can't be changed;
- keeps its ID, which no new role can use;
- counts towards its organization's or project's 300.

`UndeleteRole` restores it, `ACTIVE` and as it was. A restored role gives its permissions back to everyone it is granted to, so you must also hold every permission it carries, as if [adding each one](#adding-permissions-needs-you-to-hold-them). If you are missing any, the platform refuses with `FORBIDDEN`, naming them, and the role stays deleted:

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/roles/deployer:undelete -d '{}'
```

After its `purgeTime` the role is purged, for good: `GetRole` and `UndeleteRole` answer [`NOT_FOUND`](../platform/reference/errors.md#not_found), it is no longer listed or counted, and its ID can be used again. This holds from the moment `purgeTime` passes; the platform removes the role's record shortly after, together with every [binding](#bind-a-custom-role) of the role, org-wide, in a project or limited to resources, and every [pending role binding](assign-roles.md#pending-role-bindings) of it. A new role created with the purged role's ID starts with none of them. Deleting a deleted role succeeds and changes nothing; restoring a role that isn't deleted is refused with `CONFLICT`. A built-in role can't be deleted or restored: both are refused with `CONFLICT`.

## Bind a custom role

A role binding takes a custom role's full name in `role`, such as `//iam.origincloudapis.eu/organizations/<org-id>/roles/deployer`, the same way it takes a built-in role's; see [Assign and revoke roles](assign-roles.md). Where the role can be bound depends on its parent:

| Role | Can be bound |
|---|---|
| An organization's, `organizations/<org-id>/roles/<role-id>` | Org-wide, in any of the organization's projects, or limited to resources in them |
| A project's, `projects/<project-id>/roles/<role-id>` | In that project only, on its whole scope or limited to resources in it |

```sh
curl -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/users/<user-id>",
       "role": "//iam.origincloudapis.eu/projects/<project-id>/roles/deployer"}'
```

You can also bind an organization's role to an email address that has no account yet, as a [pending role binding](assign-roles.md#pending-role-bindings). A project's role can't be, as a pending binding is org-wide.

The platform refuses the binding, and changes nothing, in these cases:

- The role is another organization's, or doesn't exist: [`NOT_FOUND`](../platform/reference/errors.md#not_found). The answer is the same in both cases.
- A project's role is bound outside its project: org-wide, in another project, or as a pending binding. The platform answers [`BAD_REQUEST`](../platform/reference/errors.md#bad_request) on the field `roleBinding.role`.
- The role is deleted: `CONFLICT`, which the REST API answers as `FAILED_PRECONDITION`. Restore it first. Changing the resources of an existing binding of a deleted role is refused the same way.
- The member is a platform service agent: `BAD_REQUEST`. A service agent holds only the built-in roles its service needs.
- The role holds a permission that you don't hold yourself at the binding's scope: [`FORBIDDEN`](../platform/reference/errors.md#forbidden). The check uses the role's permissions as they are now. A custom role that you hold counts with its current permissions, and with none while it is deleted.

A binding of a deleted role stays until you delete it or the role is purged, and you can still delete it. While the role is deleted, its bindings and pending bindings stay; restoring the role within its 7 days keeps them as they were. A custom role is never the organization's owner, even one with every permission of `roles/owner`. Only an org-wide `roles/owner` binding keeps the organization from losing its [last owner](access-model.md#the-last-owner-is-protected).

## What a bound custom role grants

A binding of a custom role grants the role's permissions as they are when each request is checked, in every availability zone. Permission checks and `TestIamPermissions` count it the same way:

- **Changing the role** with `UpdateRole` changes what every binding of it grants, at once. You don't change or recreate the bindings.
- **Deleting the role** stops every binding of it from granting anything. The bindings stay.
- **Restoring the role** with `UndeleteRole` within its 7 days gives its permissions back to the same bindings.
- **Where it grants:** an organization's role grants on what its binding covers, anywhere in the organization. A project's role grants only in its own project.
- A binding [limited to a list of resources](assign-roles.md#add-or-remove-a-resource-from-a-binding) grants the role's permissions on the listed resources only, as for a built-in role.

A change to a role reaches the other availability zones within a few seconds. A request there that needs a role the zone hasn't received yet, for example right after you create and bind it, is refused with [`SERVICE_UNAVAILABLE`](../platform/reference/errors.md#service_unavailable), which you can retry. It is never refused as `FORBIDDEN` for that reason.

> **Not yet available:** a custom role doesn't let anyone impersonate a service account, even one that includes `iam.service_account.get_access_token`. Permission checks and `TestIamPermissions` don't count that permission for a custom role. To let someone impersonate an account, bind [`roles/iam.service-account-token-creator`](roles.md#rolesiamservice-account-token-creator).

## Manage custom roles with Terraform

The Terraform provider `origincloud` manages an organization's custom roles from v0.48.0, with the resource `origincloud_iam_role`. It takes the organization in `organization` and the role's id in `role_id`, and sets `display_name`, `description` and `included_permissions`, the permissions by their full names. Changing `organization` or `role_id` replaces the role:

```hcl
resource "origincloud_iam_role" "deployer" {
  organization = "<org-id>"
  role_id      = "deployer"
  display_name = "Deployer"
  included_permissions = [
    "//iam.origincloudapis.eu/permissions/pvs.volume.create",
    "//iam.origincloudapis.eu/permissions/pvs.volume.list",
  ]
}
```

Bind it with `origincloud_iam_role_binding`, giving the role's full name, `//iam.origincloudapis.eu/organizations/<org-id>/roles/deployer`, in `role`.

> **Not yet available:** the provider can't manage a project's custom roles. Create them with the REST API.

## When the project or organization is deleted

A custom role belongs to its organization or project and goes with it, with no 7 days to restore it:

- Deleting a project removes the project's custom roles, deleted ones included.
- Deleting an organization removes its own custom roles and any its projects still hold.

To keep a role's permissions, create a role with the same permissions in another organization or project before you delete it.

## Audit

Each create, change, delete and restore is recorded in the organization's [audit log](audit-log.md) as `iam.role.create`, `iam.role.update`, `iam.role.delete` or `iam.role.undelete`. A role removed for good is recorded as `iam.role.purge`, with a `reason` in its details: `purge time reached`, with the platform as the actor; `project deleted` or `organization deleted`, with whoever deleted the project or organization as the actor. The entry's target is the role's full name, such as `//iam.origincloudapis.eu/organizations/<org-id>/roles/deployer`, and a project's role is recorded under its project.

Each binding a purge removes is recorded as `iam.role.revoke`, and each pending role binding as `iam.role_binding.withdraw`, with the platform as the actor and `role purged` as the `reason` in its details. The details name the role, so you can find what a purge removed.

## Related

- [Built-in roles](roles.md): the roles Origin Cloud manages
- [Permissions](permissions.md): every permission a role can hold
- [Assign and revoke roles](assign-roles.md): bind a role to a member
- [Access model](access-model.md): how roles, scopes and permissions work together
