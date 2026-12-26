---
id: placement-groups-manage
title: Create and manage placement groups
description: Create a placement group in a zone with the compute REST API, list and read groups, change their tags under an etag, and delete them.
page_type: task
parent: placement-groups
nav_order: 10
tags: [compute, placement-groups, api]
related: [placement-groups]
last_reviewed: 2026-12-26
---

# Create and manage placement groups

Create a placement group in the zone where its instances will run. A group is managed with the compute REST API.

## Before you begin

- A project and a zone. A group belongs to one zone of one project.
- The `compute.placement_group.create` permission on the project. Reading, listing, changing and deleting a group need `compute.placement_group.get`, `.list`, `.update` and `.delete`. See [Permissions](../../iam/permissions.md).
- An access token for the REST API, such as `origin id token --raw`. See [Use the API](../../platform/access/api.md).

## Create a group

1. Send the group as the request body with its `strategy`. Name it with the `origin:name` tag:

   ```sh
   curl -s -X POST \
     "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/placementGroups" \
     -H "Authorization: Bearer $(origin id token --raw)" \
     -H "Content-Type: application/json" \
     -d '{
       "strategy": "SPREAD_HOSTS",
       "tags": {"origin:name": "web"}
     }'
   ```

   `SPREAD_HOSTS` keeps the group's instances on different hosts wherever one has room. See [When instances of a group share a host](launch.md#when-instances-of-a-group-share-a-host).

   The response is the group, with its `name`, `strategy`, `creator`, `createTime`, `tags` and `etag`. A request without a `strategy` is refused with `BAD_REQUEST` naming `placementGroup.strategy`, and nothing is created.

2. Note the group's `name`. Its full name is `//compute.origincloudapis.eu/` followed by that `name`.

To make a create safe to retry, send a UUID as `requestId` in the query string. A repeat with the same id returns the first request's group instead of creating a second one.

## List and read groups

List a project's groups in a zone, oldest first:

```sh
curl -s \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/placementGroups" \
  -H "Authorization: Bearer $(origin id token --raw)"
```

Read one by its name:

```sh
curl -s \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/placementGroups/<placement-group-id>" \
  -H "Authorization: Bearer $(origin id token --raw)"
```

A group of another project, or one that doesn't exist, answers `NOT_FOUND`.

## Change its tags

Tags are the only thing about a group you can change. The tags you send replace all of the group's tags. Send the `etag` you read the group with, so that the change applies only if nobody changed the group since:

```sh
curl -s -X PATCH \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/placementGroups/<placement-group-id>?updateMask=tags" \
  -H "Authorization: Bearer $(origin id token --raw)" \
  -H "Content-Type: application/json" \
  -d '{"tags": {"origin:name": "web-prod"}, "etag": "<etag>"}'
```

If the group changed after you read it, the request is refused with `CONFLICT` and nothing changes. Read the group again and repeat the change. Without an `etag`, the change applies to the group as it is.

## Delete a group

```sh
curl -s -X DELETE \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/<zone>/placementGroups/<placement-group-id>" \
  -H "Authorization: Bearer $(origin id token --raw)"
```

The group and its tags are removed. A group with an instance that isn't terminated is refused with `CONFLICT`, naming how many it has, and nothing changes. Terminate its instances first. Instances terminated before the delete keep naming the group.

## Related

- [Placement groups](index.md)
- [Launch instances into a placement group](launch.md)
- [Tags](../../platform/tags.md)
