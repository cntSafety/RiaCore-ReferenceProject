/*
 * os.c - Minimal cooperative scheduler (platform layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 */
// @riad MAP TigerDetectionSW::Platform::Os TO .;

#include <stddef.h>

#include "platform/os/os.h"
#include "platform/drivers/watchdog.h"

#define OS_MAX_TASKS 8u
#define OS_TICK_MS 10u
#define OS_WATCHDOG_TIMEOUT_MS 500u

typedef struct {
    Os_TaskFn entry;
    uint32_t periodMs;
    uint32_t nextDueMs;
} Os_Task_t;

static Os_Task_t os_tasks[OS_MAX_TASKS];
static uint32_t os_taskCount;
static uint32_t os_timeMs;

void Os_Init(void)
{
    os_taskCount = 0u;
    os_timeMs = 0u;
    /* Allowed and present: Os -> Watchdog inside the platform layer. */
    Watchdog_Init(OS_WATCHDOG_TIMEOUT_MS);
}

int Os_RegisterTask(Os_TaskFn entry, uint32_t periodMs)
{
    if ((entry == NULL) || (periodMs == 0u) || (os_taskCount >= OS_MAX_TASKS)) {
        return -1;
    }
    os_tasks[os_taskCount].entry = entry;
    os_tasks[os_taskCount].periodMs = periodMs;
    os_tasks[os_taskCount].nextDueMs = periodMs;
    os_taskCount++;
    return 0;
}

void Os_Run(uint32_t durationMs)
{
    const uint32_t endMs = os_timeMs + durationMs;

    while (os_timeMs < endMs) {
        uint32_t i;

        os_timeMs += OS_TICK_MS;
        for (i = 0u; i < os_taskCount; i++) {
            if (os_timeMs >= os_tasks[i].nextDueMs) {
                os_tasks[i].nextDueMs += os_tasks[i].periodMs;
                /*
                 * Indirect call through the registered function pointer. It
                 * reaches application code at run time, but it is not a
                 * static dependency of the platform on the application, so
                 * no code graph reports it as a call.
                 */
                os_tasks[i].entry();
            }
        }

        /*
         * INTENTIONAL (tutorial, status "required, missing"): the model
         * requires TigerDetectionApp -> Watchdog, i.e. the application must
         * trigger the watchdog so that a stalled application causes a reset.
         * Here the scheduler triggers it instead, which keeps the watchdog
         * quiet even if the application stalls. This call itself is the
         * allowed platform-internal dependency Os -> Watchdog.
         */
        Watchdog_Trigger();
    }
}

uint32_t Os_GetTimeMs(void)
{
    return os_timeMs;
}
