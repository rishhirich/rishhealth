"use client";

import { useState } from "react";
import { Send, AlertTriangle, Bot, User, Languages, Mic, Volume2, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ChatMessage {
  sender: "user" | "assistant";
  text: string;
  citations?: string[];
  escalated?: boolean;
  disclaimer?: string;
  agent?: string;
}

interface AIChatPanelProps {
  mode: "receptionist" | "patient_assistant";
  title: string;
  subtitle: string;
}

export default function AIChatPanel({ mode, title, subtitle }: AIChatPanelProps) {
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "assistant",
      agent: mode === "receptionist" ? "ReceptionistAgent" : "PatientAssistantAgent",
      text:
        mode === "receptionist"
          ? "Namaste! I am the RishHealth AI Receptionist. Ask me about departments, consultation fees (INR), doctors, or booking an appointment."
          : "Hello! I am your RishHealth Patient Assistant. Ask me about your upcoming appointments or to explain your medical reports in simple language.",
    },
  ]);

  const quickPrompts =
    mode === "receptionist"
      ? [
          "What are the consultation fees?",
          "Which department for chest pain or BP?",
          "विभाग और फीस की जानकारी दें",
        ]
      : [
          "Show my upcoming appointments",
          "Explain my latest lab report in simple words",
        ];

  async function sendMessage(textToSend: string) {
    if (!textToSend.trim() || loading) return;
    const userMsg: ChatMessage = { sender: "user", text: textToSend };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const endpoint = mode === "receptionist" ? "/ai/receptionist" : "/ai/patient-assistant";
      const res = await apiFetch<{
        agent?: string;
        reply: string;
        citations: string[];
        escalated_to_human: boolean;
        disclaimer: string;
      }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ message: textToSend, language }),
      });

      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          agent: res.agent,
          text: res.reply,
          citations: res.citations,
          escalated: res.escalated_to_human,
          disclaimer: res.disclaimer,
        },
      ]);

      if (voiceEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(res.reply.replace(/[*#•]/g, ""));
        utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
        window.speechSynthesis.speak(utterance);
      }
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          sender: "assistant",
          text: err instanceof Error ? err.message : "Could not reach AI agent.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col h-[600px] shadow-2xs overflow-hidden">
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500/15 to-blue-500/15 dark:from-teal-500/20 dark:to-blue-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center border border-teal-200/60 dark:border-teal-800/60">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base">
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            title="Toggle Voice Playback"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
              voiceEnabled
                ? "border-teal-500 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300"
                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            {voiceEnabled ? "Voice On" : "Voice Off"}
          </button>
          <button
            onClick={() => setLanguage(language === "en" ? "hi" : "en")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            {language === "en" ? "English" : "हिन्दी (Hindi)"}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex gap-3 ${m.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.sender === "assistant" && (
              <div className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0 mt-1">
                <Bot className="w-4 h-4" />
              </div>
            )}

            <div
              className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                m.sender === "user"
                  ? "bg-teal-600 text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-2xs"
              }`}
            >
              {m.agent && m.sender === "assistant" && (
                <div className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  <Sparkles className="w-3 h-3" /> {m.agent}
                </div>
              )}

              {m.escalated && (
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Escalated to Human Staff
                </div>
              )}

              <div className="leading-relaxed">{m.text}</div>

              {m.citations && m.citations.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  Sources: {m.citations.join(" • ")}
                </div>
              )}
              {m.disclaimer && (
                <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 italic">
                  {m.disclaimer}
                </div>
              )}
            </div>

            {m.sender === "user" && (
              <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-1">
                <User className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pl-10">
            <span className="inline-flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce [animation-delay:0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-bounce [animation-delay:0.3s]" />
            </span>
            Querying live hospital records...
          </div>
        )}
      </div>

      {/* Quick Prompts & Input */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap gap-2 mb-3">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 text-slate-600 dark:text-slate-300 transition cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            placeholder={language === "hi" ? "यहाँ अपना प्रश्न लिखें..." : "Ask a question..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="button"
            onClick={() => {
              const win = window as unknown as {
                SpeechRecognition?: new () => {
                  lang: string;
                  onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
                  onend: () => void;
                  start: () => void;
                };
                webkitSpeechRecognition?: new () => {
                  lang: string;
                  onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
                  onend: () => void;
                  start: () => void;
                };
              };
              const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
              if (!SpeechRec) {
                alert("Voice input requires Chrome or Edge browser.");
                return;
              }
              const recognition = new SpeechRec();
              recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
              setListening(true);
              recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
              };
              recognition.onend = () => setListening(false);
              recognition.start();
            }}
            title="Speak in English or Hindi"
            className={`px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
              listening
                ? "bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 animate-pulse"
                : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-teal-600 text-white hover:bg-teal-700 transition disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
