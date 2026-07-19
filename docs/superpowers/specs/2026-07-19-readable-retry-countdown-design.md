# Readable Retry Countdown Design

## Goal

Replace the quota retry countdown's raw seconds display with a clear natural-language duration.

## Behavior

The countdown continues to use the existing server-provided `retryAt` timestamp and updates once per second. Only presentation changes.

The formatter decomposes the remaining whole seconds into days, hours, minutes, and seconds. It omits leading zero units and always includes seconds. Unit labels use correct singular and plural forms.

Examples:

- `65880` seconds renders as **18 hours, 18 minutes, 0 seconds**.
- `93784` seconds renders as **1 day, 2 hours, 3 minutes, 4 seconds**.
- `45` seconds renders as **45 seconds**.
- `0` seconds renders as **0 seconds**.

The existing retry button enablement, local countdown interval, quota classification, Pacific-midnight reset calculation, API contract, and retry behavior remain unchanged.

## Implementation

Add a pure exported duration formatter beside the Learn by Example component and use it in the existing **Try again in …** message. Keep the UI copy and visual styling unchanged apart from the formatted duration.

## Testing

Unit tests cover multi-day formatting, omission of leading zero units, singular/plural labels, and zero. The existing component countdown test verifies the displayed countdown updates while the retry button remains disabled until zero.

## Constraints

- Do not add dependencies or change environment configuration.
- Do not change quota timing or retry behavior.
- Preserve unrelated work.
