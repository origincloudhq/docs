---
id: hmac-keys
title: Manage HMAC keys for S3 clients
nav_title: HMAC keys
description: Create, rotate and delete the HMAC keys an EXTERNAL service account signs S3 requests with, the weakest credential and the last option.
page_type: task
parent: home
nav_order: 51
tags: [iam, service-accounts, security, api]
last_reviewed: 2026-12-16
---

# Manage HMAC keys for S3 clients

An HMAC key is an access key id and a secret that an S3 client signs requests with (AWS Signature Version 4, SigV4). It belongs to an `EXTERNAL` [service account](service-accounts.md), and a request signed with it acts with all of that account's permissions. Only the S3 endpoint of Object Storage accepts it: no other API, and the security token service exchanges none for a token.

## The last option

An HMAC key is the weakest credential Origin Cloud issues. Its secret never changes and works until the key is deleted, wherever it was copied to, and the client that holds it presents no other proof. Use one only for software that can sign S3 requests with nothing else, and prefer, in this order:

1. **Your own Origin Cloud token**, which the `origin` CLI, the SDKs and the console send for you.
2. **Federation**: a CI job's or an instance's own identity, exchanged for a `WORKLOAD` service account's token. See [Workload identity federation](workload-identity-federation.md).
3. **Temporary credentials**, valid for an hour, which an instance running as a service account gets from its metadata service. See [Use Object Storage from an instance without keys](../object-storage/from-an-instance.md).

People have no HMAC keys. A person signs in with their login, multi-factor authentication included, and their organization can end their access in one place; a static key would keep working after that. Every static credential belongs to a service account, which the organization's admins see and manage.

A bucket also refuses every request signed with an HMAC key until its `hmacKeyAccess` is `ALLOWED`, and a new bucket starts `DENIED`. Switching it takes `objectstorage.bucket.set_hmac_key_access` on the bucket, a permission of its own that `roles/objectstorage.admin` and `roles/owner` hold. See [Allow or deny HMAC keys on a bucket](../object-storage/hmac-key-access.md).

## How a key works

| Field | What it is |
|---|---|
| `name` | `organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>` |
| `accessKeyId` | 20 uppercase letters and digits, starting with `OC`. The S3 client sends it with every request. It's never given to another key, deleted ones included. |
| `secret` | 40 letters and digits that the S3 client signs with and never sends. Only the answer of a create or a rotation carries it. |
| `state` | `ACTIVE`, or `DELETED` once the key is deleted or rotated. A deleted key stays readable. |
| `rotatedFrom` | For a key a rotation issued, the full name of the key it replaced. |

A key belongs to no project and no region. A service account has at most 10 keys that aren't deleted; an 11th is refused with `CONFLICT`. A `WORKLOAD` service account never has one: it is refused with `INVALID_ARGUMENT`.

```mermaid
stateDiagram-v2
  accTitle: The lifecycle of an HMAC key
  accDescr: CreateHmacKey issues an ACTIVE key and returns its secret once. RotateHmacKey issues a new ACTIVE key with a new secret and deletes the old key. DeleteHmacKey, or deleting the service account, deletes the key. A DELETED key stays readable and is never active again.
  [*] --> ACTIVE: CreateHmacKey (secret returned once)
  ACTIVE --> DELETED: DeleteHmacKey
  ACTIVE --> DELETED: RotateHmacKey (issues a new ACTIVE key)
  ACTIVE --> DELETED: service account deleted
  DELETED --> [*]
```

## Before you begin

- An `EXTERNAL` service account. See [Create a service account](service-accounts.md#create-a-service-account).
- On the service account, through an assignment on its project or its organization: `iam.hmac_key.create` and `iam.service_account.act_as` to create a key, `iam.hmac_key.rotate` and `iam.service_account.act_as` to rotate one, `iam.hmac_key.delete` to delete one, and `iam.hmac_key.list` or `iam.hmac_key.get` to read them. Whoever holds a key's secret acts as the service account, so issuing one needs the right to act as it. `roles/owner` holds them all; `roles/viewer` holds `get` and `list`. See [Roles](roles.md).
- An access token in `$TOKEN`; see [Use the REST APIs](../platform/access/api.md#authenticate).

## Create a key

1. Create the key, with the body `{}`. A `requestId` is optional:

   ```sh
   curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
     "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys" \
     -d '{}'
   ```

   The answer is the key, with its `accessKeyId` and its `secret`.

   > **Important:** The secret is in this answer only. Store it at once in your secret manager, or where the S3 client reads it, and keep it out of version control and logs. The platform keeps it only encrypted and never shows it again: no get, list or delete returns it.

2. Give the S3 client the access key id and the secret as its access key and secret key.

A repeat of the create with the same `requestId` within a day issues no second key and returns no secret: it is refused with `CONFLICT`, and its `ErrorInfo` metadata names the key the first request issued under `hmacKey`. If you didn't receive that first answer, rotate that key to get a secret you have, or delete it.

## List and view keys

```sh
curl -sS -H "Authorization: Bearer $TOKEN" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys"
```

The list shows the account's keys that aren't deleted, oldest first; add `?showDeleted=true` for deleted ones too. `GET …/hmacKeys/<access-key-id>` returns one key, deleted or not. Neither ever shows a secret.

## Replace a key without a gap

A key's secret never changes. To move to a new one without a moment in which no key works:

1. [Create](#create-a-key) a second key for the same service account.
2. Move every client to the new key's access key id and secret.
3. [Delete](#delete-a-key) the first key.

## Rotate a key

Rotating replaces a key in one step: it issues a new key for the same service account, with a new access key id and a new secret, and deletes the old key at once. Clients still using the old key are refused from then on, so use [Replace a key without a gap](#replace-a-key-without-a-gap) unless you want the old key to stop working now, for example because it leaked.

```sh
curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>:rotate" \
  -d '{}'
```

The answer is the new key, with its `secret`, in this answer only, and with `rotatedFrom` naming the old key. Rotating a deleted key is refused with `CONFLICT`. A repeat with the same `requestId` within a day rotates nothing and is refused with `CONFLICT`, its `ErrorInfo` metadata naming the new key under `hmacKey`.

### If you lose a secret

No API returns a secret again. Rotate the key, or create a new one and delete the old, and give your clients the new secret.

## Delete a key

```sh
curl -sS -X DELETE -H "Authorization: Bearer $TOKEN" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>"
```

Requests signed with the key are refused from then on; a request already being served finishes. The key stays readable as `DELETED`, and deleting it again succeeds. Deleting can't be undone.

A service account's keys go with it: [deleting the service account](service-accounts.md#revoke-a-service-account) deletes its HMAC keys in the same step.

## In the audit log

Creating, rotating and deleting a key are recorded in the organization's [audit log](audit-log.md) as `iam.hmac_key.create`, `iam.hmac_key.rotate` and `iam.hmac_key.delete`, naming the key and its service account. No entry carries a secret.

## Related

- [Use service accounts](service-accounts.md)
- [Allow or deny HMAC keys on a bucket](../object-storage/hmac-key-access.md)
- [Permissions](permissions.md#iamhmac_key)
- [IAM reference](reference/index.md#rest-api)
