/*
 * operator_if.c - Operator interface (application layer).
 *
 * Tutorial code for the RiaD reflexion example (see ../../README.md).
 */
// @riad MAP TigerDetectionSW::Application::OperatorInterface TO .;

#include "app/operator_if.h"
#include "platform/drivers/io_hw.h"

#define OPIF_BUTTON_START 1u

/*
 * INTENTIONAL (tutorial, data access across components): the operator
 * interface reads the system state of TigerDetectionApp through a local
 * extern declaration of its global, without including tiger_app.h and without
 * calling any function of it. The dependency OperatorInterface ->
 * TigerDetectionApp therefore has data evidence only (CGraph-lite: `reads`
 * and `declares`). A code graph that does not record variable accesses does
 * not see this dependency at all.
 */
extern volatile uint8_t g_tdsSystemState;

static uint8_t opif_request;

static void OperatorIf_OnButton(uint8_t button)
{
    if (button == OPIF_BUTTON_START) {
        opif_request = OPERATOR_REQUEST_START;
    }
}

void OperatorIf_Init(void)
{
    opif_request = OPERATOR_REQUEST_NONE;
    /*
     * INTENTIONAL (tutorial, callback registration): the address of
     * OperatorIf_OnButton is handed to the driver, which calls it later
     * through a function pointer. The static dependency points from the
     * application to the platform (allowed); the run-time call from the
     * driver back into the application creates no platform -> application
     * edge in the code graph.
     */
    IoHw_RegisterButtonCallback(&OperatorIf_OnButton);
}

void OperatorIf_MainFunction(void)
{
    IoHw_PollButtons();
    IoHw_SetStatusLed(g_tdsSystemState);
}

uint8_t OperatorIf_GetRequest(void)
{
    const uint8_t request = opif_request;

    opif_request = OPERATOR_REQUEST_NONE;
    return request;
}
