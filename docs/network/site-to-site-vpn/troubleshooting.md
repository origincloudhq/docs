---
id: site-to-site-vpn-troubleshooting
title: Troubleshoot site-to-site VPN
nav_title: Troubleshooting
description: Fix a tunnel that stays DOWN, a tunnel that is UP but carries no traffic, large packets that stall, and refused VPN requests.
page_type: troubleshooting
parent: site-to-site-vpn
nav_order: 90
tags: [networking, vpn, troubleshooting]
last_reviewed: 2026-12-01
---

# Troubleshoot site-to-site VPN

## The tunnel stays DOWN

**Symptom:** The VPN connection's `tunnelState` stays `DOWN`, and `lastHandshakeTime` isn't set or doesn't move.

**Cause:** The two ends never complete a handshake. Most often the keys or algorithms don't match, or a firewall drops the tunnel's packets.

**Resolution:**

1. Read the VPN gateway and check that its `state` is `ACTIVE`. While it's `PLACING` or `UNPLACEABLE`, no tunnel can come up; wait, and see [VPN gateway](how-it-works.md#vpn-gateway).
2. Check that your device connects to the connection's Floating IP address, and for WireGuard to the connection's exact `wireguardEndpoint`, port included. Each connection has its own address: a device with several connections uses a different one for each.
3. Check that your device uses the preshared key from the latest create or rotate response. If you aren't sure, [rotate the key](rotate-key.md) and configure the new one.
4. For IPsec, check that your device proposes exactly the connection's profile, with IKEv2 and UDP encapsulation; see [IPsec profiles](reference.md#ipsec-profiles). Your device's log usually names a proposal mismatch (`NO_PROPOSAL_CHOSEN`) or a failed authentication (`AUTHENTICATION_FAILED`).
   - A failed authentication with the right key usually means the identities don't match: your device has to identify itself by the customer gateway's `ipAddress`, and expect the connection's Floating IP address. A device behind NAT identifies itself by its private address unless you set its identity.
   - An IKE SA that comes up without an IPsec SA (`TS_UNACCEPTABLE` in your device's log) means your device refuses the gateway's `0.0.0.0/0` selectors. Let it initiate, or configure `0.0.0.0/0`; see [Narrow traffic selectors](reference.md#narrow-traffic-selectors).
5. For WireGuard, check that your peer's `PublicKey` is the connection's current `wireguardPublicKey`, and that the customer gateway's `wireguardPublicKey` is the public key of your peer's private key. A customer gateway's key can't change: for a new peer key, create a new customer gateway and connection.
6. Check that your device's firewall, and any firewall in front of it, allows UDP 500 and 4500 (IPsec) or the endpoint's UDP port (WireGuard) to and from the connection's Floating IP address.
7. For WireGuard, check who starts the tunnel. The gateway starts it too only when the customer gateway has an `ipAddress` and a `wireguardPort`, and then the port must be your peer's `ListenPort`, open to UDP from the connection's Floating IP address. Otherwise only your device starts it: bring its interface up and keep `PersistentKeepalive` set.

## The tunnel is UP but no traffic passes

**Symptom:** `tunnelState` is `UP`, but instances and machines in your network can't reach each other.

**Cause:** Something besides the tunnel refuses the traffic: a missing route on either side, a security group or network ACL, or a source address the tunnel doesn't accept.

**Resolution:**

1. Check the route table of the instance's subnet: it needs a route whose destination covers your network's address and whose target is the VPN gateway. A subnet without it can neither send into the tunnel nor accept new connections from it. See [Which subnets use a tunnel](how-it-works.md#which-subnets-use-a-tunnel).
2. Check that the address is inside one of the connection's `remotePrefixes`. A route to a prefix no connection carries drops its traffic. See [Add or change remote prefixes](change-remote-prefixes.md).
3. Check that the instance's security groups allow your network's prefixes, and that the subnet's network ACL allows them in both directions. See [Traffic control](../traffic-control/index.md).
4. Check that your network routes the VPC's IPv4 range through your device, and that your device's firewall forwards between the tunnel and your network.
5. Check the source address your device sends with. Packets from an address outside the connection's remote prefixes are dropped, for example when your device sends from its own public address or from a network you didn't list. Add that network to the remote prefixes, or have your device send from an address inside them.

## Large packets stall in the tunnel

**Symptom:** Small requests work, but large transfers, pages or file copies hang. `ping` works with small packets but not with `ping -s 1400 -M do`.

**Cause:** A tunnel carries packets of at most 1400 bytes. TCP adjusts by itself, so this usually affects traffic that isn't TCP, or a path that drops the ICMP messages that report the smaller size. See [MTU in a tunnel](mtu.md).

**Resolution:**

1. Set your device's tunnel interface MTU to 1400, and clamp TCP MSS to 1360 on it if your device supports it.
2. Allow ICMP "fragmentation needed" (type 3, code 4) between your network and the VPC, in your firewalls and in the instances' security groups.
3. For an application that sends large UDP packets with the "don't fragment" bit, set its packet size to 1400 bytes or less.

## Creating a VPN resource is refused

**Symptom:** A create request fails with [`BAD_REQUEST`](../../platform/reference/errors.md#bad_request) or [`CONFLICT`](../../platform/reference/errors.md#conflict).

**Cause and resolution,** by what the message names:

- **The Floating IP** (the message names `floating_ip_id`): it's in another zone than the VPN gateway, associated with a network interface, the address of a NAT gateway, or the address of another VPN connection already. Allocate a new Floating IP in the gateway's zone for the connection, or free this one first.
- **The customer gateway's address:** the address is private, reserved or one of the platform's own addresses. Use your device's public IPv4 address.
- **The customer gateway doesn't suit the type:** an IPsec connection needs a customer gateway with an `ipAddress` and no WireGuard public key; a WireGuard connection needs one with a `wireguardPublicKey`.
- **Remote prefixes:** a prefix is IPv6, the default route or a half of it (`0.0.0.0/1` or the upper `/1`), has bits set past its length, or overlaps the VPC's range, another prefix of the list or a prefix of another connection of any VPN gateway of the VPC; the message names that connection. Correct the list; see [VPN connection](how-it-works.md#vpn-connection).
- **A quota:** see [Quotas](reference.md#quotas).


## Deleting a VPN resource is refused

**Symptom:** Deleting a VPN gateway or a customer gateway fails with [`CONFLICT`](../../platform/reference/errors.md#conflict), naming what still uses it.

**Cause:** A VPN connection or a route still names the VPN gateway, or a VPN connection still names the customer gateway.

**Resolution:** Delete those first, in the order in [Delete a site-to-site VPN](delete.md).

## Related

- [How a site-to-site VPN works](how-it-works.md)
- [Troubleshoot Network](../troubleshooting/index.md)
