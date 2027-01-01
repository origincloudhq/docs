---
id: load-balancing-troubleshooting
title: Troubleshoot network load balancers
nav_title: Troubleshooting
description: Fix a network load balancer that stays PROVISIONING, targets that stay UNHEALTHY or UNAVAILABLE, connections that time out, and refused creates and deletes.
page_type: troubleshooting
parent: load-balancing
nav_order: 90
tags: [networking, load-balancing, troubleshooting]
last_reviewed: 2026-12-13
---

# Troubleshoot network load balancers

## The network load balancer stays PROVISIONING

**Symptom:** The network load balancer's `state` stays `PROVISIONING`, and its DNS name doesn't answer.

**Cause:** No health check has decided on a target yet: there is no listener, the listener's target group has no targets (no instance matches its selector), or the targets are all in zones where the network load balancer has no part. An internal network load balancer also stays `PROVISIONING` when its parts are in a zone that doesn't serve internal network load balancers; they're served in `eu-central1-az1`.

**Resolution:**

1. List its listeners, and check that one forwards to a target group with targets. See [Create an internet-facing network load balancer](create-internet-facing.md#create-the-network-load-balancer).
2. List that group's targets. If there are none, check that the instances carry every tag of the group's `targetSelector`, exactly, that each has a network interface in the group's VPC (an instance with several is a target through its boot interface only), and that the project and the group's limit allow more targets. See [Choose targets by tags](choose-targets.md#who-is-a-target). A target in a zone without a part shows `UNAVAILABLE`; tag instances in the zones of the network load balancer's parts.
3. Wait for the first health checks to decide: with the defaults, up to 35 seconds after a listener first forwards to a group with targets, and a few seconds more for the API to show it. See [Configure health checks](health-checks.md#settings).

## Targets stay UNHEALTHY

**Symptom:** A target's `health.state` is `UNHEALTHY`, and the network load balancer is `DEGRADED`.

**Cause:** The health check fails. The target's `health.reason` says how: the connection was refused or timed out, or an HTTP check got another status than `expectedStatus`.

**Resolution:**

1. On the instance, check that the service listens on the health check's port, on the interface's address or on all addresses, not only on `127.0.0.1`.
2. For an HTTP check, request the check's path on the instance and compare the status with `expectedStatus`, `200-399` by default. A redirect to HTTPS counts as a failure unless it's in the range.
3. Check a firewall inside the instance, such as `iptables`, `nftables` or `ufw`: it has to admit `169.254.169.254` on the health check's port. Security groups and network ACLs don't apply to health checks.
4. See [Configure health checks](health-checks.md).

## Targets are HEALTHY but clients time out

**Symptom:** The network load balancer is `ACTIVE`, but connections to its name or address hang.

**Cause:** The targets' security groups or their subnet's network ACL don't admit the clients. Targets see each client's own address, so a rule has to allow the clients' addresses, not the network load balancer's. Or the network load balancer has security groups associated, and none of their ingress rules admits the client on the listener's protocol and port.

**Resolution:** Add an ingress rule for the target's port from your clients' addresses, `0.0.0.0/0` for a public service, to a security group the targets' interfaces carry, and check the subnet's network ACL. See [What targets must admit](how-it-works.md#what-targets-must-admit). List the network load balancer's security group associations; if it has any, add an ingress rule for the listener's port from the clients' addresses to one of their groups. See [Restrict which clients reach a network load balancer](security-groups.md).

## A zone is missing from the DNS name

**Symptom:** The DNS name answers with fewer addresses than the network load balancer has parts.

**Cause:** A part without a healthy target is left out of the name while another part has one, and a part whose health can't be reported counts as having none. While no part has a healthy target, the name answers with every part's address, and connections to them time out.

**Resolution:** Read the network load balancer, find the part that isn't `ACTIVE`, and fix its zone's targets as above. Clients that cached the old answer move within the name's TTL, 60 seconds.

## Creating the network load balancer is refused

**Symptom:** The create fails, naming a part's `subnet` or `floatingIp`.

**Cause:** The Floating IP is associated with a network interface, or held by a NAT gateway, a VPN connection or another network load balancer; it's in another zone than its subnet; two parts are in one zone or in different VPCs; or a part of an internal network load balancer names a Floating IP.

**Resolution:** Use an unassociated Floating IP of the subnet's zone for each part, one part per zone. Allocate a new one with `origin network create-floating-ip` if needed. See [Floating IPs](../internet-access/floating-ips.md).

## A delete is refused

**Symptom:** Deleting a target group, a subnet, a VPC or a Floating IP fails, naming the network load balancer, listener or target group in the way.

**Cause:** A listener still forwards to the target group, a network load balancer still has a part in the subnet, the VPC still has a network load balancer or a target group, or a network load balancer still holds the Floating IP.

**Resolution:** Delete the network load balancer first, then its target groups. See [Delete a network load balancer](delete.md).

## Related

- [How a network load balancer works](how-it-works.md)
- [Troubleshoot Network](../troubleshooting/index.md)
