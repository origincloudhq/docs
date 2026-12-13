---
id: website
title: Host a static website
description: Serve a public bucket as a static website on its own host by setting its index and error documents with SetBucketWebsite, which needs a permission of its own.
page_type: task
parent: home
nav_order: 23
tags: [object-storage, buckets, security, api]
last_reviewed: 2026-12-12
availability: preview
---

# Host a static website

A bucket can serve its objects as a static website, on a host of its own:

```text
https://<bucket>.website.<region>.origincloud.zone/
```

The bucket shows this URL as `websiteUri` once it has a website. A website has two settings:

| Setting | What it does |
|---|---|
| `indexDocument` | The object served for `/` and for every path ending in `/`: with `index.html`, `/` serves `index.html` and `/docs/` serves `docs/index.html`. `index.html` when you don't set it. |
| `errorDocument` | Optional. The object served, with status `404`, for a path whose object doesn't exist, such as `404.html`. Without it, a missing object is a plain `404`. |

The site is served only while the bucket's [`publicAccess`](public-access.md) is `PUBLIC_READ`: every object in the bucket is public then, whether a page links to it or not. The site never lists the bucket's keys.

> **Not yet served:** You can set and read a bucket's website today, but the website host doesn't serve sites yet. Serving comes in a later release of the preview; until then, the URL doesn't answer.

> **Warning:** Until Origin Cloud's website domain is on the [Public Suffix List](https://publicsuffix.org/), a browser treats every site under `origincloud.zone`, yours and every other customer's, as one site. Don't rely on cookies, `localStorage` or other same-site isolation on a bucket website: another site under `origincloud.zone` may read or set them. A site that needs cookies, logins or same-site isolation should be served from a domain of its own. Custom domains for bucket websites aren't supported yet.

```mermaid
flowchart LR
  accTitle: Steps to host a static website from a bucket
  accDescr: Upload index.html and any other pages to the bucket, make the bucket PUBLIC_READ, set its website with SetBucketWebsite, then open the bucket's websiteUri.
  up["1. Upload index.html"] --> pub["2. Make the bucket PUBLIC_READ"]
  pub --> set["3. SetBucketWebsite"]
  set --> open["4. Open websiteUri"]
```

## Before you begin

- A bucket whose name has no dot (`.`). The website host's certificate covers one name label, so a bucket such as `my.site` can't have a website. Pick a name such as `my-site` instead.
- `objectstorage.bucket.set_website` on the bucket. `roles/objectstorage.admin` and `roles/owner` hold it. It's a permission of its own: writing to a bucket doesn't include it, so `roles/objectstorage.object-user` can't set a website, and no viewer role can either. See [Roles](../iam/roles.md#rolesobjectstorageadmin).
- `objectstorage.bucket.set_public_access` on the bucket, to make it public in step 2. The same roles hold it.
- The AWS CLI set up for the region's S3 endpoint, as in [Get started with Object Storage](getting-started.md).

## Step 1: Upload your pages

Upload the index document, and any other pages, with the content type a browser should see. The site serves each object with the `Content-Type` it was stored with:

```sh
echo '<!doctype html><title>Hello</title><h1>Hello, origin</h1>' > index.html
echo '<!doctype html><title>Not found</title><h1>Not found</h1>' > 404.html
aws --profile origin s3 cp index.html s3://<bucket>/index.html --content-type text/html
aws --profile origin s3 cp 404.html s3://<bucket>/404.html --content-type text/html
```

## Step 2: Make the bucket public

Send `SetBucketPublicAccess` with `PUBLIC_READ`, as [Make objects public](public-access.md) describes:

```sh
curl -sS -X POST \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>:setPublicAccess" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"publicAccess": "PUBLIC_READ"}'
```

## Step 3: Set the website

Send `SetBucketWebsite` with the website. It answers with the bucket, which now shows `website` and `websiteUri`:

```sh
curl -sS -X POST \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>:setWebsite" \
  -H "$(origin id token --as-header --raw)" \
  -H "Content-Type: application/json" \
  -d '{"website": {"indexDocument": "index.html", "errorDocument": "404.html"}, "requestId": "<uuid>"}'
```

```json
{
  "name": "projects/<project-id>/regions/eu-central1/buckets/<bucket>",
  "publicAccess": "PUBLIC_READ",
  "website": {"indexDocument": "index.html", "errorDocument": "404.html"},
  "websiteUri": "https://<bucket>.website.eu-central1.origincloud.zone/"
}
```

The response above is shortened. `requestId` is optional: a repeat with the same UUID within a day answers the bucket as the first request left it. Setting the website the bucket has already changes nothing and still answers the bucket. To change the documents, send the request again with the new ones.

## Step 4: Open the site

Open the bucket's `websiteUri` in a browser, `https://<bucket>.website.eu-central1.origincloud.zone/`. It shows `index.html`; a path that doesn't exist shows `404.html` with status `404`.

## Stop serving the site

There are two ways, depending on what you want to keep:

- **Remove the website.** Send `SetBucketWebsite` without a `website`, or with an empty one (`{"website": {}}`). The bucket's `website` and `websiteUri` are gone. Removing a website from a bucket that has none changes nothing.
- **Make the bucket private.** Send `SetBucketPublicAccess` with `PRIVATE`. The site stops being served, along with every anonymous read, but the bucket keeps its website: making it `PUBLIC_READ` again serves the site again. While the bucket is private, you can remove its website but not set or change it.

A bucket that Origin Cloud [blocked](blocked-buckets.md) serves nothing. Its website can be removed, but not set or changed.

## What gets recorded

Every change is recorded in your organization's audit log as `objectstorage.buckets.setWebsite`, with the bucket, who made it, and the website before and after. See [Audit log](../iam/audit-log.md).

## Errors

| Error | Cause |
|---|---|
| `PERMISSION_DENIED` | You don't hold `objectstorage.bucket.set_website` on the bucket. |
| `NOT_FOUND` | The bucket doesn't exist, or it was deleted. |
| `FAILED_PRECONDITION`: make the bucket public first | The bucket is `PRIVATE`. Make it `PUBLIC_READ`, then set the website. |
| `FAILED_PRECONDITION`: its name has a dot | The bucket's name has a dot; see [Before you begin](#before-you-begin). |
| `FAILED_PRECONDITION`: blocked | The bucket is blocked; its website can only be removed. |
| `BAD_REQUEST` on `website.indexDocument` | The index document holds a `/`, is `.` or `..`, or is longer than 1,024 bytes. It is a single name, such as `index.html`, used in every folder. |
| `BAD_REQUEST` on `website.errorDocument` | The error document has a `.` or `..` path segment, or is longer than 1,024 bytes. |

S3's `PutBucketWebsite` and `GetBucketWebsite` aren't served on the S3 endpoint: they're answered with `NotImplemented`. `SetBucketWebsite` is the only way to set a website.
