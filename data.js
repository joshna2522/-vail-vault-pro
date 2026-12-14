/* Realistic Sample Emergency Medicine Vial Data & Smart Rack Topology (Global Diagnostic Laboratory) */

window.VV_CATEGORIES = [
  "Cardiac & Resuscitation",
  "Anaphylaxis & Allergy",
  "Steroids & Anti-inflammatory",
  "Antidotes & Reversal",
  "Airway & Sedation",
  "Electrolytes & Fluids"
];

/* 24-Slot Smart Laboratory Rack (4 Rows x 6 Columns) */
window.VV_RACK_SLOTS = [
  "R1-A01", "R1-A02", "R1-A03", "R1-A04", "R1-A05", "R1-A06",
  "R1-B01", "R1-B02", "R1-B03", "R1-B04", "R1-B05", "R1-B06",
  "R1-C01", "R1-C02", "R1-C03", "R1-C04", "R1-C05", "R1-C06",
  "R1-D01", "R1-D02", "R1-D03", "R1-D04", "R1-D05", "R1-D06"
];

window.VV_INITIAL_STATE = {
  settings: {
    lowStockThreshold: 6,
    criticalThreshold: 2,
    expiryWarningDays: 30,
    alertSoundEnabled: true,
    soundProfile: "clinical-chime",
    soundVolume: 90,
    muteWarningChime: false
  },
  vials: [
    {
      id: "EMV-1001",
      name: "Epinephrine (Adrenaline)",
      batch: "LOT-2026-EA01",
      category: "Anaphylaxis & Allergy",
      quantity: 18,
      slot: "R1-A01",
      expiryDate: "2027-08-15",
      updatedAt: "2026-12-08 19:15"
    },
    {
      id: "EMV-1002",
      name: "Atropine",
      batch: "LOT-2026-AT04",
      category: "Cardiac & Resuscitation",
      quantity: 14,
      slot: "R1-A02",
      expiryDate: "2027-10-20",
      updatedAt: "2026-12-08 18:30"
    },
    {
      id: "EMV-1003",
      name: "Hydrocortisone",
      batch: "LOT-2026-HC09",
      category: "Steroids & Anti-inflammatory",
      quantity: 4,
      slot: "R1-A03",
      expiryDate: "2027-05-10",
      updatedAt: "2026-12-08 17:45"
    },
    {
      id: "EMV-1004",
      name: "Amiodarone Hydrochloride",
      batch: "LOT-2026-AM12",
      category: "Cardiac & Resuscitation",
      quantity: 16,
      slot: "R1-A04",
      expiryDate: "2027-11-30",
      updatedAt: "2026-12-08 16:50"
    },
    {
      id: "EMV-1005",
      name: "Naloxone Hydrochloride",
      batch: "LOT-2026-NX03",
      category: "Antidotes & Reversal",
      quantity: 3,
      slot: "R1-A05",
      expiryDate: "2027-04-18",
      updatedAt: "2026-12-08 15:20"
    },
    {
      id: "EMV-1006",
      name: "Adenosine",
      batch: "LOT-2026-AD21",
      category: "Cardiac & Resuscitation",
      quantity: 12,
      slot: "R1-B01",
      expiryDate: "2026-12-20",
      updatedAt: "2026-12-08 14:10"
    },
    {
      id: "EMV-1007",
      name: "Diphenhydramine",
      batch: "LOT-2026-DP07",
      category: "Anaphylaxis & Allergy",
      quantity: 15,
      slot: "R1-B02",
      expiryDate: "2027-09-12",
      updatedAt: "2026-12-08 13:35"
    },
    {
      id: "EMV-1008",
      name: "Dexamethasone",
      batch: "LOT-2026-DX02",
      category: "Steroids & Anti-inflammatory",
      quantity: 5,
      slot: "R1-B03",
      expiryDate: "2027-07-01",
      updatedAt: "2026-12-08 12:50"
    },
    {
      id: "EMV-1009",
      name: "Flumazenil",
      batch: "LOT-2026-FL19",
      category: "Antidotes & Reversal",
      quantity: 9,
      slot: "R1-B04",
      expiryDate: "2026-12-28",
      updatedAt: "2026-12-08 11:40"
    },
    {
      id: "EMV-1010",
      name: "Sodium Bicarbonate",
      batch: "LOT-2026-SB44",
      category: "Electrolytes & Fluids",
      quantity: 22,
      slot: "R1-B05",
      expiryDate: "2028-02-14",
      updatedAt: "2026-12-08 11:05"
    },
    {
      id: "EMV-1011",
      name: "Midazolam",
      batch: "LOT-2026-MZ11",
      category: "Airway & Sedation",
      quantity: 11,
      slot: "R1-C01",
      expiryDate: "2027-01-04",
      updatedAt: "2026-12-08 10:25"
    },
    {
      id: "EMV-1012",
      name: "Calcium Gluconate",
      batch: "LOT-2026-CG05",
      category: "Electrolytes & Fluids",
      quantity: 13,
      slot: "R1-C02",
      expiryDate: "2027-12-01",
      updatedAt: "2026-12-08 09:45"
    },
    {
      id: "EMV-1013",
      name: "Glucagon",
      batch: "LOT-2026-GL08",
      category: "Antidotes & Reversal",
      quantity: 0,
      slot: "R1-C03",
      expiryDate: "2027-03-22",
      updatedAt: "2026-12-08 09:10"
    },
    {
      id: "EMV-1014",
      name: "Magnesium Sulfate",
      batch: "LOT-2026-MG34",
      category: "Electrolytes & Fluids",
      quantity: 17,
      slot: "R1-C04",
      expiryDate: "2028-01-19",
      updatedAt: "2026-12-07 18:15"
    },
    {
      id: "EMV-1015",
      name: "Lidocaine Hydrochloride",
      batch: "LOT-2026-LD18",
      category: "Cardiac & Resuscitation",
      quantity: 10,
      slot: "R1-D01",
      expiryDate: "2027-06-30",
      updatedAt: "2026-12-07 16:40"
    },
    {
      id: "EMV-1016",
      name: "Etomidate",
      batch: "LOT-2026-ET52",
      category: "Airway & Sedation",
      quantity: 4,
      slot: "R1-D02",
      expiryDate: "2027-09-05",
      updatedAt: "2026-12-07 15:20"
    },
    {
      id: "EMV-1017",
      name: "Diazepam",
      batch: "LOT-2026-DZ03",
      category: "Airway & Sedation",
      quantity: 0,
      slot: "R1-D03",
      expiryDate: "2027-04-11",
      updatedAt: "2026-12-07 14:05"
    },
    {
      id: "EMV-1018",
      name: "Methylprednisolone",
      batch: "LOT-2026-MP16",
      category: "Steroids & Anti-inflammatory",
      quantity: 12,
      slot: "R1-D04",
      expiryDate: "2027-08-29",
      updatedAt: "2026-12-07 11:30"
    }
  ],
  history: [
    {
      id: "LOG-4092",
      action: "Added",
      vialId: "EMV-1001",
      vialName: "Epinephrine (Adrenaline)",
      delta: "+6",
      slot: "R1-A01",
      operator: "Dr. R. Nair",
      timestamp: "2026-12-08 19:15",
      note: "Emergency tray replenishment"
    },
    {
      id: "LOG-4091",
      action: "Removed",
      vialId: "EMV-1003",
      vialName: "Hydrocortisone",
      delta: "-2",
      slot: "R1-A03",
      operator: "M. Chen",
      timestamp: "2026-12-08 17:45",
      note: "Emergency bay stock transfer"
    },
    {
      id: "LOG-4090",
      action: "Removed",
      vialId: "EMV-1005",
      vialName: "Naloxone Hydrochloride",
      delta: "-3",
      slot: "R1-A05",
      operator: "S. Patel",
      timestamp: "2026-12-08 15:20",
      note: "Emergency kit restock withdrawal"
    },
    {
      id: "LOG-4089",
      action: "Added",
      vialId: "EMV-1002",
      vialName: "Atropine",
      delta: "+8",
      slot: "R1-A02",
      operator: "Dr. R. Nair",
      timestamp: "2026-12-08 14:10",
      note: "Scheduled supply intake"
    },
    {
      id: "LOG-4088",
      action: "Removed",
      vialId: "EMV-1013",
      vialName: "Glucagon",
      delta: "-2",
      slot: "R1-C03",
      operator: "A. Gomez",
      timestamp: "2026-12-08 09:10",
      note: "Final vials withdrawn; slot empty"
    },
    {
      id: "LOG-4087",
      action: "Removed",
      vialId: "EMV-1017",
      vialName: "Diazepam",
      delta: "-4",
      slot: "R1-D03",
      operator: "M. Chen",
      timestamp: "2026-12-07 14:05",
      note: "Slot depleted during audit"
    },
    {
      id: "LOG-4086",
      action: "Added",
      vialId: "EMV-1010",
      vialName: "Sodium Bicarbonate",
      delta: "+10",
      slot: "R1-B05",
      operator: "S. Patel",
      timestamp: "2026-12-07 11:20",
      note: "Verified lot LOT-2026-SB44"
    },
    {
      id: "LOG-4085",
      action: "Removed",
      vialId: "EMV-1016",
      vialName: "Etomidate",
      delta: "-2",
      slot: "R1-D02",
      operator: "A. Gomez",
      timestamp: "2026-12-07 09:40",
      note: "Airway cart stock draw"
    }
  ],
  alertHistory: [
    {
      id: "ALR-3005",
      type: "LOW STOCK",
      vialId: "EMV-1003",
      vialName: "Hydrocortisone",
      slot: "R1-A03",
      detail: "4 units remaining (Threshold: 6)",
      timestamp: "2026-12-08 17:45",
      soundPlayed: true
    },
    {
      id: "ALR-3004",
      type: "LOW STOCK",
      vialId: "EMV-1005",
      vialName: "Naloxone Hydrochloride",
      slot: "R1-A05",
      detail: "3 units remaining (Threshold: 6)",
      timestamp: "2026-12-08 15:20",
      soundPlayed: true
    },
    {
      id: "ALR-3003",
      type: "EXPIRING SOON",
      vialId: "EMV-1006",
      vialName: "Adenosine",
      slot: "R1-B01",
      detail: "Expires 2026-12-20",
      timestamp: "2026-12-08 14:10",
      soundPlayed: false
    },
    {
      id: "ALR-3002",
      type: "OUT OF STOCK",
      vialId: "EMV-1013",
      vialName: "Glucagon",
      slot: "R1-C03",
      detail: "0 units remaining",
      timestamp: "2026-12-08 09:10",
      soundPlayed: true
    },
    {
      id: "ALR-3001",
      type: "OUT OF STOCK",
      vialId: "EMV-1017",
      vialName: "Diazepam",
      slot: "R1-D03",
      detail: "0 units remaining",
      timestamp: "2026-12-07 14:05",
      soundPlayed: true
    }
  ]
};
