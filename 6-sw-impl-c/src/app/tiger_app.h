/*
 * tiger_app.h - Tiger detection application: decides from the fused
 * perception result whether a tiger is approaching.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::TigerDetectionApp TO .;

#ifndef TDS_TIGER_APP_H
#define TDS_TIGER_APP_H

#include <stdbool.h>
#include <stdint.h>

#define TDS_STATE_INIT 0u
#define TDS_STATE_ACTIVE 1u
#define TDS_STATE_DEGRADED 2u

typedef struct {
    bool tigerDetected;
    uint8_t confidencePct;
    uint16_t distanceM;
    uint32_t timestampMs;
} TigerApp_Detection_t;

/* System state, one of TDS_STATE_*. Written by TigerApp_MainFunction. */
extern volatile uint8_t g_tdsSystemState;

void TigerApp_Init(void);
void TigerApp_MainFunction(void);
bool TigerApp_GetDetection(TigerApp_Detection_t *detection);

#endif /* TDS_TIGER_APP_H */
