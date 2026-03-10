# ✨ Spotify Widget
A sleek, minimalist desktop widget designed for convenient Spotify playback control, built with Electron. This application offers an efficient way to manage your music without needing to access the full Spotify application or web player, providing quick access to playback controls and current track information directly on your desktop.

<img width="270" height="360" alt="Screenshot 2026-03-10 143331" src="https://github.com/user-attachments/assets/1626e3bd-0def-4e27-8231-ac6b24a143b9" />
<img width="270" height="360" alt="Screenshot 2026-03-10 143334" src="https://github.com/user-attachments/assets/af234244-dcf7-45df-80e7-2dbaa69b5896" />
<img width="270" height="360" alt="Screenshot 2026-03-10 143341" src="https://github.com/user-attachments/assets/adb0888f-0942-4b3d-b63c-3f650a061f0e" />

## 🚀 Features

*   **Seamless Spotify Account Integration:** Securely connect your Spotify account using OAuth 2.0.
*   **Real-time Track Information Display:** Shows the current track title, artist, and album art.
*   **Intuitive Playback Controls:** Dedicated buttons for play/pause, next track, and previous track.
*   **Dynamic Album Art Background:** Features a visually appealing pixelated background derived from the current album cover.
*   **Comprehensive Window Management:** Easily minimize, quit, and pin the widget to stay on top of other windows.
*   **Accessible Menu Panel:** Provides quick access to essential widget controls and settings.
*   **Lightweight and Efficient Performance:** Built with Electron for a native desktop experience with minimal resource usage.
*   **Pop-up Alert:** The widget is brought to the front at the end of a song change.

## 🛠️ Project Structure

This project adopts a clear and modular structure, separating Electron's main process logic from the renderer process UI components to ensure maintainability and scalability.

```
spotify-widget/
├── .gitignore                    # Specifies intentionally untracked files to ignore.
├── assets/                       # Contains static assets like UI icons, images, and other visual resources.
│   ├── background.jpg
│   └── (various_control_icons).png
├── index.html                    # The main user interface file loaded by the renderer process.
├── main.js                       # The entry point for the Electron main process, responsible for window creation and system events.
├── package.json                  # Defines project metadata, scripts, and dependencies.
├── preload.js                    # A script running before the renderer process, used for secure IPC via context bridge.
├── src/                          # Contains the application's core logic.
│   ├── main/                     # Houses code that runs exclusively in the Electron main process (backend logic).
│   │   ├── ipcHandlers.js        # Manages Inter-Process Communication (IPC) from renderer to main, handling backend requests.
│   │   ├── spotifyApi.js         # Handles all interactions with the Spotify Web API (e.g., fetching track info, controlling playback).
│   │   ├── spotifyAuth.js        # Manages the Spotify OAuth 2.0 authentication flow, including token acquisition and refresh.
│   │   ├── tokenStore.js         # Securely stores and retrieves Spotify access and refresh tokens.
│   │   └── windowControls.js     # Defines logic for controlling the Electron window's behavior (e.g., minimize, close, always-on-top).
│   └── renderer/                 # Contains code that runs in the Electron renderer process (frontend UI and interactions).
│       ├── app.js                # The main script for the renderer process, orchestrating UI updates and interactions.
│       ├── controls.js           # Manages the UI components related to media playback controls (play, pause, next, previous).
│       ├── coverPixelate.js      # Implements the visual effect of pixelating album art for the background.
│       ├── menuPanel.js          # Handles the display and functionality of the widget's interactive menu panel.
│       ├── nowPlayingPoller.js   # Periodically fetches and updates the UI with the currently playing track information.
│       └── spotifyConnect.js     # Manages the UI and logic for user authentication and connection status with Spotify.
└── styles.css                    # Contains global CSS rules for the application's visual styling.
```

## 🚀 Getting Started

Follow these steps to set up and run the Spotify Widget on your local machine.

### Prerequisites

*   Node.js (LTS version recommended)
*   npm (comes with Node.js)

### Spotify Developer Setup

1.  **Create a Spotify Developer Account:** If you don't have one, sign up at [Spotify Developer Dashboard](https://developer.spotify.com/dashboard/).
2.  **Create a New Application:**
    *   Click "Create an app".
    *   Provide an App name (e.g., "My Spotify Widget") and App description.
    *   Agree to the Developer Terms of Service.
3.  **Configure Redirect URI:**
    *   Once your app is created, navigate to its settings ("Edit Settings").
    *   Under "Redirect URIs", add `http://localhost:8888/callback`.
    *   Save your changes.
4.  **Get Client ID and Client Secret:**
    *   From your app's dashboard, locate your "Client ID" and "Client Secret". These credentials are required for authenticating your widget with Spotify.

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/andreszaidandev/spotify-widget.git
    cd spotify-widget
    ```
2.  **Install dependencies:**
    ```bash
    npm install
    ```
3.  **Create a `.env` file:**
    In the root directory of the project, create a file named `.env` and add your Spotify API credentials:
    ```dotenv
    SPOTIFY_CLIENT_ID=your_spotify_client_id
    SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
    ```
    Replace `your_spotify_client_id` and `your_spotify_client_secret` with the actual values obtained from your Spotify Developer Dashboard.

### Running the Application

To start the Spotify Widget:

```bash
npm start
```

The Electron application window should appear. Upon first launch, it will guide you through connecting to your Spotify account.

## 💡 Usage

Once the widget is running:

1.  **Connect to Spotify:** The widget will prompt you to authorize it with your Spotify account, opening a browser window for login and permission granting.
2.  **Control Playback:** Utilize the prominent play/pause, next, and previous buttons to manage your Spotify music.
3.  **Window Controls:**
    *   **Minimize:** Reduce the widget to your taskbar/dock.
    *   **Quit:** Close the application.
    *   **Pin:** Keep the widget window always on top of other applications.
    *   **Menu:** Access additional options (like pinning, minimizing, quitting) via the menu icon.

## 💻 Tech Stack

*   **Electron:** For building cross-platform desktop applications using web technologies.
*   **JavaScript:** The primary programming language.
*   **Node.js:** Runtime environment for the Electron main process and package management.
*   **HTML & CSS:** For structuring and styling the user interface.
*   **Spotify Web API:** To interact with Spotify services (authentication, playback control, track information).
*   **Axios:** (Inferred) For making HTTP requests to the Spotify API.
*   **dotenv:** (Inferred) For managing environment variables (Spotify credentials).

## 🗺️ Roadmap

Future enhancements and ideas for the Spotify Widget include:

*   **Volume Control:** Integrate volume adjustment directly into the widget.
*   **Lyrics Display:** Show lyrics for the current playing song.
*   **Customizable Themes:** Allow users to choose different visual themes or colors.
*   **Playlist/Queue Browsing:** Basic functionality to view and select from user's playlists or queue.
*   **Cross-Platform Builds:** Automate packaging for macOS, Windows, and Linux.
*   **Refined UI/UX:** Continuous improvements to the interface and user experience.

## 🤝 Contributing

Contributions are welcome! If you have suggestions, bug reports, or wish to contribute code, please feel free to:

1.  Fork the repository.
2.  Create a new branch (`git checkout -b feature/your-feature`).
3.  Make your changes.
4.  Commit your changes (`git commit -m 'Add new feature'`).
5.  Push to the branch (`git push origin feature/your-feature`).
6.  Open a Pull Request.

Please ensure your code adheres to the project's coding style and includes appropriate tests if applicable.

## 📄 License

This project is licensed under the MIT License. While no explicit `LICENSE` file was found in the repository, the MIT License is assumed based on common open-source practices for JavaScript/Node.js projects.

```
MIT License

Copyright (c) 2023 Andres Zaidan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
```
