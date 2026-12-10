---
id: blocked-buckets
title: Blocked buckets
description: A bucket reported for abuse can be blocked. It refuses every S3 request and can't be deleted until the block is lifted; if the case isn't resolved, Origin Cloud can remove it.
page_type: concept
parent: home
nav_order: 30
tags: [object-storage, buckets, security]
last_reviewed: 2026-12-10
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

## When Origin Cloud removes a blocked bucket

If an abuse case about a blocked bucket isn't resolved, for instance because nobody answers it, an Origin Cloud operator can remove the bucket. Only a blocked bucket is removed this way. Removing it is a delete, the same as yours:

- The bucket's state becomes `DELETED`, with `deleteTime`. It is gone from your bucket list, and nothing is served from it.
- Its name stays your project's for 30 days, as after any delete. Within that time only your project can create a bucket of that name, and that bucket is a new, empty one that isn't blocked.
- Its objects can't be recovered through Origin Cloud. A removal can't be undone.

```mermaid
stateDiagram-v2
  accTitle: A bucket's block
  accDescr: A live bucket is blocked by an Origin Cloud operator after an abuse report. While blocked, every S3 request to it is refused with AllAccessDisabled, its details show blocked and blockTime and its owner's DeleteBucket is refused with FAILED_PRECONDITION. An operator lifts the block and the bucket is live as before, and can be deleted again; or, if the case isn't resolved, an operator removes the blocked bucket, which deletes it.
  [*] --> Live: CreateBucket
  Live --> Blocked: operator blocks it after an abuse report
  Blocked --> Live: operator lifts the block
  Live --> [*]: DeleteBucket
  Blocked --> Blocked: DeleteBucket refused (FAILED_PRECONDITION)
  Blocked --> [*]: operator removes it, case unresolved
```

## Getting a block lifted

Contact Origin Cloud support about a blocked bucket as soon as you can, naming it by its resource name, `projects/<project-id>/regions/<region>/buckets/<bucket-id>`. Once the reported content is dealt with, an operator lifts the block, and the bucket shows `blocked: false` again. S3 requests are served again within moments.
