---
id: s3-api
title: S3 API reference
nav_title: S3 API
description: The operations Object Storage's S3 endpoint serves, the permission each needs, how requests are authenticated and addressed, and every error it answers.
page_type: reference
parent: home
nav_order: 90
tags: [reference, object-storage, api, errors]
last_reviewed: 2026-12-24
---

# S3 API reference

Each region has one S3 endpoint. It speaks the Amazon S3 REST API for the operations below; anything else is answered with `NotImplemented`. To set it up, see [Get started with Object Storage](getting-started.md).

## Endpoint

| Region | Endpoint |
|---|---|
| `eu-central1` | `https://objectstorage.eu-central1.origincloud.zone` |

- **Path-style** requests name the bucket in the path: `https://objectstorage.eu-central1.origincloud.zone/<bucket>/<key>`.
- **Virtual-hosted** requests name it in the host: `https://<bucket>.objectstorage.eu-central1.origincloud.zone/<key>`. A bucket name with a dot is reachable path-style only.
- The endpoint is reachable from the internet over IPv4, on HTTPS (TCP port 443) only: it has no IPv6 address, and it never serves S3 over plain HTTP. A request to port 80 gets `404` and is never redirected. Use `https://` endpoint URLs. The endpoint's name and every bucket's name below it resolve to one address.
- From a VPC, the subnets whose route tables are attached to a gateway endpoint for Object Storage reach the same address inside the region, without internet access. Any other subnet reaches it the way it reaches the internet, through a NAT gateway or an instance's Floating IP, and that traffic is billed as VPC egress and ingress. See [Gateway endpoints](../network/gateway-endpoints/index.md).
- Each client address may hold up to 256 connections open to the endpoint at once and open up to 50 new ones a second, with short bursts of up to 200. A connection beyond that isn't accepted, and the client retries it. Many clients behind one address, such as a NAT gateway or a CI provider, share these limits.
- Every bucket host shares one site, in a browser's sense, with every other name under `origincloud.zone`, other customers' buckets and load balancers included. Don't rely on cookies or the browser's same-site rules to keep a bucket's content apart from them; to serve content to browsers under a site of its own, put it behind a domain of yours.
- Buckets are created, deleted and configured for HMAC keys through the bucket API at `https://objectstorage.origincloudapis.eu`, not through S3.

## Operations

| Operation | Notes |
|---|---|
| `ListBuckets` | The buckets in the region of the projects where you may list buckets: a service account's own organization's; with your own login's token, every organization's |
| `ListObjectsV2`, `ListObjects` | `ListObjects` is version 1 of the listing, which older SDKs and tools send by default |
| `GetBucketLocation` | Answers the bucket's region, `eu-central1`. Clients such as minio-go ask it before their first request on a bucket when no region is configured |
| `HeadBucket` | Answers whether the bucket exists and you may list it: `200` with the bucket's region in the `x-amz-bucket-region` header, `404` for a bucket that doesn't exist, `403` for one you may not list. Many clients check a bucket this way before they use it, such as minio-go and the tools built on it (Velero, Loki, `mc`), rclone, Terraform's S3 backend and the SDKs' bucket-exists helpers |
| `GetObject` | Ranged reads included |
| `HeadObject` | |
| `PutObject` | `If-None-Match: *` writes only if no object has the key, and `If-Match` with an ETag only over an object with that ETag; otherwise the request is answered `412 PreconditionFailed` and nothing is written. Both work with and without versioning: with it, the current version decides, and a deleted object counts as absent. While versioning is suspended, a deleted object still counts as existing for `If-None-Match: *` until its delete marker is deleted. Terraform's S3 backend can lock its state this way, with `use_lockfile`: keep versioning on the state's bucket on, not suspended. Multipart uploads don't check these headers, see `CompleteMultipartUpload` |
| `CopyObject` | Within the region, between buckets you may read from and write to. The source is at most 5 GiB: copy a larger object as a multipart upload of `UploadPartCopy` parts, as the AWS CLI's `aws s3 cp` does on its own |
| `DeleteObject` | `DeleteObjects` (a batch) isn't served |
| `CreateMultipartUpload`, `UploadPart`, `UploadPartCopy`, `CompleteMultipartUpload`, `AbortMultipartUpload`, `ListParts` | A part copied with `UploadPartCopy` is at most 5 GiB. `CompleteMultipartUpload` doesn't support `If-None-Match` and `If-Match`, so they don't protect an existing object: write an object that must not be overwritten with `PutObject` |
| `ListMultipartUploads` | A bucket's unfinished multipart uploads, with their upload IDs. See [Delete a bucket](delete-bucket.md#empty-the-bucket) |
| `ListObjectVersions` | A bucket's object versions and delete markers, with their version IDs |
| `GetBucketVersioning`, `PutBucketVersioning` | |
| `GetBucketLifecycleConfiguration`, `PutBucketLifecycleConfiguration`, `DeleteBucketLifecycle` | |
| `GetObjectTagging`, `PutObjectTagging`, `DeleteObjectTagging` | An object's tags, or a version's with `versionId`. At most 10 tags per object, a key of at most 128 and a value of at most 256 characters; more is `InvalidTag`. `x-amz-tagging` on `PutObject` and `CreateMultipartUpload` sets tags too |




Not served, answered with `NotImplemented`: creating or deleting a bucket through S3, ACLs (an `x-amz-grant-*` header, or `x-amz-acl` other than `private` or `bucket-owner-full-control`), bucket policies, object lock, choosing server-side encryption (any `x-amz-server-side-encryption*` or `x-amz-copy-source-server-side-encryption*` header: every object is encrypted with a key Origin Cloud manages, see [Encryption](index.md#encryption)), bucket tagging, CORS configuration (`PutBucketCors`, `GetBucketCors`; see [Objects in a browser](#objects-in-a-browser)), website configuration (`PutBucketWebsite`, `GetBucketWebsite`; set a website with the bucket API instead, see [Host a static website](website.md)), and every other operation not in the table.

A copy that takes longer than 10 seconds is answered `200 OK` right away, and its result, or its error, follows in the body once the copy ends, as on Amazon S3. S3 SDKs and the AWS CLI read both; if you call the API yourself, check the body of a copy's `200` for an `<Error>`.

## Objects in a browser

Objects are served sandboxed: every answer carries `Content-Security-Policy: sandbox` and `X-Content-Type-Options: nosniff`, and never sets a cookie. Opened in a browser, for example through a presigned URL:

- **An HTML or SVG object doesn't run.** The browser shows it without scripts, forms, cookies or storage, even with a `response-content-type` override. The endpoint doesn't host websites: a public bucket's [website](website.md) is served on a host of its own.
- **Some browsers download a PDF instead of showing it.**
- Images, video and downloads behave as usual, and so does an object embedded in another site's page, such as with `<img src>`.

- **Your own web pages can't call the endpoint from the browser.** It answers CORS only for the Origin Cloud console, whose object browser uses it, and you can't configure CORS for your own origins. Call the endpoint from your server, or let the browser download through a presigned URL, which needs no CORS.

S3 clients and SDKs ignore these headers.

## Permissions

Access is decided by Origin Cloud IAM roles alone; there are no bucket policies or ACLs. Each operation needs one permission on the bucket, from a role binding that covers the bucket. A binding on a project or an organization covers every bucket in it. See [Roles](../iam/roles.md#rolesobjectstorageadmin) for the roles that hold the permissions.


| Operation | Permission |
|---|---|
| `ListBuckets` | `objectstorage.bucket.list`, on each project listed |
| `GetObject`, `HeadObject`, `GetObjectTagging` | `objectstorage.object.read` |
| `PutObject`, `CreateMultipartUpload`, `UploadPart`, `CompleteMultipartUpload`, `PutObjectTagging`, `DeleteObjectTagging` | `objectstorage.object.create` |
| `CopyObject`, `UploadPartCopy` | `objectstorage.object.create` on the target bucket and `objectstorage.object.read` on the source bucket |
| `DeleteObject`, `AbortMultipartUpload` | `objectstorage.object.delete` |
| `ListObjectsV2`, `ListObjects`, `ListParts`, `ListMultipartUploads`, `ListObjectVersions` | `objectstorage.object.list` |
| `GetBucketLocation` | `objectstorage.object.list`: whoever may list a bucket's objects may learn its region |
| `HeadBucket` | `objectstorage.object.list`: whoever may list a bucket's objects may learn that it exists |
| `GetBucketVersioning` | `objectstorage.bucket.get_versioning` |
| `PutBucketVersioning` | `objectstorage.bucket.set_versioning` |
| `GetBucketLifecycleConfiguration` | `objectstorage.bucket.get_lifecycle` |
| `PutBucketLifecycleConfiguration`, `DeleteBucketLifecycle` | `objectstorage.bucket.set_lifecycle` |

A bucket of another organization answers `AccessDenied`, the same answer as a bucket of yours that your roles don't permit. A service account reaches only its own organization's buckets. A person, with their own login's token, reaches every organization's where their roles permit the request.


## Authenticating requests

Every request carries one credential: an Origin Cloud access token, or an AWS Signature Version 4 signature. A request that carries both a token and a signature is refused with `InvalidRequest`. A request with no credential at all is anonymous: it's served only to download an object of a bucket whose objects are public, and refused with `AccessDenied` otherwise. See [Make objects public](public-access.md).

### With an access token

Send the access token you use for the REST APIs, yours or a service account's, as a bearer token:

```text
Authorization: Bearer <access-token>
```

- **The bucket's `hmacKeyAccess` doesn't apply.** A bucket that refuses HMAC keys serves a token.
- **The body isn't signed.** Send its SHA-256 in `x-amz-content-sha256` to have it checked. Signed chunks (`STREAMING-AWS4-HMAC-SHA256-PAYLOAD`) need a signature and are answered with `NotImplemented`.
- **A token stops working** when it expires, and a service account's when what it was issued for is gone: its key or federated credential deleted, its instance stopped, or the account deleted.

See [Use the S3 endpoint with your Origin Cloud login](use-your-login.md).

### Signing requests

A signed request is signed with AWS Signature Version 4, for the service `s3` and the endpoint's region, with one of two credentials:

- **Temporary credentials** of an instance's service account, from its metadata service: an access key ID starting with `OT`, a secret and a session token in `X-Amz-Security-Token`. They're valid for an hour, and only while the instance runs as that service account. Every bucket accepts them, whatever its `hmacKeyAccess`. See [Use Object Storage from an instance without keys](from-an-instance.md).
- **The HMAC key** of an `EXTERNAL` service account ([Manage HMAC keys for S3 clients](../iam/hmac-keys.md)), with an access key ID starting with `OC`. **The bucket must allow HMAC keys:** a bucket whose `hmacKeyAccess` is `DENIED`, as every new bucket is, refuses them. See [Allow or deny HMAC keys on a bucket](hmac-key-access.md).
- **Signed headers:** the request's time must be within 15 minutes of the endpoint's clock.
- **Presigned URLs:** valid for at most 7 days.
- **Payloads:** `UNSIGNED-PAYLOAD`, the payload's SHA-256, or `aws-chunked` with signed chunks (`STREAMING-AWS4-HMAC-SHA256-PAYLOAD`). With your client's request checksum calculation set to `when_required`, as [the getting-started tutorial](getting-started.md#step-5-configure-the-aws-cli) shows, the AWS CLI and SDKs send one of these.
- **Not accepted:** signature version 2 and SigV4a.
- **A deleted key** stops working within a minute, normally within 30 seconds. A new key works within seconds.

## Errors

Errors are S3's XML error documents. Every answer carries a request ID in `x-amz-request-id`: quote it when you contact support. S3 clients retry `ServiceUnavailable` and `SlowDown` on their own.

| Code | HTTP status | Cause |
|---|---|---|
| `AccessDenied` | 403 | The request carries no credential, and isn't a `GetObject` or `HeadObject` of a [public bucket](public-access.md); the access token expired or isn't Origin Cloud's; its key was deleted; the instance its temporary credentials were issued to stopped or runs as another service account; the presigned URL expired; an `x-amz-*` header isn't signed; your roles don't permit the operation; or the bucket refuses HMAC keys, which the message then says, with where to allow them; or your project's object storage key in the KMS is disabled or scheduled for deletion, which the message names |
| `AccessForbidden` | 403 | A browser asked to call the endpoint from a web page other than the Origin Cloud console's (a CORS preflight); see [Objects in a browser](#objects-in-a-browser) |
| `AllAccessDisabled` | 403 | The bucket, or the bucket you copy from, is blocked after an abuse report; see [Blocked buckets](blocked-buckets.md) |
| `InvalidAccessKeyId` | 403 | No HMAC key has the access key ID |
| `InvalidToken` | 400 | The session token can't be read, wasn't issued by Origin Cloud, or isn't the access key ID's |
| `ExpiredToken` | 400 | The temporary credentials expired; SDKs fetch new ones and retry |
| `SignatureDoesNotMatch` | 403 | The signature isn't the one the key gives; check the secret and the region |
| `RequestTimeTooSkewed` | 403 | Your computer's clock is more than 15 minutes off |
| `AuthorizationHeaderMalformed` | 400 | The `Authorization` header can't be read, or is signed for another region or service |
| `AuthorizationQueryParametersError` | 400 | The same for a presigned URL, or its expiry is longer than 7 days |
| `InvalidRequest` | 400 | The host isn't this region's endpoint or a bucket under it; signature version 2; an access token beside a signature; a copy's source, or a copied part, is larger than 5 GiB; a copy of an object onto itself that changes nothing; a `response-*` parameter in a request without a credential |
| `InvalidArgument` | 400 | A key with a `.` or `..` segment between slashes, such as `a/../b`; a malformed `x-amz-copy-source`, `x-amz-copy-source-range` or `x-amz-metadata-directive`; a copy range beyond the end of the source |
| `InvalidURI` | 400 | The path or query isn't UTF-8 |
| `XAmzContentSHA256Mismatch` | 400 | The body isn't the one whose SHA-256 was signed |
| `IncompleteBody` | 400 | An `aws-chunked` body ended early or has another length than declared |
| `NoSuchBucket` | 404 | No bucket of that name exists in the region (a request without a credential gets `AccessDenied` instead) |
| `NotImplemented` | 501 | An operation, feature or payload form this endpoint doesn't serve |
| `InternalError` | 500 | A fault of the platform's; retry, and contact support with the request ID if it persists |
| `ServiceUnavailable` | 503 | The endpoint can't decide on the request right now, or a new bucket's encryption key isn't ready yet; retry |
| `SlowDown` | 503 | The endpoint is busy; retry after a pause |



Errors about objects, such as `NoSuchKey`, `NoSuchUpload`, `InvalidRange` and a copy's or a conditional upload's `PreconditionFailed`, are S3's, with S3's meaning.
