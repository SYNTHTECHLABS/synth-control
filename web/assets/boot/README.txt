SYNTH.CONTROL — boot intro
==========================

The dashboard plays the SYNTH cold-start animation from synthtechlabs.com:

  web/assets/synth-intro/synth-intro.js   Web Component <synth-intro>, no dependencies
  web/assets/synth-intro/assets/          logo.png, intro.mp3, fonts/

The former image sequence (web/assets/boot/frame-01.. and web/assets/boot.mp3)
is no longer used; files left in this folder are ignored.

Behaviour (attributes of <synth-intro> in web/dashboard.html):
- shows once per browser session; ?boot=1 forces it, ?boot=0 skips it
- tap the header logo to replay it in place
- "Enter" continues with sound (intro.mp3); without a tap it continues
  silently 3.4 s after READY
- Escape or "Skip intro" closes it at once
- with "reduce motion" switched on in the system, it is not shown
- the boot log lines are decoration, not live service status
