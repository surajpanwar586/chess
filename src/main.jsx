
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

if (import.meta.env.PROD && !import.meta.env.VITE_NATIVE_APP && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    console.warn("Offline page unavailable. Chess can still run online.");
  });
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
