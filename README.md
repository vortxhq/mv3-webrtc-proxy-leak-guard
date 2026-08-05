# mv3-webrtc-proxy-leak-guard

Stop a **proxied browser** from leaking the machine's **real public IP over WebRTC** — without the
`RTCPeerConnection`-deletion tell that gives you away.

## The problem
WebRTC gathers ICE candidates over **UDP**, which does **not** go through an HTTP/SOCKS proxy. So a page
can read your real public IP from the `srflx` candidate **even while all your HTTP traffic egresses
through the proxy**. This bites anyone routing a browser (incl. MV3 proxy extensions) through a proxy.

Chrome's `--force-webrtc-ip-handling-policy=disable_non_proxied_udp` flag was **measured ineffective**
on shipped builds — the `srflx` candidate is still gathered. And simply deleting `RTCPeerConnection` is
itself a fingerprint tell (real Chrome always has it).

## The fix
Keep the constructor **fully native-looking** (`name`, `prototype`, `instanceof`, `toString()` →
`[native code]`) and only force its ICE configuration: **no ICE servers + `iceTransportPolicy: 'relay'`**
with no TURN server to relay through ⇒ **zero candidates gathered** ⇒ nothing to leak.

### Verified (A/B, real page)
- guard **off** → 4 candidates, 2 `srflx` exposing the host's public IPv4 **and** IPv6
- guard **on**  → **0 candidates**, and `RTCPeerConnection` still reports `function RTCPeerConnection() { [native code] }`

## Use
Inject `WEBRTC_GUARD_JS` in the page's **main world before page scripts run** (content script at
`document_start`, or a context-level init script). See `webrtc-guard.js`.

MIT. Scope: authorized / consented testing only.
