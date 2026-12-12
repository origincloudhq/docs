---
id: kubernetes-reference
title: Cloud controller manager reference
nav_title: Reference
description: The Origin cloud controller manager's Service annotations, tags, health checks, events, node labels, flags and limits.
page_type: reference
parent: kubernetes
nav_order: 30
tags: [networking, kubernetes, load-balancing, reference, tags]
last_reviewed: 2026-12-11
---

# Cloud controller manager reference

This page describes release `v0.1.0` of the Origin cloud controller manager, [origincloudhq/cloud-provider-origincloud](https://github.com/origincloudhq/cloud-provider-origincloud). For the steps, see [Expose a Service through a network load balancer](expose-service.md).

## Annotations

Set on a `Service` of type `LoadBalancer`. The scheme, subnets and Floating IPs are read when the load balancer is created; changing them later has no effect but the `LoadBalancerImmutable` event.

| Annotation | Set by | Meaning |
|---|---|---|
| `load-balancer.origincloud.eu/internal` | You | `"true"`: an internal load balancer, reached from inside its VPC on an address of each zonal part's subnet. Default `"false"`: internet-facing. |
| `load-balancer.origincloud.eu/subnets` | You | The zonal parts' subnets, as comma-separated full names (`//network.origincloudapis.eu/projects/{project}/zones/{zone}/subnets/{subnet}`), at most one per zone. Default: the subnet of the boot interface of each zone's first node by name. |
| `load-balancer.origincloud.eu/floating-ips` | You | Existing Floating IPs for an internet-facing load balancer, as comma-separated full names (`//network.origincloudapis.eu/projects/{project}/zones/{zone}/floatingIps/{floating_ip}`), exactly one in the zone of each zonal part. Each must be unassociated and held by nothing else. They are never deleted. Default: a new Floating IP per zonal part, deleted with the Service. |
| `load-balancer.origincloud.eu/dns-name` | The cloud controller manager | The load balancer's DNS name. |

## Tags

The cloud controller manager finds what it created by its tags, never by its name. Don't change or remove these tags.

| Tag | On | Value |
|---|---|---|
| `ccm.origincloud.eu/cluster` | Load balancers, listeners, target groups and Floating IPs it created | The cluster's name |
| `ccm.origincloud.eu/service-uid` | The same | The Service's UID |
| `ccm.origincloud.eu/service-port` | Listeners and target groups | The Service port's protocol and port, such as `TCP-443` |
| `origin:name` | The same | `<cluster>/<namespace>/<service>`, and `-<port name or number>` on a listener and a target group; at most 128 characters |
| `ccm.origincloud.eu/lb-member` | Instances of the nodes the load balancers forward to | The cluster's name |

The cluster's name is `CLUSTER_NAME` in the install's `ConfigMap`, the flag `--cluster-name`. It must be a valid tag value: 1 to 256 characters, no control characters, no leading or trailing spaces.

## Load balancer per Service

| Service | Network load balancer |
|---|---|
| The Service | One network load balancer, regional |
| Each zone with a node, or each subnet in `subnets` | A zonal part, fixed at creation |
| Each port | A listener on the port's protocol (TCP or UDP) and Service port, and a target group |
| Target group's port | The port's NodePort |
| Target group's selector | `ccm.origincloud.eu/lb-member=<cluster name>` |
| `status.loadBalancer.ingress` | An `ip` per zonal part, once the load balancer serves |

Mixed protocols in one Service are supported.

## Health checks

| Service | Health check |
|---|---|
| `externalTrafficPolicy: Local` | HTTP `GET /healthz` on the Service's `healthCheckNodePort` |
| `externalTrafficPolicy: Cluster`, TCP port | TCP on the NodePort |
| `externalTrafficPolicy: Cluster`, UDP port | HTTP `GET /healthz` on port `10256`, kube-proxy's health endpoint |

Health checks come from `169.254.169.254`. Security groups and network ACLs don't apply to them; a firewall inside the instance does. See [Health checks](../load-balancing/how-it-works.md#health-checks).

## Events

| Event | Type | On | Meaning |
|---|---|---|---|
| `ZoneWithoutLoadBalancerPart` | Warning | Service | A node is in a zone where the load balancer has no part. It gets no traffic through that zone. |
| `LoadBalancerImmutable` | Warning | Service | The Service asks for another scheme, other subnets or other Floating IPs than its load balancer has. Nothing changes. |
| `SyncLoadBalancerFailed` | Warning | Service | Recorded by Kubernetes' service controller when a sync fails, with the error. It retries. |
| `EnsuringLoadBalancer`, `EnsuredLoadBalancer`, `DeletingLoadBalancer`, `DeletedLoadBalancer` | Normal | Service | Recorded by Kubernetes' service controller as it works. |

## Node labels and addresses

| Field | Value |
|---|---|
| `spec.providerID` | `origincloud://projects/{project}/zones/{zone}/instances/{instance}` |
| `node.kubernetes.io/instance-type` | The instance type's id, such as `gp1.core.2` |
| `topology.kubernetes.io/zone` | The instance's zone, such as `eu-central1-az1` |
| `topology.kubernetes.io/region` | The zone's region, such as `eu-central1` |
| `InternalIP` addresses | Each network interface's private IPv4 address, and its IPv6 address if it has one, boot interface first |
| `ExternalIP` addresses | The Floating IP associated with each interface, in the same order |
| `Hostname` address | The node's name |

A node whose instance is deleted, or `TERMINATED`, is deleted. A node whose instance is `STOPPING` or `STOPPED` gets the taint `node.cloudprovider.kubernetes.io/shutdown` and stays. Any other error from the API, such as the API being unavailable, never deletes a node.

## Flags

Beside Kubernetes' usual flags (`--cloud-provider`, `--cluster-name`, `--leader-elect`, `--controllers`, ...):

| Flag | Default | Meaning |
|---|---|---|
| `--project` | The project of the instance it runs on | The project whose instances are the cluster's nodes |
| `--region` | `$ORIGINCLOUD_REGION` | The region whose API to call; empty, the regionless one |

`--cloud-config` is refused unless it is empty. No flag, file or environment variable takes a credential.

## Limits

These Services get no load balancer. The service controller records the reason as the Warning event `SyncLoadBalancerFailed`, and a load balancer the Service already has loses its listeners but keeps its addresses:

- `spec.loadBalancerSourceRanges`, and the annotation `service.beta.kubernetes.io/load-balancer-source-ranges`. Restrict clients with the nodes' security groups instead.
- `spec.loadBalancerIP`. Name existing Floating IPs with `load-balancer.origincloud.eu/floating-ips` instead.
- Ports of a protocol other than TCP and UDP, and ports without a NodePort (`allocateLoadBalancerNodePorts: false`).

Other limits:

| Limit | Value |
|---|---|
| Zonal parts, scheme, subnets, Floating IPs | Fixed when the load balancer is created; re-create the Service to change them |
| Security groups | Not changed: open the NodePorts to your clients yourself |
| TLS | Passed through to the pods; no TLS listeners |
| Ports per Service | 10 by default, the listeners a network load balancer may have |
| Load balancers and target groups | Your organization's quotas: 10 network load balancers and 20 target groups by default, one target group per Service port. See [Quotas](../load-balancing/reference.md#quotas) |
| Nodes that receive a Service's traffic | 100 by default, the targets a target group may hold |
| Routes | Not offered: pod networking is an overlay CNI's |
| Clusters per project | Any number, each with its own name |

For the network load balancer's own limits, such as TCP and UDP over IPv4 only, see [Network load balancer reference](../load-balancing/reference.md#limits).

## Related

- [Expose a Service through a network load balancer](expose-service.md)
- [Network load balancer reference](../load-balancing/reference.md)
- [`roles/compute.cloud-controller`](../../iam/roles.md#rolescomputecloud-controller)
