---
id: delete-cluster
title: Delete a cluster
description: Delete a cluster with its node pools, and first remove the load balancers and volumes that would otherwise stay in your project and be billed.
page_type: task
parent: home
nav_order: 60
tags: [kubernetes, billing]
last_reviewed: 2026-12-28
---

# Delete a cluster

Deleting a cluster removes its node pools and their instances, its control plane, its endpoint and everything stored in its Kubernetes API. The load balancers and volumes made for your Services and claims aren't removed with it, so delete those first, while the cluster still runs.

> **Important:** A deleted cluster can't be restored.

## Before you begin

- You hold `kubernetes.cluster.delete` on the cluster, for example through `roles/kubernetes.admin`, and keep it until the delete is done: the cluster's service accounts are removed on your behalf.
- You're [signed in](sign-in.md) to the cluster with `roles/kubernetes.admin`.
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- You have a copy of the data and manifests you want to keep.

## Remove load balancers and volumes

1. Delete the Services of type `LoadBalancer`. List them, then delete each with `kubectl delete service`:

   ```sh
   kubectl get services --all-namespaces --field-selector spec.type=LoadBalancer
   ```

   A Service is gone once its load balancer is deleted.

2. If you don't want to keep the data, delete the workloads that use volumes, then the claims and the snapshots:

   ```sh
   kubectl get persistentvolumeclaims --all-namespaces
   kubectl get volumesnapshots --all-namespaces
   ```

   A claim stays `Terminating` while a Pod uses it. A StatefulSet's controller creates its Pods' claims again, so delete the StatefulSet first.

3. Check that no volume is left:

   ```sh
   kubectl get persistentvolumes
   ```

   A volume whose class has `reclaimPolicy: Retain` stays in your project after its claim is deleted.

## Delete the cluster

1. Delete it. You don't need to delete its node pools first. `--yes` confirms the delete; without it, the command deletes nothing:

   ```sh
   origin kubernetes delete-cluster --cluster <cluster-id> --yes
   ```

   The cluster and its node pools are `DELETING`. The command waits until the cluster is gone, and no longer billed. Ctrl-C stops the waiting, not the delete.

2. Follow the delete from another terminal, in the cluster's `stateReason`, such as `deleting 2 node pools, 5 nodes left`:

   ```sh
   origin kubernetes get-cluster --cluster <cluster-id>
   ```

   Once the cluster is gone, the command fails with `NOT_FOUND`.

Each node is drained before its instance is terminated, for at most 15 minutes. A PodDisruptionBudget that allows no eviction makes the delete take that long.

If the cluster becomes `FAILED`, its `stateReason` says what couldn't be removed. Resolve that and delete the cluster again. If it says that Origin Cloud has been alerted, there's nothing for you to resolve: delete the cluster again to retry. See [Deleting a cluster](reference/index.md#deleting-a-cluster).

## If something was left behind

The cluster is gone, and nothing in your project uses what it left. Delete it as you would your own:

- **Load balancers, target groups and Floating IPs** carry the tag `ccm.origincloud.eu/cluster` with the cluster's id. See [Delete a network load balancer](../network/load-balancing/delete.md).
- **Volumes** carry the tag `csi.origincloud.eu/volume-name`, such as `pvc-<uid>`. The tag doesn't name the cluster, so make sure that no other cluster uses the volume. See [Delete a volume](../storage/volumes/delete.md).

## Delete only a node pool

To keep the cluster, delete a single node pool. Its nodes are drained and terminated in the same way:

```sh
origin kubernetes delete-node-pool --cluster <cluster-id> --node-pool <node-pool-id> --yes
```

## Related

- [Deleting a cluster](reference/index.md#deleting-a-cluster): the order of the steps and what can hold them up.
- [Pricing](index.md#pricing)
