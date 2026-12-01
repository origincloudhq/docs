---
id: site-to-site-vpn-connect-wireguard
title: Connect an office over WireGuard
nav_title: Connect over WireGuard
description: Create a VPN gateway, a customer gateway and a WireGuard VPN connection with the REST API, configure your peer, and route a subnet's traffic through it.
page_type: task
parent: site-to-site-vpn
nav_order: 40
tags: [networking, vpn, api]
last_reviewed: 2026-12-01
---

# Connect an office over WireGuard

Connect a VPC to a Linux host, router or other WireGuard peer in your office. At the end, instances in the subnets you choose reach your office network by its private addresses, and the office reaches them.

The examples use an office network of `192.168.0.0/16` and a VPC with the IPv4 range `172.16.0.0/16`. Replace `<project-id>`, `<region>` and `<zone>` with your own.

## Before you begin

- A VPC, and the subnets that should reach your office, each associated with a route table you can change. See [Create a VPC and subnets](../vpcs/create.md) and [Route tables](../internet-access/route-tables.md).
- An office network whose prefixes don't overlap the VPC's IPv4 range.
- A WireGuard peer in your office that routes for its network, with `wg` installed to make its key pair. A public IPv4 address is optional.
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).
- A payment method on your organization. See [Add a payment method](../../platform/billing/payment-method.md).

## Create the VPN gateway

If the VPC already has a VPN gateway in the zone, you can use it and skip to the next section: one gateway serves any number of IPsec and WireGuard connections.

1. Create the VPN gateway in the VPC:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnGateways" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "vpc": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/vpcs/<vpc-id>",
       "tags": {"origin:name": "office-vpn"}
     }'
   ```

   Once the operation's `done` is `true`, its `response` is the gateway; note its `name`. Read the gateway until its `state` is `ACTIVE`.

## Allocate the connection's address

Allocate a Floating IP in the gateway's zone, and note its `name`. It becomes the tunnel's public address, the one your peer connects to:

```sh
origin network create-floating-ip --tag origin:name=office-vpn
```

Leave it unassociated. It stays yours if you delete the connection later, so a new connection can reuse it without a change on your peer.

## Describe your peer

1. On your peer, make its key pair. Keep the private key on the peer; only the public key goes to Origin Cloud.

   ```sh
   umask 077
   wg genkey > office.key
   wg pubkey < office.key > office.pub
   ```

2. Create a customer gateway with the peer's public key, and note its `name`. If the peer has a public IPv4 address that doesn't change, add it as `ipAddress`, and the UDP port your peer listens on as `wireguardPort` (its `ListenPort`, 51820 in this example). With both, the gateway starts the tunnel too, so it comes back within seconds after the gateway moves. Without them, only your peer starts it.

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/customerGateways" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d "{\"wireguardPublicKey\": \"$(cat office.pub)\", \"ipAddress\": \"<peer-public-address>\", \"wireguardPort\": 51820, \"displayName\": \"office-peer\"}"
   ```

   For a peer behind NAT or without a fixed address, leave out `ipAddress` and `wireguardPort`.

## Create the VPN connection

1. Create the connection with your office's prefixes:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "vpnGateway": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>",
       "customerGateway": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/customerGateways/<customer-gateway-id>",
       "floatingIp": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/floatingIps/<floating-ip-id>",
       "type": "WIREGUARD",
       "remotePrefixes": ["192.168.0.0/16"],
       "tags": {"origin:name": "office"}
     }'
   ```

2. From this response's `response`, copy three values:

   - `preSharedKey`: the preshared key, which you store on your peer;
   - `wireguardPublicKey`: the gateway side's public key, your peer's `PublicKey`;
   - `wireguardEndpoint`: the connection's Floating IP address and port 51820, your peer's `Endpoint`.

   > **Important:** The preshared key is shown in this response only. A later read of the connection or of the operation, and a repeat of the request with the same `requestId`, don't show it. If you lose it, [rotate the key](rotate-key.md). The public key and the endpoint can be read from the connection at any time.

## Configure your peer

1. Save the preshared key to a file only root can read, such as `/etc/wireguard/office.psk`.

2. Add an interface for the tunnel. This example is a `wg-quick` configuration, `/etc/wireguard/wg-office.conf`, with illustrative values:

   ```ini
   [Interface]
   PrivateKey = <contents of office.key>
   ListenPort = 51820
   MTU = 1400

   [Peer]
   PublicKey = <wireguardPublicKey>
   PresharedKey = <contents of office.psk>
   Endpoint = <wireguardEndpoint>
   AllowedIPs = 172.16.0.0/16
   PersistentKeepalive = 25
   ```

   `ListenPort` is the customer gateway's `wireguardPort`; without one, leave it out and WireGuard picks a port. `AllowedIPs` is the VPC's IPv4 range: `wg-quick` routes it through the tunnel. Keep `PersistentKeepalive`, so the tunnel comes back by itself after the gateway moves (see [When the gateway moves](how-it-works.md#when-the-gateway-moves)), and so it stays open through NAT when your peer has no public address.

3. Bring the interface up, and let the peer forward between it and your office network:

   ```sh
   sudo wg-quick up wg-office
   sudo sysctl -w net.ipv4.ip_forward=1
   ```

   Machines in your office need a route to `172.16.0.0/16` through the peer, unless the peer is their default gateway.

## Route subnets through the tunnel

1. Add a route for each remote prefix to the route table of each subnet that should reach your office:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/routeTables/<route-table-id>/routes" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "destination": "192.168.0.0/16",
       "vpnGateway": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>"
     }'
   ```

2. Allow your office's prefixes in the security groups of the instances the office should reach. See [Traffic control](../traffic-control/index.md).

## Verify the connection

1. On your peer, check that a handshake has happened:

   ```sh
   sudo wg show wg-office latest-handshakes
   ```

2. Read the connection and check that its `tunnelState` is `UP`:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

3. From a machine in your office, connect to an instance's private address.

If the tunnel stays `DOWN`, see [Troubleshoot site-to-site VPN](troubleshooting.md#the-tunnel-stays-down).

## Related

- [How a site-to-site VPN works](how-it-works.md)
- [Connect an office over IPsec](connect-ipsec.md)
- [WireGuard settings](reference.md#wireguard-settings)
