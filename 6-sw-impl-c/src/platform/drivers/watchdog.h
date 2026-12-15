/*
 * watchdog.h - Software watchdog (platform layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 *
 * This component is defined bottom-up: the RiaD block below adds the
 * component Watchdog to the Platform domain of the architecture model, states
 * the containment fact and maps this header to it. The partial user model in
 * 7-sw-arch-riad does not mention Watchdog at all.
 *
 * @riad-begin
 * DEFINE Component TigerDetectionSW::Platform::Watchdog;
 * DEFINE (TigerDetectionSW::Platform)-[contains]->(TigerDetectionSW::Platform::Watchdog);
 * MAP TigerDetectionSW::Platform::Watchdog TO .;
 * @riad-end
 */

#ifndef TDS_WATCHDOG_H
#define TDS_WATCHDOG_H

#include <stdbool.h>
#include <stdint.h>

void Watchdog_Init(uint32_t timeoutMs);
void Watchdog_Trigger(void);
bool Watchdog_Expired(void);

#endif /* TDS_WATCHDOG_H */
