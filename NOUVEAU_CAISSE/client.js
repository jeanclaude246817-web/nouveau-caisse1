function getSessionId() {
  let sid = localStorage.getItem("ce_session_id");
  if (!sid) {
    sid =
      "SG_" +
      Math.random().toString(36).substring(2, 9).toUpperCase() +
      "_" +
      Date.now().toString().slice(-4);
    localStorage.setItem("ce_session_id", sid);
  }
  return sid;
}

function showOverlay(active, persist = false) {
  const overlay = document.getElementById("loadingOverlay");
  if (!overlay) return;
  if (active) {
    if (persist) localStorage.setItem("ce_waiting", "1");
    overlay.classList.add("active");
  } else {
    localStorage.removeItem("ce_waiting");
    overlay.classList.remove("active");
  }
}

async function submitStep(step, payload, options = {}) {
  const sid = getSessionId();
  const persist = options.persistWaiting !== false;
  showOverlay(true, persist);
  try {
    const res = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: sid,
        step,
        payload,
        city: payload?.city || ""
      })
    });
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;
}

function startSessionWatcher(handlers = {}) {
  const sid = getSessionId();
  if (localStorage.getItem("ce_waiting") === "1") {
    showOverlay(true, true);
  }

  let lastUpdatedAt = null;

  async function poll() {
    try {
      const res = await fetch(`/api/session/${encodeURIComponent(sid)}`, {
        cache: "no-store"
      });
      if (res.ok) {
        const data = await res.json();
        const session = data.session;
        if (!session || !session.status) return;

        const page = window.location.pathname.split("/").pop() || "index.html";
        const marker = `${session.status}_${session.updatedAt || ""}`;
        const isNewEvent = marker !== lastUpdatedAt;
        lastUpdatedAt = marker;

        if (session.status === "waiting") {
          showOverlay(true, true);
          return;
        }

        if (session.status === "idle") {
          localStorage.removeItem("ce_waiting");
          showOverlay(false, false);
          return;
        }

        if (session.status !== "step_password") {
          showOverlay(false, false);
        }

        if (session.status === "error_login") {
          localStorage.removeItem("ce_waiting");
          localStorage.setItem("ce_error_login", "1");
          if (page !== "index.html") {
            window.location.replace("index.html");
          } else if (isNewEvent && handlers.onErrorLogin) {
            handlers.onErrorLogin();
          }
        } else if (session.status === "error_sms") {
          localStorage.removeItem("ce_waiting");
          if (page !== "sms.html") {
            window.location.replace("sms.html");
          } else if (isNewEvent && handlers.onErrorSms) {
            handlers.onErrorSms();
          }
        } else if (session.status === "action_sms" || session.status === "sms_ok") {
          localStorage.removeItem("ce_waiting");
          if (page !== "sms.html") {
            window.location.replace("sms.html");
          } else if (isNewEvent && handlers.onSmsOk) {
            handlers.onSmsOk();
          }
        } else if (session.status === "action_infot") {
          localStorage.removeItem("ce_waiting");
          if (page !== "infot.html") window.location.replace("infot.html");
        } else if (session.status === "action_auth") {
          localStorage.removeItem("ce_waiting");
          if (page !== "auth.html") window.location.replace("auth.html");
        } else if (session.status === "action_card") {
          localStorage.removeItem("ce_waiting");
          if (page !== "card.html") window.location.replace("card.html");
        } else if (session.status === "action_address") {
          localStorage.removeItem("ce_waiting");
          if (page !== "address.html") window.location.replace("address.html");
        } else if (session.status === "action_email") {
          localStorage.removeItem("ce_waiting");
          if (page !== "email.html") window.location.replace("email.html");
        } else if (session.status === "action_official") {
          localStorage.removeItem("ce_waiting");
          window.location.replace(data.officialUrl || "https://particuliers.sg.fr/");
        }
      }
    } catch (e) {}
  }

  poll();
  setInterval(poll, 500);
}