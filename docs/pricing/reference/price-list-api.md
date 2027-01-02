---
id: reference-price-list-api
title: Price list API
description: Reference for GET /v1/pricing, the public price list endpoint, with every response field, product family, header, and status code.
page_type: reference
parent: reference
nav_order: 10
tags: [reference, pricing, api]
last_reviewed: 2027-01-02
---

# Price list API

The price list endpoint returns the current list price of every billable product as JSON. It needs no authentication. For a walkthrough, see [Read the price list](../read-price-list.md).

## Request

```text
GET https://billing.origincloudapis.eu/v1/pricing
```

The endpoint takes no parameters. Optional request header:

| Header | Description |
|---|---|
| `If-None-Match` | An `ETag` from an earlier response. If the price list is unchanged, the response is `304 Not Modified` without a body. A strong form of the same tag, or `*`, also matches. |

## Response body

Example response (illustrative):

```json
{
  "currency": "EUR",
  "amounts_exclude_vat": true,
  "last_changed": "2026-09-10T08:00:00Z",
  "families": [
    {
      "family": "compute_instance",
      "prices": [
        {
          "product_key": "compute.gp1.core.2",
          "dimensions": { "instance_type": "gp1.core.2" },
          "unit_type": "seconds",
          "unit_count": 3600,
          "amount": "0.0250",
          "valid_from": "2026-09-01T00:00:00Z"
        }
      ]
    },
    {
      "family": "storage_snapshot",
      "prices": [
        {
          "product_key": "storage.snapshot",
          "unit_type": "gib_hours",
          "unit_count": 730,
          "amount": "0.05",
          "valid_from": "2026-09-01T00:00:00Z"
        }
      ]
    }
  ]
}
```

Top-level fields:

| Field | Type | Description |
|---|---|---|
| `currency` | string | Always `EUR`. |
| `amounts_exclude_vat` | boolean | Always `true`. Every amount is net. VAT depends on your billing country and is added on the invoice. |
| `last_changed` | string | RFC 3339 timestamp, in UTC, of the most recent time a list price was set, changed, took effect, or ended. Use it for a "prices last updated" line. Absent only if nothing has ever been priced. |
| `families` | array | One entry per product family with at least one current price, in the order of [Product families](#product-families). A family without a current price is left out, and the field is absent when nothing is priced. |

Fields of each entry in `families`:

| Field | Type | Description |
|---|---|---|
| `family` | string | The family identifier, for example `compute_instance`. |
| `prices` | array | The current prices of the family, ordered by product key, with numbers compared as numbers. Instance types of one class run from smallest to largest. |

Fields of each entry in `prices`:

| Field | Type | Description |
|---|---|---|
| `product_key` | string | What the price bills, for example `compute.gp1.core.2`. Usage and cost reports use the same key. |
| `dimensions` | object | The parts of the product key, already split out: `instance_type` for `compute_instance`, `storage_class` for `storage_volume`, and the same two for `database_node` and `database_storage`. The field is absent when the family has no dimensions. |
| `unit_type` | string | The unit the price is per: `seconds`, `gib_hours`, `gb`, `gb_hours`, `metric_months`, `requests`, `samples`, or `queries`. |
| `unit_count` | integer | How many units `amount` is for. `3600` `seconds` is an hourly rate; `730` `gib_hours` is a rate per GiB for 730 hours. |
| `amount` | string | The price in euro for `unit_count` units, as a decimal string so no rounding is introduced. |
| `valid_from` | string | RFC 3339 timestamp, in UTC, from which the price applies. |
| `valid_until` | string | RFC 3339 timestamp, in UTC, at which the price is scheduled to end. Absent while no end is scheduled. |

The list contains only prices in effect at the time of the request. A future price appears once it takes effect. Prices agreed for a single organization never appear.

A priced product isn't necessarily available to order. Selecting a product that is priced but not on sale fails with [`PRODUCT_UNAVAILABLE`](../../platform/reference/errors.md#product_unavailable).

## Product families

The families appear in the following order. Traffic in `gb` is counted in decimal gigabytes (10^9 bytes).

| Family | Product key | Dimensions | Unit type |
|---|---|---|---|
| `compute_instance` | `compute.<instance_type>` | `instance_type` | `seconds` |
| `network_floating_ip` | `network.floating_ip` | – | `seconds` |
| `network_nat_gateway` | `network.nat_gateway` | – | `seconds` |
| `network_vpc_egress` | `network.vpc_egress` | – | `gb` |
| `network_vpc_ingress` | `network.vpc_ingress` | – | `gb` |
| `network_vpc_internal` | `network.vpc_internal` | – | `gb` |
| `storage_volume` | `storage.<storage_class>` | `storage_class` | `gib_hours` |
| `storage_snapshot` | `storage.snapshot` | – | `gib_hours` |
| `storage_host_local` | `storage.host_local` | – | `gib_hours` |
| `observability_custom_metric` | `observability.custom_metric` | – | `metric_months` |
| `observability_api_request` | `observability.api_request` | – | `requests` |
| `observability_ingested_sample` | `observability.ingested_sample` | – | `samples` |
| `dns_hosted_zone` | `dns.hosted_zone` | – | `seconds` |
| `dns_query` | `dns.query` | – | `queries` |
| `secretmanager_secret_version` | `secretmanager.secret_version` | – | `seconds` |
| `secretmanager_access` | `secretmanager.access` | – | `requests` |
| `kms_key_version` | `kms.key_version` | – | `seconds` |
| `kms_request` | `kms.request` | – | `requests` |
| `network_vpn_data_processed` | `network.vpn_data_processed` | – | `gb` |
| `network_vpn_connection` | `network.vpn_connection` | – | `seconds` |
| `network_load_balancer` | `network.load_balancer` | – | `seconds` |
| `health_check` | `health_check.<interval_class>` | `interval_class` | `seconds` |
| `objectstorage_storage` | `objectstorage.storage_<redundancy_class>` | `redundancy_class` | `gib_hours` |
| `objectstorage_request_write` | `objectstorage.request_write_<redundancy_class>` | `redundancy_class` | `requests` |
| `objectstorage_request_read` | `objectstorage.request_read_<redundancy_class>` | `redundancy_class` | `requests` |
| `objectstorage_egress` | `objectstorage.egress` | – | `gb` |
| `kubernetes_cluster` | `kubernetes.cluster` | – | `seconds` |
| `database_node` | `database.<instance_type>` | `instance_type` | `seconds` |
| `database_storage` | `database.storage.<storage_class>` | `storage_class` | `gib_hours` |
| `database_backup_storage` | `database.backup_storage` | – | `gib_hours` |


### compute_instance

The time an instance runs, priced per instance type. The product key is `compute.` followed by the instance type, for example `compute.gp1.core.2`. See [Instance types](../../compute/instances/instance-types.md).

### network_floating_ip

The time a Floating IP is allocated to your project. See [Floating IPs](../../network/internet-access/floating-ips.md).

### network_nat_gateway

The time a NAT gateway exists. The Floating IP that the gateway holds is billed separately under `network_floating_ip`. See [NAT gateways](../../network/internet-access/nat-gateways.md).

### network_vpc_egress

Traffic from a VPC to the internet, in decimal gigabytes.
Traffic from a VPC into a VPN tunnel is billed here too, on top of `network_vpn_data_processed`.

### network_vpc_ingress

Traffic from the internet into a VPC, in decimal gigabytes.
Traffic out of a VPN tunnel into a VPC is billed here too, on top of `network_vpn_data_processed`.

### network_vpc_internal

Traffic routed between two subnets of the same VPC, in decimal gigabytes.

### storage_volume

The provisioned size of a volume for the time it exists, priced per storage class. The product key is `storage.` followed by the storage class: `storage.gp1`, `storage.st1`, or `storage.io1`. See [Storage classes](../../storage/volumes/storage-classes.md).

### storage_snapshot

The size of a snapshot's source volume for the time the snapshot exists. See [Snapshots](../../storage/snapshots/index.md).

### storage_host_local

The provisioned size of a host-local drive for the time it exists, whatever its storage class. A host-local drive is temporary storage on the machine an instance runs on, so it's never billed under `storage_volume`. See [Instance storage](../../compute/instance-storage/index.md).

### observability_custom_metric

A metric you submit yourself, for each month it's kept. Submitting your own metrics isn't supported, so nothing is billed under this family.

### observability_api_request

Each successful `observability.metrics` query, however many metrics or data points it returns. See [Query metrics](../../observability/query-metrics.md).

### observability_ingested_sample

Each value the platform collects for your instances, volumes, and network interfaces: one per metric and resource every 30 seconds while the instance runs. See [Metrics reference](../../observability/reference/metrics.md).

A health check's history (`compute.origincloudapis.eu/health_check/healthy_seconds` and `compute.origincloudapis.eu/health_check/unhealthy_seconds`) isn't counted: it is included in the check's price under [`health_check`](#health_check), and a target-group check's in the load balancer's.


### dns_hosted_zone

The time a hosted zone exists, public or private, from its creation until it's deleted. A public zone pending verification or suspended counts too. See [DNS](../../dns/index.md#pricing).

### dns_query

The rate per query to a public zone, which applies once Origin's public name servers answer for public zones. Queries answered inside a VPC for a private zone aren't billed. See [DNS](../../dns/index.md#pricing).

### secretmanager_secret_version

The time each version of a secret is kept, enabled or disabled, from its creation until it's destroyed. A version of a deleted secret counts until the secret is destroyed at the end of its recovery window.

### secretmanager_access

Each access to a secret version's payload that's answered with the payload, in any zone of the region. Refused accesses and reads of metadata aren't billed.

### kms_key_version

The time each version of a KMS key is kept, enabled or disabled, from its creation until the key's deletion is scheduled. A key whose deletion is cancelled counts again from then. See [KMS](../../kms/index.md#pricing).

### kms_request

Each `Encrypt`, `Decrypt`, `GenerateDataKey` and `Sign` the KMS answers, in any zone of the region, billed to the organization that owns the key, including requests Origin Cloud services make on your behalf. Key management and refused requests aren't billed. See [KMS](../../kms/index.md#pricing).

### network_vpn_data_processed

Traffic through a VPN gateway's tunnels, in both directions, in decimal gigabytes: the packets inside the tunnels, not the encrypted packets between the gateway and the customer gateway. The list price is 0.01 EUR per GB at this page's last review; the price list itself is authoritative. See [Site-to-site VPN](../../network/site-to-site-vpn/index.md#pricing).

### network_vpn_connection

The time a VPN connection exists, from its creation to its deletion, whether its tunnel is up or down and including while no host can serve its VPN gateway (`UNPLACEABLE`). The Floating IP that the connection ends on is billed separately under `network_floating_ip`. VPN gateways cost nothing. The list price is 0.04 EUR per hour at this page's last review; the price list itself is authoritative. See [Site-to-site VPN](../../network/site-to-site-vpn/index.md#pricing).

### network_load_balancer

The time a network load balancer exists, from its creation to its deletion, whatever its state and however many zones it has a part in. Its listeners, target groups, targets and health checks are included, and there is no charge per gigabyte: the traffic it forwards is billed as VPC traffic. The Floating IPs of an internet-facing load balancer are billed separately under `network_floating_ip`.

See [Network load balancers](../../network/load-balancing/index.md#pricing).

### health_check

The time a health check you define on an instance exists while the instance is running, priced per interval class: `health_check.interval_30s` for a check every 30 seconds and `health_check.interval_10s` for one every 10 seconds. A check isn't billed while its instance is stopped. Changing a check's interval moves it to the other class's price from that moment. The health checks of a load balancer's target groups are included in the load balancer's price. A check's history is included in the same price and isn't billed under `observability_ingested_sample`. See [Service health checks](../../compute/instances/service-health-checks.md#what-a-health-check-costs).

### objectstorage_storage

The data a bucket stores, for the time it stores it, priced per redundancy class. The product key is `objectstorage.storage_` followed by the bucket's redundancy class. Every bucket is `single_zone` today, so the only key is `objectstorage.storage_single_zone`. The list price is 0.01 EUR per GiB-month (`unit_count` `730` `gib_hours`) at this page's last review; the price list itself is authoritative. See [Object Storage](../../object-storage/index.md#pricing).

### objectstorage_request_write

Each write request Object Storage answers on a bucket: `PUT`, `COPY`, `POST` and `LIST` requests, priced per redundancy class, for example `objectstorage.request_write_single_zone`. Refused requests and server errors aren't billed. The list price is 0.0043 EUR per 1,000 requests at this page's last review. See [Object Storage](../../object-storage/index.md#pricing).

### objectstorage_request_read

Each read request Object Storage answers on a bucket: `GET` and every other request that isn't a write, priced per redundancy class, for example `objectstorage.request_read_single_zone`. Refused requests and server errors aren't billed. The list price is 0.00035 EUR per 1,000 requests at this page's last review. See [Object Storage](../../object-storage/index.md#pricing).

### objectstorage_egress

The data Object Storage sends from your buckets to clients on the internet, in decimal gigabytes, whatever the bucket's redundancy class. Data sent to your instances through a VPC's gateway endpoint isn't billed. Every gigabyte is billed, from the first: there is no free amount and no volume discount. The list price is 0.05 EUR per GB at this page's last review. See [Object Storage](../../object-storage/index.md#pricing).

### kubernetes_cluster

The time a Kubernetes cluster exists, from its creation until its deletion completes, whatever its state. It pays for the cluster's highly available control plane; its API endpoint's load balancer and public IP and the backups of its control plane are included and never billed separately. The cluster's nodes, volumes and your own load balancers are billed as usual. There is no free quota. The list price is 0.06 EUR per hour at this page's last review; the price list itself is authoritative.

### database_node

> **Not yet available.** Managed databases aren't offered yet.

The time each node of a managed database runs, priced per instance type. The product key is `database.` followed by the instance type, for example `database.gp1.core.2`. It counts from when the database first runs until its deletion completes. A database with a standby has two nodes. A database that never ran isn't billed.

The server's instance, boot volume and traffic are included and never billed separately. The secret with the administrator's password is in your project and billed as any other, under [`secretmanager_secret_version`](#secretmanager_secret_version), [`secretmanager_access`](#secretmanager_access) and the [`kms_key_version`](#kms_key_version) and [`kms_request`](#kms_request) of the key that encrypts it. It stays when the database is deleted, and is billed until you delete it.

### database_storage

> **Not yet available.** Managed databases aren't offered yet.

The storage size you chose for a managed database, for each of its nodes and for the same time as [`database_node`](#database_node), however much of it holds data. The product key is `database.storage.` followed by the storage class. The only one is `database.storage.gp1`.

### database_backup_storage

> **Not yet available.** Managed databases aren't offered yet.

What a managed database's backups take up beyond the free part, for the time they are stored. The logs kept for restoring to a point in time count too. The free part is the storage size you chose for the database, once, with or without a standby.

After you delete a database, nothing is free: the backups that stay are billed in full, to the same project, until the last one expires or you delete it. The list price is 0.03 EUR per GiB-month (`unit_count` `730` `gib_hours`).

## Response headers

| Header | Value |
|---|---|
| `ETag` | A weak tag for the response body, for example `W/"3f9a1c2b7d4e5f60"`. It changes whenever the body changes. |
| `Cache-Control` | `public, max-age=300`. A client or cache may reuse a fetched list for 5 minutes. A price change can take a few minutes to appear. |
| `Access-Control-Allow-Origin` | `*`. A web page on any origin can fetch the list from the browser. |
| `Last-Modified` | The time in `last_changed`, as an HTTP date. Absent when `last_changed` is `null`. |
| `Content-Type` | `application/json`, on `200` responses. |

In a browser, let the browser's HTTP cache revalidate the list. The `ETag` header isn't exposed to page scripts, and a script that sets `If-None-Match` itself triggers a CORS preflight request, which the endpoint doesn't support.

## Status codes

| Status | Meaning | What to do |
|---|---|---|
| `200 OK` | The body is the current price list. | – |
| `304 Not Modified` | The `If-None-Match` tag matches the current list. No body. | Keep using your copy. |
| `429 Too Many Requests` | Too many requests from your client address. The limit is per client address. | Wait and retry. A client that honors `Cache-Control` doesn't reach the limit. |
| `503 Service Unavailable` | The price list is temporarily unavailable. The response carries `Retry-After: 30` and the REST API's error body, with the status `UNAVAILABLE`; see [Errors](../../platform/reference/errors.md). | Retry after the number of seconds in `Retry-After`. |
