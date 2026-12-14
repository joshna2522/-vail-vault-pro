/* Clean Offline SVG Charts for VAILVAULT Pro Dashboard */

window.renderInventoryOverviewChart = function (containerEl, vials, threshold) {
  if (!containerEl) return;

  const categories = window.VV_CATEGORIES;
  const rows = categories.map((cat) => {
    const items = vials.filter((v) => v.category === cat);
    let availableUnits = 0;
    let lowUnits = 0;
    let outCount = 0;

    items.forEach((item) => {
      if (item.quantity === 0) {
        outCount += 1;
      } else if (item.quantity <= threshold) {
        lowUnits += item.quantity;
      } else {
        availableUnits += item.quantity;
      }
    });

    return {
      category: cat,
      availableUnits,
      lowUnits,
      outCount,
      totalUnits: availableUnits + lowUnits,
      itemCount: items.length
    };
  });

  const maxTotal = Math.max(10, ...rows.map((r) => r.totalUnits));
  const width = 620;
  const rowHeight = 40;
  const topPad = 14;
  const leftPad = 152;
  const rightPad = 76;
  const barMaxWidth = width - leftPad - rightPad;
  const height = topPad + rows.length * rowHeight + 16;

  const barsSvg = rows
    .map((r, idx) => {
      const y = topPad + idx * rowHeight;
      const availW = (r.availableUnits / maxTotal) * barMaxWidth;
      const lowW = (r.lowUnits / maxTotal) * barMaxWidth;
      const barY = y + 9;
      const barH = 18;

      const labelText = r.category;
      const valueText = `${r.totalUnits} units (${r.itemCount})`;

      return `
        <g class="chart-row" data-category="${labelText}">
          <text x="${leftPad - 12}" y="${barY + 13}" text-anchor="end" font-size="12" font-weight="600" fill="#334155">${labelText}</text>
          <rect x="${leftPad}" y="${barY}" width="${barMaxWidth}" height="${barH}" rx="6" fill="#F1F5F9" />
          ${
            availW > 0
              ? `<rect x="${leftPad}" y="${barY}" width="${availW.toFixed(1)}" height="${barH}" rx="6" fill="url(#barTealBlue)" />`
              : ""
          }
          ${
            lowW > 0
              ? `<rect x="${(leftPad + availW).toFixed(1)}" y="${barY}" width="${Math.max(lowW, 5).toFixed(1)}" height="${barH}" rx="4" fill="#F59E0B" />`
              : ""
          }
          <text x="${leftPad + barMaxWidth + 10}" y="${barY + 13}" font-size="11.5" font-weight="600" fill="#475569">${valueText}</text>
        </g>
      `;
    })
    .join("");

  containerEl.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="Inventory overview chart by category">
      <defs>
        <linearGradient id="barTealBlue" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#0284C7" />
          <stop offset="100%" stop-color="#0D9488" />
        </linearGradient>
      </defs>
      ${barsSvg}
    </svg>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-swatch" style="background: linear-gradient(90deg,#0284C7,#0D9488)"></span>Optimal Stock Units</span>
      <span class="legend-item"><span class="legend-swatch" style="background: #F59E0B"></span>Low-Stock Units (&le; ${threshold})</span>
      <span class="legend-item"><span class="legend-swatch" style="background: #E2E8F0"></span>Remaining Rack Scale</span>
    </div>
  `;
};
