---
id: home
title: What is Origin Cloud IAM?
nav_title: IAM
description: IAM controls who can do what in your Origin Cloud organization. Learn how principals, roles, role assignments and permissions fit together.
page_type: overview
parent: null
nav_order: 0
tags: [overview, iam, roles]
last_reviewed: 2026-12-03
---

# What is Origin Cloud IAM?

IAM (Identity and Access Management) controls who can do what in your organization. You give people and automation access by assigning them built-in roles, either across the whole organization or for one project. Every API request is checked against those assignments, so you can also ask in advance whether a request will be allowed.

The following diagram shows how a principal gets access to a resource.

```mermaid
flowchart LR
  accTitle: How access is granted
  accDescr: A user or a service account is a principal. A role assignment, org-wide or scoped to one project, gives the principal a role. The role contains permissions, and each permission allows one action on one kind of resource.
  user[User] --> principal[Principal]
  sa[Service account] --> principal
  principal -->|"role assignment (org-wide or project scope)"| role[Role]
  role -->|contains| perm[Permissions]
  perm -->|allow actions on| res[Resources]
```

A principal is a user, a service account, or a service agent: the identity one of the platform's own services acts as in your organization. A role assignment gives a principal one role, either org-wide or for a single project. The role is a fixed set of permissions, and each permission allows one action, such as `compute.instance.launch`, on resources inside the assignment's scope. For the details, see [Access model](access-model.md).

## Features

**Built-in roles**  
Owner, Viewer, IAM Editor and three billing roles, each with a fixed set of permissions. See [Built-in roles](roles.md).

**Custom roles**  
Your own roles, put together from the permission catalog, in an organization or one of its projects; a deleted one can be restored for 7 days. You bind them to members the same way as built-in roles. See [Manage custom roles](custom-roles.md) and [Bind a custom role](custom-roles.md#bind-a-custom-role).

**Permissions**  
Every permission the platform checks, with a title and a sentence on what it allows. See [Permissions](permissions.md).

**Role assignments**  
Grant a role to a user or service account org-wide or for one project, and revoke it again. See [Assign and revoke roles](assign-roles.md).

**Organization members**  
Grant a role to anyone by email address, even before they have an account, list who has access, and remove a member's access. See [Manage organization members](manage-members.md).

**Service agents**  
The platform's own services, such as compute, act in your organization as service agents. You see their role bindings and can remove them, but can't act as them. See [Service agents](service-agents.md).

**Service accounts**  
Non-interactive credentials for CI pipelines, scripts and infrastructure-as-code tools, with their own principal and roles. See [Service accounts](service-accounts.md).

**HMAC keys**  
The static secret an `EXTERNAL` service account's S3 clients sign with, for software that can do nothing else: the weakest credential, and the last option. See [Manage HMAC keys for S3 clients](hmac-keys.md).

**No secrets in CI**  
A GitHub Actions job exchanges its own OIDC token for a service account's access token, through a federated credential that trusts that repository's jobs. See [Workload identity federation](workload-identity-federation.md), [Authenticate from GitHub Actions](github-actions.md) and [GitLab CI and other CI providers](other-ci-providers.md). A person or script outside CI can do the same with a token from your own identity provider: see [Log in as a service account with your identity provider's token](identity-provider-login.md).

**Access checks**  
Look up your own grants, list available permissions, and check whether a principal holds a permission on a resource. See [Check access](check-access.md).

**Audit log**  
A record of who changed access in your organization and when. See [Audit log](audit-log.md).

## Ways to access IAM

**CLI**  
The `origin iam` command group. See [CLI access](../platform/access/cli.md) to install and sign in, and [`origin iam` commands](reference/cli.md) for every command.

**REST API**  
The IAM REST API at `https://iam.origincloudapis.eu`. See [Use the REST APIs](../platform/access/api.md) and the [IAM reference](reference/index.md) for the list of operations.

## Limitations

- A custom role doesn't let anyone impersonate a service account yet, even one that includes `iam.service_account.get_access_token`. See [What a bound custom role grants](custom-roles.md#what-a-bound-custom-role-grants).
- Groups aren't supported. You assign a role to each user, service account or organization on its own.
- Role assignments are unconditional. You can't restrict a grant to a time window or an extra attribute check.
- A service account's access is the union of its roles. You can't narrow one credential to a subset of what its roles allow.
- Service accounts authenticate against the platform's own identity provider only. Federation with an external identity provider isn't supported.

For quotas, see [Limits](../platform/reference/limits.md#iam).

## Related

- [Organizations and projects](../platform/organizations/index.md) – the scopes that role assignments apply to
- [Billing access](../platform/billing/billing-access.md) – who can see and change billing accounts
- [CLI access](../platform/access/cli.md) – log in with `origin id login`
- [Secret Manager access](../secret-manager/access.md) – role bindings limited to the secrets a workload reads

## On origincloud.eu

[Identity & Access Management](https://www.origincloud.eu/iam/) describes the service.

## Next steps

- Read the [Access model](access-model.md) to understand scopes and permissions.
- [Add a member](manage-members.md#add-a-member) to your organization by email.
- [Create a service account](service-accounts.md) for automation.
