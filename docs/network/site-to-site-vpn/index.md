---
id: site-to-site-vpn
title: Site-to-site VPN
description: Connect a VPC to your office or data center over an encrypted IPsec or WireGuard tunnel, and learn the resources that make up a site-to-site VPN.
page_type: overview
parent: home
nav_order: 35
tags: [networking, vpn, vpc]
last_reviewed: 2027-01-01
---

# Site-to-site VPN

A site-to-site VPN connects a VPC to another network of yours, such as an office or a data center, over an encrypted tunnel across the internet. Instances in the VPC reach addresses in your network by their private addresses, and your network reaches the instances the same way. Neither side needs a public address on each machine: the tunnel runs between one public address on each side, a Floating IP of the connection's own on the VPC's side.

A tunnel is IPsec (IKEv2) or WireGuard. Use IPsec for most routers and firewalls, and WireGuard for Linux hosts and devices that support it. Both carry IPv4 traffic.

The following diagram shows the resources of one tunnel and where your traffic goes.

```mermaid
flowchart LR
  accTitle: Parts of a site-to-site VPN
  accDescr: An instance in a subnet of the VPC sends traffic for your network's prefix. The subnet's route table sends that prefix to the VPN gateway. A VPN connection joins the VPN gateway to a customer gateway, your device, across the internet. The connection holds a Floating IP, the tunnel's public address. Behind the customer gateway is your network.
  inst[Instance] --> rt[Subnet's route table]
  rt -->|"192.168.0.0/16"| vgw[VPN gateway]
  vgw --- conn[VPN connection]
  fip[Floating IP] ---|public address of| conn
  conn <-->|"encrypted tunnel"| cgw[Customer gateway]
  cgw --- lan[Your network 192.168.0.0/16]
```

## Key concepts

**VPN gateway**  
The VPC's end of its tunnels in one zone, and the target of the routes that send traffic into them. It holds no address. A VPC can have several VPN gateways. See [How a site-to-site VPN works](how-it-works.md#vpn-gateway).

**Customer gateway**  
A description of your device: its public IPv4 address, its WireGuard public key, or both. See [How a site-to-site VPN works](how-it-works.md#customer-gateway).

**VPN connection**  
One tunnel between a VPN gateway and a customer gateway. It holds a Floating IP you allocate, the address your device connects to, and names the prefixes behind your device. The platform generates its keys. See [How a site-to-site VPN works](how-it-works.md#vpn-connection).

**Routes**  
A subnet uses a tunnel only when its own route table sends your network's prefixes to the VPN gateway. See [Which subnets use a tunnel](how-it-works.md#which-subnets-use-a-tunnel).

**MTU**  
A tunnel carries packets of up to 1400 bytes. TCP adjusts to that by itself; other traffic may need care. See [MTU in a tunnel](mtu.md).

## What you can do

- [Connect an office over IPsec](connect-ipsec.md)
- [Connect an office over WireGuard](connect-wireguard.md)
- [Add or change remote prefixes](change-remote-prefixes.md)
- [Rotate a VPN connection's key](rotate-key.md)
- [Delete a site-to-site VPN](delete.md)

These pages show each step with the `origin` CLI and the REST API. For every flag, see [`origin network` commands](../reference/cli.md#create-vpn-gateway); for how to call the API, see [Use the REST APIs](../../platform/access/api.md).

## Limits and quotas

A VPC can have several VPN gateways, a connection holds one Floating IP and carries 1 to 20 IPv4 prefixes, and a prefix is carried by one connection in the whole VPC. VPN gateways, customer gateways and VPN connections count against quotas of your organization. See [Site-to-site VPN reference](reference.md#limits).

## Pricing

A VPN connection is billed per hour from its creation to its deletion, whether its tunnel is up or down and including while no host can serve its gateway (`UNPLACEABLE`), and traffic through its tunnel is billed per GB, in both directions. VPN gateways cost nothing. That traffic is also VPC traffic: what your instances send into a tunnel is billed as VPC egress, and what comes back as VPC ingress, as for traffic to the internet. The encrypted packets between the gateway and your customer gateway aren't billed again. Each connection's Floating IP is billed separately, as any Floating IP, and its charge doesn't change while a connection holds it, so a connection costs its hourly price plus its Floating IP's. Customer gateways cost nothing. Creating a VPN gateway or a VPN connection requires a payment method; see [Add a payment method](../../platform/billing/payment-method.md). At this page's last review, a VPN connection's list price is 0.04 EUR per hour and data processed 0.01 EUR per GB, before VAT; the [price list](../../pricing/reference/price-list-api.md#network_vpn_connection) is authoritative. See [Pricing](../../pricing/index.md).

## Related

- [Route tables](../internet-access/route-tables.md)
- [Floating IPs](../internet-access/floating-ips.md)
- [Traffic control](../traffic-control/index.md)
- [Troubleshoot site-to-site VPN](troubleshooting.md)
