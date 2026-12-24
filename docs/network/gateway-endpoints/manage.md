---
id: gateway-endpoints-manage
title: Create and manage a gateway endpoint
nav_title: Create and manage
description: Create a gateway endpoint for Object Storage in a VPC, attach the route tables of the subnets that should reach it, check it from an instance, and delete it.
page_type: task
parent: gateway-endpoints
nav_order: 20
tags: [networking, vpc, api]
last_reviewed: 2026-12-24
---

# Create and manage a gateway endpoint

Give the subnets of a VPC a private way to the region's Object Storage. At the end, an instance in an attached subnet reaches `https://objectstorage.<region>.origincloud.zone` by its name.

The steps use the REST API, with the `origin` CLI for the access token. The CLI also has commands for gateway endpoints; see [`create-vpc-endpoint`](../reference/cli.md#create-vpc-endpoint). Replace `<project-id>` and `<region>` with your own, such as `eu-central1`.

## Before you begin

- A VPC, and in it the subnets that should reach Object Storage, each associated with a route table. See [Create a VPC and subnets](../vpcs/create.md) and [Route tables](../internet-access/route-tables.md#associate-a-subnet-with-a-table).
- The `origin` CLI, logged in, for the access token in the examples. See [Use the CLI](../../platform/access/cli.md).
- `network.vpc_endpoint.create` on the VPC, and `network.vpc_endpoint.update` and `delete` on the endpoint, for example through `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).

An endpoint is attached to route tables, not subnets: every subnet whose own route table is attached reaches the service. To give only some subnets of a VPC the way, give them a route table of their own.

## Create a gateway endpoint

1. Create the endpoint in the VPC, attached to the route tables of the subnets that should reach Object Storage:

   ```sh
   curl -sS -X POST \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/vpcEndpoints" \
     -H "$(origin id token --as-header --raw)" \
     -H 'Content-Type: application/json' \
     -d '{
       "vpc": "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/vpcs/<vpc-id>",
       "service": "//network.origincloudapis.eu/endpointServices/objectstorage",
       "routeTables": ["//network.origincloudapis.eu/projects/<project-id>/regions/<region>/routeTables/<route-table-id>"],
       "tags": {"origin:name": "s3"}
     }'
   ```

   The answer is an operation. Wait until it's done:

   ```sh
   origin network wait-operation --operation <operation-name> --timeout 2m
   ```

   Its `response` is the endpoint. Note its `name`, its `serviceAddress`, and its `zones`, the zones whose subnets reach the service through it.

   `routeTables` can be left out, to attach the endpoint later. The create is refused with:

   - `BAD_REQUEST` for a service other than Object Storage, or a route table of another VPC;
   - `CONFLICT` when the VPC already has an endpoint for Object Storage, when the region doesn't serve Object Storage through endpoints yet, or when a route table has a route of your own to exactly the service address. Delete that route first.

2. Check the route in an attached table. It lists a route to `<serviceAddress>/32` whose target is `vpcEndpoint`, the endpoint's full name:

   ```sh
   curl -sS \
     "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/routeTables/<route-table-id>/routes" \
     -H "$(origin id token --as-header --raw)"
   ```

## Check it from an instance

From an instance in an attached subnet, within a minute of the operation being done:

1. The S3 endpoint's name resolves to the service address:

   ```sh
   dig +short objectstorage.<region>.origincloud.zone
   ```

   It prints the endpoint's `serviceAddress`. So does a bucket's name, such as `my-bucket.objectstorage.<region>.origincloud.zone`.

2. The S3 endpoint answers. An unsigned request gets S3's `AccessDenied`, with HTTP status `403`:

   ```sh
   curl -sS -o /dev/null -w '%{http_code}\n' https://objectstorage.<region>.origincloud.zone/
   ```

3. Configure an S3 client and use your buckets, as [Get started with Object Storage](../../object-storage/getting-started.md#step-5-configure-the-aws-cli) shows.

If the name doesn't resolve or the connection times out, see [Troubleshoot Network](../troubleshooting/index.md#an-instance-cant-reach-object-storage).

## Change the attached route tables

The update replaces the whole list. To attach a second table, send both; to detach every table, send an empty list:

```sh
curl -sS -X PATCH \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/vpcEndpoints/<vpc-endpoint-id>?updateMask=routeTables" \
  -H "$(origin id token --as-header --raw)" \
  -H 'Content-Type: application/json' \
  -d '{"routeTables": [
    "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/routeTables/<route-table-id>",
    "//network.origincloudapis.eu/projects/<project-id>/regions/<region>/routeTables/<other-route-table-id>"
  ]}'
```

Wait for the operation as above. The subnets of a table you attached reach the service within a minute. Those of a table you detached stop within a minute: their name no longer resolves to the service address, and their open connections through the endpoint stop too.

`updateMask=tags` changes the endpoint's tags, and `updateMask=*` both. The VPC and the service can't be changed: create another endpoint instead.

To see an endpoint, `GET` its `name`; to list a region's endpoints, `GET` `.../regions/<region>/vpcEndpoints`.

## Delete a gateway endpoint

```sh
curl -sS -X DELETE \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/vpcEndpoints/<vpc-endpoint-id>" \
  -H "$(origin id token --as-header --raw)"
```

Wait for the operation. Within a minute the route leaves every attached table, the name stops resolving to the service address in their subnets, and their open connections through the endpoint stop.

What else an endpoint changes:

- **Deleting the VPC** is refused with `CONFLICT` while it has an endpoint, naming it. Delete the endpoint first.
- **Deleting a route table** detaches it from the endpoint. Its subnets stop reaching the service.
- **Deleting the project** is refused while it has an endpoint.

## Related

- [How gateway endpoints work](how-it-works.md)
- [Route tables](../internet-access/route-tables.md)
- [Get started with Object Storage](../../object-storage/getting-started.md)
- [Errors](../../platform/reference/errors.md)
