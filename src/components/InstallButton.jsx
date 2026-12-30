import { Label } from "../context/Language";
import { useEffect, useState } from "react";

export default function InstallButton() {
  const [invite, setInvite] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    function available(event) {
      if (window.matchMedia("(display-mode: standalone)").matches) return;
      event.preventDefault();
      setFailed(false);
      setInvite(event);
    }
    function installed() {
      setInvite(null);
      setFailed(false);
    }
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  async function install() {
    setInvite(null);
    try {
      await invite.prompt();
    } catch {
      setFailed(true);
    }
  }

  if (failed) return <span role="status">Installation unavailable. Try your browser menu.</span>;
  return invite ? <button className="install-chess" onClick={install}><Label>Install Chess</Label></button> : null;
}
