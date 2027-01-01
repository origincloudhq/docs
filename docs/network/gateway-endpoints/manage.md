---
id: gateway-endpoints-manage
title: Create and manage a gateway endpoint
nav_title: Create and manage
description: Create a gateway endpoint for Object Storage in a VPC, attach the route tables of the subnets that should reach it, check it from an instance, and delete it.
page_type: task
parent: gateway-endpoints
nav_order: 20
tags: [networking, vpc, cli, api]
last_reviewed: 2027-01-01
---

# Create and manage a gateway endpoint

Give the subnets of a VPC a private way to the region's Object Storage. At the end, an instance in an attached subnet reaches `https://objectstorage.<region>.origincloud.zone` by its name.

The steps show the `origin` CLI and the REST API. Replace `<project-id>` and `<region>` with your own, such as `eu-central1`.

## Before you begin

- A VPC, and in it the subnets that should reach Object Storage, each associated with a route table. See [Create a VPC and subnets](../vpcs/create.md) and [Route tables](../internet-access/route-tables.md#associate-a-subnet-with-a-table).
- The `origin` CLI, logged in, with a default project and region. See [Use the CLI](../../platform/access/cli.md#set-a-default-project-zone-and-region). The REST examples use it for the access token.
- `network.vpc_endpoint.create` on the VPC, and `network.vpc_endpoint.update` and `delete` on the endpoint, for example through `roles/owner` on the project. See [Roles](../../iam/roles.md#rolesowner).

An endpoint is attached to route tables, not subnets: every subnet whose own route table is attached reaches the service. To give only some subnets of a VPC the way, give them a route table of their own.

## Create a gateway endpoint

1. Create the endpoint in the VPC, attached to the route tables of the subnets that should reach Object Storage:

   ```sh
   origin network create-vpc-endpoint --vpc <vpc-id> --service objectstorage \
     --route-table <route-table-id> --tag origin:name=s3
   ```

   For several route tables, repeat `--route-table`. The command waits until the endpoint is created, then prints it.

   With the REST API:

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

   The REST API answers with an operation. Wait until it's done:

   ```sh
   origin network wait-operation --operation <operation-name> --timeout 2m
   ```

   Its `response` is the endpoint.

   Note the endpoint's `name`, which ends with its id, its `serviceAddress`, and its `zones`, the zones whose subnets reach the service through it.

   The route tables can be left out, to attach the endpoint later. The create is refused with:

   - `BAD_REQUEST` for a service other than Object Storage, or a route table of another VPC;
   - `CONFLICT` when the VPC already has an endpoint for Object Storage, when the region doesn't serve Object Storage through endpoints yet, or when a route table has a route of your own to exactly the service address. Delete that route first.

2. Check the route in an attached table:

   ```sh
   origin network list-routes --route-table <route-table-id>
   ```

   The table has a route to `<serviceAddress>/32` with the endpoint's id under `VPC ENDPOINT`.

   With the REST API, the route's target is `vpcEndpoint`, the endpoint's full name:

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

The update replaces the whole list. To attach a second table, give both:

```sh
origin network update-vpc-endpoint --vpc-endpoint <vpc-endpoint-id> \
  --route-table <route-table-id> --route-table <other-route-table-id>
```

To detach every table, give `--no-route-tables` instead.

With the REST API, send the whole list, or an empty one to detach every table:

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

Wait for the REST API's operation as above. The subnets of a table you attached reach the service within a minute. Those of a table you detached stop within a minute: their name no longer resolves to the service address, and their open connections through the endpoint stop too.

To change the endpoint's tags, give every tag to keep with `--tag`, or use `updateMask=tags` with the REST API; `updateMask=*` changes both. The VPC and the service can't be changed: create another endpoint instead.

To see an endpoint, or list a region's endpoints:

```sh
origin network get-vpc-endpoint --vpc-endpoint <vpc-endpoint-id>
origin network list-vpc-endpoints
```

With the REST API, `GET` the endpoint's `name`, or `.../regions/<region>/vpcEndpoints`.

## Delete a gateway endpoint

```sh
origin network delete-vpc-endpoint --vpc-endpoint <vpc-endpoint-id> --yes
```

With the REST API:

```sh
curl -sS -X DELETE \
  "https://network.origincloudapis.eu/v1beta1/projects/<project-id>/regions/<region>/vpcEndpoints/<vpc-endpoint-id>" \
  -H "$(origin id token --as-header --raw)"
```

Wait for the REST API's operation as above. Within a minute of the delete being done, the route leaves every attached table, the name stops resolving to the service address in their subnets, and their open connections through the endpoint stop.

What else an endpoint changes:

- **Deleting the VPC** is refused with `CONFLICT` while it has an endpoint, naming it. Delete the endpoint first.
- **Deleting a route table** detaches it from the endpoint. Its subnets stop reaching the service.
- **Deleting the project** is refused while it has an endpoint.

## Related

- [How gateway endpoints work](how-it-works.md)
- [Route tables](../internet-access/route-tables.md)
- [`create-vpc-endpoint` and the other CLI commands](../reference/cli.md#create-vpc-endpoint)
- [Get started with Object Storage](../../object-storage/getting-started.md)
- [Errors](../../platform/reference/errors.md)
