---
id: reference
title: Managed Kubernetes reference
nav_title: Reference
description: The supported Kubernetes versions and the skew rule, every Cluster and NodePool method and field, the roles and their rights inside a cluster, the limits and the errors.
page_type: reference
parent: home
nav_order: 100
tags: [kubernetes, reference, api]
last_reviewed: 2026-12-31
---

# Managed Kubernetes reference

This page describes the API that manages clusters and their node pools as Origin Cloud resources. What you do inside a cluster goes through the cluster's own Kubernetes API, at its `endpoint`.

## Supported versions

A cluster or node pool names a Kubernetes minor version. Origin Cloud chooses the patch release:

| Minor version | Control plane release |
|---|---|
| `1.37` | 1.37.4 |
| `1.36` | 1.36.8 |
| `1.35` | 1.35.12 |

Another version is refused with `BAD_REQUEST`, and the message lists the supported ones.

**Version skew.** A node pool runs its cluster's minor version or the one before it, never a newer one. A cluster and a node pool each go up one minor version at a time, and never down:

| Cluster | Node pools may run |
|---|---|
| `1.37` | `1.37`, `1.36` |
| `1.36` | `1.36`, `1.35` |
| `1.35` | `1.35` |

So the cluster is upgraded first, then its node pools, and the cluster can go further only once every node of every pool runs its version. A request that breaks the rule is refused with `CONFLICT`. See [The order of an upgrade](../upgrade-cluster.md#the-order-of-an-upgrade).

## Tools

### CLI

[`origin kubernetes` commands](cli.md) lists every command with its flags.

### SDKs

The Go SDK from v0.118.0, the Rust SDK from v0.116.0 and the TypeScript SDK from v0.124.0 have a Managed Kubernetes client, with the cluster and node pool [methods](#api-methods) you call yourself.

### MCP tools

The `kubernetes` toolset of the [hosted MCP server](../../platform/access/hosted-mcp.md) manages clusters and node pools, one tool for each method:

| Tools | Do |
|---|---|
| `kubernetes_list_clusters`, `kubernetes_get_cluster` | Read clusters. |
| `kubernetes_create_cluster`, `kubernetes_update_cluster` | Create a cluster, and change its tags or its `endpointAllowList`. |
| `kubernetes_delete_cluster` | Deletes a cluster, with its node pools, their nodes and everything stored in it. Marked destructive. |
| `kubernetes_list_node_pools`, `kubernetes_get_node_pool` | Read a cluster's node pools. |
| `kubernetes_create_node_pool`, `kubernetes_update_node_pool` | Create a node pool, and change its `kubernetesVersion`, `nodeCount`, `autoscaling`, `nodeLabels` or `tags`. Raising `nodeCount` launches instances billed in the project, and so does an upgrade. |
| `kubernetes_delete_node_pool` | Deletes a node pool and its nodes' instances. Marked destructive. |
| `kubernetes_get_break_glass_credentials` | Issues a one-hour cluster-administrator kubeconfig, which the agent then sees. See [Get break-glass credentials](../break-glass.md). |
| `kubernetes_generate_node_join_token` | For a node as it boots: refused for you and your agent. See [How nodes join](#how-nodes-join). |
| `kubernetes_get_operation`, `kubernetes_wait_operation` | Read an [operation](#operations), and wait up to 60 seconds for it to be done. |

A tool that creates, changes or deletes answers with its operation once it's done, or, when that takes longer, with `done` false: the agent then waits for it with `kubernetes_wait_operation`. Each tool needs the permission of its [method](#api-methods), as the API checks it.

The [MCP server of the `origin` CLI](../../platform/access/mcp.md), `origin mcp serve`, has the toolset too. In CLI version 7.5.0, its `kubernetes_update_cluster` also changes the cluster's `kubernetesVersion`, and it has two more tools: `kubernetes_remove_nodes` removes [chosen nodes](#removing-chosen-nodes), though it isn't marked destructive, and `kubernetes_resize_node_pool` is the [autoscaler's method](#autoscaling-settings).

## Call the Managed Kubernetes API

The Managed Kubernetes API answers at `https://kubernetes.origincloudapis.eu`, and at the regional name `https://kubernetes.eu-central1.origincloudapis.eu`. It's a preview (`v1beta1`): names and fields may still change. Every request carries an access token; with the `origin` CLI logged in, `origin id token --as-header --raw` prints the header. See [Use the REST APIs](../../platform/access/api.md).

```sh
curl -sS https://kubernetes.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/clusters \
  -H "$(origin id token --as-header --raw)"
```

Clusters are regional: a request names the region the cluster is in, `eu-central1`, and a list covers the region. A cluster's name doesn't change with the zone its control plane runs in, which is `eu-central1-az1` today. See [Availability and scope](../index.md#availability-and-scope).

## Resource names

| Resource | Name |
|---|---|
| Cluster | `projects/<project-id>/regions/<region>/clusters/<cluster-id>`, where `<cluster-id>` is `cls-` followed by an id the platform assigns |
| Node pool | `projects/<project-id>/regions/<region>/clusters/<cluster-id>/nodePools/<node-pool-id>`, where `<node-pool-id>` is `np-` followed by an id the platform assigns |
| Operation | `projects/<project-id>/regions/<region>/operations/<operation-id>` |

A node pool's name is regional like its cluster's; the zone its nodes run in is its `zone` field. Outside the Managed Kubernetes API, such as in a role binding's list of resources or in the audit log, a cluster or a node pool is named by its full name, `//kubernetes.origincloudapis.eu/` followed by its name.

## API methods

Paths are relative to `https://kubernetes.origincloudapis.eu/v1beta1/`, and `<cluster>` stands for `projects/<project-id>/regions/<region>/clusters/<cluster-id>`. Every permission is checked on the cluster, except listing and creating clusters, which are checked on the project.

| Method | HTTP | Permission | Does |
|---|---|---|---|
| `ListClusters` | `GET projects/<project-id>/regions/<region>/clusters` | `kubernetes.cluster.list` | The project's clusters in the region, oldest first. |
| `GetCluster` | `GET <cluster>` | `kubernetes.cluster.get` | One cluster. |
| `CreateCluster` | `POST projects/<project-id>/regions/<region>/clusters` | `kubernetes.cluster.create` | Creates a cluster from the body's `kubernetesVersion` and optional `tags` and `endpointAllowList`. Answers with an [operation](#operations). The cluster is `PROVISIONING` at once; the operation is done once it's `RUNNING`, with the cluster as its `response`, or failed once it's `FAILED`. |
| `UpdateCluster` | `PATCH <cluster>?updateMask=<fields>` | `kubernetes.cluster.update` | Changes the fields `updateMask` names: `tags`, `endpointAllowList` and `kubernetesVersion`, one or more of them, such as `updateMask=endpointAllowList`; `*` is all three, and leaves the version as it is when the body has none. Each is replaced whole. Answers with the changed cluster at once; a changed `endpointAllowList` makes a `RUNNING` cluster `UPDATING` until its endpoint follows it, and a new `kubernetesVersion` until its control plane runs it. A `DELETING` cluster can't be changed, and a `FAILED` cluster's `endpointAllowList` can't be changed. |
| `DeleteCluster` | `DELETE <cluster>` | `kubernetes.cluster.delete` | Deletes the cluster: its node pools and their nodes first, then its control plane, its endpoint and everything stored in its datastore, for good, and then the load balancers and Floating IPs its cloud controller manager created. Volumes and snapshots are kept. Answers with an [operation](#operations). The cluster and its node pools are `DELETING` at once, and the node pools' running operations fail. See [Deleting a cluster](#deleting-a-cluster). |
| `GetBreakGlassCredentials` | `GET <cluster>:getBreakGlassCredentials` | `kubernetes.cluster.get_break_glass_credentials` | A `kubeconfig` that signs in to a `RUNNING` or `UPDATING` cluster as a cluster administrator (`system:masters`), with a client certificate naming you that expires at `expireTime`, at most one hour later. Every call issues a new certificate and is recorded in the audit log. See [Get break-glass credentials](../break-glass.md). |
| `GenerateNodeJoinToken` | `POST <cluster>:generateNodeJoinToken` | None: an instance credential only | Called by a node as it boots, not by you. Answers the cluster's `endpoint`, its `clusterCaCertificate` and a bootstrap `token`, issued once per instance, which expires at `expireTime`, 15 minutes later. See [How nodes join](#how-nodes-join). |

Every method that changes something takes a `requestId`, a UUID: a repeat with the same id answers as the first request did and changes nothing again. A repeated `CreateCluster` answers the first request's operation instead of creating a second cluster. Deleting a cluster that's already `DELETING` succeeds and changes nothing.

### How nodes join

A node pool's instances join their cluster on their own. Each instance's user data names its cluster, and nothing secret. As the instance boots, its image calls `GenerateNodeJoinToken` with the instance's own credential and joins with the token it gets back.

Only an instance of one of the cluster's node pools can get a token. It must run as the cluster's node service account, and the pool must have launched it. Any other caller is refused with `PERMISSION_DENIED`, including your own token, a service account key's token and another instance. Each instance gets one token, at its first call. A second call is refused with `FAILED_PRECONDITION`. The token can only register the instance it was issued to, under that instance's own hostname. It is removed from the cluster shortly after the instance's node has registered, and it expires 15 minutes after it was generated. Origin doesn't keep it.

An instance that got its token but didn't join, for example because its boot failed, can't get another one. Its node pool replaces it: an instance that hasn't registered as a node in the cluster within 20 minutes of its launch is terminated, and the node pool launches a new one in its place. While the cluster's API server doesn't answer, no instance is replaced for this.

After 3 failed joins in a row, the node pool is `FAILED`, its `stateReason` says that its nodes don't join, its operation fails, and it launches no more instances. A node that registers starts the count again. The instances the node pool still has stay, and are billed, until you delete it. Check that the node pool's subnet and security groups let its nodes reach the cluster's endpoint, then delete the node pool and create it again.

This is only about nodes that never joined. A node that registered and is later missing from the cluster isn't replaced.

### Deleting a cluster

A cluster's delete removes its node pools before its control plane, so the control plane stays up while their nodes go. While the cluster is `DELETING`, its `stateReason` says how far the delete has got:

1. `deleting 2 node pools, 5 nodes left` while node pools are left, updated as their nodes and the node pools go.
2. `removing the control plane` once no node pool is left.

Once the control plane is gone, the network load balancers, listeners, target groups and Floating IPs in the project whose tag `ccm.origincloud.eu/cluster` is the cluster's id are deleted too. If one can't be, because the Kubernetes service agent's binding was removed or something else uses it, it stays in your project and the cluster is deleted all the same. The security groups created for the cluster's nodes are deleted last; one that something else is still associated with holds the delete up, and fails it after 30 minutes. Volumes and snapshots are never deleted with the cluster. See [If something was left behind](../delete-cluster.md#if-something-was-left-behind).

The operation is done once the cluster is gone, after which reading it answers `NOT_FOUND`. Each node is drained before its instance is terminated, as when you delete a node pool (see [Node pool methods](#node-pool-methods)).

```mermaid
stateDiagram-v2
    accTitle: A cluster's delete
    accDescr: DeleteCluster makes a cluster DELETING. Its node pools and their nodes go first, then its control plane, then its load balancers, and then the cluster is gone. If a node pool or one of the cluster's service accounts can't be removed, or the control plane isn't gone 30 minutes after the delete began, the cluster is FAILED until it's deleted again.
    [*] --> DELETING: DeleteCluster
    DELETING --> DELETING: node pools and their nodes go
    DELETING --> [*]: control plane and load balancers removed
    DELETING --> FAILED: a node pool or a service account couldn't be removed
    DELETING --> FAILED: control plane not gone after 30 minutes
    FAILED --> DELETING: DeleteCluster again
```

If a node pool can't be removed, such as when the Kubernetes service agent's binding `roles/kubernetes.node-pool-agent` was removed from the project, the cluster is `FAILED`, its control plane kept, and the operation fails. The `stateReason` names the node pool and why it couldn't be removed; for a missing binding, it names the binding and how to bind it again. Once that's resolved, delete the cluster again: the node pool is `DELETING` again, and the delete goes on from where it stopped.

The cluster's service accounts and their bindings are removed on behalf of whoever deleted the cluster: a user, or a service account of the organization or of a project. IAM checks that they still hold `kubernetes.cluster.delete` on the cluster. If they don't, the cluster is `FAILED`, and its `stateReason` says so without naming who was refused. Delete the cluster again as someone who holds it: its accounts are then removed on their behalf. A delete that Origin Cloud makes itself, not a user or a service account, is made on behalf of the cluster's creator.

If the control plane isn't gone 30 minutes after the delete began, the cluster is `FAILED` and the operation fails. The `stateReason` is `the cluster couldn't be deleted; Origin Cloud has been alerted. Delete it again to retry.` You don't need to resolve anything: delete the cluster again, and the delete has another 30 minutes. The cluster is billed until it's gone.

### Node pool methods

`<node-pool>` stands for `<cluster>/nodePools/<node-pool-id>`. `GetNodePool`, `UpdateNodePool`, `ResizeNodePool`, `RemoveNodes` and `DeleteNodePool` are checked on the node pool; `ListNodePools` and `CreateNodePool` on its cluster.

| Method | HTTP | Permission | Does |
|---|---|---|---|
| `ListNodePools` | `GET <cluster>/nodePools` | `kubernetes.node_pool.list` | The cluster's node pools, oldest first. |
| `GetNodePool` | `GET <node-pool>` | `kubernetes.node_pool.get` | One node pool. |
| `CreateNodePool` | `POST <cluster>/nodePools` | `kubernetes.node_pool.create` | Creates a node pool from the body's [fields](#node-pool-fields). Answers with an [operation](#operations). The node pool is `PROVISIONING` at once; the operation is done once it's `RUNNING`, with every node registered in the cluster and the node pool as its `response`, or failed once it's `FAILED`. |
| `UpdateNodePool` | `PATCH <node-pool>?updateMask=<fields>` | `kubernetes.node_pool.update` | Changes the fields `updateMask` names: any of `kubernetesVersion`, `nodeCount`, `autoscaling`, `nodeLabels` and `tags`, comma-separated, such as `updateMask=nodeCount,tags`. `*` is all five, but leaves the version and `autoscaling` as they are when the body has none, and `nodeCount` while [autoscaling](#autoscaling-settings) is on. `nodeLabels` and `tags` are replaced whole. A new `kubernetesVersion` [upgrades the nodes one by one](../upgrade-node-pools.md). Answers with an [operation](#operations), done once the node pool is `RUNNING` again, with every node registered in the cluster and the node pool as its `response`, or failed once it's `FAILED`, its upgrade pauses or its nodes [can't be launched](../add-node-pool.md#if-nodes-cant-be-launched). |
| `ResizeNodePool` | `POST <node-pool>:resize` | `kubernetes.node_pool.resize` | The cluster autoscaler's method: changes the `nodeCount` of a node pool whose [autoscaling](#autoscaling-settings) is on. Answers with an [operation](#operations), as `UpdateNodePool` does. |
| `RemoveNodes` | `POST <node-pool>:removeNodes` | `kubernetes.node_pool.remove_nodes` | Removes the nodes whose instances the body's `instances` lists, each by its full name, and lowers `nodeCount` by them. See [Removing chosen nodes](#removing-chosen-nodes). Answers with an [operation](#operations), done once the nodes are gone and the node pool is `RUNNING` again, with the node pool as its `response`, or failed as an update's. |
| `DeleteNodePool` | `DELETE <node-pool>` | `kubernetes.node_pool.delete` | Deletes the node pool and its nodes' instances, for good. Answers with an [operation](#operations). The node pool is `DELETING` at once; the operation is done once it's gone. |

A node pool's nodes are instances in the cluster's project, billed as instances. Creating a node pool, raising its `nodeCount`, also through `autoscaling`, and changing its `kubernetesVersion` needs the project's organization to be in good standing and its billing account to have a verified payment method; lowering `nodeCount`, removing nodes, or changing only `nodeLabels` or `tags`, doesn't. The nodes count against the project's [compute quotas](../../platform/reference/limits.md) when they're launched.

Origin Cloud keeps a node pool at its `nodeCount`. Its nodes appear among the project's instances in the node pool's zone, launched by the Kubernetes service agent, `//iam.origincloudapis.eu/serviceAgents/kubernetes`, as their `creator`. Each runs as the cluster's node service account, from the image family of the node pool's `kubernetesVersion`, and carries these tags:

| Tag | Value |
|---|---|
| `kubernetes.origincloudapis.eu/cluster` | The cluster's full name |
| `kubernetes.origincloudapis.eu/node-pool` | The node pool's full name |
| `ccm.origincloud.eu/cluster` | The cluster's id |
| `origin:name` | The node pool's id and a number, such as `np-4pXFm2RvUq9-3` |

The cluster's cloud controller manager knows its nodes by `ccm.origincloud.eu/cluster`: a node whose instance lacks it gets no load balancer traffic. If the tag is missing or changed, the Kubernetes service sets it again within about a minute and leaves the instance's other tags as they are. Nodes launched before this tag existed get it the same way.

Don't change or delete these instances yourself. A node that's deleted is launched again within about a minute, and the node pool is `UPDATING` until the new node has registered in the cluster. Lowering `nodeCount`, removing nodes or deleting the node pool drains each node before its instance is terminated: the node is cordoned and labeled `node.kubernetes.io/exclude-from-external-load-balancers`, and its pods are evicted through the Eviction API, so your PodDisruptionBudgets are respected. DaemonSet pods and static pods stay. Once no pod that has to leave is left and the node has left the cluster's load balancers, for which it has up to 3 minutes, the instance is terminated, and its `Node` object is deleted after it. A drain that hasn't finished within 15 minutes of its start, because a PodDisruptionBudget doesn't allow an eviction, a pod doesn't leave, or the cluster's API server doesn't answer, is cut short: the instance is terminated with the pods still on it. During an upgrade it isn't: the [upgrade pauses](../upgrade-node-pools.md#resolve-a-paused-upgrade) instead, as it does for a node that can't be launched or doesn't join. Give your PodDisruptionBudgets enough room for a node to go, and your pods a `terminationGracePeriodSeconds` well under 15 minutes.

If a node can't be launched, because a compute quota is used up, there's no capacity for its instance type, or the image isn't available, what happens depends on whether the node pool has been `RUNNING` before:

- **It has:** it keeps its nodes and stays `UPDATING`, its operation fails with `FAILED_PRECONDITION`, and the launch is [tried again](../add-node-pool.md#if-nodes-cant-be-launched), after a minute at first, then after longer each time, up to 15 minutes.
- **It hasn't:** it's `FAILED`, and its operation fails with `INTERNAL`. A first node whose instance is launched and then fails is replaced first; after 3 such failures in a row, the node pool is `FAILED`.

In both cases, `stateReason` says why. If the Kubernetes service agent's bindings in the project were removed, the node pool is `FAILED` too, but its operations fail with `FAILED_PRECONDITION`, and the `stateReason` names the bindings and how to restore them. A node pool whose nodes don't join the cluster is `FAILED` as well (see [How nodes join](#how-nodes-join)).

During the preview, a node pool's nodes run in the region's first zone only, `eu-central1-az1` in `eu-central1`. A node pool created in another zone is `FAILED`, and its `stateReason` names the zone it can use.

#### Removing chosen nodes

When you lower `nodeCount`, Origin Cloud picks the nodes that go. `RemoveNodes` removes the ones you name, and launches none in their place. Its body:

| Field | Description |
|---|---|
| `instances` | Required. The nodes' instances, by their full names, `//compute.origincloudapis.eu/projects/<project-id>/zones/<zone>/instances/<instance-id>`. The node pool's [`nodes`](#nodes) lists them. A node's `spec.providerID` in the cluster is `origincloud://` followed by the same `projects/…` path. |
| `requestId` | Optional. A UUID. A repeat with the same one answers with the first request's operation. |

The nodes are recorded and `nodeCount` is lowered in one step, and each node is drained as described above. A node that is being removed already isn't counted again. Nor is one whose instance is already being deleted, or was, for another reason: if it failed, didn't join the cluster, or was deleted outside the node pool, it's still replaced, and `nodeCount` stays. A `nodeCount` you set afterwards doesn't bring the named nodes back: raising it launches new ones.

The request is refused, and nothing changes, with:

- `BAD_REQUEST` on `instances`, if it's empty or one of them isn't a node of this node pool.
- `CONFLICT`, while the node pool is `DELETING` or `FAILED`, or its nodes are being [upgraded](../upgrade-node-pools.md), a paused upgrade included.
- `CONFLICT`, if `nodeCount` would fall below the `minNodeCount` of the node pool's [autoscaling](#autoscaling-settings).

See [Remove specific nodes](../add-node-pool.md#remove-specific-nodes) for an example.

### Operations

`CreateCluster`, `DeleteCluster` and every node pool method that changes something answer with a long-running operation. Read it at the same host, with `kubernetes.cluster.get` on its cluster, or `kubernetes.node_pool.get` on its node pool:

| Method | HTTP | Does |
|---|---|---|
| `GetOperation` | `GET projects/<project-id>/regions/<region>/operations/<operation-id>` | The operation as it is now. |
| `WaitOperation` | `POST projects/<project-id>/regions/<region>/operations/<operation-id>:wait` | The operation once it's `done`, or once `timeout` has passed, at most 60 seconds, as it is then. Call it again until `done` is `true`. |

A done operation holds the result in `response`, the cluster or node pool for a create or an update and an empty object for a delete, or the failure in `error`. Its `metadata.target` is the full name of the cluster or node pool, and its `metadata.verb` is `create`, `update` or `delete`.

## Cluster fields

| Field | Description |
|---|---|
| `name` | The cluster's resource name. Its last segment, `cls-…`, is assigned by the platform. |
| `kubernetesVersion` | Required at creation. The Kubernetes minor version the control plane runs, `<major>.<minor>` such as `1.36`. It must be one of the [supported versions](#supported-versions). Changing it to the next minor version upgrades the control plane, which can't be undone: it shows the new version at once, and the API may serve the version before while the cluster is `UPDATING`. See [Upgrade a cluster's Kubernetes version](../upgrade-cluster.md). |
| `state` | Output only. `PROVISIONING`, `RUNNING`, `UPDATING`, `DELETING` or `FAILED`. See [States](#states). |
| `stateReason` | Output only. Why the cluster is `FAILED`, why the change an `UPDATING` cluster is making was refused or takes long, or how far a `DELETING` cluster's delete has got; empty otherwise. See [State reasons](#state-reasons). |
| `endpoint` | Output only. The URL of the cluster's Kubernetes API server, `https://<host>:<port>`. Empty until the cluster is first `RUNNING`; it doesn't change after. |
| `certificateAuthority` | Output only. The PEM of the certificate authority that signs the API server's certificate at `endpoint`. A kubeconfig trusts the API server through it, base64-encoded, as the cluster's `certificate-authority-data`. Empty until the cluster is first `RUNNING`. |
| `tags` | Labels of your own, at most 50. The `origin:name` tag is the cluster's name, which the console shows. See [Tags](../../platform/tags.md). |
| `endpointAllowList` | The IPv4 ranges the cluster's `endpoint` admits clients from, at most 40, each in CIDR notation, such as `203.0.113.0/24`; a single address is `/32`. Empty admits every source. A range with host bits set, such as `203.0.113.7/24`, is refused; a range listed twice is kept once, in the order you gave. See [Endpoint allow-list](#endpoint-allow-list). |
| `createTime` | Output only. When the cluster was created. |
| `creator` | Output only. The full name of the user or service account that created the cluster. |

### Endpoint allow-list

The endpoint admits only the listed ranges, each on the API server's port, `6443`, and konnectivity's, `8132`, and, outside the list, the public addresses the cluster's own nodes leave from and, on `6443`, the Kubernetes service that manages the cluster. Set the list when you create the cluster, or change it later:

```sh
curl -sS -X PATCH "https://kubernetes.origincloudapis.eu/v1beta1/projects/<project-id>/regions/eu-central1/clusters/<cluster-id>?updateMask=endpointAllowList" \
  -H "$(origin id token --as-header --raw)" \
  -H "content-type: application/json" \
  -d '{"endpointAllowList": ["203.0.113.0/24", "198.51.100.7/32"]}'
```

An empty list, `[]`, admits every source again. Only IPv4 ranges are accepted.

A changed list moves a `RUNNING` cluster to `UPDATING` until the endpoint follows it, and back to `RUNNING` once it does. The new ranges are admitted before the dropped ones are removed, so a client both lists admit is never cut off. If the change is refused, such as for the endpoint's rule limit, the cluster stays `UPDATING` with the reason in `stateReason` and is tried again. See [Restrict access to a cluster's API](../restrict-api-access.md).

### States

| State | Means |
|---|---|
| `PROVISIONING` | Its control plane is being brought up. |
| `RUNNING` | Its API answers at `endpoint`. |
| `UPDATING` | A change is under way: a new `endpointAllowList` being applied to its endpoint, an upgrade to a new `kubernetesVersion`, or both; its API keeps answering. If the change was refused, or an upgrade takes longer than 10 minutes, `stateReason` says why while it is tried again. |
| `DELETING` | Being deleted: its node pools first, then its control plane. `stateReason` says how far that has got. See [Deleting a cluster](#deleting-a-cluster). |
| `FAILED` | Its control plane couldn't be brought up or removed, or one of its node pools couldn't be removed; `stateReason` says why. Delete it, and delete it again if a delete failed. |

### State reasons

What a cluster's `stateReason` can say:

| State | `stateReason` | What to do |
|---|---|---|
| `FAILED` | `the control plane couldn't be created` | See the causes below. Then delete the cluster and create it again. |
| `FAILED` | `the control plane wasn't ready within 30 minutes` | The same. |
| `FAILED` | `the control plane couldn't be removed` | See the causes below. Then delete the cluster again. |
| `FAILED` | `the cluster couldn't be deleted; Origin Cloud has been alerted. Delete it again to retry.` | Delete the cluster again. See [Deleting a cluster](#deleting-a-cluster). |
| `FAILED` | `node pool … couldn't be deleted, so the cluster's control plane was kept`, with the node pool's own reason | Resolve what the node pool's reason names, then delete the cluster again. |
| `FAILED` | `the cluster couldn't be created or deleted` | The cause wasn't kept. Delete the cluster, and contact support with its name if that fails. |
| `UPDATING` | `the endpoint allow-list couldn't be applied and is tried again` | See the causes below. The endpoint keeps admitting what it admitted before. |
| `UPDATING` | `the control plane couldn't be upgraded to Kubernetes … and is tried again` | See the causes below. The cluster's API keeps answering. |
| `UPDATING` | `the control plane's upgrade to Kubernetes … is taking longer than 10 minutes and goes on; Origin Cloud has been alerted` | Nothing. |
| `DELETING` | `deleting 2 node pools, 5 nodes left` | Nothing: the delete goes on. |
| `DELETING` | `removing the control plane` | Nothing: the delete goes on. |
| `DELETING` or `FAILED` | `the security group of the cluster's nodes, …, can't be deleted: it is still associated with a network interface, a network load balancer or a private endpoint` | Remove the group from what you put it on. If the cluster is `FAILED`, delete it again. |

If both changes of an `UPDATING` cluster are held up, `stateReason` names both.

The reason goes on with its cause:

| Cause | What to do |
|---|---|
| `Origin Cloud has been alerted` | The fault is Origin Cloud's, and you can't resolve it. An `UPDATING` cluster goes on by itself once it's fixed. If a `FAILED` cluster fails the same way again, contact support with the cluster's name. |
| `the allow-list and the addresses the cluster's nodes leave from need more rules than its endpoint can hold` | Shorten the allow-list, or let the nodes leave from fewer addresses. See [Restrict access to a cluster's API](../restrict-api-access.md#if-the-change-is-refused). |
| `the cluster's own API server refused what Origin Cloud applies in it` | Check the cluster's admission webhooks and policies. If none refuses it, contact support with the cluster's name. |
| `IAM doesn't show projects/… to the Kubernetes service agent yet` | If the project is new, create the cluster again a little later. Otherwise restore the binding the reason names. |
| `IAM refused to bind the Kubernetes service agent` | The cluster's creator may no longer create clusters in the project. Create the cluster as someone who may. |
| `IAM refused to create` one of the cluster's service accounts | The cluster's creator may no longer create clusters in the project, or the service agent's binding is gone. Restore the one that is missing. |
| `IAM refused to make` a service account's role bindings | The cluster's creator may no longer create clusters in the project. Create the cluster as someone who may. |
| `IAM refused to delete` a service account, or `to remove` its role bindings | Whoever deleted the cluster may not delete clusters in the project. Delete it again as someone who may. |

## Node pool fields

| Field | Description |
|---|---|
| `name` | The node pool's resource name. Its last segment, `np-…`, is assigned by the platform. |
| `zone` | Required at creation, and fixed after it. The zone the nodes run in, by its full name, `//location.origincloudapis.eu/zones/<zone>`: a zone of the cluster's region. To spread a cluster's nodes over zones, create a node pool in each. |
| `kubernetesVersion` | The Kubernetes minor version the nodes run, `{major}.{minor}`, such as `1.36`: the cluster's `kubernetesVersion` or the minor version before it. At creation it must be one the region supports; left empty, it's the cluster's. It can be raised by one minor version at a time, up to the cluster's, and never lowered. While the nodes are [upgraded](../upgrade-node-pools.md), it's the version they're upgraded to. |
| `instanceType` | Required at creation, and fixed after it. Each node's instance type, by its full name, such as `//compute.origincloudapis.eu/instanceTypes/gp1.core.2`. |
| `nodeCount` | How many nodes the pool keeps, 0 to 100. 0, or left out, keeps the pool without nodes. While `autoscaling` is on, you can't change it. |
| `autoscaling` | The bounds the node count is kept within, `minNodeCount` (0 or more, 0 when left out) and `maxNodeCount` (required, at least `minNodeCount` and at most 100), and when a node is removed, `scaleDownUnneededDuration` and `scaleDownUtilizationThresholdPercent`. Left out, autoscaling is off. See [Autoscaling settings](#autoscaling-settings). |
| `subnet` | Required at creation, and fixed after it. The subnet the nodes are in, by its full name, `//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/subnets/<subnet-id>`: one of the cluster's project, in the pool's `zone`. Its VPC's IPv4 range must not overlap `10.244.0.0/16` or `10.96.0.0/16`, the cluster's Pod and Service ranges: see [Pod network and MTU](../index.md#pod-network-and-mtu). |
| `securityGroups` | Fixed at creation. The security groups the nodes are in, by their full names, `//network.origincloudapis.eu/projects/<project-id>/regions/<region>/securityGroups/<security-group-id>`, of the cluster's project and region. Left empty, the VPC's default security group when it has one. Every node is also in a security group that Origin Cloud creates for the cluster's nodes in that VPC, which isn't listed here: see [What the nodes' network needs](../add-node-pool.md#what-the-nodes-network-needs). |
| `bootVolumeSizeGib` | Fixed at creation. Each node's boot volume size in GiB, at least 20; 30 when left at 0. |
| `nodeLabels` | The Kubernetes labels every node carries, such as `workload: batch`, in Kubernetes's label syntax. Keys under `kubernetes.io/` and `k8s.io/` are refused. A new node gets them as it joins the cluster, before it counts as registered. A change of `nodeLabels` reaches the nodes the pool has too, without replacing them: labels you add or change are set, and labels you remove are taken off. Labels that you or the cluster's components set on a node stay. |
| `nodeTaints` | Fixed at creation. The Kubernetes taints every node carries, each a `key`, an optional `value` and an `effect`: `NO_SCHEDULE`, `PREFER_NO_SCHEDULE` or `NO_EXECUTE`. A node carries one taint per key and effect. A new node gets them as it joins the cluster, before it counts as registered. Other taints on the node stay. |
| `state` | Output only. `PROVISIONING`, `RUNNING`, `UPDATING`, `DELETING` or `FAILED`, as a cluster's [states](#states): `PROVISIONING` until its first nodes have registered in the cluster, `UPDATING` while nodes are added, removed, labelled or replaced, or [can't be launched](../add-node-pool.md#if-nodes-cant-be-launched), and `FAILED` when its first nodes couldn't be launched, its nodes couldn't be removed or don't join the cluster, or a binding of the Kubernetes service agent is missing. |
| `stateReason` | Output only. Why the node pool is `FAILED`. While it's `PROVISIONING` or `UPDATING`, how many of its nodes haven't registered in the cluster yet, such as `2 of 3 nodes not registered in the cluster yet`; during an upgrade, how many nodes run the new version, or why the upgrade is paused. While nodes can't be launched, the cause and when it's tried again. While a node's labels and taints can't be set, for example because an admission webhook of yours refuses the change, the node and the cause. Empty otherwise. |
| `upgrade` | Output only. Set while the nodes are [upgraded](../upgrade-node-pools.md) to `kubernetesVersion`, also while the upgrade is paused. Its `state` is `RUNNING` or `PAUSED`. A node pool being upgraded [doesn't scale](#autoscaling-settings). |
| `nodes` | Output only. The node pool's nodes, the first launched first: each one's `instance`, by its full name, and its `state`. See [Nodes](#nodes). |
| `tags` | Labels of your own, at most 50, on the node pool and not on its nodes. The `origin:name` tag is the name the console shows. See [Tags](../../platform/tags.md). |
| `createTime` | Output only. When the node pool was created. |
| `creator` | Output only. The full name of the user or service account that created the node pool. |

A `FAILED` node pool's `kubernetesVersion`, `nodeCount` and `nodeLabels` don't change; change its `tags`, or delete it.

### Nodes

`nodes` shows which instances are the node pool's nodes, and where each one stands. Whoever may read the node pool can read them: no permission in Compute is needed. A node is listed from when its instance has a name until the instance is gone. So `nodes` can hold fewer nodes than `nodeCount` while nodes are launched, and more while nodes are removed or upgraded.

| `state` | Meaning |
|---|---|
| `PROVISIONING` | The instance is starting, or hasn't registered in the cluster yet. |
| `RUNNING` | The instance is running and has registered in the cluster. It doesn't say whether Kubernetes shows the node as `Ready`. |
| `STOPPED` | The instance was stopped, or is stopping. The node keeps its place in the node pool, and none is launched for it. |
| `REMOVING` | The node is leaving the node pool: `RemoveNodes`, a lower `nodeCount`, an upgrade or the node pool's deletion chose it. It's `REMOVING` from then on, while it's drained and until its instance is gone. |
| `FAILED` | The instance failed, or didn't register in the cluster within 20 minutes of its launch. It's deleted, and another is launched while the node pool needs it. |

How old the answer can be depends on the change:

- **Nodes you remove**, with `RemoveNodes` or by deleting the node pool, are `REMOVING` at once.
- **Any other change** shows when Origin Cloud next looks at the instances: within seconds while the node pool is `PROVISIONING`, `UPDATING` or `DELETING`, and within about a minute while it's `RUNNING` or its upgrade is paused.
- **While the instances can't be read**, and in a `FAILED` node pool, the nodes are shown as they were last seen.

### Autoscaling settings

To turn autoscaling on, tune it, or find out why a node pool doesn't scale, see [Autoscale a node pool](../autoscale-node-pool.md).

With `autoscaling` set, a node pool's `nodeCount` belongs to the cluster autoscaler, within `minNodeCount` and `maxNodeCount`. Origin Cloud runs the Kubernetes [Cluster Autoscaler](https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler) in the control plane of every cluster that has such a node pool. It's there within a few minutes of the first node pool you turn autoscaling on for, and gone after the last.

- **It adds nodes** when a Pod can't be scheduled because no node has room for what it requests, and a node of the node pool would have. A node pool with a minimum of 0 grows from no nodes, too.
- **It removes a node** that has been unneeded for a while and whose Pods fit elsewhere. It evicts the Pods first and respects your PodDisruptionBudgets: a node whose Pods may not be evicted stays.

It goes by the Pods' resource requests, not by what they use, so set requests on your workloads. To see what it does, read its events on your Pods and nodes, and its status in the ConfigMap `cluster-autoscaler-status`:

```sh
kubectl -n kube-system get configmap cluster-autoscaler-status -o yaml
```

If the nodes it asks for [can't be launched](../add-node-pool.md#if-nodes-cant-be-launched), for a quota or missing capacity, it gives them up, tries another node pool that fits, and tries this one again later. Don't run a cluster autoscaler of your own for the same node pools.

- **Turn it on or change it:** set `autoscaling` when you create the node pool, or update it with `updateMask=autoscaling`. A node count outside the bounds moves to the nearest of them, which launches or removes nodes.
- **Change the number of nodes:** change `minNodeCount` or `maxNodeCount`. An update that names `nodeCount` is refused with `CONFLICT` while autoscaling is on, also for a count within the bounds.
- **Turn it off:** update with `updateMask=autoscaling` and a body without `autoscaling`. The node pool keeps the count it has.

While the node pool is being [upgraded](../upgrade-node-pools.md#change-the-node-pool-during-an-upgrade), it doesn't scale. That includes a paused upgrade, until its cause is resolved. You can still change `autoscaling`: the operation is done at once, and a node count outside the new bounds moves once the upgrade is done.

Two optional settings say how long and how little a node must be used before the autoscaler removes it. A pool for batch jobs can shrink fast, one for a web application slowly:

| Setting | Values | Default |
|---|---|---|
| `scaleDownUnneededDuration` | How long a node must be unneeded before it's removed: `60s` (1 minute) to `86400s` (24 hours), in whole seconds | `600s` (10 minutes) |
| `scaleDownUtilizationThresholdPercent` | The usage under which a node is unneeded, in percent of its allocatable CPU and memory: 1 to 100. The usage is what the Pods on the node request, not what they use, and both CPU and memory must be under the threshold. | 50 |

Another value is refused with `BAD_REQUEST`. Reading the node pool returns the values in effect, also when you set none. Changing these settings alone changes no node, and the node pool stays `RUNNING`.

An update replaces `autoscaling` whole: send every setting you want to keep, because one you leave out goes back to its default. To change only the threshold of a node pool that keeps 1 to 5 nodes and removes them after 30 minutes, send all four with `updateMask=autoscaling`:

```json
{
  "autoscaling": {
    "minNodeCount": 1,
    "maxNodeCount": 5,
    "scaleDownUnneededDuration": "1800s",
    "scaleDownUtilizationThresholdPercent": 70
  }
}
```

`ResizeNodePool` is how the autoscaler changes the count. Its body names the new `nodeCount` and the `expectedNodeCount`, the count the node pool has now. It's refused with `CONFLICT` when autoscaling is off, while the node pool is being upgraded, a paused upgrade included, when the node pool has another count than the expected one, and when the new count is outside the bounds. It never removes a node: a lower count only gives up nodes that aren't launched yet, and one below the nodes already launched is refused. To remove nodes, [name them](#removing-chosen-nodes): that lowers the count, but not below `minNodeCount`.

## Permissions and roles

The permissions are `kubernetes.cluster.<action>` and `kubernetes.node_pool.<action>`, with the actions `get`, `list`, `create`, `update` and `delete`. On a node pool, `remove_nodes` removes [chosen nodes](#removing-chosen-nodes). `kubernetes.node_pool.resize`, the cluster autoscaler's, changes the node count of an autoscaled node pool within its bounds. Three more permissions on a cluster are its access levels inside it, through the cluster's own Kubernetes API:

| Permission | Inside the cluster |
|---|---|
| `kubernetes.cluster.access_admin` | Kubernetes's `cluster-admin` role: every object in every namespace |
| `kubernetes.cluster.access_edit` | Kubernetes's `edit` role, in every namespace: change workloads, but not roles or role bindings. It also reads secrets and runs pods as any service account, so it reaches what those service accounts may do: grant it as you would `access_admin` |
| `kubernetes.cluster.access_view` | Kubernetes's `view` role: read workloads, but not secrets |

Each is checked on the cluster, so a binding on the project covers every cluster in it. They're read at every sign-in; see [Cluster access with Origin Cloud roles](../access-control.md) and [Sign in to a cluster](../sign-in.md).

One more permission, `kubernetes.cluster.get_break_glass_credentials`, issues a short-lived cluster-administrator kubeconfig for when signing in through Origin IAM fails; see [Break-glass credentials](../break-glass.md).

The Managed Kubernetes roles, assignable org-wide, on one project, or on a list of clusters and node pools:

| Role | Permissions | Inside a cluster | For |
|---|---|---|---|
| `roles/kubernetes.admin` | `get`, `list`, `create`, `update`, `delete` of each, `kubernetes.node_pool.remove_nodes`, `kubernetes.node_pool.resize`, and `kubernetes.cluster.get_break_glass_credentials` | `access_admin`, `access_edit`, `access_view` | Full control of a project's clusters and node pools, and break-glass access to the clusters |
| `roles/kubernetes.developer` | `get`, `list` of each | `access_edit`, `access_view` | Finding and reading clusters, and changing workloads in them |
| `roles/kubernetes.viewer` | `get`, `list` of each | `access_view` | Reading clusters, node pools and workloads |
| `roles/kubernetes.cluster-autoscaler` | `kubernetes.node_pool.get`, `kubernetes.node_pool.list`, `kubernetes.node_pool.resize` and `kubernetes.node_pool.remove_nodes` | None | A cluster's autoscaler: resizing autoscaled node pools and removing chosen nodes |

`roles/owner` holds every access level and `kubernetes.cluster.get_break_glass_credentials`; no role but it and `roles/kubernetes.admin` holds the latter. `roles/viewer` holds no access level, so it reads a cluster but can't sign in to it.

The other permissions govern clusters and node pools as Origin Cloud resources. A binding limited to a list of resources grants on those alone. Listing a cluster covers that cluster and all its node pools, including those created later. It grants nothing on `ListClusters` and `CreateCluster`, which act on the project, nor on another cluster. Listing a node pool covers that pool alone: nothing on its cluster or the cluster's other node pools. See [Built-in roles](../../iam/roles.md) and [Assign roles](../../iam/assign-roles.md).

## Limits

| Limit | Value |
|---|---|
| Clusters in an organization | 5, unless Origin Cloud support has raised it |
| Clusters in a project | No limit of its own, unless support has set one |
| Tags on a cluster or a node pool | 50 |
| Ranges in a cluster's `endpointAllowList` | 40, counted after duplicates are removed |
| Nodes in a node pool | 100, for `nodeCount` and for the `maxNodeCount` of its `autoscaling`. The nodes are instances, so the project's compute quotas can stop a node pool earlier |
| Node pools in a cluster | No limit of its own |
| Page size | 50 by default, at most 500 |

A cluster counts against the limits in every state, `DELETING` included, until it's gone. The cluster quota isn't returned by `GetOrganizationQuota`, and a project budget you set with `UpdateProjectQuota` doesn't cover clusters; the refusal message states the limit. See [Quotas and limits](../../platform/reference/limits.md).

## Errors

| Code | When |
|---|---|
| `BAD_REQUEST` | A malformed name or field; a cluster's `kubernetesVersion` missing; a cluster's or a node pool's `kubernetesVersion` malformed or not supported in the region; a node pool's `zone`, `instanceType` or `subnet` missing, or naming a resource of another project, region or zone; a node pool create or update whose `subnet` is in a VPC that overlaps the cluster's Pod or Service range, or a create whose `subnet` doesn't exist; a taint without an `effect`; a label or taint key that isn't Kubernetes syntax; a `bootVolumeSizeGib` under 20; a negative `nodeCount`, `minNodeCount` or `maxNodeCount`; a `nodeCount` or `maxNodeCount` above 100; a `minNodeCount` above the `maxNodeCount`; a `scaleDownUnneededDuration` or `scaleDownUtilizationThresholdPercent` [out of its range](#autoscaling-settings); an `endpointAllowList` range that isn't IPv4 CIDR notation or has host bits set, or more than 40 ranges; a `requestId` that isn't a UUID; an `updateMask` missing or naming a field that can't change; or more than 50 tags. The error names the field. |
| `QUOTA_EXCEEDED` | A cluster create past the cluster quota. Nothing was created. The `status` is `RESOURCE_EXHAUSTED`. |
| `PAYMENT_METHOD_REQUIRED` | A cluster or node pool create, or a raise of a node pool's `nodeCount`, also through its `autoscaling`, or change of its `kubernetesVersion`, in a project whose billing account has no verified payment method. |
| `NOT_FOUND` | The cluster, the node pool or the operation doesn't exist. |
| `CONFLICT` | The state doesn't allow the change, such as changing the tags of a `DELETING` cluster or the `endpointAllowList` of a `FAILED` one, resizing a `FAILED` node pool, or creating a node pool in a `DELETING` cluster; changing the `nodeCount` of a node pool whose `autoscaling` is on, or a `ResizeNodePool` that [autoscaling](#autoscaling-settings) doesn't allow; a `RemoveNodes` during an upgrade or below the minimum of the node pool's `autoscaling`; a cluster's new `kubernetesVersion` that skips a minor version, is older than the present one, comes while the cluster isn't `RUNNING`, or would leave a node pool's nodes more than one minor version behind (the message names the node pool); a node pool create whose `kubernetesVersion` is newer than the cluster's, or more than one minor version older; a node pool update whose `kubernetesVersion` is older than the node pool's, newer than the one the cluster's control plane serves, or skips a minor version, for the node pool or for a node its last upgrade hasn't replaced yet; a node pool create, update, resize, removal of nodes or delete after the Kubernetes service agent's binding in the project was removed (the message names the binding and how to restore it); break-glass credentials for a cluster that isn't `RUNNING` or `UPDATING`; or a `requestId` already used for another request. |
| `FORBIDDEN` | The caller lacks the method's permission on the cluster, the node pool or the project. |
| `INSUFFICIENT_CAPACITY` | Retryable: a cluster create when the region has no room for another control plane right now. Nothing was created and no operation started. The `status` is `RESOURCE_EXHAUSTED`. Try again later, or create the cluster in another region. |
| `SERVICE_UNAVAILABLE` | Retryable: the Managed Kubernetes service can't be reached, a create couldn't count the clusters against the quota, a node pool's VPC couldn't be read, or break-glass credentials couldn't be issued because the cluster's control plane can't be reached. |

See [Error codes](../../platform/reference/errors.md) for how errors are returned.

## Related

- [What is Origin Cloud Managed Kubernetes?](../index.md)
- [Quotas and limits](../../platform/reference/limits.md)
