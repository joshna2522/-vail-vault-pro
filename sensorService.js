/* ==========================================================================
   IR Sensor Service & ESP32 Hardware Integration Adapter
   --------------------------------------------------------------------------
   Current Mode: "simulation" (ESP32 Hardware Not Connected)
   Future Hardware Integration:
   Replace the simulation provider with a Firebase Realtime Database listener
   or an ESP32 REST/WebSocket polling adapter by calling:
     window.VV_SENSOR_SERVICE.connectHardwareAdapter(adapter)
   ========================================================================== */

window.VV_SENSOR_SERVICE = (function () {
  let mode = "simulation"; // "simulation" | "esp32-firebase" | "esp32-api"
  let externalAdapter = null;

  /**
   * Normalizes raw IR telemetry into slot states:
   * true  = Occupied (vial present, IR beam interrupted)
   * false = Empty (vial absent, IR beam clear)
   *
   * Example ESP32 payload accepted by normalizeHardwarePayload():
   * { "R1-A01": 1, "R1-A02": 0, ... } or { "R1-A01": true, "R1-A02": false }
   */
  function normalizeHardwarePayload(rawPayload) {
    const normalized = {};
    if (!rawPayload || typeof rawPayload !== "object") return normalized;

    window.VV_RACK_SLOTS.forEach((slotCode) => {
      if (Object.prototype.hasOwnProperty.call(rawPayload, slotCode)) {
        const val = rawPayload[slotCode];
        normalized[slotCode] = val === true || val === 1 || val === "occupied" || val === "OCCUPIED";
      }
    });
    return normalized;
  }

  /**
   * Computes effective IR sensor states across all 24 rack slots.
   * In simulation mode, derives initial states from vials and applies
   * explicit per-slot simulated sensor states.
   */
  function getSlotSensorStates(vials, simulatedMap) {
    const result = {};
    window.VV_RACK_SLOTS.forEach((slotCode) => {
      const vial = vials.find((v) => v.slot === slotCode && v.quantity > 0);
      if (simulatedMap && typeof simulatedMap[slotCode] === "boolean") {
        result[slotCode] = simulatedMap[slotCode];
      } else {
        result[slotCode] = Boolean(vial);
      }
    });
    return result;
  }

  function getStatusMeta() {
    return {
      mode,
      isSimulated: mode === "simulation",
      label: mode === "simulation" ? "Simulated (ESP32 Offline)" : "ESP32 Connected"
    };
  }

  /**
   * Future hook for connecting an actual ESP32 data stream
   * (e.g., Firebase onValue() or WebSocket/HTTP API).
   * adapter = { mode: "esp32-firebase", subscribe(onSlotMapUpdate), unsubscribe() }
   */
  function connectHardwareAdapter(adapter, onSlotMapUpdate) {
    if (externalAdapter && typeof externalAdapter.unsubscribe === "function") {
      externalAdapter.unsubscribe();
    }
    if (!adapter || typeof adapter.subscribe !== "function") {
      mode = "simulation";
      externalAdapter = null;
      return;
    }
    externalAdapter = adapter;
    mode = adapter.mode || "esp32-api";
    adapter.subscribe((rawPayload) => {
      const normalized = normalizeHardwarePayload(rawPayload);
      if (typeof onSlotMapUpdate === "function") {
        onSlotMapUpdate(normalized);
      }
    });
  }

  return {
    getSlotSensorStates,
    normalizeHardwarePayload,
    getStatusMeta,
    connectHardwareAdapter
  };
})();
