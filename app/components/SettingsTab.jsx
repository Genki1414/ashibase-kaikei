"use client";

import { useState } from "react";
import { Building2, Check, ChevronDown, ChevronUp, MapPin, Pencil, Plus, ReceiptText, Trash2, X } from "lucide-react";

function SectionCard({ icon, title, open, onToggle, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200">
      <button onClick={onToggle} className="w-full flex items-center justify-between px-4 py-3.5 text-left">
        <span className="text-sm font-semibold text-slate-700 flex items-center gap-2">
          {icon}
          {title}
        </span>
        {open ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export default function SettingsTab({ app }) {
  const { clients, sites, settings, isBusy, clientName, addClient, updateClient, deleteClient, addSite, updateSite, deleteSite, saveSettings } = app;

  const [openSection, setOpenSection] = useState("company");
  function toggle(section) {
    setOpenSection((cur) => (cur === section ? null : section));
  }

  // 自社情報
  const [settingsDraft, setSettingsDraft] = useState(null);
  function ensureDraft() {
    if (!settingsDraft) setSettingsDraft({ ...settings });
  }
  async function handleSaveSettings() {
    const ok = await saveSettings(settingsDraft);
    if (ok) setSettingsDraft(null);
  }

  // 取引先
  const [newClientName, setNewClientName] = useState("");
  const [editingClientId, setEditingClientId] = useState(null);
  const [editClientName, setEditClientName] = useState("");
  async function handleAddClient() {
    if (await addClient(newClientName)) setNewClientName("");
  }
  async function handleSaveClient() {
    if (await updateClient(editingClientId, editClientName)) {
      setEditingClientId(null);
      setEditClientName("");
    }
  }

  // 現場
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteClientId, setNewSiteClientId] = useState("");
  const [editingSiteId, setEditingSiteId] = useState(null);
  const [editSiteName, setEditSiteName] = useState("");
  const [editSiteClientId, setEditSiteClientId] = useState("");
  async function handleAddSite() {
    if (await addSite(newSiteName, newSiteClientId)) {
      setNewSiteName("");
      setNewSiteClientId("");
    }
  }
  async function handleSaveSite() {
    if (await updateSite(editingSiteId, editSiteName, editSiteClientId)) {
      setEditingSiteId(null);
    }
  }

  const draft = settingsDraft || settings;

  return (
    <div className="space-y-3">
      <SectionCard
        icon={<ReceiptText size={16} className="text-slate-400" />}
        title="自社情報(請求書に記載)"
        open={openSection === "company"}
        onToggle={() => {
          ensureDraft();
          toggle("company");
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="text-xs text-slate-500 mb-1 block">適格請求書発行事業者 登録番号</label>
            <input
              type="text"
              value={draft.registrationNumber}
              onChange={(e) => {
                ensureDraft();
                setSettingsDraft((d) => ({ ...(d || settings), registrationNumber: e.target.value }));
              }}
              placeholder="例:T1234567890123"
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">住所</label>
            <input
              type="text"
              value={draft.companyAddress}
              onChange={(e) => setSettingsDraft((d) => ({ ...(d || settings), companyAddress: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">電話番号</label>
            <input
              type="text"
              value={draft.companyTel}
              onChange={(e) => setSettingsDraft((d) => ({ ...(d || settings), companyTel: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">振込先(銀行名・支店・口座番号・口座名義)</label>
            <textarea
              value={draft.bankInfo}
              onChange={(e) => setSettingsDraft((d) => ({ ...(d || settings), bankInfo: e.target.value }))}
              rows={3}
              placeholder={"例:〇〇銀行 〇〇支店\n普通 1234567\nカ)〇〇コウギョウ"}
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">請求書の共通備考(毎回印字)</label>
            <input
              type="text"
              value={draft.invoiceNote}
              onChange={(e) => setSettingsDraft((d) => ({ ...(d || settings), invoiceNote: e.target.value }))}
              placeholder="例:お振込手数料は貴社にてご負担願います。"
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
            />
          </div>
          <button
            onClick={handleSaveSettings}
            disabled={isBusy("accountingSettings") || !settingsDraft}
            className="w-full bg-slate-800 disabled:bg-slate-400 text-white rounded-lg py-2.5 text-sm font-medium"
          >
            {isBusy("accountingSettings") ? "保存中..." : "自社情報を保存"}
          </button>
        </div>
      </SectionCard>

      <SectionCard
        icon={<Building2 size={16} className="text-slate-400" />}
        title={`取引先(元請)の管理(${clients.length}件)`}
        open={openSection === "clients"}
        onToggle={() => toggle("clients")}
      >
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            value={newClientName}
            onChange={(e) => setNewClientName(e.target.value)}
            placeholder="例:〇〇建設"
            className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
          />
          <button
            onClick={handleAddClient}
            disabled={isBusy("addClient")}
            className="bg-slate-800 disabled:bg-slate-400 text-white rounded-lg px-4 text-sm font-medium flex items-center gap-1 shrink-0"
          >
            <Plus size={14} /> 追加
          </button>
        </div>
        {clients.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-2">請求書の宛先になる取引先(元請)を登録してください</p>
        ) : (
          <div className="space-y-1.5">
            {clients.map((c) =>
              editingClientId === c.id ? (
                <div key={c.id} className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={editClientName}
                    onChange={(e) => setEditClientName(e.target.value)}
                    className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <button onClick={handleSaveClient} disabled={isBusy("updateClient")} className="text-emerald-600 shrink-0" aria-label="保存">
                    <Check size={17} />
                  </button>
                  <button onClick={() => setEditingClientId(null)} className="text-slate-400 shrink-0" aria-label="キャンセル">
                    <X size={17} />
                  </button>
                </div>
              ) : (
                <div key={c.id} className="flex justify-between items-center gap-2 border border-slate-100 rounded-lg px-3 py-2">
                  <span className="text-sm text-slate-700 min-w-0 break-words">{c.name}</span>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setEditingClientId(c.id);
                        setEditClientName(c.name);
                      }}
                      className="text-slate-400"
                      aria-label="編集"
                    >
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => deleteClient(c.id)} className="text-slate-400" aria-label="削除">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </SectionCard>

      <SectionCard
        icon={<MapPin size={16} className="text-slate-400" />}
        title={`現場の管理(${sites.length}件)`}
        open={openSection === "sites"}
        onToggle={() => toggle("sites")}
      >
        <div className="space-y-2 mb-3">
          <input
            type="text"
            value={newSiteName}
            onChange={(e) => setNewSiteName(e.target.value)}
            placeholder="例:〇〇邸新築工事"
            className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={newSiteClientId}
              onChange={(e) => setNewSiteClientId(e.target.value)}
              className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white"
            >
              <option value="">取引先:未設定</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleAddSite}
              disabled={isBusy("addSite")}
              className="bg-slate-800 disabled:bg-slate-400 text-white rounded-lg px-4 text-sm font-medium flex items-center gap-1 shrink-0"
            >
              <Plus size={14} /> 追加
            </button>
          </div>
        </div>
        {sites.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-2">請求書・支出を紐付けて現場別収支を出すための現場を登録してください</p>
        ) : (
          <div className="space-y-1.5">
            {sites.map((s) =>
              editingSiteId === s.id ? (
                <div key={s.id} className="border border-slate-200 rounded-lg p-2.5 space-y-2">
                  <input
                    type="text"
                    value={editSiteName}
                    onChange={(e) => setEditSiteName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                  <div className="flex gap-2 items-center">
                    <select
                      value={editSiteClientId}
                      onChange={(e) => setEditSiteClientId(e.target.value)}
                      className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                    >
                      <option value="">取引先:未設定</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button onClick={handleSaveSite} disabled={isBusy("updateSite")} className="text-emerald-600 shrink-0" aria-label="保存">
                      <Check size={17} />
                    </button>
                    <button onClick={() => setEditingSiteId(null)} className="text-slate-400 shrink-0" aria-label="キャンセル">
                      <X size={17} />
                    </button>
                  </div>
                </div>
              ) : (
                <div key={s.id} className="flex justify-between items-center gap-2 border border-slate-100 rounded-lg px-3 py-2">
                  <div className="min-w-0">
                    <span className="text-sm text-slate-700 break-words">{s.name}</span>
                    <p className="text-[10px] text-slate-400">{clientName(s.clientId) || "取引先:未設定"}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setEditingSiteId(s.id);
                        setEditSiteName(s.name);
                        setEditSiteClientId(s.clientId || "");
                      }}
                      className="text-slate-400"
                      aria-label="編集"
                    >
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => deleteSite(s.id)} className="text-slate-400" aria-label="削除">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
