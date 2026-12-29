---
id: expose-service
title: Expose a Service of a managed cluster
nav_title: Expose a Service
description: Give a Service a network load balancer in a managed cluster, choose which clients reach it, and see how its NodePorts are opened on the nodes.
page_type: task
parent: home
nav_order: 34
tags: [kubernetes, load-balancing, networking, security]
last_reviewed: 2026-12-29
---

# Expose a Service of a managed cluster

A Service of type `LoadBalancer` gets a [network load balancer](../network/load-balancing/index.md) in your project. A managed cluster runs the cloud controller manager for you, so there's nothing to install. It also opens the Service's NodePorts on the nodes to the Service's clients.

## Before you begin

- The cluster has a [node pool](add-node-pool.md) whose nodes are `Ready`.
- You're [signed in](sign-in.md) with `roles/kubernetes.developer` or `roles/kubernetes.admin`.
- Every node is in the cluster's [nodes group](#the-nodes-group). Nodes launched before clusters had this group aren't until they're replaced: see [Nodes without the nodes group](#nodes-without-the-nodes-group).
- Your organization has room for another network load balancer and its Floating IP. Both are billed to the cluster's project.

## Who has to admit a client

A client's connection passes up to two checks, and both have to admit it:

| Security group | Applies | Rule | Who adds it |
|---|---|---|---|
| The nodes' | Always | Ingress from the clients' addresses on the Service's **NodePort**, 30000–32767 | The cloud controller manager, in the nodes group |
| The load balancer's | Only if you associate one with it | Ingress from the clients' addresses on the **Service port**, such as 80 | You |

The load balancer keeps the client's address, so the nodes' groups see the client and not the load balancer. Admitting a client on one of the two isn't enough.

```mermaid
flowchart LR
  accTitle: The two checks a client's connection passes
  accDescr: The load balancer's security group, if it has one, must admit the client on the Service port. The nodes' security groups must then admit the same client on the NodePort. Otherwise the connection is dropped.
  c[Client] --> lb{"Load balancer's group<br/>admits it on the Service port,<br/>or there is none?"}
  lb -- no --> d1[Dropped]
  lb -- yes --> n{"Nodes' groups admit it<br/>on the NodePort?"}
  n -- no --> d2[Dropped]
  n -- yes --> pod[Pod]
```

A new load balancer has no security group and admits every source, so the nodes' groups alone decide.

### The nodes group

Origin Cloud puts every node it launches in a security group of its own, the nodes group, beside the ones you chose for the node pool. There is one for each VPC the cluster has a node pool in, with the tags `kubernetes.origincloud.eu/cluster`, the cluster's id, and `kubernetes.origincloud.eu/role`, `nodes`. In each of them, the cloud controller manager keeps one ingress rule for each port and source range of every `LoadBalancer` Service, on the port's NodePort. The source ranges are:

| Service | Clients admitted |
|---|---|
| With `spec.loadBalancerSourceRanges` | Those IPv4 ranges |
| Without, internet-facing | Every source, `0.0.0.0/0` |
| Without, internal | The IPv4 range of the load balancer's VPC |

The rules follow the Service when it changes, and are deleted with it. Leave them as they are: a rule you delete comes back the next time the Service changes or the cloud controller manager starts. The cloud controller manager changes no rule of yours, and no other security group.

- **Limits:** the rules count against your project's limit of [rules per security group](../platform/reference/limits.md#network), 120 by default. A Service with 2 ports and 5 source ranges takes 10. When a group is full, the Service's old rules stay, and a Warning event on the Service says so.
- **Who can open a NodePort:** whoever can create a `LoadBalancer` Service in the cluster opens its NodePorts on every node in the nodes group.

A cluster's first node pool in a VPC gets this within a few minutes of its creation.

## Expose the Service

1. Create a workload and its Service, in a file `web.yaml`:

   ```yaml
   apiVersion: apps/v1
   kind: Deployment
   metadata:
     name: web
   spec:
     replicas: 2
     selector:
       matchLabels:
         app: web
     template:
       metadata:
         labels:
           app: web
       spec:
         containers:
           - name: web
             image: nginx:stable
             ports:
               - containerPort: 80
   ---
   apiVersion: v1
   kind: Service
   metadata:
     name: web
   spec:
     type: LoadBalancer
     selector:
       app: web
     ports:
       - protocol: TCP
         port: 80
         targetPort: 80
   ```

   ```sh
   kubectl apply -f web.yaml
   ```

2. Wait until `EXTERNAL-IP` shows an address:

   ```sh
   kubectl get service web --watch
   ```

3. Connect to it:

   ```sh
   curl http://<external-ip>/
   ```

If the connection times out, look for Warning events with `kubectl describe service web`, and check both security groups against the table above. Health checks need no rule, so a healthy target doesn't show that clients are admitted.

## Admit only some clients

Name the clients' IPv4 ranges in the Service:

```yaml
spec:
  type: LoadBalancer
  loadBalancerSourceRanges:
    - 203.0.113.0/24
```

The nodes then drop every other client, unless another rule admits it:

- **Your own rules:** a rule that opens the NodePort range, 30000–32767, in any security group the nodes are in makes the source ranges ineffective. Earlier versions of this page had you add such a rule. Once every node is in the nodes group, delete it.
- **Internal load balancers:** clients in the load balancer's own subnet arrive from the load balancer's address. If they should reach the Service, include that subnet's range. Without source ranges, name the ranges of clients outside the VPC, such as over a VPN.

Only IPv4 ranges are supported: a Service that names anything else gets no load balancer.

## Restrict clients at the load balancer

To drop clients before they reach a node, associate a security group with the Service's load balancer. In the project, the load balancer's `origin:name` tag is `<cluster-id>/<namespace>/<service>`. Follow [Restrict which clients reach a network load balancer](../network/load-balancing/security-groups.md).

The association belongs to the load balancer: a Service you delete and create again gets a new load balancer without it. `loadBalancerSourceRanges` belongs to the Service and needs no association.

## Nodes without the nodes group

A node's security groups are set when it's launched, so a node launched before clusters had a nodes group isn't in one. It joins when it's replaced, for example when you [upgrade its node pool](upgrade-node-pools.md), or when you add a new node pool and delete the old one. To see a node's groups, look at its instance's network interface.

Until every node is replaced, admit your clients on the NodePorts yourself, in a security group those nodes are in. For a public Service, that's everyone:

```sh
origin network create-security-group-rule --security-group <security-group-id> \
  --direction INGRESS --protocol TCP --first-port 30000 --last-port 32767 \
  --cidr-block 0.0.0.0/0 --description "Kubernetes NodePorts"
```

Add the same rule with `--protocol UDP` if a Service has UDP ports. While this rule is there, `loadBalancerSourceRanges` restricts nothing on the nodes it applies to, so delete it once the last such node is gone.

## Delete the Service

Deleting the Service deletes its load balancer and the Floating IP made for it:

```sh
kubectl delete -f web.yaml
```

## Related

- [Expose a Service through a network load balancer](../network/kubernetes/expose-service.md): internal load balancers, your own Floating IPs, and what can be changed later.
- [Cloud controller manager reference](../network/kubernetes/reference.md): annotations, health checks, events and limits. These two pages are written for clusters you run yourself, where you open the NodePorts and `loadBalancerSourceRanges` isn't supported; in a managed cluster, this page applies.
