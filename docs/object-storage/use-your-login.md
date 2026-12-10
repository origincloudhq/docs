---
id: use-your-login
title: Use the S3 endpoint with your Origin Cloud login
nav_title: Use your login
description: Send S3 requests with the access token of your CLI login or a service account's, with no HMAC key, and see what your token reaches.
page_type: task
parent: home
nav_order: 16
tags: [object-storage, api, security, cli]
last_reviewed: 2026-12-10
availability: preview
---

# Use the S3 endpoint with your Origin Cloud login

The S3 endpoint accepts the same access token as the REST APIs, in the `Authorization` header as a bearer token. You need no HMAC key, and the bucket's `hmacKeyAccess` doesn't apply: a bucket that refuses HMAC keys serves your token. Your roles decide what you may do, as they do for every other request.

```mermaid
flowchart LR
  accTitle: An S3 request with an Origin Cloud access token
  accDescr: The origin CLI prints the access token of your login, or of the service account you act as. Your tool sends the S3 request to the endpoint with the token as a bearer token. The endpoint checks the token as the REST APIs do, then your roles in the bucket's organization, and serves the bucket in your project. The bucket's hmacKeyAccess isn't checked.
  cli["origin id token"] -->|access token| tool[curl or your own tool]
  tool -->|"Authorization: Bearer, HTTPS"| ep["objectstorage.eu-central1.origincloud.zone"]
  ep -->|"token checked, then your roles"| bucket["Bucket in your project"]
```

Use a token when your own tool or script talks to the endpoint over HTTP. The AWS CLI and the AWS SDKs sign every request with AWS Signature Version 4 and can't send a bearer token: on an instance, they use its [temporary credentials](from-an-instance.md); elsewhere, an [HMAC key](../iam/hmac-keys.md).

## Before you begin

- The `origin` CLI, signed in with `origin id login`; see [Use the CLI](../platform/access/cli.md).
- A bucket, and a role that permits what you do with it, such as `roles/objectstorage.object-user` on its project. See [Permissions](s3-api.md#permissions).

## Send requests with your token

1. Upload an object. `origin id token --as-header --raw` prints the whole header, renewing the token first if it has expired:

   ```sh
   curl -sS -X PUT --data-binary @notes.txt \
     -H "$(origin id token --as-header --raw)" \
     "https://objectstorage.eu-central1.origincloud.zone/<bucket>/notes/hello.txt"
   ```

   A successful upload answers `200` with an empty body.

2. Read it back:

   ```sh
   curl -sS -H "$(origin id token --as-header --raw)" \
     "https://objectstorage.eu-central1.origincloud.zone/<bucket>/notes/hello.txt"
   ```

3. List the buckets you may list:

   ```sh
   curl -sS -H "$(origin id token --as-header --raw)" \
     "https://objectstorage.eu-central1.origincloud.zone/"
   ```

   Example output (illustrative):

   ```xml
   <?xml version="1.0" encoding="UTF-8"?>
   <ListAllMyBucketsResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Owner><ID>//iam.origincloudapis.eu/users/<user-id></ID><DisplayName>//iam.origincloudapis.eu/users/<user-id></DisplayName></Owner><Buckets><Bucket><Name><bucket></Name><CreationDate>2026-12-10T09:00:00.000Z</CreationDate><BucketRegion>eu-central1</BucketRegion></Bucket></Buckets></ListAllMyBucketsResult>
   ```

Every other operation of the [S3 API reference](s3-api.md#operations) works the same way, with S3's paths and query parameters.

## Whose token it is

`origin id token` prints the token of whoever the CLI acts as, and the endpoint treats the request as that caller's:

| The CLI acts as | The request is | It reaches |
|---|---|---|
| You, signed in with `origin id login` | Yours | The buckets of every organization where your roles permit it. Your `ListBuckets` lists the buckets of every project, in every organization, where you may list buckets |
| A service account you [impersonate](../platform/access/cli.md#act-as-a-service-account-with-your-login) | The service account's | Its own organization's buckets only, as its roles permit |
| A service account, from a credentials file, a CI job or an instance | The service account's | Its own organization's buckets only, as its roles permit |

A bucket you may not reach answers `AccessDenied`, whether it belongs to another organization or your roles there don't permit the request.

## When a request is refused

| Code | What to do |
|---|---|
| `AccessDenied` | The token expired, or it isn't Origin Cloud's, or your roles don't permit the request. `origin id token` renews an expired token: send the request again with a fresh one. If it still fails, check your roles on the bucket's project |
| `InvalidRequest` | The request carries a SigV4 signature or a presigned URL's parameters beside the token. Send one or the other |
| `NotImplemented` | The body is sent in signed chunks (`STREAMING-AWS4-HMAC-SHA256-PAYLOAD`), which need a SigV4 signature. Send the body plainly |
| `ServiceUnavailable` | The endpoint can't check the token right now. Retry |

The body of a request with a token isn't signed. To have the endpoint check it, send its SHA-256 in `x-amz-content-sha256`.

For every error the endpoint answers, see [Errors](s3-api.md#errors).
