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

The same architecture can be checked against the AUTOSAR software architecture
of `4-sw-arch-arxml` instead of the code: the RiaD model `TigerDetectionArxml`
maps its components to AUTOSAR paths, partly from RiaD statements written into
the ARXML itself (bottom-up), and the assembly connectors of the composition
are the observed dependencies. See
[Checking the AUTOSAR architecture](#checking-the-autosar-architecture) below.

These two folders need a RiaCore build with the RiaD importer
(`io.riacore.importer.riad`, RiaCore v0.7.2 or later).

### In the ready-made workspace

`5-safety` already contains both, as two imported namespaces, and the
reflexion analysis that checks one against the other:

| namespace | contents | source |
|---|---|---|
| `SW_Impl_C_Tiger_Detection` | code graph of `6-sw-impl-c` (from `6-sw-impl-c/cgraph-out`) | importer configuration `cgraph/cgraph-SW_Impl_C_Tiger_Detection-import-config.yaml` |
| `SW_Arch_RiaD_Tiger_Detection` | RiaD model `TigerDetectionStrict` | importer configuration `riad/riad-SW_Arch_RiaD_Tiger_Detection-import-config.yaml` |
| `SW_Reflexion_Tiger_Detection` | Reflexion Analysis, connected to the two namespaces above, with the result of its last run | **Add Analysis** → Reflexion Analysis |
| `SW_Arch_RiaD_Tiger_Detection_Arxml` | RiaD model `TigerDetectionArxml`, mapped to the ARXML | importer configuration `riad/riad-SW_Arch_RiaD_Tiger_Detection_Arxml-import-config.yaml` |
| `SW_Reflexion_Arxml_Tiger_Detection` | Reflexion Analysis, connected to `SW_Arch_RiaD_Tiger_Detection_Arxml` and the ARXML namespace `SW_Arch_Arxml_Tiger_Detection`, with the result of its last run | **Add Analysis** → Reflexion Analysis |

The importer configurations are in `5-safety/ria-config/importer-config/`. All
paths in them are relative to `5-safety`. The RiaD import contains only the
model; which code it is checked against is decided by the analysis: it uses the
one connected RiaD namespace as the model and every other connected imported
namespace as the implementation: a code graph or an ARXML import. Two more configurations are provided but not imported, to
keep the workspace reproducible:

- `codegraph/codegraph-SW_Impl_C_Tiger_Detection_Codegraph-import-config.yaml`:
  the same code indexed by the external tool Codegraph
  (`6-sw-impl-c/codegraph/codegraph.db`);
- `riad/riad-SW_Arch_RiaD_Tiger_Detection_Permissive-import-config.yaml`: the
  permissive model `TigerDetectionPermissive`.

To check one of them, import it and add a second Reflexion Analysis connected
to it and to the other side (an analysis takes exactly one RiaD namespace).
The comments in the configurations list the commands. The strict model with
the RiaD profile `migration` needs no own file: add `migration` to `profiles`
of the strict configuration.

### Importing them yourself

In RiaCore:

1. **Add Import** → **C Code Graph (CGraph)** with CGraph Output Directory
   `../6-sw-impl-c/cgraph-out` and Repository Root `..`.
2. **Add Import** → **RiaD architecture model** with Project Folder `..`,
   Search Path `7-sw-arch-riad/**/*.riad` and User Model `TigerDetectionStrict`.
3. **Add Analysis** → **Reflexion Analysis**, for example named
   `SW_Reflexion_Tiger_Detection`.
4. Connect both imported namespaces to the analysis on the canvas (drag from
   each import tile to the analysis tile). The analysis tile then shows the
   RiaD model and one implementation namespace as its inputs.
5. Click **Run** on the analysis tile. The result is stored in the analysis.
6. Click **Open** to see it.

Or do the same with the RiaCore CLI, from `5-safety`:

```
riacore import run --working-dir . --config ria-config/importer-config/cgraph/cgraph-SW_Impl_C_Tiger_Detection-import-config.yaml
riacore import run --working-dir . --config ria-config/importer-config/riad/riad-SW_Arch_RiaD_Tiger_Detection-import-config.yaml
riacore namespaces create-authored --working-dir . --namespace SW_Reflexion_Tiger_Detection --profile-id reflexion-analysis-core
riacore connections connect --working-dir . --imported SW_Arch_RiaD_Tiger_Detection --analysis SW_Reflexion_Tiger_Detection
riacore connections connect --working-dir . --imported SW_Impl_C_Tiger_Detection --analysis SW_Reflexion_Tiger_Detection
riacore reflexion run --working-dir . --analysis SW_Reflexion_Tiger_Detection --format text --fail-on never
```

Import the code graph first. Re-import the RiaD model after changing a `.riad`
file or a `@riad` marker in the C code, and the code graph after changing the
code. A re-import marks the stored result of the analysis as outdated (the
tile shows **Outdated**) until you run it again.

### Opening the result

Click **Open** on the tile of `SW_Reflexion_Tiger_Detection`. The view draws
the components nested in their domains and colours each dependency by its
status. Selecting a dependency lists the RiaD statements that decide it and
the code that implements it. The findings are listed beside the diagram.

**View** on the RiaD import tile opens the model browser on the model itself:
its elements nested in their domains and the relationships the rules declare,
permit, require or prohibit. When a safety analysis is connected to the RiaD
namespace, the browser models malfunctions on the elements and lists the RiaD
rules that mitigate them. Every box of the diagram can be dragged, frames
included; the positions are stored in the workspace (`ria-data/universe`), so
they survive a re-import of the model and travel with the workspace in git.
**Reset layout** returns the drawing to the automatic layout.

### Checking the AUTOSAR architecture

`SW_Reflexion_Arxml_Tiger_Detection` checks the RiaD model `TigerDetectionArxml`
against the ARXML import `SW_Arch_Arxml_Tiger_Detection` of `4-sw-arch-arxml`.
The model shares its elements and rules with the C variants
(`TigerDetectionArchitecture`); only the mapping differs:

- **Bottom-up**: an AUTOSAR element carries RiaD statements in a special data
  group `<SDG GID="RiaD">` (or in an XML comment that starts with `@riad`).
  `MAP tds::Services::Fusion TO .;` maps the element that carries it, with
  everything below it (ports, behaviour); `..` is the element around it. The
  four acquisition SWCs even define their sub-component of SensorAcquisition
  there. `IMPORT MODEL FROM "4-sw-arch-arxml/**/*.arxml";` in the model reads
  these statements; `4-sw-arch-arxml/generate_arxml.py` writes them.
- **Top-down**: `MAP … TO "TigerDetectionSW/OperatorInterface/**";` maps by
  glob over AUTOSAR paths, as for files in the C variants.

Each assembly connector of the composition is a dependency of the requester
port's SWC on the provider port's SWC (a receiver depends on the sender, a
client on its server); a component prototype counts as its SWC type. The
example contains one divergent, one violated and one missing required
dependency on purpose; the expected result is
`7-sw-arch-riad/expected-reflexion-arxml.json`. From `5-safety`:

```
riacore import run --working-dir . --config ria-config/importer-config/riad/riad-SW_Arch_RiaD_Tiger_Detection_Arxml-import-config.yaml
riacore namespaces create-authored --working-dir . --namespace SW_Reflexion_Arxml_Tiger_Detection --profile-id reflexion-analysis-core
riacore connections connect --working-dir . --imported SW_Arch_RiaD_Tiger_Detection_Arxml --analysis SW_Reflexion_Arxml_Tiger_Detection
riacore connections connect --working-dir . --imported SW_Arch_Arxml_Tiger_Detection --analysis SW_Reflexion_Arxml_Tiger_Detection
riacore reflexion run --working-dir . --analysis SW_Reflexion_Arxml_Tiger_Detection --format text --fail-on never
```

Re-import the RiaD model after changing a `.riad` file or a RiaD statement in
the ARXML.

### Running the check from the command line

```
riacore reflexion run --working-dir . --analysis SW_Reflexion_Tiger_Detection --format text
```

`run` evaluates the analysis, stores the result and prints it. It exits with
code 2 when there are findings of severity Error (this example has three: one
divergent, one violated and one missing required dependency), so it can gate a
CI job. `--fail-on warning` also fails on warnings, `--fail-on never` only
reports. `riacore reflexion evaluate` does the same without storing,
`riacore reflexion report` prints the stored result (`--require-current` exits
2 when it is outdated) and `riacore reflexion status` shows the inputs and
whether the result is current. `riacore reflexion evidence` and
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
`5-safety` with the command above and run the analysis again.
