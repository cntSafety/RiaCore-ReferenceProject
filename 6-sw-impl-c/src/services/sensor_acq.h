/*
 * sensor_acq.h - Sensor acquisition service: reads camera frames and lidar
 * scans from the I/O hardware abstraction and counts acquisition errors.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 *
 * No marker here: the files of this component are mapped top-down by a REGEX
 * MAP statement in 7-sw-arch-riad/TigerDetectionStrict.riad.
 */

#ifndef TDS_SENSOR_ACQ_H
#define TDS_SENSOR_ACQ_H

#include <stdbool.h>
#include <stdint.h>

#include "platform/drivers/io_hw.h"

void SensorAcq_Init(void);
bool SensorAcq_GetCameraFrame(IoHw_CameraFrame_t *frame);
bool SensorAcq_GetLidarScan(IoHw_LidarScan_t *scan);
uint32_t SensorAcq_GetErrorCount(void);

#endif /* TDS_SENSOR_ACQ_H */
