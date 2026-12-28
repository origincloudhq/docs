---
id: site-to-site-vpn-reference
title: Site-to-site VPN reference
nav_title: Reference
description: The IPsec profiles' exact proposals and lifetimes, the WireGuard settings, the REST resources and fields, and the limits and quotas of site-to-site VPN.
page_type: reference
parent: site-to-site-vpn
nav_order: 80
tags: [networking, vpn, reference, api, quotas]
last_reviewed: 2026-12-01
---

# Site-to-site VPN reference

The settings your device needs, the REST resources and their fields, and the limits. For how the parts fit together, see [How a site-to-site VPN works](how-it-works.md).

## IPsec profiles

An IPsec connection uses one fixed profile, set in its `ipsecProfile`. The gateway offers and accepts only that profile's proposals; configure your device with exactly these.

| Profile | IKE proposal | ESP proposal | Use for |
|---|---|---|---|
| `MODERN` (default) | `aes256gcm16-prfsha384-ecp384`: AES-256-GCM with a 16-byte ICV, PRF HMAC-SHA-384, DH group 20 (ECP-384) | `aes256gcm16-ecp384`: AES-256-GCM with a 16-byte ICV, PFS with DH group 20 | Devices that support AES-GCM and elliptic-curve groups |
| `COMPATIBLE` | `aes256-sha256-modp2048`: AES-256-CBC, HMAC-SHA-256, DH group 14 (MODP-2048) | `aes256-sha256-modp2048`: AES-256-CBC, HMAC-SHA-256-128, PFS with DH group 14 | Older devices that don't support `MODERN` |

The proposals are written in the common `cipher-integrity-group` notation; your device may list the same algorithms under other names.

## IPsec settings

| Setting | Value |
|---|---|
| IKE version | IKEv2 only |
| Authentication | Preshared key, the connection's `preSharedKey` (44 characters of base64; use it as the text it is) |
| Identities | IP addresses. Your device: its public address, the customer gateway's `ipAddress`, also when the device is behind NAT. The gateway: the connection's Floating IP address |
| Mode | Route-based tunnel. Traffic selectors `0.0.0.0/0` on both sides. When your device proposes narrower selectors, the gateway narrows its own to them; when the gateway initiates, it proposes `0.0.0.0/0`, so a device that accepts only its own narrower selectors has to initiate. See [Narrow traffic selectors](#narrow-traffic-selectors) |
| Encapsulation | ESP always in UDP 4500, also without NAT |
| Ports | UDP 500 and UDP 4500 on the connection's Floating IP |
| IKE SA lifetime | 8 hours |
| CHILD SA (ESP) lifetime | 1 hour |
| Reauthentication | Off; rekeying only |
| Dead peer detection | Every 30 seconds; the gateway restarts the tunnel when your device stops answering |
| Who initiates | Both sides. The gateway keeps trying while your device is unreachable |
| ESP replay window | The gateway's: 1024 packets. Set your device's anti-replay window to 1024 packets, or the largest it supports; see [Replay window](#replay-window) |
| Tunnel MTU | 1400; see [MTU in a tunnel](mtu.md) |

Checked against strongSwan 5.9 and libreswan 4.10 as the far end, with both profiles, either side initiating, rekeys under traffic, and a device behind NAT.

### Replay window

Your device drops an ESP packet that arrives older than its anti-replay window, as if it were a replayed one. The gateway encrypts on several processor cores at once, so under load its packets can reach your device somewhat out of order. A window of 32 packets, a common default (strongSwan's), dropped packets of a large transfer in our measurements; 1024 dropped none. Set 1024 if your device allows it. Smaller windows still work, but can lose some packets under load, which TCP retransmits.

### Narrow traffic selectors

The tunnel is route-based: what crosses it is decided by the routes on both sides, not by the IPsec policy. A policy-based device, one that configures your network and the VPC's range as its local and remote selectors, also works:

- **When your device initiates,** the gateway accepts its selectors.
- **When the gateway initiates,** it proposes `0.0.0.0/0`. A device that narrows answers with its own selectors; one that doesn't (libreswan without `narrowing=yes`, for example) refuses, and the tunnel comes up only once your device initiates.

So keep a policy-based device initiating (for example `auto=start`, or "connect on startup"), or give it `0.0.0.0/0` on both sides.

## WireGuard settings

| Setting | Value |
|---|---|
| Your peer's `PublicKey` | The connection's `wireguardPublicKey` |
| Your peer's `PresharedKey` | The connection's `preSharedKey`, from the response that created the connection or rotated its key |
| Your peer's `Endpoint` | The connection's `wireguardEndpoint`: the connection's Floating IP and UDP port 51820 |
| Your peer's `AllowedIPs` | The VPC's IPv4 range |
| Your peer's `ListenPort` | The customer gateway's `wireguardPort`, when you set one |
| Your peer's `PersistentKeepalive` | 25 seconds |
| Who initiates | Both sides when the customer gateway has a `wireguardPort` (which needs an `ipAddress`); otherwise only your peer. Keep `PersistentKeepalive` set either way, so the tunnel stays open through NAT and comes back after the gateway moves |
| Tunnel MTU | 1400; see [MTU in a tunnel](mtu.md) |

The gateway side's keys are generated by the platform. Its private key never leaves the platform. Your peer's private key never reaches it: the customer gateway holds only its public key.

## REST resources

All three resources are at `https://network.origincloudapis.eu`, in the preview API `v1beta1`. For the conventions every collection follows, see [Network reference](../reference/index.md#rest-api).

| Resource | Collection | Lives in |
|---|---|---|
| VPN gateway | `/v1beta1/projects/<project-id>/zones/<zone>/vpnGateways` | A zone |
| Customer gateway | `/v1beta1/projects/<project-id>/regions/<region>/customerGateways` | A region |
| VPN connection | `/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections` | Its VPN gateway's zone |

`POST <connection name>:rotateKey` rotates a connection's key. A route to a VPN gateway is a route of a route table, with `vpnGateway` as its target.

### VPN gateway fields

| Field | Set by | Description |
|---|---|---|
| `vpc` | You, at create | Full name of the VPC the gateway serves, in the zone's region. A VPC can have several. |
| `state` | Platform | `PLACING`, `ACTIVE` or `UNPLACEABLE`. See [VPN gateway](how-it-works.md#vpn-gateway). |
| `tags` | You | At most 50. Changeable. |

### Customer gateway fields

| Field | Set by | Description |
|---|---|---|
| `ipAddress` | You, at create | The device's public IPv4 address. Needed for IPsec, optional for WireGuard. |
| `wireguardPublicKey` | You, at create | The device's WireGuard public key, 44 characters of base64. Needed for WireGuard, refused by an IPsec connection. |
| `wireguardPort` | You, at create | The UDP port the device's WireGuard listens on, its `ListenPort`: 1 to 65535. Only with `wireguardPublicKey` and `ipAddress`; with it, the gateway starts the tunnel too. `0` or absent: not set. |
| `displayName` | You | At most 63 characters. Changeable. |
| `tags` | You | At most 50. Changeable. |

At least one of `ipAddress` and `wireguardPublicKey` is set. None of `ipAddress`, `wireguardPublicKey` and `wireguardPort` can change: for a device with a new address, key or port, create a new customer gateway.

### VPN connection fields

| Field | Set by | Description |
|---|---|---|
| `vpnGateway` | You, at create | Full name of the VPN gateway. |
| `customerGateway` | You, at create | Full name of the customer gateway, in the gateway's region. |
| `floatingIp` | You, at create | Full name of the Floating IP the tunnel ends on, its public address: of the same project, in the gateway's zone, unassociated, and held by no NAT gateway or other VPN connection. Stays allocated when the connection is deleted. |
| `type` | You, at create | `IPSEC` or `WIREGUARD`. |
| `remotePrefixes` | You | 1 to 20 IPv4 prefixes behind your device. Changeable. |
| `ipsecProfile` | You | `MODERN` or `COMPATIBLE`, IPsec only. Changeable. |
| `preSharedKey` | Platform | Shown only in the response that created the connection or rotated its key; empty everywhere else. |
| `wireguardPublicKey` | Platform | The gateway side's public key, WireGuard only. Changes when the key is rotated. |
| `wireguardEndpoint` | Platform | `<address>:51820`, the connection's Floating IP address and port, which your peer connects to. WireGuard only. |
| `tunnelState` | Platform | `UP` or `DOWN`. A WireGuard tunnel is `UP` while its last handshake is less than 3 minutes old; an IPsec tunnel while an IPsec SA (CHILD SA) is installed. |
| `lastHandshakeTime` | Platform | When the last handshake succeeded; not set before the first. For IPsec, when the IKE SA was last established or rekeyed. |
| `tags` | You | At most 50. Changeable. |

## Limits

| Limit | Value |
|---|---|
| VPN gateways per VPC | Several, up to the VPN gateway quota |
| Floating IPs per connection | 1, held by no other connection or NAT gateway |
| Remote prefixes per connection | 1 to 20, IPv4 only |
| Remote prefixes | Not the default route `0.0.0.0/0`, nor either half of it, `0.0.0.0/1` and the upper `/1`, which the VPC's internet routing holds; no overlap with the VPC's IPv4 range, with each other, or with a prefix of another connection of any VPN gateway of the VPC |
| Route destinations to a VPN gateway | Any IPv4 prefix except the default route, not overlapping the VPC's IPv4 range |
| Tunnel MTU | 1400 bytes; TCP MSS clamped to 1360 |
| Traffic inside a tunnel | IPv4 only |
| Routing | Static: the connection's remote prefixes and your routes. No BGP. |


## Quotas

| Quota | Default per organization | Checked when you |
|---|---|---|
| VPN gateways | 10 | Create a VPN gateway |
| Customer gateways | 50 | Create a customer gateway |
| VPN connections | 50 | Create a VPN connection |

The quotas apply per organization and can be limited per project. A refusal names the quota, the usage and the limit. See [Limits](../../platform/reference/limits.md#network).

## Related

- [Connect an office over IPsec](connect-ipsec.md)
- [Connect an office over WireGuard](connect-wireguard.md)
- [Troubleshoot site-to-site VPN](troubleshooting.md)
