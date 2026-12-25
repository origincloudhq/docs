---
id: home
title: What is Origin Cloud Observability?
nav_title: Observability
description: Observability lets you query CPU, network, and disk metrics that the platform collects for your instances, volumes, and network interfaces.
page_type: overview
parent: null
nav_order: 0
tags: [overview, observability, metrics]
last_reviewed: 2026-12-25
---

# What is Origin Cloud Observability?

Origin Cloud Observability gives you usage metrics for your own resources: how much CPU time an instance consumes, how many CPU credits a burst instance has left, how long a health check on it was healthy, how many bytes a network interface sends and receives, and how many bytes an instance reads from and writes to a volume. The platform collects these metrics for you. You query them with the `origin` CLI or the REST API to graph activity, size instances, or find a busy disk.

## How metrics flow

The following diagram shows how the platform turns activity on your resources into the series of data points a metrics query returns.

```mermaid
flowchart LR
  accTitle: From collected values to data points
  accDescr: The platform collects values for each compute instance, volume, and network interface every 30 seconds while the instance runs. A metrics query applies a statistic to those values per period, RATE or INCREASE for a counter and MEAN, MIN or MAX for a gauge, and returns one series of data points per metric.
  inst[Compute instance] -->|every 30 seconds| samples[Collected values]
  vol[Volume] -->|every 30 seconds| samples
  nic[Network interface] -->|every 30 seconds| samples
  samples --> query["Metrics query (with a statistic)"]
  query --> series[Series of data points]
```

A metric is a counter or a gauge. You pick a statistic its kind answers, and the platform computes it for each period of your time window.

A counter is a running total, such as total CPU seconds or total bytes received, that grows while the instance runs. A raw total is rarely useful, so a query never returns it:

- `RATE` returns the average per-second increase over the period, for example bytes per second.
- `INCREASE` returns the total increase over the period, for example bytes transferred in the last five minutes.

A gauge is a level that rises and falls, such as a burst instance's CPU credit balance:

- `MEAN` returns the mean of the values collected in the period.
- `MIN` returns the lowest value collected in the period, for example whether the balance reached zero.
- `MAX` returns the highest value collected in the period.

A statistic of the other kind is refused: a gauge has no `RATE` or `INCREASE`.

A metric's name is `{service host}/{resource type}/{measure}`, such as `network.origincloudapis.eu/network_load_balancer/new_connections`: the host of the service that owns the resource the metric describes, that resource's type in snake_case, and what the metric measures. A name never carries a statistic or a unit: you choose the statistic in the query, and the unit comes back with each series: the unit its values are in for that statistic, such as `bytes/s` for a `RATE` of bytes and `bytes` for an `INCREASE`.

The platform collects a value for each metric every 30 seconds, but only while the instance runs. Volumes and network interfaces are measured through the instance they're attached to, so a volume or interface that isn't attached to a running instance has no data points.

## Features

**Built-in metrics**  
Built-in metrics cover CPU time, a burst instance's CPU credits, the history of your health checks, network traffic, volume reads and writes, in bytes and in operations, and a network load balancer's connections, bytes and targets' health. See [Metrics reference](reference/metrics.md).


**Metric queries**  
One query returns a series of data points per metric for each of up to 20 resources over a time window you choose, billed as one request. See [Query metrics](query-metrics.md).

**Metric listing**  
A listing returns the metrics your project can query, with each one's kind, units, statistics and the resource types it can be queried on, filtered by a name prefix or a resource type. See [List the metrics for a resource type](query-metrics.md#list-the-metrics-for-a-resource-type).

## Ways to access Observability

**CLI**  
The `origin observability query-time-series` command queries a resource's metrics. See [Query metrics](query-metrics.md#query-metrics-with-the-cli), [Use the CLI](../platform/access/cli.md) to install and log in, and [`origin observability` commands](reference/cli.md) for every option.

**REST API**  
The Observability API answers at `https://observability.origincloudapis.eu`, with three methods: `QueryTimeSeries`, `QueryTopTimeSeries` and `ListMetricDescriptors`. It's a preview (`v1beta1`): names and fields may still change. See [Query metrics](query-metrics.md#query-metrics-with-the-rest-api). For authenticating, see [Use the REST APIs](../platform/access/api.md).

## What Observability doesn't do

- Metrics are collected by the platform only. You can't submit your own metrics.
- Metrics measure your resources from the outside. They don't show memory use, processes, or file systems inside an instance.
- There are no alarms or notifications on metric values.

## Pricing

Each metrics query you run and each value the platform collects for your resources are billed. The values of a health check's history are the exception: they're included in the check's price. For the rates, see [Observability prices](../pricing/reference/price-list-api.md#observability_api_request) in the price list reference.

## Related services

- [Instances](../compute/instances/index.md) – the compute instances whose CPU time is measured.
- [Volumes](../storage/volumes/index.md) – the volumes whose reads and writes are measured.
- [Network interfaces](../network/vpcs/network-interfaces.md) – the interfaces whose traffic is measured.

## On origincloud.eu

[Observability](https://www.origincloud.eu/observability/) describes the service.

## Next steps

- [Query metrics](query-metrics.md)
- [Observability reference](reference/index.md)
