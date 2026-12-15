/*
 * warning_mgr.h - Warning manager: drives the acoustic and visual warning
 * outputs that alert the exploration team.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::WarningManager TO .;

#ifndef TDS_WARNING_MGR_H
#define TDS_WARNING_MGR_H

#include <stdint.h>

#define WARNING_SEVERITY_NONE 0u
#define WARNING_SEVERITY_LOW 1u
#define WARNING_SEVERITY_HIGH 2u

void WarningMgr_Init(void);
void WarningMgr_Request(uint8_t severity);
void WarningMgr_ReportSensorFault(uint8_t sensorId);
void WarningMgr_MainFunction(void);

#endif /* TDS_WARNING_MGR_H */
