/*
 * watchdog.c - Software watchdog (platform layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 */
// @riad MAP TigerDetectionSW::Platform::Watchdog TO .;

#include "platform/drivers/watchdog.h"
#include "platform/os/os.h"

static uint32_t wdg_timeoutMs;
static uint32_t wdg_lastTriggerMs;

void Watchdog_Init(uint32_t timeoutMs)
{
    wdg_timeoutMs = timeoutMs;
    /* Allowed and present: Watchdog -> Os inside the platform layer. */
    wdg_lastTriggerMs = Os_GetTimeMs();
}

void Watchdog_Trigger(void)
{
    wdg_lastTriggerMs = Os_GetTimeMs();
}

bool Watchdog_Expired(void)
{
    return (Os_GetTimeMs() - wdg_lastTriggerMs) > wdg_timeoutMs;
}
