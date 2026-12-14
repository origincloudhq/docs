---
id: gateway-endpoints-how-it-works
title: How gateway endpoints work
nav_title: How it works
description: The route a gateway endpoint adds to its route tables, how the S3 endpoint's names resolve, how security groups and ACLs apply, and what doesn't reach through it.
page_type: concept
parent: gateway-endpoints
nav_order: 10
tags: [networking, vpc, security]
last_reviewed: 2026-12-14
availability: preview
---

# How gateway endpoints work

A gateway endpoint works through three things that only exist in the subnets whose route table is attached: an answer from the VPC's resolver, a route to the service address, and a connection the platform lets through on TCP port 443. Your security groups and network ACLs filter that connection like any other.

The following diagram shows the steps of one request from an instance in an attached subnet.

```mermaid
sequenceDiagram
  accTitle: One S3 request through a gateway endpoint
  accDescr: The instance asks the VPC resolver for bucket.objectstorage.eu-central1.origincloud.zone and gets the service address. Its security group and its subnet's network ACL allow the HTTPS connection out. The route to the service address in the attached route table takes the connection to the S3 endpoint, which checks the request's signature and the caller's roles and answers. The answer passes the network ACL and the security group on its way back.
  participant I as Instance in an attached subnet
  participant R as VPC resolver
  participant F as Security group and network ACL
  participant S as S3 endpoint
  I->>R: A? bucket.objectstorage.eu-central1.origincloud.zone
  R-->>I: service address
  I->>F: HTTPS to the service address, TCP 443
  F->>S: allowed, routed by the endpoint's route
  S->>S: check the signature and the caller's roles
  S-->>F: answer
  F-->>I: allowed back
```

## The endpoint's route

Each route table the endpoint is attached to shows one extra route:

| Field | Value |
|---|---|
| `destination` | The endpoint's `serviceAddress`, as a `/32` |
| `vpcEndpoint` | The endpoint's full name, as the route's target |

The platform adds the route when you attach the table, and removes it when you detach the table or delete the endpoint. It's listed after the table's own routes. You can't create or delete it yourself:

- A route you create can't have a `vpcEndpoint` target.
- A route of your own to exactly the service address's `/32` is refused, with or without an endpoint. A wider route that holds the address, such as `0.0.0.0/0` to a NAT gateway, is allowed, and the endpoint's route wins over it as the longer prefix.
- Deleting the endpoint's route is refused with `CONFLICT`, naming the endpoint. Detach the table or delete the endpoint instead.

So an instance in an attached subnet uses the endpoint even when it has a Floating IP or its subnet reaches the internet through a NAT gateway. It doesn't need either: a subnet with no route to the internet reaches Object Storage through the endpoint all the same.

A subnet reaches the service when its own route table is attached, whatever other subnets use. A subnet with no route table association never does. See [Route tables](../internet-access/route-tables.md).

## How names resolve

The VPC's resolver, on each subnet's second address, which instances use by default, answers these names in an attached subnet:

| Name | Answer |
|---|---|
| `objectstorage.<region>.origincloud.zone` | `A`: the service address |
| `<bucket>.objectstorage.<region>.origincloud.zone` | `A`: the service address |
| Either name, type `AAAA` | No address: the endpoint is IPv4 only |

The answers live for 15 seconds, and they come before your private hosted zones and your resolver policy. A name two labels below the S3 endpoint's name, such as `a.b.objectstorage.<region>.origincloud.zone`, isn't a bucket's and resolves as it would without the endpoint.

In any other subnet the names resolve as they would without the endpoint, relayed by the VPC's [resolver policy](../dns/index.md); on the internet they answer the same service address, so an instance in such a subnet reaches the S3 endpoint over the internet if its subnet does. An instance that sends its queries to a resolver of its own, rather than the VPC's, gets that resolver's answer: point it at the VPC's resolver, or forward the `objectstorage.<region>.origincloud.zone` names to it.

The answer and the route change together. Within seconds of attaching a table, its subnets get the answer; within seconds of detaching it, they stop.

## Security groups and network ACLs

Security groups and network ACLs apply to the endpoint's traffic as to any other traffic of the instance:

- **Security groups:** the instance's egress rules must allow TCP port 443 to the service address. The default security group's egress rules allow all outbound traffic, and security groups are stateful, so the answers come back on their own. See [Security groups](../traffic-control/security-groups.md).
- **Network ACLs:** the subnet's ACL must allow TCP port 443 out to the service address, and the answers in from it, which come from port 443 to the port the instance connected from. ACLs are stateless, so both directions need a rule. See [Network ACLs](../traffic-control/network-acls.md).

## What reaches through an endpoint

Only a connection that meets all of these goes through:

- it comes from an instance in a subnet whose own route table is attached;
- it goes to the service address, on TCP port 443;
- it's IPv4;
- it's from a subnet in a zone the endpoint's `zones` lists.

Anything else to the service address goes the way it would without the endpoint: UDP, another port such as 80, IPv6, a subnet not attached, a VPC without an endpoint, and clients that reach the VPC over a [site-to-site VPN](../site-to-site-vpn/index.md). From a subnet that reaches the internet, through a NAT gateway or a Floating IP, that is the service's public address over the internet: there, port 80 only redirects a bucket's [static website](../../object-storage/website.md) to HTTPS and answers any other name with `404`, and every other port answers nothing. From a subnet without internet access, it is nowhere. The endpoint opens no other address: nothing of the platform's own network is reachable through it.

Detaching a route table or deleting the endpoint also stops the connections already open from the subnets it served, a transfer in progress included.

The connections one VPC can hold open through the endpoint at once are limited. An S3 client's connection pool stays well within the limit; a new connection over it isn't answered, and the client retries it.

## Related

- [Gateway endpoints](index.md)
- [Create and manage a gateway endpoint](manage.md)
- [Route tables](../internet-access/route-tables.md)
- [DNS in a VPC](../dns/index.md)
