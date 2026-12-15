/*
 * warning_mgr.c - Warning manager (application layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::WarningManager TO .;

#include <stdbool.h>

#include "app/warning_mgr.h"
#include "platform/drivers/io_hw.h"
#include "logging/event_log.h"
/*
 * INTENTIONAL (tutorial, status "violated"): the warning manager includes the
 * header of the detection application. See WarningMgr_MainFunction below.
 */
#include "app/tiger_app.h"

#define WARN_HOLD_CYCLES 20u
#define WARN_NEAR_DISTANCE_M 5u
#define WARN_EVENT_RAISED 0x0101u
#define WARN_EVENT_SENSOR_FAULT 0x0102u

static uint8_t warn_severity;
static uint32_t warn_holdCycles;

void WarningMgr_Init(void)
{
    warn_severity = WARNING_SEVERITY_NONE;
    warn_holdCycles = 0u;
}

void WarningMgr_Request(uint8_t severity)
{
    if (severity > warn_severity) {
        warn_severity = severity;
        /* Allowed and present: WarningManager -> EventLog. */
        EventLog_Write(WARN_EVENT_RAISED, severity);
    }
    warn_holdCycles = WARN_HOLD_CYCLES;
}

void WarningMgr_ReportSensorFault(uint8_t sensorId)
{
    EventLog_Write(WARN_EVENT_SENSOR_FAULT, sensorId);
    WarningMgr_Request(WARNING_SEVERITY_LOW);
}

void WarningMgr_MainFunction(void)
{
    TigerApp_Detection_t detection = { false, 0u, 0u, 0u };

    /*
     * INTENTIONAL (tutorial, architecture violation "forbidden pair", status
     * "violated"): the warning manager pulls the detection from the
     * application (include + call) although the application already pushes
     * it with WarningMgr_Request(). Dependencies inside the application layer
     * are permitted in general, but the model forbids
     * WarningManager -> TigerDetectionApp with ASSERT NOT, and a prohibition
     * wins over a permission.
     */
    if (TigerApp_GetDetection(&detection) && detection.tigerDetected
        && (detection.distanceM < WARN_NEAR_DISTANCE_M)) {
        warn_severity = WARNING_SEVERITY_HIGH;
        warn_holdCycles = WARN_HOLD_CYCLES;
    }

    if (warn_holdCycles > 0u) {
        warn_holdCycles--;
    } else {
        warn_severity = WARNING_SEVERITY_NONE;
    }

    /* Allowed and present: WarningManager -> IoHw (application -> platform). */
    IoHw_SetWarningOutputs(warn_severity >= WARNING_SEVERITY_HIGH,
                           warn_severity >= WARNING_SEVERITY_LOW);
}
