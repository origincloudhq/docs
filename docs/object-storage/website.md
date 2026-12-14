---
id: website
title: Host a static website
description: Serve a public bucket as a static website on its own host by setting its index and error documents with SetBucketWebsite, which needs a permission of its own.
page_type: task
parent: home
nav_order: 23
tags: [object-storage, buckets, security, api]
last_reviewed: 2026-12-14
availability: preview
---

# Host a static website

A bucket can serve its objects as a static website, on a host of its own:

```text
https://<bucket>.website.<region>.origincloud.zone/
```

In `eu-central1`, a bucket named `my-site` is served at `https://my-site.website.eu-central1.origincloud.zone/`. The bucket shows this URL as `websiteUri` once it has a website. The host is the region's: it serves the same site whichever zone answers. A website has two settings:

| Setting | What it does |
|---|---|
| `indexDocument` | The object served for `/` and for every path ending in `/`: with `index.html`, `/` serves `index.html` and `/docs/` serves `docs/index.html`. `index.html` when you don't set it. |
| `errorDocument` | Optional. The object served, with status `404`, for a path whose object doesn't exist, such as `404.html`. Without it, a missing object is a plain `404`. |

The site is served only while the bucket's [`publicAccess`](public-access.md) is `PUBLIC_READ`: every object in the bucket is public then, whether a page links to it or not. The site never lists the bucket's keys.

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

Upload the index document and any other pages. Set the content type a browser should see when you can; a page uploaded without one is still shown, because the site serves it with the type its extension implies (see [Content types](#content-types)):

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

Open the bucket's `websiteUri` in a browser, `https://<bucket>.website.eu-central1.origincloud.zone/`. It shows `index.html`. A new site can take up to a minute after step 3 to answer.

Or check it with `curl`, with no credentials:

```sh
SITE=https://<bucket>.website.eu-central1.origincloud.zone
curl -sS "$SITE/"                                        # your index.html
curl -sS -o /dev/null -w '%{http_code}\n' "$SITE/nope"   # 404, with 404.html as the body
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' \
  "http://<bucket>.website.eu-central1.origincloud.zone/" # 301 to https://
```

The first prints the page you uploaded in step 1. The second prints `404`, and without `-o /dev/null` it prints your `404.html`. The third shows that plain HTTP is redirected to HTTPS.

## How the site answers

The path of the request picks the object:

| Request | Served |
|---|---|
| `/` | The index document, `index.html` |
| A path ending in `/`, such as `/docs/` | That folder's index document, `docs/index.html` |
| Any other path, such as `/about.html` | The object with that key, `about.html` |
| `/docs` (no slash) when `docs` doesn't exist but `docs/index.html` does | A `301` redirect to `/docs/` |
| A key that doesn't exist | `404`, with the error document's body, or a plain page without one |

Each object is served with the `Content-Type` ([below](#content-types)), `Cache-Control`, `Content-Encoding` and `Content-Disposition` it was stored with, and with its `ETag` and `Last-Modified`, so a browser's cache and `Range` requests work. Every answer carries `X-Content-Type-Options: nosniff`: a browser uses the type the site sends and never guesses one. Query strings are ignored, and the site never lists the bucket's keys.

To have a browser download an object instead of showing it, store it with `Content-Disposition: attachment`, for example `aws --profile origin s3 cp report.html s3://<bucket>/report.html --content-disposition attachment`. The error document is always shown: its `Content-Disposition` isn't served.

### Content types

Many upload tools, such as `aws s3api put-object`, `curl` and most SDKs, send no content type, and the object is then stored as `binary/octet-stream`. When an object's stored type is missing, `binary/octet-stream` or `application/octet-stream`, the site serves it with the type of its key's extension, ignoring case. The key is the one actually served: `/` and `/docs/` get the index document's type, and a missing page gets the error document's.

| Extension | Served as |
|---|---|
| `html`, `htm` | `text/html; charset=utf-8` |
| `css` | `text/css; charset=utf-8` |
| `js`, `mjs` | `text/javascript; charset=utf-8` |
| `json` | `application/json` |
| `txt` | `text/plain; charset=utf-8` |
| `xml` | `application/xml` |
| `svg` | `image/svg+xml` |
| `png`, `jpg`, `jpeg`, `gif`, `webp`, `avif` | `image/png`, `image/jpeg`, `image/gif`, `image/webp`, `image/avif` |
| `ico` | `image/x-icon` |
| `woff`, `woff2` | `font/woff`, `font/woff2` |
| `pdf` | `application/pdf` |
| `wasm` | `application/wasm` |
| `webmanifest` | `application/manifest+json` |
| `mp4` | `video/mp4` |

Any other extension keeps the stored type. Any other stored type is served as it is: an `.html` object stored as `text/plain` is shown as text. Only the website does this; the S3 endpoint always answers with the stored type. Unlike AWS S3 website hosting, which serves the stored type as it is, a page here is shown even when its upload set no type; a site that relied on a typeless `.html` being downloaded should store it with `Content-Disposition: attachment` instead.

Only `GET` and `HEAD` are served; any other method is answered `405`. Plain `http://` is answered with a `301` redirect to the same URL over `https://`.

A bucket that is private, has no website or doesn't exist answers the same plain `404`, so nobody can tell which bucket names exist. A [blocked](blocked-buckets.md) bucket answers `403` with a page saying the site has been disabled.

The website host serves sites only. To upload, list or manage objects, use the region's S3 endpoint, as in [Get started with Object Storage](getting-started.md); the website host doesn't answer the S3 API, and the S3 endpoint doesn't render pages.

## From a VPC

An instance in a VPC opens the site by the same URL. In a subnet whose route table is attached to a [gateway endpoint](../network/gateway-endpoints/index.md) for Object Storage, the request travels through the endpoint, as S3 requests do, and its traffic out of Object Storage isn't billed as egress. Plain `http://` isn't carried by the endpoint: from a VPC with a way to the internet, it gets the same redirect to `https://`.

## What it costs

Every request a site serves is billed to the bucket's project as a read request, and the bytes it sends to the internet as egress, as for any [public download](public-access.md); see [Pricing](index.md#pricing). Requests through a VPC gateway endpoint send no billable egress. A name that serves no site bills nothing. Your project's spend limit bounds what a busy site can cost.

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
