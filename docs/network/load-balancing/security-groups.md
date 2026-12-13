---
id: load-balancing-security-groups
title: Restrict which clients reach a network load balancer
nav_title: Restrict clients
description: Associate security groups with a network load balancer so that only the clients their ingress rules admit reach its listeners.
page_type: task
parent: load-balancing
nav_order: 45
tags: [networking, load-balancing, security, api]
last_reviewed: 2026-12-13
---

# Restrict which clients reach a network load balancer

By default a network load balancer admits every source. Associate one or more security groups with it, and only the clients that an ingress rule of one of them admits reach its listeners. Everything else is dropped before it reaches a target.

## How the rules apply

- **Without an association**, every source is admitted.
- **With one or more**, a connection is admitted when an ingress rule of any associated group allows it. A rule is matched on the client's own address and on the listener's protocol and port, the port clients connect to, not the target's port. A group's peer rules match its members' private addresses, as for an interface.
- **Associations without a single ingress rule** admit no client at all.
- **Egress rules don't apply** to a network load balancer. A group's egress rules matter only on the interfaces that carry it.
- **Health checks aren't affected.** They reach each target directly from `169.254.169.254`, never through the network load balancer.

The rules are checked on every packet. A change of rules or associations reaches the network load balancer within a few seconds. Connections of clients the new rules still admit keep running; a client they no longer admit loses its connections at its next packet.

```mermaid
flowchart LR
  accTitle: The checks a client's connection passes
  accDescr: The network load balancer drops a client that no associated group's ingress rule admits; an admitted client then still needs the target's own security groups to admit it.
  c[Client] --> nlb{Network load balancer:<br/>an associated group's<br/>ingress rule admits it?}
  nlb -- no --> drop[Dropped]
  nlb -- yes --> t{Target's own<br/>security groups<br/>admit it?}
  t -- yes --> target[Target]
  t -- no --> drop2[Dropped]
```

**The targets' own security groups still have to admit the client.** A network load balancer keeps the client's address, so a target's security groups and subnet's network ACL see the client, not the network load balancer. Associating a group with the network load balancer adds a check in front of them; it doesn't replace them. See [What targets must admit](how-it-works.md#what-targets-must-admit).

For an internal network load balancer, the rules match the client's own address also for a client in the network load balancer's own subnet, whose connections reach the target from an address of the network load balancer.

## Before you start

- A security group in the network load balancer's VPC, with the ingress rules you want. A group of another VPC is refused. See [Security groups](../traffic-control/security-groups.md).
- The permission `network.network_load_balancer.update` on the network load balancer. The group needs no permission of its own.

## Associate a security group

1. Add an ingress rule for each listener to the group, from the clients' addresses. For an HTTPS listener on TCP 443, open to one office range:

   ```sh
   origin network create-security-group-rule \
     --security-group <security-group-id> \
     --direction INGRESS --protocol TCP --first-port 443 \
     --cidr-block 203.0.113.0/24
   ```

2. Associate the group with the network load balancer. The association's id is the group's id:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/securityGroupAssociations" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{"securityGroup": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/securityGroups/<security-group-id>"}'
   ```

   The response is an operation. Once it is done, only clients from `203.0.113.0/24` reach TCP 443, and no client reaches any other listener until a rule admits it.

Associating the same group twice is refused with `FAILED_PRECONDITION`. A security group can't be deleted while a network load balancer still holds it: remove the association first.

## List and remove associations

List a network load balancer's associations:

```sh
curl -sS \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/securityGroupAssociations" \
  -H "$(origin id token --as-header --raw)"
```

Remove one by the group's id. Once the last association is gone, every source is admitted again:

```sh
curl -sS -X DELETE \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/securityGroupAssociations/<security-group-id>" \
  -H "$(origin id token --as-header --raw)"
```

Deleting the network load balancer removes its associations.

## Related

- [How a network load balancer works](how-it-works.md)
- [Security groups](../traffic-control/security-groups.md)
- [Network load balancer reference](reference.md#rest-resources)
- [Troubleshoot network load balancers](troubleshooting.md)
