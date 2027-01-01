---
id: site-to-site-vpn-connect-ipsec
title: Connect an office over IPsec
nav_title: Connect over IPsec
description: Create a VPN gateway, a customer gateway and an IPsec VPN connection with the CLI or the REST API, configure your device, and route a subnet's traffic through the tunnel.
page_type: task
parent: site-to-site-vpn
nav_order: 30
tags: [networking, vpn, cli, api]
last_reviewed: 2027-01-01
---

# Connect an office over IPsec

Connect a VPC to your office's router or firewall over an IPsec (IKEv2) tunnel. At the end, instances in the subnets you choose reach your office network by its private addresses, and the office reaches them.

The examples use an office network of `192.168.0.0/16`. Replace `<project-id>`, `<region>` and `<zone>` with your own; the VPN gateway, the connection and its Floating IP are in one zone, and the customer gateway is in that zone's region.

## Before you begin

- A VPC, and the subnets that should reach your office, each associated with a route table you can change. See [Create a VPC and subnets](../vpcs/create.md) and [Route tables](../internet-access/route-tables.md).
- An office network whose prefixes don't overlap the VPC's IPv4 range.
- A router or firewall that supports IKEv2 with a preshared key, with a public IPv4 address that doesn't change.
- The `origin` CLI, logged in, with a default project, zone and region. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region). The REST examples use it for the access token.
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).
- A payment method on your organization. See [Add a payment method](../../platform/billing/payment-method.md).

## Create the VPN gateway

If the VPC already has a VPN gateway in the zone, you can use it and skip to the next section: one gateway serves any number of IPsec and WireGuard connections.

1. Create the VPN gateway in the VPC, and note its id:

   ```sh
   origin network create-vpn-gateway --vpc <vpc-id> --tag origin:name=office-vpn
   ```

   With the REST API:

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

   The response is an operation. Once `done` is `true`, its `response` is the gateway; its `name` ends with its id.

2. Read the gateway until its `state` is `ACTIVE`:

   ```sh
   origin network get-vpn-gateway --vpn-gateway <vpn-gateway-id>
   ```

   With the REST API:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

## Allocate the connection's address

Allocate a Floating IP in the gateway's zone, and note its id and `address`. It becomes the tunnel's public address, the one your device connects to:

```sh
origin network create-floating-ip --tag origin:name=office-vpn
```

Leave it unassociated. It stays yours if you delete the connection later, so a new connection can reuse it without a change on your device.

## Describe your device

Create a customer gateway with your device's public IPv4 address, and note its id:

```sh
origin network create-customer-gateway --ip-address <office-public-ip> \
  --display-name office-router
```

With the REST API:

```sh
curl -sS -X POST \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/customerGateways" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"ipAddress": "<office-public-ip>", "displayName": "office-router"}'
```

For IPsec, give no WireGuard public key: a connection of type `IPSEC` is refused for a customer gateway that has one.

## Create the VPN connection

1. Create the connection with your office's prefixes. It uses the profile `MODERN`. If your device doesn't support that, add `--ipsec-profile COMPATIBLE`, or `"ipsecProfile": "COMPATIBLE"` with the REST API; see [IPsec profiles](reference.md#ipsec-profiles).

   ```sh
   origin network create-vpn-connection --type IPSEC \
     --vpn-gateway <vpn-gateway-id> --customer-gateway <customer-gateway-id> \
     --floating-ip <floating-ip-id> --remote-prefix 192.168.0.0/16 \
     --tag origin:name=office
   ```

   For several prefixes, repeat `--remote-prefix`.

   With the REST API:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "vpnGateway": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>",
       "customerGateway": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/customerGateways/<customer-gateway-id>",
       "floatingIp": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/floatingIps/<floating-ip-id>",
       "type": "IPSEC",
       "remotePrefixes": ["192.168.0.0/16"],
       "tags": {"origin:name": "office"}
     }'
   ```

   The request is refused if the Floating IP is in another zone, is associated, or is held by a NAT gateway or another VPN connection.

2. Copy `preSharedKey` from the command's output, or `response.preSharedKey` from the REST response, and store it safely, for example in your password manager or straight in your device's configuration.

   > **Important:** The preshared key is shown this once only. A later read of the connection or of the operation, and a repeat of the request with the same request id, don't show it. If you lose it, [rotate the key](rotate-key.md).

## Configure your device

Print the addresses, identities and proposals of this connection for your device:

```sh
origin network render-vpn-connection-config --vpn-connection <vpn-connection-id> \
  --device generic-ipsec
```

The output is a list of parameters, not a file for a particular device. It has the placeholder `<PRESHARED_KEY>` where the preshared key goes. The traffic selectors it lists, your networks and the VPC's range, are for a policy-based device; see [Narrow traffic selectors](reference.md#narrow-traffic-selectors).

Configure an IKEv2 connection on your device with these values, which include the settings the command doesn't print. The [reference](reference.md#ipsec-settings) lists every setting.

| Setting | Value |
|---|---|
| Remote peer | The connection's Floating IP address |
| Authentication | Preshared key: the `preSharedKey` shown when you created the connection |
| Local identity (your device's IKE ID) | Its public IPv4 address, the customer gateway's `ipAddress`. Behind NAT, set it explicitly: the default, the device's own address, isn't accepted |
| Remote identity | The connection's Floating IP address |
| IKE version | IKEv2 |
| IKE and ESP proposals | The connection's profile; see [IPsec profiles](reference.md#ipsec-profiles) |
| Mode | Route-based (a tunnel or VTI interface), traffic selectors `0.0.0.0/0` on both sides |
| NAT traversal | ESP in UDP 4500 |
| Dead peer detection | On |
| Initiation | Start the tunnel on its own (auto-start), not only on traffic |
| Anti-replay window | 1024 packets, or the largest your device supports; see [Replay window](reference.md#replay-window) |
| Tunnel interface MTU | 1400; see [MTU in a tunnel](mtu.md) |
| Route | The VPC's IPv4 range through the tunnel interface |

Allow UDP 500 and UDP 4500 from the connection's Floating IP on your device's firewall. If your device is behind another router that translates its address, that router has to forward UDP 500 and 4500 from that address to it, so the gateway can start the tunnel too.

## Route subnets through the tunnel

1. Add a route for each remote prefix to the route table of each subnet that should reach your office:

   ```sh
   origin network create-route --route-table <route-table-id> \
     --destination 192.168.0.0/16 --vpn-gateway <vpn-gateway-id>
   ```

   If the VPN gateway isn't in your default zone, give `--vpn-gateway` its full name.

   With the REST API:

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

   Subnets whose table has no such route don't use the tunnel; see [Which subnets use a tunnel](how-it-works.md#which-subnets-use-a-tunnel).

2. Allow your office's prefixes in the security groups of the instances the office should reach, for the ports it uses. For example, for SSH:

   ```sh
   origin network create-security-group-rule --security-group <security-group-id> \
     --direction INGRESS --protocol TCP --first-port 22 \
     --cidr-block 192.168.0.0/16 --description "SSH from the office"
   ```

## Verify the connection

1. Read the connection until its `tunnelState` is `UP`:

   ```sh
   origin network get-vpn-connection --vpn-connection <vpn-connection-id>
   ```

   With the REST API:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

   `tunnelState` is `UP` once an IPsec SA is installed, and `lastHandshakeTime` shows when the IKE SA was last established.

2. From a machine in your office, connect to an instance's private address, for example with `ssh` or `ping` if the security group allows ICMP.

If the tunnel stays `DOWN`, see [Troubleshoot site-to-site VPN](troubleshooting.md#the-tunnel-stays-down).

## Related

- [How a site-to-site VPN works](how-it-works.md)
- [Connect an office over WireGuard](connect-wireguard.md)
- [Site-to-site VPN reference](reference.md)
