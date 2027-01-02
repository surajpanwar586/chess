import { supportEmail as email } from "../utils/supportEmail";
import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./HelpPage.css";

const hindiArticles = {
  "/fair-play": <>
    <h2>अपनी चाल खुद चुनें</h2>
    <p>दूसरे खिलाड़ियों के साथ खेलते समय इंजन, ओपनिंग की किताबें, किसी और की सलाह या अपने आप चाल चलने वाले साधन इस्तेमाल न करें। यह नियम दैनिक शतरंज पर भी लागू होता है। विश्लेषण खेल के बाद करें।</p>
    <h2>प्रतिद्वंद्वी का सम्मान करें</h2>
    <p>नतीजे पहले से तय न करें, बारी-बारी से एक-दूसरे को न जिताएँ और जानबूझकर अपनी रेटिंग न घटाएँ। पाबंदी से बचने के लिए दूसरा खाता इस्तेमाल न करें। बीच में जाना हो तो हार स्वीकार करें। बातचीत में शिष्ट रहें। स्पैम, धमकी और उत्पीड़न से बचें।</p>
    <h2>शिकायत निजी तौर पर करें</h2>
    <p>ऑनलाइन खेल में या संदेश के पास रिपोर्ट का विकल्प चुनें। मॉडरेटर चालों में लगा समय और इंजन की चालों से उनका मेल देख सकते हैं। सिर्फ़ संदेह के संकेत पर प्रतिबंध नहीं लगता। किसी फ़ैसले पर आपत्ति हो तो खेल का लिंक और अपना पक्ष <Link to="/contact">सहायता टीम को भेजें</Link>।</p>
  </>,
  "/privacy": <>
    <h2>बाहरी सेवाएँ</h2>
    <p>एंडगेम टेबलबेस की जाँच करने पर बोर्ड की स्थिति Lichess को भेजी जाती है। वीडियो स्ट्रीम खोलने पर आपका ब्राउज़र YouTube से जुड़ता है। कक्षा का मीटिंग लिंक Google Meet पर खुलता है।</p>
    <h2>हम कौन सी जानकारी इस्तेमाल करते हैं</h2>
    <p>ईमेल से साइन इन करने के लिए हम आपके ईमेल पते का उपयोग करते हैं। Google से साइन इन करने पर हमें आपका ईमेल, नाम और तस्वीर जैसी जानकारी मिलती है। हम आपकी प्रोफ़ाइल, पसंद, खेल, रेटिंग, पहेलियों की प्रगति और सामुदायिक गतिविधियों को आपकी खाता आईडी से जोड़ते हैं।</p>
    <h2>दूसरों को क्या दिखता है</h2>
    <p>आपकी प्रोफ़ाइल, तस्वीर, रेटिंग और कुछ खेल सार्वजनिक हो सकते हैं। दोस्त आपकी हाल की गतिविधि देख सकते हैं। क्लब के सदस्य क्लब की पोस्ट पढ़ सकते हैं। सार्वजनिक जगहों पर निजी जानकारी न डालें।</p>
    <p>निजी संदेश बातचीत में शामिल लोगों को मिलते हैं। मॉडरेटर रिपोर्ट किए गए संदेश, शिकायतें और खेल की गतिविधियाँ देख सकते हैं। सहायता अनुरोध आपको और साइट के प्रशासकों को दिखते हैं।</p>
    <h2>जानकारी का भंडारण और आपके विकल्प</h2>
    <p>Cloudflare साइट उपलब्ध कराता है। Supabase साइन इन, रिकॉर्ड और प्रोफ़ाइल तस्वीरें सँभालता है। ब्राउज़र साइन इन की स्थिति, स्थानीय खेल और पसंद सहेजता है। साइट का डेटा साफ़ करने पर स्थानीय प्रगति मिट सकती है और आप साइन आउट हो सकते हैं।</p>
    <p>आप <Link to="/profile">प्रोफ़ाइल बदल सकते हैं</Link>, <Link to="/contact">अपने डेटा के बारे में पूछ सकते हैं</Link> या <Link to="/delete-account">खाता हटाने का अनुरोध कर सकते हैं</Link>। सेवा का उपयोग करते समय आपके रिकॉर्ड सहेजे जाते हैं। खाता हटने के बाद भी शिकायतें और मॉडरेशन का इतिहास रह सकते हैं। दूसरे खिलाड़ियों की सहेजी हुई प्रतियों पर हमारा नियंत्रण नहीं है।</p>
  </>,
  "/terms": <>
    <h2>सेवा का उपयोग</h2>
    <p>ये शर्तें खेल, प्रशिक्षण और सामुदायिक सुविधाओं पर लागू होती हैं। अपना ही खाता इस्तेमाल करें, उसकी पहुँच सुरक्षित रखें और <Link to="/fair-play">निष्पक्ष खेल के नियम</Link> मानें। सेवा में बाधा न डालें और किसी दूसरे का डेटा पाने की कोशिश न करें।</p>
    <h2>आपकी साझा सामग्री</h2>
    <p>केवल वही सामग्री अपलोड या पोस्ट करें जिसे साझा करने की आपको अनुमति है। आपकी चुनी हुई सुविधाएँ देने के लिए आप हमें यह सामग्री सहेजने और दिखाने की अनुमति देते हैं। किसी दूसरे की निजी जानकारी सार्वजनिक न करें।</p>
    <h2>खेल और नियमों का पालन</h2>
    <p>कनेक्शन टूटने पर भी घड़ी चल सकती है। रेटिंग और विश्लेषण अनुमान हैं। नियम टूटने पर मॉडरेटर चेतावनी दे सकते हैं या ऑनलाइन खेलने पर रोक लगा सकते हैं। आप <Link to="/contact">समीक्षा की माँग</Link> या <Link to="/delete-account">खाता हटाने का अनुरोध</Link> कर सकते हैं।</p>
  </>,
};

const englishArticles = {
  "/fair-play": <>
    <h2>Make your own moves</h2>
    <p>Play without engines, opening books, another player’s advice or automated moves in games against people, including Daily Chess. Save analysis for after the game.</p>
    <h2>Respect your opponent</h2>
    <p>Don’t arrange results, trade wins, deliberately lower your rating or use another account to avoid a restriction. Resign if you need to leave. Keep messages friendly and avoid spam, threats and harassment.</p>
    <h2>Report concerns privately</h2>
    <p>Use the report control in an online game or beside a message. Moderators can review game timing and engine agreement. A flag alone does not cause a ban. To challenge a decision, <Link to="/contact">contact support</Link> with the game link and your explanation.</p>
  </>,
  "/privacy": <>
    <h2>Optional services</h2>
    <p>Checking an endgame sends the board position to the Lichess tablebase. Opening a video stream connects your browser to YouTube. Classroom meeting links open Google Meet.</p>
    <h2>What we use</h2>
    <p>Email sign-in uses your email address. Google sign-in provides account details such as your email, name and picture. We use your account ID to connect your profile, preferences, games, ratings, puzzle progress and social activity.</p>
    <h2>What others can see</h2>
    <p>Your profile, avatar, ratings and some games can be public. Friends can see recent activity. Club members can read club posts. Avoid putting personal details in public fields.</p>
    <p>Private messages go to the participants. Moderators can review reported messages, reports and game activity. Support requests are available to you and site administrators.</p>
    <h2>Storage and choices</h2>
    <p>Cloudflare delivers the site. Supabase handles sign-in, records and avatars. Your browser stores sign-in state, local games and preferences. Clearing site data can remove local progress and sign you out.</p>
    <p>Edit your <Link to="/profile">profile</Link>, <Link to="/contact">ask about your data</Link> or <Link to="/delete-account">request account deletion</Link>. Records are stored while you use the service. Reports and moderation history may remain after deletion. Copies saved by other players are outside our control.</p>
  </>,
  "/terms": <>
    <h2>Using Chess</h2>
    <p>These terms cover play, training and community features. Use your own account, protect access to it and follow the <Link to="/fair-play">fair play rules</Link>. Don’t interfere with the service or try to access someone else’s data.</p>
    <h2>What you share</h2>
    <p>Only upload or post material you have permission to share. You allow us to store and display it to provide the features you use. Don’t publish another person’s private information.</p>
    <h2>Games and moderation</h2>
    <p>Connections can drop and clocks can keep running. Ratings and analysis are estimates. Moderators may issue warnings or restrict online play for rule violations. You can <Link to="/contact">ask for a review</Link> or <Link to="/delete-account">request account deletion</Link>.</p>
  </>,
};

function RequestForm({ deletion, userId }) {
  const [ticket, setTicket] = useState(null);
  const [busy, setBusy] = useState(true);
  const [issue, setIssue] = useState("");
  const [value, setValue] = useState("");
  const [revision, reload] = useState(0);
  const kind = deletion ? "deletion" : "support";

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.from("support_requests")
          .select("id,message,reply").eq("user_id", userId).eq("kind", kind).maybeSingle();
        if (error) throw error;
        if (active) setTicket(data);
      } catch {
        if (active) setIssue("Could not check your request. Please retry.");
      } finally {
        if (active) setBusy(false);
      }
    }
    load();
    return () => { active = false; };
  }, [kind, userId, revision]);

  async function submit(event) {
    event.preventDefault();
    if (busy || (!ticket && (deletion ? value !== "DELETE" : !value.trim()))) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("manage_support_request", {
        p_user: userId, p_kind: kind, p_message: ticket ? "" : value.trim(),
        p_withdraw: ticket?.id ?? null,
      });
      if (error || (!ticket && !data?.id)) throw error;
      setTicket(data);
      setValue("");
    } catch {
      setIssue("Could not confirm the change. Check your request before trying again.");
    } finally {
      setBusy(false);
    }
  }

  if (issue) return <>
    <p role="alert"><Label>{issue}</Label></p>
    <button onClick={() => { setBusy(true); setIssue(""); reload(n => n + 1); }}><Label>Check again</Label></button>
  </>;
  if (busy && !ticket) return <p role="status"><Label>Checking request…</Label></p>;
  return <form onSubmit={submit}>
    {ticket ? <>
      <h2 role="status"><Label>{ticket.reply ? "Support replied" : deletion ? "Deletion request pending" : "Message sent"}</Label></h2>
      {!deletion && <p>{ticket.message}</p>}
      {ticket.reply && <blockquote>{ticket.reply}</blockquote>}
      <button disabled={busy}><Label>{ticket.reply && !deletion ? "Close request" : "Withdraw request"}</Label></button>
    </> : <>
      {deletion ? <label><Label>Type DELETE to request a review</Label>
        <input autoComplete="off" value={value} onChange={e => setValue(e.target.value)} />
      </label> : <label><Label>Message to support</Label>
        <textarea rows={5} maxLength={1500} value={value} onChange={e => setValue(e.target.value)} />
      </label>}
      <button disabled={busy || (deletion ? value !== "DELETE" : !value.trim())}>
        <Label>{deletion ? "Request account deletion" : "Send message"}</Label>
      </button>
    </>}
  </form>;
}

export default function HelpPage({ path, title }) {
  const { language } = useLanguage();
  const articles = language === "hi" ? hindiArticles : englishArticles;
  const { authReady, userId } = useSettings();
  const deletion = path === "/delete-account";
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return <article className="help-page">
    <small><Label>{articles[path] ? "CHESS  /  DRAFT" : "CHESS  /  SUPPORT"}</Label></small>
    <h1><Label>{title}</Label></h1>
    {articles[path] ?? <>
      {deletion ? <>
        <p><Label>This sends a private request for manual review. Your account stays active. You can withdraw the request here while it is pending.</Label></p>
        <h2><Label>Before you request deletion</Label></h2>
        <p><Label>Export games you want to keep. Permanent deletion can remove your profile, ratings, shared games, messages and clubs you own. It cannot be undone. Reports and moderation records may remain.</Label></p>
        <p><Label>Deleting your Chess account does not delete your Google account or clear this browser’s local data.</Label></p>
      </> : <>
        <p><Label>For a bug, appeal or privacy question, describe what happened and include a game link if relevant. Never send passwords or sign-in codes.</Label></p>
        <p><Label>Return here to check for a reply. You can have one support message open at a time. For account removal, use</Label> <Link to="/delete-account"><Label>Delete My Account</Label></Link>.</p>
        <p><Label>Email</Label> <a href={"mailto:" + email}>{email}</a></p>
      </>}
      {authReady && !userId && deletion && <p>{language === "hi"
        ? <>साइन इन नहीं कर पा रहे हैं? <Link to="/contact">सहायता के लिए ईमेल करें</Link>। अपना पासवर्ड या कोड न भेजें।</>
        : <>Can't sign in? <Link to="/contact">Email support</Link> for help with deletion. Never send your password or sign-in code.</>}</p>}
      {!authReady ? <p><Label>Checking sign-in…</Label></p> : userId
        ? <RequestForm key={userId} userId={userId} deletion={deletion} />
        : <p><Link to="/profile">{language === "hi" ? "साइन इन करें" : "Sign in"}</Link>{" "}
          {language === "hi" ? "और अनुरोध भेजने या देखने के लिए इस पेज पर वापस आएँ।" :
            "and return here to send or check a request."}</p>}
    </>}
  </article>;
}
