---
id: troubleshooting
title: Troubleshoot Compute
nav_title: Troubleshooting
description: Fix common Compute problems - failed instances, refused launches, guests that don't boot, unknown health, failing health checks, containers that don't start, clock, SSH and pod networking issues.
page_type: troubleshooting
parent: home
nav_order: 60
tags: [troubleshooting, compute, instances]
last_reviewed: 2026-12-26
---

# Troubleshoot Compute

Each section starts from what you see. The CLI and the REST API report an instance's status as `state` and its reason as `stateReason`. For the meaning of every reason, see [Status reasons](../reference/status-reasons.md).

## Instance status is FAILED

**Symptom:** `origin compute get-instance` shows `state: FAILED` and a `stateReason`.

**Cause:** The host refused or never confirmed a start or a stop, or a volume, network interface or placement the instance needed failed. `FAILED` doesn't mean the guest is stopped.

**Resolution:**

1. Read `stateReason` and look it up in [Status reasons](../reference/status-reasons.md).
2. Fix anything the reason names, such as a quota or a full subnet.
3. Start the instance with `origin compute start-instance`, or terminate it with `origin compute delete-instance --yes`. Don't leave a `FAILED` instance sitting: it keeps its capacity, its volumes and its network interface, and a public IPv4 address on that interface stays billed until you terminate the instance. See [When a lifecycle operation fails](../instances/lifecycle.md#when-a-lifecycle-operation-fails).

## Image status is FAILED

**Symptom:** `origin compute get-image` shows `state: FAILED` and a `stateReason`, and a launch from the image is refused with `FAILED_PRECONDITION`.

**Cause:** when the image was created, one of the snapshots it's created from couldn't be cloned from. `stateReason` names the snapshot and the disk, and says why: the snapshot isn't `PROTECTED` (it was unprotected before the image was created), isn't `COMPLETED`, isn't in the image's project, or is larger than the disk's size.

**Fix:**

1. Delete the image. While it exists, its snapshots can't be unprotected or deleted.

   ```sh
   origin compute delete-image --image <image-id> --yes
   ```

2. Fix the snapshot `stateReason` names, for example protect it again. See [Create and protect a snapshot](../../storage/snapshots/create-and-protect.md).
3. Create the image again. See [Create an image](../images/create.md).

A launch from an image that is still `PENDING` is refused with `FAILED_PRECONDITION` too. Wait until it reads `AVAILABLE`, usually within seconds.

## Launch refused with INSUFFICIENT_CAPACITY

**Symptom:** The launch or start fails with `INSUFFICIENT_CAPACITY` and a message such as `insufficient capacity for instance type gp1.core.16: no host has 16 vCPU and 65536 MiB memory free right now; retry later, or launch a smaller type`.

A message that names `network and storage bandwidth` means that the machines with room for the type have too little bandwidth left for it.

**Cause:** No machine has room for that instance type right now, or no machine serves its kind. This is a refusal, not a fault. Nothing was created.

**Resolution:**

1. Retry the same request later.
2. Or choose a smaller type, or a type of another kind. See [Instance types](../instances/instance-types.md).

## Launch, start or type change refused with PRODUCT_UNAVAILABLE

**Symptom:** `create-instance`, `start-instance` or `update-instance --instance-type` fails with `PRODUCT_UNAVAILABLE`, naming an instance type or storage class.

**Cause:** The type or class is no longer offered, or isn't on sale. A stopped instance whose type was withdrawn can't start as that type.

**Resolution:**

1. List the types on sale and pick one:

   ```sh
   origin compute list-instance-types
   ```

2. For a stopped instance, change its type, then start it. See [Change an instance's type](../instances/change-type.md).

## GUEST_PRESENT is IMPAIRED

**Symptom:** The instance is `RUNNING`, but its health checks show `GUEST_PRESENT` as `IMPAIRED` and `availability` as `IMPAIRED`. Both the CLI and the REST API report them under `health`.

**Cause:** The machine carrying the instance is reachable and no longer runs it. Waiting won't bring it back.

**Resolution:**

1. Stop the instance with `origin compute stop-instance`, which waits until it reads `STOPPED`.
2. Start it again. It can start on any machine, with its volumes and addresses unchanged.

See [Instance health checks](../instances/health-checks.md#when-guest_present-is-impaired).

## Health checks show INSUFFICIENT_DATA

**Symptom:** Checks read `INSUFFICIENT_DATA` and `availability` reads `UNKNOWN`, often with `HOST_REACHABLE` as `IMPAIRED` first.

**Cause:** The platform has lost contact with the machine carrying the instance, so it can't observe the instance. It doesn't know whether the instance is still running. Right after launch, checks also read `INSUFFICIENT_DATA` until the first observation arrives.

**Resolution:**

1. Wait a few minutes. If the machine comes back, the checks return to `OK`.
2. If the machine failed, the platform records the instance as `STOPPED` with a reason in `stateReason`. Start it again. See [When the machine under an instance fails](../instances/host-failure.md).
3. If `HOST_REACHABLE` stays `IMPAIRED`, or the checks stay `INSUFFICIENT_DATA` on a running instance, contact Origin Cloud support. The `SYSTEM` category means there is nothing to fix inside the instance.

## System clock synchronized: no

**Symptom:** `timedatectl` inside the instance shows `System clock synchronized: no`.

**Cause:** Either the guest isn't using the platform's time service, or the physical machine's own clock isn't synchronized and the platform is telling the guest not to trust it.

**Resolution:**

1. Check that `NTP service: active` is shown. If it isn't, enable the guest's time service with `sudo timedatectl set-ntp true`.
2. If you pointed the guest at an external time server, check that the instance has internet access.
3. If the guest uses the platform's time service and the clock stays unsynchronized, contact Origin Cloud support.

See [Guest environment](../instances/guest-environment.md#time-synchronization).

## Can't connect over SSH

**Symptom:** `ssh` times out, or fails with `Permission denied (publickey)`.

**Cause:** The wrong user name or key, a security group that doesn't allow port 22, an instance with no public address, or a subnet with no route to the internet.

**Resolution:**

1. Check the user name. Use the instance's `loginUser` from `origin compute get-instance`, not `root`.
2. Check the key. Use the private key of the key pair the instance was launched with. An instance whose `keyPair` is empty was launched without one and has no SSH key: nobody can log in to it over SSH.
3. Check that a security group on the instance's network interface allows inbound TCP port 22 from your address. The default VPC's default group does, unless its rules were changed. A network interface with no security group admits nothing; list its groups with `origin network list-security-group-associations --network-interface <network-interface-id>`. See [Security groups](../../network/traffic-control/security-groups.md).
4. Check that the instance has a public address: a floating IP associated with its network interface, or one the platform assigned at launch. `origin network list-floating-ips` shows each floating IP's `address` and `networkInterface`. See [Floating IPs](../../network/internet-access/floating-ips.md).
5. In a VPC you created, check that the VPC has an Internet Gateway and the instance's subnet has a route table with a default route to it. See [Route tables](../../network/internet-access/route-tables.md).
6. Check that the instance is `RUNNING` and its `health.availability` is `AVAILABLE`.
7. Read the instance's [serial output](../instances/serial-output.md). It shows whether the guest booted, got an address from DHCP, ran cloud-init, created the login user and started its SSH server, or where it stopped.

## An instance is RUNNING, but its guest doesn't come up

**Symptom:** The instance reads `RUNNING`, but it doesn't answer on the network, its health checks fail, or SSH times out, long after the launch or a start.

**Cause:** `RUNNING` says that the virtual machine runs, not that its guest booted. The boot loader, the kernel or cloud-init stopped on an error, or the guest is waiting for something, such as a disk it can't find or a file system check.

**Resolution:**

1. Read the instance's [serial output](../instances/serial-output.md) and look at its last lines.
2. For your own image, check that its kernel writes to the serial port: empty output from a running instance usually means it doesn't. See [Your own images](../instances/serial-output.md#your-own-images).
3. If cloud-init reports an error in your user data, fix the user data while the instance is stopped. See [Change user data while the instance is stopped](../instances/user-data.md#change-user-data-while-the-instance-is-stopped).
4. If the output stops at a step the platform handles, such as fetching the instance's configuration from `169.254.169.254`, contact Origin Cloud support with the instance's name and the last lines of its output.

## Pod networking broken between cloned instances

**Symptom:** Instances launched from your own image can't reach each other over VXLAN. Kubernetes pod networking with VXLAN or Geneve encapsulation fails between nodes, while the nodes reach each other directly.

**Cause:** The instances share one machine-id, inherited from the image. Their VXLAN devices then get the same MAC address and can't exchange packets.

**Resolution:**

1. Run `cat /etc/machine-id` on two affected instances. Identical output confirms the cause.
2. On each affected instance, generate a new machine-id and reboot:

   ```sh
   sudo rm -f /etc/machine-id /var/lib/dbus/machine-id
   sudo systemd-machine-id-setup
   sudo reboot
   ```

3. Fix the image so new instances don't inherit it. Clear the machine-id before you snapshot. See [Create an image](../images/create.md).

## A health check stays UNHEALTHY or NO_DATA while the service runs

**Symptom:** A health check you defined reads `UNHEALTHY`, or stays `NO_DATA`, on a `RUNNING` instance whose service answers your own requests.

**Cause:** Probes come from `169.254.169.254` on the machine the instance runs on, not from your clients. Something inside the instance refuses or can't answer them. `NO_DATA` right after a create, a change or a start is normal for up to `healthyThreshold` intervals while the check decides.

**Resolution:**

1. Check that the service listens on the check's `ipv4Address`, not only on `127.0.0.1`, and on its `port`.
2. Check a firewall inside the instance, such as `iptables`, `nftables` or `ufw`: it has to admit `169.254.169.254` on the check's port. Security groups and network ACLs don't apply to probes, so changing them doesn't help.
3. Check that the instance has a route to `169.254.169.254` on the interface that holds the checked address, for example with `ip route get 169.254.169.254`. Instances get one over DHCP; a static network configuration has to keep it. See [Guest environment](../instances/guest-environment.md#network-configuration).
4. For an HTTP check, request the `path` yourself from inside the instance and compare the status with `expectedStatus`.

The opposite doesn't hold: a `HEALTHY` check doesn't mean your clients reach the service. Security groups and network ACLs still apply to them. See [How probes reach your instance](../instances/service-health-checks.md#how-probes-reach-your-instance).

## A container instance is RUNNING, but its container isn't

**Symptom:** A [container instance](../container-instances/index.md) reads `RUNNING`, but its service doesn't answer, minutes after the launch.

**Cause:** `RUNNING` says that the virtual machine runs. The container starts only once its volumes are attached, its image is pulled, and its secrets and bucket files are read. Something of that is missing, or the container starts and exits again. The instance keeps trying, and says what it waits for or why the container stopped on its serial port.

**Resolution:**

1. Read the instance's [serial output](../instances/serial-output.md). Its last lines name what the instance waits for, such as a volume, or why the image couldn't be pulled or a secret couldn't be read, and show the container's own output and exit code. If it names the cause, fix that and skip the rest.
2. Read the instance's configuration back, as the platform has it, in `imageConfig`. The CLI prints it from version 7.2.0:

   ```sh
   origin compute get-instance --instance <instance-id>
   ```

3. Check that every volume in `volumeMounts` is attached to this instance. The container waits for all of them:

   ```sh
   origin compute list-volume-attachments --instance <instance-id>
   ```

   A volume has to be blank, or hold an ext4 or XFS file system without a partition table. See [What a volume must look like](../container-instances/data-volume.md#what-a-volume-must-look-like).
4. Check that the instance reaches the internet: it needs a public address or a NAT gateway, a route, and a security group with an egress rule. See [Network](../container-instances/how-it-works.md#network).
5. Check the image on your own computer. `docker manifest inspect <image>` shows whether the name is right and whether there is a `linux/amd64` build. For a private registry, check the [credentials](../container-instances/private-registry.md#store-the-credentials).
6. Check that the boot volume has room for the image. Without `bootVolume` in the launch, it has little.
7. Check that each `mode` in `files` is octal, such as `"0400"`, and that each bucket object exists.
8. If the configuration names secrets for the container, look for the instance's reads in the [audit log](../../iam/audit-log.md). Reads that succeeded, again and again, mean that the container starts and exits.
9. Run the image on your own computer with the same command, arguments, variables and user. This shows most reasons for a container that exits at once, such as a missing variable or a data directory its user can't write to.
10. If the service runs, but only your clients don't reach it, check that it listens on `0.0.0.0` and not on `127.0.0.1`, and that a security group admits its port. A [health check](../instances/service-health-checks.md) tells the two apart: security groups don't apply to its probes.

If the configuration has `sidecars`, check steps 5 to 9 for each of them too. The main container starts only once every sidecar has started, so a sidecar whose image can't be pulled or whose secret can't be read holds it back. Check also that no sidecar is named `main`, and that no two containers listen on the same port.

A configuration can't be changed on the instance. Launch a new one with the corrected configuration. See [Update a container instance by replacing it](../container-instances/replace.md).

## Related

- [Status reasons](../reference/status-reasons.md)
- [Error codes](../../platform/reference/errors.md)
- [Troubleshoot storage](../../storage/troubleshooting/index.md)
- [Troubleshoot networking](../../network/troubleshooting/index.md)
