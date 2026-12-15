# RiaCore Application Demo Project

![Tiger detection concept: vehicle-mounted camera and lidar detect an approaching tiger and warn the exploration team](tiger_detection.png)

This is the demo project for the [RiaCore application](https://github.com/cntSafety/RiaCore).
It provides the starting point for the training and needs to be finalized during
the training through requirements review, safety analysis, and validation of the
proposed safety measures.

The example is a tiger detection system that protects an exploration team. A
vehicle transports the team's equipment and carries camera and lidar sensors to
detect approaching tigers and warn the explorers. The illustration shows this
basic concept; the project also explores additional sensing and safety measures.

## Version compatibility

The ready-made `5-safety` workspace requires **RiaCore v0.7** and uses workspace
schema `2.0.0`. Use the v0.7 build that supports this schema. Other RiaCore
versions are unsupported for this snapshot, and builds that read only schema
`1.x` will refuse to open it.

## Layout

| folder | contents |
|---|---|
| `0-safety-goals` | safety goals (sphinx-needs) |
| `1-sys-req` | system requirements (sphinx-needs) |
| `2-sys-design` | system design (SysML v2) |
| `3-sw-req` | SW requirements (sphinx-needs) |
| `4-sw-arch-arxml` | SW architecture (ARXML) |
| `5-safety` | ready-made RIA workspace |
| `6-sw-impl-c` | SW implementation (C code with `@riad` markers, code graphs) |
| `7-sw-arch-riad` | SW architecture model for the conformance check (RiaD) |
| `build_scripts` | build tooling and setup documentation |

For build setup and usage, see the [build scripts README](build_scripts/README.md).

## Getting started

1. Install RiaCore following the instructions in its repository.
2. Add the importers to load this project's data using **Add Import** on the start screen.
3. Use **Add Analysis** to perform the safety analysis and complete the project during training.

Alternatively, open the ready-made workspace in `5-safety` directly using
**File → Open Workspace** and continue the training from there.

![RiaCore start screen](start_screen.png)

## Software implementation and architecture conformance

`6-sw-impl-c` holds a small C implementation of the tiger detection software.
`7-sw-arch-riad` holds its intended architecture, written in RiaD: components,
layers, which dependencies are allowed, required or forbidden, and which source
files belong to which component. The reflexion check compares the model with
the code and marks every dependency between two components as convergent,
divergent, violated, required but missing, and so on. The code contains a few
architecture deviations on purpose; each is marked in the source with a comment
that starts with `INTENTIONAL (tutorial,`. See the README of each folder.

These two folders need a RiaCore build with the RiaD importer
(`io.riacore.importer.riad`, RiaCore v0.7.2 or later).

### In the ready-made workspace

`5-safety` already contains both, as two imported namespaces:

| namespace | contents | importer configuration in `5-safety/ria-config/importer-config/` |
|---|---|---|
| `SW_Impl_C_Tiger_Detection` | code graph of `6-sw-impl-c` (from `6-sw-impl-c/cgraph-out`) | `cgraph/cgraph-SW_Impl_C_Tiger_Detection-import-config.yaml` |
| `SW_Arch_RiaD_Tiger_Detection` | RiaD model `TigerDetectionStrict`, checked against `SW_Impl_C_Tiger_Detection` | `riad/riad-SW_Arch_RiaD_Tiger_Detection-import-config.yaml` |

All paths in these configurations are relative to `5-safety`. Two more
configurations are provided but not imported, to keep the workspace
reproducible:

- `codegraph/codegraph-SW_Impl_C_Tiger_Detection_Codegraph-import-config.yaml`:
  the same code indexed by the external tool Codegraph
  (`6-sw-impl-c/codegraph/codegraph.db`);
- `riad/riad-SW_Arch_RiaD_Tiger_Detection_Permissive-import-config.yaml`: the
  permissive model `TigerDetectionPermissive`.

The strict model with the RiaD profile `migration` needs no own file: add
`migration` to `profiles` of the strict configuration.

### Importing them yourself

In RiaCore, use **Add Import**. First choose **C Code Graph (CGraph)** with
CGraph Output Directory `../6-sw-impl-c/cgraph-out` and Repository Root `..`.
Then choose **RiaD architecture model** with Project Folder `..`, Search Path
`7-sw-arch-riad/**/*.riad`, User Model `TigerDetectionStrict` and, under
Implementation Namespaces, the name of the code graph namespace. Or run the configurations above with the RiaCore CLI,
from `5-safety`:

```
riacore import run --working-dir . --config ria-config/importer-config/cgraph/cgraph-SW_Impl_C_Tiger_Detection-import-config.yaml
riacore import run --working-dir . --config ria-config/importer-config/riad/riad-SW_Arch_RiaD_Tiger_Detection-import-config.yaml
```

Import the code graph first. Re-import the RiaD model after changing a `.riad`
file or a `@riad` marker in the C code, and the code graph after changing the
code.

### Opening the reflexion view

Open the workspace, select any node of `SW_Arch_RiaD_Tiger_Detection` in the
tree, for example `TigerDetectionSW`, and choose the **Model** tab. The view
draws the components nested in their domains and colours each dependency by
its status. Selecting a dependency lists the RiaD statements that decide it and
the code that implements it. The findings are listed beside the diagram.

### Running the check from the command line

```
riacore reflexion evaluate --working-dir . --namespace SW_Arch_RiaD_Tiger_Detection --format text
```

The command exits with code 2 when there are findings of severity Error (this
example has three: one divergent, one violated and one missing required
dependency), so it can gate a CI job. `--fail-on warning` also fails on
warnings, `--fail-on never` only reports. `--impl <namespace>` checks against
another code graph namespace. `riacore reflexion evidence` and
`riacore reflexion mapping` list the code behind a dependency and the files
mapped to a component. The expected result of every variant is
`7-sw-arch-riad/expected-reflexion.json`.

### Regenerating the code graphs

From `6-sw-impl-c`:

| code graph | regenerate | notes |
|---|---|---|
| `cgraph-out/` | `node tools/cgraph-lite.mjs` (`--check` verifies it is current) | Node.js only; deterministic, byte for byte |
| `codegraph/codegraph.db` | `node tools/codegraph-index.mjs` | needs npm network access for `@colbymchenry/codegraph` 1.6.7 |

`codegraph.db` is committed: without it the Codegraph variant cannot be checked
offline. It contains time stamps, so regenerating it changes the file even when
the code is unchanged; regenerate it only after changing the code. After
regenerating `cgraph-out`, re-import `SW_Impl_C_Tiger_Detection` into
`5-safety` with the command above.
