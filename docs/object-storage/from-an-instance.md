---
id: from-an-instance
title: Use Object Storage from an instance without keys
nav_title: From an instance
description: Let software on an instance read and write buckets with temporary S3 credentials from the metadata service, with no key stored on the instance.
page_type: task
parent: home
nav_order: 15
tags: [object-storage, compute, instances, iam, service-accounts]
related: [getting-started, s3-api]
last_reviewed: 2026-12-16
---

# Use Object Storage from an instance without keys

An instance that runs as a service account gets temporary S3 credentials for that account from its metadata service. The AWS CLI and the AWS SDKs find them on their own, the way they find an EC2 instance role's credentials, so no access key is stored on the instance, in its image or in its snapshots.

```mermaid
sequenceDiagram
    accTitle: How software on an instance gets and uses temporary S3 credentials
    accDescr: The S3 client asks the metadata service for a session token, then for the name of the instance's service account, then for that account's temporary credentials. It signs its S3 requests with them. The S3 endpoint checks the credentials and the account's roles.
    participant App as AWS CLI or SDK on the instance
    participant MDS as Metadata service (169.254.169.254)
    participant S3 as S3 endpoint
    App->>MDS: PUT /latest/api/token
    MDS-->>App: session token
    App->>MDS: GET /latest/meta-data/iam/security-credentials/
    MDS-->>App: the service account's id
    App->>MDS: GET /latest/meta-data/iam/security-credentials/<service-account-id>
    MDS-->>App: access key ID, secret, session token, expiration
    App->>S3: request signed with the temporary credentials
    S3-->>App: answered with the service account's permissions
```

The credentials act as the instance's service account. They are valid for an hour, and the metadata service hands them out with at least 30 minutes left; the CLI and the SDKs fetch new ones before they expire. They stop working as soon as the instance stops, or runs as another service account or none, even before they expire.

## Before you begin

- A bucket in the instance's region. See [Get started with Object Storage](getting-started.md#step-1-create-a-bucket).
- An instance that runs as a `WORKLOAD` service account. See [Run an instance as a service account](../compute/instances/service-account.md).
- A way for the instance to reach the region's S3 endpoint: a gateway endpoint of its VPC, a NAT gateway or a Floating IP. See [Reaching the S3 endpoint](index.md#reaching-the-s3-endpoint).
- The AWS CLI or an AWS SDK on the instance.

The bucket's [HMAC key access](hmac-key-access.md) doesn't matter: temporary credentials are no HMAC key, and a bucket whose `hmacKeyAccess` is `DENIED` accepts them.

## Grant the service account a role

Grant the instance's service account a role that holds the permissions your software needs. `roles/objectstorage.object-user` on the project reads, writes, lists and deletes objects in the project's buckets:

```sh
curl -X POST -H "Authorization: Bearer $(origin id token)" -H "Content-Type: application/json" \
  https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
  -d '{"member": "//iam.origincloudapis.eu/organizations/<org-id>/serviceAccounts/<service-account-id>",
       "role": "//iam.origincloudapis.eu/roles/objectstorage.object-user"}'
```

For the permission each S3 operation needs, see [S3 API reference](s3-api.md#permissions).

## Use the AWS CLI

1. On the instance, point the CLI at the region's S3 endpoint. Set no keys:

   ```sh
   export AWS_REGION=eu-central1
   export AWS_ENDPOINT_URL_S3=https://objectstorage.eu-central1.origincloud.zone
   export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
   export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
   ```

   The checksum settings make the CLI send an upload's body plainly; see [S3 API reference](s3-api.md#signing-requests).

2. Store and read an object:

   ```sh
   echo "hello from the instance" > hello.txt
   aws s3 cp hello.txt s3://<bucket>/hello.txt
   aws s3 cp s3://<bucket>/hello.txt -
   ```

3. Verify where the CLI took its credentials from:

   ```sh
   aws configure list
   ```

   The `access_key` row shows the type `iam-role`, and the access key ID starts with `OT`.

## Use an AWS SDK

Any AWS SDK's default credential chain finds the credentials in the same way. Create the client without keys. With Python and `boto3`:

```python
import boto3
from botocore.config import Config

s3 = boto3.client(
    "s3",
    endpoint_url="https://objectstorage.eu-central1.origincloud.zone",
    region_name="eu-central1",
    config=Config(
        request_checksum_calculation="when_required",
        response_checksum_validation="when_required",
    ),
)
s3.put_object(Bucket="<bucket>", Key="from-boto3.txt", Body=b"hello")
print(s3.get_object(Bucket="<bucket>", Key="from-boto3.txt")["Body"].read())
```

If environment variables or a profile with keys are set, the SDK uses those first. Remove them to use the instance's credentials.

## If this fails

| Symptom | Cause |
|---|---|
| The CLI or SDK finds no credentials | The instance runs as no service account: the metadata service answers `404`. Or the request reached it through a proxy (`X-Forwarded-For`), which it refuses with `403`. |
| `AccessDenied` | The service account's roles don't permit the operation on that bucket. Or the instance stopped, or runs as another service account now: the message then says so, and the SDK gets the new account's credentials on its next refresh. |
| `ExpiredToken` | The credentials expired; the SDK fetches new ones. |

## Related

- [Instance metadata service](../compute/reference/metadata-service.md#s3-credentials)
- [Run an instance as a service account](../compute/instances/service-account.md)
- [S3 API reference](s3-api.md)
