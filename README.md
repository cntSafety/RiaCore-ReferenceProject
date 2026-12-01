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
The architecture analysis additionally requires a RiaCore build that includes
the `architecture-analysis-core` profile and Architecture Analysis editor.

## Layout

| folder | contents |
|---|---|
| `0-safety-goals` | safety goals (sphinx-needs) |
| `1-sys-req` | system requirements (sphinx-needs) |
| `2-sys-design` | system design (SysML v2) |
| `3-sw-req` | SW requirements (sphinx-needs) |
| `4-sw-arch-arxml` | SW architecture (ARXML) |
| `5-safety` | ready-made RIA workspace |
| `build_scripts` | build tooling and setup documentation |

For build setup and usage, see the [build scripts README](build_scripts/README.md).

## Getting started

1. Install RiaCore following the instructions in its repository.
2. Add the importers to load this project's data using **Add Import** on the start screen.
3. Use **Add Analysis** to perform the safety analysis and complete the project during training.

Alternatively, open the ready-made workspace in `5-safety` directly using
**File → Open Workspace** and continue the training from there.

The workspace also includes **SW_Architecture_Analysis**, an illustrative
scenario-based analysis of the AUTOSAR software architecture. Explore the
driver, quality attributes, scenarios, architecture concept, sensitivity point,
trade-off and risks in the Architecture Analysis editor. The example timing
targets are proposed for discussion, not agreed requirements or measurements;
the scenarios remain unevaluated pending stakeholder agreement and testing.
The analysis is a training example and does not constitute a safety approval.

![RiaCore start screen](start_screen.png)
