/*
 * event_log.c - Event log (maintenance subsystem, "other" subsystem of the
 * architecture model).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 *
 * INTENTIONAL (tutorial, status "forbidden"): the model forbids any
 * dependency from the maintenance subsystem to the application layer
 * (ASSERT NOT). This file honours the prohibition: it uses only the OS.
 */

#include <stddef.h>

#include "logging/event_log.h"
#include "platform/os/os.h"

static EventLog_Entry_t log_entries[EVENTLOG_CAPACITY];
static uint32_t log_writeIndex;
static uint32_t log_count;

void EventLog_Init(void)
{
    log_writeIndex = 0u;
    log_count = 0u;
}

void EventLog_Write(uint16_t eventId, uint32_t data)
{
    /* Allowed and present: EventLog -> Os. */
    log_entries[log_writeIndex].timestampMs = Os_GetTimeMs();
    log_entries[log_writeIndex].eventId = eventId;
    log_entries[log_writeIndex].data = data;
    log_writeIndex = (log_writeIndex + 1u) % EVENTLOG_CAPACITY;
    if (log_count < EVENTLOG_CAPACITY) {
        log_count++;
    }
}

uint32_t EventLog_Count(void)
{
    return log_count;
}

bool EventLog_Get(uint32_t index, EventLog_Entry_t *entry)
{
    uint32_t slot;

    if ((entry == NULL) || (index >= log_count)) {
        return false;
    }
    slot = (log_writeIndex + EVENTLOG_CAPACITY - log_count + index) % EVENTLOG_CAPACITY;
    *entry = log_entries[slot];
    return true;
}
