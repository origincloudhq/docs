---
id: instances-serial-output
title: Read an instance's serial output
nav_title: Serial output
description: Read what an instance's guest wrote to its serial port, such as its boot loader's, kernel's and cloud-init's output, to find out why it doesn't boot or can't be reached; follow a boot as it happens.
page_type: task
parent: instances
nav_order: 67
tags: [compute, instances, api, troubleshooting]
related: [instances-user-data, instances-guest-environment, troubleshooting]
last_reviewed: 2027-01-01
---

# Read an instance's serial output

Everything an instance's guest writes to its first serial port, `ttyS0`, is recorded, whether or not anyone reads it. During a boot that is the boot loader's, the kernel's and cloud-init's output. Read it when an instance doesn't boot, doesn't come up on the network, or can't be reached over SSH: it shows what happened before the guest could talk to anyone.

`GetInstanceSerialOutput` returns a piece of the recording. The `origin` CLI and the console don't show it yet; call the REST API.

## What is kept, and for how long

**A recording** is the output from one start of the instance. Each start begins a new one, and so does a move to another machine during [maintenance](host-failure.md#planned-moves), a live migration included. A reboot from inside the guest doesn't: its output goes on in the same recording.

| | What you can read |
| --- | --- |
| The instance runs | Its current recording, and the one before it for 24 hours after that one ended |
| The instance is stopped or failed | Its last recording, for 24 hours after it stopped |
| The machine under the instance restarted or failed | Nothing from before |
| The instance is terminated | Nothing |

Of each recording, the last 768 KiB to 1 MiB are kept. A boot with cloud-init usually writes much less. Older output drops out when the guest writes more.

An instance that has kept running since before Origin Cloud started recording serial output has no recording until you [stop and start](stop-start.md) it.

**The project's logs keep a copy.** Origin Cloud also writes the output, line by line, to the project's log group `platform`, which it creates and keeps for 7 days: up to 10 MB per instance and day, also after the instance is terminated. You can't read log groups yet, as logs aren't offered so far. Once they are, whoever may read that log group's entries can read the output there without `compute.instance.get_serial_output`. Of the predefined roles, [Observability Log Viewer and Log Admin](../../iam/roles.md) include that, and Viewer doesn't.

> **Warning:** The output is whatever the guest printed. It can hold passwords, keys and tokens, for example from a script in your [user data](user-data.md) that prints its commands. That's why reading it needs a permission of its own.

## Before you begin

- `compute.instance.get_serial_output` on the instance. Owner holds it. Viewer doesn't, and reading the instance (`compute.instance.get`) doesn't include it. You can add it to a [custom role](../../iam/custom-roles.md). See [Predefined roles](../../iam/roles.md).
- The instance's project and ID, from `origin compute list-instances`.

## Read the latest output

Without other parameters, the call returns the last 64 KiB of the current recording, or of the last one if the instance doesn't run:

```sh
curl -s \
  "https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>/serialOutput" \
  -H "Authorization: Bearer $(origin id token --raw)" \
  > serial.json
jq -r '.contents // empty' serial.json | base64 -d | cat -v
```

`contents` is base64-encoded, and left out when there is nothing to return. `cat -v` shows control characters as text instead of letting your terminal act on them: a guest can print sequences that change your terminal's title or what a line seems to say.

The answer also says where the piece lies:

| Field | Meaning |
| --- | --- |
| `recording` | The recording, such as `sr-1a2b3c4d5e6f` |
| `startOffset`, `nextOffset` | Where the piece begins and ends, in bytes from the start of the recording |
| `truncated` | `true` if output between the offset you asked for and `startOffset` had already dropped out |
| `startTime` | When the recording began |
| `endTime` | When it ended. Left out while the instance runs |
| `previousRecording` | The recording before this one, if it may still be kept |

## Follow a boot

To read on, ask again from `nextOffset` in the same recording. Ask about once a second: the API answers at most 60 reads of one instance a minute.

```sh
BASE="https://compute.origincloudapis.eu/v1beta1/projects/<project-id>/zones/eu-central1-az1/instances/<instance-id>/serialOutput"
RECORDING="$(jq -r .recording serial.json)"
OFFSET="$(jq -r .nextOffset serial.json)"
while true; do
  curl -s "${BASE}?recording=${RECORDING}&offset=${OFFSET}" \
    -H "Authorization: Bearer $(origin id token --raw)" > serial.json
  jq -r '.contents // empty' serial.json | base64 -d | cat -v
  OFFSET="$(jq -r .nextOffset serial.json)"
  sleep 1
done
```

Once the answer has an `endTime` and no `contents`, the recording has ended: the instance stopped. After you start it again, ask without `recording` to read the new one.

To read from the start of a recording, ask with `offset=0`. If its beginning has dropped out, the answer starts at the oldest kept byte and says `truncated`.

To read the recording before the current one, for example the boot before a stop, ask with `recording` set to `previousRecording`.

## Parameters

| Parameter | Default | Meaning |
| --- | --- | --- |
| `recording` | The current recording, or the last one | Which recording to read, as an earlier answer named it |
| `offset` | The last `maxBytes` of the recording | Where to start, as an earlier answer's `nextOffset` |
| `maxBytes` | 65536 | The most bytes to return, at most 262144 |

## Your own images

What the guest writes to the serial port is up to its image. The public Origin Linux, AlmaLinux and Rocky Linux images send their kernel's output to `ttyS0`. On an instance from another image, `cat /proc/cmdline` shows whether the kernel does: look for `console=ttyS0`.

For an [image of your own](../images/create.md), make the kernel write to the serial port. Add `console=ttyS0,115200` to the kernel command line, as the last `console=` entry: the last one also receives the output of the init system. On a distribution with GRUB, set it in `/etc/default/grub` and update the configuration before you take the snapshot:

```sh
GRUB_CMDLINE_LINUX_DEFAULT="console=tty0 console=ttyS0,115200"
```

```sh
sudo update-grub   # Debian and Ubuntu
sudo grub2-mkconfig -o /boot/grub2/grub.cfg   # Fedora, AlmaLinux, Rocky Linux
```

An image that writes nothing to the serial port returns empty contents. That's a valid answer, not an error.

## If this fails

- **`FORBIDDEN`.** You lack `compute.instance.get_serial_output` on the instance.
- **`NOT_FOUND`, naming the instance.** The instance doesn't exist, is terminated, or isn't in this project and zone.
- **`NOT_FOUND`, saying no such recording is kept.** The recording is older than 24 hours, the machine under the instance restarted, or nothing has been recorded of the instance yet. An instance that has run since before recording started needs a stop and a start. `previousRecording` can name a recording that has just gone.
- **`BAD_REQUEST` on `offset`.** The offset is after the end of the recording. Use `nextOffset` from the last answer.
- **`BAD_REQUEST` on `recording` or `maxBytes`.** The recording isn't one an answer named, or `maxBytes` is more than 262144.
- **`RATE_LIMITED`.** More than 60 reads of the instance in a minute. Wait the time the response's `Retry-After` header gives, then read on.
- **`SERVICE_UNAVAILABLE`.** The machine under the instance didn't answer. Try again. Output is never answered as empty when it can't be read.
- **Empty `contents` on a running instance.** The guest has written nothing since the offset, or its image doesn't write to the serial port. See [Your own images](#your-own-images).

## Related

- [Configure an instance at launch with user-data](user-data.md)
- [Guest environment](guest-environment.md)
- [Troubleshoot Compute](../troubleshooting/index.md)
- [Predefined roles](../../iam/roles.md)
