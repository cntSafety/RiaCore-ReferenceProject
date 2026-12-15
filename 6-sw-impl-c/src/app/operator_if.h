/*
 * operator_if.h - Operator interface: start button and status LED.
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::OperatorInterface TO .;

#ifndef TDS_OPERATOR_IF_H
#define TDS_OPERATOR_IF_H

#include <stdint.h>

#define OPERATOR_REQUEST_NONE 0u
#define OPERATOR_REQUEST_START 1u

void OperatorIf_Init(void);
void OperatorIf_MainFunction(void);
uint8_t OperatorIf_GetRequest(void);

#endif /* TDS_OPERATOR_IF_H */
