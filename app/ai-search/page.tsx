'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import TopNav from '@/app/components/layout/TopNav';
import Banner from '@/app/components/layout/Banner';
import Sidebar from '@/app/components/layout/Sidebar';
import { useLanguage } from '@/app/contexts/LanguageContext';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Source {
  title: string;
  href?: string;
}
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Source[];
  steps?: string[];
}

// ── i18n ──────────────────────────────────────────────────────────────────────
const L = {
  greeting: { zh: '詢問任何市場問題', en: 'Ask anything about the markets' },
  greetingSub: {
    zh: '由自建 RAG Agent 檢索資料並生成有依據的解答',
    en: 'Answers grounded in retrieved data by a self-built RAG agent',
  },
  placeholder: { zh: '輸入訊息…', en: 'Type a message…' },
  send: { zh: '送出', en: 'Send' },
  sources: { zh: '來源', en: 'Sources' },
  nextSteps: { zh: '建議下一步', en: 'Suggested next steps' },
  thinking: { zh: '思考中', en: 'Thinking' },
  error: { zh: '無法取得回覆，請再試一次。', en: "Couldn't get a reply. Try again." },
  suggest1: { zh: '台積電最近的營收表現如何？', en: 'How is TSMC’s recent revenue trending?' },
  suggest2: { zh: '本週有哪些重要的財經事件？', en: 'What are this week’s key market events?' },
  suggest3: { zh: '解釋一下 S&P 500 今日的走勢', en: 'Explain today’s S&P 500 movement' },
} as const;

type LKey = keyof typeof L;
function t(key: LKey, lang: 'zh' | 'en'): string {
  return L[key][lang];
}

// ── Backend seam (MOCK) ─────────────────────────────────────────────────────────
// The real RAG Agent isn't wired up yet. Replace the body below with a live call
// when the endpoint is ready, e.g.:
//
//   import { apiFetch } from '@/app/lib/apiClient';
//   return apiFetch<{ text: string; sources: Source[] }>(
//     process.env.NEXT_PUBLIC_RAG_API!,
//     {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ question, history }),
//     },
//   );
//
// The `lang` argument is only used by the mock and can be dropped once the
// backend returns localized content of its own.
async function askAgent(
  question: string,
  history: ChatMessage[],
  lang: 'zh' | 'en',
): Promise<{ text: string; sources: Source[]; steps: string[] }> {
  await new Promise((r) => setTimeout(r, 700 + Math.random() * 700)); // simulate latency
  const text =
    lang === 'zh'
      ? `這是示範回覆——正式的 RAG Agent 尚未接上。之後將依據「${question}」檢索相關資料並生成有依據的解答。以下為示意來源：`
      : `This is a demo reply — the RAG agent isn't connected yet. Once it is, it will retrieve data for "${question}" and generate a grounded answer. Example sources below:`;
  const sources: Source[] =
    lang === 'zh'
      ? [
          { title: '資料探索', href: '/data-explore' },
          { title: '市場新聞', href: '/news' },
        ]
      : [
          { title: 'Data Explore', href: '/data-explore' },
          { title: 'Market News', href: '/news' },
        ];
  const steps: string[] =
    lang === 'zh'
      ? ['開啟資料探索並套用你關心的篩選條件', '在市場新聞追蹤相關公司的最新動態', '將重點加入自選清單以持續監控']
      : [
          'Open Data Explore and apply the filters you care about',
          'Track the related companies in Market News for fresh signals',
          'Add key items to your watchlist to keep monitoring',
        ];
  return { text, sources, steps };
}

// ── Icons ───────────────────────────────────────────────────────────────────────
function SparkIcon({ size = 15 }: { size?: number }) {
  return (
    <svg viewBox="0 0 14 14" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M7 1.4l1.15 4.05L12.6 7l-4.45 1.55L7 12.6 5.85 8.55 1.4 7l4.45-1.55z" />
    </svg>
  );
}

function BotAvatar() {
  return (
    <span className="rag-avatar" aria-hidden="true">
      <SparkIcon size={15} />
    </span>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────────
export default function AiSearchPage() {
  const { lang } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const idRef = useRef(0);
  const nextId = () => String(++idRef.current);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  function autoGrow() {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
  }

  async function send(preset?: string) {
    const q = (preset ?? input).trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = { id: nextId(), role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    if (taRef.current) taRef.current.style.height = 'auto';
    setLoading(true);

    try {
      const { text, sources, steps } = await askAgent(q, messages, lang);
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', text, sources, steps }]);
    } catch {
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', text: t('error', lang) }]);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const suggestions = [t('suggest1', lang), t('suggest2', lang), t('suggest3', lang)];
  const isEmpty = messages.length === 0;

  return (
    <>
      <TopNav />
      <Banner />
      <div className="app-body">
        <Sidebar />
        <main className="main-content">
          <div className="rag-page">
            <div className="rag-scroll">
              <div className="rag-thread">
                {isEmpty ? (
                  <div className="rag-empty">
                    <span className="rag-empty-icon" aria-hidden="true">
                      <SparkIcon size={24} />
                    </span>
                    <h1 className="rag-empty-title">{t('greeting', lang)}</h1>
                    <p className="rag-empty-sub">{t('greetingSub', lang)}</p>
                    <div className="rag-suggestions">
                      {suggestions.map((s, i) => (
                        <button key={i} className="rag-suggestion-btn" onClick={() => send(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rag-msg-row${m.role === 'user' ? ' rag-msg-row--user' : ''}`}
                    >
                      {m.role === 'assistant' && <BotAvatar />}
                      <div className="rag-msg-col">
                        <div className={`rag-bubble${m.role === 'user' ? ' rag-bubble--user' : ''}`}>
                          {m.text}
                        </div>
                        {m.steps && m.steps.length > 0 && (
                          <div className="rag-steps">
                            <span className="rag-sources-label">{t('nextSteps', lang)}</span>
                            {/* reuses the existing .chatbot-step-* styles */}
                            <ol className="chatbot-step-list">
                              {m.steps.map((step, i) => (
                                <li key={i} className="chatbot-step-item">
                                  <span className="chatbot-step-num">{i + 1}</span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                        {m.sources && m.sources.length > 0 && (
                          <div className="rag-sources">
                            <span className="rag-sources-label">{t('sources', lang)}</span>
                            {m.sources.map((s, i) =>
                              s.href ? (
                                <Link key={i} href={s.href} className="rag-source-chip">
                                  {s.title}
                                </Link>
                              ) : (
                                <span key={i} className="rag-source-chip">
                                  {s.title}
                                </span>
                              ),
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {loading && (
                  <div className="rag-msg-row">
                    <BotAvatar />
                    <div className="rag-bubble rag-bubble--typing" aria-label={t('thinking', lang)}>
                      <span className="rag-dot" />
                      <span className="rag-dot" />
                      <span className="rag-dot" />
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>
            </div>

            <div className="rag-input-bar">
              <div className="rag-input-inner">
                <textarea
                  ref={taRef}
                  className="rag-input"
                  rows={1}
                  value={input}
                  placeholder={t('placeholder', lang)}
                  onChange={(e) => {
                    setInput(e.target.value);
                    autoGrow();
                  }}
                  onKeyDown={onKeyDown}
                  disabled={loading}
                  aria-label={t('placeholder', lang)}
                />
                <button
                  className="rag-send-btn"
                  onClick={() => send()}
                  disabled={!input.trim() || loading}
                >
                  {t('send', lang)}
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
