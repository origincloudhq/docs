---
id: monitor-usage
title: Monitor a bucket's usage
description: Read a bucket's stored bytes and object count, and query its requests, traffic and stored GiB-months in Observability to check them against your bill.
page_type: task
parent: home
nav_order: 28
tags: [object-storage, buckets, observability, metrics, api]
last_reviewed: 2026-12-10
availability: preview
---

# Monitor a bucket's usage

You can see how much a bucket holds, and how it's used, in two places:

- **On the bucket.** `GetBucket` and `ListBuckets` return its current `storedBytes` and `objectCount`, sampled at least every 5 minutes.
- **In Observability.** Four metrics count the bucket's requests, the object data sent to and from it, and the data it stores over time. They're the quantities Object Storage pricing is based on, counted per bucket, so you can check a bill against them.

## Before you begin

- The `origin` CLI, logged in. The examples get an access token from it with `origin id token`. See [Use the REST APIs](../platform/access/api.md).
- To read the bucket: `objectstorage.bucket.get` on it, or `objectstorage.bucket.list` on the project to list buckets. `roles/objectstorage.viewer` holds both.
- To query its metrics: `observability.metric.get` on the bucket. The built-in Owner and Viewer roles hold it. See [Roles](../iam/roles.md).

Throughout, replace `<project-id>` and `<bucket>` with your own values. The examples use the region `eu-central1`.

## Read a bucket's size

Get the bucket:

```sh
curl -sS -H "$(origin id token --as-header --raw)" \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets/<bucket>"
```

The answer holds three usage fields:

**`storedBytes`**  
The bytes the bucket stores, every object version included. Stored data is billed from the same figure.

**`objectCount`**  
The objects the bucket holds.

**`usageUpdateTime`**  
When the two were last sampled. An upload or a delete shows within about 5 minutes.

Example output (illustrative):

```json
{
  "name": "projects/<project-id>/regions/eu-central1/buckets/<bucket>",
  "hmacKeyAccess": "DENIED",
  "storedBytes": "5368709120",
  "objectCount": "1204",
  "usageUpdateTime": "2026-12-10T12:05:00Z"
}
```

The fields are unset until the bucket's first sample, a few minutes after it's created. To see every bucket of a project in the region at once, list them:

```sh
curl -sS -H "$(origin id token --as-header --raw)" \
  "https://objectstorage.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/buckets" \
  | jq -r '.buckets[] | [.name, .storedBytes, .objectCount, .usageUpdateTime] | @tsv'
```

For every field and how sampling works, see [Bucket resource reference](bucket-reference.md#stored-bytes-and-object-count).

## Query a bucket's metrics

A bucket has four metrics. Each is a counter, which you query as a per-second `RATE` or a total `INCREASE` per period:

| Metric | Counts |
|---|---|
| `objectstorage.origincloudapis.eu/bucket/requests` | Requests the bucket answered, refusals and errors included |
| `objectstorage.origincloudapis.eu/bucket/received_bytes` | Object data clients sent to the bucket |
| `objectstorage.origincloudapis.eu/bucket/sent_bytes` | Object data the bucket sent to clients |
| `objectstorage.origincloudapis.eu/bucket/stored_byte_seconds` | Stored bytes multiplied by the seconds they were stored |

A query names the bucket by its full name, `//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>`, and returns one series per metric: the bucket's total, summed over every label value.

The requests are counted by class (`operation_class`: `read`, `write`, `list` or `delete`) and by status (`status_class`: `2xx`, `3xx`, `4xx` or `5xx`), and the data by network (`network`: `internet` or `platform`). To get one part, add a `labelFilters` parameter, `<label>=<value>`, as in [Egress to the internet](#egress-to-the-internet) and [Requests of one class](#requests-of-one-class). The answer is still one series per metric, summed over the labels you don't filter on. Every metric in a filtered query must have the label, so query the requests and the data separately.

### Requests and traffic per hour

This query asks for the requests and the bytes sent and received in each hour of a day:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/requests" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/sent_bytes" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/received_bytes" \
  --data-urlencode "startTime=2026-12-09T00:00:00Z" \
  --data-urlencode "endTime=2026-12-10T00:00:00Z" \
  --data-urlencode "period=3600s" \
  --data-urlencode "statistic=INCREASE"
```

It returns three series of 24 data points each. Each point's `value` is the requests, or bytes, in the hour that ends at its `endTime`. Use `statistic=RATE` instead for requests per second or bytes per second.

A bucket's requests and data are counted from its first request: a bucket nobody has used yet has no data points.

### Egress to the internet

Only the data a bucket sends to the `internet` is billed as egress. This query asks for it alone, over November 2026 as one period:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/sent_bytes" \
  --data-urlencode "labelFilters=network=internet" \
  --data-urlencode "startTime=2026-11-01T00:00:00Z" \
  --data-urlencode "endTime=2026-12-01T00:00:00Z" \
  --data-urlencode "period=2592000s" \
  --data-urlencode "statistic=INCREASE"
```

Its one data point is the bytes sent to the internet in the month, by every gateway that served the bucket. With `labelFilters=network=platform` instead, it's the data sent through a VPC's gateway endpoint or within the platform.

### Requests of one class

This query asks for the bucket's `write` requests in the same month:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/requests" \
  --data-urlencode "labelFilters=operation_class=write" \
  --data-urlencode "startTime=2026-11-01T00:00:00Z" \
  --data-urlencode "endTime=2026-12-01T00:00:00Z" \
  --data-urlencode "period=2592000s" \
  --data-urlencode "statistic=INCREASE"
```

Use `operation_class=read`, `list` or `delete` for the other classes. Add a second filter, such as `labelFilters=status_class=5xx`, to get the requests of that class answered with that status; to watch a bucket's errors as they happen, query `status_class=5xx` alone with `statistic=RATE`. Each label can be given once, so each class or status is its own query.

### Average GiB stored, and GiB-months

`stored_byte_seconds` grows by the bucket's size for every second it's stored. Over a period, its `INCREASE` divided by 2^30 and by the period's length in seconds is the average GiB stored in that period.

Over a whole month, the same arithmetic gives the GiB-months that stored data is billed in. This query asks for November 2026, 30 days or 2,592,000 seconds, as one period:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>" \
  --data-urlencode "metrics=objectstorage.origincloudapis.eu/bucket/stored_byte_seconds" \
  --data-urlencode "startTime=2026-11-01T00:00:00Z" \
  --data-urlencode "endTime=2026-12-01T00:00:00Z" \
  --data-urlencode "period=2592000s" \
  --data-urlencode "statistic=INCREASE"
```

Example output (illustrative):

```json
{
  "timeSeries": [
    {
      "metric": "objectstorage.origincloudapis.eu/bucket/stored_byte_seconds",
      "resource": "//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/<bucket>",
      "unit": "byte_seconds",
      "points": [
        { "endTime": "2026-12-01T00:00:00Z", "value": 139156940390400000 }
      ]
    }
  ]
}
```

139,156,940,390,400,000 / 2^30 / 2,592,000 = 50, so the bucket stored 50 GiB on average in November: 50 GiB-months. To see how the size changed over the month, query the same window with `period=86400s`: each day's `INCREASE` / 2^30 / 86,400 is that day's average GiB.

The stored data is sampled at least every 5 minutes, so use a period of at least 10 minutes for this metric.

## Check a bill against your metrics

Compare each of the bucket's charges with its metric over the billing month. For the prices, see [Pricing](index.md#pricing).

**Stored data**  
The GiB-months above, times the price per GiB-month. Observability and billing read the same sampled size. Billing reads it once an hour, and Observability adds it up every sample, so the two can differ slightly.

**Requests**  
Write requests (`write` and `list`) and read requests (`read` and `delete`) have different prices. Query the month's `INCREASE` of `requests` once per class, as in [Requests of one class](#requests-of-one-class), and add up `write` and `list`, then `read` and `delete`. Requests that failed with a server error aren't billed: subtract each class's `status_class=5xx` requests. What's left is at most what the bill holds for that price. A request refused for its credential or permissions is counted as a `4xx` but isn't billed, so the bill can hold fewer.

**Egress**  
Only data sent to the `internet` is billed. The month's `INCREASE` of `sent_bytes` with `labelFilters=network=internet`, as in [Egress to the internet](#egress-to-the-internet), is the billed egress. Egress is priced per GB, 10^9 bytes, not per GiB.

During the preview, requests and egress aren't billed yet: only stored data is.

## Costs

The bucket's metrics are collected at no charge: you don't pay per sample to see your own usage. Each successful query is billed as one Observability request, however many metrics or data points it returns. See [observability_api_request](../pricing/reference/price-list-api.md#observability_api_request).

## Related

- [Metrics reference](../observability/reference/metrics.md#object-storage-bucket-metrics): each bucket metric, its labels, and how it's counted.
- [Query metrics](../observability/query-metrics.md): windows, periods, limits, and errors of `QueryTimeSeries`.
- [Bucket resource reference](bucket-reference.md): every field of a bucket.
