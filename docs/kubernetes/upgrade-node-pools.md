---
id: upgrade-node-pools
title: Upgrade a node pool to a new Kubernetes version
nav_title: Upgrade a node pool
description: Move a node pool's nodes to its cluster's Kubernetes minor version one by one, keep workloads serving, and resolve an upgrade that has paused.
page_type: task
parent: home
nav_order: 46
tags: [kubernetes]
last_reviewed: 2026-12-28
---

# Upgrade a node pool to a new Kubernetes version

A node pool runs its cluster's Kubernetes minor version or the one before it. To upgrade a node pool that is one behind, set its `kubernetesVersion` to the cluster's. Its nodes are replaced one at a time, so your workloads can keep serving.

The cluster comes first: [upgrade its control plane](upgrade-cluster.md), and wait until it's `RUNNING` again. A node pool goes up one minor version at a time, and never past the version its cluster's control plane runs. An upgrade can't be undone: a node pool isn't downgraded.

A node pool's upgrade has to be finished before the next one, of the cluster or of the node pool. While old nodes are left, both are refused with `CONFLICT`, also when the upgrade is paused.

## Before you begin

- The cluster runs the version you upgrade to, and is `RUNNING`.
- You hold `kubernetes.node_pool.update` on the node pool, for example through `roles/kubernetes.admin`. See [Assign roles](../iam/assign-roles.md).
- The `origin` CLI, version 7.5.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- The project's [compute quotas](../platform/reference/limits.md) have room for one more instance of the node pool's type. The upgrade runs [one extra node](#the-extra-node).
- The project's organization is in good standing and its billing account has a verified payment method, as for creating a node pool.
- Your workloads tolerate losing a node: more than one replica, and a [PodDisruptionBudget that allows an eviction](#what-a-poddisruptionbudget-does).

## Upgrade the nodes

1. Set the version. `--yes` confirms that the upgrade can't be undone; without it, the command changes nothing:

   ```sh
   origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> \
     --kubernetes-version 1.36 --yes
   ```

   The node pool is `UPDATING`. The command waits until it's `RUNNING` and every node runs the new version, or fails if the upgrade [pauses](#resolve-a-paused-upgrade). Ctrl-C stops the waiting, not the upgrade.

2. Follow the upgrade from another terminal, in the node pool's `stateReason`, such as `1 of 3 nodes upgraded to Kubernetes 1.36`:

   ```sh
   origin kubernetes get-node-pool --cluster <cluster-id> --node-pool <node-pool-id>
   ```

   `upgrade.state` is `RUNNING`, or `PAUSED` while the upgrade is [held up](#resolve-a-paused-upgrade). Without an upgrade, the node pool has no `upgrade`.

A `RUNNING` node pool with a `nodeCount` of 0 has no node to replace, so it is upgraded at once.

## How the nodes are replaced

For each old node, Origin Cloud launches a new one first and waits until its `Ready` condition is true. Only then is one old node cordoned and drained. It also leaves the cluster's load balancers, and only then is its instance deleted, so they stop sending new connections to the node before it goes. The next new node is launched once that instance is gone.

```mermaid
flowchart TD
  accTitle: How a node pool upgrade replaces its nodes
  accDescr: While old nodes are left, a new node is launched. Once it is Ready, one old node is drained and leaves the load balancers, and its instance is deleted. If a step is held up, the upgrade pauses, and goes on once the cause is resolved. With no old node left, the node pool is running.
  left{Old nodes left?} -- yes --> launch[Launch a node of the new version]
  launch --> ready[Wait until it is Ready]
  ready --> drain[Drain one old node and take it out of the load balancers]
  drain --> delete[Delete its instance]
  delete --> left
  left -- no --> done[RUNNING]
  launch -. refused .-> paused[Paused: UPDATING, stateReason names the cause]
  ready -. not in time .-> paused
  drain -. over 15 minutes .-> paused
  paused -. cause resolved .-> left
```

A node leaves the load balancers through the label `node.kubernetes.io/exclude-from-external-load-balancers`, which it gets when it is cordoned. That usually takes less than a minute, while its Pods are leaving. If the node is still in the load balancers after 3 minutes, its instance is deleted anyway. Connections still open through the node are closed when its instance is deleted.

Whatever is stored on an old node's boot volume goes with it. Persistent volumes are kept and follow their Pods.

### The extra node

During the upgrade the node pool has at most one node more than its `nodeCount`, and the upgrade never takes it below. The extra node is an instance like the others: it's billed while it runs, and counts against the project's compute quotas.

### What a PodDisruptionBudget does

Draining a node evicts its Pods through the Eviction API, so your PodDisruptionBudgets are respected. A budget that allows no eviction, such as `minAvailable: 1` for a workload with one replica, holds the drain up. After 15 minutes the upgrade pauses. Unlike when you lower `nodeCount` or delete the node pool, the old node is not deleted with the Pods still on it.

### Change the node pool during an upgrade

You can change `nodeCount`, or delete the node pool or its cluster, while an upgrade is running or paused. When you lower `nodeCount`, old nodes go first, and a node that goes for that reason is deleted after 15 minutes even if its drain isn't finished. You can't [remove specific nodes](add-node-pool.md#remove-specific-nodes) until the upgrade is done.

A node pool with [`autoscaling`](reference/index.md#autoscaling-settings) set doesn't scale during an upgrade. That includes a paused one: the node pool scales again only once the cause is resolved and the upgrade is done. You can still change its `autoscaling`. The new settings are stored at once, and a `nodeCount` outside a new minimum or maximum moves once the upgrade is done. If you need another number of nodes before then, turn `autoscaling` off and set the count in one command: `origin kubernetes update-node-pool` with `--no-autoscaling --node-count <count>`.

## Resolve a paused upgrade

When a step is held up, the upgrade pauses: its operation fails with `FAILED_PRECONDITION`, the node pool stays `UPDATING`, and its `stateReason` starts with `the upgrade to Kubernetes 1.36 is paused` and names the cause. No further node is replaced, and your nodes go on running their workloads. The node pool [doesn't scale](#change-the-node-pool-during-an-upgrade) until the upgrade is done.

| `stateReason` says | What to do |
|---|---|
| A node `wasn't drained within 15 minutes`, with the Pods left on it | Let the Pods go: raise the workload's replicas, relax its PodDisruptionBudget, or delete the Pods. `kubectl get pdb -A` shows the budgets with no disruptions allowed. The node stays cordoned meanwhile. |
| A node `wasn't drained within 15 minutes`, and `the cluster's API didn't answer` | Nothing at first: it's tried again. If it lasts, contact support with the cluster's name. |
| A new node `isn't Ready in the cluster` | `kubectl describe node <node>` shows why. If the node can't recover, delete its instance: another is launched. |
| A new node `didn't join the cluster` | Check that the node pool's subnet and security groups let its nodes reach the cluster's endpoint. The node is replaced by another on its own. |
| `compute refused a step of it`, with the refusal, such as a quota | Resolve what the refusal names: free quota or ask for more. |
| `Origin Cloud has no node image` for the Kubernetes version | Nothing: Origin Cloud has been alerted, and the upgrade goes on by itself once the image is there. |
| A new node `failed`, with the reason, such as no capacity | Its instance is terminated and another is launched on its own, after a minute at first, then after longer each time, up to 15 minutes. Resolve what the reason names. |

You don't need to start the upgrade again. It's tried again about every minute, and goes on by itself once the cause is resolved. The failed operation stays failed, and the command that waited for it has ended with the error. To wait for the upgrade again, run the same `update-node-pool` command once the upgrade goes on.

## Related

- [Upgrade a cluster's Kubernetes version](upgrade-cluster.md): the control plane, and the order of an upgrade.
- [Node pool methods](reference/index.md#node-pool-methods): `UpdateNodePool` and how nodes are drained.
- [Node pool fields](reference/index.md#node-pool-fields): `kubernetesVersion`, `state`, `stateReason` and `upgrade`.
