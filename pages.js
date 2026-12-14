/* Page Renderers for VAILVAULT Pro (All 6 Pages) */

window.VV_PAGES = (function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getDaysUntilExpiry(expiryDateStr) {
    if (!expiryDateStr) return null;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const expDate = new Date(`${expiryDateStr}T00:00:00`);
    if (Number.isNaN(expDate.getTime())) return null;
    return Math.ceil((expDate.getTime() - todayStart.getTime()) / 86400000);
  }

  function getActiveAlerts(state) {
    const threshold = state.settings.lowStockThreshold;
    const expiryDays = state.settings.expiryWarningDays != null ? state.settings.expiryWarningDays : 30;
    const ackMap = state.acknowledgedAlerts || {};
    const timeMap = state.alertTimestamps || {};
    const alerts = [];

    state.vials.forEach((v) => {
      if (v.quantity <= 0) {
        const key = `stock:${v.id}:out`;
        alerts.push({
          alertKey: key,
          type: "out",
          label: "OUT OF STOCK",
          vial: v,
          message: `0 units remaining (Slot ${v.slot})`,
          timestamp: timeMap[key] || timeMap[v.id] || v.updatedAt,
          acknowledged: Boolean(ackMap[key]),
          priority: 1
        });
      } else if (v.quantity <= threshold) {
        const key = `stock:${v.id}:low`;
        alerts.push({
          alertKey: key,
          type: "low",
          label: "LOW STOCK",
          vial: v,
          message: `${v.quantity} units remaining (Threshold: ${threshold})`,
          timestamp: timeMap[key] || timeMap[v.id] || v.updatedAt,
          acknowledged: Boolean(ackMap[key]),
          priority: 2
        });
      }

      const daysLeft = getDaysUntilExpiry(v.expiryDate);
      if (daysLeft !== null && daysLeft <= expiryDays) {
        const key = `expiry:${v.id}:${v.expiryDate}`;
        const expired = daysLeft < 0;
        alerts.push({
          alertKey: key,
          type: "expiry",
          label: expired ? "EXPIRED" : "EXPIRING SOON",
          vial: v,
          message: expired
            ? `Expired on ${v.expiryDate}`
            : `Expires ${v.expiryDate} (${daysLeft} day${daysLeft === 1 ? "" : "s"} left)`,
          timestamp: timeMap[key] || v.updatedAt,
          acknowledged: Boolean(ackMap[key]),
          priority: 3
        });
      }
    });

    return alerts.sort((a, b) => a.priority - b.priority || a.vial.quantity - b.vial.quantity);
  }

  function getStatusMeta(vial, threshold) {
    if (vial.quantity <= 0) {
      return { key: "out", label: "Out of Stock", badgeClass: "badge-out", color: "#DC2626" };
    }
    if (vial.quantity <= threshold) {
      return { key: "low", label: "Low Stock", badgeClass: "badge-low", color: "#D97706" };
    }
    return { key: "available", label: "Available", badgeClass: "badge-available", color: "#059669" };
  }

  function computeMetrics(state) {
    const threshold = state.settings.lowStockThreshold;
    const totalSlots = window.VV_RACK_SLOTS.length;
    const occupiedSlotSet = new Set(
      state.vials.filter((v) => v.quantity > 0).map((v) => v.slot)
    );
    const occupiedSlots = occupiedSlotSet.size;
    const emptySlots = totalSlots - occupiedSlots;

    let totalUnits = 0;
    let availableUnits = 0;
    let availableCount = 0;
    let lowCount = 0;
    let outCount = 0;

    state.vials.forEach((v) => {
      totalUnits += v.quantity;
      if (v.quantity <= 0) {
        outCount += 1;
      } else if (v.quantity <= threshold) {
        lowCount += 1;
        availableUnits += v.quantity;
      } else {
        availableCount += 1;
        availableUnits += v.quantity;
      }
    });

    const activeAlerts = getActiveAlerts(state);
    const expiringCount = activeAlerts.filter((a) => a.type === "expiry").length;
    const unackedAlerts = activeAlerts.filter((a) => !a.acknowledged).length;

    return {
      totalVials: state.vials.length,
      totalUnits,
      availableCount,
      availableUnits,
      occupiedSlots,
      emptySlots,
      totalSlots,
      lowCount,
      outCount,
      expiringCount,
      unackedAlerts,
      occupiedSlotSet
    };
  }

  /* 1. DASHBOARD */
  function renderDashboard(state) {
    const m = computeMetrics(state);
    const threshold = state.settings.lowStockThreshold;
    const recentLogs = state.history.slice(0, 6);
    const activeAlerts = getActiveAlerts(state);
    const featuredMedicines = state.vials.slice(0, 6);

    const kpiCards = [
      {
        label: "Total Vials",
        value: m.totalVials,
        meta: `${m.totalUnits} total units registered`,
        icon: "vials",
        tone: "blue"
      },
      {
        label: "Available Vials",
        value: m.availableCount,
        meta: `${m.availableUnits} units ready in rack`,
        icon: "check",
        tone: "teal"
      },
      {
        label: "Occupied Slots",
        value: m.occupiedSlots,
        meta: `${Math.round((m.occupiedSlots / m.totalSlots) * 100)}% of ${m.totalSlots} rack slots`,
        icon: "box",
        tone: "navy"
      },
      {
        label: "Empty Slots",
        value: m.emptySlots,
        meta: `Available for assignment`,
        icon: "emptySlot",
        tone: "slate"
      },
      {
        label: "Low-Stock Items",
        value: m.lowCount,
        meta: `At or below ${threshold} units`,
        icon: "alert",
        tone: "amber"
      },
      {
        label: "Out-of-Stock Items",
        value: m.outCount,
        meta: `Requires replenishment`,
        icon: "alert",
        tone: "red"
      }
    ];

    return `
      <div class="page-header">
        <div>
          <div class="lab-eyebrow">
            <span class="lab-eyebrow-dot"></span>
            <span>Global Diagnostic Laboratory</span>
          </div>
          <h1 class="page-title">Global Diagnostic Laboratory — Emergency Medicine Inventory</h1>
          <p class="page-subtitle">Smart IoT-Based Emergency Medicine Vial Inventory Management System &middot; Simulated UI Overview</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-secondary" data-nav="monitoring">
            ${window.iconHtml("radar")}
            <span>Live Slot Monitor</span>
          </button>
          <button class="btn btn-primary" id="dashAddVialBtn">
            ${window.iconHtml("plus")}
            <span>Add Vial</span>
          </button>
        </div>
      </div>

      <section class="kpi-grid" aria-label="Inventory Summary Metrics">
        ${kpiCards
          .map(
            (card) => `
          <article class="kpi-card">
            <div class="kpi-top">
              <span class="kpi-label">${card.label}</span>
              <span class="kpi-icon ${card.tone}">${window.iconHtml(card.icon)}</span>
            </div>
            <div class="kpi-value">${card.value}</div>
            <div class="kpi-meta">${card.meta}</div>
          </article>
        `
          )
          .join("")}
      </section>

      <section class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Emergency Medicine Overview by Category</h2>
              <p class="card-subtitle">Unit distribution across emergency medicine categories vs. low-stock threshold (${threshold} units)</p>
            </div>
            <button class="text-link-btn" data-nav="inventory">Emergency Medicine Inventory &rarr;</button>
          </div>
          <div class="card-body">
            <div class="chart-container" id="dashboardChartContainer"></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Recent Inventory Activity &amp; Stock History</h2>
              <p class="card-subtitle">Latest emergency medicine vial additions and removals</p>
            </div>
            <button class="text-link-btn" data-nav="history">Full History &rarr;</button>
          </div>
          <div class="card-body">
            <div class="activity-list">
              ${recentLogs
                .map((item) => {
                  const isAdd = item.action === "Added";
                  const isSensor = item.action === "Sensor Change";
                  const iconClass = isSensor ? "sensor" : isAdd ? "add" : "remove";
                  const iconName = isSensor ? "radar" : isAdd ? "arrowDownLeft" : "arrowUpRight";
                  return `
                    <div class="activity-item">
                      <span class="activity-icon ${iconClass}">
                        ${window.iconHtml(iconName)}
                      </span>
                      <div class="activity-content">
                        <div class="activity-title">
                          ${escapeHtml(item.vialName)}
                          <span class="code-chip" style="margin-left:6px;">${escapeHtml(item.delta)}</span>
                        </div>
                        <div class="activity-desc">
                          ${escapeHtml(item.action)} &middot; Slot ${escapeHtml(item.slot)} &middot; ${escapeHtml(item.operator)}
                        </div>
                      </div>
                      <span class="activity-time">${escapeHtml(item.timestamp)}</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>
      </section>

      <section class="dashboard-secondary-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Emergency Medicine Inventory</h2>
              <p class="card-subtitle">Key emergency vials tracked at Global Diagnostic Laboratory</p>
            </div>
            <button class="text-link-btn" data-nav="inventory">View All (${state.vials.length}) &rarr;</button>
          </div>
          <div class="table-scroll">
            <table class="data-table compact-table">
              <thead>
                <tr>
                  <th>Vial ID</th>
                  <th>Medicine Name</th>
                  <th>Available Qty</th>
                  <th>Storage Slot</th>
                  <th>Stock Status</th>
                </tr>
              </thead>
              <tbody>
                ${featuredMedicines
                  .map((v) => {
                    const st = getStatusMeta(v, threshold);
                    return `
                      <tr>
                        <td><span class="code-chip">${escapeHtml(v.id)}</span></td>
                        <td><strong>${escapeHtml(v.name)}</strong></td>
                        <td style="font-variant-numeric:tabular-nums;"><strong>${v.quantity}</strong> units</td>
                        <td><span class="code-chip">${escapeHtml(v.slot)}</span></td>
                        <td>
                          <span class="badge ${st.badgeClass}">
                            <span class="badge-dot"></span>
                            ${st.label}
                          </span>
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Notifications &amp; Active Alerts</h2>
              <p class="card-subtitle">${m.unackedAlerts} unacknowledged &middot; ${activeAlerts.length} total active alerts</p>
            </div>
            <button class="text-link-btn" data-nav="alerts">All Alerts &amp; History &rarr;</button>
          </div>
          <div class="card-body">
            ${
              activeAlerts.length === 0
                ? `<div class="empty-state" style="padding:20px 10px;">
                    <h4>No active notifications</h4>
                    <p>All emergency medicines are stocked and within valid expiry range.</p>
                  </div>`
                : `<div class="activity-list">
                    ${activeAlerts
                      .slice(0, 5)
                      .map((a) => {
                        const badgeCls =
                          a.type === "out" ? "badge-out" : a.type === "low" ? "badge-low" : "badge-expiry";
                        return `
                          <div class="activity-item">
                            <span class="activity-icon alert">
                              ${window.iconHtml("alert")}
                            </span>
                            <div class="activity-content">
                              <div class="activity-title">
                                ${escapeHtml(a.vial.name)}
                                <span class="badge ${badgeCls}" style="margin-left:6px;">
                                  ${escapeHtml(a.label)}
                                </span>
                                ${
                                  a.acknowledged
                                    ? `<span class="badge badge-ack" style="margin-left:4px;">Ack</span>`
                                    : ""
                                }
                              </div>
                              <div class="activity-desc">
                                Qty: <strong>${a.vial.quantity}</strong> &middot; Slot ${escapeHtml(a.vial.slot)} &middot; ${escapeHtml(a.message)} &middot; ${escapeHtml(a.timestamp)}
                              </div>
                            </div>
                            <div class="row-actions">
                              ${
                                !a.acknowledged
                                  ? `<button class="btn btn-sm btn-secondary" data-ack-key="${escapeHtml(a.alertKey)}">Acknowledge</button>`
                                  : ""
                              }
                              ${
                                a.type !== "expiry"
                                  ? `<button class="btn btn-sm btn-teal-soft" data-restock-id="${escapeHtml(a.vial.id)}">Restock</button>`
                                  : ""
                              }
                            </div>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>`
            }
          </div>
        </div>
      </section>
    `;
  }

  /* 2. EMERGENCY MEDICINE INVENTORY */
  function renderInventory(state) {
    const threshold = state.settings.lowStockThreshold;
    const { search, category, status } = state.filters.inventory;

    const filtered = state.vials.filter((v) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        v.id.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q) ||
        v.slot.toLowerCase().includes(q) ||
        v.batch.toLowerCase().includes(q);
      const matchesCat = category === "all" || v.category === category;
      const st = getStatusMeta(v, threshold).key;
      const matchesStatus = status === "all" || st === status;
      return matchesSearch && matchesCat && matchesStatus;
    });

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Emergency Medicine Inventory</h1>
          <p class="page-subtitle">Manage registered emergency medicine vials, storage slot assignments, and stock status at Global Diagnostic Laboratory.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-primary" id="invAddVialBtn">
            ${window.iconHtml("plus")}
            <span>Add Vial</span>
          </button>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="search-box">
              ${window.iconHtml("search")}
              <input
                type="search"
                id="invSearchInput"
                class="input-control"
                placeholder="Search by Vial ID, medicine name, lot, or slot..."
                value="${escapeHtml(search)}"
              />
            </div>

            <select id="invCategorySelect" class="select-control" aria-label="Filter by category">
              <option value="all" ${category === "all" ? "selected" : ""}>All Categories</option>
              ${window.VV_CATEGORIES.map(
                (cat) => `<option value="${escapeHtml(cat)}" ${category === cat ? "selected" : ""}>${escapeHtml(cat)}</option>`
              ).join("")}
            </select>

            <select id="invStatusSelect" class="select-control" aria-label="Filter by stock status">
              <option value="all" ${status === "all" ? "selected" : ""}>All Statuses</option>
              <option value="available" ${status === "available" ? "selected" : ""}>Available</option>
              <option value="low" ${status === "low" ? "selected" : ""}>Low Stock</option>
              <option value="out" ${status === "out" ? "selected" : ""}>Out of Stock</option>
            </select>
          </div>

          <span class="card-subtitle">Showing <strong>${filtered.length}</strong> of ${state.vials.length} vials</span>
        </div>

        <div class="table-scroll">
          ${
            filtered.length === 0
              ? `<div class="empty-state">
                  <h4>No matching emergency medicine vials found</h4>
                  <p>Try clearing your search query or adjusting the category filter.</p>
                </div>`
              : `<table class="data-table">
                  <thead>
                    <tr>
                      <th>Vial ID</th>
                      <th>Medicine Name</th>
                      <th>Category</th>
                      <th>Available Quantity</th>
                      <th>Storage Slot</th>
                      <th>Stock Status</th>
                      <th>Quick Adjust</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((v) => {
                        const st = getStatusMeta(v, threshold);
                        const pct = Math.min(100, Math.round((v.quantity / 24) * 100));
                        return `
                          <tr>
                            <td><span class="code-chip">${escapeHtml(v.id)}</span></td>
                            <td>
                              <div class="vial-name-cell">
                                <span class="vial-name-main">${escapeHtml(v.name)}</span>
                                <span class="vial-name-sub">${escapeHtml(v.batch)}${v.expiryDate ? ` &middot; Exp: ${escapeHtml(v.expiryDate)}` : ""}</span>
                              </div>
                            </td>
                            <td>${escapeHtml(v.category)}</td>
                            <td>
                              <div class="qty-cell">
                                <strong>${v.quantity}</strong>
                                <div class="qty-bar" title="${v.quantity} units">
                                  <div class="qty-bar-fill" style="width:${pct}%; background:${st.color};"></div>
                                </div>
                              </div>
                            </td>
                            <td><span class="code-chip">${escapeHtml(v.slot)}</span></td>
                            <td>
                              <span class="badge ${st.badgeClass}">
                                <span class="badge-dot"></span>
                                ${st.label}
                              </span>
                            </td>
                            <td>
                              <div class="row-actions">
                                <button class="mini-step-btn" data-adjust-id="${escapeHtml(v.id)}" data-delta="-1" ${v.quantity <= 0 ? "disabled" : ""} title="Remove 1 unit">-</button>
                                <button class="mini-step-btn" data-adjust-id="${escapeHtml(v.id)}" data-delta="1" title="Add 1 unit">+</button>
                                <button class="mini-step-btn" data-edit-id="${escapeHtml(v.id)}" title="Edit vial">${window.iconHtml("edit")}</button>
                                <button class="mini-step-btn danger" data-delete-id="${escapeHtml(v.id)}" title="Delete vial">${window.iconHtml("trash")}</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </div>
    `;
  }

  /* 3. LIVE MONITORING + IR SENSOR SECTION */
  function renderMonitoring(state) {
    const slotFilter = state.filters.monitoringSlot;
    const selectedSlot = state.selectedSlot;
    const sensorStates = window.VV_SENSOR_SERVICE.getSlotSensorStates(state.vials, state.sensorMap);
    const sensorMeta = window.VV_SENSOR_SERVICE.getStatusMeta();

    const slotRecords = window.VV_RACK_SLOTS.map((slotCode) => {
      const vial = state.vials.find((v) => v.slot === slotCode && v.quantity > 0);
      const depletedAssigned = !vial ? state.vials.find((v) => v.slot === slotCode && v.quantity === 0) : null;
      const effectiveOccupied = Boolean(sensorStates[slotCode]);

      return {
        slotCode,
        vial,
        depletedAssigned,
        occupied: effectiveOccupied
      };
    });

    const filteredSlots = slotRecords.filter((s) => {
      if (slotFilter === "occupied") return s.occupied;
      if (slotFilter === "empty") return !s.occupied;
      return true;
    });

    const occupiedCount = slotRecords.filter((s) => s.occupied).length;
    const emptyCount = slotRecords.length - occupiedCount;
    const activeRecord = slotRecords.find((s) => s.slotCode === selectedSlot) || slotRecords[0];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Live Slot &amp; IR Sensor Monitoring</h1>
          <p class="page-subtitle">Visual smart rack slot map and optical infrared (IR) vial presence detection array.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-secondary" id="resetIrSimBtn">
            ${window.iconHtml("refresh")}
            <span>Sync IR With Inventory</span>
          </button>
        </div>
      </div>

      <div class="preview-notice-banner">
        <div class="preview-notice-left">
          <span class="preview-notice-icon">${window.iconHtml("info")}</span>
          <div class="preview-notice-text">
            <strong>Simulated IR Sensor Readings — ESP32 Hardware Not Connected</strong>
            <span>IR sensor telemetry is simulated until actual ESP32 hardware is connected. Occupied = vial present; Empty = vial absent.</span>
          </div>
        </div>
        <span class="badge badge-occupied">${escapeHtml(sensorMeta.label)}</span>
      </div>

      <div class="monitoring-layout">
        <!-- Left: Visual Storage Slots Grid -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Smart Storage Rack R1 (${occupiedCount} Occupied / ${emptyCount} Empty)</h2>
              <p class="card-subtitle">Individual slot cards with physical presence indicators</p>
            </div>
            <div class="slot-filter-pills">
              <button class="filter-pill ${slotFilter === "all" ? "active" : ""}" data-slot-filter="all">All (${slotRecords.length})</button>
              <button class="filter-pill ${slotFilter === "occupied" ? "active" : ""}" data-slot-filter="occupied">Occupied (${occupiedCount})</button>
              <button class="filter-pill ${slotFilter === "empty" ? "active" : ""}" data-slot-filter="empty">Empty (${emptyCount})</button>
            </div>
          </div>
          <div class="card-body">
            <div class="slots-grid">
              ${filteredSlots
                .map((s) => {
                  const isSelected = activeRecord && activeRecord.slotCode === s.slotCode;
                  return `
                    <div
                      class="slot-card ${s.occupied ? "occupied" : "empty"} ${isSelected ? "selected" : ""}"
                      data-select-slot="${s.slotCode}"
                      role="button"
                      tabindex="0"
                    >
                      <div class="slot-card-top">
                        <span class="slot-code">${s.slotCode}</span>
                        <span class="badge ${s.occupied ? "badge-occupied" : "badge-empty"}">
                          <span class="badge-dot"></span>
                          ${s.occupied ? "Occupied" : "Empty"}
                        </span>
                      </div>
                      <div class="slot-vial-name" title="${s.vial ? escapeHtml(s.vial.name) : "Vial absent"}">
                        ${s.vial ? escapeHtml(s.vial.name) : s.occupied ? "Simulated Vial Present" : "Empty (Vial Absent)"}
                      </div>
                      <div class="slot-vial-meta">
                        <span>${s.vial ? escapeHtml(s.vial.id) : s.depletedAssigned ? `${escapeHtml(s.depletedAssigned.id)} (0 qty)` : "Unassigned"}</span>
                        <strong>${s.vial ? `${s.vial.quantity} units` : "—"}</strong>
                      </div>
                      <button
                        type="button"
                        class="slot-sim-btn"
                        data-toggle-ir="${s.slotCode}"
                        title="Switch simulated IR sensor between Occupied and Empty"
                      >
                        ${s.occupied ? "Simulate Empty" : "Simulate Occupied"}
                      </button>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>

        <!-- Right: IR Sensor Monitoring Section -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">IR Sensor Monitoring</h2>
              <p class="card-subtitle">Simulated optical IR readings until ESP32 hardware connects</p>
            </div>
            <span class="badge badge-empty">Simulated</span>
          </div>
          <div class="card-body">
            <div class="ir-summary-strip">
              <div class="ir-stat-box">
                <span>IR Beam Interrupted</span>
                <strong>${occupiedCount} Channels</strong>
              </div>
              <div class="ir-stat-box">
                <span>IR Beam Clear</span>
                <strong>${emptyCount} Channels</strong>
              </div>
            </div>

            ${
              activeRecord
                ? `<div class="ir-stat-box" style="margin-bottom:14px; background:#f0f9ff; border-color:#bae6fd;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div>
                        <span style="color:#0369a1;">Selected Channel: ${activeRecord.slotCode}</span>
                        <strong style="font-size:14px; display:block; margin-top:2px;">
                          ${activeRecord.occupied ? "Occupied — Vial Present (Simulated)" : "Empty — Vial Absent (Simulated)"}
                        </strong>
                      </div>
                      <button class="btn btn-sm btn-secondary" data-toggle-ir="${activeRecord.slotCode}">
                        Toggle IR Test
                      </button>
                    </div>
                  </div>`
                : ""
            }

            <div class="ir-beam-list">
              ${slotRecords
                .map(
                  (s) => `
                <div class="ir-beam-row" data-select-slot="${s.slotCode}" style="cursor:pointer;">
                  <div class="ir-beam-left">
                    <span class="ir-led ${s.occupied ? "triggered" : "clear"}"></span>
                    <span class="code-chip">${s.slotCode}</span>
                    <span class="ir-beam-state ${s.occupied ? "triggered" : "clear"}">
                      ${s.occupied ? "Occupied · Vial Present" : "Empty · Vial Absent"}
                    </span>
                  </div>
                  <div class="ir-row-actions">
                    <button type="button" class="ir-mini-toggle" data-toggle-ir="${s.slotCode}">
                      ${s.occupied ? "Set Empty" : "Set Occupied"}
                    </button>
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* 4. ALERTS & NOTIFICATIONS */
  function renderAlerts(state) {
    const threshold = state.settings.lowStockThreshold;
    const expiryDays = state.settings.expiryWarningDays != null ? state.settings.expiryWarningDays : 30;
    const filter = state.filters.alerts;
    const allAlerts = getActiveAlerts(state);

    const outCount = allAlerts.filter((a) => a.type === "out").length;
    const lowCount = allAlerts.filter((a) => a.type === "low").length;
    const expiryCount = allAlerts.filter((a) => a.type === "expiry").length;
    const alertHistory = state.alertHistory || [];

    const visibleAlerts = allAlerts.filter((a) => filter === "all" || a.type === filter);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Alerts &amp; Notifications</h1>
          <p class="page-subtitle">Active low-stock (&le; ${threshold} units), out-of-stock, and expiry (&le; ${expiryDays} days) alerts with persistent alert history.</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-secondary" id="ackAllAlertsBtn" ${allAlerts.every((a) => a.acknowledged) ? "disabled" : ""}>
            ${window.iconHtml("check")}
            <span>Acknowledge All</span>
          </button>
          <button class="btn btn-secondary" data-nav="settings">
            ${window.iconHtml("settings")}
            <span>Sound &amp; Thresholds</span>
          </button>
        </div>
      </div>

      <section class="alert-summary-row">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Active Alerts</span>
            <span class="kpi-icon blue">${window.iconHtml("bell")}</span>
          </div>
          <div class="kpi-value">${allAlerts.length}</div>
          <div class="kpi-meta">${allAlerts.filter((a) => !a.acknowledged).length} unacknowledged</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Out-of-Stock (Critical)</span>
            <span class="kpi-icon red">${window.iconHtml("alert")}</span>
          </div>
          <div class="kpi-value">${outCount}</div>
          <div class="kpi-meta">0 units remaining in rack</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Low-Stock (Warning)</span>
            <span class="kpi-icon amber">${window.iconHtml("alert")}</span>
          </div>
          <div class="kpi-value">${lowCount}</div>
          <div class="kpi-meta">1 to ${threshold} units remaining</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Expiring Soon</span>
            <span class="kpi-icon navy">${window.iconHtml("history")}</span>
          </div>
          <div class="kpi-value">${expiryCount}</div>
          <div class="kpi-meta">Within ${expiryDays} days of expiry</div>
        </div>
      </section>

      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Active Alert Queue</h2>
            <p class="card-subtitle">Acknowledge alerts, restock low/empty vials, or inspect medicine details</p>
          </div>
          <div class="slot-filter-pills">
            <button class="filter-pill ${filter === "all" ? "active" : ""}" data-alert-filter="all">All (${allAlerts.length})</button>
            <button class="filter-pill ${filter === "out" ? "active" : ""}" data-alert-filter="out">Out of Stock (${outCount})</button>
            <button class="filter-pill ${filter === "low" ? "active" : ""}" data-alert-filter="low">Low Stock (${lowCount})</button>
            <button class="filter-pill ${filter === "expiry" ? "active" : ""}" data-alert-filter="expiry">Expiring Soon (${expiryCount})</button>
          </div>
        </div>

        <div class="card-body">
          ${
            visibleAlerts.length === 0
              ? `<div class="empty-state">
                  <h4>No alerts match this filter</h4>
                  <p>All monitored emergency medicines in this category are in good standing.</p>
                </div>`
              : `<div class="alert-list">
                  ${visibleAlerts
                    .map((a) => {
                      const cardTone = a.type === "out" ? "critical" : a.type === "low" ? "warning" : "expiry";
                      const badgeCls = a.type === "out" ? "badge-out" : a.type === "low" ? "badge-low" : "badge-expiry";
                      return `
                        <div class="alert-card ${cardTone} ${a.acknowledged ? "acknowledged" : ""}">
                          <div class="alert-card-left">
                            <span class="alert-icon-circle ${cardTone}">
                              ${window.iconHtml("alert")}
                            </span>
                            <div>
                              <div class="alert-card-title">
                                <span>${escapeHtml(a.vial.name)}</span>
                                <span class="code-chip">${escapeHtml(a.vial.id)}</span>
                                <span class="badge ${badgeCls}">${escapeHtml(a.label)}</span>
                                ${
                                  a.acknowledged
                                    ? `<span class="badge badge-ack">Acknowledged</span>`
                                    : ""
                                }
                              </div>
                              <p class="alert-card-desc">
                                Slot: <strong>${escapeHtml(a.vial.slot)}</strong> &middot;
                                Qty: <strong>${a.vial.quantity}</strong> &middot;
                                ${escapeHtml(a.message)} &middot;
                                Alerted: <strong>${escapeHtml(a.timestamp)}</strong>
                              </p>
                            </div>
                          </div>
                          <div class="alert-card-actions">
                            ${
                              !a.acknowledged
                                ? `<button class="btn btn-sm btn-secondary" data-ack-key="${escapeHtml(a.alertKey)}">
                                    ${window.iconHtml("check")}
                                    <span>Acknowledge</span>
                                  </button>`
                                : ""
                            }
                            ${
                              a.type !== "expiry"
                                ? `<button class="btn btn-sm btn-teal-soft" data-restock-id="${escapeHtml(a.vial.id)}">
                                    ${window.iconHtml("plus")}
                                    <span>Restock +10</span>
                                  </button>`
                                : ""
                            }
                            <button class="btn btn-sm btn-secondary" data-locate-vial="${escapeHtml(a.vial.id)}">
                              View in Inventory
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join("")}
                </div>`
          }
        </div>
      </div>

      <!-- Persistent Alert History -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Alert History</h2>
            <p class="card-subtitle">Chronological log of triggered stock, expiry, and acknowledged alerts</p>
          </div>
          <span class="card-subtitle">${alertHistory.length} recorded events</span>
        </div>
        <div class="table-scroll">
          ${
            alertHistory.length === 0
              ? `<div class="empty-state">
                  <h4>No alert history recorded yet</h4>
                  <p>Triggered stock and expiry alerts will appear here automatically.</p>
                </div>`
              : `<table class="data-table">
                  <thead>
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>Alert Type</th>
                      <th>Vial ID</th>
                      <th>Medicine Name</th>
                      <th>Storage Slot</th>
                      <th>Details</th>
                      <th>Sound Alert</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${alertHistory
                      .slice(0, 25)
                      .map((item) => {
                        const t = item.type;
                        const cls =
                          t === "OUT OF STOCK"
                            ? "badge-out"
                            : t === "LOW STOCK"
                              ? "badge-low"
                              : t === "ACKNOWLEDGED"
                                ? "badge-ack"
                                : "badge-expiry";
                        return `
                          <tr>
                            <td style="font-variant-numeric:tabular-nums; white-space:nowrap;">${escapeHtml(item.timestamp)}</td>
                            <td><span class="badge ${cls}">${escapeHtml(item.type)}</span></td>
                            <td><span class="code-chip">${escapeHtml(item.vialId)}</span></td>
                            <td><strong>${escapeHtml(item.vialName)}</strong></td>
                            <td><span class="code-chip">${escapeHtml(item.slot)}</span></td>
                            <td>${escapeHtml(item.detail)}</td>
                            <td>
                              <span class="badge ${item.soundPlayed ? "badge-occupied" : "badge-empty"}">
                                ${item.soundPlayed ? "Played" : "Visual"}
                              </span>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </div>
    `;
  }

  /* 5. INVENTORY HISTORY */
  function renderHistory(state) {
    const { search, action } = state.filters.history;
    const filtered = state.history.filter((entry) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        entry.vialId.toLowerCase().includes(q) ||
        entry.vialName.toLowerCase().includes(q) ||
        entry.slot.toLowerCase().includes(q) ||
        entry.operator.toLowerCase().includes(q);
      const matchesAction =
        action === "all" ||
        (action === "sensor" ? entry.action === "Sensor Change" : entry.action.toLowerCase() === action);
      return matchesSearch && matchesAction;
    });

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Inventory History</h1>
          <p class="page-subtitle">Chronological audit log of laboratory vial additions and removals with date and time.</p>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="search-box">
              ${window.iconHtml("search")}
              <input
                type="search"
                id="histSearchInput"
                class="input-control"
                placeholder="Search by Vial ID, name, slot, or operator..."
                value="${escapeHtml(search)}"
              />
            </div>

            <select id="histActionSelect" class="select-control" aria-label="Filter by movement type">
              <option value="all" ${action === "all" ? "selected" : ""}>All Movements</option>
              <option value="added" ${action === "added" ? "selected" : ""}>Additions Only</option>
              <option value="removed" ${action === "removed" ? "selected" : ""}>Removals Only</option>
              <option value="sensor" ${action === "sensor" ? "selected" : ""}>IR Sensor Changes</option>
            </select>
          </div>
          <span class="card-subtitle">Showing <strong>${filtered.length}</strong> log entries</span>
        </div>

        <div class="table-scroll">
          ${
            filtered.length === 0
              ? `<div class="empty-state">
                  <h4>No matching history records</h4>
                  <p>Adjust your search or movement filter to view entries.</p>
                </div>`
              : `<table class="data-table">
                  <thead>
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>Action</th>
                      <th>Vial ID</th>
                      <th>Medicine Name</th>
                      <th>Qty Change</th>
                      <th>Storage Slot</th>
                      <th>Operator / Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((entry) => {
                        const isAdded = entry.action === "Added";
                        const isSensor = entry.action === "Sensor Change";
                        const badgeClass = isSensor ? "badge-sensor" : isAdded ? "badge-added" : "badge-removed";
                        return `
                          <tr>
                            <td style="font-variant-numeric:tabular-nums; white-space:nowrap;">${escapeHtml(entry.timestamp)}</td>
                            <td>
                              <span class="badge ${badgeClass}">
                                ${escapeHtml(entry.action)}
                              </span>
                            </td>
                            <td><span class="code-chip">${escapeHtml(entry.vialId)}</span></td>
                            <td><strong>${escapeHtml(entry.vialName)}</strong></td>
                            <td><span class="code-chip">${escapeHtml(entry.delta)}</span></td>
                            <td><span class="code-chip">${escapeHtml(entry.slot)}</span></td>
                            <td>
                              <div class="vial-name-cell">
                                <span class="vial-name-main">${escapeHtml(entry.operator)}</span>
                                <span class="vial-name-sub">${escapeHtml(entry.note)}</span>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")}
                  </tbody>
                </table>`
          }
        </div>
      </div>
    `;
  }

  /* 6. SETTINGS */
  function renderSettings(state) {
    const s = state.settings;
    const expiryDays = s.expiryWarningDays != null ? s.expiryWarningDays : 30;
    const affectedLow = state.vials.filter((v) => v.quantity > 0 && v.quantity <= s.lowStockThreshold).length;
    const affectedOut = state.vials.filter((v) => v.quantity <= 0).length;
    const affectedExpiry = getActiveAlerts(state).filter((a) => a.type === "expiry").length;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">System Settings</h1>
          <p class="page-subtitle">Configure inventory stock thresholds, expiry warning window, and browser alert sound preferences.</p>
        </div>
      </div>

      <div class="settings-grid">
        <!-- Stock & Expiry Thresholds -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Stock &amp; Expiry Threshold Configuration</h2>
              <p class="card-subtitle">Controls when vials trigger Low-Stock and Expiry alerts</p>
            </div>
          </div>
          <div class="card-body">
            <div class="form-group">
              <label class="form-label" for="lowThresholdRange">Low-Stock Alert Threshold (Units)</label>
              <div class="range-row">
                <input
                  type="range"
                  id="lowThresholdRange"
                  min="2"
                  max="15"
                  value="${s.lowStockThreshold}"
                />
                <span class="range-value-badge" id="lowThresholdVal">${s.lowStockThreshold} units</span>
              </div>
              <span class="form-help">Vials at or below this quantity trigger Low-Stock warnings and chimes.</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="criticalThresholdInput">Urgent Reorder Floor (Units)</label>
              <input
                type="number"
                id="criticalThresholdInput"
                class="input-control"
                min="1"
                max="${Math.max(1, s.lowStockThreshold - 1)}"
                value="${s.criticalThreshold}"
              />
              <span class="form-help">Recommended minimum safety buffer before depletion (0 = Out of Stock).</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="expiryWarningDaysInput">Expiry Warning Window (Days)</label>
              <input
                type="number"
                id="expiryWarningDaysInput"
                class="input-control"
                min="7"
                max="180"
                value="${expiryDays}"
              />
              <span class="form-help">Medicines expiring within this many days trigger Expiry Alerts.</span>
            </div>

            <div class="ir-stat-box" style="margin-top:16px;">
              <span>Current Threshold Impact</span>
              <strong style="font-size:14px; display:block; margin-top:4px;">
                ${affectedLow} Low-Stock &middot; ${affectedOut} Out-of-Stock &middot; ${affectedExpiry} Expiring Soon
              </strong>
            </div>
          </div>
        </div>

        <!-- Alert Sound Preferences -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Alert Sound Preferences</h2>
              <p class="card-subtitle">Enable/disable browser audio and test distinct Low-Stock &amp; Out-of-Stock tones</p>
            </div>
            <span class="badge ${s.alertSoundEnabled ? "badge-available" : "badge-empty"}" id="settingsAudioStatusBadge">
              ${s.alertSoundEnabled ? "Sound Enabled" : "Sound Disabled"}
            </span>
          </div>
          <div class="card-body">
            <div class="toggle-row">
              <div>
                <div class="form-label">Enable Alert Sounds</div>
                <div class="form-help">Play automatic audio alerts on Low-Stock and Out-of-Stock transitions</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="alertSoundToggle" ${s.alertSoundEnabled ? "checked" : ""} />
                <span class="slider"></span>
              </label>
            </div>

            <div class="toggle-row">
              <div>
                <div class="form-label">Mute Low-Stock Warning Chime</div>
                <div class="form-help">Only play audio for critical Out-of-Stock alerts</div>
              </div>
              <label class="switch">
                <input type="checkbox" id="muteWarningToggle" ${s.muteWarningChime ? "checked" : ""} />
                <span class="slider"></span>
              </label>
            </div>

            <div class="form-group" style="margin-top:16px;">
              <label class="form-label" for="soundProfileSelect">Alert Tone Profile</label>
              <select id="soundProfileSelect" class="select-control">
                <option value="clinical-chime" ${s.soundProfile === "clinical-chime" ? "selected" : ""}>Clinical Dual Chime (Default)</option>
                <option value="soft-pulse" ${s.soundProfile === "soft-pulse" ? "selected" : ""}>Soft Lab Pulse</option>
                <option value="urgent-beep" ${s.soundProfile === "urgent-beep" ? "selected" : ""}>Urgent High-Pitch Beep</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="soundVolumeRange">Alert Volume</label>
              <div class="range-row">
                <input
                  type="range"
                  id="soundVolumeRange"
                  min="0"
                  max="100"
                  value="${s.soundVolume}"
                />
                <span class="range-value-badge" id="soundVolumeVal">${s.soundVolume}%</span>
              </div>
            </div>

            <div class="sound-btn-group">
              <button class="btn btn-sm btn-teal-soft" id="enableSoundBtn">Enable Sound</button>
              <button class="btn btn-sm btn-secondary" id="disableSoundBtn">Disable Sound</button>
              <button class="btn btn-sm btn-secondary" id="testAlertSoundBtn">
                ${window.iconHtml("volume")}
                <span>Test Low-Stock Sound</span>
              </button>
              <button class="btn btn-sm btn-danger-soft" id="testOutSoundBtn">
                ${window.iconHtml("volume")}
                <span>Test Out-of-Stock Siren</span>
              </button>
              <button class="btn btn-sm btn-secondary" id="testCriticalSoundBtn">
                ${window.iconHtml("volume")}
                <span>Test Critical Storage Alert</span>
              </button>
              <button class="btn btn-sm btn-secondary" id="stopAlarmBtn">Stop Alarm</button>
            </div>
          </div>
        </div>

        <!-- Hardware & System Stage Card (Full Width) -->
        <div class="card" style="grid-column: 1 / -1;">
          <div class="card-header">
            <div>
              <h2 class="card-title">Platform Stage &amp; ESP32 Hardware Status</h2>
              <p class="card-subtitle">Global Diagnostic Laboratory — Smart IoT-Based Emergency Medicine Vial Inventory</p>
            </div>
            <span class="badge badge-empty">ESP32 Not Connected</span>
          </div>
          <div class="card-body">
            <p style="margin:0 0 14px; color:var(--text-secondary); font-size:13.5px;">
              IR sensor readings and storage slot states are currently <strong>simulated</strong> via the <code>VV_SENSOR_SERVICE</code> adapter until actual <strong>ESP32 hardware</strong> (Firebase or REST/WebSocket API) is connected. Occupied indicates a vial is present; Empty indicates a vial is absent. Prototype changes are saved automatically in browser local storage.
            </p>
            <div style="display:flex; justify-content:flex-end;">
              <button class="btn btn-sm btn-danger-soft" id="resetDemoDataBtn">
                ${window.iconHtml("refresh")}
                <span>Reset Saved Prototype Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  return {
    computeMetrics,
    getActiveAlerts,
    getStatusMeta,
    renderDashboard,
    renderInventory,
    renderMonitoring,
    renderAlerts,
    renderHistory,
    renderSettings
  };
})();
