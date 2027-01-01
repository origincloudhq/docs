---
id: site-to-site-vpn-rotate-key
title: Rotate a VPN connection's key
nav_title: Rotate a key
description: Replace a VPN connection's preshared key, and for WireGuard the gateway's key pair, with new ones, then update your device; the new key is shown once.
page_type: task
parent: site-to-site-vpn
nav_order: 60
tags: [networking, vpn, security, cli, api]
last_reviewed: 2027-01-01
---

# Rotate a VPN connection's key

Rotating a connection's key replaces its preshared key with a newly generated one. On a WireGuard connection, it also replaces the gateway side's key pair, so the connection's `wireguardPublicKey` changes too. Rotate when you lost the preshared key, when someone who knew it shouldn't any more, or on a schedule of your own.

> **Important:** The old key stops working as soon as the rotation is done. The tunnel is down from then until your device uses the new key, so have access to your device ready before you start.

## Before you begin

- The `origin` CLI, logged in, with a default project, zone and region. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region). The REST examples use it for the access token.
- `roles/owner` on the project: rotating needs `network.vpn_connection.rotate_key`, which only Owner holds. See [Roles](../../iam/roles.md#rolesowner).
- Access to your device's configuration.

## Rotate the key

1. Rotate the key. The CLI refuses to without `--yes`, because the old key can't be brought back:

   ```sh
   origin network rotate-vpn-connection-key --vpn-connection <vpn-connection-id> --yes
   ```

   With the REST API:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>:rotateKey" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{}'
   ```

2. Copy `preSharedKey` from the command's output. On a WireGuard connection, also copy `wireguardPublicKey`. In the REST response, both are in `response`.

   The new preshared key is shown this once only, as when the connection was created. A later read of the connection or of the operation doesn't show it, and neither does a repeat of the request with the same request id. If you lose it, rotate again.

3. Update your device:

   - **IPsec:** replace the preshared key of the connection.
   - **WireGuard:** replace the peer's `PresharedKey` and `PublicKey`. With `wg-quick`, edit the configuration and run `sudo wg-quick down wg-office && sudo wg-quick up wg-office`.

4. Read the connection until its `tunnelState` is `UP` and its `lastHandshakeTime` is after the rotation:

   ```sh
   origin network get-vpn-connection --vpn-connection <vpn-connection-id>
   ```

   With the REST API:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/vpnConnections/<vpn-connection-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

A rotation that another rotation of the same connection overtook is refused with [`CONFLICT`](../../platform/reference/errors.md#conflict); read the connection and rotate again if you still need to.

## Related

- [Keys](how-it-works.md#vpn-connection)
- [The tunnel stays DOWN](troubleshooting.md#the-tunnel-stays-down)
