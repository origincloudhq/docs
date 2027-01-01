---
id: load-balancing-reference
title: Network load balancer reference
nav_title: Reference
description: The REST resources and fields of network load balancers, listeners, target groups and targets, their states, and the limits and quotas that apply.
page_type: reference
parent: load-balancing
nav_order: 80
tags: [networking, load-balancing, reference, api, quotas]
last_reviewed: 2026-12-13
---

# Network load balancer reference

The REST resources and their fields, and the limits. For how the parts fit together, see [How a network load balancer works](how-it-works.md).

## REST resources

All five resources are regional, at `https://network.origincloudapis.eu`, in the preview API `v1beta1`. For the conventions every collection follows, see [Network reference](../reference/index.md#rest-api).

| Resource | Collection |
|---|---|
| Network load balancer | `/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers` |
| Listener | `/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/listeners` |
| Target group | `/v1beta1/projects/<project-id>/regions/<region>/targetGroups` |
| Target | `/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets` |
| Security group association | `/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/securityGroupAssociations` |

Every create, update and delete returns an operation, which is done once the change is recorded. A network load balancer's permissions are `network.network_load_balancer.*`, which cover its listeners and security group associations too (`get` to read an association, `update` to create or delete one); a target group's are `network.target_group.*`, which cover its targets. See [IAM permissions](../../iam/permissions.md#networknetwork_load_balancer).

### Network load balancer fields

| Field | Set by | Description |
|---|---|---|
| `scheme` | You, at create | `INTERNET_FACING` or `INTERNAL`. See [Scheme](how-it-works.md#scheme). |
| `zonalParts` | You, at create | One part per zone, at least one, all in subnets of one VPC. Fixed once created. See [Zonal part fields](#zonal-part-fields). |
| `vpc` | Platform | Full name of the VPC of the parts' subnets. |
| `dnsName` | Platform | `<network-load-balancer-id>.nlb.<region>.origincloud.zone`, which answers with the address of each part that has a healthy target, or of every part while none has one. Empty until published. |
| `state` | Platform | `PROVISIONING`, `ACTIVE`, `DEGRADED` or `FAILED`. See [States](how-it-works.md#states). |
| `createTime`, `creator` | Platform | When and by whom it was created. |
| `tags` | You | At most 50. The only changeable field (`updateMask=tags`). |

### Zonal part fields

| Field | Set by | Description |
|---|---|---|
| `subnet` | You, at create | Full name of a subnet of the same project, in a zone of the network load balancer's region. The part's zone is the subnet's. |
| `floatingIp` | You, at create | Full name of a Floating IP of the same project, in the subnet's zone, unassociated and held by nothing else. Required for `INTERNET_FACING`, refused for `INTERNAL`. Stays allocated when the network load balancer is deleted. |
| `address` | Platform | The part's IPv4 address: its Floating IP's address, or an address of its subnet for an internal part. |
| `state` | Platform | The part's own state. See [States](how-it-works.md#states). |

### Listener fields

| Field | Set by | Description |
|---|---|---|
| `protocol` | You, at create | `TCP` or `UDP`. |
| `port` | You, at create | 1 to 65535. One listener per protocol and port. |
| `targetGroup` | You | Full name of a target group in the network load balancer's VPC, of the listener's protocol. Changeable (`updateMask=targetGroup`). |
| `createTime`, `creator` | Platform | When and by whom it was created. |
| `tags` | You | At most 50. Changeable. |

### Target group fields

| Field | Set by | Description |
|---|---|---|
| `vpc` | You, at create | Full name of a VPC of the same project and region. |
| `protocol` | You, at create | `TCP` or `UDP`. |
| `port` | You | The port every target receives traffic on, 1 to 65535. Changeable. |
| `targetSelector` | You | Required at create. Instance tag keys and values, 1 to 10 pairs, each checked like a tag. An instance of the project that carries every pair, exactly, and has an interface in the VPC is a target. Changeable (`updateMask=targetSelector`) but never empty; changing it needs `network.target_group.update`. See [Choose targets by tags](choose-targets.md). |
| `healthCheck` | You | See [Configure health checks](health-checks.md#settings). A TCP check on the traffic port when left out. Changeable; an update replaces the whole check. |
| `deregistrationDelay` | You | How long a target that left the group keeps its established connections, `0s` to `3600s` in whole seconds. `300s` when left out. Changeable. |
| `createTime`, `creator` | Platform | When and by whom it was created. |
| `tags` | You | At most 50. Changeable. |

### Target fields

| Field | Set by | Description |
|---|---|---|
| `name` | Platform | `projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets/<target-id>`. The id stays as long as the same interface stays a target. |
| `networkInterface` | Platform | Full name of the interface that receives the traffic: the instance's interface in the target group's VPC, its boot interface if it has several. |
| `instance` | Platform | Full name of the instance, `//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/instances/<instance-id>`. |
| `health` | Platform | `state`, `reason` and `observeTime`. See [Read a target's health](health-checks.md#read-a-targets-health). |
| `createTime` | Platform | When the instance became a target. |

Targets are read-only, and every one receives traffic on the target group's `port`. They have no `port`, `tags` or `creator` of their own. `GetTarget` and `ListTargets` are the only target methods; they need `network.target_group.get`. There is no create, update or delete: tag an instance to add a target, and remove the tag to remove it.

### Security group association fields

| Field | Type | Description |
|---|---|---|
| `name` | string | The association's name; its last segment is the security group's id. |
| `securityGroup` | string | Required, immutable. The security group's full name; it must be in the network load balancer's VPC. Its ingress rules decide which clients reach the listeners, matched on the client's address and the listener's protocol and port; its egress rules don't apply. See [Restrict which clients reach a network load balancer](security-groups.md). |

## Limits

| Limit | Value |
|---|---|
| Protocols | TCP and UDP, over IPv4 |
| Zonal parts | At most one per zone; fixed at creation |
| Cross-zone balancing | None: a part's address reaches only its own zone's targets |
| Targets | Instances chosen by tags, each through its interface in the target group's VPC; no IP addresses outside it |
| Weights | None: connections are spread evenly across the hosts with a healthy target, then across their targets |
| TLS | Passed through; terminated on the targets. See [Serve TLS](tls.md) |
| DNS name's TTL | 60 seconds |
| UDP flows | Idle UDP flows end after 30 seconds, or 120 seconds once packets have gone both ways |
| Fragmented UDP | Not delivered, in either direction: keep requests and replies within the path MTU. See [UDP datagram size](how-it-works.md#udp-datagram-size) |
| Leaving the group | A target that leaves stops receiving new connections within about 5 seconds of the change reaching the hosts, a few seconds after the tag changes |
| Health check | TCP or HTTP, from `169.254.169.254`; no UDP or HTTPS check |
| Deregistration delay | 0 to 3600 seconds |

## Quotas

| Quota | Default | Checked when you |
|---|---|---|
| Network load balancers | 10 per organization | Create a network load balancer |
| Listeners per network load balancer | 10 | Add a listener |
| Target groups | 20 per organization | Create a target group |
| Targets per target group | 100 | A matching instance would become a target; beyond the limit it isn't added until there is room |

The quotas can be limited per project. A refusal names the quota and the limit. See [Limits](../../platform/reference/limits.md#network).

## Related

- [Network load balancers](index.md)
- [Network reference](../reference/index.md)
- [Price list: network load balancers](../../pricing/reference/price-list-api.md#network_load_balancer)
