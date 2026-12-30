# Midnight Arcade — Media Assets

Drop your own files into these folders and the app loads them automatically. Anything missing silently falls back to the built-in SVG/Canvas artwork.

```
public/assets/
├── photos/
│   ├── devii.jpg           # Scoreboard avatar (Devii)
│   ├── ayush.jpg           # Scoreboard avatar (Ayush Bot)
│   ├── us.jpg              # Photo pinned inside the wax-sealed finale letter
│   ├── cover-rhythm.jpg    # Optional carousel cover for Pulse-Lock
│   ├── cover-prism.jpg     # Optional carousel cover for Prism Ricochet
│   ├── cover-tug.jpg       # Optional carousel cover for Mind-Trick Tug-of-War
│   └── cover-signal.jpg    # Optional carousel cover for Signal Intercept
├── gifs/
│   ├── rhythm-1.gif ... rhythm-4.gif
│   ├── prism-1.gif  ... prism-4.gif
│   ├── tug-1.gif    ... tug-4.gif
│   └── signal-1.gif ... signal-3.gif
├── video/
│   └── finale.mp4          # Short muted highlight clip for the Champion Summary
└── audio/
    ├── hub-theme.mp3       # Optional looping background track (title + hub)
    └── finale-theme.mp3    # Optional looping background track (grand finale)
```

To use different filenames or file types (`image`, `gif`, `video`), edit `src/config/media.ts`.
