---
id: home
title: What is Origin Cloud Managed Kubernetes?
nav_title: Kubernetes
description: Managed Kubernetes runs a highly available Kubernetes control plane for you. Learn its availability, its price, its managed add-ons and its tasks.
page_type: overview
parent: null
nav_order: 0
tags: [overview, kubernetes]
last_reviewed: 2026-12-30
---

# What is Origin Cloud Managed Kubernetes?

Managed Kubernetes gives you Kubernetes clusters whose control plane Origin Cloud runs: the Kubernetes API server, the controller manager, the scheduler and the datastore behind them. The control plane is highly available and never appears among your instances; you reach its API at the cluster's endpoint. You add the worker nodes as node pools, sign in with your Origin Cloud identity, and use load balancers and volumes from the first minute.

> **Note:** Managed Kubernetes is a preview (`v1beta1`): names and fields may still change.

The following diagram shows how the parts relate.

```mermaid
flowchart TD
  accTitle: Parts of Origin Cloud Managed Kubernetes
  accDescr: A project holds clusters, each in one region. Origin Cloud runs each cluster's control plane, which answers at the cluster's endpoint. The cluster's node pools are instances in the project's VPC, which reach the control plane through the endpoint.
  proj[Project] --> cluster[Cluster in a region]
  cluster --> cp[Control plane, run by Origin Cloud]
  cp --> ep[Endpoint: the cluster's Kubernetes API]
  cluster --> np[Node pools: instances in your VPC]
  np --> ep
```

## Availability and scope

**A cluster runs in one zone today.** A cluster is named by its region, but its control plane and its nodes all run in one of the region's zones, `eu-central1-az1` in `eu-central1`. If that zone fails, the cluster fails with it.

**The control plane is highly available within that zone.** Every cluster has three API server replicas and a datastore with three members, each on separate hosts, so the loss of one host doesn't take the API down. There is no smaller tier without this.

**The preview has no availability commitment.** The [Service Level Agreement](https://www.origincloud.eu/legal/sla/) doesn't cover Managed Kubernetes yet. To keep your workloads serving when a node is lost, run at least two nodes and more than one replica.

Origin Cloud backs up the control plane's datastore every hour to recover from its own failures. You can't restore a cluster from these backups yourself, and they don't hold your volumes' data, so keep your manifests and take [snapshots of your volumes](../storage/kubernetes/snapshots.md).

## Pricing

A cluster costs **€0.06 per hour**, about €44 a month, excluding VAT. It's billed by the second for as long as the cluster exists, from its creation until its deletion completes, whatever its state. There is one tier and no free quota.

- **Included:** the highly available control plane, the endpoint's load balancer and public IP, and the backups of the control plane.
- **Billed as usual, in the cluster's project:** the nodes' instances and their boot volumes, the volumes and snapshots of your claims, and the load balancers and Floating IPs of your Services.

The [price list](../pricing/index.md) is authoritative; the cluster's product key is `kubernetes.cluster`.

## Concepts

- [Cluster access with Origin Cloud roles](access-control.md): how signing in works, how your roles map to Kubernetes roles inside a cluster, and when a role change takes effect.

## Tasks

To get started, do the first three in order:

- [Create a cluster](create-cluster.md): choose its Kubernetes version and who can reach its API.
- [Sign in to a cluster with kubectl](sign-in.md): write a kubeconfig that signs in with your Origin Cloud identity.
- [Add a node pool](add-node-pool.md): give the cluster worker nodes, and change how many there are.

Run workloads:

- [Expose a Service](expose-service.md): give it a network load balancer, and choose which clients reach it.
- [Use a persistent volume](use-volumes.md): claim storage that outlives a Pod.

Operate the cluster:

- [Autoscale a node pool](autoscale-node-pool.md): have nodes added and removed with what your Pods request, and find out why a node pool doesn't scale.
- [Restrict access to a cluster's API](restrict-api-access.md): admit only the IPv4 ranges you list to the cluster's endpoint, and change them without cutting off clients.
- [Upgrade a cluster's Kubernetes version](upgrade-cluster.md): move the control plane to the next minor version, and in which order your node pools follow.
- [Upgrade a node pool to a new Kubernetes version](upgrade-node-pools.md): replace its nodes one by one, and resolve an upgrade that has paused.
- [Get break-glass credentials for a cluster](break-glass.md): a one-hour cluster-administrator kubeconfig, for when you can't sign in to a cluster any other way.
- [Delete a cluster](delete-cluster.md): the cluster goes with its node pools and load balancers; its volumes and snapshots are kept.

## Add-ons Origin Cloud manages

Every running cluster gets these add-ons, their workloads in its `kube-system` namespace, at versions Origin Cloud pins for the cluster's Kubernetes minor version:

| Add-on | Does |
|---|---|
| CoreDNS (Deployment `coredns`) | Resolves Service and Pod names inside the cluster. |
| kube-proxy (DaemonSet `kube-proxy`) | Routes traffic to Services on each node. |
| Cilium (DaemonSets `cilium` and `cilium-envoy`, Deployment `cilium-operator`) | The cluster's network plugin: gives Pods their addresses and carries Pod traffic between nodes over the VPC. |
| Metadata service policy (`CiliumClusterwideNetworkPolicy` `origincloud-deny-instance-metadata`) | Keeps Pods from reaching the [instance metadata service](../compute/reference/metadata-service.md) at `169.254.169.254`, which would give them the node's credential. Part of Cilium: it carries the add-on name `cilium`. |
| metrics-server (Deployment `metrics-server`) | Serves the resource metrics API that `kubectl top` and the Horizontal Pod Autoscaler read. |
| Origin cloud controller manager (runs in the control plane; in the cluster, ClusterRole `origincloud-cloud-controller-manager` and its leader-election Role) | Creates a network load balancer for each Service of type `LoadBalancer`, opens the Service's NodePorts in the [nodes group](expose-service.md#the-nodes-group), and sets each node's provider ID, addresses and zone. |
| Origin CSI driver (the controller runs in the control plane; in the cluster, DaemonSet `origincloud-csi-node` and the controller's ClusterRoles and leader-election Role) | Provisions a Storage volume for each `PersistentVolumeClaim`, and attaches, resizes and snapshots it. |
| Cluster Autoscaler (runs in the control plane while a node pool is [autoscaled](autoscale-node-pool.md); in the cluster, ClusterRole `origincloud-cluster-autoscaler` and its leader-election Role) | Adds nodes for Pods that fit on none, and removes nodes that are little used. |
| snapshot-controller (Deployment `snapshot-controller`, with the `VolumeSnapshot` CRDs) | Takes and restores the CSI driver's volume snapshots. |

Origin Cloud keeps them as pinned: within a few minutes, it puts back an add-on object that was deleted or changed, so make your changes elsewhere. Objects that Origin Cloud manages for kube-proxy, Cilium, metrics-server, the cloud controller manager, the CSI driver, the Cluster Autoscaler and the snapshot-controller carry the label `kubernetes.origincloudapis.eu/addon` with the add-on's name. Everything else in the cluster, including the rest of `kube-system`, is yours.

### Pods and the instance metadata service

Every node runs as the cluster's node service account, and the instance metadata service at `169.254.169.254` gives that account's credential to whatever asks from the node. Pods can't reach it: the policy `origincloud-deny-instance-metadata` denies that one address to every Pod, whatever your own network policies allow, and restricts nothing else.

The node service account holds no role in your project. Its credential can do one thing: ask Managed Kubernetes for the join token of the instance it comes from, which a node uses once, when it joins the cluster (see [How nodes join](reference/index.md#how-nodes-join)). Since it holds no role, Compute, Storage and the other Origin Cloud APIs refuse what it asks, as they refuse any caller without one. It can't create or change load balancers, Floating IPs or volumes, nor read or change your instances. The cloud controller manager and the CSI controller, which do that work, run in the cluster's control plane as service accounts of their own (see [Load balancers and volumes](#load-balancers-and-volumes)), and nothing on your nodes holds their credentials.

Three kinds of Pod get past that policy and reach the metadata service as the node, with the node service account's credential:

- A Pod with `hostNetwork: true` uses the node's own network, and no network policy applies to it. The CSI driver's node plugin runs this way; it calls no Origin Cloud API.
- A container with `privileged: true` has the node's devices and kernel at hand, so it can run a process on the node, outside the Pod's network.
- A Pod with a `hostPath` volume of the node's file system, its root `/` or the directories the node runs programs from, can write a program there for the node to run.

With that credential, such a Pod can do only what the node can: ask for the node's join token, which Managed Kubernetes gives each instance once, at its first call. A node that has joined has had its token already, so a second call is refused with `FAILED_PRECONDITION`.

All three kinds of Pod also have the node itself at hand, its kubelet and every Pod running on it, whatever the credential allows. To keep workloads you don't fully trust off the node, enforce the [`baseline` or `restricted` Pod Security Standard](https://kubernetes.io/docs/concepts/security/pod-security-admission/) on every namespace they run in. `baseline` refuses all three kinds of Pod: host networking, privileged containers and every `hostPath` volume. `restricted` refuses them too, and more. Label each such namespace:

```bash
kubectl label namespace my-apps pod-security.kubernetes.io/enforce=baseline
```

A cluster enforces no Pod Security Standard on its own, so a namespace without the label admits all three. Leave `kube-system` as it is: the add-ons in it need the host's network.

### Load balancers and volumes

A Service of type `LoadBalancer` and a `PersistentVolumeClaim` work from the cluster's first minute, with nothing to install. The load balancers, Floating IPs and volumes are created in the cluster's project and billed there. Everything the cloud controller manager creates, and every node's instance, carries the tag `ccm.origincloud.eu/cluster` with the cluster's id. The volumes and snapshots the CSI controller creates carry the id in the tag `csi.origincloud.eu/cluster`. Deleting the cluster deletes its load balancers and Floating IPs and keeps its volumes and snapshots: see [Delete a cluster](delete-cluster.md).

The cloud controller manager, the CSI controller and the Cluster Autoscaler run in the cluster's control plane, outside your nodes, and nothing in the cluster holds a key or `Secret` for them. In the cluster are only the roles they act with, which nothing in the cluster is bound to but them, and the CSI driver's node plugin, which calls no Origin Cloud API. The nodes run as the cluster's node service account, which Origin Cloud creates with the cluster and binds to no role: its credential can only get its own instance's join token (see [Pods and the instance metadata service](#pods-and-the-instance-metadata-service)). Origin Cloud manages that account: you can see it, but you can't delete it, nor add a credential, a key or a binding to it. See [Service accounts Origin Cloud manages](../iam/service-agents.md#service-accounts-origin-cloud-manages).

Each cluster also gets three service accounts of its own, for these controllers and for a cluster autoscaler, made with the cluster, or within minutes for a cluster that existed before them: the cloud controller manager's, bound `roles/compute.cloud-controller` on the project and `roles/network.security-group-rule-manager` on each [nodes group](expose-service.md#the-nodes-group) alone, the CSI controller's, bound `roles/pvs.csi-driver`, and the cluster autoscaler's, bound `roles/kubernetes.cluster-autoscaler` on this cluster alone. Their display names are `Kubernetes cloud controller manager of …`, `Kubernetes CSI controller of …` and `Kubernetes cluster autoscaler of …`, followed by the cluster's name. Each trusts only its controller's tokens, issued by Origin Cloud. They are made on behalf of the cluster's creator: if the creator no longer holds `kubernetes.cluster.create` on the project, they aren't made, and the cluster keeps running without them until the creator holds it again. The three authenticate as their accounts, with tokens no pod on your nodes can read. Origin Cloud manages them as it does the node service account, and deletes them with the cluster, even if you removed the Kubernetes service agent's `roles/kubernetes.node-account-user` binding on one of them.

You can't remove these three accounts' role bindings, or delete the accounts, yourself: IAM refuses it with `FAILED_PRECONDITION`, naming the Kubernetes service agent, which alone manages them. They go when you delete the cluster. Load balancers and volumes therefore keep working for as long as the cluster exists, whatever you change in the project's other bindings.

The cluster's default `StorageClass` is `origin-gp1`, and its default `VolumeSnapshotClass` is `origin-snapshots`. How to use them: [Expose a Service](expose-service.md), [Use a persistent volume](use-volumes.md), [Storage classes and topology](../storage/kubernetes/storage-classes.md) and [Snapshot and restore a persistent volume](../storage/kubernetes/snapshots.md).

### Pod network and MTU

Pods get addresses from `10.244.0.0/16`, a `/24` per node, and Services from `10.96.0.0/16`. Both ranges are the same for every cluster and can't be changed. Pod traffic between nodes is encapsulated (VXLAN) inside your VPC, which costs 50 bytes per packet, so a Pod's network interface has an MTU 50 bytes below the VPC's: 1450 bytes. TCP adjusts to that by itself. For UDP and other protocols, keep datagrams within 1450 bytes, including their IP and UDP headers. Cilium's network policies (`NetworkPolicy` and `CiliumNetworkPolicy`) work as upstream documents them.

A node pool's VPC must not overlap either range. Inside the cluster, traffic to those addresses goes to Pods and Services, so your nodes and Pods couldn't reach anything in the VPC that has one of them. Creating or updating a node pool whose subnet is in such a VPC, for example one with the range `10.244.0.0/16`, is refused with `BAD_REQUEST` (status `INVALID_ARGUMENT`), and the message names the VPC's range and the cluster range it overlaps. A VPC's range can't be changed after it is created, so use a subnet of a VPC with another range. You can still delete such a node pool if it was created before this check.

Only the VPC itself is checked. If your VPC connects to other networks, for example through a [site-to-site VPN](../network/site-to-site-vpn/index.md), keep them out of both ranges too: Pods can't reach addresses there that fall within them.

## Reference

- [Managed Kubernetes reference](reference/index.md): the supported Kubernetes versions, the Cluster and NodePool APIs, their methods and fields, and the roles, limits and errors.
