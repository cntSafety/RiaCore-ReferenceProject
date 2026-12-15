/*
 * fusion.c - Sensor fusion service (services layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 * Mapped top-down by a glob MAP statement; no marker in this file.
 */

#include <stddef.h>

#include "services/fusion.h"
#include "services/sensor_acq.h"
#include "platform/os/os.h"

#define FUSION_DETECTION_RANGE_MM 8000u
#define FUSION_MIN_BRIGHTNESS 40u
#define FUSION_IMAGE_CENTER 320u

Fusion_Output_t g_fusionOutput;
static Fusion_TrackingHint_t fus_hint;

void Fusion_Init(void)
{
    g_fusionOutput.cycle = 0u;
    g_fusionOutput.timestampMs = 0u;
    g_fusionOutput.objectCount = 0u;
    g_fusionOutput.nearestMm = 0u;
    g_fusionOutput.confidencePct = 0u;
    g_fusionOutput.cameraValid = false;
    g_fusionOutput.lidarValid = false;
    fus_hint.roiValid = false;
    fus_hint.roiCenterX = 0u;
    fus_hint.roiCenterY = 0u;
}

void Fusion_MainFunction(void)
{
    IoHw_CameraFrame_t frame = { 0u, 0u, 0u };
    IoHw_LidarScan_t scan = { 0u, 0u, 0u };
    /*
     * INTENTIONAL (tutorial, status "required, present"): the model requires
     * Fusion -> SensorAcquisition with DEFINE EXISTS; these calls satisfy it.
     */
    const bool cameraOk = SensorAcq_GetCameraFrame(&frame);
    const bool lidarOk = SensorAcq_GetLidarScan(&scan);
    uint8_t confidence = 0u;

    g_fusionOutput.cycle++;
    /* Allowed and present: Fusion -> Os (services -> platform). */
    g_fusionOutput.timestampMs = Os_GetTimeMs();
    g_fusionOutput.cameraValid = cameraOk;
    g_fusionOutput.lidarValid = lidarOk;
    g_fusionOutput.objectCount = 0u;
    g_fusionOutput.nearestMm = (uint16_t)(lidarOk ? scan.nearestMm : 0u);

    if (lidarOk && (scan.nearestMm < FUSION_DETECTION_RANGE_MM)) {
        g_fusionOutput.objectCount = 1u;
        confidence = 50u;
        if (cameraOk && (frame.brightness >= FUSION_MIN_BRIGHTNESS)) {
            confidence = 80u;
        }
        if (fus_hint.roiValid) {
            confidence = (uint8_t)(confidence + 10u);
        }
    }
    g_fusionOutput.confidencePct = confidence;
}

void Fusion_SetTrackingHint(const Fusion_TrackingHint_t *hint)
{
    if (hint != NULL) {
        fus_hint = *hint;
    }
}
