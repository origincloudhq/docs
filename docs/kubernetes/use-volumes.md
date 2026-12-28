---
id: use-volumes
title: Use a persistent volume in a managed cluster
nav_title: Use a volume
description: Claim persistent storage for a Pod in a managed cluster, check that its data outlives the Pod, and learn what deletes the volume.
page_type: task
parent: home
nav_order: 36
tags: [kubernetes, storage, volumes]
last_reviewed: 2026-12-23
---

# Use a persistent volume in a managed cluster

A `PersistentVolumeClaim` gets a [volume](../storage/volumes/index.md) in the cluster's project. A managed cluster runs the CSI driver for you and has a default `StorageClass`, `origin-gp1`, so there's nothing to install. The volume counts against the project's storage quota and is billed like any other.

## Before you begin

- The cluster has a [node pool](add-node-pool.md) whose nodes are `Ready`.
- You're [signed in](sign-in.md) with `roles/kubernetes.developer` or `roles/kubernetes.admin`.

## Claim a volume

1. Create a claim and a Pod that uses it, in a file `data.yaml`:

   ```yaml
   apiVersion: v1
   kind: PersistentVolumeClaim
   metadata:
     name: data
   spec:
     accessModes: [ReadWriteOnce]
     resources:
       requests:
         storage: 10Gi
   ---
   apiVersion: v1
   kind: Pod
   metadata:
     name: data-test
   spec:
     containers:
       - name: app
         image: busybox:stable
         command: ["sh", "-c", "date >> /data/started; sleep infinity"]
         volumeMounts:
           - name: data
             mountPath: /data
     volumes:
       - name: data
         persistentVolumeClaim:
           claimName: data
   ```

   ```sh
   kubectl apply -f data.yaml
   ```

2. Wait until the Pod is ready. The claim stays `Pending` until a Pod uses it, because the volume is created in the zone of that Pod's node:

   ```sh
   kubectl wait --for=condition=Ready pod/data-test --timeout=5m
   kubectl get pvc data
   ```

   The claim is `Bound`.

3. Replace the Pod, and check that the data is still there:

   ```sh
   kubectl delete pod data-test
   kubectl apply -f data.yaml
   kubectl wait --for=condition=Ready pod/data-test --timeout=5m
   kubectl exec data-test -- cat /data/started
   ```

   The file has one line for each start of the Pod.

## What to know before you rely on it

- **One node at a time.** A volume supports `ReadWriteOnce` and `ReadWriteOncePod`, not `ReadWriteMany`.
- **One zone.** A Pod that uses the claim runs only on nodes in the volume's zone.
- **24 volumes per node.** A Pod that needs one more is scheduled to another node.
- **A volume never shrinks.** You can [expand it](../storage/kubernetes/expand.md) while its Pod runs.

> **Important:** With `origin-gp1`, deleting the claim deletes the volume and its data. Deleting the cluster doesn't delete its volumes: they stay in your project, and are billed, until you delete them. Their tag `csi.origincloud.eu/cluster` holds the cluster's id. See [Delete a cluster](delete-cluster.md).

## Related

- [Storage classes and topology](../storage/kubernetes/storage-classes.md): the default class, and how to keep a volume when its claim is deleted.
- [Snapshot and restore a persistent volume](../storage/kubernetes/snapshots.md)
- [Troubleshoot the Origin CSI driver](../storage/kubernetes/troubleshooting.md)
