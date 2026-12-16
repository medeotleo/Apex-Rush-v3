/* Fattori di passo per la difficoltà "F1 PILOTS": id circuito → kf (1 = nessuna correzione). Generato da tools/tracks/calibrate_f1.py:
   con kf un'IA di testa, da sola, su Soft nuove, fa il giro più veloce uguale (±1–3 %) al record ufficiale del circuito (alvolante.it).
   Oltre kf ≈ 1,15 le gomme dell'IA si surriscaldano e il passo crolla: per questo il tetto, anche dove il record resterebbe più basso. */
window.APEX_F1K = {
  1: 1.1500,   // lap 81.808 s vs record 79.813 s (+2.5 %)
  2: 1.0467,   // lap 92.533 s vs record 92.238 s (+0.3 %)
  3: 1.1500,   // lap 92.742 s vs record 90.963 s (+2.0 %)
  4: 1.0618,   // lap 91.075 s vs record 91.447 s (-0.4 %)
  5: 1.1275,   // lap 91.058 s vs record 90.734 s (+0.4 %)
  6: 0.9779,   // lap 91.142 s vs record 91.361 s (-0.2 %)
  7: 1.0468,   // lap 73.125 s vs record 73.078 s (+0.1 %)
  8: 1.1224,   // lap 72.583 s vs record 72.909 s (-0.4 %)
  9: 1.0325,   // lap 75.975 s vs record 75.743 s (+0.3 %)
  10: 1.0283,   // lap 67.692 s vs record 67.924 s (-0.3 %)
  11: 1.1500,   // lap 88.908 s vs record 87.097 s (+2.1 %)
  12: 1.0704,   // lap 104.592 s vs record 104.701 s (-0.1 %)
  13: 1.0781,   // lap 76.625 s vs record 76.627 s (-0.0 %)
  14: 1.0618,   // lap 71.633 s vs record 71.097 s (+0.8 %)
  15: 1.0932,   // lap 80.675 s vs record 80.901 s (-0.3 %)
  16: 1.0618,   // lap 100.333 s vs record 95.587 s (+5.0 %)
  17: 1.0000,   // lap 103.2 s vs record 103.009 s (+0.2 %)
  18: 1.0466,   // lap 93.683 s vs record 93.808 s (-0.1 %)
  19: 1.1500,   // lap 97.85 s vs record 96.169 s (+1.7 %)
  20: 1.0702,   // lap 77.717 s vs record 77.774 s (-0.1 %)
  21: 1.0586,   // lap 70.35 s vs record 70.54 s (-0.3 %)
  22: 1.0000,   // lap 94.442 s vs record 94.876 s (-0.5 %)
  23: 1.0956,   // lap 84.833 s vs record 84.319 s (+0.6 %)
  24: 1.0918,   // lap 86.108 s vs record 85.637 s (+0.5 %)
};
