---
id: home
title: What is Origin Cloud Network?
nav_title: Network
description: Network gives your instances private VPCs, subnets and network interfaces, controlled internet access, traffic filtering and DNS. Learn how the parts fit.
page_type: overview
parent: null
nav_order: 0
tags: [overview, networking, vpc]
last_reviewed: 2026-12-03
---

# What is Origin Cloud Network?

Network is where your instances live. A VPC is an isolated network with its own private address space, subnets divide that space, and every instance connects to a subnet through a network interface. A new VPC is private: nothing in it is reachable from the internet until you create an Internet Gateway for it and give instances a way out. Security groups and network ACLs decide which traffic is allowed, and a resolver policy decides how the VPC resolves names it doesn't know.

The following diagram shows how the parts contain and connect to each other.

```mermaid
flowchart TD
  accTitle: Parts of an Origin Cloud network
  accDescr: A VPC contains subnets, and each subnet contains network interfaces. An Internet Gateway connects the VPC to the internet. Each subnet uses a route table and a network ACL. Each network interface carries security groups and can hold a Floating IP. A NAT gateway sits in a public subnet. A resolver policy is associated with the VPC.
  vpc[VPC] --> subnet[Subnet]
  subnet --> nic[Network interface]
  igw[Internet Gateway] -->|connects| vpc
  dns[Resolver policy] -->|associated with| vpc
  rt[Route table] -->|routes| subnet
  acl[Network ACL] -->|filters| subnet
  sg[Security group] -->|filters| nic
  fip[Floating IP] -->|associated with| nic
  nat[NAT gateway] -->|lives in| subnet
```

An instance's network interface holds its private IPv4 and IPv6 addresses in one subnet. A Floating IP gives one interface a public IPv4 address. A NAT gateway gives a whole subnet outbound-only internet access through one shared address.

## Features

**VPCs and subnets**  
Isolated networks with a private IPv4 range you choose or the platform picks, an IPv6 range assigned for you, and subnets carved from both. A project also gets a default VPC the first time an instance is launched without a subnet. See [VPCs and subnets](vpcs/index.md).

**Internet access**  
Internet Gateways, route tables, NAT gateways and Floating IPs decide whether and how traffic reaches the internet. See [Internet access](internet-access/index.md).

**Traffic control**  
Stateful security groups on each network interface and stateless network ACLs on each subnet. See [Traffic control](traffic-control/index.md).

**Network load balancers**  
One stable name in front of several instances, spreading TCP and UDP connections across the healthy ones, with the client's own address preserved. See [Network load balancers](load-balancing/index.md).

**Kubernetes**  
The Origin cloud controller manager gives a Kubernetes cluster you run on instances a network load balancer for each `Service` of type `LoadBalancer`, and nodes that know their addresses and zones. See [Kubernetes with the Origin cloud controller manager](kubernetes/index.md).

**Site-to-site VPN**  
Encrypted IPsec or WireGuard tunnels between a VPC and your office or data center. See [Site-to-site VPN](site-to-site-vpn/index.md).

**Gateway endpoints**  
A private way from chosen subnets of a VPC to the region's Object Storage, with no internet access and nothing else opened. See [Gateway endpoints](gateway-endpoints/index.md).

**DNS**  
Every instance gets an internal hostname that other instances in its VPC can resolve. Resolver policies decide where other queries are relayed. See [DNS](dns/index.md). For zones and records of your own domains, public or private, see the [DNS guide](../dns/index.md).

## Ways to access Network

**CLI**  
The `origin network` command group, with a command for each resource and for the associations between them. VPCs, route tables, network ACLs, security groups, Internet Gateways and resolver policies are regional; subnets, network interfaces, Floating IPs and NAT gateways are zonal. See [Use the CLI](../platform/access/cli.md) to install it and log in, and [`origin network` commands](reference/cli.md) for every command.

**REST API**  
VPCs, subnets, network interfaces, gateways, route tables, Floating IPs, ACLs, security groups and resolver policies at `https://network.origincloudapis.eu`. See [Use the REST APIs](../platform/access/api.md) and the [Network reference](reference/index.md#rest-api).

Network load balancers and target groups are regional. The `origin` CLI doesn't have commands for them yet; use the REST API. See [Network load balancer reference](load-balancing/reference.md).

## When to use Network

Every instance needs a network interface in a subnet, so you use Network whenever you run Compute. Create your own VPCs when you want to choose the address range, keep workloads apart, or decide yourself which subnets reach the internet, or use your project's [default VPC](vpcs/default-vpc.md).

Network doesn't connect two VPCs to each other. Over IPv4, traffic between the internet and your instances goes through a Floating IP or a NAT gateway; over IPv6, an instance's own address is public.

## Related services

- [Compute](../compute/index.md) – instances that connect to subnets through network interfaces
- [DNS](../dns/index.md) – public and private hosted zones, and private zones attached to VPCs
- [Platform](../platform/index.md) – organizations, projects, billing and access

## Pricing

VPCs, subnets, route tables, ACLs, security groups and resolver policies cost nothing by themselves. Floating IPs and NAT gateways are billed while you hold them, and traffic from your VPC to the internet is billed. Allocating a Floating IP and creating a NAT gateway require a payment method; see [Add a payment method](../platform/billing/payment-method.md). For prices, see [Pricing](../pricing/index.md).

A network load balancer is billed per hour from creation to deletion, with no charge per GB, on top of the Floating IPs an internet-facing one holds; target groups cost nothing. See [Network load balancers](load-balancing/index.md#pricing).

VPN connections are billed per hour from creation to deletion, and traffic through their tunnels per GB, on top of the Floating IP each connection holds; VPN gateways and customer gateways cost nothing. See [Site-to-site VPN](site-to-site-vpn/index.md#pricing).

Gateway endpoints cost nothing, and the traffic through them isn't billed by Network. See [Gateway endpoints](gateway-endpoints/index.md#pricing).

## On origincloud.eu

[VPC networking](https://www.origincloud.eu/vpc/) describes the service.

## Next steps

- [Get started with Origin Cloud](../platform/getting-started/index.md)
- [Create a VPC and subnets](vpcs/create.md)
- [Give a private subnet internet access with a NAT gateway](internet-access/nat-gateways.md)
- [Create an internet-facing network load balancer](load-balancing/create-internet-facing.md)
- [Troubleshoot Network](troubleshooting/index.md)
