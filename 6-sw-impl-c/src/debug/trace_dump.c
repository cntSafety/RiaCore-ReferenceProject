/*
 * trace_dump.c - Debugger helper: a checksum over the event log and the
 * output state, evaluated from a debugger watch window. Linked into the
 * program, but called by no product code.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 *
 * INTENTIONAL (tutorial, finding "unmapped artifact", R05): no MAP statement
 * and no marker comment assigns this file to an architecture element. Its
 * dependencies on EventLog and IoHw are therefore not judged.
 */

#include "logging/event_log.h"
#include "platform/drivers/io_hw.h"

uint32_t TraceDump_Checksum(void);

uint32_t TraceDump_Checksum(void)
{
    EventLog_Entry_t entry = { 0u, 0u, 0u };
    uint32_t checksum = IoHw_GetOutputState();
    uint32_t i;

    for (i = 0u; i < EventLog_Count(); i++) {
        if (EventLog_Get(i, &entry)) {
            checksum = (checksum * 31u) + entry.eventId + entry.data + entry.timestampMs;
        }
    }
    return checksum;
}
