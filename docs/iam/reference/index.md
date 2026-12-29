---
id: reference
title: IAM reference
nav_title: Reference
description: Where to find every origin iam command and built-in role, and a one-line summary of each IAM operation in the REST API.
page_type: reference
parent: home
nav_order: 80
tags: [iam, reference, cli, api]
last_reviewed: 2026-12-27
---

# IAM reference

Look up exact commands, roles and API operations here. For how IAM works, see [Access model](../access-model.md).

## Reference pages

**CLI commands**  
Every `origin iam` command with its options. See [`origin iam` commands](cli.md).

**Built-in roles**  
Every role with its ID, full name and permissions. See [Built-in roles](../roles.md).

**Errors**  
Error codes shared by every API operation. See [Errors](../../platform/reference/errors.md).

## REST API

The IAM REST API answers at `https://iam.origincloudapis.eu`. It's a preview (`v1beta1`): names and fields may still change. Every request carries an access token; see [Use the REST APIs](../../platform/access/api.md#authenticate).

- A change's response carries an `Origin-Consistency-Token` header. Send it back with your next reads and they show the change; see [Read what you just changed](../../platform/access/api.md#read-what-you-just-changed).
- Every method that creates, changes or deletes something takes an optional `requestId`, a UUID, in the body or, for a `DELETE`, as a query parameter (`?requestId=<uuid>`). A retry with the same `requestId` within 24 hours changes nothing. A create retry returns what the first request created, an update or undelete retry the resource as it is then, a `DeleteRole` retry the role as it is then, and any other delete retry succeeds again; a `CreateServiceAccountKey`, `CreateHmacKey` or `RotateHmacKey` retry is refused, because the private key or the secret was in the first response only (see the table). The same `requestId` with a different request is refused with `CONFLICT`.

In the REST API, a role binding and the `member` and `actor` filters take a member by its full name: `//iam.origincloudapis.eu/users/<user-id>` for a user, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>` for one of the organization's own service accounts, `//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>` for one of its projects', or `//iam.origincloudapis.eu/serviceAgents/<name>` for a [service agent](../service-agents.md) of the platform, bound in any organization but only to a role its service needs. Responses show every member, `creator`, audit `actor` and `target` the same way. A binding stays with the account, so it follows a later change of address.

- Binding a user ID that no enabled account has, or a service account of another organization, is refused with `NOT_FOUND`. The `member` and `actor` filters only read a full name: a user whose account is gone still finds the audit entries of their changes.
- `CreateRoleBinding` also takes a user by email address, `user:<email>`, one plain address, `local@domain`, with no display name, spaces or any of `< > , ; : " \ ( ) [ ]`: the account that verified it is bound and named by its full name, and an address no account has verified gets a [pending binding](../assign-roles.md#pending-role-bindings); under a project, an address always gets a pending binding. The `member` filter of `ListRoleBindings` takes `user:<email>` for pending bindings. Elsewhere, and a bare address, a relative name such as `users/<user-id>` and the older forms `serviceAccount:<id>` and `serviceAgent:<name>` anywhere, are refused with `INVALID_ARGUMENT`. `LookupUser` answers the user whose account verified an address, and, the other way, the address of a user bound in the organization.
- A change the platform made itself names it among its internal services, such as `//iam.origincloudapis.eu/services/kms` for the KMS destroying a deleted key's material.

A role is named `roles/<role>`, such as `roles/iam.editor`. A role binding takes and shows it by its full name, such as `//iam.origincloudapis.eu/roles/iam.editor`; a role's `includedPermissions` are full names too, such as `//iam.origincloudapis.eu/permissions/iam.role.assign`. A role binding is named by where it grants, `organizations/<org-id>/roleBindings/<id>` or `projects/<project-id>/roleBindings/<id>`. A project is named by its full name, `//resourcemanager.origincloudapis.eu/projects/<project-id>`, in an audit entry and both filters. A binding on one service account lists it by its full name in `resources`, and `ListRoleBindings` finds it with the `resource` filter.

| Method | HTTP | Does |
|---|---|---|
| `ListRoles`, `GetRole` | `GET /v1beta1/roles`, `GET /v1beta1/roles/<role>` | The built-in roles. Needs no permission. |
| `ListRoles`, `GetRole` | `GET /v1beta1/organizations/<org-id>/roles`, `GET /v1beta1/projects/<project-id>/roles`, and `…/roles/<role-id>` | An organization's or a project's custom roles, deleted ones until they are purged when `showDeleted` is set. Needs `iam.role.list` or `iam.role.get`. See [Manage custom roles](../custom-roles.md). |
| `CreateRole`, `UpdateRole`, `DeleteRole`, `UndeleteRole` | `POST …/roles?roleId=<role-id>`, `PATCH …/roles/<role-id>`, `DELETE …/roles/<role-id>`, `POST …/roles/<role-id>:undelete` | Create, change, delete and restore a custom role. Needs `iam.role.create`, `update`, `delete` or `undelete` on its organization or project; adding permissions to a role or restoring one also needs those permissions there ([Adding permissions needs you to hold them](../custom-roles.md#adding-permissions-needs-you-to-hold-them)). |
| `ListPermissions`, `GetPermission` | `GET /v1beta1/permissions`, `GET /v1beta1/permissions/<key>` | Every permission, with its `title` and `description`; see [Permissions](../permissions.md). Needs no permission. |
| `TestIamPermissions` | `POST /v1beta1/organizations/<org-id>:testIamPermissions`, `POST /v1beta1/projects/<project-id>:testIamPermissions` | Which of the permissions you send you hold there, or, with `fullResourceName`, on one resource there. See [Check access](../check-access.md#using-the-api). |
| `ListRoleBindings`, `GetRoleBinding` | `GET /v1beta1/organizations/<org-id>/roleBindings`, `GET /v1beta1/projects/<project-id>/roleBindings` | The organization's role bindings, its projects' included, or one project's alone, active and pending, each with its `state`, each with its `resources`, optionally one member's or, in the organization's, one project's, or those that apply to one `resource`. Needs `iam.member.list` on the parent. A pending binding's `member` is `user:<email>`, which `member` filters by too. `organizations/-` lists your own active bindings, in every organization. See [Pending role bindings](../assign-roles.md#pending-role-bindings). |
| `CreateRoleBinding` | `POST /v1beta1/organizations/<org-id>/roleBindings`, `POST /v1beta1/projects/<project-id>/roleBindings` | Grants a role to a member, org-wide or in one project, by its parent ([Grant access in a project](../assign-roles.md#grant-access-in-a-project)), optionally limited to a list of `resources` there ([Limit a binding to a list of resources](../assign-roles.md#limit-a-binding-to-a-list-of-resources)). With `member` `user:<email>` under an organization, binds the account that verified the address, or, when none has, creates a pending binding and emails the address an invitation, which also needs `iam.member.create`. Under a project, always creates a pending binding and emails the invitation, whether or not the address has an account, which needs `iam.member.create` on the project ([Invite people into a project](../assign-roles.md#invite-people-into-a-project)). `CONFLICT` when more than one account verified the address, or the address already holds a pending binding of the role. A retry with the same `requestId` returns the binding the first request created, pending or since activated. |
| `UpdateRoleBinding` | `PATCH /v1beta1/<binding name>?updateMask=resources` | Replaces the list of `resources` a binding is limited to; an empty list widens it to its whole scope. `updateMask` must be `resources`, and a pending binding is refused ([Add or remove a resource from a binding](../assign-roles.md#add-or-remove-a-resource-from-a-binding)). |
| `DeleteRoleBinding` | `DELETE /v1beta1/<binding name>` | Removes one role binding, checked on its organization or project. Deleting a pending binding withdraws it. |
| `ListServiceAccounts`, `GetServiceAccount` | `GET /v1beta1/organizations/<org-id>/serviceAccounts`, `GET /v1beta1/projects/<project-id>/serviceAccounts` | The parent's own service accounts: an organization's list doesn't include its projects'. Deleted ones with `showDeleted`. `GetServiceAccount` needs `iam.service_account.get` on the account. |
| `CreateServiceAccount` | `POST /v1beta1/organizations/<org-id>/serviceAccounts`, `POST /v1beta1/projects/<project-id>/serviceAccounts` | Creates a service account in the organization or the project, with no credential: give a `WORKLOAD` one a federated credential, an `EXTERNAL` one a key. A retry with the same `requestId` returns the account the first request created. |
| `DeleteServiceAccount` | `DELETE /v1beta1/organizations/<org-id>/serviceAccounts/<id>` | Revokes a service account for good, with every role binding it holds. |
| `ListFederatedCredentials` | `GET /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/federatedCredentials` | A `WORKLOAD` service account's trust policies for CI providers' OIDC tokens. `showDeleted` includes deleted ones. |
| `GetFederatedCredential` | `GET /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/federatedCredentials/<id>` | One federated credential, deleted or not. |
| `CreateFederatedCredential` | `POST /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/federatedCredentials` | Trusts tokens of an issuer and audience that carry the given claims. Needs `iam.service_account.create` and `iam.service_account.act_as`. |
| `DeleteFederatedCredential` | `DELETE /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/federatedCredentials/<id>` | Stops trusting them: no token is exchanged for it from then on, and those exchanged before are refused at their next call. |
| `ListServiceAccountKeys`, `GetServiceAccountKey` | `GET /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/keys` | A service account's keys: `name`, `algorithm`, `createTime`, `lastUseTime` (when the security token service last exchanged an assertion signed with it, to within an hour; unset until then) and `state`, never a private key. `showDeleted` includes deleted ones. Needs `iam.service_account_key.list` or `iam.service_account_key.get`. |
| `CreateServiceAccountKey` | `POST /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/keys` with the body `{}` | Generates an `ES256` key for an `EXTERNAL` service account. Its `credentialsFile`, a JSON document with the key's and the account's full names and the private key, is in this response only: the platform keeps only the public key. Needs `iam.service_account_key.create` and `iam.service_account.act_as`. An account has at most 10 keys that aren't deleted: an 11th is refused with `CONFLICT`. A `WORKLOAD` service account is refused with `INVALID_ARGUMENT`. A retry with the same `requestId` is refused with `CONFLICT`, its `ErrorInfo` metadata naming the key under `serviceAccountKey`: delete that key and create a new one. |
| `DeleteServiceAccountKey` | `DELETE /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/keys/<id>` | Deletes a key. It stays readable as `DELETED`. Deleting a service account deletes its keys. |
| `ListHmacKeys`, `GetHmacKey` | `GET /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys`, `…/hmacKeys/<access-key-id>` | A service account's HMAC keys, its static secrets for S3 clients: `name`, `accessKeyId`, `state`, `creator`, `createTime`, `deleteTime` and `rotatedFrom`, never a `secret`. `showDeleted` includes deleted ones. Needs `iam.hmac_key.list` or `iam.hmac_key.get`. |
| `CreateHmacKey` | `POST /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys` with the body `{}` | Issues an HMAC key for an `EXTERNAL` service account. Its `secret` is in this response only. Needs `iam.hmac_key.create` and `iam.service_account.act_as`. An account has at most 10 keys that aren't deleted: an 11th is refused with `CONFLICT`. A `WORKLOAD` service account is refused with `INVALID_ARGUMENT`. A retry with the same `requestId` is refused with `CONFLICT`, its `ErrorInfo` metadata naming the key under `hmacKey`. |
| `RotateHmacKey` | `POST /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>:rotate` with the body `{}` | Issues a new key for the same account, with its `secret` in this response only and `rotatedFrom` naming the old key, and deletes the old key at once. Needs `iam.hmac_key.rotate` and `iam.service_account.act_as`. A deleted key is refused with `CONFLICT`; so is a retry with the same `requestId`, its `ErrorInfo` metadata naming the new key under `hmacKey`. |
| `DeleteHmacKey` | `DELETE /v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>` | Deletes an HMAC key: S3 requests signed with it are refused from then on. It stays readable as `DELETED`. Needs `iam.hmac_key.delete`. Deleting a service account deletes its HMAC keys. |
| `GetUser` | `GET /v1beta1/users/me` | Your own profile. |
| `ActivatePendingRoleBindings` | `POST /v1beta1/users/me:activatePendingRoleBindings` with the body `{}` | Activates the [pending role bindings](../assign-roles.md#pending-role-bindings) for your email address, once your account has verified it, and returns your `User`, like `GetUser`. Takes `users/me` or your own `users/<user-id>`. An unverified address activates nothing; a repeat call activates only what was granted since. A service account is refused with `BAD_REQUEST`, another user's name with `NOT_FOUND`. A client such as the console calls it after you sign in. |
| `LookupUser` | `GET /v1beta1/users:lookup?email=<email>&organization=//resourcemanager.origincloudapis.eu/organizations/<org-id>` | The user whose account verified `email`, by their `name` and their full name, `member`, which a role binding takes. Needs `iam.role.assign` on the organization. `NOT_FOUND` when no enabled account verified the address, `CONFLICT` when more than one did. Given and family names are left empty. Recorded in the organization's audit log as `iam.users.lookup`, whatever it answers. |
| `LookupUser` by member | `GET /v1beta1/users:lookup?member=//iam.origincloudapis.eu/users/<user-id>&organization=//resourcemanager.origincloudapis.eu/organizations/<org-id>` | The email address of a user who holds an active role binding in the organization, at any scope, with their `name`, `member` and `email_verified`. Needs `iam.member.list` on the organization. Any other user, including an id no account has, is `NOT_FOUND`. Send exactly one of `email` and `member`; a service account's or service agent's name is `INVALID_ARGUMENT`. Given and family names are left empty. Recorded in the organization's audit log as `iam.users.lookup`, whatever it answers. |
| `ListAuditLogEntries`, `GetAuditLogEntry` | `GET /v1beta1/organizations/<org-id>/auditLogEntries` | The audit log's recent entries, 90 days by default. See [Audit log](../audit-log.md#paging-through-the-log). |


A project's service account is at `/v1beta1/projects/<project-id>/serviceAccounts/<service-account-id>`: each service account, key, HMAC key and federated credential path above takes `projects/<project-id>` in place of `organizations/<org-id>`, and is checked on the service account itself ([Service accounts in a project](../service-accounts.md#service-accounts-in-a-project)).

An invitation is a pending role binding: the REST API creates, lists and withdraws it with the role binding methods. There is no member or invite resource.

## Security token service

The security token service answers at `https://sts.origincloudapis.eu`. It's a preview (`v1beta1`). It authenticates no caller: the token or assertion in the request is the proof. See [Workload identity federation](../workload-identity-federation.md) for what it checks of an OIDC token, and [Service account keys](#service-account-keys) below for a key's assertion.

| Method | HTTP | Does |
|---|---|---|
| `AssumeServiceAccount` | `POST /v1beta1:assumeServiceAccount` | Exchanges an OIDC token (`oidcToken`) for the access token of the `WORKLOAD` service account one of whose federated credentials trusts it. `serviceAccount`, the account's full name, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`, limits it to that account's credentials; a relative name is refused with `BAD_REQUEST`. `lifetime`, such as `"900s"`, from 60 seconds to an hour, sets the access token's lifetime. `audience` is who the access token is for: `origincloud:api`, the platform's APIs, when unset, or `https://mcp.origincloudapis.eu`, the hosted MCP server, whose token the APIs refuse; any other is refused with `INVALID_ARGUMENT` (400). Answers `accessToken`, `expireTime`, and `serviceAccount` and `federatedCredential` as full names. A token no credential trusts is refused with `PERMISSION_DENIED` (403), without saying why. |

The same exchange is an OAuth 2.0 token exchange request (RFC 8693) at `POST /v1/token`, for OAuth clients: the form fields `grant_type=urn:ietf:params:oauth:grant-type:token-exchange`, `subject_token` and `subject_token_type=urn:ietf:params:oauth:token-type:jwt`, optionally `requested_token_lifetime` in seconds and `audience`, as above; an audience it issues no token for is answered `invalid_target`. [Authenticate from GitHub Actions](../github-actions.md#exchange-the-token-yourself) shows it with curl.

### Cluster sign-in

The security token service signs a caller in to a Managed Kubernetes cluster with an OAuth 2.0 token exchange (RFC 8693) at `POST /v1/token`. This is the request `kubectl`'s credential plugin sends:

| Form field | Value |
|---|---|
| `grant_type` | `urn:ietf:params:oauth:grant-type:token-exchange` |
| `audience` | The cluster's full name, `//kubernetes.origincloudapis.eu/projects/<project>/regions/<region>/clusters/<cluster>` |
| `subject_token` | Your access token: a person's sign-in token for the API, as the CLI holds it, or a service account's access token |
| `subject_token_type` | `urn:ietf:params:oauth:token-type:access_token` (or `urn:ietf:params:oauth:token-type:jwt`) |

The request names nothing else: a `service_account`, an actor, a `requested_token_lifetime` or another `requested_token_type` is refused with `invalid_request`, and an `audience` that isn't a cluster's full name in the service's region with `invalid_target`.

```bash
curl -s https://sts.origincloudapis.eu/v1/token \
  -d grant_type=urn:ietf:params:oauth:grant-type:token-exchange \
  -d audience=//kubernetes.origincloudapis.eu/projects/my-project/regions/eu-central1/clusters/cls-4pXFm2RvUq9 \
  -d subject_token="$ACCESS_TOKEN" \
  -d subject_token_type=urn:ietf:params:oauth:token-type:access_token
```

The answer is `access_token`, `issued_token_type` `urn:ietf:params:oauth:token-type:jwt`, `token_type` `Bearer` and `expires_in`. The token is a JWT signed `ES256` by the availability zone's Kubernetes issuer, whose discovery document is at `https://sts.origincloudapis.eu/zones/<zone>/kubernetes/.well-known/openid-configuration`:

| Claim | Value |
|---|---|
| `iss` | `https://sts.origincloudapis.eu/zones/<zone>/kubernetes` |
| `aud` | The cluster's full name, and no other cluster's |
| `sub` | Your full name in IAM: `//iam.origincloudapis.eu/users/<user-id>`, or the service account's |
| `groups` | Your access levels on the cluster: `origin:kubernetes:admin`, `origin:kubernetes:edit` and `origin:kubernetes:view`, each that you hold |
| `exp` | At most an hour after `iat`, and never after the token you exchanged |

Your access levels are read from your roles at every sign-in (see [Managed Kubernetes roles](../../kubernetes/reference/index.md)), so a role granted or removed shows in your next token. A token already issued keeps the levels it names until it expires, at most an hour later, so a removed role or access level stays effective in the cluster until then. See [Sign in to a cluster with kubectl](../../kubernetes/sign-in.md). Without any level on the cluster, the request is refused with `access_denied` (403), without saying why; the [audit log](../audit-log.md) records it as `sts.kubernetes.sign_in`.

### Service account keys

An `EXTERNAL` service account exchanges an assertion signed with one of its [keys](#rest-api) for its access token with an OAuth 2.0 JWT bearer grant (RFC 7523) at `POST /v1/token`: the form fields `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer` and `assertion`, optionally `requested_token_lifetime` in seconds and `audience`, as for `AssumeServiceAccount`.

The assertion is a JWT signed `ES256` with the key's private key from the credentials file:

| Part | Value |
|---|---|
| Header `alg` | `ES256` |
| Header `kid` | The key's full name, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>/keys/<key-id>` (the credentials file's `name`) |
| `iss` and `sub` | The service account's full name, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>` (the credentials file's `service_account`) |
| `aud` | `https://sts.origincloudapis.eu` (the credentials file's `sts_endpoint`) or `https://sts.origincloudapis.eu/v1/token` |
| `iat` and `exp` | When it was made and when it expires, in seconds since the epoch: at most an hour apart. `iat` may be up to a minute ahead of the service's clock. An optional `nbf` is checked the same way. |
| `jti` | An ID you never use again with this key, up to 128 bytes |

The security token service refuses the assertion when the key is deleted or isn't the account's, the signature doesn't verify, `aud` isn't one of the two above, it has expired or lives longer than an hour, its `jti` was used before, or the account is deleted or isn't an `EXTERNAL` one. A refusal is answered `invalid_grant` (400) without saying why; the [audit log](../audit-log.md) records the reason. A key you have just created takes a few seconds to reach every availability zone: until it has, its assertion is answered `temporarily_unavailable` (503), which the SDKs retry, for up to a minute after the assertion's `iat`; a key that still isn't known after that is refused as deleted.

A token is answered as RFC 6749 answers one: `access_token`, `token_type` `Bearer` and `expires_in`, by default 15 minutes, between 60 seconds and an hour with `requested_token_lifetime`. Its `sub` is the service account's full name. The platform's APIs accept it as the service account while the key isn't deleted and the account is an active `EXTERNAL` one, so deleting the key or the account stops its access tokens at their next call.

```bash
curl -s https://sts.origincloudapis.eu/v1/token \
  -d grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer \
  -d assertion="$ASSERTION"
```
