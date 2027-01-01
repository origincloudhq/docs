---
id: load-balancing
title: Network load balancers
nav_title: Load balancing
description: Put one stable name in front of several instances and spread TCP and UDP connections across them, with health checks, on a network load balancer.
page_type: overview
parent: home
nav_order: 33
tags: [networking, load-balancing, vpc]
last_reviewed: 2026-12-24
---

# Network load balancers

A network load balancer gives a service that runs on several instances one stable name, and spreads the TCP and UDP connections clients open to it across those instances. It checks each instance's health and sends new connections only to the healthy ones, so you can replace, update or lose an instance without your clients noticing.

A network load balancer works at layer 4. It forwards packets and never terminates a connection: your instances see each client's own address, and TLS passes through to them untouched. There are no load-balancer machines to size or pay for by capacity; the platform's own hosts do the forwarding.

The following diagram shows the resources of one network load balancer and where a client's connection goes.

```mermaid
flowchart LR
  accTitle: Parts of a network load balancer
  accDescr: A client looks up the network load balancer's DNS name and connects to the address it answers with, a Floating IP of one zonal part. A listener on TCP port 443 forwards the connection to its target group. The target group holds targets, network interfaces of instances, and checks their health. The connection reaches one healthy target.
  client[Client] -->|"looks up"| name["DNS name"]
  name -->|"answers"| part["Zonal part: Floating IP"]
  client -->|"TCP 443"| part
  part --> listener["Listener TCP 443"]
  listener --> tg[Target group]
  tg --> t1[Target: instance A]
  tg --> t2[Target: instance B]
```

## Key concepts

**Network load balancer**  
A regional resource with a zonal part in each zone you enable it in, and one DNS name that answers with the address of every zone whose part has a healthy target, or of every zone while none has one. See [How a network load balancer works](how-it-works.md).

**Scheme**  
Internet-facing, reached from the internet on a Floating IP of yours in each zone. See [Scheme](how-it-works.md#scheme).

**Listener**  
A protocol and port the network load balancer accepts connections on, such as TCP 443, and the target group it forwards them to. See [Listeners](how-it-works.md#listeners).

**Target group and targets**  
The instances that receive the connections, chosen by their tags, the port they serve on, how their health is checked and how long a target that leaves keeps its connections. See [Target groups and targets](how-it-works.md#target-groups-and-targets).

**Client address preserved**  
Targets see each client's own address, so their security groups have to admit your clients. See [What targets must admit](how-it-works.md#what-targets-must-admit).

**Security groups**  
Associated with a network load balancer, they decide which clients reach its listeners; without any, every client does. See [Restrict which clients reach a network load balancer](security-groups.md).

## What you can do

- [Create an internet-facing network load balancer](create-internet-facing.md)
- [Choose targets by tags](choose-targets.md)
- [Configure health checks](health-checks.md)
- [Restrict which clients reach a network load balancer](security-groups.md)
- [Serve TLS behind a network load balancer](tls.md)
- [Monitor a network load balancer](monitor.md)
- [Delete a network load balancer](delete.md)

For a Kubernetes cluster on your instances, the [Origin cloud controller manager](../kubernetes/index.md) creates a network load balancer for each `Service` of type `LoadBalancer`.

The `origin` CLI has commands for network load balancers, their listeners and target groups: see [`origin network` commands](../reference/cli.md#create-network-load-balancer). The pages in this topic use the REST API; see [Use the REST APIs](../../platform/access/api.md).

## Limits and quotas

A network load balancer has at most one zonal part per zone and up to 10 listeners; a target group holds up to 100 targets. Your organization can have 10 network load balancers and 20 target groups by default. Load balancing is TCP and UDP over IPv4, within one zone: an address reaches only the targets in its own zone. See [Network load balancer reference](reference.md#limits).

## Pricing

A network load balancer is billed per hour from its creation to its deletion, whatever its state and however many zones it has a part in. Its listeners, target groups, targets and health checks are included, and there is no charge per GB: the traffic it forwards is billed as your VPC's traffic, as if the client had connected to the instance directly. Each Floating IP an internet-facing network load balancer holds is billed separately, as any Floating IP. Creating a network load balancer or a target group requires a payment method; see [Add a payment method](../../platform/billing/payment-method.md). At this page's last review, a network load balancer's list price is 0.0137 EUR per hour, before VAT; the [price list](../../pricing/reference/price-list-api.md#network_load_balancer) is authoritative. See [Pricing](../../pricing/index.md).

## Related

- [Floating IPs](../internet-access/floating-ips.md)
- [Security groups](../traffic-control/security-groups.md)
- [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip)
- [Troubleshoot network load balancers](troubleshooting.md)
- [Kubernetes with the Origin cloud controller manager](../kubernetes/index.md)
