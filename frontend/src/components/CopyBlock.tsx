import { createSignal } from "solid-js";

export function CopyBlock(props: { title: string; code: string; lang?: string; compact?: boolean }) {
  const [copied, setCopied] = createSignal(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = props.code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div class="code-card">
      <div class="code-head">
        <div class="code-title">
          <span class="win-dots"><i /><i /><i /></span>
          <span>{props.title}</span>
          {props.lang && <span class="mono muted" style={{ "font-size": "0.72rem" }}>{props.lang}</span>}
        </div>
        <button type="button" class="copy-btn" onClick={copy} data-testid="copy-btn">
          {copied() ? "Скопировано ✓" : "Копировать"}
        </button>
      </div>
      <pre class="code-pre" style={props.compact ? { "font-size": "0.8rem" } : undefined}>{props.code}</pre>
    </div>
  );
}
