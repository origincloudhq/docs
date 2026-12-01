---
id: site-to-site-vpn-delete
title: Delete a site-to-site VPN
nav_title: Delete
description: Delete a VPN connection and release its address, then the routes to its VPN gateway, the gateway and the customer gateway, in the order the platform accepts.
page_type: task
parent: site-to-site-vpn
nav_order: 70
tags: [networking, vpn, api]
last_reviewed: 2026-12-01
---

# Delete a site-to-site VPN

Delete a site-to-site VPN from the tunnel outward: the connection first, then the routes and the VPN gateway, then the customer gateway. Each delete is refused while something still names the resource, and the refusal lists what.

To stop only one tunnel and keep the others of the gateway, delete just its connection and the routes to its prefixes.

## Before you begin

- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).

## Delete the connection

1. Delete the VPN connection:

   ```sh
   curl -sS -X DELETE \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

   The tunnel stops, and its keys can't be used again. Routes to the VPN gateway stay; traffic they send to the connection's prefixes is dropped from now on.

2. Release the connection's Floating IP if you don't need it any more; it stays allocated, and billed, until you do:

   ```sh
   origin network delete-floating-ip --floating-ip <floating-ip-id> --yes
   ```

   Keep it instead if you'll create a new connection to the same device: on the same address, the device's peer address doesn't change.

## Delete the VPN gateway

1. Delete every route that sends traffic to the gateway, in every route table of the VPC. List a table's routes:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/routeTables/<route-table-id>/routes" \
     -H "$(origin id token --as-header --raw)"
   ```

   Delete each route whose `vpnGateway` is the gateway:

   ```sh
   curl -sS -X DELETE \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/routeTables/<route-table-id>/routes/<route-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

2. Delete the gateway once no connection and no route names it:

   ```sh
   curl -sS -X DELETE \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnGateways/<vpn-gateway-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

   While a connection or a route names it, the delete is refused with [`CONFLICT`](../../platform/reference/errors.md#conflict), and the message lists them.

## Delete the customer gateway

Delete the customer gateway once no connection names it, in any zone:

```sh
curl -sS -X DELETE \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/customerGateways/<customer-gateway-id>" \
  -H "$(origin id token --as-header --raw)"
```

## What else a VPN blocks

A VPN gateway is never deleted with its VPC. Deleting the VPC is refused while it has a VPN gateway, and deleting a project is refused while it has a VPN gateway, a customer gateway or a VPN connection. See [Delete a subnet or VPC](../vpcs/delete.md).

## Related

- [How a site-to-site VPN works](how-it-works.md)
- [Floating IPs](../internet-access/floating-ips.md)
