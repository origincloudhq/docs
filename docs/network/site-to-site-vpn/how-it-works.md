---
id: site-to-site-vpn-how-it-works
title: How a site-to-site VPN works
nav_title: How it works
description: VPN gateways, customer gateways and VPN connections, how routes decide which subnets use a tunnel, and what happens to a tunnel when its gateway moves.
page_type: concept
parent: site-to-site-vpn
nav_order: 10
tags: [networking, vpn, vpc]
last_reviewed: 2026-12-01
---

# How a site-to-site VPN works

A site-to-site VPN is three resources and a route. A VPN gateway is the VPC's end, a customer gateway describes your device at the other end, and a VPN connection is the tunnel between them. A route in a subnet's route table then sends traffic for your network into the tunnel.

```mermaid
flowchart LR
  accTitle: Resources of a site-to-site VPN and where they live
  accDescr: A VPC in a region has a VPN gateway in a zone. A customer gateway lives in the region. A VPN connection in the gateway's zone joins the VPN gateway to a customer gateway and holds a Floating IP of the same zone. A route in a route table of the VPC sends a prefix to the VPN gateway.
  subgraph region[Region]
    vpc[VPC] --- rt[Route table]
    cgw[Customer gateway]
    subgraph zone[Zone]
      vgw[VPN gateway]
      conn[VPN connection] --- fip[Floating IP]
    end
  end
  vpc --- vgw
  rt -->|"route: prefix → VPN gateway"| vgw
  conn --> vgw
  conn --> cgw
```

## VPN gateway

A VPN gateway is the VPC's end of its tunnels in one zone, and the target of the routes that send traffic into them. It holds no address of its own: each of its connections ends on a Floating IP of its own.

**A VPC can have several VPN gateways,** up to your organization's quota, in one zone or in several. One gateway can serve every connection of the VPC, to one device or to several; a second gateway is useful to end tunnels in another zone. A remote prefix is still carried by only one connection in the whole VPC, so two gateways don't serve the same network of yours: there is no failover between them.

A gateway's `state` says whether it can carry traffic:

| State | Meaning |
|---|---|
| `PLACING` | The gateway is recorded and waits for the platform to start serving it. Its tunnels carry no traffic yet. |
| `ACTIVE` | The platform serves the gateway and answers on its connections' Floating IPs. |
| `UNPLACEABLE` | The platform can't serve the gateway in its zone right now. It's served again as soon as it can be. |

A new gateway is usually `ACTIVE` within seconds.

## Customer gateway

A customer gateway describes the device at your end: its public IPv4 address, its WireGuard public key, or both. It lives in a region, and connections in any zone of that region can use it. Neither the address nor the key changes after you create it: a new device, or the same device with a new address or key, is a new customer gateway. Only its display name and tags change.

The address must be a public one. An address in a private, shared, loopback, link-local, documentation, multicast or reserved range is refused, and so is one of the platform's own Floating IP addresses.

**An IPsec connection** needs a customer gateway with an address and without a WireGuard public key.

**A WireGuard connection** needs a customer gateway with a WireGuard public key. The address and the WireGuard port are optional. With both, the gateway starts the tunnel too. Without them, only your device starts it, and it must keep it alive with `PersistentKeepalive`.

## VPN connection

A VPN connection is one tunnel between a VPN gateway and a customer gateway of the same project and region. It lives in the VPN gateway's zone. Its `type`, `IPSEC` or `WIREGUARD`, its two gateways and its Floating IP never change.

**Floating IP**  
The connection's public address, which your device connects to. You allocate it first, in the gateway's zone, and name it when you create the connection. It has to be unassociated, and no NAT gateway or other VPN connection may hold it: every connection has an address of its own, so two connections to the same device, even of the same gateway, both work. While the connection holds the Floating IP, the address can't be associated with a network interface, used by a NAT gateway or released. Deleting the connection keeps the Floating IP allocated, so a new connection on the same address needs no change to your device's peer address.

**Remote prefixes**  
The IPv4 prefixes behind your device that the tunnel carries traffic to, 1 to 20 of them, such as `192.168.0.0/16`. A prefix may not be the default route or either half of it (`0.0.0.0/1` or the upper `/1`), which the VPC's internet routing holds, overlap the VPC's IPv4 range, overlap another prefix of the same connection, or overlap a prefix of another connection of any VPN gateway of the VPC. You can change them at any time; see [Add or change remote prefixes](change-remote-prefixes.md).


**Keys**  
The platform generates the connection's keys. Both types authenticate with a preshared key, and a WireGuard connection also gets a key pair for the gateway's side. The preshared key is shown once, in the response that creates the connection, and never again. If you lose it, rotate the key to get a new one; see [Rotate a VPN connection's key](rotate-key.md). The gateway side's WireGuard public key is not secret and can be read at any time.

**IPsec profile**  
The fixed set of algorithms an IPsec connection uses: `MODERN` by default, or `COMPATIBLE` for older devices. See [IPsec profiles](reference.md#ipsec-profiles).

**Tunnel state**  
`tunnelState` is `UP` while the tunnel is established and `DOWN` otherwise, and `lastHandshakeTime` is when the last handshake succeeded. A WireGuard tunnel is `UP` while its last handshake is less than 3 minutes old; WireGuard renews it about every 2 minutes while traffic or keepalives flow, so keep `PersistentKeepalive` set. An IPsec tunnel is `UP` while an IPsec SA (CHILD SA) of the connection is installed, and its `lastHandshakeTime` is when its IKE SA was last established, also by a rekey, about every 8 hours. A change shows within about a minute. A new connection is `DOWN` until your device is configured and the first handshake succeeds, and every connection is `DOWN` while its VPN gateway isn't `ACTIVE`. `lastHandshakeTime` keeps the last handshake after the tunnel goes down.

## Which subnets use a tunnel

A subnet sends traffic into a tunnel only when its own route table has a route that sends the destination to the VPN gateway. Add a route for each remote prefix to the route table of every subnet that should reach your network:

| Destination | Target |
|---|---|
| `192.168.0.0/16` | The VPN gateway of the connection that carries `192.168.0.0/16` |

A route to a VPN gateway takes any IPv4 prefix except the default route, as long as it doesn't overlap the VPC's own IPv4 range. It doesn't give the subnet internet access. For how to add routes, see [Route tables](../internet-access/route-tables.md#change-routes).


The route decides traffic in both directions:

- **From the VPC:** an instance's packet enters the tunnel only when the instance's subnet's table routes its destination to the gateway. A subnet without that route has no path to your network.
- **From your network:** a new connection out of the tunnel reaches only a subnet whose table routes the sender's prefix to the gateway. Replies to connections the VPC opened come back, because the same route covers them; removing the route stops those connections too.
- **Sender addresses:** a packet out of a tunnel is accepted only when its source is in one of that connection's remote prefixes. Your device can't send from the VPC's addresses or from addresses it doesn't own.

Security groups and network ACLs apply to tunnel traffic as to any other traffic: allow your network's prefixes in the rules of the instances it should reach. See [Traffic control](../traffic-control/index.md).

A route to a prefix that no connection carries leads nowhere: its traffic is dropped. A connection's prefixes without a route are reachable from no subnet.

## Your device's side

Your device needs a route to the VPC's IPv4 range through the tunnel, and its firewall must allow the tunnel's packets from the connection's Floating IP:

- IPsec: UDP 500 and UDP 4500. ESP is always carried in UDP 4500, so protocol 50 isn't needed.
- WireGuard: UDP from the connection's `wireguardEndpoint`, port 51820 on the connection's Floating IP.

The settings your device needs are in the [Site-to-site VPN reference](reference.md).

## When the gateway moves

A VPN gateway runs on one platform host at a time. If that host fails or is taken out of service, the platform moves the gateway to another host in its zone. The gateway's connections, their Floating IPs and keys, and its routes stay as they are, but each tunnel is set up again from scratch:

1. The gateway's old host stops answering. The platform moves the gateway once that host's hold on it runs out, about 30 seconds later.
2. The new host takes over the connections' Floating IPs and starts the tunnels, usually within a few seconds.
3. Each tunnel is up again after its next successful handshake:
   - **IPsec:** usually within a few seconds of the move, because the gateway starts the tunnel itself.
   - **WireGuard, when the customer gateway has an `ipAddress` and a `wireguardPort`:** usually within a few seconds of the move, because the gateway starts the tunnel itself.
   - **WireGuard otherwise:** when your device starts a new handshake, because the gateway doesn't know your device's address and port until it hears from it. Your device starts one about 15 seconds after it sends traffic that gets no answer, and otherwise at its next key renewal, at most about 2 minutes later. Keepalives alone don't make it start one sooner.

While the tunnel is down, packets through it are lost. TCP connections usually survive, because both ends retransmit. Your device has to accept a new handshake from the connection's address at any time: keep IPsec dead peer detection on, and for WireGuard keep `PersistentKeepalive` set, so the tunnel comes back without you.

## Related

- [MTU in a tunnel](mtu.md)
- [Site-to-site VPN reference](reference.md)
- [Troubleshoot site-to-site VPN](troubleshooting.md)
