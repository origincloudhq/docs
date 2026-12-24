---
id: bucket-reference
title: Bucket resource reference
description: The fields of a bucket as the bucket API's GetBucket, ListBuckets and CreateBucket return it, including its stored bytes and object count, its versioning and its default retention.
page_type: reference
parent: home
nav_order: 80
tags: [object-storage, buckets, reference]
last_reviewed: 2026-12-23
---

# Bucket resource reference

The bucket API (`https://objectstorage.origincloudapis.eu`, `v1beta1`) returns a bucket as the JSON object below, from `GetBucket`, `ListBuckets`, `CreateBucket`, `SetBucketHmacKeyAccess`, `SetBucketPublicAccess` and `SetBucketWebsite`. Every field but `name` and `tags` is output only, unless its description says otherwise. A field that is unset is left out of the response.

| Field | Type | Description |
|---|---|---|
| `name` | string | The bucket's resource name, `projects/<project-id>/regions/<region>/buckets/<bucket>`. Its last segment is the name S3 clients use. |
| `createTime` | timestamp | When the bucket was created. |
| `updateTime` | timestamp | When the bucket's settings last changed. Not changed by `storedBytes` or `objectCount`. |
| `tags` | map of strings | Not supported on buckets yet: a create with tags is refused. |
| `hmacKeyAccess` | enum | `DENIED` or `ALLOWED`: whether the bucket accepts requests signed with an HMAC key. See [HMAC key access](hmac-key-access.md). |
| `publicAccess` | enum | `PRIVATE` or `PUBLIC_READ`: whether anyone may read the bucket's objects without a credential. `PRIVATE` for a new bucket. See [Make objects public](public-access.md). |
| `website` | object | The bucket's static website, unset when it has none: `indexDocument`, the object served for a path ending in `/` (`index.html` unless set otherwise), and `errorDocument`, the object served with a `404` for a missing one, unset when there is none. Served only while `publicAccess` is `PUBLIC_READ`. See [Host a static website](website.md). |
| `websiteUri` | string | The URL of the bucket's website, `https://<bucket>.website.<region>.origincloud.zone/`. Set exactly when `website` is. |
| `blocked` | boolean | Whether Origin Cloud blocked the bucket for abuse. See [Blocked buckets](blocked-buckets.md). |
| `blockTime` | timestamp | Since when the bucket is blocked. Unset while it isn't. |
| `storedBytes` | int64, as a string | The bytes the bucket stores, as of `usageUpdateTime`. |
| `objectCount` | int64, as a string | The objects the bucket holds, as of `usageUpdateTime`. |
| `usageUpdateTime` | timestamp | When `storedBytes` and `objectCount` were last sampled. |



Timestamps are RFC 3339 strings in UTC, such as `2026-12-10T12:05:00Z`. As in every Origin Cloud REST API, 64-bit integers are JSON strings, such as `"5368709120"`.


## Stored bytes and object count

`storedBytes` and `objectCount` show how much the bucket holds:

- **Every object version counts,** including the noncurrent versions a versioned bucket keeps after an object is overwritten or deleted. Stored data is billed from the same figure, so `storedBytes` is the size your stored-data charge is based on.
- **They're sampled, not live.** Origin Cloud samples every bucket at least every 5 minutes, so an upload or a delete shows within about 5 minutes. `usageUpdateTime` says when the values were read.
- **They're unset until the first sample,** a few minutes after the bucket is created.
- **`GetBucket` and `ListBuckets` return them.** `CreateBucket`, `SetBucketHmacKeyAccess`, `SetBucketPublicAccess` and `SetBucketWebsite` answer without them; get the bucket to read them.
- **A sample that fails keeps the last values.** If a bucket can't be sampled for a while, `usageUpdateTime` stays at the last successful sample, and `storedBytes` and `objectCount` show the values read then.

For example, a bucket holding 1,204 objects of 5 GiB in all:

```json
{
  "name": "projects/my-project/regions/eu-central1/buckets/my-bucket",
  "createTime": "2026-12-01T09:00:00Z",
  "updateTime": "2026-12-01T09:00:00Z",
  "hmacKeyAccess": "DENIED",
  "publicAccess": "PRIVATE",
  "storedBytes": "5368709120",
  "objectCount": "1204",
  "usageUpdateTime": "2026-12-10T12:05:00Z"
}
```

This example is illustrative.


