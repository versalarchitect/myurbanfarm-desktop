const { contextBridge, ipcRenderer } = require("electron")

const APP_VERSION = process.env.APP_VERSION || "1.0.0"

contextBridge.exposeInMainWorld("electronAPI", {
  isElectron: true,
  platform: process.platform,
  version: APP_VERSION,
  onUpdateAvailable: (callback) => ipcRenderer.on("update-available", (_event, info) => callback(info)),
  onUpdateDownloaded: (callback) => ipcRenderer.on("update-downloaded", (_event, info) => callback(info)),
})

window.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("electron-app")
  document.documentElement.dataset.platform = process.platform

  const style = document.createElement("style")
  style.textContent = `
    /* Titlebar drag region — starts after traffic lights (80px from left) */
    .electron-app body::before {
      content: "";
      position: fixed;
      top: 0;
      left: 80px;
      right: 0;
      height: 42px;
      -webkit-app-region: drag;
      z-index: 99999;
      pointer-events: none;
    }

    /* Push page content down so nothing overlaps the traffic light area */
    .electron-app body {
      padding-top: 42px !important;
    }

    /* Keep traffic light zone clear — no content in top-left 80x42px */
    .electron-app body::after {
      content: "";
      position: fixed;
      top: 0;
      left: 0;
      width: 80px;
      height: 42px;
      background: #f9f8f5;
      z-index: 99998;
    }
  `
  document.head.appendChild(style)
})
