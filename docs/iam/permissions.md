---
id: permissions
title: Permissions
description: Every IAM permission the platform checks, with a short title and a sentence on what holding it lets you do, grouped by service and resource.
page_type: reference
parent: home
nav_order: 25
tags: [iam, roles, reference]
last_reviewed: 2027-01-01
---

# Permissions

A permission allows one action on one kind of resource, such as `compute.instance.launch`. Roles bundle permissions; you grant a principal a role, never a single permission. This page lists every permission the platform checks, with its title and what holding it lets you do. For which built-in role holds which permission, see [Built-in roles](roles.md); for how roles, scopes and permissions work together, see [Access model](access-model.md).

A permission's key has the form `<service>.<resource>.<action>`, and its full name is `//iam.origincloudapis.eu/permissions/` followed by its key. The tables below group permissions by `<service>.<resource>`, in the order the catalog lists them. The billing account permissions, `admin.billing_account.*`, are the only ones Owner doesn't hold: only the billing roles grant them.

`origin iam list-permissions` and `origin iam get-permission`, and in the REST API `ListPermissions` and `GetPermission`, answer each permission with the same `title` and `description`. Reading the catalog needs no permission. To find out which permissions you hold, see [Check access](check-access.md).

A permission described as reserved is in the catalog, and roles hold it, but no operation checks it today.

<!-- BEGIN permission catalog: rendered from the IAM service's catalog by its permission_reference test; don't edit by hand -->

## Organizations, projects and billing (`admin`)

### `admin.organisation`

| Permission | Title | Description |
|---|---|---|
| `admin.organisation.get` | View organizations | View an organization's details, such as its display name and state. |
| `admin.organisation.list` | List organizations | Reserved for listing organizations; no operation checks it today. |
| `admin.organisation.update` | Update organizations | Change an organization's settings, such as its display name. |
| `admin.organisation.create` | Create organizations | Reserved for creating organizations; no operation checks it today. |
| `admin.organisation.delete` | Delete organizations | Delete an organization that has no projects or service accounts left, with its quota, invitations and role grants; its billing accounts stay. |

### `admin.project`

| Permission | Title | Description |
|---|---|---|
| `admin.project.get` | View projects | View a project's details, such as its display name and state. |
| `admin.project.list` | List projects | List the projects of an organization. |
| `admin.project.update` | Update projects | Change a project's settings, such as its display name. |
| `admin.project.create` | Create projects | Create projects in an organization. |
| `admin.project.delete` | Delete projects | Delete a project that has no resources left, with its default resolver policy, quota, role grants and custom roles; its service accounts are revoked. |
| `admin.project.attach` | Change a project's billing account | Link a project to another billing account of its organization, which then pays for the project. |

### `admin.usage`

| Permission | Title | Description |
|---|---|---|
| `admin.usage.list` | View usage and costs | View the metered usage and the costs of an organization and its projects. |

### `admin.resource_quota`

| Permission | Title | Description |
|---|---|---|
| `admin.resource_quota.get` | View quotas | View the quotas of an organization or a project, and how much of each is in use. |
| `admin.resource_quota.update` | Set project limits | Set or clear a project's own limits, within its organization's quotas. |

### `admin.spend_limit`

| Permission | Title | Description |
|---|---|---|
| `admin.spend_limit.get` | View spend limits | View a spend limit and how much of it has been spent. |
| `admin.spend_limit.update` | Change spend limits | Set, change or clear a spend limit. |

### `admin.support_case`

| Permission | Title | Description |
|---|---|---|
| `admin.support_case.list` | List support cases | List an organization's support cases. |
| `admin.support_case.get` | View support cases | Read a support case and its messages. |
| `admin.support_case.create` | Open support cases | Open a support case, and add messages to an open case. |
| `admin.support_case.update` | Close and reopen support cases | Close a support case, or reopen a closed one. |

### `admin.billing_account`

| Permission | Title | Description |
|---|---|---|
| `admin.billing_account.get` | View billing accounts | View a billing account and its billing details; Owner doesn't hold it. |
| `admin.billing_account.list` | List billing accounts | List an organization's billing accounts; Owner doesn't hold it. |
| `admin.billing_account.create` | Create billing accounts | Create a billing account in an organization; Owner doesn't hold it. |
| `admin.billing_account.update` | Update billing accounts | Change a billing account's details, set up its payment method and accept legal documents for it; Owner doesn't hold it. |
| `admin.billing_account.delete` | Delete billing accounts | Delete a billing account that isn't the organization's default and that no project uses; Owner doesn't hold it. |

### `admin.credit`

| Permission | Title | Description |
|---|---|---|
| `admin.credit.get` | View credits | View one of a billing account's credits, with what is left of it; Owner doesn't hold it. |
| `admin.credit.list` | List credits | List a billing account's credits, with what is left of each; Owner doesn't hold it. |

## IAM (`iam`)

### `iam.role`

| Permission | Title | Description |
|---|---|---|
| `iam.role.get` | View custom roles | View an organization's or a project's custom roles, deleted ones included until they are purged; reading the predefined roles needs no permission. |
| `iam.role.list` | List custom roles | List an organization's or a project's custom roles, deleted ones included when asked; listing the predefined roles needs no permission. |
| `iam.role.update` | Update custom roles | Change a custom role's display name, description and permissions; predefined roles can't be changed. |
| `iam.role.create` | Create custom roles | Create a custom role in an organization or a project, holding any of the catalog's permissions. |
| `iam.role.delete` | Delete custom roles | Delete a custom role, which is kept for 7 days, during which it can be undeleted, and then purged. |
| `iam.role.undelete` | Undelete custom roles | Restore a deleted custom role before it is purged, 7 days after it was deleted. |
| `iam.role.assign` | Grant roles | Grant a role to a member, change a role binding and look up users by email address; granting a role also needs every permission the role holds. |
| `iam.role.revoke` | Revoke roles | Delete a role binding, taking the role away from its member; revoking a role also needs every permission the role holds. |

### `iam.permission`

| Permission | Title | Description |
|---|---|---|
| `iam.permission.query` | Query permissions | Reserved for querying permissions; no operation checks it today, as reading the catalog and testing your own permissions need none. |

### `iam.member`

| Permission | Title | Description |
|---|---|---|
| `iam.member.list` | List members | List an organization's role bindings, active and pending, which shows who has access to what, and look up the email address of a user bound in it. |
| `iam.member.create` | Invite members | Grant a role by email address as an invitation, which emails the address: org-wide to someone without an account, or into a project to anyone. |
| `iam.member.revoke` | Remove members | Reserved for removing members; no operation checks it today, as removing a member revokes their roles. |

### `iam.service_account`

| Permission | Title | Description |
|---|---|---|
| `iam.service_account.list` | List service accounts | List the service accounts of an organization or a project. |
| `iam.service_account.get` | View service accounts | View a service account and its federated credentials. |
| `iam.service_account.create` | Create service accounts | Create service accounts in an organization or a project, and, together with acting as one, give it a federated credential. |
| `iam.service_account.revoke` | Delete service accounts | Delete a service account for good, with every role binding it holds, or delete one of its federated credentials. |
| `iam.service_account.act_as` | Act as service accounts | Launch instances that run as a service account, and give one a key or a federated credential, each of which lets its holder use the account's roles. |
| `iam.service_account.get_access_token` | Get service account tokens | Get a short-lived access token of a service account by impersonating it, and so call the API with the account's roles. |

### `iam.service_account_key`

| Permission | Title | Description |
|---|---|---|
| `iam.service_account_key.list` | List service account keys | List a service account's keys, never their private keys. |
| `iam.service_account_key.get` | View service account keys | View one of a service account's keys, never its private key. |
| `iam.service_account_key.create` | Create service account keys | Generate a key for a service account, together with acting as it; whoever holds the key's credentials file acts as the account. |
| `iam.service_account_key.delete` | Delete service account keys | Delete a service account's key, after which it no longer authenticates. |

### `iam.hmac_key`

| Permission | Title | Description |
|---|---|---|
| `iam.hmac_key.list` | List HMAC keys | List a service account's HMAC keys, never their secrets. |
| `iam.hmac_key.get` | View HMAC keys | View one of a service account's HMAC keys, never its secret. |
| `iam.hmac_key.create` | Create HMAC keys | Create an HMAC key for a service account, together with acting as it; whoever holds the key's secret signs S3 requests as the account. |
| `iam.hmac_key.rotate` | Rotate HMAC keys | Replace a service account's HMAC key with a new one, together with acting as it; the old key stops working at once. |
| `iam.hmac_key.delete` | Delete HMAC keys | Delete a service account's HMAC key, after which S3 requests signed with it are refused. |

### `iam.audit_log`

| Permission | Title | Description |
|---|---|---|
| `iam.audit_log.list` | Read the audit log | Read an organization's audit log: who changed what, and when. |

## Compute (`compute`)

### `compute.instance`

| Permission | Title | Description |
|---|---|---|
| `compute.instance.get` | View instances | View an instance's details and state, without its user data. |
| `compute.instance.list` | List instances | List a project's instances. |
| `compute.instance.update` | Update instances | Change an instance's type, tags, shutdown behavior or service account; setting a service account also needs acting as it. |
| `compute.instance.launch` | Launch instances | Launch instances; one that runs as a service account also needs acting as that account. |
| `compute.instance.terminate` | Terminate instances | Terminate an instance, which stops it for good. |
| `compute.instance.start` | Start instances | Start a stopped instance. |
| `compute.instance.stop` | Stop instances | Stop a running instance. |
| `compute.instance.attach` | Attach volumes to instances | Attach a volume to an instance. |
| `compute.instance.detach` | Detach volumes from instances | Detach a volume from an instance. |
| `compute.instance.attach_network_interface` | Attach network interfaces to instances | Attach a network interface to an instance, which connects the instance to the interface's network; this also needs attaching the interface. |
| `compute.instance.detach_network_interface` | Detach network interfaces from instances | Detach a network interface from an instance, which takes the instance out of the interface's network. |
| `compute.instance.get_user_data` | Read instance user data | Read back an instance's user data, which can reveal secrets passed in it; Viewer doesn't hold it. |
| `compute.instance.set_user_data` | Change instance user data | Replace an instance's user data, which can change the software and secrets the instance is set up with. |
| `compute.instance.get_serial_output` | Read instance serial output | Read what an instance's guest wrote to its serial port, such as its boot output, which can reveal secrets; Viewer doesn't hold it. |
| `compute.instance.connect_serial_console` | Connect to the serial console | Open a terminal on an instance's serial port while the instance allows it; one that runs as a service account also needs acting as that account, and Viewer doesn't hold it. |

### `compute.image`

| Permission | Title | Description |
|---|---|---|
| `compute.image.get` | View images | View a project's own images. |
| `compute.image.list` | List images | List a project's own images. |
| `compute.image.create` | Create images | Create an image in a project from a protected snapshot, to launch instances from. |
| `compute.image.delete` | Delete images | Delete one of a project's images. |
| `compute.image.update` | Update images | Change one of a project's images, such as its tags. |

### `compute.key_pair`

| Permission | Title | Description |
|---|---|---|
| `compute.key_pair.get` | View key pairs | View an SSH key pair's public key and details. |
| `compute.key_pair.list` | List key pairs | List a project's SSH key pairs. |
| `compute.key_pair.create` | Create key pairs | Create an SSH key pair, to log in to the instances launched with it. |
| `compute.key_pair.delete` | Delete key pairs | Delete an SSH key pair. |
| `compute.key_pair.update` | Update key pairs | Change an SSH key pair's tags. |

### `compute.health_check`

| Permission | Title | Description |
|---|---|---|
| `compute.health_check.get` | View health checks | View a health check of an instance and its settings. |
| `compute.health_check.list` | List health checks | List an instance's health checks. |
| `compute.health_check.create` | Create health checks | Create a health check that probes a service on one of an instance's addresses. |
| `compute.health_check.delete` | Delete health checks | Delete a health check of an instance. |
| `compute.health_check.update` | Update health checks | Change a health check's protocol, target, interval, timeout or thresholds. |

### `compute.launch_template`

| Permission | Title | Description |
|---|---|---|
| `compute.launch_template.get` | View launch templates | View a launch template and its versions, and launch instances from it. |
| `compute.launch_template.list` | List launch templates | List a project's launch templates. |
| `compute.launch_template.create` | Create launch templates | Create launch templates. |
| `compute.launch_template.update` | Update launch templates | Add and delete a launch template's versions, and change its tags. |
| `compute.launch_template.delete` | Delete launch templates | Delete a launch template with all its versions. |

### `compute.placement_group`

| Permission | Title | Description |
|---|---|---|
| `compute.placement_group.get` | View placement groups | View a placement group and its strategy. |
| `compute.placement_group.list` | List placement groups | List a project's placement groups in a zone. |
| `compute.placement_group.create` | Create placement groups | Create placement groups. |
| `compute.placement_group.update` | Update placement groups | Change a placement group's tags. |
| `compute.placement_group.delete` | Delete placement groups | Delete a placement group. |

## Network (`network`)

### `network.vpc`

| Permission | Title | Description |
|---|---|---|
| `network.vpc.get` | View VPCs | View a VPC's details, and the resolver policies associated with it. |
| `network.vpc.list` | List VPCs | List a project's VPCs. |
| `network.vpc.create` | Create VPCs | Create VPCs in a project. |
| `network.vpc.update` | Update VPCs | Change a VPC's tags. |
| `network.vpc.delete` | Delete VPCs | Delete an empty VPC, together with the resources the platform created with it. |

### `network.subnet`

| Permission | Title | Description |
|---|---|---|
| `network.subnet.get` | View subnets | View a subnet's details, and which ACL and route table it is associated with. |
| `network.subnet.list` | List subnets | List a project's subnets. |
| `network.subnet.create` | Create subnets | Create subnets in a VPC. |
| `network.subnet.update` | Update subnets | Change a subnet's tags, and associate it with another ACL or route table, which changes what traffic reaches it and where its traffic goes. |
| `network.subnet.delete` | Delete subnets | Delete a subnet. |

### `network.nat_gateway`

| Permission | Title | Description |
|---|---|---|
| `network.nat_gateway.get` | View NAT gateways | View a NAT gateway's details. |
| `network.nat_gateway.update` | Update NAT gateways | Change a NAT gateway's tags. |
| `network.nat_gateway.list` | List NAT gateways | List a project's NAT gateways. |
| `network.nat_gateway.create` | Create NAT gateways | Create a NAT gateway, which gives private subnets outbound internet access. |
| `network.nat_gateway.delete` | Delete NAT gateways | Delete a NAT gateway, cutting off the outbound internet access of the subnets routed through it. |

### `network.vpc_endpoint`

| Permission | Title | Description |
|---|---|---|
| `network.vpc_endpoint.get` | View gateway endpoints | View a gateway endpoint's details, such as its route tables and its service's address. |
| `network.vpc_endpoint.update` | Update gateway endpoints | Change a gateway endpoint's route tables and tags, which changes which subnets reach the service through it. |
| `network.vpc_endpoint.list` | List gateway endpoints | List a project's gateway endpoints. |
| `network.vpc_endpoint.create` | Create gateway endpoints | Create a gateway endpoint in a VPC, which gives the subnets of its route tables a private way to a platform service such as object storage. |
| `network.vpc_endpoint.delete` | Delete gateway endpoints | Delete a gateway endpoint, cutting off its route tables' subnets' private way to the service. |

### `network.private_endpoint`

| Permission | Title | Description |
|---|---|---|
| `network.private_endpoint.get` | View private endpoints | View a private endpoint's details, such as its address, its security groups and the resource it belongs to. |
| `network.private_endpoint.update` | Update private endpoints | Change a private endpoint's security groups and target, which only the platform service that manages the endpoint can do. |
| `network.private_endpoint.list` | List private endpoints | List a project's private endpoints. |
| `network.private_endpoint.create` | Create private endpoints | Create a private endpoint in a subnet, behind which a platform service answers, which only a platform service can do. |
| `network.private_endpoint.delete` | Delete private endpoints | Delete a private endpoint, which only the platform service that manages it can do. |

### `network.route_table`

| Permission | Title | Description |
|---|---|---|
| `network.route_table.get` | View route tables | View a route table and its routes. |
| `network.route_table.list` | List route tables | List a project's route tables. |
| `network.route_table.create` | Create route tables | Create route tables in a VPC. |
| `network.route_table.update` | Update route tables | Add and delete a route table's routes, and change its tags, which changes where the traffic of its subnets goes. |
| `network.route_table.delete` | Delete route tables | Delete a route table. |

### `network.acl`

| Permission | Title | Description |
|---|---|---|
| `network.acl.get` | View network ACLs | View a network ACL and its rules. |
| `network.acl.list` | List network ACLs | List a project's network ACLs. |
| `network.acl.create` | Create network ACLs | Create network ACLs in a VPC. |
| `network.acl.update` | Update network ACLs | Add and delete a network ACL's rules, and change its tags, which changes what traffic its subnets allow. |
| `network.acl.delete` | Delete network ACLs | Delete a network ACL. |

### `network.security_group`

| Permission | Title | Description |
|---|---|---|
| `network.security_group.get` | View security groups | View a security group and its rules. |
| `network.security_group.list` | List security groups | List a project's security groups. |
| `network.security_group.create` | Create security groups | Create security groups in a VPC. |
| `network.security_group.update` | Update security groups | Add and delete a security group's rules, and change its tags, which changes what traffic reaches the network interfaces in it. |
| `network.security_group.delete` | Delete security groups | Delete a security group. |

### `network.security_group_rule`

| Permission | Title | Description |
|---|---|---|
| `network.security_group_rule.get` | View security group rules | View a rule of a security group. |
| `network.security_group_rule.list` | List security group rules | List a security group's rules. |
| `network.security_group_rule.create` | Create security group rules | Add rules to a security group, which allows more traffic to or from the network interfaces in it, without changing the group itself. |
| `network.security_group_rule.delete` | Delete security group rules | Delete a security group's rules, which stops the traffic only they allow, without changing the group itself. |

### `network.interface`

| Permission | Title | Description |
|---|---|---|
| `network.interface.get` | View network interfaces | View a network interface's details and the security groups it is in. |
| `network.interface.list` | List network interfaces | List a project's network interfaces. |
| `network.interface.create` | Create network interfaces | Create network interfaces in a subnet, directly or by launching an instance, checked on that subnet. |
| `network.interface.delete` | Delete network interfaces | Delete a network interface. |
| `network.interface.attach` | Attach network interfaces | Attach an existing network interface to an instance, or launch one with it, beside the instance's own permission; an interface the launch creates needs the permission to create network interfaces on its subnet instead. |
| `network.interface.update` | Update network interfaces | Change a network interface's source address check and tags, and the security groups it is in. |

### `network.internet_gateway`

| Permission | Title | Description |
|---|---|---|
| `network.internet_gateway.get` | View internet gateways | View an internet gateway's details. |
| `network.internet_gateway.list` | List internet gateways | List a project's internet gateways. |
| `network.internet_gateway.update` | Update internet gateways | Change an internet gateway's tags. |
| `network.internet_gateway.attach` | Create internet gateways | Create an internet gateway, attaching it to its VPC, which connects the VPC to the internet. |
| `network.internet_gateway.detach` | Delete internet gateways | Delete an internet gateway, detaching it from its VPC. |

### `network.floating_ip`

| Permission | Title | Description |
|---|---|---|
| `network.floating_ip.get` | View Floating IPs | View a Floating IP and what it is associated with. |
| `network.floating_ip.update` | Update Floating IPs | Change a Floating IP's tags. |
| `network.floating_ip.list` | List Floating IPs | List a project's Floating IPs. |
| `network.floating_ip.create` | Allocate Floating IPs | Allocate a public Floating IP address to a project. |
| `network.floating_ip.attach` | Associate Floating IPs | Associate a Floating IP with a network interface, which makes it reachable at that public address. |
| `network.floating_ip.detach` | Disassociate Floating IPs | Disassociate a Floating IP from its network interface. |
| `network.floating_ip.delete` | Release Floating IPs | Release a Floating IP, giving up its address. |

### `network.resolver_policy`

| Permission | Title | Description |
|---|---|---|
| `network.resolver_policy.get` | View resolver policies | View a resolver policy and its relay settings. |
| `network.resolver_policy.list` | List resolver policies | List a project's resolver policies. |
| `network.resolver_policy.create` | Create resolver policies | Create resolver policies, which control how a VPC's resolver answers names outside the platform's own. |
| `network.resolver_policy.update` | Update resolver policies | Change a resolver policy's relay settings or tags, which changes how every VPC relaying through it resolves names. |
| `network.resolver_policy.set_default` | Set the default resolver policy | Make a resolver policy the project's default in its region, which every VPC there without a resolver policy association then relays through. |
| `network.resolver_policy.delete` | Delete resolver policies | Delete a resolver policy. |
| `network.resolver_policy.attach` | Associate resolver policies | Associate a resolver policy with a VPC, or remove the association. |

### `network.vpn_gateway`

| Permission | Title | Description |
|---|---|---|
| `network.vpn_gateway.get` | View VPN gateways | View a VPN gateway's details. |
| `network.vpn_gateway.list` | List VPN gateways | List a project's VPN gateways. |
| `network.vpn_gateway.create` | Create VPN gateways | Create a VPN gateway in a VPC, its end of site-to-site VPN tunnels. |
| `network.vpn_gateway.update` | Update VPN gateways | Change a VPN gateway's tags. |
| `network.vpn_gateway.delete` | Delete VPN gateways | Delete a VPN gateway. |

### `network.customer_gateway`

| Permission | Title | Description |
|---|---|---|
| `network.customer_gateway.get` | View customer gateways | View a customer gateway's details. |
| `network.customer_gateway.list` | List customer gateways | List a project's customer gateways. |
| `network.customer_gateway.create` | Create customer gateways | Create a customer gateway, the far end of a site-to-site VPN tunnel. |
| `network.customer_gateway.update` | Update customer gateways | Change a customer gateway's display name and tags. |
| `network.customer_gateway.delete` | Delete customer gateways | Delete a customer gateway. |

### `network.vpn_connection`

| Permission | Title | Description |
|---|---|---|
| `network.vpn_connection.get` | View VPN connections | View a VPN connection's details, never its preshared key. |
| `network.vpn_connection.list` | List VPN connections | List a project's VPN connections. |
| `network.vpn_connection.create` | Create VPN connections | Create a VPN connection between a VPN gateway and a customer gateway, which connects the VPC to the network behind the customer gateway. |
| `network.vpn_connection.update` | Update VPN connections | Change a VPN connection's remote prefixes, IPsec profile and tags, which changes what traffic the tunnel carries. |
| `network.vpn_connection.delete` | Delete VPN connections | Delete a VPN connection, taking its tunnel down. |
| `network.vpn_connection.rotate_key` | Rotate VPN connection keys | Replace a VPN connection's preshared key, which is shown once in the answer; the previous key stops working, so the tunnel is down until the far end has the new one. |

### `network.target_group`

| Permission | Title | Description |
|---|---|---|
| `network.target_group.get` | View target groups | View a target group, its targets and their health. |
| `network.target_group.list` | List target groups | List a project's target groups. |
| `network.target_group.create` | Create target groups | Create target groups in a VPC. |
| `network.target_group.update` | Update target groups | Change a target group's settings, such as its target selector, health check and tags. |
| `network.target_group.delete` | Delete target groups | Delete a target group. |

### `network.network_load_balancer`

| Permission | Title | Description |
|---|---|---|
| `network.network_load_balancer.get` | View network load balancers | View a network load balancer and its listeners. |
| `network.network_load_balancer.list` | List network load balancers | List a project's network load balancers. |
| `network.network_load_balancer.create` | Create network load balancers | Create network load balancers in a project. |
| `network.network_load_balancer.update` | Update network load balancers | Change a network load balancer's tags, and create, change and delete its listeners, which changes what traffic it forwards where. |
| `network.network_load_balancer.delete` | Delete network load balancers | Delete a network load balancer, which stops the traffic it forwards. |

## DNS (`dns`)

### `dns.hosted_zone`

| Permission | Title | Description |
|---|---|---|
| `dns.hosted_zone.get` | View hosted zones | View a hosted zone's details, such as its name servers. |
| `dns.hosted_zone.list` | List hosted zones | List a project's hosted zones. |
| `dns.hosted_zone.create` | Create hosted zones | Create public or private hosted zones in a project. |
| `dns.hosted_zone.update` | Update hosted zones | Change a hosted zone's tags. |
| `dns.hosted_zone.delete` | Delete hosted zones | Delete a hosted zone that holds no record sets or VPC attachments. |
| `dns.hosted_zone.verify` | Verify hosted zones | Check a public hosted zone's ownership challenge, which makes a pending zone active once its domain is proven yours. |

### `dns.record_set`

| Permission | Title | Description |
|---|---|---|
| `dns.record_set.get` | View record sets | View one of a hosted zone's record sets. |
| `dns.record_set.list` | List record sets | List a hosted zone's record sets. |
| `dns.record_set.create` | Create record sets | Create record sets in a hosted zone. |
| `dns.record_set.update` | Update record sets | Replace a record set's answer or time to live, which changes what its name resolves to. |
| `dns.record_set.delete` | Delete record sets | Delete a record set from a hosted zone. |

### `dns.vpc_attachment`

| Permission | Title | Description |
|---|---|---|
| `dns.vpc_attachment.get` | View VPC attachments | View one of a private hosted zone's VPC attachments. |
| `dns.vpc_attachment.list` | List VPC attachments | List the VPCs a private hosted zone is attached to. |
| `dns.vpc_attachment.create` | Attach private zones to VPCs | Attach a private hosted zone to a VPC, so the VPC's instances resolve its names. |
| `dns.vpc_attachment.delete` | Detach private zones from VPCs | Detach a private hosted zone from a VPC, so the VPC's instances no longer resolve its names. |

## KMS (`kms`)

### `kms.key`

| Permission | Title | Description |
|---|---|---|
| `kms.key.get` | View keys | View a key's details and state, never its key material. |
| `kms.key.list` | List keys | List a project's keys. |
| `kms.key.create` | Create keys | Create keys in a project. |
| `kms.key.update` | Update keys | Enable or disable a key, and change its tags; a disabled key refuses every use. |
| `kms.key.delete` | Delete keys | Delete a key, whose material is destroyed after a delay; from then on nothing it encrypted can be decrypted again. |
| `kms.key.undelete` | Undelete keys | Restore a deleted key before its material is destroyed; it doesn't let you delete keys. |
| `kms.key.rotate` | Rotate keys | Add a new version to a key, which new ciphertexts and signatures use from then on. |
| `kms.key.retire_context` | Retire encryption contexts | Retire an encryption context on a key the platform manages; the KMS takes it from the platform's own service agents only. |
| `kms.key.encrypt` | Encrypt with keys | Encrypt data with a key. |
| `kms.key.decrypt` | Decrypt with keys | Decrypt data with a key, which reveals whatever was encrypted with it. |
| `kms.key.generate_data_key` | Generate data keys | Generate a data key wrapped by a key, to encrypt your own data with outside the KMS. |
| `kms.key.sign` | Sign with keys | Sign data with a signing key. |
| `kms.key.get_public_key` | Get public keys | Read a signing key's public key, to verify its signatures with. |

### `kms.grant`

| Permission | Title | Description |
|---|---|---|
| `kms.grant.get` | View grants | View one of a key's grants. |
| `kms.grant.list` | List grants | List a key's grants. |
| `kms.grant.create` | Create grants | Let one of the platform's hosts use a key for one operation and encryption context, for at most an hour; it doesn't let you use the key. |
| `kms.grant.update` | Renew grants | Renew a grant, extending a host's use of a key. |
| `kms.grant.delete` | Delete grants | Retire a grant before it expires, ending a host's use of a key. |

## Volumes and snapshots (`pvs`)

### `pvs.volume`

| Permission | Title | Description |
|---|---|---|
| `pvs.volume.get` | View volumes | View a volume's details and state. |
| `pvs.volume.list` | List volumes | List a project's volumes. |
| `pvs.volume.create` | Create volumes | Create volumes, empty, from a protected snapshot or from a disk image the platform downloads. |
| `pvs.volume.delete` | Delete volumes | Delete a volume that is neither attached nor has snapshots left, with all its data. |
| `pvs.volume.update` | Update volumes | Grow a volume, which can't be undone, or change its tags. |

### `pvs.snapshot`

| Permission | Title | Description |
|---|---|---|
| `pvs.snapshot.get` | View snapshots | View a snapshot's details and state. |
| `pvs.snapshot.list` | List snapshots | List a project's snapshots. |
| `pvs.snapshot.create` | Create snapshots | Take a snapshot of a volume. |
| `pvs.snapshot.delete` | Delete snapshots | Delete an unprotected snapshot. |
| `pvs.snapshot.update` | Update snapshots | Change a snapshot's tags. |
| `pvs.snapshot.protect` | Protect snapshots | Protect a snapshot, so volumes and images can be created from it and it can't be deleted. |
| `pvs.snapshot.unprotect` | Unprotect snapshots | Unprotect a snapshot that no image or volume was made from, so it can be deleted. |

## Observability (`observability`)

### `observability.metric`

| Permission | Title | Description |
|---|---|---|
| `observability.metric.get` | Read metrics | Read the metrics of an instance, a volume or a network interface, such as its CPU or traffic. |
| `observability.metric.list` | List metrics | List the metrics a project can query, with their units and the resource types they can be queried on. |

### `observability.log_group`

| Permission | Title | Description |
|---|---|---|
| `observability.log_group.get` | View log groups | View a log group's details, such as its retention and tags, but not its entries. |
| `observability.log_group.list` | List log groups | List a project's log groups in a region. |
| `observability.log_group.create` | Create log groups | Create log groups in a project, with how long each keeps its entries. |
| `observability.log_group.update` | Update log groups | Change a log group's retention, description and tags; a shorter retention deletes the entries older than it. |
| `observability.log_group.delete` | Delete log groups | Delete a log group and every entry in it for good. |

### `observability.log_entry`

| Permission | Title | Description |
|---|---|---|
| `observability.log_entry.create` | Write log entries | Write entries to a log group, without reading any. |
| `observability.log_entry.read` | Read log entries | Read, search and count the entries in a log group. |

## Secret Manager (`secretmanager`)

### `secretmanager.secret`

| Permission | Title | Description |
|---|---|---|
| `secretmanager.secret.get` | View secrets | View a secret's details, never its value. |
| `secretmanager.secret.list` | List secrets | List a project's secrets. |
| `secretmanager.secret.create` | Create secrets | Create secrets in a project, without adding a value. |
| `secretmanager.secret.update` | Update secrets | Change a secret's tags. |
| `secretmanager.secret.delete` | Delete secrets | Schedule a secret's deletion, which makes its versions unreadable at once and destroys them when its recovery window ends. |
| `secretmanager.secret.force_delete` | Delete secrets at once | Together with deleting secrets, destroy a secret and every version at once, with no recovery window. |
| `secretmanager.secret.restore` | Restore secrets | Restore a deleted secret before its recovery window ends. |

### `secretmanager.secret_version`

| Permission | Title | Description |
|---|---|---|
| `secretmanager.secret_version.get` | View secret versions | View a secret version's details and state, never its value. |
| `secretmanager.secret_version.list` | List secret versions | List a secret's versions. |
| `secretmanager.secret_version.add` | Add secret versions | Add a new version, with a new value, to a secret. |
| `secretmanager.secret_version.access` | Access secret values | Read the value of a secret's versions, the only permission that reveals one. |
| `secretmanager.secret_version.enable` | Enable secret versions | Enable a disabled secret version, so its value can be read again. |
| `secretmanager.secret_version.disable` | Disable secret versions | Disable a secret version, so its value can't be read until it is enabled again. |
| `secretmanager.secret_version.destroy` | Destroy secret versions | Destroy a secret version's value for good. |

## Object Storage (`objectstorage`)

### `objectstorage.bucket`

| Permission | Title | Description |
|---|---|---|
| `objectstorage.bucket.get` | View buckets | View a bucket's details, such as its tags. |
| `objectstorage.bucket.list` | List buckets | List a project's buckets in a region. |
| `objectstorage.bucket.create` | Create buckets | Create empty buckets in a project, under a name unique in their region across every project. |
| `objectstorage.bucket.delete` | Delete buckets | Delete a bucket for good; for 30 days after, only its project can take its name again. |
| `objectstorage.bucket.set_hmac_key_access` | Switch HMAC keys on buckets | Allow or deny requests signed with an HMAC key, a service account's static S3 secret, on a bucket; new buckets deny them. |
| `objectstorage.bucket.set_public_access` | Make buckets public | Let anyone read a bucket's objects without a credential, or make it private again; new buckets are private. |
| `objectstorage.bucket.set_website` | Set bucket websites | Serve a public bucket as a static website on its own host, change its index and error documents, or remove the website. |
| `objectstorage.bucket.get_versioning` | View bucket versioning | View whether a bucket keeps earlier versions of its objects. |
| `objectstorage.bucket.set_versioning` | Set bucket versioning | Turn on or suspend keeping earlier versions of a bucket's objects. |
| `objectstorage.bucket.get_default_retention` | View bucket default retention | View how long a bucket with object lock keeps new objects from being deleted. |
| `objectstorage.bucket.set_default_retention` | Set bucket default retention | Set, change or remove how long a bucket with object lock keeps new objects from being deleted; objects written before keep the retention they have. |
| `objectstorage.bucket.get_lifecycle` | View bucket lifecycle rules | View a bucket's lifecycle rules: which objects expire, and when. |
| `objectstorage.bucket.set_lifecycle` | Set bucket lifecycle rules | Replace or remove a bucket's lifecycle rules; a rule deletes the objects it matches once they expire. |

### `objectstorage.object`

| Permission | Title | Description |
|---|---|---|
| `objectstorage.object.read` | Read objects | Download a bucket's objects, whole or in ranges, and any earlier version of them, and read their metadata. |
| `objectstorage.object.list` | List objects | List a bucket's objects and their versions, its unfinished multipart uploads and their parts. |
| `objectstorage.object.create` | Write objects | Upload objects to a bucket, in one request, in parts or as a copy, replacing an object of the same key. |
| `objectstorage.object.delete` | Delete objects | Delete a bucket's objects, or one of their versions for good, and abort unfinished multipart uploads. |
| `objectstorage.object.set_retention` | Set object retention | Set or extend how long an object version in a bucket with object lock can't be deleted, when it is written or later. |
| `objectstorage.object.set_legal_hold` | Set object legal holds | Put a legal hold on an object version in a bucket with object lock, which keeps it from being deleted until the hold is released, or release it. |
| `objectstorage.object.bypass_governance_retention` | Bypass governance retention | Delete an object version before its GOVERNANCE retention ends, with the permission to delete objects, or shorten that retention, with the permission to set it; a COMPLIANCE retention and a legal hold can't be bypassed. |

## Kubernetes (`kubernetes`)

### `kubernetes.cluster`

| Permission | Title | Description |
|---|---|---|
| `kubernetes.cluster.get` | View clusters | View a cluster's details: its Kubernetes version, state, endpoint and tags. |
| `kubernetes.cluster.list` | List clusters | List a project's clusters in a region. |
| `kubernetes.cluster.create` | Create clusters | Create clusters in a project, each with a control plane Origin runs. |
| `kubernetes.cluster.update` | Update clusters | Change a cluster's tags. |
| `kubernetes.cluster.delete` | Delete clusters | Delete a cluster's control plane and everything stored in it, for good. |
| `kubernetes.cluster.access_admin` | Administer inside clusters | Sign in to a cluster's Kubernetes API as a cluster administrator, with Kubernetes's cluster-admin role: every object in every namespace, RBAC included. |
| `kubernetes.cluster.access_edit` | Change workloads inside clusters | Sign in to a cluster's Kubernetes API with Kubernetes's edit role: create, change and delete workloads and most objects in its namespaces, but not roles or role bindings. |
| `kubernetes.cluster.access_view` | View workloads inside clusters | Sign in to a cluster's Kubernetes API with Kubernetes's view role: read most objects in its namespaces, but not secrets, roles or role bindings. |
| `kubernetes.cluster.get_break_glass_credentials` | Get break-glass credentials for clusters | Get a cluster-administrator kubeconfig whose client certificate is valid for at most an hour, for when signing in with Origin IAM fails, each issue recorded in the audit log. |

### `kubernetes.node_pool`

| Permission | Title | Description |
|---|---|---|
| `kubernetes.node_pool.get` | View node pools | View a node pool's details: its zone, instance type, node count, network, node labels and taints, nodes with their instances and states, state and tags. |
| `kubernetes.node_pool.list` | List node pools | List a cluster's node pools, with their details. |
| `kubernetes.node_pool.create` | Create node pools | Create node pools in a cluster, each launching instances in the cluster's project. |
| `kubernetes.node_pool.update` | Update node pools | Change a node pool's node count or its autoscaling, which launches or deletes its instances, its nodes' labels and its tags. |
| `kubernetes.node_pool.remove_nodes` | Remove nodes from node pools | Remove chosen nodes from a node pool, which deletes their instances and lowers its node count. |
| `kubernetes.node_pool.delete` | Delete node pools | Delete a node pool and its nodes' instances. |
| `kubernetes.node_pool.resize` | Resize autoscaled node pools | Change the node count of an autoscaled node pool within its minimum and maximum, as the cluster autoscaler does. |

## Databases (`database`)

### `database.database`

| Permission | Title | Description |
|---|---|---|
| `database.database.get` | View databases | View a database's details: its engine, size, settings, endpoint, state and health, and the name of the secret with its password, never the password. |
| `database.database.list` | List databases | List a project's databases in a region. |
| `database.database.create` | Create databases | Create databases in a project, empty or restored from a backup. |
| `database.database.update` | Update databases | Change a database's version, size, settings, tags, deletion protection, the security groups that decide who reaches it, and its backup retention, which deletes scheduled backups when it is shortened. |
| `database.database.delete` | Delete databases | Delete a database and its storage, for good. |
| `database.database.rotate_password` | Rotate database passwords | Replace the password of a database's administrator with a new one, without seeing it. |
| `database.database.fail_over` | Fail over databases | Make a database's standby its primary, which drops its connections once. |

### `database.backup`

| Permission | Title | Description |
|---|---|---|
| `database.backup.get` | View database backups | View a backup's details: its state, engine version, size and times. |
| `database.backup.list` | List database backups | List a database's backups. |
| `database.backup.create` | Create database backups | Take a backup of a database, which is kept until it is deleted. |
| `database.backup.delete` | Delete database backups | Delete a backup of a database, for good. |

<!-- END permission catalog -->

## Related

- [Built-in roles](roles.md)
- [Access model](access-model.md)
- [Check access](check-access.md)
- [IAM reference](reference/index.md)
