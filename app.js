/* Application Controller for VAILVAULT Pro (Global Diagnostic Laboratory) */

(function () {
  const STORAGE_KEY = "vailvault_pro_state_v1";

  const PAGE_TITLES = {
    dashboard: "Dashboard",
    inventory: "Emergency Medicine Inventory",
    monitoring: "Live Monitoring",
    alerts: "Alerts & Notifications",
    history: "Inventory History",
    settings: "Settings"
  };

  let sharedAudioCtx = null;

  function getAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  }

  function unlockAudio() {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return Boolean(ctx);
    } catch (_) {
      return false;
    }
  }

  function buildInitialAlertStates(vials, threshold) {
    const states = {};
    vials.forEach((v) => {
      states[v.id] = v.quantity <= 0 ? "out" : v.quantity <= threshold ? "low" : "ok";
    });
    return states;
  }

  function buildDefaultState() {
    const base = JSON.parse(JSON.stringify(window.VV_INITIAL_STATE));
    const initialAlertTimes = {};
    const initialExpiryKeys = [];

    base.vials.forEach((v) => {
      if (v.quantity <= 0) {
        initialAlertTimes[`stock:${v.id}:out`] = v.updatedAt;
      } else if (v.quantity <= base.settings.lowStockThreshold) {
        initialAlertTimes[`stock:${v.id}:low`] = v.updatedAt;
      }
      if (v.expiryDate) {
        initialAlertTimes[`expiry:${v.id}:${v.expiryDate}`] = v.updatedAt;
      }
    });

    const tempState = {
      vials: base.vials,
      settings: base.settings,
      acknowledgedAlerts: {},
      alertTimestamps: initialAlertTimes
    };
    window.VV_PAGES.getActiveAlerts(tempState).forEach((a) => {
      if (a.type === "expiry") initialExpiryKeys.push(a.alertKey);
    });

    return {
      currentPage: "dashboard",
      vials: base.vials,
      history: base.history,
      alertHistory: base.alertHistory || [],
      settings: base.settings,
      sensorMap: {},
      alertStates: buildInitialAlertStates(base.vials, base.settings.lowStockThreshold),
      expiryAlertedKeys: initialExpiryKeys,
      acknowledgedAlerts: {},
      alertTimestamps: initialAlertTimes,
      selectedSlot: "R1-A01",
      filters: {
        inventory: { search: "", category: "all", status: "all" },
        monitoringSlot: "all",
        alerts: "all",
        history: { search: "", action: "all" }
      }
    };
  }

  function loadPersistedState() {
    const fallback = buildDefaultState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.vials) || !Array.isArray(parsed.history) || !parsed.settings) {
        return fallback;
      }
      const mergedSettings = { ...fallback.settings, ...parsed.settings };
      if (parsed.soundSystemVersion !== 2) {
        mergedSettings.soundVolume = 90;
      }
      return {
        ...fallback,
        soundSystemVersion: 2,
        vials: parsed.vials,
        history: parsed.history,
        alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : fallback.alertHistory,
        settings: mergedSettings,
        sensorMap: parsed.sensorMap && typeof parsed.sensorMap === "object" ? parsed.sensorMap : {},
        alertStates:
          parsed.alertStates && typeof parsed.alertStates === "object"
            ? parsed.alertStates
            : buildInitialAlertStates(parsed.vials, mergedSettings.lowStockThreshold),
        expiryAlertedKeys: Array.isArray(parsed.expiryAlertedKeys)
          ? parsed.expiryAlertedKeys
          : fallback.expiryAlertedKeys,
        acknowledgedAlerts:
          parsed.acknowledgedAlerts && typeof parsed.acknowledgedAlerts === "object"
            ? parsed.acknowledgedAlerts
            : {},
        alertTimestamps:
          parsed.alertTimestamps && typeof parsed.alertTimestamps === "object"
            ? parsed.alertTimestamps
            : fallback.alertTimestamps
      };
    } catch (_) {
      return fallback;
    }
  }

  let state = loadPersistedState();

  function saveState() {
    try {
      const payload = {
        soundSystemVersion: 2,
        vials: state.vials,
        history: state.history,
        alertHistory: state.alertHistory,
        settings: state.settings,
        sensorMap: state.sensorMap,
        alertStates: state.alertStates,
        expiryAlertedKeys: state.expiryAlertedKeys,
        acknowledgedAlerts: state.acknowledgedAlerts,
        alertTimestamps: state.alertTimestamps
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage quota or private mode restrictions gracefully
    }
  }

  const mainContent = document.getElementById("mainContent");
  const topbarPageTitle = document.getElementById("topbarPageTitle");
  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const sidebarCloseBtn = document.getElementById("sidebarCloseBtn");
  const notificationBtn = document.getElementById("notificationBtn");
  const notifPopover = document.getElementById("notifPopover");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalSubtitle = document.getElementById("modalSubtitle");
  const modalBody = document.getElementById("modalBody");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const toastContainer = document.getElementById("toastContainer");

  function nowTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function injectStaticIcons() {
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const name = el.getAttribute("data-icon");
      el.innerHTML = window.iconHtml(name);
    });
  }

  function showToast(message, tone) {
    const toast = document.createElement("div");
    toast.className = "toast";
    if (tone === "danger") {
      toast.style.borderLeftColor = "#EF4444";
    } else if (tone === "warning") {
      toast.style.borderLeftColor = "#F59E0B";
    }
    const iconColor = tone === "danger" ? "#FCA5A5" : tone === "warning" ? "#FCD34D" : "#5EEAD4";
    const iconName = tone === "danger" || tone === "warning" ? "alert" : "check";
    toast.innerHTML = `<span style="color:${iconColor}; display:inline-flex;">${window.iconHtml(iconName)}</span><span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  let activeAlarmNodes = [];

  function stopActiveAlarm() {
    if (!activeAlarmNodes.length) return;
    activeAlarmNodes.forEach(({ osc, gain }) => {
      try {
        if (gain && sharedAudioCtx) {
          gain.gain.cancelScheduledValues(sharedAudioCtx.currentTime);
          gain.gain.setValueAtTime(0.0001, sharedAudioCtx.currentTime);
        }
        if (osc) {
          osc.stop();
        }
      } catch (_) {
        // Ignore oscillators that have already stopped
      }
    });
    activeAlarmNodes = [];
  }

  /**
   * Generates three distinct Web Audio API alert sounds controlled by volume slider:
   * - kind === "out": Loud, urgent 3-pulse electronic emergency siren (rising & falling pitch)
   * - kind === "low": Moderate 2-beep warning tone easily distinguishable from the siren
   * - kind === "critical": Urgent rapid hi-lo klaxon warning tone for critical storage alerts
   */
  function playAlertSound(kind, forcePlay) {
    if (!forcePlay && !state.settings.alertSoundEnabled) return false;
    if (!forcePlay && kind === "low" && state.settings.muteWarningChime) return false;

    const volPct = state.settings.soundVolume != null ? Number(state.settings.soundVolume) : 90;
    if (volPct <= 0) return false;

    try {
      const ctx = getAudioContext();
      if (!ctx) return false;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }

      stopActiveAlarm();

      const volumeFactor = Math.max(0, Math.min(1, volPct / 100));
      const t0 = ctx.currentTime + 0.01;

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(volumeFactor, t0);

      // Dynamics compressor keeps loud emergency sirens sharp and clear without clipping in Edge
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, t0);
      compressor.knee.setValueAtTime(8, t0);
      compressor.ratio.setValueAtTime(8, t0);
      compressor.attack.setValueAtTime(0.002, t0);
      compressor.release.setValueAtTime(0.15, t0);

      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      if (kind === "out") {
        // 1. OUT-OF-STOCK: Loud, urgent 3-pulse emergency electronic siren (rising & falling pitch)
        const pulseOffsets = [0, 0.56, 1.12];
        const pulseDur = 0.46;

        pulseOffsets.forEach((offset) => {
          const start = t0 + offset;
          const mid = start + pulseDur * 0.5;
          const end = start + pulseDur;

          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(3200, start);
          filter.Q.setValueAtTime(2.5, start);

          const pulseGain = ctx.createGain();
          pulseGain.gain.setValueAtTime(0.001, start);
          pulseGain.gain.linearRampToValueAtTime(0.95, start + 0.025);
          pulseGain.gain.setValueAtTime(0.92, end - 0.035);
          pulseGain.gain.exponentialRampToValueAtTime(0.001, end);

          const oscMain = ctx.createOscillator();
          oscMain.type = "sawtooth";
          oscMain.frequency.setValueAtTime(640, start);
          oscMain.frequency.exponentialRampToValueAtTime(1480, mid);
          oscMain.frequency.exponentialRampToValueAtTime(680, end);

          const oscHarmonic = ctx.createOscillator();
          oscHarmonic.type = "square";
          oscHarmonic.frequency.setValueAtTime(320, start);
          oscHarmonic.frequency.exponentialRampToValueAtTime(740, mid);
          oscHarmonic.frequency.exponentialRampToValueAtTime(340, end);

          const harmonicGain = ctx.createGain();
          harmonicGain.gain.setValueAtTime(0.45, start);

          oscMain.connect(filter);
          oscHarmonic.connect(harmonicGain);
          harmonicGain.connect(filter);
          filter.connect(pulseGain);
          pulseGain.connect(masterGain);

          oscMain.start(start);
          oscHarmonic.start(start);
          oscMain.stop(end + 0.02);
          oscHarmonic.stop(end + 0.02);

          activeAlarmNodes.push({ osc: oscMain, gain: pulseGain });
          activeAlarmNodes.push({ osc: oscHarmonic, gain: pulseGain });
        });
      } else if (kind === "critical") {
        // 3. CRITICAL STORAGE ALERT: Distinct rapid hi-lo urgent klaxon (4 alternating bursts)
        const steps = [
          { start: 0, dur: 0.15, freq: 1180 },
          { start: 0.19, dur: 0.15, freq: 840 },
          { start: 0.38, dur: 0.15, freq: 1180 },
          { start: 0.57, dur: 0.22, freq: 840 }
        ];
        steps.forEach((step) => {
          const s = t0 + step.start;
          const e = s + step.dur;

          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(2400, s);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.001, s);
          gain.gain.linearRampToValueAtTime(0.78, s + 0.015);
          gain.gain.setValueAtTime(0.74, e - 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, e);

          const osc = ctx.createOscillator();
          osc.type = "square";
          osc.frequency.setValueAtTime(step.freq, s);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(masterGain);

          osc.start(s);
          osc.stop(e + 0.02);
          activeAlarmNodes.push({ osc, gain });
        });
      } else {
        // 2. LOW-STOCK ALERT: Separate, moderate two-beep warning tone
        const profile = state.settings.soundProfile || "clinical-chime";
        const beeps =
          profile === "soft-pulse"
            ? [{ start: 0, dur: 0.18, freq: 523.25 }]
            : [
                { start: 0, dur: 0.15, freq: profile === "urgent-beep" ? 720 : 640 },
                { start: 0.22, dur: 0.17, freq: profile === "urgent-beep" ? 580 : 520 }
              ];

        beeps.forEach((b) => {
          const s = t0 + b.start;
          const e = s + b.dur;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(b.freq, s);

          gain.gain.setValueAtTime(0.001, s);
          gain.gain.linearRampToValueAtTime(0.42, s + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, e);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(s);
          osc.stop(e + 0.02);
          activeAlarmNodes.push({ osc, gain });
        });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function appendAlertHistory(type, vial, detail, soundPlayed) {
    state.alertHistory.unshift({
      id: `ALR-${3100 + state.alertHistory.length}`,
      type,
      vialId: vial.id,
      vialName: vial.name,
      slot: vial.slot,
      detail,
      timestamp: nowTimestamp(),
      soundPlayed: Boolean(soundPlayed)
    });
    if (state.alertHistory.length > 80) {
      state.alertHistory = state.alertHistory.slice(0, 80);
    }
  }

  /**
   * Evaluates stock & expiry transitions and triggers sound alerts ONLY
   * when a medicine's status changes (never repeatedly for unchanged status).
   */
  function syncAlertsAndSound(allowSound) {
    const threshold = state.settings.lowStockThreshold;
    const ts = nowTimestamp();
    const prevStates = state.alertStates || {};
    const nextStates = {};
    const nextTimes = { ...(state.alertTimestamps || {}) };
    const nextAck = { ...(state.acknowledgedAlerts || {}) };

    let triggerOutVial = null;
    let triggerLowVial = null;

    state.vials.forEach((v) => {
      const prevStatus = prevStates[v.id] || "ok";
      const nextStatus = v.quantity <= 0 ? "out" : v.quantity <= threshold ? "low" : "ok";
      nextStates[v.id] = nextStatus;

      const lowKey = `stock:${v.id}:low`;
      const outKey = `stock:${v.id}:out`;

      if (nextStatus === "ok") {
        delete nextTimes[lowKey];
        delete nextTimes[outKey];
        delete nextAck[lowKey];
        delete nextAck[outKey];
      } else if (nextStatus === "low") {
        delete nextTimes[outKey];
        delete nextAck[outKey];
        if (!nextTimes[lowKey]) nextTimes[lowKey] = ts;

        if (prevStatus !== "low") {
          nextTimes[lowKey] = ts;
          delete nextAck[lowKey];
          const canPlayLow =
            allowSound && state.settings.alertSoundEnabled && !state.settings.muteWarningChime;
          appendAlertHistory(
            "LOW STOCK",
            v,
            `${v.quantity} units remaining (Threshold: ${threshold})`,
            canPlayLow
          );
          triggerLowVial = v;
        }
      } else if (nextStatus === "out") {
        delete nextTimes[lowKey];
        delete nextAck[lowKey];
        if (!nextTimes[outKey]) nextTimes[outKey] = ts;

        if (prevStatus !== "out") {
          nextTimes[outKey] = ts;
          delete nextAck[outKey];
          const canPlayOut = allowSound && state.settings.alertSoundEnabled;
          appendAlertHistory("OUT OF STOCK", v, "0 units remaining", canPlayOut);
          triggerOutVial = v;
        }
      }
    });

    // Clean up deleted vials from state maps
    const validIds = new Set(state.vials.map((v) => v.id));
    Object.keys(nextAck).forEach((k) => {
      const parts = k.split(":");
      if (parts[1] && !validIds.has(parts[1])) {
        delete nextAck[k];
      }
    });

    state.alertStates = nextStates;
    state.alertTimestamps = nextTimes;
    state.acknowledgedAlerts = nextAck;

    // Check newly approaching expiry alerts
    const activeExpiryAlerts = window.VV_PAGES
      .getActiveAlerts(state)
      .filter((a) => a.type === "expiry");
    const knownExpirySet = new Set(state.expiryAlertedKeys || []);
    const nextExpiryKeys = [];

    activeExpiryAlerts.forEach((a) => {
      nextExpiryKeys.push(a.alertKey);
      if (!state.alertTimestamps[a.alertKey]) {
        state.alertTimestamps[a.alertKey] = ts;
      }
      if (!knownExpirySet.has(a.alertKey)) {
        appendAlertHistory(a.label, a.vial, a.message, false);
      }
    });
    state.expiryAlertedKeys = nextExpiryKeys;

    // Prioritize Out-of-Stock sound if both occurred in one action, otherwise play Low-Stock sound
    if (allowSound) {
      if (triggerOutVial) {
        playAlertSound("out", false);
        showToast(`OUT OF STOCK: ${triggerOutVial.name} (${triggerOutVial.slot}) — 0 units remaining`, "danger");
      } else if (triggerLowVial) {
        playAlertSound("low", false);
        showToast(`LOW STOCK: ${triggerLowVial.name} — ${triggerLowVial.quantity} units remaining`, "warning");
      }
    }
  }

  function acknowledgeAlert(alertKey) {
    stopActiveAlarm();
    const active = window.VV_PAGES.getActiveAlerts(state).find((a) => a.alertKey === alertKey);
    state.acknowledgedAlerts[alertKey] = nowTimestamp();
    if (active) {
      appendAlertHistory("ACKNOWLEDGED", active.vial, `${active.label}: ${active.message}`, false);
    }
    saveState();
    showToast("Alert acknowledged");
    renderPage();
  }

  function acknowledgeAllAlerts() {
    stopActiveAlarm();
    const activeList = window.VV_PAGES.getActiveAlerts(state).filter((a) => !a.acknowledged);
    if (activeList.length === 0) return;
    const ts = nowTimestamp();
    activeList.forEach((a) => {
      state.acknowledgedAlerts[a.alertKey] = ts;
    });
    appendAlertHistory(
      "ACKNOWLEDGED",
      activeList[0].vial,
      `Acknowledged ${activeList.length} active alert(s)`,
      false
    );
    saveState();
    showToast(`Acknowledged ${activeList.length} active alert(s)`);
    renderPage();
  }

  function appendHistory(action, vialId, vialName, delta, slot, note) {
    state.history.unshift({
      id: `LOG-${4100 + state.history.length}`,
      action,
      vialId,
      vialName,
      delta,
      slot,
      operator: "Dr. R. Nair",
      timestamp: nowTimestamp(),
      note
    });
  }

  function updateGlobalChrome() {
    const m = window.VV_PAGES.computeMetrics(state);
    const alertTotal = m.unackedAlerts;

    document.getElementById("navVialCount").textContent = m.totalVials;
    const navAlertEl = document.getElementById("navAlertCount");
    navAlertEl.textContent = alertTotal;
    navAlertEl.classList.toggle("zero", alertTotal === 0);

    const topBadge = document.getElementById("topbarAlertBadge");
    topBadge.textContent = alertTotal;
    topBadge.classList.toggle("zero", alertTotal === 0);

    document.getElementById("sidebarSlotUsage").textContent = `${m.occupiedSlots} / ${m.totalSlots}`;
    document.getElementById("sidebarSlotBar").style.width = `${Math.round((m.occupiedSlots / m.totalSlots) * 100)}%`;

    document.getElementById("notifPopoverSub").textContent = `Threshold: \u2264 ${state.settings.lowStockThreshold} units \u00B7 ${m.unackedAlerts} unacknowledged`;
    const listEl = document.getElementById("notifPopoverList");
    const alerts = window.VV_PAGES.getActiveAlerts(state).slice(0, 6);

    if (alerts.length === 0) {
      listEl.innerHTML = `<div style="padding:18px 16px; text-align:center; color:var(--text-muted); font-size:12.5px;">All emergency medicines are stocked and valid.</div>`;
    } else {
      listEl.innerHTML = alerts
        .map((a) => {
          const badgeCls = a.type === "out" ? "badge-out" : a.type === "low" ? "badge-low" : "badge-expiry";
          return `
            <div class="notif-popover-item" data-popover-vial="${escapeHtml(a.vial.id)}">
              <span class="badge ${badgeCls}">${escapeHtml(a.type === "out" ? "Out" : a.type === "low" ? "Low" : "Exp")}</span>
              <div style="min-width:0;">
                <div style="font-weight:600; font-size:12.5px; color:var(--text-primary);">
                  ${escapeHtml(a.vial.name)}
                  ${a.acknowledged ? `<span style="color:var(--success-600); font-size:11px;">(Ack)</span>` : ""}
                </div>
                <div style="font-size:11.5px; color:var(--text-muted);">
                  Slot ${escapeHtml(a.vial.slot)} &middot; ${escapeHtml(a.message)} &middot; ${escapeHtml(a.timestamp)}
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }
  }

  function setPage(pageKey) {
    if (!PAGE_TITLES[pageKey]) return;
    state.currentPage = pageKey;
    topbarPageTitle.textContent = PAGE_TITLES[pageKey];

    document.querySelectorAll(".nav-item[data-page]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-page") === pageKey);
    });

    closeSidebar();
    notifPopover.classList.remove("open");
    notificationBtn.setAttribute("aria-expanded", "false");
    renderPage();
  }

  function renderPage(focusId, cursorPos) {
    const p = state.currentPage;
    if (p === "dashboard") {
      mainContent.innerHTML = window.VV_PAGES.renderDashboard(state);
      const chartEl = document.getElementById("dashboardChartContainer");
      window.renderInventoryOverviewChart(chartEl, state.vials, state.settings.lowStockThreshold);
    } else if (p === "inventory") {
      mainContent.innerHTML = window.VV_PAGES.renderInventory(state);
    } else if (p === "monitoring") {
      mainContent.innerHTML = window.VV_PAGES.renderMonitoring(state);
    } else if (p === "alerts") {
      mainContent.innerHTML = window.VV_PAGES.renderAlerts(state);
    } else if (p === "history") {
      mainContent.innerHTML = window.VV_PAGES.renderHistory(state);
    } else if (p === "settings") {
      mainContent.innerHTML = window.VV_PAGES.renderSettings(state);
    }

    bindPageEvents();
    updateGlobalChrome();

    if (focusId) {
      const target = document.getElementById(focusId);
      if (target) {
        target.focus();
        if (typeof cursorPos === "number" && target.setSelectionRange) {
          target.setSelectionRange(cursorPos, cursorPos);
        }
      }
    }
  }

  function adjustVialQuantity(vialId, delta, customNote) {
    const vial = state.vials.find((v) => v.id === vialId);
    if (!vial) return;
    const prevQty = vial.quantity;
    const nextQty = Math.max(0, prevQty + delta);
    const actualDelta = nextQty - prevQty;
    if (actualDelta === 0) return;

    vial.quantity = nextQty;
    if (nextQty > 0) {
      vial.lastKnownQty = nextQty;
      state.sensorMap[vial.slot] = true;
    } else {
      vial.lastKnownQty = prevQty;
      state.sensorMap[vial.slot] = false;
    }
    vial.updatedAt = nowTimestamp();

    appendHistory(
      actualDelta > 0 ? "Added" : "Removed",
      vial.id,
      vial.name,
      actualDelta > 0 ? `+${actualDelta}` : `${actualDelta}`,
      vial.slot,
      customNote || (actualDelta > 0 ? "Manual restock entry" : "Laboratory bench withdrawal")
    );

    const prevStatus = state.alertStates[vial.id] || "ok";
    const nextStatus =
      nextQty <= 0 ? "out" : nextQty <= state.settings.lowStockThreshold ? "low" : "ok";
    syncAlertsAndSound(true);
    saveState();

    if (prevStatus === nextStatus) {
      showToast(`${vial.name} (${vial.id}) updated to ${vial.quantity} units`);
    }
    renderPage();
  }

  function toggleSimulatedSlot(slotCode, forcedOccupied) {
    const currentStates = window.VV_SENSOR_SERVICE.getSlotSensorStates(state.vials, state.sensorMap);
    const currentOccupied = Boolean(currentStates[slotCode]);
    const nextOccupied = typeof forcedOccupied === "boolean" ? forcedOccupied : !currentOccupied;
    if (nextOccupied === currentOccupied) return;

    const ts = nowTimestamp();
    state.sensorMap[slotCode] = nextOccupied;

    const activeVial = state.vials.find((v) => v.slot === slotCode && v.quantity > 0);
    const depletedVial = state.vials.find((v) => v.slot === slotCode && v.quantity === 0);

    if (!nextOccupied) {
      if (activeVial) {
        if (activeVial.isSimulatedPlaceholder) {
          state.vials = state.vials.filter((v) => v.id !== activeVial.id);
          appendHistory(
            "Sensor Change",
            activeVial.id,
            activeVial.name,
            "Empty",
            slotCode,
            "Simulated IR sensor changed from Occupied to Empty"
          );
        } else {
          activeVial.lastKnownQty = activeVial.quantity;
          activeVial.quantity = 0;
          activeVial.updatedAt = ts;
          appendHistory(
            "Sensor Change",
            activeVial.id,
            activeVial.name,
            "Empty",
            slotCode,
            "Simulated IR sensor detected vial absent (Occupied -> Empty)"
          );
        }
      } else {
        appendHistory(
          "Sensor Change",
          "—",
          `Slot ${slotCode}`,
          "Empty",
          slotCode,
          "Simulated IR sensor switched to Empty"
        );
      }
    } else {
      if (depletedVial) {
        depletedVial.quantity = depletedVial.lastKnownQty > 0 ? depletedVial.lastKnownQty : 1;
        depletedVial.updatedAt = ts;
        appendHistory(
          "Sensor Change",
          depletedVial.id,
          depletedVial.name,
          "Occupied",
          slotCode,
          "Simulated IR sensor detected vial present (Empty -> Occupied)"
        );
      } else if (!activeVial) {
        const simId = `SIM-${slotCode.slice(3)}`;
        const simVial = {
          id: simId,
          name: `Simulated Slot Vial (${slotCode})`,
          batch: "SIM-IR-01",
          category: window.VV_CATEGORIES[0],
          quantity: 10,
          slot: slotCode,
          expiryDate: "2027-08-15",
          isSimulatedPlaceholder: true,
          updatedAt: ts
        };
        state.vials.unshift(simVial);
        appendHistory(
          "Sensor Change",
          simId,
          simVial.name,
          "Occupied",
          slotCode,
          "Simulated IR sensor detected vial present in empty slot"
        );
      }
    }

    syncAlertsAndSound(true);
    saveState();
    showToast(`Simulated IR ${slotCode}: ${nextOccupied ? "Occupied (Vial Present)" : "Empty (Vial Absent)"}`);
    renderPage();
  }

  function openVialFormModal(existingVial) {
    const isEdit = Boolean(existingVial);
    const usedSlots = new Set(
      state.vials
        .filter((v) => v.quantity > 0 && (!isEdit || v.id !== existingVial.id))
        .map((v) => v.slot)
    );
    const existingNums = state.vials.map((v) => {
      const match = /^EMV-(\d+)$/i.exec(v.id);
      return match ? parseInt(match[1], 10) : 1000;
    });
    const nextNum = Math.max(1000, ...existingNums) + 1;
    const allSlotsOccupied = !isEdit && usedSlots.size >= window.VV_RACK_SLOTS.length;
    const defaultId = isEdit ? existingVial.id : `EMV-${nextNum}`;
    const defaultLot = isEdit ? existingVial.batch : `LOT-2026-N${nextNum - 1000}`;
    const defaultExpiry = isEdit && existingVial.expiryDate ? existingVial.expiryDate : "2027-08-15";

    modalTitle.textContent = isEdit ? "Edit Emergency Medicine Vial" : "Add Emergency Medicine Vial";
    modalSubtitle.textContent = isEdit
      ? "Update vial details, stock quantity, expiry date, or assigned storage slot."
      : "Register an emergency medicine vial and assign an available storage slot.";

    modalBody.innerHTML = `
      <form id="vialForm">
        <div class="modal-form-grid">
          <div class="form-group">
            <label class="form-label" for="vialFormId">Vial ID</label>
            <input type="text" id="vialFormId" class="input-control" value="${escapeHtml(defaultId)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="vialFormLot">Lot / Batch Code</label>
            <input type="text" id="vialFormLot" class="input-control" value="${escapeHtml(defaultLot)}" required />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="vialFormName">Medicine Name</label>
          <input
            type="text"
            id="vialFormName"
            class="input-control"
            placeholder="e.g., Epinephrine (Adrenaline)"
            value="${isEdit ? escapeHtml(existingVial.name) : ""}"
            required
          />
        </div>

        <div class="modal-form-grid">
          <div class="form-group">
            <label class="form-label" for="vialFormCategory">Category</label>
            <select id="vialFormCategory" class="select-control">
              ${window.VV_CATEGORIES.map(
                (c) => `<option value="${escapeHtml(c)}" ${isEdit && existingVial.category === c ? "selected" : ""}>${escapeHtml(c)}</option>`
              ).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="vialFormQty">Available Quantity</label>
            <input
              type="number"
              id="vialFormQty"
              class="input-control"
              min="0"
              max="500"
              value="${isEdit ? existingVial.quantity : 12}"
              required
            />
          </div>
        </div>

        <div class="modal-form-grid">
          <div class="form-group">
            <label class="form-label" for="vialFormSlot">Storage Slot</label>
            <select id="vialFormSlot" class="select-control">
              ${window.VV_RACK_SLOTS.map((s) => {
                const occupiedByOther = usedSlots.has(s);
                const selected = isEdit ? existingVial.slot === s : !occupiedByOther && s === window.VV_RACK_SLOTS.find((slot) => !usedSlots.has(slot));
                return `<option value="${s}" ${selected ? "selected" : ""} ${occupiedByOther ? "disabled" : ""}>${s} ${occupiedByOther ? "(Occupied)" : "(Available)"}</option>`;
              }).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="vialFormExpiry">Expiry Date</label>
            <input type="date" id="vialFormExpiry" class="input-control" value="${escapeHtml(defaultExpiry)}" required />
          </div>
        </div>

        <div id="vialFormError" class="form-error" style="${allSlotsOccupied ? "display:block;" : "display:none;"}">${allSlotsOccupied ? "All 24 storage slots in Rack R1 are currently occupied. Empty or delete an existing slot before adding a new vial." : ""}</div>

        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="cancelModalBtn">Cancel</button>
          <button type="submit" class="btn btn-primary" ${allSlotsOccupied ? "disabled" : ""}>${isEdit ? "Save Changes" : "Save Vial to Rack"}</button>
        </div>
      </form>
    `;

    modalBackdrop.classList.add("open");
    modalBackdrop.setAttribute("aria-hidden", "false");
    document.getElementById("vialFormName").focus();

    document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
    document.getElementById("vialForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("vialFormError");
      const id = document.getElementById("vialFormId").value.trim();
      const batch = document.getElementById("vialFormLot").value.trim() || "LOT-2026-NEW";
      const name = document.getElementById("vialFormName").value.trim();
      const category = document.getElementById("vialFormCategory").value;
      const quantity = Math.max(0, parseInt(document.getElementById("vialFormQty").value, 10) || 0);
      const slot = document.getElementById("vialFormSlot").value;
      const expiryDate = document.getElementById("vialFormExpiry").value;
      const ts = nowTimestamp();

      if (!id || !name) {
        errBox.textContent = "Vial ID and Medicine Name are required.";
        errBox.style.display = "block";
        return;
      }

      const duplicate = state.vials.find(
        (v) => v.id.toLowerCase() === id.toLowerCase() && (!isEdit || v.id !== existingVial.id)
      );
      if (duplicate) {
        errBox.textContent = `Vial ID "${id}" already exists. Please use a unique Vial ID.`;
        errBox.style.display = "block";
        return;
      }

      if (isEdit) {
        const oldId = existingVial.id;
        const oldQty = existingVial.quantity;
        const oldSlot = existingVial.slot;
        existingVial.id = id;
        existingVial.name = name;
        existingVial.batch = batch;
        existingVial.category = category;
        existingVial.quantity = quantity;
        existingVial.slot = slot;
        existingVial.expiryDate = expiryDate;
        existingVial.isSimulatedPlaceholder = false;
        existingVial.updatedAt = ts;

        if (oldId !== id && state.alertStates && state.alertStates[oldId]) {
          state.alertStates[id] = state.alertStates[oldId];
          delete state.alertStates[oldId];
        }

        if (oldSlot !== slot) {
          state.sensorMap[oldSlot] = false;
        }
        state.sensorMap[slot] = quantity > 0;
        if (quantity > 0) existingVial.lastKnownQty = quantity;

        const diff = quantity - oldQty;
        const actionLabel = diff >= 0 ? "Added" : "Removed";
        const deltaStr = diff === 0 ? "Edited" : diff > 0 ? `+${diff}` : `${diff}`;
        appendHistory(
          diff === 0 ? "Added" : actionLabel,
          id,
          name,
          deltaStr,
          slot,
          `Record updated (${batch})`
        );

        syncAlertsAndSound(true);
        saveState();
        closeModal();
        showToast(`Updated ${name} (${id})`);
        renderPage();
      } else {
        state.vials.unshift({
          id,
          name,
          batch,
          category,
          quantity,
          slot,
          expiryDate,
          lastKnownQty: quantity > 0 ? quantity : 1,
          updatedAt: ts
        });
        state.sensorMap[slot] = quantity > 0;

        appendHistory("Added", id, name, `+${quantity}`, slot, `New emergency medicine vial registered (${batch})`);
        syncAlertsAndSound(true);
        saveState();
        closeModal();
        showToast(`Added ${name} (${id}) to ${slot}`);
        renderPage();
      }
    });
  }

  function openDeleteVialModal(vialId) {
    const vial = state.vials.find((v) => v.id === vialId);
    if (!vial) return;

    modalTitle.textContent = "Delete Vial Record";
    modalSubtitle.textContent = "Remove this emergency medicine vial from Global Diagnostic Laboratory inventory.";
    modalBody.innerHTML = `
      <p style="margin:0 0 14px; color:var(--text-secondary);">
        Are you sure you want to delete <strong>${escapeHtml(vial.name)}</strong> (<span class="code-chip">${escapeHtml(vial.id)}</span>) from slot <span class="code-chip">${escapeHtml(vial.slot)}</span>?
      </p>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="cancelModalBtn">Cancel</button>
        <button type="button" class="btn btn-danger-soft" id="confirmDeleteBtn">Delete Vial</button>
      </div>
    `;

    modalBackdrop.classList.add("open");
    modalBackdrop.setAttribute("aria-hidden", "false");

    document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
    document.getElementById("confirmDeleteBtn").addEventListener("click", () => {
      state.vials = state.vials.filter((v) => v.id !== vial.id);
      state.sensorMap[vial.slot] = false;
      delete state.alertStates[vial.id];
      appendHistory(
        "Removed",
        vial.id,
        vial.name,
        `-${vial.quantity}`,
        vial.slot,
        "Vial record deleted from inventory"
      );
      syncAlertsAndSound(false);
      saveState();
      closeModal();
      showToast(`Deleted ${vial.name} (${vial.id})`);
      renderPage();
    });
  }

  function openResetConfirmModal() {
    modalTitle.textContent = "Reset Saved Prototype Data";
    modalSubtitle.textContent = "Restore initial emergency medicine sample records and clear local storage edits.";
    modalBody.innerHTML = `
      <p style="margin:0 0 14px; color:var(--text-secondary);">
        This will restore the default Global Diagnostic Laboratory sample dataset (including Epinephrine (Adrenaline), Atropine, and Hydrocortisone) and reset custom thresholds.
      </p>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="cancelModalBtn">Cancel</button>
        <button type="button" class="btn btn-danger-soft" id="confirmResetBtn">Reset Data</button>
      </div>
    `;
    modalBackdrop.classList.add("open");
    modalBackdrop.setAttribute("aria-hidden", "false");

    document.getElementById("cancelModalBtn").addEventListener("click", closeModal);
    document.getElementById("confirmResetBtn").addEventListener("click", () => {
      const currentPage = state.currentPage;
      window.localStorage.removeItem(STORAGE_KEY);
      state = buildDefaultState();
      state.currentPage = currentPage;
      saveState();
      closeModal();
      showToast("Prototype data restored to initial sample state");
      renderPage();
    });
  }

  function closeModal() {
    modalBackdrop.classList.remove("open");
    modalBackdrop.setAttribute("aria-hidden", "true");
  }

  function bindPageEvents() {
    mainContent.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => setPage(btn.getAttribute("data-nav")));
    });

    const dashAdd = document.getElementById("dashAddVialBtn");
    const invAdd = document.getElementById("invAddVialBtn");
    if (dashAdd) dashAdd.addEventListener("click", () => openVialFormModal(null));
    if (invAdd) invAdd.addEventListener("click", () => openVialFormModal(null));

    const invSearch = document.getElementById("invSearchInput");
    if (invSearch) {
      invSearch.addEventListener("input", (e) => {
        state.filters.inventory.search = e.target.value;
        renderPage("invSearchInput", e.target.selectionStart);
      });
    }
    const invCat = document.getElementById("invCategorySelect");
    if (invCat) {
      invCat.addEventListener("change", (e) => {
        state.filters.inventory.category = e.target.value;
        renderPage();
      });
    }
    const invStatus = document.getElementById("invStatusSelect");
    if (invStatus) {
      invStatus.addEventListener("change", (e) => {
        state.filters.inventory.status = e.target.value;
        renderPage();
      });
    }

    mainContent.querySelectorAll("[data-adjust-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        const id = btn.getAttribute("data-adjust-id");
        const delta = parseInt(btn.getAttribute("data-delta"), 10);
        adjustVialQuantity(id, delta);
      });
    });

    mainContent.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-edit-id");
        const vial = state.vials.find((v) => v.id === id);
        if (vial) openVialFormModal(vial);
      });
    });

    mainContent.querySelectorAll("[data-delete-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openDeleteVialModal(btn.getAttribute("data-delete-id"));
      });
    });

    mainContent.querySelectorAll("[data-slot-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.monitoringSlot = btn.getAttribute("data-slot-filter");
        renderPage();
      });
    });

    mainContent.querySelectorAll("[data-select-slot]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-toggle-ir]")) return;
        state.selectedSlot = el.getAttribute("data-select-slot");
        renderPage();
      });
    });

    mainContent.querySelectorAll("[data-toggle-ir]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        unlockAudio();
        const slot = btn.getAttribute("data-toggle-ir");
        state.selectedSlot = slot;
        toggleSimulatedSlot(slot);
      });
    });

    const resetIrBtn = document.getElementById("resetIrSimBtn");
    if (resetIrBtn) {
      resetIrBtn.addEventListener("click", () => {
        state.sensorMap = {};
        saveState();
        showToast("Simulated IR channels synced with current vial inventory");
        renderPage();
      });
    }

    mainContent.querySelectorAll("[data-alert-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.alerts = btn.getAttribute("data-alert-filter");
        renderPage();
      });
    });

    mainContent.querySelectorAll("[data-ack-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        acknowledgeAlert(btn.getAttribute("data-ack-key"));
      });
    });

    const ackAllBtn = document.getElementById("ackAllAlertsBtn");
    if (ackAllBtn) {
      ackAllBtn.addEventListener("click", acknowledgeAllAlerts);
    }

    mainContent.querySelectorAll("[data-restock-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        unlockAudio();
        const id = btn.getAttribute("data-restock-id");
        adjustVialQuantity(id, 10, "Quick restock from Alerts queue");
      });
    });

    mainContent.querySelectorAll("[data-locate-vial]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filters.inventory.search = btn.getAttribute("data-locate-vial");
        state.filters.inventory.category = "all";
        state.filters.inventory.status = "all";
        setPage("inventory");
      });
    });

    const histSearch = document.getElementById("histSearchInput");
    if (histSearch) {
      histSearch.addEventListener("input", (e) => {
        state.filters.history.search = e.target.value;
        renderPage("histSearchInput", e.target.selectionStart);
      });
    }
    const histAction = document.getElementById("histActionSelect");
    if (histAction) {
      histAction.addEventListener("change", (e) => {
        state.filters.history.action = e.target.value;
        renderPage();
      });
    }

    const lowRange = document.getElementById("lowThresholdRange");
    if (lowRange) {
      lowRange.addEventListener("input", (e) => {
        const val = parseInt(e.target.value, 10);
        state.settings.lowStockThreshold = val;
        if (state.settings.criticalThreshold >= val) {
          state.settings.criticalThreshold = Math.max(1, val - 1);
        }
        const badge = document.getElementById("lowThresholdVal");
        if (badge) badge.textContent = `${val} units`;
        syncAlertsAndSound(false);
        updateGlobalChrome();
      });
      lowRange.addEventListener("change", () => {
        syncAlertsAndSound(true);
        saveState();
        showToast(`Low-stock threshold updated to ${state.settings.lowStockThreshold} units`);
        renderPage();
      });
    }
    const critInput = document.getElementById("criticalThresholdInput");
    if (critInput) {
      critInput.addEventListener("change", (e) => {
        const val = Math.max(1, Math.min(state.settings.lowStockThreshold - 1, parseInt(e.target.value, 10) || 1));
        state.settings.criticalThreshold = val;
        saveState();
        showToast(`Urgent reorder floor saved (${val} units)`);
        renderPage();
      });
    }
    const expiryInput = document.getElementById("expiryWarningDaysInput");
    if (expiryInput) {
      expiryInput.addEventListener("change", (e) => {
        const val = Math.max(7, Math.min(180, parseInt(e.target.value, 10) || 30));
        state.settings.expiryWarningDays = val;
        syncAlertsAndSound(false);
        saveState();
        showToast(`Expiry warning window saved (${val} days)`);
        renderPage();
      });
    }
    const soundToggle = document.getElementById("alertSoundToggle");
    if (soundToggle) {
      soundToggle.addEventListener("change", (e) => {
        state.settings.alertSoundEnabled = e.target.checked;
        if (e.target.checked) {
          unlockAudio();
        } else {
          stopActiveAlarm();
        }
        saveState();
        showToast(`Alert sounds ${e.target.checked ? "enabled" : "disabled"}`);
        renderPage();
      });
    }
    const enableBtn = document.getElementById("enableSoundBtn");
    if (enableBtn) {
      enableBtn.addEventListener("click", () => {
        unlockAudio();
        state.settings.alertSoundEnabled = true;
        saveState();
        playAlertSound("low", true);
        showToast("Alert sounds enabled and browser audio unlocked");
        renderPage();
      });
    }
    const disableBtn = document.getElementById("disableSoundBtn");
    if (disableBtn) {
      disableBtn.addEventListener("click", () => {
        stopActiveAlarm();
        state.settings.alertSoundEnabled = false;
        saveState();
        showToast("Alert sounds disabled");
        renderPage();
      });
    }
    const muteToggle = document.getElementById("muteWarningToggle");
    if (muteToggle) {
      muteToggle.addEventListener("change", (e) => {
        state.settings.muteWarningChime = e.target.checked;
        saveState();
        showToast(`Low-stock warning chime ${e.target.checked ? "muted" : "active"}`);
      });
    }
    const profileSelect = document.getElementById("soundProfileSelect");
    if (profileSelect) {
      profileSelect.addEventListener("change", (e) => {
        unlockAudio();
        state.settings.soundProfile = e.target.value;
        saveState();
        playAlertSound("low", false);
      });
    }
    const volRange = document.getElementById("soundVolumeRange");
    if (volRange) {
      volRange.addEventListener("input", (e) => {
        state.settings.soundVolume = parseInt(e.target.value, 10);
        const badge = document.getElementById("soundVolumeVal");
        if (badge) badge.textContent = `${state.settings.soundVolume}%`;
      });
      volRange.addEventListener("change", () => {
        saveState();
      });
    }
    const testSoundBtn = document.getElementById("testAlertSoundBtn");
    if (testSoundBtn) {
      testSoundBtn.addEventListener("click", () => {
        unlockAudio();
        if (!state.settings.alertSoundEnabled) {
          showToast("Enable alert sounds first to preview chime");
          return;
        }
        playAlertSound("low", true);
        showToast("Testing Low-Stock moderate warning beep");
      });
    }
    const testOutBtn = document.getElementById("testOutSoundBtn");
    if (testOutBtn) {
      testOutBtn.addEventListener("click", () => {
        unlockAudio();
        if (!state.settings.alertSoundEnabled) {
          showToast("Enable alert sounds first to preview emergency siren");
          return;
        }
        playAlertSound("out", true);
        showToast("Testing Out-of-Stock 3-pulse emergency siren");
      });
    }
    const testCriticalBtn = document.getElementById("testCriticalSoundBtn");
    if (testCriticalBtn) {
      testCriticalBtn.addEventListener("click", () => {
        unlockAudio();
        if (!state.settings.alertSoundEnabled) {
          showToast("Enable alert sounds first to preview critical storage tone");
          return;
        }
        playAlertSound("critical", true);
        showToast("Testing Critical Storage urgent warning tone");
      });
    }
    const stopAlarmBtn = document.getElementById("stopAlarmBtn");
    if (stopAlarmBtn) {
      stopAlarmBtn.addEventListener("click", () => {
        stopActiveAlarm();
        showToast("Active alert sound stopped");
      });
    }
    const resetDemoBtn = document.getElementById("resetDemoDataBtn");
    if (resetDemoBtn) {
      resetDemoBtn.addEventListener("click", openResetConfirmModal);
    }
  }

  function openSidebar() {
    sidebar.classList.add("open");
    sidebarBackdrop.classList.add("open");
  }

  function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.remove("open");
  }

  function init() {
    injectStaticIcons();

    // Unlock browser AudioContext on first user interaction anywhere in the app
    document.addEventListener("pointerdown", unlockAudio, { once: true });

    document.querySelectorAll(".nav-item[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => setPage(btn.getAttribute("data-page")));
    });

    mobileMenuBtn.addEventListener("click", openSidebar);
    sidebarCloseBtn.addEventListener("click", closeSidebar);
    sidebarBackdrop.addEventListener("click", closeSidebar);

    notificationBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !notifPopover.classList.contains("open");
      notifPopover.classList.toggle("open", willOpen);
      notificationBtn.setAttribute("aria-expanded", String(willOpen));
    });

    document.getElementById("viewAllAlertsBtn").addEventListener("click", () => {
      setPage("alerts");
    });

    notifPopover.addEventListener("click", (e) => {
      const item = e.target.closest("[data-popover-vial]");
      if (item) {
        setPage("alerts");
      }
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest("#notificationWrapper")) {
        notifPopover.classList.remove("open");
        notificationBtn.setAttribute("aria-expanded", "false");
      }
    });

    modalCloseBtn.addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeSidebar();
      }
    });

    syncAlertsAndSound(false);
    renderPage();
  }

  /* Public API for future ESP32 Firebase / REST Hardware Integration */
  window.VV_APP = {
    playAlertSound: function (kind, forcePlay) {
      unlockAudio();
      return playAlertSound(kind, forcePlay);
    },
    stopActiveAlarm: stopActiveAlarm,
    applyHardwareSensorSnapshot: function (rawEsp32Payload) {
      const normalized = window.VV_SENSOR_SERVICE.normalizeHardwarePayload(rawEsp32Payload);
      Object.keys(normalized).forEach((slotCode) => {
        toggleSimulatedSlot(slotCode, normalized[slotCode]);
      });
    }
  };

  document.addEventListener("DOMContentLoaded", init);
})();
