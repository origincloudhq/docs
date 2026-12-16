---
id: organizations-projects
title: Manage projects
description: Create, list, rename and delete the projects in your organization, set one as your CLI default, change the billing account a project is charged to, and delete an organization.
page_type: task
parent: organizations
nav_order: 30
tags: [projects, organizations, cli]
last_reviewed: 2026-12-16
---

# Manage projects

Every resource lives in a project, so you create at least one project before you launch anything. Use separate projects to keep applications or environments apart, to grant roles on one of them only, or to charge them to different billing accounts.

## Before you begin

- An organization, and its id. See [Create an organization](create.md).
- The `origin` CLI, logged in. See [Use the CLI](../access/cli.md).
- The Owner role (`roles/owner`) on the organization, or a role with the `admin.project.*` permissions. See [Roles](../../iam/roles.md).

You can't create projects while the organization is under review: it has to be active first. See [Review status](review-status.md).

## Create a project

You choose the project's id. It's 6 to 16 lowercase letters, digits and hyphens, starts with a letter and doesn't end with a hyphen, such as `shop-prod`. The id is part of the name of every resource in the project, and is never used again once taken, even after the project is deleted.

Over the REST API and the SDKs, the id is optional: a `CreateProject` request without `projectId` gets a generated one, such as `escots-052954863`, and the project it returns carries it in its `name`. A repeat of the request with the same `requestId` returns that project, under the same id, instead of creating a second one.

1. Create the project:

   ```sh
   origin resourcemanager create-project --organization //resourcemanager.origincloudapis.eu/organizations/<organization-id> \
     --project-id shop-prod --display-name "Web shop"
   ```

   Example output (illustrative):

   ```json
   {
     "name": "projects/shop-prod",
     "organization": "//resourcemanager.origincloudapis.eu/organizations/0a1b2c3d4e5f",
     "displayName": "Web shop",
     "createTime": "2026-11-03T09:20:01Z",
     "creator": "//iam.origincloudapis.eu/users/<user-id>"
   }
   ```

   An id that's in use, or was used by a deleted project, is refused with `CONFLICT`.

2. Verify that the project is listed:

   ```sh
   origin resourcemanager list-projects --organization //resourcemanager.origincloudapis.eu/organizations/<organization-id>
   ```

3. Optional: make it your CLI's default project, so that commands work in it without `--project`:

   ```sh
   origin config profile-set default-project shop-prod
   ```

   See [Set a default project, zone and region](../access/cli.md#set-a-default-project-zone-and-region).

A new project is charged to the organization's default billing account, and you become its Owner.

## View a project

```sh
origin resourcemanager get-project --project <project-id>
```

`get-project-quota` shows the project's budgets and how much of each it uses. See [Limits](../reference/limits.md).

## Rename a project

Renaming changes the display name only. The project id and every resource name stay the same.

```sh
origin resourcemanager update-project --project <project-id> \
  --display-name "Web shop (production)"
```

To rename the organization, use `origin resourcemanager update-organization --organization <organization-id> --display-name <name>`.

## Change a project's billing account

A project is always charged to exactly one billing account of its organization. To charge it to another one, call `UpdateProjectBillingInfo` in the billing REST API: `PATCH https://billing.origincloudapis.eu/v1beta1/projects/<project-id>/billingInfo?updateMask=billingAccount`, with the billing account's full name as `billingAccount` in the body; the account must be one of the project's organization. It replaces the current link; there's no way to leave a project without a billing account.

This needs the `admin.project.attach` permission, which the Owner role has. It doesn't need access to the billing account itself. See [Billing access](../billing/billing-access.md).

## Delete a project

Deleting a project is refused while it still owns any of these resources. Nothing you can delete yourself is deleted on your behalf.

- An instance that isn't terminated.
- An image or a key pair.
- A volume or snapshot that isn't deleted.
- A NAT gateway or a Floating IP.
- A VPC, including the project's default VPC.
- A resolver policy other than the project's default one.
- A hosted zone.
- A VPN connection, VPN gateway or customer gateway. See [Delete a site-to-site VPN](../../network/site-to-site-vpn/delete.md).
- A gateway endpoint. See [Delete a gateway endpoint](../../network/gateway-endpoints/manage.md#delete-a-gateway-endpoint).
- A bucket. See [Delete a bucket](../../object-storage/delete-bucket.md).
- A Secret Manager secret that isn't deleted. A deleted secret in its recovery window doesn't block: it's destroyed when the window ends.
- A KMS key of yours that isn't `DELETED`. A key the platform manages doesn't block: it's deleted with the project.
- A Kubernetes cluster, until its deletion has finished. A cluster in `DELETING` still blocks.

1. Delete every resource in the project: terminate its instances, delete its images, key pairs, volumes and snapshots, delete its NAT gateways, release its Floating IPs, delete its VPCs, delete its resolver policies except the default one, delete its [hosted zones](../../dns/hosted-zones/delete.md), delete its Secret Manager secrets, delete its Kubernetes clusters, and [delete its KMS keys](../../kms/disable-delete.md#delete-a-key).
2. Delete the project. Deleting can't be undone, so the command needs `--yes`:

   ```sh
   origin resourcemanager delete-project --project <project-id> --yes
   ```

3. Verify that the project is no longer listed by `origin resourcemanager list-projects --organization //resourcemanager.origincloudapis.eu/organizations/<organization-id>`.

If a resource remains, the request fails with `CONFLICT`, naming every kind of resource the project still owns, in the order to remove them. See [`CONFLICT`](../reference/errors.md#conflict).

Over the REST API and the SDKs, `DeleteProject` and `DeleteOrganization` take an optional `requestId` query parameter, a UUID. A repeat of the delete with the same `requestId` succeeds as the first did, instead of `NOT_FOUND`, and deletes nothing again. See [Retry a request safely](../access/api.md#retry-a-request-safely).

Deleting a project also removes its default resolver policy, the quota budgets you set on it, every role assignment scoped to it, for every member and service account, and every [invitation into it](../../iam/assign-roles.md#invite-people-into-a-project) not yet accepted. Org-wide role assignments and invitations are unaffected. See [Role assignments and scopes](../../iam/access-model.md#role-assignments-and-scopes).

Deleting a project also deletes each of its own [service accounts](../../iam/service-accounts.md#service-accounts-in-a-project), as deleting one yourself does: its keys, HMAC keys and federated credentials are deleted, and every role binding it holds, in any project or on the organization, is removed. No token can be issued for it afterwards, and a token issued before is refused on its next request. Each is recorded in the organization's [audit log](../../iam/audit-log.md) as `iam.service_account.revoke`, by whoever deleted the project, with the reason `project deleted`. The organization's service accounts and other projects' are unaffected.

The project's deletion also deletes each KMS key the platform manages in it, such as the volumes key and the default Secret Manager key: the key becomes `DELETED`, with a `purgeTime` 30 days later, when its material is destroyed. See [Keys the platform manages](../../kms/keys.md#keys-the-platform-manages).

## Delete an organization

An organization can be deleted only when it has no projects and no active service accounts left. A service account is a credential someone may still be using, so it isn't deleted on your behalf.

1. Delete every project. See [Delete a project](#delete-a-project).
2. Delete every service account that isn't deleted yet. List them with `origin iam list-service-accounts --organization <organization-id>`, then delete each one. See [Revoke a service account](../../iam/service-accounts.md#revoke-a-service-account).
3. Delete the organization. Deleting can't be undone, so the command needs `--yes`:

   ```sh
   origin resourcemanager delete-organization --organization <organization-id> --yes
   ```

While a project or an active service account remains, the request fails with [`CONFLICT`](../reference/errors.md#conflict) and deletes nothing. For service accounts, the message names each one by its display name and ID.

A project's service account is revoked when its project is deleted. If one is still active when the organization is deleted, because it was created while its project was being deleted, deleting the organization revokes it instead of refusing, recorded with the reason `project deleted`.

Its quotas, its pending role bindings and every role assignment in it are deleted with it, so no pending binding in it can activate afterwards. Deleted service accounts stay readable, with the state `DELETED`. Its billing accounts stay, with their spend limits, so the last period can still be invoiced; they don't block the deletion.

## Related

- [Organizations and projects](index.md)
- [Platform CLI commands](../reference/cli.md)
- [Limits](../reference/limits.md)
