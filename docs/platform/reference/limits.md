---
id: reference-limits
title: Limits
description: The quotas on what your organization and its projects can hold, how to read current usage against them, how to set project budgets, and the platform's hard limits.
page_type: reference
parent: reference
nav_order: 30
tags: [quotas, reference, organizations, projects]
last_reviewed: 2026-12-31
---

# Limits

Quotas cap how much your organization can hold at once, such as instances, vCPUs or volume storage. They protect you from runaway automation and the platform from overload. This page lists every quota, how to read it, and the hard limits that apply regardless of quota.

## How quotas work

Quotas apply at two levels, and both are checked on every request that consumes one:

**Organization quota**  
The limit for the whole organization. Origin Cloud sets it, and it can differ between organizations. To raise it, contact Origin Cloud support.

**Project budget**  
An optional limit you set on a single project, so one project can't use up the whole organization's allowance. A project has no budget until you set one; it's then bounded only by the organization quota. A budget can't exceed the organization quota for the same dimension, and the budgets of several projects may add up to more than the organization quota: they're limits, not reservations.

Quotas count what exists now, not what you created over time. Deleting a resource frees its share of the quota at once.

## Read your quota

`GetOrganizationQuota` returns each limit together with current usage. Usage is recounted continuously, so a resource you just created or deleted can take up to half a minute to show; the limit itself is enforced on the exact count. Anyone with read access to the organization can read it. If usage isn't available yet, the request fails with [`SERVICE_UNAVAILABLE`](errors.md#service_unavailable); retry.

```sh
curl -sS https://resourcemanager.origincloudapis.eu/v1beta1/organizations/<org-id>/quota \
  -H "Authorization: Bearer <access-token>"
```

The response holds the limits (`maxInstances`, `maxVcpu`, `maxVolumeGib`, `maxVpcs`, `maxPublicIps`, `maxHostedZones`, `maxRecordSets`, `maxDatabases`, `maxDatabaseVcpu`, `maxDatabaseStorageGib`) and, in `usage`, how much the organization's projects use together (`instances`, `vcpu`, `volumeGib`, `vpcs`, `publicIps`, `hostedZones`, `recordSets`, `databases`, `databaseVcpu`, `databaseStorageGib`). The two DNS figures and the three of [managed databases](#managed-databases) are left out while they can't be counted; the others are returned all the same.

`GET /v1beta1/projects/<project-id>/quota` (`GetProjectQuota`) returns the same fields for one project. There, a `max*` field is left out when the project has no budget for that dimension.

With the CLI, read the organization's quota and a project's budgets, each with its usage:

```sh
origin resourcemanager get-organization-quota --organization <organization-id>
origin resourcemanager get-project-quota --project <project-id>
```

A project budget that isn't set is left out of the output.

## Set a project budget

Set or remove a project's budgets with `origin resourcemanager update-project-quota`. Each dimension has a flag that sets it and a `--no-` flag that removes it; dimensions you don't name stay as they are. For example, to allow the project 16 vCPUs and remove its instance budget:

```sh
origin resourcemanager update-project-quota --project <project-id> \
  --max-vcpu 16 --no-max-instances
```

The flags are `--max-instances`, `--max-vcpu`, `--max-volume-gib`, `--max-vpcs` and `--max-public-ips`. With the API, call `UpdateProjectQuota`. Only the budgets named in `updateMask` change, and a budget named there but left out of the body is removed. Both ways need the `admin.resource_quota.update` permission, which the Owner role has.

```sh
curl -sS -X PATCH \
  "https://resourcemanager.origincloudapis.eu/v1beta1/projects/<project-id>/quota?updateMask=maxVcpu,maxInstances" \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{"maxVcpu": 16}'
```

The budgets are `maxInstances`, `maxVcpu`, `maxVolumeGib`, `maxVpcs`, `maxPublicIps`, `maxHostedZones`, `maxRecordSets`, `maxDatabases`, `maxDatabaseVcpu` and `maxDatabaseStorageGib`. The response is the project's quota, as `GetProjectQuota` returns it. A negative value, or one above the organization quota, is refused rather than capped. Lowering a budget below current usage doesn't remove anything; it refuses further growth until usage drops below the budget.

## What a refusal looks like

A request that would exceed a quota fails with [`QUOTA_EXCEEDED`](errors.md#quota_exceeded), HTTP status `429`, and nothing is created. The message names the scope, the dimension, the current usage and the limit:

```text
project quota exceeded: vCPU usage is 14, requesting 4 more would exceed the limit of 16
```

Free up usage, raise or clear the project budget, or ask Origin Cloud support for a higher organization quota.

## Compute

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| Instances | `maxInstances` | Instances that aren't terminated | Launch an instance |
| vCPU | `maxVcpu` | vCPUs of the instances that count, by instance type | Launch an instance, or change an instance to a larger type |

Stopped instances count against both quotas until you terminate them. Changing an instance to a smaller type is never refused by quota. A launch also counts the instance's root volume against the storage quota and, in a subnet that assigns public IPs, its public address against the public IP quota.

An instance holds at most 5 [health checks](../../compute/instances/service-health-checks.md). The sixth create is refused with `QUOTA_EXCEEDED`. Support can raise the limit for your organization, up to 10 per instance, or lower it for a single project. It isn't returned by `organisationQuota`.

For instance type sizes and the root disk size rules, see [Instance types](../../compute/instances/instance-types.md) and [Launch an instance](../../compute/instances/launch.md).

## Storage

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| Volume storage | `maxVolumeGib` | The size in GiB of all volumes that aren't deleted | Create or import a volume, grow a volume, or launch an instance |
| Snapshots | Not readable | Snapshots | Create a snapshot |

A resize counts only the growth, not the volume's whole new size.

The snapshot quota applies per organization. It isn't returned by `organisationQuota`; the refusal message states the limit.

Each volume also has an IOPS and throughput limit, which no quota changes: 3,000 IOPS and 125 MiB/s for a `gp1` volume. See [Performance limits](../../storage/volumes/storage-classes.md#performance-limits).

For volume sizes, see [Volumes](../../storage/volumes/index.md).

## Network

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| VPCs | `maxVpcs` | VPCs, including default VPCs | Create a VPC, or launch the first instance into a project's default VPC |
| Public IPs | `maxPublicIps` | Floating IPs, whether you allocated them or the platform assigned them at launch | Allocate a Floating IP, or launch into a subnet that assigns public IPs |
| Subnets | Not readable | Subnets | Create a subnet |
| Internet gateways | Not readable | Internet gateways | Attach an internet gateway |
| NAT gateways | Not readable | NAT gateways | Create a NAT gateway |
| Route tables | Not readable | Route tables | Create a route table |
| Network ACLs | Not readable | Network ACLs | Create a network ACL |
| Security groups | Not readable | Security groups | Create a security group |
| Rules per network ACL | Not readable | Rules in one network ACL | Add a rule to a network ACL, or replace its rules |
| Rules per security group | Not readable | Ingress and egress rules of one security group, combined | Create a security group with rules, add a rule to one, or replace its rules |
| Network load balancers | Not readable | Network load balancers, 10 by default | Create a network load balancer |
| Listeners per network load balancer | Not readable | Listeners of one network load balancer, 10 by default | Add a listener to a network load balancer |
| Target groups | Not readable | Target groups, 20 by default | Create a target group |
| Targets per target group | Not readable | Targets of one target group, 100 by default | An instance would become a target of a target group; beyond the limit it isn't added until there is room |

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| VPN gateways | Not readable | VPN gateways, 10 by default | Create a VPN gateway |
| Customer gateways | Not readable | Customer gateways, 50 by default | Create a customer gateway |
| VPN connections | Not readable | VPN connections, 50 by default | Create a VPN connection |

For the limits of site-to-site VPN that no quota changes, such as one Floating IP per VPN connection, see [Site-to-site VPN reference](../../network/site-to-site-vpn/reference.md#limits).

The quotas marked "Not readable" apply per organization and aren't returned by `organisationQuota`; the refusal message states the limit. The two rule quotas, the target quota and the listener quota apply to each network ACL, security group, target group or load balancer separately. Origin Cloud support can set a lower value of these four for a single project; you can't set them as a project budget.

A launch into a subnet that assigns public IPs needs room for one more under the public IP quota. With the quota used up, the launch fails: the instance turns `FAILED` with the quota refusal as its reason, and it gets no network interface and no address. See [Default VPC](../../network/vpcs/default-vpc.md#auto-assigned-public-ips).

For address ranges and subnet sizes, see [VPC and subnet addressing](../../network/vpcs/addressing.md).

## DNS

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| Hosted zones | `maxHostedZones` | Hosted zones, public and private, in any state | Create a hosted zone |
| Record sets | `maxRecordSets` | Record sets of all zones | Create a record set, or make a batch change that creates more than it deletes |

An organization may hold 20 hosted zones and 10,000 record sets unless Origin Cloud support has raised its quota. For the DNS API's fixed limits, see [DNS limits](../../dns/reference/limits.md).

## Object storage

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| Buckets | Not readable | Buckets in the region, of all your projects. A deleted bucket doesn't count, even while its name is held for 30 days | Create a bucket |

An organization may hold 100 buckets in a region unless Origin Cloud support has raised its quota. Support can also set a bucket limit for a single project; a project budget you set with `UpdateProjectQuota` doesn't cover buckets yet. The bucket quota isn't returned by `GetOrganizationQuota`; the refusal message states the limit. The data stored in your buckets has no quota. For the buckets themselves, see [Object storage](../../object-storage/index.md).

## Managed Kubernetes

| Limit | Value |
|---|---|
| Nodes in a node pool | 100, whether you set the node count or autoscaling's maximum |

A larger value is refused with `BAD_REQUEST`. A node pool's nodes are instances, so they also count against the [compute quotas](#compute).

## Managed databases

> **Not yet available.** Managed databases aren't offered yet. Their quotas can already be read, and set as project budgets with the API.

| Quota | Field | Counts | Checked when you |
|---|---|---|---|
| Databases | `maxDatabases` | Databases in any state, until they are gone | Create a database |
| Database vCPU | `maxDatabaseVcpu` | vCPUs of all nodes, by instance type. A database with a standby counts twice | Create a database |
| Database storage | `maxDatabaseStorageGib` | Storage of all nodes in GiB. A database with a standby counts twice | Create a database |

An organization may hold 10 databases, 16 database vCPUs and 500 GiB of database storage in a region unless Origin Cloud support has raised its quota. The limits apply to each region on its own, while `usage` adds up every region. Databases don't count against the compute and storage quotas above.

## IAM

IAM has no quotas. The number of members, role assignments and service accounts in an organization isn't limited.

| Limit | Value |
|---|---|
| Audit log entries per page | 100 by default, 500 at most. See [Audit log](../../iam/audit-log.md). |
| Org-wide Owners | At least one at all times. The last one can't be revoked or removed. |

## Organizations and projects

| Limit | Value |
|---|---|
| Projects per organization | No quota |
| Project ID | 6 to 16 lowercase letters, digits and hyphens, starting with a letter; generated when left out |
| Support cases per page | 100 by default, 500 at most |

## Related

- [Error codes](errors.md)
- [Organizations and projects](../organizations/index.md)
