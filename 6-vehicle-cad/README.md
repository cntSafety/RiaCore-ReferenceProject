# Vehicle CAD model (STEP)

![Safari vehicle with the integrated tiger detection system](preview.png)

`safari_vehicle_tiger_detection.step` is a STEP AP214 assembly of a 4x4 safari
vehicle carrying the tiger detection system specified in this project. It is a
concept-level envelope model for illustration, packaging discussions and
training, not a released design. Sensor sizes are generic, and mounting
positions follow the [concept illustration](../tiger_detection.png).

Units are millimetres. The vehicle frame has X pointing forward, Y to the left
and Z up, with the ground plane at Z = 0. Overall envelope: 5.2 m × 2.1 m ×
2.7 m.

## Assembly tree

The `tigerDetectionSystem` subtree uses the part names of the SysML v2 model
([`2-sys-design/tiger.sysml`](../2-sys-design/tiger.sysml)), so CAD parts can be
matched to the system design and the requirements.

| STEP node | SysML part | Placement | Requirements |
|---|---|---|---|
| `perceptionSystem/sensorArrayHousing` | (mounting only) | front roof sensor array | — |
| `perceptionSystem/cameraSensor` | `CameraSensor` | front array, forward-facing RGB | TDS_SEN_001, TDS_SEN_006 |
| `perceptionSystem/infraredSensor` | `InfraredSensor` | front array, forward-facing LWIR (germanium window) | TDS_SEN_003, TDS_SEN_006, TDS_SEN_007 |
| `perceptionSystem/lidarSensor` | `LidarSensor` | mast above the front array; window above all roof load | TDS_SEN_002 |
| `perceptionSystem/ambientSensor` | `AmbientSensor` | rear roof-rack mast, light dome and temp/humidity radiation shield | TDS_ODD_001 |
| `perceptionSystem/computeUnit` | `ComputeUnit` | rear cargo floor | TDS_SEN_004, TDS_ALG_001 |
| `warningsSystem/warningBeacon` | `WarningsSystem` (visual alarm) | amber beacon, roof centre | TDS_WRN_001 |
| `warningsSystem/audibleAlarm` | `WarningsSystem` (audible alarm) | two horn speakers on the sensor array, firing left and right | TDS_WRN_002, TDS_WRN_005 |
| `warningsSystem/warningDisplay` | `WarningsSystem` (display) | dashboard top, shows direction and distance | TDS_WRN_003 |
| `operatorUI` | `OperatorUI` | dashboard console: start (green) and stop (red) buttons, status display | TDS_OPS_001–003, TDS_SAF_006 |

The `vehicle` subtree is the carrier: body shell with glazing and interior,
chassis, four wheels and a spare, bull bar, snorkel, roof rack, and the
equipment transport (cases and jerrycans). The roof load stays below the LiDAR
window and the beacon so neither is obstructed.

## Limitations

- The SysML model has one camera, one infrared sensor and one LiDAR. The CAD
  model mounts them the same way: RGB and LWIR look forward only. The side
  sensor arrays in the concept illustration are not modelled, and no
  requirement yet states the horizontal coverage needed for the 65 m detection
  radius around the group (`D_detection_range`).
- Cable harnesses, fixings and sensor fields of view are not modelled.

## Regenerating

The model is built by [`generate_step.py`](generate_step.py) with
[CadQuery](https://github.com/CadQuery/cadquery) (tested with 2.4.0):

```sh
pip install cadquery
python generate_step.py            # writes safari_vehicle_tiger_detection.step
```
