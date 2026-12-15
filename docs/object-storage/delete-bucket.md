---
id: delete-bucket
title: Delete a bucket
description: A bucket is deleted only once it is empty. Delete its objects and abort its unfinished multipart uploads, then delete it with DeleteBucket.
page_type: task
parent: home
nav_order: 25
tags: [object-storage, buckets, api]
last_reviewed: 2026-12-14
availability: preview
---

# Delete a bucket

You delete a bucket through the bucket API, not through S3. A bucket is deleted only once it is empty, as S3's own `DeleteBucket` requires. Until then the delete is refused and the bucket stays as it is, its objects included.

A bucket is empty when it holds none of these:

- **Objects.**
- **Object versions and delete markers.** In a bucket with versioning on, deleting an object keeps its earlier versions and adds a delete marker, so the bucket isn't empty yet.
- **Unfinished multipart uploads.** An upload that was started and neither completed nor aborted holds its parts, even though no object shows it.

Once deleted, the bucket can't be restored. Its name stays your project's for 30 days: only your project can create a bucket with that name again until then, and anyone can after that.

```mermaid
flowchart TD
  accTitle: What DeleteBucket does with a bucket
  accDescr: A bucket that doesn't exist, or was deleted, is refused with NOT_FOUND. A bucket blocked for abuse is refused with FAILED_PRECONDITION saying it is blocked. Otherwise Object Storage asks whether the bucket is empty. If that can't be found out now, the delete is refused with UNAVAILABLE, to be retried. A bucket holding objects, object versions, delete markers or unfinished multipart uploads is refused with FAILED_PRECONDITION saying it isn't empty. An empty bucket is deleted, and its name is held for your project for 30 days.
  req[DeleteBucket] --> exists{Bucket exists?}
  exists -->|no| nf["NOT_FOUND"]
  exists -->|yes| blocked{Blocked for abuse?}
  blocked -->|yes| fpb["FAILED_PRECONDITION: blocked"]
  blocked -->|no| ask{Empty?}
  ask -->|can't tell now| un["UNAVAILABLE: retry"]
  ask -->|no| fpe["FAILED_PRECONDITION: isn't empty"]
  ask -->|yes| gone["Deleted; name held 30 days"]
```

## Before you begin

- `objectstorage.bucket.delete` on the bucket. `roles/objectstorage.admin` and `roles/owner` hold it.
- To empty the bucket: `objectstorage.object.list` and `objectstorage.object.delete` on it, and an S3 client set up as [Get started](getting-started.md) describes.

## Empty the bucket

1. List the objects, and delete each. The S3 endpoint doesn't serve `DeleteObjects`, so `aws s3 rm --recursive` doesn't work; delete objects one by one:

   ```sh
   aws --profile origin s3 ls --recursive s3://<bucket>/
   aws --profile origin s3 rm s3://<bucket>/<key>
   ```

2. List the multipart uploads that were started and neither completed nor aborted, and abort each:

   ```sh
   aws --profile origin s3api list-multipart-uploads --bucket <bucket> \
     --query 'Uploads[].[Key, UploadId]' --output text
   aws --profile origin s3api abort-multipart-upload \
     --bucket <bucket> --key <key> --upload-id <upload-id>
   ```

3. If versioning was ever on, list the object versions and delete markers, and delete each by its version ID:

   ```sh
   aws --profile origin s3api list-object-versions --bucket <bucket> \
     --query '[Versions, DeleteMarkers][][].[Key, VersionId]' --output text
   aws --profile origin s3api delete-object \
     --bucket <bucket> --key <key> --version-id <version-id>
   ```

   Deleting a version removes it for good. Deleting a delete marker by its version ID removes the marker. The AWS CLI pages through long listings on its own.

Listing needs `objectstorage.object.list` on the bucket, as listing its objects does. For a bucket with many uploads or versions, a lifecycle rule can remove them instead, without a call per item. Lifecycle rules run once a day, so this takes up to two days:

```sh
aws --profile origin s3api put-bucket-lifecycle-configuration --bucket <bucket> \
  --lifecycle-configuration '{"Rules": [{"ID": "empty-bucket", "Status": "Enabled",
    "Filter": {"Prefix": ""},
    "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 1},
    "NoncurrentVersionExpiration": {"NoncurrentDays": 1},
    "Expiration": {"ExpiredObjectDeleteMarker": true}}]}'
```

## Delete the bucket

Send `DeleteBucket`. It answers with an empty body once the bucket is deleted:

```sh
curl -sS -X DELETE \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>?requestId=<uuid>" \
  -H "$(origin id token --as-header --raw)"
```

`requestId` is optional: a repeat with the same UUID within a day succeeds again instead of answering `NOT_FOUND`. A repeat also answers a refusal the same way the first request was answered, so send a new UUID after you have emptied the bucket.

## Errors

| Error | Cause |
|---|---|
| `FAILED_PRECONDITION` (409), "isn't empty" | The bucket holds objects, object versions, delete markers or unfinished multipart uploads. [Empty it](#empty-the-bucket) and delete it again. |
| `FAILED_PRECONDITION` (409), "is blocked" | Origin Cloud blocked the bucket for abuse. See [Blocked buckets](blocked-buckets.md). |
| `UNAVAILABLE` (503) | Whether the bucket is empty can't be found out right now. Nothing changed; retry. |
| `NOT_FOUND` | The bucket doesn't exist, or it was deleted. |
| `PERMISSION_DENIED` | You don't hold `objectstorage.bucket.delete` on the bucket. |

Deleting your organization deletes its buckets whatever they hold.

## Audit

Every delete is recorded in your organization's audit log as `objectstorage.buckets.delete`, with the bucket, who deleted it, and until when its name is held for your project (`name_held_until`). Creating a bucket is recorded as `objectstorage.buckets.create`. A refused delete records nothing, and neither does the end of a name's hold. See [Audit log](../iam/audit-log.md).
