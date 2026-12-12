---
id: load-balancing-delete
title: Delete a network load balancer
nav_title: Delete
description: Delete a network load balancer with its listeners, release its Floating IPs, and delete the target groups it used, in the order the platform accepts.
page_type: task
parent: load-balancing
nav_order: 60
tags: [networking, load-balancing, api]
last_reviewed: 2026-12-08
---

# Delete a network load balancer

Delete the network load balancer first, then the target groups its listeners used. Billing for the network load balancer stops when it's deleted; its Floating IPs stay allocated, and billed, until you release them.

## Before you begin

- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).

## Delete the network load balancer

1. If your own domain points at the network load balancer, remove or repoint that record set first, so clients stop resolving it. See [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip).

2. Delete the network load balancer. Its listeners are deleted with it:

   ```sh
   curl -sS -X DELETE \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

   It stops forwarding, and connections through it are cut. Its DNS name stops answering.

3. Release each Floating IP it held if you don't need it any more:

   ```sh
   origin network delete-floating-ip --floating-ip <floating-ip-id> --yes
   ```

   Keep it instead to create a new network load balancer on the same address.

## Delete the target groups

Delete each target group once no listener forwards to it. Its targets go with it, without draining:

```sh
curl -sS -X DELETE \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>" \
  -H "$(origin id token --as-header --raw)"
```

The delete is refused with `FAILED_PRECONDITION` while a listener of any network load balancer forwards to the group.

Your instances aren't affected: deleting a target group or a network load balancer doesn't stop or change them.

## What a deletion blocks

- A subnet can't be deleted while a network load balancer has a zonal part in it.
- A VPC can't be deleted while it has a network load balancer or a target group.
- A Floating IP can't be released, associated or used by a NAT gateway or a VPN connection while a network load balancer holds it.

## Related

- [Delete a VPC](../vpcs/delete.md)
- [Floating IPs](../internet-access/floating-ips.md)
- [Network load balancers](index.md)
