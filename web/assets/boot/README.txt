SYNTH.CONTROL — boot intro assets
=================================

Drop your intro here. Everything is optional; if nothing is present the
dashboard just loads normally (no intro).

1) Image sequence (plays in order, then the logo as the finale):
     web/assets/boot/frame-01.jpg
     web/assets/boot/frame-02.jpg
     web/assets/boot/frame-03.jpg
     ... (frame-01 .. frame-24, extensions: jpg / jpeg / png / webp)
   Numbering must be zero-padded and contiguous (stops at the first gap).
   The existing logo (web/assets/logo.jpg) is appended automatically as the
   LAST frame — do not add it here.

2) Sound (plays during the intro):
     web/assets/boot.mp3     (keep it small — a "mini" clip)

Timing/behaviour is in web/dashboard.html (SEQ_MS per frame, HOLD_MS on the
logo). The intro shows once per browser session; tap the header logo to replay.
URL overrides: ?boot=1 forces it, ?boot=0 disables it.

Sound note: Chrome blocks autoplay-with-sound until a gesture. The intro tries
sound immediately (works if you allow Sound for 127.0.0.1 in Chrome site
settings, or in a WebView/PWA); otherwise sound starts on the first touch.
