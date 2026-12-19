---
id: billing-billing-access
title: Billing access
description: Billing accounts are governed by three billing roles, not by the Owner role. Learn what each role allows, who holds one from the start, and how to grant it.
page_type: concept
parent: billing
nav_order: 20
tags: [billing, iam, roles]
last_reviewed: 2026-12-19
---

# Billing access

Billing is deliberately separate from `roles/owner`. An Owner runs the organization's infrastructure, but can't view, create or change a billing account. That takes one of three billing roles, which keeps the people who spend money and the people who manage payment apart.

The following diagram shows which roles reach a billing account, and what an Owner can do without one.

```mermaid
flowchart LR
  accTitle: Who can manage a billing account
  accDescr: The billing administrator, billing user and billing viewer roles give access to billing accounts. The Owner role has no access to billing accounts, but can switch which billing account a project is charged to.
  admin["roles/billing.administrator"] -->|full access| ba[Billing account]
  user["roles/billing.user"] -->|all but delete| ba
  viewer["roles/billing.viewer"] -->|read| ba
  owner["roles/owner"] -->|switch link| proj[Project]
  proj -->|charged to| ba
```

## Billing roles

| Role | Allows |
|---|---|
| `roles/billing.administrator` | View, list, create, update and delete billing accounts. This includes billing details, payment methods and the account's [credits](credits.md). |
| `roles/billing.user` | Everything the administrator can do, except delete a billing account. |
| `roles/billing.viewer` | View and list billing accounts and their [credits](credits.md). |

Assign billing roles organization-wide, with no project: they govern billing accounts, which belong to the organization rather than to a project. A billing role assigned to a single project isn't refused, but it isn't supported and doesn't give the access you'd expect.

To assign a role, see [Assign and revoke roles](../../iam/assign-roles.md). For example, to make someone a billing user:

```sh
origin iam create-role-binding --organization <org-id> \
  --member //iam.origincloudapis.eu/users/<user-id> \
  --role //iam.origincloudapis.eu/roles/billing.user
```

## Who holds a billing role from the start

Whoever creates an organization gets `roles/billing.administrator` on it, together with `roles/owner`. So the person who signs up can add a payment method right away.

Nobody else gets a billing role implicitly. A member you invite holds only the roles you assign, so an Owner you add has no billing access until you grant a billing role as well.

Only someone who holds the billing permissions can hand them out: you can assign or revoke a billing role only if you hold every permission it grants, so in practice `roles/billing.administrator`. An Owner without a billing role can't give one to anyone, including itself. See [Who can assign a role](../../iam/access-model.md#who-can-assign-a-role).

## What the Owner role covers

Without a billing role, an Owner can still:

- Switch which billing account a project is charged to. See [Manage projects](../organizations/projects.md#change-a-projects-billing-account).
- Set, clear and read the organization's spend limit.
- Read usage and cost reports.
- Read and set quota budgets on projects.

An Owner can't read a billing account's details or payment method, and can't add a payment method.

## When billing access is refused

If you hold no billing role on the organization, reading its billing accounts answers `403 PERMISSION_DENIED`. This applies to listing them, too: `GET https://billing.origincloudapis.eu/v1beta1/organizations/<org-id>/billingAccounts`. An Owner gets this refusal as well. A role on a single project never gives billing access. Ask a billing administrator of the organization to assign you a billing role org-wide, for example `roles/billing.viewer` to read billing accounts.

## Related

- [Add a payment method](payment-method.md)
- [Built-in roles](../../iam/roles.md)
- [Assign and revoke roles](../../iam/assign-roles.md)
