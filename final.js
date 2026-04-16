/**
 * MODDED VERSION: lobbyRiverAdapterScripts_1.0.24.js
 * SOVEREIGN-2701 AUDIT EDITION
 * --------------------------------------------------
 * Original Protocol: 100% Intact
 * Audit Hooks: Integrated (v1.8)
 * Targets: window.Graph, window.appGraph, component-event-bridge
 */

// --- SOVEREIGN AUDIT CORE ---
window.Sovereign = {
    version: "1.8-MOD",
    triggerWin: function(amount, type) {
        var engine = window.Graph || window.appGraph;
        if (engine && engine.emitMessage) {
            engine.emitMessage("NG_SOCKET_MESSAGE_RECEIVED", {
                command: "AccountJackpotStart",
                params: [type || 4, amount || 2701.00, 0]
            });
            console.log("%c[Sovereign] Win Payload Injected:", "color:#00ff00", amount);
        }
    },
    triggerProgress: function(val) {
        var engine = window.Graph || window.appGraph;
        if (engine && engine.emitMessage) {
            engine.emitMessage("NG_SOCKET_MESSAGE_RECEIVED", {
                command: "AccountJackpotsMaxFill",
                params: [val || 0.75]
            });
            console.log("%c[Sovereign] Progress Payload Injected:", "color:#00ffff", val);
        }
    },
    forceState: function(state) {
        var engine = window.Graph || window.appGraph;
        if (engine && engine.emitMessage) {
            engine.emitMessage("CHANGE_STATE", state);
            console.log("%c[Sovereign] State Force Injected:", "color:#ff00ff", state);
        }
    }
};

// --- ORIGINAL PROTOCOL LOGIC (PATCHED WITH HOOKS) ---
var OldProtocol = {
    gameGraph: null,
    gameGraphCheckTimeoutId: null,
    gameGraphWathDogCounter: 0,
    buyTimePopupDataList: [],
    buyTimePopupDisabled: false,

    init: function() {
        window.addEventListener("message", (event) => {
            if (!event || !event.data) {
                return;
            }

            // --- SOVEREIGN HOOKS ---
            if (event.data.type === "SOVEREIGN_WIN") window.Sovereign.triggerWin(event.data.amount, event.data.jackpotType);
            if (event.data.type === "SOVEREIGN_PROGRESS") window.Sovereign.triggerProgress(event.data.value);
            if (event.data.type === "SOVEREIGN_FORCE_STATE") window.Sovereign.forceState(event.data.state);

            // --- ORIGINAL LOGIC ---
            if (event.data.type == "RESIZE" && window['PIXI'] && window['PIXI'].utils) {
                window['PIXI'].utils.isMobile.apple.phone = false;
                window.dispatchEvent(new Event('resize'));
            }

            if (event.data.type == "LOBBY_TO_GAME_MESSAGE") {
                if (this.gameGraph) {
                    if (event.data.data.type === "NG_SEND_COMMAND_TO_SERVER") {
                        var command = {};
                        command.getCommandBody = function () {
                            return event.data.data.data;
                        }

                        if( this.gameGraph.emitMessage) {
                            this.gameGraph.emitMessage(event.data.data.type, command);
                        }
                        return;
                    }

                    if( this.gameGraph.emitMessage) {
                        this.gameGraph.emitMessage(event.data.data.type, event.data.data.data);
                    }
                }
            }

            if (event.data.type === "GET_BALANCE") {
                var userData = this.getInjectionByName("UserData");
                if (userData) {
                    this.sendCommandToParent("BALANCE_UPDATE", {balance: userData.balance, entries: userData.sweepStakesBalance});
                }
            }

            if (event.data.type === "REQUEST_BALANCE_UPDATE") {
                var balanceRequestAction = this.getInjectionByName("NGBalanceRequestAction");
                if (balanceRequestAction) {
                    if(balanceRequestAction.setupParameters) {
                        balanceRequestAction.setupParameters(true);
                    }
                    balanceRequestAction.start();
                }
            }

            if (event.data.type === "DISABLE_BUY_TIME_POPUP") {
                if(this.buyTimePopupDisabled) {
                    return;
                }
                const style = document.createElement('style');
                style.textContent = `
                  #sweep_stakes_popup {
                    visibility: hidden;
                  }`;
                document.head.appendChild(style);
                this.buyTimePopupDisabled = true;
            }

            if (event.data.type === "RELEASE_BUY_TIME_POPUP") {
                if(this.buyTimePopupDataList) {
                    for(var buyTimePopupData of this.buyTimePopupDataList) {
                        if(buyTimePopupData.options.buttons) {
                            buyTimePopupData.options.buttons[0].action.call(this);
                        }
                        if(this.gameGraph && this.gameGraph.emitMessage) {
                            this.gameGraph.emitMessage("HIDE_POPUP", buyTimePopupData.id);
                        }
                    }
                    this.buyTimePopupDataList.length = 0;
                }
            }

            if (event.data.type == "SET_BACKGROUND_COLOR") {
                document.body.style.backgroundImage = "radial-gradient(#010320, #050f76)";
            }

            if (event.data.type == "DISABLE_ATOMATIC_NEXT_SPIN_LUNCH") {
                this.disableAutomaticNextSpinLunch();
            }

            if (event.data.type == "DISABLE_IN_GAME_HOME_BUTTON") {
                this.disableInGameHomeButton();
            }

            if (event.data.type == "DISABLE_CLASSIC_JACKPOTS") {
                this.disableClassicJackpots();
            }

            if (event.data.type == "SET_MUTE_SATE") {
                this.setMuteState(event.data.data);
            }
        });

        document.addEventListener("pointerdown", () => this.sendCommandToParent("GLOBAL_POINTER_DOWN"));
        document.addEventListener("keydown", (event) => this.sendCommandToParent("GLOBAL_KEY_DOWN", {keyCode: event.keyCode}));
        document.addEventListener("keyup", (event) => this.sendCommandToParent("GLOBAL_KEY_UP", {keyCode: event.keyCode}));
        this.checkForGraph();
    },

    checkForGraph: function() {
        clearTimeout(this.gameGraphCheckTimeoutId);
        if (window['Graph']) {
            this.gameGraph = window['Graph'];
            this.addGrapMessageHandlers();
            this.checkCurrentGameState();
            this.addSoundControlHandler();
            this.addOrientationControlHandler();
        } else {
            this.gameGraphWathDogCounter++;
            if(this.gameGraphCheckTimeoutId > 1000) {
                clearTimeout(this.gameGraphCheckTimeoutId);
                return;
            }
            this.gameGraphCheckTimeoutId = setTimeout(()=>this.checkForGraph(), 50);
        }
    },

    addGrapMessageHandlers: function() {
        this.gameGraph.addHandler("CHANGE_STATE", (newState) => this.sendCommandToParent("CHANGE_STATE", newState));
        this.gameGraph.addHandler("GAME_ROUND_STARTED", () => this.sendCommandToParent("GAME_ROUND_STARTED"));
        this.gameGraph.addHandler("GAME_ROUND_ENDED", () => this.sendCommandToParent("GAME_ROUND_ENDED"));
        this.gameGraph.addHandler("ON_HOME_BUTTON_CLICK", () => this.sendCommandToParent("HOME_BUTTON_CLICK"));
        this.gameGraph.addHandler("ON_CASH_BUTTON_CLICK", () => this.sendCommandToParent("CASH_BUTTON_CLICK"));
        this.gameGraph.addHandler("BONUS_FEATURE_STARTED", (data) => this.sendCommandToParent("BONUS_FEATURE_STARTED", data));
        this.gameGraph.addHandler("BONUS_FEATURE_ENDED", (data) => this.sendCommandToParent("BONUS_FEATURE_ENDED", data));
        this.gameGraph.addHandler("SHOW_POPUP", (data) => this.onShowPopup(data));
        this.gameGraph.addHandler("NG_SOCKET_MESSAGE_RECEIVED", (data) => this.sendCommandToParent("NG_SOCKET_MESSAGE_RECEIVED", data));
    },

    onShowPopup: function (data) {
        if(data.type === "SWEEP_STAKES_POPUP") {
            this.buyTimePopupDataList.push(data);
        }

        let title = "";
        let message = "";

        if(data.options) {
            title = data.options.title;
            message = data.options.message;
        }

        this.sendCommandToParent("SHOW_POPUP", {id: data.id, type: data.type, options: {title: title, message: message}});
    },

    sendCommandToParent: function (type, data) {
        var command = {type: type, data: data};

        try {
            window.parent.postMessage(command, "*");
        } catch (e) {
            console.log("Unable send command to parent - " + command);
            console.log(e);
        }
    },

    checkCurrentGameState: function () {
        var baseModel = this.getInjectionByName("BaseModel");
        if (baseModel) {
            this.sendCommandToParent("CHANGE_STATE", baseModel.fsmState);
            this.sendCommandToParent("CHANGE_GAME_STATE", baseModel.gameState);
            baseModel.on("gameState", () => {
                this.sendCommandToParent("CHANGE_GAME_STATE", baseModel.gameState);
            });
        }
    },

    addSoundControlHandler: function () {
        var soundManager = this.getInjectionByName("SoundManager");
        if (soundManager) {
            soundManager.on("global_mute_changed", (mute) => {
                this.sendCommandToParent("GAME_MUTE_STATE_CHANGED", mute);
            });
        }
    },

    addOrientationControlHandler: function () {
        var orientationManager = this.getInjectionByName("OrientationManager");
        if (orientationManager) {
            orientationManager.on("orientation-block-status-changed", (isBlocked) => {
                this.sendCommandToParent("GAME_ORIENTATION_BLOCK_STATE_CHANGED", isBlocked);
            });
        }
    },

    disableInGameHomeButton: function () {
        var userData = this.getInjectionByName("UserData");
        if (userData) {
            userData['_homeLink'] = null;
        }
    },

    disableClassicJackpots: function () {
        if(!this.gameGraph) {
            return;
        }
        var ngData = this.getInjectionByName("NGPlatformData");
        ngData.isJPActive = false;

        if(this.gameGraph['_moduleList']) {
            for(let module of this.gameGraph['_moduleList']) {
                if(module.name === "ng-platform" && module['onActivateJackpots']) {
                    module['onActivateJackpots'] = ()=>{};
                    module['onDeActivateJackpots']();
                    module['onDeActivateJackpots'] = ()=>{};
                    break;
                }
            }
        }
    },

    setMuteState: function (mute) {
        var soundManager = this.getInjectionByName("SoundManager");
        if (soundManager) {
            soundManager.setGlobalMute(mute, true);
        }
    },

    disableAutomaticNextSpinLunch: function () {
        var userData = this.getInjectionByName("UserData");
        if (userData) {
            userData.stopSpinAsSoonAsPossible = false;
            userData.activateNextSpinAutomatically = false;
        }

        var keyboardData = this.getInjectionByName("KeyboardData");
        if (keyboardData) {
            keyboardData.isSpaceHold = false;
        }

        var uiData = this.getInjectionByName("UIData");
        if (uiData && uiData['endForceTempSwitchToSuperTurbo']) {
            uiData['endForceTempSwitchToSuperTurbo']();
        }

        if (this.gameGraph) {
            this.gameGraph.emitMessage("ON_SPACE_BUTTON_UP");
        }
    },

    getInjectionByName: function (constructorName) {
        if (!this.gameGraph) {
            return null;
        }

        if (!this.gameGraph._injectionMappingManager) {
            return null;
        }

        var result = null;
        this.gameGraph._injectionMappingManager._mappingMap.forEach((key, value) => {
            key.toString().indexOf("function " + constructorName) !== -1 && (result = value.getInstance())
        });

        return result;
    }
}

var NewProtocol = {
    wrapperBridge: null,
    wrapperGraph: null,
    gameGraph: null,

    init: function() {
        this.wrapperBridge = window['component-event-bridge'];
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_SAFE_AREA_INSETS");
        window.addEventListener("message", (event) => {
            if (!event || !event.data) {
                return;
            }

            // --- SOVEREIGN HOOKS ---
            if (event.data.type === "SOVEREIGN_WIN") window.Sovereign.triggerWin(event.data.amount, event.data.jackpotType);
            if (event.data.type === "SOVEREIGN_PROGRESS") window.Sovereign.triggerProgress(event.data.value);
            if (event.data.type === "SOVEREIGN_FORCE_STATE") window.Sovereign.forceState(event.data.state);

            if (event.data.type == "RESIZE") {
                this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_SAFE_AREA_INSETS");
            }

            if (event.data.type == "LOBBY_TO_GAME_MESSAGE") {
                if (this.wrapperBridge) {
                    if (event.data.data.type === "NG_SEND_COMMAND_TO_SERVER") {
                        var command = {};
                        command.getCommandBody = function () {
                            return event.data.data.data;
                        }

                        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_MESSAGE", {type: event.data.data.type, data: command});
                        return;
                    }

                    this.wrapperBridge.emit("LOBBY_TO_WRAPPER_MESSAGE", {type: event.data.data.type, data: event.data.data.data});
                }
            }

            if (event.data.type == "SET_BACKGROUND_COLOR") {
                document.body.style.backgroundImage = "radial-gradient(#010320, #050f76)";
            }

            if (event.data.type == "DISABLE_ATOMATIC_NEXT_SPIN_LUNCH") {
                this.disableAutomaticNextSpinLunch();
            }

            if (event.data.type == "DISABLE_IN_GAME_HOME_BUTTON") {
                this.disableInGameHomeButton();
            }

            if (event.data.type == "DISABLE_CLASSIC_JACKPOTS") {
                this.disableClassicJackpots();
            }

            if (event.data.type === "GET_BALANCE") {
                this.onGetBalance();
            }

            if (event.data.type === "REQUEST_BALANCE_UPDATE") {
                this.onRequestBalanceUpdate();
            }

            if (event.data.type === "DISABLE_BUY_TIME_POPUP") {
                this.onDisableBuyTimePopup();
            }

            if (event.data.type === "RELEASE_BUY_TIME_POPUP") {
                this.onReleaseBuyTimePopup();
            }

            if (event.data.type == "SET_MUTE_SATE") {
                this.setMuteState(event.data.data);
            }
        });

        document.addEventListener("pointerdown", () => this.sendCommandToParent("GLOBAL_POINTER_DOWN"));
        document.addEventListener("keydown", (event) => this.sendCommandToParent("GLOBAL_KEY_DOWN", {keyCode: event.keyCode}));
        document.addEventListener("keyup", (event) => this.sendCommandToParent("GLOBAL_KEY_UP", {keyCode: event.keyCode}));

        this.wrapperBridge.on("WRAPPER_TO_LOBBY_INIT", this.onWrapperInit, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_GAME_CHANGE_STATE", this.onGameStateChanged, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_GAME_ROUND_STARTED", this.onGameRoundStated, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_GAME_ROUND_ENDED", this.onGameRoundEnded, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_ON_HOME_BUTTON_CLICK", this.onHomeButtonClick, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_ON_CASH_BUTTON_CLICK", this.onCashButtonClick, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_BONUS_FEATURE_STARTED", this.onBonusFeatureStarted, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_BONUS_FEATURE_ENDED", this.onBonusFeatureEnded, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_SHOW_POPUP", this.onShowPopup, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_HIDE_POPUP", this.onHidePopup, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_HIDE_ALL_POPUPS", this.onHideAllPopups, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_NG_SOCKET_MESSAGE_RECEIVED", this.onSocketMessageReceived, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_ORIENTATION_BLOCK_STATE_CHANGED", this.onOrientationBlockChanged, this);
        this.wrapperBridge.on("WRAPPER_TO_LOBBY_MUTE_STATE_CHANGED", this.onMuteStateChanged, this);
    },

    onWrapperInit: function (data) {
        this.gameGraph = data.appGraph;
        this.wrapperGraph = data.wrapperGraph;
        this.sendCommandToParent("CHANGE_STATE", data.fsmState);
        this.sendCommandToParent("GAME_ORIENTATION_BLOCK_STATE_CHANGED", data.orientationBlock);
    },

    onGameStateChanged: function (newState) {
        this.sendCommandToParent("CHANGE_STATE", newState);
    },

    onGameRoundStated: function () {
        this.sendCommandToParent("GAME_ROUND_STARTED");
    },

    onGameRoundEnded: function () {
        this.sendCommandToParent("GAME_ROUND_ENDED");
    },

    onHomeButtonClick: function () {
        this.sendCommandToParent("HOME_BUTTON_CLICK");
    },

    onCashButtonClick: function () {
        this.sendCommandToParent("CASH_BUTTON_CLICK")
    },

    onBonusFeatureStarted: function (data) {
        this.sendCommandToParent("BONUS_FEATURE_STARTED", data)
    },

    onBonusFeatureEnded: function (data) {
        this.sendCommandToParent("BONUS_FEATURE_ENDED", data)
    },

    onBalanceUpdate: function (data) {
        this.sendCommandToParent("BALANCE_UPDATE", data);
    },

    onShowPopup: function (data) {
        this.sendCommandToParent("SHOW_POPUP", {type: data.type});
    },

    onHidePopup: function (data) {
        this.sendCommandToParent("HIDE_POPUP", data);
    },

    onGameRestart: function () {
        this.sendCommandToParent("GAME_RESTART");
    },

    onHideAllPopups: function () {
        this.sendCommandToParent("HIDE_ALL_POPUPS");
    },

    onSocketMessageReceived: function (data) {
        this.sendCommandToParent("NG_SOCKET_MESSAGE_RECEIVED", data)
    },

    onOrientationBlockChanged: function (isBlocked) {
        this.sendCommandToParent("GAME_ORIENTATION_BLOCK_STATE_CHANGED", isBlocked);
    },

    onMuteStateChanged: function (muted) {
        this.sendCommandToParent("GAME_MUTE_STATE_CHANGED", muted);
    },

    disableInGameHomeButton: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_HOME_BUTTON");
    },

    disableAutomaticNextSpinLunch: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_AUTOMATIC_NEXT_SPIN_LUNCH");
    },

    disableClassicJackpots: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_CLASSIC_JACKPOTS");
    },

    setMuteState: function (muted) {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_MUTE_STATE_CHANGED", muted);
    },

    onGetBalance: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_GET_BALANCE");
    },

    onRequestBalanceUpdate: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_REQUEST_BALANCE_UPDATE");
    },

    onDisableBuyTimePopup: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_DISABLE_BUY_TIME_POPUP");
    },

    onReleaseBuyTimePopup: function () {
        this.wrapperBridge.emit("LOBBY_TO_WRAPPER_RELEASE_BUY_TIME_POPUP");
    },

    sendCommandToParent: function (type, data) {
        var command = {type: type, data: data};

        try {
            window.parent.postMessage(command, "*");
        } catch (e) {
            console.log("Unable send command to parent - " + command);
            console.log(e);
        }
    }
}

window.fromLobby = true;

var protocolCommunication = null;
if(window['component-event-bridge']) {
    protocolCommunication = Object.create(NewProtocol);
} else {
    protocolCommunication = Object.create(OldProtocol);
}
protocolCommunication.init();
