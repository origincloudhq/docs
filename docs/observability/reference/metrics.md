---
id: reference-metrics
title: Metrics reference
nav_title: Metrics
description: Every metric Observability provides, with resource type, unit, and meaning, plus the REST query and listing fields, limits, and errors.
page_type: reference
parent: reference
nav_order: 20
tags: [reference, observability, metrics, api, errors]
last_reviewed: 2026-12-28
---

# Metrics reference

The platform provides the metrics below, listed by resource type. A metric is a counter unless its section says it's a gauge. The platform collects an instance's metrics every 30 seconds while the instance runs; a bucket's counters are collected as described in [Object Storage bucket metrics](#object-storage-bucket-metrics). A metric can be queried only on the resource types listed for it; any other is refused with `INVALID_ARGUMENT`. To query them, see [Query metrics](../query-metrics.md); to list them from the API, see [List metric descriptors](#list-metric-descriptors); for how counters, gauges, and statistics work, see [What is Origin Cloud Observability?](../index.md).

A metric's name is `{service host}/{resource type}/{measure}`, such as `network.origincloudapis.eu/network_load_balancer/new_connections`: the host of the service that owns the resource the metric describes, that resource's type in snake_case, and what the metric measures. Each section below is headed by a metric's name, which is what a query's `metrics` takes and what each series' `metric` returns.

All counters start again from zero when an instance is stopped and started. `RATE` and `INCREASE` account for such a restart: a counter that drops started again from zero, so its new value counts in full, and a data point never turns negative. `INCREASE` is the counter's exact change over the period, from the last value collected at or before the period's start to the last one collected at or before its end, never extrapolated, so a counter of whole bytes, connections or requests has a whole-number `INCREASE`. A series that starts within the window starts from its first collected value, which isn't counted: it holds what was counted before the series existed. `RATE` is the `INCREASE` divided by the period's seconds.

A gauge is a level, read with `MEAN`, `MIN` or `MAX`: the mean, the lowest, or the highest of the values collected after the period's start and up to its end. A period in which no value was collected has no data point.

A query's statistic must be one that every metric in it answers. `RATE` or `INCREASE` on a gauge, and `MEAN`, `MIN` or `MAX` on a counter, is refused with `INVALID_ARGUMENT` on `statistic`, naming the metric.

Each counter lists two units. **Unit** is the counter's own, which an `INCREASE` is in. **Unit under RATE** is what a `RATE` is in: a count per second, such as `bytes/s`, or for a counter of seconds or byte-seconds what its rate measures, such as `vcpus`. A gauge has one unit, whatever the statistic. Each series a query returns names the one for the statistic it asked in its `unit`.

## compute.origincloudapis.eu/instance/cpu_seconds

**Resource type**  
Compute instance

**Unit**  
`seconds`

**Unit under RATE**  
`vcpus`

**Counts**  
The total CPU time the instance has consumed, summed over all its vCPUs.

**RATE**  
The average number of busy vCPUs during the period, in CPU seconds per second. `1.0` means one vCPU fully busy; the maximum is the instance type's vCPU count.

**INCREASE**  
The CPU seconds the instance consumed during the period.

## compute.origincloudapis.eu/instance/cpu_credit_balance

**Kind**  
Gauge

**Resource type**  
Compute instance. Only burst instances have values.

**Unit**  
`credits`

**Measures**  
The CPU credits the instance holds. One credit is one vCPU used fully for one minute. At `0` the instance is held to its baseline until it has earned credits again.

**MEAN**  
The average balance during the period.

**MIN**  
The lowest balance collected during the period. `0` means the instance ran out of credits.

**MAX**  
The highest balance collected during the period.



## compute.origincloudapis.eu/health_check/healthy_seconds

**Resource type**  
Health check of a compute instance

**Unit**  
`seconds`

**Unit under RATE**  
`ratio`

**Counts**  
The total time the health check was `HEALTHY`. Time counts only while the check has a current result: time when it's `NO_DATA` counts for neither this metric nor `compute.origincloudapis.eu/health_check/unhealthy_seconds`.

**RATE**  
The share of the period the check was healthy, from `0` to `1`. Add the `RATE` of `compute.origincloudapis.eu/health_check/unhealthy_seconds`: what the two leave short of `1` is the share without data. A period in which no machine probed the check, such as while its instance was stopped, has no data point.

**INCREASE**  
The seconds the check was healthy during the period.

## compute.origincloudapis.eu/health_check/unhealthy_seconds

**Resource type**  
Health check of a compute instance

**Unit**  
`seconds`

**Unit under RATE**  
`ratio`

**Counts**  
The total time the health check was `UNHEALTHY`, counted the same way as `compute.origincloudapis.eu/health_check/healthy_seconds`.

**RATE**  
The share of the period the check was unhealthy, from `0` to `1`.

**INCREASE**  
The seconds the check was unhealthy during the period.

## network.origincloudapis.eu/network_interface/receive_bytes

**Resource type**  
Network interface

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes the instance has received on the network interface.

**RATE**  
The average inbound throughput during the period, in bytes per second. Multiply by 8 for bits per second.

**INCREASE**  
The bytes received during the period.

## network.origincloudapis.eu/network_interface/transmit_bytes

**Resource type**  
Network interface

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes the instance has sent on the network interface.

**RATE**  
The average outbound throughput during the period, in bytes per second. Multiply by 8 for bits per second.

**INCREASE**  
The bytes sent during the period.

## pvs.origincloudapis.eu/volume/read_bytes

**Resource type**  
Volume

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes the instance has read from the volume while attached.

**RATE**  
The average read throughput during the period, in bytes per second.

**INCREASE**  
The bytes read during the period.

## pvs.origincloudapis.eu/volume/write_bytes

**Resource type**  
Volume

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes the instance has written to the volume while attached.

**RATE**  
The average write throughput during the period, in bytes per second.

**INCREASE**  
The bytes written during the period.

## pvs.origincloudapis.eu/volume/read_ops

**Resource type**  
Volume

**Unit**  
`operations`

**Unit under RATE**  
`operations/s`

**Counts**  
The total read operations the instance has completed on the volume while attached. An operation can be any size; the guest operating system may merge or split reads before they reach the volume.

**RATE**  
The average read operations per second (read IOPS) during the period. Divide the `RATE` of `pvs.origincloudapis.eu/volume/read_bytes` by this value for the average read size.

**INCREASE**  
The read operations completed during the period.

## pvs.origincloudapis.eu/volume/write_ops

**Resource type**  
Volume

**Unit**  
`operations`

**Unit under RATE**  
`operations/s`

**Counts**  
The total write operations the instance has completed on the volume while attached. An operation can be any size; the guest operating system may merge or split writes before they reach the volume.

**RATE**  
The average write operations per second (write IOPS) during the period. Divide the `RATE` of `pvs.origincloudapis.eu/volume/write_bytes` by this value for the average write size.

**INCREASE**  
The write operations completed during the period.

## Network load balancer metrics

A network load balancer's metrics are counted per target and listener, every 30 seconds. A network load balancer, a listener or a target group is answered with the sum of its targets' counts, and a target with the sum over the listeners that forward to it, so the parts add up to the whole. A connection is counted once, on the target that receives it. A refused connection has no target: it counts for its listener and the network load balancer only. These metrics are included in the network load balancer's hourly price. For what each tells you and how to combine them, see [Monitor a network load balancer](../../network/load-balancing/monitor.md).

## network.origincloudapis.eu/network_load_balancer/new_connections

**Resource type**  
Network load balancer, listener, target group, target

**Unit**  
`connections`

**Unit under RATE**  
`connections/s`

**Counts**  
The total new connections the network load balancer placed on targets.

**RATE**  
New connections per second during the period.

**INCREASE**  
The new connections during the period.

## network.origincloudapis.eu/network_load_balancer/connection_seconds

**Resource type**  
Network load balancer, listener, target group, target

**Unit**  
`seconds`

**Unit under RATE**  
`connections`

**Counts**  
The time connections were open to targets, summed over the connections: two connections open for 10 seconds add 20.

**RATE**  
The average number of connections open at once during the period.

**INCREASE**  
The connection-seconds during the period.

## network.origincloudapis.eu/network_load_balancer/received_bytes

**Resource type**  
Network load balancer, listener, target group, target

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes clients sent to targets through the network load balancer.

**RATE**  
The average throughput from clients to targets during the period, in bytes per second.

**INCREASE**  
The bytes clients sent during the period.

## network.origincloudapis.eu/network_load_balancer/transmitted_bytes

**Resource type**  
Network load balancer, listener, target group, target

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total bytes targets sent to clients through the network load balancer.

**RATE**  
The average throughput from targets to clients during the period, in bytes per second.

**INCREASE**  
The bytes targets sent during the period.

## network.origincloudapis.eu/network_load_balancer/refused_connections

**Resource type**  
Network load balancer, listener

**Unit**  
`connections`

**Unit under RATE**  
`connections/s`

**Counts**  
The total new connections to a listener that no healthy target could take. A connection is counted once, however often its client retries it: a TCP client's retransmitted SYNs, or the further datagrams of a UDP client from the same address and port, within three minutes.

**RATE**  
Refused connections per second during the period.

**INCREASE**  
The refused connections during the period.

## network.origincloudapis.eu/target/healthy_seconds

**Resource type**  
Target group, target

**Unit**  
`seconds`

**Unit under RATE**  
`targets`

**Counts**  
The total time a target was healthy. Time counts only while the target has a current health result and isn't draining: time without one counts for neither this metric nor `network.origincloudapis.eu/target/unhealthy_seconds`.

**RATE**  
The average number of healthy targets during the period. On a target group, how many of its targets were healthy on average. On a single target, a number from `0` to `1`: the share of the period it was healthy.

**INCREASE**  
The healthy target-seconds during the period.

## network.origincloudapis.eu/target/unhealthy_seconds

**Resource type**  
Target group, target

**Unit**  
`seconds`

**Unit under RATE**  
`targets`

**Counts**  
The total time a target was unhealthy, counted the same way as `network.origincloudapis.eu/target/healthy_seconds`.

**RATE**  
The average number of unhealthy targets during the period. On a target group, how many of its targets were unhealthy on average. On a single target, a number from `0` to `1`: the share of the period it was unhealthy.

**INCREASE**  
The unhealthy target-seconds during the period.

## Object Storage bucket metrics

A bucket's metrics count its requests, the object data sent to and from it, and the data it stores. They're the quantities Object Storage pricing is based on, per bucket, so you can check a bill against them. Querying them isn't billed per sample: you don't pay to see your own usage. Each query is billed as one request, like any other query. For example queries and how to check a bill against them, see [Monitor a bucket's usage](../../object-storage/monitor-usage.md).

> **Note:** The platform collects all four bucket metrics: `objectstorage.origincloudapis.eu/bucket/stored_byte_seconds` from a bucket's first sample on, and the request and data-transfer counters from a bucket's first request on.

A bucket's request and data counters are counted by each Object Storage gateway that serves the bucket and collected every 30 seconds. A gateway counts a bucket from its first request, so a bucket with no requests has no data points. Its stored data is sampled at least every 5 minutes. Some counters are split by a label, such as the request's class or the client's network. A query returns one series per metric for the whole bucket: the sum over every label value and every gateway. To get one label value's part, such as the egress to the `internet` alone, which is the part that's billed, select it with [`labelFilters`](#rest-request-fields); the answer is still one series, summed over the other labels and every gateway. A counter can start again from zero when a gateway restarts. `RATE` and `INCREASE` account for that.

## objectstorage.origincloudapis.eu/bucket/requests

**Resource type**  
Bucket

**Unit**  
`requests`

**Unit under RATE**  
`requests/s`

**Counts**  
The total requests the Object Storage gateway answered for the bucket, including requests refused before authentication, such as a request with a bad signature or one to a blocked bucket.

**Labels**  
`operation_class`: `read`, `write`, `list` or `delete`, the request classes Object Storage pricing uses. `status_class`: `2xx`, `3xx`, `4xx` or `5xx`, the class of the HTTP status the request was answered with. `answered_by`: `storage` when the request reached the bucket's storage, `gateway` when the gateway refused it first, for example for a bad signature, a missing permission or a blocked bucket, or answered it itself, as it answers `GetBucketLocation` and `HeadBucket`. Requests with `answered_by=storage` and a status other than `5xx` are the ones Object Storage bills; see [Check a bill against your metrics](../../object-storage/monitor-usage.md#check-a-bill-against-your-metrics).

| `operation_class` | S3 operations |
|---|---|
| `read` | `GetObject`, `HeadObject`, `GetBucketLocation`, `HeadBucket`, `GetBucketVersioning`, `GetBucketLifecycleConfiguration`, `GetObjectTagging` |
| `write` | `PutObject`, `CopyObject`, `CreateMultipartUpload`, `UploadPart`, `UploadPartCopy`, `CompleteMultipartUpload`, `PutBucketVersioning`, `PutBucketLifecycleConfiguration`, `PutObjectTagging` |
| `list` | `ListObjects`, `ListObjectsV2`, `ListParts` |
| `delete` | `DeleteObject`, `AbortMultipartUpload`, `DeleteBucketLifecycle`, `DeleteObjectTagging` |


`ListBuckets` names no bucket and isn't counted. A copy counts on its target bucket only. A request the gateway can't map to an operation, or to an existing bucket, isn't counted.

**RATE**  
Requests per second during the period.

**INCREASE**  
The requests during the period.

## objectstorage.origincloudapis.eu/bucket/received_bytes

**Resource type**  
Bucket

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total object data clients sent to the bucket.

**Labels**  
`network`: `internet` when the client reached the public endpoint from outside the platform, `platform` when the request came through a VPC's gateway endpoint or from the platform's own network. The client's source address decides. An instance that reaches the public endpoint through its public address counts as `internet`; through its VPC's gateway endpoint, as `platform`.

**RATE**  
The average upload throughput during the period, in bytes per second.

**INCREASE**  
The bytes uploaded during the period.

## objectstorage.origincloudapis.eu/bucket/sent_bytes

**Resource type**  
Bucket

**Unit**  
`bytes`

**Unit under RATE**  
`bytes/s`

**Counts**  
The total object data the bucket sent to clients.

**Labels**  
`network`, as for `objectstorage.origincloudapis.eu/bucket/received_bytes`. Only data sent to the `internet` is billed as egress.

**RATE**  
The average download throughput during the period, in bytes per second.

**INCREASE**  
The bytes downloaded during the period.

## objectstorage.origincloudapis.eu/bucket/stored_byte_seconds

**Resource type**  
Bucket

**Unit**  
`byte_seconds`

**Unit under RATE**  
`bytes`

**Counts**  
The bucket's stored bytes multiplied by the time they were stored: 1 GiB stored for an hour adds 2^30 × 3,600.

Each sample adds the size the previous sample read, multiplied by the seconds since that sample. If samples are missed, the gap counts for up to 24 hours at that size. A bucket you delete and create again under the same name starts again from zero. `RATE` and `INCREASE` account for that.

**RATE**  
The average bytes stored during the period. The stored data is sampled every 5 minutes, so this metric needs a period of at least `600s`: a shorter one has periods without a data point, and data points that hold more than their period's stored data, under `RATE` and `INCREASE` alike. A shorter one is refused with `INVALID_ARGUMENT` on `period`.

**INCREASE**  
The byte-seconds stored during the period. Divide by 2^30 and by the period's length in seconds to get the average GiB stored in it. For example, an `INCREASE` of 7,730,941,132,800 over a 3,600-second period is 7,730,941,132,800 / 2^30 / 3,600 = 2 GiB on average. To get the GB-months that Object Storage pricing bills, take the `INCREASE` over the month and do the same arithmetic.


## REST request fields

`QueryTimeSeries` is `GET https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:query`, with its fields as query parameters. The OpenAPI document of the API describes the same fields.

| Field | Type | Required | Description |
|---|---|---|---|
| `resources` | string, repeated | yes | Full names of 1 to 20 resources, each in the project of the path and none twice. Repeat the parameter for several. Each is a compute instance (`//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/instances/<instance-id>`), health check (`//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/instances/<instance-id>/healthChecks/<health-check-id>`), volume (`//pvs.origincloudapis.eu/projects/<project-id>/zones/<zone>/volumes/<volume-id>`), or network interface (`//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/networkInterfaces/<network-interface-id>`), or one of the regional resources below. A relative name, more than 20 names, a name given twice, or a resource of another project is refused with `INVALID_ARGUMENT` on `resources`. |
| `metrics` | string, repeated | yes | One or more metric names from this page. Each is answered for every resource of a type it's listed for, and left out for the others; a metric listed for none of the resources' types is refused. Repeat the parameter for several. |
| `startTime` | RFC 3339 timestamp | yes | Start of the time window. The first data point covers the first period after `startTime` and ends one `period` after it; no data point covers time before `startTime`. Fractions of a second are ignored. |
| `endTime` | RFC 3339 timestamp | yes | End of the time window. Must not be earlier than `startTime`. The last data point ends at or before `endTime`: a window that isn't a multiple of `period` has no data point for its last, partial period. |
| `period` | duration, such as `300s` | yes | Length of each period and spacing of the data points, in whole seconds, at least `1s` and not longer than the window from `startTime` to `endTime`; a longer one is refused with `INVALID_ARGUMENT` on `period`. Use at least `60s`, because values are collected 30 seconds apart. `objectstorage.origincloudapis.eu/bucket/stored_byte_seconds` is collected every 5 minutes and needs at least `600s`: a shorter period is refused with `INVALID_ARGUMENT` on `period` when the query asks for it. |
| `statistic` | `RATE`, `INCREASE`, `MEAN`, `MIN` or `MAX` | yes | For counters, `RATE` (average per-second increase over the period) or `INCREASE` (total increase over the period). For gauges, `MEAN`, `MIN` or `MAX` (mean, lowest or highest value collected in the period). Every metric in `metrics` must answer it; otherwise the query is refused with `INVALID_ARGUMENT` on `statistic`, naming the metric. |
| `labelFilters` | string, repeated | no | Label values to select, each `<label>=<value>`, such as `network=internet`. Only the series carrying every one of them are read; each series returned is still the sum over the labels not selected. The label must be one that every metric in `metrics` has, as listed under its **Labels** on this page, given once, with one of the values listed there. Only bucket metrics have labels: `operation_class` and `status_class` on `objectstorage.origincloudapis.eu/bucket/requests`, `network` on `objectstorage.origincloudapis.eu/bucket/received_bytes` and `objectstorage.origincloudapis.eu/bucket/sent_bytes`. Anything else is refused with `INVALID_ARGUMENT` on `labelFilters`, naming the label and the metric. Repeat the parameter for several labels. |

A resource in `resources` can also be a network load balancer's resource, each in a region:

| Resource type | Full name |
|---|---|
| Network load balancer | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>` |
| Listener | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/listeners/<listener-id>` |
| Target group | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>` |
| Target | `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets/<target-id>` |

A resource in `resources` can also be a bucket, in a region: `//objectstorage.origincloudapis.eu/projects/<project-id>/regions/<region>/buckets/<bucket-name>`.


## REST response fields

The response holds `timeSeries`: one series for each resource in `resources` and each metric in `metrics` listed for its type, ordered by resource as requested, then by metric as requested.

| Field | Type | Description |
|---|---|---|
| `timeSeries.metric` | string | The metric name, as requested. |
| `timeSeries.resource` | string | The resource's full name, as requested. |
| `timeSeries.unit` | string | The unit the series' values are in, which follows `statistic`. For `INCREASE`, the counter's unit, the metric's **Unit** on this page: `seconds`, `bytes`, `operations`, `connections`, `requests`, or `byte_seconds`. For `RATE`, the metric's **Unit under RATE**: `bytes/s`, `operations/s`, `connections/s`, `requests/s`, `bytes`, `vcpus`, `connections`, `targets`, or `ratio`. For `MEAN`, `MIN` and `MAX`, the gauge's **Unit**: `credits`. |
| `timeSeries.points` | list | The data points in time order. Empty when the platform has no values for the window. |
| `timeSeries.points.endTime` | RFC 3339 timestamp | End of the period the data point covers. |
| `timeSeries.points.value` | number | The statistic for that period, in the series' `unit`. |

## Limits

| Limit | Value |
|---|---|
| Resources per query | 20, each named once. |
| Data points per query | 11,000, summed over all series the query returns. Each series contributes the window's length divided by the period, rounded down: `floor((endTime - startTime) / period)`. A metric that isn't listed for a resource's type adds no series for it. A query over it is refused with `400 INVALID_ARGUMENT`, naming its data points and the limit. It fails the same way whenever it's sent. |
| Collected values per query | 1,000,000, summed over all series the query returns. Each series reads every value collected in the window and the minute before it, whatever the period: `floor((periods × period + 60 s) / 30 s) + 1`, such as 20,163 for 7 days and 86,403 for 30 days, so about 11 series over 30 days. A query over it is refused with `400 INVALID_ARGUMENT`, naming the values it reads and the limit. It fails the same way whenever it's sent. |
| Queries per minute | 60 per organization. Every admitted query counts once, however many resources it names. A query that names an unknown metric is refused before admission and doesn't count. A query over it is refused with `429 RESOURCE_EXHAUSTED` and the code `RATE_LIMITED`, with the delay until the next query is allowed. |
| Concurrent queries | 4 per organization, each counting once however many resources it names. A query over it is refused with `429 RESOURCE_EXHAUSTED` and the code `RATE_LIMITED`, with a delay of 1 second. |
| Query duration | 30 seconds. A query that runs longer is stopped and returns `503 UNAVAILABLE`. |
| Data retention | 90 days. Older periods return no data points. |
| Collection interval | 30 seconds, while the instance runs. A bucket's stored data: at least every 5 minutes. |

## REST errors

A REST error is a JSON body `{"error": {...}}` with the HTTP status, its `status` name, a `message`, and details. A refused field is named in a `BadRequest` detail by its JSON name, such as `startTime`.

| HTTP status | `status` | Cause | What to do |
|---|---|---|---|
| 400 | `INVALID_ARGUMENT` | A field is missing or invalid: a name in `metrics` that isn't on this page or isn't listed for any of the resources' types; in `resources`, a name that isn't a resource this page lists metrics for, one of another project than the path's, one given twice, or more than 20; an `endTime` before `startTime`, a `period` that isn't whole seconds or is longer than the window from `startTime` to `endTime`; in `labelFilters`, an entry without `=`, a label given twice, or a label or value not listed for every metric in `metrics`; a `statistic` that a metric in `metrics` doesn't answer. | Correct the field the error names. |
| 400 | `INVALID_ARGUMENT` | The query asks for more than 11,000 data points. The message gives the query's data points and the limit, such as `the query asks for 12,960 points, at most 11,000 are allowed`. | Use a longer period, a shorter window, or fewer metrics or resources. Sending the same query again fails the same way. |
| 400 | `INVALID_ARGUMENT` | The query reads more than 1,000,000 collected values. The message gives the values it reads and the limit, such as `the query reads 1,036,812 collected values, at most 1,000,000 are allowed`. | Use a shorter window, or fewer metrics or resources. A longer period reads as many values. Sending the same query again fails the same way. |
| 401 | `UNAUTHENTICATED` | No access token, or an expired or invalid one. | Get a new token. See [Use the REST APIs](../../platform/access/api.md#authenticate). |
| 403 | `PERMISSION_DENIED` | You don't have `observability.metric.get` on one of the resources. The message names the first such resource, and nothing is returned for the others. | Ask for a role that includes it, such as Viewer. See [Roles](../../iam/roles.md). |
| 404 | `NOT_FOUND` | The project of the path doesn't exist. | Correct the project ID. |
| 429 | `RESOURCE_EXHAUSTED` | Your organization ran 60 queries in the last minute, or is running 4 at once. The code is `RATE_LIMITED`, and the message names the limit. | Wait the delay the error gives, then send the same query again. The `RetryInfo` detail has it as `retryDelay`, such as `"1.250s"`, and the `Retry-After` header in whole seconds. |
| 503 | `UNAVAILABLE` | The query didn't finish within 30 seconds, or metrics are temporarily unavailable. | Retry. If it keeps timing out, query a shorter window, fewer resources, or fewer metrics. |

A query that fails isn't billed.

## Query top time series

`QueryTopTimeSeries` is `GET https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/timeSeries:queryTop`, with its fields as query parameters. It ranks the project's resources of one kind by a metric over the window, a counter by its increase and a gauge by the statistic asked, and returns the busiest with their series and the project's total. It needs the permission `observability.metric.get` on the project; the built-in Owner and Viewer roles include it. For an example, see [Find the busiest resources in a project](../query-metrics.md#find-the-busiest-resources-in-a-project).

### Request fields

| Field | Type | Required | Description |
|---|---|---|---|
| `metric` | string | yes | One metric name from this page, of a compute instance, a network interface, or a volume: the kind of resource ranked. A health check's, a network load balancer's or a bucket's metric is refused with `INVALID_ARGUMENT` on `metric`. |
| `startTime` | RFC 3339 timestamp | yes | As in [REST request fields](#rest-request-fields). |
| `endTime` | RFC 3339 timestamp | yes | As in [REST request fields](#rest-request-fields). The resources are ranked by their values up to it. |
| `period` | duration, such as `300s` | yes | As in [REST request fields](#rest-request-fields). |
| `statistic` | `RATE`, `INCREASE`, `MEAN`, `MIN` or `MAX` | yes | How each data point and each `windowValue` is computed. As in [REST request fields](#rest-request-fields), the metric must answer it. |
| `limit` | integer | no | How many resources to return, 1 to 10. `0` or leaving it out returns up to 5. |

### Response fields

| Field | Type | Description |
|---|---|---|
| `ranked` | list | The busiest resources, at most `limit`, highest `windowValue` first. Empty when none of the project's resources of the metric's kind has values in the window. |
| `ranked.series` | object | The resource's series, with the fields of `timeSeries` in [REST response fields](#rest-response-fields). Its `resource` is the resource's full name. |
| `ranked.windowValue` | number | The metric over the whole window: the average per-second increase under `RATE`, the total increase under `INCREASE`, and the mean, lowest or highest value collected under `MEAN`, `MIN` or `MAX`. |
| `total` | object | The sum over all of the project's resources of the metric's kind, with the fields of `timeSeries`. Its `resource` is the project's full name, `//resourcemanager.origincloudapis.eu/projects/<project-id>`. No points when none of them has values in the window. |

Only values that name their resource by its full name are read: values collected before the platform named resources that way aren't ranked or summed.

### Limits and billing

A top query counts against the [Limits](#limits) as one query. Its data points are the window's length divided by the period, rounded down, for each of `limit` + 1 series: the ranked resources and the total, however many resources the project has. Over 11,000, it's refused with `400 INVALID_ARGUMENT`. Each successful query is billed as one request; a refused one isn't.

### Errors

| HTTP status | `status` | Cause | What to do |
|---|---|---|---|
| 400 | `INVALID_ARGUMENT` | `metric` is missing, isn't on this page, or isn't a compute instance's, network interface's, or volume's metric; `metric` doesn't answer `statistic`; `limit` is outside 0 to 10; the window or `period` is invalid as for `QueryTimeSeries`; or the query asks for more than 11,000 data points. | Correct the field the error names, or use a longer period, a shorter window, or a lower `limit`. |
| 401 | `UNAUTHENTICATED` | No access token, or an expired or invalid one. | Get a new token. See [Use the REST APIs](../../platform/access/api.md#authenticate). |
| 403 | `PERMISSION_DENIED` | You don't have `observability.metric.get` on the project. Having it on some of its resources isn't enough. | Ask for a role on the project that includes it, such as Viewer. See [Roles](../../iam/roles.md). |
| 404 | `NOT_FOUND` | The project of the path doesn't exist. | Correct the project ID. |
| 429 | `RESOURCE_EXHAUSTED` | As in [REST errors](#rest-errors). | As in [REST errors](#rest-errors). |
| 503 | `UNAVAILABLE` | As in [REST errors](#rest-errors). | Retry. |

## List metric descriptors

`ListMetricDescriptors` is `GET https://observability.origincloudapis.eu/v1beta1/projects/<project-id>/metricDescriptors`, with its fields as query parameters. It returns the metrics on this page, in the order of this page, and isn't billed. It needs the permission `observability.metric.list` on the project; the built-in Owner and Viewer roles include it. For an example, see [List the metrics for a resource type](../query-metrics.md#list-the-metrics-for-a-resource-type).

### Request fields

| Field | Type | Required | Description |
|---|---|---|---|
| `prefix` | string | no | Only the metrics whose name starts with it, such as `pvs.origincloudapis.eu/` for a service's metrics or `pvs.origincloudapis.eu/volume/` for those named for a resource type. A prefix no name starts with returns an empty list. |
| `resourceType` | string | no | Only the metrics that can be queried on this resource type. A metric matches when the type is any of its `resourceTypes`, not only the one in its name. |
| `pageSize` | integer | no | The most entries to return, at most 500. `0` or leaving it out returns up to 50. |
| `pageToken` | string | no | The `nextPageToken` of the previous response, for the next page. Send the same `prefix` and `resourceType` with it. |

`resourceType` takes `compute.origincloudapis.eu/Instance`, `compute.origincloudapis.eu/HealthCheck`, `pvs.origincloudapis.eu/Volume`, `network.origincloudapis.eu/NetworkInterface` or `objectstorage.origincloudapis.eu/Bucket`.

It also takes the network load balancer's resource types: `network.origincloudapis.eu/NetworkLoadBalancer`, `network.origincloudapis.eu/Listener`, `network.origincloudapis.eu/TargetGroup` and `network.origincloudapis.eu/Target`. A target lists the network load balancer's traffic metrics as well as its own health.


### Response fields

The response holds `metricDescriptors`, one per metric, and `nextPageToken`.

| Field | Type | Description |
|---|---|---|
| `metricDescriptors.name` | string | The metric's name, as a query's `metrics` takes it. |
| `metricDescriptors.displayName` | string | A short name for the metric, such as `CPU time`. |
| `metricDescriptors.description` | string | What the metric measures, and how to read it. |
| `metricDescriptors.unit` | string | Unit of the metric's values, which every statistic but `RATE` is in: `seconds`, `bytes`, `operations`, `connections`, `requests`, or `byte_seconds` for a counter, `credits` for a gauge. |
| `metricDescriptors.rateUnit` | string | The unit a `RATE` is in: `bytes/s`, `operations/s`, `connections/s` or `requests/s` for a count per second; `bytes` for the average bytes stored; `vcpus` for the average busy vCPUs; `connections` for the average connections open at once; `targets` for the average healthy or unhealthy targets; `ratio` for a share of the period, from `0` to `1`. A series queried with `RATE` returns it as its `unit`. Empty for a gauge, which has no rate. |
| `metricDescriptors.kind` | string | How the values behave over time. `COUNTER` for a running total, `GAUGE` for a level that rises and falls. |
| `metricDescriptors.resourceTypes` | list of strings | The resource types the metric can be queried on. |
| `metricDescriptors.statistics` | list of strings | The values a query's `statistic` accepts for the metric: `RATE` and `INCREASE` for a counter, `MEAN`, `MIN` and `MAX` for a gauge. |
| `metricDescriptors.billedPerSample` | boolean | Whether each collected value is billed as an ingested sample. `false` when the values are included in the resource's own price. |
| `nextPageToken` | string | The token of the next page. Empty on the last page. |

### Errors

| HTTP status | `status` | Cause | What to do |
|---|---|---|---|
| 400 | `INVALID_ARGUMENT` | `resourceType` isn't a resource type any metric can be queried on, `pageSize` is negative, or `pageToken` wasn't returned for this request's `prefix` and `resourceType`. | Correct the field the error names. |
| 401 | `UNAUTHENTICATED` | No access token, or an expired or invalid one. | Get a new token. See [Use the REST APIs](../../platform/access/api.md#authenticate). |
| 403 | `PERMISSION_DENIED` | You don't have `observability.metric.list` on the project. | Ask for a role that includes it, such as Viewer. See [Roles](../../iam/roles.md). |
| 404 | `NOT_FOUND` | The project of the path doesn't exist. | Correct the project ID. |
