---
id: site-to-site-vpn-mtu
title: MTU in a tunnel
nav_title: MTU and MSS
description: Why a site-to-site VPN tunnel carries packets of at most 1400 bytes, how TCP adjusts to it, and what other traffic needs to stay under it.
page_type: concept
parent: site-to-site-vpn
nav_order: 20
tags: [networking, vpn]
last_reviewed: 2026-12-01
---

# MTU in a tunnel

A tunnel carries packets of at most 1400 bytes, for both IPsec and WireGuard. Encryption adds a header to each packet, and the encrypted packet still has to fit the internet's usual 1500 bytes on the way to your device.

## Why 1400

Each packet in a tunnel is encrypted and sent inside a new UDP packet between the connection's Floating IP and your device. That costs about 60 bytes for WireGuard and about 65 bytes for IPsec, whose ESP packets always travel in UDP. A 1400-byte packet leaves as at most about 1465 bytes, which fits a 1500-byte path with room to spare.

Instances in the VPC send packets of up to 1500 bytes, so packets larger than 1400 bytes need one of the mechanisms below.

## TCP

The platform rewrites the maximum segment size (MSS) of TCP connections through a tunnel to 1360 bytes, in both directions. Both ends then send segments that fit, without fragmentation and without depending on ICMP. Most traffic through a tunnel is TCP, and it needs no change on your instances or your device.

## Other traffic

A packet larger than 1400 bytes that isn't TCP is handled by its "don't fragment" (DF) bit:

- **DF set:** the packet is dropped, and the sender gets an ICMP "fragmentation needed" message naming an MTU of 1400. A sender that honors it, as path MTU discovery does, sends smaller packets from then on. A firewall that drops this ICMP message makes such traffic stall.
- **DF not set:** the packet is fragmented before encryption and travels as two packets.

Traffic that sends large UDP packets with DF set and ignores ICMP, such as some VPN-in-VPN or media setups, needs its packet size set to 1400 bytes or less.

## Your device's side

Set the tunnel interface on your device to an MTU of 1400 as well, and clamp the TCP MSS on it to 1360 if your device supports it. Allow ICMP "fragmentation needed" (type 3, code 4) between your network and the VPC, so path MTU discovery works for traffic that isn't TCP.

## Related

- [How a site-to-site VPN works](how-it-works.md)
- [Large packets stall in the tunnel](troubleshooting.md#large-packets-stall-in-the-tunnel)
