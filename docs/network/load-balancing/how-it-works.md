---
id: load-balancing-how-it-works
title: How a network load balancer works
nav_title: How it works
description: Schemes, zonal parts, the DNS name, listeners, target groups and health checks, and why targets see the client's own address and what they must admit.
page_type: concept
parent: load-balancing
nav_order: 10
tags: [networking, load-balancing, security]
last_reviewed: 2026-12-13
---

# How a network load balancer works

A network load balancer is three kinds of resource. The network load balancer itself holds the addresses clients connect to, a listener says which protocol and port it accepts, and a target group holds the instances that serve those connections and checks their health. The platform's hosts forward each connection to one healthy target and keep it there until it ends.

## Scheme

A network load balancer's `scheme` says who can reach it, and never changes:

- **`INTERNET_FACING`**: reached from the internet. Each zonal part holds a Floating IP you allocated, and that Floating IP's address is the part's address. The address stays yours when you delete the network load balancer, so a new one can reuse it.
- **`INTERNAL`**: reached from inside its VPC, on an address of each part's subnet.

> **Note:** Internal network load balancers are served in `eu-central1-az1`. In another zone, the API accepts an internal part, but that part isn't served: it stays `PROVISIONING` and its address doesn't answer. A client in the network load balancer's own subnet reaches it too; its targets then see an address of the network load balancer as the source, not the client's. See [Client address preserved](#client-address-preserved).

## Zonal parts

A network load balancer is regional, and has a part in each zone you enable it in. You enable a zone by naming a subnet of that zone, and, for an internet-facing network load balancer, a Floating IP of that zone. Each part has its own address and serves on its own: an address in one zone reaches only the targets in that zone, never another zone's. A failure or a load peak in one zone doesn't reach the others.

The zonal parts are fixed at creation, at most one per zone, all in subnets of one VPC. To enable another zone, create a new network load balancer.

## DNS name

Every network load balancer has a name, its `dnsName`, such as `<network-load-balancer-id>.nlb.<region>.origincloud.zone`. Clients connect by this name, not by an address. The name answers with the address of every zone whose part has a healthy target, and leaves out a zone whose part has none. While no part has a healthy target, it answers with the addresses of all parts: the name keeps resolving, connections time out, and clients that retry get through once a target is healthy again. So a name that resolves doesn't mean that a target is healthy; read the [state](#states) for that. Its records have a TTL of 60 seconds, so a client that looks the name up again reaches the zones that are healthy now.

The name is public and answers from anywhere. To reach the network load balancer under your own domain, create an alias record set that follows it in a public hosted zone of yours; see [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip). A `CNAME` to `dnsName` works too.

The name shares one site, in a browser's sense, with every other name under `origincloud.zone`, other customers' load balancers included: a page on any of them can set cookies for `origincloud.zone` that your name receives, and requests between them count as same-site. If browsers use cookies or same-site rules with your service, serve it under your own domain.

`dnsName` is empty for a few seconds after creation, until the name is published.

## Listeners

A listener is a protocol, `TCP` or `UDP`, and a port from 1 to 65535 that the network load balancer accepts connections on, on every zonal part. It forwards them to one target group of the same protocol, in the network load balancer's VPC. A network load balancer can have up to 10 listeners, one per protocol and port.

A listener's protocol and port never change. Its target group can: point it at another target group to send new connections there at once, for example to switch from one version of your service to the next. The old group's targets aren't drained by the switch; to let their connections finish, remove the tag from them one at a time instead.

## Target groups and targets

A target group belongs to a VPC and has a protocol, a port, a health check, a deregistration delay and a target selector. The selector is a set of instance tags; an instance of the group's project that carries all of them and has a network interface in the VPC is a target, through that interface, in any subnet and any zone of its region. If it has several interfaces in the VPC, its boot interface, the lowest device index, is the target. A stopped instance stays a target, with an unhealthy health. Every target receives traffic on the group's port. See [Choose targets by tags](choose-targets.md).

Each target receives connections only from the zonal part of its own zone. A target in a zone where the network load balancer has no part receives nothing, and its health shows `UNAVAILABLE`.

The following diagram shows the states a target's health goes through.

```mermaid
stateDiagram-v2
  accTitle: Target health states
  accDescr: A target of a target group no listener uses is UNUSED. Once a listener forwards to the group, the target is INITIAL until its first health checks decide. It is then HEALTHY or UNHEALTHY, and moves between the two as its checks pass or fail in a row. A target that leaves the group becomes DRAINING until the deregistration delay ends, then it is gone.
  [*] --> UNUSED: joins, no listener
  [*] --> INITIAL: joins, listener forwards
  UNUSED --> INITIAL: a listener forwards to the group
  INITIAL --> HEALTHY: healthy threshold passed
  INITIAL --> UNHEALTHY: unhealthy threshold failed
  HEALTHY --> UNHEALTHY: unhealthy threshold failed
  UNHEALTHY --> HEALTHY: healthy threshold passed
  HEALTHY --> DRAINING: leaves the group
  UNHEALTHY --> DRAINING: leaves the group
  DRAINING --> [*]: deregistration delay ends
```

A target's health also shows `UNAVAILABLE` when its health isn't known, for example while the host it runs on doesn't report.

## Health checks

Each target's health is checked on the host the instance runs on, by a TCP connection or an HTTP `GET` to the target. A target that fails its check a number of times in a row stops receiving new connections; its established connections continue. When it passes again as many times in a row, it receives new connections again. The decision is made on the target's own host, within one check interval, and doesn't wait for anything else.

A UDP target group is checked over TCP or HTTP too: there is no UDP check. Give a UDP service a TCP port or an HTTP endpoint that answers while the service is healthy. See [Configure health checks](health-checks.md).

## UDP datagram size

A network load balancer doesn't deliver fragmented UDP. Keep every datagram, requests to the network load balancer and replies from your targets, small enough to cross the path between client and target unfragmented: its IP packet must fit the path MTU. A datagram that is fragmented on the way, or a reply larger than the target's interface MTU, is lost, and neither side is told. A UDP protocol that limits its own payload size, such as DNS over UDP with EDNS, should use a limit of about 1200 bytes; for larger answers, use TCP.

## Leaving the group and draining

A target leaves its group when its instance loses a tag the selector needs, when the selector changes so it no longer matches, when its interface is detached or leaves the VPC, and when the instance is deleted. The network service notices within a few seconds, and the target stops receiving new connections within about 5 seconds after that, once the change has reached the hosts that serve the network load balancer. Its established connections continue until the target group's deregistration delay ends, 300 seconds unless you set it between 0 and 3600 seconds, and are then closed. A delay of 0 drains nothing. Take an instance out of service by removing its tag first, and stop it only after those seconds have passed. See [Choose targets by tags](choose-targets.md#take-an-instance-out-of-service).

## How a connection reaches a target

The following diagram shows the path of one connection to an internet-facing network load balancer.

```mermaid
sequenceDiagram
  accTitle: Path of a connection through a network load balancer
  accDescr: The client resolves the DNS name and gets the addresses of the healthy zones. It connects to one zone's address. A platform host in that zone picks a host that runs a healthy target for the connection and hands the packets to it. That host rewrites the destination to the target's private address and port. The target answers, and the reply goes back to the client from the network load balancer's address.
  participant C as Client
  participant D as DNS name
  participant H as Platform hosts in the zone
  participant T as Target
  C->>D: Look up dnsName
  D-->>C: Addresses of the healthy zones
  C->>H: Connect to one zone's address
  H->>T: Destination rewritten to the target's address and port
  T-->>H: Reply
  H-->>C: Reply from the network load balancer's address
```

A connection stays on the target it started on until it ends, also while targets are added or removed elsewhere and while the platform's hosts change. Connections are spread across the hosts that run a healthy target, and on each host across its healthy targets. There are no weights: give every target the same capacity.

## Client address preserved

The network load balancer rewrites only the destination of a packet. A target sees each client's own address and port as the source, as if the client had connected to it directly, and answers to that address. You don't need the PROXY protocol or an `X-Forwarded-For` header to know who connected.

One exception: a client in an internal network load balancer's own subnet, the subnet of the zonal part it connects to. Such a client reaches the network load balancer like any other client in the VPC, but its connections reach the target from an address of the network load balancer in that subnet, not from the client's own address. That way the target's reply goes back through the network load balancer, also when the target is in the same subnet as the client.

## What targets must admit

Because the source is the client, a target's security groups and its subnet's network ACL filter the network load balancer's traffic like any other inbound traffic:

- **Clients:** allow the listener's protocol on the target's port from the addresses of your clients. For a public service, that's `0.0.0.0/0`; the listener's port doesn't matter to the rule, the target's port does. For clients in an internal network load balancer's own subnet, allow that subnet's range: their connections come from the network load balancer's addresses there.
- **Health checks:** need no rule. They come from `169.254.169.254`, the address of the instance metadata service, on the host itself, and security groups and network ACLs don't apply to them. A firewall inside the instance, such as `iptables` or `ufw`, does apply: let `169.254.169.254` reach the health check's port. So a target can pass its health check and still drop the clients its security groups don't admit.

See [Security groups](../traffic-control/security-groups.md) and [Network ACLs](../traffic-control/network-acls.md).

To refuse clients before they reach a target at all, associate security groups with the network load balancer itself: then only the clients their ingress rules admit reach its listeners. That check comes in front of the targets' own security groups, which still have to admit the client. See [Restrict which clients reach a network load balancer](security-groups.md).

## A target calling its own network load balancer

An instance can connect to the network load balancer it is a target of, through its DNS name, also when the connection lands on itself.

## TLS

A network load balancer doesn't terminate TLS. It forwards the encrypted bytes, and your targets hold the certificate and terminate TLS themselves. See [Serve TLS behind a network load balancer](tls.md).

## States

A network load balancer and each of its zonal parts have a `state`:

| State | Meaning |
|---|---|
| `PROVISIONING` | Created, and no health check has decided on a target of the part yet: there is no listener, no target, or the first checks are still running. A network load balancer is `PROVISIONING` while any of its parts is. |
| `ACTIVE` | Serving. A part is `ACTIVE` while one of its targets is healthy; a network load balancer while all its parts are. |
| `DEGRADED` | A part has no healthy target, so its zone is left out of the name while another part has one. A network load balancer is `DEGRADED` while any of its parts is `DEGRADED` or `FAILED`. |
| `FAILED` | Not serving. |

## Related

- [Network load balancer reference](reference.md)
- [Create an internet-facing network load balancer](create-internet-facing.md)
- [Floating IPs](../internet-access/floating-ips.md)
