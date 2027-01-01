---
id: autoscale-node-pool
title: Autoscale a node pool
nav_title: Autoscale a node pool
description: Let a node pool add nodes for Pods that fit nowhere and remove nodes that are little used, tune when it shrinks, and find out why it doesn't scale.
page_type: task
parent: home
nav_order: 33
tags: [kubernetes, instances]
last_reviewed: 2027-01-01
---

# Autoscale a node pool

With autoscaling on, a node pool's node count follows what your Pods request, between a minimum and a maximum you set. Origin Cloud runs the Kubernetes [Cluster Autoscaler](https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler) for the cluster; you install nothing.

- **It adds nodes** when a Pod can't be scheduled because no node has room for its requests, and a new node of the node pool would have.
- **It removes a node** whose Pods have requested little of it for a while, 10 minutes by default, and fit on other nodes. It drains the node first.

> **Important:** Each added node is an instance in the cluster's project, billed as one with its boot volume until it's removed. The maximum is your limit on that cost.

## Before you begin

- The cluster is `RUNNING`, and you hold `kubernetes.node_pool.update` on the node pool, or `kubernetes.node_pool.create` on the cluster for a new one. `roles/kubernetes.admin` holds both.
- The project's [compute quotas](../platform/reference/limits.md#compute) have room for the maximum number of nodes. An upgrade needs room for [one more](upgrade-node-pools.md#the-extra-node).
- The project's organization is in good standing, and its billing account has a verified payment method.
- Your Pods have [resource requests](#set-resource-requests).
- The `origin` CLI, version 7.5.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`, and the node pool's, `np-…`.
- No cluster autoscaler of your own runs for the same node pools.

### Set resource requests

The autoscaler goes by what Pods request, not by what they use. A Pod without requests fits on almost any node, however busy it is, so it rarely causes a node to be added. Set CPU and memory requests on every workload, for example:

```sh
kubectl set resources deployment <deployment> --requests=cpu=250m,memory=256Mi
```

## Turn autoscaling on

1. Set the minimum and the maximum:

   ```sh
   origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> \
     --autoscaling min_node_count=1,max_node_count=5
   ```

   The minimum can be 0, and the maximum is at most 100. A node count outside them moves to the nearest one, which launches or removes nodes. For a new node pool, give [`create-node-pool`](add-node-pool.md#create-the-node-pool) the same `--autoscaling` option and leave out `--node-count`: the node pool starts at its minimum.

   A cluster's first node pool grows to 2 nodes even with a minimum of 1, if its maximum allows it. The [add-ons Origin Cloud manages](index.md#add-ons-origin-cloud-manages) include Cilium's operator, which runs two replicas on separate nodes, so the second one needs a second node. The cluster keeps both nodes, and both are billed.

2. Check that the autoscaler runs. For a cluster's first autoscaled node pool, it takes a few minutes to start:

   ```sh
   kubectl -n kube-system get configmap cluster-autoscaler-status -o yaml
   ```

   The status lists the node pool by its id, with its `minSize` and `maxSize`.

While autoscaling is on, `nodeCount` belongs to the autoscaler, and an update that sets it is refused with `CONFLICT`. To have more or fewer nodes, [change the bounds](#change-the-minimum-or-the-maximum).

An added node usually takes a couple of minutes until Pods run on it: its instance is launched, boots and joins the cluster. For load that rises faster than that, keep spare nodes with a higher minimum.

All nodes run in `eu-central1-az1`. Autoscaling adds nodes in that zone only, so it doesn't protect your workloads if the zone fails.

## Change the minimum or the maximum

An update replaces the autoscaling settings whole, and one you leave out goes back to its default. Read the present ones first:

```sh
origin kubernetes get-node-pool --cluster <cluster-id> --node-pool <node-pool-id>
```

Then set all four, with the ones you change:

```sh
origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> \
  --autoscaling min_node_count=2,max_node_count=8,scale_down_unneeded_duration=10m,scale_down_utilization_threshold_percent=50
```

If you lower the maximum below the node count, nodes are drained and removed at once, for at most 15 minutes each. After that, a node goes with the Pods still on it.

## Tune when nodes are removed

Two settings say when a node is unneeded:

| Setting | Meaning | Values | Default |
|---|---|---|---|
| `scale_down_unneeded_duration` | How long a node must be unneeded before it's removed | 1 minute to 24 hours | 10 minutes |
| `scale_down_utilization_threshold_percent` | A node is unneeded while its Pods request less than this share of its allocatable CPU, and less than this share of its memory | 1 to 100 | 50 |

For a web application whose load comes back soon, wait longer. This keeps an unneeded node for 30 minutes:

```sh
origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> \
  --autoscaling min_node_count=2,max_node_count=8,scale_down_unneeded_duration=30m,scale_down_utilization_threshold_percent=50
```

For batch jobs, a short time such as `2m` saves cost, and a higher threshold such as 70 packs Pods onto fewer nodes. Changing only these two settings doesn't add or remove a node by itself.

## Turn autoscaling off

```sh
origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> --no-autoscaling
```

The node pool keeps the nodes it has, and you [set `nodeCount` yourself](add-node-pool.md#change-the-number-of-nodes) again. To set it in the same command, add `--node-count <count>`.

## Use it with the Horizontal Pod Autoscaler

The two work on different things, and you can use them together. The [Horizontal Pod Autoscaler](https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/) changes how many Pods a workload has, by their measured load. The Cluster Autoscaler changes how many nodes there are to run them:

1. Load rises, and the Horizontal Pod Autoscaler adds Pods.
2. Pods that fit on no node stay `Pending`, and the Cluster Autoscaler adds nodes for them.
3. Load falls, and the Horizontal Pod Autoscaler removes Pods.
4. Nodes that are little used are removed after the time you set.

The Horizontal Pod Autoscaler needs requests too: it measures CPU use as a percentage of what the Pods request. The metrics it reads come from metrics-server, which every cluster [has](index.md#add-ons-origin-cloud-manages).

## Use it with Terraform

The `origincloud_kubernetes_node_pool` resource takes the settings in `autoscaling`. Tell Terraform to ignore `node_count`, or its next plan sets the count back and the apply is refused:

```hcl
resource "origincloud_kubernetes_node_pool" "workers" {
  # cluster, project, region, zone, instance_type and subnet as before

  node_count = 1 # the minimum
  autoscaling = {
    min_node_count               = 1
    max_node_count               = 5
    scale_down_unneeded_duration = "600s"
  }

  lifecycle {
    ignore_changes = [node_count]
  }
}
```

Set `node_count` within the bounds and `scale_down_unneeded_duration` in seconds. In provider version 0.98.0, an apply that leaves out either one fails with `Provider produced inconsistent result after apply`. So does one whose new bounds move the node count, although the change is made: run `terraform plan` again to confirm it.

## If the node pool doesn't scale up

Ask the waiting Pod. The autoscaler writes `TriggeredScaleUp` to its events when it adds a node for it, and `NotTriggerScaleUp` when it doesn't, in most cases with the reason:

```sh
kubectl describe pod <pod-name>
```

| Cause | How to tell | What to do |
|---|---|---|
| The node pool is at its maximum | The event says `max node group size reached` | [Raise the maximum](#change-the-minimum-or-the-maximum). |
| The Pod wouldn't fit on a new node either | The event names what doesn't fit, such as `Insufficient memory`, a node selector or a taint | Lower the Pod's requests, correct its node selector or tolerations, or [add a node pool](add-node-pool.md) with a larger instance type or the right labels. Part of each node is taken by the system and by DaemonSets. |
| A quota is used up, or the zone has no capacity for the instance type | The event says `in backoff after failed scale-up`. While a launch is tried, the node pool's `stateReason` names the cause | Free some of the quota or ask Origin Cloud support for more. For missing capacity, wait, or add an autoscaled node pool of another instance type. The autoscaler tries again by itself, after 5 minutes at first and up to 30 minutes later. |
| The node pool is being upgraded, or its upgrade is paused | The event says `pod didn't trigger scale-up:` with no reason after the colon, and the node pool has an `upgrade`. If the cluster has other autoscaled node pools, the event gives only their reasons | Wait, or [resolve what pauses it](upgrade-node-pools.md#resolve-a-paused-upgrade). |
| The Pods have no requests | They run, but slowly: nothing is `Pending` | [Set resource requests](#set-resource-requests). |

A Pod that waits for something else, such as a volume, gets no node either.

## If the node pool doesn't scale down

A node stays while one of these holds:

- **The node pool is at its minimum.**
- **The node isn't unneeded, or not for long enough.** Its Pods request more than the threshold of its CPU or its memory, DaemonSet Pods included. After a node was added anywhere in the cluster, the autoscaler also waits 10 minutes before it removes any.
- **Its Pods fit on no other node,** for their requests, node selectors, affinity rules or volumes.
- **A PodDisruptionBudget allows no eviction.** The autoscaler gives up after 2 minutes, keeps the node and tries again later. `kubectl get pdb -A` shows the budgets with no disruptions allowed.
- **A Pod on it can't be moved safely.** That is a Pod no controller would create again, one with an `emptyDir` on disk or a `hostPath` volume, or one with the annotation `cluster-autoscaler.kubernetes.io/safe-to-evict: "false"`. To let such a Pod go, set the annotation to `"true"` on it. What it stored on the node is lost.
- **A Pod of `kube-system` runs on it,** other than a DaemonSet's, and is less than an hour old. After that hour, it no longer keeps the node.
- **The node pool is being upgraded,** or its upgrade is paused.

When the autoscaler does remove a node, it gives the evicted Pods up to 13 minutes to end. Keep their `terminationGracePeriodSeconds` well below that.

## Related

- [Autoscaling settings](reference/index.md#autoscaling-settings): the fields and the API's rules.
- [`update-node-pool`](reference/cli.md#update-node-pool): every option of the command.
- [Add a node pool](add-node-pool.md): its network, and a node count you set yourself.
- [Upgrade a node pool](upgrade-node-pools.md): why it doesn't scale meanwhile.
