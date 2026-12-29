---
id: query-metrics
title: Query metrics
description: Query the CPU, health check, network, or volume metrics of up to 20 resources over a time window with the origin CLI or the REST API, and choose the period and statistic.
page_type: task
parent: home
nav_order: 20
tags: [observability, metrics, cli, api]
last_reviewed: 2026-12-28
---

# Query metrics

Get a series of data points for compute instances, health checks, volumes, network interfaces, network load balancers, and buckets with the `origin observability query-time-series` command or the REST API's `QueryTimeSeries` method. The command queries one resource at a time; one REST query reads up to 20 resources, such as an instance together with its volumes and network interfaces. You choose the metrics, the time window, the length of each period, and whether each data point is a counter's per-second rate or total increase, or a gauge's mean, lowest or highest value. The limits are in the [Metrics reference](reference/metrics.md#limits).

## Before you begin

- The `origin` CLI, logged in, with a default project: the project that holds the resources you want metrics for. See [Use the CLI](../platform/access/cli.md#set-a-default-project-zone-and-region).
- Permission `observability.metric.get` on each resource you query, and `observability.metric.list` on the project to list its metrics. The built-in Owner and Viewer roles include both. See [Roles](../iam/roles.md).
- For the REST API, an access token. The examples get one from the `origin` CLI with `origin id token`. See [Use the REST APIs](../platform/access/api.md).

## Choose the window and the period

The query returns one series for each resource and each metric that applies to it, and one data point per period of the window in each series. The first data point covers the first period of the window and ends one period after its start; no data point covers time before the start. So a series has the window's length divided by the period, rounded down, data points, and the query has that many times the number of series it returns.

- Make the window at least one period long. A window shorter than the period has no data point, and the query is refused with `INVALID_ARGUMENT` on `period`.
- Make the window a multiple of the period. Otherwise its last, partial period has no data point: the last data point ends at or before the end of the window, never after it. For example, 10:00 to 10:14 at a 300-second period returns data points ending at 10:05 and 10:10.
- Use a period of at least 60 seconds. The platform collects a value every 30 seconds, so a period of 60 seconds or more holds at least two collected values, and a shorter one often holds none and has no data point. For a counter, any period loses nothing: a data point's `INCREASE` is the counter's exact change from the last value collected at or before the start of its period to the last one collected at or before its end, and its `RATE` is that change divided by the period's seconds. Every increase between two collected values lands in exactly one period, so the data points of consecutive periods add up to the increase over the whole window, at any period. A period in which no value was collected has no data point. A metric collected less often has a longer minimum: a bucket's `stored_byte_seconds` is collected every 5 minutes and needs a period of at least 600 seconds, since a shorter one has periods without a data point and data points that hold more than their period's stored data. A query with a shorter period than a metric it asks for needs is refused with `INVALID_ARGUMENT` on `period`, naming the metric and its minimum.
- Keep the total number of data points, across all series in the query, at or below 11,000. For example, one series over 7 days at a 300-second period is 2,016 data points, so a query of five series over that window is 10,080. A metric that doesn't apply to a resource adds no series for it and costs nothing. A query over the limit is refused with `400 INVALID_ARGUMENT`, naming its data points and the limit, and fails the same way whenever it's sent: use a longer period, a shorter window, or fewer metrics or resources.
- Keep the values the query reads at or below 1,000,000. Each series reads every value collected in its window and the minute before it: the window's length divided by 30 seconds, plus three, whatever the period. For example, one series over 30 days reads 86,403 values, so a query can read about 11 series over 30 days, such as a load balancer's listener with its target group, or an instance's CPU with its network interfaces' traffic. One series over the 90 days the metrics are kept reads 259,203 values, so three series fit, and four are over the limit even at a period of a day. A query over the limit is refused with `400 INVALID_ARGUMENT`, naming the values it reads and the limit: use a shorter window, or fewer metrics or resources.
- Start the window at a multiple of the period (for example, a full hour) so data points line up with clock times.

A metric's name is `{service host}/{resource type}/{measure}`, such as `network.origincloudapis.eu/network_load_balancer/new_connections`: the host of the service that owns the resource the metric describes, that resource's type in snake_case, and what the metric measures. Pick the metric names for the resources' types: an instance has `compute.origincloudapis.eu/instance/cpu_seconds`, and a burst instance also `compute.origincloudapis.eu/instance/cpu_credit_balance`; a health check has two metrics, a volume four, a network interface two and a bucket four. To get them from the API, see [List the metrics for a resource type](#list-the-metrics-for-a-resource-type); each is described in the [Metrics reference](reference/metrics.md). Each metric is answered for the resources of a type it applies to and left out for the others, so one query can mix types. A metric that applies to none of the resources is refused with `INVALID_ARGUMENT`, naming the metric.

## List the metrics for a resource type

Ask the API which metrics a resource type can be queried on, instead of copying names from the reference.

1. Send a `GET` request to the `metricDescriptors` collection of your project, with the resource type in `resourceType`. A resource type is its service's host and its kind, such as `compute.origincloudapis.eu/Instance`, `compute.origincloudapis.eu/HealthCheck`, `pvs.origincloudapis.eu/Volume`, `network.origincloudapis.eu/NetworkInterface` or `objectstorage.origincloudapis.eu/Bucket`:

   ```sh
   curl -sS -G \
     "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/metricDescriptors" \
     -H "$(origin id token --as-header --raw)" \
     --data-urlencode "resourceType=compute.origincloudapis.eu/Instance"
   ```

   To list a service's metrics instead, pass the start of their names in `prefix`, such as `prefix=pvs.origincloudapis.eu/`. Leave both out to list every metric.

2. Check the response. Each entry's `name` is what a query's `metrics` takes, and its `statistics` the values a query's `statistic` accepts for it. Its `unit` is what its values are in under every statistic but `RATE`, and its `rateUnit` what a `RATE` is in, empty for a gauge.

   Example output (illustrative):

   ```json
   {
     "metricDescriptors": [
       {
         "name": "compute.origincloudapis.eu/instance/cpu_seconds",
         "displayName": "CPU time",
         "description": "The CPU time the instance consumed, summed over all its vCPUs. Its rate is the average number of busy vCPUs.",
         "unit": "seconds",
         "kind": "COUNTER",
         "resourceTypes": ["compute.origincloudapis.eu/Instance"],
         "statistics": ["RATE", "INCREASE"],
         "billedPerSample": true,
         "rateUnit": "vcpus"
       }
     ]
   }
   ```

   A response with a `nextPageToken` has more entries: send the same request again with `pageToken` set to it. Listing metrics isn't billed.

## Query metrics with the CLI

1. Find the full name of the resource: its service's host followed by its `name` field, such as `//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>`. List the project's instances, in every zone, with their `name`:

   ```sh
   origin compute list-instances
   ```

2. Run `origin observability query-time-series` with the resource's full name in `--resource` and each metric in a `--metric` option. This example asks for the CPU use of an instance as a per-second rate, in 5-minute periods, over 15 minutes:

   ```sh
   origin observability query-time-series \
     --resource "//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>" \
     --metric compute.origincloudapis.eu/instance/cpu_seconds \
     --start-time 2026-10-03T10:00:00Z \
     --end-time 2026-10-03T10:15:00Z \
     --period 5m \
     --statistic RATE
   ```

   For the last 15 minutes up to now, give `--since 15m` instead of `--start-time` and `--end-time`. The command queries the resource in your default project; give `--project` for another. Repeat `--metric` for several metrics of the same resource. `--statistic` defaults to `RATE`, and `--period`, when you leave it out, to the window's length divided by 60, but at least 60 seconds.

3. Check the output. It has one series for each metric, in the order you listed them, with a data point at the end of each period. Add `-o json` to get the response as the API sends it, in the same form as the [REST API's response](#query-metrics-with-the-rest-api).

For one query over several resources, such as an instance together with its volumes, repeat `--resource`. Every option is described in [`origin observability` commands](reference/cli.md).

## Query metrics with the REST API

1. Find the full name of each resource: its service's host followed by its `name` field, such as `//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>`. An instance and its health checks are on `//compute.origincloudapis.eu/`, a volume on `//pvs.origincloudapis.eu/` and a network interface on `//network.origincloudapis.eu/`. Each command lists the project's resources of one kind, in every zone, with their `name`:

   ```sh
   origin compute list-instances
   origin pvs list-volumes
   origin network list-network-interfaces
   ```

2. Send a `GET` request to the `timeSeries:query` method of the project that holds the resources, with each resource's full name in a `resources` parameter. This example asks for the CPU use of an instance and the bytes read from its volume, each as a per-second rate, in 5-minute periods, over 15 minutes:

   ```sh
   curl -sS -G \
     "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
     -H "$(origin id token --as-header --raw)" \
     --data-urlencode "resources=//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>" \
     --data-urlencode "resources=//pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>" \
     --data-urlencode "metrics=compute.origincloudapis.eu/instance/cpu_seconds" \
     --data-urlencode "metrics=pvs.origincloudapis.eu/volume/read_bytes" \
     --data-urlencode "startTime=2026-10-03T10:00:00Z" \
     --data-urlencode "endTime=2026-10-03T10:15:00Z" \
     --data-urlencode "period=300s" \
     --data-urlencode "statistic=RATE"
   ```

   Repeat `resources` for up to 20 resources, each named once, and `metrics` for several metrics. The CPU metric applies to the instance and not the volume, and the read metric the other way round, so this query returns two series and has 2 × 3 = 6 data points, ending at 10:05, 10:10 and 10:15.

3. Check the response. It contains one series for each resource and each metric that applies to it, ordered by resource as you listed them, then by metric as you listed them. Each series names its `resource`, its `metric` and the `unit` its values are in, which follows the statistic: under `RATE`, CPU seconds are busy vCPUs (`vcpus`) and bytes read are `bytes/s`; under `INCREASE`, they'd be `seconds` and `bytes`. Each point's `endTime` is the end of the period it covers.

   Example output (illustrative):

   ```json
   {
     "timeSeries": [
       {
         "metric": "compute.origincloudapis.eu/instance/cpu_seconds",
         "resource": "//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>",
         "unit": "vcpus",
         "points": [
           { "endTime": "2026-10-03T10:05:00Z", "value": 0.48 },
           { "endTime": "2026-10-03T10:10:00Z", "value": 1.73 },
           { "endTime": "2026-10-03T10:15:00Z", "value": 0.51 }
         ]
       },
       {
         "metric": "pvs.origincloudapis.eu/volume/read_bytes",
         "resource": "//pvs.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/volumes/<volume-id>",
         "unit": "bytes/s",
         "points": [
           { "endTime": "2026-10-03T10:05:00Z", "value": 81920 },
           { "endTime": "2026-10-03T10:10:00Z", "value": 1258291.2 },
           { "endTime": "2026-10-03T10:15:00Z", "value": 40960 }
         ]
       }
     ]
   }
   ```

If you lack `observability.metric.get` on any of the resources, the whole query is refused with `PERMISSION_DENIED`, naming the first such resource; no query answers only part of its resources. If the request fails, look up its HTTP status and `error.status` in [REST errors](reference/metrics.md#rest-errors). A `429` with the code [`RATE_LIMITED`](../platform/reference/errors.md#rate_limited) means your organization is running more queries than it may, 60 a minute or 4 at once: wait the delay the error gives, in its `Retry-After` header, then send the same query again. Every field is described in [REST request fields](reference/metrics.md#rest-request-fields).

## Query a burst instance's CPU credit balance

The CPU credit balance is a gauge, so query it with `MEAN`, `MIN` or `MAX`. The `origin observability query-time-series` command reads counters only: use the REST API. This example asks for the lowest balance in each 5-minute period of an hour. A value of `0` means the instance ran out of credits in that period and was held to its baseline:

```sh
curl -sS -G \
  "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query" \
  -H "$(origin id token --as-header --raw)" \
  --data-urlencode "resources=//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>" \
  --data-urlencode "metrics=compute.origincloudapis.eu/instance/cpu_credit_balance" \
  --data-urlencode "startTime=2026-12-20T10:00:00Z" \
  --data-urlencode "endTime=2026-12-20T11:00:00Z" \
  --data-urlencode "period=300s" \
  --data-urlencode "statistic=MIN"
```


One query has one statistic, so ask for counters, such as the instance's CPU time, in a query of their own. An instance that isn't a burst instance has an empty series.



## Find the busiest resources in a project

To see which of a project's instances, network interfaces, or volumes are busiest, such as the five instances that used the most CPU time, and the project's total, use the REST API's `QueryTopTimeSeries` method. One query ranks every resource of the metric's kind in the project, however many there are, and counts as one query against the limits.

1. Send a `GET` request to the `timeSeries:queryTop` method of the project, with one metric. The metric decides the kind of resource ranked: an instance's, a network interface's, or a volume's metric. This example asks for the 3 instances that used the most CPU time over an hour, each as a per-second rate in 5-minute periods:

   ```sh
   curl -sS -G \
     "https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:queryTop" \
     -H "$(origin id token --as-header --raw)" \
     --data-urlencode "metric=compute.origincloudapis.eu/instance/cpu_seconds" \
     --data-urlencode "startTime=2026-10-03T10:00:00Z" \
     --data-urlencode "endTime=2026-10-03T11:00:00Z" \
     --data-urlencode "period=300s" \
     --data-urlencode "statistic=RATE" \
     --data-urlencode "limit=3"
   ```

   `limit` is 1 to 10, and 5 when you leave it out. The query's data points are counted for each ranked resource and for the total, `limit` + 1 series: here 4 × 12 = 48.

2. Check the response. `ranked` lists the busiest resources, highest first, each with its series and its `windowValue`: the metric over the whole window, which they're ranked by. Under `RATE` it's the average per-second increase over the window, and under `INCREASE` the total increase. A gauge is ranked by the statistic you ask for over the window. `total` is the sum over all of the project's resources of that kind, not only the ranked ones, and names the project as its `resource`.

   Example output (illustrative, shortened to one ranked resource and two points per series):

   ```json
   {
     "ranked": [
       {
         "series": {
           "metric": "compute.origincloudapis.eu/instance/cpu_seconds",
           "resource": "//compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>",
           "unit": "vcpus",
           "points": [
             { "endTime": "2026-10-03T10:05:00Z", "value": 1.92 },
             { "endTime": "2026-10-03T10:10:00Z", "value": 1.87 }
           ]
         },
         "windowValue": 1.9
       }
     ],
     "total": {
       "metric": "compute.origincloudapis.eu/instance/cpu_seconds",
       "resource": "//resourcemanager.origincloudapis.eu/projects/<project-id>",
       "unit": "vcpus",
       "points": [
         { "endTime": "2026-10-03T10:05:00Z", "value": 3.41 },
         { "endTime": "2026-10-03T10:10:00Z", "value": 3.12 }
       ]
     }
   }
   ```

   A project with no values for the metric in the window answers an empty `ranked` and a `total` without points.

The query needs `observability.metric.get` on the project itself: holding it on some of the project's resources isn't enough, and the query is refused with `PERMISSION_DENIED`. Values collected before the platform named resources by their full names aren't ranked or summed. Every field is described in [Query top time series](reference/metrics.md#query-top-time-series).


## Select one label value of a bucket's metric

A bucket's metrics are split by labels, such as `network` on `objectstorage.origincloudapis.eu/bucket/sent_bytes`, and a query returns their sum. To read one value's part, such as the egress to the `internet` that's billed, add a `labelFilters` parameter, `<label>=<value>`, to the REST query:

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

The answer is still one series per resource and metric, summed over the labels you don't filter on. Repeat `labelFilters` for several labels, each once, such as `operation_class=write` and `status_class=5xx` on `objectstorage.origincloudapis.eu/bucket/requests`. Every metric in the query must have each label you filter on, with the value you give: the labels and their values are listed in the [Metrics reference](reference/metrics.md#object-storage-bucket-metrics). Anything else is refused with `INVALID_ARGUMENT` on `labelFilters`, naming the label and the metric. For more bucket queries, see [Monitor a bucket's usage](../object-storage/monitor-usage.md).

## Empty series and billing

A series with no data points means the platform has no values for that resource and metric in the window. Common reasons are a CPU credit balance asked of an instance that isn't a burst instance, an instance that was stopped (a stopped instance's health checks have no data points either), a volume or network interface that wasn't attached to a running instance, or a window older than the 90 days the platform keeps metrics.

> **Note:** Each successful query is billed as one request, however many resources, metrics, or data points it returns, and counts as one query against the per-minute and concurrency limits. A rejected query isn't billed. See [observability_api_request](../pricing/reference/price-list-api.md#observability_api_request).

## Related

- [Metrics reference](reference/metrics.md) – every metric, field, limit, and error.
- [What is Origin Cloud Observability?](index.md) – how counters, gauges, and statistics work.
- [Use the REST APIs](../platform/access/api.md) – authenticating against the API.
