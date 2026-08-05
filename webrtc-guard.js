// webrtc-guard.js — stop a proxied MV3 (or any) browser from leaking the machine's REAL public IP
// over WebRTC/UDP, WITHOUT deleting RTCPeerConnection (a missing constructor is itself a fingerprint
// tell — real Chrome always has it).
//
// The problem: WebRTC gathers ICE candidates over UDP, which does NOT traverse an HTTP/SOCKS proxy.
// So a page can read your real public IP from the `srflx` candidate even while every HTTP request
// egresses through your proxy. Chrome's `--force-webrtc-ip-handling-policy=disable_non_proxied_udp`
// was measured INEFFECTIVE on shipped builds, so this guards in JS instead.
//
// The fix: keep the constructor fully native-looking (name/prototype/instanceof/toString → "[native
// code]") and only force its ICE config — no ICE servers + relay-only transport, with no TURN to relay
// through ⇒ zero candidates are ever gathered ⇒ nothing to leak. Verified A/B on a real page:
// guard off → srflx candidates expose the host IPv4+IPv6; guard on → 0 candidates.
//
// Usage in an MV3 extension (inject as early as possible, e.g. a content script at document_start, or
// context-level `chrome.scripting`/`addInitScript`):
//     import { WEBRTC_GUARD_JS } from './webrtc-guard.js';  // or inline the IIFE below
// Then evaluate WEBRTC_GUARD_JS in the page's MAIN world before page scripts run.
export const WEBRTC_GUARD_JS = `
(() => {
  const Native = window.RTCPeerConnection;
  if (!Native) return;
  const Patched = function (cfg, ...rest) {
    const c = Object.assign({}, cfg || {});
    c.iceServers = [];                 // no STUN/TURN → nothing to reflect the public address off
    c.iceTransportPolicy = 'relay';    // relay-only + zero TURN ⇒ no host/srflx candidate at all
    return new Native(c, ...rest);
  };
  Patched.prototype = Native.prototype;
  if (Native.generateCertificate) Patched.generateCertificate = Native.generateCertificate.bind(Native);
  Object.defineProperty(Patched, 'name', {value: 'RTCPeerConnection'});
  Object.defineProperty(Patched, 'toString', {value: () => Native.toString()});
  window.RTCPeerConnection = Patched;
  window.webkitRTCPeerConnection = Patched;
})();
`;

// Also usable directly: import this file for its side effect (patches the current realm).
if (typeof window !== 'undefined' && window.RTCPeerConnection) {
  // eslint-disable-next-line no-eval
  (0, eval)(WEBRTC_GUARD_JS);
}
