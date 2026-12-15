/*
 * io_hw.c - I/O hardware abstraction (platform layer), simulated hardware.
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 */
// @riad MAP TigerDetectionSW::Platform::IoHw TO .;

#include <stddef.h>

#include "platform/drivers/io_hw.h"
#include "platform/os/os.h"
/*
 * INTENTIONAL (tutorial, status "divergent"): a platform driver includes an
 * application header. See IoHw_ReadLidar below.
 */
#include "app/warning_mgr.h"

#define IOHW_LIDAR_FAULT_PERIOD 37u
#define IOHW_SENSOR_ID_LIDAR 2u
#define IOHW_BUTTON_START 1u
#define IOHW_BUTTON_PRESS_TIME_MS 1000u

static IoHw_ButtonCallback iohw_buttonCallback;
static uint32_t iohw_cameraFrameId;
static uint32_t iohw_lidarScanId;
static bool iohw_buzzerOn;
static bool iohw_lampOn;
static uint8_t iohw_statusLed;

void IoHw_Init(void)
{
    iohw_buttonCallback = NULL;
    iohw_cameraFrameId = 0u;
    iohw_lidarScanId = 0u;
    iohw_buzzerOn = false;
    iohw_lampOn = false;
    iohw_statusLed = 0u;
}

bool IoHw_ReadCamera(IoHw_CameraFrame_t *frame)
{
    if (frame == NULL) {
        return false;
    }
    iohw_cameraFrameId++;
    frame->frameId = iohw_cameraFrameId;
    frame->timestampMs = Os_GetTimeMs();
    frame->brightness = (uint16_t)((iohw_cameraFrameId * 7u) % 256u);
    return true;
}

bool IoHw_ReadLidar(IoHw_LidarScan_t *scan)
{
    if (scan == NULL) {
        return false;
    }
    iohw_lidarScanId++;
    if ((iohw_lidarScanId % IOHW_LIDAR_FAULT_PERIOD) == 0u) {
        /*
         * INTENTIONAL (tutorial, architecture violation "upward call", status
         * "divergent"): the driver reports a hardware fault directly to the
         * application's warning manager instead of returning a status to its
         * caller. The model permits nothing from the platform layer to the
         * application layer, so this include and call are a divergence.
         * The "migration" RiaD profile of the strict model tolerates it.
         */
        WarningMgr_ReportSensorFault(IOHW_SENSOR_ID_LIDAR);
        return false;
    }
    scan->scanId = iohw_lidarScanId;
    scan->timestampMs = Os_GetTimeMs();
    scan->nearestMm = (uint16_t)(20000u - ((iohw_lidarScanId * 450u) % 18000u));
    return true;
}

void IoHw_RegisterButtonCallback(IoHw_ButtonCallback callback)
{
    iohw_buttonCallback = callback;
}

void IoHw_PollButtons(void)
{
    /* Simulated hardware: the start button is pressed once after one second. */
    if ((iohw_buttonCallback != NULL) && (Os_GetTimeMs() == IOHW_BUTTON_PRESS_TIME_MS)) {
        /*
         * Callback into whoever registered (the operator interface). This is
         * a call through a pointer variable, not a static dependency of the
         * driver on the application.
         */
        iohw_buttonCallback(IOHW_BUTTON_START);
    }
}

void IoHw_SetWarningOutputs(bool acoustic, bool visual)
{
    iohw_buzzerOn = acoustic;
    iohw_lampOn = visual;
}

void IoHw_SetStatusLed(uint8_t state)
{
    iohw_statusLed = state;
}

uint8_t IoHw_GetOutputState(void)
{
    uint8_t state = (uint8_t)(iohw_statusLed << 2);

    if (iohw_buzzerOn) {
        state = (uint8_t)(state | 1u);
    }
    if (iohw_lampOn) {
        state = (uint8_t)(state | 2u);
    }
    return state;
}
