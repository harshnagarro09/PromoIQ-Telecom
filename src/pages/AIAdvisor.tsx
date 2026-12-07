import * as React from "react";
import { Bot, Send, Sparkles, Trash2 } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfidencePill } from "@/components/shared";
import { getAdvisorProvider } from "@/ai/advisor";
import { cn } from "@/lib/utils";
import { SUGGESTED_QUESTIONS } from "@/ai/canned";
import { useApp, type ChatMessage } from "@/state/AppContext";

const provider = getAdvisorProvider();

/** Minimal, safe markdown: **bold**, _italic_, "- " bullets and paragraphs. */
function RichText({ text }: { text: string }) {
  const inline = (s: string, key: number) => {
    const parts = s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
    return (
      <React.Fragment key={key}>
        {parts.map((p, i) =>
          p.startsWith("**") && p.endsWith("**") ? (
            <strong key={i} className="font-semibold text-ink">{p.slice(2, -2)}</strong>
          ) : p.startsWith("_") && p.endsWith("_") && p.length > 2 ? (
            <em key={i} className="text-ink-muted">{p.slice(1, -1)}</em>
          ) : (
            <React.Fragment key={i}>{p}</React.Fragment>
          ),
        )}
      </React.Fragment>
    );
  };
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul${blocks.length}`} className="my-1 list-disc space-y-1 pl-5">
          {bullets.map((b, i) => <li key={i}>{inline(b, i)}</li>)}
        </ul>,
      );
      bullets = [];
    }
  };
  text.split("\n").forEach((line, i) => {
    if (/^\s*[-•]\s+/.test(line)) bullets.push(line.replace(/^\s*[-•]\s+/, ""));
    else {
      flush();
      if (line.trim()) blocks.push(<p key={`p${i}`} className="my-1">{inline(line, i)}</p>);
    }
  });
  flush();
  return <div className="text-[12.5px] leading-relaxed text-ink">{blocks}</div>;
}

export default function AIAdvisor() {
  const { chat, setChat, upcoming, alerts } = useApp();
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chat]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    const history = chat.filter((m) => !m.pending).map((m) => ({ role: m.role, text: m.text }));
    const uid = `u${Date.now()}`;
    const pid = `p${Date.now()}`;
    setChat((c) => [...c, { id: uid, role: "user", text: question }, { id: pid, role: "assistant", text: "", pending: true }]);
    try {
      const a = await provider.answer(question, history, { upcoming, alerts });
      setChat((c) => c.map((m) => (m.id === pid ? { id: pid, role: "assistant", text: a.text, confidence: a.confidence } : m)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell title="AI Advisor" subtitle="Conversational AI tuned to your Spectrum acquisition portfolio" showFilters={false} contentClassName="!flex-none !space-y-0 flex flex-col h-[calc(100vh-66px)] !py-0">
      <div className="flex items-center justify-between border-b border-line py-2.5">
        <div className="flex items-center gap-2 text-[12px] text-ink-muted">
          <Badge variant={provider.name === "anthropic" ? "teal" : "neutral"}>
            <Sparkles /> {provider.name === "anthropic" ? "Claude Opus 5.5 · live" : "Offline answers · grounded in demo data"}
          </Badge>
          Recommendations are advisory. Nothing is applied until you accept it on Planning or Simulation.
        </div>
        {chat.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setChat([])}>
            <Trash2 /> Clear chat
          </Button>
        )}
      </div>

      <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto py-5">
        {chat.length === 0 && (
          <div className="mx-auto mt-8 max-w-xl text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-navy text-teal">
              <Bot className="size-6" />
            </div>
            <h2 className="mt-3 text-[15px] font-semibold">Ask about your acquisition portfolio</h2>
            <p className="mt-1 text-[12px] text-ink-muted">
              Answers quote the same data as every screen: campaign results, live alerts, market headroom and simulation guardrails. Each answer includes a recommendation, the rationale, an alternative and a confidence score.
            </p>
          </div>
        )}
        {chat.map((m: ChatMessage) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[70%] rounded-xl rounded-br-sm bg-navy px-4 py-2.5 text-[12.5px] font-medium text-white">{m.text}</div>
            </div>
          ) : (
            <div key={m.id} className="flex items-start gap-2.5">
              <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-navy text-teal">
                <Bot className="size-4" />
              </div>
              <div className="card max-w-[75%] px-4 py-3">
                {m.pending ? (
                  <div className="flex items-center gap-1.5 py-1" aria-label="Thinking">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="size-2 animate-bounce rounded-full bg-slate-300" style={{ animationDelay: `${i * 120}ms` }} />
                    ))}
                  </div>
                ) : (
                  <>
                    <RichText text={m.text} />
                    {m.confidence !== undefined && m.confidence > 0 && (
                      <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2 text-[11.5px] text-ink-muted">
                        Confidence <ConfidencePill value={m.confidence} />
                        <span className="ml-auto">Needs your approval before anything changes</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ),
        )}
      </div>

      <div className="border-t border-line bg-page pb-4 pt-3">
        <div className="label-caps mb-1.5">Suggested questions</div>
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              disabled={busy}
              onClick={() => ask(q)}
              className="rounded-full border border-line bg-white px-3 py-1 text-[12px] text-ink transition-colors hover:border-navy/40 hover:text-navy disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about offers, markets, competitors, capacity or budget…"
            className={cn("h-10 flex-1 rounded-lg border border-line bg-white px-3.5 text-[12.5px] focus:outline-none focus:ring-2 focus:ring-teal/40")}
            aria-label="Ask the AI Advisor"
          />
          <Button type="submit" variant="teal" size="lg" className="h-10 w-12" disabled={busy || !input.trim()} aria-label="Send">
            <Send />
          </Button>
        </form>
      </div>
    </PageShell>
  );
}
