/*
 * tiger_app.c - Tiger detection application (application layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::TigerDetectionApp TO .;

#include <stddef.h>

#include "app/tiger_app.h"
#include "app/operator_if.h"
#include "app/warning_mgr.h"
#include "services/fusion.h"

#define APP_MIN_CONFIDENCE_PCT 60u
#define APP_IMAGE_CENTER_X 320u
#define APP_IMAGE_CENTER_Y 240u

volatile uint8_t g_tdsSystemState = TDS_STATE_INIT;

static TigerApp_Detection_t app_lastDetection;
static bool app_running;

void TigerApp_Init(void)
{
    app_lastDetection.tigerDetected = false;
    app_lastDetection.confidencePct = 0u;
    app_lastDetection.distanceM = 0u;
    app_lastDetection.timestampMs = 0u;
    app_running = false;
    g_tdsSystemState = TDS_STATE_INIT;
}

void TigerApp_MainFunction(void)
{
    Fusion_TrackingHint_t hint;

    /* Allowed and present: TigerDetectionApp -> OperatorInterface. */
    if (OperatorIf_GetRequest() == OPERATOR_REQUEST_START) {
        app_running = true;
    }
    if (!app_running) {
        return;
    }

    /*
     * INTENTIONAL (tutorial, data access across components): reads the
     * extern global g_fusionOutput owned by Fusion. Allowed (application ->
     * services); in the CGraph-lite graph this is a `reads` edge, i.e.
     * ucm:rel.DataFlow evidence next to the calls below.
     */
    app_lastDetection.tigerDetected = (g_fusionOutput.objectCount > 0u)
        && (g_fusionOutput.confidencePct >= APP_MIN_CONFIDENCE_PCT);
    app_lastDetection.confidencePct = g_fusionOutput.confidencePct;
    app_lastDetection.distanceM = (uint16_t)(g_fusionOutput.nearestMm / 1000u);
    app_lastDetection.timestampMs = g_fusionOutput.timestampMs;
    g_tdsSystemState = (g_fusionOutput.cameraValid && g_fusionOutput.lidarValid)
        ? TDS_STATE_ACTIVE : TDS_STATE_DEGRADED;

    /* Allowed and present: TigerDetectionApp -> Fusion (tracking hint). */
    hint.roiValid = app_lastDetection.tigerDetected;
    hint.roiCenterX = APP_IMAGE_CENTER_X;
    hint.roiCenterY = APP_IMAGE_CENTER_Y;
    Fusion_SetTrackingHint(&hint);

    /* Allowed and present: TigerDetectionApp -> WarningManager. */
    if (app_lastDetection.tigerDetected) {
        WarningMgr_Request(WARNING_SEVERITY_HIGH);
    }

    /*
     * INTENTIONAL (tutorial, status "required, missing"): the model requires
     * TigerDetectionApp -> Watchdog (DEFINE EXISTS). The application should
     * call Watchdog_Trigger() here once per cycle; it does not, and no other
     * file of this component does either.
     */
}

bool TigerApp_GetDetection(TigerApp_Detection_t *detection)
{
    if (detection == NULL) {
        return false;
    }
    *detection = app_lastDetection;
    return true;
}
