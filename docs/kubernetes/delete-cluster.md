---
id: delete-cluster
title: Delete a cluster
description: Delete a cluster with its node pools and load balancers, and find the volumes and snapshots that stay in your project and are billed.
page_type: task
parent: home
nav_order: 60
tags: [kubernetes, billing]
last_reviewed: 2026-12-29
---

# Delete a cluster

Deleting a cluster removes its node pools and their instances, its control plane, its endpoint and everything stored in its Kubernetes API. The load balancers and Floating IPs created for your Services, and the [security groups](add-node-pool.md#what-the-nodes-network-needs) created for its nodes, are removed with it. The volumes and snapshots created for your claims are kept, because they hold your data, and are billed until you delete them. If you don't want to keep them, delete them first, while the cluster still runs.

> **Important:** A deleted cluster can't be restored.

## Before you begin

- You hold `kubernetes.cluster.delete` on the cluster, for example through `roles/kubernetes.admin`, and keep it until the delete is done: the cluster's service accounts are removed on your behalf.
- You're [signed in](sign-in.md) to the cluster with `roles/kubernetes.admin`.
- The `origin` CLI, version 7.4.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.
- You have a copy of the data and manifests you want to keep.

## Remove volumes and snapshots

Skip this if you want to keep the data.

1. Delete the workloads that use volumes, then the claims and the snapshots:

   ```sh
   kubectl get persistentvolumeclaims --all-namespaces
   kubectl get volumesnapshots --all-namespaces
   ```

   A claim stays `Terminating` while a Pod uses it. A StatefulSet's controller creates its Pods' claims again, so delete the StatefulSet first.

2. Check that no volume is left:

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

Once the control plane is gone, Origin Cloud deletes the load balancers, listeners, target groups and Floating IPs that the cluster's cloud controller manager created, which it knows by the tag `ccm.origincloud.eu/cluster` with the cluster's id. Your own Floating IPs, which you named in a Service's `load-balancer.origincloud.eu/floating-ips` annotation, are released from the load balancer and kept. A listener you added to one of these load balancers yourself is deleted with it.

The security groups that Origin Cloud created for the cluster's nodes go last. If you put one of them on a network interface, load balancer or private endpoint of your own, remove it there: until then the cluster stays `DELETING` and its `stateReason` names the group. After 30 minutes the delete fails; remove the group there and delete the cluster again.

Each node is drained before its instance is terminated, for at most 15 minutes. A PodDisruptionBudget that allows no eviction makes the delete take that long.

If the cluster becomes `FAILED`, its `stateReason` says what couldn't be removed. Resolve that and delete the cluster again. If it says that Origin Cloud has been alerted, there's nothing for you to resolve: delete the cluster again to retry. See [Deleting a cluster](reference/index.md#deleting-a-cluster).

## If something was left behind

The cluster is gone, and what it left stays in your project until you delete it:

- **Volumes and snapshots** are always kept. They carry the tag `csi.origincloud.eu/cluster` with the cluster's id. List a deleted cluster's:

  ```sh
  origin pvs list-volumes -o json \
    | jq -r '.[] | select(.tags["csi.origincloud.eu/cluster"] == "<cluster-id>") | .name'
  origin pvs list-snapshots -o json \
    | jq -r '.[] | select(.tags["csi.origincloud.eu/cluster"] == "<cluster-id>") | .name'
  ```

  See [Delete a volume](../storage/volumes/delete.md) and [Delete a snapshot](../storage/snapshots/delete.md). One without this tag, but with `csi.origincloud.eu/volume-name` or `csi.origincloud.eu/snapshot-name`, was created before clusters set it: make sure that no other cluster uses it.
- **Load balancers, target groups and Floating IPs** are left only if Origin Cloud wasn't allowed to delete them, such as when the Kubernetes service agent's binding `roles/kubernetes.node-pool-agent` was removed from the project, or if something else still uses them, such as a load balancer of your own that forwards to the target group, or a network interface that you associated one of the Floating IPs with. The cluster's delete succeeds all the same. They carry the tag `ccm.origincloud.eu/cluster` with the cluster's id. See [Delete a network load balancer](../network/load-balancing/delete.md).
- **Security groups of the nodes** are left only if Origin Cloud wasn't allowed to delete them. They carry the tag `kubernetes.origincloud.eu/cluster` with the cluster's id.

## Delete only a node pool

To keep the cluster, delete a single node pool. Its nodes are drained and terminated in the same way:

```sh
origin kubernetes delete-node-pool --cluster <cluster-id> --node-pool <node-pool-id> --yes
```

The security group that Origin Cloud created for the cluster's nodes in the VPC stays until you delete the cluster. To delete the VPC before that, first delete the group, once no node pool of the cluster is left in the VPC.

## Related

- [Deleting a cluster](reference/index.md#deleting-a-cluster): the order of the steps and what can hold them up.
- [Pricing](index.md#pricing)
