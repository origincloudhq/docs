---
id: getting-started
title: Get started with Object Storage
nav_title: Get started
description: Create a bucket, give an EXTERNAL service account an HMAC key, and store and read objects with the AWS CLI and an AWS SDK from your own computer.
page_type: tutorial
parent: home
nav_order: 10
tags: [getting-started, object-storage, buckets, service-accounts, api]
last_reviewed: 2026-12-17
---

# Get started with Object Storage

This tutorial takes you from an empty project to objects you upload, list, share and delete with the AWS CLI and an AWS SDK on your own computer. You create the bucket and the credential through the Origin Cloud REST APIs, and use standard S3 tools for the objects over the internet.

## What you'll build

You'll end up with one bucket in the region `eu-central1`, which accepts requests signed with an HMAC key, and one `EXTERNAL` service account that may read and write the objects of your project's buckets. The service account's HMAC key is configured in the AWS CLI and an SDK on your computer, which talk to the S3 endpoint over the internet.

```mermaid
flowchart LR
  accTitle: Tutorial end state
  accDescr: The AWS CLI and an AWS SDK on your computer sign S3 requests with the HMAC key of an EXTERNAL service account and send them over the internet to the S3 endpoint objectstorage.eu-central1.origincloud.zone. The endpoint checks the key's service account's roles in IAM and the bucket's hmacKeyAccess, which is ALLOWED, and serves the objects of the bucket in your project.
  subgraph you["Your computer"]
    cli[AWS CLI]
    sdk[AWS SDK]
  end
  subgraph org[Organization]
    sa["EXTERNAL service account, roles/objectstorage.object-user, HMAC key"]
    subgraph proj[Project]
      bucket["Bucket, hmacKeyAccess ALLOWED"]
    end
  end
  cli -->|"SigV4, HMAC key, HTTPS"| ep["objectstorage.eu-central1.origincloud.zone"]
  sdk -->|"SigV4, HMAC key, HTTPS"| ep
  ep -->|checks roles of| sa
  ep --> bucket
```

## What you'll learn

- How a bucket is created through the management API, and addressed by S3 tools.
- Why a bucket refuses HMAC keys until you allow them, and how to allow them.
- How to give an `EXTERNAL` service account an HMAC key and the roles it needs.
- How to configure the AWS CLI and an AWS SDK for the Origin Cloud S3 endpoint.

## Before you begin

- An organization and a project; see [Get started with Origin Cloud](../platform/getting-started/index.md).
- An org-wide `roles/owner` assignment, which holds everything below: creating a bucket (`objectstorage.bucket.create`), allowing HMAC keys on it (`objectstorage.bucket.set_hmac_key_access`), creating a service account and its HMAC key, and granting it a role.
- The `origin` CLI, signed in, and an access token in `$TOKEN` for the REST calls; see [Use the REST APIs](../platform/access/api.md#authenticate).
- On your computer, the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) version 2, and for the SDK step Python 3 with `boto3`. The computer needs to reach the internet over IPv4: the S3 endpoint has no IPv6 address.

> **Tip:** To use Object Storage from instances whose subnets don't reach the internet, or to keep their S3 traffic inside the region, give their VPC a gateway endpoint first. See [Gateway endpoints](../network/gateway-endpoints/index.md). Everything below then works the same on such an instance.

Throughout, replace `<org-id>`, `<project-id>` and `<bucket>` with your own values. Choose a bucket name that follows S3's rules, such as `my-first-bucket-2026`: lowercase letters, digits and hyphens, 3 to 63 characters, unique among all buckets of the region.

## Step 1: Create a bucket

```sh
curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets?bucketId=<bucket>" \
  -d '{}'
```

The answer is the bucket, with `"hmacKeyAccess": "DENIED"`: every new bucket refuses HMAC keys. A name another bucket of the region has is refused with `CONFLICT`, and a name that breaks a naming rule with `BAD_REQUEST` naming the rule. A project whose billing account has no verified payment method is refused with [`PAYMENT_METHOD_REQUIRED`](../platform/reference/errors.md#payment_method_required). A create past your organization's bucket quota, 100 buckets in a region unless support has raised it, is refused with [`QUOTA_EXCEEDED`](../platform/reference/errors.md#quota_exceeded); see [Limits](../platform/reference/limits.md#object-storage). The create is recorded in your organization's [audit log](../iam/audit-log.md) as `objectstorage.buckets.create`.

## Step 2: Allow HMAC keys on the bucket

An HMAC key is a static secret that works until it's deleted, so a bucket accepts requests signed with one only once you allow it. Allow it on this bucket only:

```sh
curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>:setHmacKeyAccess" \
  -d '{"hmacKeyAccess": "ALLOWED"}'
```

The answer is the bucket, now `"hmacKeyAccess": "ALLOWED"`. For what the setting does and how to switch it off again, see [Allow or deny HMAC keys on a bucket](hmac-key-access.md).

## Step 3: Create a service account and grant it a role

1. Create an `EXTERNAL` service account:

   ```sh
   origin iam create-service-account --organization <org-id> --display-name s3-uploader --type EXTERNAL
   ```

   Note its `<service-account-id>` and its `member`, `//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>`.

2. Grant it `roles/objectstorage.object-user` on the project. The role reads, writes, lists and deletes objects, and can't change or delete buckets:

   ```sh
   curl -X POST -H "Authorization: Bearer $(origin id token)" -H "Content-Type: application/json" \
     https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
     -d '{"member": "//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>",
          "role": "//iam.origincloudapis.eu/roles/objectstorage.object-user"}'
   ```

   The binding takes effect at the S3 endpoint within seconds. For the permission each S3 operation needs, see [S3 API reference](s3-api.md#permissions).


## Step 4: Create an HMAC key

```sh
curl -sS -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys" \
  -d '{}'
```

The answer holds the key's `accessKeyId`, starting with `OC`, and its `secret`.

> **Important:** The secret is in this answer only. Store it at once where the S3 client reads it, and keep it out of version control and logs. No other request returns it. See [Manage HMAC keys for S3 clients](../iam/hmac-keys.md).

## Step 5: Configure the AWS CLI

Add a profile for Origin Cloud. In `~/.aws/credentials`:

```ini
[origin]
aws_access_key_id = <access-key-id>
aws_secret_access_key = <secret>
```

In `~/.aws/config`:

```ini
[profile origin]
region = eu-central1
endpoint_url = https://objectstorage.eu-central1.origincloud.zone
request_checksum_calculation = when_required
response_checksum_validation = when_required
```

- `region` must be the endpoint's region: a request signed for another region is refused.
- `request_checksum_calculation = when_required` makes the CLI send an upload's body plainly, instead of streaming it with its checksum in a trailer (`STREAMING-UNSIGNED-PAYLOAD-TRAILER`), the default of recent versions of the AWS CLI and the AWS SDKs.
- The endpoint serves path-style and virtual-hosted requests. A bucket name with a dot is reachable path-style only: for one, add `s3 =` and, on the next line, `  addressing_style = path` to the profile.

## Step 6: Store, list and read objects

```sh
echo "hello, origin" > hello.txt
aws --profile origin s3 cp hello.txt s3://<bucket>/notes/hello.txt
aws --profile origin s3 ls s3://<bucket>/notes/
aws --profile origin s3 cp s3://<bucket>/notes/hello.txt -
```

The last command prints `hello, origin`. Large files are uploaded in parts (a multipart upload) without anything to configure.

`aws --profile origin s3 ls` without a bucket lists the buckets of your organization in the region that the service account may list: with `roles/objectstorage.object-user` on the project, every bucket of the project.


## Step 7: Share an object with a presigned URL

A presigned URL lets anyone who holds it read one object, for a limited time and without a credential of their own:

```sh
aws --profile origin s3 presign s3://<bucket>/notes/hello.txt --expires-in 3600
```

The URL works for an hour (at most 7 days), from wherever the endpoint is reachable. It is signed with the HMAC key, so it stops working when the key is deleted, or when the bucket's `hmacKeyAccess` is set back to `DENIED`.

## Step 8: Use an AWS SDK

Any AWS SDK works with the same settings: the endpoint, the region and the key. With Python and `boto3`:

```python
import boto3
from botocore.config import Config

s3 = boto3.Session(profile_name="origin").client(
    "s3",
    endpoint_url="https://objectstorage.eu-central1.origincloud.zone",
    region_name="eu-central1",
    config=Config(
        request_checksum_calculation="when_required",
        response_checksum_validation="when_required",
    ),
)

s3.put_object(Bucket="<bucket>", Key="notes/from-python.txt", Body=b"hello from boto3")
for item in s3.list_objects_v2(Bucket="<bucket>", Prefix="notes/").get("Contents", []):
    print(item["Key"], item["Size"])
print(s3.get_object(Bucket="<bucket>", Key="notes/from-python.txt")["Body"].read())
```

In a program that runs elsewhere, pass the key through the environment (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`) or your secret manager instead of a profile.

## What works

The endpoint serves objects (put, get with ranges, head, copy, delete), object tags, listing objects (`ListObjectsV2` and version 1, `ListObjects`), a bucket's region and whether it exists (`GetBucketLocation`, `HeadBucket`), multipart uploads, presigned URLs, and a bucket's versioning and lifecycle configuration. Anything else is answered with `NotImplemented`. Commands you may reach for that need an operation it doesn't serve:

- `aws s3 mb` and `aws s3 rb`: create and delete buckets through the management API instead.
- `aws s3 rm --recursive` and `aws s3 sync --delete`: they delete with `DeleteObjects`; delete objects one by one instead.

See [S3 API reference](s3-api.md) for the full list and every error.

## Clean up

1. Delete the objects:

   ```sh
   aws --profile origin s3 rm s3://<bucket>/notes/hello.txt
   aws --profile origin s3 rm s3://<bucket>/notes/from-python.txt
   ```

2. Delete the HMAC key, so that no copy of its secret works any more:

   ```sh
   curl -sS -X DELETE -H "Authorization: Bearer $TOKEN" \
     "https://iam.origincloudapis.eu/v1beta1/organizations/<org-id>/serviceAccounts/<service-account-id>/hmacKeys/<access-key-id>"
   ```

3. Delete the bucket. It's deleted only once it's empty, multipart uploads you didn't finish included (see [Delete a bucket](delete-bucket.md)). Its name is held for your project for 30 days:

   ```sh
   curl -sS -X DELETE -H "Authorization: Bearer $TOKEN" \
     "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>"
   ```

4. Delete the service account, if nothing else uses it, as [Use service accounts](../iam/service-accounts.md#revoke-a-service-account) describes. That deletes its role bindings and any HMAC keys left.

## Next steps

- [Gateway endpoints](../network/gateway-endpoints/index.md): reach the S3 endpoint from a VPC without internet access
- [Allow or deny HMAC keys on a bucket](hmac-key-access.md)
- [Manage HMAC keys for S3 clients](../iam/hmac-keys.md): rotating a key without a gap
- [S3 API reference](s3-api.md): operations, permissions and errors
- [Roles](../iam/roles.md#rolesobjectstorageadmin): the Object Storage roles
