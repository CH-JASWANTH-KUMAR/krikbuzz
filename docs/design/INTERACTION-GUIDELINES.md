# Interaction Guidelines — Krikbuzz Live

- **Instant Clarity:** Every interactive button, tab, and option must have distinct default, hover, active, focus-visible (`--ring`), and disabled states.
- **Live Data Calmness:** When a score or commentary row updates, never jump scroll position or steal keyboard focus.
- **Explicit States:** Every async view must handle **Loading** (skeletons matching layout), **Empty** (friendly explanation + optional Open Peeps/3Dicon), **Error** (actionable retry), and **Offline/Reconnecting** (non-blocking banner).
- **Prediction Safety:** Guard against double-submission; lock UI immediately when countdown expires or server returns `PREDICTION_LOCKED`.
- **Feedback:** Use `sonner` toasts sparingly for confirmations/errors (prediction submitted, copied link, disconnected/reconnected). Do not spam a toast on every ball!
- **Touch Targets:** Minimum 44×44px tap targets on mobile interactive controls.
- **Scroll Behavior:** Auto-scroll only when the user is already near the bottom of Fan Zone chat.
