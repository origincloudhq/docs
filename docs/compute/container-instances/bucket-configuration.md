---
id: container-instances-bucket-configuration
title: Keep a container's configuration in a bucket
nav_title: Configuration in a bucket
description: Put configuration files in an Object Storage bucket and have a container instance read them at every start, so you can change them without a new launch.
page_type: task
parent: container-instances
nav_order: 40
tags: [compute, instances, storage, service-accounts, api]
related: [instances-service-account, reference-container-configuration]
last_reviewed: 2026-12-23
---

# Keep a container's configuration in a bucket

Keep a configuration file as an object in a bucket when it's too large for the launch, or when you want to change it without replacing the instance. The instance reads the object each time it starts the container and puts it into the container as a read-only file.

A small file that belongs to one version of your service is simpler as [`content`](../reference/container-configuration.md#files) in the configuration itself.

## Before you begin

- A bucket in the project, for example `shop-config`. See [Create a bucket](../../object-storage/getting-started.md#step-1-create-a-bucket).
- A `WORKLOAD` service account for the instance, and `iam.service_account.act_as` on it. See [Let a service account read the secret](secrets.md#let-a-service-account-read-the-secret) for how to create one.
- A way for the instance to reach the bucket: the internet, or a gateway endpoint of its VPC. See [Reaching the S3 endpoint](../../object-storage/index.md#reaching-the-s3-endpoint).

## Launch with a file from the bucket

1. Upload the file, with any S3 client. For the AWS CLI's setup, see [Get started with Object Storage](../../object-storage/getting-started.md):

   ```sh
   aws s3 cp app.conf s3://shop-config/web/app.conf
   ```

2. Let the service account read the project's buckets:

   ```sh
   curl -sS -X POST \
     https://iam.origincloudapis.eu/v1beta1/projects/<project-id>/roleBindings \
     -H "$(origin id token --as-header --raw)" \
     -H "Content-Type: application/json" \
     -d '{
       "member": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
       "role": "//iam.origincloudapis.eu/roles/objectstorage.viewer"
     }'
   ```

3. Name the bucket and the object's key in `files`, and set `serviceAccount`:

   ```json
   {
     "launchTemplateData": {
       "instanceType": "//compute.origincloudapis.eu/instanceTypes/gp1.core.2",
       "imageFamily": "//compute.origincloudapis.eu/imageFamilies/origin-linux-13-container",
       "bootVolume": {"sizeGib": 10},
       "networkInterfaces": [{"spec": {}}],
       "serviceAccount": "//iam.origincloudapis.eu/projects/<project-id>/serviceAccounts/<service-account-id>",
       "imageConfig": {
         "image": "registry.example.com/shop/web:1.4",
         "files": [{
           "path": "/etc/app/app.conf",
           "object": {
             "bucket": "//objectstorage.origincloudapis.eu/projects/<project-id>/regions/eu-central1/buckets/shop-config",
             "key": "web/app.conf"
           }
         }]
       }
     }
   }
   ```

   Send it as in [Launch with the CLI](launch.md#launch-with-the-cli) or [Launch with the REST API](launch.md#launch-with-the-rest-api). With Terraform, write the same fields in `image_config`:

   ```hcl
     image_config = jsonencode({
       image = "registry.example.com/shop/web:1.4"
       files = [{
         path   = "/etc/app/app.conf"
         object = { bucket = origincloud_objectstorage_bucket.config.id, key = "web/app.conf" }
       }]
     })
   ```

The launch checks that the bucket exists and that the service account can read objects in it. It doesn't check the object: if the object is missing, the instance is launched, and its container starts once you upload the object.

## Change the file

1. Upload the new content under the same key.
2. Stop and start the instance. A running container keeps the file it started with:

   ```sh
   origin compute stop-instance --instance <instance-id>
   origin compute start-instance --instance <instance-id>
   ```

Every instance that names the object reads the new content at its next start, also one that restarts because its container exited. To choose the moment for each instance, upload the new content under a new key and [replace the instances](replace.md).

## Limits

- An object can be at most 64 MiB.
- All files of a container are held in memory and together take at most half of the instance's memory.

Larger data belongs on a [volume](data-volume.md), or your program reads it from the bucket itself with the instance's [temporary credentials](../../object-storage/from-an-instance.md).

> **Important:** Don't keep passwords or keys in these files. Everyone who can read the bucket can read them. See [Give a container secrets](secrets.md).

## Related

- [Container configuration](../reference/container-configuration.md#files)
- [Gateway endpoints](../../network/gateway-endpoints/index.md)
