---
id: home
title: What is Origin Cloud Object Storage?
nav_title: Object Storage
description: Object Storage keeps files as objects in buckets of a region, reached with S3-compatible tools and authorized by Origin Cloud IAM.
page_type: overview
parent: null
nav_order: 0
tags: [overview, object-storage, buckets]
last_reviewed: 2026-12-24
---

# What is Origin Cloud Object Storage?

Object Storage keeps files, such as backups, exports and logs, as objects in buckets. A bucket belongs to a project and a region, and S3-compatible tools address it by its name alone, so a bucket's name is unique among all buckets of its region.

Who may do what with a bucket is decided by Origin Cloud IAM, with the same roles and role bindings as every other resource. See [Roles](../iam/roles.md#rolesobjectstorageadmin).

A bucket of another organization answers S3's `AccessDenied`, the same answer as a bucket of your own that your roles don't permit. Listing your buckets (S3's `ListBuckets`) shows the buckets of the region in every project of your organization where you hold `objectstorage.bucket.list`, for example through `roles/objectstorage.viewer` or `roles/objectstorage.object-user` on the project.

## Get started

[Get started with Object Storage](getting-started.md) walks you through creating a bucket, giving a service account an HMAC key, and storing and reading objects with the AWS CLI and an AWS SDK.

## Endpoints

Object Storage has three endpoints:

- **The bucket API**, `https://objectstorage.origincloudapis.eu` (regional name `https://objectstorage.eu-central1.origincloudapis.eu`), creates, lists and deletes buckets and switches a bucket's HMAC key access and public access. It's an Origin Cloud REST API like every other, reachable from the internet and authenticated with your Origin Cloud token.
- **The S3 endpoint**, `objectstorage.<region>.origincloud.zone`, serves the objects in the buckets to S3-compatible tools.
- **The website host**, `<bucket>.website.<region>.origincloud.zone`, serves a public bucket as a static website to browsers. See [Host a static website](website.md).



## Reaching the S3 endpoint

The region's S3 endpoint, `objectstorage.<region>.origincloud.zone`, is reachable from the internet over IPv4 and HTTPS, from your computer, a CI job or another cloud. See [S3 API reference](s3-api.md#endpoint).

Instances reach the same endpoint inside the region, without internet access, through a gateway endpoint of their VPC, from the subnets whose route tables it is attached to. From any other subnet they reach it over the internet, through a NAT gateway or a Floating IP, billed as VPC egress. See [Gateway endpoints](../network/gateway-endpoints/index.md).

## Credentials for S3 requests

S3 requests go to the region's S3 endpoint, `objectstorage.<region>.origincloud.zone`, and carry one of three credentials:

- **An Origin Cloud access token,** yours or a service account's, the one the REST APIs take. Your own tools send it as a bearer token, and a bucket serves it whatever its HMAC key setting. See [Use the S3 endpoint with your Origin Cloud login](use-your-login.md).
- **Temporary credentials** of an instance's service account, valid for an hour, which software on the instance gets from its metadata service with no key stored, and signs with AWS Signature Version 4. See [Use Object Storage from an instance without keys](from-an-instance.md).
- **An HMAC key**, the static secret of an `EXTERNAL` service account, for the AWS CLI, the AWS SDKs and other S3 tools outside the platform, which sign with AWS Signature Version 4; see [Manage HMAC keys for S3 clients](../iam/hmac-keys.md). A bucket refuses requests signed with an HMAC key until you allow them on that bucket. See [HMAC key access](hmac-key-access.md).

An HMAC key works until it's deleted, wherever it's copied to, so it is the weakest credential Origin Cloud issues: prefer an access token or temporary credentials wherever your software can use one.

## Encryption

Every object is encrypted at rest, always, with a key of its own. You don't choose or send a key, and there is no setting to turn encryption off:

- Each bucket has a data key, wrapped by your project's object storage key in the [KMS](../kms/index.md), tagged `origin:name=objectstorage`, which Origin Cloud creates with your project's first bucket in the region. You see the key and its audit log entries, but you can't change it.
- Each object's key is derived from its bucket's data key, its bucket and its name. The storage cluster keeps no key. A copy (`CopyObject`, `UploadPartCopy`) is decrypted with its source's key and encrypted again with its target's, so a copied object, like any other, opens only with its own.
- An answer about an object carries `x-amz-server-side-encryption: AES256`.
- A request that sets its own server-side encryption (any `x-amz-server-side-encryption*` header) is answered with `NotImplemented`.
- While your project's object storage key is disabled or scheduled for deletion, reading and writing objects in its buckets is answered with `AccessDenied`, naming the key.

See [Encryption at rest](../platform/encryption-at-rest.md).

## Pricing

Object Storage has four prices. The prices for stored data and requests depend on a bucket's redundancy class, and every bucket is a single-zone bucket today: its data is kept in one zone of the region. At this page's last review, the list prices for single-zone buckets are, before VAT:

| What | List price | Product key |
|---|---|---|
| Stored data | 0.01 EUR per GiB-month | `objectstorage.storage_single_zone` |
| Write requests: `PUT`, `COPY`, `POST` and `LIST` | 0.0043 EUR per 1,000 requests | `objectstorage.request_write_single_zone` |
| Read requests: `GET` and every other request | 0.00035 EUR per 1,000 requests | `objectstorage.request_read_single_zone` |
| Egress: data sent from your buckets to clients on the internet | 0.05 EUR per GB | `objectstorage.egress` |

Egress is billed from the first gigabyte, in decimal gigabytes (10^9 bytes), with no free amount and no volume discount. The [price list](../pricing/reference/price-list-api.md#objectstorage_storage) is authoritative. See [Pricing](../pricing/index.md).

Stored data is billed by the hour: once an hour, Origin Cloud reads how many bytes each bucket holds, every object version included, and bills them for the time the bucket existed in that hour. A deleted bucket is billed up to its deletion.

Requests and egress are billed per bucket, per hour:

- A request is billed once Object Storage accepted it and the bucket answered it, including an answer such as `NoSuchKey` or a failed precondition. A request refused for its credential or its permissions, to a bucket that doesn't exist or is blocked, or that failed with a server error (`5xx`) isn't billed.
- Listing your buckets (`ListBuckets`), asking a bucket's region (`GetBucketLocation`) and checking that a bucket exists (`HeadBucket`) aren't billed.
- A copy is billed once, on the bucket it copies to.
- Egress is the data in the answers sent to clients on the internet. Downloads by your instances through a VPC's [gateway endpoint](../network/gateway-endpoints/index.md) aren't billed as egress, though their requests are billed as any other. Data you upload isn't billed as egress.

Your project's first bucket in a region also creates a KMS key in your project, tagged `origin:name=objectstorage`, which holds your buckets' data keys. Its key version, one `GenerateDataKey` request per bucket, and the `Decrypt` requests that open a bucket's data key are billed as [KMS usage](../kms/index.md#pricing). A bucket's data key is opened when the bucket's objects are read or written, at most once every five minutes per server answering the region's S3 requests, not once per request.

## Use Object Storage

- [Use Object Storage from an instance without keys](from-an-instance.md): temporary credentials from the metadata service, found by the AWS CLI and the AWS SDKs.
- [Monitor a bucket's usage](monitor-usage.md): a bucket's size, and its requests, traffic and stored GiB-months in Observability, to check against your bill.

## Bucket settings

- [Use your login](use-your-login.md): send S3 requests with your Origin Cloud access token, no HMAC key needed.
- [HMAC key access](hmac-key-access.md): whether a bucket accepts requests signed with an HMAC key.
- [Make objects public](public-access.md): whether anyone may read a bucket's objects without a credential.
- [Host a static website](website.md): serve a public bucket as a website on its own host.
- [Blocked buckets](blocked-buckets.md): what it means when Origin Cloud blocks a bucket reported for abuse.
- [Delete a bucket](delete-bucket.md): empty a bucket and delete it.

## Reference

- [`origin objectstorage` and `origin s3` commands](cli.md): every command for buckets and their objects.
- [Bucket resource reference](bucket-reference.md): a bucket's fields, including how much it stores and how many objects it holds.
- [S3 API reference](s3-api.md): the endpoint, the operations it serves, the permission each needs, and its errors.

