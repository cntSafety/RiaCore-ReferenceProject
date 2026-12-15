/*
 * sensor_acq.c - Sensor acquisition service (services layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 * Mapped top-down by a REGEX MAP statement; no marker in this file.
 */

#include "services/sensor_acq.h"

static uint32_t acq_errorCount;

void SensorAcq_Init(void)
{
    acq_errorCount = 0u;
}

/*
 * INTENTIONAL (tutorial, status "allowed, unused"): the model permits
 * SensorAcquisition -> EventLog so that acquisition errors could be logged.
 * This code only counts them and never calls the event log, so the
 * permission is not used.
 */
bool SensorAcq_GetCameraFrame(IoHw_CameraFrame_t *frame)
{
    /* Allowed and present: SensorAcquisition -> IoHw (services -> platform). */
    const bool ok = IoHw_ReadCamera(frame);

    if (!ok) {
        acq_errorCount++;
    }
    return ok;
}

bool SensorAcq_GetLidarScan(IoHw_LidarScan_t *scan)
{
    const bool ok = IoHw_ReadLidar(scan);

    if (!ok) {
        acq_errorCount++;
    }
    return ok;
}

uint32_t SensorAcq_GetErrorCount(void)
{
    return acq_errorCount;
}
