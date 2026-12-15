/*
 * io_hw.h - I/O hardware abstraction (platform layer): camera, lidar,
 * operator buttons, warning outputs and status LED. The hardware is
 * simulated so that the program runs on a host computer.
 *
 * Tutorial code for the RiaD reflexion example (see ../../../README.md).
 */
// @riad MAP TigerDetectionSW::Platform::IoHw TO .;

#ifndef TDS_IO_HW_H
#define TDS_IO_HW_H

#include <stdbool.h>
#include <stdint.h>

typedef struct {
    uint32_t frameId;
    uint32_t timestampMs;
    uint16_t brightness;
} IoHw_CameraFrame_t;

typedef struct {
    uint32_t scanId;
    uint32_t timestampMs;
    uint16_t nearestMm;
} IoHw_LidarScan_t;

/* Called by the driver when an operator button is pressed. */
typedef void (*IoHw_ButtonCallback)(uint8_t button);

void IoHw_Init(void);
bool IoHw_ReadCamera(IoHw_CameraFrame_t *frame);
bool IoHw_ReadLidar(IoHw_LidarScan_t *scan);
void IoHw_RegisterButtonCallback(IoHw_ButtonCallback callback);
void IoHw_PollButtons(void);
void IoHw_SetWarningOutputs(bool acoustic, bool visual);
void IoHw_SetStatusLed(uint8_t state);
uint8_t IoHw_GetOutputState(void);

#endif /* TDS_IO_HW_H */
