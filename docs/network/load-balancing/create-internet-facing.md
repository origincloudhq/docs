---
id: load-balancing-create-internet-facing
title: Create an internet-facing network load balancer
nav_title: Create internet-facing
description: Put a network load balancer with a Floating IP in front of your instances, tag them as targets, add a listener and reach the service by its DNS name.
page_type: task
parent: load-balancing
nav_order: 20
tags: [networking, load-balancing, internet-access, api]
last_reviewed: 2026-12-08
---

# Create an internet-facing network load balancer

Put a service that runs on several instances behind one public name. At the end, clients on the internet connect to the network load balancer's DNS name on TCP port 443, and each connection reaches one of your healthy instances.

The examples serve HTTPS on TCP 443 from instances in one zone, with an HTTP health endpoint at `/healthz` on port 8080. Replace `<project-id>`, `<region>` and `<zone>` with your own.

## Before you begin

- A VPC with a subnet in the zone, and two or more instances in that VPC that run your service. See [Create a VPC and subnets](../vpcs/create.md) and [Network interfaces](../vpcs/network-interfaces.md).
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).
- `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).
- A payment method on your organization. Without one, creating the Floating IP, the target group and the network load balancer is refused with [`PAYMENT_METHOD_REQUIRED`](../../platform/reference/errors.md#payment_method_required).

## Let clients reach the targets

Targets see each client's own address, so their security groups have to admit your clients on the port the targets serve on. In a security group the instances' interfaces carry, add a rule for that port:

```sh
origin network create-security-group-rule --security-group <security-group-id> \
  --direction INGRESS --protocol TCP --first-port 443 \
  --cidr-block 0.0.0.0/0 --description "HTTPS through the network load balancer"
```

Health checks need no rule: they come from `169.254.169.254` on the instance's own host, which security groups don't filter. If the instance runs a firewall of its own, let that address reach port 8080. See [What targets must admit](how-it-works.md#what-targets-must-admit).

## Create the target group

1. Create a target group in the VPC, with the tags that choose its targets, the port your instances serve on and their health check:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "vpc": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/vpcs/<vpc-id>",
       "protocol": "TCP",
       "port": 443,
       "healthCheck": {"protocol": "HTTP", "port": 8080, "path": "/healthz"},
       "targetSelector": {"lb:web": "true"},
       "tags": {"origin:name": "web"}
     }'
   ```

   `targetSelector` is required: the instances that carry all its tags are the group's targets. Choose a key that only the instances of this service get. Once the operation's `done` is `true`, its `response` is the target group; note its `name`. Left out, `healthCheck` is a TCP check on port 443 every 10 seconds. See [Configure health checks](health-checks.md).

2. Tag each instance with the selector's pair. The update replaces an instance's tags, so send the ones it has too:

   ```sh
   curl -sS -X PATCH \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/instances/<instance-id>?updateMask=tags" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{"tags": {"origin:name": "web-1", "lb:web": "true"}}'
   ```

   Repeat it for every instance. Within a few seconds each one is a target. Until a listener forwards to the group, its targets' health is `UNUSED`. See [Choose targets by tags](choose-targets.md).

## Create the network load balancer

1. Allocate a Floating IP in the zone, and note its `name`. It becomes the zone's address of the network load balancer:

   ```sh
   origin network create-floating-ip --tag origin:name=web-nlb
   ```

   Leave it unassociated. It stays yours when you delete the network load balancer.

2. Create the network load balancer with a zonal part in the zone:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "scheme": "INTERNET_FACING",
       "zonalParts": [
         {
           "subnet": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/subnets/<subnet-id>",
           "floatingIp": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/floatingIps/<floating-ip-id>"
         }
       ],
       "tags": {"origin:name": "web"}
     }'
   ```

   Once the operation is `done`, its `response` is the network load balancer; note its `name`. For each further zone, add a part with a subnet and a Floating IP of that zone; you can't add one later.

   The request is refused, with a message naming the part and what is in the way, if the Floating IP is associated with a network interface or held by a NAT gateway, a VPN connection or another network load balancer, if a Floating IP isn't in its subnet's zone, if two parts are in one zone or their subnets in different VPCs, and once your network load balancer quota is used up.

3. Add a listener on TCP 443 that forwards to the target group:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>/listeners" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "protocol": "TCP",
       "port": 443,
       "targetGroup": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>"
     }'
   ```

   The target group has to be in the network load balancer's VPC and of the listener's protocol.

## Check that it serves

1. Read the network load balancer until its `state` is `ACTIVE`, and note its `dnsName`:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>" \
     -H "$(origin id token --as-header --raw)"
   ```

   Example output (illustrative):

   ```json
   {
     "name": "projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>",
     "scheme": "INTERNET_FACING",
     "vpc": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/vpcs/<vpc-id>",
     "zonalParts": [
       {
         "subnet": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/subnets/<subnet-id>",
         "floatingIp": "//network.origincloudapis.eu/projects/<project-id>/zones/<zone>/floatingIps/<floating-ip-id>",
         "address": "203.0.113.10",
         "state": "ACTIVE"
       }
     ],
     "dnsName": "<network-load-balancer-id>.nlb.<region>.origincloud.zone",
     "state": "ACTIVE"
   }
   ```

   It's `PROVISIONING` until the first health checks have decided, three checks of 10 seconds with the defaults. If it turns `DEGRADED`, no target passes its check; list the targets to see why, as below.

2. List the targets and their health. Both instances are there:

   ```sh
   curl -sS "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/targetGroups/<target-group-id>/targets" \
     -H "$(origin id token --as-header --raw)"
   ```

   Each target's `health.state` is `HEALTHY` once it passes its checks; `health.reason` says why one isn't.

3. Connect to the DNS name:

   ```sh
   dig +short A <network-load-balancer-id>.nlb.<region>.origincloud.zone
   curl -v https://<network-load-balancer-id>.nlb.<region>.origincloud.zone/
   ```

   The name answers with the address of each zone that has a healthy target. Until a first target is healthy, it answers with every zone's address, and connections time out. The TLS certificate is the one your targets present; see [Serve TLS behind a network load balancer](tls.md).

## Use your own domain

Clients usually connect by a name of yours, such as `www.example.com`. In a public hosted zone of that domain, create an alias record set that follows the network load balancer, so it answers with the same addresses:

```sh
curl -sS -X POST \
  "https://dns.origincloudapis.eu/v1beta1/projects/<project-id>/hostedZones/<hosted-zone-id>/recordSets" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{
    "dnsName": "www.example.com",
    "type": "A",
    "alias": {"networkLoadBalancer": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/networkLoadBalancers/<network-load-balancer-id>"}
  }'
```

The alias has a TTL of 60 seconds. With a DNS provider of your own, a `CNAME` to the network load balancer's `dnsName` does the same. See [Aliases in DNS](../../dns/record-sets/index.md#aliases-to-a-floating-ip).

## Next steps

- [Choose targets by tags](choose-targets.md)
- [Configure health checks](health-checks.md)
- [Serve TLS behind a network load balancer](tls.md)

## Related

- [How a network load balancer works](how-it-works.md)
- [Network load balancer reference](reference.md)
- [Troubleshoot network load balancers](troubleshooting.md)
