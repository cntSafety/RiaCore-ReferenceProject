# Tiger detection software - RiaD reflexion tutorial code base.
#
#   make            build ./build/tiger_detection with $(CC) (default: cc)
#   make run        build and run (runs 3 s of simulated time, prints nothing)
#   make cgraph     regenerate the CGraph-lite scan directory cgraph-out/
#   make cgraph-check  verify that cgraph-out/ matches the sources
#   make clean
#
# No external dependencies besides a C11 compiler and, for the cgraph targets,
# Node.js.

CC ?= cc
CFLAGS ?= -std=c11 -Wall -Wextra -Wpedantic -O2
CPPFLAGS += -Isrc
NODE ?= node

SRCS := \
	src/app/main.c \
	src/app/tiger_app.c \
	src/app/warning_mgr.c \
	src/app/operator_if.c \
	src/services/fusion.c \
	src/services/sensor_acq.c \
	src/platform/os/os.c \
	src/platform/drivers/io_hw.c \
	src/platform/drivers/watchdog.c \
	src/logging/event_log.c \
	src/debug/trace_dump.c

OBJS := $(patsubst src/%.c,build/obj/%.o,$(SRCS))

.PHONY: all run cgraph cgraph-check clean

all: build/tiger_detection

build/tiger_detection: $(OBJS)
	$(CC) $(CFLAGS) -o $@ $(OBJS)

build/obj/%.o: src/%.c
	@mkdir -p $(dir $@)
	$(CC) $(CPPFLAGS) $(CFLAGS) -c $< -o $@

run: build/tiger_detection
	./build/tiger_detection

cgraph:
	$(NODE) tools/cgraph-lite.mjs

cgraph-check:
	$(NODE) tools/cgraph-lite.mjs --check

clean:
	rm -rf build
