"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { useLocale } from "@/context/LocaleContext";
import { AI_COPY } from "@/lib/lado-language";
import { normalizePathname } from "@/lib/pathname";

type SuggestedAction = { label: string; href: string };
type CartVariantSuggestion = { variantId: string; sku: string; label: string; priceInr: number; maxStock: number };
type CartSuggestion = { productName: string; variants: CartVariantSuggestion[] };
type CustomerOrder = { orderNumber: string; status: string; paymentMethod: string; paymentStatus: string; totalInr: number | null; createdAt: string | null; items: { title: string; quantity: number }[] };
interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  actions?: SuggestedAction[];
  suggestedQuestions?: string[];
  cartSuggestion?: CartSuggestion;
  orders?: CustomerOrder[];
  learnedCacheId?: string;
  feedback?: "up" | "down";
}
interface ConciergeWidgetProps { whatsappNumber: string; }

const STARTERS: Record<"en" | "hi" | "ma", string[]> = {
  en: ["What products do you sell?", "Tell me about A2 Bilona Ghee", "Explore the 3D Farm Tour", "Where is the Pilani farm?", "Tell me about Bhunga stays", "How does Gau Seva work?"],
  hi: ["आपके पास कौन-कौन से उत्पाद हैं?", "A2 बिलोना घी कैसे बनता है?", "3D फार्म टूर दिखाएं", "पिलानी फार्म कहाँ है?", "भुंगा स्टे के बारे में बताएं", "गौ सेवा कैसे काम करती है?"],
  ma: ["थांरै कठै-कठै सामान मिलै है?", "A2 बिलोना घी किण रीति सूं बणै है?", "3D खेत री सैर कराओ", "पिलानी खेत रो पतो बतावो", "भुंगा ठहराव री जानकारी देवो", "गौ सेवा कियां चालै है?"],
};

const WELCOME: ChatMessage = {
  id: "welcome",
  sender: "bot",
  text: "Namaste! I’m your Lado Organics guide. Ask about our products, prices, farm practices, stays, Gau Seva, orders, or payments. If I can’t confirm a detail, I’ll connect you directly with our Pilani team.",
};

export default function ConciergeWidget({ whatsappNumber }: ConciergeWidgetProps) {
  const pathname = normalizePathname(usePathname());
  const { locale } = useLocale();
  const copy = AI_COPY[locale];
  const starters = STARTERS[locale];
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([{ ...WELCOME, text: AI_COPY.en.welcome }]);
  const [error, setError] = useState("");
  const { addToCart } = useCart();
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const msgSeqRef = useRef(0);
  const nextId = (prefix: string) => {
    msgSeqRef.current += 1;
    return `${prefix}-${msgSeqRef.current}`;
  };

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const openFromSidebar = () => setIsOpen(true);
    window.addEventListener("lado:open-ai", openFromSidebar);
    return () => window.removeEventListener("lado:open-ai", openFromSidebar);
  }, []);

  const displayedMessages = useMemo(
    () =>
      messages.length === 1 && messages[0].id === "welcome"
        ? [{ ...WELCOME, text: copy.welcome }]
        : messages,
    [messages, copy.welcome]
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [displayedMessages, loading]);

  const askQuestion = async (question: string) => {
    const text = question.trim();
    if (!text || loading || text.length > 1500) return;
    const priorHistory = messages
      .filter((m) => m.id !== "welcome")
      .slice(-8)
      .map((m) => ({ role: m.sender === "user" ? "user" : "assistant", content: m.text }));
    const userMessage: ChatMessage = { id: nextId("user"), sender: "user", text };
    setMessages((previous) => [...previous, userMessage]);
    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: priorHistory, locale, pagePath: window.location.pathname }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Please try again in a moment.");
      const actions = Array.isArray(data.actions)
        ? data.actions.filter((item: unknown): item is SuggestedAction =>
            !!item && typeof item === "object" &&
            typeof (item as SuggestedAction).label === "string" &&
            typeof (item as SuggestedAction).href === "string" &&
            (item as SuggestedAction).href.startsWith("/") &&
            !(item as SuggestedAction).href.startsWith("//")
          ).slice(0, 4)
        : [];
      const suggestedQuestions = Array.isArray(data.suggestedQuestions)
        ? data.suggestedQuestions.filter((item: unknown): item is string => typeof item === "string" && item.trim().length >= 4 && item.length <= 120).slice(0, 3)
        : [];
      const rawCart = data.cartSuggestion && typeof data.cartSuggestion === "object" ? data.cartSuggestion : null;
      const cartVariants = Array.isArray(rawCart?.variants)
        ? rawCart.variants.filter((item: unknown): item is CartVariantSuggestion =>
            !!item && typeof item === "object" &&
            typeof (item as CartVariantSuggestion).variantId === "string" &&
            typeof (item as CartVariantSuggestion).sku === "string" &&
            typeof (item as CartVariantSuggestion).label === "string" &&
            Number.isFinite(Number((item as CartVariantSuggestion).priceInr)) &&
            Number((item as CartVariantSuggestion).priceInr) > 0 &&
            Number.isFinite(Number((item as CartVariantSuggestion).maxStock)) &&
            Number((item as CartVariantSuggestion).maxStock) > 0
          ).slice(0, 8)
        : [];
      const cartSuggestion: CartSuggestion | undefined =
        rawCart && typeof rawCart.productName === "string" && cartVariants.length
          ? { productName: rawCart.productName.slice(0, 100), variants: cartVariants }
          : undefined;
      setMessages((previous) => [...previous, {
        id: nextId("bot"),
        sender: "bot",
        text: typeof data.reply === "string" ? data.reply : "I couldn't prepare an answer. Please contact our team.",
        actions,
        suggestedQuestions,
        cartSuggestion,
        learnedCacheId: typeof data.learnedCacheId === "string" ? data.learnedCacheId : undefined,
      }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.connectionError);
    } finally {
      setLoading(false);
    }
  };

  const loadMyOrders = async () => {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/concierge/orders", { method: "GET", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setMessages((previous) => [...previous, {
          id: nextId("orders"),
          sender: "bot",
          text: typeof data.error === "string" ? data.error : "Please sign in to view your orders.",
          actions: data.signInRequired ? [{ label: "Sign in / My Account", href: "/dashboard" }] : [{ label: "Open Order History", href: "/dashboard/orders" }],
        }]);
        return;
      }
      const orders = Array.isArray(data.orders) ? data.orders as CustomerOrder[] : [];
      setMessages((previous) => [...previous, {
        id: `orders-${Date.now()}`,
        sender: "bot",
        text: orders.length ? copy.orderIntro : copy.noOrders,
        orders,
        actions: [{ label: "Open full Order History", href: "/dashboard/orders" }],
      }]);
    } catch {
      setError("We couldn't retrieve your orders. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const addSuggestedVariant = (messageId: string, productName: string, variant: CartVariantSuggestion) => {
    addToCart({
      variantId: variant.variantId,
      sku: variant.sku,
      title: `${productName} (${variant.label})`,
      priceInr: variant.priceInr,
      quantity: 1,
      maxStock: variant.maxStock,
    });
    setMessages((previous) => [
      ...previous.map((message) => message.id === messageId ? { ...message, cartSuggestion: undefined } : message),
      {
        id: nextId("cart-added"),
        sender: "bot",
        text: copy.added(productName, variant.label),
      },
    ]);
  };

  const submitFeedback = async (messageId: string, cacheId: string, vote: "up" | "down") => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, feedback: vote } : m)));
    try {
      await fetch("/api/concierge/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cacheId, vote }),
      });
    } catch {
      // Non-blocking feedback.
    }
  };

  const resetChat = () => {
    setMessages([{ ...WELCOME, text: copy.welcome }]);
    setInput("");
    setError("");
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void askQuestion(input);
  };

  const configuredWhatsApp = whatsappNumber.replace(/\D/g, "");
  const whatsappUrl = configuredWhatsApp
    ? `https://wa.me/${configuredWhatsApp}?text=${encodeURIComponent(locale === "hi" ? "नमस्ते Lado Organics, मुझे वेबसाइट पर मदद चाहिए।" : locale === "ma" ? "खम्मा घणी Lado Organics, म्हाने वेबसाइट पर मदद चाहिजै।" : "Namaste Lado Organics, I need help with a question from the website.")}`
    : null;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  return (
    <>
      {whatsappUrl && (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Lado Organics on WhatsApp"
        className="lado-whatsapp-float"
      >
        <span className="lado-whatsapp-icon" aria-hidden="true">
          <svg viewBox="0 0 32 32" className="h-8 w-8 fill-current">
            <path d="M16.02 3C8.85 3 3.02 8.76 3.02 15.86c0 2.28.61 4.5 1.77 6.44L3 29l6.9-1.8a13.1 13.1 0 0 0 6.12 1.5h.01c7.17 0 13-5.77 13-12.86C29.03 8.75 23.2 3 16.02 3Zm0 23.52h-.01a10.9 10.9 0 0 1-5.55-1.51l-.4-.24-4.1 1.07 1.1-3.97-.26-.41a10.62 10.62 0 0 1-1.66-5.6c0-5.91 4.88-10.72 10.88-10.72 2.9 0 5.63 1.12 7.68 3.15a10.57 10.57 0 0 1 3.18 7.57c0 5.91-4.88 10.72-10.86 10.72Zm5.97-8.03c-.33-.16-1.94-.95-2.24-1.06-.3-.11-.52-.16-.74.16-.22.33-.85 1.06-1.04 1.28-.19.22-.38.25-.71.08-.33-.16-1.38-.5-2.63-1.59-.97-.84-1.62-1.88-1.81-2.2-.19-.33-.02-.5.14-.66.15-.15.33-.38.49-.57.16-.19.22-.33.33-.55.11-.22.05-.41-.03-.57-.08-.16-.74-1.75-1.01-2.4-.27-.63-.54-.54-.74-.55h-.63c-.22 0-.57.08-.87.41-.3.33-1.14 1.11-1.14 2.7 0 1.59 1.17 3.13 1.33 3.35.16.22 2.3 3.48 5.58 4.88.78.33 1.39.53 1.86.68.78.24 1.49.21 2.05.13.63-.09 1.94-.79 2.21-1.56.27-.77.27-1.43.19-1.56-.08-.14-.3-.22-.63-.38Z"/>
          </svg>
        </span>
        <span className="lado-whatsapp-label">WhatsApp</span>
      </a>
      )}

      <button
        ref={launcherRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="lado-ai-panel"
        className="lado-ai-launcher"
      >
        <span className="lado-ai-launcher-mark" aria-hidden="true">L</span>
        <span>{isOpen ? copy.close : copy.launcher}</span>
        {!isOpen && <span className="lado-ai-online-dot" aria-hidden="true" />}
      </button>

      {isOpen && (
        <section id="lado-ai-panel" role="dialog" aria-modal="false" aria-label={copy.launcher} className="lado-ai-panel">
          <header className="lado-ai-header">
            <div className="lado-ai-avatar" aria-hidden="true">L</div>
            <div className="min-w-0 flex-1">
              <p className="lado-ai-title">Lado Guide</p>
              <p className="lado-ai-subtitle"><span /> {copy.subtitle}</p>
            </div>
            <button type="button" onClick={resetChat} className="lado-ai-header-action" title={copy.newChat}>{copy.newChat}</button>
            <button type="button" onClick={() => { setIsOpen(false); launcherRef.current?.focus(); }} className="lado-ai-close" aria-label="Close chat">×</button>
          </header>

          <div ref={scrollRef} className="lado-ai-messages" aria-live="polite" aria-relevant="additions text">
            <div className="lado-ai-day-label"><span /> {locale === "hi" ? "खेत से जुड़ी जानकारी" : locale === "ma" ? "खेत री सच्ची बात" : "A LITTLE FARM WISDOM"} <span /></div>
            {displayedMessages.map((message) => (
              <div key={message.id} className={`lado-ai-message-row ${message.sender === "user" ? "is-user" : "is-assistant"}`}>
                {message.sender === "bot" && <span className="lado-ai-mini-avatar" aria-hidden="true">L</span>}
                <div className="lado-ai-message-content">
                  <div className="lado-ai-bubble">{message.text}</div>
                  {message.sender === "bot" && message.learnedCacheId && (
                    <div className="mt-1 flex items-center gap-2 text-[11px] opacity-70" aria-label="Rate this answer">
                      <span>{message.feedback ? (message.feedback === "up" ? "Thanks for the feedback!" : "Thanks — we'll improve this answer.") : "Helpful?"}</span>
                      {!message.feedback && (
                        <>
                          <button type="button" onClick={() => void submitFeedback(message.id, message.learnedCacheId!, "up")} aria-label="Thumbs up" className="rounded px-1.5 py-0.5 hover:bg-black/10">👍</button>
                          <button type="button" onClick={() => void submitFeedback(message.id, message.learnedCacheId!, "down")} aria-label="Thumbs down" className="rounded px-1.5 py-0.5 hover:bg-black/10">👎</button>
                        </>
                      )}
                    </div>
                  )}
                  {message.actions && message.actions.length > 0 && (
                    <div className="lado-ai-actions">
                      {message.actions.map((action) => (
                        action.href.startsWith("/") && !action.href.startsWith("//") ? (
                          <Link key={action.href} href={action.href} onClick={() => setIsOpen(false)}>{action.label} <span aria-hidden="true">↗</span></Link>
                        ) : (
                          <a key={action.href} href={action.href}>{action.label} <span aria-hidden="true">↗</span></a>
                        )
                      ))}
                    </div>
                  )}
                  {message.suggestedQuestions && message.suggestedQuestions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2" aria-label="Suggested next questions">
                      {message.suggestedQuestions.map((question) => (
                        <button key={question} type="button" onClick={() => void askQuestion(question)} disabled={loading}
                          className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-xs transition hover:border-[var(--terracotta)] disabled:opacity-50">
                          {question} <span aria-hidden="true">↗</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {message.orders && message.orders.length > 0 && (
                    <div className="lado-ai-cart-card">
                      <div className="lado-ai-cart-heading"><span>{copy.orders.toLocaleUpperCase()}</span></div>
                      {message.orders.map((order) => (
                        <div key={order.orderNumber} className="lado-ai-cart-option" style={{ display: "block", cursor: "default" }}>
                          <strong>{order.orderNumber}</strong>
                          <div className="text-sm mt-1">{copy.orderStatus}: {order.status.replace(/_/g, " ")}</div>
                          <div className="text-sm">{copy.payment}: {order.paymentStatus.replace(/_/g, " ")} · {order.paymentMethod.replace(/_/g, " ")}</div>
                          {order.totalInr !== null && <div className="text-sm">{copy.total}: ₹{order.totalInr.toLocaleString("en-IN")}</div>}
                          {order.items.length > 0 && <div className="text-sm mt-1">{order.items.map((item) => `${item.title} × ${item.quantity}`).join(" · ")}</div>}
                          {order.createdAt && <div className="text-xs mt-1 opacity-70">{new Date(order.createdAt).toLocaleDateString("en-IN")}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                  {message.cartSuggestion && (
                    <div className="lado-ai-cart-card">
                      <div className="lado-ai-cart-heading">
                        <span>{copy.addToBag.toLocaleUpperCase()}</span>
                        <strong>{message.cartSuggestion.productName}</strong>
                      </div>
                      {message.cartSuggestion.variants.map((variant) => (
                        <button
                          key={variant.sku}
                          type="button"
                          onClick={() => addSuggestedVariant(message.id, message.cartSuggestion!.productName, variant)}
                          className="lado-ai-cart-option"
                        >
                          <span>{variant.label}</span>
                          <strong>₹{variant.priceInr.toLocaleString("en-IN")}</strong>
                          <span className="lado-ai-cart-add">{copy.add}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="lado-ai-message-row is-assistant">
                <span className="lado-ai-mini-avatar" aria-hidden="true">L</span>
                <div className="lado-ai-typing" aria-label={copy.thinking}><i /><i /><i /></div>
              </div>
            )}
            {error && <p role="alert" className="lado-ai-error">{error}</p>}
          </div>

          {messages.length === 1 && (
            <div className="lado-ai-starters">
              <p>{copy.startersTitle}</p>
              <div>
                <button type="button" onClick={() => void loadMyOrders()} disabled={loading}>{copy.orders} <span>↗</span></button>
                <Link href="/trace" className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--terracotta)]">
                  Verify Batch QR <span>↗</span>
                </Link>
                {starters.map((starter) => (
                  <button key={starter} type="button" onClick={() => void askQuestion(starter)} disabled={loading}>{starter} <span>↗</span></button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="lado-ai-composer">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={copy.placeholder}
              aria-label={copy.placeholder}
              maxLength={1500}
              disabled={loading}
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send message">
              {loading ? <span className="lado-ai-send-spinner" /> : <span aria-hidden="true">↑</span>}
            </button>
          </form>
          <footer className="lado-ai-footer">
            <span>{copy.footer}</span>
            <a href="/contact">{copy.humanSupport}</a>
          </footer>
        </section>
      )}
    </>
  );
}
