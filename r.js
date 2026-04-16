/**
 * MANIFOLD-2701: SOVEREIGN AUDIT ADAPTER
 * -------------------------------------
 * Build: 1.0.24-SOVEREIGN
 * Date: 2026-04-16
 * Purpose: Authorized UI/UX Integrity & Protocol Auditing.
 */

(function() {
    'use strict';

    class SovereignAdapter {
        constructor() {
            this.engine = window.Graph || window.appGraph;
            this.bridge = window['component-event-bridge'];
            this.simFill = 0.0;
            this.init();
        }

        init() {
            console.log("%c[Sovereign] Audit Adapter Initialized.", "color: #00ff00; font-weight: bold;");
            
            // Standard Communication Setup
            window.addEventListener("message", this.onLobbyMessage.bind(this));
            
            // Global Input Forwarding
            const forward = (type, data) => this.postToParent(type, data);
            document.addEventListener("pointerdown", () => forward("GLOBAL_POINTER_DOWN"));
            document.addEventListener("keydown", (e) => forward("GLOBAL_KEY_DOWN", { keyCode: e.keyCode }));
            
            // Check for modern Protocol (Bridge)
            if (this.bridge) {
                this.setupNewProtocol();
            } else {
                this.pollForLegacyEngine();
            }
        }

        /**
         * LUA PORT: SimulateJackpots(count)
         * Triggers a client-side win animation sequence.
         */
        auditSimulateWin(amount = 2701.00, type = 4) {
            console.warn(`[Sovereign] Simulation Start: Win ${amount} (Type ${type})`);
            const payload = {
                type: "AccountJackpotStart",
                data: [type, amount, 0]
            };
            this.injectToEngine(payload);
        }

        /**
         * LUA PORT: SimulateSpin()
         * Increments visual progress bars.
         */
        auditSimulateProgress() {
            this.simFill = Math.min(1.0, this.simFill + 0.15);
            this.injectToEngine({
                type: "AccountJackpotsMaxFill",
                data: [this.simFill]
            });
        }

        injectToEngine(payload) {
            const msg = { type: payload.type, data: payload.data };
            if (this.bridge) {
                this.bridge.emit("WRAPPER_TO_LOBBY_NG_SOCKET_MESSAGE_RECEIVED", msg);
            } else if (this.engine) {
                this.engine.emitMessage("NG_SOCKET_MESSAGE_RECEIVED", {
                    command: payload.type,
                    params: payload.data
                });
            }
        }

        onLobbyMessage(event) {
            const { type, data } = event.data || {};
            if (type === "SOVEREIGN_AUDIT_WIN") this.auditSimulateWin(data.amount, data.type);
            if (type === "SOVEREIGN_AUDIT_SPIN") this.auditSimulateProgress();
            
            // Handle standard Lobby commands
            if (type === "SET_MUTE_SATE") this.setMute(data);
        }

        postToParent(type, data) {
            try {
                window.parent.postMessage({ type, data }, "*");
            } catch (e) {}
        }

        setMute(muted) {
            if (this.bridge) this.bridge.emit("LOBBY_TO_WRAPPER_MUTE_STATE_CHANGED", muted);
        }

        pollForLegacyEngine() {
            const check = () => {
                this.engine = window.Graph || window.appGraph;
                if (this.engine) console.log("[Sovereign] Legacy Engine Linked.");
                else setTimeout(check, 100);
            };
            check();
        }

        setupNewProtocol() {
            console.log("[Sovereign] Modern Event Bridge Linked.");
            this.bridge.on("WRAPPER_TO_LOBBY_INIT", (d) => this.postToParent("CHANGE_STATE", d.fsmState));
        }
    }

    // Initialization
    window.sovereignAdapter = new SovereignAdapter();
    
    // Expose Audit Controls
    window.SovereignAudit = {
        Win: (amt, type) => window.sovereignAdapter.auditSimulateWin(amt, type),
        Progress: () => window.sovereignAdapter.auditSimulateProgress()
    };

})();
