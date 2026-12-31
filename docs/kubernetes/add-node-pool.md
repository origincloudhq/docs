---
id: add-node-pool
title: Add a node pool to a cluster
nav_title: Add a node pool
description: Give a cluster worker nodes by creating a node pool in a subnet of your VPC, check that the nodes join, change how many there are, and remove specific ones.
page_type: task
parent: home
nav_order: 32
tags: [kubernetes, instances, networking]
last_reviewed: 2026-12-31
---

# Add a node pool to a cluster

A node pool is a group of identical worker nodes. Its nodes are ordinary instances in the cluster's project and in a subnet of your VPC, and they're billed as instances. Origin Cloud launches them, joins them to the cluster and keeps the node pool at its `nodeCount`. You set that count yourself, or [turn autoscaling on](autoscale-node-pool.md) to have it follow what your Pods request.

## Before you begin

- The cluster is `RUNNING`, and you hold `kubernetes.node_pool.create` on it, for example through `roles/kubernetes.admin`. See [Create a cluster](create-cluster.md).
- The project's [compute quotas](../platform/reference/limits.md#compute) have room for the nodes.
- A subnet and a security group that fit. See the next section.
- The `origin` CLI, version 7.5.0 or later, is logged in, with a [default project, zone and region](../platform/access/cli.md#set-a-default-project-zone-and-region) set. The commands below take the cluster's id, `cls-…`; `origin kubernetes list-clusters` lists your clusters.

### What the nodes' network needs

- **Zone:** the subnet is in `eu-central1-az1`. During the preview, nodes run in that zone only.
- **Address range:** the subnet's VPC doesn't overlap `10.244.0.0/16` or `10.96.0.0/16`, which every cluster uses for its Pods and Services. See [Pod network and MTU](index.md#pod-network-and-mtu).
- **A way out:** each node needs a public IPv4 address to leave from, to reach the cluster's endpoint. Use a subnet that assigns public IPs, or one that routes through a [NAT gateway](../network/internet-access/nat-gateways.md).
- **Security group:** the nodes' security groups allow all traffic between the nodes, and all outbound traffic. Pod traffic, the metrics of the kubelets and more pass between nodes.

Your project's [default VPC](../network/vpcs/default-vpc.md) meets the last two: its subnet assigns public IPs, and its default security group has these rules. That group also admits SSH, HTTP, HTTPS and ICMP from anywhere. In a VPC you created, make a group for the nodes, because without one they pass no traffic and never join:

```sh
origin network create-security-group \
  --vpc //network.origincloudapis.eu/projects/<project-id>/regions/eu-central1/vpcs/<vpc-id> \
  --tag origin:name=my-cluster-nodes
origin network create-security-group-rule --security-group <security-group-id> \
  --direction INGRESS --protocol ALL --same-group true
origin network create-security-group-rule --security-group <security-group-id> \
  --direction EGRESS --protocol ALL --cidr-block 0.0.0.0/0
```

Origin Cloud adds a security group of its own to every node, beside the ones you choose. It creates one for each VPC that the cluster has a node pool in. You can see it in your project, with the tags `kubernetes.origincloud.eu/cluster`, the cluster's id, and `kubernetes.origincloud.eu/role`, `nodes`. Its only rules are those that [open your `LoadBalancer` Services' NodePorts](expose-service.md#the-nodes-group), so it doesn't replace the group above. The group and any rules in it count against your project's [security group limits](../platform/reference/limits.md). Don't delete it or use it for anything else: Origin Cloud creates a deleted one again, and removes it when you [delete the cluster](delete-cluster.md). Nodes launched before clusters had this group get it when they're next replaced.

A node pool's subnet and security groups can't be changed later. You can change the rules of the groups at any time.

## Create the node pool

1. Choose an instance type from the list, which holds only the types on sale, and find the subnet's id:

   ```sh
   origin compute list-instance-types
   origin network list-subnets
   ```

2. Create the node pool:

   ```sh
   origin kubernetes create-node-pool --parent <cluster-id> \
     --zone eu-central1-az1 \
     --instance-type gp1.core.2 \
     --node-count 2 \
     --subnet <subnet-id> \
     --security-group <security-group-id> \
     --tag origin:name=workers
   ```

   Leave out `--security-group` to use the default security group of the default VPC. The nodes run the cluster's Kubernetes version. For labels, taints, the boot volume's size and another version, see [`create-node-pool`](reference/cli.md#create-node-pool).

   The command waits until every node has joined the cluster, then prints the node pool. The last part of its `name` is the node pool's id, `np-…`.

3. To follow the node pool meanwhile, read it from another terminal. Until its `state` is `RUNNING`, `stateReason` says how many nodes are missing:

   ```sh
   origin kubernetes list-node-pools --parent <cluster-id> -o json
   ```

4. Check the nodes in the cluster. Listing nodes needs `roles/kubernetes.admin` or `roles/owner`:

   ```sh
   kubectl get nodes
   ```

   Each node is `Ready`.

## Labels and taints

To have workloads choose the nodes, or keep other workloads off them, create the node pool with `--node-label` and `--node-taint`, such as `--node-label workload=batch --node-taint key=dedicated,value=batch,effect=NO_SCHEDULE`. Every node gets them as it joins the cluster, before it counts as registered, also when the node pool is autoscaled or upgraded.

You can change the labels later. Give every label to keep, as the new set replaces the old one:

```sh
origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> \
  --node-label workload=batch --node-label tier=low
```

The nodes the pool has are relabeled in place, and the node pool is `UPDATING` until all of them carry the new labels. Labels you removed from the node pool are taken off its nodes; labels you set with `kubectl` stay. If you change or remove one of the node pool's labels or taints with `kubectl`, Origin Cloud puts it back within about a minute.

Taints are fixed when the node pool is created. For other taints, create another node pool.

## Change the number of nodes

Set the node count to the number you want:

```sh
origin kubernetes update-node-pool --cluster <cluster-id> --node-pool <node-pool-id> --node-count 3
```

A node that goes is drained first, for at most 15 minutes. After that, its instance is terminated with the Pods still on it. The node also [leaves the cluster's load balancers](upgrade-node-pools.md#how-the-nodes-are-replaced) before its instance is terminated. To have the count follow what your Pods request, [autoscale the node pool](autoscale-node-pool.md). Then change its minimum or maximum instead: `nodeCount` is refused. During an [upgrade](upgrade-node-pools.md#change-the-node-pool-during-an-upgrade), the count follows them once the upgrade is done. Change the node pool rather than the instances: an instance you delete is launched again.

## If nodes can't be launched

When a node pool that has been `RUNNING` can't get a node, for example because a quota is used up or the zone has no capacity, it keeps the nodes it has and stays `UPDATING`. The operation that asked for the nodes fails with `FAILED_PRECONDITION`, and `stateReason` names the cause and when the launch is tried again: after a minute at first, then after longer each time, up to 15 minutes.

- **To get the nodes:** resolve the cause. Free some of the quota or ask Origin Cloud support for more. If the instance type has no capacity, wait, or [create a node pool](#create-the-node-pool) of another instance type. The node pool goes on by itself at the next try. To have it tried at once, change `nodeCount`, or the minimum or maximum of its [`autoscaling`](reference/index.md#autoscaling-settings) so that `nodeCount` changes with it. The failed operation stays failed.
- **If Origin Cloud has no node image for the Kubernetes version:** there is nothing for you to resolve. Origin Cloud has been alerted, and the launch is tried again every minute.
- **To do without them:** set `nodeCount`, or with `autoscaling` on its maximum, to the number of nodes the node pool has. It's `RUNNING` again without a launch.

A node whose instance is `FAILED` is terminated and replaced by another on its own.

## Remove specific nodes

When you lower `nodeCount`, Origin Cloud picks the nodes that go. To pick them yourself, remove them by their instances. This needs `kubernetes.node_pool.remove_nodes`, which `roles/kubernetes.admin` holds.

1. Find the node's instance:

   ```sh
   kubectl get node <node-name> -o jsonpath='{.spec.providerID}'
   ```

   The answer is `origincloud://projects/<project-id>/zones/<zone>/instances/<instance-id>`. The instance's full name is the same path after `//compute.origincloudapis.eu/`. In the API, the node pool's [`nodes`](reference/index.md#nodes) lists the full names of all its nodes' instances.

2. Remove the node. Repeat `--instance` to remove more than one:

   ```sh
   origin kubernetes remove-nodes --cluster <cluster-id> --node-pool <node-pool-id> \
     --instance //compute.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>
   ```

`nodeCount` falls by the number of nodes you removed, and no node is launched in their place. Each is drained first, as when you lower `nodeCount`. The node pool is `RUNNING` again once they're gone. You can't remove specific nodes during an upgrade, nor so many that `nodeCount` falls below the minimum of the node pool's [`autoscaling`](reference/index.md#autoscaling-settings).

## If the node pool stays `PROVISIONING`

If your project has no room for the [security group](#what-the-nodes-network-needs) that Origin Cloud adds to the nodes, or the Kubernetes service agent may not create it, no node is launched and `stateReason` says why. Free some of the quota, or restore the binding the message names. The node pool then goes on by itself; you don't need to create it again.

If `stateReason` says that Origin Cloud has no node image for your Kubernetes version available, there is nothing for you to resolve: Origin Cloud has been alerted. The node pool goes on by itself once the image is there. If that takes longer than 30 minutes from the node pool's creation, it's `FAILED`.

## If the node pool fails

A node pool is `FAILED` when its first nodes can't be launched, when its nodes don't join the cluster, or when a binding is missing. Its `stateReason` names the cause. Resolve it, then delete the node pool and create it again.

| Cause | What to do |
|---|---|
| Its nodes don't join | The nodes can't reach the cluster's endpoint. Check [what their network needs](#what-the-nodes-network-needs). |
| A quota is used up | Free some of it, or ask Origin Cloud support for more. |
| Origin Cloud has no node image for the Kubernetes version | Origin Cloud has been alerted. Create the node pool again later, or contact support. |
| No capacity for the instance type | Choose another instance type, or try again later. |
| Another zone | Use a subnet in `eu-central1-az1`. |
| A binding of the Kubernetes service agent is missing | Restore the binding that the message names. |

## Next steps

- [Autoscale the node pool](autoscale-node-pool.md)
- [Expose a Service](expose-service.md)
- [Use a persistent volume](use-volumes.md)
- [Upgrade a node pool](upgrade-node-pools.md)

## Related

- [Node pool methods](reference/index.md#node-pool-methods): how nodes are launched, tagged and drained.
- [How nodes join](reference/index.md#how-nodes-join)
