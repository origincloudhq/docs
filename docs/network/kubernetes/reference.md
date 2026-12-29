---
id: kubernetes-reference
title: Cloud controller manager reference
nav_title: Reference
description: The Origin cloud controller manager's Service annotations, tags, node security groups, health checks, events, node labels, flags and limits.
page_type: reference
parent: kubernetes
nav_order: 30
tags: [networking, kubernetes, load-balancing, reference, tags]
last_reviewed: 2026-12-29
---

# Cloud controller manager reference

This page describes release `v0.4.0` of the Origin cloud controller manager, [origincloudhq/cloud-provider-origincloud](https://github.com/origincloudhq/cloud-provider-origincloud). For the steps, see [Expose a Service through a network load balancer](expose-service.md).

## Annotations

Set on a `Service` of type `LoadBalancer`. The scheme, subnets and Floating IPs are read when the load balancer is created; changing them later has no effect but the `LoadBalancerImmutable` event.

| Annotation | Set by | Meaning |
|---|---|---|
| `load-balancer.origincloud.eu/internal` | You | `"true"`: an internal load balancer, reached from inside its VPC on an address of each zonal part's subnet. Default `"false"`: internet-facing. |
| `load-balancer.origincloud.eu/subnets` | You | The zonal parts' subnets, as comma-separated full names (`//network.origincloudapis.eu/projects/{project}/zones/{zone}/subnets/{subnet}`), at most one per zone. Default: the subnet of the boot interface of each zone's first node by name. |
| `load-balancer.origincloud.eu/floating-ips` | You | Existing Floating IPs for an internet-facing load balancer, as comma-separated full names (`//network.origincloudapis.eu/projects/{project}/zones/{zone}/floatingIps/{floating_ip}`), exactly one in the zone of each zonal part. Each must be unassociated and held by nothing else. They are never deleted. Default: a new Floating IP per zonal part, deleted with the Service. |
| `load-balancer.origincloud.eu/dns-name` | The cloud controller manager | The load balancer's DNS name. |

## Tags

The cloud controller manager finds what it created by its tags, never by its name, and takes an instance for a node only by its tag. Don't change or remove these tags.

| Tag | On | Value |
|---|---|---|
| `ccm.origincloud.eu/cluster` | Load balancers, listeners, target groups and Floating IPs it created | The cluster's name |
| `ccm.origincloud.eu/cluster` | Every node's instance. You set it; the cloud controller manager never does. See [Tag every node's instance](install.md#tag-every-nodes-instance) | The cluster's name |
| `ccm.origincloud.eu/service-uid` | Load balancers, listeners, target groups and Floating IPs it created | The Service's UID |
| `ccm.origincloud.eu/service-port` | Listeners and target groups | The Service port's protocol and port, such as `TCP-443` |
| `origin:name` | Load balancers, listeners, target groups and Floating IPs it created | `<cluster>/<namespace>/<service>`, and `-<port name or number>` on a listener and a target group; at most 128 characters |
| `ccm.origincloud.eu/lb-member` | Instances of the nodes the load balancers forward to | The cluster's name |

The cluster's name is `CLUSTER_NAME` in the install's `ConfigMap`, the flag `--cluster-name`. It must be a valid tag value: 1 to 256 characters, no control characters, no leading or trailing spaces.

## Which instances are nodes

A kubelet writes its node's name, addresses and provider ID itself, so the cloud controller manager checks them. It refuses a node:

- whose instance lacks the tag `ccm.origincloud.eu/cluster` with the cluster's name
- whose instance another node holds: the node whose provider ID names the instance, and of several, the one created first
- whose provider ID is malformed or names an instance of another project, or whose addresses match more than one of the cluster's instances

A refused node isn't initialized and isn't deleted, and no load balancer forwards to it. The logs say why. If no node is left for the load balancers and an instance lacks the tag, the load balancers keep the nodes they have, and each Service's sync fails with an error that names the tag.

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

## Node security groups

By default, the cloud controller manager changes no security group, and you [admit the clients on the NodePorts](expose-service.md#admit-the-clients-on-the-nodeports) yourself. Name the nodes' security groups in `ORIGINCLOUD_NODE_SECURITY_GROUPS` in the install's `ConfigMap`, and it keeps ingress rules there for each Service of type `LoadBalancer`: one for each port and source range, on the port's NodePort.

> **Warning:** Whoever can create a Service of type `LoadBalancer` in the cluster can then open its NodePorts on every node in those groups.

| Service | Clients admitted |
|---|---|
| With `spec.loadBalancerSourceRanges`, or else the annotation `service.beta.kubernetes.io/load-balancer-source-ranges` | Those ranges, IPv4 only |
| Without, internet-facing | `0.0.0.0/0` |
| Without, internal | The IPv4 range of the load balancer's VPC |

- **Groups:** full names, `//network.origincloudapis.eu/projects/{project}/regions/{region}/securityGroups/{security_group}`, separated by commas, in the project of the nodes. The nodes' network interfaces must be in them; the cloud controller manager doesn't check that.
- **Role:** bind [`roles/network.security-group-rule-manager`](../../iam/roles.md#rolesnetworksecurity-group-rule-manager) on that project to the nodes' service account, beside `roles/compute.cloud-controller`. It covers the rules of every security group in the project.
- **Rules:** they follow the Service and are deleted with it. A rule's description names the cluster, the Service and the port, and that is how the cloud controller manager knows its own rules: don't edit or copy it. It changes no other rule.
- **Source ranges** restrict clients only if no other rule admits them. Remove rules that open the NodePort range to more clients from every group the nodes are in. Clients in an internal load balancer's own subnet arrive from the load balancer's address, so include that subnet's range.
- **Limits:** the rules count against the [rules a security group holds](../../platform/reference/limits.md#network), 120 by default. The cluster's name can be at most about 120 characters.
- **To stop using a group,** take it off the list and delete the rules left in it yourself.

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
| `--node-security-groups` | `$ORIGINCLOUD_NODE_SECURITY_GROUPS` | The [node security groups](#node-security-groups) to keep NodePort rules in; empty, none |
| `--node-port-range` | `$ORIGINCLOUD_NODE_PORT_RANGE`, or else `30000-32767` | With `--node-security-groups`, the NodePorts that may be opened. Set it to the API server's `--service-node-port-range` if that differs |
| `--credentials` | `metadata` | Where the credential comes from: `metadata`, the service account of the instance it runs on, or `federated-token-file`, for a cloud controller manager that runs outside the cluster |
| `--federated-token-file` | `$ORIGINCLOUD_OIDC_TOKEN_FILE` | With `federated-token-file`, the file with the Kubernetes service account token to exchange. `--project` is then required |

To run it outside the cluster, see [Run outside the cluster](https://github.com/origincloudhq/cloud-provider-origincloud/blob/v0.4.0/README.md#run-outside-the-cluster) in its repository.

`--cloud-config` is refused unless it is empty. No flag or environment variable takes a static key. The federated token file is a credential: whoever can read it can act as the cloud controller manager.

## Limits

These Services get no load balancer. The service controller records the reason as the Warning event `SyncLoadBalancerFailed`, and a load balancer the Service already has loses its listeners but keeps its addresses:

- `spec.loadBalancerSourceRanges`, and the annotation `service.beta.kubernetes.io/load-balancer-source-ranges`, unless you name [node security groups](#node-security-groups). With them, a range that isn't IPv4 is refused.
- `spec.loadBalancerIP`. Name existing Floating IPs with `load-balancer.origincloud.eu/floating-ips` instead.
- Ports of a protocol other than TCP and UDP, and ports without a NodePort (`allocateLoadBalancerNodePorts: false`).
- With node security groups, ports whose NodePort is outside `--node-port-range`.

Other limits:

| Limit | Value |
|---|---|
| Zonal parts, scheme, subnets, Floating IPs | Fixed when the load balancer is created; re-create the Service to change them |
| Security groups | Not changed unless you name [node security groups](#node-security-groups): open the NodePorts to your clients yourself |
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
