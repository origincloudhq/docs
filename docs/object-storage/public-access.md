---
id: public-access
title: Make objects public
description: A bucket is private until its admin makes its objects publicly readable with SetBucketPublicAccess, which needs a permission of its own.
page_type: task
parent: home
nav_order: 22
tags: [object-storage, buckets, security, api]
last_reviewed: 2026-12-12
availability: preview
---

# Make objects public

Each bucket has a setting, `publicAccess`, that decides whether anyone may read its objects without a credential:

| Value | What happens |
|---|---|
| `PRIVATE` | Every request needs a credential, and anonymous requests are refused with S3's `AccessDenied`. Every new bucket starts `PRIVATE`. |
| `PUBLIC_READ` | Anyone may download the bucket's objects (`GetObject`, ranged reads included) and read their metadata (`HeadObject`) without a credential. Listing the bucket, and every write, still needs a credential and a permission. |

> **Warning:** With `PUBLIC_READ`, anything stored in the bucket is readable by anyone who knows or guesses its key, from anywhere on the internet. Keep only what you mean to publish in a public bucket, and keep everything else in a private one.

> **Not yet served:** You can set and read `publicAccess` today, but the S3 endpoint still refuses every anonymous request, whatever the setting. Anonymous reads of `PUBLIC_READ` buckets come in a later release of the preview.

Once anonymous reads are served, the S3 endpoint decides like this:

```mermaid
flowchart TD
  accTitle: How a bucket answers an anonymous S3 request
  accDescr: A request to a blocked bucket is refused with AllAccessDisabled. An anonymous request to a PRIVATE bucket is refused with AccessDenied. On a PUBLIC_READ bucket, an anonymous GetObject or HeadObject is served, and any other operation, such as a listing or a write, is refused with AccessDenied.
  req[Anonymous request to a bucket] --> blk{Bucket blocked?}
  blk -->|yes| aad["Refused: AllAccessDisabled"]
  blk -->|no| setting{"Bucket's publicAccess"}
  setting -->|PRIVATE| denied["Refused: AccessDenied"]
  setting -->|PUBLIC_READ| op{Operation}
  op -->|"GetObject or HeadObject"| served[Served]
  op -->|"Listing, write or anything else"| denied
```

Public objects are still served from the S3 endpoint as downloads: like every object response there, they come with headers that stop a browser from running them as a web page. Anonymous reads are billed to the bucket's project like any other read, with their egress; see [Pricing](index.md#pricing).

## Before you begin

- `objectstorage.bucket.set_public_access` on the bucket. `roles/objectstorage.admin` and `roles/owner` hold it. It's a permission of its own: writing to a bucket doesn't include it, so `roles/objectstorage.object-user` can't make a bucket public, and no viewer role can either. See [Roles](../iam/roles.md#rolesobjectstorageadmin).

## Make a bucket public

Send `SetBucketPublicAccess` with `PUBLIC_READ`. It answers with the bucket, whose `publicAccess` is now `PUBLIC_READ`:

```sh
curl -sS -X POST \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>:setPublicAccess" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"publicAccess": "PUBLIC_READ", "requestId": "<uuid>"}'
```

`requestId` is optional: a repeat with the same UUID within a day answers the bucket as the first request left it.

## Make it private again

Send the same request with `PRIVATE`. Setting the value the bucket has already changes nothing and still answers the bucket.

A bucket that Origin Cloud [blocked](blocked-buckets.md) can be made `PRIVATE`, but not `PUBLIC_READ`.

## Check a bucket's setting

`GetBucket` and `ListBuckets` show each bucket's `publicAccess`; see [Bucket reference](bucket-reference.md).

## What gets recorded

Every switch is recorded in your organization's audit log as `objectstorage.buckets.setPublicAccess`, with the bucket, who made it, and the value before and after. See [Audit log](../iam/audit-log.md).

## Errors

| Error | Cause |
|---|---|
| `PERMISSION_DENIED` | You don't hold `objectstorage.bucket.set_public_access` on the bucket. |
| `NOT_FOUND` | The bucket doesn't exist, or it was deleted. |
| `FAILED_PRECONDITION` | The bucket is blocked, and you asked for `PUBLIC_READ`. |
| `BAD_REQUEST` on `publicAccess` | The value is missing or isn't `PRIVATE` or `PUBLIC_READ`. |
