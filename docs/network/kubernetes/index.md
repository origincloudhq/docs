---
id: kubernetes
title: Kubernetes with the Origin cloud controller manager
nav_title: Kubernetes
description: The Origin cloud controller manager gives a Kubernetes cluster on Origin Cloud instances load balancers for its Services, node addresses, zones and node lifecycle.
page_type: overview
parent: home
nav_order: 34
tags: [networking, kubernetes, load-balancing]
last_reviewed: 2026-12-29
---

# Kubernetes with the Origin cloud controller manager

The Origin cloud controller manager connects a Kubernetes cluster that you run on Origin Cloud instances to the platform. A `Service` of type `LoadBalancer` gets a [network load balancer](../load-balancing/index.md), every node learns its addresses, instance type, zone and region from its instance, and the `Node` of a deleted instance goes away. It is the Kubernetes cloud provider `origincloud`, and its source and manifests are in the public repository [origincloudhq/cloud-provider-origincloud](https://github.com/origincloudhq/cloud-provider-origincloud).

The cloud controller manager authenticates as the [service account the instance it runs on runs as](../../compute/instances/service-account.md), through the instance's metadata service. No API key, token or Kubernetes `Secret` with an Origin Cloud credential is stored in the cluster.

## How the parts fit together

The following diagram shows what the cloud controller manager watches and what it calls.

```mermaid
flowchart LR
  accTitle: Origin cloud controller manager
  accDescr: The cloud controller manager runs once per cluster. It watches the Kubernetes API for nodes and Services, gets a short-lived credential from the metadata service of the instance it runs on, and calls the Origin Cloud API. For nodes it reads instances; for a Service of type LoadBalancer it creates a network load balancer whose target groups select the nodes' instances by a tag it sets on them.
  k8s[Kubernetes API: nodes and Services] --> ccm[Cloud controller manager]
  ccm -->|credential| mds[Instance metadata service]
  ccm -->|read instances, tag nodes' instances| compute[Compute API]
  ccm -->|load balancers, listeners, target groups, Floating IPs| network[Network API]
  network --> nlb[Network load balancer]
  nlb -->|NodePort| nodes[Nodes' instances]
```

It runs as one `Deployment` replica in `kube-system`, with leader election, preferably on a control-plane node, and runs three of Kubernetes' cloud controllers:

- **The node controller** initializes each new node: it sets the node's provider ID, its addresses, and its labels for the instance type, zone and region, then removes the taint that keeps other pods off the node until then.
- **The node lifecycle controller** deletes the `Node` of a deleted or terminated instance, and marks the `Node` of a stopped instance as shut down.
- **The service controller** creates, changes and deletes a network load balancer for each `Service` of type `LoadBalancer`.

It doesn't offer routes: pod networking is the job of an overlay CNI, such as Flannel or Cilium, in the cluster.

## Key concepts

**Nodes and their instances**  
Each node's provider ID names its instance, `origincloud://projects/<project-id>/zones/<zone>/instances/<instance-id>`. A node's `InternalIP` addresses are its network interfaces' private addresses, its `ExternalIP` addresses their Floating IPs, and its `topology.kubernetes.io/zone` and `topology.kubernetes.io/region` labels its instance's zone and region, such as `eu-central1-az1` and `eu-central1`. The `node.kubernetes.io/instance-type` label is the instance type, such as `gp1.core.2`.

**A load balancer per Service**  
A Service of type `LoadBalancer` gets one network load balancer with a zonal part in each zone that has a node, and a listener and a target group for each of its ports. The target groups send traffic to the Service's NodePort on every node. See [Expose a Service through a network load balancer](expose-service.md).

**Targets chosen by a tag**  
The cloud controller manager tags the instance of every node that should receive traffic with `ccm.origincloud.eu/lb-member=<cluster name>`, and every target group it creates selects that tag. See [Choose targets by tags](../load-balancing/choose-targets.md) for how tags select targets.

**The cluster's name**  
Every node's instance carries the cluster's name in the tag `ccm.origincloud.eu/cluster`, which you set: the cloud controller manager takes no other instance for a node. Everything it creates carries the name in its tags too, and that is how it finds them again. Two clusters in one project need different names.

**No credential in the cluster**  
The instances that may run the cloud controller manager run as a `WORKLOAD` service account bound to the built-in role [`roles/compute.cloud-controller`](../../iam/roles.md#rolescomputecloud-controller). Only the optional [node security groups](reference.md#node-security-groups) need another role.

## What you can do

- [Install the Origin cloud controller manager](install.md) on a cluster you run on Origin Cloud instances.
- [Expose a Service through a network load balancer](expose-service.md), internet-facing or internal.
- Look up every annotation, tag, health check and limit in the [cloud controller manager reference](reference.md).
- [Troubleshoot the Origin cloud controller manager](troubleshooting.md).

For persistent volumes, install the [Origin CSI driver](../../storage/kubernetes/index.md) beside it. Both use the same nodes' service account.

## Limits

- Some Services get no load balancer: those with `loadBalancerIP`, `loadBalancerSourceRanges` without [node security groups](reference.md#node-security-groups), or ports other than TCP and UDP. See [Limits](reference.md#limits).
- A load balancer's zones and scheme are fixed when it is created.
- The cloud controller manager changes no security group unless you name the nodes' groups. Without that, you open the NodePort range to your clients yourself.
- The load balancers, target groups and Floating IPs it creates count against your organization's [network load balancer quotas](../load-balancing/reference.md#limits) and are billed like any other; see [Network load balancers](../load-balancing/index.md#pricing).

## Related

- [Network load balancers](../load-balancing/index.md)
- [Volumes for Kubernetes with the Origin CSI driver](../../storage/kubernetes/index.md)
- [Run an instance as a service account](../../compute/instances/service-account.md)
- [Built-in roles](../../iam/roles.md#rolescomputecloud-controller)
