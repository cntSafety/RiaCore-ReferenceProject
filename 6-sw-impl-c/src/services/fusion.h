/*
 * fusion.h - Sensor fusion service: combines camera and lidar data into one
 * perception result per cycle.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 *
 * No marker here: the files of this component are mapped top-down by a glob
 * MAP statement in 7-sw-arch-riad/TigerDetectionStrict.riad.
 */

#ifndef TDS_FUSION_H
#define TDS_FUSION_H

#include <stdbool.h>
#include <stdint.h>

typedef struct {
    uint32_t cycle;
    uint32_t timestampMs;
    uint16_t objectCount;
    uint16_t nearestMm;
    uint8_t confidencePct;
    bool cameraValid;
    bool lidarValid;
} Fusion_Output_t;

typedef struct {
    bool roiValid;
    uint16_t roiCenterX;
    uint16_t roiCenterY;
} Fusion_TrackingHint_t;

/*
 * The fused result of the last cycle, written by Fusion_MainFunction.
 * INTENTIONAL (tutorial, data access across components): the application
 * reads this extern global directly instead of calling a getter, so the
 * dependency TigerDetectionApp -> Fusion also has data-flow evidence.
 */
extern Fusion_Output_t g_fusionOutput;

void Fusion_Init(void);
void Fusion_MainFunction(void);
void Fusion_SetTrackingHint(const Fusion_TrackingHint_t *hint);

#endif /* TDS_FUSION_H */
