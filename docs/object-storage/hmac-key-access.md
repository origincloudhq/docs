---
id: hmac-key-access
title: Allow or deny HMAC keys on a bucket
description: A bucket refuses requests signed with an HMAC key until you allow them. Switch it with SetBucketHmacKeyAccess, which needs a permission of its own.
page_type: task
parent: home
nav_order: 20
tags: [object-storage, buckets, security, api]
last_reviewed: 2026-12-10
availability: preview
---

# Allow or deny HMAC keys on a bucket

An HMAC key is the static secret of an `EXTERNAL` service account that S3 tools sign requests with; it's created, rotated and deleted in IAM, see [Manage HMAC keys for S3 clients](../iam/hmac-keys.md). It works until it's deleted, wherever it's copied to, so it is the weakest credential Origin Cloud issues. Use it only for software that can sign with nothing else. On an instance, use [temporary credentials](from-an-instance.md) instead.

Each bucket has a setting, `hmacKeyAccess`, that decides whether it accepts requests signed with an HMAC key:

| Value | What happens |
|---|---|
| `DENIED` | Every request signed with an HMAC key is refused with S3's `AccessDenied`, presigned URLs included, and so is a copy whose source is the bucket. Every new bucket starts `DENIED`. |
| `ALLOWED` | Requests signed with an HMAC key are accepted, and authorized by the key's service account's roles like any other request. |

The setting is about HMAC keys only. Temporary credentials and Origin Cloud access tokens are accepted whatever it is; see [Use your login](use-your-login.md).

```mermaid
flowchart TD
  accTitle: How a bucket checks an S3 request's credential
  accDescr: Every request is first checked by IAM against the caller's roles; a caller without the permission is refused with AccessDenied. A permitted request with an Origin Cloud access token or signed with temporary credentials is served. A permitted request signed with an HMAC key is refused with AccessDenied, saying where to switch HMAC keys on, while the bucket's hmacKeyAccess is DENIED, and served while it is ALLOWED.
  req[S3 request to a bucket] --> iam{"IAM check of the caller's roles"}
  iam -->|not permitted| denied["Refused: AccessDenied"]
  iam -->|permitted| cred{Credential}
  cred -->|"Origin Cloud access token or temporary credentials"| served[Served]
  cred -->|HMAC key| setting{"Bucket's hmacKeyAccess"}
  setting -->|DENIED| refused["Refused: AccessDenied, HMAC keys are switched off"]
  setting -->|ALLOWED| served
```

Only a caller whose roles permit the request learns that HMAC keys are switched off for the bucket: anyone else gets the plain `AccessDenied`.

## Before you begin

- `objectstorage.bucket.set_hmac_key_access` on the bucket. `roles/objectstorage.admin` and `roles/owner` hold it. It's a permission of its own: creating, deleting or writing to a bucket doesn't include it, and no viewer role holds it.

## Allow HMAC keys

Send `SetBucketHmacKeyAccess` with `ALLOWED`. It answers with the bucket, whose `hmacKeyAccess` is now `ALLOWED`:

```sh
curl -sS -X POST \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>:setHmacKeyAccess" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"hmacKeyAccess": "ALLOWED", "requestId": "<uuid>"}'
```

`requestId` is optional: a repeat with the same UUID within a day answers the bucket as the first request left it.

## Deny HMAC keys again

Send the same request with `DENIED`. From then on, requests signed with an HMAC key are refused, whichever service account's key signed them. Setting the value the bucket has already changes nothing and still answers the bucket.

## What gets recorded

Every switch is recorded in your organization's audit log as `objectstorage.buckets.setHmacKeyAccess`, with the bucket, who made it, and the value before and after. See [Audit log](../iam/audit-log.md).

## Errors

| Error | Cause |
|---|---|
| `PERMISSION_DENIED` | You don't hold `objectstorage.bucket.set_hmac_key_access` on the bucket. |
| `NOT_FOUND` | The bucket doesn't exist, or it was deleted. |
| `BAD_REQUEST` on `hmacKeyAccess` | The value is missing or isn't `DENIED` or `ALLOWED`. |
