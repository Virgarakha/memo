"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  AI_PROVIDER_CATALOG,
  DEFAULT_AI_PROVIDER_SETTINGS,
  getProviderCatalogEntry,
  type AiProviderId,
  type AiProviderSettings,
} from "@/lib/ai-provider-settings";
import { ExternalLink, Eye, EyeOff, X } from "lucide-react";

interface AiProviderSettingsModalProps {
  settings: AiProviderSettings;
  onSave: (next: AiProviderSettings) => void;
  onClose: () => void;
}

export default function AiProviderSettingsModal({
  settings,
  onSave,
  onClose,
}: AiProviderSettingsModalProps) {
  const [provider, setProvider] = useState<AiProviderId>(settings.provider);
  const [apiKey, setApiKey] = useState<string>(settings.apiKey);
  const [model, setModel] = useState<string>(settings.model);
  const [baseUrl, setBaseUrl] = useState<string>(settings.baseUrl);
  const [showKey, setShowKey] = useState(false);

  const activeCatalog = getProviderCatalogEntry(provider);

  function handleSelectProvider(nextId: AiProviderId) {
    const entry = getProviderCatalogEntry(nextId);
    setProvider(nextId);
    setModel(entry.defaultModel);
    setBaseUrl(entry.defaultBaseUrl);
    if (nextId === "server_default") {
      setApiKey("");
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      provider,
      apiKey: apiKey.trim(),
      model: model.trim() || activeCatalog.defaultModel,
      baseUrl: baseUrl.trim() || activeCatalog.defaultBaseUrl,
    });
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[calc(100vh-32px)] overflow-y-auto rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)]"
      >
        <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-[#1c1c1e]">
            AI settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Segmented Provider Bar */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[#3a3a3c]">
              Provider
            </label>
            <div className="grid grid-cols-5 rounded-[8px] bg-[#f3f3f1] p-0.5 text-[12px] font-medium">
              {AI_PROVIDER_CATALOG.map((entry) => {
                const selected = provider === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectProvider(entry.id)}
                    className={`h-7 rounded-[6px] transition cursor-pointer truncate px-1.5 ${
                      selected
                        ? "bg-white text-[#1c1c1e] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                        : "text-[#656871] hover:text-[#1c1c1e]"
                    }`}
                  >
                    {entry.name}
                  </button>
                );
              })}
            </div>
            <p className="text-[11.5px] text-[#6e6e73]">
              {activeCatalog.tagline}
            </p>
          </div>

          {/* API Key */}
          {provider !== "server_default" && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[12px] font-medium text-[#3a3a3c]">
                  API key{activeCatalog.requiresKey ? "" : " (optional)"}
                </label>
                <a
                  href={activeCatalog.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11.5px] text-[#4262ff] hover:underline inline-flex items-center gap-1"
                >
                  <span>Get key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  required={activeCatalog.requiresKey}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder={activeCatalog.keyPlaceholder}
                  className="w-full h-8.5 pl-3 pr-9 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-mono text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-[4px] flex items-center justify-center text-[#8e8e93] hover:text-[#1c1c1e] cursor-pointer"
                  title={showKey ? "Hide key" : "Show key"}
                >
                  {showKey ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Custom Base URL (Ollama) */}
          {activeCatalog.supportsCustomBaseUrl && (
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[#3a3a3c]">
                Base URL
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={activeCatalog.defaultBaseUrl}
                className="w-full h-8.5 px-3 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-mono text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
              />
              <p className="text-[11px] text-[#6e6e73]">
                Run{" "}
                <code className="px-1 py-0.5 rounded bg-[#f3f3f1] text-[#1c1c1e]">
                  OLLAMA_ORIGINS=&quot;*&quot; ollama serve
                </code>{" "}
                for direct browser access.
              </p>
            </div>
          )}

          {/* Model */}
          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[#3a3a3c]">
              Model
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder={activeCatalog.defaultModel}
              className="w-full h-8.5 px-3 rounded-[7px] border border-[#dcdcd8] bg-white text-xs font-mono text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
            />
            <div className="flex flex-wrap items-center gap-1">
              {activeCatalog.suggestedModels.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModel(m)}
                  className={`h-6 px-2 rounded-[5px] text-[11px] font-mono border transition cursor-pointer ${
                    model === m
                      ? "bg-[#eef2ff] border-[#4262ff] text-[#4262ff]"
                      : "bg-[#fafaf9] border-[#e4e4e0] text-[#555861] hover:bg-[#f2f2f0]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#ecece9] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onSave(DEFAULT_AI_PROVIDER_SETTINGS);
                  onClose();
                }}
                className="text-xs text-[#656871] hover:text-[#1c1c1e] cursor-pointer"
              >
                Reset to default
              </button>
              <span className="text-[11px] text-[#8e8e93]">
                · Stored locally
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-[7px] text-xs font-medium text-[#555861] hover:bg-[#f3f3f1] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
