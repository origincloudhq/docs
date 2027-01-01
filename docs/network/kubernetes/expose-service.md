---
id: kubernetes-expose-service
title: Expose a Service through a network load balancer
nav_title: Expose a Service
description: Give a Kubernetes Service of type LoadBalancer an internet-facing or internal network load balancer, and open the NodePort range to its clients.
page_type: task
parent: kubernetes
nav_order: 20
tags: [networking, kubernetes, load-balancing, security]
related: [kubernetes-reference, kubernetes-troubleshooting]
last_reviewed: 2026-12-29
---

# Expose a Service through a network load balancer

A `Service` of type `LoadBalancer` gets a [network load balancer](../load-balancing/index.md) from the Origin cloud controller manager. Each Service port becomes a listener on the load balancer, which forwards to the Service's NodePort on every node. The nodes see each client's own address, so their security groups have to admit the clients on the NodePorts. You add those rules yourself, unless you let the cloud controller manager keep them in [node security groups](reference.md#node-security-groups).

The following diagram shows where a client's connection goes.

```mermaid
flowchart LR
  accTitle: Path of a connection to a Service
  accDescr: A client connects to the address of a zonal part of the network load balancer on the Service port, such as TCP 80. The listener forwards to the Service's target group, which sends the connection to the Service's NodePort on a healthy node in that zone. The node's security groups must admit the client on the NodePort. kube-proxy then forwards it to a pod.
  client[Client] -->|"TCP 80"| part[Zonal part address]
  part --> listener[Listener TCP 80]
  listener --> tg[Target group]
  tg -->|"NodePort, such as 31080"| node[Node's instance]
  node -->|kube-proxy| pod[Pod]
```

## Before you begin

- The cloud controller manager is installed and the nodes are initialized; see [Install the Origin cloud controller manager](install.md).
- The `origin` CLI, signed in as someone who can change the nodes' security groups. See [Security groups](../traffic-control/security-groups.md).
- Your organization has room for another network load balancer and a target group for each Service port; see [Quotas](../load-balancing/reference.md#quotas). An internet-facing load balancer also allocates a Floating IP per zone, which requires a payment method; see [Add a payment method](../../platform/billing/payment-method.md).

## Admit the clients on the NodePorts

Skip this section if the cloud controller manager keeps the rules in [node security groups](reference.md#node-security-groups).

Kubernetes picks each Service's NodePorts from the range 30000–32767, unless your cluster changed `--service-node-port-range`. Add an ingress rule for that range to a security group of the nodes' network interfaces, for each protocol your Services use, from your clients' addresses:

```sh
origin network create-security-group-rule --security-group <security-group-id> \
  --direction INGRESS --protocol TCP --first-port 30000 --last-port 32767 \
  --cidr-block 0.0.0.0/0 --description "Kubernetes NodePorts"
```

- For a public service, the clients are `0.0.0.0/0`. Narrow the range when only some clients may connect: `loadBalancerSourceRanges` isn't supported without node security groups, so the security group is where you restrict clients.
- For an internal load balancer, allow the VPC's range, or the ranges of the subnets your clients are in. Clients in the load balancer's own subnet arrive from the load balancer's address there, so allow that subnet's range too.
- Add a rule with `--protocol UDP` if a Service has UDP ports.
- Health checks need no rule: they come from `169.254.169.254` and security groups don't apply to them. A firewall inside the instance does apply; let `169.254.169.254` reach the NodePorts and port `10256`.

To open only one Service's NodePorts, give the rule that Service's `nodePort` values instead of the range. See [What targets must admit](../load-balancing/how-it-works.md#what-targets-must-admit).

## Create an internet-facing load balancer

1. Create the Service:

   ```yaml
   apiVersion: v1
   kind: Service
   metadata:
     name: web
   spec:
     type: LoadBalancer
     selector:
       app: web
     ports:
       - name: http
         protocol: TCP
         port: 80
         targetPort: 8080
   ```

   ```sh
   kubectl apply -f web-service.yaml
   ```

   The cloud controller manager creates a network load balancer with a zonal part in each zone that has a node, in the subnet of the boot interface of that zone's first node by name, and a new Floating IP for each part.

2. Wait for its addresses. `EXTERNAL-IP` stays `<pending>` while the load balancer is `PROVISIONING`; the cloud controller manager looks again every 15 seconds.

   ```sh
   kubectl get service web --watch
   ```

   `status.loadBalancer.ingress` then lists one address per zonal part.

3. Read the load balancer's DNS name, which answers with the address of every zone that has a healthy node, or of every zone while none has one:

   ```sh
   kubectl get service web -o jsonpath='{.metadata.annotations.load-balancer\.origincloud\.eu/dns-name}'
   ```

   Point your own domain at it with a `CNAME` or an alias record; see [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip).

4. Connect to it:

   ```sh
   curl http://<dns-name>/
   ```

## Create an internal load balancer

An internal load balancer is reached only from inside its VPC, on an address of each zonal part's subnet. Set the annotation when you create the Service:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: api
  annotations:
    load-balancer.origincloud.eu/internal: "true"
spec:
  type: LoadBalancer
  selector:
    app: api
  ports:
    - protocol: TCP
      port: 443
      targetPort: 8443
```

Internal network load balancers are served in `eu-central1-az1` only; see the note under [Scheme](../load-balancing/how-it-works.md#scheme).

## Choose the subnets or the Floating IPs

By default, the zonal parts are in the subnets of the nodes' boot interfaces and an internet-facing load balancer gets new Floating IPs. Name them yourself with annotations, set when you create the Service:

```yaml
metadata:
  annotations:
    load-balancer.origincloud.eu/subnets: >-
      //network.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/subnets/<subnet-id>
    load-balancer.origincloud.eu/floating-ips: >-
      //network.origincloudapis.eu/projects/<project-id>/zones/eu-central1-az1/floatingIps/<floating-ip-id>
```

- `subnets` takes at most one subnet per zone, and the load balancer gets a part in each of their zones.
- `floating-ips` takes exactly one unassociated Floating IP in the zone of each part. The cloud controller manager never deletes them, so the addresses stay yours when you delete the Service. Use this to keep an address across a Service's re-creation.

Both take comma-separated full names. See [Annotations](reference.md#annotations).

## Change or delete the Service

- **Ports and NodePorts** change in place: a changed NodePort changes the target group; a changed port or protocol replaces the listener and its target group.
- **Nodes** that join or leave the cluster join or leave every load balancer of the cluster, through the `ccm.origincloud.eu/lb-member` tag on their instances. A node labeled `node.kubernetes.io/exclude-from-external-load-balancers` leaves them.
- **Zones, scheme, subnets and Floating IPs** never change once the load balancer exists. A Service that asks for others gets the Warning event `LoadBalancerImmutable`, and a node in a zone without a part gets the event `ZoneWithoutLoadBalancerPart`. To change them, delete and re-create the Service; its addresses change unless you named Floating IPs.
- **Deleting the Service**, or changing its type, deletes its listeners, target groups and load balancer, then the Floating IPs the cloud controller manager created.

## Related

- [Cloud controller manager reference](reference.md)
- [How a network load balancer works](../load-balancing/how-it-works.md)
- [Security groups](../traffic-control/security-groups.md)
- [Troubleshoot the Origin cloud controller manager](troubleshooting.md)
