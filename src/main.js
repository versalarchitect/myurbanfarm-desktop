const { app, BrowserWindow, Tray, Menu, nativeImage, shell, Notification } = require("electron")
const { autoUpdater } = require("electron-updater")
const path = require("path")

const { APP_URL, DASHBOARD_PATH, SUPABASE_AUTH_PATTERN } = require("./constants.json")
const DASHBOARD_URL = `${APP_URL}${DASHBOARD_PATH}`
const IS_DEV = process.env.NODE_ENV === "development"
const APP_VERSION = require("../package.json").version

// Make version available to preload (runs in renderer with contextIsolation)
process.env.APP_VERSION = APP_VERSION
app.setVersion(APP_VERSION)

let mainWindow = null
let tray = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "My Urban Farm",
    icon: path.join(__dirname, "../build/icon.png"),
    frame: false,
    trafficLightPosition: { x: 14, y: 14 },
    backgroundColor: "#f9f8f5",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
      partition: "persist:myurbanfarm",
    },
    show: false,
  })

  // Force traffic lights always visible (frame:false hides them by default)
  if (process.platform === "darwin") {
    mainWindow.setWindowButtonVisibility(true)
  }

  mainWindow.loadURL(DASHBOARD_URL)

  mainWindow.once("ready-to-show", () => {
    mainWindow.show()
  })

  mainWindow.on("close", (event) => {
    if (process.platform === "darwin" && !app.isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })

  // Handle new window requests (links with target="_blank", OAuth popups, etc.)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Allow OAuth callbacks and Supabase auth flows to open in-app
    if (url.startsWith(APP_URL) || url.includes(SUPABASE_AUTH_PATTERN)) {
      return { action: "allow" }
    }
    shell.openExternal(url)
    return { action: "deny" }
  })

  // Handle navigation within the window — keep all APP_URL navigations internal
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(APP_URL) && !url.includes(SUPABASE_AUTH_PATTERN)) {
      event.preventDefault()
      shell.openExternal(url)
    }
  })

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _errorDescription, validatedURL) => {
    // Ignore aborted loads (e.g. user navigated away before page finished)
    if (errorCode === -3) return
    mainWindow.loadFile(path.join(__dirname, "offline.html"))
  })

  // Update window title based on page
  mainWindow.webContents.on("page-title-updated", (_event, title) => {
    if (title && !title.includes("undefined")) {
      mainWindow.setTitle(title)
    }
  })
}

function createTray() {
  const iconPath = path.join(__dirname, "../build/trayIcon.png")
  let icon
  try {
    icon = nativeImage.createFromPath(iconPath)
    if (icon.isEmpty()) throw new Error("Empty icon")
    icon = icon.resize({ width: 18, height: 18 })
    icon.setTemplateImage(true)
  } catch {
    // Fallback: create a simple colored square if icon file is missing
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)
  tray.setToolTip("My Urban Farm")

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Open My Urban Farm",
      click: showWindow,
    },
    { type: "separator" },
    {
      label: "Dashboard",
      click: () => navigateTo("/en/dashboard"),
    },
    {
      label: "Farms",
      click: () => navigateTo("/en/farms"),
    },
    {
      label: "Sales",
      click: () => navigateTo("/en/sales"),
    },
    {
      label: "Clients",
      click: () => navigateTo("/en/clients"),
    },
    { type: "separator" },
    {
      label: "Sign Out",
      click: () => navigateTo("/en/sign-in?logout=true"),
    },
    { type: "separator" },
    {
      label: "Check for Updates",
      click: () => autoUpdater.checkForUpdatesAndNotify(),
    },
    {
      label: "Quit",
      accelerator: "CommandOrControl+Q",
      click: () => {
        app.isQuitting = true
        app.quit()
      },
    },
  ])

  tray.setContextMenu(contextMenu)
  tray.on("click", showWindow)
}

function showWindow() {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  }
}

function navigateTo(route) {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
    mainWindow.loadURL(`${APP_URL}${route}`)
  }
}

function createAppMenu() {
  const isMac = process.platform === "darwin"

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" },
              { type: "separator" },
              {
                label: "Check for Updates...",
                click: () => autoUpdater.checkForUpdatesAndNotify(),
              },
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ],
          },
        ]
      : []),
    {
      label: "File",
      submenu: [
        ...(isMac ? [] : [{ type: "separator" }, { role: "quit" }]),
      ],
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        ...(isMac ? [{ role: "pasteAndMatchStyle" }] : []),
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        ...(IS_DEV ? [{ role: "toggleDevTools" }] : []),
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Go",
      submenu: [
        {
          label: "Dashboard",
          accelerator: "CommandOrControl+1",
          click: () => navigateTo("/en/dashboard"),
        },
        {
          label: "Farms",
          accelerator: "CommandOrControl+2",
          click: () => navigateTo("/en/farms"),
        },
        {
          label: "Sales",
          accelerator: "CommandOrControl+3",
          click: () => navigateTo("/en/sales"),
        },
        {
          label: "Clients",
          accelerator: "CommandOrControl+4",
          click: () => navigateTo("/en/clients"),
        },
        { type: "separator" },
        {
          label: "Back",
          accelerator: "CommandOrControl+[",
          click: () => mainWindow?.webContents.goBack(),
        },
        {
          label: "Forward",
          accelerator: "CommandOrControl+]",
          click: () => mainWindow?.webContents.goForward(),
        },
        { type: "separator" },
        {
          label: "Home",
          accelerator: "CommandOrControl+Shift+H",
          click: () => navigateTo("/en/dashboard"),
        },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        { role: "zoom" },
        ...(isMac
          ? [{ type: "separator" }, { role: "front" }]
          : [{ role: "close" }]),
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function setupAutoUpdater() {
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on("update-available", (info) => {
    new Notification({
      title: "Update Available",
      body: `Version ${info.version} is available and downloading.`,
    }).show()
  })

  autoUpdater.on("update-downloaded", (info) => {
    new Notification({
      title: "Update Ready",
      body: `Version ${info.version} has been downloaded. Restart to apply.`,
    }).show()
  })

  autoUpdater.on("error", (error) => {
    if (IS_DEV) console.error("Auto-updater error:", error)
  })
}

app.whenReady().then(() => {
  createWindow()
  createTray()
  createAppMenu()

  if (!IS_DEV) {
    setupAutoUpdater()
    autoUpdater.checkForUpdatesAndNotify()
  }

  app.on("activate", () => {
    if (mainWindow) {
      mainWindow.show()
    } else {
      createWindow()
    }
  })
})

app.on("before-quit", () => {
  app.isQuitting = true
})

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit()
  }
})
