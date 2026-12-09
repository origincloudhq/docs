---
id: blocked-buckets
title: Blocked buckets
description: Origin Cloud blocks a bucket whose content was reported for abuse. A blocked bucket refuses every S3 request, shows the block in its details and can't be deleted until the block is lifted.
page_type: concept
parent: home
nav_order: 30
tags: [object-storage, buckets, security]
last_reviewed: 2026-12-08
availability: preview
---

# Blocked buckets

When Origin Cloud receives a report of abuse about a bucket's content, such as phishing pages or malware, an Origin Cloud operator can block the bucket. A block is a measure of the platform's, not a setting of yours: no role or permission lets you set or lift it.

## What a block means for you

While a bucket is blocked:

- **Its details show it.** `GetBucket` and `ListBuckets` return the bucket with `blocked` set to `true` and `blockTime`, since when it is blocked. Both fields are output only.
- **You can't delete it.** `DeleteBucket` is refused with `FAILED_PRECONDITION` (HTTP 409) and a message saying the bucket is blocked. Its objects stay as they are.
- **Every S3 request to it is refused,** whoever sends it, you included: `403 AllAccessDisabled`, "All access to this object has been disabled". That holds for reading, writing, listing and deleting objects, and for copying an object out of it into another bucket. S3's `ListBuckets` still lists it.

Deleting your organization still deletes its blocked buckets.

```mermaid
stateDiagram-v2
  accTitle: A bucket's block
  accDescr: A live bucket is blocked by an Origin Cloud operator after an abuse report. While blocked, every S3 request to it is refused with AllAccessDisabled, its details show blocked and blockTime and its owner's DeleteBucket is refused with FAILED_PRECONDITION. An operator lifts the block and the bucket is live as before, and can be deleted again.
  [*] --> Live: CreateBucket
  Live --> Blocked: operator blocks it after an abuse report
  Blocked --> Live: operator lifts the block
  Live --> [*]: DeleteBucket
  Blocked --> Blocked: DeleteBucket refused (FAILED_PRECONDITION)
```

## Getting a block lifted

Contact Origin Cloud support about a blocked bucket, naming it by its resource name, `projects/<project-id>/regions/<region>/buckets/<bucket-id>`. Once the reported content is dealt with, an operator lifts the block, and the bucket shows `blocked: false` again. S3 requests are served again within moments.
