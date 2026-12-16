# 7-sw-arch-riad: RiaD architecture model of the Tiger detection software

This folder holds the intended software architecture of the C code in
`../6-sw-impl-c`, written in RiaD (RiaCore Architecture Description). A
reflexion analysis compares this model with a code graph of that code. It
reports, for every pair of architecture elements, whether the observed
dependencies match the model. The model `TigerDetectionArxml` checks the same
architecture against the AUTOSAR software architecture in `../4-sw-arch-arxml`
instead (see [Checking the ARXML](#checking-the-arxml)).

## Files

| File | Unit | Content |
|---|---|---|
| `TigerDetectionLibrary.riad` | `LIBRARY` | Item type `Signal`, relation `sends` with items between components. Imports the standard library `RiaD`. |
| `TigerDetectionArchitecture.riad` | `PARTIAL USER MODEL` | System `TigerDetectionSW<tds>` with the domains Application, Services, Platform and Maintenance and their components. It also holds `contains` facts (`(.)-[contains]->(*)` and explicit ones), signals and `sends` facts with items. It asserts which libraries are imported. |
| `TigerDetectionStrict.riad` | `USER MODEL` | The strict model, described below. |
| `TigerDetectionPermissive.riad` | `USER MODEL` | Imports `RiaD[permissive]`, which permits every component-to-component dependency. It has the same partial and mappings as the strict model, the two `DEFINE EXISTS` and the two `ASSERT NOT`, and no own `DEFINE`. |
| `TigerDetectionArxml.riad` | `USER MODEL` | The same partial, mapped to the AUTOSAR paths of `../4-sw-arch-arxml`: bottom-up by RiaD statements in the ARXML, top-down by globs. Its rules are adapted to the dependencies an assembly connector expresses. |
| `expected-reflexion.json` | data | The exact expected reflexion result for 6 runs against the code. |
| `expected-reflexion-arxml.json` | data | The exact expected reflexion result of `TigerDetectionArxml` against the ARXML import (run `arxml`). |

The strict model contains:

- `IMPORT MODEL FROM "6-sw-impl-c/src/**"` to read the marker comments.
- Three `MAP` patterns: a glob, a `REGEX` and a folder glob.
- The layer permissions as `DEFINE`, stated on domains and lifted to their
  components. Two of them use the wildcards `::*` and `::**`.
- Two `DEFINE EXISTS`.
- Two `ASSERT NOT`.
- A `[profile:migration]` block.

The C sources contribute model text through markers:

- `// @riad MAP ... TO .;` lines.
- One `@riad-begin`/`@riad-end` block in
  `../6-sw-impl-c/src/platform/drivers/watchdog.h`. It defines the component
  `TigerDetectionSW::Platform::Watchdog` with a qualified `DEFINE`.

## Project root and search path

All paths are relative to the **ref-project root**, the folder that holds
`6-sw-impl-c` and `7-sw-arch-riad`. This applies to MAP patterns,
`IMPORT MODEL FROM`, artifact ids in the code graphs and the file names in
`expected-reflexion.json`. The search path for `.riad` files is
`7-sw-arch-riad/**/*.riad`.

## Running it

From the RiaCore repository root, after `pnpm --filter @riacore/riad-language build`:

```
node packages/riad-language/dist/cli.js check --root qualification/ref-project --model TigerDetectionStrict
node packages/riad-language/dist/cli.js check --root qualification/ref-project --model TigerDetectionStrict --profile migration
node packages/riad-language/dist/cli.js check --root qualification/ref-project --model TigerDetectionPermissive
```

```
node packages/riad-language/dist/cli.js check --root qualification/ref-project --model TigerDetectionArxml
```

All four report no diagnostic. The `reflexion` command takes implementation
facts (`--facts facts.json`). In RiaCore these come from the CGraph or
Codegraph importer run over `../6-sw-impl-c` (see
`../6-sw-impl-c/README.md`).

In RiaCore, the workflow is:

1. Import the RiaD model (**Add Import** → RiaD architecture model). The
   imported namespace holds only the model and opens in the model browser like
   any import.
2. Import the code graph of `../6-sw-impl-c` (see `../6-sw-impl-c/README.md`).
3. Add a Reflexion Analysis (**Add Analysis** → Reflexion Analysis).
4. Connect the RiaD namespace and the code namespace to it. The analysis uses
   the one connected RiaD namespace as the model and every other connected
   imported namespace as code.
5. **Run** it on its tile; the result is stored in the analysis.
6. **Open** it to see the dependencies by status and the findings.

The workspace `../5-safety` holds the strict model as namespace
`SW_Arch_RiaD_Tiger_Detection` and the analysis `SW_Reflexion_Tiger_Detection`,
connected to it and to the CGraph namespace `SW_Impl_C_Tiger_Detection`, with
its last result. The model's importer configuration is
`../5-safety/ria-config/importer-config/riad/riad-SW_Arch_RiaD_Tiger_Detection-import-config.yaml`
(`project_dir: ..`, search path `7-sw-arch-riad/**/*.riad`); it names no code
namespace. The permissive model has its own configuration next to it, which is
not imported by default; check it with a second analysis connected to it and to
the code namespace. For the `migration` variant, add `migration` to
`profiles`. From the command line, in `../5-safety`:

```
riacore reflexion run --working-dir . --analysis SW_Reflexion_Tiger_Detection --format text
```

## Expected result (summary)

There are 6 runs: 2 code graphs times 3 model variants. The variants are
strict, strict with profile `migration`, and permissive. Each count below is
the number of element pairs with that status.

| Run | convergent | allowed-unused | divergent | violated | forbidden | required-missing | required-present |
|---|---|---|---|---|---|---|---|
| cgraph, strict | 17 | 7 | 1 | 1 | 1 | 1 | 1 |
| cgraph, strict + migration | 18 | 7 | 0 | 1 | 1 | 1 | 1 |
| cgraph, permissive | 18 | 0 | 0 | 1 | 1 | 1 | 1 |
| codegraph, strict | 16 | 8 | 1 | 1 | 1 | 1 | 1 |
| codegraph, strict + migration | 17 | 8 | 0 | 1 | 1 | 1 | 1 |
| codegraph, permissive | 17 | 0 | 0 | 1 | 1 | 1 | 1 |

These findings appear in every run:

- R02: WarningManager -> TigerDetectionApp.
- R03: TigerDetectionApp -> Watchdog.
- 2 x R05: `6-sw-impl-c/src/debug/trace_dump.c` and its function.

These depend on the run:

- R01 (IoHw -> WarningManager): only with strict and no profile.
- R08 (`TigerDetectionStrict.riad:78`, SensorAcquisition -> EventLog): only
  with the strict model.
- R09: one per observed permitted pair.

R04, R06, R07 and R10 do not occur.

The code graphs differ in one place. CGraph records that OperatorInterface
reads `g_tdsSystemState`, a variable of TigerDetectionApp, so that pair is
convergent. Codegraph 1.6.7 records no access to variables of other files, so
the pair is only allowed-unused there.

`expected-reflexion.json` gives the following for every run:

- **Edges:** every element pair with its status, its rules (`kind file:line`)
  and its evidence count and kinds.
- **Findings:** every finding with its code, severity, elements or artifact
  and statement location.

The file was generated from the output of the `riad-language` evaluator. It
was then compared with a hand derivation from the code and the model, and
both agree. The RiaCore qualification suite `qualification/riad-reflexion`
imports the example and compares every run with this file. Evidence counts
are RiaCore's: the occurrence counts the code graph records per relationship
are summed (see `interpretations`). Its `interpretations` section lists the readings of the concept
it relies on. If a `.riad` file is edited above a statement, the line numbers
in the file move.

## Checking the ARXML

`TigerDetectionArxml` reads RiaD statements from the ARXML with
`IMPORT MODEL FROM "4-sw-arch-arxml/**/*.arxml"`. An AUTOSAR element carries
them in a special data group, one statement per `SD`:

```xml
<APPLICATION-SW-COMPONENT-TYPE>
  <SHORT-NAME>Fusion</SHORT-NAME>
  <ADMIN-DATA><SDGS><SDG GID="RiaD">
    <SD>MAP tds::Services::Fusion TO .;</SD>
  </SDG></SDGS></ADMIN-DATA>
```

An XML comment that starts with `@riad` works as well. In an ARXML file `.`
is the AUTOSAR element that carries the statement, with every element below it
in the AUTOSAR path (its ports, for example), and `..` is the element around
it. Such a mapping wins over a glob. `../4-sw-arch-arxml/generate_arxml.py`
writes the statements (`RIAD_ANNOTATIONS`); OperatorInterface has none and is
mapped by a glob in the model.

The implementation side is the ARXML namespace `SW_Arch_Arxml_Tiger_Detection`
of the AUTOSAR importer. Each assembly connector is a dependency of the SWC of
its requester port on the SWC of its provider port; a client-server connector
is observed as a call (every interface of this example is sender-receiver). A
component prototype counts as its SWC type.
`expected-reflexion-arxml.json` lists the expected edges and findings; it was
derived by hand from the model and the connectors of `ComponentTypes.arxml` and
is compared by `qualification/riad-reflexion` (feature test
`arxml-reflexion`). In the workspace `5-safety` the analysis is
`SW_Reflexion_Arxml_Tiger_Detection` (see the README of the repository root).
