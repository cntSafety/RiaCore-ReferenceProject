# 6-sw-impl-c: Tiger detection software, C implementation

This folder holds a small C11 code base for the Tiger detection system of the
reference project. It is the "implementation" side of the RiaD reflexion
tutorial. The architecture side is in `../7-sw-arch-riad`. The code is a
simulation: it builds and runs, but it uses no real hardware.

The code contains several architecture deviations **on purpose**. Each one is
marked in the source with a comment that starts with `INTENTIONAL (tutorial,`.
Do not "fix" these comments or the code they describe. The expected analysis
result depends on them.

## Layering

```
src/
  app/                 Application domain
    main.c               TigerDetectionApp   (start-up, task table)
    tiger_app.c/.h       TigerDetectionApp   (detection decision, g_tdsSystemState)
    warning_mgr.c/.h     WarningManager
    operator_if.c/.h     OperatorInterface
  services/            Services domain
    fusion.c/.h          Fusion              (g_fusionOutput)
    sensor_acq.c/.h      SensorAcquisition
  platform/            Platform domain
    os/os.c/.h           Os                  (cooperative scheduler)
    drivers/io_hw.c/.h   IoHw                (simulated camera, LiDAR, outputs)
    drivers/watchdog.c/.h Watchdog
  logging/             Maintenance domain
    event_log.c/.h       EventLog
  debug/
    trace_dump.c         not mapped to any component (on purpose)
```

The intended direction is Application -> Services -> Platform. Every
component may use the event log. The event log may use only the OS.

## How the files are mapped to the architecture

- **Line markers.** These files carry a line such as
  `// @riad MAP TigerDetectionSW::Application::TigerDetectionApp TO .;`:
  `app/*`, `platform/os/*`, `platform/drivers/io_hw.*` and
  `platform/drivers/watchdog.c`.
- **Block marker.** `platform/drivers/watchdog.h` holds a
  `@riad-begin` ... `@riad-end` block. The block defines the component
  `TigerDetectionSW::Platform::Watchdog` with a qualified `DEFINE`, puts it
  into the Platform domain and maps the header.
- **Patterns in the user model.** These files have no marker. The user model
  `../7-sw-arch-riad/TigerDetectionStrict.riad` maps them:
  - `services/fusion.*`: glob
  - `services/sensor_acq.[ch]`: `REGEX`
  - `logging/**`: glob over a folder
- **Not mapped.** `debug/trace_dump.c` is mapped by nothing.

## Intended findings

The model lines below are in `../7-sw-arch-riad/TigerDetectionStrict.riad`.
They show the default profile.

| Status / finding | Element pair (TigerDetectionSW::...) | Where in the code | Model statement |
|---|---|---|---|
| convergent (R09) | Application::TigerDetectionApp -> Services::Fusion, and 16 more | e.g. `app/tiger_app.c` calls `Fusion_SetTrackingHint`, reads `g_fusionOutput` | line 61 and others |
| allowed, unused (R08) | Services::SensorAcquisition -> Maintenance::EventLog | `services/sensor_acq.c` counts errors and never logs them | line 78 |
| divergent (R01), upward call | Platform::IoHw -> Application::WarningManager | `platform/drivers/io_hw.c:16` includes `app/warning_mgr.h`; `:67` calls `WarningMgr_ReportSensorFault` | none (no permission) |
| violated (R02), forbidden pair | Application::WarningManager -> Application::TigerDetectionApp | `app/warning_mgr.c:17` includes `app/tiger_app.h`; `:62` calls `TigerApp_GetDetection` | line 101 (`ASSERT NOT`) |
| forbidden (holds) | Maintenance -> Application | `logging/event_log.c` uses only `Os_GetTimeMs` | line 105 (`ASSERT NOT`) |
| required, present (R09) | Services::Fusion -> Services::SensorAcquisition | `services/fusion.c:43-44` | line 86 (`DEFINE EXISTS`) |
| required, missing (R03) | Application::TigerDetectionApp -> Platform::Watchdog | `app/tiger_app.c:72` (comment): no call; `platform/os/os.c:76` triggers the watchdog instead | line 91 (`DEFINE EXISTS`) |
| unmapped artifact (R05) | none | `debug/trace_dump.c` and its function `TraceDump_Checksum` | none |
| convergent with profile `migration` | Platform::IoHw -> Application::WarningManager | as divergent above | line 120 |

These are not reflexion findings. They are extraction cases that this code
base covers on purpose:

- **Data access across components.**
  - `app/tiger_app.c` reads `g_fusionOutput`, which is defined in
    `services/fusion.c`.
  - `app/operator_if.c:22` declares `extern g_tdsSystemState` and reads it at
    `:50`. This is the only link from OperatorInterface to TigerDetectionApp.
    CGraph sees it; Codegraph 1.6.7 does not.
- **Callback registration.**
  - `app/main.c:30`: a static task table that holds the addresses of four
    task functions.
  - `app/operator_if.c:44`: `IoHw_RegisterButtonCallback(&OperatorIf_OnButton)`.
- **Indirect calls.** Neither graph resolves them.
  - `platform/os/os.c:64`: `os_tasks[i].entry()`
  - `platform/drivers/io_hw.c:90`: `iohw_buttonCallback(...)`

`../7-sw-arch-riad/expected-reflexion.json` lists the exact expected result
for every combination of code graph and model variant.

## Build

With any C11 compiler (gcc or clang):

```
make            # builds build/tiger_detection
make run        # runs 3 s of simulated time, prints nothing, exit code 0
make clean
```

The default flags are `-std=c11 -Wall -Wextra -Wpedantic -O2`. With MSVC,
from a Developer Command Prompt in this folder:

```
cl /nologo /std:c11 /W4 /WX /Isrc /Fe:tiger_detection.exe src\app\*.c src\services\*.c src\platform\os\*.c src\platform\drivers\*.c src\logging\*.c src\debug\*.c
```

## Code graphs

There are two code graphs for the same sources. Both identify artifacts by
paths relative to the **ref-project root** (the folder that holds
`6-sw-impl-c` and `7-sw-arch-riad`). These are the same paths that the MAP
patterns and `IMPORT MODEL FROM "6-sw-impl-c/src/**"` use.

| | CGraph (`cgraph-out/`) | Codegraph (`codegraph/codegraph.db`) |
|---|---|---|
| Producer | `tools/cgraph-lite.mjs`, part of this folder; Node.js only | `@colbymchenry/codegraph` **1.6.7** (npm), run by `tools/codegraph-index.mjs` |
| Regenerate | `node tools/cgraph-lite.mjs` (or `make cgraph`) | `node tools/codegraph-index.mjs` (needs network access to npm) |
| Check | `node tools/cgraph-lite.mjs --check` (or `make cgraph-check`) | none (the DB has time stamps) |
| Deterministic | yes, byte for byte; no time stamps, sorted records | nodes and edges yes; the DB holds time stamps |
| File id | `6-sw-impl-c/src/app/main.c` | `6-sw-impl-c/src/app/main.c` |
| Symbol id | `6-sw-impl-c/src/app/main.c::main` | `6-sw-impl-c/src/app/main.c::function:main` |
| Folder id | `component::6-sw-impl-c/src/app` | `dir::6-sw-impl-c/src/app` |
| Call | calls 39 | calls 39 |
| DataFlow | reads 18, writes 32, read_writes 16 | none |
| DependsOn | includes 34, declares 39, registers 4, takes_address_of 1 | imports 34, references 12 |
| Typing | none | none |
| Contains | contains_component 8, owns_file 20, defines 63 | has_subdirectory 9, has_file 20, contains 109 |

### About the CGraph scan directory

`cgraph-lite.mjs` is a small extractor written for this tutorial. It is
**not** the clang-based CGraph generator. Its output follows the CGraph scan
directory format, schema 2.6.0: `manifest.json`, `nodes/*.jsonl`,
`edges/*.jsonl` and `diagnostics.jsonl`. It understands only the C subset
used in `src/`. It reports what it cannot resolve as diagnostics:

- `system_include_not_modelled`: 22
- `indirect_call_not_resolved`: 2

### About the Codegraph DB

Codegraph indexes a folder and stores paths relative to that folder. The
script copies `src/` to a temporary folder as `<tmp>/6-sw-impl-c/src`,
indexes that folder and copies the database here. The copy is switched to
journal mode DELETE so that readers create no side files. Codegraph 1.6.7
has these limits for C:

- Header prototypes and most global variables are not nodes.
- Accesses to variables in other files are not recorded.
- `references` edges stay within a file.

The database is committed although it is not byte-for-byte reproducible:
without it the Codegraph variant could not be imported or checked offline.
Regenerating it changes the file even for unchanged sources, so regenerate it
only after changing the code, and check the result with the reflexion
qualification suite (`qualification/riad-reflexion` in the RiaCore
repository).

### Importer configuration

Both importers take paths relative to the workspace root. The configurations
are committed in `../5-safety/ria-config/importer-config/`:

| importer | file | imported in `5-safety` |
|---|---|---|
| CGraph | `cgraph/cgraph-SW_Impl_C_Tiger_Detection-import-config.yaml` | yes, namespace `SW_Impl_C_Tiger_Detection` |
| Codegraph | `codegraph/codegraph-SW_Impl_C_Tiger_Detection_Codegraph-import-config.yaml` | no (alternative variant) |

- RiaCore workspace root `../5-safety`:
  - `project_dir: ..`
  - CGraph importer: `scan_result_dir: ../6-sw-impl-c/cgraph-out`
  - Codegraph importer: `codegraph_dir: ../6-sw-impl-c/codegraph`
- The artifact ids then begin with `6-sw-impl-c/`, as the RiaD models expect.

The code namespace is checked against the RiaD model by a Reflexion Analysis:
import the RiaD model (`../7-sw-arch-riad`), add a Reflexion Analysis, connect
the RiaD namespace and this code namespace to it, then **Run** it and **Open**
it from its tile. In `5-safety` that analysis is `SW_Reflexion_Tiger_Detection`.
After re-importing the code graph its stored result is marked outdated until
it is run again.
