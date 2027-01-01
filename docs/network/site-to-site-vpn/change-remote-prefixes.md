---
id: site-to-site-vpn-change-remote-prefixes
title: Add or change remote prefixes
nav_title: Change remote prefixes
description: Change which prefixes behind your device a VPN connection carries, update the routes that send them into the tunnel, and change an IPsec profile.
page_type: task
parent: site-to-site-vpn
nav_order: 50
tags: [networking, vpn, cli, api]
last_reviewed: 2027-01-01
---

# Add or change remote prefixes

A VPN connection's remote prefixes are the networks behind your device that its tunnel carries. Change them when you add a network at your office, or move one. The tunnel stays up while you do.

## Before you begin

- The `origin` CLI, logged in, with a default project, zone and region. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region). The REST examples use it for the access token.
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).
- The new prefixes, each IPv4, none the default route, none overlapping the VPC's IPv4 range, each other, or a prefix of another connection of any VPN gateway of the VPC.


## Change the prefixes

1. Read the connection and note its current `remotePrefixes`:

   ```sh
   origin network get-vpn-connection --vpn-connection <vpn-connection-id>
   ```

   With the REST API:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

2. Send the whole new list. It replaces the old one, so include the prefixes you keep. This example adds `172.31.0.0/16` to `192.168.0.0/16`:

   ```sh
   origin network update-vpn-connection --vpn-connection <vpn-connection-id> \
     --remote-prefix 192.168.0.0/16 --remote-prefix 172.31.0.0/16
   ```

   With the REST API:

   ```sh
   curl -sS -X PATCH \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>?updateMask=remotePrefixes" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{"remotePrefixes": ["192.168.0.0/16", "172.31.0.0/16"]}'
   ```

   A list of more than 20 prefixes, or one that breaks a rule above, is refused with [`BAD_REQUEST`](../../platform/reference/errors.md#bad_request) and changes nothing.

3. For a prefix you added, add a route to the VPN gateway in the route table of each subnet that should reach it:

   ```sh
   origin network create-route --route-table <route-table-id> \
     --destination 172.31.0.0/16 --vpn-gateway <vpn-gateway-id>
   ```

   If the VPN gateway isn't in your default zone, give `--vpn-gateway` its full name.

   With the REST API:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/routeTables/<route-table-id>/routes" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "destination": "172.31.0.0/16",
       "vpnGateway": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>"
     }'
   ```

   For a prefix you removed, delete its routes: they lead nowhere now. List a table's routes, then delete each route to a prefix you removed:

   ```sh
   origin network list-routes --route-table <route-table-id>
   origin network delete-route --route-table <route-table-id> --route <route-id> --yes
   ```

   With the REST API, list them with `GET` on the same `routes` collection, and delete one with `DELETE` on its `name`.

4. Make sure machines in a new network route the VPC's IPv4 range through your device. The tunnel's own configuration on your device doesn't change.

5. From a machine in the new network, connect to an instance's private address.

## Change an IPsec connection's profile

To move an IPsec connection to the other set of algorithms, set its new profile, then change your device to match:

```sh
origin network update-vpn-connection --vpn-connection <vpn-connection-id> \
  --ipsec-profile COMPATIBLE
```

With the REST API:

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>?updateMask=ipsecProfile" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"ipsecProfile": "COMPATIBLE"}'
```

The tunnel is down until both sides use the same profile. A WireGuard connection has no profile; setting one is refused.

## Related

- [VPN connection](how-it-works.md#vpn-connection)
- [Which subnets use a tunnel](how-it-works.md#which-subnets-use-a-tunnel)
- [IPsec profiles](reference.md#ipsec-profiles)
