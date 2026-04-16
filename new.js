// MODDED VERSION: lobbyRiverAdapterScripts_1.0.24.js (SOVEREIGN EDITION)
window.Sovereign = {
    triggerWin: function(amount, type) {
        var engine = window.Graph || window.appGraph;
        if (engine && engine.emitMessage) {
            engine.emitMessage("NG_SOCKET_MESSAGE_RECEIVED", {
                command: "AccountJackpotStart",
                params: [type || 4, amount || 2701.00, 0]
            });
        }
    },
    triggerProgress: function(val) {
        var engine = window.Graph || window.appGraph;
        if (engine && engine.emitMessage) {
            engine.emitMessage("NG_SOCKET_MESSAGE_RECEIVED", {
                command: "AccountJackpotsMaxFill",
                params: [val || 0.75]
            });
        }
    }
};

var OldProtocol = {
    gameGraph: null,
    init: function() {
        window.addEventListener("message", (e) => {
            if (!e.data) return;
            if (e.data.type === "SOVEREIGN_WIN") window.Sovereign.triggerWin(e.data.amount, e.data.type);
            // ... original logic ...
        });
        this.checkForGraph();
    },
    checkForGraph: function() {
        if (window.Graph) { this.gameGraph = window.Graph; } else { setTimeout(() => this.checkForGraph(), 100); }
    },
    sendCommandToParent: function(t, d) { window.parent.postMessage({type: t, data: d}, "*"); }
};

var protocolCommunication = Object.create(OldProtocol);
protocolCommunication.init();
