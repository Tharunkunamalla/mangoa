import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Coffee,
  Copy,
  Puzzle,
  Pin,
  Moon,
  Sun,
  Download,
  ArrowUpRight,
  RefreshCw,
  FileText,
  Archive,
  Check,
  Plus,
  ArrowDown,
  Layers,
  Mail,
  Send,
} from "lucide-react";
import "@fontsource-variable/outfit/index.css";
import "@fontsource/bangers/latin.css";
import "./style.css";
import { Art } from "./art";
import { detect, pack } from "./export";
import { version } from "./manifest.json";

const repo = "https://github.com/Tharunkunamalla/mangoa";
const website = "https://mangoa-jade.vercel.app";
function UpdateNotice() {
  const [latest, setLatest] = useState("");
  useEffect(() => {
    async function check() {
      try {
        const response = await fetch(website + "/release.json", {
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return;
        const { version: remote } = await response.json();
        if (
          typeof remote !== "string" ||
          !/^\d{1,5}(\.\d{1,5}){0,3}$/.test(remote)
        )
          return;
        const installed = version.split(".").map(Number);
        const parts = remote.split(".").map(Number);
        const diff = [0, 1, 2, 3]
          .map((i) => (parts[i] || 0) - (installed[i] || 0))
          .find(Boolean);
        setLatest(diff > 0 ? remote : "");
      } catch {
        // Offline readers can still use the installed version.
      }
    }
    check();
    const timer = setInterval(check, 6 * 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  if (!latest) return null;
  return (
    <div className="update-notice">
      <a
        className="cta"
        href={website + "/mangoa.zip?v=" + latest}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Download size={18} /> Update available · v{latest}
      </a>
      <p>
        Download and extract the ZIP into your Mangoa folder, replacing the old
        files. Then click Reload on Mangoa at{" "}
        <strong>chrome://extensions</strong>.
      </p>
    </div>
  );
}
const reportKey = "2a9ee07e-f8c4-4382-ad5a-245639a136e4";
function ReportForm() {
  const [state, setState] = useState("idle");
  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (fields.botcheck || state === "sending") return;
    if (!fields.message.trim()) return setState("empty");
    setState("sending");
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: reportKey,
          subject: "Mangoa issue · " + fields.topic,
          message: fields.message.trim(),
          ...(fields.email && { email: fields.email }),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok || (await response.json()).success !== true)
        throw Error();
      form.reset();
      setState("sent");
    } catch {
      setState("failed");
    }
  }
  if (state === "sent")
    return (
      <div className="report-success" role="status">
        <Check size={22} /> Thanks! Your report was submitted.
      </div>
    );
  return (
    <form onSubmit={send}>
      <fieldset disabled={state === "sending"}>
        <fieldset className="topics">
          <legend>Where did you run into trouble?</legend>
          {["Scanning", "PDF / ZIP", "Installation", "Other"].map((topic) => (
            <label key={topic}>
              <input
                type="radio"
                name="topic"
                value={topic}
                defaultChecked={topic === "Other"}
              />
              <span>{topic}</span>
            </label>
          ))}
        </fieldset>
        <label>
          What went wrong?
          <textarea
            name="message"
            required
            rows={4}
            maxLength={4000}
            placeholder="For example, the scan stops halfway through a chapter. Include the reader site if helpful."
          />
        </label>
        <label>
          Reply email <span className="optional">Optional</span>
          <input
            name="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            maxLength={254}
          />
        </label>
        <input
          type="checkbox"
          name="botcheck"
          hidden
          tabIndex={-1}
          autoComplete="off"
        />
        <p>Leave out passwords and private links.</p>
        <button className="cta" type="submit">
          <Send size={18} aria-hidden="true" />
          {state === "sending" ? "Sending…" : "Send report"}
        </button>
      </fieldset>
      <div role="status">
        {state === "empty" && "Please describe the issue."}
        {state === "failed" &&
          "We couldn’t confirm delivery. Your text is still here. Try again or email tharunkunamalla7@gmail.com."}
      </div>
    </form>
  );
}
function IssueReport() {
  const report = useRef(null);
  useEffect(() => {
    if (!report.current) return;
    function reveal() {
      if (location.hash !== "#report" || !report.current) return;
      report.current.open = true;
      report.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
    reveal();
    document.fonts.ready.then(reveal);
    window.addEventListener("load", reveal);
    window.addEventListener("hashchange", reveal);
    return () => {
      window.removeEventListener("load", reveal);
      window.removeEventListener("hashchange", reveal);
    };
  }, []);
  if (location.protocol === "chrome-extension:")
    return (
      <a
        className="report-link"
        href={website + "/#report"}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Mail size={18} aria-hidden="true" /> Report an issue{" "}
        <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    );
  return (
    <details className="issue-report" id="report" ref={report}>
      <summary>
        <Mail size={19} aria-hidden="true" /> Report an issue
        <Plus size={19} aria-hidden="true" />
      </summary>
      <ReportForm />
    </details>
  );
}
function TravelStory() {
  const comic = useRef(null);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.15 },
    );
    for (const frame of comic.current.children) observer.observe(frame);
    return () => observer.disconnect();
  }, []);
  return (
    <section id="story" aria-labelledby="story-title">
      <b className="eyebrow">
        <i /> WHY DOWNLOAD?
      </b>
      <h2 id="story-title">
        No signal? <em>Next page.</em>
      </h2>
      <div className="comic" ref={comic}>
        {[
          [
            "On the train",
            "No signal?! Right at the cliffhanger?",
            "A passenger looks at a loading screen on his phone as the train passes through the countryside.",
          ],
          [
            "Earlier at home",
            "Wait… I saved the whole chapter with Mangoa!",
            "At his desk, he downloads a chapter about a black cat in a yellow scarf.",
          ],
          [
            "Back on board",
            "Ha! So that’s where the cat went!",
            "He laughs while reading the saved chapter on his phone.",
          ],
        ].map(([time, line, alt], index) => (
          <figure key={time} style={{ "--beat": index }}>
            <img src="./commute.png" loading="lazy" alt={alt} />
            <figcaption>
              <b>{time}</b>
              <span>{line}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <p>
        Before your next bus or train ride, download a chapter as a PDF on your
        computer. Save a copy on your phone and read it offline, even in a
        tunnel.
      </p>
      <a href="#demo">
        Try a sample chapter <ArrowDown size={18} />
      </a>
    </section>
  );
}
const panel =
  location.protocol === "chrome-extension:" &&
  location.pathname.endsWith("/panel.html");
function Brand() {
  return (
    <a
      className="brand"
      href={panel ? "index.html" : "#"}
      target={panel ? "_blank" : undefined}
    >
      <BookOpen size={33} strokeWidth={2.7} />
      mangoa
    </a>
  );
}
const colors = ["#ff5946", "#97caff", "#ffc629"];
function Reader({ demo = false }) {
  const [pages, setPages] = useState([]),
    [selected, setSelected] = useState([]),
    [title, setTitle] = useState(""),
    [format, setFormat] = useState("pdf"),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const samples = useRef(null);
  const [scanTab, setScanTab] = useState(null);
  const [splitTall, setSplitTall] = useState(true);
  async function stopScan() {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: scanTab },
        func: () => {
          if (globalThis.mangoaScan) globalThis.mangoaScan.stop = true;
        },
      });
    } catch (error) {
      setStatus(error.message);
    }
  }
  const [needsAccess, setNeedsAccess] = useState(false);
  const [site, setSite] = useState("");
  async function allowSite(event) {
    event.preventDefault();
    let origin;
    try {
      const url = new URL(site.trim());
      if (!["http:", "https:"].includes(url.protocol)) throw Error();
      origin = url.protocol + "//" + url.hostname + "/*";
    } catch {
      setStatus(
        "Paste the full chapter address starting with https:// or http://.",
      );
      return;
    }
    setBusy(true);
    try {
      if (await chrome.permissions.request({ origins: [origin] })) await scan();
      else
        setStatus(
          "Access declined. Click the yellow M in the toolbar on the chapter tab for temporary access.",
        );
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function scan(full = false) {
    setNeedsAccess(false);
    setStatus("");
    setBusy(true);
    setPages([]);
    setSelected([]);
    try {
      let data;
      if (demo) {
        data = {
          title: "Midnight Courier — Ch. 01",
          pages: [...samples.current.children].map(
            (svg) =>
              "data:image/svg+xml;charset=utf-8," +
              encodeURIComponent(
                svg.outerHTML.replace(
                  "<svg",
                  '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1060"',
                ),
              ),
          ),
        };
      } else {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (!tab?.id)
          throw Error(
            "No active tab found. Focus the chapter tab and try again.",
          );
        if (tab.url && !/^https?:/.test(tab.url))
          throw Error(
            "Open a chapter in a regular website tab and click Scan.",
          );
        try {
          setScanTab(tab.id);
          data = (
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              func: detect,
              args: [true, full],
            })
          )[0]?.result;
        } catch (error) {
          if (
            !tab.url ||
            /cannot access|permission|not allowed/i.test(error.message)
          ) {
            setNeedsAccess(true);
            setSite(tab.url ? new URL(tab.url).origin : "");
          }
          throw error;
        }
        if (!data?.pages)
          throw Error(
            "The reader returned no scan result. Refresh the chapter and try again.",
          );
      }
      setTitle(data.title);
      setPages(data.pages);
      setSelected(data.pages);
      if (data.warning) setStatus(data.warning);
      else if (!data.pages.length)
        setStatus(
          "No pages found. Wait for the reader to load and scan again.",
        );
    } catch (error) {
      setStatus("Scan failed. " + error.message);
    } finally {
      setScanTab(null);
      setBusy(false);
    }
  }
  useEffect(() => {
    scan();
  }, []);
  async function download() {
    setBusy(true);
    try {
      if (!demo) {
        const origins = [
          ...new Set(
            selected.map((url) => {
              const u = new URL(url);
              return u.protocol + "//" + u.hostname + "/*";
            }),
          ),
        ];
        if (!(await chrome.permissions.request({ origins })))
          throw Error("Allow image host access to save the selected pages.");
      }
      const blob = await pack(
        selected,
        format,
        (i) =>
          setStatus("Preparing page " + (i + 1) + " of " + selected.length),
        splitTall,
      );
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download =
        (title
          .replace(/[<>:"/\\|?*]/g, "-")
          .trim()
          .slice(0, 110) || "Chapter") +
        "." +
        format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      setStatus("Download started. Check your browser downloads.");
    } catch (e) {
      setStatus(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reader">
      {demo && (
        <div hidden ref={samples}>
          {colors.map((color, i) => (
            <Art key={i} id={"sample" + i} color={color} flip={i === 1} />
          ))}
        </div>
      )}
      <header>
        <Brand />
        {demo ? (
          <b className="tag">LIVE DEMO</b>
        ) : scanTab ? (
          <button onClick={stopScan}>Stop</button>
        ) : (
          <button disabled={busy} onClick={() => scan()}>
            <RefreshCw size={16} />
            Scan
          </button>
        )}
      </header>
      <div className="body">
        {!demo && <UpdateNotice />}
        {!demo && (
          <p>
            {scanTab
              ? "Checking chapter links… Mangoa scrolls if needed. Keep the reader active."
              : "Each thumbnail is one image. A long strip can contain several screens of manga."}
            {!busy && !needsAccess && (
              <button
                style={{ display: "flex", marginTop: 10 }}
                onClick={() => scan(true)}
              >
                Missing images? Full scroll scan
              </button>
            )}
          </p>
        )}
        {!!pages.length && (
          <>
            <label>
              Chapter name
              <input
                disabled={busy}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <div className="row">
              {selected.length} of {pages.length} images selected
              <button
                disabled={busy}
                onClick={() =>
                  setSelected(selected.length === pages.length ? [] : pages)
                }
              >
                {selected.length === pages.length ? "Clear all" : "Select all"}
              </button>
            </div>
            {!demo && pages.length < 10 && (
              <p className="strip-note" role="note">
                <strong>Image count and PDF page count can differ.</strong> One
                long image can hold many panels.{" "}
                {format === "zip"
                  ? "The ZIP keeps each selected image at full length."
                  : splitTall
                    ? "Mangoa splits long strips across PDF pages and keeps the full height of each selected image."
                    : "Turn on splitting below to spread long images across shorter PDF pages."}
              </p>
            )}
            <div className="pages">
              {pages.map((url, i) => (
                <button
                  disabled={busy}
                  key={url}
                  aria-pressed={selected.includes(url)}
                  onClick={() =>
                    setSelected(
                      selected.includes(url)
                        ? selected.filter((u) => u !== url)
                        : pages.filter(
                            (u) => selected.includes(u) || u === url,
                          ),
                    )
                  }
                >
                  <img
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    src={url}
                    alt={"Page " + (i + 1)}
                  />
                  <span>{i + 1}</span>
                  {selected.includes(url) && <Check size={20} />}
                </button>
              ))}
            </div>
            Export format
            <div className="formats">
              {["pdf", "zip"].map((f, i) => (
                <button
                  disabled={busy}
                  key={f}
                  aria-pressed={format === f}
                  onClick={() => setFormat(f)}
                >
                  {i ? <Archive /> : <FileText />}
                  {i ? "ZIP images" : "PDF"}
                </button>
              ))}
            </div>
            {!demo && format === "pdf" && (
              <label className="split">
                <input
                  type="checkbox"
                  checked={splitTall}
                  disabled={busy}
                  onChange={(e) => setSplitTall(e.target.checked)}
                />
                Split long strips into shorter PDF pages
              </label>
            )}
            <button
              className="cta"
              disabled={busy || !selected.length}
              onClick={download}
            >
              <Download size={19} />
              Download {format.toUpperCase()}
            </button>
          </>
        )}
        {needsAccess && (
          <form onSubmit={allowSite}>
            <p>
              Click the yellow M in the browser toolbar on this chapter, then
              scan again. For ongoing access, paste the chapter address below.
              Mangoa requests access only to that site.
            </p>
            <label>
              Chapter address
              <input
                type="url"
                required
                placeholder="https://example.com/chapter"
                value={site}
                onChange={(e) => setSite(e.target.value)}
              />
            </label>
            <button disabled={busy} className="cta">
              Allow site and scan
            </button>
          </form>
        )}
        <div role="status">{status}</div>
        {!demo && <IssueReport />}
      </div>
    </div>
  );
}
function InstallGuide({ file }) {
  const [notice, setNotice] = useState("");
  const address = "chrome://extensions";
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setNotice("Copied! Paste it into Chrome’s address bar.");
    } catch {
      setNotice("Select the address above and copy it manually.");
    }
  }
  return (
    <section id="install" aria-labelledby="guide-title">
      <div className="guide-intro">
        <b className="eyebrow">
          <i /> DESKTOP CHROME 116+
        </b>
        <h2 id="guide-title">
          How to use <br />
          <em>Mangoa</em>
        </h2>
        <p>
          Install the extension once, then save a chapter whenever you’re ready
          to read offline.
        </p>
        <a className="cta" href={file} download>
          <Download size={20} />
          Download Mangoa ZIP
        </a>
        <small>Version {version} · Chrome desktop</small>
      </div>
      <ol className="steps">
        <li>
          <h3>Download and extract the ZIP</h3>
          On Windows, right-click <strong>mangoa.zip</strong> and choose{" "}
          <strong>Extract All</strong>. On Mac, double-click the ZIP. Keep the
          extracted folder in a permanent location.
        </li>
        <li>
          <h3>Open Chrome’s Extensions page</h3>
          Paste this address into a new Chrome tab and press Enter.
          <div className="address">
            <code>{address}</code>
            <button
              type="button"
              onClick={copyAddress}
              aria-label="Copy Chrome extensions address"
            >
              <Copy size={16} />
              Copy
            </button>
          </div>
          <span role="status">{notice}</span>
        </li>
        <li>
          <h3>Load the extracted folder</h3>
          Turn on <strong>Developer mode</strong> at the top right, then click{" "}
          <strong>Load unpacked</strong> at the top left.
          <div className="chrome-example" aria-hidden="true">
            <span>Load unpacked</span>
            <b>
              Developer mode <i />
            </b>
          </div>
          Select the folder that directly contains <code>manifest.json</code>. A
          Mangoa card should appear on the Extensions page.
        </li>
        <li>
          <h3>Pin Mangoa and open a chapter</h3>
          Click the puzzle piece <Puzzle size={17} /> in Chrome’s toolbar, then
          the pin <Pin size={17} /> beside Mangoa. Open a chapter and click the
          yellow <strong>M</strong> to start scanning. Keep that tab active.
        </li>
        <li>
          <h3>Save your first chapter</h3>
          Review the thumbnails and deselect anything extra. If images are
          missing, try <strong>Full scroll scan</strong>. Choose{" "}
          <strong>PDF</strong> for reading or <strong>ZIP images</strong> for
          numbered files. Click <strong>Download</strong> and keep the panel
          open until the download starts.
        </li>
      </ol>
    </section>
  );
}
function Site() {
  const [dark, setDark] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem("mangoa-theme", theme);
    } catch {}
  }
  const file =
    location.protocol === "chrome-extension:"
      ? "https://mangoa-jade.vercel.app/mangoa.zip"
      : `./mangoa.zip?v=${version}`;
  return (
    <>
      <nav>
        <Brand />
        <div>
          <a href="#demo">Try it</a>
          <a href="#story">Why Mangoa?</a>
          <a href="#install">Installation</a>
          <a href="#faq">FAQ</a>
        </div>
        <span className="nav-tools">
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            title={label}
            aria-label={label}
          >
            {dark ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <a className="git" href={repo}>
            GitHub <ArrowUpRight size={18} />
          </a>
        </span>
      </nav>
      <main>
        <section className="hero">
          <div>
            <b className="eyebrow">
              <i /> FREE & OPEN SOURCE
            </b>
            <h1>
              Save manga.
              <br />
              <em>Read offline.</em>
            </h1>
            <p>
              Turn a whole manga chapter into one PDF or a ZIP of numbered
              images, right from your browser.
            </p>
            <div className="actions">
              <a className="cta" href={file} download>
                <Download size={21} />
                Download extension
              </a>
              <a href="#install">
                How to install <ArrowDown size={17} />
              </a>
            </div>
            <small>Mangoa v{version} · Chrome 116+ · Manual install</small>
          </div>
          <div className="poster">
            <Art />
            <strong>ニャー!</strong>
            <b>CH. 01</b>
          </div>
        </section>
        <div className="strip">
          {[
            "Full chapters",
            "PDF export",
            "ZIP images",
            "Local processing",
          ].map((t) => (
            <span key={t}>✦　{t}</span>
          ))}
        </div>
        <TravelStory />
        <section id="demo">
          <div>
            <Layers size={38} />
            <h2>Try a chapter.</h2>
            <p>
              Pick pages from our three-page sample, choose a format, and
              download the result. The extension uses the same controls with
              your reader.
            </p>
          </div>
          <Reader demo />
        </section>
        <InstallGuide file={file} />
        <section id="faq">
          <h2>FAQ</h2>
          <div>
            {[
              [
                "Which readers work?",
                "Use scrolling readers with standard HTTP or HTTPS images in one tab. Canvas, protected images, frames, and chapters split across URLs are unsupported. Remove unrelated images before saving.",
              ],
              [
                "Why are some pages missing?",
                "Keep the reader tab active while Mangoa scrolls. Slow or protected images may be missed. Check the count against the chapter and scan again if needed.",
              ],
              [
                "Where are my files processed?",
                "Mangoa fetches images directly from their hosts and builds files in browser memory. Chrome may ask for host access. Large chapters can exceed available memory.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
            <IssueReport />
          </div>
        </section>
        <footer>
          <Brand />
          Only save content you have permission to download.
          <a
            className="cta"
            href="https://buymeacoffee.com/tharun_0509"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Coffee size={21} aria-hidden="true" />
            Buy me a coffee
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  panel ? <Reader /> : <Site />,
);
