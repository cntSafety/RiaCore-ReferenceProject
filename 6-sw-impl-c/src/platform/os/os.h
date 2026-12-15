/*
 * os.h - Minimal cooperative scheduler: the OS abstraction of the platform
 * layer of the Tiger detection software.
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 */
// @riad MAP TigerDetectionSW::Platform::Os TO .;

#ifndef TDS_OS_H
#define TDS_OS_H

#include <stdint.h>

/*
 * Task entry point. Tasks are handed to the scheduler as function pointers,
 * so the scheduler calls application code at run time without a static
 * dependency on it.
 */
typedef void (*Os_TaskFn)(void);

typedef struct {
    Os_TaskFn entry;
    uint32_t periodMs;
} Os_TaskConfig_t;

void Os_Init(void);
int Os_RegisterTask(Os_TaskFn entry, uint32_t periodMs);
void Os_Run(uint32_t durationMs);
uint32_t Os_GetTimeMs(void);

#endif /* TDS_OS_H */
