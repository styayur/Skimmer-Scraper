# Candidate validation follow-up

The original dirty browser result remains 68 passed / 3 failed. Candidate
`82f745c2d0c2ae60112bb1597a005e661c76b584` completed the exact-source CI dispatch
46928401223 with 68 expected / 3 flaky / 0 unexpected / 0 skipped. PR run
47029611678 instead recorded 70 expected / 1 unexpected: the immersive HUD test
exhausted its 45-second whole-test budget on both attempts.

The first attempt spent 13.180 seconds in setup and 30.221 seconds capturing its
two screenshots. Its retry spent 25.031 seconds capturing screenshots and 10.327
seconds reloading before timing out during readiness. The test now has the same
90-second whole-test budget as the existing navigation tests. Assertions, tested
interactions, viewport, screenshot evidence, retry count, readiness checks and
release provenance checks are unchanged. This is a software-rendered functional
test budget, not a relaxed real-GPU performance threshold.

PR lifecycle run 47029611653 built installer SHA-256
`7beb505e1037d753a16217e5554341925ab2df4042291515bbd10187fef5fd56`.
Its identity incorrectly recorded the unbundled executable SHA-256
`9a57520e861950c33ba0eb1c7e627d15121c166a2bb82d6719c24af5bcac4311`.
The executable extracted from that exact installer hashes to
`bd42d3f7e7fe0e594b4af81759077c0f030269657081e64b8d4a62cfc67853dc`.
Replacing its one `__TAURI_BUNDLE_TYPE_VAR_NSS` marker with the original
`__TAURI_BUNDLE_TYPE_VAR_UNK` reproduces the recorded unbundled hash exactly.
This identifies the bundler patch as the complete byte difference.

The direct-build workflow now stages identity from the actual NSIS payload.
It still rejects dirty builds, changed sources, changed versions, missing
executables and changing installers. Every lifecycle lane independently verifies
the installed executable against this identity. `Read-Installed` remains
unchanged. The reuse path already consumes the installed desktop-smoke hash;
it does not read the unbundled build executable.

All five failed lifecycle lanes and both browser runs remain retained in the
joint validation directory. A subsequent candidate needs fresh full regression,
Windows build and lifecycle evidence. This follow-up grants no release approval.
Issue #96's asset, input, 120 Hz schedule, 2.300-second deadline, unsupported
disposition and all historical failures remain unchanged.

The local HUD follow-up for `d4c0a1f` retained one passing test and one failure:
the mobile test directly overwrote `data-critical` and the flight-status text,
which the next `syncHud()` correctly replaced with the current flight state.
The mobile test now uses the existing deterministic debug input, a real floor
collision and the production shield path. It checks shield impacts, clearance,
the critical HUD attribute and the localized visible status. The existing debug
pause freezes the observed contact after the fixed steps so screenshot latency
cannot consume the transient feedback. It does not synthesize a motion state,
change product behavior or relax collision thresholds. The snapshot and
screenshot are attached to the test result.

The first real-contact attempt advanced 0.4 seconds and correctly observed an
impact, but the 1/3-second shield glow had already ended. That failure is retained
in `validation/hud-real-contact` in the joint workspace. The follow-up advances
one 120 Hz tick at a time until a new shield impact, then pauses immediately.
It requires a newly observed impact rather than relying on a cumulative counter.

The first single-tick attempt passed every assertion and saved its contact
snapshot and screenshot, then exceeded the 90-second browser-context teardown
budget while trace/video capture was enabled. Its complete failed run remains in
`validation/hud-first-impact`. With the existing CI recording policy and zero
retries, both HUD tests passed in 55.5 seconds in
`validation/hud-first-impact-ci`. This distinguishes the verified HUD behavior
from the unresolved local recorder teardown; it does not turn the failed run
into a pass or replace the next candidate's full regression.
