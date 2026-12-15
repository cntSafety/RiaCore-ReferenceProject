/*
 * main.c - Start-up of the Tiger detection software: initialises all
 * components, registers the cyclic tasks and runs the scheduler for a fixed
 * simulated time.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 * The start-up code belongs to the TigerDetectionApp component.
 */
// @riad MAP TigerDetectionSW::Application::TigerDetectionApp TO .;

#include <stddef.h>

#include "platform/os/os.h"
#include "platform/drivers/io_hw.h"
#include "logging/event_log.h"
#include "services/sensor_acq.h"
#include "services/fusion.h"
#include "app/tiger_app.h"
#include "app/warning_mgr.h"
#include "app/operator_if.h"

#define TDS_RUN_TIME_MS 3000u

/*
 * INTENTIONAL (tutorial, callback registration): a static task table whose
 * initialiser stores function addresses. A code graph that records
 * registrations (CGraph-lite: `registers`) shows an edge from this table to
 * each task function.
 */
static const Os_TaskConfig_t tds_taskTable[] = {
    { &Fusion_MainFunction, 50u },
    { &TigerApp_MainFunction, 100u },
    { &WarningMgr_MainFunction, 100u },
    { &OperatorIf_MainFunction, 50u },
};

int main(void)
{
    size_t i;

    /* Allowed and present: TigerDetectionApp -> Os, IoHw, EventLog,
     * SensorAcquisition, Fusion, WarningManager, OperatorInterface. */
    Os_Init();
    IoHw_Init();
    EventLog_Init();
    SensorAcq_Init();
    Fusion_Init();
    TigerApp_Init();
    WarningMgr_Init();
    OperatorIf_Init();

    for (i = 0u; i < (sizeof tds_taskTable / sizeof tds_taskTable[0]); i++) {
        if (Os_RegisterTask(tds_taskTable[i].entry, tds_taskTable[i].periodMs) != 0) {
            return 1;
        }
    }

    Os_Run(TDS_RUN_TIME_MS);
    return 0;
}
