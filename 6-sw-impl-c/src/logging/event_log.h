/*
 * event_log.h - Event log of the maintenance subsystem: a ring buffer of
 * time-stamped events for after-sales diagnosis.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 *
 * No marker here: the whole logging folder is mapped top-down by a glob MAP
 * statement in 7-sw-arch-riad/TigerDetectionStrict.riad.
 */

#ifndef TDS_EVENT_LOG_H
#define TDS_EVENT_LOG_H

#include <stdbool.h>
#include <stdint.h>

#define EVENTLOG_CAPACITY 32u

typedef struct {
    uint32_t timestampMs;
    uint16_t eventId;
    uint32_t data;
} EventLog_Entry_t;

void EventLog_Init(void);
void EventLog_Write(uint16_t eventId, uint32_t data);
uint32_t EventLog_Count(void);
bool EventLog_Get(uint32_t index, EventLog_Entry_t *entry);

#endif /* TDS_EVENT_LOG_H */
