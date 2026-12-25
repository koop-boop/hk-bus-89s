<!DOCTYPE html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
  />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <title>KMB 89S 3D 巴士模擬駕駛</title>

  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.170.0/build/three.module.js"
      }
    }
  </script>

  <style>
    :root {
      --kmb-red: #d91c24;
      --led-amber: #ff9d00;
      --led-glow: rgba(255, 157, 0, 0.7);
      --panel-bg: rgba(14, 18, 24, 0.82);
      --panel-border: rgba(255, 255, 255, 0.16);
      --btn-bg: rgba(22, 28, 38, 0.78);
      --btn-active: rgba(255, 157, 0, 0.35);
      --safe-top: env(safe-area-inset-top, 0px);
      --safe-bottom: env(safe-area-inset-bottom, 0px);
      --safe-left: env(safe-area-inset-left, 0px);
      --safe-right: env(safe-area-inset-right, 0px);
    }

    * {
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: #0b0f14;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang HK", "Noto Sans TC", "Microsoft JhengHei", sans-serif;
      touch-action: none;
      overscroll-behavior: none;
    }

    #game-container {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      touch-action: none;
    }

    #game-container canvas {
      display: block;
      width: 100%;
      height: 100%;
      touch-action: none;
    }

    /* HUD 疊加層 */
    #hud {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding:
        calc(10px + var(--safe-top))
        calc(10px + var(--safe-right))
        calc(14px + var(--safe-bottom))
        calc(10px + var(--safe-left));
      z-index: 10;
    }

    /* 頂部區域：LED 電子報站條 + 右上展開模式工具欄 */
    .top-bar {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
    }

    /* 九巴橙色 LED 電子報站條 */
    .led-display {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      background: linear-gradient(180deg, #161616 0%, #090909 100%);
      border: 2px solid #2e2e2e;
      border-radius: 10px;
      box-shadow:
        0 6px 18px rgba(0, 0, 0, 0.55),
        inset 0 0 10px rgba(0, 0, 0, 0.9);
      pointer-events: auto;
    }

    .route-badge {
      flex-shrink: 0;
      background: var(--kmb-red);
      color: #ffffff;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: 0.5px;
      padding: 4px 8px;
      border-radius: 6px;
      box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.25);
    }

    .led-stop-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow: hidden;
    }

    .led-stop-zh {
      color: var(--led-amber);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 1px;
      text-shadow: 0 0 8px var(--led-glow);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .led-stop-en {
      color: #ffb84d;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.4px;
      opacity: 0.9;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .led-metrics {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding-left: 8px;
      border-left: 1px solid rgba(255, 157, 0, 0.25);
      font-variant-numeric: tabular-nums;
    }

    .metric-box {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      line-height: 1.1;
    }

    .metric-value {
      color: var(--led-amber);
      font-size: 16px;
      font-weight: 800;
      text-shadow: 0 0 8px var(--led-glow);
    }

    .metric-unit {
      color: rgba(255, 184, 77, 0.78);
      font-size: 10px;
      font-weight: 600;
    }

    /* 右上展開內屏專用功能按鈕（窄屏隱藏） */
    .unfolded-actions {
      display: none;
      flex-shrink: 0;
      gap: 8px;
      pointer-events: auto;
    }

    .action-btn {
      height: 46px;
      padding: 0 14px;
      border-radius: 10px;
      border: 1px solid var(--panel-border);
      background: var(--panel-bg);
      color: #f3f4f6;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      transition: transform 0.08s ease, background-color 0.12s ease;
    }

    .action-btn:active,
    .action-btn.is-active {
      transform: scale(0.96);
      background: rgba(255, 157, 0, 0.28);
      border-color: var(--led-amber);
    }

    /* 中央狀態提示與展開內屏「叮咚」到站橫幅 */
    .banner-stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
      width: 100%;
    }

    .dingdong-banner {
      display: none;
      align-items: center;
      gap: 10px;
      padding: 8px 18px;
      border-radius: 999px;
      background: linear-gradient(90deg, rgba(217, 28, 36, 0.92), rgba(255, 136, 0, 0.92));
      color: #ffffff;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.6px;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.35);
      opacity: 0;
      transform: translateY(-8px);
      transition: opacity 0.2s ease, transform 0.2s ease;
    }

    .dingdong-banner.visible {
      opacity: 1;
      transform: translateY(0);
    }

    .boarding-toast {
      padding: 8px 16px;
      border-radius: 10px;
      background: rgba(16, 120, 68, 0.92);
      border: 1px solid rgba(134, 239, 172, 0.55);
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.6px;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
      opacity: 0;
      transform: scale(0.95);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }

    .boarding-toast.visible {
      opacity: 1;
      transform: scale(1);
    }

    /* 底部觸控駕駛艙（摺疊外屏簡潔佈局） */
    .controls-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      width: 100%;
      gap: 12px;
      pointer-events: none;
    }

    .steer-cluster,
    .pedal-cluster {
      display: flex;
      align-items: flex-end;
      gap: 10px;
      pointer-events: auto;
    }

    .ctrl-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      border-radius: 16px;
      border: 1.5px solid var(--panel-border);
      background: var(--btn-bg);
      color: #f8fafc;
      font-weight: 700;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.42);
      touch-action: none;
      transition: transform 0.06s ease, background-color 0.08s ease, border-color 0.08s ease;
    }

    .ctrl-btn.pressed {
      transform: scale(0.94);
      background: var(--btn-active);
      border-color: var(--led-amber);
    }

    .btn-steer {
      width: 68px;
      height: 68px;
      font-size: 24px;
    }

    .btn-door {
      width: 64px;
      height: 64px;
      font-size: 13px;
      border-color: rgba(255, 184, 77, 0.45);
    }

    .btn-door.door-open {
      background: rgba(22, 163, 74, 0.78);
      border-color: #86efac;
    }

    .btn-brake {
      width: 66px;
      height: 76px;
      font-size: 14px;
      border-color: rgba(239, 68, 68, 0.55);
    }

    .btn-brake.pressed {
      background: rgba(220, 38, 38, 0.65);
      border-color: #fca5a5;
    }

    .btn-gas {
      width: 68px;
      height: 92px;
      font-size: 15px;
      border-color: rgba(56, 189, 248, 0.55);
    }

    .btn-gas.pressed {
      background: rgba(2, 132, 199, 0.65);
      border-color: #7dd3fc;
    }

    .btn-sub {
      font-size: 10px;
      opacity: 0.75;
      font-weight: 600;
    }

    /* Samsung Galaxy Z Fold 8 展開內屏（寬度 > 600px） */
    @media (min-width: 601px) {
      #hud {
        padding:
          calc(14px + var(--safe-top))
          calc(20px + var(--safe-right))
          calc(22px + var(--safe-bottom))
          calc(20px + var(--safe-left));
      }

      .led-display {
        max-width: 640px;
        padding: 10px 16px;
        gap: 14px;
      }

      .route-badge {
        font-size: 20px;
        padding: 6px 12px;
      }

      .led-stop-zh {
        font-size: 19px;
      }

      .led-stop-en {
        font-size: 13px;
      }

      .metric-value {
        font-size: 21px;
      }

      .metric-unit {
        font-size: 11px;
      }

      .unfolded-actions {
        display: flex;
        align-items: center;
      }

      .dingdong-banner {
        display: flex;
        font-size: 16px;
        padding: 10px 24px;
      }

      .steer-cluster,
      .pedal-cluster {
        gap: 16px;
      }

      .btn-steer {
        width: 96px;
        height: 96px;
        font-size: 32px;
        border-radius: 22px;
      }

      .btn-door {
        width: 92px;
        height: 92px;
        font-size: 16px;
        border-radius: 20px;
      }

      .btn-brake {
        width: 94px;
        height: 112px;
        font-size: 18px;
        border-radius: 20px;
      }

      .btn-gas {
        width: 98px;
        height: 136px;
        font-size: 19px;
        border-radius: 20px;
      }

      .btn-sub {
        font-size: 12px;
      }
    }
  </style>
</head>
<body>
  <div id="game-container"></div>

  <div id="hud">
    <div class="top-zone">
      <div class="top-bar">
        <div class="led-display" aria-live="polite">
          <div class="route-badge">89S</div>
          <div class="led-stop-info">
            <div id="led-stop-zh" class="led-stop-zh">準備出發</div>
            <div id="led-stop-en" class="led-stop-en">READY TO DEPART</div>
          </div>
          <div class="led-metrics">
            <div class="metric-box">
              <span id="led-distance" class="metric-value">--</span>
              <span class="metric-unit">米 m</span>
            </div>
            <div class="metric-box">
              <span id="led-speed" class="metric-value">0</span>
              <span class="metric-unit">km/h</span>
            </div>
          </div>
        </div>

        <div class="unfolded-actions">
          <button id="btn-camera" class="action-btn" type="button">視角：追尾</button>
          <button id="btn-reset" class="action-btn" type="button">重置巴士</button>
        </div>
      </div>

      <div class="banner-stack">
        <div id="dingdong-banner" class="dingdong-banner">
          <span>🔔 叮咚</span>
          <span id="dingdong-text">即將到達車站</span>
        </div>
        <div id="boarding-toast" class="boarding-toast">乘客上落中...</div>
      </div>
    </div>

    <div class="controls-row">
      <div class="steer-cluster">
        <button id="btn-left" class="ctrl-btn btn-steer" type="button" aria-label="左轉">
          <span>◀</span>
          <span class="btn-sub">左轉</span>
        </button>
        <button id="btn-right" class="ctrl-btn btn-steer" type="button" aria-label="右轉">
          <span>▶</span>
          <span class="btn-sub">右轉</span>
        </button>
      </div>

      <div class="pedal-cluster">
        <button id="btn-door" class="ctrl-btn btn-door" type="button" aria-label="開關門">
          <span id="door-label">開門</span>
          <span class="btn-sub">車門</span>
        </button>
        <button id="btn-brake" class="ctrl-btn btn-brake" type="button" aria-label="煞車">
          <span>煞車</span>
          <span class="btn-sub">BRAKE</span>
        </button>
        <button id="btn-gas" class="ctrl-btn btn-gas" type="button" aria-label="油門">
          <span>油門</span>
          <span class="btn-sub">GAS</span>
        </button>
      </div>
    </div>
  </div>

  <script type="module" src="./main.js"></script>
</body>
</html>
