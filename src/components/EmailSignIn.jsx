import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../context/useLanguage";
import { sendSignInLink } from "../utils/auth";
import "./EmailSignIn.css";

// Only expose this option on builds with a configured email sender.
export default function EmailSignIn() {
  const enabled = import.meta.env.VITE_EMAIL_SIGN_IN ?? String(import.meta.env.PROD);
  return enabled === "true" ? <EmailForm /> : null;
}

function EmailForm() {
  const { language } = useLanguage();
  const hi = language === "hi";
  const [status, setStatus] = useState("ready");
  const [seconds, setSeconds] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(event) {
    event.preventDefault();
    if (pending.current || seconds) return;
    const email = event.currentTarget.elements.email.value;
    pending.current = true;
    setStatus("sending");
    try {
      await sendSignInLink(email);
      setStatus("sent");
      setSeconds(60);
    } catch (error) {
      if (error?.status === 429) {
        setStatus("limited");
        setSeconds(60);
      } else {
        setStatus("failed");
      }
    } finally {
      pending.current = false;
    }
  }

  return (
    <form className="email-login" onSubmit={submit}>
      <h3>{hi ? "ईमेल से साइन इन करें" : "Sign in with email"}</h3>
      <p>{hi ? "पहली बार लिंक खोलने पर आप अपना नया खाता इस्तेमाल कर सकेंगे।" :
        "New to Chess? Requesting a sign-in link also starts account registration."}</p>
      <label>{hi ? "ईमेल पता" : "Email address"}
        <input name="email" type="email" autoComplete="email" required maxLength={254}
          readOnly={status === "sending"} onChange={() => setStatus("ready")} />
      </label>
      <button disabled={status === "sending" || seconds > 0}>
        {seconds ? (hi ? `फिर भेजें (${seconds} सेकंड)` : `Resend in ${seconds}s`) :
          status === "sending" ? (hi ? "भेज रहे हैं…" : "Sending…") :
          (hi ? "साइन इन लिंक भेजें" : "Send sign-in link")}
      </button>
      {status === "sent" && <p role="status">{hi ?
        "अपने इनबॉक्स और स्पैम फ़ोल्डर में लिंक देखें।" : "Check your inbox and spam folder for the sign-in link."}</p>}
      {status === "limited" && <p role="alert">{hi ?
        "बहुत सारे अनुरोध मिले हैं। थोड़ी देर बाद फिर कोशिश करें।" : "Too many requests. Wait before trying again."}</p>}
      {status === "failed" && <p role="alert">{hi ?
        "लिंक नहीं भेज सके। फिर कोशिश करें या Google से साइन इन करें।" : "Could not send a link. Try again or sign in with Google."}</p>}
    </form>
  );
}
