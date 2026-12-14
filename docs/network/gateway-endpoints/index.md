---
id: gateway-endpoints
title: Gateway endpoints
description: A gateway endpoint gives chosen subnets of a VPC a way to the region's Object Storage inside the region, with no internet access and nothing else opened.
page_type: overview
parent: home
nav_order: 37
tags: [networking, vpc, security]
last_reviewed: 2026-12-14
availability: preview
---

# Gateway endpoints

A gateway endpoint gives the subnets of a VPC a private way to a platform service, today the region's Object Storage. Instances in those subnets reach the S3 endpoint, `objectstorage.<region>.origincloud.zone`, by its name, without an Internet Gateway, a NAT gateway or a Floating IP. The S3 endpoint is also reachable from the internet. Without a gateway endpoint, an instance reaches it only if its subnet reaches the internet, and its S3 traffic then leaves the VPC through a NAT gateway or a Floating IP and is billed as VPC egress and ingress. Through a gateway endpoint it stays inside the region, isn't billed by Network, and needs no internet access.

You choose which subnets get the way by attaching the endpoint to their route tables. A subnet whose route table isn't attached, and a VPC without an endpoint, reach the S3 endpoint as they reach the internet, or not at all.

The following diagram shows an instance reaching Object Storage through a gateway endpoint.

```mermaid
flowchart LR
  accTitle: An instance reaches Object Storage through a gateway endpoint
  accDescr: An instance in subnet A asks the VPC's resolver for objectstorage.eu-central1.origincloud.zone and gets the service address. Subnet A's route table is attached to the gateway endpoint, so it holds a route to the service address, and the instance's HTTPS connection reaches Object Storage. Subnet B's route table isn't attached, so its instances get neither the answer nor the route.
  subgraph vpc[VPC]
    subgraph a[Subnet A]
      inst[Instance]
    end
    subgraph b[Subnet B]
      other[Instance]
    end
    rta["Route table A, attached: service address/32 to the endpoint"]
    rtb[Route table B, not attached]
    dns[VPC resolver]
  end
  ep[Gateway endpoint] -->|attached to| rta
  rta -->|routes| a
  rtb -->|routes| b
  inst -->|"objectstorage.eu-central1.origincloud.zone?"| dns
  dns -->|service address| inst
  inst -->|"HTTPS, TCP 443"| s3[Object Storage S3 endpoint]
```

## Key concepts

**Gateway endpoint**  
A regional resource of your project, in one VPC, for one service. A VPC has at most one endpoint per service. See [Create and manage a gateway endpoint](manage.md).

**Service**  
What the endpoint reaches, named by its full resource name. The only one offered is `//network.origincloudapis.eu/endpointServices/objectstorage`, the region's Object Storage.

**Attached route tables**  
The route tables of the VPC that the endpoint is attached to. Each one shows a route to the service address, which the platform adds and removes for you. A subnet reaches the service when its own route table is attached. See [The endpoint's route](how-it-works.md#the-endpoints-route).

**Service address**  
The IPv4 address the service answers on in the region. It is the endpoint's `serviceAddress`, and it is an address of Origin Cloud's own, never one of your VPC's ranges.

**Names**  
In an attached subnet, the VPC's resolver answers the S3 endpoint's name, and every bucket's name below it, with the service address. See [How names resolve](how-it-works.md#how-names-resolve). A bucket's [static website](../../object-storage/website.md), `<bucket>.website.<region>.origincloud.zone`, resolves to the same address through the public answer, so its HTTPS requests from an attached subnet go through the endpoint too.

## What you can do

- [Create a gateway endpoint and attach route tables](manage.md#create-a-gateway-endpoint)
- [Change which subnets use it](manage.md#change-the-attached-route-tables)
- [Delete it](manage.md#delete-a-gateway-endpoint)
- [Learn how traffic, names and filtering work](how-it-works.md)

## What doesn't reach through it

- **Other subnets and other VPCs.** Only subnets whose own route table is attached. A subnet with no route table never does.
- **Clients beyond the VPC**, such as your office over a [site-to-site VPN](../site-to-site-vpn/index.md).
- **IPv6.** The endpoint is IPv4 only, and the S3 endpoint's name has no IPv6 address in an attached subnet.
- **Anything but HTTPS on TCP port 443** to the service address.

See [What reaches through an endpoint](how-it-works.md#what-reaches-through-an-endpoint).

## Access control

The endpoint only makes the S3 endpoint reachable. Every S3 request is still signed and authorized by its own credentials and your IAM roles, as from anywhere else; see [Object Storage](../../object-storage/index.md#credentials-for-s3-requests). Object Storage doesn't see which VPC or instance a request came from.

Managing endpoints takes the permissions `network.vpc_endpoint.create`, `get`, `list`, `update` and `delete`. `roles/owner` holds all of them, and `roles/viewer` holds `get` and `list`. See [Roles](../../iam/roles.md#rolesowner).

## Pricing

A gateway endpoint costs nothing, and the traffic through it isn't billed by Network: it counts as neither VPC egress nor ingress. Object Storage's own charges apply to what you store and request. For prices, see [Pricing](../../pricing/index.md).

## Related

- [How gateway endpoints work](how-it-works.md)
- [Route tables](../internet-access/route-tables.md)
- [Get started with Object Storage](../../object-storage/getting-started.md)
- [S3 API reference](../../object-storage/s3-api.md)
